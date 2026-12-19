import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';

import { ScanButton, ScanSheet, type ScanResult } from '@/components/scan-sheet';
import { buzz, buzzError, Button, Card, Empty, Field, IconButton, Row, Screen, SectionTitle, Stepper, TopBar } from '@/components/ui';
import { bins, findProduct, productName, resolveBin, type Bin, binById } from '@/data/mock';
import { binTotal, contentsOf, useStore } from '@/lib/store';
import { font, radius, useColors } from '@/theme';

export default function Transfer() {
  const c = useColors();
  const params = useLocalSearchParams<{ from?: string; to?: string; product?: string }>();
  const { stock, transfer } = useStore();
  const [from, setFrom] = useState<Bin | undefined>(params.from ? binById(params.from) : undefined);
  const [to, setTo] = useState<Bin | undefined>(params.to ? binById(params.to) : undefined);
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [qty, setQty] = useState<Record<string, number>>(() => {
    if (!params.from || !params.product) return {};
    const row = stock.find((s) => s.binId === params.from && s.productId === params.product);
    return row ? { [row.productId]: row.qty } : {};
  });
  const [done, setDone] = useState<number | null>(null);
  const [scanning, setScanning] = useState<'from' | 'to' | 'items' | null>(null);

  const items = from ? contentsOf(stock, from.id) : [];
  const total = Object.values(qty).reduce((a, b) => a + b, 0);

  function pick(text: string, set: (b: Bin | undefined) => void) {
    const b = resolveBin(text);
    if (b) {
      buzz();
      set(b);
    } else buzzError();
  }

  function onCode(code: string): ScanResult {
    if (scanning === 'from' || scanning === 'to') {
      const b = resolveBin(code);
      if (!b) return { ok: false, text: 'Not a rack QR. Scan the rack sticker.' };
      if (scanning === 'from') {
        setFrom(b);
        setQty({});
      } else setTo(b);
      return { ok: true, text: `Rack ${b.code}` };
    }
    const p = findProduct(code);
    if (!p) return { ok: false, text: `Unknown code ${code}` };
    const row = items.find((i) => i.productId === p.id);
    if (!row) return { ok: false, text: `${productName(p)} is not in ${from?.code}` };
    const now = qty[p.id] ?? 0;
    if (now >= row.qty) return { ok: false, text: `All ${row.qty} already counted` };
    setQty((s) => ({ ...s, [p.id]: now + 1 }));
    return { ok: true, text: `+1 ${productName(p)}` };
  }

  // Emulator only: pretend to read a real label.
  function testCode() {
    if (scanning === 'items') return items[Math.floor(Math.random() * items.length)]?.product.barcode ?? 'none';
    const withStock = bins.filter((b) => binTotal(stock, b.id) > 0);
    return withStock[scanning === 'from' ? 0 : 1]?.code ?? 'A-1';
  }

  if (done !== null && from && to) {
    return (
      <Screen scroll={false} header={<TopBar title="Transfer" />}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View entering={ZoomIn.springify()}>
            <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="checkmark" size={56} color="#fff" />
            </View>
          </Animated.View>
          <Animated.Text entering={FadeInDown.delay(200)} style={[font.h1, { color: c.text, marginTop: 24 }]}>
            {done} pcs moved
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(300)} style={[font.body, { color: c.muted, marginTop: 8 }]}>
            {from.code} → {to.code} · stock updated
          </Animated.Text>
          {binTotal(stock, from.id) === 0 && (
            <Animated.View entering={FadeIn.delay(500)} style={{ marginTop: 16, backgroundColor: c.greenSoft, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill }}>
              <Text style={[font.small, { color: c.green, fontWeight: '600' }]}>Rack {from.code} is now empty 🎉</Text>
            </Animated.View>
          )}
          <Button title="Done" style={{ marginTop: 36, alignSelf: 'stretch' }} onPress={() => router.back()} />
          <Button title="Another transfer" variant="ghost" style={{ marginTop: 12, alignSelf: 'stretch' }} onPress={() => { setDone(null); setQty({}); setTo(undefined); }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen header={<TopBar title="Transfer stock" subtitle="Move pieces from one rack to another" />}>
      <View>
        <BinSlot label="FROM" bin={from} color={c.amber} text={fromText} setText={setFromText} onSubmit={() => pick(fromText, (b) => { setFrom(b); setQty({}); })} onClear={() => { setFrom(undefined); setQty({}); }} onScan={() => setScanning('from')} />
        <View style={{ alignItems: 'center', marginVertical: -10, zIndex: 2 }}>
          <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: c.surface3, borderWidth: 3, borderColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-down" size={18} color={c.text} />
          </View>
        </View>
        <BinSlot label="TO" bin={to} color={c.teal} text={toText} setText={setToText} onSubmit={() => pick(toText, setTo)} onClear={() => setTo(undefined)} onScan={() => setScanning('to')} />
      </View>

      {from && (
        <>
          <SectionTitle title={`Pick items from ${from.code}`} action={items.length ? 'Move all' : undefined} onAction={() => setQty(Object.fromEntries(items.map((i) => [i.productId, i.qty])))} />
          {items.length === 0 && <Empty icon="cube-outline" title="This rack is empty" />}
          {items.length > 0 && (
            <Button title="Scan pieces" icon="scan" variant="ghost" style={{ marginBottom: 12 }} onPress={() => setScanning('items')} />
          )}
          {items.map((it, i) => (
            <Animated.View key={it.productId} entering={FadeInDown.delay(i * 40)}>
              <Card style={{ marginBottom: 10 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={[font.body, { color: c.text, fontWeight: '600' }]} numberOfLines={1}>{productName(it.product)}</Text>
                    <Text style={[font.small, { color: c.muted, fontSize: 12, marginTop: 2 }]}>{it.qty} available</Text>
                  </View>
                  <Stepper value={qty[it.productId] ?? 0} max={it.qty} onChange={(v) => setQty((s) => ({ ...s, [it.productId]: v }))} />
                </Row>
              </Card>
            </Animated.View>
          ))}
        </>
      )}

      <Button
        title={total ? `Move ${total} pcs${to ? ` to ${to.code}` : ''}` : 'Choose items to move'}
        icon="swap-horizontal"
        disabled={!from || !to || !total || from.id === to.id}
        style={{ marginTop: 18 }}
        onPress={() => {
          if (!from || !to) return;
          transfer(from.id, to.id, qty);
          buzz();
          setDone(total);
        }}
      />
      <ScanSheet
        open={scanning !== null}
        onClose={() => setScanning(null)}
        title={scanning === 'items' ? 'Scan pieces' : scanning === 'to' ? 'Scan TO rack' : 'Scan FROM rack'}
        hint={scanning === 'items' ? `Scan each piece you take from ${from?.code}` : 'Point at the QR sticker on the rack'}
        onCode={onCode}
        keepOpen={scanning === 'items'}
        footer={scanning === 'items' ? `${total} pcs counted` : undefined}
        testCode={testCode}
      />
      {from && to && from.id === to.id && <Text style={[font.small, { color: c.red, textAlign: 'center', marginTop: 8 }]}>From and To are the same rack</Text>}
    </Screen>
  );
}

function BinSlot({ label, bin, color, text, setText, onSubmit, onClear, onScan }: { label: string; bin?: Bin; color: string; text: string; setText: (t: string) => void; onSubmit: () => void; onClear: () => void; onScan: () => void }) {
  const c = useColors();
  return (
    <Card style={{ borderColor: bin ? color + '55' : c.border }}>
      <Text style={[font.tiny, { color, marginBottom: 10 }]}>{label}</Text>
      {bin ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ gap: 12 }}>
            <View style={{ backgroundColor: color + '22', paddingHorizontal: 14, height: 44, borderRadius: 14, justifyContent: 'center' }}>
              <Text style={[font.h2, { color }]}>{bin.code}</Text>
            </View>
            <Text style={[font.small, { color: c.muted }]}>{bin.warehouseId === 'MAIN' ? 'Main Godown' : bin.warehouseId}</Text>
          </Row>
          <IconButton icon="close" size={36} onPress={onClear} />
        </Row>
      ) : (
        <Row style={{ gap: 10 }}>
          <ScanButton onPress={onScan} />
          <View style={{ flex: 1 }}>
            <Field icon="grid-outline" placeholder="or type rack, A-3" autoCapitalize="characters" value={text} onChangeText={setText} onSubmitEditing={onSubmit} returnKeyType="done" />
          </View>
          <Pressable onPress={onSubmit}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="arrow-forward" size={22} color="#fff" />
            </View>
          </Pressable>
        </Row>
      )}
    </Card>
  );
}
