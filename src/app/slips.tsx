import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { Badge, Card, Chip, Empty, Row, Screen, TopBar } from '@/components/ui';
import { slipPcs, slipStatusMeta } from '@/data/docs';
import { useAuth } from '@/lib/auth';
import { useCompany } from '@/lib/company';
import { slipColor } from '@/lib/status';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

type Filter = 'mine' | 'open' | 'all';

export default function Slips() {
  const c = useColors();
  const { user } = useAuth();
  const { inView } = useCompany();
  const first = user?.name.split(' ')[0] ?? '';
  const all = useStore().slips.filter((s) => inView(s.company));
  const [f, setF] = useState<Filter>(all.some((s) => s.assignedTo === first && s.status !== 'billed') ? 'mine' : 'open');
  const list = all.filter((s) => (f === 'mine' ? s.assignedTo === first : f === 'open' ? s.status !== 'billed' : true));

  return (
    <Screen header={<TopBar title="Packing slip" subtitle="Made from sale orders" right={<CompanySwitch />} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: 4 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
        <Chip label="For me" icon="person" active={f === 'mine'} onPress={() => setF('mine')} />
        <Chip label="Not done" active={f === 'open'} onPress={() => setF('open')} />
        <Chip label="All" active={f === 'all'} onPress={() => setF('all')} />
      </ScrollView>

      {list.length === 0 && <Empty icon="clipboard-outline" title="No packing slips here" text="A slip appears when a manager gives a sale order to someone." />}

      {list.map((s, i) => (
        <Animated.View key={s.id} entering={FadeInDown.delay(i * 50).duration(350)}>
          <Card style={{ marginTop: 12 }} onPress={() => router.push({ pathname: '/slip/[id]', params: { id: s.id } })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ gap: 8 }}>
                <Text style={[font.mono, { color: c.muted }]}>{s.number}</Text>
                <CompanyTag company={s.company} />
              </Row>
              <Badge label={slipStatusMeta[s.status].label} color={slipColor(c)[s.status]} />
            </Row>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', marginTop: 8 }}>{s.party}</Text>
            <Text style={[font.small, { color: c.muted }]}>{s.city}, {s.state}</Text>
            <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
              <Row style={{ gap: 8 }}>
                <View style={{ backgroundColor: c.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
                  <Text style={{ color: c.primary, fontWeight: '700' }}>{slipPcs(s)} pcs</Text>
                </View>
                {s.remark ? <Text style={[font.small, { color: c.textSoft }]}>Note: {s.remark}</Text> : null}
              </Row>
              <Row style={{ gap: 4 }}>
                <Ionicons name="person" size={14} color={c.textSoft} />
                <Text style={[font.small, { color: c.textSoft, fontWeight: '600' }]}>{s.assignedTo}</Text>
              </Row>
            </Row>
          </Card>
        </Animated.View>
      ))}
    </Screen>
  );
}
