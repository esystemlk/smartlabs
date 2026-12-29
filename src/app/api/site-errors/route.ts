import { adminAuth } from '@/lib/firebase-admin';
import { cleanReport, trackError } from '@/lib/site-errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// shortcut: counted per server instance, move to Firestore if one account ever floods the list.
const sent = new Map<string, { from: number; n: number }>();
const TEN_MINUTES = 600_000, MOST = 30;

/** Browsers of signed-in students report the errors they show (smartlabs.lk mocks and all of PTE Studio). */
export async function POST(request: Request) {
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  const who = token && adminAuth ? await adminAuth.verifyIdToken(token).catch(() => null) : null;
  if (!who) return Response.json({ error: 'Please sign in again.' }, { status: 401 });
  const now = Date.now(), s = sent.get(who.uid);
  if (sent.size > 5000) sent.clear();
  if (!s || now - s.from > TEN_MINUTES) sent.set(who.uid, { from: now, n: 1 });
  else if (++s.n > MOST) return Response.json({ ok: false }, { status: 429 });
  const report = cleanReport(await request.json().catch(() => null), who.uid, request.headers.get('User-Agent') ?? '', now);
  if (!report) return Response.json({ error: 'Not an error report.' }, { status: 400 });
  await trackError(report);
  return Response.json({ ok: true });
}
