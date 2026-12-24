// Demo data for the UI phase. Replaced by the API / database later.
// Products and Logic quantities are real: they come from the Logic ERP export in src/data/logic-stock.json
// (made by scripts/import-logic-stock.py). Rack locations do not exist yet, so they are simulated here.

import type { CompanyId } from '@/lib/company';

import logic from './logic-stock.json';

export type Product = {
  id: string;
  itemCode: string;
  barcode: string;
  article: string;
  colour: string;
  size: string;
  sleeve: string;
  /** Fabric / type from the Logic item name: CHECKS, CORE, LINING, PLAIN, PRINT… */
  category: string;
  gender: string;
  /** Full Logic item name, e.g. "2978 A F/S CHECKS". */
  name: string;
  godown: string;
  /** Rate from Logic. 0 when Logic has none. */
  mrp: number;
  /** Which company's books the item is in. Demo: decided by article, until Logic sends it. */
  company: CompanyId;
};

export type Warehouse = { id: string; name: string; short: string; racks: string[]; cols: number; capacity: number };

export type Bin = { id: string; code: string; warehouseId: string; rack: string; col: number; capacity: number };

export type StockRow = { binId: string; productId: string; qty: number };

export type OrderStatus = 'new' | 'picking' | 'packed' | 'billed';

export type OrderLine = { productId: string; qty: number; rate: number };

export type SalesOrder = {
  id: string;
  company: CompanyId;
  /** SO number from Logic, e.g. SO-5178. */
  number: string;
  /** Number printed on the paper order form, e.g. 3166. */
  orderNo: string;
  date: string;
  /** Order date in ms, for the "no packing slip for 45 days" alert. */
  at: number;
  customer: string;
  city: string;
  state: string;
  phone: string;
  transport?: string;
  agent?: string;
  /** Note written on the order form, e.g. "With box". */
  remark?: string;
  status: OrderStatus;
  picker?: string;
  lines: OrderLine[];
  /** Quantities on Logic's original packing slip, when it has arrived. */
  originalSlip?: Record<string, number>;
};

type LogicRow = [string, string, string, string, number, number, string, string, string, string];
const rows = logic.items as LogicRow[];

export const stockReport = { source: logic.source, period: logic.period, items: rows.length };

const SLEEVE: Record<string, string> = { 'F/S': 'Full sleeve', 'H/S': 'Half sleeve', 'B/D': 'Button down', 'C/C': 'C/C' };
export const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL'];
const title = (w: string) => w.charAt(0) + w.slice(1).toLowerCase();

export const products: Product[] = rows.map((r) => ({
  id: r[0],
  itemCode: r[0],
  barcode: r[0],
  name: r[1],
  size: r[2],
  godown: r[3],
  mrp: r[5],
  article: [r[6], r[8]].filter(Boolean).join(' '),
  colour: r[7] ? `Shade ${r[7]}` : 'Single shade',
  sleeve: SLEEVE[r[8]] ?? '-',
  category: r[9] ? r[9].split(' ').map(title).join(' ') : 'Shirts',
  gender: 'Mens',
  company: companyOfArticle(r[6] || r[1]),
}));

/** Demo split between the two companies, stable for each article. */
function companyOfArticle(article: string): CompanyId {
  let h = 0;
  for (const ch of article) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h) % 3 === 0 ? 'MAX' : 'AEROMEN';
}
/** Sizes a party can order although Logic has no stock row for them. Demo only, always 0 in stock. */
for (const [name, size] of [['PW255 F/S WHITE', 'L'], ['2978 A F/S CHECKS', 'L']]) {
  const sibling = products.find((p) => p.name === name)!;
  const id = `${sibling.id}-${size}`;
  products.push({ ...sibling, id, itemCode: id, barcode: id, size });
}
const productMap = new Map(products.map((p) => [p.id, p]));

/** Closing stock per item, as Logic ERP reports it. */
export const erpQty: Record<string, number> = Object.fromEntries(rows.map((r) => [r[0], r[4]]));
for (const p of products) erpQty[p.id] ??= 0;

export const warehouses: Warehouse[] = [
  { id: 'MAIN', name: 'Main Godown', short: 'Main', racks: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], cols: 10, capacity: 300 },
  { id: 'JD', name: 'Jagdish Dispatch', short: 'Jagdish', racks: ['A', 'B'], cols: 5, capacity: 80 },
  { id: 'DS', name: 'Dead Stock', short: 'Dead', racks: ['A'], cols: 4, capacity: 200 },
];

export const bins: Bin[] = warehouses.flatMap((w) =>
  w.racks.flatMap((rack) =>
    Array.from({ length: w.cols }, (_, i) => {
      const code = `${rack}-${i + 1}`;
      return { id: `${w.id}:${code}`, code, warehouseId: w.id, rack, col: i + 1, capacity: w.capacity };
    }),
  ),
);
const binMap = new Map(bins.map((b) => [b.id, b]));

// Deterministic pseudo-random so the demo looks the same on every launch.
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulated putaway of the real Logic quantities: fill Main godown bins in order (an article's
 * shades and sizes stay together), send dead-ish articles to Dead Stock, a few fast movers to
 * Jagdish Dispatch, scatter some loose pieces (for "free up space") and leave a few pieces
 * unlocated (for "differs from Logic").
 */
function buildStock(): StockRow[] {
  const r = rng(2406);
  const rows: StockRow[] = [];
  const index = new Map<string, StockRow>();
  const add = (binId: string, productId: string, qty: number) => {
    if (qty <= 0) return;
    const key = binId + '|' + productId;
    const ex = index.get(key);
    if (ex) ex.qty += qty;
    else {
      const row = { binId, productId, qty };
      index.set(key, row);
      rows.push(row);
    }
  };
  const usable = bins.filter((b) => b.warehouseId === 'MAIN').filter((_, i) => i % 9 !== 7);
  const jd = bins.filter((b) => b.warehouseId === 'JD');
  const ds = bins.filter((b) => b.warehouseId === 'DS');
  const sorted = [...products].sort(
    (a, b) => a.name.localeCompare(b.name) || SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size),
  );
  let bi = 0;
  let room = Math.floor(usable[0].capacity * (0.5 + r() * 0.45));
  for (const p of sorted) {
    let left = erpQty[p.id];
    if (left <= 0) continue;
    if (left > 3 && r() < 0.03) left -= 1 + Math.floor(r() * 2); // not found on any rack yet
    if (left >= 2 && r() < 0.06) {
      const loose = 1 + Math.floor(r() * Math.min(2, left - 1));
      add(usable[Math.floor(r() * usable.length)].id, p.id, loose);
      left -= loose;
    }
    if (left >= 10 && r() < 0.08) {
      const toJd = Math.min(left - 2, 6 + Math.floor(r() * 12));
      add(jd[Math.floor(r() * jd.length)].id, p.id, toJd);
      left -= toJd;
    }
    if (p.mrp === 0 && left <= 2 && r() < 0.15) {
      add(ds[Math.floor(r() * ds.length)].id, p.id, left);
      continue;
    }
    while (left > 0) {
      const put = Math.min(left, room);
      add(usable[bi].id, p.id, put);
      left -= put;
      room -= put;
      if (room <= 0 && bi < usable.length - 1) {
        bi++;
        room = Math.floor(usable[bi].capacity * (0.5 + r() * 0.45));
      } else if (room <= 0) room = left;
    }
  }
  return rows;
}

export const initialStock = buildStock();

/** Demo dates move with today, so "30 hours ago" always makes sense. */
export const dateText = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const daysAgo = (n: number) => dateText(Date.now() - n * 24 * 3600e3);

const byName = new Map(products.map((p) => [`${p.name}|${p.size}`, p.id]));
/** Order lines of one article: item name, rate, pieces per size. */
const art = (name: string, rate: number, sizes: Record<string, number>): OrderLine[] =>
  Object.entries(sizes).map(([size, qty]) => ({ productId: byName.get(`${name}|${size}`)!, qty, rate }));

type PartyRef = Pick<SalesOrder, 'customer' | 'city' | 'state' | 'phone'> & { transport?: string; agent?: string };
const P: Record<string, PartyRef> = {
  ganesh: { customer: 'Shree Ganesh Garments', city: 'Surat', state: 'Gujarat', phone: '+91 98250 •••••', transport: 'VRL Logistics', agent: 'Mahesh' },
  rangoli: { customer: 'Rangoli', city: 'Belpahar', state: 'Odisha', phone: '+91 94370 •••••', agent: 'Direct' },
  royal: { customer: 'Royal Menswear', city: 'Indore', state: 'Madhya Pradesh', phone: '+91 99260 •••••', transport: 'Shree Maruti Courier' },
  kapoor: { customer: 'Kapoor Textiles', city: 'Delhi', state: 'Delhi', phone: '+91 98110 •••••' },
  kv: { customer: 'K Ventures', city: 'Raipur', state: 'Chhattisgarh', phone: '+91 97300 •••••', transport: 'Gati' },
  nfp: { customer: 'New Fashion Point', city: 'Pune', state: 'Maharashtra', phone: '+91 97300 •••••' },
  metro: { customer: 'Metro Mens Hub', city: 'Hyderabad', state: 'Telangana', phone: '+91 90000 •••••', transport: 'TCI Express' },
  krishna: { customer: 'Krishna Collection', city: 'Nagpur', state: 'Maharashtra', phone: '+91 97640 •••••' },
};
const so = (id: string, company: CompanyId, number: string, orderNo: string, ago: number, party: keyof typeof P, lines: OrderLine[][], extra: Partial<SalesOrder> = {}): SalesOrder => ({
  id, company, number, orderNo, date: daysAgo(ago), at: Date.now() - ago * 24 * 3600e3, ...P[party], status: 'new', lines: lines.flat(), ...extra,
});

// Demo sales orders, newest first, on real items. Each pending one shows a packing slip rule.
export const orders: SalesOrder[] = [
  // Second order of the same party: does not fit under 54 with the first.
  so('o6', 'AEROMEN', 'SO-24126', '3178', 2, 'ganesh', [art('P441 B F/S LINING', 735, { M: 6, L: 6, XL: 4, XXL: 2 })]),
  so('o1', 'AEROMEN', 'SO-24117', '3170', 9, 'ganesh', [
    art('S339 B F/S PLAIN', 735, { M: 6, L: 6, XL: 6 }), art('3073 D F/S CHECKS', 735, { M: 6, L: 6, XL: 6 }), art('2024 A F/S CORE', 699, { M: 4, L: 4, XL: 4 }),
  ]),
  // Blocked article (only M and XL), and an article going without L.
  so('o9', 'AEROMEN', 'SO-24121', '3174', 6, 'kv', [
    art('2972 B F/S LINING', 910, { M: 6, L: 6, XL: 6 }), art('P437 B F/S LINING', 875, { M: 6, L: 6, XL: 6 }),
    art('2978 A F/S CHECKS', 690, { S: 2, M: 4, L: 4 }), art('PW255 F/S WHITE', 560, { M: 6, L: 6, XL: 6 }),
    // Bulk order, but only M and XXL are in stock.
    art('2978 B F/S CHECKS', 690, { M: 3, L: 3, XL: 3, XXL: 3 }),
  ]),
  // CORE short by a few: stays pending.
  so('o5', 'MAX', 'SO-5178', '3166', 12, 'rangoli', [
    art('A49 U F/S CORE', 1065, { M: 8, L: 8, XL: 8 }), art('A49 K F/S CORE', 1065, { L: 6, XL: 6, XXL: 6 }), art('2973 B F/S LINING', 1130, { M: 4, L: 4, XL: 4 }),
  ], { remark: 'With box' }),
  // Bills older than 120 days.
  so('o7', 'AEROMEN', 'SO-24119', '3172', 8, 'royal', [art('3133 B F/S CHECKS', 910, { M: 6, L: 6, XL: 6 }), art('2972 A F/S LINING', 910, { M: 6, L: 6, XL: 6 })]),
  // One article ordered as a single piece.
  so('o13', 'MAX', 'SO-5181', '3175', 5, 'kapoor', [
    art('P496 B F/S CHECKS', 1050, { M: 6, L: 6, XL: 6 }), art('2991 A F/S CHECKS', 1050, { M: 6, L: 6, XL: 6 }), art('2964 B F/S CHECKS', 990, { L: 1 }),
  ]),
  // Under 36 pieces.
  so('o8', 'AEROMEN', 'SO-24123', '3176', 4, 'nfp', [art('3035 H B/D CHECKS', 780, { M: 6, L: 6, XL: 6 })]),
  // No packing slip for more than 45 days. The first one ordered no S-M, M-L or L-XL, so it can go as it is.
  so('o29', 'AEROMEN', 'SO-24058', '3094', 52, 'nfp', [art('S339 A F/S PLAIN', 735, { M: 4, XL: 4, XXL: 4 })]),
  // Party on hold.
  so('o10', 'AEROMEN', 'SO-24066', '3101', 48, 'krishna', [art('3074 E F/S LINING', 840, { M: 12, L: 12, XL: 12 })]),

  // Orders that already have a packing slip (see seedSlips).
  so('o24', 'AEROMEN', 'SO-24115', '3169', 10, 'ganesh', [art('P1283 D F/S CORE', 735, { M: 15, L: 15, XL: 15 })]),
  so('o25', 'AEROMEN', 'SO-24114', '3168', 11, 'metro', [art('P1283 N F/S CORE', 735, { M: 14, L: 14, XL: 12 })]),
  so('o20', 'AEROMEN', 'SO-24112', '3165', 12, 'kv', [art('P1283 M F/S CORE', 735, { M: 14, L: 14, XL: 14 })]),
  so('o21', 'MAX', 'SO-5174', '3162', 13, 'kapoor', [art('A49 B F/S CORE', 1065, { M: 12, L: 12, XL: 12 })]),
  so('o22', 'AEROMEN', 'SO-24110', '3160', 14, 'nfp', [art('P684 2 F/S CORE', 560, { M: 14, L: 14, XL: 12 })]),
  so('o23', 'MAX', 'SO-5172', '3159', 14, 'rangoli', [art('A49 A F/S CORE', 1050, { M: 12, L: 12, XL: 12 })]),
  so('o4', 'AEROMEN', 'SO-24109', '3151', 16, 'kv', [art('L312 F/S CORE', 1065, { S: 6, M: 14, L: 14, XL: 14 })]),
  so('o26', 'MAX', 'SO-5165', '3148', 18, 'kapoor', [art('2790 J F/S CORE', 1050, { M: 12, L: 14, XL: 12 })]),
  so('o27', 'AEROMEN', 'SO-24101', '3140', 20, 'ganesh', [art('2024 Q F/S CORE', 699, { M: 14, L: 14, XL: 14 })]),
];
// Logic's own slips, for matching: one short by 2, one correct.
const fromLogic = (id: string, change: number) => {
  const o = orders.find((x) => x.id === id)!;
  o.originalSlip = Object.fromEntries(o.lines.map((l, i) => [l.productId, l.qty - (i ? 0 : change)]));
};
fromLogic('o22', 2);
fromLogic('o4', 0);

export const statusMeta: Record<OrderStatus, { label: string; step: number }> = {
  new: { label: 'New', step: 1 },
  picking: { label: 'Picking', step: 2 },
  packed: { label: 'Packed', step: 3 },
  billed: { label: 'Billed', step: 4 },
};

export const productById = (id: string) => productMap.get(id)!;
export const binById = (id: string) => binMap.get(id);
export const warehouseById = (id: string) => warehouses.find((w) => w.id === id)!;
export const productName = (p: Product) => `${p.name} · ${p.size}`;

/** Accepts "A-1", "MAIN:A-1", "RACK:MAIN:A-1" (or the older "BIN:MAIN:A-1") or "jd/a-1". */
export function resolveBin(input: string, defaultWh = 'MAIN'): Bin | undefined {
  const s = input.trim().toUpperCase().replace(/^(BIN|RACK):/, '').replace('/', ':');
  if (s.includes(':')) return binById(s);
  return binById(`${defaultWh}:${s}`);
}

export function findProduct(code: string): Product | undefined {
  return productMap.get(code.trim());
}
