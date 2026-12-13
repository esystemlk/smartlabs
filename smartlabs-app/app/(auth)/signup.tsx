import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthContext';
import { GradientButton, AuthField } from '@/ui/brand';
import { AuthScreen, AuthNotice, AuthTabs, draft } from '@/ui/auth';
import { SocialSignIn, mapAuthError } from '@/ui/social';
import { C } from '@/theme';

/** Screen 4 — Create Account. */
export default function SignUp() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(draft.email);
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError('');
    if (name.trim().length < 2) return setError('Enter your full name.');
    if (!email.trim()) return setError('Enter your email.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (!agree) return setError('Please accept the terms and privacy policy.');
    setLoading(true);
    try {
      await signUp(name.trim(), email.trim(), password);
      // Signed in now; the auth gate keeps this verification screen visible.
      router.replace('/(auth)/verify-email');
    } catch (e) {
      setError(mapAuthError(e));
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      title="Create your account"
      subtitle="One account for the app and smartlabs.lk."
      lead={<><AuthTabs active="signup" /><SocialSignIn onError={setError} /></>}
    >
      <AuthField label="Full name" icon="person-outline" value={name} onChangeText={setName} placeholder="Your full name" autoComplete="name" />
      <AuthField
        label="Email"
        icon="mail-outline"
        value={email}
        onChangeText={(v) => { draft.email = v; setEmail(v); }}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        autoCorrect={false}
        placeholder="you@example.com"
      />
      <AuthField label="Password" icon="lock-closed-outline" password value={password} onChangeText={setPassword} placeholder="At least 6 characters" autoComplete="new-password" />
      <View style={styles.terms}>
        <Pressable accessibilityRole="checkbox" accessibilityLabel="I agree to the terms and privacy policy" accessibilityState={{ checked: agree }} hitSlop={10} onPress={() => setAgree((v) => !v)} style={[styles.checkbox, agree && styles.checkboxOn]}>
          {agree ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
        </Pressable>
        <Text style={styles.termsText} onPress={() => setAgree((v) => !v)}>
          I agree to the{' '}
          <Text accessibilityRole="link" style={styles.termsLink} onPress={(e) => { e.stopPropagation(); WebBrowser.openBrowserAsync('https://www.smartlabs.lk/policies'); }}>terms and privacy policy</Text>
        </Text>
      </View>
      {error ? <AuthNotice>{error}</AuthNotice> : null}
      <GradientButton label="Create account" onPress={onSubmit} loading={loading} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  terms: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 },
  checkbox: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: C.faint, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: C.blue, borderColor: C.blue },
  termsText: { flex: 1, color: C.slate, fontSize: 13, lineHeight: 19 },
  termsLink: { color: C.blue, fontWeight: '700' },
});
