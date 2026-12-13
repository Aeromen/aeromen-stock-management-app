import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Badge, Card, Chip, Empty, Field, IconButton, Row, Screen, TopBar } from '@/components/ui';
import { erpQty, products, productName } from '@/data/mock';
import { located, locationsOf, useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

const LIMIT = 40;

export default function Search() {
  const c = useColors();
  const params = useLocalSearchParams<{ filter?: string }>();
  const { stock } = useStore();
  const [q, setQ] = useState('');
  const [mismatchOnly, setMismatchOnly] = useState(params.filter === 'mismatch');

  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = products.filter((p) => {
    const hay = `${p.name} ${p.article} ${p.colour} ${p.size} ${p.barcode} ${p.category} ${p.sleeve}`.toLowerCase();
    if (!terms.every((t) => hay.includes(t))) return false;
    if (mismatchOnly && erpQty[p.id] === located(stock, p.id)) return false;
    return true;
  });

  const shown = results.slice(0, LIMIT);

  return (
    <Screen header={<TopBar title="Find stock" subtitle="Name, item code or barcode" />}>
      <Row style={{ gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field icon="search" placeholder="e.g. 2978 xl, checks, 1906999…" value={q} onChangeText={setQ} autoFocus autoCapitalize="none" />
        </View>
        <IconButton icon="barcode-outline" size={56} onPress={() => router.push('/scan?mode=search')} />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }}>
        <Chip label="Mismatch with Logic" icon="warning-outline" active={mismatchOnly} tone={c.red} onPress={() => setMismatchOnly((v) => !v)} />
        {['Checks', 'Core', 'Lining', 'Plain', 'Print', 'Half sleeve', 'XXL'].map((c) => (
          <Chip key={c} label={c} active={q.toLowerCase() === c.toLowerCase()} onPress={() => setQ((v) => (v.toLowerCase() === c.toLowerCase() ? '' : c))} />
        ))}
      </ScrollView>

      <Text style={[font.small, { color: c.muted, marginTop: 18, marginBottom: 4 }]}>{results.length} items{results.length > LIMIT ? ` · showing first ${LIMIT}, type to narrow down` : ''}</Text>
      {results.length === 0 && <Empty icon="search" title="Nothing found" text="Try the article number or scan the barcode" />}
      {shown.map((p, i) => {
        const locs = locationsOf(stock, p.id);
        const total = located(stock, p.id);
        const diff = total - erpQty[p.id];
        return (
          <Animated.View key={p.id} entering={i < 10 ? FadeInDown.delay(i * 40).duration(350) : undefined}>
            <Card style={{ marginTop: 10 }} onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[font.h3, { color: c.text }]} numberOfLines={1}>{productName(p)}</Text>
                  <Text style={[font.mono, { color: c.muted, marginTop: 3, fontSize: 12 }]}>{p.barcode} · {p.category}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 22, fontWeight: '600', color: c.text }}>{total}</Text>
                  <Text style={[font.small, { color: c.muted, fontSize: 11 }]}>pcs</Text>
                </View>
              </Row>
              <Row style={{ flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                {locs.slice(0, 6).map((l) => (
                  <Pressable key={l.binId} onPress={() => router.push({ pathname: '/bin/[id]', params: { id: l.binId } })} style={{ backgroundColor: c.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
                    <Text style={[font.small, { color: c.indigo, fontWeight: '600', fontSize: 12 }]}>
                      {l.bin.warehouseId !== 'MAIN' ? l.bin.warehouseId + '/' : ''}{l.bin.code} · {l.qty}
                    </Text>
                  </Pressable>
                ))}
                {locs.length > 6 && <Text style={[font.small, { color: c.muted, alignSelf: 'center' }]}>+{locs.length - 6}</Text>}
              </Row>
              {diff !== 0 && (
                <Row style={{ marginTop: 12, gap: 6 }}>
                  <Ionicons name="warning" size={14} color={c.red} />
                  <Text style={[font.small, { color: c.red, fontSize: 12 }]}>
                    Logic says {erpQty[p.id]} · {Math.abs(diff)} {diff < 0 ? 'not on any rack' : 'extra on racks'}
                  </Text>
                  <View style={{ flex: 1 }} />
                  <Badge label="Check" color={c.red} />
                </Row>
              )}
            </Card>
          </Animated.View>
        );
      })}
    </Screen>
  );
}
