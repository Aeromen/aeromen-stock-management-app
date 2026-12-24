import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { Sheet } from '@/components/sheet';
import { ArticleRow, CategoryBadge, categoryColor, DueText, PickerChips } from '@/components/slip-bits';
import { Badge, buzz, Button, Card, Chip, Divider, Empty, Row, Screen, SectionTitle, tap, TopBar } from '@/components/ui';
import { CATEGORIES, DEFAULT_PICKER_RULE, type Category } from '@/data/docs';
import { useAccess, useAuth, usePickers } from '@/lib/auth';
import { useCompany } from '@/lib/company';
import { pickerLoad, planAuto, type Draft } from '@/lib/slip-plan';
import { OVERDUE_DAYS, SLIP_MAX, SLIP_MIN } from '@/lib/slip-rules';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

/** Automatic packing slips: the app makes one per party, A first, and the maker checks and confirms. */
export default function AutoSlip() {
  const c = useColors();
  const { user } = useAuth();
  const { can } = useAccess();
  const { inView } = useCompany();
  const { orders, slips, stock, partyRules, pickerRules, createSlips } = useStore();
  const all = usePickers();
  const [cats, setCats] = useState<Category[]>(['A', 'B', 'C']);
  const [only, setOnly] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [people, setPeople] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);

  const { drafts, skipped } = useMemo(
    () => planAuto({ orders, slips, stock, partyRules, pickerRules, pickers: only ? [only] : all, categories: cats, inView }),
    [orders, slips, stock, partyRules, pickerRules, only, all, cats, inView],
  );
  if (!can('slips.make')) return <Redirect href="/home" />;

  const late = (d: Draft) => d.dueDays > OVERDUE_DAYS;
  const pickerOf = (d: Draft) => people[d.key] ?? d.picker;
  // Parties over 120 days start unticked, so nobody sends them by mistake.
  const isOn = (d: Draft) => !!pickerOf(d) && (chosen[d.key] ?? !late(d));
  const on = drafts.filter(isOn);
  const noL = on.filter((d) => d.plan.lMissing.length);
  const lateOn = on.filter(late);
  // After hand changes, a picker can end up over the limit.
  const over = all.filter((p) => {
    const extra = on.filter((d) => pickerOf(d) === p).reduce((a, d) => a + d.plan.total, 0);
    return extra > 0 && pickerLoad(slips, p) + extra > (pickerRules[p] ?? DEFAULT_PICKER_RULE).limit;
  });

  function send() {
    setAsk(false);
    createSlips(on.map((d) => ({ party: d.party, company: d.company, plan: d.plan, assignedTo: pickerOf(d)!, auto: true })), user?.name.split(' ')[0] ?? '');
    buzz();
    router.replace('/slips');
  }

  return (
    <Screen header={<TopBar title="Automatic slips" subtitle={`${SLIP_MIN} to ${SLIP_MAX} pcs each`} right={<CompanySwitch />} />}>
      <Text style={[font.small, { color: c.muted, marginBottom: 8 }]}>Party category</Text>
      <Row>
        {CATEGORIES.map((x) => (
          <Chip key={x} label={`Category ${x}`} tone={categoryColor(c)[x]} active={cats.includes(x)} onPress={() => setCats((l) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]))} />
        ))}
      </Row>
      <Text style={[font.small, { color: c.muted, marginTop: 14, marginBottom: 8 }]}>Picker</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Chip label="All pickers" icon="people" active={!only} onPress={() => { setOnly(null); setPeople({}); }} />
        {all.map((p) => (
          <Chip key={p} label={p} icon="person" active={only === p} onPress={() => { setOnly(p); setPeople({}); }} />
        ))}
      </ScrollView>

      <SectionTitle title={`${drafts.length} slip${drafts.length === 1 ? '' : 's'} ready to make`} />
      {drafts.length === 0 && <Empty icon="clipboard-outline" title="No slip can be made" text="See the reasons below, or change the filters." />}
      {drafts.map((d) => {
        const isOpen = open === d.key;
        const p = pickerOf(d);
        return (
          <Card key={d.key} style={{ marginBottom: 12, borderWidth: late(d) ? 1.5 : 0, borderColor: late(d) ? c.red + '66' : 'transparent' }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isOn(d), disabled: !p }}
              accessibilityLabel={d.party}
              disabled={!p}
              onPress={() => {
                tap();
                setChosen((m) => ({ ...m, [d.key]: !isOn(d) }));
              }}>
              <Row style={{ gap: 12 }}>
                <Ionicons name={isOn(d) ? 'checkbox' : 'square-outline'} size={26} color={isOn(d) ? c.green : c.muted} />
                <View style={{ flex: 1 }}>
                  <Row style={{ gap: 8 }}>
                    <CategoryBadge category={d.category} />
                    <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', flex: 1 }} numberOfLines={1}>{d.party}</Text>
                  </Row>
                  <Row style={{ gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                    <DueText party={d.party} company={d.company} />
                    <CompanyTag company={d.company} />
                  </Row>
                </View>
                <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{d.plan.total} pcs</Text>
              </Row>
            </Pressable>
            {late(d) && <Text style={[font.small, { color: c.red, marginTop: 8 }]}>Over {OVERDUE_DAYS} days. If you tick it, only the admin can approve.</Text>}
            {d.plan.lMissing.length > 0 && <Text style={[font.small, { color: c.red, marginTop: 8 }]}>L not in stock: {d.plan.lMissing.join(', ')}</Text>}
            <Pressable onPress={() => { tap(); setOpen(isOpen ? null : d.key); }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border }}>
              <Row style={{ gap: 6 }}>
                <Ionicons name="person" size={15} color={p ? c.textSoft : c.red} />
                <Text style={{ color: p ? c.text : c.red, fontWeight: '600' }}>{p ?? 'No picker has room'}</Text>
              </Row>
              <Row style={{ gap: 4 }}>
                <Text style={[font.small, { color: c.primary, fontWeight: '600' }]}>{isOpen ? 'Close' : 'Items and picker'}</Text>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={c.primary} />
              </Row>
            </Pressable>
            {isOpen && (
              <View style={{ marginTop: 12 }}>
                <PickerChips value={p} pcs={d.plan.total} onChange={(name) => setPeople((m) => ({ ...m, [d.key]: name }))} />
                <View style={{ height: 8 }} />
                {d.plan.articles.map((a) => (
                  <View key={a.name}>
                    <Divider />
                    <ArticleRow a={a} />
                  </View>
                ))}
              </View>
            )}
          </Card>
        );
      })}

      {over.length > 0 && <Text style={[font.small, { color: c.red, marginBottom: 10 }]}>Over the limit: {over.join(', ')}. Change the picker on one of the slips.</Text>}
      {drafts.length > 0 && (
        <Button
          title={on.length ? `Confirm ${on.length} slip${on.length > 1 ? 's' : ''}` : 'Tick a slip'}
          icon="checkmark-circle"
          disabled={!on.length || over.length > 0}
          style={{ height: 58, marginTop: 6 }}
          onPress={() => (noL.length || lateOn.length ? setAsk(true) : send())}
        />
      )}

      {skipped.length > 0 && (
        <>
          <SectionTitle title="Not made" />
          <Card style={{ paddingVertical: 4 }}>
            {skipped.map((s, i) => (
              <View key={s.key}>
                {i > 0 && <Divider />}
                <View style={{ paddingVertical: 12 }}>
                  <Row style={{ gap: 8 }}>
                    <CategoryBadge category={s.category} />
                    <Text style={[font.body, { color: c.text, fontWeight: '600', flex: 1 }]}>{s.party}</Text>
                    <CompanyTag company={s.company} />
                  </Row>
                  <Text style={[font.small, { color: c.textSoft, marginTop: 4 }]}>{s.reason}</Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}

      <Sheet open={ask} onClose={() => setAsk(false)} icon="alert-circle" color={c.red} title="Check before you confirm">
        {noL.map((d) => (
          <Text key={d.key} style={[font.body, { color: c.text, marginBottom: 10 }]}>{d.party}: L is not in stock for {d.plan.lMissing.join(', ')}.</Text>
        ))}
        {lateOn.map((d) => (
          <Text key={`${d.key}-late`} style={[font.body, { color: c.text, marginBottom: 10 }]}>{d.party}: bills {d.dueDays} days old. The admin has to approve.</Text>
        ))}
        <Row style={{ marginBottom: 12 }}><Badge label={`${on.length} slips · ${on.reduce((a, d) => a + d.plan.total, 0)} pcs`} /></Row>
        <Button title="Yes, confirm" onPress={send} />
        <Button title="Go back" variant="ghost" style={{ marginTop: 10 }} onPress={() => setAsk(false)} />
      </Sheet>
    </Screen>
  );
}
