// Documents around dispatch, for the UI phase: parties, packing slips (made by our app), sale bills
// (made in Logic), stock taken out without an order, and Logic's dead stock report.

import type { CompanyId } from '@/lib/company';

import { erpQty, orders, productById, products, SIZE_ORDER, type OrderLine } from './mock';

export type Party = { id: string; name: string; city: string; state: string; phone: string; gstin?: string; companies: CompanyId[] };

export const parties: Party[] = [
  { id: 'p1', name: 'Rangoli', city: 'Belpahar', state: 'Odisha', phone: '+91 94370 •••••', companies: ['MAX', 'AEROMEN'] },
  { id: 'p2', name: 'K Ventures', city: 'Raipur', state: 'Chhattisgarh', phone: '+91 97300 •••••', gstin: '22AAKFK••••1Z5', companies: ['AEROMEN'] },
  { id: 'p3', name: 'Shree Ganesh Garments', city: 'Surat', state: 'Gujarat', phone: '+91 98250 •••••', gstin: '24ABCPS••••1Z2', companies: ['AEROMEN'] },
  { id: 'p4', name: 'Royal Menswear', city: 'Indore', state: 'Madhya Pradesh', phone: '+91 99260 •••••', companies: ['AEROMEN', 'MAX'] },
  { id: 'p5', name: 'Kapoor Textiles', city: 'Delhi', state: 'Delhi', phone: '+91 98110 •••••', gstin: '07AAGFK••••1Z9', companies: ['MAX'] },
  { id: 'p6', name: 'New Fashion Point', city: 'Pune', state: 'Maharashtra', phone: '+91 97300 •••••', companies: ['AEROMEN'] },
];

// ---------- packing slips ----------

export type SlipStatus = 'assigned' | 'picking' | 'packed' | 'billed';

export const slipStatusMeta: Record<SlipStatus, { label: string; step: number }> = {
  assigned: { label: 'Given to picker', step: 1 },
  picking: { label: 'Picking', step: 2 },
  packed: { label: 'Packed', step: 3 },
  billed: { label: 'Bill made', step: 4 },
};

export type SlipLine = { productId: string; qty: number; wsp: number; mrp: number };

/** Our packing slip: Logic's packing list format plus who it was given to and who packed it. */
export type PackingSlip = {
  id: string;
  company: CompanyId;
  number: string;
  date: string;
  orderId: string;
  party: string;
  city: string;
  state: string;
  transport?: string;
  remark?: string;
  status: SlipStatus;
  /** Person the slip was given to, to pick the pieces. */
  assignedTo: string;
  assignedBy: string;
  packedBy?: string;
  cartons?: number;
  invoiceNo?: string;
  lines: SlipLine[];
};

const mrpOf = (productId: string, wsp: number) => {
  const m = productById(productId).mrp;
  return m > 0 ? m : Math.round((wsp * 1.65) / 5) * 5;
};
export const slipLines = (lines: OrderLine[]): SlipLine[] =>
  lines.map((l) => ({ productId: l.productId, qty: l.qty, wsp: l.rate, mrp: mrpOf(l.productId, l.rate) }));

const ord = (id: string) => orders.find((o) => o.id === id)!;
const slipFrom = (id: string, number: string, orderId: string, extra: Partial<PackingSlip> & Pick<PackingSlip, 'status' | 'assignedTo' | 'date'>): PackingSlip => {
  const o = ord(orderId);
  return {
    id, number, orderId, company: o.company, party: o.customer, city: o.city, state: o.state, transport: o.transport, remark: o.remark,
    assignedBy: 'Suresh', lines: slipLines(o.lines), ...extra,
  };
};

export const seedSlips: PackingSlip[] = [
  slipFrom('s1', 'PS18822', 'o2', { status: 'picking', assignedTo: 'Ravi', date: '13 Dec 2026' }),
  slipFrom('s2', 'PS18819', 'o3', { status: 'packed', assignedTo: 'Suresh', packedBy: 'Suresh', cartons: 2, date: '12 Dec 2026' }),
  slipFrom('s3', 'PS18817', 'o4', { status: 'billed', assignedTo: 'Imran', packedBy: 'Imran', cartons: 3, invoiceNo: 'AC/26-27/1043', date: '11 Dec 2026' }),
];

export const slipPcs = (s: { lines: { qty: number }[] }) => s.lines.reduce((a, l) => a + l.qty, 0);
export const slipValue = (s: PackingSlip) => s.lines.reduce((a, l) => a + l.qty * l.wsp, 0);

/**
 * Lines as on the paper slip: one row per item (article, shade, type), one column per size.
 */
export function sizeGrid(lines: { productId: string; qty: number; wsp?: number; mrp?: number }[]) {
  const sizes = SIZE_ORDER.filter((s) => lines.some((l) => productById(l.productId).size === s));
  const rows = new Map<string, { item: string; qty: Record<string, number>; total: number; wsp?: number; mrp?: number }>();
  for (const l of lines) {
    const p = productById(l.productId);
    const r = rows.get(p.name) ?? { item: p.name, qty: {}, total: 0, wsp: l.wsp, mrp: l.mrp };
    r.qty[p.size] = (r.qty[p.size] ?? 0) + l.qty;
    r.total += l.qty;
    rows.set(p.name, r);
  }
  const list = [...rows.values()];
  const colTotal = Object.fromEntries(sizes.map((s) => [s, list.reduce((a, r) => a + (r.qty[s] ?? 0), 0)]));
  return { sizes, rows: list, colTotal, total: list.reduce((a, r) => a + r.total, 0) };
}

// ---------- sale bills (made in Logic, read by the app) ----------

export type SaleBill = {
  id: string;
  company: CompanyId;
  number: string;
  date: string;
  party: string;
  city: string;
  /** Packing slip the bill was made from. Empty for a bill made for stock taken out without an order. */
  slipNo?: string;
  directOutNo?: string;
  pcs: number;
  amount: number;
  sent: { whatsapp: boolean; email: boolean };
};

const withGst = (n: number) => Math.round(n * 1.05);
export const bills: SaleBill[] = [
  { id: 'b1', company: 'AEROMEN', number: 'AC/26-27/1043', date: '11 Dec 2026', party: 'K Ventures', city: 'Raipur', slipNo: 'PS18817', pcs: slipPcs(seedSlips[2]), amount: withGst(slipValue(seedSlips[2])), sent: { whatsapp: true, email: true } },
  { id: 'b2', company: 'MAX', number: 'MC/26-27/0388', date: '10 Dec 2026', party: 'Rangoli', city: 'Belpahar', slipNo: 'PS18809', pcs: 42, amount: 48_930, sent: { whatsapp: true, email: false } },
  { id: 'b3', company: 'AEROMEN', number: 'AC/26-27/1039', date: '09 Dec 2026', party: 'New Fashion Point', city: 'Pune', slipNo: 'PS18805', pcs: 20, amount: 23_415, sent: { whatsapp: true, email: true } },
  { id: 'b4', company: 'MAX', number: 'MC/26-27/0381', date: '08 Dec 2026', party: 'Kapoor Textiles', city: 'Delhi', slipNo: 'PS18799', pcs: 36, amount: 39_690, sent: { whatsapp: false, email: true } },
];

// ---------- stock out without a sale order ----------

export type OutReason = 'counter' | 'sample' | 'other';
export const outReasons: { id: OutReason; label: string; hint: string }[] = [
  { id: 'counter', label: 'Customer took it', hint: 'Bill will be made later' },
  { id: 'sample', label: 'Sample', hint: 'Given as a sample' },
  { id: 'other', label: 'Other', hint: 'Write a note' },
];

/**
 * Pieces taken off a rack with no sale order, e.g. a customer at the godown takes 2–3 shirts.
 * Stock leaves the rack at once; the entry stays "Bill pending" until the office makes the bill in Logic
 * and the sync finds it (or someone types the bill number).
 */
export type DirectOut = {
  id: string;
  number: string;
  company: CompanyId;
  at: number;
  party: string;
  reason: OutReason;
  note?: string;
  by: string;
  items: { productId: string; binId: string; qty: number }[];
  billNo?: string;
};

// ---------- dead stock (Logic report) ----------

export type DeadRow = { productId: string; qty: number; days: number; lastSold: string };

/** Demo of Logic's "no movement since" report: items with stock and the days since they last moved. */
export const deadStock: DeadRow[] = products
  .filter((p) => erpQty[p.id] > 0)
  .map((p, i) => {
    let h = 7;
    for (const ch of p.id) h = (h * 33 + ch.charCodeAt(0)) % 9973;
    const days = (h % 260) + (i % 7);
    const d = new Date(2026, 11, 19 - days);
    return { productId: p.id, qty: erpQty[p.id], days, lastSold: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) };
  })
  .filter((r) => r.days >= 30)
  .sort((a, b) => b.days - a.days);
