import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { fetchCatalog, type PteSection, type PteTask } from '@/api/questions';
import { isImplemented } from '@/trainers';
import { useCredits } from '@/credits/CreditsContext';
import { totalPaidCredits } from '@/lib/meta';
import type { SkillKey } from '@/lib/attempts';
import { useAppLayout } from '@/ui/layout';
import { SKILLS, SKILL_KEYS, ART } from '@/ui/skills';
import { C, SHADOW } from '@/theme';

/** Which credit pool a task spends, as the website's /api/score-* routes do. */
function costLabel(t: PteTask, skill: SkillKey): string {
  if (t.scoring !== 'ai') return 'Instant check';
  if (t.taskType === 'swt') return 'SWT credit';
  if (t.taskType === 'sst') return 'SST credit';
  if (t.taskType === 'write-essay') return 'Essay credit';
  if (t.taskType === 'wfd') return 'Scored instantly';
  return skill === 'speaking' ? 'Speaking credit' : 'AI scored';
}

export default function Practice() {
  const params = useLocalSearchParams<{ skill?: string; q?: string }>();
  const router = useRouter();
  const layout = useAppLayout();
  const credits = useCredits();
  const [catalog, setCatalog] = useState<PteSection[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [skill, setSkill] = useState<SkillKey>('speaking');
  const [query, setQuery] = useState('');

  useEffect(() => { if (params.skill && params.skill in SKILLS) setSkill(params.skill as SkillKey); }, [params.skill]);
  useEffect(() => { if (params.q) setQuery(params.q); }, [params.q]);

  const load = () => {
    setError(null);
    fetchCatalog().then((r) => setCatalog(r.catalog)).catch((e) => setError(e?.message ?? 'Could not load tasks.'));
  };
  useEffect(load, []);

  const q = query.trim().toLowerCase();
  const rows: { task: PteTask; skill: SkillKey }[] = (catalog ?? [])
    .filter((sec) => (q ? true : sec.id === skill))
    .flatMap((sec) => sec.tasks.map((task) => ({ task, skill: sec.id as SkillKey })))
    .filter((r) => !q || r.task.label.toLowerCase().includes(q) || r.task.taskType.includes(q));
  const meta = SKILLS[skill];

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={[s.content, layout.content]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Practice</Text>
            <Text style={s.sub}>PTE Academic · AI scored</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Your credits" onPress={() => router.push('/(tabs)/account')} style={s.creditPill}>
            <Image source={ART.credits} style={{ width: 28, height: 28 }} resizeMode="contain" />
            <Text style={s.creditText}>{credits.unlimited ? 'Unlimited' : totalPaidCredits(credits)}</Text>
          </Pressable>
        </View>

        <View style={s.search}>
          <Ionicons name="search" size={19} color={C.slate} />
          <TextInput accessibilityLabel="Search all tasks" value={query} onChangeText={setQuery} placeholder="Search all tasks" placeholderTextColor={C.faint} style={s.searchInput} autoCorrect={false} />
          {query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={10}><Ionicons name="close-circle" size={20} color={C.slate} /></Pressable> : null}
        </View>

        {!q ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={{ marginHorizontal: -layout.gutter }}>
              {SKILL_KEYS.map((k) => {
                const on = k === skill;
                return (
                  <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setSkill(k)} style={[s.chip, { backgroundColor: on ? C.ink : C.white }]}>
                    <Image source={SKILLS[k].art} style={{ width: 28, height: 28 }} resizeMode="contain" />
                    <Text style={[s.chipText, { color: on ? C.white : C.ink }]}>{SKILLS[k].label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={[s.hero, { backgroundColor: meta.bg }]}>
              <Image source={meta.art} style={{ width: 64, height: 64 }} resizeMode="contain" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.heroTitle}>{meta.label}</Text>
                <Text style={[s.heroSub, { color: meta.fg }]}>{meta.blurb}</Text>
              </View>
            </View>
          </>
        ) : null}

        {error ? (
          <View style={s.state}>
            <Text style={s.stateText}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={load} style={s.retry}><Text style={s.retryText}>Try again</Text></Pressable>
          </View>
        ) : !catalog ? (
          <View style={s.state}><ActivityIndicator color={C.ink} /></View>
        ) : rows.length === 0 ? (
          <View style={s.state}><Text style={s.stateText}>No tasks match “{query}”.</Text></View>
        ) : (
          <View style={{ gap: 10, flexDirection: 'row', flexWrap: 'wrap' }}>
            {rows.map(({ task, skill: sk }) => {
              const ok = isImplemented(task.taskType);
              const ai = task.scoring === 'ai';
              return (
                <Pressable
                  key={task.taskType}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !ok }}
                  disabled={!ok}
                  onPress={() => router.push(`/practice/${task.taskType}`)}
                  style={({ pressed }) => [s.row, { width: layout.wide ? '48%' : '100%', flexGrow: 1 }, { opacity: !ok ? 0.55 : pressed ? 0.85 : 1 }]}
                >
                  <View style={[s.code, { backgroundColor: SKILLS[sk].bg }]}><Text style={[s.codeText, { color: SKILLS[sk].fg }]}>{abbr(task.label)}</Text></View>
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={s.rowTop}>
                      <Text style={s.rowLabel}>{task.label}</Text>
                      {task.isNew ? <View style={s.newBadge}><Text style={s.newText}>New</Text></View> : null}
                    </View>
                    <View style={s.rowTop}>
                      <View style={[s.kind, { backgroundColor: ai ? C.ink : C.track }]}><Text style={[s.kindText, { color: ai ? C.white : C.slate }]}>{ai ? 'AI scored' : 'Auto'}</Text></View>
                      <Text style={s.cost}>{ok ? costLabel(task, sk) : 'Coming soon'}</Text>
                    </View>
                  </View>
                  <Ionicons name={ok ? 'chevron-forward' : 'lock-closed'} size={18} color={C.slate} />
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync('https://ielts.smartlabs.lk')} style={s.ielts}>
          <Image source={ART.ielts} style={{ width: 40, height: 40 }} resizeMode="contain" />
          <View style={{ flex: 1 }}>
            <Text style={s.ieltsTitle}>Preparing for IELTS?</Text>
            <Text style={s.ieltsSub}>Open IELTS Studio, same account</Text>
          </View>
          <Ionicons name="open-outline" size={18} color={C.blue} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Short code for a task, e.g. "Read Aloud" → "RA". */
function abbr(label: string) {
  return label.replace(/&/g, ' ').split(/[\s,-]+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingTop: 16, paddingBottom: 24, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 27, fontWeight: '800', color: C.ink, letterSpacing: -0.5 },
  sub: { fontSize: 13, fontWeight: '600', color: C.slate, marginTop: 2 },
  creditPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingLeft: 6, paddingRight: 14, borderRadius: 21, backgroundColor: C.white, ...SHADOW, shadowOpacity: 0.06 },
  creditText: { fontSize: 14, fontWeight: '800', color: C.ink },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: 25, backgroundColor: C.white, paddingHorizontal: 16, ...SHADOW, shadowOpacity: 0.05 },
  searchInput: { flex: 1, fontSize: 15, color: C.ink, paddingVertical: 10 },
  chips: { gap: 8, paddingHorizontal: 20, paddingVertical: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingLeft: 8, paddingRight: 16, borderRadius: 23, ...SHADOW, shadowOpacity: 0.05 },
  chipText: { fontSize: 14, fontWeight: '700' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24 },
  heroTitle: { fontSize: 19, fontWeight: '800', color: C.ink },
  heroSub: { fontSize: 13, fontWeight: '700', lineHeight: 18 },
  state: { padding: 28, alignItems: 'center', gap: 12 },
  stateText: { color: C.slate, fontSize: 14, textAlign: 'center' },
  retry: { backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  retryText: { color: C.white, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.white, ...SHADOW, shadowOpacity: 0.05 },
  code: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  codeText: { fontSize: 13, fontWeight: '800' },
  rowTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  rowLabel: { fontSize: 15, fontWeight: '700', color: C.ink, flexShrink: 1 },
  newBadge: { backgroundColor: C.yellowTint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  newText: { color: C.yellowText, fontSize: 11, fontWeight: '800' },
  kind: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  kindText: { fontSize: 11, fontWeight: '800' },
  cost: { fontSize: 12, fontWeight: '600', color: C.slate },
  ielts: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.blueSoft },
  ieltsTitle: { fontSize: 15, fontWeight: '800', color: C.ink },
  ieltsSub: { fontSize: 12, fontWeight: '600', color: C.slate },
});
