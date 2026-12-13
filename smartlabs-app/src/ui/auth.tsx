import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Logo } from './brand';
import { C, SHADOW } from '@/theme';

export const STUDY_ART = require('../../assets/study-hero.png');
/** Matches the artwork's own background. */
const HERO = '#E9E5FD';
export function SkillTags() {
  return <View style={s.tags}>{[
    { icon: 'mic', label: 'Speak', color: C.speaking, bg: C.speakingBg },
    { icon: 'book', label: 'Read', color: C.reading, bg: C.readingBg },
    { icon: 'pencil', label: 'Write', color: C.writing, bg: C.writingBg },
    { icon: 'headset', label: 'Listen', color: C.listening, bg: C.listeningBg },
  ].map(item => <View key={item.label} style={[s.tag, { backgroundColor: item.bg }]}>
    <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} color={item.color} size={14} />
    <Text style={[s.tagText, { color: item.color }]}>{item.label}</Text>
  </View>)}</View>;
}

/** The email typed on one auth screen carries over to the next. In memory, so it never lands in a URL. */
export const draft = { email: '' };

/**
 * Frame for the signed-out screens: artwork on top, form sheet below. The artwork takes whatever
 * height the form leaves, so the form fits without scrolling on any phone or tablet; it only
 * scrolls when the keyboard or very large system text leaves less room than the form needs.
 * Landscape puts them side by side; on a phone on its side, `lead` (tabs, Google) joins the left half.
 */
export function AuthScreen({ title, subtitle, lead, children, onBack, back = true }: {
  title: string; subtitle: string; lead?: React.ReactNode; children: React.ReactNode; onBack?: () => void; back?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [artH, setArtH] = useState(0);
  const side = width > height && width >= 560;
  const short = side && height < 520;
  const tight = !side && height < 700;
  const roomy = side ? !short : height >= 900;

  const heading = <View style={{ gap: 4 }}>
    <Text accessibilityRole="header" style={[s.title, { fontSize: roomy ? 32 : tight || short ? 23 : 27 }]}>{title}</Text>
    <Text style={[s.subtitle, (tight || short) && { fontSize: 13, lineHeight: 18 }]}>{subtitle}</Text>
  </View>;
  const gap = roomy ? 18 : tight || short ? 10 : 14;

  return <KeyboardAvoidingView style={[s.root, side && { flexDirection: 'row' }]} behavior="padding">
    <View style={[s.hero, { minHeight: insets.top + (side ? 60 : 80), paddingTop: insets.top, paddingLeft: insets.left }]}>
      <View style={s.top}>
        {back ? <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack ?? (() => router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))} style={s.back}>
          <Ionicons name="arrow-back" size={20} color={C.navy} />
        </Pressable> : null}
        <Logo height={30} />
      </View>
      {short ? <View style={[s.shortLead, { gap }]}>{heading}{lead}</View> : (
        <View style={{ flex: 1, minHeight: 0, overflow: 'hidden' }} onLayout={e => setArtH(e.nativeEvent.layout.height)}>
          {artH >= 90 ? <Image source={STUDY_ART} accessibilityLabel="A student practising English with headphones, a notebook and a laptop" resizeMode="cover" style={s.art} /> : null}
          {side ? <View style={s.heroTags}><SkillTags /></View> : null}
        </View>
      )}
    </View>
    <View style={[s.sheet, side ? s.sheetSide : s.sheetBottom]}>
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={[s.form, {
          gap, paddingHorizontal: width < 360 ? 18 : 24, paddingTop: tight || short ? 16 : 24,
          paddingBottom: Math.max(insets.bottom, 0) + (tight || short ? 12 : 20), paddingRight: (width < 360 ? 18 : 24) + (side ? insets.right : 0),
        }]}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" alwaysBounceVertical={false} showsVerticalScrollIndicator={false}
      >
        {short ? null : <>{heading}{lead}</>}
        {children}
      </ScrollView>
    </View>
  </KeyboardAvoidingView>;
}

/** Sign in / Create account switch. */
export function AuthTabs({ active }: { active: 'login' | 'signup' }) {
  const router = useRouter();
  return <View accessibilityRole="tablist" style={s.tabs}>{([['login', 'Sign in'], ['signup', 'Create account']] as const).map(([key, label]) => {
    const on = key === active;
    return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (!on) router.replace(`/(auth)/${key}`); }} style={[s.tab, on && s.tabOn]}>
      <Text numberOfLines={1} style={[s.tabText, on && { color: C.navy }]}>{label}</Text>
    </Pressable>;
  })}</View>;
}
export function AuthNotice({ children, success = false }: { children: React.ReactNode; success?: boolean }) {
  return <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: success ? C.successBg : C.dangerBg }]}>
    <Ionicons name={success ? 'checkmark-circle' : 'alert-circle'} size={18} color={success ? C.success : C.danger} />
    <Text style={{ flex: 1, fontSize: 14, lineHeight: 21, color: success ? C.greenText : C.redText }}>{children}</Text>
  </View>;
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: HERO },
  hero: { flex: 1, backgroundColor: HERO },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16 },
  back: { width: 44, height: 44, borderRadius: 999, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  art: { position: 'absolute', width: '100%', height: '100%' },
  heroTags: { position: 'absolute', left: 24, right: 24, bottom: 24 },
  shortLead: { flex: 1, justifyContent: 'center', paddingHorizontal: 20, paddingBottom: 12 },
  sheet: { backgroundColor: C.white, ...SHADOW },
  sheetBottom: { flexShrink: 1, borderTopLeftRadius: 32, borderTopRightRadius: 32, marginTop: -24, overflow: 'hidden' },
  sheetSide: { flex: 1, justifyContent: 'center' },
  form: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { color: C.navy, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { color: C.slate, fontSize: 15, lineHeight: 21 },
  tabs: { flexDirection: 'row', backgroundColor: C.track, borderRadius: 999, padding: 4 },
  tab: { flex: 1, minHeight: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  tabOn: { backgroundColor: C.white, ...SHADOW },
  tabText: { color: C.slate, fontSize: 14, fontWeight: '800' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  tagText: { fontSize: 12, fontWeight: '700' },
  notice: { flexDirection: 'row', gap: 9, padding: 13, borderRadius: 16 },
});
