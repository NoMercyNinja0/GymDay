/* GymDay v1.29 "How was it made?": after a meal photo, each cooked or put-together dish asks about what a photo can't show: the
   fat it was cooked in (which oil, butter or ghee, and how much), salt, pepper, sugar (white, brown, jaggery, honey, sweetener),
   milk, sauces and dressings, cheese and cream. Only the kinds that dish has: the server's AI lists them, each with its type and
   its best guess in grams, and counts the dish itself without them. Every question has Estimate (the AI's guess). Amounts are in
   spoons (½ tsp, 1 tbsp…) with a switch to grams (settings.ckUnit). Each answer becomes a line of the meal counted from GymDay's
   own food list ("Butter, salted · 1 tsp (in omelette)"). The answers for a dish are remembered and filled in next time
   (settings.ckLast, by the dish's name). On with nutrients-first photos; off with Settings → More features → "Ask how it was made". */
(function () {
  'use strict';
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const { esc, ACT, $ } = A, D = S.data, toast = m => window.toast(m);
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const st = () => D.settings;
  const on = () => st().ckOn !== false && st().kcNut !== false;
  const inGrams = () => st().ckUnit === 'g';
  const r1 = v => Math.round(v * 10) / 10;

  // [type, its name on the line, food list ids (the first one the list has), grams in one teaspoon]
  const T = {
    fat: [['sunflower oil', 'Sunflower oil', ['u2710192', 'w11_016'], 4.5], ['groundnut oil', 'Groundnut oil', ['w11_003'], 4.5], ['mustard oil', 'Mustard oil', ['a14402005', 's172337'], 4.5],
      ['rice bran oil', 'Rice bran oil', ['a14402009', 's171013'], 4.5], ['olive oil', 'Olive oil', ['u2710186', 'w11_014'], 4.5], ['coconut oil', 'Coconut oil', ['u2710182', 'w11_002'], 4.5],
      ['sesame oil', 'Sesame oil', ['u2710190', 'k17-043'], 4.5], ['soybean oil', 'Soybean oil', ['u2710191', 'a14401009'], 4.5], ['vegetable oil', 'Vegetable oil', ['u2710180', 'w11_010'], 4.5],
      ['butter', 'Butter, salted', ['s173410', 'k17-685'], 4.7], ['unsalted butter', 'Butter, unsalted', ['w11_001', 'k17-661'], 4.7], ['ghee', 'Ghee', ['u2710168', 'a14102002'], 4.3]],
    salt: [['salt', 'Salt', ['a31301002', 'k17-367'], 6], ['rock salt', 'Rock salt (sendha namak)', ['a31301002', 'k17-367'], 5], ['black salt', 'Black salt (kala namak)', ['a31301002', 'k17-367'], 5],
      ['low sodium salt', 'Low-sodium salt', [], 6]],
    pepper: [['black pepper', 'Black pepper', ['a31302015', 'w13_014'], 2.3]],
    sugar: [['white sugar', 'White sugar', ['u2710257'], 4.2], ['brown sugar', 'Brown sugar', ['u2710260', 'k17-060'], 4.6], ['jaggery', 'Jaggery (gur)', ['u2710260', 'k17-060'], 4],
      ['honey', 'Honey', ['u2710281', 'k17-050'], 7], ['sweetener', 'Sweetener (no sugar)', [], 0.5]],
    milk: [['full cream milk', 'Full cream milk', ['g9bce73fde'], 5], ['toned milk', 'Toned milk', ['g06668d122'], 5], ['double toned milk', 'Double toned milk', ['g8751c351a'], 5],
      ['skimmed milk', 'Skimmed milk', ['k12-554'], 5], ['buffalo milk', 'Buffalo milk', ['g5e10ee154', 's171280'], 5], ['soy milk', 'Soy milk', ['u2705405'], 5],
      ['almond milk', 'Almond milk', ['u2705410'], 5], ['oat milk', 'Oat milk', ['u2705412'], 5]],
    sauce: [['mayonnaise', 'Mayonnaise', ['u2710204', 'iASC266'], 4.6], ['eggless mayonnaise', 'Eggless mayonnaise', ['u2710205'], 4.6], ['tomato ketchup', 'Tomato ketchup', ['k17-709', 'iBFP602'], 5.7],
      ['green chutney', 'Green chutney', ['iOSR098'], 5], ['tamarind chutney', 'Tamarind chutney', ['iASC281', 'iOSR096'], 6], ['coconut chutney', 'Coconut chutney', ['iASC386'], 5],
      ['schezwan sauce', 'Schezwan sauce', ['iOSR081'], 5], ['soy sauce', 'Soy sauce', ['u2707442', 'k17-721'], 5.3], ['vinaigrette', 'Vinaigrette dressing', ['a23303006'], 5], ['creamy dressing', 'Creamy salad dressing', ['u2710195'], 5]],
    cheese: [['processed cheese', 'Processed cheese', ['k12-527', 'u2705770'], 5], ['mozzarella', 'Mozzarella', ['u2705722'], 5], ['cheddar', 'Cheddar', ['u2705709'], 5], ['cheese spread', 'Cheese spread', ['u2705775'], 5]],
    cream: [['fresh cream', 'Fresh cream (25% fat)', ['k12-337'], 5], ['malai', 'Malai', ['w10_009'], 5], ['whipped cream', 'Whipped cream', ['u2705598'], 1.3]],
  };
  // the questions: what they ask, the amounts (in teaspoons; milk in ml, cheese in grams) and the words for none
  const K = {
    fat: { q: 'Cooked in', tsp: [['¼ tsp', 0.25], ['½ tsp', 0.5], ['1 tsp', 1], ['2 tsp', 2], ['1 tbsp', 3], ['2 tbsp', 6], ['3 tbsp', 9]], none: 'No fat', of: 'butter or oil' },
    salt: { q: 'Salt', tsp: [['A pinch', 0.07], ['⅛ tsp', 0.125], ['¼ tsp', 0.25], ['½ tsp', 0.5], ['1 tsp', 1]], none: 'No salt' },
    pepper: { q: 'Pepper', tsp: [['A pinch', 0.05], ['¼ tsp', 0.25], ['½ tsp', 0.5], ['1 tsp', 1]], none: 'None' },
    sugar: { q: 'Sugar', tsp: [['½ tsp', 0.5], ['1 tsp', 1], ['2 tsp', 2], ['3 tsp', 3], ['2 tbsp', 6]], none: 'No sugar' },
    milk: { q: 'Milk', ml: [['A splash', 20], ['¼ cup', 60], ['½ cup', 120], ['¾ cup', 180], ['1 cup', 240]], none: 'No milk' },
    sauce: { q: 'Sauce or dressing', tsp: [['1 tsp', 1], ['2 tsp', 2], ['1 tbsp', 3], ['2 tbsp', 6], ['3 tbsp', 9]], none: 'None' },
    cheese: { q: 'Cheese', g: [['1 tbsp grated', 7], ['2 tbsp grated', 14], ['¼ cup grated', 28], ['1 slice', 20], ['2 slices', 40]], none: 'None' },
    cream: { q: 'Cream', tsp: [['1 tsp', 1], ['1 tbsp', 3], ['2 tbsp', 6], ['¼ cup', 12]], none: 'None' },
  };
  const ORDER = ['fat', 'salt', 'pepper', 'sugar', 'milk', 'sauce', 'cheese', 'cream'];
  const typeOf = (k, t) => (T[k] || []).find(x => x[0] === t) || (T[k] || [])[0];
  const unitG = (k, t) => (K[k].ml ? 1.03 : K[k].g ? 1 : typeOf(k, t)[3]);
  // the amounts on offer for a kind and type: [words, grams]
  const amounts = (k, t) => (K[k].ml ? K[k].ml.map(([w, ml]) => [`${w} · ${ml} ml`, ml * 1.03]) : K[k].g ? K[k].g.map(([w, g]) => [w, g]) : K[k].tsp.map(([w, n]) => [w, r1(n * typeOf(k, t)[3] * 100) / 100]));
  // the words for an amount in grams: the closest spoon (within a fifth), else the grams
  function words(k, t, g) {
    if (!(g > 0)) return K[k].none.toLowerCase();
    if (inGrams()) return K[k].ml ? `${Math.round(g / 1.03)} ml` : `${r1(g)} g`;
    let best = null; for (const [w, ag] of amounts(k, t)) { const d = Math.abs(ag - g) / g; if (!best || d < best[1]) best = [w, d]; }
    return best && best[1] <= 0.2 ? best[0].replace(/ · \d+ ml$/, '').toLowerCase().replace(/^a /, 'a ') : (K[k].ml ? `${Math.round(g / 1.03)} ml` : `${r1(g)} g`);
  }
  const dishKey = name => String(name || '').toLowerCase().replace(/[(,].*$/, '').replace(/\d+(\.\d+)?/g, ' ').replace(/[^a-z ]+/g, ' ').replace(/\b(cup|cups|katori|bowl|plate|pieces?|slices?|g|ml|small|large|medium|half|one|two|three)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const lastFor = name => { const L = st().ckLast || {}; return L[dishKey(name)] || null; };

  // 1.40 (65): Estimate is worked out, not just the AI's guess (new ways): (1) what you said for this dish before, for this amount;
  // (2) what you put in dishes of its kind (from 2 answers), or your usual amount compared with a usual recipe (from 3 answers),
  // with the oil, milk or sugar you use most; (3) a usual Indian home recipe's amount for the dish's kind and size, at your home oil
  // and salt (Food → your cooking); (4) else the AI's guess, kept to sensible amounts for the dish's size
  const NWk = () => window.__calm !== false;
  const r2 = v => Math.round(v * 100) / 100;
  const FAM = [
    ['bev', /\b(tea|chai|coffee|latte|cappuccino|espresso|milk|shake|milkshake|smoothie|lassi|juice|lemonade|nimbu|sharbat|horlicks|bournvita|boost|badam milk)\b/],
    ['sweet', /\b(kheer|payasam|payesh|halwa|kesari|sheera|ladoo|laddu|burfi|barfi|jamun|sweet|pudding|custard|cake|dessert|rabri|basundi)\b/],
    ['deep', /\b(pakora|pakoda|bajji|bhajji|bonda|vada|vadai|samosa|puri|poori|bhatura|kachori|fritters?|chips|fries|deep fried|fried chicken|65|555|manchurian|cutlet|nuggets?|murukku)\b/],
    ['egg', /\b(omelette|omelet|omlet|bhurji|scrambled|poached|sunny side|fried eggs?|boiled eggs?|half boil|full boil)\b/],
    ['dryfry', /\b(fry|varuval|roast|sukka|chukka|tawa|poriyal|thoran|stir|saute|bhuna|dry|tikka|kebab|kabab|tandoori|grilled|pepper chicken|chilli)\b/],
    ['rasam', /\b(rasam|saaru|charu|soup|shorba)\b/],
    ['dal', /\b(dal|daal|dhal|sambar|sambhar|kadhi|tadka|tarka|pappu|kootu)\b/],
    ['bread', /\b(chapati|chapathi|roti|phulka|paratha|parantha|parotta|kulcha|naan|thepla|dosa|dosai|uttapam|uthappam|pesarattu|adai|appam|chilla|cheela|pancakes?|toast|sandwich|burger|wrap|roll|frankie)\b/],
    ['rice', /\b(rice|biryani|biriyani|pulao|pulav|khichdi|pongal|upma|uppuma|poha|aval|bisi bele|bath|chitranna|noodles|hakka|chow ?mein|pasta|macaroni|kothu)\b/],
    ['curry', /\b(curry|gravy|masala|kurma|korma|kuzhambu|kulambu|kadai|kadhai|makhani|butter chicken|sabzi|sabji|subzi|bhaji|kofta|chole|chana|rajma|keema|kheema|stew|salna|chettinad|vindaloo|saag|palak|matar|aloo)\b/],
    ['salad', /\b(salad|raita|chaat|chat|sprouts|kosambari|sundal)\b/],
  ];
  const famOf = name => { const n = String(name || '').toLowerCase(), f = FAM.find(([, re]) => re.test(n)); return f ? f[0] : ''; };
  // a usual home recipe, in 100 g of the dish: fat, salt and sugar in g, milk in ml, sauce and cream in g
  const USUAL = {
    bev: { fat: 0, salt: 0, sugar: 2.8 }, sweet: { fat: 6, salt: 0.05, sugar: 15, milk: 60 }, deep: { fat: 10, salt: 0.8 },
    egg: { fat: 7, salt: 0.6, milk: 10 }, dryfry: { fat: 6, salt: 0.9 }, rasam: { fat: 1, salt: 0.7 }, dal: { fat: 2.5, salt: 0.8, sugar: 0.5 },
    curry: { fat: 5, salt: 0.8, sugar: 0.5, cream: 3 }, rice: { fat: 3.5, salt: 0.6 }, bread: { fat: 4, salt: 0.5 },
    salad: { fat: 2, salt: 0.4, sauce: 6 }, '': { fat: 4, salt: 0.6 },
  };
  const BEV_MILK = [[/\b(coffee|latte|cappuccino|badam milk)\b/, 60], [/\b(tea|chai)\b/, 30], [/\b(shake|milkshake|smoothie|horlicks|bournvita|boost)\b/, 80]];
  const KEEP = { pepper: [0.03, 0.5], sauce: [0.5, 15], cheese: [1, 25], cream: [0.5, 12], sugar: [0.2, 25], milk: [3, 95], fat: [0.3, 15], salt: [0.05, 1.5] };
  const OIL_F = { less: 0.6, usual: 1, more: 1.5 }, SALT_F = { none: 0, less: 0.7, usual: 1, more: 1.6 };
  const usualOf = (k, fam, name) => {
    if (k === 'pepper') return 0.15;
    if (k === 'milk' && fam === 'bev') { const m = BEV_MILK.find(([re]) => re.test(String(name || '').toLowerCase())); return m ? m[1] * 1.03 : null; }
    const u = (USUAL[fam] || USUAL[''])[k];
    return u == null ? null : K[k].ml ? u * 1.03 : u;
  };
  const med = v => { const s = v.slice().sort((p, q) => p - q); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
  // what you put in, in g in 100 g of a dish: dishes of the same kind (2 answers), else your usual amount compared with a usual recipe (3)
  function habit(k, fam, name) {
    const L = st().ckLast || {}, same = [], rel = [];
    for (const [key, ans] of Object.entries(L)) {
      const a = ans && ans[k]; if (!a || !(a.dg > 0) || !(a.g >= 0)) continue;
      const per = a.g / a.dg * 100, f2 = famOf(key), u = usualOf(k, f2, key);
      if (f2 === fam) same.push(per);
      if (u > 0) rel.push(per / u);
    }
    if (same.length >= 2) return med(same);
    const u = usualOf(k, fam, name);
    return rel.length >= 3 && u > 0 ? med(rel) * u : null;
  }
  // the type you use most for a kind (2 answers or more): your oil, your milk
  function typeHabit(k, fallback) {
    const L = st().ckLast || {}, n = {};
    for (const ans of Object.values(L)) { const a = ans && ans[k]; if (a && a.g > 0 && a.t) n[a.t] = (n[a.t] || 0) + 1; }
    const best = Object.entries(n).sort((p, q) => q[1] - p[1])[0];
    return best && best[1] >= 2 && (T[k] || []).some(x => x[0] === best[0]) ? best[0] : fallback;
  }
  const homeOilLv = () => (st().oil === 'more' || st().oil === 'less' ? st().oil : 'usual');
  const homeSaltLv = () => { const v = st().salt; return v === 'none' || v === 'less' || v === 'more' ? v : 'usual'; };
  function estOf(x, k) {
    const h = x.hid.find(y => y.kind === k); if (!h) return null;
    if (!NWk()) return { t: h.type, g: h.grams, why: 'ai' };
    const dg = num(x.g), fam = famOf(x.name), l = (lastFor(x.name) || {})[k];
    if (l && l.g >= 0) return { t: l.t || h.type, g: r2(l.dg > 0 && dg > 0 ? l.g * Math.min(2, Math.max(0.5, dg / l.dg)) : l.g), why: 'last' };
    const dr = (k === 'milk' || k === 'sugar') && fam === 'bev' && dg > 0 && window.Food && window.Food.drinkShare ? window.Food.drinkShare(x.name, k) : null;
    if (dr) return { t: (T[k] || []).some(y => y[0] === dr.t) ? dr.t : h.type, g: r2(dr.per * dg / 100), why: 'drink' };      // 1.41: your tea and coffee
    const t = typeHabit(k, h.type);
    if (!(dg > 0)) return { t, g: h.grams, why: 'ai' };
    const per = habit(k, fam, x.name);
    if (per != null) return { t, g: r2(per * dg / 100), why: 'yours' };
    const u = usualOf(k, fam, x.name);
    if (u != null) return { t, g: r2(u * dg / 100 * (k === 'fat' ? OIL_F[homeOilLv()] : k === 'salt' ? SALT_F[homeSaltLv()] : 1)), why: 'usual' };
    const [lo, hi] = KEEP[k] || [0, 1e9];
    return { t, g: r2(Math.min(hi * dg / 100, Math.max(lo * dg / 100, h.grams))), why: 'ai' };
  }
  const WHY = { drink: 'your tea and coffee (Food → About me)', last: 'what you said last time, for this amount', yours: 'what you usually put in', usual: 'a usual home recipe for this size, at your oil and salt', ai: 'the AI’s guess' };

  // ---------------- the state of one dish: x.hid (the AI's list), x.ca (the answers: kind → { t, g, w: 's' said, 'e' estimate, 'p' last time })
  function prefill(x) {
    if (x.ca) return;
    const last = lastFor(x.name), ca = {};
    for (const h of x.hid) if (last && last[h.kind]) { const l = last[h.kind], dg = num(x.g); ca[h.kind] = { t: l.t, g: NWk() && l.dg > 0 && dg > 0 ? r2(l.g * Math.min(2, Math.max(0.5, dg / l.dg))) : l.g, w: 'p' }; }      // 1.40: for this amount
    x.ca = ca;
  }
  const answerOf = (x, k) => { const a = x.ca && x.ca[k], h = x.hid.find(y => y.kind === k); if (a) return a; const e = h && estOf(x, k); return e ? { t: e.t, g: e.g, w: 'x' } : null; };
  const guessed = a => !a || a.w === 'e' || a.w === 'x';
  const leftOf = list => list.reduce((n, x) => n + x.hid.filter(h => !(x.ca && x.ca[h.kind])).length, 0);
  const leftText = n => `${n ? `${n} not answered yet: ${n === 1 ? 'it is' : 'they are'} counted as the estimate.` : 'All answered.'} Each is its own line in the meal, counted from GymDay’s food list.`;
  const dishes = shot => shot.items.filter(x => x.how === 'n' && Array.isArray(x.hid) && x.hid.length);
  let seq = 0;
  const lidOf = x => x.lid || (x.lid = 'd' + Date.now().toString(36) + (seq++));

  // ---------------- the sheet
  let cur = null;           // { shot, only (a lid or ''), done }
  let painting = false;
  const paint = (html, close) => { painting = true; try { A.openSheet(html, null, () => { if (!painting && close) close(); }); } finally { painting = false; } };
  function rowHtml(x, h) {
    const k = h.kind, a = answerOf(x, k), lid = esc(lidOf(x)), types = T[k], est = a && a.w === 'e', open = !a || a.w === 'x';
    const chip = (act, v, txt, onn, extra) => `<button class="chip ${onn ? 'on' : ''}" data-act="${act}" data-lid="${lid}" data-k="${k}" data-v="${esc(String(v))}"${extra || ''}>${esc(txt)}</button>`;
    let r = `<div class="ck-row" data-k="${k}"><div class="row"><b class="small grow">${K[k].q}</b>${a && a.w === 'p' ? '<span class="xs dim">last time</span>' : ''}</div>`;
    if (types.length > 1) r += `<div class="ck-chips">${types.map(t => chip('ckType', t[0], t[1].replace(/ \(.*\)$/, ''), !open && !est && a.t === t[0] && a.g > 0)).join('')}</div>`;
    if (inGrams()) {
      const v = !open && !est ? (K[k].ml ? Math.round(a.g / 1.03) : r1(a.g)) : '';
      r += `<div class="ck-chips"><label class="ck-g"><input class="input" type="number" inputmode="decimal" min="0" step="any" data-ck="g" data-lid="${lid}" data-k="${k}" value="${v}" placeholder="${K[k].ml ? 'ml' : 'g'}" aria-label="${esc(K[k].q)} in ${K[k].ml ? 'ml' : 'grams'}"><span class="xs muted">${K[k].ml ? 'ml' : 'g'}</span></label>${chip('ckAmt', 0, K[k].none, !open && !est && a.g === 0)}</div>`;
    } else {
      r += `<div class="ck-chips">${amounts(k, a ? a.t : h.type).map(([w, g]) => chip('ckAmt', g, w.replace(/ · \d+ ml$/, ''), !open && !est && a.g > 0 && Math.abs(a.g - g) < 0.01)).join('')}${chip('ckAmt', 0, K[k].none, !open && !est && a.g === 0)}</div>`;
    }
    const e = estOf(x, k) || { t: h.type, g: h.grams, why: 'ai' }, tw = typeOf(k, e.t)[1].replace(/ \(.*\)$/, '').toLowerCase();
    r += `<div class="ck-chips">${chip('ckEst', 1, `Estimate · about ${words(k, e.t, e.g)}${types.length > 1 ? ' ' + tw : ''}`, est, NWk() ? ` title="${esc('From ' + WHY[e.why])}" aria-label="${esc(`Estimate: about ${words(k, e.t, e.g)}${types.length > 1 ? ' ' + tw : ''}, from ${WHY[e.why]}`)}"` : '')}</div>${NWk() && est ? `<p class="xs dim ck-why">From ${esc(WHY[e.why])}.</p>` : ''}</div>`;
    return r;
  }
  function sheet() {
    const c = cur; if (!c) return;
    const list = dishes(c.shot).filter(x => !c.only || x.lid === c.only);
    if (!list.length) { const d = c.done; cur = null; A.closeSheet(); if (d) d(); return; }
    list.forEach(prefill);
    const left = leftOf(list);
    paint(`<h2>How was it made?</h2><p class="small muted">What the photo can’t show. Tap what you used, or <b>Estimate</b> if you don’t know.</p>
      <div class="set-pills ck-unit mt8" role="radiogroup" aria-label="Amounts in"><label><input type="radio" name="ckUnit" data-bind="ckUnit" value="s" ${inGrams() ? '' : 'checked'}><span>Spoons</span></label><label><input type="radio" name="ckUnit" data-bind="ckUnit" value="g" ${inGrams() ? 'checked' : ''}><span>Grams</span></label></div>
      ${list.map(x => `<div class="card ck-dish" data-lid="${esc(lidOf(x))}" style="background:var(--bg3)"><div class="small" style="font-weight:700">${esc(x.name)}</div>${x.hid.slice().sort((p, q) => ORDER.indexOf(p.kind) - ORDER.indexOf(q.kind)).map(h => rowHtml(x, h)).join('')}</div>`).join('')}
      <p class="xs dim" id="ckLeft">${leftText(left)}</p>
      <button class="btn primary block mt12" data-act="ckDone">Done</button>`, () => finish());
  }
  // answers become lines: each right after its dish, counted from the food list for those grams
  function lines(x) {
    const F = window.Food, out = [], short = String(x.name).replace(/[(,].*$/, '').trim().toLowerCase().slice(0, 24);
    for (const k of ORDER) {
      const h = x.hid.find(y => y.kind === k); if (!h) continue;
      const a = answerOf(x, k); if (!a || !(a.g > 0)) continue;
      const ty = typeOf(k, a.t), fid = ty[2].find(id => F && F.rowById && F.rowById(id)), t = fid && F.valuesAt ? F.valuesAt(fid, a.g) : null;
      const l = { name: `${ty[1]} · ${guessed(a) ? 'about ' : ''}${words(k, a.t, a.g)} (in ${short})`.slice(0, 60), kcal: t ? Math.round(t.v.kcal) : 0, g: r1(a.g), ck: { of: x.lid, k, t: ty[0], w: guessed(a) ? 'e' : 's' } };
      for (const m of ['p', 'c', 'f', 'fib']) l[m] = t ? t.v[m] : 0;
      if (t) { l.fid = t.fid; l.tb = { name: t.name, k: Math.round(t.v.kcal) }; l.pk = 1; }
      l.st = guessed(a) ? (NWk() ? 'How it was made · estimated' : 'How it was made · the AI’s estimate') : 'How it was made · your answer';
      out.push(l);
    }
    return out;
  }
  function apply(shot) {
    const C = window.Calories;
    for (const x of dishes(shot)) {
      lidOf(x);
      shot.items = shot.items.filter(y => !(y.ck && y.ck.of === x.lid));
      const at = shot.items.indexOf(x), ls = lines(x).map(l => Object.assign(l, { b: C && C.snap ? C.snap(l) : undefined }));
      shot.items.splice(at + 1, 0, ...ls);
      // remembered for this dish (only what the person said)
      const said = {}; for (const [k, a] of Object.entries(x.ca || {})) if (a && !guessed(a)) { said[k] = { t: a.t, g: a.g, w: 's' }; if (num(x.g) > 0) said[k].dg = num(x.g); }      // 1.40: with the dish's grams
      if (Object.keys(said).length) {
        const L = st().ckLast = Object.assign({}, st().ckLast || {}), key = dishKey(x.name);
        if (key) { delete L[key]; L[key] = said; const ks = Object.keys(L); while (ks.length > 80) delete L[ks.shift()]; }
      }
    }
    S.save(true);
  }
  // 1.43 (69): after a meal photo, without the sheet: every dish counted with what was said last time for it, else the estimate
  function auto(shot) { for (const x of dishes(shot)) { lidOf(x); prefill(x); } apply(shot); }
  function finish() {
    const c = cur; if (!c) return; cur = null;
    apply(c.shot); if (c.done) c.done();
  }
  // ---------------- open it: after a photo is read (calories.js), or from a dish's line
  const wants = shot => on() && !!shot && !shot.editId && dishes(shot).some(x => !x.lid || !shot.items.some(y => y.ck && y.ck.of === x.lid));
  async function open(shot, done, only) {
    const F = window.Food; try { if (F && F.loadDb) await F.loadDb(); } catch (e) { /* the list is in the app */ }
    cur = { shot, done, only: only || '' }; sheet();
    const C = window.Calories; if (C && C.keep) C.keep(shot);
  }
  const find = el => { const c = cur; if (!c) return null; const x = c.shot.items.find(y => y.lid === el.dataset.lid); return x ? { x, k: el.dataset.k } : null; };
  const redrawKeep = () => { const p = document.querySelector('#sheet .panel'), y = p ? p.scrollTop : 0; sheet(); const q = document.querySelector('#sheet .panel'); if (q) q.scrollTop = y; };
  ACT.ckType = el => { const f = find(el); if (!f) return; const a = answerOf(f.x, f.k);
    // the same spoons of another kind of fat or sugar weigh a little differently
    const g = a && a.g > 0 && !K[f.k].ml && !K[f.k].g ? a.g / unitG(f.k, a.t) * unitG(f.k, el.dataset.v) : a ? a.g : 0;
    f.x.ca[f.k] = { t: el.dataset.v, g: Math.round(g * 100) / 100, w: 's' }; redrawKeep(); };
  ACT.ckAmt = el => { const f = find(el); if (!f) return; const a = answerOf(f.x, f.k); f.x.ca[f.k] = { t: a ? a.t : (f.x.hid.find(y => y.kind === f.k) || {}).type, g: num(el.dataset.v), w: 's' }; redrawKeep(); };
  ACT.ckEst = el => { const f = find(el); if (!f) return; const e = estOf(f.x, f.k); if (!e) return; f.x.ca[f.k] = { t: e.t, g: e.g, w: 'e' }; redrawKeep(); };
  ACT.ckDone = () => { if (cur) A.closeSheet(); };
  ACT.ckOpen = el => {
    const C = window.Calories, shot = C && C.shot ? C.shot() : null; if (!shot) return;
    const x = shot.items.find(y => y.lid === el.dataset.lid); if (!x) return;
    open(shot, () => { if (C.keep) C.keep(shot); C.shotSheet(); }, x.lid);
  };
  document.addEventListener('change', e => {
    const t = e.target, b = t && t.dataset ? t.dataset.bind : '';
    if (b === 'ckUnit') { st().ckUnit = t.value === 'g' ? 'g' : 's'; S.save(true); if (cur) redrawKeep(); }
    else if (b === 'optCook') { st().ckOn = t.checked; S.save(true); toast(NWk() ? (t.checked ? 'Meal photos count how each dish was made' : 'Meal photos don’t count how dishes were made') : t.checked ? 'Meal photos ask how each dish was made' : 'Meal photos don’t ask how dishes were made'); }
  });
  document.addEventListener('input', e => {
    const t = e.target; if (!t || !t.dataset || t.dataset.ck !== 'g' || !cur) return;
    const f = find(t); if (!f) return; const v = num(t.value), a = answerOf(f.x, f.k);
    f.x.ca[f.k] = { t: a ? a.t : (f.x.hid.find(y => y.kind === f.k) || {}).type, g: K[f.k].ml ? r1(v * 1.03) : v, w: 's' };
    const left = document.getElementById('ckLeft'); if (left) left.textContent = leftText(leftOf(dishes(cur.shot).filter(x => !cur.only || x.lid === cur.only)));
  });
  // a dish's line in the meal says how it was made, and opens this again
  function summary(x) {
    const parts = ORDER.filter(k => x.hid.some(h => h.kind === k)).map(k => { const a = answerOf(x, k); if (!a) return ''; const ty = typeOf(k, a.t)[1].replace(/ \(.*\)$/, '').toLowerCase(); return a.g > 0 ? `${guessed(a) ? '~' : ''}${words(k, a.t, a.g)} ${ty}` : K[k].none.toLowerCase(); }).filter(Boolean);
    return parts.join(' · ');
  }
  const chipFor = (x, i) => (Array.isArray(x.hid) && x.hid.length && x.how === 'n' ? `<button class="kc-ck" data-act="ckOpen" data-lid="${esc(lidOf(x))}" data-i="${i}">🧂 How it was made: ${esc(summary(x))} <span class="accent">✎</span></button>` : '');
  // a dish's line taken out: its How-it-was-made lines go with it
  const del0 = ACT.kcRowDel;
  if (del0) ACT.kcRowDel = el => {
    const C = window.Calories, shot = C && C.shot ? C.shot() : null, x = shot && shot.items[+el.dataset.i], lid = x && x.lid;
    del0(el);
    if (lid && shot && shot.items.some(y => y.ck && y.ck.of === lid)) { shot.items = shot.items.filter(y => !(y.ck && y.ck.of === lid)); if (C.rows) C.rows(); }
  };
  // the switch, beside "Meal photos: nutrients first"
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (window.Calories && window.Calories.on && window.Calories.on() && st().kcNut !== false ? `<div class="row" style="padding:6px 0"><div class="grow">${NWk() ? 'Count how it was made' : 'Ask how it was made'}<div class="xs dim">${NWk() ? 'After a meal photo, each dish counts its oil or butter, salt, sugar, milk, sauces, cheese or cream: what you said last time for it, else an estimate. Tap ✎ on the dish to change it.' : 'After a meal photo: the oil or butter, salt, pepper, sugar, milk, sauces, cheese or cream in each dish, with Estimate when you don’t know'}</div></div><input type="checkbox" data-bind="optCook" ${on() ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''));
  // the server's list for a dish: known kinds, the type the app knows (else the kind's first), grams (milk comes in ml)
  const tidy = list => (Array.isArray(list) ? list : []).filter(h => h && T[h.kind] && num(h.grams) > 0).slice(0, 8)
    .map(h => ({ kind: h.kind, type: typeOf(h.kind, String(h.type || '').toLowerCase())[0], grams: Math.round(num(h.grams) * (K[h.kind].ml ? 1.03 : 1) * 100) / 100 }));
  // what the AI's guesses add up to, for comparing the dish with the food list's version of it (which has them in)
  const hidKcal = hid => (hid || []).reduce((n, h) => { const F = window.Food, ty = typeOf(h.kind, h.type), fid = ty[2].find(id => F && F.rowById && F.rowById(id)), t = fid && F.valuesAt ? F.valuesAt(fid, h.grams) : null; return n + (t ? t.v.kcal : 0); }, 0);
  // a dish's line given the food list's own version of it (which has the usual oil, salt, sugar in): its How-it-was-made lines go
  const use0 = ACT.kcLineUse;
  if (use0) ACT.kcLineUse = el => {
    const C = window.Calories, shot = C && C.shot ? C.shot() : null, x = shot && shot.items[+el.dataset.i];
    use0(el);
    if (x && x.lid && x.how !== 'n' && shot && shot.items.some(y => y.ck && y.ck.of === x.lid)) { shot.items = shot.items.filter(y => !(y.ck && y.ck.of === x.lid)); delete x.hid; delete x.ca; if (C.rows) C.rows(); }
  };
  window.Cook = { on, wants, open, auto, apply, lines, summary, chipFor, tidy, hidKcal,
    T, K, words, dishKey, amounts, estOf, famOf, cur: () => cur };
})();
