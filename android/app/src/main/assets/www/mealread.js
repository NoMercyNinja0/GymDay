/* GymDay 1.47 (75): one read for a meal. A photo, what was typed or said, or both go once to the account's AI. It answers with
   each food, how much of it, what it is made of (the oil, ghee and sugar counted) and its numbers, and asks at most three short
   questions; an answer changes the numbers at once, with no second read. Every food can be put right with − and +, its weight
   (weighed), its calories, another food from the list, or by telling the AI in words. What was answered, weighed or picked is
   remembered for next time (What GymDay remembers). A food that is one of the food list's staples is counted with the list's own
   numbers, so the same food counts the same however it was added. New ways only; without a signal, an account or a server that
   knows this read, the older ways take over. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, D = S.data, ACT = A.ACT, esc = A.esc, $ = A.$;
  const st = () => D.settings;
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : 0; };
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const r1 = v => Math.round((v || 0) * 10) / 10, r2 = v => Math.round((v || 0) * 100) / 100;
  const g1 = v => (v >= 10 ? String(Math.round(v)) : String(r1(v)));
  const toast = m => window.toast(m);
  const F = () => window.Food, C = () => window.Calories, H = () => window.Healthy;
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const online = () => (window.__online != null ? !!window.__online : navigator.onLine !== false);
  const US = () => (window.Us175 && window.Us175.on() ? window.Us175 : null), SL = () => (window.Check175 && window.Check175.on() ? window.Check175 : null);          // 1.75: the foods a person has often; foods first on this screen
  const redraw = () => { if (A.top().name === 'calories') A.rerender(); };
  const MEALS = [['b', 'Breakfast'], ['ms', 'Morning snack'], ['l', 'Lunch'], ['es', 'Evening snack'], ['d', 'Dinner']];
  const UN = { piece: ['piece', 'pieces'], slice: ['slice', 'slices'], katori: ['katori', 'katori'], cup: ['cup', 'cups'], bowl: ['bowl', 'bowls'], plate: ['plate', 'plates'], glass: ['glass', 'glasses'], tbsp: ['tbsp', 'tbsp'], tsp: ['tsp', 'tsp'], scoop: ['scoop', 'scoops'], handful: ['handful', 'handfuls'], packet: ['packet', 'packets'], serving: ['serving', 'servings'], g: ['g', 'g'], ml: ['ml', 'ml'] };
  const byWeight = it => it.unit === 'g' || it.unit === 'ml';
  const DRINK = /\b(milk|tea|chai|coffee|juice|lassi|buttermilk|chaas|water|shake|smoothie|soda|cola|drink|rasam|soup|kanji|sharbat|squash)\b/i;
  const wt = it => (it.unit === 'ml' || (DRINK.test(it.name) && /^(glass|cup)$/.test(it.unit)) ? 'ml' : 'g');
  const frac0 = n => { const w = Math.floor(n + 1e-9), f = n - w, s = Math.abs(f - 0.5) < 0.03 ? '½' : Math.abs(f - 0.25) < 0.03 ? '¼' : Math.abs(f - 0.75) < 0.03 ? '¾' : ''; return s ? (w || '') + s : String(r2(n)); };
  // 1.72 (amount172.js): quarters down to ⅛, or tenths with one decimal place (dec: this line goes by tenths)
  const r3 = n => (window.Amount172 ? Math.round(n * 1000) / 1000 : r2(n));          // ⅛ is 0.125
  const AM = () => window.Amount172 || null, frac = (n, dec) => (AM() ? AM().show(n, dec) : frac0(n)), PIECE = /^(piece|slice|scoop|packet|handful)$/;
  const grams = it => it.n * it.each;
  const amount = it => (byWeight(it) ? `${g1(grams(it))} ${it.unit}` : `${frac(it.n, it.dec)} ${(UN[it.unit] || UN.serving)[it.n > 1.01 ? 1 : 0]}`);

  // 1.80: "1 katori (130 g)": a katori on a photo is the bowl that was seen, so its weight is said, as for a food added by hand
  const amountG = it => (byWeight(it) || !(grams(it) > 0) ? amount(it) : `${amount(it)} (${grams(it) >= 10 ? Math.round(grams(it)) : g1(grams(it))} ${wt(it)})`);

  // ---------------------------------------------------------------- can this phone ask for a read just now?
  const LS = 'gymday-noread';
  let srvOff = 0; try { srvOff = +localStorage.getItem(LS) || 0; } catch (e) { }
  function can() {
    if (window.__calm === false || st().kcRead === false) return false;
    if (window.__mealRead) return online();                                               // tests
    if (window.__mealAi) return false;                                                    // tests of the older photo read
    const Cl = window.Cloud;
    return !!(Cl && Cl.configured && Cl.signedIn && Cl.signedIn() && Cl.mealRead && online() && !(srvOff && Date.now() - srvOff < 6 * 3600e3));
  }
  // 1.78 (118): all it takes to read a photo is there, only the internet isn't
  function onlyNet() { const o = window.__online; if (online() && o !== false) return false; if (window.__calm === false || st().kcRead === false) return false; if (window.__mealRead) return true; const Cl = window.Cloud; return !!(Cl && Cl.configured && Cl.signedIn && Cl.signedIn() && Cl.mealRead && !(srvOff && Date.now() - srvOff < 6 * 3600e3)); }
  function ask(body, pics) {
    if (window.__mealRead) return Promise.resolve(window.__mealRead(body, pics || []));
    const raw = (pics || []).map(x => String(x).replace(/^data:image\/\w+;base64,/, ''));
    return window.Cloud.mealRead(raw.length ? raw : null, body);
  }

  // ---------------------------------------------------------------- what GymDay remembers about the person's food
  // foods: by the food's name: the size of one, what it is made of and its numbers (from an answer, a weighing, a change or a
  // correction), the food picked for it from the list, and how many they usually have. oilN: how they answered about oil.
  function mem() {
    const s = st(); if (!s.kcMem || typeof s.kcMem !== 'object') s.kcMem = {};
    const m = s.kcMem; for (const k of ['foods', 'oilN', 'cnt']) if (!m[k] || typeof m[k] !== 'object') m[k] = {};
    return m;
  }
  const OILS = { little: 'Very little', normal: 'Normal', lot: 'A lot' };
  const oilNow = () => { const m = mem(); if (OILS[m.oil]) return m.oil; const n = m.oilN, k = Object.keys(OILS).sort((a, b) => (n[b] || 0) - (n[a] || 0))[0]; return (n[k] || 0) >= 3 ? k : ''; };
  const CLEAN = s => String(s || '').replace(/[^\p{L}\p{N} .,:;()\/%½¼¾⅓⅔+×x'’&-]/gu, ' ').replace(/\s+/g, ' ').trim();
  function factOf(m) {
    const p = [];
    if (m.to) return '';                                                                // a food picked from the list: the phone's own business
    if (m.each > 0 && m.unit && m.unit !== 'g' && m.unit !== 'ml') p.push(`one ${m.unit} is ${g1(m.each)} g`);
    if (m.un > 0 && m.unit && UN[m.unit]) p.push(`usually ${m.unit === 'g' || m.unit === 'ml' ? g1(m.un) + ' ' + m.unit : frac(m.un) + ' ' + UN[m.unit][m.un > 1.01 ? 1 : 0]}`);
    if (m.made && m.made.length) p.push('made with ' + m.made.join(', '));
    if (m.src === 'out') p.push('bought outside'); else if (m.src === 'home' && m.by === 'answer') p.push('home-made');
    if (m.per && m.per.kcal > 0 && !m.id) p.push(`${Math.round(m.per.kcal)} kcal in 100 g`);
    return p.length ? CLEAN(`${m.name}: ${p.join('; ')}`).slice(0, 140) : '';
  }
  const memList = () => Object.keys(mem().foods).map(k => Object.assign({ k }, mem().foods[k])).filter(m => m.to || factOf(m)).sort((a, b) => (b.t || 0) - (a.t || 0));
  const factLines = n => memList().map(factOf).filter(s => s.length >= 3).slice(0, n);
  const cap = (o, n, age) => { const ks = Object.keys(o); if (ks.length > n) ks.sort((a, b) => age(o[a]) - age(o[b])).slice(0, ks.length - n).forEach(x => delete o[x]); };
  function keepMem(it, by, what) {
    const k = fold(it.name); if (k.length < 2) return;
    const m = mem(), w = what || {};
    if (w.n) {              // how many they have: the last five times; three the same in a row is their usual amount
      const a = ((m.cnt[k] && m.cnt[k].a) || []).concat(`${it.unit}|${byWeight(it) ? Math.round(grams(it)) : r2(it.n)}`).slice(-5), l = a.slice(-3);
      m.cnt[k] = { a, t: Date.now() }; cap(m.cnt, 150, x => x.t || 0);
      const o = m.foods[k];
      if (l.length === 3 && l.every(x => x === l[0])) { const f = o || (m.foods[k] = { name: it.name, t: Date.now() }); f.un = +l[0].split('|')[1]; f.unit = f.each > 0 && f.unit ? f.unit : it.unit; if (f.unit !== it.unit) delete f.un; }
      else if (o && o.un && !a.some(x => x === `${o.unit}|${o.un}`)) delete o.un;
      return;
    }
    const o = m.foods[k] || (m.foods[k] = { name: it.name });
    o.name = it.name; o.t = Date.now(); if (by) o.by = by;
    if (w.size && !byWeight(it)) { o.each = r1(it.each); o.unit = it.unit; }
    if (w.how) { delete o.to; delete o.toName; o.made = (it.made || []).slice(0, 5); o.src = it.src; o.proc = it.proc; o.add = it.add; if (it.id) { o.id = it.id; delete o.per; } else { delete o.id; o.per = Object.assign({}, it.per); } }
    if (w.to) { o.to = w.to; o.toName = w.toName; delete o.per; delete o.id; delete o.made; }
    cap(m.foods, 80, x => x.t || 0);
  }
  // after a read: what is remembered for a food of this name is used on the phone too (the AI was told the same, when allowed)
  function useMem(it, photo) {
    const o = mem().foods[fold(it.name)]; if (!o || it.lab) return it;
    if (o.to) { const t = swapTo(it, o.to); if (t) { t.mem = 1; return t; } return it; }
    if (o.made || o.per || o.id) { it.made = (o.made || it.made || []).slice(); if (o.src) it.src = o.src; if (o.proc) it.proc = o.proc; if (o.add) it.add = o.add; if (o.id) it.id = o.id; else if (o.per) { it.per = Object.assign({}, o.per); it.id = ''; } it.mem = 1; }
    if (o.each > 0 && o.unit === it.unit && !(photo && it.sure >= 1)) { it.each = o.each; it.mem = 1; }
    return it;
  }
  // what goes to the AI about the person, each part only when they said yes to it: their diet and dish sizes (asked in 1.46),
  // and what is remembered about their food (asked here, the first time there is something)
  function aboutMe() {
    const o = {};
    if (st().aiMe === 1) {
      const d = String(st().diet || ''); if (d === 'veg' || d === 'egg') o.diet = d;
      const mine = st().mine && typeof st().mine === 'object' ? st().mine : {}, sizes = {};
      for (const k of ['katori', 'bowl', 'glass', 'cup']) if (+mine[k] > 0) sizes[k] = Math.round(+mine[k]);
      if (Object.keys(sizes).length) o.sizes = sizes;
    }
    if (st().aiKnow === 1) { const oil = oilNow(); if (oil) o.oil = oil; const know = factLines(30); if (know.length) o.know = know; }
    return Object.keys(o).length ? o : null;
  }

  // ---------------------------------------------------------------- a food: its numbers, and the food list's own food
  const PER0 = () => ({ kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: null, sat: null, salt: null });
  function fresh(x) {
    const per = Object.assign(PER0(), x.per || {}), unit = UN[x.unit] ? x.unit : 'serving';
    const it = { name: String(x.name || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Food', n: num(x.n) > 0 ? num(x.n) : 1, unit, each: num(x.each) > 0 ? num(x.each) : 100, id: x.id || '', per,
      made: Array.isArray(x.made) ? x.made.map(String).slice(0, 5) : [], src: x.src || 'home', proc: typeof x.proc === 'string' ? x.proc : 'A', add: { fat: num(x.add && x.add.fat), sugar: num(x.add && x.add.sugar) }, sure: x.sure == null ? 1 : +x.sure };
    if (x.mem) it.mem = 1; if (x.lab) it.lab = 1; if (x.gw) it.gw = 1; if (x.kt) it.kt = 1; if (x.pk) it.pk = 1; if (Array.isArray(x.wb)) it.wb = x.wb; if (x.est) it.est = 1; if (x.uz) it.uz = 1; if (x.hd) it.hd = +x.hd;
    if (byWeight(it)) { it.n = it.n * it.each; it.each = 1; }
    return it;
  }
  const inList = id => { const Fd = F(); return !!(id && Fd && Fd.rowById && Fd.rowById(id)); };
  function vals(it) {
    const g = grams(it), Fd = F(), t = it.id && Fd && Fd.valuesAt ? Fd.valuesAt(it.id, g) : null;
    if (t) return { kcal: t.v.kcal, p: t.v.p, c: t.v.c, f: t.v.f, fib: t.v.fib };
    const p = it.per || {}, k = g / 100; return { kcal: num(p.kcal) * k, p: num(p.p) * k, c: num(p.c) * k, f: num(p.f) * k, fib: num(p.fib) * k };
  }
  // a food from the food list as a line: its first household measure, or 100 g
  function tableItem(id) {
    const Fd = F(), x = Fd && Fd.rowById ? Fd.rowById(id) : null; if (!x) return null;
    const b = Fd.dbFood(x).base, us = (Fd.unitsOf ? Fd.unitsOf(x) : []).filter(u => !u.gram && !u.junk && u.label !== 'oz' && u.g > 0), u = us[0];
    const m = u && /^(?:1|one|an?)?\s*(katori|cup|bowl|plate|glass|piece|slice|tbsp|tsp|scoop|handful|packet|serving)s?\b/i.exec(u.label);
    const it = fresh({ name: x.name, n: m || u ? 1 : 100, unit: m ? m[1].toLowerCase() : u ? 'serving' : 'g', each: m || u ? u.g : 1, id: x.id, per: { kcal: b.kcal, p: b.p, c: b.c, f: b.f, fib: b.fib }, made: [], src: 'home', proc: '', sure: 2 });
    it.pk = 1; return it;
  }
  // the list's food in place of this one, for the same amount
  function swapTo(it, id) {
    const t = tableItem(id); if (!t) return null;
    if (!byWeight(it) && it.unit === t.unit) t.n = it.n;                 // "2 katori" stays 2 katori, of the list's own size
    else if (grams(it) > 0) { t.unit = wt(it) === 'ml' ? 'ml' : 'g'; t.each = 1; t.n = Math.max(1, Math.round(grams(it))); }
    t.sure = it.sure; return t;
  }
  // 1.80: a food of the list under the name the AI read takes the list's numbers for 100 g, as when it is picked by hand: one food had two ("Greek yogurt": 97 from a
  // photo, 67 by hand). ai: the AI's own numbers, kept beside it for "Use the photo's guess". Left as it was read: what the person taught GymDay, a pack's label,
  // an order, a dish they make with little or much oil (the AI was told; the list has the usual recipe), and everything when it is off in Settings
  const listOn = () => st().listNum !== 0 && window.__list180 !== false;
  function toList(it) {
    const Fd = F(); if (!listOn() || !Fd || !Fd.sameFood || it.id || it.lab || it.mem || it.kt || it.pk || it.wb || it.est || it.uz) return it;
    let x = null; try { x = Fd.sameFood(it.name, { out: it.src === 'out', per: it.per }); } catch (e) { /* as it was read */ } if (!x) return it;
    const oil = oilNow(); if ((oil === 'little' || oil === 'lot') && it.src !== 'out' && Fd.oily && Fd.oily(x)) return it;
    const b = Fd.dbFood(x).base; it.ai = Object.assign({}, it.per); it.id = x.id; it.per = Object.assign({}, it.per, { kcal: b.kcal, p: b.p, c: b.c, f: b.f, fib: b.fib }); return it;
  }
  const total = () => R.items.reduce((a, it) => { const v = vals(it); for (const k in a) a[k] += v[k] || 0; return a; }, { kcal: 0, p: 0, c: 0, f: 0, fib: 0 });
  const stepOf = it => (byWeight(it) ? (it.n >= 300 ? 50 : it.n >= 60 ? 10 : 5) : /^(piece|slice|scoop|packet|handful)$/.test(it.unit) ? (it.n % 1 || it.n < 1 ? 0.5 : 1) : 0.5);

  // what the opened row says about it, and the way back to the AI's own numbers (remembered for this food, as every change is)
  const listTxt = it => { const Fd = F(), x = it.ai && it.id && Fd && Fd.rowById ? Fd.rowById(it.id) : null; return x ? `Counted as “${String(x.name).replace(/\s*\([^)]*\)/g, '').trim()}” in the food list: ${n0(it.per.kcal)} kcal in 100 g` : ''; };
  const aiKcal = it => grams(it) * num(it.ai && it.ai.kcal) / 100, aiTxt = it => (it.ai && Math.abs(aiKcal(it) - vals(it).kcal) >= 5 ? `Use the ${R && R.photo ? 'photo’s' : 'AI’s'} guess: ${n0(aiKcal(it))} kcal` : '');
  ACT.rdAiNum = el => {
    const mine = R, it = mine && !mine.busy && mine.items[+el.dataset.i]; if (!it || !it.ai) return; const was = { id: it.id, per: it.per, ai: it.ai, sure: it.sure }, k = fold(it.name), old = mem().foods[k] ? JSON.stringify(mem().foods[k]) : '', d = Math.round(aiKcal(it) - vals(it).kcal);
    it.per = Object.assign({}, it.ai); it.id = ''; delete it.ai; keepMem(it, 'changed', { how: true }); S.save(true); paint(); const say = `${it.name}: ${d > 0 ? '+' : '−'}${n0(Math.abs(d))} kcal, from now on`, U = window.Motion && window.Motion.undoToast;
    if (U) U(say, () => { if (old) mem().foods[k] = JSON.parse(old); else delete mem().foods[k]; Object.assign(it, was); S.save(true); if (R === mine) paint(); }); else toast(say);
  };

  // ---------------------------------------------------------------- the meal being checked
  let R = null;        // { pics, text, meal, t0, items, questions, note, busy, err, fixing, editId, photo, say (the Fix box's words), fixes (what was already put right) }
  const MAXFIX = 5;   // 1.62: how many times a meal can be put right with words (each is a read by the AI)
  // 1.78 (22): more photos of a meal that is already read: all of them are read again, together. If that read doesn't come, or it is
  // cancelled, the meal is as it was (keep8: everything the meal had; rn: which read counts)
  function again(pics) {
    const m = R; if (!m || m.busy || m.editId || !m.photo || !pics || !pics.length || m.pics.length >= 4) return;
    const keep = Object.assign({}, m); Object.assign(m, { pics: m.pics.concat(pics).slice(0, 4), items: [], questions: [], note: '', pc: null, busy: true, err: '', fixes: [], say: '', guess: 0, canGuess: false, w5: false, keep8: keep, rn: (m.rn || 0) + 1 });
    sheet(); read(m);
  }
  function asWas(m) { const k = m.keep8, rn = (m.rn || 0) + 1; for (const x of Object.keys(m)) delete m[x]; Object.assign(m, k, { busy: false, rn }); delete m.keep8; sheet(); }
  function start(o) {
    const Fd = F();
    R = { pics: (o.pics || []).slice(0, 4), text: String(o.text || '').trim().slice(0, 2000), said: o.said ? 1 : 0, heard: String(o.heard || '').slice(0, 160), meal: o.meal || (Fd && Fd.mealFor ? Fd.mealFor() : 'l'), t0: o.t0 || 0, items: [], questions: [], note: '', busy: true, err: '', saved: o.saved || null, guess: o.guess ? 1 : 0, pt: +o.pt || 0 };          // 1.77: pt: the time taken from the photo
    R.photo = R.pics.length > 0;
    sheet(); read(R);
  }
  async function read(mine) {
    const rn = mine.rn;
    const Fd = F(), dbP = Fd && Fd.loadDb ? Fd.loadDb().catch(() => null) : Promise.resolve(null);      // the food list, for the staples' own numbers
    let r = null, err = null;
    // 1.54: guess: 1 asks for the closest food it looks like (marked Guess) when the AI isn't sure what a food is
    const ord = mine.photo && window.Order174 && window.Order174.on() ? 1 : undefined;          // 1.74: the picture may be an order
    let more = null; if (US()) { try { more = await US().send(mine, mine.pics.map(p => (ord && p.scr) || p.big)); } catch (e) { /* as without it */ } if (R !== mine || mine.rn !== rn) return; }          // 1.75
    try { r = await ask({ kind: 'read', ord, text: mine.heard && mine.text.length < 400 ? `${mine.text} (said aloud; the phone heard: "${mine.heard}")` : mine.text || undefined, meal: mine.meal, ask: 3, guess: mine.guess ? 1 : undefined, ...withUs(more) }, mine.pics.map(p => (ord && p.scr) || p.big)); await dbP; } catch (e) { err = e || {}; }
    if (R !== mine || mine.rn !== rn) return;
    if (!err && (!r || !r.read || !Array.isArray(r.read.items))) err = { old: true };
    if (err) return fail(mine, err);
    delete mine.keep8;
    if (ord && r.read.order && r.read.items.length) return window.Order174.took(mine, r.read);
    take(mine, r.read); mine.busy = false; sheet();
  }
  // 1.78 (118, waitread178.js): a photo kept without internet, read by itself: only the AI's answer comes back, nothing is shown
  async function bg(pics, meal) {
    const Fd = F(); if (Fd && Fd.loadDb) Fd.loadDb().catch(() => null); const ord = window.Order174 && window.Order174.on() ? 1 : undefined, m = { pics, text: '', meal, photo: true, items: [], questions: [] }, L = pics.map(p => p.big);
    let more = null; if (US()) try { more = await US().send(m, L); } catch (e) { /* as without it */ }
    const r = await ask({ kind: 'read', ord, meal, ask: 3, ...withUs(more) }, L); if (!r || !r.read || !Array.isArray(r.read.items)) throw { old: true }; return { read: r.read, u5: m.u5 || null };          // (u5: which of the person's usual foods were named to the AI: its answer points at them)
  }
  // … and shown when the person opens it: the same screen as after any read. o: { meal, t0, wait (which one it was), u5 }; err: the words when it could not be read
  async function openRead(pics, read, o, err) {
    const Fd = F(); if (Fd && Fd.loadDb) await Fd.loadDb().catch(() => null);
    const mine = R = { pics: pics.slice(0, 4), text: '', said: 0, heard: '', meal: o.meal || 'l', t0: o.t0 || 0, items: [], questions: [], note: '', busy: false, err: err || '', saved: null, guess: 0, pt: 0, photo: true, wait: o.wait || '' };
    if (err) { mine.canGuess = true; sheet(); return; } if (read.order && window.Order174 && window.Order174.on() && read.items.length) { window.Order174.took(mine, read); return; }
    if (US()) { mine.u5 = o.u5 || { keys: [], sent: 0 }; if (US().imgs) try { const im = await US().imgs(mine.pics.map(p => p.big)); if (im) mine.im5 = im; } catch (e) { /* without the small pictures */ } } if (R !== mine) return; take(mine, read); sheet();
  }
  const withUs = more => { const me = Object.assign({}, aboutMe() || {}, (more && more.me) || {}); return Object.assign({}, more || {}, { me: Object.keys(me).length ? me : undefined }); };
  // asIs (1.74): an order: names and quantities from a list, not sizes from a photo
  function take(mine, read, asIs) {
    mine.items = read.items.map(fresh).map(it => (asIs ? it : toList(useMem(it, mine.photo))));
    const K = !asIs && mine.photo && C() && C().photoK ? C().photoK() : null; mine.pc = null;
    mine.items.forEach(it => { it.g0 = grams(it); if (K && !it.lab && it.sure < 2 && !(it.mem && it.each > 0 && mem().foods[fold(it.name)] && mem().foods[fold(it.name)].each)) { if (byWeight(it)) it.n = Math.round(it.n * K.k); else it.each = r1(it.each * K.k); it.pc = K.k; mine.pc = K; } });
    mine.r0 = asIs ? null : read.items.map((x, i) => { mine.items[i].r8 = i; return { x: fresh(x).name, g: mine.items[i].g0 }; });          // 1.78 (105): what the read said (r8: which of them a line is)
    mine.questions = (read.questions || []).filter(q => q && mine.items[q.i] && Array.isArray(q.options) && q.options.length >= 2).slice(0, 3).map(q => ({ q: String(q.q), i: q.i, options: q.options }));
    mine.note = String(read.note || '');
    if (US() && !asIs) US().settle(mine, read);          // 1.75: which of these are foods the person has often, and what to ask
    if (mine.r0) mine.items.forEach(it => { const o = mine.r0[it.r8]; if (o) { o.sx = it.name; o.s = grams(it); } });          // … and how each was shown first: only what the person changes from there is put right
  }
  // the read didn't come: an older server, no signal, the day's limit. The older ways take over, with a word about why.
  function fail(mine, e) {
    if (mine.keep8) { asWas(mine); toast(e.offline ? 'No internet just now. Your meal is as it was.' : e.status === 429 && e.message ? e.message : 'Those photos couldn’t be read together. Your meal is as it was.'); return; }          // 1.78 (22)
    if (e.old) { srvOff = Date.now(); try { localStorage.setItem(LS, String(srvOff)); } catch (x) { } }
    if (e.status === 422 || e.aiNo) {
      mine.busy = false; mine.err = e.message || "That didn't read as food.";
      // 1.54: a photo the AI found no food in (it already looked twice): "It's food: guess it" asks for its best guess, once
      let why = ''; try { why = (JSON.parse(e.raw || '{}') || {}).reason || ''; } catch (x) { }
      mine.canGuess = e.status === 422 && mine.photo && !mine.guess && window.__v154 !== false && (why === 'no_food' || /no food could be made out/i.test(mine.err));
      sheet(); return;
    }
    R = null; A.closeSheet();
    if (e.offline && mine.pics.length && window.WaitRead178) { window.WaitRead178.offer(mine.pics, { meal: mine.meal, t0: mine.t0, wait: mine.wait }); return; }          // 1.78 (118)
    const why = e.old ? '' : e.message || '';
    if (mine.pics.length) { if (why && !e.offline) toast(why); ACT.kcPhoto(null, null, { pics: mine.pics, meal: mine.meal, old: 1 }); }
    else { toast(why && e.status === 429 ? why.replace(/\s*Type the calories.*$/i, '') + ' Matched to the food list instead.' : 'The AI can’t be reached just now: matched to the food list instead.'); if (window.Meals && window.Meals.byList) window.Meals.byList(mine.text, mine.meal); }
  }

  // ---------------------------------------------------------------- the screen
  const dot = it => (H() && H().dotOf ? H().dotOf(it) : '');
  function rowHtml(it, i) {
    if (SL()) return SL().row(it, i, R);
    const v = vals(it), tags = (it.sure === 0 && !it.gw && !it.kt ? '<span class="mr-tag mr-guess">Guess</span>' : '') + (it.gw ? '<span class="mr-tag">weighed</span>' : it.uz ? '<span class="mr-tag">your usual</span>' : it.mem ? '<span class="mr-tag">as usual</span>' : '') + (it.kt ? '<span class="mr-tag">your calories</span>' : '') + (it.lab ? '<span class="mr-tag">from the pack</span>' : '') + (window.Order174 && !it.kt ? window.Order174.tag(it) : '');
    let h = `<div class="mr-row" data-i="${i}"><div class="mr-top">${dot(it)}<button class="mr-name" data-act="rdOpen" data-i="${i}" data-w="name" aria-expanded="${it.open === 'name'}">${esc(it.name)}</button><button class="mr-kcal" data-act="rdOpen" data-i="${i}" data-w="kcal" aria-label="${n0(v.kcal)} kcal. Change the calories"><b id="rdK${i}">${n0(v.kcal)}</b> kcal</button><button class="mr-x" data-act="rdX" data-i="${i}" aria-label="Remove ${esc(it.name)}" title="Remove"></button></div>
      <div class="mr-amt"><button class="mr-step" data-act="rdStep" data-i="${i}" data-d="-1" aria-label="Less ${esc(it.name)}">−</button><button class="mr-n" data-act="rdOpen" data-i="${i}" data-w="amt" id="rdN${i}" aria-label="Amount: ${esc(amount(it))}. Change it">${esc(amount(it))}</button><button class="mr-step" data-act="rdStep" data-i="${i}" data-d="1" aria-label="More ${esc(it.name)}">+</button><span class="xs muted mr-each" id="rdE${i}">${byWeight(it) ? '' : `${g1(it.each)} ${wt(it)} each`}</span>${tags}</div>
      ${it.made.length ? `<div class="xs muted mr-made">${esc(it.made.join(' · '))}</div>` : ''}`;
    return h + editHtml(it, i) + '</div>';
  }
  // what is open under a food: its amount, its calories, or another food in its place
  function editHtml(it, i) {
    const v = vals(it); let h = '';
    if (it.open === 'amt') h += `<div class="mr-edit"><div class="row" style="gap:8px">${byWeight(it) ? '' : `<label class="grow"><span class="xs muted">How many</span><input class="input" data-rd="n" data-i="${i}" type="number" inputmode="decimal" step="any" value="${r3(it.n)}"></label><label class="grow"><span class="xs muted">${wt(it)} in one</span><input class="input" data-rd="each" data-i="${i}" type="number" inputmode="decimal" step="any" value="${r1(it.each)}"></label>`}<label class="grow"><span class="xs muted">Weighed, ${wt(it)}</span><input class="input" data-rd="g" data-i="${i}" type="number" inputmode="decimal" step="any" value="${it.gw || byWeight(it) ? g1(grams(it)) : ''}" placeholder="${g1(grams(it))}"></label></div><p class="xs dim mt4">Weighed it? Type the weight of all of it: that is exact${byWeight(it) ? '' : ', and GymDay remembers the size of one for next time'}.</p></div>`;
    if (it.open === 'kcal') h += `<div class="mr-edit"><label><span class="xs muted">Calories for this amount (kcal)</span><input class="input" data-rd="kcal" data-i="${i}" type="number" inputmode="numeric" value="${Math.round(v.kcal)}"></label><p class="xs dim mt4">Type the calories you know (a menu, a pack). Protein, carbs and fat keep their share.</p></div>`;
    if (it.open === 'name') h += `<div class="mr-edit"><label><span class="xs muted">Not ${esc(it.name)}? Find the right food</span><input class="input" data-rd="q" data-i="${i}" type="search" placeholder="Search the food list" autocomplete="off"></label><div id="rdRes${i}"></div>${US() ? US().ownHtml(it, i) : ''}<div class="row mt8"><button class="btn sm danger" data-act="rdDel" data-i="${i}">Remove this food</button></div></div>`;
    return h;
  }
  const qHtml = (q, k) => (q.us && US() ? US().qHtml(q, k, R) : `<div class="mr-q" data-k="${k}"><div class="small"><b>${esc(q.q)}</b></div><div class="mr-opts">${q.options.map((o, j) => `<button class="chip${j === 0 ? ' on' : ''}" data-act="rdAns" data-k="${k}" data-j="${j}">${esc(o.label)}${j === 0 && window.__do179 !== false ? '<i class="rec9">Most likely</i>' : ''}</button>`).join('')}<button class="chip mr-ns" data-act="rdAns" data-k="${k}" data-j="-1">Not sure</button></div></div>`);
  const sumHtml = () => { const t = total(); return `<div class="grow small">Total <b id="rdSum">${n0(t.kcal)}</b> kcal<div class="xs muted" id="rdMac">P ${g1(t.p)} · C ${g1(t.c)} · F ${g1(t.f)} g</div></div>`; };
  const meAsk = () => (R && !R.busy && !R.editId && st().aiKnow == null && factLines(1).length ? `<div class="kc-me" id="rdMe"><div class="small"><b>Use what GymDay remembers?</b> With each meal, GymDay can also tell the AI your usual sizes and how your food is made, so it asks less and guesses better. Nothing else about you is sent.</div><div class="row mt8"><button class="btn sm primary" data-act="rdMe" data-v="1">Yes, use it</button><button class="btn sm" data-act="rdMe" data-v="0">No</button></div></div>` : '');
  // 1.62: the Fix box. While it has any words the bottom button says Fix (and applies them), so a meal is never saved without the fix
  // that was just typed; the little Fix button beside the box is gone. After a fix the words stay as a line with a tick and a new empty
  // box waits for another one (up to MAXFIX). The words survive a redraw (R.say). Words that failed stay in the box.
  const sayOn = () => !!(R && String(R.say || '').trim());
  const mainText = edit => (sayOn() ? 'Fix' : edit ? 'Save' : 'Save meal');
  function fixHtml() {
    const done = (R.fixes || []).map(t => `<div class="mr-fixd162 row"><span class="mr-tk162" aria-hidden="true">✓</span><span class="grow small">${esc(t)}</span><span class="sr-only">Put right</span></div>`).join('');
    const more = (R.fixes || []).length < MAXFIX;
    return `<div class="mr-fix"><label class="lbl" for="rdSay">${(R.fixes || []).length ? 'Another fix?' : 'Something wrong? Tell the AI'}</label>${done}${more
      ? `<div class="row kc-tr mr-say"><textarea class="input grow grow-box" id="rdSay" rows="1" maxlength="1500" placeholder="${(R.fixes || []).length ? 'e.g. and the tea had no sugar' : 'e.g. it was 2 chapatis, and add a glass of buttermilk'}">${esc(R.say || '')}</textarea>${window.Voice ? window.Voice.micFor('rdSay') : ''}</div>`
      : `<p class="xs dim mt4">That is ${MAXFIX} fixes for this meal. Change the rest with − and +, or tap a food.</p>`}</div>`;
  }
  // the bottom button follows the box: Fix with words in it, Save without; a screen reader is told when it changes
  function syncMain() {
    const b = $('#rdMain'); if (!b || !R) return; const was = b.dataset.act, on = sayOn(), edit = !!R.editId;
    b.dataset.act = on ? 'rdFix' : 'rdSave'; b.textContent = mainText(edit);
    if (was !== b.dataset.act) { const l = $('#rdMainSay'); if (l) l.textContent = on ? 'The button now says Fix' : `The button now says ${mainText(edit)}`; }
  }
  function sheet() {
    R.fixes = R.fixes || []; if (typeof R.say !== 'string') R.say = '';
    const edit = !!R.editId, pic = R.pics[0], oh = window.Order174 && R.ord ? window.Order174.html(R) : '';
    let h = `<h2>${edit ? 'Change this meal' : 'Check your meal'}</h2>${pic && SL() ? SL().photo(R) : pic ? `<img class="kc-shot mr-shot" src="${pic.big || pic.thumb}" alt="Your meal">` : R.text && !edit ? `<p class="xs muted mr-said">“${esc(R.text)}”</p>` : ''}`;
    if (R.busy && R.fixing) h += `<div class="kc-ai">${A.aiWait('Putting that right…', `<b id="rdHeard" class="mr-heard">${quoted(R.now)}</b>What you said and the foods on the list go to the AI service set up for your account, only for this.`)}</div><div class="row mt16"><button class="btn grow" data-act="rdFixStop">Cancel</button></div>`;
    else if (R.busy) h += `<div class="kc-ai">${A.aiWait(R.guess && R.photo ? 'Guessing what it is…' : R.photo ? 'Reading your photo…' : 'Reading your meal…', `${R.photo ? 'The picture' : R.said ? 'What you said' : 'What you typed'} is sent to the AI service set up for your account, only to be read.`)}</div>${US() ? US().waitHtml(R) : ''}<div class="row mt16"><button class="btn grow" data-act="rdCancel">Cancel</button></div>`;
    else if (R.err && R.canGuess) h += `<p class="small mt8" id="rdErr">${esc(R.err)}</p><button class="btn primary block mt12" data-act="rdGuess">It’s food: guess it</button><p class="xs dim mt4">The AI names the closest food it looks like, marked Guess, for you to check.</p><div class="row mt12"><button class="btn" data-act="rdCancel">Close</button><button class="btn grow" data-act="rdRetype">${R.text ? 'Type it again' : 'Type it instead'}</button></div>`;
    else if (R.err) h += `<p class="small mt8" id="rdErr">${esc(R.err)}</p><div class="row mt16"><button class="btn" data-act="rdCancel">Close</button><button class="btn primary grow" data-act="rdRetype">${R.text ? 'Type it again' : 'Type it instead'}</button></div>`;
    else {
      if (window.Order174 && R.ord) h += window.Order174.top(R);
      h += `${SL() ? SL().when(R) : ''}<div class="kc-meals mr-meal"${SL() && !R.w5 ? ' hidden' : ''} role="group" aria-label="Meal">${MEALS.map(([k, nm]) => `<button class="chip ${R.meal === k ? 'on' : ''}" data-act="rdMeal" data-v="${k}">${nm}</button>`).join('')}</div>${!edit && !R.t0 && C() && C().whenRow && !(SL() && !R.w5) ? C().whenRow(R.meal, true) : ''}${(US() && US().meHtml(R)) || meAsk()}
        ${US() ? US().keepHtml(R) : ''}${R.questions.length ? `<div class="mr-qs" id="rdQs"><div class="k2">Quick check</div>${R.questions.map(qHtml).join('')}</div>` : ''}
        <div id="rdRows">${R.items.map(rowHtml).join('')}</div>${US() ? US().addedHtml(R) : ''}<button class="btn sm ghost mr-add" data-act="rdAdd">+ Add a food</button><div id="rdAddBox"></div>
        ${R.note || R.pc ? `<p class="xs muted mt8" id="rdNote">${esc(R.note)}${R.pc ? `${R.note ? ' ' : ''}Sizes are ${R.pc.k > 1 ? 'up' : 'down'} ${Math.round(Math.abs(R.pc.k - 1) * 100)}% from your ${R.pc.n} weighed checks.` : ''}</p>` : ''}
        ${can() ? fixHtml() : ''}
        <p class="xs dim mt8">${SL() ? `Tap a food to change how much, or to pick another one. ${R.photo ? 'Amounts from a photo are estimates.' : ''}</p><p hidden>` : ''}${R.photo ? 'Amounts from a photo are estimates: use − and +, or tap an amount to type what you weighed. ' : ''}Tap a name to pick another food, a number to change it${window.__v154 !== false ? ', ✕ to remove it' : ''}.</p><button class="kc-lk kc-lkb" data-act="rdMemOpen">What GymDay remembers</button>
        <div class="kc-foot"><div class="row">${sumHtml()}</div><div class="row mt12">${edit ? `<button class="btn danger" data-act="rdRemove">Remove</button>` : `<button class="btn" data-act="rdCancel">Cancel</button>`}<button class="btn primary grow" id="rdMain" data-act="${sayOn() ? 'rdFix' : 'rdSave'}">${mainText(edit)}</button></div><span class="sr-only" id="rdMainSay" aria-live="polite"></span></div>`;
    }
    if (oh) h = oh;
    A.openSheet(h, s => {
      const panel = s.querySelector('.panel');
      panel.addEventListener('input', e => {
        const t = e.target; if (t && t.id === 'rdSay' && R) { R.say = t.value; syncMain(); return; }
        const k = t.dataset && t.dataset.rd; if (!k || !R) return; const i = +t.dataset.i, it = R.items[i];
        if (k === 'add' || (k === 'q' && it)) {
          const Fd = F(), list = Fd && Fd.searchList ? Fd.searchList(t.value) : [], box = k === 'add' ? $('#rdAddRes') : $('#rdRes' + i);
          if (box) box.innerHTML = list.map(a => `<button class="kc-alt" data-act="${k === 'add' ? 'rdAddUse' : 'rdUse'}" data-i="${i}" data-fid="${esc(a.id)}"><span class="grow">${esc(a.name)}</span><span class="xs muted">${a.kcal} kcal in 100 g</span></button>`).join('') || (t.value.trim() ? '<p class="xs muted mt4">Nothing found in the food list.</p>' : '');
          return;
        }
        if (!it) return; const v = num(t.value);
        if (k === 'n' && v > 0) { it.n = v; it.sure = 2; delete it.gw; delete it.dec; }          // (1.72: a typed amount decides again between quarters and tenths)
        if (k === 'each' && v > 0) { it.each = v; it.sure = 2; it.sized = 1; delete it.gw; }
        if (k === 'g' && v > 0) { if (byWeight(it)) it.n = v; else it.each = v / it.n; it.gw = 1; it.sure = 2; it.sized = 1; }
        if (k === 'kcal' && v > 0 && it.ref) {          // their own calories: the food keeps its make-up, scaled; no longer the list's own numbers
          const r = it.ref.kcal > 0 ? v / it.ref.kcal : 0, q = 100 / (grams(it) || 100);
          it.per = Object.assign({}, it.ref.per); if (r > 0) { for (const m of Object.keys(it.per)) if (it.per[m] != null) it.per[m] = it.per[m] * r; } else it.per.kcal = v * q;
          it.id = ''; it.kt = 1; delete it.wb; delete it.ai;
        }
        paintRow(i, t);
      });
    }, () => { });
  }
  // numbers only: the row's text and the totals, without redrawing the box being typed in
  function paintRow(i, keep) {
    const it = R.items[i], v = vals(it), set = (id, s) => { const e = $(id); if (e) e.textContent = s; };
    set('#rdK' + i, n0(v.kcal)); set('#rdN' + i, amount(it)); set('#rdA' + i, amountG(it)); set('#rdL' + i, listTxt(it)); { const b = $('#rdG' + i); if (b) { b.textContent = aiTxt(it); b.hidden = !b.textContent; } } set('#rdE' + i, byWeight(it) ? '' : `${g1(it.each)} ${wt(it)} each`);
    if (keep) for (const [k, v] of [['n', r3(it.n)], ['each', r1(it.each)], ['g', it.gw || byWeight(it) ? g1(grams(it)) : '']]) { const b = document.querySelector(`[data-rd="${k}"][data-i="${i}"]`); if (b && b !== keep) { b.value = v; if (k === 'g') b.placeholder = g1(grams(it)); } }
    paintSum();
  }
  function paintSum() { const t = total(); const a = $('#rdSum'), b = $('#rdMac'); if (a) a.textContent = n0(t.kcal); if (b) b.textContent = `P ${g1(t.p)} · C ${g1(t.c)} · F ${g1(t.f)} g`; }
  function paint() { const box = $('#rdRows'); if (!box || !R) return sheet(); box.innerHTML = R.items.map(rowHtml).join(''); const qs = $('#rdQs'); if (qs) { if (R.questions.length) qs.innerHTML = `<div class="k2">Quick check</div>${R.questions.map(qHtml).join('')}`; else qs.remove(); } paintSum(); }

  ACT.rdOpen = el => { const it = R && R.items[+el.dataset.i]; if (!it) return; const w = el.dataset.w; R.items.forEach(x => { if (x !== it) x.open = ''; }); it.open = it.open === w ? '' : w; if (it.open) it.more = 1;
    if (it.open === 'kcal') { const v = vals(it), q = 100 / (grams(it) || 100); it.ref = { kcal: v.kcal, per: Object.assign({}, it.per, { kcal: v.kcal * q, p: v.p * q, c: v.c * q, f: v.f * q, fib: v.fib * q }) }; }
    paint(); const inp = document.querySelector(`.mr-row[data-i="${el.dataset.i}"] .mr-edit input`); if (inp && it.open) setTimeout(() => { try { inp.focus(); if (inp.select && inp.type !== 'search') inp.select(); } catch (e) { } }, 60); };
  ACT.rdStep = el => {
    const i = +el.dataset.i, it = R && R.items[i]; if (!it) return; const d = +el.dataset.d;
    if (AM() && !byWeight(it)) { if (it.dec == null) it.dec = AM().tenths(it.n); it.n = Math.round(AM().next(it.n, d, { dec: it.dec, piece: PIECE.test(it.unit) }) * 1000) / 1000; }          // 1.72: by quarters, or by tenths
    else { const s = stepOf(it); let n = Math.round((it.n + d * s) / s) * s; if (n <= 0) n = !byWeight(it) && it.n > 0.5 ? 0.5 : it.n; it.n = r2(n); }
    it.sure = Math.max(it.sure, 1); paintRow(i);
  };
  // 1.54: a food taken out before saving (✕ on its line, or Remove this food under its name); Undo puts it back where it was,
  // with its Quick check question (the ✕ is drawn by CSS, so a line's text stays the food's)
  ACT.rdDel = el => {
    const mine = R, i = +el.dataset.i, it = mine && !mine.busy ? mine.items[i] : null; if (!it) return;
    const asked = mine.questions.filter(q => q.i === i);
    mine.items.splice(i, 1); mine.questions = mine.questions.filter(q => q.i !== i).map(q => (q.i > i ? Object.assign(q, { i: q.i - 1 }) : q)); paint();
    const U = window.Motion && window.Motion.undoToast; if (window.__v154 === false || !U) return;
    const nm = String(it.name || 'Food'), back = () => {
      if (R !== mine || mine.busy || mine.items.length >= 16) return;
      const k = Math.min(i, mine.items.length); it.open = ''; mine.items.splice(k, 0, it);
      mine.questions.forEach(q => { if (q.i >= k) q.i++; }); asked.forEach(q => { q.i = k; mine.questions.push(q); }); mine.questions.sort((a, b) => a.i - b.i);
      if (asked.length && !$('#rdQs')) sheet(); else paint();
    };
    U((nm.length > 40 ? nm.slice(0, 39) + '…' : nm) + ' removed', back);
  };
  ACT.rdX = el => ACT.rdDel(el);
  ACT.rdUse = el => {              // another food from the list for this line: remembered for the name the AI gave it
    const i = +el.dataset.i, it = R && R.items[i], t = it && swapTo(it, el.dataset.fid); if (!t) return;
    t.sure = 2; if (US()) US().picked(R, it, t); if (fold(it.name) !== fold(t.name)) { if (!it.uz) keepMem(it, 'picked', { to: t.id, toName: t.name }); S.save(true); }
    if (it.r8 != null) t.r8 = it.r8; R.items[i] = t; R.questions = R.questions.filter(q => q.i !== i); paint();
  };
  ACT.rdAdd = () => { const b = $('#rdAddBox'); if (!b) return; b.innerHTML = b.innerHTML ? '' : `<div class="mr-edit"><input class="input" data-rd="add" type="search" placeholder="Search the food list" autocomplete="off" aria-label="Search the food list"><div id="rdAddRes"></div></div>`; const i = b.querySelector('input'); if (i) setTimeout(() => i.focus(), 60); };
  ACT.rdAddUse = el => { const t = R && tableItem(el.dataset.fid); if (!t || R.items.length >= 16) return; t.hd = 2; R.items.push(t); const b = $('#rdAddBox'); if (b) b.innerHTML = ''; paint(); };
  ACT.rdMeal = el => { if (!R) return; R.meal = el.dataset.v; el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el));
    const w = document.querySelector('#sheet .kc-when'); if (w && C() && C().whenRow) { const t = document.createElement('div'); t.innerHTML = C().whenRow(R.meal, true); if (t.firstChild) w.parentNode.replaceChild(t.firstChild, w); } };
  ACT.rdMe = el => { S.setPerm('aiKnow', +el.dataset.v ? 1 : 0); S.save(true); const b = $('#rdMe'); if (b) b.remove(); toast(st().aiKnow ? 'From the next meal on' : 'Not sent'); };
  ACT.rdCancel = () => { if (R && R.busy && R.keep8) { asWas(R); return; } R = null; A.closeSheet(); };          // (1.78: a read with one more photo, cancelled: the meal as it was)
  // 1.54: the same photo again, asking for the AI's best guess (the server asks once only for a guess)
  ACT.rdGuess = () => { const mine = R; if (!mine || mine.busy || !mine.canGuess) return; mine.guess = 1; mine.canGuess = false; mine.err = ''; mine.busy = true; sheet(); read(mine); };
  ACT.rdRetype = () => { const o = R; R = null; if (ACT.kcType) { ACT.kcType({ dataset: { meal: o.meal } }); const i = $('#mlTypeIn'); if (i) { i.value = o.text; i.dispatchEvent(new Event('input', { bubbles: true })); } } };
  // an answer: what it changes is in it, so the numbers change at once; and it is remembered for this food
  ACT.rdAns = el => {
    const k = +el.dataset.k, j = +el.dataset.j, q = R && R.questions[k], it = q && R.items[q.i]; if (!it) return;
    if (j >= 0) {
      const o = q.options[j], was = vals(it).kcal; let set = o.set || {};
      const ai = it.ai, k0 = fold(it.name); if (ai && (set.id != null || set.per || (set.name && fold(set.name) !== k0))) {          // 1.80: another food: its own numbers; the same one made another way: the list's, and the difference the answer makes to the AI's
        delete it.ai; if (!set.id) it.id = ''; const other = set.name && fold(set.name) !== k0;
        if (other) it.per = Object.assign({}, ai); else if (!set.id && set.per) { const L = it.per, d = {}; for (const f of ['p', 'c', 'f', 'fib', 'kcal']) if (set.per[f] != null) d[f] = Math.max(0, num(L[f]) + num(set.per[f]) - num(ai[f])); if (d.kcal == null) d.kcal = Math.max(0, Math.round(num(L.kcal) + [['p', 4], ['c', 4], ['f', 9], ['fib', 2]].reduce((n, [f, q]) => n + (set.per[f] != null ? q * (num(set.per[f]) - num(ai[f])) : 0), 0))); set = Object.assign({}, set, { per: Object.assign({}, set.per, d) }); }
      }
      for (const f of ['n', 'each', 'name', 'unit', 'src', 'proc']) if (set[f] != null && set[f] !== '') it[f] = set[f];
      if (set.id != null) it.id = set.id; if (Array.isArray(set.made)) it.made = set.made.slice(0, 5); if (set.add) it.add = { fat: num(set.add.fat), sugar: num(set.add.sugar) };
      if (set.per) { if (set.per.kcal == null) { const p = Object.assign({}, it.per, set.per); set.per.kcal = Math.round(4 * num(p.p) + 4 * num(p.c) + 9 * num(p.f) + 2 * num(p.fib)); } Object.assign(it.per, set.per); }
      if (byWeight(it) && it.each !== 1) { it.n = it.n * it.each; it.each = 1; }
      it.sure = 2; delete it.kt; if (set.name && fold(set.name) !== k0 && !set.id) toList(it);
      keepMem(it, 'answer', { how: true, size: set.each != null });
      if (/\b(oil|ghee|butter)\b/i.test(q.q)) { const lv = /\b(little|less|light|no )\b/i.test(o.label) ? 'little' : /\b(lot|lots|more|extra|rich|heavy)\b/i.test(o.label) ? 'lot' : /\b(normal|usual|some)\b/i.test(o.label) ? 'normal' : ''; if (lv) mem().oilN[lv] = (mem().oilN[lv] || 0) + 1; }
      S.save(true);
      const d = Math.round(vals(it).kcal - was); toast(d ? `${it.name}: ${d > 0 ? '+' : '−'}${n0(Math.abs(d))} kcal` : `${it.name}: kept as it is`);
    }
    R.questions.splice(k, 1); paint();
  };
  // in words: the list as it stands and what the person says go to the AI; the whole list comes back put right
  const forAi = it => ({ name: it.name, n: r2(it.n), unit: it.unit, each: r1(it.each), id: it.id || '', per: { kcal: Math.round(num(it.per.kcal)), protein: r1(it.per.p), carbs: r1(it.per.c), fat: r1(it.per.f), fibre: r1(it.per.fib), sugar: it.per.sug, sat: it.per.sat, salt: it.per.salt }, made: it.made, src: it.src, proc: it.proc || 'A', add: it.add, sure: it.sure });
  const quoted = t => (t ? `“${esc(t)}”` : '');
  ACT.rdFix = () => {
    const mine = R, box = $('#rdSay'), say = String(box ? box.value : (mine && mine.say) || '').trim(); if (!mine || mine.busy) return;
    mine.say = box ? box.value : mine.say;
    if ((mine.fixes || []).length >= MAXFIX) { toast(`That is ${MAXFIX} fixes for this meal. Change the rest with − and +, or tap a food.`); return; }
    if (say.length < 2) { toast('Say what is wrong first'); return; }
    fix(mine, say, '');
  };
  // say: the words; heard (1.71.2): what the phone made of them before GymDay put words right, for the AI to hold them against
  async function fix(mine, say, heard) {
    const before = mine.items.map(it => ({ k: fold(it.name), it })), run = mine.run = (mine.run || 0) + 1, was = { items: mine.items, questions: mine.questions, note: mine.note, mem: JSON.stringify(mem()) };
    const held = mine.busy && mine.fixing, line = $('#rdHeard'); mine.busy = true; mine.fixing = true; mine.now = say;
    if (!held) sheet(); else if (line) line.textContent = `“${say}”`;          // (held: the wait is on the screen already, or the person has put it away: the meal comes back when it is right)
    let r = null, err = null;
    let more = null; if (US()) { try { more = await US().send(mine, [], 1); } catch (e) { /* as without it */ } if (R !== mine || mine.run !== run) return; }
    try { r = await ask({ kind: 'read', meal: mine.meal, ...withUs(more), fix: { items: mine.items.map(forAi), say: heard ? `${say.slice(0, 250)} (said aloud; the phone heard: "${heard.slice(0, 100)}")` : say } }, []); } catch (e) { err = e || {}; }
    if (R !== mine || mine.run !== run) return; mine.busy = false; mine.fixing = false; mine.now = '';
    if (err || !r || !r.read || !Array.isArray(r.read.items) || !r.read.items.length) { mine.say = say; sheet(); toast((err && err.message) || 'That couldn’t be put right just now. Change it with − and +, or tap the food.'); return; }      // the words stay in the box, the button stays Fix, nothing is saved
    mine.items = r.read.items.map(fresh).map(it => {
      const old = before.find(b => b.k === fold(it.name)); if (!old) return /\b(k?cals?|calories?|kj|protein|carbs?|fat|sugar|oil|ghee|butter|cream|cheese|less|more|light|low|label|pack|made (?:with|of|from))\b/i.test(say) ? it : toList(it); if (old.it.r8 != null) it.r8 = old.it.r8;
      if (old.it.id && !it.id && inList(old.it.id) && Math.abs(num(old.it.per.kcal) - num(it.per.kcal)) < 1.5) { it.id = old.it.id; it.per = Object.assign({}, old.it.per); for (const f of ['uz', 'k5', 'ai']) if (old.it[f]) it[f] = old.it[f]; }          // 1.75: a food picked from the list keeps its numbers
      const o = old.it, same = Math.abs(grams(o) - grams(it)) < 0.5 && Math.abs(num(o.per.kcal) - num(it.per.kcal)) < 1.5 && (o.id || '') === (it.id || '');
      if (o.b0) it.b0 = o.b0;          // 1.74: an order's line: its first estimate, and a place's own numbers when the words changed neither them nor the size
      if (o.wb && Math.abs(o.each - it.each) < 0.6 && Math.abs(num(o.per.kcal) - num(it.per.kcal)) < 1.5) { it.wb = o.wb; it.id = o.id; it.per = o.per; it.each = o.each; it.sure = o.sure; return it; }
      if (o.est) it.est = 1;
      if (same) { for (const f of ['gw', 'kt', 'mem', 'pk', 'lab', 'g0']) if (o[f]) it[f] = o[f]; it.sure = o.sure; }
      else if (o.each !== it.each || num(o.per.kcal) !== num(it.per.kcal) || o.made.join('|') !== it.made.join('|')) keepMem(it, 'said', { how: !it.id || it.id !== o.id || o.made.join('|') !== it.made.join('|'), size: o.each !== it.each && !byWeight(it) });
      return it;
    });
    if (US()) { US().said(mine, before); US().settle(mine, r.read, { fix: 1, before, say }); }
    mine.questions = []; mine.note = String(r.read.note || ''); (mine.fixes = mine.fixes || []).push(say.slice(0, 1500)); mine.say = ''; S.save(true); sheet();
    // 1.71.2: said words go straight to the AI, so a word heard wrong is one tap from being taken back: the list as it was, the words in the box
    const now = mine.items, U = window.Motion && window.Motion.undoToast;
    if (U) U('Put right', () => { if (R !== mine || mine.busy || mine.items !== now) return; mine.items = was.items; mine.questions = was.questions; mine.note = was.note; mine.fixes.pop(); mine.say = say; try { st().kcMem = JSON.parse(was.mem); } catch (e) { /* as it is */ } S.save(true); sheet(); });
    else toast('Put right');
  }
  // 1.71.2: Cancel while a fix is on its way: back to the meal, with the words in the box (an answer that still comes is let go)
  ACT.rdFixStop = () => {
    const mine = R; if (!mine || !mine.fixing) { ACT.rdCancel(); return; }
    if (window.Speech && window.Speech.drop) window.Speech.drop();
    mine.run = (mine.run || 0) + 1; mine.busy = false; mine.fixing = false; mine.say = mine.now || mine.say || ''; mine.now = ''; sheet();
  };
  // 1.71.2: what is said into the Fix box goes straight on (speech.js): one tap on Fix, and from that moment one wait, with the words on the screen
  const plus = (a, b) => (a && b ? `${a}, ${b}` : a || b);
  window.VoiceOn = window.VoiceOn || {};
  window.VoiceOn.rdSay = {
    label: 'Fix', busy: 'Putting that right…', fixing: 1,
    can: () => !!(R && !R.busy && can() && (R.fixes || []).length < MAXFIX),
    hold: so => { const mine = R, box = $('#rdSay'); if (!mine || mine.busy) return false; mine.typed = String(box ? box.value : mine.say || '').trim(); if (A.draftDone) A.draftDone(); mine.busy = true; mine.fixing = true; mine.now = plus(mine.typed, so); sheet(); return true; },
    go: (text, heard) => { const mine = R; if (!mine) return false; if (!mine.fixing) { const box = $('#rdSay'); if (A.draftDone) A.draftDone(); mine.typed = String(box ? box.value : mine.say || '').trim(); } else if (!mine.busy) return true; fix(mine, plus(mine.typed, text).slice(0, 400), heard); },
    none: () => { const mine = R; if (!mine || !mine.fixing) return; mine.busy = false; mine.fixing = false; mine.say = mine.typed || ''; mine.now = ''; sheet(); toast('Didn’t catch that. Say it again, or type it.'); }
  };

  // ---------------------------------------------------------------- saving: one entry in the diary, each food a line
  function lineOf(it) {
    const v = vals(it), g = grams(it), o = { name: `${it.name}, ${amount(it)}`.slice(0, 600), nm: it.name, kcal: Math.max(0, Math.round(v.kcal)) };
    for (const k of ['p', 'c', 'f', 'fib']) { const x = r1(v[k]); if (x > 0) o[k] = x; }
    if (g > 0) o.g = g >= 10 ? Math.round(g) : r1(g);
    if (it.id && inList(it.id)) { o.fid = it.id; o.pk = 1; }
    else { const p = it.per; o.how = it.lab ? 'l' : 'n'; o.per = { k: r1(p.kcal), p: r1(p.p), c: r1(p.c), f: r1(p.f), fib: r1(p.fib) }; }
    const p = it.per || {}; if (p.sug != null || p.sat != null || p.salt != null) o.hx = [p.sug == null ? null : r1(p.sug), p.sat == null ? null : r1(p.sat), p.salt == null ? null : r2(p.salt)];
    o.n = r2(it.n); o.u = it.unit; o.ea = r1(it.each); if (it.made.length) o.md = it.made.slice(0, 5); if (it.src) o.sr = it.src; if (it.proc) o.pr = it.proc; if (it.add && (it.add.fat || it.add.sugar)) o.ad = [r1(it.add.fat), r1(it.add.sugar)];
    if (it.wb) o.wb = it.wb; if (it.est) o.es = 1;          // 1.74: a place's own numbers, or an order's estimate
    if (it.uz) o.uz = 1; if (it.hd) o.hd = it.hd;          // 1.75: one of their usual foods; picked or named by the person
    o.su = it.sure; if (it.gw) o.gw = 1; if (it.kt) o.kt = 1; if (it.mem) o.mm = 1; if (it.lab) o.lb = 1;
    return o;
  }
  const itemOf = x => fresh({ name: x.nm || String(x.name || '').replace(/,[^,]*$/, ''), n: x.n || 1, unit: x.u || (x.g > 0 ? 'g' : 'serving'), each: x.ea || (x.u ? 100 : x.g || 100), id: x.fid || '',
    per: x.per ? { kcal: x.per.k, p: x.per.p, c: x.per.c, f: x.per.f, fib: x.per.fib, sug: x.hx ? x.hx[0] : null, sat: x.hx ? x.hx[1] : null, salt: x.hx ? x.hx[2] : null } : x.g > 0 ? { kcal: x.kcal * 100 / x.g, p: num(x.p) * 100 / x.g, c: num(x.c) * 100 / x.g, f: num(x.f) * 100 / x.g, fib: num(x.fib) * 100 / x.g } : { kcal: x.kcal },
    made: x.md || [], src: x.sr || 'home', proc: x.pr || '', add: x.ad ? { fat: x.ad[0], sugar: x.ad[1] } : null, sure: x.su == null ? 2 : x.su, gw: x.gw, kt: x.kt, mem: x.mm, lab: x.lb, pk: x.pk, wb: x.wb, est: x.es, uz: x.uz, hd: x.hd });
  ACT.rdSave = () => {
    const mine = R; if (!mine || mine.busy) return;
    if (String(mine.say || '').trim() || String((($('#rdSay') || {}).value) || '').trim()) { toast('Tap Fix first'); return; }          // 1.62: words in the Fix box are not saved by accident
    const items = mine.items.filter(it => grams(it) > 0); if (!items.length) { toast('Add a food first'); return; }
    const Fd = F(), Cl = C(), t = total(), name = items.map(it => it.name).join(', ').slice(0, 600);
    // what was learnt: a weighed size, a size typed for one, and how many of each they have
    for (const it of items) { if (it.sized) keepMem(it, it.gw ? 'weighed' : 'changed', { size: true }); if (!mine.editId) keepMem(it, '', { n: true }); }
    if (mine.photo && !mine.editId && !st().pchkOff) {              // what was weighed against what the photo was read as: the next photos are sized by it
      const a = Array.isArray(st().pchk) ? st().pchk : (st().pchk = []);
      for (const it of items) { if (!it.gw || it.lab || !(it.g0 > 0)) continue; const r = grams(it) / it.g0; if (r >= 0.4 && r <= 2.5) a.push([Date.now(), r2(r)]); }
      if (a.length > 30) a.splice(0, a.length - 30);
    }
    if (US()) US().saving(mine, items);
    const lines = items.map(lineOf).map(o => (Fd && Fd.matchLine && !o.fid ? Fd.matchLine(o) : o));
    if (mine.editId) {
      const e = D.food.find(x => x.id === mine.editId);
      if (e) { e.name = name; e.kcal = Math.round(t.kcal); e.items = lines; e.meal = mine.meal; e.rd = 1; if (Fd && Fd.RC) e.rc = Fd.RC; for (const k of ['p', 'c', 'f', 'fib']) { const v = r1(t[k]); if (v > 0) e[k] = v; else delete e[k]; } }
      S.save(true); R = null; A.closeSheet(); toast('Saved'); redraw(); return;
    }
    const id = 'meal-' + S.uid(), pic = mine.pics[0], kept = pic && pic.thumb ? S.savePhoto(id, pic.thumb) !== false : false, bigKept = pic && pic.big ? S.savePhoto(id + '-big', pic.big) !== false : false;
    const f = Cl.addFood({ name, kcal: t.kcal, p: t.p, c: t.c, f: t.f, fib: t.fib, src: mine.photo ? 'ai' : 'typed', pic: kept ? id : '', meal: mine.meal, t: mine.t0 || 0 });
    f.items = lines; f.rd = 1; if (Fd && Fd.RC) f.rc = Fd.RC; if (bigKept) f.big = id + '-big'; if (mine.text) f.said = mine.text.slice(0, 200);
    S.save(true); const after = mine.saved; R = null; A.closeSheet(); if (mine.wait && window.WaitRead178) window.WaitRead178.done(mine.wait);          // 1.78 (118)
    const onDay = Fd && Fd.mealOn && f.t && new Date(f.t).toDateString() !== new Date().toDateString() ? ' to ' + Fd.mealOn(f.meal, f.t) : '';
    toast(`Meal added${onDay} · ${n0(t.kcal)} kcal`); if (after) after(f); redraw(); if (US()) US().saved(mine, f); if (window.Better178) window.Better178.saved(mine, items);          // 1.75: earlier meals with the same wrong name
  };
  ACT.rdRemove = () => {
    if (!R || !R.editId) return; const i = D.food.findIndex(x => x.id === R.editId); if (i < 0) return;
    const f = D.food.splice(i, 1)[0]; R = null; S.save(true); A.closeSheet(); redraw();
    const undo = window.Motion && window.Motion.undoToast; if (undo) undo(f.name + ' removed', () => { D.food.push(f); S.save(true); redraw(); }); else toast(f.name + ' removed');
  };
  // a saved meal opened again: the same screen, without a read
  function edit(e) {
    if (!e || !e.rd || !Array.isArray(e.items) || !e.items.length) return false;
    const Fd = F(), thumb = e.pic ? S.loadPhoto(e.pic) : '', big = e.big ? S.loadPhoto(e.big) : '';
    R = { pics: thumb || big ? [{ big: big || thumb, thumb: thumb || big }] : [], text: e.said || '', meal: (Fd && Fd.mealOf ? Fd.mealOf(e) : e.meal) || 'l', t0: e.t, items: e.items.map(itemOf), questions: [], note: '', busy: false, err: '', editId: e.id, photo: e.src === 'ai' };
    if (Fd && Fd.loadDb) Fd.loadDb().then(() => { if (R && R.editId === e.id) paint(); }, () => { });
    sheet(); return true;
  }

  // ---------------------------------------------------------------- What GymDay remembers: seen, changed and forgotten in one place
  function memSheet(at) {
    const list = memList(), oil = oilNow(), pn = $('#sheet .panel'), y = at && pn ? pn.scrollTop : 0;
    A.openSheet(`<h2>What GymDay remembers</h2><p class="small muted">From your answers, what you weighed and what you put right. It makes the next read of the same food right without asking.</p>
      ${US() ? US().memHtml() + '<label class="lbl mt16">Sizes, and how it is made</label>' : ''}<div class="row mt12"><div class="grow small">Tell the AI these with each meal<div class="xs dim">Your usual sizes and how your food is made. Off: they are still used on this phone.</div></div><input type="checkbox" id="rdMeOn" ${st().aiKnow === 1 ? 'checked' : ''} data-act="rdMeTog" style="width:22px;height:22px" aria-label="Tell the AI these with each meal"></div>
      <label class="lbl mt12">Oil in home cooking</label><div class="kc-meals" id="rdOil">${[['', 'Not set']].concat(Object.entries(OILS)).map(([k, nm]) => `<button class="chip ${oil === k ? 'on' : ''}" data-act="rdOil" data-v="${k}">${nm}</button>`).join('')}</div>
      <label class="lbl mt12">Foods · ${list.length}</label>${list.length ? list.map(m => `<div class="list-item"><div class="grow" style="min-width:0"><div class="small" style="font-weight:600">${esc(m.name)}</div><div class="xs muted">${esc(m.to ? `counted as ${m.toName || 'a food you picked'}` : (factOf(m).replace(/^[^:]*:\s*/, '') || 'nothing yet'))}</div></div><button class="btn sm" data-act="rdForget" data-k="${esc(m.k)}" aria-label="Forget ${esc(m.name)}">Forget</button></div>`).join('') : '<p class="small muted">Nothing yet. Answer a question about a meal, or type what you weighed, and it is kept here.</p>'}
      <div class="row mt16">${list.length || (US() && US().count()) ? `<button class="btn danger" data-act="rdForgetAll">Forget all</button>` : ''}<button class="btn primary grow" data-act="rdMemDone">Done</button></div>`, null, () => { });
    if (y) { const p = $('#sheet .panel'); if (p) p.scrollTop = y; }
  }
  // opened from a meal being checked, Done goes back to that meal
  let memBack = null;
  ACT.rdMemOpen = () => { memBack = R && !R.busy && $('#rdRows') ? R : null; memSheet(); };
  ACT.rdMemDone = () => { const b = memBack; memBack = null; if (b) { R = b; sheet(); } else A.closeSheet(); };
  ACT.rdMeTog = el => { S.setPerm('aiKnow', el.checked ? 1 : 0); S.save(true); };
  ACT.rdOil = el => { const m = mem(); if (el.dataset.v) m.oil = el.dataset.v; else { delete m.oil; m.oilN = {}; } S.save(true); el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); };
  ACT.rdForget = el => { delete mem().foods[el.dataset.k]; S.save(true); memSheet(); };
  ACT.rdForgetAll = () => { const m = mem(), was = JSON.stringify(m.foods), wu = US() ? US().forget() : null; m.foods = {}; m.cnt = {}; S.save(true); memSheet(); const undo = window.Motion && window.Motion.undoToast; if (undo) undo('Forgotten', () => { m.foods = JSON.parse(was); if (wu) wu(); S.save(true); memSheet(); }); else toast('Forgotten'); };

  // ---------------------------------------------------------------- the Meal photo tile (Android's Quick Settings, since 1.28)
  // The phone only opens the camera after a tap in the app, so the tile opens this, one tap away from the camera.
  ACT.mealTile = () => {
    A.openSheet(`<h2>Meal photo</h2><p class="small muted">A photo of what you're eating: the AI reads the food, you check it and add it.</p>
      <div class="kc-ways mt8" style="grid-template-columns:1fr 1fr"><button class="kc-way" data-act="mealTileGo" data-cam="1"><span>📷</span>Camera</button><button class="kc-way" data-act="mealTileGo"><span>🖼</span>Gallery</button></div>
      <button class="btn block mt12" data-act="closeSheet">Cancel</button>`);
  };
  ACT.mealTileGo = async el => {
    const cam = !!(el && el.dataset && el.dataset.cam), Fd = F(), pics = Fd && Fd.pickPhotos ? await Fd.pickPhotos({ max: cam ? 1 : 4, camera: cam, side: 900, q: 0.8 }) : [];
    if (!pics || !pics.length) return;
    A.closeSheet(); ACT.kcPhoto(null, null, { pics });
  };

  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (window.__calm !== false && C() && C().on && C().on() ? `<div class="row" style="padding:6px 0"><div class="grow">AI reads my meals<div class="xs dim">A photo, or what you type or say, is read once: each food, how much, what it is made of. Off: typed meals are matched to the food list, and photos are read the older way</div></div><input type="checkbox" data-bind="optRead" ${st().kcRead !== false ? 'checked' : ''} style="width:22px;height:22px" aria-label="AI reads my meals"></div>
    <div class="row" style="padding:6px 0"><div class="grow">What GymDay remembers<div class="xs dim">${US() ? `Your usual foods (${US().count()}), sizes and how your food is made` : `Your usual sizes and how your food is made, from your answers: ${memList().length} food${memList().length === 1 ? '' : 's'}`}</div></div><button class="btn sm" data-act="rdMemOpen">Open</button></div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'optRead') { st().kcRead = t.checked; S.save(true); toast(t.checked ? 'The AI reads your meals' : 'Meals are matched to the food list'); } });

  window.Read = { again, asWas: () => { if (R && R.busy && R.keep8) { asWas(R); return true; } return false; }, kit: { cur: () => R, sheet: () => sheet(), take, paint: () => paint(), fresh, tableItem, toList, listTxt, aiTxt, vals, grams, byWeight, amount, amountG, wt, frac, g1, n0, mem, lineOf, itemOf, dot, editHtml, MEALS }, can, onlyNet, bg, openRead, photo: (pics, o) => start(Object.assign({}, o || {}, { pics })), text: (text, o) => start(Object.assign({}, o || {}, { text })), edit, memSheet, mem, factLines, aboutMe, vals, amount, lineOf, itemOf, draft: () => R, UN };
})();
