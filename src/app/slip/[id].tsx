import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CompanyTag } from '@/components/nav';
import { ScanSheet, type ScanResult } from '@/components/scan-sheet';
import { Sheet } from '@/components/sheet';
import { SizeGrid } from '@/components/size-grid';
import { BillForm, DecideButtons, DueCard, PickerChips, SlipProgress } from '@/components/slip-bits';
import { Badge, buzz, Button, Card, Empty, IconTile, Row, Screen, SectionTitle, Stepper, tap, TopBar } from '@/components/ui';
import { slipOrderIds, slipPcs, slipStatusMeta, slipValue } from '@/data/docs';
import { binById, findProduct, orders, productById, productName } from '@/data/mock';
import { useAccess, useAuth } from '@/lib/auth';
import { companyById } from '@/lib/company';
import { slipColor } from '@/lib/status';
import { allocate, useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

export default function SlipScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { slips, stock, updateSlip, setPicked, packSlip } = useStore();
  const { user } = useAuth();
  const { can } = useAccess();
  const s = slips.find((x) => x.id === id);
  const [cartons, setCartons] = useState(s?.cartons ?? 1);
  const [scanning, setScanning] = useState(false);
  const [refusing, setRefusing] = useState(false);
  const [askShort, setAskShort] = useState(false);
  if (!s) return <Screen header={<TopBar title="Packing slip" />}><Empty icon="help" title="Slip not found" /></Screen>;

  const me = user?.name.split(' ')[0] ?? '';
  const mine = s.assignedTo === me;
  const mySlipOrders = slipOrderIds(s).map((x) => orders.find((o) => o.id === x)!);
  const order = mySlipOrders[0];
  const scanned = s.picked;
  const canWork = mine || can('orders.assign');
  const scannedPcs = Object.values(scanned).reduce((a, b) => a + b, 0);
  const allPcs = slipPcs(s);
  const cancelled = s.cancels.reduce((a, x) => a + x.qty, 0);
  const lines = s.lines;
  const pack = () => {
    setAskShort(false);
    packSlip(s.id, me, cartons);
    buzz();
  };

  // Each scanned piece is checked against the slip, so a wrong size or item is caught before packing.
  function onCode(code: string): ScanResult {
    const p = findProduct(code);
    if (!p) return { ok: false, text: `Unknown code ${code}` };
    const line = s!.lines.find((l) => l.productId === p.id);
    if (!line) return { ok: false, text: `${productName(p)} is not on this slip` };
    const have = scanned[p.id] ?? 0;
    if (have >= line.qty) return { ok: false, text: `Already have all ${line.qty} of ${p.name} ${p.size}` };
    setPicked(s!.id, p.id, have + 1);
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
          <Info label="Sale order" value={mySlipOrders.map((o) => o.number).join(', ') || '-'} onPress={order ? () => router.push({ pathname: '/order/[id]', params: { id: order.id } }) : undefined} />
          <Info label="Sale invoice" value={s.invoiceNo ?? 'Not yet'} />
          <Info label="Transport" value={s.transport ?? '-'} />
          <Info label="Remark" value={s.remark ?? '-'} />
        </View>
      </Card>

      {/* Our extra fields */}
      <Card style={{ marginTop: 12, backgroundColor: c.primarySoft, borderColor: 'transparent' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
          <Info label="Picker" value={s.assignedTo} strong />
          <Info label="Made by" value={s.assignedBy} />
          <Info label="Approved by" value={s.status === 'approval' ? 'Waiting' : s.status === 'rejected' ? 'Not approved' : (s.decidedBy ?? '-')} />
          <Info label="Packed by" value={s.packedBy ?? '-'} />
          <Info label="Cartons" value={s.cartons ? String(s.cartons) : '-'} />
        </View>
      </Card>

      <DueCard party={s.party} company={s.company} />

      {s.status === 'approval' && <DecideButtons slip={s} by={me} refusing={refusing} setRefusing={setRefusing} />}
      {s.status === 'rejected' && (
        <Card style={{ marginTop: 12 }}>
          <Row style={{ gap: 12 }}>
            <IconTile icon="close" color={c.red} />
            <View style={{ flex: 1 }}>
              <Text style={[font.h3, { color: c.red }]}>Not approved by {s.decidedBy}</Text>
              <Text style={[font.small, { color: c.textSoft }]}>{s.rejectReason}. The pieces are pending again.</Text>
            </View>
          </Row>
        </Card>
      )}
      <SlipProgress slip={s} />

      <SectionTitle title="Items" text="Pieces in this slip, size wise" action={inr(slipValue(s))} />
      <SizeGrid lines={s.lines} rates />
      {cancelled > 0 && <Text style={[font.small, { color: c.amber, marginTop: 10 }]}>{cancelled} ordered pcs not in stock, {s.status === 'rejected' ? 'pending again' : 'cancelled from the order'}.</Text>}

      {(s.status === 'assigned' || s.status === 'picking') && (
        <>
          <SectionTitle title="Pick from these racks" text="Rack number and how many to take" />
          <Card style={{ paddingVertical: 6 }}>
            {s.lines.map((l, i) => {
              const p = productById(l.productId);
              const { plan, short } = allocate(stock, l.productId, l.qty);
              return (
                <View key={l.productId} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={[font.body, { color: c.text, fontWeight: '600', flex: 1 }]} numberOfLines={1}>{p.name} · {p.size}</Text>
                    {s.status === 'picking' ? (
                      <Pressable
                        disabled={!canWork}
                        hitSlop={8}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: (scanned[l.productId] ?? 0) >= l.qty }}
                        accessibilityLabel={`${p.name} ${p.size}, all ${l.qty} picked`}
                        onPress={() => {
                          tap();
                          setPicked(s.id, l.productId, (scanned[l.productId] ?? 0) >= l.qty ? 0 : l.qty);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ color: (scanned[l.productId] ?? 0) >= l.qty ? c.green : c.text, fontSize: 17, fontWeight: '700' }}>
                          {scanned[l.productId] ?? 0}/{l.qty}
                        </Text>
                        <Ionicons name={(scanned[l.productId] ?? 0) >= l.qty ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={(scanned[l.productId] ?? 0) >= l.qty ? c.green : c.muted} />
                      </Pressable>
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

      {(s.status === 'approval' || s.status === 'assigned' || s.status === 'picking') && can('orders.assign') && (
        <>
          <SectionTitle title="Give this slip to" text="Tap a name to change the picker" />
          <PickerChips value={s.assignedTo} party={s.party} pcs={allPcs} slipId={s.id} onChange={(p) => updateSlip(s.id, { assignedTo: p })} />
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
          <Button title="Slip is ready" icon="cube" disabled={!scannedPcs || cartons < 1} style={{ marginTop: 18, height: 58 }} onPress={() => (scannedPcs < allPcs ? setAskShort(true) : pack())} />
          {!scannedPcs && <Text style={[font.small, { color: c.muted, textAlign: 'center', marginTop: 8 }]}>Scan the pieces, or tap the circle when an item is fully picked.</Text>}
          <Sheet open={askShort} onClose={() => setAskShort(false)} icon="alert-circle" color={c.red} title={`${allPcs - scannedPcs} pcs not picked`} text="CORE items stay pending. Other items will be cancelled from the order.">
            {lines.filter((l) => (scanned[l.productId] ?? 0) < l.qty).map((l) => (
              <Text key={l.productId} style={[font.body, { color: c.text, marginBottom: 8 }]}>{productName(productById(l.productId))}: {scanned[l.productId] ?? 0} of {l.qty}</Text>
            ))}
            <Button title="Keep picking" style={{ marginTop: 8 }} onPress={() => setAskShort(false)} />
            <Button title={`Ready with ${scannedPcs} pcs`} variant="ghost" style={{ marginTop: 10 }} onPress={pack} />
          </Sheet>
        </>
      )}

      {s.status === 'packed' && (
        <Card style={{ marginTop: 18 }}>
          <Row style={{ gap: 12 }}>
            <Ionicons name="time" size={26} color={c.amber} />
            <Text style={[font.body, { color: c.text, flex: 1 }]}>Ready. Waiting for the sale bill from Logic.</Text>
          </Row>
          {can('bills.send') && <BillForm s={s} />}
        </Card>
      )}
      {s.status === 'billed' && (
        <Card style={{ marginTop: 18 }} onPress={() => router.push('/bills')}>
          <Row style={{ gap: 12 }}>
            <Ionicons name="checkmark-circle" size={26} color={c.green} />
            <Text style={[font.body, { color: c.text, flex: 1 }]}>Sale bill {s.invoiceNo} made.</Text>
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
