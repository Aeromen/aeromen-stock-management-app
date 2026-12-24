import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { Badge, Button, Card, Empty, InkCard, Ring, Row, Screen, SectionTitle, TopBar, tap } from '@/components/ui';
import { binById, productName, warehouseById } from '@/data/mock';
import { useAccess } from '@/lib/auth';
import { binTotal, contentsOf, locationsOf, useStore } from '@/lib/store';
import { fillLabel, fillLevel, font, useColors } from '@/theme';

export default function BinScreen() {
  const { can } = useAccess();
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { stock } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const bin = binById(id);
  if (!bin) return <Screen header={<TopBar title="Rack not found" />}><Empty icon="help" title="No such rack" /></Screen>;

  const items = contentsOf(stock, bin.id);
  const total = binTotal(stock, bin.id);
  const level = fillLevel(total, bin.capacity);
  const wh = warehouseById(bin.warehouseId);

  return (
    <Screen header={<TopBar title={`Rack ${bin.code}`} subtitle={wh.name} />}>
      <InkCard style={level === 'over' ? { backgroundColor: c.red } : undefined}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Text style={[font.tiny, { color: 'rgba(255,255,255,0.8)' }]}>ROW {bin.rack} · COLUMN {bin.col}</Text>
            <Text style={{ fontSize: 44, fontWeight: '600', color: '#fff', letterSpacing: -1.5, marginTop: 6 }}>{total}</Text>
            <Text style={[font.small, { color: 'rgba(255,255,255,0.85)' }]}>pcs · {items.length} items · capacity {bin.capacity}</Text>
          </View>
          <Ring value={total / bin.capacity} size={96} track="rgba(255,255,255,0.12)">
            <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>{fillLabel[level]}</Text>
          </Ring>
        </Row>
        <View style={{ marginTop: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="qr-code" size={28} color="#fff" />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={[font.mono, { color: '#fff' }]}>RACK:{bin.id}</Text>
            <Text style={[font.small, { color: 'rgba(255,255,255,0.7)', fontSize: 12 }]}>Code printed on this rack&apos;s QR sticker</Text>
          </View>
        </View>
      </InkCard>

      <Row style={{ gap: 10, marginTop: 14 }}>
        {can('stock.transfer') && <Button title="Transfer out" icon="swap-horizontal" variant="ghost" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/transfer', params: { from: bin.id } })} />}
        {can('stock.putaway') && <Button title="Put away" icon="add" style={{ flex: 1 }} onPress={() => router.push('/scan?mode=putaway')} />}
      </Row>

      <SectionTitle title="Inside this rack" text="Items and pieces kept here" />
      {items.length === 0 && <Empty icon="cube-outline" title="Empty rack" text="Ready for new stock" />}
      {items.map((it, i) => {
        const elsewhere = locationsOf(stock, it.productId).filter((l) => l.binId !== bin.id);
        const bigger = elsewhere.find((l) => l.qty > it.qty);
        const isOpen = open === it.productId;
        return (
          <Animated.View key={it.productId} entering={FadeInDown.delay(i * 50)} layout={LinearTransition}>
            <Card style={{ marginBottom: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[font.h3, { color: c.text }]} numberOfLines={1}>{productName(it.product)}</Text>
                  <Text style={[font.mono, { color: c.muted, fontSize: 12, marginTop: 3 }]}>{it.product.barcode}</Text>
                </View>
                <Text style={{ fontSize: 24, fontWeight: '600', color: c.text }}>{it.qty}</Text>
              </Row>

              {it.qty <= 3 && bigger && (
                <Pressable
                  onPress={() => router.push({ pathname: '/transfer', params: { from: bin.id, to: bigger.binId, product: it.productId } })}
                  style={{ marginTop: 12, backgroundColor: c.greenSoft, borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="git-merge" size={16} color={c.green} />
                  <Text style={[font.small, { color: c.green, marginLeft: 8, flex: 1, fontWeight: '600' }]}>
                    Only {it.qty} here. Move to {bigger.bin.code} ({bigger.qty} pcs) to free space
                  </Text>
                  <Ionicons name="arrow-forward" size={16} color={c.green} />
                </Pressable>
              )}

              <Pressable
                onPress={() => {
                  tap();
                  setOpen(isOpen ? null : it.productId);
                }}
                style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
                <Text style={[font.small, { color: c.teal, fontWeight: '600' }]}>
                  {elsewhere.length ? `In ${elsewhere.length} other rack${elsewhere.length === 1 ? "" : "s"}` : 'Only in this rack'}
                </Text>
                {elsewhere.length > 0 && <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={c.teal} style={{ marginLeft: 4 }} />}
              </Pressable>
              {isOpen && (
                <Animated.View entering={FadeInDown.duration(200)} style={{ marginTop: 8 }}>
                  {elsewhere.map((l) => (
                    <Pressable key={l.binId} onPress={() => router.push({ pathname: '/bin/[id]', params: { id: l.binId } })} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.border }}>
                      <Text style={[font.body, { color: c.textSoft }]}>{warehouseById(l.bin.warehouseId).short} · {l.bin.code}</Text>
                      <Row style={{ gap: 8 }}>
                        <Text style={[font.mono, { color: c.text }]}>{l.qty} pcs</Text>
                        {l.qty <= 3 && <Badge label="Loose" color={c.amber} />}
                      </Row>
                    </Pressable>
                  ))}
                </Animated.View>
              )}
            </Card>
          </Animated.View>
        );
      })}
    </Screen>
  );
}
