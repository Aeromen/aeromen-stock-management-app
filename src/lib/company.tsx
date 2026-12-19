import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

// Two companies share the same godowns and the same staff: Aeromen Clothing LLP and Max Clothing.
// Each has its own books in Logic. The switch at the top right picks whose data the app shows.
// A person's access (role and godowns) is the same in both companies.

export type CompanyId = 'AEROMEN' | 'MAX';
export type CompanyView = CompanyId | 'BOTH';

export const COMPANIES: { id: CompanyId; name: string; short: string; color: string }[] = [
  { id: 'AEROMEN', name: 'Aeromen Clothing LLP', short: 'Aeromen', color: '#F7892B' },
  { id: 'MAX', name: 'Max Clothing', short: 'Max', color: '#2AA8BE' },
];

export const companyById = (id: CompanyId) => COMPANIES.find((c) => c.id === id)!;

export const VIEWS: { id: CompanyView; label: string; hint: string }[] = [
  { id: 'AEROMEN', label: 'Aeromen', hint: 'Aeromen Clothing LLP only' },
  { id: 'MAX', label: 'Max Clothing', hint: 'Max Clothing only' },
  { id: 'BOTH', label: 'Both companies', hint: 'Everything together' },
];

const KEY = 'aeromen.company';

type Ctx = { view: CompanyView; setView: (v: CompanyView) => void; inView: (c: CompanyId) => boolean; label: string };
const C = createContext<Ctx | null>(null);

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [view, setViewState] = useState<CompanyView>('AEROMEN');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'AEROMEN' || v === 'MAX' || v === 'BOTH') setViewState(v);
      })
      .catch(() => {});
  }, []);

  const setView = useCallback((v: CompanyView) => {
    setViewState(v);
    AsyncStorage.setItem(KEY, v).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      view,
      setView,
      inView: (c: CompanyId) => view === 'BOTH' || view === c,
      label: VIEWS.find((x) => x.id === view)!.label,
    }),
    [view, setView],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useCompany() {
  const c = useContext(C);
  if (!c) throw new Error('useCompany outside CompanyProvider');
  return c;
}
