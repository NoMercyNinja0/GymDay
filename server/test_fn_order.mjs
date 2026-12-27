// The Edge Function: a meal photo that is an order, and the numbers of what was ordered at one place.
// Run: node --experimental-strip-types --no-warnings test_fn_order.mjs
import assert from 'node:assert/strict';
import { handler, tidyPlace, tidyPlaceAsk, tidyOrd, ORDER_NOTE } from './functions/gd-meal-photo/index.ts';
const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const env = k => ({ SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'key', GD_AI_PROVIDER: 'claude' })[k];
const run = async (body, answer) => {
  const asked = [], f = async (url, init = {}) => {
    const u = String(url); if (u.endsWith('/auth/v1/user')) return res(200, { id: 'user-1' }); if (/\/rpc\//.test(u)) return res(200, 1);
    asked.push(JSON.parse(init.body)); return res(200, { content: [{ type: 'text', text: JSON.stringify(answer) }], stop_reason: 'end_turn', usage: {} });
  };
  const r = await handler(new Request('https://proj.supabase.co/functions/v1/gd-meal-photo', { method: 'POST', headers: { authorization: 'Bearer t', apikey: 'k' }, body: JSON.stringify(body) }), env, f); return { status: r.status, body: await r.json(), asked };
};
const image = 'A'.repeat(400), read = { items: [{ name: 'Burger', n: 2, unit: 'serving', each: 180, per: { kcal: 250, protein: 10, carbs: 25, fat: 12 }, src: 'out', proc: 'B', sure: 1 }], questions: [], order: { place: 'Example Burgers', area: 'Adyar', app: 'Swiggy' }, note: '' };
let r = await run({ kind: 'read', image, ord: 1 }, read); assert.deepEqual(r.body.read.order, { place: 'Example Burgers', area: 'Adyar', app: 'Swiggy' }); assert.equal(r.asked.length, 1); assert.ok(JSON.stringify(r.asked[0]).includes(JSON.stringify(ORDER_NOTE).slice(1, 60)));
r = await run({ kind: 'read', image }, read); assert.ok(!('order' in r.body.read), 'an app that does not ask is not told');
assert.deepEqual(tidyOrd({ place: 'Cafe 98765 43210 a@example.com <x>', app: 'Zomato' }), { place: 'Cafe x', area: '', app: 'Zomato' });
const known = [{ id: 'ex-burger', name: 'Example Burger', per: 240, s: [['1 burger', 250]] }], q = { kind: 'place', place: 'Example Burgers', items: [{ name: 'Burger' }, { name: 'Shake' }, { name: 'Salad' }], known };
r = await run(q, { kind: 'chain', items: [{ i: 0, id: 'ex-burger', grams: 250 }, { i: 1, kcal: 430, basis: 'restaurant' }, { i: 2, found: false }] }); assert.equal(r.status, 200); assert.deepEqual(r.body.items, [{ i: 0, id: 'ex-burger', grams: 250 }, { i: 1, kcal: 430, basis: 'restaurant' }, { i: 2, found: false }]);
assert.equal((await run({ ...q, place: '' }, {})).status, 400);
const t = items => tidyPlace(JSON.stringify({ items }), [], tidyPlaceAsk(q)).items;
assert.deepEqual(t([{ i: 1, kcal: 430 }]), [{ i: 1, found: false }], 'calories without a source are not used'); assert.deepEqual(t([{ i: 1, kcal: 430, basis: 'estimate' }]), [{ i: 1, found: false }]); assert.deepEqual(t([{ i: 0, id: 'made-up' }]), [{ i: 0, found: false }]);
console.log('test_fn_order: all passed');
