import { adminDb } from '@/lib/firebase-admin';
import { AiBusyError, generateWithFailover } from '@/lib/gemini-fetch';
import { leoDay } from '@/lib/leo';
import { aboutStudent, chatContents, CHAT_DAILY, CHAT_DAYS, CHAT_MESSAGES, CHAT_SYSTEM, cleanReply, MAX_TEXT, photoType, SENT, type ChatMessage, type Sent } from '@/lib/leo-chat';
import { member, no } from '@/lib/server/leo-member';
import { logAiCall } from '@/lib/services/ai-usage.service';
import { detectSpeakingAudio } from '@/lib/speaking-recordings';

// Leo's chat in PTE Studio. For package students and staff. Photos and recordings go to the AI and are never saved.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_FILE = 4 * 1024 * 1024; // Vercel refuses bigger requests
const ID = /^[\w-]{20,60}$/;
// Server only: no Firestore rule opens these to browsers. PTE Studio's daily clean-up deletes them after 30 quiet days.
const chats = () => adminDb!.collection('pte_leo_chats'), counter = (uid: string) => adminDb!.collection('pte_leo').doc(uid);
const ms = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) || 0 : (v as { toDate?: () => Date } | null)?.toDate?.().getTime() ?? 0);
const json = (o: object) => Response.json(o, { headers: { 'Cache-Control': 'no-store' } });
const mine = async (id: string, uid: string) => { const d = ID.test(id) ? (await chats().doc(id).get()).data() : null; return d?.uid === uid && d.expiresAt > Date.now() ? d : null; };

/** Without an id: the student's chats, newest first. With one: that chat. */
export async function GET(request: Request) {
  const who = await member(request);
  if (who instanceof Response) return who;
  const id = new URL(request.url).searchParams.get('id');
  if (id) { const chat = await mine(id, who.uid); return chat ? json({ messages: chat.messages }) : no('This chat is no longer here.', 404); }
  const [list, count] = await Promise.all([chats().where('uid', '==', who.uid).select('title', 'at', 'expiresAt').get(), counter(who.uid).get()]), d = count.data();
  return json({ chats: list.docs.map(x => ({ id: x.id, ...(x.data() as { title: string; at: number; expiresAt: number }) })).filter(x => x.expiresAt > Date.now()).sort((a, b) => b.at - a.at), left: CHAT_DAILY - (d?.chatDay === leoDay(Date.now()) ? d.chats : 0) });
}

async function about(uid: string, account: FirebaseFirestore.DocumentData) {
  const [scores, mocks, book] = await Promise.all([
    adminDb!.collection('test_results').where('userId', '==', uid).select('testId', 'testType', 'score', 'completedAt').get(),
    adminDb!.collection('pte_full_mock_attempts').where('userId', '==', uid).select('status', 'createdAt', 'results').get(), counter(uid).get()]);
  return aboutStudent({
    target: Number(account.targetScore) || 0, exam: ms(account.examDate), notes: book.data()?.notes ?? [],
    scores: scores.docs.map(d => d.data()).filter(d => d.testType === 'PTE Academic').map(d => ({ type: String(d.testId), score: Number(d.score), at: ms(d.completedAt) })),
    mocks: mocks.docs.map(d => d.data()).filter(d => d.status === 'scored' && d.results).map(d => ({ at: ms(d.createdAt), results: d.results })),
  }, Date.now());
}

export async function POST(request: Request) {
  const who = await member(request);
  if (who instanceof Response) return who;
  const form = await request.formData().catch(() => null), id = String(form?.get('chat') ?? '');
  if (!form || !ID.test(id)) return no('Please open the chat again.', 400);
  const ref = chats().doc(id);
  if (form.get('delete') === 'yes') { if (await mine(id, who.uid)) await ref.delete(); return json({ ok: true }); }

  const text = String(form.get('text') ?? '').trim(), blobs = form.getAll('file').filter((x): x is File => x instanceof Blob);
  if (text.length > MAX_TEXT) return no(`Please keep a message under ${MAX_TEXT} characters.`, 400);
  if (blobs.reduce((n, b) => n + b.size, 0) > MAX_FILE) return no(blobs.length > 1 ? 'The photo and the recording are too big together. Keep them under 4 MB.' : 'Choose a file smaller than 4 MB.', 413);
  const files: { mimeType: string; data: string }[] = [], isPhoto = (f: { mimeType: string }) => f.mimeType.startsWith('image/');
  for (const blob of blobs) {
    const bytes = new Uint8Array(await blob.arrayBuffer()), mimeType = photoType(bytes) ?? (bytes.length > 800 ? detectSpeakingAudio(bytes, blob.type) : null);
    if (!mimeType) return no('Leo can open photos (JPG, PNG, WebP) and audio (MP3, M4A, WAV, OGG, WebM).', 415);
    if (files.some(f => isPhoto(f) === isPhoto({ mimeType }))) return no('Send one photo and one recording at a time.', 400);
    files.push({ mimeType, data: Buffer.from(bytes).toString('base64') });
  }
  files.sort((a, b) => Number(isPhoto(b)) - Number(isPhoto(a))); // the photo first: it is usually the question
  if (!text && !files.length) return no('Write a message first.', 400);
  const kind: Sent | undefined = files.length > 1 ? 'both' : files[0] && (isPhoto(files[0]) ? 'photo' : 'audio');

  const old = (await ref.get()).data();
  if (old && old.uid !== who.uid) return no('This chat is no longer here.', 404);
  const before: ChatMessage[] = old?.messages ?? [];
  if (before.length >= CHAT_MESSAGES) return no('This chat is full. Please start a new chat. Leo still knows your record.', 409, 'CHAT_FULL');

  // Counted before the AI is asked, so many requests at once cannot pass the limit.
  const day = leoDay(Date.now()), count = counter(who.uid);
  const used = await adminDb!.runTransaction(async tx => {
    const d = (await tx.get(count)).data(), n = d?.chatDay === day ? d.chats : 0;
    if (n >= CHAT_DAILY) return null;
    tx.set(count, { chatDay: day, chats: n + 1 }, { merge: true });
    return n + 1;
  });
  if (!used) return no(`You have sent Leo ${CHAT_DAILY} messages today. He is ready again tomorrow.`, 429, 'DAILY_LIMIT');

  const log = (o: object) => void logAiCall({ userId: who.uid, email: who.email, ip: null, task: 'leo-chat', keyLabel: 'FAILOVER', keyIndex: 0, model: null, success: false, isRateLimit: false, error: null, timestamp: new Date(), ...o }).catch(() => {});
  try {
    const r = await generateWithFailover({
      contents: chatContents(before, text, files), systemInstruction: { parts: [{ text: `${CHAT_SYSTEM}\n\nTHE STUDENT'S RECORD\n${await about(who.uid, who.account)}` }] },
      generationConfig: { temperature: 0.3, maxOutputTokens: 8192, responseMimeType: 'application/json' }, deadlineMs: 50_000, attemptMs: 28_000,
      validate: t => !!cleanReply(t, kind),
    });
    log({ keyLabel: r.keyLabel, keyIndex: r.keyIndex, model: r.model, success: true });
    const { reply, seen, marking } = cleanReply(r.text, kind)!, at = Date.now();
    const pair: ChatMessage[] = [{ from: 'student', text, at, ...(kind ? { file: kind, seen } : {}) }, { from: 'leo', text: reply, at, marking }];
    await adminDb!.runTransaction(async tx => {
      const d = (await tx.get(ref)).data();
      tx.set(ref, { uid: who.uid, title: d?.title ?? (text.replace(/\s+/g, ' ').slice(0, 60) || SENT[kind!].replace('a', 'A')), at, expiresAt: at + CHAT_DAYS * 86_400_000, messages: [...(d?.messages ?? []), ...pair] });
    });
    return json({ messages: pair, left: CHAT_DAILY - used });
  } catch (e) {
    const busy = e instanceof AiBusyError;
    log({ isRateLimit: busy, error: busy ? 'AI_BUSY' : String((e as Error)?.message ?? e) });
    if (!busy) console.error('[leo-chat]', e);
    // A reply that never came is not counted.
    await adminDb!.runTransaction(async tx => { const d = (await tx.get(count)).data(); if (d?.chatDay === day && d.chats > 0) tx.set(count, { chats: d.chats - 1 }, { merge: true }); }).catch(() => {});
    return no('Leo is very busy right now. Your message is still here. Please send it again in a moment.', 503, 'AI_BUSY');
  }
}
