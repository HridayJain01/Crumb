import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { joinResults, useSpeech } from '../src/lib/speech';

type Res = { 0: { transcript: string }; isFinal: boolean; length: number };
const res = (transcript: string, isFinal = true): Res => ({
  0: { transcript },
  isFinal,
  length: 1,
});

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  static throwOnStart = 0;
  lang = '';
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onstart: (() => void) | null = null;
  onresult: ((e: { resultIndex: number; results: Res[] }) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  started = 0;
  aborted = false;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start() {
    if (FakeRecognition.throwOnStart > 0) {
      FakeRecognition.throwOnStart--;
      throw new Error('InvalidStateError');
    }
    this.started++;
  }
  stop() {}
  abort() {
    this.aborted = true;
  }
  emit(results: Res[]) {
    this.onresult?.({ resultIndex: 0, results });
  }
}

const last = () => FakeRecognition.instances[FakeRecognition.instances.length - 1]!;

beforeEach(() => {
  vi.useFakeTimers();
  FakeRecognition.instances = [];
  FakeRecognition.throwOnStart = 0;
  (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition =
    FakeRecognition;
});
afterEach(() => {
  vi.useRealTimers();
  delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
});

describe('joinResults', () => {
  it('joins chunked results', () => {
    expect(joinResults([res('two rotis'), res('and dal')])).toBe('two rotis and dal');
  });
  it('collapses cumulative (Android) results instead of repeating them', () => {
    expect(joinResults([res('two'), res('two rotis'), res('two rotis and dal')])).toBe(
      'two rotis and dal',
    );
    expect(joinResults([res('Two rotis'), res('two rotis')])).toBe('two rotis');
  });
});

describe('useSpeech', () => {
  it('reports text and ends cleanly', () => {
    const onText = vi.fn();
    const { result } = renderHook(() => useSpeech(onText));
    expect(result.current.supported).toBe(true);
    act(() => result.current.start());
    expect(result.current.listening).toBe(true);
    expect(last().lang).toBe('en-IN');
    act(() => last().emit([res('two', false)]));
    act(() => last().emit([res('two rotis', true)]));
    expect(onText).toHaveBeenLastCalledWith('two rotis', true);
    act(() => last().onend?.());
    expect(result.current.listening).toBe(false);
  });

  it('does not repeat text when results are re-sent from index 0 (Android)', () => {
    const onText = vi.fn();
    const { result } = renderHook(() => useSpeech(onText));
    act(() => result.current.start());
    act(() => last().emit([res('poha')]));
    act(() => last().emit([res('poha'), res('poha with tea')]));
    expect(onText).toHaveBeenLastCalledWith('poha with tea', true);
  });

  it('un-sticks the button when an error arrives without onend (iOS)', () => {
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    act(() => last().onerror?.({ error: 'service-not-allowed' }));
    expect(result.current.listening).toBe(false);
    expect(result.current.error).toMatch(/Dictation/);
  });

  it('treats aborted as silent', () => {
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    act(() => last().onerror?.({ error: 'aborted' }));
    expect(result.current.error).toBeNull();
    expect(result.current.listening).toBe(false);
  });

  it('gives up after silence when the browser never ends the session', () => {
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(9000));
    expect(result.current.listening).toBe(false);
    expect(result.current.error).toMatch(/hear/);
  });

  it('stop() resets even if onend never fires', () => {
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    act(() => last().emit([res('dal', false)]));
    act(() => result.current.stop());
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.listening).toBe(false);
  });

  it('cancel() ignores late results', () => {
    const onText = vi.fn();
    const { result } = renderHook(() => useSpeech(onText));
    act(() => result.current.start());
    const r = last();
    act(() => result.current.cancel());
    act(() => r.emit([res('late')]));
    expect(onText).not.toHaveBeenCalled();
    expect(r.aborted).toBe(true);
  });

  it('retries start() once if the mic is still busy', () => {
    FakeRecognition.throwOnStart = 1;
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(300));
    expect(last().started).toBe(1);
    expect(result.current.listening).toBe(true);
  });

  it('falls back to the device language if en-IN is unsupported', () => {
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    act(() => last().onerror?.({ error: 'language-not-supported' }));
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(last().lang).toBe(navigator.language || 'en-US');
    expect(result.current.listening).toBe(true);
  });

  it('a fresh tap aborts the previous session', () => {
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    const first = last();
    act(() => result.current.start());
    expect(first.aborted).toBe(true);
    expect(FakeRecognition.instances).toHaveLength(2);
  });

  it('reports phase and the words still being worked out', () => {
    const { result } = renderHook(() => useSpeech(() => {}));
    act(() => result.current.start());
    expect(result.current.phase).toBe('starting');
    act(() => last().onstart?.());
    expect(result.current.phase).toBe('listening');
    act(() => last().emit([res('two rotis'), res('and d', false)]));
    expect(result.current.pending).toBe('and d');
    act(() => last().emit([res('two rotis'), res('and dal')]));
    expect(result.current.pending).toBe('');
    act(() => result.current.stop());
    expect(result.current.phase).toBe('finishing');
    act(() => last().onend?.());
    expect(result.current.phase).toBe('idle');
  });

  describe('with recording for the AI transcript', () => {
    class FakeRecorder {
      static last: FakeRecorder | null = null;
      state = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      constructor() {
        FakeRecorder.last = this;
      }
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['x'], { type: 'audio/webm' }) });
        this.onstop?.();
      }
    }
    const track = { stop: vi.fn() };
    beforeEach(() => {
      FakeRecorder.last = null;
      vi.stubGlobal('MediaRecorder', FakeRecorder);
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [track] })) },
      });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('keeps recording when the live recognizer loses the mic, and delivers audio on stop', async () => {
      const onAudio = vi.fn();
      const { result } = renderHook(() => useSpeech(() => {}, onAudio));
      await act(async () => {
        result.current.start();
        await Promise.resolve();
      });
      expect(FakeRecorder.last?.state).toBe('recording');
      act(() => last().onerror?.({ error: 'audio-capture' }));
      expect(result.current.error).toBeNull();
      expect(result.current.listening).toBe(true);
      expect(result.current.live).toBe(false);
      act(() => vi.advanceTimersByTime(9000));
      expect(result.current.listening).toBe(true);
      act(() => result.current.stop());
      expect(onAudio).toHaveBeenCalledTimes(1);
      expect(result.current.listening).toBe(false);
    });

    it('stops the recording when the recognizer ends after hearing words', async () => {
      const onAudio = vi.fn();
      const { result } = renderHook(() => useSpeech(() => {}, onAudio));
      await act(async () => {
        result.current.start();
        await Promise.resolve();
      });
      act(() => last().emit([res('idli')]));
      act(() => last().onend?.());
      expect(onAudio).toHaveBeenCalledTimes(1);
      expect(result.current.listening).toBe(false);
    });

    it('cancel() discards the recording', async () => {
      const onAudio = vi.fn();
      const { result } = renderHook(() => useSpeech(() => {}, onAudio));
      await act(async () => {
        result.current.start();
        await Promise.resolve();
      });
      act(() => result.current.cancel());
      expect(onAudio).not.toHaveBeenCalled();
      expect(result.current.listening).toBe(false);
    });
  });
});
