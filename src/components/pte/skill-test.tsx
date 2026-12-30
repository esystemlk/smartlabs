'use client';

// The speaking and listening tests. The questions and the exam steps are shared with PTE Studio (lib/skill-test.ts and lib/use-skill-run.ts).
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import type { SpeakingScore } from '@/ai/flows/score-pte-speaking';
import { CreditsPill, useCredits } from '@/components/pte/credits-pill';
import { FillBlanks, HighlightWords, MissingWord, MultiChoice, SummaryChoice, theme, type Progress, type Th } from '@/components/pte/listening-trainer';
import { useUser } from '@/firebase';
import { getTaskByType } from '@/lib/pte-catalog';
import { recordPracticeResult } from '@/lib/services/activity.service';
import { speakingRequest } from '@/lib/services/speaking-recordings.client';
import { average, outOf, pickTest, SKILL_PLAN, skillCount, to90, type SkillKind, type Step } from '@/lib/skill-test';
import { stageText, useSkillRun } from '@/lib/use-skill-run';
import { scoreWfd } from '@/lib/wfd-scoring';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyQ = any;
interface Item { step: Step; q: AnyQ }
const label = (type: string) => getTaskByType(type)?.label ?? type;
const HELP: Record<string, string> = {
  'read-aloud': 'Read the passage aloud.', 'repeat-sentence': 'Listen to the sentence, then repeat it exactly.', 'describe-image': 'Describe the image in your own words.', 'retell-lecture': 'Listen to the lecture, then retell the main points.',
  'answer-short-question': 'Listen to the question and answer in one or a few words.', 'summarize-group-discussion': 'Listen to the discussion, then summarise what each speaker said.', 'respond-to-situation': 'Listen and read, then say what you would say in real life.',
  'listening-mcq-multiple': 'Choose every answer that is right. A wrong choice loses a mark.', 'listening-fill-blanks': 'Listen and type the missing words.', 'highlight-correct-summary': 'Choose the summary that matches the recording best.', 'listening-mcq-single': 'Choose the one best answer.',
  'select-missing-word': 'The recording ends with a beep. Choose the words that belong there.', 'highlight-incorrect-words': 'Tap each word that is different from what you hear.', wfd: 'Listen to the sentence and type it exactly.',
};
const BUTTON = 'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-extrabold text-white hover:bg-slate-800 disabled:opacity-40';
const SECOND = 'inline-flex items-center justify-center gap-2 rounded-xl border-2 px-6 py-3 text-sm font-extrabold';

export function SkillTest({ kind, no }: { kind: SkillKind; no: string }) {
  const { user, isUserLoading } = useUser();
  const [items, setItems] = useState<Item[] | null>(null), [failed, setFailed] = useState(false), [tries, setTries] = useState(0);
  useEffect(() => {
    if (!user) return;
    let live = true; setFailed(false);
    (async () => {
      const headers = { Authorization: `Bearer ${await user.getIdToken()}` };
      const banks = await Promise.all(SKILL_PLAN[kind].map(async s => { const r = await fetch(`/api/questions?type=${s.type}`, { headers }); if (!r.ok) throw new Error('load'); return [s.type, (await r.json()).questions] as const; }));
      if (live) setItems(pickTest<AnyQ>(kind, no, Object.fromEntries(banks)));
    })().catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, kind, no, tries]);

  const title = `${kind === 'speaking' ? 'Speaking' : 'Listening'} test ${no}`;
  return <div className="mx-auto max-w-3xl px-4 py-6">
    <Link href="/mock-tests" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft size={15} /> Mock tests</Link>
    <h1 className="mb-4 mt-1 text-2xl font-black tracking-tight md:text-3xl">{title}</h1>
    {!user && !isUserLoading ? <Link className={BUTTON} href={`/login?redirect=${encodeURIComponent(`/mock-tests/pte/${kind}/${no}`)}`}>Sign in to take this test</Link>
      : failed ? <div role="alert"><p className="mb-3 text-sm">The questions could not be loaded. Please check your connection.</p><button className={SECOND} onClick={() => setTries(n => n + 1)}>Try again</button></div>
        : !items ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading questions…</p>
          : !items.length ? <p>This test has no questions right now. Please try again later.</p>
            : kind === 'listening' ? <Listening items={items} title={title} /> : <Speaking items={items} title={title} />}
  </div>;
}

/** Asks the browser to confirm before the page closes, while answers would be lost. */
function useGuard(on: boolean) {
  useEffect(() => { if (!on) return; const stop = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', stop); return () => removeEventListener('beforeunload', stop); }, [on]);
}
function Before({ kind, lines, children }: { kind: SkillKind; lines: string[]; children: React.ReactNode }) {
  return <div className="rounded-2xl border bg-card p-6"><p className="font-bold">{skillCount(kind)} questions, about 15 minutes</p>
    <ul className="my-4 list-disc pl-5 space-y-1 text-sm">{SKILL_PLAN[kind].map(s => <li key={s.type}>{label(s.type)} ×{s.count}</li>)}</ul>
    <p className="font-bold">Before you start</p><ul className="mb-5 mt-2 list-disc pl-5 space-y-1 text-sm">{lines.map(l => <li key={l}>{l}</li>)}</ul>{children}</div>;
}
function Bar({ at, count }: { at: number; count: number }) {
  return <div className="mb-4 flex items-center gap-4 text-sm font-bold"><span>Question {at + 1} of {count}</span><progress className="h-2 flex-1 accent-slate-900" max={count} value={at} aria-label="Questions finished" /></div>;
}
function Stage({ run, speaking }: { run: ReturnType<typeof useSkillRun>; speaking: boolean }) {
  const text = stageText(run.stage, run.left, speaking);
  return text ? <div className={`my-4 flex flex-wrap items-center gap-3 rounded-xl p-4 text-sm font-bold ${run.stage === 'record' ? 'bg-rose-50 text-rose-800' : 'bg-blue-50 text-blue-900'}`}><span className="flex-1">{text}</span>
    {(run.stage === 'blocked' || run.stage === 'mic') && <button className={BUTTON} onClick={run.retry}>{run.stage === 'mic' ? 'Try again' : 'Play it now'}</button>}</div> : null;
}

/* ── Listening: free, checked at once, no AI ── */
const DICTATION = 'wfd', T: Th = theme('orange');
function Heard({ item: { step, q }, n, graded, show, status, onReport, onText }: { item: Item; n: number; graded: boolean; show: boolean; status?: React.ReactNode; onReport: (id: string, p: Progress) => void; onText: (id: string, t: string) => void }) {
  const [text, setText] = useState(''), report = useCallback((p: Progress) => onReport(q.id, p), [onReport, q.id]), props = { q, submitted: graded, t: T, onReport: report };
  // Every question stays on the page, hidden, so its answer is still there for the review.
  return <section className={`mb-4 rounded-2xl border bg-card p-5 ${show ? '' : 'hidden'}`}><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Question {n} · {label(step.type)}</p><p className="mt-2 text-sm text-muted-foreground">{HELP[step.type]}</p>{status}<div className="mt-4">
    {step.type === 'listening-mcq-multiple' && <MultiChoice {...props} multi />}{step.type === 'listening-mcq-single' && <MultiChoice {...props} multi={false} />}
    {step.type === 'highlight-correct-summary' && <SummaryChoice {...props} />}{step.type === 'select-missing-word' && <MissingWord {...props} />}
    {step.type === 'listening-fill-blanks' && <FillBlanks {...props} />}{step.type === 'highlight-incorrect-words' && <HighlightWords {...props} />}
    {step.type === DICTATION && <><textarea aria-label="Your answer" className="w-full rounded-xl border p-3 text-base" rows={3} value={text} disabled={graded} spellCheck={false} autoCorrect="off" autoCapitalize="off" placeholder="Type the sentence here…" onChange={e => { setText(e.target.value); onText(q.id, e.target.value); }} />
      {graded && <p className="mt-2 text-sm">Right answer: <b>{q.text}</b> ({scoreWfd(q.text, text).correctWords}/{scoreWfd(q.text, text).totalWords} words)</p>}</>}</div></section>;
}
function Listening({ items, title }: { items: Item[]; title: string }) {
  const { user } = useUser(), run = useSkillRun(() => {});
  const [at, setAt] = useState(-1), [take, setTake] = useState(0), [reports, setReports] = useState<Record<string, Progress>>({}), [texts, setTexts] = useState<Record<string, string>>({}), [result, setResult] = useState<{ got: number; of: number } | null>(null);
  const onReport = useCallback((id: string, p: Progress) => setReports(all => ({ ...all, [id]: p })), []), onText = useCallback((id: string, t: string) => setTexts(all => ({ ...all, [id]: t })), []);
  useGuard(at >= 0 && !result);
  const open = (i: number) => { setAt(i); scrollTo(0, 0); run.open({ audioUrl: items[i].q.audioUrl, look: items[i].step.look, prep: 0, record: 0 }); };
  const start = () => { setReports({}); setTexts({}); setResult(null); setTake(n => n + 1); void run.begin(false); open(0); };
  const finish = () => {
    run.close();
    const sum = items.reduce((t, { step, q }) => {
      const r = step.type === DICTATION ? scoreWfd(q.text, texts[q.id] ?? '') : null, m = r ? { got: r.correctWords, of: r.totalWords } : reports[q.id]?.answered ? reports[q.id].mark : { got: 0, of: outOf(q) };
      return { got: t.got + m.got, of: t.of + m.of };
    }, { got: 0, of: 0 });
    setResult(sum); setAt(-1); scrollTo(0, 0);
    if (user) recordPracticeResult(user.uid, { title, category: 'Listening', score: to90(sum.got, sum.of), maxScore: 90 });
  };
  if (at < 0 && !result) return <Before kind="listening" lines={['Use headphones in a quiet place.', 'Each recording starts by itself after 3 seconds and plays once.', 'You can’t go back to a question.', 'It is free. You see every right answer at the end.']}><button className={BUTTON} onClick={start}>Start the test</button></Before>;
  return <>{result ? <div className="mb-5 rounded-2xl border bg-card p-6" role="status"><p className="text-4xl font-black">{to90(result.got, result.of)}<span className="text-lg text-muted-foreground">/90</span></p><p className="mt-2 text-sm">You got {result.got} of {result.of} marks. This is a SmartLabs practice estimate. Summarize Spoken Text is not in this test, because it needs AI marking.</p><button className={`${SECOND} mt-4`} onClick={start}>Take it again</button></div> : <Bar at={at} count={items.length} />}
    {items.map((item, i) => <Heard key={item.q.id + take} item={item} n={i + 1} graded={!!result} show={!!result || i === at} status={i === at ? <Stage run={run} speaking={false} /> : undefined} onReport={onReport} onText={onText} />)}
    {!result && <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">You can’t come back to this question.</p><button className={BUTTON} onClick={() => (at === items.length - 1 ? finish() : open(at + 1))}>{at === items.length - 1 ? 'Finish and see my score' : 'Next question'}</button></div>}</>;
}

/* ── Speaking: recorded first, then marked by AI, 1 credit for each answer ── */
interface Said { id: string; blob: Blob | null; url: string; score?: SpeakingScore; error?: string }
const asked = ({ step, q }: Item) => String((step.type === 'answer-short-question' ? q.question : q.text ?? q.situation ?? q.transcript ?? q.describe) ?? '');
function Speaking({ items, title }: { items: Item[]; title: string }) {
  const { user } = useUser();
  const [at, setAt] = useState(0), [said, setSaid] = useState<Said[]>([]), [phase, setPhase] = useState<'intro' | 'run' | 'mark' | 'report'>('intro'), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const answers = useRef<Said[]>([]), credits = useCredits('speaking'), short = !!credits && !credits.unlimited && credits.remaining < items.length;
  useGuard(phase === 'run' || phase === 'mark');
  const run = useSkillRun(blob => {
    answers.current[at] = { id: crypto.randomUUID(), blob, url: blob ? URL.createObjectURL(blob) : '' };
    if (at + 1 < items.length) open(at + 1); else { run.close(); setSaid([...answers.current]); void mark(); }
  });
  const forget = () => answers.current.forEach(a => a.url && URL.revokeObjectURL(a.url));
  useEffect(() => forget, []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = (i: number) => { const { q, step } = items[i]; setAt(i); scrollTo(0, 0); run.open({ audioUrl: q.audioUrl, look: step.look, prep: step.prep, record: step.record }); };
  const start = async () => {
    setBusy(true); setError('');
    try { await run.begin(true); forget(); answers.current = []; setSaid([]); setPhase('run'); open(0); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const markOne = async (a: Said, item: Item) => {
    const form = new FormData(), text = item.step.type === 'answer-short-question' ? `Question: ${item.q.question}\nExpected answer: ${item.q.answer}` : asked(item);
    for (const [k, v] of Object.entries({ id: a.id, source: 'microphone', taskType: item.step.type, title: label(item.step.type), questionId: item.q.id, questionLabel: item.q.title || title, promptText: text })) form.set(k, v);
    form.set('audio', a.blob!, 'answer');
    await speakingRequest(user!, '', { method: 'POST', body: form });
    return (await (await speakingRequest(user!, `/${a.id}/score`, { method: 'POST' })).json()).score as SpeakingScore;
  };
  /** Three answers at a time. Called again, it marks only the ones that are still missing, with the same ids, so nothing is charged twice. */
  const mark = async () => {
    setPhase('mark'); scrollTo(0, 0);
    const all = answers.current, queue = all.map((_, i) => i).filter(i => all[i].blob && !all[i].score);
    await Promise.all([0, 1, 2].map(async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        try { all[i] = { ...all[i], score: await markOne(all[i], items[i]), error: undefined }; } catch (e) { all[i] = { ...all[i], error: (e as Error).message }; }
        setSaid([...all]);
      }
    }));
    setSaid([...all]); setPhase('report');
    if (!all.some(a => a.blob && !a.score)) recordPracticeResult(user!.uid, { title, category: 'Speaking', score: average(all.map(value)), maxScore: 90 });
  };
  const value = (a: Said) => Math.round(a.score?.overall ?? 0);

  if (phase === 'intro') return <Before kind="speaking" lines={['Use headphones and a microphone in a quiet place.', 'Recordings start by themselves and play once.', 'Speak after the beep.', 'Finish in one go. The test closes if you leave the page.', `AI marking uses 1 credit for each answer: up to ${items.length} credits. An unlimited package covers it. A skipped question uses none.`]}>
    <CreditsPill pool="speaking" />{error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}<div className="mt-4">{short ? <><p className="mb-3 text-sm">You need {items.length} credits to start this test.</p><Link className={BUTTON} href="/credits">Get more credits</Link></> : <button className={BUTTON} disabled={busy} onClick={() => void start()}>{busy ? 'Connecting your microphone…' : 'Start the test'}</button>}</div></Before>;
  if (phase === 'run') {
    const { step, q } = items[at];
    return <><Bar at={at} count={items.length} /><section key={q.id} className="rounded-2xl border bg-card p-5"><p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{label(step.type)}</p><p className="mt-2 text-sm text-muted-foreground">{HELP[step.type]}</p><Stage run={run} speaking />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {step.type === 'describe-image' && <img className="mx-auto max-h-[420px] rounded-xl" src={q.imageUrl} alt="Describe what this image shows" />}
      {['read-aloud', 'respond-to-situation'].includes(step.type) && <p className="text-lg leading-relaxed">{asked(items[at])}</p>}</section>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">You can’t come back to this question.</p>{run.stage === 'record' ? <button className={BUTTON} onClick={run.finish}>{at === items.length - 1 ? 'Finish the test' : 'I’m finished. Next'}</button> : <button className={SECOND} disabled={run.stage === 'beep'} onClick={run.finish}>Skip this question</button>}</div></>;
  }
  const spoken = said.filter(a => a.blob).length, ready = said.filter(a => a.score).length, missing = spoken - ready;
  if (phase === 'mark') return <div role="status" className="rounded-2xl border bg-card p-8 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin" /><p className="mt-3 font-bold">Marking your answers: {ready} of {spoken}</p><p className="mt-1 text-sm text-muted-foreground">This takes one to three minutes. Please keep this page open.</p></div>;
  return <>{missing ? <div role="alert" className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950"><p>{missing} answer{missing === 1 ? ' is' : 's are'} not marked yet, so there is no total score. You are not charged for {missing === 1 ? 'it' : 'them'}. Stay on this page to keep your recordings.</p><div className="mt-3 flex flex-wrap gap-3"><button className={BUTTON} onClick={() => void mark()}>Mark the rest</button><Link className={SECOND} href="/credits" target="_blank">See credits</Link></div></div>
    : <div role="status" className="mb-5 rounded-2xl border bg-card p-6"><p className="text-4xl font-black">{average(said.map(value))}<span className="text-lg text-muted-foreground">/90</span></p><p className="mt-2 text-sm">The average of your answers{spoken < said.length ? `. ${said.length - spoken} not answered, counted as 0` : ''}. A SmartLabs practice estimate, not an official Pearson score.</p><button className={`${SECOND} mt-4`} onClick={() => setPhase('intro')}>Take it again</button></div>}
    {said.map((a, i) => <details key={a.id} className="mb-3 rounded-2xl border bg-card p-4"><summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-bold"><span>{i + 1}. {label(items[i].step.type)}</span><span>{a.score ? `${value(a)}/90` : a.blob ? 'Not marked' : 'Skipped'}</span></summary><div className="mt-3 space-y-3 text-sm">
      {a.url && <audio controls preload="none" className="w-full" src={a.url} aria-label={`Your answer to question ${i + 1}`} />}{a.error && <p className="text-rose-600">{a.error}</p>}
      {a.score && <>{([['Content', a.score.content, a.score.contentFeedback], ['Oral fluency', a.score.fluency, a.score.fluencyFeedback], ['Pronunciation', a.score.pronunciation, a.score.pronunciationFeedback]] as const).map(([name, v, why]) => v === undefined ? null : <p key={name}><b>{name}: {Math.round(v)}/90.</b> {why}</p>)}{a.score.tips?.length > 0 && <ul className="list-disc pl-5">{a.score.tips.map(t => <li key={t}>{t}</li>)}</ul>}<p><b>What the AI heard:</b> {a.score.transcript || '—'}</p></>}
      {items[i].step.type !== 'describe-image' && <p><b>The question:</b> {asked(items[i])}</p>}</div></details>)}</>;
}
