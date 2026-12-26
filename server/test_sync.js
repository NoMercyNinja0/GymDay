// The copy of a person's log: saving, two phones, someone else's data, tables that nobody can read directly, and deleting the account. Run: node test_sync.js
const { createMock } = require('./server');
const assert = require('assert');

(async () => {
  const m = await createMock();
  const H = t => Object.assign({ apikey: 'k', 'content-type': 'application/json' }, t ? { authorization: 'Bearer ' + t } : {});
  const post = async (p, body, t) => { const r = await fetch(m.url + p, { method: 'POST', headers: H(t), body: JSON.stringify(body || {}) }), tx = await r.text(); let b = null; try { b = JSON.parse(tx); } catch (e) { b = tx; } return { status: r.status, body: b }; };
  const rpc = async (fn, args, t) => { const r = await post('/rest/v1/rpc/' + fn, args, t); if (r.status !== 200) throw Object.assign(new Error((r.body && r.body.message) || String(r.status)), { status: r.status }); return r.body; };
  const fails = async (fn, args, t, re) => { try { await rpc(fn, args, t); } catch (e) { assert.match(e.message || '', re, fn + ': ' + e.message); return; } assert.fail(fn + ' should have failed'); };
  const signin = async email => { await post('/auth/v1/otp', { email, create_user: true }); const c = (await post('/__test/code', { email })).body.code, r = await post('/auth/v1/verify', { type: 'email', email, token: c }); return { t: r.body.access_token, id: r.body.user.id }; };
  let n = 0; const ok = t => console.log('sync: ' + t + ': ok', ++n);
  try {
    const A = await signin('asha@example.com'), B = await signin('bala@example.com');
    // signed out: nothing
    for (const fn of ['gd_load', 'gd_rev', 'gd_profile']) await fails(fn, {}, null, /sign|permission|denied/i);
    await fails('gd_save', { p_data: { v: 1 }, p_base: 0 }, null, /sign|permission|denied/i); ok('signed out, nothing is read or saved');
    // saved, read back, and only by its owner
    const first = await rpc('gd_save', { p_data: { v: 1, workouts: [{ id: 'w1' }] }, p_base: 0 }, A.t), back = await rpc('gd_load', {}, A.t);
    assert.equal(first.ok, true); assert.equal(+first.rev, 1); assert.deepEqual(back.data, { v: 1, workouts: [{ id: 'w1' }] }); assert.equal(+back.rev, 1);
    const other = await rpc('gd_load', {}, B.t); assert.ok(!other || !other.data, 'someone else sees none of it'); ok('saved, and read back only by its owner');
    // two phones: the one that is behind is told so, and nothing is overwritten
    const second = await rpc('gd_save', { p_data: { v: 2 }, p_base: 1 }, A.t); assert.equal(+second.rev, 2);
    const late = await rpc('gd_save', { p_data: { v: 'late' }, p_base: 1 }, A.t); assert.equal(late.ok, false); assert.deepEqual((await rpc('gd_load', {}, A.t)).data, { v: 2 }); assert.equal(+(await rpc('gd_rev', {}, A.t)), 2); ok('a phone that is behind never overwrites');
    // nobody reads a table directly, and every table has row level security on
    const tabs = (await m.db.query("select c.relname as t, c.relrowsecurity as rls from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r'")).rows; assert.ok(tabs.length > 30); assert.ok(tabs.every(x => x.rls), 'row level security is on everywhere');
    const open = (await m.db.query("select c.relname as t from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r' and (has_table_privilege('anon', c.oid, 'select, insert, update, delete') or has_table_privilege('authenticated', c.oid, 'select, insert, update, delete'))")).rows; assert.deepEqual(open, []); ok(tabs.length + ' tables, none open');
    const loose = (await m.db.query("select p.oid::regprocedure::text as f from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)")).rows; assert.deepEqual(loose, [], 'every function that runs with the owner’s rights names its search path'); ok('every function names where it looks');
    // deleting the account takes everything with it
    await rpc('gd_set_profile', { p_name: 'Asha', p_share: 'all' }, A.t); await rpc('gd_create_club', { p_name: 'Iron Crew' }, A.t); await rpc('gd_delete_account', {}, A.t);
    for (const t of tabs) { const cols = (await m.db.query("select column_name as c from information_schema.columns where table_schema = 'public' and table_name = $1 and data_type = 'uuid'", [t.t])).rows; for (const { c } of cols) assert.equal((await m.db.query(`select count(*)::int as n from public.${t.t} where ${c} = $1`, [A.id])).rows[0].n, 0, t.t + '.' + c); } ok('a deleted account leaves nothing');
    console.log('all ' + n + ' parts ok'); await m.close(); process.exit(0);
  } catch (e) { console.error('FAILED', e); await m.close(); process.exit(1); }
})();
