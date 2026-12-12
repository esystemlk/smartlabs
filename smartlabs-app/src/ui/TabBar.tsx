import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '@/theme';
import { useAppLayout } from './layout';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The four visible tabs, in order. Other tab routes (e.g. progress) stay reachable but hidden. */
export const TAB_ITEMS: { name: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { name: 'index', label: 'Home', icon: 'home' },
  { name: 'practice', label: 'Practice', icon: 'mic' },
  { name: 'tests', label: 'Tests', icon: 'clipboard' },
  { name: 'account', label: 'Me', icon: 'person' },
];

/** Floating dark pill: the active tab is a white pill with its label, the rest are icons. */
export function PillTabBar({ state, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useAppLayout();
  const tight = width < 360; // small phones: slimmer pills so all four fit
  const active = state.routes[state.index]?.name;
  return (
    <View style={[s.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={s.bar} accessibilityRole="tablist">
        {TAB_ITEMS.map((item) => {
          const route = state.routes.find((r) => r.name === item.name);
          if (!route) return null;
          const focused = active === item.name;
          const onPress = () => {
            const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              key={item.name}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={item.label}
              onPress={onPress}
              style={({ pressed }) => [focused ? s.on : s.off, tight && (focused ? { paddingHorizontal: 14 } : { width: 44 }), { opacity: pressed ? 0.8 : 1 }]}
            >
              <Ionicons name={focused ? item.icon : (`${item.icon}-outline` as keyof typeof Ionicons.glyphMap)} size={21} color={focused ? C.ink : '#FFFFFF'} />
              {focused ? <Text style={s.label} numberOfLines={1}>{item.label}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // In normal flow (not absolute) on the screen colour, so content never hides behind it.
  wrap: { backgroundColor: C.bg, paddingHorizontal: 20, paddingTop: 8 },
  bar: {
    width: '100%', maxWidth: 520, alignSelf: 'center', height: 66, borderRadius: 999, backgroundColor: C.ink, paddingHorizontal: 9,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    shadowColor: C.ink, shadowOpacity: 0.28, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 10,
  },
  on: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 20, borderRadius: 999, backgroundColor: '#FFFFFF' },
  off: { width: 52, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  label: { color: C.ink, fontSize: 14, fontWeight: '800' },
});
