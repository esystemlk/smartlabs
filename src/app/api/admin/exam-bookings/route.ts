import { NextResponse } from 'next/server';
import { getStorage } from 'firebase-admin/storage';
import { adminDb } from '@/lib/firebase-admin';
import { verifyAuthed } from '@/lib/api-auth';
import { firebaseConfig } from '@/firebase/config';
import { BOOKING_STATUSES } from '@/lib/exam-booking';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COL = 'exam_bookings';
const file = (path: string) => getStorage().bucket(firebaseConfig.storageBucket).file(path);
const validId = (id: unknown): id is string => typeof id === 'string' && /^[\w-]+$/.test(id);

/** Passport data: admins and developers only. */
async function allow(request: Request) {
  const a = await verifyAuthed(request);
  if (!a.ok) return NextResponse.json({ error: a.error }, { status: a.status });
  if (!['admin', 'developer'].includes(a.role)) return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  return null;
}

/** GET → every booking, newest first. GET ?passport=id → a 10-minute link to that passport file. */
export async function GET(request: Request) {
  const no = await allow(request); if (no) return no;
  const id = new URL(request.url).searchParams.get('passport');
  if (id !== null) {
    const d = validId(id) ? (await adminDb!.collection(COL).doc(id).get()).data() : undefined;
    if (!d?.passportPath) return NextResponse.json({ error: 'No passport file.' }, { status: 404 });
    const [url] = await file(d.passportPath).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 10 * 60 * 1000 });
    return NextResponse.json({ url }, { headers: { 'Cache-Control': 'no-store' } });
  }
  // shortcut: newest 2000 in one go; page it beyond that.
  const snap = await adminDb!.collection(COL).orderBy('createdAt', 'desc').limit(2000).get();
  const bookings = snap.docs.map(d => ({ ...d.data(), id: d.id, createdAt: d.data().createdAt?.toMillis?.() ?? 0 }));
  return NextResponse.json({ bookings }, { headers: { 'Cache-Control': 'no-store' } });
}

/** PATCH { id, status?, examDate?, remarks? } */
export async function PATCH(request: Request) {
  const no = await allow(request); if (no) return no;
  const { id, status, examDate, remarks } = await request.json().catch(() => ({}));
  const update: Record<string, string> = {};
  if (status !== undefined) { if (!BOOKING_STATUSES.includes(status)) return NextResponse.json({ error: 'Invalid status.' }, { status: 400 }); update.status = status; }
  if (examDate !== undefined) { if (examDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return NextResponse.json({ error: 'Invalid exam date.' }, { status: 400 }); update.examDate = examDate; }
  if (remarks !== undefined) update.remarks = String(remarks).slice(0, 1000);
  if (!validId(id) || !Object.keys(update).length) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const ref = adminDb!.collection(COL).doc(id);
  if (!(await ref.get()).exists) return NextResponse.json({ error: 'This booking was deleted.' }, { status: 404 });
  await ref.update(update);
  return NextResponse.json({ ok: true });
}

/** DELETE ?id= → removes the booking and its passport file. */
export async function DELETE(request: Request) {
  const no = await allow(request); if (no) return no;
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!validId(id)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const ref = adminDb!.collection(COL).doc(id);
  const d = (await ref.get()).data();
  if (d?.passportPath) await file(d.passportPath).delete({ ignoreNotFound: true });
  await ref.delete();
  return NextResponse.json({ ok: true });
}
