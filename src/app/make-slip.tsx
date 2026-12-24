import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { Sheet } from '@/components/sheet';
import { ArticleRow, CategoryBadge, DueCard, DueText, PcsMeter, PickerChips } from '@/components/slip-bits';
import { Badge, buzz, Button, Card, Divider, Empty, Field, Row, Screen, SectionTitle, tap, TopBar } from '@/components/ui';
import { outstanding } from '@/data/docs';
import { useAccess, useAuth } from '@/lib/auth';
import { companyById, useCompany, type CompanyId } from '@/lib/company';
import { freeStock, isOverdue, pendingMap, pendingPcs, wantsOf } from '@/lib/slip-plan';
import { planSlip, SLIP_MIN } from '@/lib/slip-rules';
import { useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

type Choice = { party: string; company: CompanyId };

/** Manual packing slip: party, its pending orders, what can go, picker, confirm. */
export default function MakeSlip() {
  const { can } = useAccess();
  const params = useLocalSearchParams<{ party?: string; company?: CompanyId }>();
  const start = params.party && params.company ? { party: params.party, company: params.company } : null;
  const [choice, setChoice] = useState<Choice | null>(start);
  const [warn, setWarn] = useState(!!start && isOverdue(start.party, start.company));
  const c = useColors();
  if (!can('slips.make')) return <Redirect href="/home" />;

  const due = choice && outstanding(choice.party, choice.company);
  return (
    <Screen header={<TopBar title="Manual slip" subtitle={choice ? choice.party : 'Choose a party'} right={choice ? undefined : <CompanySwitch />} />}>
      {choice ? (
        <Build key={`${choice.party}|${choice.company}`} choice={choice} onChange={() => setChoice(null)} />
      ) : (
        <ChooseParty
          onChoose={(x) => {
            setChoice(x);
            setWarn(isOverdue(x.party, x.company));
          }}
        />
      )}
      <Sheet
        open={warn}
        onClose={() => setWarn(false)}
        icon="warning"
        color={c.red}
        title={`Bills ${due?.days} days old`}
        text={`${choice?.party} owes ${inr(due?.amount ?? 0)}. You can make the slip, but the admin has to approve it before picking starts.`}>
        <Button title="Continue" onPress={() => setWarn(false)} />
        <Button
          title="Choose another party"
          variant="ghost"
          style={{ marginTop: 10 }}
          onPress={() => {
            setWarn(false);
            setChoice(null);
          }}
        />
      </Sheet>
    </Screen>
  );
}

function ChooseParty({ onChoose }: { onChoose: (x: Choice) => void }) {
  const c = useColors();
  const { inView } = useCompany();
  const { orders, slips, partyRules } = useStore();
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const left = pendingMap(orders, slips);
  const map = new Map<string, Choice & { city: string; pcs: number; orders: number }>();
  for (const o of orders) {
    const pcs = pendingPcs(o, left);
    if (!inView(o.company) || !pcs) continue;
    const k = `${o.customer}|${o.company}`;
    const e = map.get(k) ?? { party: o.customer, company: o.company, city: o.city, pcs: 0, orders: 0 };
    map.set(k, { ...e, pcs: e.pcs + pcs, orders: e.orders + 1 });
  }
  const cat = (p: string) => partyRules[p]?.category ?? 'C';
  const list = [...map.values()].filter((p) => !t || p.party.toLowerCase().includes(t) || p.city.toLowerCase().includes(t)).sort((a, b) => cat(a.party).localeCompare(cat(b.party)) || a.party.localeCompare(b.party));

  return (
    <>
      <Field icon="search" placeholder="Search party name" value={q} onChangeText={setQ} />
      {list.length === 0 && <Empty icon="people-outline" title="No party with pending orders" />}
      {list.map((p) => {
        const hold = partyRules[p.party]?.hold;
        const body = (
          <>
            <Row style={{ gap: 8 }}>
              <CategoryBadge category={cat(p.party)} />
              <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', flex: 1 }} numberOfLines={1}>{p.party}</Text>
              {hold ? <Badge label="On hold" color={c.red} /> : <Ionicons name="chevron-forward" size={20} color={c.muted} />}
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
              <Text style={[font.small, { color: c.textSoft }]}>{p.pcs} pcs pending · {p.orders} order{p.orders > 1 ? 's' : ''}</Text>
              <CompanyTag company={p.company} />
            </Row>
            <View style={{ marginTop: 4 }}><DueText party={p.party} company={p.company} /></View>
          </>
        );
        return (
          <Card key={`${p.party}|${p.company}`} style={{ marginTop: 12, opacity: hold ? 0.6 : 1 }} onPress={hold ? undefined : () => onChoose({ party: p.party, company: p.company })}>
            {body}
          </Card>
        );
      })}
    </>
  );
}

function Build({ choice: { party, company }, onChange }: { choice: Choice; onChange: () => void }) {
  const c = useColors();
  const { user } = useAuth();
  const { orders, slips, stock, partyRules, createSlips } = useStore();
  const [skipOrders, setSkipOrders] = useState<Set<string>>(new Set());
  const [off, setOff] = useState<Set<string>>(new Set());
  const [picker, setPicker] = useState('');
  const [ask, setAsk] = useState(false);

  const { mine, left, plan } = useMemo(() => {
    const left = pendingMap(orders, slips);
    const mine = orders.filter((o) => o.customer === party && o.company === company && pendingPcs(o, left) > 0);
    const free = freeStock(stock, slips);
    return { mine, left, plan: planSlip(wantsOf(mine.filter((o) => !skipOrders.has(o.id)), left), (id) => free.get(id) ?? 0, off) };
  }, [orders, slips, stock, party, company, skipOrders, off]);
  const flip = (set: Set<string>, k: string) => {
    const n = new Set(set);
    if (!n.delete(k)) n.add(k);
    return n;
  };
  const rule = partyRules[party];
  const ready = plan.check === 'ok' && !!picker && !rule?.hold;

  function send() {
    setAsk(false);
    const [id] = createSlips([{ party, company, plan, assignedTo: picker }], user?.name.split(' ')[0] ?? '');
    buzz();
    router.replace({ pathname: '/slip/[id]', params: { id: id! } });
  }

  return (
    <>
      <Card>
        <Row style={{ gap: 8 }}>
          <CategoryBadge category={rule?.category ?? 'C'} />
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', flex: 1 }} numberOfLines={1}>{party}</Text>
          <Pressable onPress={onChange} hitSlop={12}><Text style={{ color: c.primary, fontWeight: '600' }}>Change</Text></Pressable>
        </Row>
        <Text style={[font.small, { color: c.muted, marginTop: 4 }]}>{companyById(company).name}</Text>
      </Card>
      {rule?.hold && <Text style={[font.body, { color: c.red, marginTop: 12 }]}>This party is on hold. No packing slip can be made.</Text>}
      <DueCard party={party} company={company} />

      <SectionTitle title="Pending orders" />
      <Card style={{ paddingVertical: 4 }}>
        {mine.length === 0 && <Text style={[font.small, { color: c.muted, paddingVertical: 12 }]}>Nothing pending for this party.</Text>}
        {mine.map((o, i) => {
          const on = !skipOrders.has(o.id);
          return (
            <View key={o.id}>
              {i > 0 && <Divider />}
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={o.number}
                onPress={() => {
                  tap();
                  setSkipOrders((s) => flip(s, o.id));
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? c.green : c.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={[font.body, { color: c.text, fontWeight: '600' }]}>{o.number}</Text>
                  <Text style={[font.small, { color: c.muted }]}>Order {o.orderNo} · {o.date}</Text>
                </View>
                <Text style={{ color: c.text, fontWeight: '700' }}>{pendingPcs(o, left)} pcs</Text>
              </Pressable>
            </View>
          );
        })}
      </Card>

      <SectionTitle title="What can go" />
      <PcsMeter pcs={plan.total} />
      <Card style={{ marginTop: 12, paddingVertical: 4 }}>
        {plan.articles.map((a, i) => (
          <View key={a.name}>
            {i > 0 && <Divider />}
            <ArticleRow a={a} onToggle={() => setOff((s) => flip(s, a.name))} />
          </View>
        ))}
        {plan.articles.length === 0 && <Text style={[font.small, { color: c.muted, paddingVertical: 12 }]}>Choose an order above.</Text>}
      </Card>

      <SectionTitle title="Picker" />
      <PickerChips value={picker} pcs={plan.total} onChange={setPicker} />

      <Button
        title={plan.check !== 'ok' ? `Minimum ${SLIP_MIN} pcs needed` : picker ? 'Confirm slip' : 'Choose a picker'}
        icon="checkmark-circle"
        disabled={!ready}
        style={{ marginTop: 22, height: 58 }}
        onPress={() => (plan.lMissing.length ? setAsk(true) : send())}
      />
      <Text style={[font.small, { color: c.muted, textAlign: 'center', marginTop: 10 }]}>
        {isOverdue(party, company) ? 'Goes to the admin for approval.' : 'Goes to the manager or admin for approval.'}
      </Text>

      <Sheet open={ask} onClose={() => setAsk(false)} icon="alert-circle" color={c.red} title="Send without L size?" text={`L was ordered but is not in stock for: ${plan.lMissing.join(', ')}.`}>
        <Button title="Yes, send without L" onPress={send} />
        <Button
          title="Remove these items"
          variant="ghost"
          style={{ marginTop: 10 }}
          onPress={() => {
            setOff((s) => new Set([...s, ...plan.lMissing]));
            setAsk(false);
          }}
        />
      </Sheet>
    </>
  );
}
