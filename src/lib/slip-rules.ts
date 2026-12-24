// The client's packing slip rules, in one place. No app imports, so the same file can run on the server later.
//
// 1. An article goes only when S-M, M-L or L-XL are both in stock. Other sizes go along with the pair.
//    If the party ordered no such pair (e.g. only M, XL, 2XL), the article goes when every ordered size is in stock.
// 2. A single piece goes only when a single piece was ordered.
// 3. L ordered but not in stock: the maker has to confirm once.
// 4. Pieces not in stock are cancelled when the article goes. CORE articles stay pending instead.
// 5. Automatic slips have 36 to 54 pieces, unless the maker chooses "Make anyway". Manual slips have no limit.
// 6. Only the admin approves. Bills older than 120 days are shown to the admin separately.
// 7. Slip not ready in 24 hours, or no sale bill 24 hours after packing: alert.
// 8. Order without a packing slip for 45 days: alert for the admin.

export const SLIP_MIN = 36;
export const SLIP_MAX = 54;
export const OVERDUE_DAYS = 120;
export const NO_SLIP_DAYS = 45;
export const LATE_MS = 24 * 3600e3;
/** Pieces per slip. null = any quantity. */
export type Limits = { min: number; max: number } | null;
export const AUTO_LIMITS: Limits = { min: SLIP_MIN, max: SLIP_MAX };
export const SIZE_PAIRS: [string, string][] = [['S', 'M'], ['M', 'L'], ['L', 'XL']];

export const isCore = (name: string) => /\bCORE\b/i.test(name);

/** One pending order line. Pass them oldest order first. */
export type Want = { orderId: string; productId: string; name: string; size: string; qty: number };
export type OrderPart = { orderId: string; productId: string; qty: number };

/** go = on this slip, blocked = a rule stops it, next = no room on this slip, off = the maker removed it. */
export type ArticleState = 'go' | 'blocked' | 'next' | 'off';

export type ArticlePlan = {
  name: string;
  core: boolean;
  state: ArticleState;
  reason?: string;
  wanted: Record<string, number>;
  /** In stock, up to what was ordered. */
  can: Record<string, number>;
  /** On this slip. */
  take: Record<string, number>;
  pcs: number;
  /** Ordered but not in stock. */
  short: number;
  lMissing: boolean;
};

export type SlipPlan = {
  articles: ArticlePlan[];
  total: number;
  check: 'ok' | 'under' | 'empty';
  lines: { productId: string; qty: number }[];
  from: OrderPart[];
  cancels: OrderPart[];
  lMissing: string[];
};

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
const hasPair = (r: Record<string, number>) => SIZE_PAIRS.some(([a, b]) => (r[a] ?? 0) > 0 && (r[b] ?? 0) > 0);

function judge(wanted: Record<string, number>, can: Record<string, number>): string | undefined {
  const w = sum(wanted);
  const n = sum(can);
  if (n === 0) return 'Not in stock';
  if (n === w) return undefined;
  if (n === 1) return 'Only 1 piece in stock. Single piece not allowed.';
  if (hasPair(can)) return undefined;
  if (!hasPair(wanted)) {
    const missing = Object.keys(wanted).filter((s) => !can[s]);
    return missing.length ? `${missing.join(', ')} not in stock. All ordered sizes are needed.` : undefined;
  }
  const have = Object.keys(can).filter((s) => can[s] > 0).join(', ');
  return `Only ${have} in stock. Needs S-M, M-L or L-XL together.`;
}

/** Takes `room` pieces, one per size in turn, starting with a pair so the pair rule still holds. */
function split(can: Record<string, number>, room: number) {
  const pair = SIZE_PAIRS.find(([a, b]) => can[a] > 0 && can[b] > 0) ?? ([] as string[]);
  const sizes = [...pair, ...Object.keys(can).filter((s) => !pair.includes(s))];
  const take: Record<string, number> = Object.fromEntries(Object.keys(can).map((s) => [s, 0]));
  let left = Math.min(room, sum(can));
  while (left > 0) {
    for (const s of sizes) {
      if (left > 0 && take[s] < can[s]) {
        take[s]++;
        left--;
      }
    }
  }
  return take;
}

export function planSlip(wants: Want[], available: (productId: string) => number, limits: Limits, off: ReadonlySet<string> = new Set()): SlipPlan {
  const groups = new Map<string, Want[]>();
  for (const w of wants) {
    if (w.qty <= 0) continue;
    const g = groups.get(w.name);
    if (g) g.push(w);
    else groups.set(w.name, [w]);
  }

  const productOf = new Map<string, string>(); // "name|size" -> productId
  const articles: ArticlePlan[] = [...groups].map(([name, list]) => {
    const wanted: Record<string, number> = {};
    for (const w of list) {
      wanted[w.size] = (wanted[w.size] ?? 0) + w.qty;
      productOf.set(`${name}|${w.size}`, w.productId);
    }
    const can = Object.fromEntries(Object.keys(wanted).map((s) => [s, Math.min(wanted[s], Math.max(0, available(productOf.get(`${name}|${s}`)!)))]));
    const reason = judge(wanted, can);
    return {
      name, core: isCore(name), wanted, can, take: {}, pcs: 0, reason,
      state: reason ? 'blocked' : off.has(name) ? 'off' : 'next',
      short: sum(wanted) - sum(can),
      lMissing: (wanted.L ?? 0) > 0 && !can.L,
    };
  });

  // Whole articles first. An article is split only when the slip would otherwise stay under the minimum.
  const min = limits?.min ?? 1;
  const max = limits?.max ?? Infinity;
  let total = 0;
  const put = (a: ArticlePlan, take: Record<string, number>) => {
    a.take = take;
    a.pcs = sum(take);
    a.state = 'go';
    total += a.pcs;
  };
  for (const a of articles) if (a.state === 'next' && total + sum(a.can) <= max) put(a, { ...a.can });
  if (total < min) {
    const a = articles.find((x) => x.state === 'next');
    if (a && max - total >= 2) put(a, split(a.can, max - total));
  }

  const lines: SlipPlan['lines'] = [];
  const from: OrderPart[] = [];
  const cancels: OrderPart[] = [];
  for (const a of articles) {
    if (a.state !== 'go') continue;
    for (const size of Object.keys(a.wanted)) {
      const productId = productOf.get(`${a.name}|${size}`)!;
      const rows = groups.get(a.name)!.filter((w) => w.size === size);
      if (a.take[size] > 0) lines.push({ productId, qty: a.take[size] });
      let give = a.take[size];
      const rest = rows.map((w) => {
        const n = Math.min(give, w.qty);
        give -= n;
        if (n > 0) from.push({ orderId: w.orderId, productId, qty: n });
        return { orderId: w.orderId, left: w.qty - n };
      });
      let gone = a.core ? 0 : a.wanted[size] - a.can[size];
      for (const r of rest.reverse()) {
        const n = Math.min(gone, r.left);
        gone -= n;
        if (n > 0) cancels.push({ orderId: r.orderId, productId, qty: n });
      }
    }
  }
  return {
    articles, total, lines, from, cancels,
    check: total === 0 ? 'empty' : total < min ? 'under' : 'ok',
    lMissing: articles.filter((a) => a.state === 'go' && a.lMissing).map((a) => a.name),
  };
}
