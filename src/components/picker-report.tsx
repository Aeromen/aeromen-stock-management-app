import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge, Card, Chip, Empty, Progress, Row, tap } from '@/components/ui';
import { pickedPcs, slipPcs } from '@/data/docs';
import { useNow } from '@/lib/alerts';
import { usePickers } from '@/lib/auth';
import { useCompany } from '@/lib/company';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

const PERIODS = [{ label: 'Today', days: 1 }, { label: '7 days', days: 7 }, { label: '30 days', days: 30 }];

/** How much work each picker was given and how much is done. */
export function PickerReport() {
  const c = useColors();
  const { slips } = useStore();
  const { inView } = useCompany();
  const pickers = usePickers();
  const now = useNow();
  const [days, setDays] = useState(7);
  const [open, setOpen] = useState<string | null>(null);
  const start = days === 1 ? new Date(now).setHours(0, 0, 0, 0) : now - days * 24 * 3600e3;
  const given = slips.filter((s) => inView(s.company) && s.status !== 'approval' && s.status !== 'rejected' && (s.decidedAt ?? s.confirmedAt) >= start);
  const names = [...new Set([...pickers, ...given.map((s) => s.assignedTo)])];

  return (
    <>
      <Row style={{ marginTop: 16 }}>
        {PERIODS.map((p) => <Chip key={p.days} label={p.label} active={days === p.days} onPress={() => setDays(p.days)} />)}
      </Row>
      {names.length === 0 && <Empty icon="people-outline" title="No pickers yet" />}
      {names.map((name) => {
        const list = given.filter((s) => s.assignedTo === name);
        const asked = list.reduce((a, s) => a + (s.asked ?? slipPcs(s)), 0);
        const done = list.reduce((a, s) => a + pickedPcs(s), 0);
        const ready = list.filter((s) => s.status === 'packed' || s.status === 'billed').length;
        const isOpen = open === name;
        return (
          <Card key={name} style={{ marginTop: 12 }} onPress={list.length ? () => setOpen(isOpen ? null : name) : undefined}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{name}</Text>
              {list.length > 0 && <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={c.muted} />}
            </Row>
            {list.length === 0 ? (
              <Text style={[font.small, { color: c.muted, marginTop: 4 }]}>No work given in this time</Text>
            ) : (
              <>
                <Row style={{ marginTop: 12 }}>
                  <Num label="Given" value={asked} />
                  <Num label="Picked" value={done} color={c.green} />
                  <Num label="Left" value={asked - done} color={asked > done ? c.amber : undefined} />
                  <Num label="Slips ready" value={`${ready}/${list.length}`} />
                </Row>
                <View style={{ marginTop: 12 }}><Progress value={asked ? done / asked : 0} color={done >= asked ? c.green : c.amber} height={8} /></View>
              </>
            )}
            {isOpen && list.map((s) => {
              const all = s.asked ?? slipPcs(s);
              const n = pickedPcs(s);
              return (
                <Pressable
                  key={s.id}
                  onPress={() => {
                    tap();
                    router.push({ pathname: '/slip/[id]', params: { id: s.id } });
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.border, marginTop: 12, marginBottom: -12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[font.body, { color: c.text, fontWeight: '600' }]} numberOfLines={1}>{s.party}</Text>
                    <Text style={[font.small, { color: c.muted }]}>{s.number} · {n} of {all} pcs</Text>
                  </View>
                  <Badge label={n >= all ? 'Fully picked' : 'Not fully picked'} color={n >= all ? c.green : c.amber} />
                </Pressable>
              );
            })}
          </Card>
        );
      })}
    </>
  );
}

function Num({ label, value, color }: { label: string; value: number | string; color?: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: color ?? c.text, fontSize: 20, fontWeight: '700' }}>{value}</Text>
      <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{label}</Text>
    </View>
  );
}
