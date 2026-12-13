import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GradientButton, OutlineButton } from '@/ui/brand';
import { AuthScreen } from '@/ui/auth';
import { C } from '@/theme';

const SLIDES = [
  { title: 'Big dreams.\nBrighter possibilities.', body: 'Your personal PTE practice space is ready when you are.' },
  { title: 'Four skills.\nOne confident you.', body: 'Speaking, reading, writing and listening, at your own pace.' },
  { title: 'Practice with purpose.\nGrow with feedback.', body: 'Get AI feedback on your answers and see what to work on next.' },
];

export default function Welcome() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  return (
    <AuthScreen title={SLIDES[index].title} subtitle={SLIDES[index].body} back={false}>
      <View style={s.dots}>
        {SLIDES.map((_, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Introduction ${i + 1} of ${SLIDES.length}`} accessibilityState={{ selected: i === index }} onPress={() => setIndex(i)} style={s.dotTouch}>
            <View style={[s.dot, i === index && s.dotOn]} />
          </Pressable>
        ))}
      </View>
      <GradientButton label="Create account" icon="arrow-forward" onPress={() => router.push('/(auth)/signup')} />
      <OutlineButton label="Sign in" color={C.ink} onPress={() => router.push('/(auth)/login')} />
    </AuthScreen>
  );
}

const s = StyleSheet.create({
  dots: { flexDirection: 'row', marginLeft: -12 },
  dotTouch: { minWidth: 36, height: 32, alignItems: 'center', justifyContent: 'center' },
  dot: { height: 7, width: 7, borderRadius: 4, backgroundColor: C.blueSoft },
  dotOn: { width: 25, backgroundColor: C.ink },
});
