import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { CategoryBadge, SlipProgress } from '@/components/slip-bits';
import { Badge, Card, Chip, Empty, IconTile, Row, Screen, TopBar, type IconName } from '@/components/ui';
import { slipPcs, slipStatusMeta, type PackingSlip } from '@/data/docs';
import { useAccess, useAuth } from '@/lib/auth';
import { useCompany } from '@/lib/company';
import { slipColor } from '@/lib/status';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

type Filter = 'mine' | 'approval' | 'picking' | 'packed' | 'all';

export default function Slips() {
  const c = useColors();
  const { user } = useAuth();
  const { inView } = useCompany();
  const first = user?.name.split(' ')[0] ?? '';
  const { can } = useAccess();
  const { slips, partyRules } = useStore();
  const all = slips.filter((s) => inView(s.company));
  const [f, setF] = useState<Filter>(all.some((s) => s.assignedTo === first && (s.status === 'assigned' || s.status === 'picking')) ? 'mine' : 'all');
  const inFilter: Record<Filter, (s: PackingSlip) => boolean> = {
    mine: (s) => s.assignedTo === first && s.status !== 'approval' && s.status !== 'rejected' && s.status !== 'billed',
    approval: (s) => s.status === 'approval',
    picking: (s) => s.status === 'assigned' || s.status === 'picking',
    packed: (s) => s.status === 'packed',
    all: () => true,
  };
  const list = all.filter(inFilter[f]);
  const label = (text: string, x: Filter) => `${text} ${all.filter(inFilter[x]).length}`;

  return (
    <Screen header={<TopBar title="Packing slip" subtitle="Made from sale orders" right={<CompanySwitch />} />}>
      {can('slips.make') && (
        <Row style={{ gap: 12, marginBottom: 16 }}>
          <Make icon="create" color={c.primary} title="Manual" text="You choose, any pcs" onPress={() => router.push('/make-slip')} />
          <Make icon="flash" color={c.teal} title="Automatic" text="App makes, 36 to 54" onPress={() => router.push('/auto-slip')} />
        </Row>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: 4 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
        {can('orders.pick') && !can('parties.manage') && <Chip label={label('For me', 'mine')} icon="person" active={f === 'mine'} onPress={() => setF('mine')} />}
        <Chip label={label('All', 'all')} active={f === 'all'} onPress={() => setF('all')} />
        <Chip label={label('Approval', 'approval')} active={f === 'approval'} onPress={() => setF('approval')} />
        <Chip label={label('Picking', 'picking')} active={f === 'picking'} onPress={() => setF('picking')} />
        <Chip label={label('Ready', 'packed')} active={f === 'packed'} onPress={() => setF('packed')} />
      </ScrollView>

      {list.length === 0 && <Empty icon="clipboard-outline" title="No packing slips here" text="Slips show here once they are made." />}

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
            <Row style={{ gap: 8, marginTop: 8 }}>
              <CategoryBadge category={partyRules[s.party]?.category ?? 'C'} />
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', flex: 1 }} numberOfLines={1}>{s.party}</Text>
            </Row>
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
            <SlipProgress slip={s} />
          </Card>
        </Animated.View>
      ))}
    </Screen>
  );
}

function Make({ icon, color, title, text, onPress }: { icon: IconName; color: string; title: string; text: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Card style={{ flex: 1 }} onPress={onPress}>
      <IconTile icon={icon} color={color} size={48} />
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', marginTop: 10 }}>{title}</Text>
      <Text style={[font.small, { color: c.muted }]}>{text}</Text>
    </Card>
  );
}
