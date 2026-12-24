import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { PendingOut } from '@/components/pending-out';
import { PickerReport } from '@/components/picker-report';
import { Badge, Card, Chip, Divider, Empty, Row, Screen, SectionTitle, TopBar } from '@/components/ui';
import { deadStock, outReasons, slipPcs } from '@/data/docs';
import { productById } from '@/data/mock';
import { useCompany } from '@/lib/company';
import { locationsOf, useStore } from '@/lib/store';
import { font, num, useColors } from '@/theme';

type Tab = 'output' | 'pickers' | 'dead';
const TABS: { id: Tab; label: string }[] = [{ id: 'output', label: 'Output' }, { id: 'pickers', label: 'Pickers' }, { id: 'dead', label: 'Dead stock' }];
const DAYS = [30, 60, 90, 180];

export default function Reports() {
  const c = useColors();
  const [tab, setTab] = useState<Tab>('output');
  return (
    <Screen header={<TopBar title="Reports" subtitle="Stock out, picker work, dead stock" right={<CompanySwitch />} />}>
      <Row style={{ backgroundColor: c.surface3, borderRadius: 16, padding: 4 }}>
        {TABS.map(({ id: t, label }) => (
          <Text
            key={t}
            onPress={() => setTab(t)}
            style={{ flex: 1, textAlign: 'center', paddingVertical: 12, borderRadius: 12, overflow: 'hidden', fontSize: 16, fontWeight: '700', color: tab === t ? c.text : c.muted, backgroundColor: tab === t ? c.surface : 'transparent' }}>
            {label}
          </Text>
        ))}
      </Row>
      {tab === 'output' ? <OutputReport /> : tab === 'pickers' ? <PickerReport /> : <DeadStock />}
    </Screen>
  );
}

/** Everything that left the godown: packed slips and stock taken out without an order. */
function OutputReport() {
  const c = useColors();
  const { inView } = useCompany();
  const { slips, directOuts } = useStore();
  const packed = slips.filter((s) => inView(s.company) && (s.status === 'packed' || s.status === 'billed'));
  const outs = directOuts.filter((d) => inView(d.company));
  const slipPcsTotal = packed.reduce((a, s) => a + slipPcs(s), 0);
  const outPcs = outs.reduce((a, d) => a + d.items.reduce((x, i) => x + i.qty, 0), 0);
  const pending = outs.filter((d) => !d.billNo);

  return (
    <>
      <Row style={{ gap: 10, marginTop: 16 }}>
        <Stat label="With slip" value={num(slipPcsTotal)} />
        <Stat label="Without order" value={num(outPcs)} />
        <Stat label="Bill pending" value={String(pending.length)} warn={pending.length > 0} />
      </Row>

      <SectionTitle title="With packing slip" text="Stock sent against orders" />
      <Card style={{ paddingVertical: 4 }}>
        {packed.length === 0 && <Text style={[font.small, { color: c.muted, paddingVertical: 12 }]}>Nothing packed yet.</Text>}
        {packed.map((s, i) => (
          <View key={s.id}>
            {i > 0 && <Divider />}
            <Row style={{ paddingVertical: 12, gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Row style={{ gap: 8 }}>
                  <Text style={[font.body, { color: c.text, fontWeight: '600' }]} onPress={() => router.push({ pathname: '/slip/[id]', params: { id: s.id } })}>{s.number}</Text>
                  <CompanyTag company={s.company} />
                </Row>
                <Text style={[font.small, { color: c.muted }]}>{s.party} · {s.date} · packed by {s.packedBy ?? '-'}</Text>
              </View>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{slipPcs(s)} pcs</Text>
            </Row>
          </View>
        ))}
      </Card>

      <SectionTitle title="Without order" text="Stock taken by hand, no sale order" />
      {outs.length === 0 && <Empty icon="bag-handle-outline" title="Nothing taken out without an order" />}
      {pending.map((d) => (
        <PendingOut key={d.id} id={d.id} />
      ))}
      {outs.filter((d) => d.billNo).map((d) => (
        <Card key={d.id} style={{ marginBottom: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={[font.mono, { color: c.muted }]}>{d.number}</Text>
            <Badge label={`Bill ${d.billNo}`} color={c.green} />
          </Row>
          <Text style={[font.body, { color: c.text, fontWeight: '600', marginTop: 4 }]}>{d.party}</Text>
          <Text style={[font.small, { color: c.muted }]}>
            {d.items.reduce((a, b) => a + b.qty, 0)} pcs · {outReasons.find((r) => r.id === d.reason)?.label} · {d.by}
          </Text>
        </Card>
      ))}
    </>
  );
}

/** Logic's dead stock report: items that have not moved for N days, with where they sit. */
function DeadStock() {
  const c = useColors();
  const { inView } = useCompany();
  const { stock } = useStore();
  const [days, setDays] = useState(90);
  const rows = deadStock.filter((r) => r.days >= days && inView(productById(r.productId).company));
  const pcs = rows.reduce((a, r) => a + r.qty, 0);

  return (
    <>
      <Text style={[font.small, { color: c.muted, marginTop: 16 }]}>Not sold or moved for at least</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
        {DAYS.map((d) => (
          <Chip key={d} label={`${d} days`} active={days === d} onPress={() => setDays(d)} />
        ))}
      </ScrollView>
      <Row style={{ gap: 10, marginTop: 12 }}>
        <Stat label="Items" value={num(rows.length)} />
        <Stat label="Pieces" value={num(pcs)} />
      </Row>
      <Text style={[font.small, { color: c.muted, marginTop: 10 }]}>From Logic&apos;s report. Demo figures until Logic sends the real data.</Text>
      <Card style={{ paddingVertical: 4, marginTop: 12 }}>
        {rows.slice(0, 60).map((r, i) => {
          const p = productById(r.productId);
          const rack = locationsOf(stock, r.productId)[0]?.bin.code;
          return (
            <View key={r.productId}>
              {i > 0 && <Divider />}
              <Row style={{ paddingVertical: 11, gap: 10 }} >
                <View style={{ flex: 1 }}>
                  <Text style={[font.body, { color: c.text, fontWeight: '600' }]} numberOfLines={1} onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}>{p.name} · {p.size}</Text>
                  <Text style={[font.small, { color: c.muted }]}>Last moved {r.lastSold}{rack ? ` · rack ${rack}` : ''}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{r.qty} pcs</Text>
                  <Text style={[font.small, { color: r.days >= 180 ? c.red : c.amber, fontWeight: '600' }]}>{r.days} days</Text>
                </View>
              </Row>
            </View>
          );
        })}
        {rows.length > 60 && <Text style={[font.small, { color: c.muted, textAlign: 'center', paddingVertical: 12 }]}>and {rows.length - 60} more</Text>}
      </Card>
    </>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  const c = useColors();
  return (
    <Card style={{ flex: 1, padding: 14 }}>
      <Text style={{ color: warn ? c.amber : c.text, fontSize: 22, fontWeight: '700' }}>{value}</Text>
      <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{label}</Text>
    </Card>
  );
}
