/* GymDay 1.74 (112): an order screenshot. A meal photo that turns out to be a food order (Swiggy, Zomato, a bill) gets the numbers of
   the place it is from: a chain GymDay already has is matched to its own dishes, any other place is looked up on the web by the
   account's AI. No name in the picture: GymDay asks where it was from. What a place does not publish stays the first read's estimate
   and says so. The picture of an order is not kept (it can show a name, an address, a phone number). Off: window.__ord174 = false. */
(function () {
  'use strict';
  const A = window.App, ACT = A && A.ACT, K = window.Read && window.Read.kit; if (!K || window.__ord174 === false) return;
  const esc = A.esc, $ = A.$, toast = m => window.toast(m), F = () => window.Food;
  const num = v => { const x = +v; return isFinite(x) ? x : 0; }, r1 = v => Math.round(v * 10) / 10;
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const on = () => { const Cl = window.Cloud; return !!(window.__placeLook || (Cl && Cl.placeLookup)); };

  // ---------------------------------------------------------------- a chain whose own numbers are in GymDay's food list
  const ALSO = { 'dindigul thalappakatti': ['thalappakatti'], kfc: ['kentucky fried chicken'], 'mcdonalds india': ['mcdonalds', 'mc donalds'], 'wow momo': ['wow momos'], 'la pinoz': ['la pino z', 'lapinoz'], dominos: ['domino s'] };
  function known(place) {
    const Fd = F(), DB = Fd && Fd.dbRaw && Fd.dbRaw(), p = ` ${fold(place)} `; if (!DB || p.length < 5) return [];
    const by = new Map(); for (const x of DB.list) if ((x.src >= 9 && x.src <= 12) || x.src === 14) { const g = String(DB.gr[x.gr] || '').replace(/^Restaurant chains: /, ''); if (!by.has(g)) by.set(g, []); by.get(g).push(x); }
    for (const [g, rows] of by) {
      const k = fold(g); if (![k].concat(ALSO[k] || []).some(n => p.includes(` ${n} `))) continue;
      return rows.slice(0, 160).map(x => ({ id: x.id, name: x.name, per: Math.round(Fd.dbFood(x).base.kcal), s: Fd.unitsOf(x).filter(u => !u.gram && !u.junk && u.g > 0 && u.label !== 'oz').slice(0, 3).map(u => [u.label, r1(u.g)]) })).filter(x => x.per > 0 && x.s.length);
    }
    return [];
  }

  // ---------------------------------------------------------------- 1.75: places remembered on this phone: what a lookup found for a dish (90 days),
  // and that it found nothing (14 days), so the next order from there asks only for what is new. window.__place175 = false: every order is looked up
  const PL = 'gymday-places', remOn = () => window.__place175 !== false, places = () => { try { const o = JSON.parse(localStorage.getItem(PL) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  const keyOf = o => fold(o.place) + (o.area ? '|' + fold(o.area) : ''), DAYS = 864e5;
  function placeOf(o) { if (!remOn()) return null; const P = places(), k = keyOf(o); if (P[k]) return P[k]; const n = fold(o.place); return Object.keys(P).filter(q => q.split('|')[0] === n && P[q].kind === 'chain').map(q => P[q])[0] || null; }          // a chain is the same in every area
  const goodOf = (p, name) => { const q = p && p.d && p.d[fold(name)]; return q && Date.now() - q.t < (q.a ? 90 : 14) * DAYS ? q : null; };
  function keepPlace(o, kind, src, got) {
    if (!remOn() || !got.length) return; const P = places(), k = keyOf(o), p = P[k] || (P[k] = { d: {} }), now = Date.now(); p.t = now; p.nm = o.place; if (kind) p.kind = kind; if (src.length) p.src = src; p.d = p.d || {};
    for (const [name, a] of got) p.d[fold(name)] = { t: now, a }; const cut = (x, n) => { const ks = Object.keys(x); if (ks.length > n) ks.sort((a, b) => x[a].t - x[b].t).slice(0, ks.length - n).forEach(q => delete x[q]); }; cut(p.d, 60); cut(P, 30);
    try { localStorage.setItem(PL, JSON.stringify(P)); } catch (e) { /* no room: looked up again next time */ }
  }

  // ---------------------------------------------------------------- the read said: this is an order
  function took(mine, read) {
    const o = read.order || {}; K.take(mine, read, true);
    mine.items.forEach(it => { if (it.unit === 'g' || it.unit === 'ml') { it.each = it.n * it.each || 100; it.n = 1; } it.unit = 'serving'; it.src = 'out'; it.sure = 1; it.est = 1; it.b0 = { each: it.each, id: it.id, per: Object.assign({}, it.per) }; });
    mine.questions = []; mine.pics = []; mine.photo = false; mine.text = ''; mine.busy = false;
    mine.ord = { place: String(o.place || '').trim(), area: String(o.area || '').trim(), app: String(o.app || '').trim(), st: 'ask', src: [], run: 0 };
    if (!mine.ord.place) return K.sheet();
    look(mine);
  }
  async function look(mine) {
    const o = mine.ord, run = ++o.run, list = mine.items.slice(), was = o.again ? null : placeOf(o), kept = [], ask = []; o.again = 0; o.fail = 0; o.src = []; o.asked = o.place; o.mem = 0;
    list.forEach((it, i) => { const q = goodOf(was, it.name); if (q) kept.push([it, q]); else ask.push(i); }); const known0 = () => { list.forEach(base); for (const [it, q] of kept) if (q.a) { put(it, q.a, o.place); o.mem++; } if (o.mem) o.src = (was.src || []).slice(0, 5); };
    if (!ask.length) {          // everything on it was looked up before: at once, and without the AI
      const Fd = F(); if (kept.some(q => q[1].a && q[1].a.id) && Fd && Fd.loadDb && !(Fd.dbReady && Fd.dbReady())) { o.st = 'look'; K.sheet(); try { await Fd.loadDb(); } catch (e) { /* the numbers that need no list */ } if (K.cur() !== mine || o.run !== run) return; }
      o.st = 'done'; known0(); o.none = !o.mem; o.memo = 1; K.sheet(); return;
    }
    o.memo = 0; o.st = 'look'; o.wait = ask.length < list.length ? ask.map(i => list[i]) : null; K.sheet();
    const Fd = F(); try { if (Fd && Fd.loadDb) await Fd.loadDb(); } catch (e) { /* the web alone */ }
    if (K.cur() !== mine || o.run !== run) return;
    const body = { place: o.place, area: o.area || undefined, items: ask.map(i => ({ name: list[i].name, qty: list[i].n })), known: known(o.place) }; if (!body.known.length) delete body.known;
    let r = null, err = null;
    try { r = await (window.__placeLook ? window.__placeLook(body) : window.Cloud.placeLookup(body)); } catch (e) { err = e || {}; }
    if (K.cur() !== mine || o.run !== run) return;
    o.st = 'done';
    if (err || !r || !Array.isArray(r.items)) { o.fail = 1; o.why = err && err.status === 429 ? String(err.message || '').replace(/\s*(Type|Take) .*$/, '') : ''; K.sheet(); return; }
    known0(); { const s = (Array.isArray(r.sources) ? r.sources : []).filter(s => s && /^https:\/\//.test(s.uri)); if (s.length) o.src = s.slice(0, 5); }
    const got = []; for (const a of r.items) { const it = list[ask[a.i]]; if (!it) continue; put(it, a, o.place); const z = Object.assign({}, a); delete z.i; got.push([it.name, a.id || num(a.kcal) > 0 ? z : 0]); }
    keepPlace(o, r.kind, o.src.map(s => ({ uri: s.uri, title: String(s.title || '').slice(0, 80) })), got);          // 1.75
    o.none = r.kind === 'local' && !o.mem; K.sheet();
  }
  function base(it) { it.each = it.b0.each; it.id = it.b0.id; it.per = Object.assign({}, it.b0.per); it.est = 1; it.sure = 1; for (const k of ['wb', 'gw', 'kt', 'sized', 'mem']) delete it[k]; }
  // one item's own numbers, for ONE of it as ordered; how many were ordered stays as it is
  function put(it, a, place) {
    const g = num(a.grams);
    if (a.id) {
      const Fd = F(), x = Fd && Fd.rowById && Fd.rowById(a.id); if (!x) return; const b = Fd.dbFood(x).base;
      it.id = x.id; it.per = { kcal: b.kcal, p: b.p, c: b.c, f: b.f, fib: b.fib, sug: null, sat: null, salt: null }; if (g > 0) it.each = g;
      if (x.src === 14) return;          // a famous place's dish that GymDay worked out from its menu: still an estimate, for this place
      it.sure = 2; delete it.est; it.wb = ['r', place]; return;
    }
    const kc = num(a.kcal);
    if (!(kc > 0)) { if (g > 0) it.each = g; return; }          // not found: the estimate, for the weight the place gives
    const was = it.per, had = num(was.kcal); it.id = '';
    it.each = g > 0 ? g : had > 0 ? Math.max(it.each * 0.5, Math.min(it.each * 2, kc * 100 / had)) : it.each;          // no weight given: the one that fits the calories, within reason
    if (kc / it.each > 9) it.each = r1(kc / 9);
    const q = 100 / it.each, k = kc * q, own = a.protein != null && a.carbs != null && a.fat != null, m = had > 0 ? k / had : 0, sc = v => (v == null ? null : m > 0 ? v * m : null);
    it.per = own ? { kcal: k, p: a.protein * q, c: a.carbs * q, f: a.fat * q, fib: a.fibre != null ? a.fibre * q : num(sc(was.fib)), sug: a.sugar != null ? a.sugar * q : sc(was.sug), sat: a.sat != null ? a.sat * q : sc(was.sat), salt: a.salt != null ? a.salt * q : sc(was.salt) }
      : m > 0 ? { kcal: k, p: num(was.p) * m, c: num(was.c) * m, f: num(was.f) * m, fib: num(was.fib) * m, sug: sc(was.sug), sat: sc(was.sat), salt: sc(was.salt) } : Object.assign({}, was, { kcal: k });
    it.sure = 2; delete it.est; it.wb = [a.basis === 'delivery app' ? 'd' : a.basis === 'database' ? 'b' : a.basis === 'abroad' ? 'a' : 'r', place]; if (!own) it.wb.push(1);
  }

  // ---------------------------------------------------------------- the screens
  const names = R => ((R.ord && R.ord.st === 'look' && R.ord.wait) || R.items).map(it => `<li>${it.n > 1.01 ? `${r1(it.n)} × ` : ''}${esc(it.name)}</li>`).join('');
  const from = o => (o.app && !/^bill$/i.test(o.app) ? `Your ${esc(o.app)} order` : 'Your order');
  function html(R) {          // in place of the check screen: the question, or the wait
    const o = R.ord; if (!o || R.busy || R.err || o.st === 'done') return '';
    if (o.st === 'look') return `<div class="kc-ai">${A.aiWait(`Getting ${esc(o.place)}’s numbers…`, `<ul class="or-l">${names(R)}</ul>This usually takes 5 to 30 seconds. The place’s name and these items go to the AI service set up for your account, only for this.`)}</div><div class="row mt16"><button class="btn grow" data-act="orEst">Use estimates instead</button></div>`;
    return `<h2 id="orH">Where was this order from?</h2><p class="small muted mt4">GymDay then uses that place’s own calories, not a general guess.</p><ul class="or-l">${names(R)}</ul>
      <label class="lbl mt12" for="orPlace">Restaurant or café</label><input class="input" id="orPlace" maxlength="60" autocomplete="off" autocapitalize="words" enterkeyhint="search" placeholder="e.g. Burger King" value="${esc(o.place)}">
      <button class="btn primary block mt12" data-act="orGo">Get its numbers</button><button class="btn ghost block mt8" data-act="orEst">${o.asked ? 'Back' : 'Not sure: use estimates'}</button>`;
  }
  function top(R) {           // on the check screen: where the numbers are from
    const o = R.ord; if (!o || o.st !== 'done') return '';
    const n = R.items.length, own = R.items.filter(it => it.wb).length, P = esc(o.place);
    const say = !o.asked ? 'These are estimates.' : o.fail ? `${P}’s numbers couldn’t be looked up just now, so these are estimates.${o.why ? ' ' + esc(o.why) : ''}` : own === n ? (n > 1 ? 'All with this place’s own numbers.' : 'With this place’s own numbers.') : own ? `${own} of ${n} with this place’s own numbers. The rest are estimates.` : (n > 1 ? 'No calories from this place were found for these foods, so these are estimates.' : 'No calories from this place were found for this food, so this is an estimate.');
    return `<div class="or-top"><div class="grow"><b>${o.asked ? P : from(o)}</b><div class="small muted" id="orSay">${say}${o.mem || o.memo ? ` ${o.memo ? 'Remembered' : `${o.mem} remembered`} from last time.` : ''}</div>${o.mem || o.memo ? '<button class="kc-lk or-again" data-act="orFresh">Look up again</button>' : ''}${o.src.length && own ? `<details class="or-src"><summary>Where from</summary>${o.src.map((s, i) => `<button class="kc-lk" data-act="orLink" data-i="${i}">${esc(s.title)}</button>`).join('')}</details>` : ''}</div><button class="btn sm" data-act="${o.fail ? 'orAgain' : 'orAsk'}">${o.fail ? 'Try again' : o.asked ? 'Change' : 'Add place'}</button></div>`;
  }
  const TAG = { r: 'own numbers', d: 'delivery app', b: 'food database', a: 'same chain abroad' };
  const tag = it => (it.wb ? `<span class="mr-tag or-own">${TAG[it.wb[0]] || TAG.r}</span>` : it.est && !it.kt && !it.gw ? '<span class="mr-tag">estimate</span>' : '');

  const cur = () => { const R = K.cur(); return R && R.ord && !R.busy ? R : null; };
  ACT.orFresh = () => { const R = cur(); if (!R || R.ord.st !== 'done') return; R.ord.again = 1; R.ord.place = R.ord.asked || R.ord.place; look(R); };
  ACT.orGo = () => { const R = cur(), i = $('#orPlace'), v = String((i && i.value) || '').replace(/\s+/g, ' ').trim(); if (!R || R.ord.st !== 'ask') return; if (v.length < 2) { A.fieldErr('orPlace', 'Type the name of the place.'); return; } if (fold(v) !== fold(R.ord.place)) R.ord.area = ''; R.ord.place = v; look(R); };
  ACT.orEst = () => { const R = cur(); if (!R) return; const o = R.ord; if (o.st === 'look') { o.run++; o.asked = ''; o.fail = 0; R.items.forEach(it => { if (it.b0) base(it); }); } else if (o.asked) o.place = o.asked; o.st = 'done'; K.sheet(); };
  ACT.orAsk = () => { const R = cur(); if (!R) return; R.ord.st = 'ask'; K.sheet(); };
  ACT.orAgain = () => { const R = cur(); if (R && R.ord.place) look(R); };
  ACT.orLink = el => { const R = cur(), s = R && R.ord.src[+el.dataset.i]; if (s) window.open(s.uri, '_blank'); };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'orPlace') { e.preventDefault(); ACT.orGo(); } });

  window.Order174 = { on, took, html, top, tag, known, put };
})();
