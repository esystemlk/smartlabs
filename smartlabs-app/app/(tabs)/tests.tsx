import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { listMocks, startMock, type MockList, type MockSummary } from '@/api/mock';
import { useAppLayout } from '@/ui/layout';
import { ART } from '@/ui/skills';
import { API_BASE_URL } from '@/config';
import { C, SHADOW } from '@/theme';

export default function Tests() {
  const router = useRouter();
  const layout = useAppLayout(760);
  const [data, setData] = useState<MockList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    listMocks().then(setData).catch((e) => setError(e?.message ?? 'Could not load mock tests.'));
  }, []);
  useFocusEffect(load);

  const start = async (m: MockSummary) => {
    setBusy(m.id);
    try {
      const r = await startMock(m.id);
      setConfirm(null);
      router.push(`/mock/${r.attemptId}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const credits = data?.credits;
  const canStart = !!credits && (credits.unlimited || credits.remaining > 0);

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={[s.content, layout.content]} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Mock tests</Text>
            <Text style={s.sub}>Real timing · AI marked · same as smartlabs.lk</Text>
          </View>
          {credits ? (
            <View style={s.creditPill}>
              <Image source={ART.mock} style={{ width: 26, height: 26 }} resizeMode="contain" />
              <Text style={s.creditText}>{credits.unlimited ? 'Unlimited' : `${credits.remaining} left`}</Text>
            </View>
          ) : null}
        </View>

        {error ? (
          <View style={s.errorBox}>
            <Ionicons name="alert-circle" size={18} color={C.redText} />
            <Text style={s.errorText}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={load} hitSlop={8}><Text style={s.retry}>Retry</Text></Pressable>
          </View>
        ) : null}

        {!data && !error ? <View style={s.state}><ActivityIndicator color={C.ink} /></View> : null}

        {data?.mocks.map((m) => {
          const resume = data.inProgress.find((a) => a.mockId === m.id);
          const scoring = data.needsScoring.find((a) => a.mockId === m.id);
          const last = data.lastResults[m.id];
          const open = (id: string) => router.push(`/mock/${id}`);
          return (
            <View key={m.id} style={s.card}>
              <View style={s.cardTop}>
                <View style={s.art}><Image source={ART.mock} style={{ width: 42, height: 42 }} resizeMode="contain" /></View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={s.cardTitle}>{m.title}</Text>
                  <Text style={s.cardSub}>{m.totalQuestions} questions · {Math.round(m.totalSeconds / 60)} min · Writing + Listening</Text>
                </View>
                {last ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Last score ${last.band}`} onPress={() => open(last.attemptId)} style={s.band}>
                    <Text style={s.bandN}>{last.band}</Text>
                    <Text style={s.bandL}>last</Text>
                  </Pressable>
                ) : null}
              </View>
              {m.description ? <Text style={s.desc}>{m.description}</Text> : null}

              {resume ? (
                <Action label="Resume test" icon="play" color={C.yellow} ink onPress={() => open(resume.attemptId)} />
              ) : scoring ? (
                <Action label="Get my score" icon="sparkles" color={C.green} ink onPress={() => open(scoring.attemptId)} />
              ) : confirm === m.id ? (
                <View style={{ gap: 8 }}>
                  <Text style={s.confirmText}>This uses 1 mock credit. The clock starts straight away and can't be paused.</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable accessibilityRole="button" onPress={() => setConfirm(null)} style={[s.btn, { flex: 1, backgroundColor: C.track }]}><Text style={[s.btnText, { color: C.ink }]}>Cancel</Text></Pressable>
                    <Pressable accessibilityRole="button" onPress={() => start(m)} disabled={busy === m.id} style={[s.btn, { flex: 2, backgroundColor: C.ink }]}>
                      {busy === m.id ? <ActivityIndicator color={C.white} /> : <Text style={s.btnText}>Start now</Text>}
                    </Pressable>
                  </View>
                </View>
              ) : canStart ? (
                <Action label={last ? 'Take it again' : 'Start test'} icon="arrow-forward" color={C.ink} onPress={() => setConfirm(m.id)} />
              ) : (
                <View style={s.noCredit}>
                  <Text style={s.noCreditText}>No mock credits left.</Text>
                  {/* Play payments policy + App Store 3.1.1: no route to buying credits from the app. */}
                </View>
              )}
            </View>
          );
        })}

        {data && data.mocks.length === 0 ? <View style={s.state}><Text style={s.stateText}>No mock tests are open right now.</Text></View> : null}

        <Text style={s.h2}>More on smartlabs.lk</Text>
        {/* The full-mock page also sells credits, so it's only linked from the web build. */}
        {Platform.OS === 'web' ? (
          <WebRow art={ART.results} title="Full PTE mock" sub="All four skills, speaking included" onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/mock-tests`)} />
        ) : null}
        <WebRow art={ART.level} title="Free level test" sub="Find your starting score" onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/level-test`)} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Action({ label, icon, color, ink, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; ink?: boolean; onPress: () => void }) {
  const fg = ink ? C.ink : C.white;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.btn, { backgroundColor: color, opacity: pressed ? 0.9 : 1 }]}>
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
      <Ionicons name={icon} size={17} color={fg} />
    </Pressable>
  );
}

function WebRow({ art, title, sub, onPress }: { art: number; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={s.webRow}>
      <Image source={art} style={{ width: 38, height: 38 }} resizeMode="contain" />
      <View style={{ flex: 1 }}><Text style={s.webTitle}>{title}</Text><Text style={s.webSub}>{sub}</Text></View>
      <Ionicons name="open-outline" size={18} color={C.blue} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingTop: 16, paddingBottom: 24, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 27, fontWeight: '800', color: C.ink, letterSpacing: -0.5 },
  sub: { fontSize: 13, fontWeight: '600', color: C.slate, marginTop: 2 },
  creditPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingLeft: 8, paddingRight: 14, borderRadius: 21, backgroundColor: C.white, ...SHADOW, shadowOpacity: 0.06 },
  creditText: { fontSize: 13, fontWeight: '800', color: C.ink },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 18, backgroundColor: C.redTint },
  errorText: { flex: 1, color: C.redText, fontSize: 13, fontWeight: '600' },
  retry: { color: C.redText, fontWeight: '800' },
  state: { padding: 28, alignItems: 'center' },
  stateText: { color: C.slate, fontSize: 14 },
  card: { backgroundColor: C.white, borderRadius: 24, padding: 16, gap: 12, ...SHADOW, shadowOpacity: 0.08 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  art: { width: 54, height: 54, borderRadius: 18, backgroundColor: C.tintBlue, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: C.ink },
  cardSub: { fontSize: 12, fontWeight: '600', color: C.slate },
  desc: { fontSize: 13, color: C.slate, lineHeight: 19 },
  band: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.greenTint, alignItems: 'center', justifyContent: 'center' },
  bandN: { fontSize: 18, fontWeight: '800', color: C.greenText, lineHeight: 20 },
  bandL: { fontSize: 10, fontWeight: '700', color: C.greenText },
  btn: { height: 52, borderRadius: 26, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: C.white, fontSize: 15, fontWeight: '800' },
  confirmText: { fontSize: 13, color: C.ink, fontWeight: '600', lineHeight: 19 },
  noCredit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 18, backgroundColor: C.yellowTint },
  noCreditText: { color: C.yellowText, fontWeight: '700', fontSize: 13 },
  link: { color: C.blue, fontWeight: '800', fontSize: 14 },
  h2: { fontSize: 17, fontWeight: '800', color: C.ink, marginTop: 6 },
  webRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.white, ...SHADOW, shadowOpacity: 0.05 },
  webTitle: { fontSize: 15, fontWeight: '800', color: C.ink },
  webSub: { fontSize: 12, fontWeight: '600', color: C.slate },
});
