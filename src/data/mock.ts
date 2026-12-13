// Demo data for the UI phase. Replaced by the API / database later.
// Products and Logic quantities are real: they come from the Logic ERP export in src/data/logic-stock.json
// (made by scripts/import-logic-stock.py). Rack locations do not exist yet, so they are simulated here.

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
};

export type Warehouse = { id: string; name: string; short: string; racks: string[]; cols: number; capacity: number };

export type Bin = { id: string; code: string; warehouseId: string; rack: string; col: number; capacity: number };

export type StockRow = { binId: string; productId: string; qty: number };

export type OrderStatus = 'new' | 'picking' | 'packed' | 'billed';

export type OrderLine = { productId: string; qty: number; rate: number };

export type SalesOrder = {
  id: string;
  number: string;
  date: string;
  customer: string;
  city: string;
  phone: string;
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
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL'];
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
}));
const productMap = new Map(products.map((p) => [p.id, p]));

/** Closing stock per item, as Logic ERP reports it. */
export const erpQty: Record<string, number> = Object.fromEntries(rows.map((r) => [r[0], r[4]]));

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

export const pickers = ['Ravi', 'Suresh', 'Imran', 'Deepak', 'Jagdish'];

// Demo sales orders, built from items that really have stock.
const plenty = products.filter((p) => erpQty[p.id] >= 12).sort((a, b) => erpQty[b.id] - erpQty[a.id]);
const pid = (i: number) => plenty[i % plenty.length].id;
const line = (i: number, qty: number, rate: number): OrderLine => ({ productId: pid(i), qty, rate });

export const orders: SalesOrder[] = [
  {
    id: 'o1', number: 'SO-24117', date: '10 Dec, 10:20', customer: 'Shree Ganesh Garments', city: 'Surat', phone: '+91 98250 •••••', status: 'new',
    lines: [line(0, 24, 735), line(3, 12, 735), line(7, 18, 699)],
  },
  {
    id: 'o2', number: 'SO-24118', date: '10 Dec, 09:05', customer: 'Royal Menswear', city: 'Indore', phone: '+91 99260 •••••', status: 'picking', picker: 'Ravi',
    lines: [line(11, 10, 910), line(14, 10, 910), line(18, 6, 560)],
  },
  {
    id: 'o3', number: 'SO-24112', date: '09 Dec, 17:40', customer: 'Kapoor Textiles', city: 'Delhi', phone: '+91 98110 •••••', status: 'packed', picker: 'Suresh',
    lines: [line(22, 10, 1050), line(25, 10, 1050)],
    originalSlip: { [pid(22)]: 10, [pid(25)]: 8 },
  },
  {
    id: 'o4', number: 'SO-24109', date: '09 Dec, 12:15', customer: 'New Fashion Point', city: 'Pune', phone: '+91 97300 •••••', status: 'billed', picker: 'Imran',
    lines: [line(30, 6, 735), line(33, 6, 735), line(36, 8, 840)],
    originalSlip: { [pid(30)]: 6, [pid(33)]: 6, [pid(36)]: 8 },
  },
];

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
