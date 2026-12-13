import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '@/auth/AuthContext';
import { C } from '@/theme';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const extra = (Constants.expoConfig?.extra ?? {}) as any;

// Official multicolour Google "G".
const GoogleG = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </Svg>
);

function GoogleButtonShell({ onPress, loading, disabled }: { onPress?: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.googleBtn, { opacity: disabled || loading ? 0.55 : pressed ? 0.9 : 1 }]}
    >
      {loading ? <ActivityIndicator color={C.navy} /> : (
        <>
          <GoogleG />
          <Text style={styles.googleText}>Continue with Google</Text>
        </>
      )}
    </Pressable>
  );
}

function WebGoogleButton({ onError }: { onError: (m: string) => void }) {
  const { signInWithGoogleWeb } = useAuth();
  const [loading, setLoading] = useState(false);
  const go = async () => {
    onError('');
    setLoading(true);
    try {
      await signInWithGoogleWeb();
    } catch (e) {
      onError(mapAuthError(e));
    } finally {
      setLoading(false);
    }
  };
  return <GoogleButtonShell onPress={go} loading={loading} />;
}

/**
 * Native (Android/iOS) Google sign-in via Google Play Services — no browser
 * redirect, so it avoids the "invalid_request" the web OAuth flow hits on a
 * standalone build. The library is required lazily so it never loads on web.
 */
function NativeGoogleButton({ onError }: { onError: (m: string) => void }) {
  const { signInWithGoogleIdToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const go = async () => {
    onError('');
    setLoading(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { GoogleSignin } = require('@react-native-google-signin/google-signin');
      GoogleSignin.configure({ webClientId: extra.googleWebClientId });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // The library resolves with type 'cancelled' (it does not throw) when the picker is closed.
      if ((await GoogleSignin.signIn()).type === 'cancelled') return;
      const { idToken } = await GoogleSignin.getTokens();
      if (!idToken) throw new Error('Google did not return an ID token.');
      await signInWithGoogleIdToken(idToken);
    } catch (e) {
      const code = (e as { code?: string })?.code ?? '';
      // Silently ignore the user cancelling the picker.
      if (code !== 'SIGN_IN_CANCELLED' && code !== '-5' && code !== 'CANCELED') {
        onError(mapAuthError(e));
      }
    } finally {
      setLoading(false);
    }
  };
  return <GoogleButtonShell onPress={go} loading={loading} />;
}

const NATIVE_GOOGLE_READY = !!(Platform.OS === 'ios' ? extra.googleIosClientId : extra.googleAndroidClientId);

/** Sign in with Apple, iOS only (App Store 4.8 when another social login is offered). */
function AppleButton({ onError }: { onError: (m: string) => void }) {
  const { signInWithAppleIdToken } = useAuth();
  const [available, setAvailable] = useState(false);
  React.useEffect(() => {
    if (Platform.OS !== 'ios') return;
    require('expo-apple-authentication').isAvailableAsync().then(setAvailable).catch(() => {});
  }, []);
  if (!available) return null;
  const Apple = require('expo-apple-authentication');
  const go = async () => {
    try {
      const Crypto = require('expo-crypto');
      const rawNonce = Crypto.randomUUID();
      const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const r = await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL], nonce });
      if (!r.identityToken) throw new Error('Apple did not return a sign-in token.');
      const name = [r.fullName?.givenName, r.fullName?.familyName].filter(Boolean).join(' ');
      await signInWithAppleIdToken(r.identityToken, rawNonce, name || undefined);
    } catch (e) {
      if ((e as { code?: string })?.code !== 'ERR_REQUEST_CANCELED') onError(mapAuthError(e));
    }
  };
  return (
    <Apple.AppleAuthenticationButton
      buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={Apple.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={24}
      style={{ width: '100%', height: 48 }}
      onPress={go}
    />
  );
}

/** Google (and Apple on iOS). A first-time Google sign-in also creates the account, so sign-up uses the same buttons. */
export function SocialSignIn({ onError }: { onError: (m: string) => void }) {
  // No dead button: store reviewers reject a sign-in option that can't work (e.g. iOS before its client ID is set).
  if (Platform.OS !== 'web' && Platform.OS !== 'ios' && !NATIVE_GOOGLE_READY) return null;
  return (
    <View style={{ gap: 10 }}>
      <AppleButton onError={onError} />
      {Platform.OS === 'web' ? <WebGoogleButton onError={onError} /> : NATIVE_GOOGLE_READY ? <NativeGoogleButton onError={onError} /> : null}
    </View>
  );
}

export function mapAuthError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/invalid-email':
      return 'That email address looks invalid.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again shortly.';
    case 'auth/email-already-in-use':
      return 'An account already exists with that email.';
    case 'auth/weak-password':
      return 'Choose a password of at least 6 characters.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    case 'auth/account-exists-with-different-credential':
      return 'You already have an account with this email. Sign in with your email and password.';
    default:
      return (e as Error)?.message ?? 'Something went wrong. Please try again.';
  }
}

const styles = StyleSheet.create({
  googleBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    minHeight: 48, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: C.borderStrong, backgroundColor: '#fff',
  },
  googleText: { color: C.navy, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
});
