import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CompanySwitch } from '@/components/nav';
import { ScanButton, ScanSheet, type ScanResult } from '@/components/scan-sheet';
import { buzz, Button, Card, Chip, Field, Row, Screen, SectionTitle, Stepper, tap, TopBar } from '@/components/ui';
import { outReasons, parties, type OutReason } from '@/data/docs';
import { binById, findProduct, productName, products, type Product } from '@/data/mock';
import { useAuth } from '@/lib/auth';
import { COMPANIES, useCompany, type CompanyId } from '@/lib/company';
import { locationsOf, useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

type Pick = { productId: string; binId: string; qty: number };

/**
 * Stock out without a sale order. Example: a customer comes to the godown and takes 2–3 shirts.
 * 1. Find the item, choose the rack, choose how many.  2. Write who took it.  3. Save.
 * The pieces leave the rack at once and the entry waits as "Bill pending" until the bill is made in Logic.
 */
export default function DirectOut() {
  const c = useColors();
  const { user } = useAuth();
  const { view } = useCompany();
  const { stock, addDirectOut } = useStore();
  const [company, setCompany] = useState<CompanyId>(view === 'MAX' ? 'MAX' : 'AEROMEN');
  const [q, setQ] = useState('');
  const [item, setItem] = useState<Product | null>(null);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [party, setParty] = useState('');
  const [reason, setReason] = useState<OutReason>('counter');
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  const [scanning, setScanning] = useState(false);

  function onCode(code: string): ScanResult {
    const p = findProduct(code);
    if (!p) return { ok: false, text: `Unknown code ${code}` };
    if (p.company !== company) {
      setCompany(p.company);
      setPicks([]);
    }
    setItem(p);
    setQ(p.name + ' · ' + p.size);
    return { ok: true, text: productName(p) };
  }

  const found = useMemo(() => {
    const t = q.trim().toUpperCase();
    if (t.length < 2) return [];
    return products.filter((p) => p.company === company && (p.itemCode.includes(t) || p.name.toUpperCase().includes(t))).slice(0, 8);
  }, [q, company]);
  const partyHits = party.trim().length >= 2 ? parties.filter((p) => p.name.toLowerCase().includes(party.trim().toLowerCase()) && p.name !== party).slice(0, 3) : [];
  const pcs = picks.reduce((a, b) => a + b.qty, 0);

  const setQty = (productId: string, binId: string, qty: number) =>
    setPicks((list) => {
      const rest = list.filter((x) => !(x.productId === productId && x.binId === binId));
      return qty > 0 ? [...rest, { productId, binId, qty }] : rest;
    });
  const qtyOf = (productId: string, binId: string) => picks.find((x) => x.productId === productId && x.binId === binId)?.qty ?? 0;

  if (done)
    return (
      <Screen header={<TopBar title="Without order" />}>
        <Animated.View entering={FadeInDown} style={{ alignItems: 'center', paddingTop: 50 }}>
          <View style={{ width: 90, height: 90, borderRadius: 45, backgroundColor: c.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="checkmark" size={50} color={c.green} />
          </View>
          <Text style={[font.h1, { color: c.text, marginTop: 18 }]}>Saved</Text>
          <Text style={[font.body, { color: c.muted, textAlign: 'center', marginTop: 6 }]}>{pcs} pcs taken off the rack.{'\n'}The office will make the bill in Logic.</Text>
          <Button title="Done" style={{ marginTop: 28, alignSelf: 'stretch', height: 56 }} onPress={() => router.back()} />
        </Animated.View>
      </Screen>
    );

  return (
    <Screen header={<TopBar title="Without order" subtitle="Customer takes pieces, bill later" right={<CompanySwitch />} />}>
      <Text style={[font.tiny, { color: c.muted, marginBottom: 6 }]}>COMPANY</Text>
      <Row style={{ gap: 8 }}>
        {COMPANIES.map((co) => (
          <Chip key={co.id} label={co.short} active={company === co.id} tone={co.color} onPress={() => { setCompany(co.id); setItem(null); setPicks([]); }} />
        ))}
      </Row>

      <SectionTitle title="1. Find the item" />
      <Row style={{ gap: 10 }}>
        <ScanButton onPress={() => setScanning(true)} />
        <View style={{ flex: 1 }}>
          <Field icon="search" placeholder="or type item code / name" value={q} onChangeText={(t) => { setQ(t); setItem(null); }} autoCapitalize="characters" />
        </View>
      </Row>
      <ScanSheet
        open={scanning}
        onClose={() => setScanning(false)}
        title="Scan item"
        hint="Point at the barcode on the piece"
        onCode={onCode}
        testCode={() => products.filter((p) => p.company === company)[3]?.barcode ?? ''}
      />
      {!item &&
        found.map((p) => (
          <Pressable key={p.id} onPress={() => { tap(); setItem(p); setQ(p.name + ' · ' + p.size); }} style={({ pressed }) => ({ paddingVertical: 12, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: c.border, opacity: pressed ? 0.6 : 1 })}>
            <Text style={[font.body, { color: c.text, fontWeight: '600' }]}>{p.name} · {p.size}</Text>
            <Text style={[font.mono, { color: c.muted, fontSize: 12 }]}>{p.itemCode}</Text>
          </Pressable>
        ))}

      {item && (
        <Card style={{ marginTop: 12 }}>
          <Text style={[font.small, { color: c.muted }]}>Take from which rack, how many?</Text>
          {locationsOf(stock, item.id).length === 0 && <Text style={[font.body, { color: c.red, marginTop: 8 }]}>Not on any rack.</Text>}
          {locationsOf(stock, item.id).map((l) => (
            <Row key={l.binId} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.border, marginTop: 8 }}>
              <View>
                <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{l.bin.code}</Text>
                <Text style={[font.small, { color: c.muted }]}>{l.qty} pcs here</Text>
              </View>
              <Stepper value={qtyOf(item.id, l.binId)} max={l.qty} onChange={(v) => setQty(item.id, l.binId, v)} />
            </Row>
          ))}
        </Card>
      )}

      {picks.length > 0 && (
        <Card style={{ marginTop: 12, backgroundColor: c.primarySoft, borderColor: 'transparent' }}>
          <Text style={[font.tiny, { color: c.textSoft, marginBottom: 6 }]}>TAKING OUT · {pcs} PCS</Text>
          {picks.map((p) => {
            const pr = products.find((x) => x.id === p.productId)!;
            return (
              <Row key={p.productId + p.binId} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text style={[font.body, { color: c.text, flex: 1 }]} numberOfLines={1}>{pr.name} · {pr.size}</Text>
                <Text style={[font.body, { color: c.text, fontWeight: '700' }]}>{binById(p.binId)?.code} × {p.qty}</Text>
              </Row>
            );
          })}
        </Card>
      )}

      <SectionTitle title="2. Who took it?" />
      <Field icon="person" placeholder="Party or customer name" value={party} onChangeText={setParty} />
      {partyHits.map((p) => (
        <Pressable key={p.id} onPress={() => setParty(p.name)} style={{ paddingVertical: 10, paddingHorizontal: 6 }}>
          <Text style={[font.body, { color: c.primary, fontWeight: '600' }]}>{p.name} · {p.city}</Text>
        </Pressable>
      ))}
      <Row style={{ flexWrap: 'wrap', marginTop: 12 }}>
        {outReasons.map((r) => (
          <Chip key={r.id} label={r.label} active={reason === r.id} onPress={() => setReason(r.id)} />
        ))}
      </Row>
      {reason === 'other' && <View style={{ marginTop: 10 }}><Field placeholder="Note" value={note} onChangeText={setNote} /></View>}

      <Button
        title={pcs ? `3. Save · ${pcs} pcs out` : '3. Save'}
        icon="checkmark"
        disabled={!pcs || !party.trim()}
        style={{ marginTop: 24, height: 58 }}
        onPress={() => {
          addDirectOut({ company, party: party.trim(), reason, note: note.trim() || undefined, by: user?.name.split(' ')[0] ?? 'Staff', items: picks });
          buzz();
          setDone(true);
        }}
      />
      <Text style={[font.small, { color: c.muted, textAlign: 'center', marginTop: 10 }]}>Stock is reduced now. The bill is made later in Logic.</Text>
    </Screen>
  );
}
