import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Badge, buzz, Button, Card, Chip, Field, Progress, Row, tap } from '@/components/ui';
import { DEFAULT_PICKER_RULE, outstanding, pickedPcs, slipPcs, type Category, type PackingSlip } from '@/data/docs';
import { SIZE_ORDER } from '@/data/mock';
import { useAccess, usePickers } from '@/lib/auth';
import type { CompanyId } from '@/lib/company';
import { pickerLoad } from '@/lib/slip-plan';
import { OVERDUE_DAYS, SLIP_MAX, SLIP_MIN, type ArticlePlan } from '@/lib/slip-rules';
import { useStore } from '@/lib/store';
import { font, inr, useColors, type Palette } from '@/theme';

export const categoryColor = (c: Palette): Record<Category, string> => ({ A: c.green, B: c.indigo, C: c.muted });

export function CategoryBadge({ category }: { category: Category }) {
  const c = useColors();
  return <Badge label={category} color={categoryColor(c)[category]} />;
}

/** "₹84,200 due · oldest bill 143 days". Red above 120 days. */
export function DueText({ party, company }: { party: string; company: CompanyId }) {
  const c = useColors();
  const d = outstanding(party, company);
  if (!d.amount) return <Text style={[font.small, { color: c.green, fontWeight: '600' }]}>No outstanding</Text>;
  const late = d.days > OVERDUE_DAYS;
  return (
    <Row style={{ gap: 5 }}>
      {late && <Ionicons name="warning" size={14} color={c.red} />}
      <Text style={[font.small, { color: late ? c.red : c.textSoft, fontWeight: '600' }]}>{inr(d.amount)} due · {d.days} days</Text>
    </Row>
  );
}

/** Outstanding with its bills, shown on every slip. */
export function DueCard({ party, company }: { party: string; company: CompanyId }) {
  const c = useColors();
  const d = outstanding(party, company);
  const late = d.days > OVERDUE_DAYS;
  return (
    <Card style={{ marginTop: 12, borderWidth: late ? 1.5 : 0, borderColor: late ? c.red + '66' : 'transparent' }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>Outstanding</Text>
          <Text style={{ color: late ? c.red : c.text, fontSize: 20, fontWeight: '700' }}>{d.amount ? inr(d.amount) : 'Nothing due'}</Text>
        </View>
        {d.amount > 0 && <Badge label={late ? `${d.days} days · over ${OVERDUE_DAYS}` : `Oldest ${d.days} days`} color={late ? c.red : c.green} />}
      </Row>
      {d.bills.map((b) => (
        <Row key={b.bill} style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <Text style={[font.small, { color: c.textSoft }]}>{b.bill}</Text>
          <Text style={[font.small, { color: b.days > OVERDUE_DAYS ? c.red : c.textSoft }]}>{inr(b.amount)} · {b.days} days</Text>
        </Row>
      ))}
    </Card>
  );
}

/** Pieces on the slip against the 36 to 54 rule. */
export function PcsMeter({ pcs }: { pcs: number }) {
  const c = useColors();
  const ok = pcs >= SLIP_MIN && pcs <= SLIP_MAX;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }}>{pcs} pcs</Text>
        <Badge label={ok ? 'Quantity OK' : `${SLIP_MIN - pcs} more needed`} color={ok ? c.green : c.red} />
      </Row>
      <Progress value={pcs / SLIP_MAX} color={ok ? c.green : c.red} height={10} />
      <View style={{ height: 18, marginTop: 4 }}>
        <Text style={[font.small, { position: 'absolute', left: `${(SLIP_MIN / SLIP_MAX) * 100 - 8}%`, color: c.muted, fontSize: 12 }]}>min {SLIP_MIN}</Text>
        <Text style={[font.small, { position: 'absolute', right: 0, color: c.muted, fontSize: 12 }]}>max {SLIP_MAX}</Text>
      </View>
    </Card>
  );
}

/** One article: what goes per size and, in plain words, why something does not. */
export function ArticleRow({ a, onToggle }: { a: ArticlePlan; onToggle?: () => void }) {
  const c = useColors();
  const go = a.state === 'go';
  const can = a.state !== 'blocked';
  const left = Object.values(a.can).reduce((x, y) => x + y, 0) - a.pcs;
  const notes: { text: string; color: string }[] = [];
  if (a.state === 'blocked') notes.push({ text: a.reason!, color: c.red });
  if (a.state === 'next') notes.push({ text: `No room on this slip (max ${SLIP_MAX}). Stays for the next slip.`, color: c.amber });
  if (a.state === 'off') notes.push({ text: 'Removed by you. Stays pending.', color: c.muted });
  if (go && a.lMissing) notes.push({ text: 'L is not in stock. You have to confirm this.', color: c.red });
  if (go && a.short > 0) notes.push({ text: a.core ? `${a.short} pcs not in stock. CORE, so they stay pending.` : `${a.short} pcs not in stock. They will be cancelled.`, color: a.core ? c.teal : c.amber });
  if (go && left > 0) notes.push({ text: `${left} pcs stay for the next slip.`, color: c.amber });
  return (
    <Pressable
      disabled={!can || !onToggle}
      accessibilityRole={onToggle ? 'checkbox' : undefined}
      accessibilityState={onToggle ? { checked: go, disabled: !can } : undefined}
      accessibilityLabel={a.name}
      onPress={() => {
        tap();
        onToggle?.();
      }}
      style={{ paddingVertical: 12 }}>
      <Row style={{ gap: 10 }}>
        {onToggle && <Ionicons name={go || a.state === 'next' ? (go ? 'checkbox' : 'time-outline') : can ? 'square-outline' : 'close-circle'} size={24} color={go ? c.green : can ? c.muted : c.red} />}
        <Text style={[font.body, { color: go ? c.text : c.muted, fontWeight: '600', flex: 1 }]} numberOfLines={1}>{a.name}</Text>
        {a.core && <Badge label="CORE" color={c.teal} />}
        <Text style={{ color: go ? c.text : c.muted, fontSize: 16, fontWeight: '700' }}>{a.pcs} pcs</Text>
      </Row>
      <Row style={{ flexWrap: 'wrap', gap: 6, marginTop: 8, marginLeft: onToggle ? 34 : 0 }}>
        {SIZE_ORDER.filter((s) => a.wanted[s]).map((s) => {
          const none = !a.can[s];
          const n = go ? (a.take[s] ?? 0) : a.can[s];
          return (
            <View key={s} accessibilityLabel={`${s}: ${n} of ${a.wanted[s]}`} style={{ backgroundColor: none ? c.redSoft : c.surface2, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 }}>
              <Text style={{ color: none ? c.red : c.text, fontSize: 13, fontWeight: '700' }}>
                {s} <Text style={{ fontWeight: '500', color: none ? c.red : c.textSoft }}>{n}/{a.wanted[s]}</Text>
              </Text>
            </View>
          );
        })}
      </Row>
      {notes.map((n) => (
        <Text key={n.text} style={[font.small, { color: n.color, marginTop: 6, marginLeft: onToggle ? 34 : 0 }]}>{n.text}</Text>
      ))}
    </Pressable>
  );
}

/** Choose who picks. Someone without room for these pieces cannot be chosen. */
export function PickerChips({ value, pcs, slipId, onChange }: { value?: string; pcs: number; slipId?: string; onChange: (name: string) => void }) {
  const c = useColors();
  const pickers = usePickers();
  const { slips, pickerRules } = useStore();
  const others = slips.filter((s) => s.id !== slipId);
  const info = pickers.map((name) => {
    const load = pickerLoad(others, name);
    const limit = (pickerRules[name] ?? DEFAULT_PICKER_RULE).limit;
    return { name, load, limit, full: load + pcs > limit };
  });
  const full = info.filter((p) => p.full);
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {info.map((p) => (
          <View key={p.name} style={{ opacity: p.full && value !== p.name ? 0.45 : 1 }}>
            <Chip label={`${p.name} · ${p.load}/${p.limit}`} icon="person" active={value === p.name} onPress={p.full ? undefined : () => onChange(p.name)} />
          </View>
        ))}
      </ScrollView>
      <Text style={[font.small, { color: c.muted, marginTop: 8, fontSize: 12 }]}>
        Pieces in hand / limit.{full.length ? ` No room for ${pcs} more: ${full.map((p) => p.name).join(', ')}.` : ''}
      </Text>
    </>
  );
}

export function SlipProgress({ slip }: { slip: PackingSlip }) {
  const c = useColors();
  if (slip.status === 'approval' || slip.status === 'rejected') return null;
  const all = slip.asked ?? slipPcs(slip);
  const done = pickedPcs(slip);
  const full = done >= all;
  return (
    <View style={{ marginTop: 12 }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={[font.small, { color: full ? c.green : c.textSoft, fontWeight: '600' }]}>{full ? 'Fully picked' : done ? 'Not fully picked' : 'Not started'}</Text>
        <Text style={[font.small, { color: c.textSoft }]}>{done} of {all} pcs</Text>
      </Row>
      <Progress value={all ? done / all : 0} color={full ? c.green : c.amber} />
    </View>
  );
}

const REASONS = ['Payment pending', 'Wrong items or quantity', 'Party asked to wait', 'Other'];

/** Approve or refuse. Over 120 days only the admin gets the buttons. */
export function DecideButtons({ slip, by, refusing, setRefusing }: { slip: PackingSlip; by: string; refusing: boolean; setRefusing: (v: boolean) => void }) {
  const c = useColors();
  const { can } = useAccess();
  const { decideSlip, partyRules } = useStore();
  const late = outstanding(slip.party, slip.company).days > OVERDUE_DAYS;
  const allowed = can(late ? 'slips.approve120' : 'slips.approve');
  const hold = partyRules[slip.party]?.hold;
  if (!allowed) {
    return (
      <Row style={{ gap: 8, marginTop: 14 }}>
        <Ionicons name="lock-closed" size={16} color={c.muted} />
        <Text style={[font.small, { color: c.textSoft, flex: 1 }]}>{late ? `Bills over ${OVERDUE_DAYS} days. Only the admin can approve.` : 'Waiting for the manager or admin to approve.'}</Text>
      </Row>
    );
  }
  return (
    <>
      {hold && <Text style={[font.small, { color: c.red, marginTop: 12 }]}>This party is on hold. Release the hold to approve.</Text>}
      <Row style={{ gap: 10, marginTop: 14 }}>
        <Button title="Refuse" variant="ghost" style={{ flex: 1 }} onPress={() => setRefusing(true)} />
        <Button title="Approve" icon="checkmark" disabled={hold} style={{ flex: 1.4 }} onPress={() => decideSlip(slip.id, true, by)} />
      </Row>
      <Sheet open={refusing} onClose={() => setRefusing(false)} title={`Refuse ${slip.number}?`} text={`${slip.assignedBy} will see the reason. The pieces go back to pending.`}>
        {REASONS.map((r) => (
          <Button
            key={r}
            title={r}
            variant="ghost"
            style={{ marginBottom: 10 }}
            onPress={() => {
              setRefusing(false);
              decideSlip(slip.id, false, by, r);
            }}
          />
        ))}
      </Sheet>
    </>
  );
}

/** Type Logic's bill number. Later the sync fills it in by itself. */
export function BillForm({ s }: { s: PackingSlip }) {
  const { billSlip } = useStore();
  const [no, setNo] = useState('');
  return (
    <Row style={{ gap: 8, marginTop: 12 }}>
      <View style={{ flex: 1 }}>
        <Field placeholder="Logic bill no." value={no} onChangeText={setNo} autoCapitalize="characters" />
      </View>
      <Button
        title="Save"
        disabled={!no.trim()}
        style={{ paddingHorizontal: 18 }}
        onPress={() => {
          billSlip(s.id, no.trim());
          buzz();
        }}
      />
    </Row>
  );
}
