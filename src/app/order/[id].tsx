import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { SizeGrid } from '@/components/size-grid';
import { Badge, buzz, Button, Card, Chip, IconTile, Row, Screen, SectionTitle, TopBar } from '@/components/ui';
import { binById, productById, productName, statusMeta } from '@/data/mock';
import { useAccess, useAuth } from '@/lib/auth';
import { statusColor } from '@/lib/status';
import { allocate, useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

const STEPS = ['Sale order', 'Packing slip', 'Packed', 'Slip matched', 'Bill sent'];

export default function OrderScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orders, stock, slips, createSlip } = useStore();
  const { user } = useAuth();
  const { users, roles } = useAuth();
  const me = user?.name.split(' ')[0] ?? 'Manager';
  const { can } = useAccess();
  // Pickers are the active people whose role allows picking.
  const pickers = users
    .filter((u) => u.active && roles.find((r) => r.id === u.roleId)?.permissions.includes('orders.pick'))
    .map((u) => u.name.split(' ')[0]!);
  const o = orders.find((x) => x.id === id) ?? orders[0];
  const [picker, setPicker] = useState(o.picker ?? '');
  const slip = slips.find((x) => x.orderId === o.id);
  const [recon, setRecon] = useState<null | 'ok' | 'bad'>(o.status === 'billed' ? 'ok' : null);

  const step = { new: 1, picking: 2, packed: 3, billed: 5 }[o.status];
  const value = o.lines.reduce((a, l) => a + l.qty * l.rate, 0);
  const pcs = o.lines.reduce((a, l) => a + l.qty, 0);

  const mismatches = o.originalSlip
    ? o.lines.filter((l) => (o.originalSlip![l.productId] ?? 0) !== l.qty).map((l) => ({ ...l, slip: o.originalSlip![l.productId] ?? 0 }))
    : [];

  return (
    <Screen header={<TopBar title={o.number} subtitle={`${o.customer} · ${o.city}`} right={<Badge label={statusMeta[o.status].label} color={statusColor(c)[o.status]} />} />}>
      {/* progress */}
      <Card style={{ paddingVertical: 18 }}>
        <Row>
          {STEPS.map((s, i) => {
            const done = i < step;
            return (
              <View key={s} style={{ flex: 1, alignItems: 'center' }}>
                <Row style={{ width: '100%' }}>
                  <View style={{ flex: 1, height: 2, backgroundColor: i === 0 ? 'transparent' : done ? c.teal : c.surface3 }} />
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: done ? c.teal : c.surface3, alignItems: 'center', justifyContent: 'center' }}>
                    {done ? <Ionicons name="checkmark" size={15} color={c.bg} /> : <Text style={{ color: c.muted, fontSize: 11, fontWeight: '600' }}>{i + 1}</Text>}
                  </View>
                  <View style={{ flex: 1, height: 2, backgroundColor: i === STEPS.length - 1 ? 'transparent' : i + 1 < step ? c.teal : c.surface3 }} />
                </Row>
                <Text style={{ color: done ? c.text : c.muted, fontSize: 10, fontWeight: '600', marginTop: 6, textAlign: 'center' }}>{s}</Text>
              </View>
            );
          })}
        </Row>
      </Card>

      <Row style={{ gap: 10, marginTop: 12 }}>
        <Card style={{ flex: 1, padding: 14 }}>
          <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>Pieces</Text>
          <Text style={[font.h2, { color: c.text }]}>{pcs}</Text>
        </Card>
        <Card style={{ flex: 1, padding: 14 }}>
          <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>Order value</Text>
          <Text style={[font.h2, { color: c.text }]}>{inr(value)}</Text>
        </Card>
      </Row>

      <SectionTitle title="Order form" />
      <Card style={{ marginBottom: 10 }}>
        <Row style={{ flexWrap: 'wrap', rowGap: 8 }}>
          {[
            ['Order no', o.orderNo],
            ['Date', o.date],
            ['Party', `${o.customer}, ${o.state}`],
            ['Transport', o.transport ?? '-'],
            ['Agent', o.agent ?? '-'],
            ['Remark', o.remark ?? '-'],
          ].map(([k, v]) => (
            <View key={k} style={{ width: '50%', paddingRight: 8 }}>
              <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{k}</Text>
              <Text style={[font.body, { color: c.text, fontWeight: '600' }]} numberOfLines={1}>{v}</Text>
            </View>
          ))}
        </Row>
      </Card>
      <SizeGrid lines={o.lines} />

      {slip ? (
        <Card style={{ marginTop: 14, backgroundColor: c.primarySoft, borderColor: 'transparent' }} onPress={() => router.push({ pathname: '/slip/[id]', params: { id: slip.id } })}>
          <Row style={{ gap: 12 }}>
            <IconTile icon="clipboard" color={c.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[font.h3, { color: c.text }]}>Packing slip {slip.number}</Text>
              <Text style={[font.small, { color: c.textSoft }]}>Given to {slip.assignedTo}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.muted} />
          </Row>
        </Card>
      ) : o.status === 'new' && can('orders.assign') ? (
        <>
          <SectionTitle title="Make packing slip for" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {pickers.map((p) => (
              <Chip key={p} label={p} icon="person" active={picker === p} onPress={() => setPicker(p)} />
            ))}
          </ScrollView>
          <Button
            title={picker ? `Make slip and give to ${picker}` : 'Choose a person'}
            icon="clipboard"
            disabled={!picker}
            style={{ marginTop: 16, height: 56 }}
            onPress={() => {
              const sid = createSlip(o.id, picker, me);
              buzz();
              router.push({ pathname: '/slip/[id]', params: { id: sid } });
            }}
          />
        </>
      ) : null}

      <SectionTitle title="Where the items are" />
      {o.lines.map((l, i) => {
        const p = productById(l.productId);
        const { plan, short } = allocate(stock, l.productId, l.qty);
        return (
          <Animated.View key={l.productId} entering={FadeInDown.delay(i * 60)}>
            <Card style={{ marginBottom: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[font.h3, { color: c.text }]} numberOfLines={1}>{productName(p)}</Text>
                  <Text style={[font.mono, { color: c.muted, fontSize: 12, marginTop: 2 }]}>{p.itemCode} · {inr(l.rate)}</Text>
                </View>
                <Text style={[font.h2, { color: c.text }]}>×{l.qty}</Text>
              </Row>
              <Text style={[font.tiny, { color: c.muted, marginTop: 12, marginBottom: 6 }]}>PICK FROM</Text>
              <Row style={{ flexWrap: 'wrap', gap: 6 }}>
                {plan.map((a) => (
                  <View key={a.binId} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: a.empties ? c.greenSoft : c.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}>
                    <Text style={[font.small, { color: a.empties ? c.green : c.indigo, fontWeight: '600', fontSize: 12 }]}>
                      {binById(a.binId)?.code} → {a.qty}
                    </Text>
                    {a.empties && <Ionicons name="sparkles" size={11} color={c.green} style={{ marginLeft: 4 }} />}
                  </View>
                ))}
              </Row>
              {short > 0 && (
                <Row style={{ marginTop: 10, gap: 6 }}>
                  <Ionicons name="alert-circle" size={14} color={c.red} />
                  <Text style={[font.small, { color: c.red, fontSize: 12 }]}>Short by {short} pcs on racks</Text>
                </Row>
              )}
            </Card>
          </Animated.View>
        );
      })}
      <Row style={{ gap: 6, marginTop: 2 }}>
        <Ionicons name="sparkles" size={12} color={c.green} />
        <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>Green racks become empty after this pick</Text>
      </Row>

      {(o.status === 'packed' || o.status === 'billed') && (
        <>
          <SectionTitle title="Match with Logic packing slip" />
          {recon === null && !can('orders.pack') ? (
            <Text style={[font.small, { color: c.muted }]}>Waiting for a packer to compare the slips.</Text>
          ) : recon === null ? (
            <Button title="Compare rough vs original slip" icon="git-compare" variant="ghost" onPress={() => { setRecon(mismatches.length ? 'bad' : 'ok'); buzz(); }} />
          ) : recon === 'ok' ? (
            <Animated.View entering={ZoomIn.springify()}>
              <Card style={{ borderColor: c.teal + '66' }}>
                <Row style={{ gap: 12 }}>
                  <IconTile icon="checkmark-done" color={c.teal} />
                  <View style={{ flex: 1 }}>
                    <Text style={[font.h3, { color: c.teal }]}>All matched</Text>
                    <Text style={[font.small, { color: c.muted }]}>Every line matches Logic&apos;s original slip. Good to bill.</Text>
                  </View>
                </Row>
              </Card>
            </Animated.View>
          ) : (
            <Animated.View entering={ZoomIn.springify()}>
              <Card style={{ borderColor: c.red + '66' }}>
                <Row style={{ gap: 12, marginBottom: 10 }}>
                  <IconTile icon="warning" color={c.red} />
                  <View style={{ flex: 1 }}>
                    <Text style={[font.h3, { color: c.red }]}>{mismatches.length} line does not match</Text>
                    <Text style={[font.small, { color: c.muted }]}>Check before the bill is made</Text>
                  </View>
                </Row>
                {mismatches.map((m) => (
                  <Row key={m.productId} style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.border }}>
                    <Text style={[font.body, { color: c.text, flex: 1 }]} numberOfLines={1}>{productName(productById(m.productId))}</Text>
                    <Text style={[font.mono, { color: c.red }]}>picked {m.qty} · slip {m.slip}</Text>
                  </Row>
                ))}
              </Card>
            </Animated.View>
          )}
        </>
      )}

      {o.status === 'billed' && (
        <>
          <SectionTitle title="Sale bill sent" />
          <Card>
            {[
              { icon: 'logo-whatsapp' as const, label: 'WhatsApp', color: '#25D366' },
              { icon: 'chatbox-ellipses' as const, label: 'SMS', color: c.indigo },
              { icon: 'mail' as const, label: 'Email', color: c.amber },
            ].map((ch, i) => (
              <Row key={ch.label} style={{ paddingVertical: 10, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                <IconTile icon={ch.icon} color={ch.color} size={36} />
                <Text style={[font.body, { color: c.text, flex: 1 }]}>{ch.label}</Text>
                <Badge label="Delivered" color={c.teal} />
              </Row>
            ))}
          </Card>
          {can('bills.send') && <Pressable style={{ marginTop: 10, alignSelf: 'center' }}>
            <Text style={[font.small, { color: c.teal, fontWeight: '600' }]}>Resend bill PDF to {o.phone}</Text>
          </Pressable>}
        </>
      )}
    </Screen>
  );
}
