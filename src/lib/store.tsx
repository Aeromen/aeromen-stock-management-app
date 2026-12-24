import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  billOf,
  parties,
  pickedPcs,
  seedBills,
  seedPartyRules,
  seedPickerRules,
  seedSlips,
  slipLines,
  slipPcs,
  type DirectOut,
  type PackingSlip,
  type PartyRule,
  type PickerRule,
  type SaleBill,
} from '@/data/docs';
import { useCompany, type CompanyId } from '@/lib/company';
import { withStatus } from '@/lib/slip-plan';
import { isCore, type OrderPart, type SlipPlan } from '@/lib/slip-rules';
import {
  binById,
  bins,
  dateText,
  erpQty,
  initialStock,
  orders as initialOrders,
  productById,
  productName,
  type SalesOrder,
  type StockRow,
} from '@/data/mock';

export type ActivityType = 'PUTAWAY' | 'TRANSFER' | 'PICK' | 'SYNC' | 'ADJUST' | 'OUT';
export type Activity = { id: string; type: ActivityType; text: string; at: number; user: string };

export type Allocation = { binId: string; qty: number };

type Store = {
  stock: StockRow[];
  orders: SalesOrder[];
  activity: Activity[];
  lastSync: number;
  putaway: (binId: string, items: Record<string, number>, user?: string) => void;
  transfer: (fromBin: string, toBin: string, items: Record<string, number>, user?: string) => void;
  syncNow: () => void;
  slips: PackingSlip[];
  /** Makes slips from checked plans. They wait for the manager or admin before anyone picks. Returns the slip ids. */
  createSlips: (list: NewSlip[], by: string) => string[];
  /** Approve (goes to the picker) or refuse with a reason (the ordered pieces become pending again). */
  decideSlip: (id: string, ok: boolean, by: string, reason?: string) => void;
  updateSlip: (id: string, patch: Partial<Pick<PackingSlip, 'assignedTo' | 'status'>>) => void;
  setPicked: (id: string, productId: string, qty: number) => void;
  /** Slip is ready: the picked pieces leave the racks. */
  packSlip: (id: string, by: string, cartons: number) => void;
  /** Logic's bill number for a ready slip. */
  billSlip: (id: string, billNo: string) => void;
  bills: SaleBill[];
  partyRules: Record<string, PartyRule>;
  setPartyRule: (party: string, patch: Partial<PartyRule>) => void;
  pickerRules: Record<string, PickerRule>;
  setPickerRule: (name: string, rule: PickerRule) => void;
  directOuts: DirectOut[];
  addDirectOut: (d: Omit<DirectOut, 'id' | 'number' | 'at'>) => string;
  setDirectOutBill: (id: string, billNo: string) => void;
};

export type NewSlip = { party: string; company: CompanyId; plan: SlipPlan; assignedTo: string; auto?: boolean };

let lastSlipNo = 18829;
const now = Date.now();
const seedActivity: Activity[] = [
  { id: 'a1', type: 'SYNC', text: 'Logic ERP stock synced · 1,472 items checked', at: now - 18 * 60e3, user: 'System' },
  { id: 'a2', type: 'PUTAWAY', text: '38 pcs of P341 A F/S CORE · L put in D-3', at: now - 52 * 60e3, user: 'Deepak' },
  { id: 'a3', type: 'TRANSFER', text: '15 pcs moved D-4 → E-5', at: now - 2.2 * 3600e3, user: 'Imran' },
  { id: 'a4', type: 'PICK', text: 'PS18823 ready · 36 pcs for Rangoli', at: now - 3 * 3600e3, user: 'Karan' },
];

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [stock, setStock] = useState<StockRow[]>(() => initialStock.map((s) => ({ ...s })));
  
  const [activity, setActivity] = useState<Activity[]>(seedActivity);
  const [lastSync, setLastSync] = useState(now - 18 * 60e3);
  const [slips, setSlips] = useState<PackingSlip[]>(seedSlips);
  const orders = useMemo(() => withStatus(initialOrders, slips), [slips]);
  const [bills, setBills] = useState<SaleBill[]>(seedBills);
  const [partyRules, setPartyRules] = useState(seedPartyRules);
  const [pickerRules, setPickerRules] = useState(seedPickerRules);
  const [directOuts, setDirectOuts] = useState<DirectOut[]>(() => [
    {
      id: 'd1', number: 'OUT-0007', company: 'AEROMEN', at: now - 26 * 3600e3, party: 'Walk-in · Mehta Stores', reason: 'counter', by: 'Deepak',
      items: initialStock.slice(40, 42).map((s) => ({ productId: s.productId, binId: s.binId, qty: 1 })),
    },
  ]);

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

  const syncNow = useCallback(() => {
    setLastSync(Date.now());
    log('SYNC', 'Logic ERP stock synced · 0 changes', 'System');
  }, [log]);

  // Fresh data without anyone pressing a button: when the app is opened or brought back,
  // and every 30 minutes while it stays open. (UI phase: only the time changes. Later this
  // pulls the latest stock, orders, slips and bills from our server, which reads Logic.)
  useEffect(() => {
    const refresh = () => setLastSync(Date.now());
    refresh();
    const timer = setInterval(refresh, 30 * 60e3);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const createSlips = useCallback(
    (list: NewSlip[], by: string) => {
      const at = Date.now();
      const made = list.map(({ party, company, plan, assignedTo, auto }): PackingSlip => {
        const n = ++lastSlipNo;
        const first = initialOrders.find((o) => o.id === plan.from[0]!.orderId)!;
        const p = parties.find((x) => x.name === party);
        return {
          id: `s${n}`, number: `PS${n}`, company, party, city: p?.city ?? first.city, state: p?.state ?? first.state,
          transport: first.transport, remark: first.remark, date: dateText(at), confirmedAt: at,
          status: 'approval', assignedTo, assignedBy: by, auto, lines: slipLines(plan.lines, plan.from), from: plan.from, cancels: plan.cancels, picked: {},
        };
      });
      setSlips((prev) => [...[...made].reverse(), ...prev]);
      log('PICK', made.length === 1 ? `${made[0]!.number} for ${made[0]!.party} sent for approval` : `${made.length} packing slips sent for approval`, by);
      return made.map((s) => s.id);
    },
    [log],
  );

  const decideSlip = useCallback(
    (id: string, ok: boolean, by: string, reason?: string) => {
      setSlips((list) => list.map((x) => (x.id === id ? { ...x, status: ok ? 'assigned' : 'rejected', decidedBy: by, decidedAt: Date.now(), rejectReason: reason } : x)));
      const s = slips.find((x) => x.id === id);
      if (s) log('PICK', ok ? `${s.number} approved, given to ${s.assignedTo}` : `${s.number} not approved: ${reason}`, by);
    },
    [log, slips],
  );

  const updateSlip = useCallback((id: string, patch: Partial<Pick<PackingSlip, 'assignedTo' | 'status'>>) => {
    setSlips((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }, []);

  const setPicked = useCallback((id: string, productId: string, qty: number) => {
    setSlips((list) => list.map((x) => (x.id === id ? { ...x, picked: { ...x.picked, [productId]: qty } } : x)));
  }, []);

  const packSlip = useCallback(
    (id: string, by: string, cartons: number) => {
      const s = slips.find((x) => x.id === id);
      if (!s) return;
      // Pieces not found while picking are treated like pieces not in stock: CORE stays pending, the rest is cancelled.
      const from: OrderPart[] = [];
      const cancels = [...s.cancels];
      const left = { ...s.picked };
      for (const f of s.from) {
        const got = Math.min(f.qty, left[f.productId] ?? 0);
        left[f.productId] = (left[f.productId] ?? 0) - got;
        if (got > 0) from.push({ ...f, qty: got });
        if (got < f.qty && !isCore(productById(f.productId).name)) cancels.push({ ...f, qty: f.qty - got });
      }
      const lines = s.lines.map((l) => ({ ...l, qty: s.picked[l.productId] ?? 0 })).filter((l) => l.qty > 0);
      setSlips((list) => list.map((x) => (x.id === id ? { ...x, status: 'packed', packedBy: by, packedAt: Date.now(), cartons, asked: slipPcs(s), lines, from, cancels } : x)));
      setStock((prev) => {
        const next = prev.map((r) => ({ ...r }));
        for (const l of lines) {
          for (const a of allocate(prev, l.productId, l.qty).plan) {
            const row = next.find((r) => r.binId === a.binId && r.productId === l.productId);
            if (row) row.qty -= a.qty;
          }
        }
        return next.filter((r) => r.qty > 0);
      });
      log('OUT', `${s.number} ready · ${pickedPcs(s)} pcs for ${s.party}`, by);
    },
    [log, slips],
  );

  const billSlip = useCallback(
    (id: string, billNo: string) => {
      const s = slips.find((x) => x.id === id);
      if (!s) return;
      setSlips((list) => list.map((x) => (x.id === id ? { ...x, status: 'billed', invoiceNo: billNo } : x)));
      setBills((list) => [billOf(s, billNo, { whatsapp: false, email: false }), ...list]);
    },
    [slips],
  );

  const setPartyRule = useCallback((party: string, patch: Partial<PartyRule>) => {
    setPartyRules((m) => ({ ...m, [party]: { ...(m[party] ?? { category: 'C', hold: false }), ...patch } }));
  }, []);
  const setPickerRule = useCallback((name: string, rule: PickerRule) => setPickerRules((m) => ({ ...m, [name]: rule })), []);

  const addDirectOut = useCallback(
    (d: Omit<DirectOut, 'id' | 'number' | 'at'>) => {
      const id = 'd' + Date.now();
      setDirectOuts((list) => [{ ...d, id, number: `OUT-${String(8 + list.length - 1).padStart(4, '0')}`, at: Date.now() }, ...list]);
      setStock((prev) => {
        const next = prev.map((s) => ({ ...s }));
        for (const it of d.items) {
          const row = next.find((s) => s.binId === it.binId && s.productId === it.productId);
          if (row) row.qty -= Math.min(row.qty, it.qty);
        }
        return next.filter((s) => s.qty > 0);
      });
      const pcs = d.items.reduce((a, b) => a + b.qty, 0);
      log('OUT', `${pcs} pcs taken out for ${d.party} · bill pending`, d.by);
      return id;
    },
    [log],
  );

  const setDirectOutBill = useCallback((id: string, billNo: string) => {
    setDirectOuts((list) => list.map((x) => (x.id === id ? { ...x, billNo } : x)));
  }, []);

  const value = useMemo(
    () => ({ stock, orders, activity, lastSync, putaway, transfer, syncNow, slips, createSlips, decideSlip, updateSlip, setPicked, packSlip, billSlip, bills, partyRules, setPartyRule, pickerRules, setPickerRule, directOuts, addDirectOut, setDirectOutBill }),
    [stock, orders, activity, lastSync, putaway, transfer, syncNow, slips, createSlips, decideSlip, updateSlip, setPicked, packSlip, billSlip, bills, partyRules, setPartyRule, pickerRules, setPickerRule, directOuts, addDirectOut, setDirectOutBill],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

/** Stock of the company picked at the top right (both companies share the racks). */
export function useViewStock() {
  const { stock } = useStore();
  const { view } = useCompany();
  return useMemo(() => (view === 'BOTH' ? stock : stock.filter((s) => productById(s.productId).company === view)), [stock, view]);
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
