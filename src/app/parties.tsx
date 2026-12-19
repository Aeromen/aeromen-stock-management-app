import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CompanySwitch } from '@/components/nav';
import { Badge, Card, Empty, Field, Row, Screen, TopBar } from '@/components/ui';
import { bills, parties } from '@/data/docs';
import { statusMeta } from '@/data/mock';
import { useCompany } from '@/lib/company';
import { statusColor } from '@/lib/status';
import { useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

// Search a party by name and see its orders, packing slips and bills in one place.
export default function Parties() {
  const c = useColors();
  const { inView } = useCompany();
  const { orders, slips } = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const t = q.trim().toLowerCase();
  const list = parties.filter((p) => p.companies.some(inView) && (!t || p.name.toLowerCase().includes(t) || p.city.toLowerCase().includes(t)));

  return (
    <Screen header={<TopBar title="Party" subtitle="Search by name or city" right={<CompanySwitch />} />}>
      <Field icon="search" placeholder="Party name" value={q} onChangeText={setQ} autoFocus />
      {list.length === 0 && <Empty icon="people-outline" title="No party found" />}
      {list.map((p) => {
        const os = orders.filter((o) => o.customer === p.name && inView(o.company));
        const ss = slips.filter((s) => s.party === p.name && inView(s.company));
        const bs = bills.filter((b) => b.party === p.name && inView(b.company));
        const isOpen = open === p.id;
        return (
          <Card key={p.id} style={{ marginTop: 12 }} onPress={() => setOpen(isOpen ? null : p.id)}>
            <Row style={{ gap: 12 }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.indigoSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: c.indigo, fontWeight: '700', fontSize: 17 }}>{p.name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{p.name}</Text>
                <Text style={[font.small, { color: c.muted }]}>{p.city}, {p.state}</Text>
              </View>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={c.muted} />
            </Row>
            <Row style={{ gap: 8, marginTop: 10 }}>
              <Badge label={`${os.length} orders`} color={c.amber} />
              <Badge label={`${ss.length} slips`} color={c.teal} />
              <Badge label={`${bs.length} bills`} color={c.indigo} />
            </Row>
            {isOpen && (
              <View style={{ marginTop: 8 }}>
                <Text style={[font.small, { color: c.textSoft, marginTop: 4 }]}>
                  {p.phone}{p.gstin ? ` · GST ${p.gstin}` : ''}
                </Text>
                {os.map((o) => (
                  <Line key={o.id} left={`${o.number} · order ${o.orderNo}`} right={<Badge label={statusMeta[o.status].label} color={statusColor(c)[o.status]} />} onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })} />
                ))}
                {ss.map((s) => (
                  <Line key={s.id} left={`Packing slip ${s.number}`} right={<Text style={[font.small, { color: c.muted }]}>{s.assignedTo}</Text>} onPress={() => router.push({ pathname: '/slip/[id]', params: { id: s.id } })} />
                ))}
                {bs.map((b) => (
                  <Line key={b.id} left={`Bill ${b.number}`} right={<Text style={[font.small, { color: c.text, fontWeight: '600' }]}>{inr(b.amount)}</Text>} onPress={() => router.push('/bills')} />
                ))}
              </View>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}

function Line({ left, right, onPress }: { left: string; right: React.ReactNode; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, borderTopWidth: 1, borderTopColor: c.border, marginTop: 6, opacity: pressed ? 0.6 : 1 })}>
      <Text style={[font.body, { color: c.text }]}>{left}</Text>
      {right}
    </Pressable>
  );
}
