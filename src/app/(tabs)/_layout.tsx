import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { lift, tap, type IconName } from '@/components/ui';
import { useAccess, useAuth } from '@/lib/auth';
import { useColors } from '@/theme';

const TABS: { name: string; label: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'home', label: 'Home', icon: 'home-outline', iconActive: 'home' },
  { name: 'racks', label: 'Racks', icon: 'grid-outline', iconActive: 'grid' },
  { name: 'orders', label: 'Orders', icon: 'receipt-outline', iconActive: 'receipt' },
  { name: 'profile', label: 'Me', icon: 'person-outline', iconActive: 'person' },
];

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  const { can, canAny } = useAccess();
  const show: Record<string, boolean> = { home: true, racks: can('stock.view'), orders: can('orders.view'), profile: true };
  const render = (name: string) => {
    if (!show[name]) return null;
    const t = TABS.find((x) => x.name === name)!;
    const index = routes.findIndex((r) => r.name === name);
    const focused = state.index === index;
    return (
      <Pressable
        key={name}
        style={s.item}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={() => {
          tap();
          if (!focused && index >= 0) navigateToTab(routes[index].key);
        }}>
        <Ionicons name={focused ? t.iconActive : t.icon} size={22} color={focused ? c.primary : c.muted} />
        <Text style={[s.label, { color: focused ? c.text : c.muted }]}>{t.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.wrap, { bottom: Math.max(insets.bottom, 10) + 6 }]} pointerEvents="box-none">
      <View style={[s.bar, { backgroundColor: c.tabBar, borderColor: c.border }, lift(c)]}>
        {render('home')}
        {render('racks')}
        {canAny('stock.view', 'stock.putaway') && <Pressable
          accessibilityLabel="Scan"
          onPress={() => {
            tap();
            router.push('/scan');
          }}
          style={({ pressed }) => [s.scan, { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 }]}>
          <Ionicons name="scan" size={24} color="#fff" />
        </Pressable>}
        {render('orders')}
        {render('profile')}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Redirect href="/login" />;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="racks" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', height: 66, width: '100%', borderRadius: 33, borderWidth: 1, paddingHorizontal: 8 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  label: { fontSize: 11, fontWeight: '500', marginTop: 3 },
  scan: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginHorizontal: 6 },
});
