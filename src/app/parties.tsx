import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { CategoryBadge, categoryColor, DueText } from '@/components/slip-bits';
import { Badge, buzz, Button, Card, Chip, Empty, Field, Row, Screen, TopBar } from '@/components/ui';
import { CATEGORIES, parties, type Category } from '@/data/docs';
import { statusMeta } from '@/data/mock';
import { useAccess } from '@/lib/auth';
import { useCompany } from '@/lib/company';
import { statusColor } from '@/lib/status';
import { useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

// Search a party by name and see its orders, packing slips and bills in one place.
export default function Parties() {
  const c = useColors();
  const { inView } = useCompany();
  const { orders, slips, bills, partyRules, setPartyRule } = useStore();
  const { can } = useAccess();
  const [show, setShow] = useState<Category | 'hold' | null>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const t = q.trim().toLowerCase();
  const rule = (name: string) => partyRules[name] ?? { category: 'C' as const, hold: false };
  const list = parties.filter((p) => (!show || (show === 'hold' ? rule(p.name).hold : rule(p.name).category === show)) && p.companies.some(inView) && (!t || p.name.toLowerCase().includes(t) || p.city.toLowerCase().includes(t)));

  return (
    <Screen header={<TopBar title="Party" subtitle="Search by name or city" right={<CompanySwitch />} />}>
      <Field icon="search" placeholder="Party name" value={q} onChangeText={setQ} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
        <Chip label="All" active={!show} onPress={() => setShow(null)} />
        {CATEGORIES.map((x) => <Chip key={x} label={`Category ${x}`} tone={categoryColor(c)[x]} active={show === x} onPress={() => setShow(x)} />)}
        <Chip label="On hold" tone={c.red} active={show === 'hold'} onPress={() => setShow('hold')} />
      </ScrollView>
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
              {rule(p.name).hold && <Badge label="On hold" color={c.red} />}
              <CategoryBadge category={rule(p.name).category} />
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={c.muted} />
            </Row>
            <Row style={{ gap: 8, marginTop: 10 }}>
              <Badge label={`${os.length} orders`} color={c.amber} />
              <Badge label={`${ss.length} slips`} color={c.teal} />
              <Badge label={`${bs.length} bills`} color={c.indigo} />
            </Row>
            {p.companies.filter(inView).map((co) => (
              <Row key={co} style={{ gap: 8, marginTop: 10 }}>
                <DueText party={p.name} company={co} />
                <CompanyTag company={co} />
              </Row>
            ))}
            {isOpen && can('parties.manage') && (
              <View style={{ marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: c.border }}>
                <Text style={[font.small, { color: c.muted, marginBottom: 8 }]}>Category. A gets packing slips first.</Text>
                <Row>
                  {CATEGORIES.map((x) => (
                    <Chip key={x} label={`   ${x}   `} tone={categoryColor(c)[x]} active={rule(p.name).category === x} onPress={() => setPartyRule(p.name, { category: x })} />
                  ))}
                </Row>
                <Button
                  title={rule(p.name).hold ? 'Release hold' : 'Hold packing slips'}
                  icon={rule(p.name).hold ? 'play' : 'pause'}
                  variant={rule(p.name).hold ? 'primary' : 'ghost'}
                  style={{ marginTop: 14 }}
                  onPress={() => {
                    setPartyRule(p.name, { hold: !rule(p.name).hold });
                    buzz();
                  }}
                />
              </View>
            )}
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
