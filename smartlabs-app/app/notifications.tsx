import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { markNewsSeen, newsTarget, openStore, useAppConfig } from '@/lib/appConfig';
import { ScreenHeader } from '@/ui/brand';
import { useAppLayout } from '@/ui/layout';
import { C, SHADOW } from '@/theme';

export default function NotificationsScreen() {
  const layout = useAppLayout();
  const router = useRouter();
  const news = useAppConfig()?.recent ?? [];
  const latest = news[0];
  useEffect(() => { if (latest) markNewsSeen(latest).catch(() => {}); }, [latest?.id]);

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <View style={[{ paddingTop: 4 }, layout.content]}><ScreenHeader title="Notifications" /></View>
      <ScrollView contentContainerStyle={[s.content, layout.content]}>
        {news.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="notifications-outline" size={34} color={C.faint} />
            <Text style={s.title}>No messages yet</Text>
            <Text style={s.body}>News from Smart Labs will appear here.</Text>
          </View>
        ) : news.map((n) => {
          const target = newsTarget(n.path);
          return (
            <Pressable key={n.id} accessibilityRole="button" onPress={() => (target === 'store' ? openStore() : router.navigate(target))} style={({ pressed }) => [s.card, { opacity: pressed ? 0.85 : 1 }]}>
              <Text style={s.title}>{n.title}</Text>
              <Text style={s.body}>{n.body}</Text>
              <Text style={s.date}>{new Date(n.at).toLocaleDateString()}</Text>
            </Pressable>
          );
        })}
        <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={s.link}><Text style={s.linkText}>Notification settings</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { padding: 20, paddingBottom: 32, gap: 12 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 48 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 18, gap: 6, ...SHADOW },
  title: { fontSize: 16, fontWeight: '800', color: C.ink },
  body: { fontSize: 14, lineHeight: 21, color: C.slate },
  date: { fontSize: 12, color: C.slateLight },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '700', color: C.blue },
});
