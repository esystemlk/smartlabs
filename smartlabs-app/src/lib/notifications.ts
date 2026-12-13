import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteField, doc, setDoc } from 'firebase/firestore';
import { db } from '@/firebase';

/**
 * - Study reminders, scheduled on the phone (no server needed): if the student stays away they get
 *   one on each of the days below. Opening the app moves the whole series forward again.
 * - News sent from smartlabs.lk (Admin > Mobile App), delivered by Firebase to everyone on TOPIC.
 * - An alert when an AI score finishes.
 *
 * The Settings switch turns off reminders and news.
 */
const NOTIF_KEY = (uid: string) => `sl.notif.${uid}`;
const TOPIC = 'app-updates'; // same name in the website's api/admin/mobile-app route

const REMINDERS: { day: number; title: string; body: string }[] = [
  { day: 1, title: 'Time for PTE practice 🎯', body: 'A few minutes today keeps your streak alive.' },
  { day: 2, title: 'Ready for a quick Read Aloud? 🎤', body: 'One speaking task takes about a minute.' },
  { day: 3, title: 'Your PTE score is waiting 📈', body: 'Three days without practice. Try one task today.' },
  { day: 5, title: 'Keep your writing sharp ✍️', body: 'Write one essay or summary and see your AI score.' },
  { day: 7, title: 'One week away', body: 'Come back with one short task. Your progress is saved.' },
  { day: 10, title: 'Train your ear 🎧', body: 'Write From Dictation is a quick way back into practice.' },
  { day: 14, title: 'Still aiming for your target score?', body: 'Two weeks is a long break. Start again with five minutes.' },
  { day: 21, title: 'See where you stand', body: 'Try a mock test and check your level today.' },
  { day: 30, title: 'We are here when you are ready 💙', body: 'Your Smart Labs practice is waiting for you.' },
];

// Show a banner even when the app is foregrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function remindersEnabled(uid?: string): Promise<boolean> {
  if (!uid) return true;
  try {
    const v = await AsyncStorage.getItem(NOTIF_KEY(uid));
    return v !== '0';
  } catch {
    return true;
  }
}

export async function ensurePermission(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return true;
  const { status: asked } = await Notifications.requestPermissionsAsync();
  return asked === 'granted';
}

async function androidChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'SmartLabs',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Call after sign-in, and with ask=false each time the app comes to the front (closing the permission box counts as that too). */
export async function initNotifications(uid: string, ask = true): Promise<void> {
  try {
    await androidChannel();
    if (!(await remindersEnabled(uid))) return;
    if (!(ask ? await ensurePermission() : (await Notifications.getPermissionsAsync()).granted)) return;
    await turnOnNotifications(uid);
  } catch {
    /* best effort */
  }
}

export async function turnOnNotifications(uid: string): Promise<void> {
  await Promise.all([scheduleReminders(), joinNews(uid).catch(() => {})]);
}

export async function turnOffNotifications(uid: string): Promise<void> {
  await cancelReminders();
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.unsubscribeFromTopicAsync(TOPIC),
    setDoc(doc(db, 'users', uid), { fcmToken: deleteField() }, { merge: true }),
  ]).catch(() => {});
}

/** 7 pm on each reminder day, counted from now. Reusing the same ids replaces the earlier ones. */
async function scheduleReminders(): Promise<void> {
  // Reminders set by app versions before 1.2.0.
  await Promise.all(['sl-daily', 'sl-comeback'].map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
  await Promise.all(REMINDERS.map(({ day, title, body }) => {
    const date = new Date();
    date.setDate(date.getDate() + day);
    date.setHours(19, 0, 0, 0);
    return Notifications.scheduleNotificationAsync({
      identifier: `sl-remind-${day}`,
      content: { title, body, data: { path: '/(tabs)/practice' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'default' },
    });
  }));
}

export async function cancelReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    /* ignore */
  }
}

/** Immediate local alert when an AI score is ready. */
export async function notifyScoreDone(overall: number, label: string): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Your AI score is ready ✅', body: `${label}: ${Math.round(overall)} / 90` },
      trigger: null,
    });
  } catch {
    /* ignore */
  }
}

// shortcut: Android only, when the iPhone app ships send it through Firebase's APNs support too.
async function joinNews(uid: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.subscribeToTopicAsync(TOPIC);
  const token = (await Notifications.getDevicePushTokenAsync()).data;
  // Used for "Test on my phone" and to count who can be reached.
  await setDoc(doc(db, 'users', uid), { fcmToken: token }, { merge: true });
}
