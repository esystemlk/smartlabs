import React, { useEffect, useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { openStore, useAppConfig } from '@/lib/appConfig';
import { updateNeeded } from '@/lib/appUpdate';
import { GradientButton, OutlineButton } from './brand';
import { C } from '@/theme';

const LATER_KEY = 'sl.update.later';
const ASK_AGAIN_MS = 2 * 86_400_000;

/** "Update available" (can be skipped) or "Update needed" (the app is locked), set on smartlabs.lk. */
export function UpdatePopup() {
  const config = useAppConfig();
  const segments = useSegments() as string[];
  // Until the saved "Later" answer is read, assume it was pressed.
  const [later, setLater] = useState<{ version?: string; until: number }>({ until: Infinity });
  useEffect(() => {
    AsyncStorage.getItem(LATER_KEY).then((v) => setLater(v ? JSON.parse(v) : { until: 0 }), () => setLater({ until: 0 }));
  }, []);

  // shortcut: Google Play only, add the App Store link and versions when the iPhone app ships.
  if (Platform.OS !== 'android' || !config) return null;
  // Never cover a test or a task in progress; it shows when the student leaves that screen.
  if (segments[0] === 'mock' || segments[0] === 'practice') return null;

  const need = updateNeeded(config, Constants.expoConfig?.version ?? '0.0.0');
  if (!need) return null;
  const required = need === 'required';
  const snoozed = later.until === Infinity || (later.version === config.latestVersion && Date.now() < later.until);
  if (!required && snoozed) return null;

  const skip = () => {
    const answer = { version: config.latestVersion, until: Date.now() + ASK_AGAIN_MS };
    setLater(answer);
    AsyncStorage.setItem(LATER_KEY, JSON.stringify(answer)).catch(() => {});
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={required ? () => {} : skip}>
      <View style={s.backdrop} accessibilityViewIsModal>
        <View style={s.card}>
          <ScrollView contentContainerStyle={s.content} style={{ flexGrow: 0 }}>
            <View style={[s.icon, { backgroundColor: required ? C.yellowTint : C.tintBlue }]}>
              <Ionicons name={required ? 'lock-closed' : 'arrow-up-circle'} size={30} color={required ? C.yellowText : C.blue} />
            </View>
            <Text accessibilityRole="header" style={s.title}>{required ? 'Update needed' : 'Update available'}</Text>
            <Text style={s.body}>{config.updateMessage || (required ? 'This version no longer works. Update the app to keep practising.' : 'A new version is ready, with improvements and fixes.')}</Text>
          </ScrollView>
          <GradientButton label="Update now" onPress={openStore} />
          {required ? <Text style={s.note}>Your account, credits and results are safe.</Text> : <OutlineButton label="Later" onPress={skip} />}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,17,21,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, maxHeight: '100%', backgroundColor: C.white, borderRadius: 28, padding: 24, gap: 12 },
  content: { alignItems: 'center', gap: 10, paddingBottom: 8 },
  icon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: C.ink, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: C.slate, textAlign: 'center' },
  note: { fontSize: 13, color: C.slateLight, textAlign: 'center' },
});
