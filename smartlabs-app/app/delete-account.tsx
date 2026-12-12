import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteUser } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { useAppLayout } from '@/ui/layout';
import { API_BASE_URL } from '@/config';
import { C, SHADOW } from '@/theme';

/**
 * In-app account deletion (App Store 5.1.1(v), Google Play data deletion).
 * Marks the profile for staff to purge the rest (same 30-day policy as
 * smartlabs.lk/delete-account), then deletes the sign-in itself.
 */
export default function DeleteAccount() {
  const router = useRouter();
  const layout = useAppLayout(640);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = typed.trim().toUpperCase() === 'DELETE';

  const run = async () => {
    const user = auth.currentUser;
    if (!user || !ready) return;
    setBusy(true);
    setError('');
    try {
      await setDoc(doc(db, 'users', user.uid), { deletionRequestedAt: new Date(), deletionSource: 'app' }, { merge: true });
      await AsyncStorage.removeItem(`sl.attempts.${user.uid}`);
      await deleteUser(user); // the auth listener then sends the app back to the welcome screen
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(code === 'auth/requires-recent-login'
        ? 'For your safety, log out, log back in, then delete your account straight away.'
        : (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={[s.content, layout.content]} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={s.round}><Ionicons name="arrow-back" size={20} color={C.ink} /></Pressable>
        <Text style={s.title}>Delete account</Text>
        <View style={s.card}>
          <Text style={s.lead}>This permanently deletes your SmartLabs account, on the app and on smartlabs.lk.</Text>
          {['Your login and profile', 'Practice history, scores and mock results', 'Any unused credits, which cannot be refunded'].map((t) => (
            <View key={t} style={s.row}><Ionicons name="close-circle" size={18} color={C.redText} /><Text style={s.rowText}>{t}</Text></View>
          ))}
          <Text style={s.small}>Payment records are kept as the law requires. The rest is removed within 30 days.</Text>
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`${API_BASE_URL}/delete-account`)}><Text style={s.link}>Read the full policy</Text></Pressable>
        </View>
        <Text style={s.label}>Type DELETE to confirm</Text>
        <TextInput accessibilityLabel="Type DELETE to confirm" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} style={s.input} placeholder="DELETE" placeholderTextColor={C.faint} />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ready || busy }} disabled={!ready || busy} onPress={run} style={[s.btn, { opacity: !ready || busy ? 0.45 : 1 }]}>
          {busy ? <ActivityIndicator color={C.white} /> : <Text style={s.btnText}>Delete my account</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingTop: 12, paddingBottom: 32, gap: 14 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  title: { fontSize: 26, fontWeight: '800', color: C.ink },
  card: { backgroundColor: C.white, borderRadius: 24, padding: 18, gap: 10, ...SHADOW, shadowOpacity: 0.06 },
  lead: { fontSize: 15, fontWeight: '700', color: C.ink, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowText: { flex: 1, fontSize: 14, color: C.ink },
  small: { fontSize: 12, color: C.slate, lineHeight: 18 },
  link: { color: C.blue, fontWeight: '800', fontSize: 14 },
  label: { fontSize: 13, fontWeight: '700', color: C.slate, marginTop: 4 },
  input: { height: 52, borderRadius: 18, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.white, paddingHorizontal: 16, fontSize: 16, fontWeight: '700', color: C.ink },
  error: { color: C.redText, fontSize: 13, fontWeight: '600' },
  btn: { height: 54, borderRadius: 27, backgroundColor: C.redText, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: C.white, fontSize: 15, fontWeight: '800' },
});
