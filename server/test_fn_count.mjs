// The AI function: what each question costs a person's daily count, moved as the server (with its service key), and as before on an older server.
// Stand-ins for the database and the AI. Run: node --experimental-strip-types test_fn_count.mjs
import assert from 'node:assert/strict';
const SRC = './functions/gd-meal-photo/index.ts';
const { handler, countAs } = await import(SRC);

const UID = '11111111-1111-4111-8111-111111111111';
const res = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const claudeText = t => res(200, { content: [{ type: 'text', text: typeof t === 'string' ? t : JSON.stringify(t) }], usage: {} });
const READ = { items: [{ name: 'Idli', n: 2, unit: 'piece', each: 40, id: 'iASC144', per: { kcal: 138, protein: 4, carbs: 28, fat: 0.5, fibre: 1.3, sugar: 0.5, sat: 0.1, salt: 0.7 }, sure: 2 }], questions: [], note: '' };
const ANS = a => claudeText({ answer: a, points: [], next: '', exercises: [], chips: [], off: false, sure: 2 });
const COUNTERS = ['gd_ai_use', 'gd_ask_use', 'gd_ask_more', 'gd_lookup_use'];
function world(o = {}) {
  const calls = [];
  const f = async (url, init = {}) => {
    const u = String(url), h = Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])), body = init.body ? JSON.parse(init.body) : null;
    calls.push({ u, h, body });
    if (u.endsWith('/auth/v1/user')) return o.user ? o.user(h) : res(200, { id: UID, email: 'x@y.z' });
    for (const fn of COUNTERS) {
      if (u.endsWith('/rest/v1/rpc/' + fn)) return o[fn] ? o[fn](h, body) : res(200, 1);
      if (u.endsWith('/rest/v1/rpc/gds_' + fn.slice(3))) return o['gds_' + fn.slice(3)] ? o['gds_' + fn.slice(3)](h, body) : res(200, 7);
    }
    if (u.endsWith('/rest/v1/rpc/gd_ai_free_me')) return o.gd_ai_free_me ? o.gd_ai_free_me(h, body) : res(200, false);
    if (u.includes('api.anthropic.com')) return o.claude ? o.claude(body) : claudeText(READ);
    if (u.includes('api.nal.usda.gov')) return res(200, { foods: [] });
    throw new Error('unexpected call ' + u);
  };
  const vars = Object.assign({ SUPABASE_URL: 'https://proj.supabase.co/', SUPABASE_ANON_KEY: 'anon-env', ANTHROPIC_API_KEY: 'c-key', GD_AI_PROVIDER: 'claude', USDA_API_KEY: 'usda-key', SUPABASE_SERVICE_ROLE_KEY: 'eyJsvc.role.key' }, o.env || {});
  for (const k of Object.keys(vars)) if (vars[k] === null) delete vars[k];
  return { f, calls, env: k => vars[k] };
}
const req = (body, headers = { authorization: 'Bearer user-token', apikey: 'pub-key' }) =>
  new Request('https://proj.supabase.co/functions/v1/gd-meal-photo', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const run = async (w, r) => { const x = await handler(r, w.env, w.f); const t = await x.text(); let b = null; try { b = JSON.parse(t); } catch (_e) { b = t; } return { status: x.status, body: b, text: t }; };
const at = (w, fn) => w.calls.filter(c => c.u.endsWith('/rest/v1/rpc/' + fn));
let n = 0; const section = name => console.log('count ' + name + ': ok', ++n);
const noKeyLeak = (w, r) => {
  assert.ok(!r.text.includes('eyJsvc') && !r.text.includes('sb_secret'), 'the service key is never in an answer');
  for (const c of w.calls) if (!c.u.startsWith('https://proj.supabase.co/rest/v1/rpc/gds_')) assert.ok(!JSON.stringify(c.h).includes('eyJsvc') && !JSON.stringify(c.h).includes('sb_secret'), 'the service key goes only to the gds_ counters: ' + c.u);
};

// ---------------------------------------------------------------- 1. a read is counted as the server, for the account checked
{
  let w = world();
  let r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(at(w, 'gds_ai_use').length, 1); assert.equal(at(w, 'gd_ai_use').length, 0, 'the old counter is not asked');
  const c = at(w, 'gds_ai_use')[0];
  assert.deepEqual(c.body, { p_uid: UID }, 'a plain read: the account only (1 unit)');
  assert.equal(c.h.apikey, 'eyJsvc.role.key'); assert.equal(c.h.authorization, 'Bearer eyJsvc.role.key');
  assert.equal(w.calls.filter(x => x.u.endsWith('/auth/v1/user')).length, 1, 'one check of the sign-in');
  noKeyLeak(w, r);
  // a heavier read counts 3
  w = world({ claude: () => claudeText({ days: [{ name: 'Push', ex: [{ name: 'Bench press', sets: 3, reps: '8' }] }] }) });
  r = await run(w, req({ kind: 'program', text: 'Push day: bench press 3x8' }));
  assert.deepEqual(at(w, 'gds_ai_use')[0].body, { p_uid: UID, p_units: 3 });
  assert.equal(at(w, 'gd_ai_use').length, 0);
  // a newer secret key goes in apikey alone (it is not a JWT)
  w = world({ env: { SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_abc' } });
  r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 200); const c2 = at(w, 'gds_ai_use')[0];
  assert.equal(c2.h.apikey, 'sb_secret_abc'); assert.equal(c2.h.authorization, undefined);
  noKeyLeak(w, r);
  section('a read, as the server');
}

// ---------------------------------------------------------------- 2. as before when it can't be done as the server
{
  // no service key
  let w = world({ env: { SUPABASE_SERVICE_ROLE_KEY: null } });
  let r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 200); assert.equal(at(w, 'gds_ai_use').length, 0); assert.equal(at(w, 'gd_ai_use').length, 1);
  assert.equal(at(w, 'gd_ai_use')[0].h.authorization, 'Bearer user-token', "the person's own sign-in, as before");
  // the sign-in check gives no proper id
  for (const bad of [{}, { id: 'not-a-uuid' }, { id: 42 }, 'nonsense']) {
    w = world({ user: () => res(200, bad) });
    r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
    assert.equal(r.status, 200); assert.equal(at(w, 'gds_ai_use').length, 0, 'no id, no server count: ' + JSON.stringify(bad)); assert.equal(at(w, 'gd_ai_use').length, 1);
  }
  // a server without v1.19 (no gds_ counter), a refused key, a server error: counted as before
  for (const ans of [res(404, { code: 'PGRST202', message: 'Could not find the function' }), res(401, { message: 'Invalid API key' }), res(403, { code: '42501', message: 'permission denied' }), res(500, { message: 'x' })]) {
    w = world({ gds_ai_use: () => ans.clone() });
    r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
    assert.equal(r.status, 200, 'still read: ' + ans.status); assert.equal(at(w, 'gds_ai_use').length, 1); assert.equal(at(w, 'gd_ai_use').length, 1);
    assert.equal(at(w, 'gd_ai_use')[0].h.authorization, 'Bearer user-token');
  }
  // the service call itself throws
  w = world({ gds_ai_use: () => { throw new Error('down'); } });
  r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 200); assert.equal(at(w, 'gd_ai_use').length, 1);
  // a heavier read on an older server, counted as before: the p_units fallback still works
  w = world({ gds_ai_use: () => res(404, { code: 'PGRST202' }), gd_ai_use: (h, b) => (b && b.p_units ? res(404, { code: 'PGRST202', message: 'no such function' }) : res(200, 1)), claude: () => claudeText({ days: [{ name: 'Push', ex: [{ name: 'Bench press', sets: 3, reps: '8' }] }] }) });
  r = await run(w, req({ kind: 'program', text: 'Push day: bench press 3x8' }));
  assert.equal(at(w, 'gd_ai_use').length, 2); assert.deepEqual(at(w, 'gd_ai_use')[1].body, {});
  section('as before when it must');
}

// ---------------------------------------------------------------- 3. the server's answers are passed on, never tried again the old way
{
  let w = world({ gds_ai_use: () => res(400, { code: 'P0001', message: 'That is enough photos for today. Type the calories for this one.' }) });
  let r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 429); assert.match(r.body.message, /enough photos/); assert.equal(at(w, 'gd_ai_use').length, 0, 'a limit is not tried again with the old counter');
  assert.equal(w.calls.filter(c => c.u.includes('anthropic')).length, 0, 'no AI after a limit');
  w = world({ gds_ai_use: () => res(400, { code: 'P0001', message: "GymDay's AI has done all it can for today. Try again tomorrow." }) });
  r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 429); assert.match(r.body.message, /all it can/);
  w = world({ gds_ai_use: () => res(400, { code: '28000', message: 'Sign in again, then try once more.' }) });
  r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 401); assert.equal(r.body.reason, 'signed_out'); assert.equal(at(w, 'gd_ai_use').length, 0);
  section('limits and a missing account');
}

// ---------------------------------------------------------------- 4. Ask: counted as the server, and says so (cnt)
{
  let w = world({ gds_ask_use: () => res(200, 5), claude: () => ANS('Your heaviest squat is 92.5 kg.') });
  let r = await run(w, req({ kind: 'ask', q: 'Heaviest squat?', ctx: 'squat 92.5 kg', hist: [] }));
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.left, 25); assert.equal(r.body.cnt, 'server');
  assert.deepEqual(at(w, 'gds_ask_use')[0].body, { p_uid: UID }); assert.equal(at(w, 'gd_ask_use').length, 0);
  assert.equal(at(w, 'gd_ai_free_me').length, 1); assert.equal(at(w, 'gd_ai_free_me')[0].h.authorization, 'Bearer user-token', "gd_ai_free_me asks about the person's own account with their sign-in");
  noKeyLeak(w, r);
  // step 2 (the lookup answer): gds_ask_more, and the question is not counted twice
  const FOUND = 'LOOKUP 1 (workouts, count): 12';
  w = world({ claude: () => ANS('You trained 12 times.') });
  r = await run(w, req({ kind: 'ask', q: 'How often?', ctx: 'x', hist: [], can: 1, step: 2, found: FOUND }));
  assert.equal(r.status, 200); assert.equal(at(w, 'gds_ask_more').length, 1); assert.equal(at(w, 'gds_ask_use').length, 0); assert.equal(r.body.cnt, 'server');
  assert.deepEqual(at(w, 'gds_ask_more')[0].body, { p_uid: UID });
  // step 1 that asks for a lookup: the look answer says cnt too
  w = world({ claude: () => claudeText({ look: [{ from: 'workouts', get: 'count' }] }) });
  r = await run(w, req({ kind: 'ask', q: 'How often did I train?', ctx: 'x', hist: [], can: 1 }));
  assert.equal(r.status, 200); assert.ok(Array.isArray(r.body.look)); assert.equal(r.body.cnt, 'server');
  // the account with no daily limit (v1.18) still shows free and left 30
  w = world({ gd_ai_free_me: h => (h.authorization === 'Bearer user-token' ? res(200, true) : res(401, {})), claude: () => ANS('ok') });
  r = await run(w, req({ kind: 'ask', q: 'Hi?', ctx: 'x', hist: [] }));
  assert.equal(r.body.free, true); assert.equal(r.body.left, 30); assert.equal(r.body.cnt, 'server');
  // limits from the server counters
  w = world({ gds_ask_use: () => res(400, { code: 'P0001', message: 'That is all 30 questions for today. Ask again tomorrow.' }) });
  r = await run(w, req({ kind: 'ask', q: 'Hi?', ctx: 'x', hist: [] }));
  assert.equal(r.status, 429); assert.match(r.body.message, /30 questions/); assert.equal(at(w, 'gd_ask_use').length, 0);
  w = world({ gds_ask_more: () => res(400, { code: 'P0001', message: 'That is all the lookups in your log for today. Ask again tomorrow.' }) });
  r = await run(w, req({ kind: 'ask', q: 'How often?', ctx: 'x', hist: [], can: 1, step: 2, found: FOUND }));
  assert.equal(r.status, 429); assert.match(r.body.message, /all the lookups/);
  // no service key: as before, and no cnt
  w = world({ env: { SUPABASE_SERVICE_ROLE_KEY: null }, gd_ask_use: () => res(200, 5), claude: () => ANS('ok') });
  r = await run(w, req({ kind: 'ask', q: 'Hi?', ctx: 'x', hist: [] }));
  assert.equal(r.status, 200); assert.equal(r.body.cnt, undefined); assert.equal(r.body.left, 25); assert.equal(at(w, 'gd_ask_use').length, 1);
  // a server without v1.19 and without gd_ask_use (very old): the photo counter, as before, and no cnt
  w = world({ gds_ask_use: () => res(404, { code: 'PGRST202' }), gd_ask_use: () => res(404, { code: 'PGRST202' }), gds_ai_use: () => res(404, { code: 'PGRST202' }), gd_ai_use: () => res(200, 3), claude: () => ANS('ok') });
  r = await run(w, req({ kind: 'ask', q: 'Hi?', ctx: 'x', hist: [] }));
  assert.equal(r.status, 200); assert.equal(r.body.cnt, undefined); assert.equal(r.body.left, null);
  section('Ask');
}

// ---------------------------------------------------------------- 5. barcodes: the lookup count and the web search
{
  let w = world();
  let r = await run(w, req({ kind: 'barcode', code: '8901058000290' }));
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(at(w, 'gds_lookup_use').length, 1); assert.deepEqual(at(w, 'gds_lookup_use')[0].body, { p_uid: UID }); assert.equal(at(w, 'gd_lookup_use').length, 0);
  noKeyLeak(w, r);
  w = world({ gds_lookup_use: () => res(400, { code: 'P0001', message: 'That is all the barcode lookups for today. Type what the packet says.' }) });
  r = await run(w, req({ kind: 'barcode', code: '8901058000290' }));
  assert.equal(r.status, 429); assert.match(r.body.message, /barcode lookups/);
  assert.equal(w.calls.filter(c => c.u.includes('nal.usda.gov')).length, 0, 'no lookup after the limit');
  // an older server: as before; both refusing (not missing): not looked up uncounted
  w = world({ gds_lookup_use: () => res(404, { code: 'PGRST202' }) });
  r = await run(w, req({ kind: 'barcode', code: '8901058000290' }));
  assert.equal(r.status, 200); assert.equal(at(w, 'gd_lookup_use').length, 1);
  w = world({ gds_lookup_use: () => res(500, { message: 'x' }), gd_lookup_use: () => res(500, { message: 'x' }) });
  r = await run(w, req({ kind: 'barcode', code: '8901058000290' }));
  assert.equal(r.status, 503); assert.equal(w.calls.filter(c => c.u.includes('nal.usda.gov')).length, 0);
  // the web search counts one read as the server
  w = world({ claude: () => claudeText({ product: null }) });
  r = await run(w, req({ kind: 'barcode', code: '8901058000290', web: 1, name: 'Parle-G' }));
  assert.equal(at(w, 'gds_ai_use').length, 1); assert.deepEqual(at(w, 'gds_ai_use')[0].body, { p_uid: UID }); assert.equal(at(w, 'gd_ai_use').length, 0);
  section('barcodes');
}

// ---------------------------------------------------------------- 6. heard (the voice check) and a made-up sign-in
{
  let w = world({ claude: () => claudeText({ text: '2 idli and sambar', unsure: [] }) });
  let r = await run(w, req({ kind: 'heard', box: 'food', said: 'to ideally in Samba', fixed: '2 idli and Samba' }));
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(at(w, 'gds_ai_use').length, 1); assert.deepEqual(at(w, 'gds_ai_use')[0].body, { p_uid: UID });
  w = world({ user: () => res(401, { msg: 'bad jwt' }) });
  r = await run(w, req({ kind: 'read', text: '2 idli', ask: 3 }));
  assert.equal(r.status, 401); assert.equal(w.calls.filter(c => c.u.includes('/rest/v1/rpc/')).length, 0, 'a made-up sign-in reaches no counter, old or new');
  section('heard and a made-up sign-in');
}

// ---------------------------------------------------------------- 7. countAs on its own
{
  const w = world();
  const r = await countAs(w.f, w.env, 'https://proj.supabase.co', 'pub', 'Bearer user-token', UID, 'gd_ai_use', 2);
  assert.equal(r.server, true); assert.deepEqual(at(w, 'gds_ai_use')[0].body, { p_uid: UID, p_units: 2 });
  const w2 = world();
  const r2 = await countAs(w2.f, w2.env, 'https://proj.supabase.co', 'pub', 'Bearer user-token', '', 'gd_ask_use');
  assert.equal(r2.server, undefined); assert.equal(at(w2, 'gd_ask_use').length, 1); assert.equal(at(w2, 'gds_ask_use').length, 0);
  section('countAs');
}
console.log(`count: all ${n} sections passed`);
