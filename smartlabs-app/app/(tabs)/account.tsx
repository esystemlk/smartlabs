import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/auth/AuthContext';
import { useCredits } from '@/credits/CreditsContext';
import { useProfileMeta } from '@/lib/meta';
import { useAppLayout } from '@/ui/layout';
import { ART } from '@/ui/skills';
import { API_BASE_URL } from '@/config';
import { C, SHADOW } from '@/theme';

export default function Account() {
  const layout = useAppLayout(860);
  const { user, signOut } = useAuth();
  const credits = useCredits();
  const meta = useProfileMeta();
  const router = useRouter();

  const name = user?.displayName?.trim() || 'Student';
  const exam = meta.examDate ? ` · exam ${meta.examDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : '';
  const pools = [
    { label: 'Universal', n: credits.universalPaid },
    { label: 'Speaking', n: credits.speaking.paid },
    { label: 'Essay', n: credits.essay.paid },
    { label: 'SWT', n: credits.swt.paid },
    { label: 'SST', n: credits.sst.paid },
  ];
  const web = (path: string) => () => WebBrowser.openBrowserAsync(`${API_BASE_URL}${path}`);
  const tiles: { label: string; sub: string; art: ImageSourcePropType; go: () => void }[] = [
    { label: 'Progress', sub: 'Scores and streak', art: ART.progress, go: () => router.push('/(tabs)/progress') },
    { label: 'My results', sub: 'Mocks and practice', art: ART.results, go: () => router.push('/(tabs)/tests') },
    { label: 'History', sub: 'Past attempts', art: ART.level, go: () => router.push('/history') },
    { label: 'Purchases', sub: 'Receipts', art: ART.purchases, go: web('/my-purchases') },
    { label: 'Support', sub: 'Help and contact', art: ART.support, go: web('/contact') },
    { label: 'Settings', sub: 'Goal, reminders', art: ART.settings, go: () => router.push('/settings') },
  ];

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={[s.content, layout.content]} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View style={s.avatar}><Text style={s.avatarText}>{name.charAt(0).toUpperCase()}</Text></View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={s.name} numberOfLines={1}>{name}</Text>
            <Text style={s.meta} numberOfLines={1}>PTE · target {meta.targetScore}{exam}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit goal and exam date" onPress={() => router.push('/settings')} style={s.round}>
            <Ionicons name="create-outline" size={19} color={C.ink} />
          </Pressable>
        </View>

        <View style={s.wallet}>
          <View style={s.walletTop}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Image source={ART.credits} style={{ width: 32, height: 32 }} resizeMode="contain" />
              <Text style={s.walletTitle}>My credits</Text>
            </View>
            <Text style={s.walletNote}>Shared with smartlabs.lk</Text>
          </View>
          {credits.unlimited ? (
            <Text style={s.unlimited}>Unlimited (staff account)</Text>
          ) : (
            <View style={s.pools}>
              {pools.map((p) => (
                <View key={p.label} style={s.pool}>
                  <Text style={s.poolN}>{p.n}</Text>
                  <Text style={s.poolLabel}>{p.label}</Text>
                </View>
              ))}
            </View>
          )}
          {/* Play payments policy + App Store 3.1.1: no selling or linking to buy digital credits in the app. */}
          <Pressable accessibilityRole="button" onPress={() => router.push('/credits')} style={s.buy}><Text style={s.buyText}>What credits cover</Text></Pressable>
        </View>

        <View style={s.grid}>
          {tiles.map((t) => (
            <Pressable key={t.label} accessibilityRole="button" onPress={t.go} style={({ pressed }) => [s.tile, layout.wide && { width: '31%' }, { opacity: pressed ? 0.85 : 1 }]}>
              <Image source={t.art} style={{ width: 38, height: 38 }} resizeMode="contain" />
              <View style={{ flexShrink: 1 }}>
                <Text style={s.tileLabel}>{t.label}</Text>
                <Text style={s.tileSub} numberOfLines={1}>{t.sub}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <View style={s.list}>
          <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync('https://ielts.smartlabs.lk')} style={s.listRow}>
            <Image source={ART.ielts} style={{ width: 30, height: 30 }} resizeMode="contain" />
            <Text style={s.listLabel}>IELTS Studio</Text>
            <Ionicons name="open-outline" size={18} color={C.blue} />
          </Pressable>
          <View style={s.sep} />
          <Pressable accessibilityRole="button" onPress={() => router.push('/delete-account')} style={s.listRow}>
            <Ionicons name="trash-outline" size={22} color={C.slate} />
            <Text style={s.listLabel}>Delete account</Text>
            <Ionicons name="chevron-forward" size={18} color={C.faint} />
          </Pressable>
          <View style={s.sep} />
          <Pressable accessibilityRole="button" onPress={signOut} style={s.listRow}>
            <Ionicons name="log-out-outline" size={22} color={C.redText} />
            <Text style={[s.listLabel, { color: C.redText }]}>Log out</Text>
          </Pressable>
        </View>
        <Text style={s.foot}>{user?.email}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingTop: 16, paddingBottom: 24, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.blueSoft, borderWidth: 4, borderColor: C.white, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  avatarText: { fontSize: 24, fontWeight: '800', color: C.ink },
  name: { fontSize: 22, fontWeight: '800', color: C.ink },
  meta: { fontSize: 13, fontWeight: '600', color: C.slate },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  wallet: { backgroundColor: C.ink, borderRadius: 26, padding: 18, gap: 14 },
  walletTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  walletTitle: { color: C.white, fontSize: 16, fontWeight: '800' },
  walletNote: { color: '#B9C2CF', fontSize: 12, fontWeight: '700' },
  unlimited: { color: C.white, fontSize: 18, fontWeight: '800' },
  pools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pool: { width: '30%', flexGrow: 1, backgroundColor: '#1C2029', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12 },
  poolN: { color: C.white, fontSize: 20, fontWeight: '800' },
  poolLabel: { color: '#B9C2CF', fontSize: 11, fontWeight: '600' },
  buy: { height: 50, borderRadius: 25, backgroundColor: C.blueFill, alignItems: 'center', justifyContent: 'center' },
  buyText: { color: C.ink, fontSize: 15, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 20, backgroundColor: C.white, ...SHADOW, shadowOpacity: 0.05 },
  tileLabel: { fontSize: 14, fontWeight: '800', color: C.ink },
  tileSub: { fontSize: 11, fontWeight: '600', color: C.slate },
  list: { backgroundColor: C.white, borderRadius: 22, ...SHADOW, shadowOpacity: 0.05 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, minHeight: 56 },
  listLabel: { flex: 1, fontSize: 15, fontWeight: '800', color: C.ink },
  sep: { height: 1, backgroundColor: C.border, marginHorizontal: 16 },
  foot: { textAlign: 'center', color: C.slate, fontSize: 12 },
});
