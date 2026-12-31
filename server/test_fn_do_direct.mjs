// test_fn_do_direct.mjs: Do it for me, the second way of working (a request with v: 2): its tools, its rules, long commands and long talks.
// Run: node --experimental-strip-types --no-warnings test_fn_do_direct.mjs
import assert from 'node:assert/strict';
const NEW = await import('./functions/gd-meal-photo/index.ts');
const REPLY = '\nReply with JSON only, in exactly this shape:\n';
const UID = '11111111-2222-4333-8444-555555555555';
const res = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const COUNTERS = ['gd_ai_use', 'gd_ask_use', 'gd_ask_more', 'gd_lookup_use'];
function world(o = {}) {
  const calls = [];
  const f = async (url, init = {}) => {
    const u = String(url), h = Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])), body = init.body ? JSON.parse(init.body) : null;
    calls.push({ u, h, body, method: init.method || 'GET' });
    if (u.endsWith('/auth/v1/user')) return res(200, { id: UID, email: 'x@y.z' });
    for (const fn of COUNTERS) {
      if (u.endsWith('/rest/v1/rpc/' + fn)) return res(200, 1);
      if (u.endsWith('/rest/v1/rpc/gds_' + fn.slice(3))) return res(200, 7);
    }
    if (/\/rest\/v1\/rpc\/gds?_/.test(u) && !u.endsWith('gd_ai_free_me')) return res(404, { code: 'PGRST202' });
    if (u.endsWith('/rest/v1/rpc/gd_ai_free_me')) return o.free === 'throw' ? Promise.reject(new Error('down')) : o.free === 404 ? res(404, { code: 'PGRST202' }) : res(200, o.free === true);
    if (u.includes('api.nal.usda.gov')) return res(200, { foods: [] });
    if (u.includes('generativelanguage.googleapis.com')) return res(200, { candidates: [{ content: { parts: [{ text: o.other(body) }] } }] });
    if (u.includes('api.openai.com')) return res(200, { choices: [{ message: { content: o.other(body) } }] });
    if (u.includes('api.anthropic.com')) return o.claude(body, calls.filter(c => c.u.includes('api.anthropic.com')).length, h);
    throw new Error('unexpected call ' + u);
  };
  const vars = Object.assign({ SUPABASE_URL: 'https://proj.supabase.co/', SUPABASE_ANON_KEY: 'anon-env', ANTHROPIC_API_KEY: 'c-key', GD_AI_PROVIDER: 'claude', SUPABASE_SERVICE_ROLE_KEY: 'eyJsvc.key.x' }, o.env || {});
  return { f, calls, env: k => vars[k] };
}
const req = body => new Request('https://proj.supabase.co/functions/v1/gd-meal-photo', { method: 'POST', headers: { 'Content-Type': 'application/json', authorization: 'Bearer user-token', apikey: 'pub-key' }, body: JSON.stringify(body) });
const run = async (M, w, body) => { const x = await M.handler(req(body), w.env, w.f); const t = await x.text(); let b = null; try { b = JSON.parse(t); } catch (_e) { b = t; } return { status: x.status, body: b, text: t, cors: x.headers.get('access-control-allow-origin'), type: x.headers.get('content-type') }; };
const ai = w => w.calls.filter(c => c.u.includes('api.anthropic.com'));
const models = w => ai(w).map(c => c.body.model);
let n = 0, checks = 0; const section = name => console.log('direct ' + name + ': ok', ++n);
const ok = (c, name) => { assert.ok(c, name); checks++; };
const eq = (a, b, name) => { assert.deepEqual(a, b, name); checks++; };

// what the AI "answers": the example the prompt itself shows for its kind (a full, good answer), or nothing at all
const textOf = b => [...(Array.isArray(b.system) ? b.system.map(s => s.text) : [b.system || '']), ...b.messages.map(m => (typeof m.content === 'string' ? m.content : (m.content || []).map(c => c.text || '').join('\n')))].join('\n');
function shapeIn(b) {
  const t = textOf(b), i = t.lastIndexOf(REPLY); if (i < 0) return null;
  const s = t.slice(i + REPLY.length), a = s.indexOf('{'); if (a < 0) return null;
  let d = 0, q = false, e = false;
  for (let k = a; k < s.length; k++) { const c = s[k]; if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{') d++; else if (c === '}') { d--; if (!d) { try { return JSON.stringify(JSON.parse(s.slice(a, k + 1))); } catch (_e) { return null; } } } }
  return null;
}
const ASK_OK = JSON.stringify({ answer: 'You slept 7 h.', points: [], next: '', exercises: [], chips: [], off: false, sure: 2 });
const READ_OK = JSON.stringify({ items: [{ name: 'Idli', n: 2, unit: 'piece', each: 40, made: 'steamed', per: { kcal: 130, protein: 4, carbs: 26, fat: 0.5, fibre: 1.5, sugar: 0.5, sat: 0.1, salt: 0.5 }, src: 'usual', proc: 1, sure: 2 }], note: '' });
const HEARD_OK = JSON.stringify({ text: '2 idli and sambar', unsure: [] });
const good = b => {
  const t = textOf(b);
  if (b.tools && b.tools.some(x => x.name === 'tap' || x.input_schema)) return { content: [{ type: 'text', text: 'Done.' }], stop_reason: 'end_turn', usage: { input_tokens: 900, output_tokens: 40 } };
  const s = shapeIn(b) || (/speech recognizer heard/.test(t) ? HEARD_OK : /You work out what a person ate/.test(t) ? READ_OK : ASK_OK);
  const web = (b.tools || []).some(x => /^web_search/.test(x.type || ''));
  return { content: [...(web ? [{ type: 'web_search_tool_result', content: [{ url: 'https://example.com/p', title: 'A page' }] }] : []), { type: 'text', text: s }], stop_reason: 'end_turn', usage: { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: 50, server_tool_use: web ? { web_search_requests: 2 } : undefined } };
};
const nothing = () => ({ content: [{ type: 'text', text: '{}' }], stop_reason: 'end_turn', usage: { input_tokens: 800, output_tokens: 5 } });
const R = { good: b => res(200, good(b)), nothing: () => res(200, nothing()), haikuNothing: b => res(200, /haiku/.test(b.model) ? nothing() : good(b)),
  busy1: (b, k) => (k === 1 ? res(529, { error: { message: 'Overloaded' } }) : res(200, good(b))), refused: () => res(400, { error: { message: 'bad image' } }), nokey: () => res(401, { error: { message: 'no' } }), spent: () => res(402, { error: { message: 'credit balance is too low' } }) };

const IMG = 'A'.repeat(400), CODE = '8901058851724';
const REQS = {
  meal: { image: IMG }, mealNut: { image: IMG, nut: 1, ask: 1 }, mealBest: { image: IMG, nut: 1, hid: 1, best: 1, grams: 1 }, label: { image: IMG, kind: 'label' }, supp: { images: [IMG, IMG], kind: 'supp' },
  web: { kind: 'web', q: 'masala dosa', where: 'A2B' }, machine: { kind: 'machine', image: IMG, list: ['lat-pulldown|Lat pulldown', 'seated-row|Seated row'] },
  menu: { kind: 'menu', place: 'Saravana Bhavan', where: 'Chennai' }, order: { kind: 'order', place: 'Subway', q: 'veg sub 6 inch' }, shot: { kind: 'shot', image: IMG }, pack: { kind: 'pack', image: IMG },
  program: { kind: 'program', text: 'Day 1: bench press 3x10, rows 3x10. Day 2: squats 3x8.' }, recipeText: { kind: 'recipe', text: '2 cups rice, 1 cup dal, 1 tbsp ghee, salt. Cook together.' }, recipeUrl: { kind: 'recipe', url: 'https://example.com/recipes/khichdi' },
  fridge: { kind: 'fridge', image: IMG, ctx: 'vegetarian' }, left: { kind: 'left', images: [IMG, IMG], before: 1, lines: [{ name: 'Rice', g: 200 }, { name: 'Dal', g: 150 }] },
  workout: { kind: 'workout', images: [IMG], ctx: 'Legs, 45 min' }, day: { kind: 'day', images: [IMG, IMG] }, sleep: { kind: 'sleep', images: [IMG] },
  readText: { kind: 'read', text: '2 idli and sambar', ask: 3 }, readPhoto: { kind: 'read', images: [IMG], ask: 3 }, ask: { kind: 'ask', q: 'How did I sleep?', ctx: 'Sleep 7 h', hist: [] },
  do1: { kind: 'do', q: 'Change my weight to 72', ctx: 'Weight 70 kg', screen: 'today' }, heard: { kind: 'heard', said: 'to italy and sambar', fixed: 'to italy and sambar' },
  barcodeOld: { kind: 'barcode', code: CODE, forms: [CODE], web: 1 }, barcodeNew: { kind: 'barcode', code: CODE, forms: [CODE], web: 1, names: 1, hint: 'Maggi noodles' }, barcodeUsda: { kind: 'barcode', code: CODE, forms: [CODE] },
};
const norm = w => w.calls.map(c => ({ u: c.u, m: c.method, h: c.h, b: c.body }));



const E6 = { GD_GEN: '5.6' };
const say1 = o => ({ content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o) }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10 } });
const food = (name, x = {}) => ({ name, n: 1, unit: 'tbsp', each: 20, per: { kcal: 250, protein: 1, carbs: 60, fat: 0.5 }, made: [], src: 'home', proc: 'B', sure: 2, ...x });
const JPG = '/9j/' + 'B'.repeat(396), JPG2 = '/9j/' + 'C'.repeat(396), JPG3 = '/9j/' + 'D'.repeat(396), JPG4 = '/9j/' + 'E'.repeat(396);
const USUAL = ['Kissan mix fruit jam; usually 1 tbsp (20 g)', 'Milk, whole; usually 1 glass', 'Bread, white; usually 2 slices'];
const ME = { diet: 'veg', usual: USUAL, fixed: ['Beetroot chutney => Kissan mix fruit jam'] };
const Q = (o = {}) => ({ kind: 'read', images: [IMG], ask: 3, us: 1, box: 1, me: ME, ...o });
const go = async (ans, body, env = E6) => { const w = world({ claude: typeof ans === 'function' ? ans : () => res(200, say1(ans)), env }); const r = await run(NEW, w, body); return { w, r, items: r.body && r.body.read ? r.body.read.items : null, qs: r.body && r.body.read ? r.body.read.questions : null, calls: ai(w) }; };
import fs from 'node:fs';
const CH1 = '"chips": at most 3 short follow-up questions the person might ask next (6 words each), the one you recommend first.';
const STEP = (n, name = 'open_screen', input = { screen: 'food' }) => Array.from({ length: n }, (_, i) => ({ say: 'step ' + i, calls: [{ id: 'c' + i, name, input }], results: [{ id: 'c' + i, text: 'Opened Food.' }] }));
// ---- 1. the tools: right shapes, and the same names the app knows
{
  const T = NEW.DO2_TOOLS, names = T.map(t => t.name); eq(new Set(names).size, names.length, 'each name once');
  const walk = (s, at) => { ok(['object', 'array', 'string', 'number', 'integer', 'boolean'].includes(s.type), at + ': a type'); if (s.type === 'object') { ok(s.properties, at + ': its fields'); for (const r of s.required || []) ok(r in s.properties, `${at}: ${r} is there`); for (const k in s.properties) walk(s.properties[k], at + '.' + k); } if (s.type === 'array') walk(s.items, at + '[]'); if (s.enum) ok(s.enum.length > 1, at + ': choices'); };
  for (const t of T) { ok(/^[a-z_]{3,40}$/.test(t.name) && t.description.length > 10, t.name + ': its words'); walk(t.input_schema, t.name); }
  const W = new URL('../android/app/src/main/assets/www/', import.meta.url).pathname, dt = fs.readFileSync(W + 'dotools179.js', 'utf8'), ag = fs.readFileSync(W + 'agent.js', 'utf8'), app = new Set([...ag.matchAll(/case '([a-z_]+)': (return|status)/g)].map(m => m[1]));
  for (const n of names) ok(app.has(n) || new RegExp('\\b' + n + '\\b').test(dt), n + ': the app has it');
  ok(!names.includes('log_set'), 'log_sets instead of log_set'); section(`${names.length} tools`);
}
// ---- 2. a command the new way
{
  const D = (o = {}) => ({ kind: 'do', v: 2, q: 'I weigh 72', ctx: 'Units: kg.', screen: 'Screen: Today', ...o });
  const tool = (n, name = 'set_body_weight', input = { value: 72 }) => Array.from({ length: n }, (_, i) => ({ type: 'tool_use', id: 'toolu_' + i, name, input }));
  const claude = c => () => res(200, { content: c, stop_reason: 'tool_use', usage: { input_tokens: 5, output_tokens: 5 } });
  const send = async (c, body, env = E6) => { const w = world({ claude: typeof c === 'function' ? c : claude(c), env }); const r = await run(NEW, w, body); return { w, r, b: ai(w).map(x => x.body) }; };
  let { r, b, w } = await send([{ type: 'text', text: 'Doing it' }, ...tool(1)], D());
  eq(r.status, 200, 'answered'); eq(r.body.v, 2, 'it says it knows the new way'); eq(r.body.do, { say: 'Doing it', calls: [{ id: 'toolu_0', name: 'set_body_weight', input: { value: 72 } }] }, 'the call');
  eq(b[0].system, [{ type: 'text', text: NEW.DO2_SYSTEM, cache_control: { type: 'ephemeral' } }], 'its own rules, cached'); eq(b[0].tools, NEW.DO2_TOOLS, 'its own tools'); eq(b[0].max_tokens, 3000, 'room for a long answer'); eq(b[0].model, 'claude-sonnet-5-6', 'the model');
  const plain = await send([{ type: 'text', text: 'Doing it' }], D({ v: undefined })); eq(w.calls.filter(c => !c.u.includes('anthropic')).map(c => [c.u, c.body]), plain.w.calls.filter(c => !c.u.includes('anthropic')).map(c => [c.u, c.body]), 'counted the same'); ok(!('v' in plain.r.body), 'an older app gets no v');
  eq(plain.r.body.left, r.body.left, 'and the same number left');
  // long talks, many calls, long lists
  ({ b, r } = await send(tool(1), D({ q: 'log my bench '.repeat(400) }))); ok(b[0].messages[0].content[0].text.includes('log my bench '.repeat(300).trim()) && b[0].messages[0].content[0].text.length < 4300, 'four thousand letters of a command');
  ({ r } = await send(tool(12), D())); eq(r.body.do.calls.length, 8, 'eight calls a turn'); ({ r } = await send([{ type: 'text', text: 'Hm.' }, ...tool(1, 'delete_everything'), ...tool(1, 'log_set')], D())); eq(r.body.do, { say: 'Hm.', calls: [] }, 'a tool that is not there is dropped'); ({ r } = await send(tool(1, 'delete_everything'), D())); ok(r.status >= 500, 'nothing but that: an error, asked once more first', r.status);
  const big = { exercises: Array.from({ length: 25 }, (_, i) => ({ name: 'Exercise number ' + i, sets: Array.from({ length: 5 }, () => ({ weight: 100, reps: 10 })) })) }; ok(JSON.stringify(big).length > 3000 && JSON.stringify(big).length < 9000, 'a long workout');
  ({ r } = await send(tool(1, 'add_workout', big), D())); eq(r.body.do.calls[0].input, big, 'comes through whole'); ({ r, b } = await send([{ type: 'text', text: 'Done.' }], D({ steps: STEP(1, 'add_workout', big) }))); eq(r.status, 200, 'and goes back'); eq(b[0].messages[1].content[1].input, big, 'as it was');
  ({ r } = await send(tool(1), D({ steps: STEP(1, 'add_workout', { x: 'y'.repeat(9500) }) }))); eq(r.status, 400, 'far too long: refused');
  const eight = [{ say: '', calls: Array.from({ length: 8 }, (_, i) => ({ id: 'k' + i, name: 'set_setting', input: { name: 'n' + i, value: 'on' } })), results: Array.from({ length: 8 }, (_, i) => ({ id: 'k' + i, text: 'ok ' + i })) }];
  ({ r, b } = await send([{ type: 'text', text: 'Done.' }], D({ steps: eight }))); eq(b[0].messages[1].content.length, 8, 'eight done in one turn'); eq(b[0].messages[2].content.map(x => x.type), [...Array(8).fill('tool_result'), 'text'], 'each with its result, then the screen');
  ({ r } = await send(tool(1), D({ steps: STEP(1, 'fly_away') }))); eq(r.status, 400, 'an unknown tool in the steps'); ({ r } = await send(tool(1), D({ steps: STEP(1, 'log_set') }))); eq(r.status, 400, 'an older tool too');
  ({ b } = await send([{ type: 'text', text: 'Done.' }], D({ steps: [{ say: '', calls: [{ id: 'a', name: 'look_up', input: {} }], results: [{ id: 'a', text: 'z'.repeat(5000) }] }], screen: 's'.repeat(20000) }))); eq(b[0].messages[2].content[0].content.length, 2600, 'a long result'); eq(b[0].messages[2].content[1].text.length, 11000 + 'SCREEN NOW\n'.length, 'a long screen');
  // the number of turns
  ({ r } = await send(tool(1), D({ steps: STEP(23) }))); eq([r.status, r.body.do.calls.length], [200, 0], 'the last turn: words only'); ({ b } = await send(tool(1), D({ steps: STEP(23) }))); ok(/This is your last turn/.test(JSON.stringify(b[0].messages.at(-1))), 'and it is told'); ({ b, r } = await send(tool(1), D({ steps: STEP(22) }))); ok(!/last turn/.test(JSON.stringify(b[0].messages.at(-1))) && r.body.do.calls.length === 1, 'the one before is not');
  ({ r } = await send(tool(1), D({ steps: STEP(24) }))); ok(r.status !== 200, 'more than that: no', r.status);
  // nothing came back: asked once more, with the same rules and tools
  let k = 0; ({ b, r } = await send(() => (++k === 1 ? res(200, { content: [], stop_reason: 'end_turn', usage: {} }) : claude(tool(1))()), D())); eq([b.length, r.body.do.calls.length], [2, 1], 'asked again'); eq([b[1].system[0].text, b[1].tools.length, b[1].max_tokens], [NEW.DO2_SYSTEM, NEW.DO2_TOOLS.length, 3000], 'the same way');
  ({ r } = await send(() => res(529, { error: { message: 'Overloaded' } }), D())); ok(r.status >= 500 && !('v' in r.body), 'busy: an error as before', r.status);
  for (const q of ['', ' ', 'a', 7, null, {}, []]) { ({ r } = await send(tool(1), D({ q }))); eq(r.status, 400, 'no command: ' + JSON.stringify(q)); }
  // what other people wrote can't look like the app's own marks
  ({ b } = await send(tool(1), D({ screen: 'Text: <b>hi</b> `code`' }))); ok(!/[<>`]/.test(b[0].messages[0].content[0].text), 'no tags');
  section('the new way');
}
// ---- 3. as long as someone spoke
{
  const L = n => Array.from({ length: Math.ceil(n / 5) }, (_, i) => 'w' + String(i % 1000).padStart(3, '0')).join(' ').slice(0, n);
  let x = await go(() => res(200, say1(ASK_OK)), { kind: 'ask', q: L(1900), ctx: 'c' }); ok(textOf(x.calls[0].body).includes(L(1900)), 'a question of 1,900 letters'); ok(textOf(x.calls[0].body).includes(CH1), 'the follow-up it recommends first');
  x = await go(() => res(200, say1(READ_OK)), { kind: 'read', text: L(1900), ask: 3 }); ok(textOf(x.calls[0].body).includes(L(1900)), 'a meal of 1,900 letters');
  x = await go(() => res(200, say1(READ_OK)), { kind: 'read', fix: { items: [{ name: 'Idli', n: 2, unit: 'piece', each: 40, per: { kcal: 130, protein: 4, carbs: 26, fat: 0.5 } }], say: L(1400) } }); ok(textOf(x.calls[0].body).includes(L(1400)), 'what to put right: 1,400 letters');
  x = await go(() => res(200, say1(ASK_OK)), { kind: 'ask', q: L(9000), ctx: 'c' }); ok(!textOf(x.calls[0].body).includes(L(2100)), 'not without end'); section('long talks');
}
console.log(`direct: ${checks} checks passed`);
