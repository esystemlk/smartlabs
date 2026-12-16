import { NextResponse } from 'next/server';
import admin from 'firebase-admin';
import { getStorage } from 'firebase-admin/storage';
import { adminDb } from '@/lib/firebase-admin';
import { firebaseConfig } from '@/firebase/config';
import { readBooking } from '@/lib/exam-booking';

export const runtime = 'nodejs';

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const MAX = 4 * 1024 * 1024; // the page shrinks photos to fit Vercel's 4.5 MB request limit

/** Checks the file really is the type it claims (magic bytes), not just its name. */
function sniff(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b.subarray(0, 4).toString('hex') === '89504e47') return 'image/png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (b.subarray(0, 4).toString() === '%PDF') return 'application/pdf';
  return null;
}

// shortcut: per-server limit, slows form spam only; move to Firestore if abuse shows up.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(ip) ?? []).filter(t => t > now - 60 * 60 * 1000);
  if (list.length >= 20) return true;
  hits.set(ip, [...list, now]);
  return false;
}

/** Public: a student sends the /exambooking form (multipart: data JSON + passport file). */
export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (limited(ip)) return NextResponse.json({ error: 'Too many forms were sent. Please try again later.' }, { status: 429 });
  const form = await request.formData().catch(() => null);
  let body: Record<string, unknown> | null = null;
  try { body = JSON.parse(String(form?.get('data') ?? '')); } catch { /* bad JSON */ }
  if (!form || !body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (body.website) return NextResponse.json({ ok: true }); // hidden box that only bots fill in

  const r = readBooking(body);
  if ('error' in r) return NextResponse.json(r, { status: 400 });
  const file = form.get('passport');
  const bad = { field: 'passport', error: 'Please add a clear JPG, PNG, WebP or PDF of your passport (up to 4 MB after upload).' };
  if (!(file instanceof File) || file.size < 1000 || file.size > MAX) return NextResponse.json(bad, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) return NextResponse.json(bad, { status: 415 });
  if (!adminDb) return NextResponse.json({ error: 'Please try again in a moment.' }, { status: 500 });

  const key = /^[0-9a-f-]{36}$/.test(String(body.key)) ? String(body.key) : null;
  const ref = key ? adminDb.collection('exam_bookings').doc(key) : adminDb.collection('exam_bookings').doc();
  // Not under any public storage rule: only the Admin SDK (our server) can read it.
  const passportPath = `exam-bookings/${ref.id}/passport.${TYPES[type]}`;
  try {
    if ((await ref.get()).exists) return NextResponse.json({ ok: true }); // a retry after a dropped connection
    await getStorage().bucket(firebaseConfig.storageBucket).file(passportPath).save(bytes, { resumable: false, metadata: { contentType: type, cacheControl: 'private, no-store' } });
    await ref.create({ ...r.booking, passportPath, status: 'new', examDate: '', remarks: '', createdAt: admin.firestore.FieldValue.serverTimestamp() });
  } catch (e) {
    if ((e as { code?: number }).code !== 6) { // 6 = already saved by the first try
      console.error('[exam-booking]', e);
      return NextResponse.json({ error: 'We could not save your details. Please try again.' }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}
