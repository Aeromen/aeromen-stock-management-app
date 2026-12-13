import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Badge, Card, Divider, IconButton, IconTile, InkCard, Ring, Row, Screen, SectionTitle, tap, type IconName } from '@/components/ui';
import { bins, productById, productName, warehouses } from '@/data/mock';
import { MODULES, type Permission } from '@/lib/access';
import { useAccess, useAuth } from '@/lib/auth';
import { useThemePref } from '@/lib/theme-pref';
import { binTotal, consolidationHints, timeAgo, totals, useStore, type ActivityType } from '@/lib/store';
import { font, num, useColors, type Palette } from '@/theme';

type Action = { label: string; icon: IconName; tone: keyof Palette; href: Href; perm: Permission };
const ACTIONS: Action[] = [
  { label: 'Put away', icon: 'arrow-down-outline', tone: 'primary', href: '/scan?mode=putaway', perm: 'stock.putaway' },
  { label: 'Find stock', icon: 'search-outline', tone: 'indigo', href: '/search', perm: 'stock.view' },
  { label: 'Transfer', icon: 'swap-horizontal-outline', tone: 'teal', href: '/transfer', perm: 'stock.transfer' },
  { label: 'Rack QR', icon: 'qr-code-outline', tone: 'green', href: '/scan?mode=bin', perm: 'stock.view' },
  { label: 'Pick list', icon: 'clipboard-outline', tone: 'amber', href: '/orders', perm: 'orders.view' },
  { label: 'Ask AI', icon: 'sparkles-outline', tone: 'red', href: '/assistant', perm: 'ai.use' },
];

const ACT: Record<ActivityType, { icon: IconName; tone: keyof Palette }> = {
  PUTAWAY: { icon: 'arrow-down-outline', tone: 'primary' },
  TRANSFER: { icon: 'swap-horizontal-outline', tone: 'teal' },
  PICK: { icon: 'cart-outline', tone: 'amber' },
  SYNC: { icon: 'sync-outline', tone: 'indigo' },
  ADJUST: { icon: 'construct-outline', tone: 'red' },
};

const tone = (c: Palette, k: keyof Palette) => c[k] as string;

export default function Home() {
  const c = useColors();
  const { user } = useAuth();
  const { can, role } = useAccess();
  const { setPref } = useThemePref();
  const actions = ACTIONS.filter((a) => can(a.perm));
  // Modules not built yet that this person already has access to (HR, Sales).
  const upcoming = MODULES.filter((m) => !m.live && m.permissions.some((p) => can(p.id)));
  const { stock, activity, orders, lastSync } = useStore();
  const t = totals(stock);
  const hints = consolidationHints(stock);
  const openOrders = orders.filter((o) => o.status === 'new' || o.status === 'picking').length;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Fill % of each row in the main godown, for the small bar chart.
  const main = warehouses[0];
  const rackFill = main.racks.map((r) => {
    const rb = bins.filter((b) => b.warehouseId === main.id && b.rack === r);
    const q = rb.reduce((a, b) => a + binTotal(stock, b.id), 0);
    return { rack: r, v: q / rb.reduce((a, b) => a + b.capacity, 0) };
  });

  return (
    <Screen tabs>
      <Animated.View entering={FadeInDown.duration(400)}>
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <Row style={{ gap: 12, flex: 1 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border }}>
              <Image source={require('@/assets/images/aeromen-mark.png')} style={{ width: 28, height: 28 * (267 / 480) }} resizeMode="contain" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[font.h3, { color: c.text }]} numberOfLines={1}>{user?.name ?? 'Aeromen'}</Text>
              <Text style={[font.small, { color: c.muted }]}>{greet} · {role?.name}</Text>
            </View>
          </Row>
          <Row style={{ gap: 10 }}>
            {can('stock.view') && <IconButton icon="search-outline" onPress={() => router.push('/search')} />}
            <IconButton icon={c.dark ? 'sunny-outline' : 'moon-outline'} onPress={() => setPref(c.dark ? 'light' : 'dark')} />
            <IconButton icon="notifications-outline" badge />
          </Row>
        </Row>
      </Animated.View>

      {can('stock.view') && (<>
      <Animated.View entering={FadeInDown.delay(60).duration(400)} style={{ marginTop: 20 }}>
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
            <Text style={[font.small, { color: c.inkMuted, fontSize: 12 }]}>Next in 1 h 42 m</Text>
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

      </>)}

      {can('stock.mismatch') && <Animated.View entering={FadeInDown.delay(180).duration(400)}>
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
      </Animated.View>}

      {actions.length > 0 && <SectionTitle title="Quick actions" />}
      {actions.length > 0 && (
      <Card style={{ paddingVertical: 8, paddingHorizontal: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {actions.map((a) => (
            <Pressable
              key={a.label}
              onPress={() => {
                tap();
                router.push(a.href);
              }}
              style={({ pressed }) => ({ width: '33.33%', alignItems: 'center', paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
              <IconTile icon={a.icon} color={tone(c, a.tone)} size={46} />
              <Text style={[font.small, { color: c.textSoft, marginTop: 8 }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      )}

      {upcoming.length > 0 && (
        <>
          <SectionTitle title="Your other modules" />
          <Row style={{ gap: 12 }}>
            {upcoming.map((m) => (
              <Card key={m.id} style={{ flex: 1 }}>
                <IconTile icon={m.icon} color={c.indigo} size={40} />
                <Text style={[font.h3, { color: c.text, marginTop: 12 }]}>{m.name.replace(' management', '')}</Text>
                <Text style={[font.small, { color: c.muted, marginTop: 2 }]}>Coming soon</Text>
              </Card>
            ))}
          </Row>
        </>
      )}

      {can('stock.transfer') && hints.length > 0 && (
        <>
          <SectionTitle title="Free up space" action={`${hints.length} racks`} onAction={() => router.push('/racks')} />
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

      <SectionTitle title="Recent activity" />
      <Card style={{ paddingVertical: 4 }}>
        {activity.slice(0, 5).map((a, i) => (
          <View key={a.id}>
            {i > 0 && <Divider />}
            <Row style={{ paddingVertical: 12, gap: 12 }}>
              <IconTile icon={ACT[a.type].icon} color={tone(c, ACT[a.type].tone)} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { color: c.text, fontSize: 14 }]} numberOfLines={2}>{a.text}</Text>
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
