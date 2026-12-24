import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Badge, Card, InkCard, Progress, Row, Screen, SectionTitle, TopBar } from '@/components/ui';
import { erpQty, products, productName, warehouseById } from '@/data/mock';
import { located, locationsOf, useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

export default function ProductScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { stock } = useStore();
  const p = products.find((x) => x.id === id) ?? products[0];
  const locs = locationsOf(stock, p.id);
  const total = located(stock, p.id);
  const erp = erpQty[p.id];
  const diff = total - erp;
  const max = Math.max(...locs.map((l) => l.qty), 1);

  return (
    <Screen header={<TopBar title={`${p.name} · ${p.size}`} subtitle={`${p.category} · ${p.sleeve}`} />}>
      <InkCard>
        <Text style={[font.tiny, { color: 'rgba(255,255,255,0.8)' }]}>ON RACKS</Text>
        <Row style={{ alignItems: 'flex-end', gap: 10, marginTop: 4 }}>
          <Text style={{ fontSize: 48, fontWeight: '600', color: '#fff', letterSpacing: -1.5 }}>{total}</Text>
          <Text style={[font.body, { color: 'rgba(255,255,255,0.85)', marginBottom: 10 }]}>pcs in {locs.length} racks</Text>
        </Row>
        <Row style={{ gap: 8, marginTop: 6 }}>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}>
            <Text style={[font.small, { color: '#fff' }]}>Logic ERP: {erp}</Text>
          </View>
          <View style={{ backgroundColor: diff === 0 ? 'rgba(47,165,110,0.35)' : 'rgba(224,72,78,0.45)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name={diff === 0 ? 'checkmark-circle' : 'warning'} size={14} color="#fff" />
            <Text style={[font.small, { color: '#fff', marginLeft: 4, fontWeight: '600' }]}>
              {diff === 0 ? 'Matches' : `${Math.abs(diff)} ${diff < 0 ? 'missing' : 'extra'}`}
            </Text>
          </View>
        </Row>
      </InkCard>

      <SectionTitle title="Where it is" text="Racks that have this item" />
      {locs.map((l, i) => (
        <Animated.View key={l.binId} entering={FadeInDown.delay(i * 50)}>
          <Card style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/bin/[id]', params: { id: l.binId } })}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <Row style={{ gap: 10 }}>
                <View style={{ backgroundColor: c.primarySoft, width: 52, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={[font.h3, { color: c.indigo }]}>{l.bin.code}</Text>
                </View>
                <Text style={[font.small, { color: c.muted }]}>{warehouseById(l.bin.warehouseId).name}</Text>
              </Row>
              <Row style={{ gap: 8 }}>
                {l.qty <= 3 && <Badge label="Loose" color={c.amber} />}
                <Text style={[font.h3, { color: c.text }]}>{l.qty}</Text>
              </Row>
            </Row>
            <Progress value={l.qty / max} height={6} />
          </Card>
        </Animated.View>
      ))}

      <SectionTitle title="Details" />
      <Card>
        {[
          ['Logic item name', p.name],
          ['Barcode / item code', p.barcode],
          ['Article', p.article],
          ['Shade', p.colour],
          ['Size', p.size],
          ['Sleeve', p.sleeve],
          ['Fabric', p.category],
          ['Logic godown', p.godown],
          ['Rate', p.mrp ? inr(p.mrp) : 'Not set in Logic'],
        ].map(([k, v], i) => (
          <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
            <Text style={[font.small, { color: c.muted }]}>{k}</Text>
            <Text style={[font.mono, { color: c.text }]}>{v}</Text>
          </Row>
        ))}
      </Card>
      <Text style={[font.small, { color: c.faint, marginTop: 10 }]}>{productName(p)}</Text>
    </Screen>
  );
}
