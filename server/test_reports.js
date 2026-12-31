// What was reported stays out of sight until it is looked at, how many reports wait, and the list for the email about them.
// Asha, Bala, Chitra and Dev are in club 1; Esha is in no club; Farah looks after GymDay. Run: node test_reports.js
const crypto = require('crypto');
const { createMock } = require('./server');
const assert = require('assert');
const JPG = n => 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), crypto.randomBytes(n)]).toString('base64');
const WEBP = n => 'data:image/webp;base64,' + Buffer.concat([Buffer.from('RIFF'), crypto.randomBytes(4), Buffer.from('WEBP'), crypto.randomBytes(n)]).toString('base64');

(async () => {
  const m = await createMock();
  const H = t => Object.assign({ apikey: 'k', 'content-type': 'application/json' }, t ? { authorization: 'Bearer ' + t } : {});
  const post = async (p, body, t) => { const r = await fetch(m.url + p, { method: 'POST', headers: H(t), body: JSON.stringify(body || {}) }); const tx = await r.text(); let b = null; try { b = JSON.parse(tx); } catch (e) { b = tx; } return { status: r.status, body: b }; };
  const rpc = async (fn, args, t) => { const r = await post('/rest/v1/rpc/' + fn, args, t); if (r.status !== 200) throw Object.assign(new Error((r.body && r.body.message) || String(r.status)), { status: r.status, code: r.body && r.body.code }); return r.body; };
  const fails = async (fn, args, t, re) => { try { await rpc(fn, args, t); } catch (e) { assert.match(e.message || '', re, fn + ': ' + e.message); return e; } assert.fail(fn + ' should have failed'); };
  const sql = async (q, args) => { const r = await post('/__test/sql', { q, args }); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300)); return r.body; };
  const signin = async email => { await post('/auth/v1/otp', { email, create_user: true }); const c = (await post('/__test/code', { email })).body.code; const r = await post('/auth/v1/verify', { type: 'email', email, token: c }); return { t: r.body.access_token, id: r.body.user.id }; };
  let n = 0; const ok = name => console.log('test_reports ' + name + ': ok', ++n);
  const HOUR = 3600e3, ago = h => new Date(Date.now() - h * HOUR).toISOString();
  const w = (id, h, o) => Object.assign({ id, started_at: ago(h), gym_ms: 3000000, day_name: 'Push', ex_count: 5, set_count: 15, volume: 6000, prs: 1, lifted: 4100, detail: { items: [{ name: 'Bench press', text: '3 sets', ex: 'bb-bench', n: 3, r: 8 }] } }, o || {});
  const put = (X, ph) => rpc('gd_post_photo_put', { p_photo: ph || JPG(9000), p_w: 1080, p_h: 1350, p_tiny: JPG(300) }, X.t);
  const save = (X, workout, words, photos, club) => rpc('gd_post_save', { p_workout: workout, p_words: words || '', p_photos: photos || [], p_club: club || null }, X.t);
  const list = (X, o) => rpc('gd_posts', Object.assign({ p_before: null, p_limit: 12, p_club: null, p_user: null }, o || {}), X.t);
  const find = (r, owner, id) => r.items.find(x => x.owner_id === owner.id && x.id === id);
  const count = async t => +(await sql(`select count(*)::int as n from ${t}`))[0].n;
  try {
    const A = await signin('a@x.io'), B = await signin('b@x.io'), C = await signin('c@x.io'), D = await signin('d@x.io'), E = await signin('e@x.io'), F = await signin('f@x.io');
    for (const [X, name] of [[A, 'Asha'], [B, 'Bala'], [C, 'Chitra'], [D, 'Dev'], [E, 'Esha'], [F, 'Farah']]) await rpc('gd_set_profile', { p_name: name, p_share: 'all' }, X.t);
    const c1 = await rpc('gd_create_club', { p_name: 'Iron Club' }, A.t); for (const X of [B, C, D]) await rpc('gd_join_club', { p_code: c1.code }, X.t);
    await rpc('gd_share_workouts', { p_items: [w('a1', 2), w('a2', 26)] }, A.t); await rpc('gd_share_workouts', { p_items: [w('b1', 5)] }, B.t);
    const hid = X => rpc('gd_hidden', {}, X.t), wait = X => rpc('gd_reports_n', {}, X.t), say = (X, kind, item, why) => rpc('gd_report', { p_kind: kind, p_club: c1.id, p_user: null, p_item: item, p_reason: why || 'Spam' }, X.t);
    for (const X of [A, B, C, D, E]) assert.deepEqual(await hid(X), [], 'nothing reported: nothing hidden'); assert.equal(await wait(A), 0);
    await sql('insert into gd_admins (user_id) values ($1) on conflict do nothing', [F.id]); assert.equal(await wait(F), 0);
    ok('nothing reported');

    // a post: one report is not enough, two are; the same person twice counts once; the writer and strangers get nothing
    const p1 = await put(A); const it = await save(A, 'a1', 'Hello', [p1]), pid = it.post.id;
    await say(B, 'post', pid); assert.equal((await say(B, 'post', pid)).already, true); for (const X of [A, B, C, D]) assert.deepEqual(await hid(X), [], 'one person');
    assert.equal(await wait(F), 1, 'one waits'); assert.equal(await wait(B), 0, 'only the person who looks after GymDay hears the number');
    await say(C, 'post', pid); for (const X of [B, C, D]) assert.deepEqual(await hid(X), [pid], 'two people: hidden for everyone in the club'); assert.deepEqual(await hid(A), [], 'whoever wrote it is not told'); assert.deepEqual(await hid(E), [], 'someone in no club with her: nothing');
    assert.equal(await wait(F), 2);
    // looked at, nothing wrong: one closed leaves one person, both closed: it is back
    const open = async () => (await rpc('gd_reports_page', { p_after: null, p_limit: 20 }, F.t)).items; let l = await open(); await rpc('gd_report_done', { p_id: l[0].id, p_action: 'none' }, F.t); assert.deepEqual(await hid(D), []); l = await open(); await rpc('gd_report_done', { p_id: l[0].id, p_action: 'none' }, F.t); assert.deepEqual(await hid(D), []); assert.equal(await wait(F), 0);
    ok('a post reported by two people, and shown again when nothing is wrong with it');

    // one report is enough for what can't wait
    await save(A, 'a2', 'Again', []); const p2 = find(await list(B), A, 'a2').post.id; await say(D, 'post', p2, 'Someone in it did not agree'); assert.deepEqual(await hid(B), [p2]); assert.deepEqual(await hid(A), []);
    const msg = (await rpc('gd_chat_send', { p_club: c1.id, p_body: 'a message' }, B.t)).messages; const mid = msg[msg.length - 1].id; await say(C, 'message', mid, 'Sexual or violent'); assert.deepEqual((await hid(A)).slice().sort(), [mid].sort(), 'Asha: Bala’s message, not her own post'); assert.deepEqual((await hid(D)).slice().sort(), [mid, p2].sort());
    // someone who left the club has nothing of it
    await rpc('gd_leave_club', { p_club: c1.id }, D.t).catch(async () => { await sql('delete from gd_club_members where user_id = $1', [D.id]); }); assert.deepEqual(await hid(D), []);
    // taken down: the report is closed and the thing is gone
    l = await open(); for (const x of l) await rpc('gd_report_done', { p_id: x.id, p_action: 'delete' }, F.t); assert.deepEqual(await hid(A), []); assert.equal(await wait(F), 0); assert.equal(find(await list(B), A, 'a2').post, null);
    ok('one report for what can’t wait, and taken down');

    // a person, a club or an AI answer that is reported hides nothing
    await rpc('gd_report', { p_kind: 'user', p_club: c1.id, p_user: A.id, p_item: null, p_reason: 'Sexual or violent' }, B.t); await rpc('gd_report', { p_kind: 'ai', p_reason: 'Offensive or harmful', p_body: 'x' }, B.t); assert.deepEqual(await hid(B), []); assert.equal(await wait(F), 2);
    // the email's list: each report once, only for the server itself
    for (const fn of ['gd_report_mail_take', 'gd_report_mail_back']) await fails(fn, fn === 'gd_report_mail_take' ? {} : { p_ids: [] }, B.t, /permission denied|not allowed|could not find/i);
    const take = async () => (await sql('select public.gd_report_mail_take() as v'))[0].v; let q = await take(); assert.equal(q.length, 2, 'the two that wait'); assert.deepEqual(Object.keys(q[0]).sort(), ['id', 'kind', 'reason'], 'no names, no words'); assert.deepEqual(await take(), [], 'once');
    await sql('select public.gd_report_mail_back(array[$1]::uuid[])', [q[1].id]); assert.deepEqual((await take()).map(x => x.id), [q[1].id], 'what could not be sent comes again');
    await sql("insert into gd_reports (reporter, kind, reason, done_at, mailed_at) select $1, 'ai', 'x', now(), now() - (g || ' minutes')::interval from generate_series(1, 30) g", [C.id]); await rpc('gd_report', { p_kind: 'ai', p_reason: 'Something else', p_body: 'y' }, D.t); assert.deepEqual(await take(), [], 'at most 30 emails a day'); await sql("delete from gd_reports where reason = 'x'"); assert.equal((await take()).length, 1); await sql("delete from gd_reports where reporter = $1", [D.id]);
    ok('the list for the email');
    // not signed in
    for (const fn of ['gd_hidden', 'gd_reports_n']) { let bad = null; try { await rpc(fn, {}, null); } catch (e) { bad = e; } assert.ok(bad, fn + ' needs an account'); }
    ok('people, clubs and AI answers hide nothing; nobody without an account');

    console.log('test_reports: ' + n + ' parts ok');
  } catch (e) { console.error('test_reports FAIL', e.message, String(e.stack).split('\n').slice(1, 4).join(' | ')); process.exitCode = 1; } finally { await m.close(); }
})();
