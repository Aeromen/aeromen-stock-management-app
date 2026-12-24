// Puts the packing slip rules together with orders, stock, parties and pickers.

import { CATEGORIES, DEFAULT_PICKER_RULE, isOpenSlip, outstanding, slipPcs, type Category, type PackingSlip, type PartyRule, type PickerRule } from '@/data/docs';
import { productById, type OrderStatus, type SalesOrder, type StockRow } from '@/data/mock';
import type { CompanyId } from '@/lib/company';
import { OVERDUE_DAYS, planSlip, type SlipPlan, type Want } from '@/lib/slip-rules';

/** Pieces of each order line that are not on a slip and not cancelled. Key: "orderId|productId". */
export function pendingMap(orders: SalesOrder[], slips: PackingSlip[]) {
  const left = new Map<string, number>();
  for (const o of orders) for (const l of o.lines) left.set(`${o.id}|${l.productId}`, l.qty);
  for (const s of slips) {
    if (s.status === 'rejected') continue;
    for (const f of [...s.from, ...s.cancels]) {
      const k = `${f.orderId}|${f.productId}`;
      left.set(k, Math.max(0, (left.get(k) ?? 0) - f.qty));
    }
  }
  return left;
}

export const pendingPcs = (o: SalesOrder, left: Map<string, number>) => o.lines.reduce((a, l) => a + (left.get(`${o.id}|${l.productId}`) ?? 0), 0);

/** Order status follows its packing slips. */
export function withStatus(orders: SalesOrder[], slips: PackingSlip[]): SalesOrder[] {
  const left = pendingMap(orders, slips);
  return orders.map((o) => {
    const mine = slips.filter((s) => s.status !== 'rejected' && s.from.some((f) => f.orderId === o.id));
    let status: OrderStatus = 'new';
    if (mine.some(isOpenSlip)) status = 'picking';
    else if (mine.length && pendingPcs(o, left) === 0) status = mine.every((s) => s.status === 'billed') ? 'billed' : 'packed';
    return { ...o, status, picker: mine[0]?.assignedTo };
  });
}

/** Pieces on racks that are not already promised to an open slip. */
export function freeStock(stock: StockRow[], slips: PackingSlip[]) {
  const free = new Map<string, number>();
  for (const s of stock) free.set(s.productId, (free.get(s.productId) ?? 0) + s.qty);
  for (const s of slips) if (isOpenSlip(s)) for (const l of s.lines) free.set(l.productId, (free.get(l.productId) ?? 0) - l.qty);
  return free;
}

/** Pending lines of these orders, oldest order first (Logic sends newest first). */
export function wantsOf(orders: SalesOrder[], left: Map<string, number>): Want[] {
  return [...orders].reverse().flatMap((o) =>
    o.lines.map((l) => {
      const p = productById(l.productId);
      return { orderId: o.id, productId: l.productId, name: p.name, size: p.size, qty: left.get(`${o.id}|${l.productId}`) ?? 0 };
    }),
  );
}

/** Pieces a picker has in hand: slips not ready yet. */
export const pickerLoad = (slips: PackingSlip[], name: string) => slips.filter((s) => s.assignedTo === name && isOpenSlip(s)).reduce((a, s) => a + slipPcs(s), 0);

export type Draft = { key: string; party: string; company: CompanyId; category: Category; plan: SlipPlan; picker?: string; dueDays: number; dueAmount: number };
export type Skipped = { key: string; party: string; company: CompanyId; category: Category; reason: string };

type AutoInput = {
  orders: SalesOrder[];
  slips: PackingSlip[];
  stock: StockRow[];
  partyRules: Record<string, PartyRule>;
  pickerRules: Record<string, PickerRule>;
  pickers: string[];
  categories: Category[];
  inView: (c: CompanyId) => boolean;
};

/** Automatic slips: A parties first, then B, then C; inside a category the oldest order first. */
export function planAuto({ orders, slips, stock, partyRules, pickerRules, pickers, categories, inView }: AutoInput) {
  const left = pendingMap(orders, slips);
  const free = freeStock(stock, slips);
  const load = new Map(pickers.map((p) => [p, pickerLoad(slips, p)]));
  const groups = new Map<string, SalesOrder[]>();
  for (const o of [...orders].reverse()) {
    if (!inView(o.company) || pendingPcs(o, left) === 0) continue;
    const k = `${o.customer}|${o.company}`;
    groups.set(k, [o, ...(groups.get(k) ?? [])]);
  }
  const drafts: Draft[] = [];
  const skipped: Skipped[] = [];
  for (const category of CATEGORIES.filter((x) => categories.includes(x))) {
    for (const [key, list] of groups) {
      const { customer: party, company } = list[0]!;
      const rule = partyRules[party] ?? { category: 'C', hold: false };
      if (rule.category !== category) continue;
      const skip = (reason: string) => skipped.push({ key, party, company, category, reason });
      if (rule.hold) {
        skip('Party is on hold');
        continue;
      }
      const plan = planSlip(wantsOf(list, left), (id) => free.get(id) ?? 0);
      if (plan.check !== 'ok') {
        skip(plan.check === 'empty' ? 'Nothing can go as per size and stock rules' : `Only ${plan.total} pcs can go. Minimum is 36.`);
        continue;
      }
      for (const l of plan.lines) free.set(l.productId, (free.get(l.productId) ?? 0) - l.qty);
      const picker = pickers
        .filter((p) => {
          const r = pickerRules[p] ?? DEFAULT_PICKER_RULE;
          return r.categories.includes(category) && load.get(p)! + plan.total <= r.limit;
        })
        .sort((a, b) => load.get(a)! - load.get(b)!)[0];
      if (picker) load.set(picker, load.get(picker)! + plan.total);
      const due = outstanding(party, company);
      drafts.push({ key, party, company, category, plan, picker, dueDays: due.days, dueAmount: due.amount });
    }
  }
  return { drafts, skipped };
}

export const isOverdue = (party: string, company: CompanyId) => outstanding(party, company).days > OVERDUE_DAYS;
