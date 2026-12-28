import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { AiBusyError, generateWithFailover } from '@/lib/gemini-fetch';
import { addNotes, cleanAsk, cleanReview, leoDay, leoPrompt, LEO_DAILY, LEO_SYSTEM, type LeoNote } from '@/lib/leo';
import { getCachedScore, putCachedScore, scoreCacheKey } from '@/lib/score-cache';
import { expiryActive } from '@/lib/services/ai-credits';
import { logAiCall } from '@/lib/services/ai-usage.service';

// Leo, the coach in PTE Studio. Only for students with an active package (and staff). Never uses a credit.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const no = (error: string, status: number, code?: string) => Response.json({ error, code }, { status });
const notebook = (uid: string) => adminDb!.collection('pte_leo').doc(uid); // server only: the rules deny it to browsers

/** The signed-in student with a package, or the reply that says no. */
async function member(request: Request) {
  if (!adminAuth || !adminDb) return no('Server not configured.', 500);
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  const who = token ? await adminAuth.verifyIdToken(token).catch(() => null) : null;
  if (!who) return no('Please sign in again.', 401);
  const d = (await adminDb.collection('users').doc(who.uid).get()).data() ?? {};
  if (!['admin', 'developer', 'teacher'].includes(d.role) && !expiryActive(d.universalMonthlyExpiry)) return no('Leo is part of every package. Choose a package to work with him.', 403, 'NO_PLAN');
  return { uid: who.uid, email: who.email ?? null };
}

export async function GET(request: Request) {
  const who = await member(request);
  if (who instanceof Response) return who;
  const d = (await notebook(who.uid).get()).data();
  return Response.json({ notes: d?.notes ?? [], left: LEO_DAILY - (d?.day === leoDay(Date.now()) ? d.used : 0) }, { headers: { 'Cache-Control': 'no-store' } });
}

/** Empties the student's own notebook. The daily count stays. */
export async function DELETE(request: Request) {
  const who = await member(request);
  if (who instanceof Response) return who;
  await notebook(who.uid).set({ notes: [] }, { merge: true });
  return Response.json({ notes: [] });
}

export async function POST(request: Request) {
  const who = await member(request);
  if (who instanceof Response) return who;
  const ask = cleanAsk(await request.json().catch(() => null));
  if (!ask) return no('Leo needs an answer to review.', 400);

  const day = leoDay(Date.now()), ref = notebook(who.uid);
  // Per student, because the review also looks at their earlier mistakes.
  const key = scoreCacheKey('pte-leo', 'v1', [who.uid, ask.task, ask.question, ask.answer, ask.right]);
  const before = await getCachedScore<object>(key);
  if (before) return Response.json({ review: before });

  // Counted before the AI is asked, so many requests at once cannot pass the limit.
  const notes = await adminDb!.runTransaction(async tx => {
    const d = (await tx.get(ref)).data(), used = d?.day === day ? d.used : 0;
    if (used >= LEO_DAILY) return null;
    tx.set(ref, { day, used: used + 1 }, { merge: true });
    return (d?.notes ?? []) as LeoNote[];
  });
  if (!notes) return no(`Leo has reviewed ${LEO_DAILY} answers for you today. He is ready again tomorrow.`, 429, 'DAILY_LIMIT');

  const log = (o: object) => void logAiCall({ userId: who.uid, email: who.email, ip: null, task: 'leo', keyLabel: 'FAILOVER', keyIndex: 0, model: null, success: false, isRateLimit: false, error: null, timestamp: new Date(), ...o }).catch(() => {});
  try {
    const r = await generateWithFailover({
      contents: [{ role: 'user', parts: [{ text: leoPrompt(ask, notes) }] }], systemInstruction: { parts: [{ text: LEO_SYSTEM }] },
      generationConfig: { temperature: 0.2, maxOutputTokens: 8192, responseMimeType: 'application/json' }, deadlineMs: 50_000, attemptMs: 25_000,
      validate: t => !!cleanReview(t, ask.answer),
    });
    log({ keyLabel: r.keyLabel, keyIndex: r.keyIndex, model: r.model, success: true });
    const review = cleanReview(r.text, ask.answer)!;
    await adminDb!.runTransaction(async tx => {
      const d = (await tx.get(ref)).data();
      tx.set(ref, { notes: addNotes(d?.notes ?? [], review.fixes, ask.task, Date.now()) }, { merge: true });
    });
    await putCachedScore(key, 'pte-leo', review);
    return Response.json({ review });
  } catch (e) {
    const busy = e instanceof AiBusyError;
    log({ isRateLimit: busy, error: busy ? 'AI_BUSY' : String((e as Error)?.message ?? e) });
    if (!busy) console.error('[leo]', e);
    // A review that never came is not counted.
    await adminDb!.runTransaction(async tx => { const d = (await tx.get(ref)).data(); if (d?.day === day && d.used > 0) tx.set(ref, { used: d.used - 1 }, { merge: true }); }).catch(() => {});
    return no('Leo is very busy right now. Please try again in a moment.', 503, 'AI_BUSY');
  }
}
