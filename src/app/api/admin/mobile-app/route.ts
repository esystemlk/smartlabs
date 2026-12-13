import { NextResponse } from 'next/server';
import admin from 'firebase-admin';
import { adminDb, adminAuth } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The app subscribes to this topic and listens to this public doc (smartlabs-app/src/lib/notifications.ts, appConfig.ts).
const TOPIC = 'app-updates';
const ref = () => adminDb!.collection('site_settings').doc('mobile_app');
const PATHS = ['/(tabs)', '/(tabs)/practice', '/(tabs)/tests', '/(tabs)/progress', 'store'];
const VERSION = /^\d+\.\d+\.\d+$/;

interface SentNotification { id: string; title: string; body: string; path: string; at: number }

async function requireStaff(request: Request): Promise<{ uid: string; fcmToken?: string } | NextResponse> {
  if (!adminDb || !adminAuth) return NextResponse.json({ error: 'Server not configured.' }, { status: 500 });
  const header = request.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  let uid: string;
  try { uid = (await adminAuth.verifyIdToken(header.slice(7))).uid; }
  catch { return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 }); }
  const user = (await adminDb.collection('users').doc(uid).get()).data();
  if (!['admin', 'developer'].includes(user?.role ?? '')) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  return { uid, fcmToken: user?.fcmToken };
}

export async function GET(request: Request) {
  const staff = await requireStaff(request);
  if (staff instanceof NextResponse) return staff;
  const [config, phones] = await Promise.all([
    ref().get(),
    adminDb!.collection('users').where('fcmToken', '>', '').count().get(),
  ]);
  return NextResponse.json({ ...config.data(), phones: phones.data().count, hasPhone: !!staff.fcmToken });
}

export async function POST(request: Request) {
  const staff = await requireStaff(request);
  if (staff instanceof NextResponse) return staff;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (key: string, max: number) => (typeof body[key] === 'string' ? (body[key] as string).trim().slice(0, max) : '');
  const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
  const log = (type: string, details: object) =>
    adminDb!.collection('admin_actions').add({ type, performedBy: staff.uid, ...details, timestamp: new Date() }).catch(() => { /* best-effort */ });

  try {
    if (body.action === 'notify') {
      const title = text('title', 65), message = text('body', 240), path = text('path', 40);
      if (!title || !message) return bad('Please write a title and a message.');
      if (!PATHS.includes(path)) return bad('Choose what the notification opens.');
      if (body.test && !staff.fcmToken) return bad('No phone found for your account. Sign in to the app with this account, allow notifications, then try again.');

      const id = await admin.messaging().send({
        ...(body.test ? { token: staff.fcmToken! } : { topic: TOPIC }),
        notification: { title, body: message },
        data: { path },
        android: { priority: 'high', notification: { channelId: 'default' } },
      });

      if (!body.test) {
        // It has gone out: a failure from here on must not look like "try again".
        const sent: SentNotification = { id: id.split('/').pop()!, title, body: message, path, at: Date.now() };
        await adminDb!.runTransaction(async (t) => {
          const recent = ((await t.get(ref())).data()?.recent ?? []) as SentNotification[];
          t.set(ref(), { recent: [sent, ...recent].slice(0, 20) }, { merge: true });
        }).catch((e) => console.error('[mobile-app] could not save sent notification:', e));
        await log('app_notification', { title, body: message, path });
      }
      return NextResponse.json({ success: true });
    }

    if (body.action === 'update') {
      const latestVersion = text('latestVersion', 12), minVersion = text('minVersion', 12), updateMessage = text('updateMessage', 300);
      for (const v of [latestVersion, minVersion]) if (v && !VERSION.test(v)) return bad('Write versions like 1.2.0.');
      await ref().set({ latestVersion, minVersion, updateMessage }, { merge: true });
      await log('app_update_popup', { latestVersion, minVersion, updateMessage });
      return NextResponse.json({ success: true });
    }
    return bad('Unknown action.');
  } catch (e) {
    const code = (e as { code?: string }).code;
    console.error('[mobile-app] error:', e);
    if (code === 'messaging/registration-token-not-registered') return bad('That phone no longer has the app. Open the app on your phone once, then try again.');
    return NextResponse.json({ error: 'Could not complete that. Please try again.' }, { status: 500 });
  }
}
