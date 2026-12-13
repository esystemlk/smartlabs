import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/auth/AuthContext';
import { GradientButton, AuthField } from '@/ui/brand';
import { AuthScreen, AuthNotice, draft } from '@/ui/auth';
import { mapAuthError } from '@/ui/social';
import { C } from '@/theme';

/** Screen 6 — Forgot Password. */
export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState(draft.email);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [loading, setLoading] = useState(false);
  const toLogin = () => router.replace('/(auth)/login');

  const onSubmit = async () => {
    setError('');
    setSentTo('');
    const to = email.trim();
    if (!to) return setError('Enter your email.');
    setLoading(true);
    try {
      await resetPassword(to);
      setSentTo(to);
    } catch (e) {
      // Same answer whether or not the account exists, so this screen can't be used to probe emails.
      if ((e as { code?: string })?.code === 'auth/user-not-found') setSentTo(to);
      else setError(mapAuthError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen title="Reset your password" subtitle="We’ll email you a link to choose a new one." onBack={toLogin}>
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
        returnKeyType="send"
        onSubmitEditing={onSubmit}
      />
      {error ? <AuthNotice>{error}</AuthNotice> : null}
      {sentTo ? <AuthNotice success>If an account exists for {sentTo}, the reset link is on its way. Check your inbox and spam.</AuthNotice> : null}
      <GradientButton label={sentTo ? 'Send again' : 'Send reset link'} onPress={onSubmit} loading={loading} />
      <Pressable accessibilityRole="button" onPress={toLogin} hitSlop={8} style={s.back}>
        <Text style={s.backText}>Back to sign in</Text>
      </Pressable>
    </AuthScreen>
  );
}

const s = StyleSheet.create({
  back: { alignSelf: 'center', minHeight: 32, justifyContent: 'center' },
  backText: { color: C.blue, fontWeight: '800', fontSize: 15 },
});
