// "How is GymDay so far?": who may answer, who may read the answers, and that they go with the account. Run: node test_feedback.js
const { createMock } = require('./server');
const assert = require('assert');

(async () => {
  const m = await createMock();
  const H = t => Object.assign({ apikey: 'k', 'content-type': 'application/json' }, t ? { authorization: 'Bearer ' + t } : {});
  const post = async (p, body, t) => { const r = await fetch(m.url + p, { method: 'POST', headers: H(t), body: JSON.stringify(body || {}) }); const tx = await r.text(); return { status: r.status, body: tx ? JSON.parse(tx) : null }; };
  const rpc = async (fn, args, t) => { const r = await post('/rest/v1/rpc/' + fn, args, t); if (r.status !== 200) throw Object.assign(new Error((r.body && r.body.message) || String(r.status)), { status: r.status }); return r.body; };
  const fails = async (fn, args, t, re) => { try { await rpc(fn, args, t); } catch (e) { assert.match(e.message || '', re, fn + ': ' + e.message); return e; } assert.fail(fn + ' should have failed'); };
  const code = async email => (await post('/__test/code', { email })).body.code;
  const signin = async email => { await post('/auth/v1/otp', { email, create_user: true }); const r = await post('/auth/v1/verify', { type: 'email', email, token: await code(email) }); return { t: r.body.access_token, id: r.body.user.id }; };
  const q = async (sql, args) => (await m.db.query(sql, args)).rows;
  try {
    const a = await signin('ana@example.com'), b = await signin('ben@example.com'), c = await signin('cara@example.com');
    await fails('gd_feedback_send', { p_face: 3 }, null, /./);
    assert.deepEqual(await rpc('gd_feedback_send', { p_face: 3, p_say: '  Love the\nfood page ', p_app: '1.75.0 (113)', p_os: 'android' }, a.t), { ok: true });
    for (const p_face of [0, 4, null]) await fails('gd_feedback_send', { p_face }, b.t, /one of the three/);
    await rpc('gd_feedback_send', { p_face: 1, p_say: 'x'.repeat(400), p_app: '<b>1.75.0</b>', p_os: 'toaster' }, b.t); await rpc('gd_feedback_send', { p_face: 2 }, b.t); await rpc('gd_feedback_send', { p_face: 2 }, b.t);
    await fails('gd_feedback_send', { p_face: 2 }, b.t, /enough for one day/);
    const rows = await q('select face, say, app, os from gd_feedback order by id'); assert.deepEqual(rows[0], { face: 3, say: 'Love the food page', app: '1.75.0 (113)', os: 'android' }); assert.equal(rows[1].say.length, 300); assert.equal(rows[1].os, '');

    await fails('gd_feedback_list', {}, a.t, /Only the person who looks after GymDay/);
    await q('insert into gd_admins (user_id) values ($1) on conflict do nothing', [c.id]);
    const l = await rpc('gd_feedback_list', { p_limit: 3 }, c.t); assert.equal(l.items.length, 3); assert.equal(l.more, true); assert.deepEqual(l.n, { good: 1, okay: 2, bad: 1 });
    assert.deepEqual(Object.keys(l.items[0]).sort(), ['app', 'at', 'face', 'id', 'os', 'say'], 'no names and no account ids');
    const old = await rpc('gd_feedback_list', { p_before: l.items[2].id }, c.t); assert.equal(old.items.length, 1); assert.equal(old.more, false);

    await rpc('gd_delete_account', {}, b.t); assert.equal((await q('select count(*)::int as n from gd_feedback'))[0].n, 1, 'the answers go with the account');
    console.log('test_feedback: all passed'); await m.close(); process.exit(0);
  } catch (e) { console.error('FAILED', e); await m.close(); process.exit(1); }
})();
