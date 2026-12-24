import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { CompanySwitch } from '@/components/nav';
import { Card, Chip, Empty, IconButton, Row, Screen, SectionTitle, tap, TopBar } from '@/components/ui';
import { bins } from '@/data/mock';
import { useAccess } from '@/lib/auth';
import { binTotal, useViewStock } from '@/lib/store';
import { fillColors, fillLabel, fillLevel, font, num, type FillLevel, useColors } from '@/theme';

export default function Racks() {
  const c = useColors();
  const fill = fillColors(c);
  const stock = useViewStock();
  const { godowns } = useAccess();
  const [picked, setWh] = useState(godowns[0]?.id ?? '');
  const w = godowns.find((x) => x.id === picked) ?? godowns[0];
  const wh = w?.id ?? '';
  const whBins = bins.filter((b) => b.warehouseId === wh);
  const levels = whBins.map((b) => fillLevel(binTotal(stock, b.id), b.capacity));
  const count = (l: FillLevel) => levels.filter((x) => x === l).length;
  const pcs = whBins.reduce((a, b) => a + binTotal(stock, b.id), 0);
  const cap = whBins.reduce((a, b) => a + b.capacity, 0);
  const [sel, setSel] = useState<string | null>(null);
  const selected = whBins.find((b) => b.id === sel); // undefined after switching godown
  const selQty = selected ? binTotal(stock, selected.id) : 0;

  if (!w)
    return (
      <Screen header={<TopBar title="Stock" />}>
        <Empty icon="business-outline" title="No godown given to you" text="Ask your admin to add a godown to your account." />
      </Screen>
    );

  return (
    <Screen header={<TopBar title="Stock" subtitle="Tap a rack to see what is inside" right={<Row style={{ gap: 8 }}><IconButton icon="scan" onPress={() => router.push('/scan?mode=bin')} /><IconButton icon="search" onPress={() => router.push('/search')} /><CompanySwitch /></Row>} />}>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 18, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
        {godowns.map((x) => (
          <Chip key={x.id} label={x.name} active={x.id === wh} onPress={() => setWh(x.id)} icon="business" />
        ))}
      </ScrollView>

      <Animated.View key={wh + 'stats'} entering={FadeIn.duration(300)} style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <Mini label="Pieces" value={num(pcs)} color={c.text} />
        <Mini label="Fill" value={`${Math.round((pcs / cap) * 100)}%`} color={c.teal} />
        <Mini label="Empty" value={String(count('empty'))} color={c.green} />
        <Mini label="Over" value={String(count('over'))} color={c.red} />
      </Animated.View>

      <SectionTitle title={`${w.name} · ${whBins.length} racks`} />
      <Card style={{ padding: 14 }}>
        <Row style={{ marginLeft: 24, marginBottom: 6 }}>
          {Array.from({ length: w.cols }, (_, i) => (
            <Text key={i} style={[font.tiny, { flex: 1, textAlign: 'center', color: c.faint, fontSize: 10 }]}>{i + 1}</Text>
          ))}
        </Row>
        {w.racks.map((row, ri) => (
          <Animated.View key={wh + row} entering={FadeInDown.delay(ri * 40).duration(300)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 5 }}>
            <Text style={[font.small, { width: 24, color: c.muted, fontWeight: '600' }]}>{row}</Text>
            {whBins
              .filter((b) => b.rack === row)
              .map((b) => {
                const q = binTotal(stock, b.id);
                const fc = fill[fillLevel(q, b.capacity)];
                const on = b.id === selected?.id;
                return (
                  <Pressable
                    key={b.id}
                    accessibilityLabel={`Rack ${b.code}, ${q} of ${b.capacity} pieces`}
                    onPress={() => {
                      tap();
                      if (on) router.push({ pathname: '/bin/[id]', params: { id: b.id } });
                      else setSel(b.id);
                    }}
                    onLongPress={() => router.push({ pathname: '/bin/[id]', params: { id: b.id } })}
                    hitSlop={2}
                    style={({ pressed }) => ({
                      flex: 1,
                      aspectRatio: 1,
                      marginHorizontal: 2.5,
                      borderRadius: 6,
                      backgroundColor: fc.bg,
                      borderWidth: on ? 2.5 : 1,
                      borderColor: on ? c.text : c.border,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  />
                );
              })}
          </Animated.View>
        ))}

        {/* Details of the tapped rack, instead of cramming numbers into every square */}
        <View style={{ marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: c.surface2, minHeight: 74, justifyContent: 'center' }}>
          {selected ? (
            <Row style={{ gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Row style={{ gap: 8 }}>
                  <Text style={[font.h2, { color: c.text }]}>{selected.code}</Text>
                  <Text style={[font.small, { color: c.muted }]}>
                    Row {selected.rack} · Column {selected.col}
                  </Text>
                </Row>
                <Text style={[font.small, { color: c.textSoft, marginTop: 2 }]}>
                  {selQty} / {selected.capacity} pcs · {fillLabel[fillLevel(selQty, selected.capacity)]}
                </Text>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface3, marginTop: 8, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.min(100, (selQty / selected.capacity) * 100)}%`, height: '100%', backgroundColor: selQty > selected.capacity ? c.red : c.primary }} />
                </View>
              </View>
              <Pressable
                onPress={() => {
                  tap();
                  router.push({ pathname: '/bin/[id]', params: { id: selected.id } });
                }}
                style={({ pressed }) => ({ backgroundColor: c.primary, height: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
                <Text style={{ color: '#fff', fontWeight: '600', fontSize: 14 }}>Open</Text>
              </Pressable>
            </Row>
          ) : (
            <Text style={[font.small, { color: c.muted, textAlign: 'center', lineHeight: 19 }]}>
              Tap a square to see that rack. Darker means fuller.{'\n'}Tap it again, or press and hold, to open it.
            </Text>
          )}
        </View>

        <Row style={{ flexWrap: 'wrap', columnGap: 14, rowGap: 8, marginTop: 12 }}>
          {(Object.keys(fill) as FillLevel[]).map((l) => (
            <Row key={l} style={{ gap: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: fill[l].bg, borderWidth: 1, borderColor: c.border }} />
              <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>
                {fillLabel[l]} ({count(l)})
              </Text>
            </Row>
          ))}
        </Row>
      </Card>

      <SectionTitle title="Fullest racks" text="Racks with the most pieces" />
      {whBins
        .map((b) => ({ b, q: binTotal(stock, b.id) }))
        .sort((a, b) => b.q / b.b.capacity - a.q / a.b.capacity)
        .slice(0, 4)
        .map(({ b, q }) => (
          <Card key={b.id} style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/bin/[id]', params: { id: b.id } })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={[font.h3, { color: c.text }]}>{b.code}</Text>
              <Text style={[font.mono, { color: c.textSoft }]}>
                {q} / {b.capacity} pcs
              </Text>
            </Row>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface3, marginTop: 10, overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, (q / b.capacity) * 100)}%`, height: '100%', backgroundColor: q > b.capacity ? c.red : c.primary }} />
            </View>
          </Card>
        ))}
    </Screen>
  );
}

function Mini({ label, value, color }: { label: string; value: string; color: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: c.border }}>
      <Text style={{ fontSize: 18, fontWeight: '600', color }}>{value}</Text>
      <Text style={[font.small, { color: c.muted, fontSize: 11 }]}>{label}</Text>
    </View>
  );
}
