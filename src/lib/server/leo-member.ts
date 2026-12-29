import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { expiryActive } from '@/lib/services/ai-credits';

export const no = (error: string, status: number, code?: string) => Response.json({ error, code }, { status });

/** The signed-in student with a package (or staff), or the reply that says no. */
export async function member(request: Request) {
  if (!adminAuth || !adminDb) return no('Server not configured.', 500);
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  const who = token ? await adminAuth.verifyIdToken(token).catch(() => null) : null;
  if (!who) return no('Please sign in again.', 401);
  const d = (await adminDb.collection('users').doc(who.uid).get()).data() ?? {};
  if (!['admin', 'developer', 'teacher'].includes(d.role) && !expiryActive(d.universalMonthlyExpiry)) return no('Leo is part of every package. Choose a package to work with him.', 403, 'NO_PLAN');
  return { uid: who.uid, email: who.email ?? null, account: d };
}
