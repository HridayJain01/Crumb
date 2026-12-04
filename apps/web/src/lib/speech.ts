import { useCallback, useEffect, useRef, useState } from 'react';

/*
 * Voice input. The free Web Speech API (Chrome, Edge, Safari; Indian English) shows words
 * live; the same speech is recorded and, when it ends, sent to the AI for a more accurate
 * transcript (Hinglish food names). Either one alone is enough; the mic hides without both.
 */

interface RecognitionResult {
  0: { transcript: string };
  isFinal: boolean;
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const MAX_MS = 30_000;

export function useSpeech(
  onText: (text: string, final: boolean) => void,
  /** The recorded voice note, for a more accurate AI transcript. */
  onAudio?: (audio: Blob) => void,
) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const supported =
    typeof window !== 'undefined' &&
    (getCtor() !== null || (Boolean(onAudio) && typeof MediaRecorder !== 'undefined'));
  const cb = useRef(onText);
  cb.current = onText;
  const audioCb = useRef(onAudio);
  audioCb.current = onAudio;

  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    rec.current?.stop();
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }, []);

  const record = useCallback(async () => {
    if (!audioCb.current || typeof MediaRecorder === 'undefined') return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setListening(false);
        const blob = new Blob(chunks, { type: r.mimeType || 'audio/webm' });
        if (blob.size > 0) audioCb.current?.(blob);
      };
      recorder.current = r;
      r.start();
    } catch {
      /* no recording: the browser transcript alone is used */
    }
  }, []);

  const start = useCallback(() => {
    setError(null);
    setListening(true);
    timer.current = window.setTimeout(stop, MAX_MS);
    void record();
    const Ctor = getCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = 'en-IN';
    r.interimResults = true;
    r.continuous = false;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      cb.current((finalText + interim).trim(), interim === '');
    };
    r.onerror = (e) =>
      setError(
        e.error === 'not-allowed'
          ? 'Microphone permission was denied.'
          : 'Didn’t catch that — try again?',
      );
    // The browser stops after a pause; stop the recording with it.
    r.onend = () => {
      if (recorder.current?.state === 'recording') recorder.current.stop();
      else setListening(false);
    };
    rec.current = r;
    r.start();
  }, [record, stop]);

  useEffect(() => stop, [stop]);
  return { supported, listening, error, start, stop };
}
