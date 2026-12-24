import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CompanySwitch } from '@/components/nav';
import { PickerReport } from '@/components/picker-report';
import { CategoryBadge } from '@/components/slip-bits';
import { Card, Chip, Empty, IconButton, Row, Screen, TopBar } from '@/components/ui';
import { CATEGORIES, DEFAULT_PICKER_RULE } from '@/data/docs';
import { useAccess, usePickers } from '@/lib/auth';
import { pickerLoad } from '@/lib/slip-plan';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

const STEP = 18;

/** Manager and admin: how many pieces of each category a picker gets, and how the work is going. */
export default function Pickers() {
  const c = useColors();
  const { can } = useAccess();
  const pickers = usePickers();
  const { slips, partyRules, pickerRules, setPickerRule } = useStore();
  const [tab, setTab] = useState<'work' | 'rules'>('work');
  if (!can('parties.manage')) return <Redirect href="/home" />;

  return (
    <Screen header={<TopBar title="Pickers" subtitle="Give and check work" right={<CompanySwitch />} />}>
      <Row>
        <Chip label="Work done" icon="bar-chart" active={tab === 'work'} onPress={() => setTab('work')} />
        <Chip label="Who picks what" icon="options" active={tab === 'rules'} onPress={() => setTab('rules')} />
      </Row>
      {tab === 'work' ? (
        <PickerReport />
      ) : (
        <>
          <Text style={[font.small, { color: c.muted, marginTop: 14 }]}>Most pieces a picker can have at a time, for A, B and C parties.</Text>
          {pickers.length === 0 && <Empty icon="people-outline" title="No pickers yet" text="Add people with the Picker role in Users and roles." />}
          {pickers.map((name) => {
            const rule = pickerRules[name] ?? DEFAULT_PICKER_RULE;
            return (
              <Card key={name} style={{ marginTop: 12 }}>
                <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{name}</Text>
                {CATEGORIES.map((x) => {
                  const load = pickerLoad(slips, name, partyRules, x);
                  const set = (n: number) => setPickerRule(name, { ...rule, [x]: Math.max(0, n) });
                  return (
                    <Row key={x} style={{ marginTop: 14, gap: 12 }}>
                      <CategoryBadge category={x} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: rule[x] ? c.text : c.muted, fontSize: 18, fontWeight: '700' }}>{rule[x] ? `${rule[x]} pcs` : 'Not given'}</Text>
                        {(rule[x] > 0 || load > 0) && <Text style={[font.small, { color: load > rule[x] ? c.red : c.textSoft }]}>{load} in hand now</Text>}
                      </View>
                      <IconButton label={`Less category ${x} for ${name}`} icon="remove" onPress={() => set(rule[x] - STEP)} />
                      <IconButton label={`More category ${x} for ${name}`} icon="add" onPress={() => set(rule[x] + STEP)} />
                    </Row>
                  );
                })}
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}
