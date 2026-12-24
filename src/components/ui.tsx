import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { font, radius, TAB_BAR_SPACE, useColors, type Palette } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export const tap = () => Haptics.selectionAsync().catch(() => {});
export const buzz = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
export const buzzError = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

/** Soft shadow for raised surfaces in light mode; dark mode relies on contrast instead. */
export const lift = (c: Palette): ViewStyle => (c.dark ? {} : { boxShadow: `0 1px 3px ${c.shadow}, 0 6px 16px ${c.shadow}` });

type ScreenProps = { children: ReactNode; scroll?: boolean; tabs?: boolean; padded?: boolean; header?: ReactNode };

/** Height of the on-screen keyboard, 0 when it is closed. */
export function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return h;
}

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

export function Screen({ children, scroll = true, tabs = false, padded = true, header }: ScreenProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pad = padded ? 20 : 0;
  const kb = useKeyboardHeight();
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);

  // When the keyboard opens, make room under the page and scroll the box being typed in so it
  // sits just above the keyboard. Only the screen on top listens.
  useFocusEffect(
    useCallback(() => {
      if (!scroll) return;
      const sub = Keyboard.addListener('keyboardDidShow', (e) => {
        const input = TextInput.State.currentlyFocusedInput() as unknown as Measurable | null;
        if (!input?.measureInWindow) return;
        setTimeout(() => {
          input.measureInWindow((_x, y, _w, h) => {
            const overlap = y + h + 24 - e.endCoordinates.screenY;
            if (overlap > 0) ref.current?.scrollTo({ y: offset.current + overlap, animated: true });
          });
        }, 80);
      });
      return () => sub.remove();
    }, [scroll]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + 8 }}>{header}</View>
      {scroll ? (
        <ScrollView
          ref={ref}
          style={{ flex: 1 }}
          onScroll={(e) => (offset.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: (tabs ? TAB_BAR_SPACE : 40) + insets.bottom + kb }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: pad, paddingBottom: kb }}>{children}</View>
      )}
    </View>
  );
}

export function TopBar({ title, subtitle, back = true, right }: { title: string; subtitle?: string; back?: boolean; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.topBar}>
      {back && <IconButton icon="chevron-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />}
      <View style={{ flex: 1, marginLeft: back ? 12 : 0 }}>
        <Text style={[font.h2, { color: c.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[font.small, { color: c.muted, marginTop: 1 }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function IconButton({ icon, onPress, tint, size = 42, badge, label }: { label?: string; icon: IconName; onPress?: () => void; tint?: string; size?: number; badge?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress?.();
      }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.center,
        lift(c),
        { width: size, height: size, borderRadius: size / 2, backgroundColor: c.surface, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Ionicons name={icon} size={size * 0.46} color={tint ?? c.text} />
      {badge && <View style={[styles.dot, { backgroundColor: c.red, borderColor: c.surface }]} />}
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useColors();
  const base: ViewStyle = { backgroundColor: c.surface, borderRadius: radius.lg, padding: 16, borderWidth: c.dark ? 1 : 0, borderColor: c.border, ...lift(c) };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [base, style, pressed && { opacity: 0.75 }]}>
      {children}
    </Pressable>
  );
}

/** Dark highlight card, for the main number on a screen. Same in light and dark mode. */
export function InkCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.ink, borderRadius: radius.xl, padding: 20, overflow: 'hidden' }, style]}>{children}</View>;
}

type BtnProps = {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'primary' | 'ghost' | 'danger' | 'ink';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style }: BtnProps) {
  const c = useColors();
  const bg = { primary: c.primary, danger: c.red, ink: c.ink, ghost: c.surface }[variant];
  const fg = variant === 'ghost' ? c.text : '#FFFFFF';
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: c.borderStrong },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} />}
          <Text style={[font.h3, { color: fg, fontSize: 15 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon, tone }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName; tone?: string }) {
  const c = useColors();
  // Selected chip: dark pill in light mode, light pill in dark mode, unless a tone is given.
  const on = tone ?? (c.dark ? c.text : c.ink);
  const onText = tone || !c.dark ? '#fff' : c.bg;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[styles.chip, { backgroundColor: active ? on : c.surface, borderColor: active ? on : c.border }]}>
      {icon && <Ionicons name={icon} size={14} color={active ? onText : c.muted} style={{ marginRight: 6 }} />}
      <Text style={[font.small, { color: active ? onText : c.textSoft, fontWeight: '500' }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, color }: { label: string; color?: string }) {
  const c = useColors();
  const tint = color ?? c.primary;
  return (
    <View style={[styles.badge, { backgroundColor: tint + (c.dark ? '2E' : '1C') }]}>
      <Text style={{ color: tint, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

/** `text` says in one short line what the section is for. */
export function SectionTitle({ title, text, action, onAction }: { title: string; text?: string; action?: string; onAction?: () => void }) {
  const c = useColors();
  return (
    <View style={styles.section}>
      <View style={{ flex: 1 }}>
        <Text style={[font.h3, { color: c.text, fontSize: 17 }]}>{title}</Text>
        {text ? <Text style={[font.small, { color: c.muted, marginTop: 2 }]}>{text}</Text> : null}
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={[font.small, { color: c.textSoft, textDecorationLine: 'underline' }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Progress({ value, color, height = 6, track }: { value: number; color?: string; height?: number; track?: string }) {
  const c = useColors();
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(Math.max(0, Math.min(1, value)), { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [value, w]);
  const s = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? c.surface3, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: height, backgroundColor: color ?? c.primary }, s]} />
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function Ring({ value, size = 84, stroke = 8, color, track, children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const c = useColors();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(Math.max(0, Math.min(1, value)), { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [value, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? c.surface3} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? c.primary}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circ} ${circ}`}
          animatedProps={props}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Field({ icon, right, ...props }: TextInputProps & { icon?: IconName; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.field, { backgroundColor: c.surface, borderColor: c.borderStrong }]}>
      {icon && <Ionicons name={icon} size={18} color={c.muted} style={{ marginRight: 10 }} />}
      <TextInput placeholderTextColor={c.faint} style={[font.body, { flex: 1, color: c.text, paddingVertical: 0 }]} {...props} />
      {right}
    </View>
  );
}

export function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (v: number) => void }) {
  const c = useColors();
  return (
    <View style={[styles.stepper, { backgroundColor: c.surface2 }]}>
      <StepBtn icon="remove" onPress={() => onChange(Math.max(0, value - 1))} />
      <Text style={[font.h3, { color: c.text, minWidth: 30, textAlign: 'center' }]}>{value}</Text>
      <StepBtn icon="add" onPress={() => onChange(Math.min(max, value + 1))} />
    </View>
  );
}

function StepBtn({ icon, onPress }: { icon: IconName; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.center, { width: 32, height: 32, borderRadius: 16, backgroundColor: c.surface, opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={16} color={c.text} />
    </Pressable>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36 }}>
      <View style={[styles.center, { width: 60, height: 60, borderRadius: 30, backgroundColor: c.surface3, marginBottom: 14 }]}>
        <Ionicons name={icon} size={26} color={c.muted} />
      </View>
      <Text style={[font.h3, { color: c.text }]}>{title}</Text>
      {text ? <Text style={[font.small, { color: c.muted, marginTop: 4, textAlign: 'center' }]}>{text}</Text> : null}
    </View>
  );
}

export function IconTile({ icon, color, size = 40 }: { icon: IconName; color: string; size?: number }) {
  const c = useColors();
  return (
    <View style={[styles.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: color + (c.dark ? '2A' : '18') }]}>
      <Ionicons name={icon} size={size * 0.46} color={color} />
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

/** Thin divider line between rows inside a card. */
export function Divider() {
  const c = useColors();
  return <View style={{ height: 1, backgroundColor: c.border }} />;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14 },
  dot: { position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
  btn: { height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, flexDirection: 'row' },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 36, borderRadius: radius.pill, borderWidth: 1, marginRight: 8 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 24, marginBottom: 12 },
  field: { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 3, borderRadius: radius.pill },
});
