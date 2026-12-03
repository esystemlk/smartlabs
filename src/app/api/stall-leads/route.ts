import { NextResponse } from 'next/server';
import admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase-admin';
import { readLead } from '@/lib/stall-leads';

export const runtime = 'nodejs';

// shortcut: per-server limit, slows form spam only. Generous because everyone at the stall shares one Wi-Fi address.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(ip) ?? []).filter(t => t > now - 10 * 60 * 1000);
  if (list.length < 60) list.push(now);
  else return true;
  hits.set(ip, list);
  return false;
}

/** Public: a student sends the QR enquiry form. `key` makes a retry on a bad connection save only once. */
export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (limited(ip)) return NextResponse.json({ error: 'Too many forms were sent. Please try again in a few minutes.' }, { status: 429 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (body.website) return NextResponse.json({ ok: true }); // hidden box that only bots fill in
  const r = readLead(body);
  if ('error' in r) return NextResponse.json(r, { status: 400 });
  if (!adminDb) return NextResponse.json({ error: 'Please try again in a moment.' }, { status: 500 });

  const key = /^[0-9a-f-]{36}$/.test(String(body.key)) ? String(body.key) : null;
  const ref = key ? adminDb.collection('stall_leads').doc(key) : adminDb.collection('stall_leads').doc();
  try {
    await ref.create({ ...r.lead, status: 'new', createdAt: admin.firestore.FieldValue.serverTimestamp() });
  } catch (e) {
    if ((e as { code?: number }).code !== 6) { // 6 = already saved by the first try
      console.error('[stall-leads]', e);
      return NextResponse.json({ error: 'We could not save your details. Please try again.' }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}
