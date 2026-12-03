import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { verifyAuthed } from '@/lib/api-auth';
import { LEAD_STATUSES } from '@/lib/stall-leads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COL = 'stall_leads';

/** Students' contact details: admins and developers only. */
async function allow(request: Request) {
  const a = await verifyAuthed(request);
  if (!a.ok) return NextResponse.json({ error: a.error }, { status: a.status });
  if (!['admin', 'developer'].includes(a.role)) return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  return null;
}

/** GET → every enquiry, newest first. shortcut: newest 2000 in one go; page it beyond that. */
export async function GET(request: Request) {
  const no = await allow(request); if (no) return no;
  const snap = await adminDb!.collection(COL).orderBy('createdAt', 'desc').limit(2000).get();
  const leads = snap.docs.map(d => ({ ...d.data(), id: d.id, createdAt: d.data().createdAt?.toMillis?.() ?? 0 }));
  return NextResponse.json({ leads }, { headers: { 'Cache-Control': 'no-store' } });
}

/** PATCH { id, status } */
export async function PATCH(request: Request) {
  const no = await allow(request); if (no) return no;
  const { id, status } = await request.json().catch(() => ({}));
  if (typeof id !== 'string' || !/^[\w-]+$/.test(id) || !LEAD_STATUSES.includes(status)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const ref = adminDb!.collection(COL).doc(id);
  if (!(await ref.get()).exists) return NextResponse.json({ error: 'This student was deleted.' }, { status: 404 });
  await ref.update({ status });
  return NextResponse.json({ ok: true });
}

/** DELETE ?id= */
export async function DELETE(request: Request) {
  const no = await allow(request); if (no) return no;
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[\w-]+$/.test(id)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  await adminDb!.collection(COL).doc(id).delete();
  return NextResponse.json({ ok: true });
}
