import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';

// Light, dark, or follow the phone. The choice is applied app-wide through Appearance, so
// useColorScheme(), the status bar and native pieces (alerts, switches) all follow it.

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'aeromen.theme';

function apply(p: ThemePref) {
  Appearance.setColorScheme(p === 'system' ? 'unspecified' : p);
}

type Ctx = { pref: ThemePref; setPref: (p: ThemePref) => void };
const ThemeCtx = createContext<Ctx | null>(null);

export function ThemePrefProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark') {
          setPrefState(v);
          apply(v);
        }
      })
      .catch(() => {});
  }, []);

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p);
    apply(p);
    AsyncStorage.setItem(KEY, p).catch(() => {});
  }, []);

  const value = useMemo(() => ({ pref, setPref }), [pref, setPref]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useThemePref() {
  const v = useContext(ThemeCtx);
  if (!v) throw new Error('useThemePref outside ThemePrefProvider');
  return v;
}
