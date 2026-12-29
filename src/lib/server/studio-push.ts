import admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase-admin';

/** "Your mock report is ready" for students who turned on notifications in PTE Studio, which saves these records (its src/lib/server/push.ts). Never throws. */
export async function pushMockReport(uid: string, mock: string, attemptId: string) {
  try {
    const [devices, prefs] = await Promise.all([adminDb!.collection('pte_push_devices').where('uid', '==', uid).get(), adminDb!.collection('pte_push').doc(uid).get()]);
    if (devices.empty || prefs.data()?.off?.includes('mock')) return;
    const data = { kind: 'mock', title: 'Your mock report is ready', body: `Mock ${mock} is marked. See your scores and what to work on next.`, url: `/mocks/full/${mock}?attempt=${attemptId}` };
    await admin.messaging().sendEach(devices.docs.map(d => ({ token: d.data().token, data, webpush: { headers: { TTL: '86400', Urgency: 'high' } } })));
  } catch (e) { console.error('[studio-push]', (e as Error).message); }
}
