import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buzz, buzzError, Button, Field, IconButton, Row, tap, useKeyboardHeight } from '@/components/ui';
import { font, radius, useColors } from '@/theme';

export type ScanResult = { ok: boolean; text: string };

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  hint: string;
  /** Called with every code read. Return ok/text for the small message. */
  onCode: (code: string) => ScanResult;
  /** Keep the camera open after a good scan (for counting pieces one by one). */
  keepOpen?: boolean;
  /** Code to use for "Test scan" on the emulator, whose camera cannot read real labels. */
  testCode?: () => string;
  /** Optional line shown at the bottom, e.g. "12 pcs scanned". */
  footer?: string;
};

/**
 * One scanner used everywhere (transfer, stock out, packing slip). It opens over the screen,
 * reads a barcode or rack QR, and hands the code back. "Type code" is there for torn labels.
 */
export function ScanSheet({ open, onClose, title, hint, onCode, keepOpen, testCode, footer }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const kb = useKeyboardHeight();
  const [perm, requestPerm] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<ScanResult | null>(null);
  const last = useRef({ code: '', at: 0 });

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 1400);
    return () => clearTimeout(t);
  }, [msg]);

  function handle(raw: string) {
    const now = Date.now();
    // The camera reads the same label many times a second; count it once.
    if (raw === last.current.code && now - last.current.at < 1200) return;
    last.current = { code: raw, at: now };
    const r = onCode(raw.trim());
    setMsg(r);
    if (r.ok) {
      buzz();
      if (!keepOpen) close();
    } else buzzError();
  }

  function close() {
    setTyping(false);
    setCode('');
    setTorch(false);
    onClose();
  }

  return (
    <Modal visible={open} animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {open && perm?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ['qr', 'code128', 'ean13', 'upc_a', 'ean8', 'code39'] }}
            onBarcodeScanned={(r: BarcodeScanningResult) => handle(r.data)}
          />
        ) : null}

        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
          <View style={{ width: 250, height: 250, marginTop: -120, borderWidth: 4, borderColor: c.primary, borderRadius: 26 }} />
        </View>

        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <IconButton icon="close" onPress={close} />
            <Text style={[font.h3, { color: '#fff' }]}>{title}</Text>
            <IconButton icon={torch ? 'flash' : 'flash-outline'} tint={torch ? c.green : c.text} onPress={() => setTorch((v) => !v)} />
          </Row>
          <Text style={[font.body, { color: 'rgba(255,255,255,0.9)', textAlign: 'center', marginTop: 14 }]}>{hint}</Text>
        </View>

        {!perm?.granted && (
          <View style={[styles.perm, { backgroundColor: c.surface, borderColor: c.borderStrong }]}>
            <Ionicons name="camera" size={34} color={c.teal} />
            <Text style={[font.h3, { color: c.text, marginTop: 12 }]}>Camera access needed</Text>
            <Button title="Allow camera" icon="camera-outline" onPress={requestPerm} style={{ marginTop: 16, alignSelf: 'stretch' }} />
          </View>
        )}

        {msg && (
          <Animated.View entering={FadeInUp.duration(200)} exiting={FadeOut} style={[styles.toast, { top: insets.top + 110, backgroundColor: msg.ok ? c.green : c.red }]}>
            <Ionicons name={msg.ok ? 'checkmark-circle' : 'alert-circle'} size={18} color="#fff" />
            <Text style={[font.small, { color: '#fff', fontWeight: '600', marginLeft: 6 }]} numberOfLines={1}>{msg.text}</Text>
          </Animated.View>
        )}

        <View style={[styles.sheet, { backgroundColor: c.surface, bottom: kb, paddingBottom: (kb ? 12 : insets.bottom) + 16 }]}>
          <Row style={{ gap: 10 }}>
            <Pressable onPress={() => { tap(); setTyping((v) => !v); }} style={[styles.small, { backgroundColor: c.surface2 }]}>
              <Ionicons name="keypad-outline" size={16} color={c.text} />
              <Text style={[font.small, { color: c.text, fontWeight: '600', marginLeft: 6 }]}>Type code</Text>
            </Pressable>
            {testCode && (
              <Pressable onPress={() => handle(testCode())} style={[styles.small, { backgroundColor: c.surface2 }]}>
                <Ionicons name="flask-outline" size={16} color={c.green} />
                <Text style={[font.small, { color: c.green, fontWeight: '600', marginLeft: 6 }]}>Test scan</Text>
              </Pressable>
            )}
          </Row>
          {typing && (
            <View style={{ marginTop: 12 }}>
              <Field
                icon="barcode-outline"
                placeholder="Barcode, item code or rack (A-1)"
                autoCapitalize="characters"
                autoFocus
                value={code}
                onChangeText={setCode}
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (code) handle(code);
                  setCode('');
                }}
              />
            </View>
          )}
          {footer ? <Text style={[font.body, { color: c.text, textAlign: 'center', marginTop: 12, fontWeight: '600' }]}>{footer}</Text> : null}
          {keepOpen && <Button title="Done" icon="checkmark" style={{ marginTop: 12 }} onPress={close} />}
        </View>
      </View>
    </Modal>
  );
}

/** Round scan button placed next to a search or rack box. */
export function ScanButton({ onPress, size = 52 }: { onPress: () => void; size?: number }) {
  const c = useColors();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityLabel="Scan" hitSlop={6}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.teal, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="scan" size={size * 0.46} color="#fff" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  perm: { position: 'absolute', top: '30%', left: 30, right: 30, borderRadius: radius.xl, padding: 22, alignItems: 'center', borderWidth: 1 },
  toast: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 40, borderRadius: radius.pill, maxWidth: '86%' },
  sheet: { position: 'absolute', left: 0, right: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 18 },
  small: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 40, borderRadius: radius.pill },
});
