import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, type Auth, type Persistence } from 'firebase/auth';
// `getReactNativePersistence` ships in firebase 10's RN build but is missing
// from the published type defs, so pull it off the namespace with a cast.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
import * as firebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firebaseConfig } from '@/config';

const getReactNativePersistence = (firebaseAuth as unknown as {
  getReactNativePersistence: (storage: unknown) => Persistence;
}).getReactNativePersistence;

/**
 * Firebase JS SDK initialised for React Native. `initializeAuth` with
 * AsyncStorage persistence keeps the user signed in across app restarts (the
 * default in-memory persistence would log them out every launch).
 */
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

/**
 * On launch Firebase re-checks a saved login online before it reports any user, and waits up to
 * 60 s per call, which leaves the app on its logo when the connection is poor. Failing those calls
 * after 2 s makes Firebase carry on with the saved login; it refreshes the session later by itself.
 */
const STARTUP_LIMIT_MS = 2000;
const realFetch = globalThis.fetch;
let giveUp: ReturnType<typeof setTimeout>;
const deadline = new Promise<never>((_, reject) => {
  giveUp = setTimeout(() => reject(new TypeError('Network request failed')), STARTUP_LIMIT_MS);
});
deadline.catch(() => {});
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const call = realFetch(input, init);
  return /^https:\/\/(identitytoolkit|securetoken)\.googleapis\.com\//.test(String(input)) ? Promise.race([call, deadline]) : call;
}) as typeof fetch;

let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  // Fast-refresh may re-run this file after auth is already initialised.
  const { getAuth } = require('firebase/auth');
  auth = getAuth(app);
}

auth.authStateReady().finally(() => {
  clearTimeout(giveUp);
  globalThis.fetch = realFetch;
});

export { app, auth };
export const db = getFirestore(app);
