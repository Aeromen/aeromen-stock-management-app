import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar, tap } from '@/components/ui';
import { binById, erpQty, products, productName } from '@/data/mock';
import { consolidationHints, located, locationsOf, totals, useStore } from '@/lib/store';
import { font, radius, useColors } from '@/theme';

type Msg = { from: 'me' | 'ai'; text: string };

const SUGGEST = ['Where is P341 A core XL?', 'Which racks can I empty?', 'Mismatch with Logic', 'How much stock is located?'];

/** Offline stand-in for the real Claude assistant: answers from the local stock data. */
function answer(q: string, stock: ReturnType<typeof useStore>['stock']): string {
  const s = q.toLowerCase();
  if (s.includes('empty') || s.includes('free') || s.includes('khali')) {
    const h = consolidationHints(stock);
    if (!h.length) return 'No loose racks right now. Every rack holds a good amount.';
    return `You can free ${h.length} bins:\n` + h.slice(0, 5).map((x) => `• ${binById(x.fromBin)?.code}: move ${x.qty} pc to ${binById(x.toBin)?.code}`).join('\n');
  }
  if (s.includes('mismatch') || s.includes('logic')) {
    const bad = products.filter((p) => erpQty[p.id] !== located(stock, p.id));
    if (!bad.length) return 'Racks and Logic ERP match for every item. ✅';
    return `${bad.length} items differ from Logic. First 10:\n` + bad.slice(0, 10).map((p) => `• ${productName(p)}: racks ${located(stock, p.id)}, Logic ${erpQty[p.id]}`).join('\n');
  }
  if (s.includes('how much') || s.includes('total') || s.includes('located')) {
    const t = totals(stock);
    return `${t.locatedPcs.toLocaleString('en-IN')} pcs are on racks out of ${t.erpPcs.toLocaleString('en-IN')} in Logic. ${t.usedBins} of ${t.totalBins} racks are in use.`;
  }
  const words = s.replace(/[^a-z0-9/ ]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !['where', 'is', 'the', 'find', 'kaha', 'hai', 'show', 'me'].includes(w));
  const scored = products
    .map((p) => {
      const hay = `${p.name} ${p.colour} ${p.size} ${p.barcode} ${p.category}`.toLowerCase();
      return { p, score: words.filter((w) => hay.includes(w)).length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return "I couldn't match that to an item. Try the article number, colour and size, like \"P341 A core XL\".";
  const top = scored.filter((x) => x.score === scored[0].score).slice(0, 3);
  return top
    .map(({ p }) => {
      const locs = locationsOf(stock, p.id);
      return `📦 ${productName(p)} — ${located(stock, p.id)} pcs\n` + locs.map((l) => `   ${l.bin.warehouseId !== 'MAIN' ? l.bin.warehouseId + '/' : ''}${l.bin.code}: ${l.qty}`).join('\n');
    })
    .join('\n\n');
}

export default function Assistant() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { stock } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'ai', text: 'Hi! Ask me where any item is, which racks can be emptied, or what differs from Logic ERP.' }]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);

  function send(q: string) {
    if (!q.trim()) return;
    tap();
    setMsgs((m) => [...m, { from: 'me', text: q }]);
    setText('');
    setTyping(true);
    setTimeout(() => {
      setMsgs((m) => [...m, { from: 'ai', text: answer(q, stock) }]);
      setTyping(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }, 700);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + 8 }}>
        <TopBar title="Ask Aeromen AI" subtitle="Answers from live rack data" />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, paddingBottom: 20 }}>
          {msgs.map((m, i) => (
            <Animated.View key={i} entering={(m.from === 'me' ? FadeInUp : FadeInDown).duration(300)} style={{ alignItems: m.from === 'me' ? 'flex-end' : 'flex-start', marginBottom: 12 }}>
              {m.from === 'me' ? (
                <View style={{ maxWidth: '82%', padding: 14, borderRadius: radius.lg, borderBottomRightRadius: 6, backgroundColor: c.primary }}>
                  <Text style={[font.body, { color: '#fff' }]}>{m.text}</Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', maxWidth: '90%' }}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 8, marginTop: 2, backgroundColor: c.ink }}>
                    <Ionicons name="sparkles" size={14} color={c.primary} />
                  </View>
                  <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, padding: 14, borderRadius: radius.lg, borderTopLeftRadius: 6, flexShrink: 1 }}>
                    <Text style={[font.body, { color: c.text, lineHeight: 22 }]}>{m.text}</Text>
                  </View>
                </View>
              )}
            </Animated.View>
          ))}
          {typing && <Text style={[font.small, { color: c.muted, marginLeft: 38 }]}>Thinking…</Text>}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }} style={{ flexGrow: 0, marginBottom: 10 }}>
          {SUGGEST.map((s) => (
            <Pressable key={s} onPress={() => send(s)} style={{ paddingHorizontal: 12, height: 34, borderRadius: radius.pill, backgroundColor: c.surface2, borderWidth: 1, borderColor: c.border, justifyContent: 'center' }}>
              <Text style={[font.small, { color: c.textSoft, fontWeight: '600' }]}>{s}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: insets.bottom + 12, gap: 10 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface2, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, paddingHorizontal: 16, height: 52 }}>
            <TextInput value={text} onChangeText={setText} placeholder="Where is 2978 A checks M?" placeholderTextColor={c.faint} style={[font.body, { flex: 1, color: c.text }]} onSubmitEditing={() => send(text)} returnKeyType="send" />
            <Ionicons name="mic-outline" size={20} color={c.muted} />
          </View>
          <Pressable onPress={() => send(text)}>
            <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary }}>
              <Ionicons name="arrow-up" size={22} color="#fff" />
            </View>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
