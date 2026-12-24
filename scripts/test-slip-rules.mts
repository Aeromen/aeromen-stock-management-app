// Checks the packing slip rules. Run: node scripts/test-slip-rules.mts
import assert from 'node:assert/strict';

import { AUTO_LIMITS, planSlip, SLIP_MAX, type Want } from '../src/lib/slip-rules.ts';

const want = (name: string, sizes: Record<string, number>, orderId = 'o1'): Want[] =>
  Object.entries(sizes).map(([size, qty]) => ({ orderId, productId: `${name}|${size}`, name, size, qty }));
const plan = (wants: Want[], stock: Record<string, number>, limits = AUTO_LIMITS) => planSlip(wants, (id) => stock[id] ?? 0, limits);
const have = (name: string, sizes: Record<string, number>) => Object.fromEntries(Object.entries(sizes).map(([s, q]) => [`${name}|${s}`, q]));
const one = (ordered: Record<string, number>, stock: Record<string, number>, name = 'X') => plan(want(name, ordered), have(name, stock)).articles[0]!;

// Pair rule: every example on the client's page 1, and the user's own L-M-XL example.
for (const go of [{ S: 1, M: 1 }, { M: 1, L: 1 }, { L: 1, XL: 1 }, { S: 1, M: 1, XL: 1, XXL: 1 }, { S: 1, M: 1, '5XL': 1 }, { M: 1, L: 1, '5XL': 1 }, { M: 1, L: 1, XXL: 1, '4XL': 1 }])
  assert.notEqual(one({ S: 2, M: 2, L: 2, XL: 2, XXL: 2, '4XL': 2, '5XL': 2 }, go).state, 'blocked', JSON.stringify(go));
for (const no of [{ M: 6, XL: 6 }, { S: 6, L: 6 }, { XL: 6, XXL: 6 }, { S: 6, XXL: 6 }, { M: 6 }])
  assert.equal(one({ S: 6, M: 6, L: 6, XL: 6, XXL: 6 }, no).state, 'blocked', JSON.stringify(no));
assert.equal(one({ L: 6, M: 6, XL: 6 }, { M: 6, XL: 6 }).state, 'blocked');
assert.notEqual(one({ L: 6, M: 6, XL: 6 }, { M: 6, L: 6, XL: 6 }).state, 'blocked');

// Single piece only when one was ordered. Everything in stock goes even without a pair.
assert.notEqual(one({ L: 1 }, { L: 5 }).state, 'blocked');
assert.equal(one({ L: 6, XL: 6 }, { L: 1 }).state, 'blocked');
assert.notEqual(one({ XL: 40 }, { XL: 40 }).state, 'blocked');

// No pair ordered (M, XL, XXL): goes when every ordered size is there, even with a few pieces less.
assert.notEqual(one({ M: 6, XL: 6, XXL: 6 }, { M: 6, XL: 6, XXL: 6 }).state, 'blocked');
assert.notEqual(one({ M: 6, XL: 6, XXL: 6 }, { M: 6, XL: 5, XXL: 6 }).state, 'blocked');
assert.equal(one({ M: 6, XL: 6, XXL: 6 }, { M: 6, XXL: 6 }).state, 'blocked');
// Bulk order with only S and XXL in stock does not go.
assert.equal(one({ S: 6, M: 6, L: 6, XL: 6, XXL: 6, '3XL': 6 }, { S: 6, XXL: 6 }).state, 'blocked');

// L missing asks for confirmation; the missing pieces are cancelled, CORE stays pending.
let p = plan(want('X', { S: 20, M: 20, L: 4 }), have('X', { S: 20, M: 20 }));
assert.deepEqual(p.lMissing, ['X']);
assert.deepEqual(p.cancels, [{ orderId: 'o1', productId: 'X|L', qty: 4 }]);
p = plan(want('X CORE', { S: 20, M: 20, L: 4 }), have('X CORE', { S: 20, M: 20 }));
assert.deepEqual(p.cancels, []);

// 36 to 54.
assert.equal(plan(want('X', { M: 17, L: 18 }), have('X', { M: 99, L: 99 })).check, 'under');
assert.equal(plan(want('X', { M: 18, L: 18 }), have('X', { M: 99, L: 99 })).check, 'ok');
p = plan(want('X', { M: 40, L: 40 }), have('X', { M: 99, L: 99 }));
assert.equal(p.total, SLIP_MAX);
assert.deepEqual(p.cancels, [], 'pieces left out for room are not cancelled');
p = plan([...want('X', { M: 20, L: 20 }), ...want('Y', { M: 10, L: 10 })], { ...have('X', { M: 99, L: 99 }), ...have('Y', { M: 99, L: 99 }) });
assert.deepEqual(p.articles.map((a) => a.state), ['go', 'next']);

// Manual and "Make anyway": any quantity, everything that may go is on one slip.
for (const n of [1, 18, 40]) {
  p = plan(want('X', { M: n, L: n }), have('X', { M: 99, L: 99 }), null);
  assert.equal(p.check, 'ok');
  assert.equal(p.total, 2 * n);
}
assert.equal(plan(want('X', { S: 6, M: 6, L: 6 }), have('X', { S: 6, L: 6 }), null).check, 'empty', 'size rule still applies');

// Two orders of a party: the older order is served first, the later one loses the pieces.
p = plan([...want('X', { M: 20, L: 10 }, 'old'), ...want('X', { M: 20, L: 10 }, 'new')], have('X', { M: 30, L: 20 }));
assert.deepEqual(p.from.filter((f) => f.productId === 'X|M'), [{ orderId: 'old', productId: 'X|M', qty: 20 }, { orderId: 'new', productId: 'X|M', qty: 10 }]);
assert.deepEqual(p.cancels, [{ orderId: 'new', productId: 'X|M', qty: 10 }]);

// Random orders: totals always add up and no rule is broken.
const S = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
for (let i = 0; i < 20000; i++) {
  const r = (n: number) => Math.floor(Math.random() * n);
  const wants: Want[] = [];
  const stock: Record<string, number> = {};
  for (let a = 0; a < 1 + r(5); a++) {
    const name = `A${a}${r(3) ? '' : ' CORE'}`;
    wants.push(...want(name, Object.fromEntries(S.filter(() => r(2)).map((s) => [s, 1 + r(20)]))));
    for (const s of S) stock[`${name}|${s}`] = r(3) ? r(25) : 0;
  }
  const q = plan(wants, stock);
  assert.ok(q.total <= SLIP_MAX);
  assert.equal(q.lines.reduce((x, l) => x + l.qty, 0), q.total);
  assert.equal(q.from.reduce((x, l) => x + l.qty, 0), q.total);
  for (const l of q.lines) assert.ok(l.qty <= stock[l.productId]!);
  for (const c of q.cancels) assert.ok(!/CORE/.test(c.productId));
  for (const a of q.articles.filter((x) => x.state === 'go')) {
    const t = a.take;
    const pair = (t.S && t.M) || (t.M && t.L) || (t.L && t.XL);
    assert.ok(pair || Object.keys(a.wanted).every((s) => t[s]! > 0), JSON.stringify(a));
  }
}
console.log('Slip rules OK');
