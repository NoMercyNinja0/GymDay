// Share workout days with a link, or straight to chosen club mates. Run: node test_days.js
const { createMock } = require('./server');
const assert = require('assert');

async function run(label) {
  const m = await createMock();
  const H = t => Object.assign({ apikey: 'k', 'content-type': 'application/json' }, t ? { authorization: 'Bearer ' + t } : {});
  const post = async (p, body, t) => { const r = await fetch(m.url + p, { method: 'POST', headers: H(t), body: JSON.stringify(body || {}) }); const tx = await r.text(); return { status: r.status, body: tx ? JSON.parse(tx) : null }; };
  const rpc = async (fn, args, t) => { const r = await post('/rest/v1/rpc/' + fn, args, t); if (r.status !== 200) throw Object.assign(new Error(r.body && r.body.message), { status: r.status }); return r.body; };
  const fails = async (fn, args, t, re) => { try { await rpc(fn, args, t); } catch (e) { assert.match(e.message || '', re, fn + ': ' + e.message); return e; } assert.fail(fn + ' should have failed'); };
  const code = async email => (await post('/__test/code', { email })).body.code;
  const signin = async email => { await post('/auth/v1/otp', { email, create_user: true }); const r = await post('/auth/v1/verify', { type: 'email', email, token: await code(email) }); return r.body; };
  const signup = async (email, name) => { const b = await signin(email); await rpc('gd_set_profile', { p_name: name }, b.access_token); return { t: b.access_token, id: b.user.id }; };

  const A = await signup('a@x.io', 'Asha'), B = await signup('b@x.io', 'Bala'), C = await signup('c@x.io', 'Chitra');
  const D = await signup('d@x.io', 'Dev'), E = await signup('e@x.io', 'Esha');
  const club = await rpc('gd_create_club', { p_name: 'Iron Crew' }, A.t);
  for (const P of [B, C, E]) await rpc('gd_join_club', { p_code: club.code }, P.t);
  await rpc('gd_block', { p_user: E.id, p_on: true }, A.t);            // A has blocked E (same club)

  const push = { name: 'Push', items: [
    { ex: 'bench-press', name: 'Bench Press', sets: 4, reps: 8, w: 80, weight: 82.5, kg: 80, max: 100, note: 'heavy' },
    { ex: 'c-abc123', name: 'Band pull-apart', sets: '3', reps: '15', cx: { name: 'Band pull-apart', group: 'Shoulders', equip: 'Band', track: 'bw', primary: ['rearDelt'], secondary: ['traps'], tip: 'x', photo: 'data:...' } },
    { ex: 'plank', name: 'Plank', sets: 3, reps: 1, secs: 45 }] };
  const pull = { name: 'Pull', items: [{ ex: 'lat-pulldown-wide', name: 'Wide-Grip Lat Pulldown', sets: 50, reps: 0 }] };

  // --- who I can pick: club mates, not the people I blocked; someone who blocked me is still listed (it does not tell)
  const pa = await rpc('gd_days_people', {}, A.t);
  assert.deepEqual(pa.map(x => x.name), ['Bala', 'Chitra'], 'A blocked E: not listed; D is in no club with A');
  assert.deepEqual(pa[0].clubs, ['Iron Crew']);
  assert.deepEqual((await rpc('gd_days_people', {}, E.t)).map(x => x.name), ['Asha', 'Bala', 'Chitra'], 'E still sees A');
  assert.deepEqual(await rpc('gd_days_people', {}, D.t), []);
  const fromE = await rpc('gd_days_share', { p_days: [{ name: 'Legs', items: [{ ex: 'back-squat' }] }], p_to: [A.id, B.id] }, E.t);
  assert.equal(fromE.sent, 2, 'a block is never given away: E is told two, and A gets nothing');
  assert.deepEqual(await rpc('gd_days_inbox', {}, A.t), [], 'nothing from someone A blocked');
  await rpc('gd_days_inbox_done', { p_id: (await rpc('gd_days_inbox', {}, B.t))[0].id }, B.t);

  // --- sharing: only club mates who are not blocked either way get it; the link is made either way
  const s = await rpc('gd_days_share', { p_days: [push, pull], p_to: [B.id, C.id, D.id, E.id, A.id] }, A.t);
  assert.match(s.code, /^[A-Z2-9]{10}$/, 'a 10-letter code without 0, O, 1 or I');
  assert.equal(s.n, 2); assert.equal(s.sent, 3, 'B and C get it; E (blocked) is counted but gets nothing'); assert.equal(s.skipped, 2, 'not D (no shared club), not A');
  const l1 = await rpc('gd_days_share', { p_days: [pull] }, A.t);
  assert.equal(l1.sent, 0); assert.notEqual(l1.code, s.code, 'a link with nobody picked');

  // --- what is kept: no weights or other fields, numbers in range, a custom exercise's definition
  const got = await rpc('gd_days_get', { p_code: s.code });           // not signed in: links work for anyone
  assert.equal(got.by, 'Asha'); assert.equal(got.n, 2); assert.equal(got.mine, false);
  const [gp, gl] = got.days;
  assert.equal(gp.name, 'Push'); assert.equal(gl.name, 'Pull');
  assert.deepEqual(gp.items[0], { ex: 'bench-press', name: 'Bench Press', sets: 4, reps: 8 }, 'weights and notes are not kept');
  assert.deepEqual(gp.items[1], { ex: 'c-abc123', name: 'Band pull-apart', sets: 3, reps: 15,
    cx: { name: 'Band pull-apart', group: 'Shoulders', equip: 'Band', track: 'bw', primary: ['rearDelt'], secondary: ['traps'] } });
  assert.deepEqual(gp.items[2], { ex: 'plank', name: 'Plank', sets: 3, reps: 1, secs: 45 });
  assert.deepEqual(gl.items[0], { ex: 'lat-pulldown-wide', name: 'Wide-Grip Lat Pulldown', sets: 20, reps: 1 }, 'sets and reps kept in range');
  const stored = JSON.stringify((await m.db.query('select days from gd_day_shares where code = $1', [s.code])).rows[0].days);
  assert.ok(!/80|82\.5|heavy|weight|"w"|photo|tip/.test(stored), 'nothing else reaches the server: ' + stored);
  assert.equal((await rpc('gd_days_get', { p_code: s.code }, A.t)).mine, true);
  assert.equal((await rpc('gd_days_get', { p_code: ' ' + s.code.toLowerCase().replace(/(.{5})/, '$1-') + ' ' })).code, s.code, 'case, spaces and dashes do not matter');
  await fails('gd_days_get', { p_code: 'ZZZZZZZZZZ' }, null, /stopped or does not exist/);

  // --- what is refused
  await fails('gd_days_share', { p_days: [] }, A.t, /at least one day/);
  await fails('gd_days_share', { p_days: Array.from({ length: 31 }, (_, i) => ({ name: 'D' + i, items: [{ ex: 'plank' }] })) }, A.t, /at most 30 days/);
  await fails('gd_days_share', { p_days: [{ name: '', items: [{ ex: 'plank' }] }] }, A.t, /1 to 40 characters/);
  await fails('gd_days_share', { p_days: [{ name: 'x'.repeat(41), items: [{ ex: 'plank' }] }] }, A.t, /1 to 40 characters/);
  await fails('gd_days_share', { p_days: [{ name: 'Empty', items: [] }] }, A.t, /Empty has no exercises/);
  await fails('gd_days_share', { p_days: [{ name: 'Long', items: Array.from({ length: 41 }, () => ({ ex: 'plank' })) }] }, A.t, /more than 40/);
  await fails('gd_days_share', { p_days: [{ name: 'Bad', items: [{ name: 'no id' }] }] }, A.t, /could not be read/);
  await fails('gd_days_share', { p_days: [pull], p_to: Array.from({ length: 51 }, () => B.id) }, A.t, /at most 50 people/);
  await fails('gd_days_share', { p_days: [pull] }, null, /Not signed in|permission denied/);

  // --- the inbox
  const ib = await rpc('gd_days_inbox', {}, B.t);
  assert.equal(ib.length, 1); assert.equal(ib[0].by, 'Asha'); assert.equal(ib[0].from, A.id); assert.equal(ib[0].code, s.code);
  assert.equal(ib[0].n, 2); assert.equal(ib[0].days[0].items.length, 3);
  assert.deepEqual(await rpc('gd_days_inbox', {}, D.t), [], 'not in a club with A: nothing');
  assert.deepEqual(await rpc('gd_days_inbox', {}, E.t), [], 'blocked: nothing');
  assert.equal(await rpc('gd_days_inbox_done', { p_id: ib[0].id, p_added: true }, C.t), false, 'someone else cannot mark it');
  assert.equal(await rpc('gd_days_inbox_done', { p_id: ib[0].id, p_added: true }, B.t), true);
  assert.equal(await rpc('gd_days_inbox_done', { p_id: ib[0].id, p_added: true }, B.t), false, 'only once');
  assert.deepEqual(await rpc('gd_days_inbox', {}, B.t), [], 'added: gone from the inbox');
  assert.equal((await rpc('gd_days_inbox', {}, C.t)).length, 1);
  await rpc('gd_block', { p_user: A.id, p_on: true }, C.t);
  assert.deepEqual(await rpc('gd_days_inbox', {}, C.t), [], 'C blocked A afterwards: hidden');
  await rpc('gd_block', { p_user: A.id, p_on: false }, C.t);
  assert.equal((await rpc('gd_days_inbox', {}, C.t)).length, 1, 'unblocked: back');

  // --- my links, and stopping one
  let mine = await rpc('gd_days_mine', {}, A.t);
  assert.equal(mine.length, 2); assert.equal(mine[0].code, l1.code, 'newest first');
  const ms = mine.find(x => x.code === s.code);
  assert.deepEqual([ms.n, ms.to, ms.added, ms.stopped, ms.names], [2, 2, 1, false, ['Push', 'Pull']]);
  await fails('gd_days_stop', { p_code: s.code }, B.t, /not yours/);
  assert.equal(await rpc('gd_days_stop', { p_code: s.code.toLowerCase() }, A.t), true);
  await fails('gd_days_stop', { p_code: s.code }, A.t, /already stopped/);
  await fails('gd_days_get', { p_code: s.code }, null, /stopped or does not exist/);
  assert.deepEqual(await rpc('gd_days_inbox', {}, C.t), [], 'a stopped link leaves the inbox too');
  mine = await rpc('gd_days_mine', {}, A.t);
  assert.equal(mine.find(x => x.code === s.code).stopped, true);
  assert.deepEqual(await rpc('gd_days_mine', {}, D.t), []);

  // --- the link page sends the phone into the app
  const go = await rpc('gd_days_go', { c: 'ab-cd ef' });
  assert.match(go, /Add shared days below your days, and type ABCDEF$/);
  const hdr = await m.db.transaction(async tx => { await tx.query("select public.gd_days_go('k7q2m9xabc')"); return (await tx.query("select current_setting('response.headers', true) as h, current_setting('response.status', true) as s")).rows[0]; });
  assert.equal(hdr.s, '302'); assert.match(hdr.h, /gymday:\/\/days\/K7Q2M9XABC/);

  // --- doors: tables closed; anon may only open links; inner helpers closed to everyone
  const priv = (await m.db.query(`select has_table_privilege('authenticated', 'public.gd_day_shares', 'select') a, has_table_privilege('anon', 'public.gd_day_inbox', 'select') b,
     has_function_privilege('anon', 'public.gd_days_share(jsonb, uuid[])', 'execute') c, has_function_privilege('anon', 'public.gd_days_inbox()', 'execute') d,
     has_function_privilege('anon', 'public.gd_days_get(text)', 'execute') e, has_function_privilege('anon', 'public.gd_days_go(text)', 'execute') f,
     has_function_privilege('authenticated', 'public.gdx_days_clean(jsonb)', 'execute') g, has_function_privilege('authenticated', 'public.gd_days_share(jsonb, uuid[])', 'execute') h`)).rows[0];
  assert.deepEqual(priv, { a: false, b: false, c: false, d: false, e: true, f: true, g: false, h: true });
  await fails('gd_days_inbox', {}, null, /Not signed in|permission denied/);

  // --- a busy sharer is slowed down
  await m.db.query(`insert into gd_day_shares (code, user_id, days, n) select 'TEST' || translate(lpad(g::text, 6, 'Z'), '0123456789', 'ABCDEFGHJK'), $1, '[]'::jsonb, 1 from generate_series(1, 60) g`, [D.id]);
  await fails('gd_days_share', { p_days: [pull] }, D.t, /shared a lot today/);

  // --- deleting an account takes its links and inbox with it
  await rpc('gd_delete_account', {}, A.t);
  assert.equal((await m.db.query('select count(*)::int n from gd_day_shares where user_id = $1', [A.id])).rows[0].n, 0);
  assert.equal((await m.db.query('select count(*)::int n from gd_day_inbox where from_user = $1', [A.id])).rows[0].n, 0);
  await m.close();
  console.log(label + ': all passed');
}

run('days').catch(e => { console.error(e); process.exit(1); });
