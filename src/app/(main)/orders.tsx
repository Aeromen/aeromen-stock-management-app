import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { Badge, Card, Chip, Row, Screen, TopBar } from '@/components/ui';
import { useCompany } from '@/lib/company';
import { statusMeta, type OrderStatus } from '@/data/mock';
import { statusColor } from '@/lib/status';
import { useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

const FILTERS: (OrderStatus | 'all')[] = ['all', 'new', 'picking', 'packed', 'billed'];

export default function Orders() {
  const c = useColors();
  const { inView } = useCompany();
  const orders = useStore().orders.filter((o) => inView(o.company));
  const [f, setF] = useState<OrderStatus | 'all'>('all');
  const list = orders.filter((o) => f === 'all' || o.status === f);

  return (
    <Screen header={<TopBar title="Sale order" subtitle="From Logic · updates every 30 min" right={<CompanySwitch />} />}>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4, marginBottom: 8, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
        {FILTERS.map((x) => (
          <Chip
            key={x}
            label={x === 'all' ? `All ${orders.length}` : `${statusMeta[x].label} ${orders.filter((o) => o.status === x).length}`}
            active={f === x}
            tone={x === 'all' ? c.primary : statusColor(c)[x]}
            onPress={() => setF(x)}
          />
        ))}
      </ScrollView>

      {list.map((o, i) => {
        const pcs = o.lines.reduce((a, l) => a + l.qty, 0);
        const value = o.lines.reduce((a, l) => a + l.qty * l.rate, 0);
        const step = statusMeta[o.status].step;
        return (
          <Animated.View key={o.id} entering={FadeInDown.delay(i * 70).duration(450)}>
            <Card style={{ marginTop: 12 }} onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row style={{ gap: 8 }}>
                  <Text style={[font.mono, { color: c.muted }]}>{o.number} · Order {o.orderNo}</Text>
                  <CompanyTag company={o.company} />
                </Row>
                <Badge label={statusMeta[o.status].label} color={statusColor(c)[o.status]} />
              </Row>
              <Text style={[font.h3, { color: c.text, marginTop: 8 }]}>{o.customer}</Text>
              <Row style={{ gap: 14, marginTop: 6 }}>
                <Meta icon="location-outline" text={`${o.city}, ${o.state}`} />
                <Meta icon="cube-outline" text={`${pcs} pcs`} />
                <Meta icon="cash-outline" text={inr(value)} />
              </Row>
              <Row style={{ gap: 6, marginTop: 14 }}>
                {[1, 2, 3, 4].map((s) => (
                  <View key={s} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: s <= step ? statusColor(c)[o.status] : c.surface3 }} />
                ))}
              </Row>
              <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
                <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{o.date}</Text>
                <Text style={[font.small, { color: o.picker ? c.textSoft : c.amber, fontSize: 12 }]}>
                  {o.picker ? `Picker: ${o.picker}` : 'No picker assigned'}
                </Text>
              </Row>
            </Card>
          </Animated.View>
        );
      })}
    </Screen>
  );
}

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const c = useColors();
  return (
    <Row style={{ gap: 4 }}>
      <Ionicons name={icon} size={14} color={c.muted} />
      <Text style={[font.small, { color: c.textSoft }]}>{text}</Text>
    </Row>
  );
}
