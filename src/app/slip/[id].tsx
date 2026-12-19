import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { CompanyTag } from '@/components/nav';
import { ScanSheet, type ScanResult } from '@/components/scan-sheet';
import { SizeGrid } from '@/components/size-grid';
import { Badge, buzz, Button, Card, Chip, Empty, Row, Screen, SectionTitle, Stepper, TopBar } from '@/components/ui';
import { slipPcs, slipStatusMeta, slipValue } from '@/data/docs';
import { binById, findProduct, orders, productById, productName } from '@/data/mock';
import { useAccess, useAuth } from '@/lib/auth';
import { companyById } from '@/lib/company';
import { slipColor } from '@/lib/status';
import { allocate, useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

export default function SlipScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { slips, stock, updateSlip } = useStore();
  const { user, users, roles } = useAuth();
  const { can } = useAccess();
  const s = slips.find((x) => x.id === id);
  const [cartons, setCartons] = useState(s?.cartons ?? 1);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<Record<string, number>>({});
  if (!s) return <Screen header={<TopBar title="Packing slip" />}><Empty icon="help" title="Slip not found" /></Screen>;

  const me = user?.name.split(' ')[0] ?? '';
  const mine = s.assignedTo === me;
  const order = orders.find((o) => o.id === s.orderId);
  const pickers = users
    .filter((u) => u.active && roles.find((r) => r.id === u.roleId)?.permissions.includes('orders.pick'))
    .map((u) => u.name.split(' ')[0]!);
  const canWork = mine || can('orders.assign');
  const scannedPcs = Object.values(scanned).reduce((a, b) => a + b, 0);
  const allPcs = slipPcs(s);

  // Each scanned piece is checked against the slip, so a wrong size or item is caught before packing.
  function onCode(code: string): ScanResult {
    const p = findProduct(code);
    if (!p) return { ok: false, text: `Unknown code ${code}` };
    const line = s!.lines.find((l) => l.productId === p.id);
    if (!line) return { ok: false, text: `${productName(p)} is not on this slip` };
    const have = scanned[p.id] ?? 0;
    if (have >= line.qty) return { ok: false, text: `Already have all ${line.qty} of ${p.name} ${p.size}` };
    setScanned((x) => ({ ...x, [p.id]: have + 1 }));
    return { ok: true, text: `+1 ${productName(p)}` };
  }

  return (
    <Screen header={<TopBar title={s.number} subtitle={`${s.party} · ${slipPcs(s)} pcs`} right={<Badge label={slipStatusMeta[s.status].label} color={slipColor(c)[s.status]} />} />}>
      {/* Header as on the printed packing list */}
      <Card>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={[font.tiny, { color: c.muted }]}>TO</Text>
            <Text style={{ color: c.text, fontSize: 19, fontWeight: '700', marginTop: 2 }}>{s.party}</Text>
            <Text style={[font.small, { color: c.textSoft }]}>{s.city}, {s.state}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[font.tiny, { color: c.muted }]}>FROM</Text>
            <Text style={[font.small, { color: c.text, fontWeight: '600', marginTop: 2 }]}>{companyById(s.company).name}</Text>
            <View style={{ marginTop: 4 }}><CompanyTag company={s.company} /></View>
          </View>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border, marginVertical: 12 }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
          <Info label="Slip no" value={s.number} />
          <Info label="Date" value={s.date} />
          <Info label="Sale order" value={order ? `${order.number} (${order.orderNo})` : '-'} onPress={order ? () => router.push({ pathname: '/order/[id]', params: { id: order.id } }) : undefined} />
          <Info label="Sale invoice" value={s.invoiceNo ?? 'Not yet'} />
          <Info label="Transport" value={s.transport ?? '-'} />
          <Info label="Remark" value={s.remark ?? '-'} />
        </View>
      </Card>

      {/* Our extra fields */}
      <Card style={{ marginTop: 12, backgroundColor: c.primarySoft, borderColor: 'transparent' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
          <Info label="Picker" value={s.assignedTo} strong />
          <Info label="Given by" value={s.assignedBy} />
          <Info label="Packed by" value={s.packedBy ?? '-'} />
          <Info label="Cartons" value={s.cartons ? String(s.cartons) : '-'} />
        </View>
      </Card>

      <SectionTitle title="Items" action={inr(slipValue(s))} />
      <SizeGrid lines={s.lines} rates />

      {(s.status === 'assigned' || s.status === 'picking') && (
        <>
          <SectionTitle title="Pick from these racks" />
          <Card style={{ paddingVertical: 6 }}>
            {s.lines.map((l, i) => {
              const p = productById(l.productId);
              const { plan, short } = allocate(stock, l.productId, l.qty);
              return (
                <View key={l.productId} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={[font.body, { color: c.text, fontWeight: '600', flex: 1 }]} numberOfLines={1}>{p.name} · {p.size}</Text>
                    {s.status === 'picking' ? (
                      <Text style={{ color: (scanned[l.productId] ?? 0) >= l.qty ? c.green : c.text, fontSize: 17, fontWeight: '700' }}>
                        {scanned[l.productId] ?? 0}/{l.qty}
                      </Text>
                    ) : (
                      <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>×{l.qty}</Text>
                    )}
                  </Row>
                  <Row style={{ flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {plan.map((a) => (
                      <View key={a.binId} style={{ backgroundColor: c.surface2, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 }}>
                        <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{binById(a.binId)?.code}  <Text style={{ color: c.muted, fontWeight: '500' }}>take {a.qty}</Text></Text>
                      </View>
                    ))}
                    {short > 0 && <Badge label={`${short} not on racks`} color={c.red} />}
                  </Row>
                </View>
              );
            })}
          </Card>
        </>
      )}

      {(s.status === 'assigned' || s.status === 'picking') && can('orders.assign') && (
        <>
          <SectionTitle title="Give this slip to" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {pickers.map((p) => (
              <Chip key={p} label={p} icon="person" active={s.assignedTo === p} onPress={() => updateSlip(s.id, { assignedTo: p })} />
            ))}
          </ScrollView>
        </>
      )}

      {s.status === 'assigned' && canWork && (
        <Button title="Start picking" icon="hand-left" style={{ marginTop: 20, height: 58 }} onPress={() => { updateSlip(s.id, { status: 'picking' }); buzz(); }} />
      )}

      {s.status === 'picking' && canWork && (
        <>
          <Button
            title={scannedPcs ? `Scanned ${scannedPcs} of ${allPcs} pcs` : 'Scan pieces'}
            icon="scan"
            variant={scannedPcs >= allPcs ? 'ghost' : 'primary'}
            style={{ marginTop: 18, height: 58 }}
            onPress={() => setScanning(true)}
          />
          <ScanSheet
            open={scanning}
            onClose={() => setScanning(false)}
            title={s.number}
            hint="Scan every piece before packing"
            onCode={onCode}
            keepOpen
            footer={`${scannedPcs} of ${allPcs} pcs scanned`}
            testCode={() => {
              const l = s.lines.find((x) => (scanned[x.productId] ?? 0) < x.qty) ?? s.lines[0]!;
              return productById(l.productId).barcode;
            }}
          />
          <SectionTitle title="How many cartons?" />
          <Row style={{ gap: 12 }}>
            <Stepper value={cartons} max={50} onChange={setCartons} />
            <Text style={[font.small, { color: c.muted, flex: 1 }]}>Count the boxes after packing</Text>
          </Row>
          <Button title="All packed" icon="cube" style={{ marginTop: 18, height: 58 }} onPress={() => { updateSlip(s.id, { status: 'packed', packedBy: me, cartons }); buzz(); }} />
        </>
      )}

      {s.status === 'packed' && (
        <Card style={{ marginTop: 18 }}>
          <Row style={{ gap: 12 }}>
            <Ionicons name="time" size={26} color={c.amber} />
            <Text style={[font.body, { color: c.text, flex: 1 }]}>Packed. Waiting for the office to make the sale bill in Logic.</Text>
          </Row>
        </Card>
      )}
      {s.status === 'billed' && (
        <Card style={{ marginTop: 18 }} onPress={() => router.push('/bills')}>
          <Row style={{ gap: 12 }}>
            <Ionicons name="checkmark-circle" size={26} color={c.green} />
            <Text style={[font.body, { color: c.text, flex: 1 }]}>Sale bill {s.invoiceNo} made and sent to the party.</Text>
            <Ionicons name="chevron-forward" size={18} color={c.muted} />
          </Row>
        </Card>
      )}
    </Screen>
  );
}

function Info({ label, value, strong, onPress }: { label: string; value: string; strong?: boolean; onPress?: () => void }) {
  const c = useColors();
  return (
    <View style={{ width: '50%', paddingRight: 8 }}>
      <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{label}</Text>
      <Text onPress={onPress} style={{ color: onPress ? c.primary : c.text, fontSize: strong ? 17 : 15, fontWeight: strong ? '700' : '600', marginTop: 1 }} numberOfLines={1}>{value}</Text>
    </View>
  );
}
