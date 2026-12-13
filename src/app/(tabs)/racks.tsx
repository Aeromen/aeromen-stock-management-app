import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Card, Chip, Empty, Row, Screen, SectionTitle, tap } from '@/components/ui';
import { bins } from '@/data/mock';
import { useAccess } from '@/lib/auth';
import { binTotal, useStore } from '@/lib/store';
import { fillColors, fillLabel, fillLevel, font, num, type FillLevel, useColors } from '@/theme';

export default function Racks() {
  const c = useColors();
  const fill = fillColors(c);
  const { stock } = useStore();
  const { godowns } = useAccess();
  const [picked, setWh] = useState(godowns[0]?.id ?? '');
  const w = godowns.find((x) => x.id === picked) ?? godowns[0];
  const wh = w?.id ?? '';
  const whBins = bins.filter((b) => b.warehouseId === wh);
  const levels = whBins.map((b) => fillLevel(binTotal(stock, b.id), b.capacity));
  const count = (l: FillLevel) => levels.filter((x) => x === l).length;
  const pcs = whBins.reduce((a, b) => a + binTotal(stock, b.id), 0);
  const cap = whBins.reduce((a, b) => a + b.capacity, 0);

  if (!w)
    return (
      <Screen tabs>
        <Empty icon="business-outline" title="No godown given to you" text="Ask your admin to add a godown to your account." />
      </Screen>
    );

  return (
    <Screen tabs>
      <Text style={[font.h1, { color: c.text, marginTop: 6 }]}>Rack map</Text>
      <Text style={[font.body, { color: c.muted, marginTop: 4 }]}>Tap any bin to see what is inside</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 18, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
        {godowns.map((x) => (
          <Chip key={x.id} label={x.name} active={x.id === wh} onPress={() => setWh(x.id)} icon="business" />
        ))}
      </ScrollView>

      <Animated.View key={wh + 'stats'} entering={FadeIn.duration(300)} style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <Mini label="Pieces" value={num(pcs)} color={c.text} />
        <Mini label="Fill" value={`${Math.round((pcs / cap) * 100)}%`} color={c.teal} />
        <Mini label="Empty bins" value={String(count('empty'))} color={c.green} />
        <Mini label="Over" value={String(count('over'))} color={c.red} />
      </Animated.View>

      <SectionTitle title={`${w.name} · ${whBins.length} bins`} />
      <Card style={{ padding: 14 }}>
        <Row style={{ marginLeft: 30, marginBottom: 8 }}>
          {Array.from({ length: w.cols }, (_, i) => (
            <Text key={i} style={[font.tiny, { flex: 1, textAlign: 'center', color: c.faint }]}>{i + 1}</Text>
          ))}
        </Row>
        {w.racks.map((rack, ri) => (
          <Animated.View key={wh + rack} entering={FadeInDown.delay(ri * 60).duration(400)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Text style={[font.h3, { width: 30, color: c.muted }]}>{rack}</Text>
            {whBins
              .filter((b) => b.rack === rack)
              .map((b) => {
                const q = binTotal(stock, b.id);
                const l = fillLevel(q, b.capacity);
                const fc = fill[l];
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => {
                      tap();
                      router.push({ pathname: '/bin/[id]', params: { id: b.id } });
                    }}
                    style={({ pressed }) => ({
                      flex: 1,
                      aspectRatio: 0.85,
                      marginHorizontal: 3,
                      borderRadius: 10,
                      backgroundColor: fc.bg,
                      borderWidth: 1,
                      borderColor: c.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                      transform: [{ scale: pressed ? 0.9 : 1 }],
                    })}>
                    <Text style={{ color: fc.fg, fontWeight: '600', fontSize: 12 }}>{q || '·'}</Text>
                  </Pressable>
                );
              })}
          </Animated.View>
        ))}
        <Row style={{ flexWrap: 'wrap', gap: 12, marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border }}>
          {(Object.keys(fill) as FillLevel[]).map((l) => (
            <Row key={l} style={{ gap: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: fill[l].bg, borderWidth: 1, borderColor: c.border }} />
              <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>
                {fillLabel[l]} ({count(l)})
              </Text>
            </Row>
          ))}
        </Row>
      </Card>

      <SectionTitle title="Fullest bins" />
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
