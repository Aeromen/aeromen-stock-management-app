import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import {
  binById,
  bins,
  erpQty,
  initialStock,
  orders as initialOrders,
  productById,
  productName,
  type OrderStatus,
  type SalesOrder,
  type StockRow,
} from '@/data/mock';

export type ActivityType = 'PUTAWAY' | 'TRANSFER' | 'PICK' | 'SYNC' | 'ADJUST';
export type Activity = { id: string; type: ActivityType; text: string; at: number; user: string };

export type Allocation = { binId: string; qty: number };

type Store = {
  stock: StockRow[];
  orders: SalesOrder[];
  activity: Activity[];
  lastSync: number;
  putaway: (binId: string, items: Record<string, number>, user?: string) => void;
  transfer: (fromBin: string, toBin: string, items: Record<string, number>, user?: string) => void;
  setOrderStatus: (orderId: string, status: OrderStatus, picker?: string) => void;
  syncNow: () => void;
};

const now = Date.now();
const seedActivity: Activity[] = [
  { id: 'a1', type: 'SYNC', text: 'Logic ERP stock synced · 1,472 items checked', at: now - 18 * 60e3, user: 'System' },
  { id: 'a2', type: 'PUTAWAY', text: '38 pcs of P341 A F/S CORE · L put in D-3', at: now - 52 * 60e3, user: 'Deepak' },
  { id: 'a3', type: 'TRANSFER', text: '15 pcs moved D-4 → E-5', at: now - 2.2 * 3600e3, user: 'Imran' },
  { id: 'a4', type: 'PICK', text: 'SO-24112 picked by Suresh · 20 pcs', at: now - 4 * 3600e3, user: 'Suresh' },
];

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [stock, setStock] = useState<StockRow[]>(() => initialStock.map((s) => ({ ...s })));
  const [orders, setOrders] = useState<SalesOrder[]>(initialOrders);
  const [activity, setActivity] = useState<Activity[]>(seedActivity);
  const [lastSync, setLastSync] = useState(now - 18 * 60e3);

  const log = useCallback((type: ActivityType, text: string, user = 'You') => {
    setActivity((a) => [{ id: String(Date.now()) + Math.random(), type, text, at: Date.now(), user }, ...a].slice(0, 40));
  }, []);

  const putaway = useCallback(
    (binId: string, items: Record<string, number>, user?: string) => {
      setStock((prev) => {
        const next = prev.map((s) => ({ ...s }));
        for (const [pid, qty] of Object.entries(items)) {
          const row = next.find((s) => s.binId === binId && s.productId === pid);
          if (row) row.qty += qty;
          else next.push({ binId, productId: pid, qty });
        }
        return next;
      });
      const total = Object.values(items).reduce((a, b) => a + b, 0);
      log('PUTAWAY', `${total} pcs put in ${binById(binId)?.code ?? binId}`, user);
    },
    [log],
  );

  const transfer = useCallback(
    (fromBin: string, toBin: string, items: Record<string, number>, user?: string) => {
      setStock((prev) => {
        const next = prev.map((s) => ({ ...s }));
        for (const [pid, qty] of Object.entries(items)) {
          if (qty <= 0) continue;
          const from = next.find((s) => s.binId === fromBin && s.productId === pid);
          if (!from) continue;
          const moved = Math.min(qty, from.qty);
          from.qty -= moved;
          const to = next.find((s) => s.binId === toBin && s.productId === pid);
          if (to) to.qty += moved;
          else next.push({ binId: toBin, productId: pid, qty: moved });
        }
        return next.filter((s) => s.qty > 0);
      });
      const total = Object.values(items).reduce((a, b) => a + b, 0);
      log('TRANSFER', `${total} pcs moved ${binById(fromBin)?.code} → ${binById(toBin)?.code}`, user);
    },
    [log],
  );

  const setOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, picker?: string) => {
      setOrders((os) => os.map((o) => (o.id === orderId ? { ...o, status, picker: picker ?? o.picker } : o)));
      const o = initialOrders.find((x) => x.id === orderId);
      if (status === 'picking' && o) log('PICK', `${o.number} sent to ${picker ?? 'picker'}`);
    },
    [log],
  );

  const syncNow = useCallback(() => {
    setLastSync(Date.now());
    log('SYNC', 'Logic ERP stock synced · 0 changes', 'System');
  }, [log]);

  const value = useMemo(
    () => ({ stock, orders, activity, lastSync, putaway, transfer, setOrderStatus, syncNow }),
    [stock, orders, activity, lastSync, putaway, transfer, setOrderStatus, syncNow],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

// ---------- selectors ----------

// With ~1,500 real items, index the stock by product once per stock version instead of scanning it each time.
const indexCache = new WeakMap<StockRow[], Map<string, StockRow[]>>();
function byProduct(stock: StockRow[]) {
  let m = indexCache.get(stock);
  if (!m) {
    m = new Map();
    for (const s of stock) {
      const list = m.get(s.productId);
      if (list) list.push(s);
      else m.set(s.productId, [s]);
    }
    indexCache.set(stock, m);
  }
  return m;
}

export function locationsOf(stock: StockRow[], productId: string) {
  return (byProduct(stock).get(productId) ?? [])
    .filter((s) => s.qty > 0)
    .map((s) => ({ ...s, bin: binById(s.binId)! }))
    .sort((a, b) => b.qty - a.qty);
}

export function contentsOf(stock: StockRow[], binId: string) {
  return stock
    .filter((s) => s.binId === binId && s.qty > 0)
    .map((s) => ({ ...s, product: productById(s.productId) }))
    .sort((a, b) => b.qty - a.qty);
}

export function binTotal(stock: StockRow[], binId: string) {
  return stock.reduce((a, s) => (s.binId === binId ? a + s.qty : a), 0);
}

export function located(stock: StockRow[], productId: string) {
  return (byProduct(stock).get(productId) ?? []).reduce((a, s) => a + s.qty, 0);
}

export function totals(stock: StockRow[]) {
  const locatedPcs = stock.reduce((a, s) => a + s.qty, 0);
  const erpPcs = Object.values(erpQty).reduce((a, b) => a + b, 0);
  const usedBins = new Set(stock.filter((s) => s.qty > 0).map((s) => s.binId)).size;
  const mismatches = Object.keys(erpQty).filter((pid) => erpQty[pid] !== located(stock, pid)).length;
  return { locatedPcs, erpPcs, usedBins, totalBins: bins.length, emptyBins: bins.length - usedBins, mismatches };
}

/**
 * Pick plan: take from the smallest bins first so they get emptied,
 * which is what the warehouse asked for ("kaunse rack khali hua").
 */
export function allocate(stock: StockRow[], productId: string, qty: number) {
  const locs = locationsOf(stock, productId).sort((a, b) => a.qty - b.qty);
  const plan: (Allocation & { empties: boolean })[] = [];
  let left = qty;
  for (const l of locs) {
    if (left <= 0) break;
    const take = Math.min(l.qty, left);
    plan.push({ binId: l.binId, qty: take, empties: take === l.qty });
    left -= take;
  }
  return { plan, short: Math.max(0, left) };
}

/** Bins holding only a few pieces of something that also sits elsewhere in bulk. */
export function consolidationHints(stock: StockRow[]) {
  const hints: { productId: string; fromBin: string; qty: number; toBin: string; toQty: number }[] = [];
  for (const s of stock) {
    if (s.qty > 3) continue;
    const best = locationsOf(stock, s.productId).find((l) => l.binId !== s.binId && l.qty > s.qty);
    if (best) hints.push({ productId: s.productId, fromBin: s.binId, qty: s.qty, toBin: best.binId, toQty: best.qty });
  }
  return hints;
}

export function timeAgo(t: number) {
  const m = Math.round((Date.now() - t) / 60e3);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export { productName };
