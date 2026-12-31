/* GymDay 1.75 (113): your usuals. The foods a person has often are worked out on this phone from their own log (60 days): the food under
   whatever name it was logged, its brand, how much, at which meals. With a meal photo or a typed meal their names go to the AI (only
   after a yes: "Tell the photo reader about me"), and the AI says which food could be one of them, how sure it is of what each food is,
   and where it is in the photo. A sure one is counted as the person's own food; one that could be asks "Is the red spread your usual …?";
   one nobody can tell asks "What is the …?". What is answered, picked or put right in words is learnt, so it stops asking.
   Also here: chips while the photo is read, close-ups, a small picture of a look-alike food kept on this phone (after a yes), and
   "Fix earlier meals too?". Off: window.__us175 = false; the close-ups alone: window.__crop175 = false. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, D = S.data, ACT = A.ACT, esc = A.esc, $ = A.$, Kt = window.Read && window.Read.kit; if (!Kt || window.__us175 === false) return;
  const DAY = 864e5, SPAN = 60 * DAY, st = () => D.settings, F = () => window.Food, toast = m => window.toast(m);
  const num = v => { const x = +v; return isFinite(x) ? x : 0; }, r1 = v => Math.round(num(v) * 10) / 10, r2 = v => Math.round(num(v) * 100) / 100;
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  const on = () => window.__us175 !== false && window.__calm !== false, low = s => { s = String(s || ''); return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; };
  const crops = () => window.__crop175 !== false;

  // ---------------------------------------------------------------- the food in a name: "Kissan mixed fruit jam, about 1 tablespoon",
  // "Mixed fruit jam (Kissan)" and "Kissan mix fruit jam 700g" are one food: fruit jam mix, of the brand kissan
  const SMALL = new Set('a an the of in with and or from to on my for about approx approximately roughly around some small large medium big little thin thick level heaped heap piece pieces pcs slice slices cup cups bowl bowls glass glasses tumbler plate plates katori katoris tbsp tablespoon tablespoons tsp teaspoon teaspoons spoon spoons serving servings packet packets pack handful scoop scoops g gm gms gram grams kg ml l litre litres oz half quarter one two three four home homemade made style fresh plain whole raw cooked each per'.split(' '));
  const SAME = { roti: 'chapati', phulka: 'chapati', chappathi: 'chapati', chapathi: 'chapati', chappati: 'chapati', chapatti: 'chapati', yogurt: 'curd', yoghurt: 'curd', dahi: 'curd', thayir: 'curd', idly: 'idli', dosai: 'dosa', sambhar: 'sambar', chai: 'tea', omelet: 'omelette', biriyani: 'biryani', briyani: 'biryani', porotta: 'parotta', paratta: 'parotta' };
  const BRANDS = new Set('amul kissan britannia nestle maggi aavin arokya hatsun mtr haldiram lay kellogg quaker saffola pintola myfitness myprotein muscleblaze nakpro optimum epigamia hershey cadbury nutella horlicks boost bournvita complan tropicana yakult nandini heritage modern veeba knorr heinz dabur patanjali aashirvaad sunfeast parle bingo kurkure yogabar ritebite oreo tata fortune pepsico itc pringles cheeto dorito milo campa unibic aachi milma'.split(' '));
  const FOODS = new Set('idly chatpata premix dryfruit gainer cheesy laddoo laddoos pistachio pistachios millet millets chilly bhujiya carb tangy bakarwadi yummy chill snack snacks jam milk bread butter chocolate protein bar masala papad'.split(' '));
  const VAGUE = /\b(chutneys?|spreads?|jams?|jelly|marmalade|paste|powder|podi|gravy|sauce|dips?|pickles?|achaa?r|thokku|pachadi|kuzhambu|kulambu|butter|mayo(nnaise)?|cream|ghee|honey|syrup|drinks?|juice|shake|smoothie|curry)\b/i;          // look-alikes: a name the AI gave one of these is not taken for true by itself
  const stem0 = w => (/oes$/.test(w) && w.length > 5 ? w.slice(0, -2) : w.length > 4 && /[^e]ed$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w), stem = w => { const s = stem0(w); return SAME[w] || SAME[s] || s; };
  const PACK = /\s*[([]?\b\d+(?:[.,]\d+)?\s*(?:g|gm|gms|kg|ml|l|ltr|litres?)\b\.?[)\]]?\s*$/i;
  const CM = new Map(), SM = new Map(); let SMw = null;          // names already worked out (they come again and again in a log)
  function cut(n) {          // the food alone: "2 idli", "Rice, 1 cup", "Green chutney · about 1 tbsp (in a wrap)"
    const h = CM.get(n); if (h != null) return h; if (CM.size > 3000) CM.clear();
    let s = String(n || '').replace(/\s+/g, ' ').trim(); const d = s.indexOf(' · '); if (d > 2) s = s.slice(0, d);
    for (let i = s.indexOf(','); i > 0; i = s.indexOf(',', i + 1)) if (/^\s*(about|approx|around|roughly|~|\d|½|¼|¾|half\b|one\b|two\b|three\b|an?\s)/i.test(s.slice(i + 1))) { s = s.slice(0, i); break; }
    s = s.replace(/^[\d.½¼¾⅓⅔\/]+\s*(?:x\s+|(?:g|gm|gms|grams?|kg|ml|l|litres?|cups?|bowls?|katoris?|glass(?:es)?|plates?|pieces?|pcs|slices?|tbsp|tsp)\b\s*(?:of\s+)?)?/i, '');
    for (let i = 0; i < 2; i++) { const t = s.replace(PACK, '').replace(/[\s,–-]+$/, ''); if (t.length >= 3) s = t; }
    s = s.trim(); CM.set(n, s); return s;
  }
  let W = null;          // how often a word stands in the food tables and on packets: a word only packets have is a brand
  function words() {
    const Fd = F(), DB = Fd && Fd.dbRaw && Fd.dbRaw(); if (!DB) return null; if (W && W.db === DB) return W;
    const gen = new Set(), pk = new Map(); for (const x of DB.list) { if (x.src === 8) { for (const w of x.key.split(' ')) if (w.length > 1) pk.set(w, (pk.get(w) || 0) + 1); } else if (!(x.src >= 9 && x.src <= 12) && x.src !== 14) for (const w of x.key.split(' ')) if (w.length > 1) gen.add(w); }
    return (W = { db: DB, gen, pk, packs: null });
  }
  // the brand a word stands for, or ''. One letter off a well-known one counts too ("Kisan" is Kissan), when no food table knows the word
  const near1 = (a, b) => { const d = a.length - b.length; if (Math.abs(d) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (e++) return false; if (d >= 0) i++; if (d <= 0) j++; } return e + (a.length - i) + (b.length - j) <= 1; };
  const BL = [...BRANDS].filter(q => q.length > 4), BM = new Map(); let BMw = null;
  function brandOf(w) {
    if (BMw !== W) { BM.clear(); BMw = W; } const m = BM.get(w); if (m != null) return m; const s = stem0(w), V = W; let r = '';
    if (BRANDS.has(w) || BRANDS.has(s)) r = s; else if (w === 'kisan') r = 'kissan';
    else if (V && !FOODS.has(w) && !FOODS.has(s) && !SAME[w] && !SAME[s] && w.length > 1 && !/\d/.test(w) && !V.gen.has(w) && !V.gen.has(s)) r = (s.length > 4 && stem0(BL.find(q => q[0] === s[0] && near1(s, q)) || '')) || ((V.pk.get(w) || 0) >= 5 ? s : '');
    if (BM.size > 4000) BM.clear(); BM.set(w, r); return r;
  }
  function setOf(n) {          // { k: the food's words, b: its brand's }
    if (SMw !== W) { SM.clear(); SMw = W; } const o = SM.get(n); if (o) return o; if (SM.size > 3000) SM.clear();
    const b = new Set(), r = new Set(); for (const w of fold(n).split(' ')) { if (!w || SMALL.has(w) || /^\d/.test(w)) continue; const q = brandOf(w); if (q) b.add(q); else r.add(stem(w)); }
    if (r.size > 1 && (r.has('rice') || r.has('bread') || r.has('sugar'))) { r.delete('white'); if (r.has('rice')) { r.delete('steam'); r.delete('boil'); } }          // white rice is rice; brown bread is brown bread
    const z = r.size ? { k: [...r].sort().join(' '), b: [...b].sort().join(' ') } : { k: [...b].sort().join(' '), b: '' }; SM.set(n, z); return z;
  }
  const single = n => !/\s(?:with|and|on|in|&|\+)\s/i.test(cut(n).split(/[(·]/)[0]);          // "Bread with jam" is two foods in one line: a usual food never takes its place
  const head = n => { if (!single(n)) return ''; const s = fold(String(n || '').split(/[,(·]/)[0]).split(' ').filter(w => w && !SMALL.has(w)); return s.length ? stem(s[s.length - 1]) : ''; };          // "Mixed fruit jam", "Grape jam": jam

  // things that look like each other: a spoonful of something red could be a jam or a beetroot chutney, never a mint chutney
  const DAB = /\b(chutneys?|spreads?|jams?|jelly|marmalade|paste|sauce|dips?|pickles?|achaa?r|thokku|pachadi|mayo(nnaise)?|ketchup|(peanut|almond|cashew|nut) butter)\b/i, BARE = new Set(['jam', 'jelly', 'marmalade', 'ketchup', 'honey']);
  const TINT = { r: /\b(red|pink|purple|maroon|beet|beetroot|tomato|thakkali|strawberry|raspberry|cherry|plum|grape|jam|chilli|chili|ketchup|schezwan|kara|onion|garlic)\b/, w: /\b(white|coconut|thengai|curd|yoghurt|yogurt|raita|mayo|mayonnaise|cream|cheese)\b/, g: /\b(green|mint|pudina|coriander|kothamalli|cilantro|pesto|avocado|guacamole)\b/, b: /\b(brown|dark|peanut|groundnut|chocolate|nutella|hazelnut|almond|date|dates|tamarind|imli|puli|jaggery)\b/, y: /\b(yellow|orange|mango|marmalade|pineapple|lemon|lime|apricot|mustard|honey)\b/ };
  const tint = s => { const f = fold(s); return Object.keys(TINT).filter(k => TINT[k].test(f)); }, alike = (a, b) => !a.length || !b.length || a.some(k => b.includes(k));

  // ---------------------------------------------------------------- what is kept (settings.kcUs, with the log; the pictures only on this phone)
  function U() { const s = st(); if (!s.kcUs || typeof s.kcUs !== 'object' || Array.isArray(s.kcUs)) s.kcUs = {}; const u = s.kcUs; for (const k of ['on', 'off', 'ans', 'fix', 'sc', 'ok']) if (!u[k] || typeof u[k] !== 'object') u[k] = {}; return u; }
  const cap = (o, n) => { const ks = Object.keys(o); if (ks.length > n) ks.sort((a, b) => (o[a].t || 0) - (o[b].t || 0)).slice(0, ks.length - n).forEach(k => delete o[k]); };

  // ---------------------------------------------------------------- the foods had often
  const NOT = /^(salt|pepper|black pepper|sugar|water|turmeric|cumin|mustard|spice|electrolyte)$/;
  let memo = null, memoK = '', AL = {}; const keyOf = n => { const k = setOf(cut(n)).k; return AL[k] || k; };
  function all() {
    const V = words(), f = D.food || [], z = f[f.length - 1], k = [f.length, z ? z.id + (z.u || 0) : '', V ? 1 : 0, JSON.stringify(U().on) + JSON.stringify(U().off) + JSON.stringify(U().sc), Math.floor(Date.now() / 36e5), (S.meta && S.meta.rev) || 0].join('|');
    if (memo && memoK === k) return memo;
    const now = Date.now(), C = new Map(), alias = {}, picked = new Set(); try { const m = Kt.mem().foods; for (const q in m) if (m[q].to) picked.add(m[q].to); } catch (e) { /* nothing remembered */ }
    const counts = e => e.t >= now - SPAN && e.t <= now + DAY && e.src !== 'left' && e.src !== 'supp' && !e.sp;
    {          // "Jam" and "Kissan jam" are the mixed fruit jam, when that is the only jam in the log
      const nk = new Map(); for (const e of f) if (counts(e)) for (const x of Array.isArray(e.items) && e.items.length ? e.items : [e]) { const n = cut(x.nm || x.name), s = setOf(n), o = nk.get(s.k) || { h: head(n), b: new Set() }; if (s.b) o.b.add(s.b); nk.set(s.k, o); }
      for (const h of BARE) { const o = nk.get(h), l = o ? [...nk].filter(q => q[0] !== h && q[1].h === h) : []; if (l.length === 1 && [...o.b].every(b => l[0][1].b.has(b))) alias[h] = l[0][0]; }
    }
    for (const e of f) {
      if (!counts(e)) continue;
      const many = Array.isArray(e.items) && e.items.length, ls = many ? e.items : [e], day = new Date(e.t).toDateString(), here = new Map();
      for (const x of ls) {
        if (!(num(x.kcal) >= 0) || x.sp) continue; const nm = cut(x.nm || x.name), s0 = setOf(nm), s = alias[s0.k] ? { k: alias[s0.k], b: s0.b } : s0; if (s.k.length < 3 || NOT.test(s.k) || (/(^| )oil( |$)/.test(s.k) && s.k.split(' ').length < 4)) continue;
        const own = !many && /^(list|my|recipe|scan)$/.test(e.src || ''), hand = x.hd || (own || (x.fid && picked.has(x.fid)) ? 2 : x.gw || x.kt || x.uz || s.b || e.src === 'typed' ? 1 : 0);
        let c = C.get(s.k); if (!c) C.set(s.k, c = { key: s.k, n: 0, days: new Set(), m: {}, names: new Map(), br: {}, ids: {}, hid: '', ht: 0, hand: 0, am: [], co: {}, t: 0, last: null });
        if (!here.has(s.k)) { here.set(s.k, 1); c.n++; c.days.add(day); const m = e.meal || (F() && F().mealOf ? F().mealOf(e) : ''); c.m[m] = (c.m[m] || 0) + 1; if (s.b) c.br[s.b] = (c.br[s.b] || 0) + 1; }
        const v = c.names.get(nm) || { n: 0, b: s.b, t: 0 }; v.n++; v.t = Math.max(v.t, e.t); c.names.set(nm, v);
        if (x.fid) { c.ids[x.fid] = (c.ids[x.fid] || 0) + 1; if (hand === 2 && e.t >= c.ht) { c.hid = x.fid; c.ht = e.t; } }
        c.hand = Math.max(c.hand, hand); if (num(x.g) > 0) c.am.push([e.t, num(x.g), x.u || '', num(x.ea)]); if (e.t >= c.t) { c.t = e.t; c.last = x; }
      }
      for (const a of here.keys()) for (const b of here.keys()) if (a !== b) { const o = C.get(a).co; o[b] = (o[b] || 0) + 1; }
    }
    const u = U(), out = [];
    for (const c of C.values()) {
      const nb = Object.entries(c.br).sort((a, b) => b[1] - a[1])[0], b = nb && (nb[1] >= 2 || nb[1] / c.n >= 0.3) ? nb[0] : '', vs = [...c.names.entries()], mine = vs.filter(v => v[1].b === b);
      const nm = (mine.length ? mine : vs).sort((x, y) => (setOf(x[0]).k !== c.key) - (setOf(y[0]).k !== c.key) || /[(]/.test(x[0]) - /[(]/.test(y[0]) || y[1].n - x[1].n || y[1].t - x[1].t)[0][0], days = c.days.size, vague = VAGUE.test(nm), onn = !!u.on[c.key], off = !!u.off[c.key];
      const am = c.am.sort((x, y) => y[0] - x[0]).slice(0, 5).sort((x, y) => x[1] - y[1]), g = am.length ? am[Math.floor((am.length - 1) / 2)] : null, best = Object.entries(c.ids).sort((x, y) => y[1] - x[1])[0];
      const us = !off && (onn || (days >= 3 && (c.hand > 0 || !vague)) || (days >= 2 && c.hand === 2));
      out.push({ key: c.key, name: nm.charAt(0).toUpperCase() + nm.slice(1), b, us, may: !off && !us && vague && !c.hand && days >= 3 && single(nm), on: onn, off, vague, hand: c.hand, n: c.n, days, m: c.m, g: g ? g[1] : 0, un: g ? g[2] : '', ea: g ? g[3] : 0,
        co: Object.entries(c.co).filter(q => q[1] >= 3 && q[1] / c.n >= 0.6).sort((x, y) => y[1] - x[1]).map(q => q[0]), id0: c.hid || '', id1: best && best[1] / c.n >= 0.4 ? best[0] : '', last: c.last, t: c.t });
    }
    AL = alias; memo = out.sort((x, y) => y.days - x.days || y.n - x.n); memoK = k; return memo;
  }
  const byKey = k => all().find(c => c.key === k) || null, usuals = () => all().filter(c => c.us);
  // look-alikes that only the AI has named so far, on three days or more: never taken for true, asked about until the person has said it once
  const mays = m => all().filter(c => c.may && (!m || c.m[m] > 0));
  // what else in the log, at this meal, could look like this food
  function rivals(it, meal) { if (!DAB.test(it.name) || !single(it.name)) return []; const k = setOf(cut(it.name)).k, l = tint(it.lk || ''), t = l.length ? l : tint(it.name); return all().filter(c => !c.off && c.key !== k && c.days >= 2 && c.m[meal] > 0 && DAB.test(c.name) && single(c.name) && alike(t, tint(c.name)) && numsOf(c)).sort((x, y) => y.us - x.us || y.m[meal] - x.m[meal]).slice(0, 2); }
  // those for this meal first; a look-alike food that was never had at this meal is left out (it is not told to the AI)
  const forMeal = m => usuals().filter(c => c.m[m] > 0 || !c.vague || c.on).sort((x, y) => (y.m[m] || 0) - (x.m[m] || 0) || y.n - x.n);

  // its own numbers: tied to a pack, picked by hand, the pack of its brand in the food list, or the list's food it is logged as
  function numsOf(c) {
    const Fd = F(); if (!c || !Fd) return null; if (c.nu !== undefined && c.nuW === W) return c.nu; c.nuW = W;
    const kc = c.last && num(c.last.g) > 0 ? num(c.last.kcal) * 100 / c.last.g : 0, list = id => { const x = id && Fd.rowById && Fd.rowById(id); return x ? { id, pack: x.src === 8 ? 1 : 0 } : null; };
    const mine = id => { const m = /^y:/.test(id || '') && (D.myFoods || []).find(q => 'y:' + q.id === id), y = m && Fd.myFood ? Fd.myFood(m) : null; if (!y) return null; const g = y.units[0].g > 0 ? y.units[0].g : 100, q = 100 / g, b = y.base; return { id: '', each: g, pack: 1, per: { kcal: b.kcal * q, p: b.p * q, c: b.c * q, f: b.f * q, fib: b.fib * q, sug: y.hx ? y.hx[0] : null, sat: y.hx ? y.hx[1] : null, salt: y.hx ? y.hx[2] : null } }; };
    let o = null; const sc = U().sc[c.key]; if (sc) o = sc.per ? { id: '', pack: 1, per: Object.assign({ fib: 0, sug: null, sat: null, salt: null }, sc.per) } : list(sc.id) || mine(sc.id); if (!o && c.id0) o = list(c.id0) || mine(c.id0);
    if ((!o || !o.pack) && c.b && W) {          // "Kissan mixed fruit jam": the list's Kissan jam, when its calories are not far from what was logged
      if (!W.packs) { W.packs = new Map(); for (const x of W.db.list) if (x.src === 8) { const s = setOf(cut(x.name)); if (s.b) { const k = s.k + '|' + s.b; if (!W.packs.has(k)) W.packs.set(k, []); W.packs.get(k).push(x); } } }
      const l = (W.packs.get(c.key + '|' + c.b) || []).filter(x => x.kcal > 0 && (!(kc > 0) || Math.abs(x.kcal - kc) <= Math.max(25, 0.25 * kc))); if (l.length) o = { id: l[0].id, pack: 1 };
    }
    if (!o && c.id1) o = list(c.id1) || mine(c.id1);
    if (!o && c.last && (c.last.lb || c.last.kt) && num(c.last.g) > 0) { const x = c.last, q = 100 / x.g; o = { id: '', pack: x.lb ? 1 : 0, per: { kcal: x.kcal * q, p: num(x.p) * q, c: num(x.c) * q, f: num(x.f) * q, fib: num(x.fib) * q, sug: x.hx ? x.hx[0] : null, sat: x.hx ? x.hx[1] : null, salt: x.hx ? x.hx[2] : null } }; }
    if (!o && c.last && num(c.last.g) > 0 && num(c.last.kcal) > 0) { const x = c.last, q = 100 / x.g; o = { id: '', pack: 0, soft: 1, per: { kcal: x.kcal * q, p: num(x.p) * q, c: num(x.c) * q, f: num(x.f) * q, fib: num(x.fib) * q, sug: x.hx ? x.hx[0] : null, sat: x.hx ? x.hx[1] : null, salt: x.hx ? x.hx[2] : null } }; }          // a home dish in no list: as it was counted last time (soft: it never takes the place of a fresh reading of the same food)
    return (c.nu = o);
  }
  // the usual as a food of this meal: `g` grams of it, in its own measure
  function itemOf(c, g, o) {
    const Fd = F(), nu = numsOf(c), l = c.last || {}; let it;
    if (nu && nu.id) it = Kt.tableItem(nu.id); else it = Kt.fresh({ name: c.name, n: 1, unit: l.u || 'serving', each: num(l.ea) || (nu && nu.each) || num(l.g) || 100, per: nu ? nu.per : null, made: l.md, src: l.sr || (nu && nu.pack ? 'pack' : 'home'), proc: l.pr || '', add: l.ad ? { fat: l.ad[0], sugar: l.ad[1] } : null, sure: 2 });
    if (!it) return null; it.name = c.name; if (!it.made.length && Array.isArray(l.md)) it.made = l.md.slice(0, 5); if (nu && nu.id && l.sr) it.src = l.sr; if (nu && nu.id && l.pr) it.proc = l.pr;
    const gg = g > 0 ? g : c.g > 0 ? c.g : it.n * it.each, unit = o && o.unit ? o.unit : c.un, ea = o && o.each ? o.each : c.ea;
    if (unit && ea > 0 && unit !== 'g' && unit !== 'ml') { it.unit = unit; it.each = ea; } else if (unit === 'g' || unit === 'ml') { it.unit = unit; it.each = 1; }
    it.n = Kt.byWeight(it) ? Math.max(1, Math.round(gg)) : Math.max(0.125, r2(gg / it.each)); if (Fd && Kt.byWeight(it)) it.each = 1;
    it.uz = 1; it.k5 = c.key; it.sure = 2; return it;
  }

  // ---------------------------------------------------------------- what goes to the AI with a meal
  const LS = 'gymday-us175', pics = () => { try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }, keepPics = o => { try { localStorage.setItem(LS, JSON.stringify(o)); return true; } catch (e) { return false; } };
  const picOf = k => (pics()[k] || {}).j || '';
  const amt = c => { if (!(c.g > 0)) return ''; const u = c.un, UN = window.Read.UN; if (u && c.ea > 0 && UN[u] && u !== 'g' && u !== 'ml') { const n = c.g / c.ea; return `${Kt.frac(Math.round(n * 4) / 4 || r2(n))} ${UN[u][n > 1.01 ? 1 : 0]} (${Math.round(c.g)} ${Kt.wt({ unit: u, name: c.name })})`; } return `${Math.round(c.g)} ${u === 'ml' ? 'ml' : 'g'}`; };
  const size = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res({ i, w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res(null); i.src = src; });
  async function send(mine, photos, fixing) {
    if (!on()) return null; const Fd = F(); mine.u5 = { keys: [], sent: 0 };
    if (Fd && Fd.loadDb && !(Fd.dbReady && Fd.dbReady())) await Promise.race([Fd.loadDb().catch(() => null), new Promise(r => setTimeout(r, 1500))]);          // the food list tells a brand from a food
    { const w = !fixing && Kt.cur() === mine && $('#usWait'); if (w && !w.innerHTML) w.innerHTML = waitIn(mine); }          // (the chips need the food list)
    const o = { us: 1 }, me = {}, known = st().aiKnow === 1;
    if (st().aiMe === 1 && (mine.photo || known)) {          // with a typed meal only after the second yes too ("what GymDay remembers"): the first one speaks of photos
      const Mb = mays(mine.meal).slice(0, 3), L = forMeal(mine.meal).slice(0, 12 - Mb.length).concat(Mb); mine.u5.keys = L.map(c => c.key); if (L.length) { me.usual = L.map(c => { const a = known ? amt(c) : ''; return (c.name.slice(0, 56) + (a ? `; usually ${a}` : '')).slice(0, 90); }); mine.u5.sent = 1; }
      if (known) { const u = U(), fx = Object.keys(u.fix).map(k => Object.assign({ k }, u.fix[k])).filter(f => mine.u5.keys.includes(f.to)).sort((a, b) => (b.m && b.m[mine.meal] ? 1 : 0) - (a.m && a.m[mine.meal] ? 1 : 0) || (b.t || 0) - (a.t || 0)).slice(0, 8); if (fx.length) me.fixed = fx.map(f => `${String(f.nm || f.k).slice(0, 48)} => ${byKey(f.to).name.slice(0, 48)}`); }
      if (photos && photos.length && S.meta.uzPic === 1) { const P = pics(), r = []; L.forEach((c, u) => { if (r.length < 3 && c.vague && P[c.key] && P[c.key].j) r.push({ u, image: String(P[c.key].j).replace(/^data:image\/jpeg;base64,/, '') }); }); if (r.length) o.refs = r; }
    }
    if (photos && photos.length && !fixing && crops()) { const z = await Promise.all(photos.map(size)); if (z.every(Boolean)) { o.box = z.map(q => [q.w, q.h]); mine.im5 = z.map(q => q.i); } }
    if (Object.keys(me).length) o.me = me; return o;
  }

  // ---------------------------------------------------------------- after a read: each food against the usuals
  const kcalOf = it => Kt.vals(it).kcal, kc100 = it => { const g = Kt.grams(it); return g > 0 ? kcalOf(it) * 100 / g : 0; };
  // how much of it: what was typed or seen for sure stays; else the person's usual amount, unless what is seen is far from it
  function amountFor(c, it) {
    const g = Kt.grams(it), us = c.g; if (!(us > 0) || !(g > 0)) return { g: g || us };
    if (/^(piece|slice|scoop|packet)$/.test(it.unit) && it.n >= 1) return { g: c.un === it.unit && c.ea > 0 ? it.n * c.ea : g, unit: it.unit, each: c.un === it.unit && c.ea > 0 ? c.ea : it.each };
    if (it.sure === 2 || it.gw) return { g, unit: Kt.byWeight(it) ? it.unit : it.unit, each: it.each };
    const far = Math.max(g / us, us / g); return far <= (us <= 45 ? 3 : 1.6) ? { g: us } : { g, unit: it.unit, each: it.each };
  }
  function put(mine, i, c, o) {          // the person's own food in the place of what the AI read; the reading stays beside it (one tap back)
    const was = mine.items[i], a = o && o.g ? { g: o.g } : amountFor(c, was), it = itemOf(c, a.g, a); if (!it) return null;
    it.was = was; if (was.r8 != null) it.r8 = was.r8; it.sure = o && o.sure != null ? o.sure : 1; if (a.g === Kt.grams(was) && was.g0) it.g0 = was.g0; for (const k of ['bx', 'ph', 'lk', 'cr', 'open', 'more', 'hd']) if (was[k] != null) it[k] = was[k];
    mine.items[i] = it; return it;
  }
  const tally = (c, x) => { const a = U().ans, p = a[c.key] || {}, q = a[c.key + '|' + fold(x)] || {}; return { y: num(p.y), n: num(p.n), py: num(q.y), pn: num(q.n) }; };
  function learn(key, x, v) { const a = U().ans; for (const k of [key, key + '|' + fold(x)]) { const o = a[k] || (a[k] = { y: 0, n: 0 }); if (v > 0) o.y = r1(o.y + v); else o.n = r1(o.n - v); o.t = Date.now(); } cap(a, 200); }
  function wrong(x, key, meal) { const k = fold(x), s = setOf(cut(x)); if (k.length < 3 || s.k === key) return; delete U().ok[k]; const f = U().fix, o = f[k] || (f[k] = { to: key, m: {} }); if (o.to !== key) { o.to = key; o.m = {}; } o.nm = String(x).slice(0, 60); o.m = o.m || {}; o.m[meal] = (o.m[meal] || 0) + 1; o.t = Date.now(); cap(f, 60); }
  function settle(mine, read, how) {          // how.fix: the list came back after a correction in words: nothing is asked, amounts are what it says
    if (!on() || !mine || !Array.isArray(mine.items)) return; const keys = (mine.u5 && mine.u5.keys) || [], u = U(), L = usuals(), by = new Map(L.map(c => [c.key, c])), used = new Set(), ask = []; words(); const maybe = how || !mine.photo ? new Map() : new Map(mays().map(c => [c.key, c]));
    mine.items.forEach((it, i) => { const r = read.items[i] || {}; if (Array.isArray(r.box) && r.box.length === 4) { it.bx = r.box; it.ph = r.ph || 0; } if (r.look) it.lk = String(r.look); if (r.k != null) it.kn = +r.k; if (r.alt && r.alt.name) it.al = r.alt; });
    mine.items.slice().forEach((it, i) => {
      const r = read.items[i] || {}, s = setOf(cut(it.name)); let c = null, us = 0, why = '';
      if (r.u != null && keys[r.u] && by.has(keys[r.u])) { c = by.get(keys[r.u]); us = r.us === 2 ? 2 : 1; why = 'ai'; }
      if (!c) { const q = by.get(s.k); if (q && (!s.b || !q.b || s.b === q.b)) { c = q; us = 2; why = 'name'; } }                                    // the same food by its name: "Mixed fruit jam" is the Kissan jam
      if (!c) { const f = u.fix[fold(it.name)], q = f && by.get(f.to); if (q && (q.m[mine.meal] > 0 || (f.m && f.m[mine.meal]))) { c = q; us = 1; why = 'fix'; } }
      if (!c && (it.kn !== 2 || BARE.has(s.k))) { const h = head(it.name), q = h && s.k === h ? L.filter(z => z.hand > 0 && z.m[mine.meal] > 0 && z.key.split(' ').includes(h) && head(z.name) === h) : []; if (q.length === 1) { c = q[0]; us = 2; why = 'name'; } }          // "Jam", and there is one jam they have
      if (!c && !how) {          // can't tell; or a look-alike nobody but the AI has named, and the log holds another one it could be
        const m0 = r.u != null && keys[r.u] ? maybe.get(keys[r.u]) : null, rv = mine.photo ? rivals(it, mine.meal) : [];
        if (it.kn === 0 || (m0 && (r.us !== 2 || rv.length)) || (!m0 && maybe.has(s.k) && rv.length)) ask.push({ us: 1, kind: 'what', i, first: m0 && m0.key !== s.k ? m0.key : '', ks: rv.map(z => z.key), w: kcalOf(it) });
      }
      if (!c || used.has(c.key) || it.lab || (it.mem && it.pk)) return; if (why !== 'name' && single(c.name) && !single(it.name)) return;
      if (how && how.before && /\d/.test(how.say || '') && /\b(k?cals?|calories?|kj|protein|carbs?|fat|label|pack|per 100|in 100)\b/i.test(how.say)) { const o = how.before.find(q => setOf(cut(q.it.name)).k === s.k); if (o && Math.abs(num(o.it.per && o.it.per.kcal) - num(it.per && it.per.kcal)) > 3) return; }          // "this jam has 200 calories in 100 g": their number stands
      if (how && us !== 2) return;                                                                                                              // put right in words: what the person said stands, unless it is that food for sure
      if (why === 'ai' && us === 1 && it.kn === 2 && !c.vague && s.k !== c.key) return;                                                          // sure what it is (brown rice), and not a food that looks like others: no question
      const nu = numsOf(c); if (!nu || (nu.soft && (s.k === c.key || why === 'name' || !(c.vague || why === 'fix')))) return;
      if (nu.id && it.id === nu.id && !c.b) { used.add(c.key); return; }                                                                      // already that food, with its numbers
      const t = tally(c, it.name), kc = nu.id ? kc100(itemOf(c, 100)) : nu.per.kcal, near = why === 'name' || (s.k.split(' ').every(w => c.key.split(' ').includes(w)) && (!s.b || !c.b || s.b === c.b) && Math.abs(kc - kc100(it)) <= Math.max(12, 0.2 * kc));          // "Fruit jam" is the mixed fruit jam; a strawberry jam is asked about
      if (!how && t.pn >= 2 && !t.py && !(us === 2 && it.kn === 2)) return;                                                                      // said no to this twice
      const calm = how || why === 'name' || near || (us === 2 && (it.kn === 2 || t.y >= 1)) || (t.y >= 2 && !t.n) || t.py - t.pn >= 2;
      used.add(c.key); const x = put(mine, i, c, how ? { g: Kt.grams(it), sure: 2 } : { sure: calm ? 2 : 1 }); if (!x) return; if (how) { x.unit = it.unit; x.each = it.each; x.n = it.n; }
      if (!calm) ask.push({ us: 1, kind: 'is', i, key: c.key, w: 1e6 + kcalOf(x) });
    });
    if (how) return; chips(mine, new Map([...by, ...maybe]));
    const typed = !mine.photo, w = ask.filter(q => mine.items[q.i] && !(q.kind === 'is' && mine.items[q.i].done5) && !(q.kind === 'what' && (mine.items[q.i].uz || mine.items[q.i].done5 || (u.ok[fold(mine.items[q.i].name)] || {}).n >= (q.first || (q.ks && q.ks.length) ? 3 : 1) || (typed && !far(mine.items[q.i]))))).sort((a, b) => b.w - a.w), is = w.filter(q => q.kind === 'is').slice(0, 2), wh = w.filter(q => q.kind === 'what').slice(0, 1);
    if (wh.length && is.length < 2 && /\b(guess|hard to|not sure|unclear|can.?t tell|cannot tell)\b/i.test(mine.note || '')) mine.note = '';          // the question says it
    const own = is.concat(is.length > 1 ? [] : wh); mine.questions = own.concat(mine.questions.filter(q => !mine.items[q.i].uz && !own.some(z => z.i === q.i))).slice(0, 3);          // (one question about a food at a time)
    shots(mine);
  }
  const far = it => { const a = it.al; if (!a || !a.per) return false; return Math.abs(num(a.per.kcal) - kc100(it)) * Kt.grams(it) / 100 >= 40; };

  // ---------------------------------------------------------------- chips while the photo is read: a tap says "this is in it"
  const waitHtml = mine => (on() && mine && mine.photo && !mine.fixing ? `<div id="usWait">${waitIn(mine)}</div>` : '');
  function waitIn(mine) {
    if (U().chips === 0 || !words()) return ''; const L0 = forMeal(mine.meal).concat(mays(mine.meal)).filter(c => c.m[mine.meal] > 0 && numsOf(c)), L = L0.filter(c => c.vague).slice(0, 3); for (const c of L0) if (L.length < 5 && !L.includes(c)) L.push(c); if (L.length < 2) return '';          // the look-alikes first: an egg is easy to see, a jam is not
    mine.chip = mine.chip || {}; return `<div class="us-w"><div class="small"><b>Any of these in it?</b> Tap them while GymDay reads.</div><div class="us-chips" role="group" aria-label="Your usual foods">${L.map(c => `<button class="chip${mine.chip[c.key] ? ' on' : ''}" data-act="usChip" data-k="${esc(c.key)}" aria-pressed="${!!mine.chip[c.key]}">${esc(c.name)}</button>`).join('')}</div></div>`;
  }
  ACT.usChip = el => { const m = Kt.cur(); if (!m) return; m.chip = m.chip || {}; const k = el.dataset.k; if (m.chip[k]) delete m.chip[k]; else m.chip[k] = 1; el.classList.toggle('on', !!m.chip[k]); el.setAttribute('aria-pressed', String(!!m.chip[k])); };
  function chips(mine, by) {
    const ks = Object.keys(mine.chip || {}), added = []; if (!ks.length) return;
    for (const k of ks) {
      const c = by.get(k); if (!c || !numsOf(c)) continue; let i = mine.items.findIndex(it => it.k5 === k);
      if (i < 0) i = mine.items.findIndex(it => !it.k5 && setOf(cut(it.name)).k === k); if (i < 0) i = mine.items.findIndex(it => !it.k5 && head(it.name) && head(it.name) === head(c.name));
      if (i < 0 && c.vague) { const z = mine.items.map((it, j) => [it, j]).filter(q => !q[0].k5 && single(q[0].name) && VAGUE.test(q[0].name) && q[0].kn !== 2); if (z.length === 1) i = z[0][1]; }          // the one spread it was not sure of
      if (i < 0 && single(c.name) && mine.items.some(it => !single(it.name) && setOf(cut(it.name)).k.split(' ').includes(head(c.name)))) continue;          // it is in the "bread with jam" already
      if (i >= 0) { const it = mine.items[i]; if (!it.k5) { const nu = numsOf(c); if ((nu.id && it.id === nu.id && !c.b) || (nu.soft && setOf(cut(it.name)).k === k)) { it.done5 = 1; it.hd = Math.max(1, it.hd || 0); continue; } wrong(it.name, k, mine.meal); put(mine, i, c, { sure: 2 }); } mine.items[i].done5 = 1; mine.items[i].hd = Math.max(1, mine.items[i].hd || 0); learn(k, (mine.items[i].was || it).name, 1); }
      else if (mine.items.length < 16) { const it = itemOf(c, 0); if (it) { it.done5 = 1; it.hd = 1; mine.items.push(it); added.push(c.name); } }
    }
    mine.add5 = added;
  }
  const addedHtml = mine => (mine.add5 && mine.add5.length ? `<p class="xs muted mt8 us-added">Added because you tapped ${mine.add5.length > 1 ? 'them' : 'it'}: ${esc(mine.add5.map(low).join(', '))}.</p>` : '');

  // ---------------------------------------------------------------- close-ups: the part of the photo a food is in
  function shots(mine) {
    if (!crops() || !mine.im5 || !mine.items.some(it => it.bx && !it.cr)) return; let some = 0;
    for (const it of mine.items) {
      const im = it.bx && !it.cr ? mine.im5[it.ph || 0] : null; if (!im) continue; const w = im.naturalWidth, h = im.naturalHeight, x0 = it.bx[0] * w / 1000, y0 = it.bx[1] * h / 1000, x1 = it.bx[2] * w / 1000, y1 = it.bx[3] * h / 1000;
      const k = Math.min(Math.max(Math.max(x1 - x0, y1 - y0) * 1.3, Math.min(w, h) * 0.14), Math.min(w, h)), l = Math.max(0, Math.min(w - k, (x0 + x1) / 2 - k / 2)), t = Math.max(0, Math.min(h - k, (y0 + y1) / 2 - k / 2));
      try { const c = document.createElement('canvas'); c.width = c.height = 160; c.getContext('2d').drawImage(im, l, t, k, k, 0, 0, 160, 160); it.cr = c.toDataURL('image/jpeg', 0.8); if (it.was) it.was.cr = it.cr; some = 1; } catch (e) { /* no picture then */ }
    }
    return some;
  }
  // the whole photo with a ring around each food, or around one
  ACT.usSee = el => {
    const mine = Kt.cur(), one = el && el.dataset.i != null ? mine && mine.items[+el.dataset.i] : null; if (!mine || !mine.pics.length) return; const p = one ? one.ph || 0 : +((el && el.dataset.p) || 0), pic = mine.pics[p] || mine.pics[0];
    const its = mine.items.filter(it => it.bx && (it.ph || 0) === p && (!one || it === one)), d = document.createElement('div'); d.className = 'lightbox us-see'; d.id = 'lightbox'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Your photo');
    d.innerHTML = `<div class="us-ph"><img src="${pic.big || pic.thumb}" alt="Your meal">${its.map(it => `<span class="us-ring" style="left:${it.bx[0] / 10}%;top:${it.bx[1] / 10}%;width:${(it.bx[2] - it.bx[0]) / 10}%;height:${(it.bx[3] - it.bx[1]) / 10}%"><span class="us-rl">${esc(it.name)}</span></span>`).join('')}</div><button class="us-x" aria-label="Close">✕</button>`;
    d.addEventListener('click', () => { d.remove(); if (el && el.isConnected) try { el.focus(); } catch (e) { /* fine */ } }); document.body.appendChild(d); d.querySelector('.us-x').focus();
  };

  // ---------------------------------------------------------------- the questions
  const qText = (q, mine) => { const it = mine.items[q.i], x = it.was || it, look = it.lk ? `the ${esc(it.lk.replace(/^(?:the|an?|some)\s+/i, ''))}` : `“${esc(x.name)}”`; return q.kind === 'is' ? `Is ${look} your usual <b>${esc(it.name)}</b>?` : it.lk ? `What is ${look}?` : it.cr ? 'What is this?' : `Is ${look} right?`; };
  // what it could be: the foods in the person's own log before the AI's second guess, each once, three at most
  function optsOf(q, mine) {
    const it = mine.items[q.i], out = [], seen = new Set(), add = (v, name, key) => { const k = key || setOf(cut(name)).k || fold(name); if (seen.has(k) || out.length > 2) return; seen.add(k); out.push({ v, name, key }); }, own = k => { const c = byKey(k); if (c && numsOf(c)) add('l', c.name, k); };
    if (q.first) own(q.first); add('y', it.name); (q.ks || []).forEach(own); if (it.al) add('a', it.al.name); return out;
  }
  function qHtml(q, k, mine) {
    const it = mine.items[q.i], x = it.was || it, cr = it.cr ? `<button class="us-crop" data-act="usSee" data-i="${q.i}" aria-label="See it on the photo"><img src="${it.cr}" alt=""></button>` : '', diff = setOf(cut(x.name)).k !== q.key;
    const b = q.kind === 'is' ? `<button class="btn sm primary" data-act="usAns" data-k="${k}" data-v="y">Yes</button>${diff ? `<button class="btn sm" data-act="usAns" data-k="${k}" data-v="n">No, ${esc(low(x.name))}</button>` : ''}`
      : optsOf(q, mine).map(o => `<button class="btn sm" data-act="usAns" data-k="${k}" data-v="${o.v}"${o.key ? ` data-u="${esc(o.key)}"` : ''}>${esc(o.name)}</button>`).join('');
    return `<div class="mr-q us-q" data-k="${k}">${cr}<div class="us-qt"><div class="us-qq">${qText(q, mine)}</div></div><div class="us-qb">${b}<button class="btn sm" data-act="usAns" data-k="${k}" data-v="e">Something else</button></div></div>`;
  }
  ACT.usAns = el => {
    const mine = Kt.cur(), k = +el.dataset.k, q = mine && !mine.busy && mine.questions[k], v = el.dataset.v; if (!q || !q.us) return; const i = q.i, it = mine.items[i], x = it.was || it, u = U();
    if (q.kind === 'is') {
      if (v === 'y') { learn(q.key, x.name, 1); wrong(x.name, q.key, mine.meal); it.sure = 2; it.done5 = 1; it.hd = Math.max(1, it.hd || 0); pair(mine, x.name, q.key); const t = tally(byKey(q.key) || { key: q.key }, x.name); toast(t.y >= 2 && !t.n ? 'Got it. GymDay won’t ask about this one again' : 'Got it'); keepAsk(mine, it); { const z = byKey(q.key); if (!mine.keep5 && wantScan(z) && !(u.hint || {})[q.key]) { mine.scan5 = { n: z.name }; (u.hint = u.hint || {})[q.key] = Date.now(); } } }
      else { learn(q.key, x.name, -1); const o = u.fix[fold(x.name)]; if (o && o.to === q.key) delete u.fix[fold(x.name)]; x.open = ''; mine.items[i] = x; if (v === 'n') { x.sure = Math.max(1, x.sure); toast(x.name); } }
    } else if (v === 'l') {          // one of the foods in the log
      const key = el.dataset.u, c = byKey(key), n = c && put(mine, i, c, { sure: 2 }); if (!n) return; n.done5 = 1; n.hd = 1; learn(key, x.name, 1); wrong(x.name, key, mine.meal); pair(mine, x.name, key); toast(c.name); keepAsk(mine, n); if (!mine.keep5 && wantScan(c) && !(u.hint || {})[key]) { mine.scan5 = { n: c.name }; (u.hint = u.hint || {})[key] = Date.now(); }
    } else if (v === 'y') { if (q.first) learn(q.first, it.name, -1); const o = u.ok[fold(it.name)] || (u.ok[fold(it.name)] = { n: 0 }); o.n++; o.t = Date.now(); cap(u.ok, 80); it.sure = Math.max(1, it.sure); it.kn = 2; it.hd = Math.max(1, it.hd || 0); toast(it.name); }
    else if (v === 'a') { const a = it.al, n = Kt.fresh({ name: a.name, n: it.n, unit: it.unit, each: it.each, per: Object.assign({ fib: 0, sug: null, sat: null, salt: null }, a.per), src: it.src, proc: it.proc, sure: 1 }); for (const z of ['bx', 'ph', 'lk', 'cr']) if (it[z] != null) n[z] = it[z]; n.kn = 2; n.hd = 1; if (it.r8 != null) n.r8 = it.r8; if (Kt.toList) Kt.toList(n); { const k2 = setOf(cut(n.name)).k; wrong(it.name, k2, mine.meal); pair(mine, it.name, k2); } mine.items[i] = n; const o = u.ok[fold(n.name)] || (u.ok[fold(n.name)] = { n: 0 }); o.n++; o.t = Date.now(); toast(n.name); }
    S.save(true);
    if (v === 'e') { mine.items.forEach(z => { z.open = ''; }); mine.items[i].open = 'name'; mine.items[i].more = 1; Kt.paint(); const b = document.querySelector(`.mr-row[data-i="${i}"] .mr-edit input`); if (b) { try { b.scrollIntoView({ block: 'center' }); b.focus(); } catch (e) { /* fine */ } } return; }
    mine.questions.splice(k, 1); Kt.sheet();
  };
  // a food's own editor: not this, my usual, not any more
  function ownHtml(it, i) {
    if (!on()) return ''; const c = it.uz ? byKey(it.k5 || keyOf(it.name)) : null;
    if (it.uz) return `<div class="us-own">${it.was ? `<button class="btn sm" data-act="usNot" data-i="${i}">Not this: ${esc(low(it.was.name))}</button>` : ''}${c && c.us ? `<button class="btn sm" data-act="usOff" data-i="${i}">Not my usual any more</button>` : ''}</div>`;
    const z = byKey(keyOf(it.name)); if (setOf(cut(it.name)).k.length < 3) return ''; return `<div class="us-own"><button class="btn sm" data-act="usOn" data-i="${i}" aria-pressed="${!!(z && z.us)}">${z && z.us ? '★ One of your usual foods' : '☆ I have this often'}</button></div>`;
  }
  ACT.usNot = el => { const mine = Kt.cur(), i = +el.dataset.i, it = mine && mine.items[i]; if (!it || !it.was) return; learn(it.k5, it.was.name, -1); const f = U().fix, o = f[fold(it.was.name)]; if (o && o.to === it.k5) delete f[fold(it.was.name)]; const w = it.was; w.open = ''; w.more = it.more; mine.items[i] = w; mine.questions = mine.questions.filter(q => !(q.us && q.i === i)); S.save(true); Kt.sheet(); toast(w.name); };
  ACT.usOff = el => { const mine = Kt.cur(), it = mine && mine.items[+el.dataset.i], k = it && (it.k5 || keyOf(it.name)); if (!k) return; const u = U(); u.off[k] = 1; delete u.on[k]; S.save(true); Kt.paint(); const back = () => { delete u.off[k]; S.save(true); if (Kt.cur() === mine) Kt.paint(); }; const un = window.Motion && window.Motion.undoToast; if (un) un('No longer one of your usual foods', back); else toast('No longer one of your usual foods'); };
  ACT.usOn = el => { const mine = Kt.cur(), it = mine && mine.items[+el.dataset.i]; if (!it) return; const k = keyOf(it.name), u = U(), z = byKey(k); if (z && z.us) { delete u.on[k]; u.off[k] = 1; toast('No longer one of your usual foods'); } else { u.on[k] = 1; delete u.off[k]; it.hd = Math.max(1, it.hd || 0); toast('Kept. GymDay looks for it in your next photos'); } S.save(true); Kt.paint(); };
  // another food picked by hand, or put right in words: learnt under the name the AI gave
  function pair(mine, x, key, nm) { mine.pairs = (mine.pairs || []).filter(p => fold(p.x) !== fold(x)); mine.pairs.push({ x, key, nm }); }
  function picked(mine, was, now) { if (!on() || !mine) return; const x = (was.was || was).name, k = setOf(cut(now.name)).k; now.hd = 2; for (const z of ['bx', 'ph', 'lk', 'cr', 'more']) if (was[z] != null) now[z] = was[z]; if (was.k5) learn(was.k5, x, -1); if (fold(x) !== fold(now.name)) { wrong(x, k, mine.meal); if (now.id) U().sc[k] = U().sc[k] || { id: now.id, t: Date.now(), by: 'pick' }; pair(mine, x, k); } }
  function said(mine, before) {          // one name went and one came: that is what was put right
    if (!on() || !mine) return; const a = before.map(q => (q.it.was || q.it).name), b = mine.items, kA = new Set(a.map(n => setOf(cut(n)).k)), kB = new Set(b.map(it => setOf(cut(it.name)).k)), gone = a.filter(n => !kB.has(setOf(cut(n)).k)), come = b.filter(it => !kA.has(setOf(cut(it.name)).k));
    if (gone.length === 1 && come.length === 1) { const k = setOf(cut(come[0].name)).k; come[0].hd = Math.max(1, come[0].hd || 0); { const o = before.find(q => (q.it.was || q.it).name === gone[0]); if (o) for (const z of ['bx', 'ph', 'lk', 'cr', 'more']) if (o.it[z] != null) come[0][z] = o.it[z]; } wrong(gone[0], k, mine.meal); pair(mine, gone[0], k); }
    for (const q of before) if (q.it.k5 && q.it.was && !kB.has(q.it.k5)) { learn(q.it.k5, q.it.was.name, -1); const f = U().fix, o = f[fold(q.it.was.name)]; if (o && o.to === q.it.k5) delete f[fold(q.it.was.name)]; }          // counted as a usual food, and the words say it was not
    b.forEach(it => { const o = before.find(q => q.k === fold(it.name)); if (o) for (const z of ['bx', 'ph', 'lk', 'cr', 'more', 'hd', 'was']) if (o.it[z] != null && it[z] == null) it[z] = o.it[z]; });
  }

  // ---------------------------------------------------------------- a small picture of a look-alike food, kept on this phone after a yes
  function keepPic(k, j) { if (!j || !k) return; const P = pics(); P[k] = { j, t: Date.now() }; const ks = Object.keys(P); if (ks.length > 8) ks.sort((a, b) => P[a].t - P[b].t).slice(0, ks.length - 8).forEach(z => delete P[z]); if (!keepPics(P)) { const o = Object.keys(P).sort((a, b) => P[a].t - P[b].t)[0]; delete P[o]; keepPics(P); } }
  function keepAsk(mine, it) { const c = byKey(it.k5); if (!it.cr || !c || !c.vague || st().aiMe !== 1) return; if (S.meta.uzPic === 1) return keepPic(it.k5, it.cr); if (S.meta.uzPic == null) mine.keep5 = { k: it.k5, j: it.cr, n: c.name }; }
  const wantScan = c => { const nu = c && numsOf(c); return !!(c && F() && F().scanPack && window.__scan175 !== false && !(nu && nu.pack) && (c.b || (c.last && (c.last.sr === 'pack' || c.last.pr === 'C')))); };
  const keepHtml = mine => (mine.scan5 && !mine.keep5 ? `<div class="us-keep"><div class="us-qt"><div class="us-qq"><b>Have the pack of your ${esc(mine.scan5.n)}?</b> Scan it once in What GymDay remembers, and it is counted with its own numbers.</div><div class="us-qb"><button class="btn sm primary" data-act="rdMemOpen">Open it</button><button class="btn sm" data-act="usHint">Not now</button></div></div></div>` : mine.keep5 ? `<div class="us-keep"><img src="${mine.keep5.j}" alt=""><div class="us-qt"><div class="us-qq"><b>Keep this small picture?</b> GymDay then knows your ${esc(mine.keep5.n)} by its look. It stays on this phone and goes to the AI only with your meal photos.</div><div class="us-qb"><button class="btn sm primary" data-act="usKeep" data-v="1">Keep</button><button class="btn sm" data-act="usKeep" data-v="0">No</button></div></div></div>` : '');
  ACT.usHint = () => { const mine = Kt.cur(); if (mine) { delete mine.scan5; Kt.sheet(); } };
  ACT.usKeep = el => { const mine = Kt.cur(), y = +el.dataset.v; S.meta.uzPic = y ? 1 : 0; S.saveMeta(); if (mine && mine.keep5) { if (y) keepPic(mine.keep5.k, mine.keep5.j); delete mine.keep5; Kt.sheet(); } toast(y ? 'Kept on this phone. See it in What GymDay remembers' : 'Not kept'); };

  // may the AI be told the usual foods? asked once, on Check your meal
  const meHtml = mine => (on() && mine && !mine.busy && !mine.editId && st().aiMe == null && usuals().length >= 2 && window.Cloud && window.Cloud.signedIn && (window.Cloud.signedIn() || window.__askM) ? `<div class="kc-me" id="usMe"><div class="small"><b>Know your usual foods?</b> With each meal photo, GymDay can tell the AI which foods you log most, whether you eat vegetarian and your bowl and glass sizes. It then knows your jam from a chutney.</div><div class="row mt8"><button class="btn sm primary" data-act="usMe" data-v="1">Yes</button><button class="btn sm" data-act="usMe" data-v="0">No</button></div></div>` : '');
  ACT.usMe = el => { S.setPerm('aiMe', +el.dataset.v ? 1 : 0); S.save(true); const b = $('#usMe'); if (b) b.remove(); toast(st().aiMe === 1 ? 'From the next meal on' : 'Not sent'); };

  // ---------------------------------------------------------------- when the meal is saved
  function saving(mine, items) {
    if (!on() || !mine || mine.editId) return; for (const q of mine.questions) { const it = q.us && q.kind === 'what' && mine.items[q.i]; if (it && !it.uz) { const u = U(), k = fold(it.name), o = u.ok[k] || (u.ok[k] = { n: 0 }); o.n = r1(o.n + (it.kn === 0 ? 0.5 : 1)); o.t = Date.now(); cap(u.ok, 80); } }          // not answered: it asks a few times more, then no longer
    for (const it of items) { if (!it.k5) continue; const x = (it.was || it).name; if (!it.done5) { learn(it.k5, x, 0.5); if (it.was) wrong(x, it.k5, mine.meal); } const c = byKey(it.k5); if (S.meta.uzPic === 1 && it.cr && c && c.vague) keepPic(it.k5, it.cr); }
  }
  // earlier meals that still hold the name the AI got wrong
  function earlier(mine, saved) {
    const ps = (mine.pairs || []).filter(p => p.key), out = []; if (!ps.length) return out; const since = Date.now() - SPAN;
    for (const e of D.food) { if (e === saved || !(e.t >= since) || !Array.isArray(e.items) || e.src === 'left') continue; e.items.forEach((x, j) => { if (x.gw || x.kt || x.lb || x.uz || x.hd) return; const n = cut(x.nm || x.name), p = ps.find(q => fold(cut(q.x)) === fold(n)); if (p) out.push({ e, j, x, p }); }); }
    return out.sort((a, b) => b.e.t - a.e.t).slice(0, 40);
  }
  let ear = null;
  function saved(mine, f) {
    if (!on() || !f || mine.editId) return; const l = earlier(mine, f); if (!l.length) return; const its = new Map(f.items.map(x => [setOf(cut(x.nm || x.name)).k, x])), ok = l.filter(q => its.get(q.p.key)); if (!ok.length) return;
    ear = { l: ok.map(q => Object.assign(q, { on: 1, to: its.get(q.p.key) })) }; setTimeout(() => { if (ear && $('#sheet').classList.contains('hidden')) earSheet(); }, 350);
  }
  const day = t => A.fmtDay ? A.fmtDay(t) : new Date(t).toDateString().slice(0, 10), MN = { b: 'breakfast', ms: 'morning snack', l: 'lunch', es: 'evening snack', d: 'dinner' };
  function earSheet() {
    const l = ear.l, n = l.filter(q => q.on).length; A.openSheet(`<h2>Fix earlier meals too?</h2><p class="small muted">${l.length === 1 ? 'One earlier meal has' : `${l.length} earlier meals have`} the name you put right. The amount stays; the food and its calories change.</p>
      <div class="us-ear">${l.map((q, i) => `<label class="us-el"><input type="checkbox" data-usear="${i}"${q.on ? ' checked' : ''}><span class="grow"><b>${esc(new Date(q.e.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))}${MN[q.e.meal] ? ', ' + MN[q.e.meal] : ''}</b><span class="xs muted">${esc(cut(q.x.nm || q.x.name))}${q.x.g ? `, ${Math.round(q.x.g)} g` : ''} → ${esc(q.to.nm || q.to.name)}</span></span></label>`).join('')}</div>
      <div class="row mt16"><button class="btn" data-act="usEarNo">No</button><button class="btn primary grow" id="usEarGo" data-act="usEarGo"${n ? '' : ' disabled'}>Fix ${n} meal${n === 1 ? '' : 's'}</button></div>`, s => { s.addEventListener('change', e => { const i = e.target && e.target.dataset ? e.target.dataset.usear : null; if (i == null || !ear) return; ear.l[+i].on = e.target.checked ? 1 : 0; const k = ear.l.filter(q => q.on).length, b = $('#usEarGo'); if (b) { b.disabled = !k; b.textContent = `Fix ${k} meal${k === 1 ? '' : 's'}`; } }); }, () => { ear = null; });
  }
  ACT.usEarNo = () => { ear = null; A.closeSheet(); };
  ACT.usEarGo = () => {
    if (!ear) return; const l = ear.l.filter(q => q.on), was = new Map(); ear = null; A.closeSheet(); if (!l.length) return;
    for (const { e, j, x, to } of l) {
      if (!was.has(e)) was.set(e, JSON.stringify({ name: e.name, kcal: e.kcal, p: e.p, c: e.c, f: e.f, fib: e.fib, items: e.items })); const it = Kt.itemOf(to), g = num(x.g) || Kt.grams(it);
      if (Kt.byWeight(it)) it.n = Math.round(g); else if (x.u && x.u === it.unit && num(x.n) > 0) { it.n = x.n; it.each = r1(g / x.n); } else it.n = Math.max(0.125, r2(g / it.each));
      it.sure = 2; it.hd = 1; const nl = Kt.lineOf(it); if (x.su != null) nl.su = 2; e.items[j] = nl;
      for (const m of ['kcal', 'p', 'c', 'f', 'fib']) { const v = num(e[m]) - num(x[m]) + num(nl[m]); if (m === 'kcal') e.kcal = Math.max(0, Math.round(v)); else if (r1(v) > 0) e[m] = r1(v); else delete e[m]; }
      e.name = e.items.map(q => q.nm || q.name).join(', ').slice(0, 600);
    }
    S.save(true); memo = null; if (A.top().name === 'calories') A.rerender(); const n = was.size, un = window.Motion && window.Motion.undoToast, back = () => { for (const [e, s] of was) { const o = JSON.parse(s); for (const m of ['name', 'kcal', 'p', 'c', 'f', 'fib', 'items']) if (o[m] == null) delete e[m]; else e[m] = o[m]; } S.save(true); if (A.top().name === 'calories') A.rerender(); };
    if (un) un(`${n} meal${n === 1 ? '' : 's'} fixed`, back); else toast(`${n} meal${n === 1 ? '' : 's'} fixed`);
  };

  // ---------------------------------------------------------------- in What GymDay remembers
  const whenOf = c => { const e = Object.entries(c.m).filter(q => MN[q[0]]).sort((a, b) => b[1] - a[1]), t = e.reduce((s, q) => s + q[1], 0), l = e.filter(q => q[1] / t >= 0.25).slice(0, 2).map(q => MN[q[0]]); return l.length ? `mostly at ${l.join(' and ')}` : 'at any meal'; };
  function memHtml() {
    if (!on()) return ''; const Fd = F(); if (!words() && Fd && Fd.loadDb) Fd.loadDb().then(() => { const b = $('#usMemL'); if (b && words()) b.innerHTML = memList(); }, () => { /* without the packs' numbers */ });
    return `<label class="lbl mt12">Your usual foods · ${usuals().length}</label><p class="xs dim">Worked out on this phone from the last 60 days. In a photo, GymDay looks for these.</p>
      <div class="row mt8"><div class="grow small">Tell the AI which they are<div class="xs dim">Also whether you eat vegetarian, and your bowl and glass sizes. Off: only this phone knows.</div></div><input type="checkbox" data-usme ${st().aiMe === 1 ? 'checked' : ''} style="width:22px;height:22px" aria-label="Tell the AI your usual foods"></div>
      <div class="row mt8"><div class="grow small">Show them while a photo is read</div><input type="checkbox" data-uschips ${U().chips !== 0 ? 'checked' : ''} style="width:22px;height:22px" aria-label="Show your usual foods while a photo is read"></div>
      <div class="us-mem" id="usMemL">${memList()}</div>`;
  }
  // look-alikes only the AI has named: right or not?
  function mayList() {
    const l = mays().slice(0, 6); return l.length ? `<label class="lbl mt16">Did the AI get ${l.length > 1 ? 'these' : 'this'} right?</label><p class="xs dim">It named ${l.length > 1 ? 'them' : 'it'} in your photos, and foods like ${l.length > 1 ? 'these' : 'this'} are easy to mix up.</p>${l.map(c => `<div class="us-m"><div class="grow"><div class="small" style="font-weight:600">${esc(c.name)}</div><div class="xs muted">${c.n} times · ${whenOf(c)}</div></div><button class="btn sm" data-act="usMay" data-v="1" data-k="${esc(c.key)}" aria-label="Yes, ${esc(c.name)} is right">Yes</button><button class="btn sm" data-act="usMay" data-v="0" data-k="${esc(c.key)}" aria-label="No, it was not ${esc(c.name)}">No</button></div>`).join('')}` : '';
  }
  function memList() {
    const L = all().filter(c => c.us || (c.off && c.days >= 2)), P = pics();
    return (L.length ? L.slice(0, 40).map(c => { const nu = numsOf(c), pk = nu && nu.pack, scan = wantScan(c); return `<div class="us-m${c.off ? ' us-moff' : ''}">${P[c.key] ? `<img src="${P[c.key].j}" alt="">` : ''}<div class="grow"><div class="small" style="font-weight:600">${esc(c.name)}</div><div class="xs muted">${c.off ? 'Switched off' : `${c.n} times · ${whenOf(c)}${c.g > 0 ? ` · ${esc(amt(c).replace(/(\d) (g|ml)\b/g, '$1\u00a0$2'))}` : ''}`}</div>${!c.off && pk ? '<div class="xs muted">Counted with its pack’s numbers</div>' : ''}${!c.off && scan ? `<button class="kc-lk us-sc" data-act="usScan" data-k="${esc(c.key)}">Scan its pack once: exact numbers</button>` : ''}${P[c.key] ? `<button class="kc-lk us-sc" data-act="usPicX" data-k="${esc(c.key)}">Delete its picture</button>` : ''}</div><button class="btn sm" data-act="usTog" data-k="${esc(c.key)}" aria-label="${c.off ? 'Use' : 'Stop using'} ${esc(c.name)}">${c.off ? 'Use' : 'Stop'}</button></div>`; }).join('') : '<p class="small muted">None yet. A food you log on three days shows up here.</p>') + mayList();
  }
  // the pack scanned once: from then on this food is counted with its numbers
  let tieK = null;
  async function scan(k, o) {
    const c = byKey(k), Fd = F(); if (!c || !Fd || !Fd.scanPack) return; const r = await Fd.scanPack(o); if (r.err === 'cancelled') return;
    if (r.err === 'unavailable' || r.err === 'downloading') { A.openSheet(`<h2>Barcode of ${esc(c.name)}</h2><p class="muted small">Type the numbers under the barcode on its pack.</p><div class="mt8">${A.fl({ id: 'usCode', label: 'Barcode number', ph: 'e.g. 8901234567890', attrs: 'maxlength="14" inputmode="numeric" autocomplete="off" enterkeyhint="done"', cls: 'mb0' })}</div><div class="row mt16"><button class="btn" data-act="usBack">Cancel</button><button class="btn primary grow" data-act="usCode" data-k="${esc(k)}">Look it up</button></div>`); return; }
    if (r.err) { toast(r.err === 'offline' ? 'No signal just now. Try again later' : r.err === 'not_product' ? "That isn't a product barcode" : 'That pack isn’t known yet. Scan it with Food → Scan once: GymDay then reads its label'); if ($('#usCode')) window.Read.memSheet(); return; }
    tieK = { k, r }; const was = c.last && num(c.last.g) > 0 ? Math.round(num(c.last.kcal) * 100 / c.last.g) : 0;
    A.openSheet(`<h2>Use this pack?</h2><p class="small"><b>${esc(r.name)}</b><br>${Math.round(r.kcal)} kcal in 100 g</p><p class="small muted mt8">Your ${esc(c.name)} is then counted with these numbers${was ? ` (it was ${was} kcal in 100 g)` : ''}, each time.</p><div class="row mt16"><button class="btn" data-act="usBack">No</button><button class="btn primary grow" data-act="usTie">Use it</button></div>`);
  }
  ACT.usScan = el => { scan(el.dataset.k); };
  ACT.usCode = el => { const v = String(($('#usCode') || {}).value || '').replace(/\D/g, ''); if (v.length < 8 || !F().codeOk(v)) { A.fieldErr('usCode', 'Check the digits against the pack: 8 to 14 numbers.'); return; } scan(el.dataset.k, { code: v }); };
  ACT.usBack = () => { tieK = null; window.Read.memSheet(); };
  ACT.usTie = () => { if (!tieK) return; const { k, r } = tieK; tieK = null; U().sc[k] = r.per ? { per: r.per, code: r.code, nm: r.name, t: Date.now(), by: 'scan' } : { id: r.id, nm: r.name, t: Date.now(), by: 'scan' }; memo = null; S.save(true); window.Read.memSheet(); toast('Counted with this pack from now on'); };
  ACT.usMay = el => { const k = el.dataset.k, u = U(), y = +el.dataset.v; if (y) { u.on[k] = 1; delete u.off[k]; } else { u.off[k] = 1; delete u.on[k]; } S.save(true); window.Read.memSheet(1); toast(y ? 'One of your usual foods now' : 'Then GymDay won’t count on it'); };
  ACT.usTog = el => { const k = el.dataset.k, u = U(); if (u.off[k]) delete u.off[k]; else { u.off[k] = 1; delete u.on[k]; } S.save(true); window.Read.memSheet(1); };
  ACT.usPicX = el => { const P = pics(); delete P[el.dataset.k]; keepPics(P); window.Read.memSheet(1); toast('Picture deleted'); };
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset) return; if ('usme' in t.dataset) { S.setPerm('aiMe', t.checked ? 1 : 0); S.save(true); } else if ('uschips' in t.dataset) { if (t.checked) delete U().chips; else U().chips = 0; S.save(true); } });
  const forget = () => { const s = st(), was = JSON.stringify(s.kcUs || {}), P = JSON.stringify(pics()); s.kcUs = {}; keepPics({}); memo = null; return () => { s.kcUs = JSON.parse(was); try { keepPics(JSON.parse(P)); } catch (e) { /* gone */ } memo = null; }; };

  const imgs = async photos => { if (!crops()) return null; const z = await Promise.all(photos.map(size)); return z.every(Boolean) ? z.map(q => q.i) : null; };          // 1.78: the pictures of a meal read earlier, for the small ones beside its foods
  window.Us175 = { imgs, on, all, usuals, mays, rivals, tint, forMeal, byKey, keyOf, numsOf, itemOf, setOf, cut, head, single, words, send, settle, shots, waitHtml, addedHtml, qHtml, ownHtml, picked, said, saving, saved, earlier, keepHtml, meHtml, memHtml, forget, pics, U, amt, whenOf, learn, fold, count: () => usuals().length };
})();
