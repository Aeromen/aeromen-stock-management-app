import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Switch, Text, View } from 'react-native';

import { Button, Card, IconTile, Row, Screen, SectionTitle, buzz, tap, type IconName } from '@/components/ui';
import { useAccess, useAuth } from '@/lib/auth';
import { timeAgo, useStore } from '@/lib/store';
import { useThemePref, type ThemePref } from '@/lib/theme-pref';
import { font, useColors } from '@/theme';

const SYNCS: { label: string; every: string; icon: IconName }[] = [
  { label: 'Live stock', every: 'Every 2 hours', icon: 'cube' },
  { label: 'Sales orders', every: 'Every 2 hours', icon: 'receipt' },
  { label: 'Original packing slips', every: 'Every hour', icon: 'document-text' },
  { label: 'Sale bills', every: 'Every 2 hours', icon: 'cash' },
];

export default function Profile() {
  const c = useColors();
  const { user, signOut } = useAuth();
  const { role, can, godowns, allGodowns } = useAccess();
  const { lastSync, syncNow } = useStore();
  const [haptics, setHaptics] = useState(true);
  const [beep, setBeep] = useState(true);
  const [syncing, setSyncing] = useState(false);

  return (
    <Screen tabs>
      <Text style={[font.h1, { color: c.text, marginTop: 6 }]}>Account</Text>

      <Card style={{ marginTop: 18, padding: 18 }}>
        <Row style={{ gap: 14 }}>
          <View style={{ width: 60, height: 60, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Image source={require('@/assets/images/aeromen-mark.png')} style={{ width: 40, height: 40 * (267 / 480) }} resizeMode="contain" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[font.h3, { color: c.text }]}>{user?.name}</Text>
            <Text style={[font.small, { color: c.muted, marginTop: 2 }]} numberOfLines={1}>{user?.email}</Text>
            <View style={{ flexDirection: 'row', marginTop: 8, gap: 6 }}>
              <View style={{ backgroundColor: c.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                <Text style={[font.tiny, { color: c.primary, fontSize: 10 }]}>{(role?.name ?? 'No role').toUpperCase()}</Text>
              </View>
              <View style={{ backgroundColor: c.tealSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                <Text style={[font.tiny, { color: c.teal, fontSize: 10 }]}>{allGodowns ? 'ALL GODOWNS' : godowns.map((g) => g.short.toUpperCase()).join(' · ')}</Text>
              </View>
            </View>
          </View>
        </Row>
      </Card>

      {can('admin.users') && (
        <>
          <SectionTitle title="Admin" />
          <Card style={{ paddingVertical: 4 }}>
            <Link icon="people" label="Users and roles" onPress={() => router.push('/admin')} />
          </Card>
        </>
      )}

      <SectionTitle title="Logic ERP sync" action={!can('logic.sync') ? undefined : syncing ? 'Syncing…' : 'Sync now'} onAction={() => {
        setSyncing(true);
        setTimeout(() => {
          syncNow();
          setSyncing(false);
          buzz();
        }, 1200);
      }} />
      <Card style={{ paddingVertical: 4 }}>
        {SYNCS.map((s, i) => (
          <Row key={s.label} style={{ paddingVertical: 12, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
            <IconTile icon={s.icon} color={c.indigo} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { color: c.text }]}>{s.label}</Text>
              <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{s.every} · last {timeAgo(lastSync)}</Text>
            </View>
            <Ionicons name="checkmark-circle" size={20} color={c.teal} />
          </Row>
        ))}
      </Card>

      <SectionTitle title="Appearance" />
      <ThemePicker />

      <SectionTitle title="Scanner" />
      <Card style={{ paddingVertical: 4 }}>
        <Toggle icon="pulse" label="Vibrate on scan" value={haptics} onChange={setHaptics} />
        <Toggle icon="volume-high" label="Beep on scan" value={beep} onChange={setBeep} border />
      </Card>

      <SectionTitle title="Tools" />
      <Card style={{ paddingVertical: 4 }}>
        {can('ai.use') && <Link icon="sparkles" label="Ask the AI assistant" onPress={() => router.push('/assistant')} />}
        {can('stock.transfer') && <Link icon="swap-horizontal" label="Transfer between racks" onPress={() => router.push('/transfer')} border={can('ai.use')} />}
        <Link icon="print" label="Print rack QR stickers" border={can('ai.use') || can('stock.transfer')} />
      </Card>

      <Button title="Sign out" icon="log-out-outline" variant="ghost" style={{ marginTop: 26 }} onPress={() => {
        signOut();
        router.replace('/login');
      }} />
      <Text style={[font.small, { color: c.faint, textAlign: 'center', marginTop: 14 }]}>Aeromen Stock · v1.0 (UI preview)</Text>
    </Screen>
  );
}

function Toggle({ icon, label, value, onChange, border }: { icon: IconName; label: string; value: boolean; onChange: (v: boolean) => void; border?: boolean }) {
  const c = useColors();
  return (
    <Row style={{ paddingVertical: 10, gap: 12, borderTopWidth: border ? 1 : 0, borderTopColor: c.border }}>
      <IconTile icon={icon} color={c.primary} size={36} />
      <Text style={[font.body, { color: c.text, flex: 1 }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.primary, false: c.surface3 }} thumbColor="#fff" />
    </Row>
  );
}

function Link({ icon, label, onPress, border }: { icon: IconName; label: string; onPress?: () => void; border?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, borderTopWidth: border ? 1 : 0, borderTopColor: c.border, opacity: pressed ? 0.6 : 1 })}>
      <IconTile icon={icon} color={c.teal} size={36} />
      <Text style={[font.body, { color: c.text, flex: 1 }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );
}

const THEMES: { id: ThemePref; label: string; icon: IconName }[] = [
  { id: 'system', label: 'Phone', icon: 'phone-portrait-outline' },
  { id: 'light', label: 'Light', icon: 'sunny-outline' },
  { id: 'dark', label: 'Dark', icon: 'moon-outline' },
];

function ThemePicker() {
  const c = useColors();
  const { pref, setPref } = useThemePref();
  return (
    <Card style={{ padding: 6 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {THEMES.map((t) => {
          const on = pref === t.id;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${t.label} theme`}
              onPress={() => {
                tap();
                setPref(t.id);
              }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 14, backgroundColor: on ? c.primarySoft : 'transparent' }}>
              <Ionicons name={t.icon} size={22} color={on ? c.primary : c.muted} />
              <Text style={[font.small, { color: on ? c.text : c.muted, marginTop: 6, fontWeight: on ? '600' : '400' }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[font.small, { color: c.muted, fontSize: 12, textAlign: 'center', paddingVertical: 8 }]}>
        {pref === 'system' ? 'Follows your phone’s light or dark setting' : `Always ${pref}, whatever the phone uses`}
      </Text>
    </Card>
  );
}
