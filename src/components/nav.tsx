import { Ionicons } from '@expo/vector-icons';
import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideInLeft, SlideOutDown, SlideOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, IconTile, lift, tap, type IconName } from '@/components/ui';
import type { Permission } from '@/lib/access';
import { useAlerts } from '@/lib/alerts';
import { useAccess, useAuth } from '@/lib/auth';
import { COMPANIES, useCompany, VIEWS, type CompanyView } from '@/lib/company';
import { useThemePref } from '@/lib/theme-pref';
import { font, useColors, type Palette } from '@/theme';

// The app's main places. Short, plain names so floor staff find them by word and by picture.
export type Place = { label: string; hint: string; icon: IconName; tone: keyof Palette; href: Href; perms: Permission[] };

export const PLACES: Place[] = [
  { label: 'Input', hint: 'Put stock on a rack', icon: 'arrow-down-circle', tone: 'green', href: '/scan?mode=putaway', perms: ['stock.putaway'] },
  { label: 'Output', hint: 'Take stock out', icon: 'arrow-up-circle', tone: 'primary', href: '/output', perms: ['orders.pick', 'orders.pack', 'stock.out'] },
  { label: 'Transfer', hint: 'Move to another rack', icon: 'swap-horizontal', tone: 'teal', href: '/transfer', perms: ['stock.transfer'] },
  { label: 'Packing slip', hint: 'Slips to pick and pack', icon: 'clipboard', tone: 'amber', href: '/slips', perms: ['orders.view', 'slips.make'] },
  { label: 'Sale bill', hint: 'Bills from Logic', icon: 'receipt', tone: 'indigo', href: '/bills', perms: ['orders.view', 'bills.send'] },
  { label: 'Stock', hint: 'Racks and items', icon: 'grid', tone: 'teal', href: '/racks', perms: ['stock.view'] },
  { label: 'Party', hint: 'Category, hold, outstanding', icon: 'people', tone: 'indigo', href: '/parties', perms: ['orders.view'] },
  { label: 'Pickers', hint: 'Work given and done', icon: 'walk', tone: 'green', href: '/pickers', perms: ['parties.manage'] },
  { label: 'Reports', hint: 'Output, pickers, dead stock', icon: 'bar-chart', tone: 'red', href: '/reports', perms: ['reports.view'] },
  { label: 'Sale order', hint: 'Orders from Logic', icon: 'document-text', tone: 'amber', href: '/orders', perms: ['orders.view'] },
];

export const tone = (c: Palette, k: keyof Palette) => c[k] as string;

export function usePlaces() {
  const { canAny } = useAccess();
  return PLACES.filter((p) => canAny(...p.perms));
}

/** Hamburger button that opens the side menu. */
export function MenuButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon="menu" size={46} onPress={() => setOpen(true)} />
      <SideMenu open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Bell with the number of alerts waiting. */
export function AlertBell() {
  const c = useColors();
  const n = useAlerts().count;
  return (
    <View>
      <IconButton label={`Alerts, ${n} waiting`} icon="notifications" onPress={() => router.push('/alerts')} />
      {n > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', top: -5, right: -5, minWidth: 21, height: 21, borderRadius: 11, paddingHorizontal: 5, backgroundColor: c.red, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{n > 99 ? '99+' : n}</Text>
        </View>
      )}
    </View>
  );
}

function SideMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { user, signOut } = useAuth();
  const { role } = useAccess();
  const { setPref } = useThemePref();
  const places = usePlaces();
  const alerts = useAlerts().count;
  const go = (href: Href) => {
    tap();
    onClose();
    router.push(href);
  };
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open && (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <Animated.View entering={SlideInLeft.duration(240)} exiting={SlideOutLeft.duration(180)} style={{ width: '84%', maxWidth: 360, backgroundColor: c.bg, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 14 }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border }}>
                <Image source={require('@/assets/images/aeromen-mark.png')} style={{ width: 28, height: 28 * (267 / 480) }} resizeMode="contain" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[font.h3, { color: c.text }]} numberOfLines={1}>{user?.name}</Text>
                <Text style={[font.small, { color: c.muted }]}>{role?.name}</Text>
              </View>
              <IconButton icon="close" onPress={onClose} />
            </View>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 12 }}>
              <MenuItem go={go} icon="home" color={c.textSoft} label="Home" href="/home" active={path === '/home'} />
              <MenuItem go={go} icon="notifications" color={c.red} label="Alerts" hint={alerts ? `${alerts} waiting for you` : 'Nothing waiting'} href="/alerts" active={path === '/alerts'} />
              {places.map((p) => (
                <MenuItem go={go} key={p.label} icon={p.icon} color={tone(c, p.tone)} label={p.label} hint={p.hint} href={p.href} active={path === String(p.href).split('?')[0]} />
              ))}
              <View style={{ height: 1, backgroundColor: c.border, marginVertical: 8, marginHorizontal: 12 }} />
              <MenuItem go={go} icon="person" color={c.textSoft} label="Me" hint="Settings, theme, users" href="/profile" active={path === '/profile'} />
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 8 }}>
              <Pressable onPress={() => setPref(c.dark ? 'light' : 'dark')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 23, backgroundColor: c.surface }}>
                <Ionicons name={c.dark ? 'sunny' : 'moon'} size={18} color={c.textSoft} />
                <Text style={{ color: c.text, fontWeight: '600' }}>{c.dark ? 'Light' : 'Dark'}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onClose();
                  signOut();
                  router.replace('/login');
                }}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 23, backgroundColor: c.redSoft }}>
                <Ionicons name="log-out-outline" size={18} color={c.red} />
                <Text style={{ color: c.red, fontWeight: '600' }}>Sign out</Text>
              </Pressable>
            </View>
          </Animated.View>
          <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(160)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }}>
            <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close menu" />
          </Animated.View>
        </View>
      )}
    </Modal>
  );
}

function MenuItem({ icon, color, label, hint, href, active, go }: { icon: IconName; color: string; label: string; hint?: string; href: Href; active?: boolean; go: (h: Href) => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => go(href)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, backgroundColor: active ? c.primarySoft : pressed ? c.surface2 : 'transparent' })}>
      <IconTile icon={icon} color={color} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>{label}</Text>
        {hint ? <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Top-right pill that switches between Aeromen, Max Clothing and both. */
export function CompanySwitch() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { view, setView } = useCompany();
  const [open, setOpen] = useState(false);
  const dot = view === 'BOTH' ? null : COMPANIES.find((x) => x.id === view)!.color;
  const short = view === 'BOTH' ? 'Both' : COMPANIES.find((x) => x.id === view)!.short;
  return (
    <>
      <Pressable
        accessibilityLabel={`Company: ${short}. Change company`}
        onPress={() => {
          tap();
          setOpen(true);
        }}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 12, borderRadius: 21, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, opacity: pressed ? 0.7 : 1 }, lift(c)]}>
        {dot ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} /> : <Ionicons name="layers" size={15} color={c.textSoft} />}
        <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{short}</Text>
        <Ionicons name="chevron-down" size={14} color={c.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        {open && (
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Animated.View entering={FadeIn.duration(180)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }}>
              <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} />
            </Animated.View>
            <Animated.View entering={SlideInDown.duration(240)} exiting={SlideOutDown.duration(180)} style={{ backgroundColor: c.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: insets.bottom + 20 }}>
              <Text style={[font.h2, { color: c.text }]}>Show data of</Text>
              <Text style={[font.small, { color: c.muted, marginTop: 2, marginBottom: 14 }]}>Your work and access are the same in both companies.</Text>
              {VIEWS.map((v) => {
                const on = v.id === view;
                const col = v.id === 'BOTH' ? c.indigo : COMPANIES.find((x) => x.id === v.id)!.color;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => {
                      tap();
                      setView(v.id as CompanyView);
                      setOpen(false);
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, marginBottom: 10, backgroundColor: on ? c.primarySoft : c.surface, borderWidth: 2, borderColor: on ? c.primary : 'transparent' }}>
                    <IconTile icon={v.id === 'BOTH' ? 'layers' : 'business'} color={col} size={44} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>{v.label}</Text>
                      <Text style={[font.small, { color: c.muted }]}>{v.hint}</Text>
                    </View>
                    <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={24} color={on ? c.primary : c.faint} />
                  </Pressable>
                );
              })}
            </Animated.View>
          </View>
        )}
      </Modal>
    </>
  );
}

/** Small tag showing which company a document belongs to; hidden when only one company is shown. */
export function CompanyTag({ company, always }: { company: 'AEROMEN' | 'MAX'; always?: boolean }) {
  const c = useColors();
  const { view } = useCompany();
  if (view !== 'BOTH' && !always) return null;
  const co = COMPANIES.find((x) => x.id === company)!;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.surface2, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: co.color }} />
      <Text style={{ color: c.textSoft, fontSize: 11, fontWeight: '600' }}>{co.short}</Text>
    </View>
  );
}
