import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CompanySwitch } from '@/components/nav';
import { PickerReport } from '@/components/picker-report';
import { categoryColor } from '@/components/slip-bits';
import { Card, Chip, Empty, IconButton, Progress, Row, Screen, TopBar } from '@/components/ui';
import { CATEGORIES, DEFAULT_PICKER_RULE } from '@/data/docs';
import { useAccess, usePickers } from '@/lib/auth';
import { pickerLoad } from '@/lib/slip-plan';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

const STEP = 18;

/** Manager and admin: which category each picker works on, how many pieces, and how the work is going. */
export default function Pickers() {
  const c = useColors();
  const { can } = useAccess();
  const pickers = usePickers();
  const { slips, pickerRules, setPickerRule } = useStore();
  const [tab, setTab] = useState<'work' | 'rules'>('work');
  if (!can('parties.manage')) return <Redirect href="/home" />;

  return (
    <Screen header={<TopBar title="Pickers" right={<CompanySwitch />} />}>
      <Row>
        <Chip label="Work done" icon="bar-chart" active={tab === 'work'} onPress={() => setTab('work')} />
        <Chip label="Who picks what" icon="options" active={tab === 'rules'} onPress={() => setTab('rules')} />
      </Row>
      {tab === 'work' ? (
        <PickerReport />
      ) : (
        <>
          <Text style={[font.small, { color: c.muted, marginTop: 14 }]}>Automatic slips follow this. Tap A, B or C to give or remove that category.</Text>
          {pickers.length === 0 && <Empty icon="people-outline" title="No pickers yet" text="Add people with the Picker role in Users and roles." />}
          {pickers.map((name) => {
            const rule = pickerRules[name] ?? DEFAULT_PICKER_RULE;
            const load = pickerLoad(slips, name);
            const set = (limit: number) => setPickerRule(name, { ...rule, limit });
            return (
              <Card key={name} style={{ marginTop: 12 }}>
                <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{name}</Text>
                <Text style={[font.small, { color: c.muted, marginTop: 12, marginBottom: 8 }]}>Party category</Text>
                <Row>
                  {CATEGORIES.map((x) => (
                    <Chip
                      key={x}
                      label={`   ${x}   `}
                      tone={categoryColor(c)[x]}
                      active={rule.categories.includes(x)}
                      onPress={() => setPickerRule(name, { ...rule, categories: rule.categories.includes(x) ? rule.categories.filter((y) => y !== x) : [...rule.categories, x] })}
                    />
                  ))}
                </Row>
                <Row style={{ marginTop: 16, gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[font.small, { color: c.muted }]}>Most pieces at a time</Text>
                    <Text style={{ color: c.text, fontSize: 22, fontWeight: '700' }}>{rule.limit} pcs</Text>
                  </View>
                  <IconButton label={`Lower the limit of ${name}`} icon="remove" onPress={() => set(Math.max(STEP * 2, rule.limit - STEP))} />
                  <IconButton label={`Raise the limit of ${name}`} icon="add" onPress={() => set(rule.limit + STEP)} />
                </Row>
                <View style={{ marginTop: 12 }}><Progress value={load / rule.limit} color={load > rule.limit ? c.red : c.teal} /></View>
                <Text style={[font.small, { color: load > rule.limit ? c.red : c.textSoft, marginTop: 6 }]}>{load} pcs in hand now</Text>
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}
