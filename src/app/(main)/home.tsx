import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AlertBell, CompanySwitch, MenuButton, tone, usePlaces } from '@/components/nav';
import { Badge, Card, Divider, IconTile, InkCard, Ring, Row, Screen, SectionTitle, tap, type IconName } from '@/components/ui';
import { bins, productById, productName, warehouses } from '@/data/mock';
import { useAlerts } from '@/lib/alerts';
import { useAccess, useAuth } from '@/lib/auth';
import { useCompany } from '@/lib/company';
import { binTotal, consolidationHints, timeAgo, totals, useStore, type ActivityType } from '@/lib/store';
import { font, num, useColors, type Palette } from '@/theme';

const ACT: Record<ActivityType, { icon: IconName; tone: keyof Palette }> = {
  PUTAWAY: { icon: 'arrow-down', tone: 'green' },
  TRANSFER: { icon: 'swap-horizontal', tone: 'teal' },
  PICK: { icon: 'clipboard', tone: 'amber' },
  SYNC: { icon: 'sync', tone: 'indigo' },
  ADJUST: { icon: 'construct', tone: 'red' },
  OUT: { icon: 'arrow-up', tone: 'primary' },
};

// Landing page: the stock overview first, then the main places as quick actions.
export default function Home() {
  const c = useColors();
  const { user } = useAuth();
  const { can } = useAccess();
  const alerts = useAlerts();
  const overdue = alerts.overdue.length;
  const toApprove = alerts.approve.length + overdue;
  const { inView } = useCompany();
  const { stock, activity, orders, slips, directOuts, lastSync } = useStore();
  const places = usePlaces();
  const first = user?.name.split(' ')[0] ?? '';

  const t = totals(stock);
  const hints = consolidationHints(stock);
  const openOrders = orders.filter((o) => inView(o.company) && (o.status === 'new' || o.status === 'picking')).length;

  // Things waiting for this person.
  const mySlips = slips.filter((s) => inView(s.company) && (s.status === 'assigned' || s.status === 'picking') && s.assignedTo === first);
  const pendingBills = directOuts.filter((d) => inView(d.company) && !d.billNo);

  // Fill % of each row in the main godown, for the small bar chart.
  const main = warehouses[0];
  const rackFill = main.racks.map((r) => {
    const rb = bins.filter((b) => b.warehouseId === main.id && b.rack === r);
    const q = rb.reduce((a, b) => a + binTotal(stock, b.id), 0);
    return { rack: r, v: q / rb.reduce((a, b) => a + b.capacity, 0) };
  });

  return (
    <Screen>
      <Row style={{ gap: 12, marginTop: 4 }}>
        <MenuButton />
        <View style={{ flex: 1 }}>
          <Text style={[font.small, { color: c.muted }]}>Hello</Text>
          <Text style={[font.h3, { color: c.text }]} numberOfLines={1}>{first}</Text>
        </View>
        <AlertBell />
        <CompanySwitch />
      </Row>

      {toApprove > 0 && (
        <Card style={{ marginTop: 18, backgroundColor: c.primary }} onPress={() => router.push('/alerts')}>
          <Row style={{ gap: 14 }}>
            <Ionicons name="clipboard" size={30} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>{toApprove} packing slip{toApprove > 1 ? 's' : ''} to approve</Text>
              {overdue > 0 && <Text style={{ color: '#fff', fontSize: 14 }}>{overdue} with bills over 120 days</Text>}
            </View>
            <Ionicons name="chevron-forward" size={26} color="#fff" />
          </Row>
        </Card>
      )}

      {mySlips.length > 0 && (
        <Animated.View entering={FadeInDown.duration(350)}>
          <Card style={{ marginTop: 18, backgroundColor: c.primary }} onPress={() => router.push({ pathname: '/slip/[id]', params: { id: mySlips[0].id } })}>
            <Row style={{ gap: 14 }}>
              <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="clipboard" size={28} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>
                  {mySlips.length} packing slip{mySlips.length > 1 ? 's' : ''} for you
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14 }}>{mySlips[0].number} · {mySlips[0].party}</Text>
              </View>
              <Ionicons name="chevron-forward" size={26} color="#fff" />
            </Row>
          </Card>
        </Animated.View>
      )}

      {can('stock.view') && (
        <>
          <Animated.View entering={FadeInDown.delay(60).duration(400)} style={{ marginTop: 18 }}>
            <InkCard>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[font.body, { color: c.inkText }]}>Live stock</Text>
                  <Text style={[font.small, { color: c.inkMuted, marginTop: 2 }]}>Main godown and dispatch</Text>
                  <Text style={[font.big, { color: c.inkText, marginTop: 14 }]}>{num(t.locatedPcs)}</Text>
                  <Text style={[font.small, { color: c.inkMuted }]}>pcs on racks · {num(t.erpPcs)} in Logic</Text>
                </View>
                <Ring value={t.locatedPcs / t.erpPcs} size={92} track="rgba(255,255,255,0.12)">
                  <Text style={{ color: c.inkText, fontWeight: '600', fontSize: 17 }}>{pct(t.locatedPcs, t.erpPcs)}</Text>
                  <Text style={{ color: c.inkMuted, fontSize: 10 }}>located</Text>
                </Ring>
              </Row>
              <Row style={{ marginTop: 18, justifyContent: 'space-between' }}>
                <Row style={{ gap: 6, backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.green }} />
                  <Text style={[font.small, { color: c.inkText, fontSize: 12 }]}>Logic synced {timeAgo(lastSync)}</Text>
                </Row>
                <Text style={[font.small, { color: c.inkMuted, fontSize: 12 }]}>Every 30 min</Text>
              </Row>
            </InkCard>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(400)} style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
            <Card style={{ flex: 1 }} onPress={() => router.push('/racks')}>
              <Text style={[font.h2, { color: c.text }]}>
                {t.usedBins}
                <Text style={{ color: c.muted, fontSize: 15 }}>/{t.totalBins}</Text>
              </Text>
              <Text style={[font.small, { color: c.muted }]}>Racks in use</Text>
              <View style={{ alignItems: 'center', marginTop: 14 }}>
                <Ring value={t.usedBins / t.totalBins} size={86} stroke={9} color={c.teal}>
                  <Ionicons name="cube-outline" size={22} color={c.textSoft} />
                </Ring>
              </View>
            </Card>
            <Card style={{ flex: 1 }} onPress={() => router.push('/racks')}>
              <Text style={[font.h2, { color: c.text }]}>{main.racks.length} rows</Text>
              <Text style={[font.small, { color: c.muted }]}>How full, {main.short}</Text>
              <Row style={{ alignItems: 'flex-end', gap: 4, height: 86, marginTop: 14 }}>
                {rackFill.map((r) => (
                  <View key={r.rack} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', backgroundColor: c.surface2, borderRadius: 6, overflow: 'hidden' }}>
                    <View style={{ height: `${Math.max(6, Math.min(100, r.v * 100))}%`, backgroundColor: c.indigo, borderRadius: 6, opacity: 0.45 + r.v * 0.55 }} />
                  </View>
                ))}
              </Row>
              <Row style={{ gap: 4, marginTop: 4 }}>
                {rackFill.map((r) => (
                  <Text key={r.rack} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: c.muted }}>{r.rack}</Text>
                ))}
              </Row>
            </Card>
          </Animated.View>
        </>
      )}

      {can('stock.mismatch') && (
        <Animated.View entering={FadeInDown.delay(180).duration(400)}>
          <Card style={{ marginTop: 12 }} onPress={() => router.push('/search?filter=mismatch')}>
            <Row style={{ gap: 12 }}>
              <IconTile icon="git-compare-outline" color={c.red} />
              <View style={{ flex: 1 }}>
                <Text style={[font.h3, { color: c.text }]}>{t.mismatches} items differ from Logic</Text>
                <Text style={[font.small, { color: c.muted, marginTop: 1 }]}>{openOrders} open orders waiting</Text>
              </View>
              <View style={{ backgroundColor: c.primary, paddingHorizontal: 16, height: 34, borderRadius: 17, justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: '600', fontSize: 13 }}>Check</Text>
              </View>
            </Row>
          </Card>
        </Animated.View>
      )}

      {places.length > 0 && (
        <>
          <SectionTitle title="Quick actions" text="Tap to start work" />
          <Card style={{ paddingVertical: 8, paddingHorizontal: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {places.map((p) => (
                <Pressable
                  key={p.label}
                  accessibilityRole="button"
                  accessibilityLabel={`${p.label}. ${p.hint}`}
                  onPress={() => {
                    tap();
                    router.push(p.href);
                  }}
                  style={({ pressed }) => ({ width: '33.33%', alignItems: 'center', paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
                  <View>
                    <IconTile icon={p.icon} color={tone(c, p.tone)} size={50} />
                    {p.label === 'Output' && pendingBills.length > 0 && can('stock.out') && (
                      <View style={{ position: 'absolute', top: -6, right: -8, backgroundColor: c.amber, borderRadius: 10, minWidth: 20, height: 20, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{pendingBills.length}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', marginTop: 8 }} numberOfLines={1}>{p.label}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        </>
      )}

      {can('stock.transfer') && hints.length > 0 && (
        <>
          <SectionTitle title="Free up space" text="Racks that can be joined into one" action={`${hints.length} racks`} onAction={() => router.push('/racks')} />
          <Card style={{ paddingVertical: 4 }}>
            <Text style={[font.small, { color: c.muted, paddingVertical: 10 }]}>
              Move a few loose pieces to where the same item already sits, and these racks become empty.
            </Text>
            {hints.slice(0, 3).map((h) => {
              const p = productById(h.productId);
              return (
                <View key={h.fromBin + h.productId}>
                  <Divider />
                  <Pressable
                    onPress={() => router.push({ pathname: '/transfer', params: { from: h.fromBin, to: h.toBin, product: h.productId } })}
                    style={({ pressed }) => ({ paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
                    <Row style={{ justifyContent: 'space-between', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[font.body, { color: c.text }]} numberOfLines={1}>{productName(p)}</Text>
                        <Text style={[font.small, { color: c.muted, marginTop: 2 }]}>
                          {h.qty} pc in {h.fromBin.split(':')[1]} → join {h.toQty} in {h.toBin.split(':')[1]}
                        </Text>
                      </View>
                      <Badge label="Move" />
                    </Row>
                  </Pressable>
                </View>
              );
            })}
          </Card>
        </>
      )}

      <SectionTitle title="Recent work" text="What was done last" />
      <Card style={{ paddingVertical: 4 }}>
        {activity.slice(0, 5).map((a, i) => (
          <View key={a.id}>
            {i > 0 && <Divider />}
            <Row style={{ paddingVertical: 12, gap: 12 }}>
              <IconTile icon={ACT[a.type].icon} color={tone(c, ACT[a.type].tone)} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { color: c.text }]} numberOfLines={2}>{a.text}</Text>
                <Text style={[font.small, { color: c.muted, fontSize: 12, marginTop: 2 }]}>{a.user} · {timeAgo(a.at)}</Text>
              </View>
            </Row>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

/** Never shows 100% unless everything really matches. */
function pct(a: number, b: number) {
  const v = (a / b) * 100;
  return v >= 100 ? '100%' : `${Math.min(99.9, Math.floor(v * 10) / 10)}%`;
}
