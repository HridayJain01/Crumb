import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarDays, Camera, Check, Mic, MicOff, Search, Sparkles } from 'lucide-react';
import {
  approxKcal,
  buildMealDrafts,
  formatQuantity,
  parseMealText,
  quickAdds,
  sumItems,
  type FoodDb,
  type MealDraft,
  type WorkoutType,
} from '@crumb/core';
import { loadFoodDb } from '../../lib/foods';
import { useProfile } from '../../data/user';
import { useMemory, useTemplates } from '../../data/memory';
import { Button, IconButton } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Chip, ChipRow } from '../../components/ui/Chip';
import { useToast } from '../../components/ui/Toast';
import { api } from '../../lib/api';
import { blobToBase64, preparePhoto } from '../../lib/image';
import { useSpeech, type SpeechPhase } from '../../lib/speech';
import { dayTitle, earliestBackfillDay, hourNow, parseDateParam, todayKey } from '../../lib/time';
import { ConfirmSheet } from './ConfirmSheet';
import { FoodSearch } from './FoodSearch';
import { useLogFlow } from './useLogFlow';
import { useKeptState } from '../../lib/keptState';
import { StepsSheet, WorkoutSheet, WORKOUT_CHOICES } from '../activity/ActivitySheets';

const EXAMPLES = [
  'two rotis, aloo sabzi and a bowl of dal',
  'a glass of milk and two bananas',
  'poha with tea, around 9am',
  'chicken biryani, half plate',
  'my usual protein shake',
];

export function LogScreen() {
  const { uid, profile } = useProfile();
  const memory = useMemory(uid);
  const { templates } = useTemplates(uid);
  const [params, setParams] = useSearchParams();
  const today = todayKey(profile.timezone);
  const date = parseDateParam(params.get('date'), today);
  const isToday = date === today;
  const dayName = dayTitle(date, today);
  const flow = useLogFlow({
    uid,
    profile,
    memory: memory.map,
    memoryList: memory.list,
    templates,
    date,
  });
  const toast = useToast();
  const [text, setText] = useKeptState(`log-text:${uid}`, '');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [workout, setWorkout] = useState<WorkoutType | null>(null);
  const [stepsOpen, setStepsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const placeholder = EXAMPLES[new Date().getMinutes() % EXAMPLES.length];

  const [viaVoice, setViaVoice] = useKeptState(`log-voice:${uid}`, false);
  const [polishing, setPolishing] = useState(false);
  /** Bumped when a voice clean-up's answer should be ignored (Analyze was tapped first). */
  const polishRun = useRef(0);
  // Whatever was already typed when the mic was tapped; speech is added after it, not swapped in.
  const voiceBase = useRef('');
  const withBase = (t: string) => (voiceBase.current ? `${voiceBase.current} ${t}` : t);
  const speech = useSpeech(
    (t) => {
      setText(withBase(t));
      setViaVoice(true);
    },
    async (audio) => {
      // Swap the browser's quick transcript for the AI's; keep the quick one on any failure.
      setPolishing(true);
      const run = ++polishRun.current;
      try {
        const { text: better } = await api.transcribe({
          audioBase64: await blobToBase64(audio),
          mimeType: audio.type || 'audio/webm',
        });
        if (run !== polishRun.current) return;
        if (better) {
          setText(withBase(better));
          setViaVoice(true);
        }
      } catch {
        /* keep the browser transcript */
      } finally {
        if (run === polishRun.current) setPolishing(false);
      }
    },
  );
  function toggleMic() {
    if (speech.listening) {
      speech.stop();
      return;
    }
    voiceBase.current = text.trim();
    speech.start();
  }
  const suggestions = quickAdds(memory.list, templates, hourNow(profile.timezone));

  // When every food typed is one Crumb's list knows for sure, offer to skip the AI entirely.
  const [db, setDb] = useState<FoodDb | null>(null);
  useEffect(() => {
    void loadFoodDb().then(setDb);
  }, []);
  const typed = useDeferredValue(text.trim());
  /** Drafts for `t` if the food list knows every food in it for sure, else null. */
  const draftsFromList = useCallback(
    (t: string): MealDraft[] | null => {
      if (!db || t.length < 2) return null;
      const interp = parseMealText(t, db);
      if (interp.status !== 'ok') return null;
      const drafts = buildMealDrafts(interp, {
        db,
        inputType: 'text',
        memory: memory.map,
        templates,
        hour: hourNow(profile.timezone),
      });
      const items = drafts.flatMap((d) => d.items);
      const sure = items.every(
        (i) => !i.needsInput && (i.basis.idConfidence === 'high' || i.basis.userChoseFood),
      );
      return items.length > 0 && sure ? drafts : null;
    },
    [db, memory.map, templates, profile.timezone],
  );
  const listDrafts = useMemo(() => draftsFromList(typed), [draftsFromList, typed]);
  const listItems = listDrafts?.flatMap((d) => d.items) ?? [];
  const photoMode = params.get('mode') === 'photo';

  useEffect(() => {
    if (params.get('mode') === 'text') textRef.current?.focus();
  }, [params]);

  // Keep the newest spoken words in view while dictating.
  useEffect(() => {
    const el = textRef.current;
    if (el && speech.listening) el.scrollTop = el.scrollHeight;
  }, [text, speech.listening]);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const photo = await preparePhoto(file);
      await flow.analyze({ photo, text: text.trim() || undefined, inputType: 'photo' });
    } catch {
      toast({
        message: 'Couldn’t read that photo. Try another, or describe the meal.',
        tone: 'warning',
      });
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
      if (photoMode) setParams(isToday ? {} : { date }, { replace: true });
    }
  }

  async function onAnalyze() {
    const t = text.trim();
    if (!t) return;
    speech.cancel();
    // A voice clean-up still running is dropped: analysing what's on screen now is faster.
    polishRun.current++;
    setPolishing(false);
    const inputType = viaVoice ? 'voice' : 'text';
    // Every food already known for sure: no AI round trip, the review sheet opens at once.
    const known = typed === t ? listDrafts : draftsFromList(t);
    if (known) {
      flow.fromList(known, t, inputType);
      return;
    }
    // The text stays until the meal is saved, so closing the sheet or leaving loses nothing.
    await flow.analyze({ text: t, inputType });
  }

  return (
    <div className="max-w-[860px] pb-6">
      <h1 className="pt-2 text-[28px] font-bold tracking-[-0.02em]">
        {isToday
          ? 'What did you eat?'
          : `What did you eat ${dayName === 'Yesterday' ? 'yesterday' : `on ${dayName}`}?`}
      </h1>
      <p className="mb-3 text-[15px] font-normal text-muted">
        Snap it, say it or type it — I’ll do the counting.
      </p>

      <div className="mb-4 flex items-center gap-2">
        <label
          className={`relative flex items-center gap-2 rounded-full px-3 py-1.5 text-[14px] font-semibold ${
            isToday ? 'bg-surface-2' : 'bg-primary-soft text-primary-ink'
          }`}
        >
          <CalendarDays className="size-4" aria-hidden />
          <span>Logging for {isToday ? 'today' : dayName}</span>
          <input
            type="date"
            aria-label="Day to log for"
            value={date}
            min={earliestBackfillDay(today)}
            max={today}
            onChange={(e) => {
              const next = parseDateParam(e.target.value, today);
              setParams(next === today ? {} : { date: next }, { replace: true });
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        {!isToday && (
          <button
            type="button"
            className="text-[13px] font-semibold text-primary-ink"
            onClick={() => setParams({}, { replace: true })}
          >
            Back to today
          </button>
        )}
      </div>

      <Card className={photoMode ? 'ring-4 ring-primary-soft' : ''}>
        <label htmlFor="meal-text" className="sr-only">
          Describe your meal
        </label>
        <textarea
          id="meal-text"
          ref={textRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void onAnalyze();
            }
          }}
          rows={3}
          maxLength={1000}
          placeholder={`e.g. ${placeholder}`}
          className="w-full resize-none bg-transparent text-[18px] font-medium leading-snug outline-none placeholder:text-muted"
        />
        {speech.listening && (
          <VoiceStatus phase={speech.phase} pending={speech.pending} live={speech.live} />
        )}
        {speech.error && <p className="mb-2 text-[13px] font-medium text-danger">{speech.error}</p>}
        {polishing && (
          <p className="mb-2 text-[13px] font-medium text-muted" role="status">
            Sharpening what you said…
          </p>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => void onPhoto(e.target.files?.[0])}
          />
          <Button
            variant={photoMode ? 'primary' : 'soft'}
            icon={<Camera className="size-5" />}
            loading={photoBusy}
            onClick={() => fileRef.current?.click()}
          >
            Photo
          </Button>
          {speech.supported && (
            <IconButton
              label={speech.listening ? 'Stop listening' : 'Speak your meal'}
              onClick={toggleMic}
              className={
                speech.listening
                  ? 'bg-primary text-on-ink animate-pulse hover:bg-primary'
                  : 'bg-surface-2'
              }
            >
              {speech.listening ? <MicOff className="size-5" /> : <Mic className="size-5" />}
            </IconButton>
          )}
          <Button
            className="ml-auto"
            icon={<Sparkles className="size-5" />}
            disabled={!text.trim() || flow.sheet.status === 'analyzing'}
            onClick={() => void onAnalyze()}
          >
            Analyze
          </Button>
        </div>
      </Card>

      {listDrafts && text.trim() && (
        <div
          className="mt-3 flex items-center gap-3 rounded-card border border-edge/70 bg-surface px-4 py-3 shadow-card animate-fade-up"
          role="status"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-teal">In your food list · no AI needed</p>
            <p className="mt-0.5 truncate text-[14px] font-medium">
              {listItems
                .map(
                  (i) => `${i.emoji} ${formatQuantity(i.quantity, i.unit)} ${i.name.toLowerCase()}`,
                )
                .join(' · ')}
            </p>
            <p className="text-[12px] text-muted tabular">
              {approxKcal(sumItems(listItems).nutrition.kcal)} kcal · adjust on the next step
            </p>
          </div>
          <Button
            variant="soft"
            icon={<Check className="size-5" />}
            onClick={() => {
              speech.cancel();
              flow.fromList(listDrafts, text.trim(), viaVoice ? 'voice' : 'text');
            }}
          >
            Use
          </Button>
        </div>
      )}

      {suggestions.length > 0 && (
        <>
          <SectionTitle>One tap</SectionTitle>
          <ChipRow>
            {suggestions.map((s) => (
              <button
                key={`${s.kind}:${s.id}`}
                type="button"
                onClick={() => void flow.quickAdd(s.kind, s.id)}
                className="flex shrink-0 items-center gap-2 rounded-control bg-surface px-3 py-2 text-left transition active:scale-[0.97]"
              >
                <span className="text-2xl" aria-hidden>
                  {s.emoji}
                </span>
                <span>
                  <span className="block max-w-40 truncate text-[14px] font-semibold">
                    {s.label}
                  </span>
                  <span className="block text-[12px] font-normal text-muted">{s.subtitle}</span>
                </span>
              </button>
            ))}
          </ChipRow>
        </>
      )}

      <SectionTitle
        action={
          !searching && (
            <button
              className="text-[13px] font-semibold text-primary-ink"
              onClick={() => setSearching(true)}
            >
              <Search className="mr-1 inline size-4" aria-hidden />
              Search foods
            </button>
          )
        }
      >
        Pick from the list
      </SectionTitle>
      {searching ? (
        <FoodSearch
          autoFocus
          diet={profile.diet}
          onPick={(item) => {
            setSearching(false);
            flow.startManual([item]);
          }}
        />
      ) : (
        <p className="px-1 text-[14px] font-normal text-muted">
          Prefer to pick exactly? Search Crumb’s food list — it works offline too.
        </p>
      )}

      <SectionTitle>
        {isToday
          ? 'Moved today?'
          : `Moved ${dayName.toLowerCase() === 'yesterday' ? 'yesterday' : `on ${dayName}`}?`}
      </SectionTitle>
      <ChipRow>
        <Chip onClick={() => setStepsOpen(true)}>
          <span aria-hidden>👟</span> Steps
        </Chip>
        {WORKOUT_CHOICES.slice(0, 6).map((c) => (
          <Chip key={c.type} onClick={() => setWorkout(c.type)}>
            <span aria-hidden>{c.emoji}</span> {c.label}
          </Chip>
        ))}
      </ChipRow>

      <ConfirmSheet
        state={flow.sheet}
        diet={profile.diet}
        onConfirm={(drafts) => {
          flow.confirm(drafts);
          setText('');
          setViaVoice(false);
        }}
        onClose={flow.close}
        onDescribeInstead={() => {
          flow.close();
          setTimeout(() => textRef.current?.focus(), 250);
        }}
      />
      <WorkoutSheet
        open={workout !== null}
        onClose={() => setWorkout(null)}
        uid={uid}
        date={date}
        profile={profile}
        initialType={workout ?? 'walk'}
      />
      <StepsSheet
        open={stepsOpen}
        onClose={() => setStepsOpen(false)}
        uid={uid}
        date={date}
        profile={profile}
        current={0}
      />
    </div>
  );
}

/** Live feedback while dictating: what the mic is doing and the words still being worked out. */
function VoiceStatus({
  phase,
  pending,
  live,
}: {
  phase: SpeechPhase;
  pending: string;
  live: boolean;
}) {
  const label =
    phase === 'starting'
      ? 'Starting the mic…'
      : phase === 'finishing'
        ? 'Finishing up…'
        : !live
          ? 'Recording — I’ll write it out when you tap stop'
          : pending
            ? 'Listening — typing as you speak'
            : 'Listening — go ahead';
  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-2 flex items-center gap-2 rounded-xl bg-primary-soft px-3 py-2 text-[13px] font-semibold text-primary-ink"
    >
      <span className="flex h-4 items-end gap-[3px]" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`w-[3px] rounded-full bg-primary ${
              phase === 'listening' ? 'animate-voice-bar' : 'h-1 opacity-50'
            }`}
            style={phase === 'listening' ? { animationDelay: `${i * 120}ms` } : undefined}
          />
        ))}
      </span>
      <span className="shrink-0">{label}</span>
      {pending && phase !== 'starting' && (
        <span className="min-w-0 truncate font-medium italic text-muted">“{pending}”</span>
      )}
    </div>
  );
}
