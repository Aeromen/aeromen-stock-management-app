// Calm, simple look: soft neutral background, plain cards, one warm orange accent,
// and a dark "ink" card for the one thing that matters most on a screen.
// Light and dark palettes follow the phone's system setting.

import { useColorScheme } from 'react-native';

const shared = {
  primary: '#F7892B',
  onPrimary: '#FFFFFF',
  teal: '#2AA8BE',
  indigo: '#6A63E0',
  green: '#2FA56E',
  amber: '#D9930D',
  red: '#E0484E',
  whatsapp: '#25D366',
};

export const lightColors = {
  ...shared,
  dark: false,
  bg: '#F2F2F5',
  surface: '#FFFFFF',
  surface2: '#F6F6F8',
  surface3: '#E9E9EE',
  border: 'rgba(24,24,32,0.06)',
  borderStrong: 'rgba(24,24,32,0.12)',
  text: '#1D1D22',
  textSoft: '#45454F',
  muted: '#8B8B96',
  faint: '#B9B9C2',
  ink: '#1F1F24',
  inkText: '#FFFFFF',
  inkMuted: 'rgba(255,255,255,0.62)',
  primarySoft: 'rgba(247,137,43,0.12)',
  tealSoft: 'rgba(42,168,190,0.12)',
  indigoSoft: 'rgba(106,99,224,0.12)',
  greenSoft: 'rgba(47,165,110,0.12)',
  amberSoft: 'rgba(217,147,13,0.13)',
  redSoft: 'rgba(224,72,78,0.10)',
  tabBar: '#FFFFFF',
  shadow: 'rgba(30,30,40,0.08)',
};

export type Palette = typeof lightColors;

export const darkColors: Palette = {
  ...shared,
  dark: true,
  primary: '#FF9442',
  bg: '#101013',
  surface: '#19191D',
  surface2: '#202025',
  surface3: '#2A2A30',
  border: 'rgba(255,255,255,0.06)',
  borderStrong: 'rgba(255,255,255,0.12)',
  text: '#F2F2F4',
  textSoft: '#C9C9D1',
  muted: '#8E8E99',
  faint: '#55555F',
  ink: '#26262C',
  inkText: '#FFFFFF',
  inkMuted: 'rgba(255,255,255,0.6)',
  primarySoft: 'rgba(255,148,66,0.15)',
  tealSoft: 'rgba(42,168,190,0.16)',
  indigoSoft: 'rgba(106,99,224,0.2)',
  greenSoft: 'rgba(47,165,110,0.18)',
  amberSoft: 'rgba(217,147,13,0.18)',
  redSoft: 'rgba(224,72,78,0.16)',
  tabBar: '#1E1E23',
  shadow: 'rgba(0,0,0,0.4)',
};

/** Current palette. Follows the phone's light/dark setting. */
export function useColors(): Palette {
  return useColorScheme() === 'dark' ? darkColors : lightColors;
}

export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 };

export const font = {
  h1: { fontSize: 26, fontWeight: '600' as const, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '600' as const, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '600' as const, letterSpacing: -0.1 },
  body: { fontSize: 15, fontWeight: '400' as const },
  small: { fontSize: 13, fontWeight: '400' as const },
  tiny: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.6 },
  big: { fontSize: 34, fontWeight: '500' as const, letterSpacing: -1 },
  mono: { fontSize: 13, fontWeight: '500' as const, fontVariant: ['tabular-nums' as const] },
};

/** Bottom space so content clears the floating tab bar. */
export const TAB_BAR_SPACE = 110;

export type FillLevel = 'empty' | 'low' | 'mid' | 'full' | 'over';

export function fillLevel(qty: number, capacity: number): FillLevel {
  if (qty <= 0) return 'empty';
  const r = qty / capacity;
  if (r > 1) return 'over';
  if (r >= 0.75) return 'full';
  if (r >= 0.3) return 'mid';
  return 'low';
}

export const fillLabel: Record<FillLevel, string> = { empty: 'Empty', low: 'Low', mid: 'Half', full: 'Full', over: 'Over' };

/** Rack colours for the rack map: empty → grey, then deeper orange as the rack fills, red when over. */
export function fillColors(c: Palette): Record<FillLevel, { bg: string; fg: string }> {
  return {
    empty: { bg: c.surface2, fg: c.faint },
    low: { bg: c.dark ? 'rgba(255,148,66,0.14)' : '#FDEBDB', fg: c.dark ? '#FFB27A' : '#B9611A' },
    mid: { bg: c.dark ? 'rgba(255,148,66,0.38)' : '#F9C08F', fg: c.dark ? '#FFE3CC' : '#7A3B07' },
    full: { bg: c.primary, fg: '#FFFFFF' },
    over: { bg: c.red, fg: '#FFFFFF' },
  };
}

export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
export const num = (n: number) => n.toLocaleString('en-IN');
