import React, { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { CreditsProvider } from '@/credits/CreditsContext';
import { initNotifications } from '@/lib/notifications';
import { theme, SHADOW } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** A consistent header back / close control for pushed screens. */
function HeaderBack({ label = 'Back', close = false }: { label?: string; close?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginRight: 8, opacity: pressed ? 0.7 : 1, ...SHADOW })}
    >
      <Ionicons name={close ? 'close' : 'arrow-back'} size={20} color={theme.colors.text} />
    </Pressable>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, initializing } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  // Set up study reminders + push token once the user is signed in. Re-arms the
  // "comeback" inactivity nudge on each cold start.
  useEffect(() => {
    if (user) initNotifications(user.uid);
  }, [user]);

  const inAuthGroup = segments[0] === '(auth)';
  // Newly-signed-up users stay on the verification screen even though they're
  // already authenticated; every other auth-group route bounces to the tabs.
  const onVerify = segments[segments.length - 1] === 'verify-email';

  useEffect(() => {
    if (initializing) return;
    if (!user && !inAuthGroup) {
      router.replace('/(auth)/welcome');
    } else if (user && inAuthGroup && !onVerify) {
      router.replace('/(tabs)');
    }
  }, [user, initializing, segments]);

  // The one loading screen is the phone's own (white, with the logo; see app.json). It stays up
  // until we know whether to show the app or the sign-in screens, so neither flashes by.
  const ready = !initializing && (user ? !inAuthGroup || onVerify : inAuthGroup);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <CreditsProvider>
          <AuthGate>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: theme.colors.bg },
                headerTintColor: theme.colors.accent,
                headerTitleStyle: { color: theme.colors.text, fontWeight: '800' },
                headerShadowVisible: false,
                headerBackVisible: false,
                contentStyle: { backgroundColor: theme.colors.bg },
              }}
            >
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="mock/[id]" options={{ headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="settings" options={{ headerShown: false }} />
              <Stack.Screen name="delete-account" options={{ headerShown: false }} />
              <Stack.Screen
                name="practice/[taskType]"
                options={{ title: 'Practice', headerLeft: () => <HeaderBack label="Practice" /> }}
              />
              <Stack.Screen name="credits" options={{ headerShown: false, presentation: 'modal' }} />
            </Stack>
          </AuthGate>
        </CreditsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
