import { ScrollView, Text, View } from 'react-native';

import { sizeGrid } from '@/data/docs';
import { font, num, useColors } from '@/theme';

/**
 * The paper layout of order forms and packing slips: one row per item, one column per size,
 * then quantity (and rates when given).
 */
export function SizeGrid({ lines, rates = false }: { lines: { productId: string; qty: number; wsp?: number; mrp?: number }[]; rates?: boolean }) {
  const c = useColors();
  const g = sizeGrid(lines);
  const cell = { width: 44, textAlign: 'center' as const, color: c.text, fontSize: 14, fontVariant: ['tabular-nums' as const] };
  const head = { ...cell, color: c.muted, fontSize: 12, fontWeight: '700' as const };
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, paddingVertical: 9, borderTopWidth: 1, borderTopColor: c.border };
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: 18, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
        <View>
          <View style={[row, { borderTopWidth: 0 }]}>
            <Text style={[head, { width: 150, textAlign: 'left' }]}>ITEM</Text>
            {g.sizes.map((s) => (
              <Text key={s} style={head}>{s}</Text>
            ))}
            <Text style={[head, { width: 52 }]}>QTY</Text>
            {rates && <Text style={[head, { width: 64, textAlign: 'right' }]}>WSP</Text>}
            {rates && <Text style={[head, { width: 64, textAlign: 'right' }]}>MRP</Text>}
          </View>
          {g.rows.map((r) => (
            <View key={r.item} style={row}>
              <Text style={[font.small, { width: 150, color: c.text, fontWeight: '600' }]} numberOfLines={2}>{r.item}</Text>
              {g.sizes.map((s) => (
                <Text key={s} style={[cell, !r.qty[s] && { color: c.faint }]}>{r.qty[s] ?? '·'}</Text>
              ))}
              <Text style={[cell, { width: 52, fontWeight: '700' }]}>{r.total}</Text>
              {rates && <Text style={[cell, { width: 64, textAlign: 'right', color: c.textSoft }]}>{r.wsp ? num(r.wsp) : '-'}</Text>}
              {rates && <Text style={[cell, { width: 64, textAlign: 'right', color: c.textSoft }]}>{r.mrp ? num(r.mrp) : '-'}</Text>}
            </View>
          ))}
          <View style={[row, { backgroundColor: c.surface2, marginHorizontal: -12, paddingHorizontal: 12 }]}>
            <Text style={[font.tiny, { width: 150, color: c.text }]}>GRAND TOTAL</Text>
            {g.sizes.map((s) => (
              <Text key={s} style={[cell, { fontWeight: '700' }]}>{g.colTotal[s]}</Text>
            ))}
            <Text style={[cell, { width: 52, fontWeight: '800', color: c.primary }]}>{g.total}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
