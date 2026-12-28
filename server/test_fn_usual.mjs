// The Edge Function: the foods a person often has, foods that are hard to tell, and where each food is in the photo.
// Run: node --experimental-strip-types --no-warnings test_fn_usual.mjs
import assert from 'node:assert/strict';
import { handler, tidyUsAsk, tidyRead } from './functions/gd-meal-photo/index.ts';
const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const env = k => ({ SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'key', GD_AI_PROVIDER: 'claude' })[k];
const run = async (body, answer) => {
  const asked = [], f = async (url, init = {}) => {
    const u = String(url); if (u.endsWith('/auth/v1/user')) return res(200, { id: 'user-1' }); if (/\/rpc\//.test(u)) return res(200, 1);
    asked.push(JSON.parse(init.body)); return res(200, { content: [{ type: 'text', text: JSON.stringify(answer) }], stop_reason: 'end_turn', usage: {} });
  };
  const r = await handler(new Request('https://proj.supabase.co/functions/v1/gd-meal-photo', { method: 'POST', headers: { authorization: 'Bearer t', apikey: 'k' }, body: JSON.stringify(body) }), env, f); return { status: r.status, body: await r.json(), asked };
};
const image = 'A'.repeat(400), per = { kcal: 280, protein: 0, carbs: 68, fat: 0 }, food = (name, o) => ({ name, n: 1, unit: 'tbsp', each: 20, per, src: 'pack', proc: 'C', sure: 1, ...o });
const me = { usual: ['Example mixed fruit jam; usually 1 tbsp (20 g)', 'Milk'], fixed: ['Beetroot chutney => Example mixed fruit jam'] };
const answer = { items: [food('Red spread', { u: 0, us: 1, k: 1, look: 'red spread on the bread', box: [208, 283, 372, 458] }), food('Brown paste', { k: 0, sure: 0, look: 'brown paste in the bowl', alt: { name: 'Date chutney', per } }), food('Milk', { u: 9, us: 2, k: 2 })], questions: [], note: '' };

// the person's foods go into their own part of the request, never into the rules that everyone shares
let r = await run({ kind: 'read', image, us: 1, box: [[1000, 750]], me }, answer); assert.equal(r.status, 200); assert.equal(r.asked.length, 1);
const system = JSON.stringify(r.asked[0].system), user = JSON.stringify(r.asked[0].messages); assert.ok(user.includes('Example mixed fruit jam') && !system.includes('Example mixed fruit jam'));
const [jam, paste, milk] = r.body.read.items; assert.equal(jam.u, 0); assert.equal(jam.us, 1); assert.deepEqual(jam.box, [208, 377, 372, 611], 'pixels become thousandths of the photo');
assert.equal(paste.k, 0); assert.equal(paste.look, 'brown paste in the bowl'); assert.equal(paste.alt.name, 'Date chutney'); assert.ok(!('u' in milk), 'a number that is not on the list is dropped');

// an app that does not ask gets the answer it always got
r = await run({ kind: 'read', image }, answer); for (const x of r.body.read.items) for (const key of ['u', 'us', 'k', 'look', 'alt', 'box', 'ph']) assert.ok(!(key in x), 'not asked for: ' + key);

// what comes from an app is cut to size
assert.equal(tidyUsAsk({ me }, true), null, 'only with us: 1'); const x = tidyUsAsk({ us: 1, me: { usual: Array(40).fill('Idli'), fixed: [5, 'a => b', 'Dal => Toor dal'] }, refs: [{ u: 0, image: 'not a jpeg' }] }, true);
assert.equal(x.usual.length, 12); assert.equal(x.refs.length, 0, 'only JPEG pictures'); assert.ok(x.fixed.every(l => typeof l === 'string'));
const t = tidyRead(JSON.stringify({ items: [food('Jam', { u: 1, us: 2, k: 2, box: [900, 100, 100, 200] })], questions: [] }), 0, tidyUsAsk({ us: 1, box: 1, me }, true), 1).items[0]; assert.ok(!t.box, 'a box that is inside out is dropped');
console.log('test_fn_usual: all passed');
