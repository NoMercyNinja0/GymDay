// Clubs' Posts: a finished workout with photos and words, who may see it, likes and comments, limits, and how fast the list is. Run: node test_posts.js
// Asha, Bala and Chitra are in club 1; Asha and Dev in club 2; Esha is in no club; Farah joins club 1 later.
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const L = f => path.join(__dirname, f);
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
  let n = 0; const ok = name => console.log('posts: ' + name + ': ok', ++n);
  const HOUR = 3600e3, ago = h => new Date(Date.now() - h * HOUR).toISOString();
  const w = (id, h, o) => Object.assign({ id, started_at: ago(h), gym_ms: 3000000, day_name: 'Push', ex_count: 5, set_count: 15, volume: 6000, prs: 1, lifted: 4100, detail: { items: [{ name: 'Bench press', text: '3 sets', ex: 'bb-bench', n: 3, r: 8 }] } }, o || {});
  const put = (X, ph) => rpc('gd_post_photo_put', { p_photo: ph || JPG(9000), p_w: 1080, p_h: 1350, p_tiny: JPG(300) }, X.t);
  const save = (X, workout, words, photos, club) => rpc('gd_post_save', { p_workout: workout, p_words: words || '', p_photos: photos || [], p_club: club || null }, X.t);
  const list = (X, o) => rpc('gd_posts', Object.assign({ p_before: null, p_limit: 12, p_club: null, p_user: null }, o || {}), X.t);
  const find = (r, owner, id) => r.items.find(x => x.owner_id === owner.id && x.id === id);
  const count = async t => +(await sql(`select count(*)::int as n from ${t}`))[0].n;
  try {
    const A = await signin('a121@x.io'), B = await signin('b121@x.io'), C = await signin('c121@x.io'), D = await signin('d121@x.io'), E = await signin('e121@x.io'), F = await signin('f121@x.io');
    for (const [X, name] of [[A, 'Asha'], [B, 'Bala'], [C, 'Chitra'], [D, 'Dev'], [E, 'Esha'], [F, 'Farah']]) await rpc('gd_set_profile', { p_name: name, p_share: 'all' }, X.t);
    const c1 = await rpc('gd_create_club', { p_name: 'Iron 121' }, A.t); for (const X of [B, C]) await rpc('gd_join_club', { p_code: c1.code }, X.t);
    const c2 = await rpc('gd_create_club', { p_name: 'Run 121' }, A.t); await rpc('gd_join_club', { p_code: c2.code }, D.t);
    await rpc('gd_share_workouts', { p_items: [w('a1', 2), w('a2', 26, { day_name: 'Pull' }), w('a3', 50, { day_name: 'Legs' })] }, A.t);
    await rpc('gd_share_workouts', { p_items: [w('b1', 5), w('b2', 30)] }, B.t);
    await rpc('gd_share_workouts', { p_items: [w('e1', 1)] }, E.t);

    // 1. the list without any post: every workout, newest first, with what a club's feed has
    let r = await list(B);
    assert.deepEqual(r.items.map(x => x.id), ['a1', 'b1', 'a2', 'b2', 'a3'], 'newest first, from everyone in my clubs, mine too'); assert.equal(r.more, false);
    for (const k of ['owner_id', 'id', 'name', 'avatar_at', 'me', 'started_at', 'gym_ms', 'day_name', 'ex_count', 'set_count', 'detail', 'volume', 'lifted', 'prs', 'comments', 'last', 'post', 'reactions', 'mine', 'who', 'at']) assert.ok(k in r.items[0], 'has ' + k);
    assert.equal(r.items[0].post, null); assert.equal(find(r, B, 'b1').me, true); assert.equal(find(r, A, 'a1').me, false);
    assert.deepEqual((await list(E)).items, [], 'in no club: nothing, not even her own');
    assert.deepEqual((await list(D)).items.map(x => x.id), ['a1', 'a2', 'a3'], 'Dev sees Asha only');
    // pages
    r = await list(B, { p_limit: 2 }); assert.equal(r.items.length, 2); assert.equal(r.more, true);
    const r2 = await list(B, { p_limit: 2, p_before: r.items[1].at }); assert.deepEqual(r2.items.map(x => x.id), ['a2', 'b2']); assert.equal(r2.more, true);
    const r3 = await list(B, { p_limit: 2, p_before: r2.items[1].at }); assert.deepEqual(r3.items.map(x => x.id), ['a3']); assert.equal(r3.more, false);
    // one club, one person
    assert.deepEqual((await list(A, { p_club: c2.id })).items.map(x => x.id), ['a1', 'a2', 'a3'], 'club 2 has only Asha’s'); assert.deepEqual((await list(A, { p_user: B.id })).items.map(x => x.id), ['b1', 'b2']);
    await fails('gd_posts', { p_club: c2.id }, B.t, /not in this club/); assert.deepEqual((await list(D, { p_user: B.id })).items, [], 'someone I share no club with: nothing');
    ok('the list, its pages and its filters');

    // 2. posting
    const p1 = await put(A), p2 = await put(A, WEBP(12000));
    assert.match(p1, /^[0-9a-f-]{36}$/); assert.equal(find(await list(B), A, 'a3').post, null, 'a photo sent but not posted is seen by nobody');
    assert.deepEqual(await rpc('gd_post_photos', { p_ids: [p1] }, B.t), {}, 'nor can its picture be opened');
    let it = await save(A, 'a3', '  First time over 60 kg  ', [p1, p2]);
    assert.equal(it.post.words, 'First time over 60 kg'); assert.deepEqual(it.post.photos.map(x => x.id), [p1, p2]); assert.equal(it.post.photos[0].w, 1080); assert.match(it.post.photos[0].t, /^data:image\/jpeg;base64,/); assert.equal(it.me, true);
    assert.deepEqual(it.post.clubs.map(x => x.name), ['Iron 121', 'Run 121'], 'all of her clubs');
    r = await list(B); assert.deepEqual(r.items.map(x => x.id), ['a3', 'a1', 'b1', 'a2', 'b2'], 'an older workout posted now is at the top');
    let x = find(r, A, 'a3'); assert.equal(x.post.words, 'First time over 60 kg'); assert.equal(x.post.photos.length, 2); assert.deepEqual(x.post.clubs.map(c => c.name), ['Iron 121'], 'Bala is told only of the club he is in');
    const pics = await rpc('gd_post_photos', { p_ids: [p1, p2] }, B.t); assert.match(pics[p1], /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/); assert.match(pics[p2], /^data:image\/webp;base64,/); assert.ok(!/\s/.test(pics[p2]));
    ok('a post with two photos');

    // 3. the photos come back exactly as they were sent
    const big = JPG(320000), pb = await put(A, big); assert.equal((await rpc('gd_post_photos', { p_ids: [pb] }, A.t))[pb], big, 'byte for byte');
    // 4. what is refused
    await fails('gd_post_photo_put', { p_photo: JPG(331000), p_w: 100, p_h: 100, p_tiny: '' }, A.t, /too big/);
    await fails('gd_post_photo_put', { p_photo: 'data:image/svg+xml;base64,AAAAAAAAAAAAAAAAAAAAAAAA', p_w: 100, p_h: 100 }, A.t, /has to be a photo/);
    await fails('gd_post_photo_put', { p_photo: 'data:image/jpeg;base64,' + Buffer.from('<html>' + 'x'.repeat(400)).toString('base64'), p_w: 100, p_h: 100 }, A.t, /has to be a photo/);
    await fails('gd_post_photo_put', { p_photo: 'https://x.io/a.jpg', p_w: 100, p_h: 100 }, A.t, /has to be a photo/);
    await fails('gd_post_photo_put', { p_photo: null, p_w: 100, p_h: 100 }, A.t, /too big/);
    await fails('gd_post_photo_put', { p_photo: JPG(500), p_w: 3, p_h: 100000 }, A.t, /odd size/);
    const pt = await rpc('gd_post_photo_put', { p_photo: JPG(500), p_w: 100, p_h: 100, p_tiny: '"><script>' }, A.t); assert.equal((await sql('select tiny from gd_post_photos where id = $1', [pt]))[0].tiny, '', 'a little picture that is none is dropped');
    await fails('gd_post_save', { p_workout: 'a1', p_words: 'x'.repeat(301) }, A.t, /too long/);
    await fails('gd_post_save', { p_workout: 'a1', p_words: '   ' }, A.t, /photo or a few words/);
    await fails('gd_post_save', { p_workout: 'nope', p_words: 'hi' }, A.t, /not with your clubs yet/);
    await fails('gd_post_save', { p_workout: 'b1', p_words: 'hi' }, A.t, /not with your clubs yet/);
    await fails('gd_post_save', { p_workout: 'a1', p_words: 'hi', p_photos: [p1, p2, pb, pt] }, A.t, /Up to 3/);
    await fails('gd_post_save', { p_workout: 'a1', p_words: 'hi', p_photos: [p1] }, A.t, /photos is gone/);          // it is in another post of hers
    await fails('gd_post_save', { p_workout: 'a1', p_words: 'hi', p_photos: [pb, pb] }, A.t, /photos is gone/);          // twice the same
    await fails('gd_post_save', { p_workout: 'b1', p_words: 'hi', p_photos: [pb] }, B.t, /photos is gone/);          // someone else's
    await fails('gd_post_save', { p_workout: 'a1', p_words: 'hi', p_club: '00000000-0000-4000-8000-000000000000' }, A.t, /not in this club/);
    await fails('gd_post_save', { p_workout: 'e1', p_words: 'hi' }, E.t, /Join a club first/);
    await fails('gd_post_photos', { p_ids: Array(7).fill(p1) }, A.t, /Too many/);
    for (const [fn, a] of [['gd_posts', {}], ['gd_post_get', { p_owner: A.id, p_workout: 'a3' }], ['gd_post_photos', { p_ids: [p1] }], ['gd_post_photo_put', { p_photo: JPG(500), p_w: 100, p_h: 100 }], ['gd_post_save', { p_workout: 'a3', p_words: 'x' }], ['gd_post_remove', { p_workout: 'a3' }]]) await fails(fn, a, null, /permission denied|Not signed in|42501|401/i);
    for (const fn of ['gdx_post_seen', 'gdx_post_item', 'gdx_post_clubless']) { const g = await sql(`select has_function_privilege('authenticated', oid, 'execute') as u, has_function_privilege('anon', oid, 'execute') as a from pg_proc where proname = $1`, [fn]); assert.deepEqual(g, [{ u: false, a: false }], fn + ' cannot be called by people'); }
    for (const t of ['gd_posts', 'gd_post_clubs', 'gd_post_photos']) for (const role of ['anon', 'authenticated']) { const g = await sql(`select has_table_privilege('${role}', 'public.${t}', 'select') as s, has_table_privilege('${role}', 'public.${t}', 'insert') as i, (select relrowsecurity from pg_class where oid = 'public.${t}'::regclass) as rls`); assert.deepEqual(g, [{ s: false, i: false, rls: true }], t + ' is closed to ' + role); }
    ok('what is refused');

    // 5. people outside: Esha (no club) and Dev (another club) with a post for one club only
    const p3 = await put(A); it = await save(A, 'a1', 'Only for Iron', [p3], c1.id); assert.deepEqual(it.post.clubs.map(c => c.name), ['Iron 121']);
    x = find(await list(D), A, 'a1'); assert.ok(x, 'Dev still sees the workout, as before'); assert.equal(x.post, null, 'but not the post'); assert.deepEqual(await rpc('gd_post_photos', { p_ids: [p3] }, D.t), {}, 'nor its photo');
    assert.ok(find(await list(B), A, 'a1').post, 'Bala does'); assert.equal((await rpc('gd_post_get', { p_owner: A.id, p_workout: 'a1' }, D.t)).post, null);
    assert.deepEqual(await rpc('gd_post_photos', { p_ids: [p1, p2, p3, pb] }, E.t), {}, 'Esha gets no photo'); await fails('gd_post_get', { p_owner: A.id, p_workout: 'a3' }, E.t, /not in a club with this person/);
    assert.equal(find(await list(A, { p_club: c2.id }), A, 'a1').post, null, 'seen from club 2, the post for club 1 is not there'); assert.ok(find(await list(A, { p_club: c1.id }), A, 'a1').post);
    // a person who joins later sees the club's posts; the poster's NEW clubs do not get old posts
    const c3 = await rpc('gd_create_club', { p_name: 'New 121' }, E.t); await rpc('gd_join_club', { p_code: c3.code }, A.t);
    x = find(await list(E), A, 'a3'); assert.ok(x, 'Esha now sees Asha’s workouts, as any club mate'); assert.equal(x.post, null, 'but not photos posted before they shared a club'); assert.deepEqual(await rpc('gd_post_photos', { p_ids: [p1, p2] }, E.t), {});
    await rpc('gd_leave_club', { p_club: c3.id }, A.t);
    ok('who sees a post');

    // 6. likes and comments, and the last comment in the list
    await rpc('gd_react', { p_owner: A.id, p_workout: 'a3', p_kind: 'heart' }, B.t); await rpc('gd_comment', { p_owner: A.id, p_workout: 'a3', p_body: 'Strong' }, B.t); await new Promise(z => setTimeout(z, 12)); await rpc('gd_comment', { p_owner: A.id, p_workout: 'a3', p_body: 'Well done!' }, C.t);
    x = find(await list(A), A, 'a3'); assert.equal(x.comments, 2); assert.equal(x.last.body, 'Well done!'); assert.equal(x.last.name, 'Chitra'); assert.deepEqual(x.reactions, { heart: 1 }); assert.deepEqual(x.who.map(y => y.name), ['Bala']);
    x = find(await list(D), A, 'a3'); assert.equal(x.comments, 0, 'Dev shares no club with them: neither their words'); assert.equal(x.last, null);
    ok('likes and comments');

    // 7. changing a post: words, order, one photo out, one in; it keeps its place and its likes
    const p4 = await put(A); const at0 = find(await list(B), A, 'a3').post.at; it = await save(A, 'a3', 'Edited', [p4, p2]);
    assert.deepEqual(it.post.photos.map(y => y.id), [p4, p2]); assert.equal(it.post.edited, true); assert.equal(it.post.at, at0, 'same place'); assert.deepEqual(it.reactions, { heart: 1 }); assert.deepEqual(await rpc('gd_post_photos', { p_ids: [p1] }, A.t), {}, 'the photo taken out is gone from the server');
    // the words as they are kept: no blank stretches, nothing that cannot be seen, every script and every emoji whole
    { const w0 = it.post.words, ph0 = it.post.photos.map(y => y.id), w = async s => (await save(A, 'a3', s, ph0)).post.words;
      assert.equal(await w('a' + '\n'.repeat(250) + 'b'), 'a\n\nb'); assert.equal(await w('\n\n  Legs \n \n\t\n done \r\n\r\nyes\n\n'), 'Legs\n\ndone\n\nyes'); assert.equal(await w('one\ntwo'), 'one\ntwo'); assert.equal(await w('\u202Eabc\u202C \u200Bx\uFEFF\u0007'), 'abc x');
      for (const s of ['👨‍👩‍👧 family day', 'ഇന്ന് നല്ല ദിവസം', 'இன்று 60 கிலோ', 'क्‍ष आज', 'اليوم 60 كغ', '今日は60kg 💪🏽', "O'Neil & <b>\"co\"</b> \\n %s $1"]) assert.equal(await w(s), s, s);
      await fails('gd_post_save', { p_workout: 'a1', p_words: ' \n\u200B\u202E\n ' }, A.t, /photo or a few words/); await fails('gd_post_save', { p_workout: 'a1', p_words: 'é'.repeat(301) }, A.t, /too long/); assert.equal((await w('é'.repeat(300))).length, 300); await fails('gd_post_save', { p_workout: 'a1', p_words: 'x'.repeat(5000) }, A.t, /too long/);
      assert.equal(await w(w0), w0); ok('the words are kept tidy, in every script'); }
    it = await save(A, 'a3', 'Words only', []); assert.equal(it.post.photos.length, 0); assert.equal((await sql('select count(*)::int as n from gd_post_photos where id = any($1)', [[p1, p2, p4]]))[0].n, 0);
    it = await save(A, 'a1', 'For all now', [p3]); assert.deepEqual(it.post.clubs.map(c => c.name), ['Iron 121', 'Run 121'], 'from one club to all'); assert.ok(find(await list(D), A, 'a1').post, 'Dev sees it now');
    it = await save(A, 'a1', 'Back to one', [p3], c2.id); assert.deepEqual(it.post.clubs.map(c => c.name), ['Run 121']); assert.equal(find(await list(B), A, 'a1').post, null, 'and Bala no longer');
    it = await save(A, 'a1', 'For all again', [p3]);
    ok('changing a post');

    // 8. blocked, either way
    await rpc('gd_block', { p_user: A.id, p_on: true }, B.t); assert.ok(!find(await list(B), A, 'a1')); assert.deepEqual(await rpc('gd_post_photos', { p_ids: [p3] }, B.t), {}); assert.ok(!find(await list(A), B, 'b1'), 'nor Asha his'); await rpc('gd_block', { p_user: A.id, p_on: false }, B.t); assert.ok(find(await list(B), A, 'a1').post);
    ok('blocked people');

    // 9. what's new: the workout says it was posted, how many photos, and is new again
    let news = await rpc('gd_news', { p_since: null }, B.t); let nw = news.find(y => y.type === 'workout' && y.workout_id === 'a1'); assert.ok(nw && nw.posted && nw.photos === 1 && nw.words === 'For all again' && nw.owner_id === A.id); assert.ok(new Date(nw.at) >= new Date(at0)); for (const k of ['name', 'user_id', 'day_name', 'gym_ms', 'prs', 'at']) assert.ok(k in nw, 'older fields stay: ' + k);
    assert.ok(news.some(y => y.type === 'workout' && y.workout_id === 'a2' && y.posted === false && y.photos === 0));
    assert.deepEqual(await rpc('gd_news', { p_since: null }, B.t), (await rpc('gd_start', { p_since: null }, B.t)).news, 'the opening call brings the same');
    ok("what's new");

    // 10. reports: the post as it is, the club it was seen in, its photos for whoever looks after GymDay, and taking it down
    const pid = find(await list(B), A, 'a1').post.id;
    await fails('gd_report', { p_kind: 'post', p_club: null, p_user: null, p_item: pid, p_reason: 'Spam' }, E.t, /no longer there/); await fails('gd_report', { p_kind: 'post', p_club: null, p_user: null, p_item: pid, p_reason: 'Spam' }, A.t, /no longer there/);
    assert.deepEqual(await rpc('gd_report', { p_kind: 'post', p_club: c1.id, p_user: null, p_item: pid, p_reason: 'Offensive photo or words', p_note: 'look', p_body: 'made up words' }, B.t), { ok: true }); assert.equal((await rpc('gd_report', { p_kind: 'post', p_item: pid, p_reason: 'Spam' }, B.t)).already, true);
    await fails('gd_reports_page', {}, B.t, /Only the person/); await sql('insert into gd_admins (user_id) values ($1) on conflict do nothing', [E.id]);
    let rp = (await rpc('gd_reports_page', { p_after: null, p_limit: 20 }, E.t)).items.find(y => y.kind === 'post'); assert.equal(rp.body, 'Push: For all again · with a photo', 'as stored, not what the reporter says'); assert.equal(rp.club_id, c1.id); assert.equal(rp.user, 'Asha'); assert.equal(rp.gone, false); assert.deepEqual(rp.photos.map(y => y.id), [p3]);
    assert.ok((await rpc('gd_post_photos', { p_ids: [p3] }, E.t))[p3], 'a reported photo can be looked at'); assert.deepEqual(await rpc('gd_post_photos', { p_ids: [pb] }, E.t), {}, 'others cannot, even then');
    assert.ok((await rpc('gd_reports_open', {}, E.t)).some(y => y.kind === 'post' && y.photos.length === 1)); await rpc('gd_report_done', { p_id: rp.id, p_action: 'delete' }, E.t);
    assert.equal(find(await list(B), A, 'a1').post, null, 'taken down'); assert.equal((await sql('select count(*)::int as n from gd_post_photos where id = $1', [p3]))[0].n, 0); assert.ok(find(await list(B), A, 'a1'), 'the workout itself stays');
    ok('reports');

    // 11. taking my own down; nobody else can
    const p5 = await put(A); await save(A, 'a2', 'Pull day', [p5]); assert.equal(await rpc('gd_post_remove', { p_workout: 'a2' }, B.t), false); assert.ok(find(await list(B), A, 'a2').post); assert.equal(await rpc('gd_post_remove', { p_workout: 'a2' }, A.t), true); assert.equal(find(await list(B), A, 'a2').post, null); assert.deepEqual(await rpc('gd_post_photos', { p_ids: [p5] }, A.t), {});
    // the workout deleted on the phone: the post goes with it
    const p6 = await put(A); await save(A, 'a2', 'Pull day', [p6]); await rpc('gd_unshare', { p_ids: ['a2'] }, A.t); assert.equal((await sql('select count(*)::int as n from gd_post_photos where id = $1', [p6]))[0].n, 0);
    // the workout sent again (changed sets): the post stays
    const p7 = await put(A); await save(A, 'a3', 'Stays', [p7]); await rpc('gd_share_workouts', { p_items: [w('a3', 50, { day_name: 'Legs', lifted: 5000 })] }, A.t); x = find(await list(B), A, 'a3'); assert.equal(x.lifted, 5000); assert.equal(x.post.words, 'Stays');
    ok('taking down, deleting and changing the workout');

    // 12. leaving a club, being removed, a club deleted, sharing off, account deleted
    const p8 = await put(B); await save(B, 'b1', 'Bala here', [p8]); assert.ok(find(await list(C), B, 'b1').post);
    await rpc('gd_leave_club', { p_club: c1.id }, B.t); assert.equal((await sql('select count(*)::int as n from gd_posts where user_id = $1', [B.id]))[0].n, 0, 'his last club: the post is gone'); assert.equal((await sql('select count(*)::int as n from gd_post_photos where id = $1', [p8]))[0].n, 0);
    await rpc('gd_join_club', { p_code: c1.code }, B.t);
    await rpc('gd_leave_club', { p_club: c2.id }, A.t); x = find(await list(B), A, 'a3'); assert.deepEqual(x.post.clubs.map(c => c.name), ['Iron 121']); assert.ok(x.post, 'Asha left one of two clubs: the other still sees it');
    const c4 = await rpc('gd_create_club', { p_name: 'Short 121' }, C.t); await rpc('gd_join_club', { p_code: c4.code }, A.t); const p9 = await put(A); await save(A, 'a1', 'Only Short', [p9], c4.id); await rpc('gd_delete_club', { p_club: c4.id }, C.t); assert.equal((await sql("select count(*)::int as n from gd_posts where words = 'Only Short'"))[0].n, 0, 'the club was deleted: so is the post for it alone'); assert.equal((await sql('select count(*)::int as n from gd_post_photos where id = $1', [p9]))[0].n, 0);
    await rpc('gd_share_workouts', { p_items: [w('b1', 5)] }, B.t); const pB = await put(B); await save(B, 'b1', 'Again', [pB]); await rpc('gd_remove_member', { p_club: c1.id, p_user: B.id }, A.t); assert.equal((await sql('select count(*)::int as n from gd_posts where user_id = $1', [B.id]))[0].n, 0, 'removed from the club: his post left with him'); await rpc('gd_club_unban', { p_club: c1.id, p_user: B.id }, A.t); await rpc('gd_join_club', { p_code: c1.code }, B.t);
    const pc = await put(C); await rpc('gd_share_workouts', { p_items: [w('c1', 3)] }, C.t); await save(C, 'c1', 'Chitra', [pc]); await rpc('gd_set_profile', { p_name: null, p_share: 'summary' }, C.t); x = find(await list(B), C, 'c1'); assert.equal(x.detail, null, 'no exercises when she shares a summary'); assert.equal(x.post.words, 'Chitra');
    await rpc('gd_set_profile', { p_name: null, p_share: 'none' }, C.t); assert.ok(!find(await list(B), C, 'c1')); assert.equal((await sql('select count(*)::int as n from gd_post_photos where user_id = $1', [C.id]))[0].n, 0, 'sharing off: her photos are off the server'); await fails('gd_post_photo_put', { p_photo: JPG(500), p_w: 100, p_h: 100 }, C.t, /what your club mates see/); await fails('gd_post_save', { p_workout: 'c1', p_words: 'x' }, C.t, /what your club mates see/);
    await rpc('gd_delete_account', {}, A.t); assert.equal((await sql('select (select count(*) from gd_posts where user_id = $1)::int + (select count(*) from gd_post_photos where user_id = $1)::int as n', [A.id]))[0].n, 0, 'account deleted: nothing is left');
    ok('leaving, removing, deleting, sharing off, account deleted');

    // 13. limits a day, photos never posted, and no room
    await rpc('gd_join_club', { p_code: c1.code }, F.t); const many = []; for (let i = 0; i < 25; i++) many.push(w('f' + i, 3 + i)); await rpc('gd_share_workouts', { p_items: many }, F.t);
    for (let i = 0; i < 20; i++) await save(F, 'f' + i, 'n' + i); await fails('gd_post_save', { p_workout: 'f20', p_words: 'one more' }, F.t, /posts for one day/); await save(F, 'f3', 'changing one is fine');
    for (let i = 0; i < 40; i++) await put(F, JPG(200)); await fails('gd_post_photo_put', { p_photo: JPG(200), p_w: 100, p_h: 100 }, F.t, /photos for one day/);
    await sql("update gd_post_photos set created_at = now() - interval '2 days' where user_id = $1", [F.id]); await put(F); assert.equal((await sql('select count(*)::int as n from gd_post_photos where user_id = $1', [F.id]))[0].n, 1, 'photos sent and never posted go after a day');
    ok('limits');

    // 14. how long the list takes with 40 members and a year of workouts each
    const ids = []; for (let i = 0; i < 40; i++) ids.push((await sql('insert into auth.users (email) values ($1) returning id', ['m' + i + '@x.io']))[0].id);
    await sql("insert into gd_profiles (user_id, name, share) select unnest($1::uuid[]), 'M', 'all'", [ids]); await sql('insert into gd_club_members (club_id, user_id) select $1, unnest($2::uuid[])', [c1.id, ids]);
    await sql("insert into gd_workouts (user_id, id, started_at, gym_ms, day_name, ex_count, set_count, volume, prs, lifted) select u, 'z' || g, now() - g * interval '2 days', 3000000, 'Day', 5, 15, 100, 0, 4000 from unnest($1::uuid[]) u, generate_series(1, 180) g", [ids]);
    const t0 = Date.now(); r = await list(F); const ms = Date.now() - t0; assert.equal(r.items.length, 12); assert.equal(r.more, true); console.log('   one page with 43 members and 7,200 workouts:', ms, 'ms'); assert.ok(ms < 1500);
    ok('a big club');

    console.log('all ' + n + ' parts ok'); await m.close(); process.exit(0);
  } catch (e) { console.error('FAILED', e); await m.close(); process.exit(1); }
})();
