import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { PendingOut } from '@/components/pending-out';
import { Badge, Card, Row, Screen, SectionTitle, tap, TopBar, type IconName } from '@/components/ui';
import { slipPcs, slipStatusMeta } from '@/data/docs';
import { useAccess, useAuth } from '@/lib/auth';
import { useCompany } from '@/lib/company';
import { slipColor } from '@/lib/status';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

// Output = stock leaving the godown. Two ways: against a packing slip, or without any order.
export default function Output() {
  const c = useColors();
  const { user } = useAuth();
  const { can, canAny } = useAccess();
  const { inView } = useCompany();
  const { slips, directOuts } = useStore();
  const me = user?.name.split(' ')[0] ?? '';
  const open = slips.filter((s) => inView(s.company) && (s.status === 'assigned' || s.status === 'picking'));
  const mine = open.filter((s) => s.assignedTo === me);
  const list = mine.length ? mine : open;
  const pending = directOuts.filter((d) => inView(d.company) && !d.billNo);

  return (
    <Screen header={<TopBar title="Output" subtitle="Take stock out of the godown" right={<CompanySwitch />} />}>
      {canAny('orders.pick', 'orders.pack') && (
        <Big icon="clipboard" color={c.amber} title="With packing slip" text="Pick the pieces written on a slip" onPress={() => router.push('/slips')} />
      )}
      {can('stock.out') && (
        <Big icon="bag-handle" color={c.primary} title="Without order" text="A customer takes a few pieces. Bill is made later." onPress={() => router.push('/direct-out')} />
      )}

      {list.length > 0 && (
        <>
          <SectionTitle title={mine.length ? 'Slips for you' : 'Slips not done'} text="Open a slip and pick the pieces" />
          {list.map((s) => (
            <Card key={s.id} style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/slip/[id]', params: { id: s.id } })}>
              <Row style={{ gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Row style={{ gap: 8 }}>
                    <Text style={[font.mono, { color: c.muted }]}>{s.number}</Text>
                    <CompanyTag company={s.company} />
                  </Row>
                  <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', marginTop: 4 }}>{s.party}</Text>
                  <Text style={[font.small, { color: c.muted }]}>{slipPcs(s)} pcs · {s.assignedTo}</Text>
                </View>
                <Badge label={slipStatusMeta[s.status].label} color={slipColor(c)[s.status]} />
              </Row>
            </Card>
          ))}
        </>
      )}

      {pending.length > 0 && (
        <>
          <SectionTitle title="Taken out, bill pending" text="Stock went out, bill is not made yet" />
          {pending.map((d) => (
            <PendingOut key={d.id} id={d.id} />
          ))}
        </>
      )}
    </Screen>
  );
}

function Big({ icon, color, title, text, onPress }: { icon: IconName; color: string; title: string; text: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderRadius: 24, marginBottom: 12, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={34} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{title}</Text>
        <Text style={[font.small, { color: c.muted, marginTop: 2 }]}>{text}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color={c.muted} />
    </Pressable>
  );
}
