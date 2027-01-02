import { NextResponse, after } from 'next/server';
import { randomUUID } from 'crypto';
import admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase-admin';
import { verifyAuthed } from '@/lib/api-auth';
import { getMockCredits } from '@/lib/mock-credits';
import { FREE_MOCK_LIMIT } from '@/lib/mock-packages';
import { FULL_BANKS } from '@/lib/full-mock-bank';
import { fullMockNo, fullMockId, fullMockSessionId, attemptMockNo, FULL_MOCKS_LIVE, FULL_TASKS, PARTS, aggregateFullScores, speakingTask, type FullAttempt, type FullAnswer } from '@/lib/full-mock';
import { scoreFullQuestion } from '@/lib/full-mock-scoring';
import { hasMockAiKey } from '@/lib/mock-ai-context';
import { serverError } from '@/lib/site-errors';
import { pushMockReport } from '@/lib/server/studio-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const BUCKET = 'smart-labs-ekk8j.firebasestorage.app';
const attempts = () => adminDb!.collection('pte_full_mock_attempts');
const records = (id: string) => attempts().doc(id).collection('responses');
const aiReady = hasMockAiKey;
class ExamError extends Error { constructor(message: string, public status = 400) { super(message); } }
const empty = (a: FullAnswer) => Array.isArray(a) ? !a.length : !a.trim();

function startClock(a: FullAttempt, now: number) {
  const q = a.questions[a.current];
  if (!q) { a.status = 'submitted'; return; }
  const spec = FULL_TASKS.find(t => t.type === q.type)!;
  a.questionStartedAt = now;
  // Audio has a server-side allowance; response timing starts separately on the play action.
  a.questionEndsAt = spec.respond ? Math.min(a.partEndsAt, now + (spec.prepare+spec.respond+(speakingTask(q.type) && q.type !== 'read-aloud' && q.type !== 'describe-image' ? 210 : 0))*1000) : a.partEndsAt;
}
function next(a: FullAttempt, now: number, index = a.current+1) {
  const oldPart = a.questions[a.current]?.part;
  a.current = index;
  if (a.questions[index] && a.questions[index].part !== oldPart) a.partEndsAt = now + PARTS[a.questions[index].part].seconds*1000;
  startClock(a,now);
}
function sync(a: FullAttempt, now: number) {
  if (a.status !== 'in_progress') return;
  if (now >= a.expiresAt) { a.current = a.questions.length; a.status = 'submitted'; return; }
  if (now > a.partEndsAt) {
    const part = a.questions[a.current]?.part;
    const nextPart = a.questions.findIndex(q => q.part > (part ?? 2));
    next(a,now,nextPart < 0 ? a.questions.length : nextPart);
  } else if (now > a.questionEndsAt+15000) next(a,now);
}
async function owned(id: string, uid: string, role: string, allowStaff = false) {
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) throw new ExamError('Invalid attempt ID.');
  const snap = await attempts().doc(id).get();
  if (!snap.exists) throw new ExamError('Attempt not found.',404);
  const a = snap.data() as FullAttempt;
  if (a.userId !== uid && !(allowStaff && ['admin','developer','teacher'].includes(role))) throw new ExamError('This attempt belongs to another student.',403);
  return a;
}
function studentQuestion(source: Record<string, any>, type: string) {
  const d = source.data;
  const result: Record<string, any> = { audioUrl: source.audioUrl || '', imageUrl: source.imageUrl || '' };
  // Explicit allowlist: answer keys and listening reference transcripts never reach an active exam.
  if (type === 'read-aloud') result.text = d.text;
  if (type === 'respond-to-situation') result.text = d.situation;
  if (type === 'write-essay') result.text = d.topic ?? d.text;
  if (d.passage) result.text = d.passage;
  if (type === 'listening-fill-blanks' || type === 'highlight-incorrect-words') result.text = d.transcript;
  if (d.question && !speakingTask(type)) result.question = d.question;
  if (d.options) result.options = d.options;
  if (d.summaries) result.summaries = d.summaries;
  if (d.blanks) result.blanks = d.blanks.map((b: any) => ({ id: b.id, options: b.options }));
  if (type === 'fill-blanks') result.wordBank = [...d.correctWords,...d.extraWords].sort();
  if (type === 'reorder-paragraphs') result.paragraphs = d.paragraphs.map((text: string,i: number) => ({ id:d.paragraphIds[i],text })).sort((a: any,b: any)=>a.id.localeCompare(b.id));
  return result;
}
// Staff test mode: the correct answer for a question, built server-side so the key never reaches the browser.
// Speaking tasks have no recording, so they are scored as skipped.
// Fits most topics and has a few mistakes on purpose, so the review has something to correct.
const TEST_ESSAY = `This question is widely discussed today, and people have strong opinions on both sides. I largely agree with the statement, although I accept that there are good arguments against it. This essay explains my position with reasons and examples.

Firstly, the change would bring clear benefits to ordinary people. When goverments invest in services that everybody can use, daily life becomes cheaper, safer and healthier. For example, many cities that planned carefully now have cleaner air and shorter journeys, and local businesses have grown as a result. These gains are shared by the whole community rather than by a small group.

On the other hand, critics argue that such plans is expensive and take many years to finish. This concern is reasonable, because public money is limited and mistakes are difficult to repair. However, the cost of doing nothing is often higher. If a problem is ignored, it usually becomes larger, and the next generation must pay for it.

In addition, a balanced approach can reduce the risks. Leaders could begin with small projects, measure the results, and listen to the people who are affected before they expand the programme.

In conclusion, I believe that the advantages are greater than the disadvantages. With careful planning and honest communication, society can enjoy the benefits while keeping the costs under control.`;
/** What a test fill puts in for one question. Spoken answers are recordings made for testing; Repeat Sentence uses its own recording. */
async function testFill(q: { id: string; type: string }, source: any): Promise<{ answer?: FullAnswer; audioPath?: string }> {
  if (!speakingTask(q.type)) return { answer:autoAnswer(q.type,source?.data || {}) };
  const path = q.type === 'repeat-sentence' ? decodeURIComponent(/\/o\/([^?]+)/.exec(source?.audioUrl || '')?.[1] || '') : `full-mock-fill/${q.id}.mp3`;
  return path && (await admin.storage().bucket(BUCKET).file(path).exists())[0] ? { audioPath:path } : { answer:'' };
}
function autoAnswer(type: string, d: Record<string, any>): FullAnswer {
  if (type === 'rw-fill-blanks') return d.blanks.map((b: any) => b.correctAnswer);
  if (type === 'fill-blanks' || type === 'listening-fill-blanks') return d.correctWords.map((w: string) => w.split('|')[0]);
  if (type === 'reorder-paragraphs') return d.paragraphIds;
  if (type === 'mcq-multiple' || type === 'listening-mcq-multiple') return d.correctAnswers;
  if (type === 'highlight-incorrect-words') return d.transcript.map((w: string, i: number) => d.incorrectWords.includes(w) ? i : -1).filter((n: number) => n >= 0);
  if (type === 'write-from-dictation') return d.text;
  if (type === 'swt' || type === 'summarize-spoken-text') return d.sampleAnswer || 'Admin test answer.';
  if (type === 'write-essay') return TEST_ESSAY;
  if (speakingTask(type)) return '';
  return String(d.correctSummaryId ?? d.correctAnswer ?? '');
}
async function state(id: string, canReview: boolean) {
  const ref = attempts().doc(id);
  const a = await adminDb!.runTransaction(async tx => {
    const snap = await tx.get(ref); const a = snap.data() as FullAttempt;
    const before = JSON.stringify(a); sync(a,Date.now());
    if (before !== JSON.stringify(a)) tx.set(ref,a);
    return a;
  });
  const assessed = new Set(a.scoredIndices || []);
  const pending = a.questions.map((_,i) => i).filter(i => i < a.current && !assessed.has(i));
  const current = a.questions[a.current];
  const r = current ? (await records(id).doc(String(a.current)).get()).data() : undefined;
  let review;
  if (a.status === 'scored' && canReview) {
    const responseSnap = await records(id).get();
    const map = new Map(responseSnap.docs.map(d => [Number(d.id),d.data()]));
    const bucket = admin.storage().bucket(BUCKET);
    review = await Promise.all(a.questions.map(async (q,i) => {
      const row = map.get(i) || {};
      const audioUrl = row.audioPath ? (await bucket.file(row.audioPath).getSignedUrl({ action:'read', expires: Date.now()+60*60*1000 }))[0] : '';
      return { ...q, index:i, answer: row.answer ?? '', audioUrl, score: row.score, source: row.source?.data || {}, imageUrl: row.source?.imageUrl || '', referenceAudioUrl: row.source?.audioUrl || '', lecturerNote: row.lecturerNote || '' };
    }));
  }
  return { id, mock:attemptMockNo((a as any).mockId), status:a.status, current:a.current, total:a.questions.length, serverNow:Date.now(),
    partEndsAt:a.partEndsAt, questionStartedAt:a.questionStartedAt, questionEndsAt:a.questionEndsAt,
    pending, scored:a.current-pending.length, results:a.results || null,
    question: current && r ? { ...current, ...studentQuestion(r.source,current.type), answer:r.answer ?? '', played:!!r.played, audioPath: r.audioPath || '', responseStartsAt: r.responseStartsAt || 0 } : null,
    ...(review ? { review } : {}),
  };
}
export async function GET(req: Request) {
  try {
    const auth = await verifyAuthed(req);
    if (!auth.ok) return NextResponse.json({error:auth.error},{status:auth.status});
    const id = new URL(req.url).searchParams.get('attemptId');
    if (id) { await owned(id,auth.uid,auth.role,true); return NextResponse.json({...await state(id,true),canAnnotate:['admin','developer','teacher'].includes(auth.role)}); }
    if (new URL(req.url).searchParams.get('review') === '1') {
      if (!['admin','developer','teacher'].includes(auth.role)) throw new ExamError('Lecturer access required.',403);
      const list = await attempts().orderBy('createdAt','desc').limit(100).get();
      const users = [...new Set(list.docs.map(d=>d.data().userId as string))];
      const profiles = users.length ? await adminDb!.getAll(...users.map(uid=>adminDb!.collection('users').doc(uid))) : [];
      const names = new Map(profiles.map(p=>[p.id,p.data()?.displayName || p.data()?.email || p.id]));
      return NextResponse.json({attempts:list.docs.map(d=>({id:d.id,userId:d.data().userId,student:names.get(d.data().userId),status:d.data().status,createdAt:d.data().createdAt,results:d.data().results || null,mock:attemptMockNo(d.data().mockId)}))});
    }
    const mock = fullMockNo(new URL(req.url).searchParams.get('mock'));
    const [credits, slot, history] = await Promise.all([
      getMockCredits(auth.uid), adminDb!.collection('pte_full_mock_sessions').doc(fullMockSessionId(auth.uid,mock)).get(),
      attempts().where('userId','==',auth.uid).get(),
    ]);
    // Mocks may hold different numbers of each task type; show this mock's real counts.
    const tasks = FULL_TASKS.map(t => ({ ...t, count: FULL_BANKS[mock].filter(q => q.type === t.type).length }));
    return NextResponse.json({ credits, aiReady:aiReady(), attemptId:slot.data()?.attemptId || null, tasks, total:FULL_BANKS[mock].length, parts:PARTS, staff:['admin','developer','teacher'].includes(auth.role), admin:['admin','developer'].includes(auth.role),
      history: history.docs.filter(d => attemptMockNo(d.data().mockId) === mock && !d.data().replacedAt).map(d => ({ id:d.id, status:d.data().status, createdAt:d.data().createdAt, results:d.data().results || null })).sort((a,b)=>b.createdAt-a.createdAt).slice(0,20) });
  } catch(e) { return failure(e); }
}
function failure(e: unknown) {
  if (!(e instanceof ExamError)) { console.error('[full-mock]',e instanceof Error ? e.message : 'Unexpected error'); after(() => serverError('server','Full mock',e)); }
  return NextResponse.json({ error:e instanceof ExamError ? e.message : 'The exam service is unavailable. Your saved progress is safe.' },{status:e instanceof ExamError ? e.status : 503});
}
export async function POST(req: Request) {
  try {
    const auth = await verifyAuthed(req);
    if (!auth.ok) return NextResponse.json({error:auth.error},{status:auth.status});
    const { uid,role } = auth;
    if (req.headers.get('content-type')?.includes('multipart/form-data')) {
      const form = await req.formData();
      const id = String(form.get('attemptId') || ''); const index = Number(form.get('index'));
      const a = await owned(id,uid,role);
      const file = form.get('audio');
      if (!(file instanceof File) || !file.size || file.size > 8*1024*1024 || !/^audio\/(webm|ogg|mp4|mpeg|wav)/.test(file.type)) throw new ExamError('A valid audio recording up to 8 MB is required.');
      if (a.status !== 'in_progress' || a.current !== index || !speakingTask(a.questions[index]?.type) || Date.now() > a.questionEndsAt+15000) throw new ExamError('This recording window has closed.',409);
      const audioPath = `full-mock-responses/${uid}/${id}/${index}-${randomUUID()}`;
      await admin.storage().bucket(BUCKET).file(audioPath).save(Buffer.from(await file.arrayBuffer()),{metadata:{contentType:file.type}});
      await adminDb!.runTransaction(async tx => {
        const snap = await tx.get(attempts().doc(id)); const latest = snap.data() as FullAttempt;
        if (latest.current !== index || latest.status !== 'in_progress') throw new ExamError('Question already completed.',409);
        tx.update(records(id).doc(String(index)),{audioPath});
      });
      return NextResponse.json({audioPath});
    }
    const body = await req.json();
    if (body.action === 'start') {
      // Validate all source documents BEFORE any debit. No guessed media URLs or partial exams.
      const mock = fullMockNo(body.mock);
      const FULL_BANK = FULL_BANKS[mock];
      // Counts per type can differ between mocks, but every task type must be present. Unreleased mocks are staff-only (for testing).
      const staff = ['admin','developer','teacher'].includes(role);
      if ((!FULL_MOCKS_LIVE.includes(mock) && !staff) || FULL_TASKS.some(t => !FULL_BANK.some(q => q.type === t.type))) throw new ExamError(`Mock ${mock} is not ready yet. No mock credit has been used.`,409);
      const docs = await adminDb!.getAll(...FULL_BANK.map(q => adminDb!.collection('pte_questions').doc(q.id)));
      const problems = docs.filter((d,i) => !d.exists || d.data()?.taskType !== FULL_BANK[i].type || !d.data()?.data || ('localPath' in FULL_BANK[i].item && !d.data()?.audioUrl && !d.data()?.imageUrl) || ('imagePath' in FULL_BANK[i].item && !d.data()?.imageUrl));
      if (problems.length) throw new ExamError(`Mock ${mock} is not ready: some question documents or media are missing. Please contact Smart Labs.`,409);
      const newRef = attempts().doc();
      const session = adminDb!.collection('pte_full_mock_sessions').doc(fullMockSessionId(uid,mock));
      const userRef = adminDb!.collection('users').doc(uid);
      const id = await adminDb!.runTransaction(async tx => {
        const [slot,user] = await Promise.all([tx.get(session),tx.get(userRef)]);
        const existingId = slot.data()?.attemptId;
        let replaced: FirebaseFirestore.DocumentReference | null = null;
        if (existingId) {
          const existing = await tx.get(attempts().doc(existingId));
          // Starting again names the attempt it replaces, so a double tap cannot take two credits.
          const replace = body.restart === existingId && existing.data()?.status === 'in_progress';
          if (existing.exists && existing.data()?.status !== 'scored' && !replace) return existingId as string;
          if (replace) replaced = existing.ref;
        }
        if (!aiReady()) throw new ExamError('AI marking is temporarily unavailable. No mock credit has been used. Please contact Smart Labs.',503);
        const d = user.data() || {};
        const unlimited = ['admin','developer','teacher'].includes(d.role) || (d.mockMonthlyExpiry?.toMillis?.() || 0)>Date.now() || (d.bundleExpiry?.toMillis?.() || 0)>Date.now();
        if (!unlimited) {
          if ((d.mockPaidCredits || 0)>0) tx.update(userRef,{mockPaidCredits:d.mockPaidCredits-1});
          else if ((d.mockFreeUsed || 0)<FREE_MOCK_LIMIT) tx.update(userRef,{mockFreeUsed:(d.mockFreeUsed || 0)+1});
          else throw new ExamError('You need one mock credit to start this exam. AI practice credits cannot be used.',402);
        }
        const now = Date.now();
        const a: FullAttempt = { userId:uid, status:'in_progress', createdAt:now, current:0,
          questions:FULL_BANK.map(q => ({id:q.id,type:q.type,part:FULL_TASKS.find(t=>t.type===q.type)!.part})),
          partEndsAt:now+PARTS[0].seconds*1000,questionStartedAt:now,questionEndsAt:0,expiresAt:now+4*60*60*1000 };
        startClock(a,now);
        tx.set(newRef,{...a,mockId:fullMockId(mock),weightVersion:'pearson-average-v1-half-percent',creditCharged:!unlimited});
        docs.forEach((doc,i) => {
          const source=doc.data()!;
          if (FULL_BANK[i].type==='reorder-paragraphs') source.data={...source.data,paragraphIds:source.data.paragraphs.map(()=>randomUUID())};
          tx.set(newRef.collection('responses').doc(String(i)),{source,answer:'',played:false});
        });
        if (replaced) tx.update(replaced,{replacedAt:now}); // kept, only hidden from the student's list
        tx.set(session,{attemptId:newRef.id});
        return newRef.id;
      });
      return NextResponse.json(await state(id,false));
    }
    const id = String(body.attemptId || '');
    // Staff may re-mark a student's finished mock, so they also drive its scoring loop.
    const a = await owned(id,uid,role,['note','rescore','score','finish'].includes(body.action));
    if (body.action === 'rescore') {
      const part = body.part === 'essay' ? 'essay' : 'all';
      const staff = ['admin','developer','teacher'].includes(role);
      const indices = a.questions.map((_,i) => i).filter(i => part === 'all' || a.questions[i].type === 'write-essay');
      if (!indices.length) throw new ExamError('This mock has no essay to re-mark.');
      await adminDb!.runTransaction(async tx => {
        const ref = attempts().doc(id); const latest = (await tx.get(ref)).data() as any;
        if (latest.status !== 'scored') throw new ExamError('Only finished mocks can be re-marked.',409);
        // shortcut: students get one re-mark per part to cap AI cost; staff are unlimited.
        if (!staff && latest.rescored?.[part]) throw new ExamError('This part has already been re-marked once. Ask your lecturer if it still looks wrong.',409);
        indices.forEach(i => tx.update(records(id).doc(String(i)),{score:admin.firestore.FieldValue.delete()}));
        tx.update(ref,{status:'submitted',scoredIndices:(latest.scoredIndices || []).filter((i: number) => !indices.includes(i)),[`rescored.${part}`]:Date.now()});
      });
      return NextResponse.json(await state(id,false));
    }
    if (body.action === 'note') {
      if (!['admin','developer','teacher'].includes(role) || a.status !== 'scored') throw new ExamError('Lecturer access is required.',403);
      if (!Number.isInteger(body.index) || body.index<0 || body.index>=a.questions.length || typeof body.note !== 'string' || body.note.length>5000) throw new ExamError('Invalid review note.');
      await records(id).doc(String(body.index)).update({lecturerNote:body.note,reviewedBy:uid,reviewedAt:Date.now()});
      return NextResponse.json({ok:true});
    }
    if (body.action === 'score') {
      const index = body.index;
      if (!Number.isInteger(index) || index<0 || index>=a.current) throw new ExamError('Only completed questions can be scored.');
      const ref = records(id).doc(String(index)); const lease = randomUUID();
      const claim = await adminDb!.runTransaction(async tx => {
        const [row,lock] = await Promise.all([tx.get(ref),tx.get(attempts().doc(id).collection('locks').doc('scoring'))]);
        const r = row.data()!;
        if (r.score) return null;
        if ((lock.data()?.until || 0)>Date.now()) return null;
        tx.set(attempts().doc(id).collection('locks').doc('scoring'),{lease,until:Date.now()+300000});
        return r;
      });
      if (claim) {
        try {
          const score = await scoreFullQuestion(a.questions[index].type,claim.source,claim.answer ?? '',claim.audioPath,req.headers.get('Authorization')!)
            .catch(e => { after(() => serverError('marking',`Full mock ${attemptMockNo((a as any).mockId)}`,e,a.userId,`question ${index+1}, ${a.questions[index].type}`)); throw new ExamError('Marking this answer failed. It will be tried again.',503); });
          await adminDb!.runTransaction(async tx => {
            const attemptRef=attempts().doc(id);
            const latest=await tx.get(attemptRef);
            const scoredIndices=[...new Set([...(latest.data()?.scoredIndices || []),index])];
            tx.update(ref,{score,scoredAt:Date.now()});
            tx.update(attemptRef,{scoredIndices});
          });
        } finally {
          await adminDb!.runTransaction(async tx => {
            const lockRef = attempts().doc(id).collection('locks').doc('scoring');
            const lock = await tx.get(lockRef);
            if (lock.data()?.lease === lease) tx.delete(lockRef);
          });
        }
      }
      return NextResponse.json({ok:true});
    }
    if (body.action === 'finish') {
      const current = await state(id,false);
      if (current.status === 'in_progress') throw new ExamError('Complete the exam before requesting results.',409);
      if (current.pending.length) return NextResponse.json({...current,ready:false});
      const rows = await records(id).get();
      const results = aggregateFullScores(a.questions.map((q,i) => ({type:q.type,score:rows.docs.find(d=>d.id===String(i))!.data().score})));
      await attempts().doc(id).update({results,status:'scored',scoredAt:Date.now()});
      if (a.status !== 'scored') after(() => pushMockReport(a.userId,attemptMockNo((a as any).mockId),id));
      return NextResponse.json({...await state(id,true),ready:true,canAnnotate:['admin','developer','teacher'].includes(role)});
    }
    if (!['save','play','respond','autofill'].includes(body.action)) throw new ExamError('Unknown exam action.');
    if (body.action === 'autofill' && !['admin','developer','teacher'].includes(role)) throw new ExamError('Staff access is required.',403);
    const all = body.action === 'autofill' && body.all === true; // fill every empty answer and hand the test in
    if (all && !['admin','developer'].includes(role)) throw new ExamError('Admin access is required.',403);
    const index = body.index;
    if (!Number.isInteger(index) || index<0 || index>=a.questions.length) throw new ExamError('Invalid question index.');
    if (body.action === 'save' && !(typeof body.answer === 'string' && body.answer.length<20000 || Array.isArray(body.answer) && body.answer.length<250 && body.answer.every((v: unknown) => typeof v === 'string' && v.length<2000 || typeof v === 'number' && Number.isInteger(v)))) throw new ExamError('Invalid answer.');
    const fills = new Map<number, Record<string, any>>();
    if (body.action === 'autofill' && a.status === 'in_progress') {
      const rows = new Map((await records(id).get()).docs.map(d => [Number(d.id),d.data()]));
      await Promise.all(a.questions.map(async (q,i) => {
        const row = rows.get(i);
        if (!row || (all ? i < a.current || row.audioPath || row.answer?.length : i !== index)) return; // fill-all keeps what the admin answered
        const fill: Record<string, any> = { ...await testFill(q,row.source),savedAt:Date.now(),autofilledBy:uid };
        // Answers that need no AI are marked at once, so only the AI answers are left to wait for.
        if (all && !speakingTask(q.type) && !['swt','write-essay','summarize-spoken-text'].includes(q.type)) fill.score = await scoreFullQuestion(q.type,row.source,fill.answer as FullAnswer,undefined,'');
        fills.set(i,fill);
      }));
    }
    await adminDb!.runTransaction(async tx => {
      const ref = attempts().doc(id); const rowRef = records(id).doc(String(index));
      const [snap,row] = await Promise.all([tx.get(ref),tx.get(rowRef)]);
      const latest = snap.data() as FullAttempt; const now = Date.now();
      if (latest.status !== 'in_progress' || latest.current !== index) return; // repeat saves are idempotent
      if (all) {
        fills.forEach((fill,i) => tx.update(records(id).doc(String(i)),fill));
        latest.scoredIndices = [...new Set([...(latest.scoredIndices || []),...[...fills].filter(([,f]) => f.score).map(([i]) => i)])];
        latest.current = latest.questions.length; latest.status = 'submitted';
        tx.set(ref,latest,{merge:true});return;
      }
      if (now > latest.expiresAt || now > latest.partEndsAt+5000 || now > latest.questionEndsAt+15000) {
        sync(latest,now);tx.set(ref,latest,{merge:true});return;
      }
      if (body.action === 'respond') {
        if (!row.data()?.source?.audioUrl || !row.data()?.played) throw new ExamError('Reference playback is required before recording.',409);
        if (!row.data()?.responseStartsAt && speakingTask(latest.questions[index].type)) {
          const spec = FULL_TASKS.find(t=>t.type===latest.questions[index].type)!;
          const startsAt = now+spec.prepare*1000;
          tx.update(rowRef,{responseStartsAt:startsAt});
          latest.questionEndsAt = Math.min(latest.partEndsAt,startsAt+spec.respond*1000);
        }
      } else if (body.action === 'autofill') {
        tx.update(rowRef,fills.get(index)!);
        next(latest,now);
      } else if (body.action === 'play') {
        if (!row.data()?.source?.audioUrl || row.data()?.played) return;
        tx.update(rowRef,{played:true});
      } else {
        if (now <= Math.min(latest.partEndsAt+5000,latest.questionEndsAt+15000)) tx.update(rowRef,{answer:body.answer,savedAt:now});
        if (body.advance) next(latest,now);
      }
      sync(latest,now);
      tx.set(ref,latest,{merge:true});
    });
    return NextResponse.json(await state(id,false));
  } catch(e) { return failure(e); }
}
