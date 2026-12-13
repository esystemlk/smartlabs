import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/auth/AuthContext';
import { GradientButton, AuthField } from '@/ui/brand';
import { AuthScreen, AuthNotice, AuthTabs, draft } from '@/ui/auth';
import { SocialSignIn, mapAuthError } from '@/ui/social';
import { C } from '@/theme';

/** Screen 3 — Sign In. */
export default function Login() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState(draft.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setError(mapAuthError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Use the same account as smartlabs.lk."
      lead={<><AuthTabs active="login" /><SocialSignIn onError={setError} /></>}
    >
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
      <AuthField
        label="Password"
        icon="lock-closed-outline"
        password
        value={password}
        onChangeText={setPassword}
        placeholder="Your password"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
      />
      <Pressable accessibilityRole="button" onPress={() => router.push('/(auth)/forgot-password')} style={styles.forgot} hitSlop={8}>
        <Text style={styles.forgotText}>Forgot password?</Text>
      </Pressable>
      {error ? <AuthNotice>{error}</AuthNotice> : null}
      <GradientButton label="Sign in" onPress={onSubmit} loading={loading} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', minHeight: 28, justifyContent: 'center' },
  forgotText: { color: C.blue, fontSize: 14, fontWeight: '700' },
});
