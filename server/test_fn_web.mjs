// The AI function: finding a packet on the web by its barcode, for apps that send { names: 1 }; older requests stay as they were.
// Stand-ins for the database and the AI. Run: node --experimental-strip-types test_fn_web.mjs
import assert from 'node:assert/strict';
const SRC = './functions/gd-meal-photo/index.ts';
const M = await import(SRC);
const { handler, tidyBarcode, BARCODE_HEAD, BARCODE_HEAD2, BARCODE_SHAPE2, BARCODE_MODEL } = M;
const res = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
function world(o = {}) {
  const calls = [];
  const f = async (url, init = {}) => {
    const u = String(url), h = Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])), body = init.body ? JSON.parse(init.body) : null;
    calls.push({ u, h, body, method: init.method || 'GET' });
    if (u.endsWith('/auth/v1/user')) return o.user ? o.user(h) : res(200, { id: 'u1' });
    if (/\/rest\/v1\/rpc\/gd_(ai|lookup)_use/.test(u)) return o.rpc ? o.rpc(h, u) : res(200, 1);
    if (/\/rest\/v1\/rpc\/gd_(ai|lookup)_use_for/.test(u)) return res(404, { code: 'PGRST202' });
    if (u.includes('api.anthropic.com')) return o.claude ? o.claude(body, calls) : res(200, { content: [{ type: 'text', text: '{"found":false}' }] });
    throw new Error('unexpected call ' + u);
  };
  const vars = Object.assign({ SUPABASE_URL: 'https://proj.supabase.co/', SUPABASE_ANON_KEY: 'anon-env', ANTHROPIC_API_KEY: 'c-key', GD_AI_PROVIDER: 'claude' }, o.env || {});
  return { f, calls, env: k => vars[k] };
}
const req = (body, headers = { authorization: 'Bearer user-token', apikey: 'pub-key' }) =>
  new Request('https://proj.supabase.co/functions/v1/gd-meal-photo', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const run = async (w, r) => { const x = await handler(r, w.env, w.f); return { status: x.status, body: await x.json() }; };
const sentTo = w => w.calls.filter(c => /anthropic/.test(c.u)).map(c => c.body);
const CODE = '8901058851724', FORMS = [CODE];
const WEB = { found: true, name: 'Maggi 2-Minute Masala Noodles', brand: 'Maggi', quantity: '70 g', per100: { kcal: 427, protein: 9.1, carbs: 62.4, fat: 15.4, fibre: 2.4 }, serving: '70 g', serving_g: 70, sure: 'high', note: 'From the maker and BigBasket.' };
const answer = j => () => res(200, { content: [{ type: 'web_search_tool_result', content: [{ url: 'https://www.bigbasket.com/pd/266109/', title: 'Maggi Masala Noodles 70 g' }] }, { type: 'text', text: JSON.stringify(j) }], usage: {} });
let n = 0; const ok = (name, c) => { assert.ok(c, name); n++; };

// 1. an older app (no names): exactly as before: Haiku (or GD_AI_MODEL), 4 searches, 1 page read, the old prompt
let w = world({ claude: answer(WEB) }), r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1 }));
let s = sentTo(w)[0];
ok('old: answered', r.status === 200 && r.body.product && r.body.product.name === 'Maggi 2-Minute Masala Noodles');
ok('old: Haiku, 4 searches, 1 page read, 3000 tokens', s.model === 'claude-haiku-5-5' && s.tools[0].max_uses === 4 && s.tools[1].max_uses === 1 && s.max_tokens === 3000);
ok('old: the old prompt word for word', s.messages[0].content === BARCODE_HEAD(CODE, FORMS) + '\nReply with JSON only, in exactly this shape:\n' + M.BARCODE_SHAPE);
w = world({ claude: answer({ found: true, name: 'Maggi Masala', brand: 'Maggi', per100: null, per_serving: null, sure: 'high' }) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1 }));
ok('old: a name with no numbers is still no answer', r.status === 200 && r.body.product === null && r.body.src === null);
w = world({ claude: answer(WEB) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, image: 'x'.repeat(10), hint: 'Maggi' }));
ok('old: an image or a hint without names is not read (no 400, the old prompt)', r.status === 200 && !/Open Food Facts has this exact number/.test(sentTo(w)[0].messages[0].content) && typeof sentTo(w)[0].messages[0].content === 'string');

// 2. a 1.65.1 app (names: 1): Sonnet, 6 searches, 2 page reads, 4000 tokens, the new prompt
w = world({ claude: answer(WEB) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
s = sentTo(w)[0];
ok('new: answered with the product, sources and sure', r.status === 200 && r.body.src === 'web' && r.body.product.per100.kcal === 427 && r.body.product.sure === 'high' && r.body.product.sources[0].uri.includes('bigbasket'));
ok('new: Sonnet, 6 searches, 2 page reads, 4000 tokens', s.model === BARCODE_MODEL && BARCODE_MODEL === 'claude-sonnet-5-5' && s.tools[0].max_uses === 6 && s.tools[1].type === 'web_fetch_20250910' && s.tools[1].max_uses === 2 && s.max_tokens === 4000);
const p2 = s.messages[0].content;
ok('new: the prompt identifies first, then the label; the sites; other pack sizes; never invent', /Step 1, which product/.test(p2) && /Step 2, its nutrition/.test(p2) && /BigBasket, JioMart, Amazon\.in/.test(p2) && /barcodelookup\.com/.test(p2) && /Another pack size of the same product/.test(p2) && /never invent/.test(p2) && /exact number/.test(p2));
ok('new: counted once as an AI read', w.calls.filter(c => /gd_ai_use/.test(c.u)).length === 1);
// GD_BARCODE_MODEL wins; GD_AI_MODEL does not change the barcode model
w = world({ claude: answer(WEB), env: { GD_BARCODE_MODEL: 'claude-opus-5-5', GD_AI_MODEL: 'claude-haiku-5-5' } }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
ok('new: GD_BARCODE_MODEL sets the model', sentTo(w)[0].model === 'claude-opus-5-5');
// a retired model: once more with the usual one
w = world({ claude: b => b.model === BARCODE_MODEL ? res(404, { error: { message: 'model not found' } }) : answer(WEB)() }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
ok('new: a model that is not found: the usual model answers', r.status === 200 && r.body.product && sentTo(w).map(b => b.model).join() === 'claude-sonnet-5-5,claude-haiku-5-5');

// 3. the hint: in the prompt, quotes made safe
w = world({ claude: answer(WEB) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1, hint: 'Maggi "Masala" Noodles 70g' }));
ok('hint: in the prompt as a name to check', /Open Food Facts has this exact number as "Maggi 'Masala' Noodles 70g", without its nutrition/.test(sentTo(w)[0].messages[0].content));
ok('hint: none, no hint line', !/Open Food Facts has this exact number/.test(BARCODE_HEAD2(CODE, FORMS)));
w = world({ claude: answer(WEB) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1, maker: 'MAGGI, NESCAFE' }));
ok('maker: the brands with the same company digits are in the prompt', /are sold as MAGGI, NESCAFE: this one is probably from the same maker/.test(sentTo(w)[0].messages[0].content));
ok('maker: none, no maker line', !/company digits/.test(BARCODE_HEAD2(CODE, FORMS)));

// 4. a name with no numbers: an answer for the new app (nameOnly), with the quantity
w = world({ claude: answer({ found: true, name: 'Masala Noodles', brand: 'Maggi', quantity: '280 g', per100: null, per_serving: null, sure: 'high', note: 'BigBasket lists the number.' }) });
r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
ok('name only: answered with the name, no numbers, nameOnly', r.status === 200 && r.body.src === 'web' && r.body.product.nameOnly === true && r.body.product.name === 'Maggi Masala Noodles' && r.body.product.per100 === null && r.body.product.perServ === null && r.body.product.qty === '280 g');
ok('name only: tidyBarcode without names still says null', tidyBarcode(JSON.stringify({ found: true, name: 'X' }), [], '1') === null && tidyBarcode(JSON.stringify({ found: true, name: 'X' }), [], '1', true).nameOnly === true);
ok('name only: no name at all is still nothing', tidyBarcode(JSON.stringify({ found: true, per100: null }), [], '1', true) === null && tidyBarcode(JSON.stringify({ found: false, name: 'X' }), [], '1', true) === null);

// 5. the front photo: sent before the words, the prompt says what it is; a broken photo refused before counting
const IMG = 'data:image/jpeg;base64,' + Buffer.from('a'.repeat(600)).toString('base64');
w = world({ claude: answer(WEB) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1, image: IMG }));
s = sentTo(w)[0];
ok('photo: the picture first, then the prompt', Array.isArray(s.messages[0].content) && s.messages[0].content[0].type === 'image' && s.messages[0].content[0].source.media_type === 'image/jpeg' && s.messages[0].content[1].type === 'text');
ok('photo: the prompt says it is the front of this packet', /The photo is the front of this very packet/.test(s.messages[0].content[1].text) && /the photo shows no product you can name/.test(s.messages[0].content[1].text));
w = world({ claude: answer(WEB) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1, image: 'data:image/jpeg;base64,@@@' + 'x'.repeat(300) }));
ok('photo: broken: 400, nothing counted, no AI call', r.status === 400 && !w.calls.some(c => /gd_ai_use|anthropic/.test(c.u)));
w = world({ claude: answer(WEB) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1, image: 'A'.repeat(2000001) }));
ok('photo: too big: 413, nothing counted', r.status === 413 && !w.calls.some(c => /gd_ai_use|anthropic/.test(c.u)));

// 5b (v165e). an answer with no JSON in it is asked once more; the old path never is
let k = 0;
w = world({ claude: () => (++k === 1 ? res(200, { content: [{ type: 'text', text: 'Let me look that up.' }], usage: {} }) : answer(WEB)()) });
r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
ok('no JSON: asked once more, and the second answer is used', r.status === 200 && r.body.product && r.body.product.per100.kcal === 427 && sentTo(w).length === 2);
w = world({ claude: () => res(200, { content: [{ type: 'text', text: 'Nothing to say.' }], usage: {} }) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
ok('no JSON twice: nothing found, two calls, no more', r.status === 200 && r.body.product === null && sentTo(w).length === 2);
w = world({ claude: () => res(200, { content: [{ type: 'text', text: '{"found":false,"note":"No page shows it."}' }], usage: {} }) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
ok('found false: one call (a real answer is not asked again)', r.status === 200 && r.body.product === null && sentTo(w).length === 1);
w = world({ claude: () => res(200, { content: [{ type: 'text', text: 'Nothing to say.' }], usage: {} }) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1 }));
ok('old path: never asked again', r.status === 200 && r.body.product === null && sentTo(w).length === 1);

// 6. the same refusals as before: the limit, a wrong number, no AI key for the web
w = world({ rpc: () => res(400, { code: 'P0001', message: 'That is enough for today.' }) }); r = await run(w, req({ kind: 'barcode', code: CODE, forms: FORMS, web: 1, names: 1 }));
ok('limit: 429 and no AI call', r.status === 429 && !w.calls.some(c => /anthropic/.test(c.u)));
w = world(); r = await run(w, req({ kind: 'barcode', code: '8901058851725', web: 1, names: 1 }));
ok('a wrong check digit: 400', r.status === 400);
w = world({ env: { ANTHROPIC_API_KEY: '', OPENAI_API_KEY: 'o', GD_AI_PROVIDER: '' } }); r = await run(w, req({ kind: 'barcode', code: CODE, web: 1, names: 1 }));
ok('no web on an OpenAI-only server: 503 no_web', r.status === 503 && r.body.reason === 'no_web');
ok('the shape tells how to answer a name only', /per100":null,"per_serving":null/.test(BARCODE_SHAPE2) && /never reuse its names or numbers/.test(BARCODE_SHAPE2));
console.log(`web: ${n} passed`);
