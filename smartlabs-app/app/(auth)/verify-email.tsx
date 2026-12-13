import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthScreen, AuthNotice } from '@/ui/auth';
import { useAuth } from '@/auth/AuthContext';
import { GradientButton } from '@/ui/brand';
import { C } from '@/theme';

/** Screen 5 — Email verification notice (shown right after sign-up). */
export default function VerifyEmail() {
  const { user, resendVerification, signOut } = useAuth();
  const router = useRouter();
  const [secs, setSecs] = useState(30);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timer.current = setInterval(() => setSecs((s) => (s <= 1 ? 0 : s - 1)), 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const resend = async () => {
    if (secs > 0) return;
    setNote(null);
    try {
      await resendVerification();
      setNote({ ok: true, text: 'Verification email sent. Check your inbox.' });
      setSecs(30);
    } catch {
      setNote({ ok: false, text: 'Could not send right now. Please try again shortly.' });
    }
  };

  const backToSignIn = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  return (
    <AuthScreen title="Check your inbox" subtitle={`We sent a verification link to ${user?.email ?? 'your email'}. Tap it to verify your account.`} onBack={backToSignIn}>
      {note ? <AuthNotice success={note.ok}>{note.text}</AuthNotice> : null}
      <GradientButton label="Continue to app" onPress={() => router.replace('/(tabs)')} />
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: secs > 0 }} onPress={resend} disabled={secs > 0} style={s.link}>
        <Text style={[s.linkText, secs > 0 && { color: C.slateLight }]}>{secs > 0 ? `Resend email in ${secs}s` : 'Resend email'}</Text>
      </Pressable>
    </AuthScreen>
  );
}

const s = StyleSheet.create({
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  linkText: { fontSize: 15, fontWeight: '800', color: C.blue },
});
