import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/auth/AuthContext';
import { useProfileMeta } from '@/lib/meta';
import { useUnreadNews } from '@/lib/appConfig';
import { useAnalytics, taskLabel } from '@/lib/attempts';
import { WEEKLY_GOAL } from '@/lib/progress';
import { useAppLayout } from '@/ui/layout';
import { SKILLS, SKILL_KEYS, ART } from '@/ui/skills';
import { API_BASE_URL } from '@/config';
import { C, SHADOW } from '@/theme';

const DAY = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Home() {
  const { user } = useAuth();
  const meta = useProfileMeta();
  const a = useAnalytics();
  const router = useRouter();
  const layout = useAppLayout();
  const [q, setQ] = useState('');
  const unread = useUnreadNews();
  const first = (user?.displayName?.trim() || 'there').split(' ')[0];

  // Last 7 days, oldest first: attempts per day.
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const start = today0.getTime() - (6 - i) * DAY;
    const n = a.attempts.filter((t) => t.at >= start && t.at < start + DAY).length;
    return { label: WEEKDAYS[new Date(start).getDay()].charAt(0), n, today: i === 6 };
  });
  const weekTotal = week.reduce((x, d) => x + d.n, 0);
  const peak = Math.max(1, ...week.map((d) => d.n));
  const daysLeft = meta.examDate ? Math.ceil((meta.examDate.getTime() - today0.getTime()) / DAY) : null;
  const last = a.attempts.length ? a.attempts[a.attempts.length - 1] : null;

  const tiles = [
    ...SKILL_KEYS.map((k) => ({ key: k, label: SKILLS[k].label, art: SKILLS[k].art, bg: SKILLS[k].bg, go: () => router.push({ pathname: '/(tabs)/practice', params: { skill: k } }) })),
    { key: 'mock', label: 'Mock tests', art: ART.mock, bg: C.tintBlue, go: () => router.push('/(tabs)/tests') },
    { key: 'level', label: 'Level test', art: ART.level, bg: C.greenTint, go: () => WebBrowser.openBrowserAsync(`${API_BASE_URL}/level-test`) },
  ];

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={[s.content, layout.content]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.hello} numberOfLines={1}>Hello, {first}</Text>
            <View style={s.goalRow}><View style={s.dot} /><Text style={s.goalText}>PTE Academic · target {meta.targetScore}</Text></View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={unread ? 'Notifications, new message' : 'Notifications'} onPress={() => router.push('/notifications')} style={s.round}>
            <Ionicons name="notifications-outline" size={21} color={C.ink} />
            {unread ? <View style={s.badge} /> : null}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.push('/(tabs)/account')} style={s.avatar}>
            <Text style={s.avatarText}>{first.charAt(0).toUpperCase()}</Text>
          </Pressable>
        </View>

        <View style={s.search}>
          <Ionicons name="search" size={19} color={C.slate} />
          <TextInput
            accessibilityLabel="Search practice tasks"
            value={q}
            onChangeText={setQ}
            placeholder="Search tasks, e.g. essay, dictation"
            placeholderTextColor={C.faint}
            returnKeyType="search"
            onSubmitEditing={() => q.trim() && router.push({ pathname: '/(tabs)/practice', params: { q: q.trim() } })}
            style={s.searchInput}
          />
        </View>

        <View style={s.grid}>
          {tiles.map((t) => (
            <Pressable key={t.key} accessibilityRole="button" accessibilityLabel={t.label} onPress={t.go} style={({ pressed }) => [s.tile, layout.wide && { width: '14%' }, { opacity: pressed ? 0.85 : 1 }]}>
              <View style={[s.tileArt, { backgroundColor: t.bg }]}><Image source={t.art} style={s.tileImg} resizeMode="contain" /></View>
              <Text style={s.tileLabel} numberOfLines={2}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={[s.row, layout.compact && { flexDirection: 'column' }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Exam date" onPress={() => router.push('/settings')} style={[s.dateCard, layout.compact && { width: '100%' }, layout.wide && { width: 200 }]}>
            <Text style={s.dateEyebrow}>Exam day</Text>
            {meta.examDate && daysLeft !== null && daysLeft >= 0 ? (
              <>
                <Text style={s.dateNum}>{meta.examDate.getDate()}</Text>
                <Text style={s.dateMonth}>{MONTHS[meta.examDate.getMonth()]}, {WEEKDAYS[meta.examDate.getDay()]}</Text>
                <View style={s.daysPill}><Text style={s.daysText}>{daysLeft === 0 ? 'Today' : `${daysLeft} days`}</Text></View>
              </>
            ) : (
              <>
                <Ionicons name="calendar" size={34} color={C.ink} style={{ marginVertical: 6 }} />
                <Text style={s.dateMonth}>Set your date</Text>
              </>
            )}
          </Pressable>
          <View style={s.weekCard}>
            <View style={s.weekTop}><Text style={s.weekLabel}>This week</Text><Text style={s.weekCount}>{weekTotal} / {WEEKLY_GOAL}</Text></View>
            <View style={s.bars}>
              {week.map((d, i) => (
                <View key={i} style={s.barCol}>
                  <View style={[s.bar, { height: d.n ? 8 + (d.n / peak) * 40 : 6, backgroundColor: d.n ? (d.today ? C.blueFill : C.blueSoft) : C.track }]} />
                  <Text style={s.barDay}>{d.label}</Text>
                </View>
              ))}
            </View>
            <Text style={s.weekNote} numberOfLines={2}>{a.streak > 0 ? `${a.streak}-day streak, keep it going` : 'Practise today to start a streak'}</Text>
          </View>
        </View>

        <View style={s.sectionRow}>
          <Text style={s.h2}>Up next</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/tests')} hitSlop={10}><Text style={s.link}>See all</Text></Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/tests')} style={s.nextCard}>
          <View style={s.nextTop}>
            <View style={[s.nextArt, { backgroundColor: C.tintBlue }]}><Image source={ART.mock} style={{ width: 40, height: 40 }} resizeMode="contain" /></View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.nextTitle}>PTE mock test</Text>
              <Text style={s.nextSub}>Exam conditions · AI scored</Text>
              <View style={s.okRow}><Ionicons name="checkmark-circle" size={16} color={C.greenText} /><Text style={s.okText}>Ready when you are</Text></View>
            </View>
          </View>
          <View style={s.divider} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Info icon="ribbon-outline" label="Target" value={`${meta.targetScore} / 90`} />
            <Info icon="trending-up" label="Your average" value={a.overall != null ? `${a.overall} / 90` : 'No scores yet'} />
          </View>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.push(`/practice/${last?.taskType ?? 'read-aloud'}`)} style={s.continue}>
          <Image source={SKILLS[last?.skill ?? 'speaking'].art} style={{ width: 44, height: 44 }} resizeMode="contain" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.contEyebrow}>{last ? 'Continue practising' : 'Start practising'}</Text>
            <Text style={s.contTitle} numberOfLines={1}>{last ? taskLabel(last.taskType) : 'Read Aloud'}</Text>
          </View>
          <View style={s.play}><Ionicons name="play" size={18} color={C.ink} /></View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Info({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={s.infoIcon}><Ionicons name={icon} size={18} color={C.slate} /></View>
      <View style={{ flexShrink: 1 }}><Text style={s.infoLabel}>{label}</Text><Text style={s.infoValue} numberOfLines={1}>{value}</Text></View>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingTop: 16, paddingBottom: 24, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hello: { fontSize: 25, fontWeight: '800', color: C.ink, letterSpacing: -0.5 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.blueFill },
  goalText: { fontSize: 13, fontWeight: '600', color: C.slate },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  badge: { position: 'absolute', top: 11, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: C.yellow, borderWidth: 2, borderColor: C.white },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.blueSoft, borderWidth: 3, borderColor: C.white, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 17, fontWeight: '800', color: C.ink },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, borderRadius: 27, backgroundColor: C.white, paddingHorizontal: 18, ...SHADOW, shadowOpacity: 0.05 },
  searchInput: { flex: 1, fontSize: 15, color: C.ink, paddingVertical: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '30%', flexGrow: 1, backgroundColor: C.white, borderRadius: 22, padding: 12, gap: 10, ...SHADOW, shadowOpacity: 0.05 },
  tileArt: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tileImg: { width: 40, height: 40 },
  tileLabel: { fontSize: 14, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', gap: 12 },
  dateCard: { width: 130, padding: 16, borderRadius: 24, backgroundColor: C.blueSoft, gap: 2 },
  dateEyebrow: { fontSize: 13, fontWeight: '700', color: C.blueDark },
  dateNum: { fontSize: 44, fontWeight: '800', color: C.ink, letterSpacing: -1.5, lineHeight: 48 },
  dateMonth: { fontSize: 14, fontWeight: '700', color: C.ink },
  daysPill: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  daysText: { color: C.white, fontSize: 12, fontWeight: '800' },
  weekCard: { flex: 1, padding: 16, borderRadius: 24, backgroundColor: C.white, gap: 10, ...SHADOW, shadowOpacity: 0.05 },
  weekTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weekLabel: { fontSize: 13, fontWeight: '700', color: C.slate },
  weekCount: { fontSize: 12, fontWeight: '800', color: C.blue },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 64 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  bar: { width: '100%', borderRadius: 8 },
  barDay: { fontSize: 11, fontWeight: '600', color: C.slate },
  weekNote: { fontSize: 13, fontWeight: '600', color: C.ink },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: -6 },
  h2: { fontSize: 18, fontWeight: '800', color: C.ink },
  link: { fontSize: 14, fontWeight: '700', color: C.blue },
  nextCard: { backgroundColor: C.white, borderRadius: 24, padding: 16, gap: 14, ...SHADOW, shadowOpacity: 0.09 },
  nextTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nextArt: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  nextTitle: { fontSize: 16, fontWeight: '800', color: C.ink },
  nextSub: { fontSize: 13, color: C.slate, fontWeight: '500' },
  okRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  okText: { fontSize: 13, fontWeight: '700', color: C.greenText },
  divider: { height: 1, backgroundColor: C.border },
  infoIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.track, alignItems: 'center', justifyContent: 'center' },
  infoLabel: { fontSize: 12, fontWeight: '600', color: C.slate },
  infoValue: { fontSize: 14, fontWeight: '800', color: C.ink },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, paddingHorizontal: 16, borderRadius: 24, backgroundColor: C.ink },
  contEyebrow: { fontSize: 12, fontWeight: '600', color: '#B9C2CF' },
  contTitle: { fontSize: 15, fontWeight: '800', color: C.white },
  play: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.blueFill, alignItems: 'center', justifyContent: 'center' },
});
