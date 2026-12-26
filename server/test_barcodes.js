// Products by barcode, shared by the people who read their labels. Run: node test_barcodes.js
const { createMock } = require('./server');
const assert = require('assert');

(async () => {
  const m = await createMock();
  const H = t => Object.assign({ apikey: 'k', 'content-type': 'application/json' }, t ? { authorization: 'Bearer ' + t } : {});
  const post = async (p, body, t) => { const r = await fetch(m.url + p, { method: 'POST', headers: H(t), body: JSON.stringify(body || {}) }); const tx = await r.text(); return { status: r.status, body: tx ? JSON.parse(tx) : null }; };
  const rpc = async (fn, args, t) => { const r = await post('/rest/v1/rpc/' + fn, args, t); if (r.status !== 200) throw Object.assign(new Error(r.body && r.body.message), { status: r.status }); return r.body; };
  const fails = async (fn, args, t, re) => { try { await rpc(fn, args, t); } catch (e) { assert.match(e.message || '', re, fn + ': ' + e.message); return e; } assert.fail(fn + ' should have failed'); };
  const code = async email => (await post('/__test/code', { email })).body.code;
  const signin = async email => { await post('/auth/v1/otp', { email, create_user: true }); const r = await post('/auth/v1/verify', { type: 'email', email, token: await code(email) }); return { t: r.body.access_token, id: r.body.user.id }; };
  const A = await signin('a@x.io'), B = await signin('b@x.io'), C = await signin('c@x.io'), D = await signin('d@x.io');

  const bourbon = { code: '8901063092082', name: '  Britannia   Bourbon ', brand: 'Britannia', per: '100 g', g: 100, kcal: 484, p: 5.6, c: 69.6, f: 20.6, fib: 1.9, src: 'label' };
  // nothing yet; anyone may look
  assert.equal(await rpc('gd_barcode_get', { p_codes: ['8901063092082'] }), null);
  // signing in is needed to share
  await fails('gd_barcode_put', { p: bourbon }, null, /sign in|permission|denied/i);
  assert.deepEqual(await rpc('gd_barcode_put', { p: bourbon }, A.t), { kept: false, saved: true });
  const got = await rpc('gd_barcode_get', { p_codes: ['0000', '8901063092082'] });
  assert.equal(got.name, 'Britannia Bourbon', 'spaces tidied');
  assert.equal(Number(got.kcal), 484); assert.equal(Number(got.p), 5.6); assert.equal(got.per, '100 g'); assert.equal(got.src, 'label');
  assert.ok(!('added_by' in got), 'who added it is never given');
  // a UPC-A read as 12 digits finds the 13-digit form the app also sends
  const upc = { code: '0041570110249', name: 'Almond Breeze', per: '1 cup (240 ml)', g: 240, kcal: 30, p: 1, c: 1, f: 2.5, fib: 1 };
  assert.equal((await rpc('gd_barcode_put', { p: upc }, B.t)).saved, true);
  assert.equal((await rpc('gd_barcode_get', { p_codes: ['041570110249', '0041570110249'] })).name, 'Almond Breeze');
  // someone else's product stays as it is
  assert.deepEqual(await rpc('gd_barcode_put', { p: Object.assign({}, bourbon, { kcal: 470 }) }, B.t), { kept: true, saved: false });
  assert.equal(Number((await rpc('gd_barcode_get', { p_codes: ['8901063092082'] })).kcal), 484);
  // your own can be put right
  assert.equal((await rpc('gd_barcode_put', { p: Object.assign({}, bourbon, { kcal: 480 }) }, A.t)).saved, true);
  assert.equal(Number((await rpc('gd_barcode_get', { p_codes: ['8901063092082'] })).kcal), 480);
  // checks
  await fails('gd_barcode_put', { p: Object.assign({}, bourbon, { code: '8901063092083' }) }, C.t, /barcode number/);
  await fails('gd_barcode_put', { p: Object.assign({}, bourbon, { code: '12345' }) }, C.t, /barcode number/);
  await fails('gd_barcode_put', { p: Object.assign({}, bourbon, { code: '5000112637922', name: ' ' }) }, C.t, /name/);
  await fails('gd_barcode_put', { p: Object.assign({}, bourbon, { code: '5000112637922', kcal: 'lots' }) }, C.t, /calories/);
  await fails('gd_barcode_put', { p: Object.assign({}, bourbon, { code: '5000112637922', kcal: 5000 }) }, C.t, /calories/);
  await fails('gd_barcode_put', { p: Object.assign({}, bourbon, { code: '5000112637922', g: 30, p: 20, c: 20, f: 5 }) }, C.t, /more than the serving/);
  // numbers out of range are dropped to 0, not kept
  await rpc('gd_barcode_put', { p: { code: '5000112637922', name: 'Coca-Cola', per: '330 ml', g: 330, kcal: 139, p: -3, c: 35, f: 'x' } }, C.t);
  const coke = await rpc('gd_barcode_get', { p_codes: ['5000112637922'] });
  assert.equal(Number(coke.p), 0); assert.equal(Number(coke.f), 0); assert.equal(Number(coke.c), 35);
  // reports: not your own; one per person; at 3 it is no longer given, and the next label read replaces it
  await fails('gd_barcode_report', { p_code: '8901063092082' }, A.t, /You added this one/);
  assert.equal((await rpc('gd_barcode_report', { p_code: '8901063092082' }, B.t)).reports, 1);
  assert.equal((await rpc('gd_barcode_report', { p_code: '8901063092082' }, B.t)).reports, 1, 'once per person');
  assert.equal((await rpc('gd_barcode_report', { p_code: '8901063092082' }, C.t)).reports, 2);
  assert.ok(await rpc('gd_barcode_get', { p_codes: ['8901063092082'] }), 'still given at 2 reports');
  assert.equal((await rpc('gd_barcode_report', { p_code: '8901063092082' }, D.t)).reports, 3);
  assert.equal(await rpc('gd_barcode_get', { p_codes: ['8901063092082'] }), null, 'taken down at 3');
  assert.equal((await rpc('gd_barcode_put', { p: Object.assign({}, bourbon, { kcal: 486 }) }, D.t)).saved, true, 'replaced');
  const back = await rpc('gd_barcode_get', { p_codes: ['8901063092082'] });
  assert.equal(Number(back.kcal), 486);
  assert.equal((await rpc('gd_barcode_report', { p_code: '8901063092082' }, B.t)).reports, 1, 'old reports went with the old numbers');
  assert.equal((await rpc('gd_barcode_report', { p_code: '9999999999994' }, B.t)).reports, 0, 'nothing to report');
  // 30 a day
  let ok = 0;
  for (let i = 0; i < 31; i++) {
    let base = String(890000000000 + i), s = 0;
    for (let k = base.length - 1, w = 0; k >= 0; k--, w++) s += +base[k] * (w % 2 ? 1 : 3);
    const c13 = base + ((10 - s % 10) % 10);
    try { await rpc('gd_barcode_put', { p: { code: c13, name: 'Test ' + i, per: '100 g', g: 100, kcal: 100 } }, D.t); ok++; }
    catch (e) { assert.match(e.message, /30 products today/); }
  }
  assert.equal(ok, 29, 'D had shared 1 already: 29 more, then the limit');
  // nobody can read the tables directly
  for (const t of [null, A.t]) {
    const r = await fetch(m.url + '/rest/v1/gd_barcodes?select=*', { headers: H(t) });
    assert.ok(r.status >= 400 || (await r.json()).length === 0, 'table closed');
  }
  // looking is open to everyone; sharing and reporting only to signed-in people
  const pv = (await post('/__test/sql', { q: "select has_function_privilege('anon', 'public.gd_barcode_get(text[])', 'execute') as anon_get, has_function_privilege('anon', 'public.gd_barcode_put(jsonb)', 'execute') as anon_put, has_function_privilege('anon', 'public.gd_barcode_report(text)', 'execute') as anon_report, has_function_privilege('authenticated', 'public.gd_barcode_put(jsonb)', 'execute') as auth_put, has_function_privilege('authenticated', 'public.gd_barcode_report(text)', 'execute') as auth_report" })).body[0];
  assert.deepEqual(pv, { anon_get: true, anon_put: false, anon_report: false, auth_put: true, auth_report: true });
  await m.close();
  console.log('barcodes: all passed');
})().catch(e => { console.error(e); process.exit(1); });
