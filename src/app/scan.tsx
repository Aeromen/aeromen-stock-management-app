import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeInUp,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buzz, buzzError, Button, Field, IconButton, Row, tap, useKeyboardHeight } from '@/components/ui';
import { binById, findProduct, productById, productName, products, resolveBin, type Bin } from '@/data/mock';
import type { Permission } from '@/lib/access';
import { useAccess } from '@/lib/auth';
import { useStore } from '@/lib/store';
import { font, radius, useColors, type Palette } from '@/theme';

type Mode = 'putaway' | 'bin' | 'search';

const MODES: { id: Mode; label: string; hint: string; perm: Permission }[] = [
  { id: 'putaway', label: 'Put away', hint: 'Scan the rack QR, then scan every piece', perm: 'stock.putaway' },
  { id: 'bin', label: 'Rack QR', hint: 'Scan a rack QR to see what is inside', perm: 'stock.view' },
  { id: 'search', label: 'Find item', hint: 'Scan a product barcode to see its racks', perm: 'stock.view' },
];

const FRAME = 260;

export default function Scan() {
  const c = useColors();
  const s = makeStyles(c);
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const { can } = useAccess();
  const modes = MODES.filter((m) => can(m.perm));
  const [mode, setMode] = useState<Mode>(modes.find((m) => m.id === params.mode)?.id ?? modes[0]?.id ?? 'bin');
  const [bin, setBin] = useState<Bin | null>(null);
  const [items, setItems] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const last = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const { putaway } = useStore();
  const kb = useKeyboardHeight();

  const laser = useSharedValue(0);
  useEffect(() => {
    laser.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [laser]);
  const laserStyle = useAnimatedStyle(() => ({ transform: [{ translateY: laser.value * (FRAME - 4) }] }));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1400);
    return () => clearTimeout(t);
  }, [toast]);

  function handle(raw: string) {
    const now = Date.now();
    // Ignore the same code read twice by accident within 900 ms.
    if (raw === last.current.code && now - last.current.at < 900) return;
    last.current = { code: raw, at: now };

    const asBin = /^(BIN|RACK):/i.test(raw.trim()) || /^[A-Z]-\d+$/i.test(raw.trim()) ? resolveBin(raw) : undefined;
    if (asBin) {
      buzz();
      if (mode === 'bin') {
        router.replace({ pathname: '/bin/[id]', params: { id: asBin.id } });
        return;
      }
      setBin(asBin);
      setToast({ text: `Rack ${asBin.code} selected`, ok: true });
      return;
    }
    const p = findProduct(raw);
    if (!p) {
      buzzError();
      setToast({ text: `Unknown code ${raw}`, ok: false });
      return;
    }
    if (mode === 'search') {
      buzz();
      router.replace({ pathname: '/product/[id]', params: { id: p.id } });
      return;
    }
    if (mode === 'bin') {
      buzzError();
      setToast({ text: 'That is a product. Scan a rack QR.', ok: false });
      return;
    }
    if (!bin) {
      buzzError();
      setToast({ text: 'Scan the rack QR first', ok: false });
      return;
    }
    tap();
    setItems((s) => ({ ...s, [p.id]: (s[p.id] ?? 0) + 1 }));
    setToast({ text: `+1 ${productName(p)}`, ok: true });
  }

  const onScan = (r: BarcodeScanningResult) => handle(r.data);

  // For the emulator, whose camera cannot read real labels.
  function simulate() {
    if (mode === 'bin') return handle('RACK:MAIN:A-3');
    if (mode === 'putaway' && !bin) return handle('RACK:MAIN:B-4');
    handle(products[Math.floor(Math.random() * 6)].barcode);
  }

  const total = Object.values(items).reduce((a, b) => a + b, 0);
  const hint = MODES.find((m) => m.id === mode)!.hint;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {perm?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr', 'code128', 'ean13', 'upc_a', 'ean8', 'code39'] }}
          onBarcodeScanned={onScan}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#141417' }]} />
      )}

      {/* dim everything outside the frame */}
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
        <View style={{ width: FRAME, height: FRAME, marginTop: -120 }}>
          {['tl', 'tr', 'bl', 'br'].map((k) => (
            <View key={k} style={[s.corner, { borderColor: c.primary }, cornerPos[k]]} />
          ))}
          <Animated.View style={[s.laser, laserStyle]}>
            <LinearGradient colors={['transparent', c.primary, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
          </Animated.View>
        </View>
      </View>

      {/* top */}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconButton icon="close" onPress={() => router.back()} />
          <View style={s.modeWrap}>
            {modes.map((m) => (
              <Pressable
                key={m.id}
                onPress={() => {
                  tap();
                  setMode(m.id);
                }}
                style={[s.mode, mode === m.id && { backgroundColor: '#FFFFFF' }]}>
                <Text style={[font.small, { fontWeight: '600', color: mode === m.id ? '#1D1D22' : 'rgba(255,255,255,0.85)', fontSize: 12 }]}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
          <IconButton icon={torch ? 'flash' : 'flash-outline'} tint={torch ? c.green : c.text} onPress={() => setTorch((v) => !v)} />
        </Row>
        <Text style={[font.small, { color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginTop: 14 }]}>{hint}</Text>
      </View>

      {!perm?.granted && (
        <View style={s.permCard}>
          <Ionicons name="camera" size={34} color={c.teal} />
          <Text style={[font.h3, { color: c.text, marginTop: 12 }]}>Camera access needed</Text>
          <Text style={[font.small, { color: c.muted, textAlign: 'center', marginTop: 6 }]}>To scan barcodes and rack QR codes</Text>
          <Button title="Allow camera" icon="camera-outline" onPress={requestPerm} style={{ marginTop: 16, alignSelf: 'stretch' }} />
        </View>
      )}

      {toast && (
        <Animated.View entering={FadeInUp.duration(200)} exiting={FadeOut} style={[s.toast, { top: insets.top + 90, backgroundColor: toast.ok ? c.green : c.red }]}>
          <Ionicons name={toast.ok ? 'checkmark-circle' : 'alert-circle'} size={18} color="#fff" />
          <Text style={[font.small, { color: '#fff', fontWeight: '600', marginLeft: 6 }]} numberOfLines={1}>
            {toast.text}
          </Text>
        </Animated.View>
      )}

      {/* bottom sheet */}
      <View style={[s.sheet, { bottom: kb, paddingBottom: (kb ? 12 : insets.bottom) + 16 }]}>
        <Row style={{ gap: 10, marginBottom: 12 }}>
          <Pressable onPress={() => setManual((v) => !v)} style={s.smallBtn}>
            <Ionicons name="keypad-outline" size={16} color={c.text} />
            <Text style={[font.small, { color: c.text, fontWeight: '600', marginLeft: 6 }]}>Type code</Text>
          </Pressable>
          <Pressable onPress={simulate} style={s.smallBtn}>
            <Ionicons name="flask-outline" size={16} color={c.green} />
            <Text style={[font.small, { color: c.green, fontWeight: '600', marginLeft: 6 }]}>Test scan</Text>
          </Pressable>
        </Row>
        {manual && (
          <Animated.View entering={FadeInDown} style={{ marginBottom: 12 }}>
            <Field
              icon="barcode-outline"
              placeholder="Barcode, item code or rack (A-1)"
              autoCapitalize="characters"
              value={code}
              onChangeText={setCode}
              onSubmitEditing={() => {
                if (code) handle(code);
                setCode('');
              }}
              returnKeyType="done"
            />
          </Animated.View>
        )}

        {mode === 'putaway' ? (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ gap: 10 }}>
                <View style={[s.binTag, { backgroundColor: bin ? c.tealSoft : c.surface3 }]}>
                  <Ionicons name="qr-code" size={16} color={bin ? c.teal : c.muted} />
                  <Text style={[font.h3, { color: bin ? c.teal : c.muted, marginLeft: 6 }]}>{bin ? bin.code : 'No rack'}</Text>
                </View>
                {bin && <Text style={[font.small, { color: c.muted }]}>{binById(bin.id) ? bin.warehouseId : ''}</Text>}
              </Row>
              <Text style={[font.h2, { color: c.text }]}>{total} <Text style={[font.small, { color: c.muted }]}>pcs</Text></Text>
            </Row>
            <ScrollView style={{ maxHeight: 150, marginTop: 10 }}>
              {Object.entries(items).map(([pid, q]) => (
                <Animated.View key={pid} entering={FadeInDown.duration(250)} style={s.line}>
                  <Text style={[font.body, { color: c.text, flex: 1 }]} numberOfLines={1}>{productName(productById(pid))}</Text>
                  <Text style={[font.mono, { color: c.teal }]}>×{q}</Text>
                </Animated.View>
              ))}
            </ScrollView>
            <Button
              title={total ? `Confirm ${total} pcs into ${bin?.code}` : 'Waiting for scans…'}
              icon="checkmark-done"
              disabled={!bin || !total}
              style={{ marginTop: 12 }}
              onPress={() => {
                if (!bin) return;
                putaway(bin.id, items);
                buzz();
                setToast({ text: `Saved ${total} pcs in ${bin.code}`, ok: true });
                setItems({});
              }}
            />
          </>
        ) : (
          <Text style={[font.small, { color: c.muted, textAlign: 'center', paddingVertical: 10 }]}>
            Point the camera at a {mode === 'bin' ? 'rack QR sticker' : 'product barcode'}
          </Text>
        )}
      </View>
    </View>
  );
}

const cornerPos: Record<string, object> = {
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 22 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 22 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 22 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 22 },
};

const makeStyles = (c: Palette) =>
  StyleSheet.create({
  corner: { position: 'absolute', width: 46, height: 46 },
  laser: { position: 'absolute', left: 12, right: 12, top: 0, height: 3, borderRadius: 2 },
  modeWrap: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: radius.pill, padding: 4 },
  mode: { paddingHorizontal: 12, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  permCard: { position: 'absolute', top: '28%', left: 30, right: 30, backgroundColor: c.surface, borderRadius: radius.xl, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: c.borderStrong },
  toast: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 40, borderRadius: radius.pill, maxWidth: '86%' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 18 },
  smallBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 36, borderRadius: radius.pill, backgroundColor: c.surface2 },
  binTag: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 38, borderRadius: 12 },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border },
});
