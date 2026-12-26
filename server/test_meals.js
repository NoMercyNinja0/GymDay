// Clubs: who reacted, who ate a shared meal too, and Ask's second look being tied to a first one. Run: node test_meals.js
const path = require('path');
const fs = require('fs');
const L = f => path.join(__dirname, f);
const { createMock } = require('./server');
const assert = require('assert');
const SVC = 'service-role-test';

(async () => {
  const m = await createMock();
  const H = t => Object.assign({ apikey: 'k', 'content-type': 'application/json' }, t ? { authorization: 'Bearer ' + t } : {});
  const post = async (p, body, t) => { const r = await fetch(m.url + p, { method: 'POST', headers: H(t), body: JSON.stringify(body || {}) }); const tx = await r.text(); let b = null; try { b = JSON.parse(tx); } catch (e) { b = tx; } return { status: r.status, body: b }; };
  const rpc = async (fn, args, t) => { const r = await post('/rest/v1/rpc/' + fn, args, t); if (r.status !== 200) throw Object.assign(new Error((r.body && r.body.message) || String(r.status)), { status: r.status, code: r.body && r.body.code }); return r.body; };
  const fails = async (fn, args, t, re) => { try { await rpc(fn, args, t); } catch (e) { assert.match(e.message || '', re, fn + ': ' + e.message); return e; } assert.fail(fn + ' should have failed'); };
  const sql = async (q, args) => (await post('/__test/sql', { q, args })).body;
  const code = async email => (await post('/__test/code', { email })).body.code;
  const signin = async email => { await post('/auth/v1/otp', { email, create_user: true }); const r = await post('/auth/v1/verify', { type: 'email', email, token: await code(email) }); return { t: r.body.access_token, id: r.body.user.id }; };
  const names = arr => (arr || []).map(x => x.name);
  let n = 0; const ok = name => console.log('meals: ' + name + ': ok', ++n);
  try {
    const A = await signin('a120@x.io'), B = await signin('b120@x.io'), C = await signin('c120@x.io'), D = await signin('d120@x.io'), E = await signin('e120@x.io');
    await rpc('gd_set_profile', { p_name: 'Asha', p_share: 'all' }, A.t);
    await rpc('gd_set_profile', { p_name: 'Bala', p_share: 'all' }, B.t);
    await rpc('gd_set_profile', { p_name: 'Chitra', p_share: 'all' }, C.t);
    await rpc('gd_set_profile', { p_name: 'Dev', p_share: 'all' }, D.t);
    await rpc('gd_set_profile', { p_name: 'Esha', p_share: 'all' }, E.t);
    // club 1: Asha, Bala, Chitra. Club 2: Asha and Dev (Dev shares a club with Asha only). Esha: in no club with anyone.
    const c1 = await rpc('gd_create_club', { p_name: 'Iron 120' }, A.t);
    for (const X of [B, C]) await rpc('gd_join_club', { p_code: c1.code }, X.t);
    const c2 = await rpc('gd_create_club', { p_name: 'Run 120' }, A.t);
    await rpc('gd_join_club', { p_code: c2.code }, D.t);
    const WEEK = new Date(Date.now() - 6 * 864e5).toISOString();
    await rpc('gd_share_workouts', { p_items: [{ id: 'a0', started_at: new Date(Date.now() - 3600e3).toISOString(), gym_ms: 3600000, day_name: 'Push', ex_count: 3, set_count: 10, volume: 4000, prs: 0, lifted: 4000 }] }, A.t);

    // 1. who reacted to a workout
    await rpc('gd_react', { p_owner: A.id, p_workout: 'a0', p_kind: 'clap' }, B.t);
    await new Promise(r => setTimeout(r, 15));
    await rpc('gd_react', { p_owner: A.id, p_workout: 'a0', p_kind: 'fire' }, C.t);
    await new Promise(r => setTimeout(r, 15));
    const rd = await rpc('gd_react', { p_owner: A.id, p_workout: 'a0', p_kind: 'strong' }, D.t);
    assert.deepEqual(names(rd.who), ['Dev', 'Asha'].filter(x => x === 'Dev'), "Dev sees only himself among the reactors (he shares no club with Bala or Chitra)");
    assert.equal(rd.cheers, 3, 'the count is everyone');
    const feed = async (X, club) => { const r = await rpc('gd_club', { p_club: club.id, p_week: WEEK }, X.t); return (r.feed || []).find(f => f.id === 'a0'); };
    let f = await feed(B, c1);
    assert.ok(f, 'the workout is in the club feed');
    assert.deepEqual(names(f.who), ['Chitra', 'Bala'], 'Bala sees Chitra and himself, newest first, not Dev');
    assert.equal(f.who.find(x => x.name === 'Bala').me, true); assert.equal(f.who.find(x => x.name === 'Chitra').kind, 'fire');
    assert.equal(f.cheers, 3); assert.equal(f.reactions.strong, 1, 'counts keep everyone');
    f = await feed(A, c1);
    assert.deepEqual(names(f.who), ['Dev', 'Chitra', 'Bala'], 'Asha shares a club with all three');
    for (const k of ['user_id', 'name', 'avatar_at', 'kind', 'me']) assert.ok(k in f.who[0], 'face has ' + k);
    // blocked people never show
    await rpc('gd_block', { p_user: C.id, p_on: true }, B.t);
    f = await feed(B, c1); assert.deepEqual(names(f.who), ['Bala'], 'Bala blocked Chitra: not among his faces');
    f = await feed(C, c1); assert.ok(!names(f.who).includes('Bala'), 'either way');
    await rpc('gd_block', { p_user: C.id, p_on: false }, B.t);
    ok('who reacted to a workout');

    // 2. meals: who reacted, who ate this too (posts)
    const day = new Date().toISOString().slice(0, 10);
    await rpc('gd_set_food_share', { p_on: true, p_since: day }, A.t);
    await rpc('gd_share_food', { p_days: [{ day, n: 3, kcal: 2100, p: 130, c: 220, f: 70, fib: 30, pg: true, hg: 3, ha: 0, hr: 0, meals: [{ m: 'Lunch', items: [{ n: 'Idli', k: 300 }] }, { m: 'Dinner', items: [{ n: 'Dosa', k: 400 }] }] }] }, A.t);
    const mp = await rpc('gd_meal_post', { p_day: day, p_meal: 'Lunch', p_items: [{ n: 'Idli', k: 300, p: 10, c: 60, f: 2 }], p_note: '', p_photo: null }, A.t);
    const post1 = mp.id;
    await rpc('gd_meal_react', { p_post: post1, p_kind: 'heart' }, B.t);
    let r = await rpc('gd_meal_ate', { p_post: post1, p_owner: null, p_day: null, p_meal: null }, B.t);
    assert.deepEqual(names(r.too), ['Bala']); assert.equal(r.too_n, 1); assert.equal(r.too_me, true); assert.deepEqual(names(r.who), ['Bala']);
    await rpc('gd_meal_ate', { p_post: post1, p_owner: null, p_day: null, p_meal: null }, B.t);
    r = await rpc('gd_meal_ate', { p_post: post1, p_owner: null, p_day: null, p_meal: null }, C.t);
    assert.equal(r.too_n, 2, 'marking twice counts once'); assert.deepEqual(names(r.too), ['Chitra', 'Bala']);
    await fails('gd_meal_ate', { p_post: post1, p_owner: null, p_day: null, p_meal: null }, A.t, /your own meal/);
    await fails('gd_meal_ate', { p_post: post1, p_owner: null, p_day: null, p_meal: null }, E.t, /no longer shared/);
    await fails('gd_meal_ate', { p_post: post1, p_owner: null, p_day: null, p_meal: null }, null, /sign in|permission|denied|JWT|42501|401/i);
    const cf = await rpc('gd_club_food', { p_club: c1.id, p_day: day, p_week: day }, B.t);
    const pp = (cf.posts || []).find(x => x.id === post1);
    assert.ok(pp, 'the post is in the club food'); assert.deepEqual(names(pp.too), ['Chitra', 'Bala']); assert.equal(pp.too_n, 2); assert.equal(pp.too_me, true); assert.deepEqual(names(pp.who), ['Bala']);
    assert.equal(pp.reactions.heart, 1, 'older fields as before');
    r = await rpc('gd_meal_ate', { p_post: post1, p_owner: null, p_day: null, p_meal: null, p_on: false }, B.t);
    assert.equal(r.too_n, 1); assert.equal(r.too_me, false); assert.deepEqual(names(r.too), ['Chitra']);
    ok('who reacted to a meal and who ate it too');

    // 3. a meal of a shared day
    r = await rpc('gd_meal_ate', { p_post: null, p_owner: A.id, p_day: day, p_meal: 'Dinner' }, B.t);
    assert.equal(r.too_n, 1); assert.equal(r.meal, 'Dinner'); assert.deepEqual(names(r.too), ['Bala']);
    await rpc('gd_meal_ate', { p_post: null, p_owner: A.id, p_day: day, p_meal: 'Dinner' }, C.t);
    await fails('gd_meal_ate', { p_post: null, p_owner: A.id, p_day: '2020-01-01', p_meal: 'Dinner' }, B.t, /no longer shared/);
    await fails('gd_meal_ate', { p_post: null, p_owner: A.id, p_day: day, p_meal: '' }, B.t, /Which meal/);
    await fails('gd_meal_ate', { p_post: null, p_owner: B.id, p_day: day, p_meal: 'Dinner' }, B.t, /your own meal/);
    await fails('gd_meal_ate', { p_post: null, p_owner: A.id, p_day: day, p_meal: 'Dinner' }, E.t, /no longer shared/);
    let dd = await rpc('gd_meal_ate_day', { p_club: c1.id, p_day: day }, B.t);
    assert.equal(dd.length, 1); assert.equal(dd[0].owner_id, A.id); assert.equal(dd[0].meal, 'Dinner'); assert.equal(dd[0].too_n, 2); assert.deepEqual(names(dd[0].too), ['Chitra', 'Bala']);
    dd = await rpc('gd_meal_ate_day', { p_club: c2.id, p_day: day }, D.t);
    assert.equal(dd.length, 1); assert.equal(dd[0].too_n, 2, 'Dev sees the count'); assert.deepEqual(names(dd[0].too), [], 'but not the faces of people he shares no club with');
    await fails('gd_meal_ate_day', { p_club: c1.id, p_day: day }, E.t, /not in this club/);
    // Asha stops sharing food: her day's marks are no longer listed, and new marks are refused
    await rpc('gd_set_food_share', { p_on: false, p_since: day }, A.t);
    dd = await rpc('gd_meal_ate_day', { p_club: c1.id, p_day: day }, B.t); assert.equal(dd.length, 0);
    await fails('gd_meal_ate', { p_post: null, p_owner: A.id, p_day: day, p_meal: 'Lunch' }, B.t, /no longer shared/);
    await rpc('gd_set_food_share', { p_on: true, p_since: day }, A.t);
    // the marks go with an account
    await sql('delete from auth.users where id = $1', [C.id]);
    dd = await rpc('gd_meal_ate_day', { p_club: c1.id, p_day: day }, B.t); assert.equal(dd[0].too_n, 1, "Chitra's mark went with her account");
    // a post that is gone (stopping food sharing takes the posts down) takes its marks with it
    assert.equal((await sql('select count(*)::int as n from gd_meal_posts where id = $1', [post1]))[0].n, 0, 'stopping food sharing took the post down');
    assert.equal((await sql('select count(*)::int as n from gd_meal_ate where post_id = $1', [post1]))[0].n, 0, 'and its marks');
    const mp2 = await rpc('gd_meal_post', { p_day: day, p_meal: 'Dinner', p_items: [{ n: 'Dosa', k: 400, p: 8, c: 70, f: 9 }], p_note: '', p_photo: null }, A.t);
    await rpc('gd_meal_ate', { p_post: mp2.id, p_owner: null, p_day: null, p_meal: null }, B.t);
    await rpc('gd_meal_unpost', { p_id: mp2.id }, A.t);
    assert.equal((await sql('select count(*)::int as n from gd_meal_ate where post_id = $1', [mp2.id]))[0].n, 0, 'a post taken down takes its marks');
    // nobody reads the table directly
    for (const X of [A, B]) { const t = await fetch(m.url + '/rest/v1/gd_meal_ate?select=*', { headers: H(X.t) }); assert.ok(t.status !== 200 || (await t.json()).length === 0); }
    ok('a meal of a shared day');

    // 4. Ask: a lookup answer only after a lookup was asked for
    await fails('gds_ask_more2', { p_uid: B.id }, SVC, /Ask that again/);
    assert.equal(await rpc('gds_ask_look', { p_uid: B.id }, SVC), 1);
    assert.equal(await rpc('gds_ask_more2', { p_uid: B.id }, SVC), 1, 'one lookup asked for, one answer');
    await fails('gds_ask_more2', { p_uid: B.id }, SVC, /Ask that again/);
    await rpc('gds_ask_look', { p_uid: B.id }, SVC); await rpc('gds_ask_look', { p_uid: B.id }, SVC);
    assert.equal(await rpc('gds_ask_more2', { p_uid: B.id }, SVC), 2); assert.equal(await rpc('gds_ask_more2', { p_uid: B.id }, SVC), 3);
    await fails('gds_ask_more2', { p_uid: B.id }, SVC, /Ask that again/);
    for (const fn of ['gds_ask_look', 'gds_ask_more2']) { await fails(fn, { p_uid: B.id }, B.t, /permission|denied|42501|403/i); await fails(fn, { p_uid: B.id }, null, /permission|denied|JWT|42501|401/i); }
    // the 30-a-day limit still holds through gds_ask_more
    await sql("update gd_ask_more set n = 30 where user_id = $1", [B.id]); await sql("update gd_ask_looks set n = 40 where user_id = $1", [B.id]);
    await fails('gds_ask_more2', { p_uid: B.id }, SVC, /all the lookups/);
    // an account with no daily limit is not held up by the check
    await sql('insert into public.gd_ai_free (user_id) values ($1) on conflict do nothing', [A.id]);
    assert.equal(await rpc('gds_ask_more2', { p_uid: A.id }, SVC), 1);
    ok("Ask's lookup check");

    console.log(`all ${n} parts ok`);
  } finally { await m.close(); }
})().catch(e => { console.error(e); process.exit(1); });
