// Documents around dispatch, for the UI phase: parties, packing slips (made by our app), sale bills
// (made in Logic), stock taken out without an order, and Logic's dead stock report.

import type { CompanyId } from '@/lib/company';
import type { OrderPart } from '@/lib/slip-rules';

import { dateText, erpQty, orders, productById, products, SIZE_ORDER } from './mock';

export type Party = { id: string; name: string; city: string; state: string; phone: string; gstin?: string; companies: CompanyId[] };

export const parties: Party[] = [
  { id: 'p1', name: 'Rangoli', city: 'Belpahar', state: 'Odisha', phone: '+91 94370 •••••', companies: ['MAX', 'AEROMEN'] },
  { id: 'p2', name: 'K Ventures', city: 'Raipur', state: 'Chhattisgarh', phone: '+91 97300 •••••', gstin: '22AAKFK••••1Z5', companies: ['AEROMEN'] },
  { id: 'p3', name: 'Shree Ganesh Garments', city: 'Surat', state: 'Gujarat', phone: '+91 98250 •••••', gstin: '24ABCPS••••1Z2', companies: ['AEROMEN'] },
  { id: 'p4', name: 'Royal Menswear', city: 'Indore', state: 'Madhya Pradesh', phone: '+91 99260 •••••', companies: ['AEROMEN', 'MAX'] },
  { id: 'p5', name: 'Kapoor Textiles', city: 'Delhi', state: 'Delhi', phone: '+91 98110 •••••', gstin: '07AAGFK••••1Z9', companies: ['MAX'] },
  { id: 'p6', name: 'New Fashion Point', city: 'Pune', state: 'Maharashtra', phone: '+91 97300 •••••', companies: ['AEROMEN'] },
  { id: 'p7', name: 'Metro Mens Hub', city: 'Hyderabad', state: 'Telangana', phone: '+91 90000 •••••', companies: ['AEROMEN'] },
  { id: 'p8', name: 'Krishna Collection', city: 'Nagpur', state: 'Maharashtra', phone: '+91 97640 •••••', companies: ['AEROMEN'] },
];

/** A parties get slips first, then B, then C. Set by the manager or admin. */
export type Category = 'A' | 'B' | 'C';
export const CATEGORIES: Category[] = ['A', 'B', 'C'];
/** hold = no packing slips for this party until it is released. */
export type PartyRule = { category: Category; hold: boolean };
export const seedPartyRules: Record<string, PartyRule> = {
  Rangoli: { category: 'A', hold: false },
  'K Ventures': { category: 'A', hold: false },
  'Shree Ganesh Garments': { category: 'A', hold: false },
  'Royal Menswear': { category: 'B', hold: false },
  'Kapoor Textiles': { category: 'B', hold: false },
  'Metro Mens Hub': { category: 'B', hold: false },
  'New Fashion Point': { category: 'C', hold: false },
  'Krishna Collection': { category: 'C', hold: true },
};

/** Which party categories a picker works on, and the most pieces the picker can have in hand. */
export type PickerRule = { categories: Category[]; limit: number };
export const DEFAULT_PICKER_RULE: PickerRule = { categories: ['A', 'B', 'C'], limit: 108 };
export const seedPickerRules: Record<string, PickerRule> = {
  Ravi: { categories: ['A'], limit: 180 },
  Karan: { categories: ['A', 'B'], limit: 108 },
  Salim: { categories: ['B', 'C'], limit: 126 },
};

// ---------- outstanding (from Logic) ----------

export type DueBill = { party: string; company: CompanyId; bill: string; days: number; amount: number };
/** Unpaid bills with their age in days. Demo until Logic sends the outstanding report. */
export const dueBills: DueBill[] = [
  { party: 'Royal Menswear', company: 'AEROMEN', bill: 'AC/26-27/0561', days: 143, amount: 84_200 },
  { party: 'Royal Menswear', company: 'AEROMEN', bill: 'AC/26-27/0702', days: 96, amount: 41_350 },
  { party: 'Metro Mens Hub', company: 'AEROMEN', bill: 'AC/26-27/0598', days: 128, amount: 1_12_700 },
  { party: 'Shree Ganesh Garments', company: 'AEROMEN', bill: 'AC/26-27/0844', days: 62, amount: 58_900 },
  { party: 'Rangoli', company: 'MAX', bill: 'MC/26-27/0388', days: 45, amount: 48_930 },
  { party: 'K Ventures', company: 'AEROMEN', bill: 'AC/26-27/1012', days: 20, amount: 36_400 },
  { party: 'Kapoor Textiles', company: 'MAX', bill: 'MC/26-27/0381', days: 16, amount: 39_690 },
];

/** What a party owes one company, and the age of its oldest unpaid bill. */
export function outstanding(party: string, company: CompanyId) {
  const list = dueBills.filter((d) => d.party === party && d.company === company).sort((a, b) => b.days - a.days);
  return { bills: list, amount: list.reduce((a, d) => a + d.amount, 0), days: list[0]?.days ?? 0 };
}

// ---------- packing slips ----------

export type SlipStatus = 'approval' | 'rejected' | 'assigned' | 'picking' | 'packed' | 'billed';

export const slipStatusMeta: Record<SlipStatus, { label: string; step: number }> = {
  approval: { label: 'Waiting for approval', step: 0 },
  rejected: { label: 'Not approved', step: 0 },
  assigned: { label: 'Given to picker', step: 1 },
  picking: { label: 'Picking', step: 2 },
  packed: { label: 'Ready', step: 3 },
  billed: { label: 'Bill made', step: 4 },
};

export type SlipLine = { productId: string; qty: number; wsp: number; mrp: number };

/** Our packing slip: Logic's packing list format plus who it was given to and who packed it. */
export type PackingSlip = {
  id: string;
  company: CompanyId;
  number: string;
  date: string;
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
  /** Which order each piece is for. One slip can cover several orders of a party. */
  from: OrderPart[];
  /** Ordered pieces cancelled by this slip because they were not in stock (never CORE). */
  cancels: OrderPart[];
  /** Pieces picked so far, per item. */
  picked: Record<string, number>;
  /** Pieces the slip was made for, kept when it was packed with fewer. */
  asked?: number;
  /** Made by the automatic option. */
  auto?: boolean;
  /** Times in ms. The 24-hour checks count from confirmedAt and packedAt. */
  confirmedAt: number;
  decidedAt?: number;
  decidedBy?: string;
  rejectReason?: string;
  packedAt?: number;
};

const mrpOf = (productId: string, wsp: number) => {
  const m = productById(productId).mrp;
  return m > 0 ? m : Math.round((wsp * 1.65) / 5) * 5;
};
const rates = new Map(orders.flatMap((o) => o.lines.map((l) => [`${o.id}|${l.productId}`, l.rate] as const)));
/** Adds the order's rates to the planned pieces. */
export const slipLines = (lines: { productId: string; qty: number }[], from: OrderPart[]): SlipLine[] =>
  lines.map((l) => {
    const wsp = rates.get(`${from.find((f) => f.productId === l.productId)?.orderId}|${l.productId}`) ?? 0;
    return { ...l, wsp, mrp: mrpOf(l.productId, wsp) };
  });

const HOUR = 3600e3;
const seedNow = Date.now();
/** Demo slip for a whole order. `ago` = hours since the maker confirmed it, `share` = part already picked. */
const slipFrom = (id: string, number: string, orderId: string, ago: number, share: number, extra: Partial<PackingSlip> & Pick<PackingSlip, 'status' | 'assignedTo'>): PackingSlip => {
  const o = orders.find((x) => x.id === orderId)!;
  const from = o.lines.map((l) => ({ orderId, productId: l.productId, qty: l.qty }));
  const at = seedNow - ago * HOUR;
  return {
    id, number, company: o.company, party: o.customer, city: o.city, state: o.state, transport: o.transport, remark: o.remark,
    assignedBy: 'Neha', date: dateText(at), confirmedAt: at, lines: slipLines(o.lines, from), from, cancels: [],
    picked: Object.fromEntries(o.lines.map((l) => [l.productId, Math.floor(l.qty * share)])),
    ...(extra.status === 'approval' ? {} : { decidedBy: 'Vikram', decidedAt: at + HOUR / 2 }),
    ...extra,
  };
};

export const seedSlips: PackingSlip[] = [
  slipFrom('s1', 'PS18829', 'o24', 1, 0, { status: 'approval', assignedTo: 'Ravi' }),
  slipFrom('s2', 'PS18828', 'o25', 2, 0, { status: 'approval', assignedTo: 'Salim' }),
  slipFrom('s3', 'PS18827', 'o20', 5, 0.5, { status: 'picking', assignedTo: 'Ravi' }),
  // Not ready after 24 hours.
  slipFrom('s4', 'PS18824', 'o21', 30, 0, { status: 'assigned', assignedTo: 'Karan' }),
  slipFrom('s5', 'PS18823', 'o23', 20, 1, { status: 'packed', assignedTo: 'Karan', packedBy: 'Karan', cartons: 2, packedAt: seedNow - 3 * HOUR }),
  // Ready, but no sale bill after 24 hours.
  slipFrom('s6', 'PS18822', 'o22', 50, 1, { status: 'packed', assignedTo: 'Salim', packedBy: 'Salim', cartons: 2, packedAt: seedNow - 31 * HOUR }),
  slipFrom('s7', 'PS18817', 'o4', 80, 1, { status: 'billed', assignedTo: 'Ravi', packedBy: 'Ravi', cartons: 3, packedAt: seedNow - 74 * HOUR, invoiceNo: 'AC/26-27/1043' }),
  slipFrom('s8', 'PS18812', 'o26', 130, 1, { status: 'billed', assignedTo: 'Karan', packedBy: 'Karan', cartons: 2, packedAt: seedNow - 124 * HOUR, invoiceNo: 'MC/26-27/0391' }),
  slipFrom('s9', 'PS18806', 'o27', 260, 1, { status: 'billed', assignedTo: 'Ravi', packedBy: 'Ravi', cartons: 2, packedAt: seedNow - 252 * HOUR, invoiceNo: 'AC/26-27/1031' }),
];

/** Slips that still hold stock on the racks. */
export const isOpenSlip = (s: PackingSlip) => s.status === 'approval' || s.status === 'assigned' || s.status === 'picking';
export const slipOrderIds = (s: PackingSlip) => [...new Set(s.from.map((f) => f.orderId))];
export const pickedPcs = (s: PackingSlip) => Object.values(s.picked).reduce((a, b) => a + b, 0);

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
export const billOf = (s: PackingSlip, number: string, sent: SaleBill['sent']): SaleBill => ({
  id: `b-${s.id}`, company: s.company, number, date: dateText(s.packedAt ?? s.confirmedAt), party: s.party, city: s.city,
  slipNo: s.number, pcs: slipPcs(s), amount: withGst(slipValue(s)), sent,
});
export const seedBills: SaleBill[] = [
  ...seedSlips.filter((s) => s.invoiceNo).map((s) => billOf(s, s.invoiceNo!, { whatsapp: true, email: s.company === 'AEROMEN' })),
  { id: 'b2', company: 'MAX', number: 'MC/26-27/0388', date: dateText(seedNow - 45 * 24 * HOUR), party: 'Rangoli', city: 'Belpahar', slipNo: 'PS18709', pcs: 42, amount: 48_930, sent: { whatsapp: true, email: false } },
  { id: 'b4', company: 'MAX', number: 'MC/26-27/0381', date: dateText(seedNow - 16 * 24 * HOUR), party: 'Kapoor Textiles', city: 'Delhi', slipNo: 'PS18799', pcs: 36, amount: 39_690, sent: { whatsapp: false, email: true } },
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
