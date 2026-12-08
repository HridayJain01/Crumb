import { useCallback, useEffect, useRef, useState } from 'react';

/*
 * Voice input via the free Web Speech API (Chrome, Edge, Safari). Progressive enhancement:
 * the mic button is hidden where unsupported. Indian English helps with "roti", "dal" etc.
 *
 * Mobile browsers are much less forgiving than desktop Chrome, so this hook guards against:
 *  - Android Chrome repeating results ("two rotis two rotis and dal"): each event is rebuilt
 *    from the full result list and cumulative results are collapsed (see `joinResults`).
 *  - iOS Safari not firing `onend` after an error or a silent session, which left the mic
 *    button stuck "listening": errors end the session and a watchdog ends a stalled one.
 *  - `start()` throwing on a double tap or while a previous session is still closing.
 *  - Late results arriving after the user tapped Analyze: `cancel()` detaches handlers.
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

/** Longest a single session may run before we assume the browser lost track of it. */
const WATCHDOG_MS = 20_000;
/** End the session if nothing at all is heard for this long (Safari can wait forever). */
const SILENCE_MS = 8_000;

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
 * - listening: the browser is hearing you
 * - finishing: you tapped stop; waiting for the last words to be confirmed
 */
export type SpeechPhase = 'idle' | 'starting' | 'listening' | 'finishing';

export function useSpeech(onText: (text: string, final: boolean) => void) {
  const [phase, setPhase] = useState<SpeechPhase>('idle');
  /** Words the recognizer is still unsure about (they may still change). */
  const [pending, setPending] = useState('');
  const listening = phase !== 'idle';
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(() => getCtor() !== null);
  const rec = useRef<Recognition | null>(null);
  const timers = useRef<number[]>([]);
  const cb = useRef(onText);
  cb.current = onText;

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  /** Detach a session so nothing it emits later can touch state, and silence it. */
  const teardown = useCallback((r: Recognition | null, how: 'stop' | 'abort') => {
    if (!r) return;
    r.onresult = null;
    r.onerror = null;
    r.onend = null;
    r.onstart = null;
    try {
      if (how === 'abort') r.abort();
      else r.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  const finish = useCallback(() => {
    clearTimers();
    rec.current = null;
    setPhase('idle');
    setPending('');
  }, []);

  /** Stop listening but keep whatever was heard (the final result may still arrive). */
  const stop = useCallback(() => {
    const r = rec.current;
    if (!r) return;
    setPhase('finishing');
    try {
      r.stop();
    } catch {
      teardown(r, 'abort');
      finish();
      return;
    }
    // If the browser never reports the end (iOS), don't leave the button stuck.
    timers.current.push(
      window.setTimeout(() => {
        if (rec.current === r) {
          teardown(r, 'abort');
          finish();
        }
      }, 2500),
    );
  }, [teardown, finish]);

  /** Stop and discard anything still in flight (used when the text is being submitted). */
  const cancel = useCallback(() => {
    teardown(rec.current, 'abort');
    finish();
  }, [teardown, finish]);

  const begin = useCallback(
    (lang: string, retried: boolean) => {
      const Ctor = getCtor();
      if (!Ctor) {
        setSupported(false);
        return;
      }
      teardown(rec.current, 'abort');
      clearTimers();

      let r: Recognition;
      try {
        r = new Ctor();
      } catch {
        setSupported(false);
        return;
      }
      r.lang = lang;
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;

      let heard = false;
      let lastText = '';

      r.onresult = (e) => {
        if (rec.current !== r) return;
        heard = true;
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
      r.onerror = (e) => {
        if (rec.current !== r) return;
        if (e.error === 'language-not-supported' && !retried) {
          const fallback = navigator.language || 'en-US';
          if (fallback !== lang) {
            teardown(r, 'abort');
            rec.current = null;
            begin(fallback, true);
            return;
          }
        }
        // 'aborted' also fires after our own stop on some browsers; it's not a user error.
        const msg = messageFor(e.error);
        if (msg) setError(msg);
        teardown(r, 'abort');
        finish();
      };
      r.onstart = () => {
        if (rec.current === r) setPhase((p) => (p === 'starting' ? 'listening' : p));
      };
      r.onend = () => {
        if (rec.current !== r) return;
        finish();
      };

      rec.current = r;
      setError(null);
      setPending('');
      setPhase('starting');
      try {
        r.start();
      } catch {
        // InvalidStateError: a previous session hasn't released the mic yet. Try once more.
        timers.current.push(
          window.setTimeout(() => {
            if (rec.current !== r) return;
            try {
              r.start();
            } catch {
              setError('Couldn’t start the microphone — try again?');
              teardown(r, 'abort');
              finish();
            }
          }, 300),
        );
      }

      timers.current.push(
        window.setTimeout(() => {
          if (rec.current === r && !heard) {
            setError(messageFor('no-speech'));
            teardown(r, 'abort');
            finish();
          }
        }, SILENCE_MS),
        window.setTimeout(() => {
          if (rec.current === r) stop();
        }, WATCHDOG_MS),
      );
    },
    [teardown, finish, stop],
  );

  const start = useCallback(() => begin('en-IN', false), [begin]);

  useEffect(
    () => () => {
      clearTimers();
      teardown(rec.current, 'abort');
      rec.current = null;
    },
    [teardown],
  );

  return { supported, listening, phase, pending, error, start, stop, cancel };
}
