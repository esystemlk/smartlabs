import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from '@/firebase';
import type { UpdateSettings } from './appUpdate';

export interface NewsItem { id: string; title: string; body: string; path: string; at: number }
export interface AppConfig extends UpdateSettings { updateMessage?: string; recent?: NewsItem[] }

/** Live settings from smartlabs.lk > Admin > Mobile App. Null until loaded or when offline. */
export function useAppConfig(): AppConfig | null {
  const [config, setConfig] = useState<AppConfig | null>(null);
  useEffect(() => onSnapshot(doc(db, 'site_settings', 'mobile_app'), (s) => setConfig((s.data() as AppConfig) ?? null), () => {}), []);
  return config;
}

export const openStore = () =>
  Linking.openURL('market://details?id=lk.smartlabs.app').catch(() => Linking.openURL('https://play.google.com/store/apps/details?id=lk.smartlabs.app'));

const SEEN_KEY = 'sl.news.seen';
export const markNewsSeen = (latest: NewsItem) => AsyncStorage.setItem(SEEN_KEY, latest.id);

/** True while the newest message has not been opened in the Notifications screen. */
export function useUnreadNews(): boolean {
  const latest = useAppConfig()?.recent?.[0]?.id;
  const [seen, setSeen] = useState<string | null | undefined>(undefined);
  useFocusEffect(useCallback(() => { AsyncStorage.getItem(SEEN_KEY).then(setSeen); }, []));
  return !!latest && seen !== undefined && seen !== latest;
}

const PATHS = ['/(tabs)', '/(tabs)/practice', '/(tabs)/tests', '/(tabs)/progress'] as const;
/** Where a tapped message leads. Anything unknown opens Home. */
export function newsTarget(path: unknown): (typeof PATHS)[number] | 'store' {
  return path === 'store' ? 'store' : PATHS.find((p) => p === path) ?? '/(tabs)';
}
