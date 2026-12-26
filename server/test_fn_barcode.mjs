// The AI function: a barcode looked up in USDA FoodData Central, then on the web. Stand-ins for the database and the AI. Run: node --experimental-strip-types test_fn_barcode.mjs
import assert from 'node:assert/strict';
import { handler, fromFdc, tidyBarcode, gtinOk, BARCODE_HEAD } from './functions/gd-meal-photo/index.ts';

const res = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
// what FoodData Central answers for a branded food (the fields its search gives)
const FDC = gtin => ({ totalHits: 2, foods: [
  { fdcId: 1, description: 'ALMONDMILK, UNSWEETENED', dataType: 'Branded', gtinUpc: '041570110249', brandOwner: 'Blue Diamond Growers', brandName: 'ALMOND BREEZE',
    servingSize: 240, servingSizeUnit: 'ml', householdServingFullText: '1 cup',
    foodNutrients: [{ nutrientId: 1003, nutrientNumber: '203', unitName: 'G', value: 0.42 }, { nutrientId: 1004, nutrientNumber: '204', unitName: 'G', value: 1.04 },
      { nutrientId: 1005, nutrientNumber: '205', unitName: 'G', value: 0.42 }, { nutrientId: 1008, nutrientNumber: '208', unitName: 'KCAL', value: 12 },
      { nutrientId: 1079, nutrientNumber: '291', unitName: 'G', value: 0.4 }] },
  { fdcId: 2, description: 'OTHER THING', dataType: 'Branded', gtinUpc: '000000000000', foodNutrients: [] }].filter(x => !gtin || x.gtinUpc === gtin || x.fdcId === 2) });
function world(o = {}) {
  const calls = [], auth = [];
  const f = async (url, init = {}) => {
    const u = String(url), h = Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])), body = init.body ? JSON.parse(init.body) : null;
    if (u.endsWith('/auth/v1/user')) { auth.push({ u, h }); return o.user ? o.user(h) : res(200, { id: 'u1' }); }          // 1.63: kept apart from calls
    calls.push({ u, h, body, method: init.method || 'GET' });
    if (u.endsWith('/rest/v1/rpc/gd_lookup_use')) return o.lookup ? o.lookup(h) : res(200, 1);          // 1.63 (v1.17)
    if (u.endsWith('/rest/v1/rpc/gd_ai_use')) return o.rpc ? o.rpc(h) : res(200, 1);
    if (u.startsWith('https://api.nal.usda.gov/fdc/v1/foods/search')) return o.fdc ? o.fdc(u) : res(200, FDC());
    if (u.includes('api.anthropic.com')) return o.claude ? o.claude(body) : res(200, { content: [{ type: 'text', text: '{"found":false}' }] });
    throw new Error('unexpected call ' + u);
  };
  const vars = Object.assign({ SUPABASE_URL: 'https://proj.supabase.co/', SUPABASE_ANON_KEY: 'anon-env', ANTHROPIC_API_KEY: 'c-key' }, o.env || {});
  return { f, calls, auth, env: k => vars[k] };
}
const req = (body, headers = { authorization: 'Bearer user-token', apikey: 'pub-key' }) =>
  new Request('https://proj.supabase.co/functions/v1/gd-meal-photo', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const run = async (w, r) => { const x = await handler(r, w.env, w.f); return { status: x.status, body: await x.json() }; };

// --- check digits
assert.ok(gtinOk('8901063092082') && gtinOk('041570110249') && gtinOk('0041570110249') && gtinOk('96385074'));
assert.ok(!gtinOk('8901063092083') && !gtinOk('12345') && !gtinOk('abc'));

// --- FoodData Central's answer read: the right GTIN only, per 100 g, names tidied, serving
let p = fromFdc(FDC(), ['0041570110249', '041570110249']);
assert.equal(p.name, 'Almond Breeze Almondmilk, Unsweetened'); assert.equal(p.brand, 'Almond Breeze');
assert.deepEqual(p.per100, { kcal: 12, p: 0.4, c: 0.4, f: 1, fib: 0.4 });
assert.equal(p.servG, 240); assert.equal(p.serv, '1 cup (240 ml)'); assert.equal(p.doubt, false);
assert.equal(fromFdc(FDC(), ['8901063092082']), null, 'another product is never taken for it');
assert.equal(fromFdc({}, ['041570110249']), null); assert.equal(fromFdc(null, ['041570110249']), null);
// the spec's other spelling of a nutrient, and energy only in kJ
p = fromFdc({ foods: [{ description: 'Oats', gtinUpc: '0096385074', brandOwner: 'X', foodNutrients: [{ number: '268', unitName: 'kJ', amount: 1590 }, { number: '203', amount: 13 }] }] }, ['96385074']);
assert.equal(p.per100.kcal, 380); assert.equal(p.per100.p, 13); assert.equal(p.name, 'X Oats');
// impossible numbers are flagged
p = fromFdc({ foods: [{ description: 'Bar', gtinUpc: '96385074', foodNutrients: [{ nutrientId: 1008, value: 2000 }, { nutrientId: 1003, value: 20 }] }] }, ['96385074']);
assert.equal(p.doubt, true);

// --- through the function: USDA, signed in, nothing counted, the key from the secret
let w = world({ env: { USDA_API_KEY: 'usda-secret' }, fdc: u => res(200, FDC(new URL(u).searchParams.get('query'))) });
let r = await run(w, req({ kind: 'barcode', code: '041570110249', forms: ['041570110249', '0041570110249'] }));
assert.equal(r.status, 200); assert.equal(r.body.src, 'usda'); assert.equal(r.body.product.per100.kcal, 12);
assert.ok(w.auth.length >= 1 && w.auth.every(c => c.u === 'https://proj.supabase.co/auth/v1/user' && c.h.authorization === 'Bearer user-token'), 'the sign-in is checked');
assert.equal(w.calls.filter(c => /gd_lookup_use/.test(c.u)).length, 1, 'the lookup is counted once');
assert.ok(!w.calls.some(c => /gd_ai_use/.test(c.u)), 'a USDA lookup uses none of the AI allowance');
const q = new URL(w.calls.find(c => c.u.startsWith('https://api.nal.usda.gov')).u).searchParams; assert.equal(q.get('api_key'), 'usda-secret'); assert.equal(q.get('query'), '041570110249'); assert.equal(q.get('dataType'), 'Branded');
assert.ok(!JSON.stringify(r.body).includes('usda-secret'), 'the key never goes back');
// not found: both forms asked, nothing found
w = world({ env: { USDA_API_KEY: 'k' }, fdc: () => res(200, { foods: [] }) });
r = await run(w, req({ kind: 'barcode', code: '8901063092082', forms: ['8901063092082'] }));
assert.equal(r.status, 200); assert.equal(r.body.product, null); assert.equal(r.body.src, null);
// 1.63: without GymDay's own key nothing is asked (never the shared DEMO_KEY)
w = world({ fdc: () => { throw new Error('asked USDA'); } });
r = await run(w, req({ kind: 'barcode', code: '8901063092082', forms: ['8901063092082'] }));
assert.equal(r.status, 200); assert.equal(r.body.product, null); assert.ok(!w.calls.some(c => /api\.nal\.usda\.gov/.test(c.u)), 'no DEMO_KEY');
// 1.63 (v1.17): the day's lookups used up: said so; an older server without the counter: the lookup still runs
w = world({ env: { USDA_API_KEY: 'k' }, lookup: () => res(400, { code: 'P0001', message: 'That is all the barcode lookups for today.' }) });
r = await run(w, req({ kind: 'barcode', code: '8901063092082' })); assert.equal(r.status, 429); assert.match(r.body.message, /barcode lookups/); assert.ok(!w.calls.some(c => /api\.nal\.usda\.gov/.test(c.u)));
w = world({ env: { USDA_API_KEY: 'k' }, lookup: () => res(404, { code: 'PGRST202' }), fdc: u => res(200, FDC(new URL(u).searchParams.get('query'))) });
r = await run(w, req({ kind: 'barcode', code: '041570110249', forms: ['041570110249'] })); assert.equal(r.status, 200); assert.equal(r.body.src, 'usda');
// : a count that fails for another reason (the server erring, the call failing) stops the lookup: never run uncounted
w = world({ env: { USDA_API_KEY: 'k' }, lookup: () => res(500, { code: 'XX000', message: 'boom' }), fdc: () => { throw new Error('asked USDA'); } });
r = await run(w, req({ kind: 'barcode', code: '041570110249', forms: ['041570110249'] })); assert.equal(r.status, 503); assert.equal(r.body.reason, 'count_failed'); assert.ok(!w.calls.some(c => /api\.nal\.usda\.gov/.test(c.u)));
w = world({ env: { USDA_API_KEY: 'k' }, lookup: () => { throw new Error('network'); }, fdc: () => { throw new Error('asked USDA'); } });
r = await run(w, req({ kind: 'barcode', code: '041570110249', forms: ['041570110249'] })); assert.equal(r.status, 503); assert.ok(!w.calls.some(c => /api\.nal\.usda\.gov/.test(c.u)));
// USDA busy or down: no product, no error for the app
w = world({ env: { USDA_API_KEY: 'k' }, fdc: () => res(429, { error: { code: 'OVER_RATE_LIMIT' } }) });
r = await run(w, req({ kind: 'barcode', code: '8901063092082' })); assert.equal(r.status, 200); assert.equal(r.body.usda, 'busy'); assert.equal(r.body.product, null);
w = world({ env: { USDA_API_KEY: 'k' }, fdc: () => res(500, 'oops') });
r = await run(w, req({ kind: 'barcode', code: '8901063092082' })); assert.equal(r.status, 200); assert.equal(r.body.usda, 'down');
// a bad number, or no sign-in
w = world(); r = await run(w, req({ kind: 'barcode', code: '8901063092083' })); assert.equal(r.status, 400); assert.equal(w.calls.length, 0);
w = world({ user: () => res(401, { msg: 'bad jwt' }) }); r = await run(w, req({ kind: 'barcode', code: '8901063092082' })); assert.equal(r.status, 401); assert.equal(w.calls.length, 0); assert.equal(w.auth.length, 1);
w = world(); r = await run(w, req({ kind: 'barcode', code: '8901063092082' }, {})); assert.equal(r.status, 401); assert.equal(w.calls.length, 0);

// --- the web: counted, Claude with web search, the answer checked
const WEB = { found: true, name: 'Aloo Bhujia', brand: "Haldiram's", quantity: '200 g', per100: { kcal: 587, protein: 11.6, carbs: 42.3, fat: 41.6, fibre: 4.2 },
  serving: '30 g', serving_g: 30, sure: 'high', note: 'From the maker’s page and BigBasket.' };
w = world({ claude: body => res(200, { content: [{ type: 'web_search_tool_result', content: [{ url: 'https://www.bigbasket.com/pd/1/', title: 'Haldiram Aloo Bhujia 200 g' }] }, { type: 'text', text: JSON.stringify(WEB) }], usage: {} }) });
r = await run(w, req({ kind: 'barcode', code: '8904004400762', forms: ['8904004400762'], web: 1 }));
assert.equal(r.status, 200); assert.equal(r.body.src, 'web'); assert.equal(r.body.by, 'claude');
assert.equal(r.body.product.name, "Haldiram's Aloo Bhujia"); assert.deepEqual(r.body.product.per100, { kcal: 587, p: 11.6, c: 42.3, f: 41.6, fib: 4.2 });
assert.equal(r.body.product.servG, 30); assert.equal(r.body.product.sure, 'high'); assert.equal(r.body.product.sources[0].uri, 'https://www.bigbasket.com/pd/1/');
assert.ok(w.calls.some(c => /gd_ai_use/.test(c.u)), 'a web search is counted');
const sent = w.calls.find(c => /anthropic/.test(c.u)).body;
assert.equal(sent.tools[0].type, 'web_search_20250305'); assert.match(sent.messages[0].content, /8904004400762/); assert.match(sent.messages[0].content, /exact number/);
// nothing found, or numbers that can't be right
w = world(); r = await run(w, req({ kind: 'barcode', code: '8904004400762', web: 1 })); assert.equal(r.status, 200); assert.equal(r.body.product, null);
assert.equal(tidyBarcode(JSON.stringify({ found: true, name: 'X', per100: { kcal: 2500 } }), [], '1'), null, 'more than 900 kcal in 100 g is no food');
assert.equal(tidyBarcode(JSON.stringify({ found: true, name: 'X' }), [], '1'), null, 'a name without numbers is no use');
assert.equal(tidyBarcode('garbage', [], '1'), null);
const sv = tidyBarcode(JSON.stringify({ found: true, name: 'Whey', brand: 'MuscleBlaze', per_serving: { kcal: 130, protein: 25, carbs: 3, fat: 2 }, serving: '1 scoop (33 g)', serving_g: 33 }), [], '1');
assert.equal(sv.per100, null); assert.equal(sv.perServ.p, 25); assert.equal(sv.servG, 33); assert.equal(sv.name, 'MuscleBlaze Whey');
// the limit, and no web on an OpenAI-only server
w = world({ rpc: () => res(400, { code: 'P0001', message: 'That is enough for today.' }) }); r = await run(w, req({ kind: 'barcode', code: '8904004400762', web: 1 }));
assert.equal(r.status, 429); assert.ok(!w.calls.some(c => /anthropic/.test(c.u)));
w = world({ env: { ANTHROPIC_API_KEY: '', OPENAI_API_KEY: 'o' } }); r = await run(w, req({ kind: 'barcode', code: '8904004400762', web: 1 })); assert.equal(r.status, 503); assert.equal(r.body.reason, 'no_web');
// the AI service failing says what to do
w = world({ claude: () => res(402, { error: { message: 'credit' } }) }); r = await run(w, req({ kind: 'barcode', code: '8904004400762', web: 1 }));
assert.equal(r.status, 503); assert.match(r.body.message, /label/);
assert.match(BARCODE_HEAD('8904004400762', ['8904004400762', '904004400762']), /may also be written 904004400762/);
console.log('barcodes: all passed');
