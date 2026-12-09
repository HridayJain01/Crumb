import { useCallback, useEffect, useRef, useState } from 'react';

/*
 * Voice input. The free Web Speech API (Chrome, Edge, Safari; Indian English) shows words
 * live; the same speech is recorded and, when it ends, sent to the AI for a more accurate
 * transcript (Hinglish food names). Either one alone is enough; the mic hides without both.
 *
 * Phones are much less forgiving than desktop Chrome, so this hook guards against:
 *  - Android Chrome repeating results ("two rotis two rotis and dal"): each event is rebuilt
 *    from the full result list and cumulative results are collapsed (see `joinResults`).
 *  - The live recognizer and the recorder fighting over the mic (common on Android): if one
 *    loses, the other carries on instead of the whole session failing.
 *  - iOS Safari not firing `onend` after an error or a silent session, which left the mic
 *    button stuck: errors end the session and watchdogs end a stalled one.
 *  - `start()` throwing on a double tap or while a previous session is still closing.
 *  - Late results arriving after the user submitted: `cancel()` discards everything.
 *  - Devices without an en-IN recognizer: retry once with the device language.
 */

interface RecognitionResult {
  0: { transcript: string };
  isFinal: boolean;
  length: number;
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const canRecord = () =>
  typeof MediaRecorder !== 'undefined' &&
  typeof navigator !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia);

/** Longest a single session may run. */
const MAX_MS = 30_000;
/** End the session if nothing at all is heard for this long (Safari can wait forever). */
const SILENCE_MS = 8_000;
/** After stop, how long to wait for the browser to report the end before forcing it. */
const STOP_GRACE_MS = 2_500;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Join every result in the list into one transcript. Some Android builds report each
 * successive result as the whole phrase so far ("two", "two rotis", "two rotis and dal")
 * rather than as the next chunk; a result that repeats the previous one is treated as
 * a replacement, not an addition.
 */
export function joinResults(results: ArrayLike<{ 0?: { transcript: string } }>): string {
  const parts: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const t = results[i]?.[0]?.transcript?.trim();
    if (!t) continue;
    const prev = parts[parts.length - 1];
    if (prev !== undefined) {
      const a = norm(prev);
      const b = norm(t);
      if (b.startsWith(a)) {
        parts[parts.length - 1] = t;
        continue;
      }
      if (a.startsWith(b)) continue;
    }
    parts.push(t);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function messageFor(error: string): string | null {
  switch (error) {
    case 'aborted':
      return null;
    case 'no-speech':
      return 'Didn’t hear anything — tap the mic and speak a little closer.';
    case 'not-allowed':
      return 'Microphone access is blocked. Allow it in your browser’s site settings, then try again.';
    case 'service-not-allowed':
      return 'Voice input isn’t available here. On iPhone, turn on Dictation (Settings → General → Keyboard) or open Crumb in Safari — or tap the keyboard mic instead.';
    case 'audio-capture':
      return 'Couldn’t reach your microphone. Is another app using it?';
    case 'network':
      return 'Voice input needs a connection. Type the meal instead?';
    default:
      return 'Didn’t catch that — try again?';
  }
}

/**
 * - starting: mic requested, not yet hearing (don't talk yet)
 * - listening: the mic is on
 * - finishing: you tapped stop; waiting for the last words
 */
export type SpeechPhase = 'idle' | 'starting' | 'listening' | 'finishing';

interface Session {
  rec: Recognition | null;
  recDone: boolean;
  recorder: MediaRecorder | null;
  stream: MediaStream | null;
  /** Recorder requested but getUserMedia hasn't answered yet. */
  recorderPending: boolean;
  /** Throw away the recording instead of handing it on. */
  discard: boolean;
  heard: boolean;
  ended: boolean;
}

/** Detach a recognizer so nothing it emits later can touch state, and silence it. */
function killRec(r: Recognition | null) {
  if (!r) return;
  r.onresult = null;
  r.onerror = null;
  r.onend = null;
  r.onstart = null;
  try {
    r.abort();
  } catch {
    /* already stopped */
  }
}

function stopRecorder(s: Session) {
  if (s.recorder?.state === 'recording') {
    try {
      s.recorder.stop(); // onstop hands the audio on and releases the mic
      return;
    } catch {
      /* fall through */
    }
  }
  s.stream?.getTracks().forEach((t) => t.stop());
}

export function useSpeech(
  onText: (text: string, final: boolean) => void,
  /** The recorded voice note, for a more accurate AI transcript. */
  onAudio?: (audio: Blob) => void,
) {
  const [phase, setPhase] = useState<SpeechPhase>('idle');
  /** Words the live recognizer is still unsure about (they may still change). */
  const [pending, setPending] = useState('');
  /** False when only the recording is running: words appear once you stop. */
  const [live, setLive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recognizerOk, setRecognizerOk] = useState(() => getCtor() !== null);
  const supported = recognizerOk || (Boolean(onAudio) && canRecord());
  const listening = phase !== 'idle';

  const session = useRef<Session | null>(null);
  const timers = useRef<number[]>([]);
  const cb = useRef(onText);
  cb.current = onText;
  const audioCb = useRef(onAudio);
  audioCb.current = onAudio;

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);
  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  /** Mark a session over and reset the UI (the recording may still be delivered). */
  const end = useCallback(
    (s: Session) => {
      if (s.ended) return;
      s.ended = true;
      killRec(s.rec);
      stopRecorder(s);
      if (session.current === s) {
        session.current = null;
        clearTimers();
        setPhase('idle');
        setPending('');
        setLive(true);
      }
    },
    [clearTimers],
  );

  /** If neither the recognizer nor the recorder is running any more, the session is over. */
  const maybeEnd = useCallback(
    (s: Session) => {
      const recorderRunning = s.recorderPending || s.recorder?.state === 'recording';
      if (s.recDone && !recorderRunning) end(s);
    },
    [end],
  );

  /** Stop listening but keep whatever was heard (final words and the recording still arrive). */
  const stop = useCallback(() => {
    const s = session.current;
    if (!s) return;
    setPhase('finishing');
    stopRecorder(s);
    if (s.rec && !s.recDone) {
      try {
        s.rec.stop();
      } catch {
        s.recDone = true;
      }
    }
    maybeEnd(s);
    // If the browser never reports the end (iOS), don't leave the button stuck.
    later(() => end(s), STOP_GRACE_MS);
  }, [end, maybeEnd, later]);

  /** Stop and discard anything still in flight (used when the text is being submitted). */
  const cancel = useCallback(() => {
    const s = session.current;
    if (!s) return;
    s.discard = true;
    end(s);
  }, [end]);

  const startRecorder = useCallback(
    async (s: Session) => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (s.ended || s.discard) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const r = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        r.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        r.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: r.mimeType || 'audio/webm' });
          if (!s.discard && blob.size > 0) audioCb.current?.(blob);
          maybeEnd(s);
        };
        s.stream = stream;
        s.recorder = r;
        r.start();
        if (session.current === s) setPhase((p) => (p === 'starting' ? 'listening' : p));
      } catch {
        // No recording: the live transcript alone is used.
      } finally {
        s.recorderPending = false;
        if (!s.ended && s.recDone) {
          // Nothing else is listening: if the recorder failed too, tell the user.
          if (!s.recorder && !s.heard && session.current === s) {
            setError(messageFor('not-allowed'));
          }
          maybeEnd(s);
        }
      }
    },
    [maybeEnd],
  );

  const begin = useCallback(
    (lang: string, retried: boolean) => {
      if (session.current) {
        session.current.discard = true;
        end(session.current);
      }
      clearTimers();
      setError(null);
      setPending('');
      setLive(true);
      setPhase('starting');

      const s: Session = {
        rec: null,
        recDone: true,
        recorder: null,
        stream: null,
        recorderPending: false,
        discard: false,
        heard: false,
        ended: false,
      };
      session.current = s;

      // The recognizer must start inside the tap (iOS), so it goes first.
      const Ctor = getCtor();
      let r: Recognition | null = null;
      if (Ctor) {
        try {
          r = new Ctor();
        } catch {
          setRecognizerOk(false);
        }
      }
      if (r) {
        const rr = r;
        s.rec = rr;
        s.recDone = false;
        rr.lang = lang;
        rr.interimResults = true;
        rr.continuous = false;
        rr.maxAlternatives = 1;
        let lastText = '';

        const recFinished = () => {
          s.recDone = true;
          killRec(rr);
          // The browser stops after a pause; stop the recording with it.
          if (s.heard) stopRecorder(s);
          else if ((s.recorder || s.recorderPending) && session.current === s) {
            // Heard nothing live (often the recorder holding the mic on Android):
            // keep recording; words arrive from the AI when the user stops.
            setLive(false);
            setPhase((p) => (p === 'starting' ? 'listening' : p));
          }
          maybeEnd(s);
        };

        rr.onstart = () => {
          if (session.current === s) setPhase((p) => (p === 'starting' ? 'listening' : p));
        };
        rr.onresult = (e) => {
          if (session.current !== s) return;
          s.heard = true;
          setPhase((p) => (p === 'starting' ? 'listening' : p));
          const finals: RecognitionResult[] = [];
          const interims: RecognitionResult[] = [];
          for (let i = 0; i < e.results.length; i++) {
            const x = e.results[i]!;
            (x.isFinal ? finals : interims).push(x);
          }
          const allFinal = interims.length === 0;
          const text = joinResults(e.results);
          const settled = joinResults(finals);
          setPending(
            allFinal
              ? ''
              : settled && norm(text).startsWith(norm(settled))
                ? text.slice(settled.length).trim()
                : joinResults(interims),
          );
          if (!text || (text === lastText && !allFinal)) return;
          lastText = text;
          cb.current(text, allFinal);
        };
        rr.onerror = (e) => {
          if (session.current !== s) return;
          if (e.error === 'language-not-supported' && !retried) {
            const fallback = navigator.language || 'en-US';
            if (fallback !== lang) {
              s.discard = true;
              end(s);
              begin(fallback, true);
              return;
            }
          }
          if (e.error === 'not-allowed') {
            setError(messageFor(e.error));
            s.discard = true;
            end(s);
            return;
          }
          // With the recording still going, a lost live recognizer isn't worth an error.
          const recorderAlive = s.recorderPending || s.recorder?.state === 'recording';
          const msg = messageFor(e.error);
          if (msg && !recorderAlive && !s.heard) setError(msg);
          recFinished();
        };
        rr.onend = () => {
          if (session.current !== s) return;
          recFinished();
        };
        try {
          rr.start();
        } catch {
          // InvalidStateError: a previous session hasn't released the mic yet. Try once more.
          later(() => {
            if (session.current !== s || s.recDone) return;
            try {
              rr.start();
            } catch {
              recFinished();
            }
          }, 300);
        }
      }

      if (audioCb.current && canRecord()) {
        s.recorderPending = true;
        void startRecorder(s);
      } else if (!s.rec) {
        setError('Voice input isn’t supported in this browser.');
        end(s);
        return;
      }

      later(() => {
        if (session.current === s && !s.heard && !s.recorder) {
          setError(messageFor('no-speech'));
          s.discard = true;
          end(s);
        }
      }, SILENCE_MS);
      later(() => {
        if (session.current === s) stop();
      }, MAX_MS);
    },
    [end, maybeEnd, startRecorder, stop, clearTimers, later],
  );

  const start = useCallback(() => begin('en-IN', false), [begin]);

  useEffect(
    () => () => {
      clearTimers();
      const s = session.current;
      if (s) {
        s.discard = true;
        end(s);
      }
    },
    [end, clearTimers],
  );

  return { supported, listening, phase, pending, live, error, start, stop, cancel };
}
