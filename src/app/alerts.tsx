import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CompanyTag } from '@/components/nav';
import { PendingOut } from '@/components/pending-out';
import { BillForm, CategoryBadge, DecideButtons, DueText } from '@/components/slip-bits';
import { Badge, Card, Empty, IconTile, Row, Screen, TopBar, type IconName } from '@/components/ui';
import { pickedPcs, slipPcs, slipStatusMeta, type PackingSlip } from '@/data/docs';
import type { SalesOrder } from '@/data/mock';
import { useAlerts, useNow } from '@/lib/alerts';
import { useAccess, useAuth } from '@/lib/auth';
import { NO_SLIP_DAYS, OVERDUE_DAYS } from '@/lib/slip-rules';
import { categoryOf } from '@/lib/slip-plan';
import { slipColor } from '@/lib/status';
import { timeAgo, useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

/** Work waiting for this person, most important first. Each alert goes away when the work is done. */
export default function Alerts() {
  const c = useColors();
  const a = useAlerts();
  return (
    <Screen header={<TopBar title="Alerts" subtitle={a.count ? `${a.count} waiting for you` : 'Nothing waiting'} />}>
      {a.count === 0 && <Empty icon="checkmark-done" title="All done" text="New alerts come here." />}

      <Group icon="warning" color={c.red} title={`Outstanding over ${OVERDUE_DAYS} days`} text="Party has old bills. Approve only if OK." count={a.overdue.length}>
        {a.overdue.map((s) => <Approval key={s.id} s={s} />)}
      </Group>
      <Group icon="clipboard" color={c.primary} title="Approve packing slips" text="Picking starts after you approve" count={a.approve.length}>
        {a.approve.map((s) => <Approval key={s.id} s={s} />)}
      </Group>
      <Group icon="hourglass" color={c.red} title={`No packing slip for ${NO_SLIP_DAYS} days`} text="Order came, but the maker made no slip" count={a.noSlip.length}>
        {a.noSlip.map((o) => <OldOrder key={o.id} o={o} />)}
      </Group>
      <Group icon="close-circle" color={c.red} title="Not approved" text="Make a new slip if needed" count={a.rejected.length}>
        {a.rejected.map((s) => <SlipCard key={s.id} s={s} note={`${s.decidedBy}: ${s.rejectReason}`} />)}
      </Group>
      <Group icon="hand-left" color={c.amber} title="Slips for you to pick" text="Open a slip and start" count={a.toPick.length}>
        {a.toPick.map((s) => <SlipCard key={s.id} s={s} />)}
      </Group>
      <Group icon="time" color={c.red} title="Slip not ready in 24 hours" text="Counted from when the slip was confirmed" count={a.slipLate.length}>
        {a.slipLate.map((s) => <SlipCard key={s.id} s={s} note={`Confirmed ${timeAgo(s.confirmedAt)} · picker ${s.assignedTo}`} />)}
      </Group>
      <Group icon="receipt" color={c.red} title="No sale bill after 24 hours" text="Stock is packed and lying in the godown" count={a.billLate.length + a.outLate.length}>
        {a.billLate.map((s) => <BillLate key={s.id} s={s} />)}
        {a.outLate.map((d) => <PendingOut key={d.id} id={d.id} showCompany />)}
      </Group>
    </Screen>
  );
}

function Group({ icon, color, title, text, count, children }: { icon: IconName; color: string; title: string; text: string; count: number; children: React.ReactNode }) {
  const c = useColors();
  if (!count) return null;
  return (
    <View style={{ marginBottom: 20 }}>
      <Row style={{ gap: 12, marginBottom: 12 }}>
        <IconTile icon={icon} color={color} size={42} />
        <View style={{ flex: 1 }}>
          <Text style={[font.h3, { color: c.text, fontSize: 17 }]}>{title}</Text>
          <Text style={[font.small, { color: c.muted }]}>{text}</Text>
        </View>
        <Badge label={String(count)} color={color} />
      </Row>
      {children}
    </View>
  );
}

const open = (s: PackingSlip) => router.push({ pathname: '/slip/[id]', params: { id: s.id } });

function Head({ s }: { s: PackingSlip }) {
  const c = useColors();
  const { partyRules } = useStore();
  return (
    <>
      <Row style={{ gap: 8 }}>
        <Text style={[font.mono, { color: c.muted }]}>{s.number}</Text>
        <CompanyTag company={s.company} always />
        <View style={{ flex: 1 }} />
        <Text style={{ color: c.text, fontWeight: '700' }}>{slipPcs(s)} pcs</Text>
      </Row>
      <Row style={{ gap: 8, marginTop: 6 }}>
        <CategoryBadge category={partyRules[s.party]?.category ?? 'C'} />
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', flex: 1 }} numberOfLines={1}>{s.party}</Text>
      </Row>
    </>
  );
}

function Approval({ s }: { s: PackingSlip }) {
  const c = useColors();
  const { user } = useAuth();
  const [refusing, setRefusing] = useState(false);
  return (
    <Card style={{ marginBottom: 10 }}>
      <Head s={s} />
      <View style={{ marginTop: 6 }}><DueText party={s.party} company={s.company} /></View>
      <Text style={[font.small, { color: c.muted, marginTop: 4 }]}>
        Made by {s.assignedBy} · {timeAgo(s.confirmedAt)} · picker {s.assignedTo}
      </Text>
      <Text onPress={() => open(s)} suppressHighlighting style={[font.body, { color: c.primary, fontWeight: '600', paddingTop: 12 }]}>See items</Text>
      <DecideButtons slip={s} by={user?.name.split(' ')[0] ?? ''} refusing={refusing} setRefusing={setRefusing} />
    </Card>
  );
}

function OldOrder({ o }: { o: SalesOrder }) {
  const c = useColors();
  const { partyRules } = useStore();
  const days = Math.floor((useNow() - o.at) / (24 * 3600e3));
  return (
    <Card style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}>
      <Row style={{ gap: 8 }}>
        <Text style={[font.mono, { color: c.muted }]}>{o.number}</Text>
        <CompanyTag company={o.company} always />
        <View style={{ flex: 1 }} />
        <Text style={{ color: c.text, fontWeight: '700' }}>{o.lines.reduce((a, l) => a + l.qty, 0)} pcs</Text>
      </Row>
      <Row style={{ gap: 8, marginTop: 6 }}>
        <CategoryBadge category={categoryOf(partyRules, o.customer)} />
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', flex: 1 }} numberOfLines={1}>{o.customer}</Text>
        {partyRules[o.customer]?.hold && <Badge label="On hold" color={c.red} />}
      </Row>
      <Text style={[font.small, { color: c.red, fontWeight: '600', marginTop: 4 }]}>{days} days old · {o.date}</Text>
    </Card>
  );
}

function SlipCard({ s, note }: { s: PackingSlip; note?: string }) {
  const c = useColors();
  return (
    <Card style={{ marginBottom: 10 }} onPress={() => open(s)}>
      <Head s={s} />
      {note ? <Text style={[font.small, { color: c.textSoft, marginTop: 4 }]}>{note}</Text> : null}
      <Row style={{ gap: 8, marginTop: 10 }}>
        <Badge label={slipStatusMeta[s.status].label} color={slipColor(c)[s.status]} />
        {s.status === 'picking' && <Text style={[font.small, { color: c.textSoft }]}>{pickedPcs(s)} of {slipPcs(s)} picked</Text>}
      </Row>
    </Card>
  );
}

function BillLate({ s }: { s: PackingSlip }) {
  const c = useColors();
  const { can } = useAccess();
  return (
    <Card style={{ marginBottom: 10 }}>
      <Head s={s} />
      <Text style={[font.small, { color: c.textSoft, marginTop: 4 }]}>Ready {timeAgo(s.packedAt ?? s.confirmedAt)} · {s.cartons} cartons</Text>
      {can('bills.send') && <BillForm s={s} />}
    </Card>
  );
}
