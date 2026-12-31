/* GymDay 1.47 (75): how healthy a food is, at a glance. Each logged food gets a mark: green (healthy), amber (okay sometimes),
   red (one to limit), with the reason in a few words. The marks follow India's dietary guidelines (ICMR-NIN, Dietary Guidelines
   for Indians, 2024, guideline 15): how processed a food is (A whole or freshly cooked, B moderately processed, C ultra-processed)
   and how much sugar, fat and salt was added to it. Home cooking is not marked down for the spoon of oil a dish needs: amber
   starts at food that is fried, rich, sweetened or made of refined flour; red is ultra-processed food high in sugar or fat, sweets
   and sugary drinks. A summary for the day and the week, and an Avoid list: the person's own most-logged foods to have less often,
   each with something to have instead. And, only on a day over the target, what the calories over come to as activity, as
   information. New ways only. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, D = S.data, ACT = A.ACT, esc = A.esc, $ = A.$;
  const st = () => D.settings;
  const num = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const F = () => window.Food, C = () => window.Calories;
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const on = () => window.__calm !== false && st().kcHealthy !== false;
  const DAY = 86400000;

  // ---------------------------------------------------------------- what kind of food a name is
  // [kind, processing group, words]. The first that fits wins, so dishes come before what they are made of.
  const KINDS = [
    ['whole', 'A', /\b(pav bhaji|bread omelette|bread upma|french toast|bread sandwich|toast sandwich|butter chicken|chicken salad|fruit salad)\b/],
    ['fried', 'B', /\b(samosa|pakora|pakoda|pakode|bhajji|bajji|bonda|vada|vadai|puri|poori|bhatura|bhature|kachori|cutlet|fritters?|deep fried|chicken 65|gobi 65|paneer 65|chilli chicken|manchurian|spring roll|puff|papad|appalam|vathal|banana chips|tapioca chips|chakli|murukku|mathri|shankarpali|fried rice|fried fish|fish fry|chicken fry|fried chicken|chicken popcorn|french fries|fries|crispy|tempura|hash browns?)\b/],
    ['sweet', 'B', /\b(gulab jamun|jalebi|jangiri|laddu|ladoo|laddoo|gulab jam\w*|jamun|barfi|burfi|halwa|kheer|payasam|rasgulla|rasmalai|mysore pak|peda|pedha|sandesh|kesari|mithai|kaju katli|soan papdi|chikki|shrikhand|basundi|falooda|modak|adhirasam|rabri|malpua|imarti|sheera|sweet pongal|sakkarai pongal|petha|cham cham|kalakand|double ka meetha|shahi tukda|pudding|custard|caramel)\b/],
    ['sdrink', 'C', /\b(cola|coke|pepsi|sprite|fanta|thums ?up|limca|7 ?up|mirinda|mountain dew|soft drink|aerated|energy drink|red bull|sting|monster|frooti|maaza|appy|tropicana|real (fruit|juice)|packaged juice|fruit drink|juice drink|squash|sharbat|sherbet|rooh afza|tang|glucon|iced tea|sports drink|gatorade)\b/],
    ['bisc', 'C', /\b(biscuits?|cookies?|crackers?|rusk|wafers?|cream roll|khari|marie|parle|oreo|bourbon|good day|digestive)\b/],
    ['chips', 'C', /\b(chips|crisps|kurkure|lays|nachos|namkeen|mixture|bhujia|sev|cheetos|bingo|pringles|caramel popcorn|butter popcorn)\b/],
    ['noodles', 'C', /\b(instant noodles|maggi|yippee|cup noodles|top ramen|ramen|instant pasta|instant soup)\b/],
    ['cereal', 'C', /\b(corn ?flakes|chocos|froot loops|breakfast cereal|muesli|granola|honey loops|frosties)\b/],
    ['icecream', 'C', /\b(ice ?cream|kulfi|sundae|frozen dessert|ice lolly|popsicle|cornetto|softy)\b/],
    ['choc', 'C', /\b(chocolates?|candy|candies|toffee|lollipop|gems|kit ?kat|dairy milk|5 ?star|munch|perk|snickers|ferrero|nutella|eclairs?|jelly|marshmallow|chewing gum)\b/],
    ['cake', 'C', /\b(cake|pastry|pastries|muffin|doughnut|donut|brownie|cupcake|swiss roll|croissant|danish|cream bun|jam bun)\b/],
    ['fast', 'C', /\b(burger|pizza|hot ?dog|kfc|mcdonald|zinger|whopper|garlic bread|cheese balls)\b/],
    ['meat', 'C', /\b(sausages?|salami|bacon|ham|nuggets?|frankfurter|pepperoni|luncheon meat|chicken fingers)\b/],
    ['supp', 'C', /\b(whey|protein powder|mass gainer|weight gainer|protein shake|bcaa|pre ?workout|protein bar|energy bar|granola bar|cereal bar|nutrition bar)\b|\bbar\b.*\b(nutrition|energy|snack|protein|granola|cereal)\b/],
    ['pcheese', 'C', /\b(processed cheese|cheese slices?|cheese singles|cheese spread)\b/],
    ['pb', 'C', /\b(peanut butter|almond butter)\b/],
    ['sauce', 'C', /\b(ketchup|mayonnaise|mayo|schezwan sauce|chilli sauce|soy sauce|tomato sauce|jam|marmalade|chocolate spread|cheese spread|margarine|salad dressing)\b/],
    ['soy', 'C', /\b(soya chunks|soy chunks|meal maker|soya granules|tofu|soy milk|soya milk)\b/],
    ['whole', 'A', /\b(salad|sandwich|wrap|kathi|frankie|sundal|sprouts?|boiled egg|egg whites?|omelette|omelet|scrambled egg|idli|idly|dosa|dosai|uttapam|chapati|chapathi|roti|phulka|upma|poha|pongal|khichdi|dal|sambar|rasam|kootu|poriyal|sabzi|sabji|curry|kurma|korma|masala|gravy|makhani|bhurji|keema|biryani|pulao|curd rice|lemon rice|tamarind rice|rajma|chole|porridge|kanji|oats|daliya|ragi|mudde|idiyappam|puttu|appam|thepla|dhokla|khakhra|soup|stew|raita|smoothie|tikka|tandoori|grilled|steamed|boiled|roasted chana|makhana)\b/],
    ['bread', 'C', /\b(bread|bun|pav|toast|bagel)\b/],
    ['pickle', 'B', /\b(pickle|achar|achaar|oorugai|thokku)\b/],
    ['refined', 'B', /\b(naan|kulcha|parotta|porotta|paratha|rumali|maida|noodles|pasta|macaroni|spaghetti)\b/],
    ['fat', 'B', /^(pure |cow |desi |amul |salted |unsalted |white |fresh |heavy |whipping |double )*(ghee|butter|vanaspati|dalda|cream|malai|[a-z ]*\boil)( salted| unsalted| clarified butter)?$/],
    ['sugar', 'B', /^(white |brown |table |raw |cane |palm |coconut )*(sugar|jaggery|honey|gur|glucose|mishri|sugar syrup|maple syrup)( white| brown| granulated| powdered)?$/],
    ['mdrink', 'A', /\b(tea|chai|coffee|kaapi|lassi|milkshake|milk shake|shake|cold coffee|rose milk|badam milk|bournvita|horlicks|boost|complan|milo|hot chocolate|flavou?red milk|buttermilk|butter milk|chaas|nimbu pani|lemonade|lime juice|jaljeera|aam panna|sugarcane juice|juice|coconut water|tender coconut)\b/],
    ['dairy', 'B', /\b(paneer|curd|yogurt|yoghurt|dahi|cheese|khoa|khoya|mawa)\b/],
    ['natfat', 'A', /\b(almonds?|cashews?|peanuts?|groundnuts?|walnuts?|pistachios?|pista|nuts|seeds|flax|chia|sesame|til|coconut|avocado|egg|eggs|chicken|mutton|lamb|beef|pork|fish|prawns?|salmon|tuna|sardine|mackerel|milk|olives?)\b/]
  ];
  const kindOf = name => { const s = fold(name); for (const k of KINDS) if (k[2].test(s)) return k; return null; };
  const LIQ = /\b(milk|tea|chai|coffee|kaapi|juice|lassi|buttermilk|chaas|water|shake|milkshake|smoothie|soda|cola|coke|pepsi|sprite|fanta|drink|rasam|soup|kanji|sharbat|sherbet|squash|beer|wine|lemonade|nimbu pani|broth|kashayam|frooti|maaza)\b/, NOT_LIQ = /\b(powder|cake|bread|biscuit|chocolate|peda|barfi|burfi|toast|rusk|leaves|beans|sweet|halwa|kova|khoa|solid)\b/;
  const liquidName = name => { const s = fold(name); return LIQ.test(s) && !NOT_LIQ.test(s); };
  const PLAIN_PACK = /\b(atta|flour|rice|dal|lentils?|milk|curd|dahi|paneer|oats|almonds?|cashews?|peanuts?|walnuts?|nuts|eggs?|tea leaves|coffee powder|water|salt|spices?|masala powder|millets?|ragi|wheat|besan|rava|sooji|suji|poha|sabudana|jowar|bajra|quinoa|chia|flax|raisins|dates|ghee|oil|butter|honey|jaggery|sugar|chana|rajma|moong|urad|toor|peas|vegetables?|fruit|frozen peas|sweet corn|makhana|dry fruits?)\b/;

  // ---------------------------------------------------------------- the mark
  // o: { proc 'A'|'B'|'C', kcal, addFat, addSugar, salt (all in 100 g or 100 ml), liquid, kind }
  // -> { m: 'g' | 'a' | 'r', why }
  const LABEL = { g: 'Healthy', a: 'Okay sometimes', r: 'One to limit' };
  function judge(o) {
    const k = o.kind || '';
    if (k === 'fat') return { m: 'a', why: 'Fat or oil: a little is fine, it adds up fast' };
    if (k === 'sugar') return { m: 'a', why: 'Sugar: keep added sugar under 25 g a day' };
    const L = !!o.liquid, f = num(o.addFat), s = num(o.addSugar), kc = num(o.kcal), salt = num(o.salt);
    const hiS = s > (L ? 2 : 3), vhiS = s > (L ? 9 : 15), hiF = f > (L ? 4 : 10), vhiF = f > (L ? 8 : 20), someF = f > (L ? 1.5 : 4.2);
    const dense = kc > (L ? 70 : 250), vdense = kc > (L ? 140 : 500), salty = salt > (L ? 0.6 : 1.5);
    let cls = 1;
    if (hiS || hiF || (dense && (f > (L ? 3 : 7) || k === 'refined' || k === 'fried'))) cls = 2;
    if ((vdense && (someF || hiS)) || vhiS || (vhiF && dense)) cls = 3;
    if (salty && cls < 3) cls++;
    const proc = o.proc === 'C' || o.proc === 'B' ? o.proc : 'A', m = proc === 'C' ? (cls === 1 ? 'a' : 'r') : cls === 1 ? 'g' : cls === 2 ? 'a' : 'r';
    const p = [];
    if (proc === 'C') p.push('ultra-processed');
    if (hiS) p.push(L ? (vhiS ? 'a sugary drink' : 'sweetened') : vhiS ? 'a lot of added sugar' : 'added sugar');
    if (hiF || (dense && f > (L ? 3 : 7)) || (vdense && someF)) p.push(k === 'fried' ? 'deep-fried' : vhiF ? 'a lot of added fat' : 'rich in added fat');
    else if (k === 'fried' && cls > 1) p.push('fried');
    if (k === 'refined' && cls > 1 && !p.length) p.push('refined flour');
    if (salty) p.push('salty');
    let why = p.join(', ');
    if (m === 'g') why = proc === 'A' ? 'Whole or freshly cooked food' : 'Lightly processed, little added';
    else if (!why) why = proc === 'C' ? 'ultra-processed' : 'energy-dense';
    return { m, why: why.charAt(0).toUpperCase() + why.slice(1) };
  }
  // a food from the food list: its group and what was added are worked out from its name, its numbers and, when the vitamin
  // table is open, its sugars and sodium
  function ofRow(x, b, liquid) {
    const K = kindOf(x.name), kind = K ? K[0] : '', mi = window.Supps && window.Supps.ready && window.Supps.ready() ? window.Supps.rowOf(x.id) : null;
    const sg = mi && mi[26] != null && mi[26] !== '' ? num(mi[26]) : null, salt = mi && mi[18] != null && mi[18] !== '' ? num(mi[18]) * 2.5 / 1000 : 0, fat = num(b.f), c = num(b.c), p = num(b.p);
    const packed = x.src === 7 || x.src === 8, nm = fold(x.name);
    if (fat >= 80) return judge({ kind: 'fat' });                                  // a pure fat, whatever it is called
    if (c >= 90 && p < 2 && /\b(sugar|jaggery|gur|honey|glucose|mishri|syrup)\b/.test(nm) && !/\b(free|substitute)\b/.test(nm)) return judge({ kind: 'sugar' });
    let proc = K ? K[1] : packed && !PLAIN_PACK.test(nm) ? 'C' : 'A', addFat = 0, addSugar = 0;
    const sugars = sg != null ? sg : null;
    if (kind === 'pickle') return { m: 'a', why: 'Salty and oily: a small spoon is fine' };
    if (kind === 'cereal') return { m: sugars != null && sugars >= 25 ? 'r' : 'a', why: sugars != null && sugars >= 25 ? 'Ultra-processed, a lot of added sugar' : 'Ultra-processed' };
    if (kind === 'fried' && /\b(roasted|grilled|baked|steamed|air fried)\b/.test(nm)) return judge({ proc: 'B', kcal: num(b.kcal), addFat: Math.max(0, fat - 6), addSugar: 0, salt, liquid });
    if (['bisc', 'cake', 'choc', 'icecream', 'sauce'].includes(kind)) { addSugar = sugars != null ? sugars : c * 0.4; addFat = kind === 'sauce' ? Math.max(0, fat - 3) : fat * 0.8; }
    else if (['chips', 'fast', 'noodles'].includes(kind)) addFat = fat * 0.8;
    else if (kind === 'meat' || kind === 'pcheese') addFat = fat * 0.4;
    else if (kind === 'sdrink') addSugar = sugars != null ? sugars : c;
    else if (kind === 'supp') addSugar = sugars != null ? Math.max(0, sugars - 4) : 0;
    else if (kind === 'bread') { addSugar = sugars != null ? sugars : 3; addFat = Math.max(0, fat - 1.5); }
    else if (kind === 'pb') { addSugar = sugars != null ? Math.max(0, sugars - 5) : 3; addFat = Math.max(0, fat - 50); }
    else if (kind === 'fried') addFat = Math.max(0, fat - 3);
    else if (kind === 'sweet') { addSugar = sugars != null ? sugars * 0.85 : c * 0.55; addFat = fat * 0.5; }
    else if (kind === 'pickle') addFat = fat;
    else if (kind === 'refined') addFat = Math.max(0, fat - 2);
    else if (kind === 'mdrink') addSugar = Math.max(0, (sugars != null ? sugars : c) - 1.6 * p - (/(juice|coconut|sugarcane)/.test(fold(x.name)) ? 99 : 0));
    else if (kind === 'whole') addFat = Math.max(0, fat - 6);
    else if (kind === 'dairy' || kind === 'natfat' || kind === 'soy') { /* its own fat, nothing added */ }
    else if (proc === 'C') { addSugar = sugars != null ? sugars : 0; addFat = num(b.kcal) > 300 ? fat * 0.6 : 0; }
    else addFat = Math.max(0, fat - 6);
    if (kind === 'fried' && fat < 8) proc = 'A';                                   // "potato fry" with a spoon of oil is home cooking
    return judge({ proc, kcal: num(b.kcal), addFat, addSugar, salt, liquid, kind });
  }
  // a food as the meal read gave it: { name, unit, per (kcal in 100 g), proc, add: { fat, sugar }, id }
  function ofItem(it) {
    const Fd = F(), K = kindOf(it.name), kind = K ? K[0] : '', liquid = it.unit === 'ml' || (liquidName(it.name) && /^(glass|cup|ml|serving)$/.test(it.unit || ''));
    const row = it.id && Fd && Fd.rowById ? Fd.rowById(it.id) : null;
    if (!it.proc) return row ? ofRow(row, Fd.dbFood(row).base, liquid) : null;
    const kcal = row ? num(Fd.dbFood(row).base.kcal) : num(it.per && it.per.kcal);
    if (num(it.per && it.per.f) >= 80) return judge({ kind: 'fat' });
    return judge({ proc: it.proc, kcal, addFat: it.add && it.add.fat, addSugar: it.add && it.add.sugar, salt: it.per && it.per.salt, liquid, kind: kind === 'fat' || kind === 'sugar' || kind === 'fried' || kind === 'refined' ? kind : '' });
  }
  // a line of a logged meal (or a food logged alone): null when there is nothing to judge it by
  function ofLine(x, e) {
    const Fd = F(), name = x.nm || x.name || (e && e.name) || '', g = num(x.g), liquid = x.u === 'ml' || (liquidName(name) && (!x.u || /^(glass|cup|ml|serving)$/.test(x.u)));
    if (x.pr) { const K = kindOf(name), kind = K ? K[0] : ''; return judge({ proc: x.pr, kcal: x.per ? num(x.per.k) : g > 0 ? num(x.kcal) * 100 / g : 0, addFat: x.ad ? x.ad[0] : 0, addSugar: x.ad ? x.ad[1] : 0, salt: x.hx ? x.hx[2] : 0, liquid, kind: kind === 'fat' || kind === 'sugar' || kind === 'fried' || kind === 'refined' ? kind : '' }); }
    const fid = x.fid || x.mfid, row = fid && Fd && Fd.rowById && !String(fid).includes(':') ? Fd.rowById(fid) : null;
    if (row) return ofRow(row, Fd.dbFood(row).base, liquid);
    const K = kindOf(name); if (!K && !(g > 0)) return null;
    const k100 = g > 0 ? num(x.kcal) * 100 / g : 0, f100 = g > 0 ? num(x.f) * 100 / g : 0, c100 = g > 0 ? num(x.c) * 100 / g : 0;
    return ofRow({ name, id: '', src: -1 }, { kcal: k100 || (K && K[1] === 'C' ? 300 : 150), p: g > 0 ? num(x.p) * 100 / g : 0, c: c100, f: f100 }, liquid);
  }
  // "Rice, 1 cup" and "2 idli" are rice and idli
  const bare = nm => { let s = String(nm || '').replace(/\s+/g, ' ').trim(); const c = s.indexOf(','); if (c > 0 && /^\s*(\d|½|¼|¾|half\b|one\b|two\b|an?\b)/i.test(s.slice(c + 1))) s = s.slice(0, c); return s.replace(/^[\d.½¼¾⅓⅔\/]+\s*(?:x\s+|(?:g|gm|gms|grams?|kg|ml|l|cups?|bowls?|katoris?|glass(?:es)?|plates?|pieces?|pcs|slices?|tbsp|tsp|scoops?)\b\s*(?:of\s+)?)?/i, '').trim() || s; };
  const linesOf = e => (Array.isArray(e.items) && e.items.length ? e.items.map(x => ({ x, e, name: x.nm || bare(x.name), kcal: num(x.kcal) })) : [{ x: e, e, name: bare(e.name), kcal: num(e.kcal) }]);
  const DOT = m => `<span class="hl-dot hl-${m.m}" role="img" aria-label="${LABEL[m.m]}: ${esc(m.why)}" title="${LABEL[m.m]}: ${esc(m.why)}"></span>`;
  const dotOf = it => { if (!on()) return ''; const m = ofItem(it); return m ? DOT(m) : '<span class="hl-dot hl-n" aria-hidden="true"></span>'; };
  // on the Food tab: one dot for each food of an entry (six at most)
  function dotsOf(e) {
    if (!on() || !e || e.src === 'left' || !(e.kcal > 0)) return '';
    const ms = linesOf(e).filter(l => l.kcal > 0).map(l => ofLine(l.x, e)).filter(Boolean); if (!ms.length) return '';
    return `<span class="hl-dots">${ms.slice(0, 6).map(DOT).join('')}</span>`;
  }

  // ---------------------------------------------------------------- a day, a week, and the foods to have less often
  function sumDay(t0) {
    const Cl = C(), d = Cl && Cl.dayOf ? Cl.dayOf(t0) : { food: [] }, o = { g: 0, a: 0, r: 0, n: 0, kcal: 0, list: [] };
    for (const e of d.food) { if (e.src === 'left' || !(e.kcal > 0)) continue; for (const l of linesOf(e)) { if (!(l.kcal > 0)) continue; o.kcal += l.kcal; const m = ofLine(l.x, e); if (!m) { o.n += l.kcal; continue; } o[m.m] += l.kcal; o.list.push({ name: l.name, kcal: l.kcal, m: m.m, why: m.why }); } }
    return o;
  }
  const pct = (a, b) => (b > 0 ? Math.round(100 * a / b) : 0);
  const barHtml = o => { const t = o.g + o.a + o.r; return t > 0 ? `<div class="hl-bar" role="img" aria-label="Healthy ${pct(o.g, t)}%, okay sometimes ${pct(o.a, t)}%, to limit ${pct(o.r, t)}%">${['g', 'a', 'r'].map(k => (o[k] > 0 ? `<i class="hl-${k}" style="width:${(100 * o[k] / t).toFixed(1)}%"></i>` : '')).join('')}</div><div class="hl-key xs"><span><i class="hl-dot hl-g"></i>Healthy ${pct(o.g, t)}%</span><span><i class="hl-dot hl-a"></i>Okay sometimes ${pct(o.a, t)}%</span><span><i class="hl-dot hl-r"></i>To limit ${pct(o.r, t)}%</span></div>` : ''; };
  const verdict = (o, when) => { const t = o.g + o.a + o.r; if (!(t > 0)) return ''; const r = o.r / t, g = o.g / t; return r >= 0.35 ? `More than a third of ${when} calories came from foods to limit.` : r >= 0.15 ? `Some of ${when} calories came from foods to limit.` : g >= 0.75 ? `Mostly healthy food ${when === "today's" ? 'today' : when === "this day's" ? 'this day' : 'this week'}.` : `A fair mix ${when === "today's" ? 'today' : when === "this day's" ? 'this day' : 'this week'}: mostly fine, with some to have less often.`; };
  const rowsHtml = (list, m) => { const by = new Map(); for (const x of list) if (x.m === m) { const k = fold(x.name), o = by.get(k) || { name: x.name, kcal: 0, n: 0, why: x.why }; o.kcal += x.kcal; o.n++; by.set(k, o); } return [...by.values()].sort((a, b) => b.kcal - a.kcal).slice(0, 8).map(x => `<div class="list-item"><span class="hl-dot hl-${m}" aria-hidden="true"></span><div class="grow" style="min-width:0"><div class="small" style="font-weight:600">${esc(x.name)}${x.n > 1 ? ` <span class="xs muted">× ${x.n}</span>` : ''}</div><div class="xs muted">${esc(x.why)}</div></div><div class="small">${n0(x.kcal)} kcal</div></div>`).join(''); };
  // what to have instead, by the kind of food
  const SWAPS = { sdrink: 'lime water, buttermilk or tender coconut', bisc: 'a fruit with a few nuts, or roasted chana', chips: 'roasted chana, peanuts or makhana', noodles: 'home-made poha, upma or vegetable noodles', cereal: 'oats or poha with milk and fruit', icecream: 'curd with fruit, or a fruit', choc: 'a few dates or nuts; a small piece of dark chocolate', cake: 'a fruit, or home-made banana pancakes', fast: 'a home roti wrap or sandwich with vegetables and paneer, egg or chicken', meat: 'fresh chicken, egg or fish', supp: 'a banana with nuts, boiled eggs or curd, unless your protein is short', pb: 'a peanut butter with only peanuts in it', sauce: 'home chutney or curd dip', soy: '', bread: 'chapati or whole wheat bread', sweet: 'a fruit or two dates; a smaller piece', fried: 'the steamed, roasted or shallow-fried kind (idli, sundal, dhokla, tikka)', pickle: 'a smaller spoon, or fresh chutney', refined: 'chapati or phulka in place of maida', mdrink: 'the same with half the sugar, then none', fat: '', sugar: 'a little less each week' };
  function avoidList() {
    const since = Date.now() - 30 * DAY, by = new Map();
    for (const e of D.food || []) { if (!(e.t >= since) || e.src === 'left' || !(e.kcal > 0)) continue; for (const l of linesOf(e)) { if (!(l.kcal > 0)) continue; const m = ofLine(l.x, e); if (!m || m.m === 'g') continue; const k = fold(l.name); if (k.length < 2) continue; const o = by.get(k) || { name: l.name, n: 0, kcal: 0, m: m.m, why: m.why }; o.n++; o.kcal += l.kcal; if (m.m === 'r') o.m = 'r'; by.set(k, o); } }
    return [...by.values()].filter(o => o.m === 'r' || (o.n >= 3 && !/^(supp|soy|natfat|dairy|whole)$/.test((kindOf(o.name) || [''])[0]))).sort((a, b) => (b.m === 'r') - (a.m === 'r') || b.kcal - a.kcal).slice(0, 12).map(o => { const K = kindOf(o.name); return Object.assign(o, { swap: (K && SWAPS[K[0]]) || (o.m === 'r' ? 'a smaller amount, less often' : '') }); });
  }
  let tab = 'day';
  function sheet() {
    const Cl = C(), t0 = Cl && Cl.day ? Cl.day() : new Date().setHours(0, 0, 0, 0), isToday = new Date(t0).toDateString() === new Date().toDateString(), when = isToday ? "today's" : "this day's";
    let body = '';
    if (tab === 'day') {
      const o = sumDay(t0), red = rowsHtml(o.list, 'r'), amb = rowsHtml(o.list, 'a'), grn = o.list.filter(x => x.m === 'g').length;
      body = o.kcal > 0 ? `${barHtml(o)}<p class="small mt8">${verdict(o, when)}</p>${red ? `<label class="lbl mt12">To limit</label>${red}` : ''}${amb ? `<label class="lbl mt12">Okay sometimes</label>${amb}` : ''}${grn ? `<p class="xs muted mt8">${grn} healthy food${grn === 1 ? '' : 's'} ${isToday ? 'today' : 'this day'}.</p>` : ''}${o.n > 0 ? `<p class="xs dim mt4">${n0(o.n)} kcal typed without a food to judge them by are left out.</p>` : ''}${overHtml(t0, true)}`
        : `<p class="small muted mt8">Nothing is logged for ${isToday ? 'today' : 'this day'} yet. Each food you log gets a mark here.</p>`;
    } else if (tab === 'week') {
      const ts = [t0]; for (let i = 0; i < 6; i++) ts.unshift(Cl && Cl.prevDay ? Cl.prevDay(ts[0]) : ts[0] - DAY);
      const sums = ts.map(sumDay), all = sums.reduce((a, o) => { a.g += o.g; a.a += o.a; a.r += o.r; a.kcal += o.kcal; a.list.push(...o.list); return a; }, { g: 0, a: 0, r: 0, kcal: 0, list: [] }), WD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const cols = sums.map((o, i) => { const t = o.g + o.a + o.r; return `<div class="hl-col" aria-label="${new Date(ts[i]).toDateString()}: ${t > 0 ? `healthy ${pct(o.g, t)}%, to limit ${pct(o.r, t)}%` : 'nothing logged'}"><div class="hl-stack">${t > 0 ? ['r', 'a', 'g'].map(k => (o[k] > 0 ? `<i class="hl-${k}" style="height:${(100 * o[k] / t).toFixed(1)}%"></i>` : '')).join('') : ''}</div><div class="xs ${i === 6 ? '' : 'dim'}">${WD[new Date(ts[i]).getDay()]}</div></div>`; }).join('');
      const red = rowsHtml(all.list, 'r');
      body = all.kcal > 0 ? `<div class="hl-week">${cols}</div>${barHtml(all)}<p class="small mt8">${verdict(all, "this week's")}</p>${red ? `<label class="lbl mt12">Most of the “to limit” calories</label>${red}` : '<p class="xs muted mt8">Nothing to limit stood out in these 7 days.</p>'}`
        : '<p class="small muted mt8">Nothing is logged in these 7 days yet.</p>';
    } else {
      const list = avoidList();
      body = `<p class="small muted mt8">Your own foods to have less often, from the last 30 days: the ones marked red, and amber ones you have often. Not a ban: less often, or the swap.</p>${list.length ? list.map(o => `<div class="list-item hl-av"><span class="hl-dot hl-${o.m}" aria-hidden="true"></span><div class="grow" style="min-width:0"><div class="small" style="font-weight:600">${esc(o.name)} <span class="xs muted">${o.n} time${o.n === 1 ? '' : 's'} · ${n0(o.kcal)} kcal</span></div><div class="xs muted">${esc(o.why)}</div>${o.swap ? `<div class="xs hl-swap">Instead: ${esc(o.swap)}</div>` : ''}</div></div>`).join('') : '<p class="small mt12">Nothing stands out in your last 30 days. 👍</p>'}`;
    }
    A.openSheet(`<h2>Healthy check</h2><div class="kc-meals" role="tablist">${[['day', isToday ? 'Today' : 'This day'], ['week', '7 days'], ['avoid', 'Avoid list']].map(([k, nm]) => `<button class="chip ${tab === k ? 'on' : ''}" role="tab" aria-selected="${tab === k}" data-act="hlTab" data-v="${k}">${nm}</button>`).join('')}</div>
      <div id="hlBody">${body}</div>
      <p class="xs dim mt12">Marks follow India's dietary guidelines (ICMR-NIN, 2024): how processed a food is, and how much sugar, fat and salt was added. A guide to choose by, not a verdict on a meal.</p>${srcRows('mark')}<button class="kc-lk kc-lkb" data-act="hlOff">Turn the marks off</button>
      <div class="row mt12"><button class="btn primary grow" data-act="closeSheet">Done</button></div>`, null, () => { });
    if (window.Supps && window.Supps.loadMicro && !window.Supps.ready()) window.Supps.loadMicro().then(() => { if ($('#hlBody')) sheet(); }, () => { });
  }
  ACT.hlOpen = () => { tab = 'day'; const Fd = F(); if (Fd && Fd.loadDb && !Fd.dbReady()) Fd.loadDb().then(() => { if ($('#hlBody')) sheet(); }, () => { }); sheet(); };
  ACT.hlTab = el => { tab = el.dataset.v; sheet(); };
  ACT.hlOff = () => { st().kcHealthy = false; S.save(true); A.closeSheet(); window.toast('Marks are off. Settings → Food turns them on again.'); if (A.top().name === 'calories') A.rerender(); };

  // ---------------------------------------------------------------- over the target: what the calories over come to as activity
  // Only on a day that is over, only as information. Net of what the body uses anyway (MET − 1), with the app's own values
  // (2024 Compendium of Physical Activities): running at about 9 km/h 9.0, brisk walking 4.8, cycling 6.8, badminton 5.5, football 7.0.
  const ACTS = [['running', 'run', 9.0, 9], ['walking', 'brisk walking', 4.8, 5.6], ['cycling', 'cycling', 6.8, 0], ['badminton', 'badminton', 5.5, 0], ['football', 'football', 7.0, 0], ['skipping', 'skipping', 8.3, 0]];
  const overOn = () => window.__calm !== false && st().kcOver !== false;
  function overOf(t0) {
    const Cl = C(), Fd = F(); if (!overOn() || !Cl || !Fd || !Fd.targets) return null;
    const tg = Fd.targets(t0), goal = tg && tg.kcal > 0 ? tg.kcal : st().kcGoal > 0 ? st().kcGoal : 0, d = Cl.dayOf(t0); if (!goal || !d) return null;
    if (tg && (tg.goal === 'gain' || tg.goal === 'bulk')) return null;                                // a target to reach is not a limit
    const over = Math.round(d.eaten - goal); if (over < 50) return null;
    const w = (Cl.weightKg && Cl.weightKg(t0)) || 0, kg = w > 0 ? w : 60;
    const list = ACTS.map(([id, nm, met, kmh]) => { const min = over / ((met - 1) * kg / 60); return { id, nm, min: Math.round(min / 5) * 5 || 5, km: kmh ? Math.round(min / 60 * kmh * 2) / 2 : 0 }; });
    return { over, kg, known: w > 0, list };
  }
  const minText = m => (m >= 90 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
  function overHtml(t0, full) {
    const o = overOf(t0); if (!o) return '';
    const r = o.list[0], rest = o.list.slice(1).map(a => `${minText(a.min)} of ${a.nm}`).join(' · ');
    return full ? `<div class="hl-over mt12"><div class="small"><b>${n0(o.over)} kcal over the target.</b> That is about what a ${r.km} km run uses${o.known ? '' : ' (for a body weight of 60 kg)'}.</div><div class="xs muted mt4">Or ${rest}.</div><div class="xs dim mt4">Only to show the size of it. A day over now and then is normal; nothing has to be worked off. <button class="kc-lk" data-act="hlOverOff">Hide this</button></div></div>`
      : `<button class="hl-overline xs" data-act="hlOpen" id="hlOver">${n0(o.over)} kcal over · about what a ${r.km} km run uses ›</button>`;
  }
  ACT.hlOverOff = () => { st().kcOver = false; S.save(true); sheet(); if (A.top().name === 'calories') A.rerender(); };

  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (window.__calm !== false && C() && C().on && C().on() ? `<div class="row" style="padding:6px 0"><div class="grow">Healthy marks<div class="xs dim">A green, amber or red mark on each food, a summary for the day and the week, and your Avoid list (India's dietary guidelines, ICMR-NIN 2024)</div></div><input type="checkbox" data-bind="optHealthy" ${st().kcHealthy !== false ? 'checked' : ''} style="width:22px;height:22px" aria-label="Healthy marks"></div>
    <div class="row" style="padding:6px 0"><div class="grow">Over my target: show it as activity<div class="xs dim">On a day over your calorie target, what the calories over come to as a run or a walk. Only as information</div></div><input type="checkbox" data-bind="optOver" ${st().kcOver !== false ? 'checked' : ''} style="width:22px;height:22px" aria-label="Over my target: show it as activity"></div>` : ''));
  document.addEventListener('change', e => { const t = e.target, b = t && t.dataset ? t.dataset.bind : ''; if (b === 'optHealthy') { st().kcHealthy = t.checked; S.save(true); window.toast(t.checked ? 'Healthy marks are on' : 'Healthy marks are off'); } else if (b === 'optOver') { st().kcOver = t.checked; S.save(true); window.toast(t.checked ? 'Shown on days over your target' : 'Not shown'); } });

  window.Healthy = { on, judge, ofItem, ofLine, ofRow, kindOf, dotOf, dotsOf, sumDay, avoidList, overOf, overHtml, open: () => ACT.hlOpen(), LABEL };
})();
