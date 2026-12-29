/* GymDay 1.58 · putting right what the speech service heard (heard.js), asked for on 16 Dec 2026: "make it much more accurate".
   The phone's speech service gives up to five guesses for each stretch of speech. Before anything is shown, GymDay now:
     1. takes the guess that makes the most sense here (most words GymDay knows, after the fixes below);
     2. puts right the slips speech services make with Indian food and gym words ("Italy" → idli, "pan ear" → paneer,
        "doll" → dal, "back squad" → back squat), from its own lists;
     3. turns a number heard as another word back into the number where a count belongs ("to rotis" → two rotis);
     4. takes a word from another guess where that one fits and the first does not;
     5. checks a word it doesn't know against the food list (or the exercise names) by how it sounds, and two short words
        together ("pan ear") as one;
   A word it changed can be tapped to see what was heard; a word it isn't sure of is underlined, with choices, as before.
   Only in food boxes, the exercise boxes and Ask; anywhere else (names, notes) nothing is changed on its own.
   Only for English: Hindi and Tamil stay as they were (toen.js turns them into English words). Nothing leaves the phone. */
(function () {
  'use strict';
  if (window.Heard) return;
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]s\b/g, 's').replace(/['’]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
  // how a word sounds, roughly (as speech.js has it): "doll" and "dal", "panear" and "paneer" come out the same
  const sound = w => { if (!w) return ''; const x = w.replace(/ph/g, 'f').replace(/qu/g, 'kw').replace(/ck/g, 'k').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/x/g, 'ks').replace(/v/g, 'w').replace(/([sktdbgpj])h/g, '$1'); return (x[0] + x.slice(1).replace(/[aeiouhy]/g, '')).replace(/(.)\1+/g, '$1'); };
  function dist(a, b, max) {
    const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1;
    let p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) { const c = [i]; let low = i; for (let j = 1; j <= m; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (c[j] < low) low = c[j]; } if (low > max) return max + 1; p = c; }
    return p[m];
  }
  // "heard | heard => meant" lines; a line starting with ! is a word people also say for itself ("card", "lunch"): it is put
  // right only in a food box (or an exercise box), not in Ask
  function list(s) {
    const m = new Map();
    for (let line of s.split('\n')) {
      line = line.trim(); if (!line || line.startsWith('//')) continue;
      const box = line.startsWith('!'); if (box) line = line.slice(1);
      const p = line.split('=>'); if (p.length !== 2) continue;
      const to = p[1].trim(); for (const k of p[0].split('|')) { const f = fold(k); if (f && f !== fold(to)) m.set(f, { to, box }); }
    }
    return m;
  }
  const FOOD = window.Fast.lazy(() => list(`
    italy | idly | idlee | idlie => idli
    italys | idlies | idlys | idols => idlis
    !idle => idli
    !idles => idlis
    kapi | kaapi | kappi => filter coffee
    butter milk | butter mill | butter mills | butter mil | better milk | butter meal => buttermilk
    dose a | doser | doza | dossa | dhosa | dosay => dosa
    dosas | dose as | dozas | dosers => dosas
    sambhar | sambaar | samber | sam bar | sombar => sambar
    !somber | !sombre | !samba => sambar
    rodi | rotti | roty | rotie | row tea => roti
    rodis | roties | rotties | rodies | roadies | row teas => rotis
    chapathi | chapatti | chappathi | chapathy | chappati | chapatthi => chapati
    chapathis | chapattis | chapathies | chappathis => chapatis
    parantha | pratha | paratta | parata => paratha
    paranthas | prathas => parathas
    porota | barotta | parota | porotta | barota => parotta
    panir | panner | pan ear | paner | panneer | pan eer | pa near | pnr => paneer
    daal | dhal | dahl | dol => dal
    doll => dal
    !dull => dal
    dal makhni | dal makhanni => dal makhani
    tur dal | tour dal | thur dal | tuar dal => toor dal
    mung | mong => moong
    masur => masoor
    you rad | udad | urud => urad
    cholay | chhole | cholle | choley | chholey => chole
    bature | bathure | bhatoore => bhature
    rajmah | raj ma | rajmaa | raj maa => rajma
    chaval | chawl | chaawal | chawel => chawal
    kurd | kard => curd
    !card => curd
    !card rice | cut rice => curd rice
    dhahi => dahi
    chhaas | chhachh | chach | chass | chhas => chaas
    !chess => chaas
    lassie | lasi | lussi | lassy => lassi
    chay => chai
    cup shy | cup chay => cup chai
    pova | pohaa => poha
    up ma | uppuma | uppma | oopma | uppama | upuma => upma
    pongel | pongul => pongal
    wada | vadai | vader | vadaa => vada
    wadas | vaders => vadas
    medu wada | medu vader => medu vada
    uthappam | uttappam | oothappam | utappam | uthapam | utthapam => uttapam
    apam | aapam => appam
    up am => appam
    idiappam | idiyapam | idiapam => idiyappam
    rassam | rasum | rassum => rasam
    biriyani | briyani | biriani | beriyani | birani | biryaani | bryani => biryani
    pulav | pulaav | pilau | pilaf | pullao => pulao
    kichdi | khichri | kichri | khichadi | kitchadi | kichadi => khichdi
    kitchen d => khichdi
    subzi | sabji | sabjee | subji | sabzee | subzee | sabzii => sabzi
    alu | allu | aaloo | aalu => aloo
    gobhi | goby | gobhee => gobi
    !bindi => bhindi
    bhendi | bhindee => bhindi
    bengan | baigan | baingun | bengun => baingan
    pala k | paalak => palak
    maithi | meti | methee => methi
    lowki | lokey | lauky | lowkey => lauki
    !kadi | karhi | kadhee => kadhi
    rayta | raitha | raytha => raita
    poriyel | poriyil => poriyal
    kutu | kottu => kootu
    aviyal | avail => avial
    keer | khir => kheer
    !kia => kheer
    paysam | payasm => payasam
    halva | halua => halwa
    lado | laddoo | ladu | laadoo => ladoo
    !basin => besan
    bessan | baysan => besan
    dokla | dhokala | dhoklaa => dhokla
    tepla | theplaa => thepla
    makana | makhanna => makhana
    jilebi | jalabi | jelabi | jallebi => jalebi
    gulab jamoon | gulab jaman => gulab jamun
    chila | chilaa => chilla
    raagi | raghi | reggie | ragee => ragi
    jawar | juwar | jowaar => jowar
    bajara | baajra => bajra
    rawa | raava => rava
    channa | chhana => chana
    gee | ghi => ghee
    g rice => ghee rice
    kathori | katauri | catori | katoree | kitori | kattori | cut ori => katori
    kathoris | katauris | catoris => katoris
    way protein | weigh protein | whay protein => whey protein
    oates => oats
    omlet | amlet | omlette => omelette
    !amulet => omelette
    burji | bhurjee | burjee => bhurji
    kheema | kima | keemaa => keema
    tika | teeka | tikkaa => tikka
    !nan => naan
    maggie | magi => maggi
    pao bhaji | pav baji | pao baji | pav bhaaji | paav bhaji => pav bhaji
    wada pav | vada pao | wada pao | vader pav => vada pav
    !bell puri => bhel puri
    paani puri => pani puri
    poddy | podee => podi
    !papa => papad
    pappad | pappadam => papad
    stu => stew
    korma => kurma
    jira | jeerah => jeera
    sabudana kichdi | sabudana kichri => sabudana khichdi
    mo mos | momo s => momos
    all monds => almonds
    gms | gm => g
    kgs => kg
    mls => ml
  `));
  const GYM = window.Fast.lazy(() => list(`
    dumbell | dumble | dumb bell | dum bell | dumbel => dumbbell
    dumbells | dumbles | dumb bells | dum bells | dumbels => dumbbells
    barbel | bar bell => barbell
    barbels | bar bells => barbells
    kettle bell => kettlebell
    kettle bells => kettlebells
    dead lift => deadlift
    dead lifts => deadlifts
    squad => squat
    squads => squats
    !lunches => lunges
    !lunch => lunge
    pull down => pulldown
    let pulldown | lap pulldown | let pull down | lap pull down => lat pulldown
    push down => pushdown
    bench pres => bench press
    leg pres => leg press
    in cline => incline
    calve raises | cafe raises | calf rises | calve rises => calf raises
    calve raise | cafe raise | calf rise => calf raise
    hip trust | hip thrusts => hip thrust
    face pole | face poll => face pull
    !shrubs => shrugs
    !crutches => crunches
    cable roll => cable row
    raps | wraps | rips | reaps | reppes => reps
    lateral rays | lateral raze => lateral raise
    chest fry => chest fly
    kgs => kg
  `));
  // a number heard as another word, where a count belongs; and "hall plate" for half a plate
  const NUM = { to: 'two', too: 'two', tu: 'two', for: 'four', fore: 'four', won: 'one', van: 'one', tree: 'three', free: 'three', sex: 'six', hall: 'half' };
  const UNIT = new Set('g gram grams kg kilo kilos ml litre litres liter cup cups glass glasses bowl bowls plate plates katori katoris piece pieces slice slices spoon spoons tablespoon tablespoons teaspoon teaspoons tbsp tsp scoop scoops serving servings packet packets handful handfuls big small medium large boiled fried full half'.split(' '));
  const LINK = new Set(['and', 'with', 'plus', 'also', 'then', 'or']);
  const isNum = w => /^\d+([.,]\d+)?$/.test(w) || /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|a|an)$/.test(w);

  // the words GymDay knows here: speech.js's lists (food: the food list, the staples, the foods you log; gym: exercise names)
  function knownFor(ctx) {
    const Sp = window.Speech; if (!Sp || !Sp.known) return null;
    if (ctx === 'ask') {
      const a = Sp.known('food'), b = Sp.known('gym'); if (!a && !b) return null;
      if (knownFor.ask && knownFor.ask.a === a && knownFor.ask.b === b) return knownFor.ask.m;
      const m = new Map(a || []); for (const [k, v] of (b || [])) m.set(k, Math.max(m.get(k) || 0, v));
      knownFor.ask = { a, b, m }; return m;
    }
    return Sp.known(ctx);
  }
  const COMMON = () => (window.Speech && window.Speech.COMMON) || new Set();
  const dictsFor = ctx => (ctx === 'food' ? [FOOD()] : ctx === 'gym' ? [GYM()] : ctx === 'ask' ? [FOOD(), GYM()] : []);
  const knownWord = (w, K) => !!w && (w.length < 3 || /\d/.test(w) || COMMON().has(w) || (K && K.has(w)) || (w.endsWith('s') && ((K && K.has(w.slice(0, -1))) || COMMON().has(w.slice(0, -1)))));
  const domainWord = (w, K) => !!K && !!w && w.length >= 3 && (K.has(w) || (w.endsWith('s') && K.has(w.slice(0, -1))));

  // a word of a guess: what is shown (t), its trailing comma or full stop (p), and what was heard if it was changed (t0)
  const toks = text => String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).map(x => { const m = /^(.*?)([.,!?;:]*)$/.exec(x); return { t: m[1] || x, p: m[2] || '' }; }).filter(x => x.t);
  // the lists' fixes over a guess: the longest phrase first (three words, two, one)
  function applyLists(ws, ctx) {
    const D = dictsFor(ctx), out = []; if (!D.length) return ws.slice();
    for (let i = 0; i < ws.length;) {
      let done = false;
      for (let n = Math.min(3, ws.length - i); n >= 1 && !done; n--) {
        const span = ws.slice(i, i + n); if (span.slice(0, -1).some(x => x.p)) continue;          // not across a comma
        const k = span.map(x => fold(x.t)).join(' ');
        for (const d of D) {
          const hit = d.get(k); if (!hit || (hit.box && ctx === 'ask')) continue;
          if (/^g\b/.test(k) && i && /^\d/.test(fold(ws[i - 1].t))) continue;          // "100 g rice" is grams of rice, never ghee rice
          out.push({ t: hit.to, p: span[n - 1].p, t0: span.map(x => x.t).join(' '), fixed: 'list' });
          i += n; done = true; break;
        }
      }
      if (!done) { out.push(Object.assign({}, ws[i])); i++; }
    }
    return out;
  }
  // a number heard as another word: at the start, or after a comma, "and" or "with", and before a food, a unit or a number
  function applyNumbers(ws, ctx, K) {
    if (ctx !== 'food' && ctx !== 'gym' && ctx !== 'ask') return ws;
    return ws.map((x, i) => {
      const w = fold(x.t), to = NUM[w]; if (!to || x.t0 != null) return x;
      const prev = i ? ws[i - 1] : null, next = ws[i + 1];
      const startish = !prev || /[,;.]$/.test(prev.p) || LINK.has(fold(prev.t)) || (ctx === 'ask' && /^(in|of|eat|ate|had|have)$/.test(fold(prev.t)));
      if (!startish || !next) return x;
      const nw = fold(next.t);
      const fits = w === 'hall' ? /^(plate|cup|bowl|glass|katori|kg|kilo|litre)s?$/.test(nw) : (domainWord(nw, K) || UNIT.has(nw) || /^\d/.test(nw));
      if (!fits || (w === 'sex' && ctx === 'gym' && nw === 'of')) return x;
      return Object.assign({}, x, { t: to, t0: x.t, fixed: 'number' });
    }).map((x, i, a) => {          // gym: "3 sex of 10" is three sets of ten
      if (ctx === 'gym' && fold(x.t) === 'sex' && a[i + 1] && fold(a[i + 1].t) === 'of') return Object.assign({}, x, { t: 'sets', t0: x.t, fixed: 'list' });
      // "g" heard on its own before a food (not after a number) is ghee
      if (ctx === 'food' && fold(x.t) === 'g' && x.t0 == null && !(i && /^\d/.test(fold(a[i - 1].t))) && a[i + 1] && domainWord(fold(a[i + 1].t), K)) return Object.assign({}, x, { t: 'ghee', t0: x.t, fixed: 'list' });
      return x;
    });
  }
  // a word (or two short words together) GymDay doesn't know, against the list by how it sounds: [word, weight] or null
  function bySound(w, K, strict) {
    if (!K || w.length < 3) return null;
    if (!K.byS) { K.byS = new Map(); for (const [k, n] of K) { if (k.length < 3) continue; const y = sound(k), l = K.byS.get(y); if (l) l.push([k, n]); else K.byS.set(y, [[k, n]]); } }
    const lim = w.length >= 8 ? 3 : w.length >= 5 ? 2 : 1;
    const c = (K.byS.get(sound(w)) || []).filter(x => x[0] !== w && dist(w, x[0], lim) <= lim).sort((a, b) => b[1] - a[1] || dist(w, a[0], lim) - dist(w, b[0], lim))[0];
    if (c) return c;
    if (strict) return null;
    const max = w.length >= 7 ? 2 : 1; let best = null, bd = max + 1;
    for (const [k, n] of K) { if (k[0] !== w[0] || Math.abs(k.length - w.length) > max) continue; const d = dist(w, k, max); if (d < bd || (d === bd && best && n > best[1])) { bd = d; best = [k, n]; } }
    return bd <= max ? best : null;
  }
  // ---- 1.63: whole food names by how they sound ------------------------------------------------------------------------------
  // GymDay's own listener gives one text and no other guesses, and it splits a food name it doesn't know into English words
  // ("pisa rat to" for pesarattu, "charlie batu ray" for chole bhature). So in a food box every run of one to four words between
  // amounts and "and" / "with" is also compared with the food names GymDay knows, as sounds: letters that sound alike count as
  // nearly the same (b and p, d and t, s and z, r and l), vowels count little, and a close name takes its place. Your own foods
  // come first, then the everyday Indian foods and their other names, then the rest of the food list. A run that already is a
  // food name is never changed, and a run of ordinary words needs a much closer match than one with a word GymDay doesn't know.
  const V163 = () => window.__v163 !== false;
  const VOW = new Set(['a', 'e', 'i', 'o', 'u']);
  function ps(t) {          // a name as sounds: ch, sh, ph as one sound each, the h of bh, dh, kh... dropped, doubled letters once
    const x = fold(t).replace(/oe\b/g, 'o').replace(/[^a-z]/g, '')          // (the silent e of joe, toe)
      .replace(/ph/g, 'f').replace(/sh/g, 'S').replace(/ch/g, 'C').replace(/zh/g, 'l').replace(/th/g, 't').replace(/([bdgjkpt])h/g, '$1')
      .replace(/ck/g, 'k').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/w/g, 'v')
      .replace(/y(?![aeiou])/g, 'i').replace(/ee|ea|ie|ey/g, 'i').replace(/oo|ou/g, 'u');
    return x.replace(/(.)\1+/g, '$1');
  }
  const NEAR = new Map();
  for (const [a, b, c] of [['b', 'p', 0.4], ['b', 'v', 0.3], ['p', 'f', 0.4], ['v', 'f', 0.4], ['b', 'f', 0.6], ['d', 't', 0.35], ['g', 'k', 0.4], ['s', 'z', 0.3],
    ['j', 'z', 0.3], ['s', 'S', 0.4], ['C', 'S', 0.4], ['C', 'j', 0.4], ['j', 'S', 0.6], ['s', 'C', 0.6], ['r', 'l', 0.5], ['r', 'd', 0.6], ['n', 'm', 0.5],
    ['k', 'C', 0.7], ['y', 'i', 0.3], ['v', 'u', 0.5], ['l', 'n', 0.7], ['t', 'C', 0.7]]) { NEAR.set(a + b, c); NEAR.set(b + a, c); }
  const subC = (a, b) => (a === b ? 0 : VOW.has(a) && VOW.has(b) ? (/^(ei|ie|ou|uo)$/.test(a + b) ? 0.2 : 0.3) : NEAR.get(a + b) || 1);
  const indelC = c => (VOW.has(c) ? 0.4 : c === 'h' ? 0.3 : c === 'r' || c === 'y' ? 0.5 : c === 'n' ? 0.6 : 0.8);
  function pdist(a, b, cap) {          // the weighted edit distance of two sound strings, given up once past cap
    const n = a.length, m = b.length; let p = new Float64Array(m + 1);
    for (let j = 1; j <= m; j++) p[j] = p[j - 1] + indelC(b[j - 1]);
    for (let i = 1; i <= n; i++) {
      const c = new Float64Array(m + 1), da = indelC(a[i - 1]); c[0] = p[0] + da; let low = c[0];
      for (let j = 1; j <= m; j++) { const v = Math.min(p[j] + da, c[j - 1] + indelC(b[j - 1]), p[j - 1] + subC(a[i - 1], b[j - 1])); c[j] = v; if (v < low) low = v; }
      if (low > cap) return cap + 1;
      p = c;
    }
    return p[m];
  }
  let PH = null;
  function phrases() {          // the food names to compare with: { list: [{ name, s, n }], by: Map(length -> list), has: Set(name) }
    const F = window.Food, DB = F && F.dbRaw ? F.dbRaw() : null, St = window.Staples, FN = window.FOOD_NAMES, data = window.Store && window.Store.data;
    const sig = (DB ? DB.list.length : 0) + ':' + (St && St.LIST ? St.LIST.length : 0) + ':' + (data && data.food ? data.food.length : 0) + ':' + (data && data.myFoods ? data.myFoods.length : 0);
    if (PH && PH.sig === sig) return PH;
    const m = new Map(), alt = new Set(), add = (name, n, br) => {
      const f = fold(String(name || '').replace(/\([^)]*\)?/g, ' ').split(',')[0]).replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!f || f.length < 3 || f.length > 26 || f.split(' ').length > 3) return;
      if (br) { if (!m.has(f)) { m.set(f, n); alt.add(f); } return; }          // (a bracket name: only where no list has it as a name)
      alt.delete(f);
      if (!(m.get(f) >= n)) m.set(f, n);
    };
    // (1.63 Opus: the other name in a food list name's brackets is a name too: "Moong bean dosa (Pesarattu)" gives pesarattu; not a
    //  description: nothing with a number or a word like with, about, plate or fried)
    const BR = /\d|\b(with|and|or|about|like|per|plate|plates|serving|servings|cup|cups|katori|bowl|bowls|piece|pieces|slice|slices|raw|cooked|boiled|fried|baked|roasted|dry|whole|without|homemade|home|made|style|type|plain|large|small|medium|sweetened|unsweetened|salted|unsalted|fresh|frozen|canned|ready|instant|mix|powder|brand|eaten|out|thick|thin|wet|spicy|mild|hot|cold|keto|toppings|africa|america|europe|asia)\b/;
    if (DB) for (const x of DB.list) if (x.src !== 8) {
      add(x.name, 1);
      const br = /^[gif]/.test(String(x.id || '')) && /\(([^)]{3,40})\)/.exec(String(x.name || ''));          // (GymDay's own, IFCT and INDB names)
      if (br) for (const a of br[1].split(/[,;/]/)) { const f = fold(a).replace(/\s+/g, ' ').trim(); if (f && !BR.test(f)) add(f, 1, true); }
    }
    for (const v of FOOD().values()) add(v.to, 3);
    if (FN && FN.dishes) for (const k in FN.dishes) { add(k, 3); for (const a of FN.dishes[k] || []) add(a, 2); }
    if (St && St.LIST) for (const r of St.LIST) { add(r[1], 4); for (const a of r[4] || []) add(a, 4); }
    if (data) { for (const e of (data.food || []).slice(-300)) if (e && e.src !== 'left') add(e.name, 6); for (const e of data.myFoods || []) add(e && e.name, 6); }
    const list = [...m.entries()].map(([name, n]) => ({ name, s: ps(name), n, x: alt.has(name) ? 0.02 : 0 })).filter(e => e.s.length >= 3);          // x: a bracket name's small handicap
    const by = new Map(); for (const e of list) { const k = e.s.length; if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    PH = { sig, list, by, has: new Set(list.map(e => e.name)) };
    return PH;
  }
  // the closest food name to a run of words (as sounds) under thr: { e, sc } or null
  function nearName(text, thr) {
    const P = phrases(); if (!P) return null;
    const s = ps(text), L = s.length; if (L < 3) return null;
    const cap = thr * (L + 3); let best = null;
    for (let len = Math.max(3, Math.floor(L * 0.6)); len <= Math.ceil(L * 1.45); len++) {
      // (1.63 Opus, for speed, the same answer: a name can only win if its distance is under what would beat the best so far;
      //  every letter one string has more than the other costs at least 0.3)
      const mx = Math.max(L, len), lim = Math.min(cap, (Math.min(thr, best ? best.sc : thr) + 0.024) * mx);
      if (Math.abs(L - len) * 0.3 > lim) continue;
      for (const e of P.by.get(len) || []) {
        const c = best ? Math.min(cap, (Math.min(thr, best.sc) + 0.024) * mx) : lim;
        const d = pdist(s, e.s, c); if (d > c) continue;
        const sc = d / Math.max(L, e.s.length) - Math.min(e.n, 6) * 0.004 + e.x;
        if (!best || sc < best.sc) best = { e, sc };
      }
    }
    return best && best.sc <= thr ? best : null;
  }
  const MIS_AND = new Set(['in', 'an', 'end', 'n', 'un', 'ant', 'en', 'on']);
  const NUMW = /^(thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|dozen)$/;
  const STOPW = new Set(['of', 'i', 'had', 'ate', 'have', 'some', 'my', 'the', 'for', 'is', 'was', 'today', 'just', 'also', 'like']);
  function phraseFix(ws, K) {
    const P = phrases(); if (!P || !ws.length) return ws;
    const fw = ws.map(x => fold(x.t));
    // (1.63 Opus: a word the older fixer guessed by sound is also tried as it was heard: "pisa rat to" for pesarattu, where the older
    //  fixer had made it "paisa raita"; and such a guess, even a food word, holds its place less strongly than a word heard as itself)
    const guessed = x => x.t0 != null && (x.fixed === 'sound' || x.fixed === 'guess');
    const hw = ws.map(x => fold(guessed(x) ? x.t0 : x.t));
    const sep = i => { const w = fw[i]; return !w || isNum(w) || NUMW.test(w) || /\d/.test(w) || UNIT.has(w) || LINK.has(w) || STOPW.has(w) || (MIS_AND.has(w) && i > 0); };
    const isName = t => P.has.has(t) || (/s$/.test(t) && (P.has.has(t.replace(/es$/, '')) || P.has.has(t.replace(/s$/, ''))));          // "dry fruits" is "dry fruit"'s own plural
    const cands = [];
    for (let i = 0; i < ws.length; i++) {
      if (sep(i)) continue;
      for (let j = i; j < Math.min(ws.length, i + 4); j++) {
        if (j > i && sep(j)) break;
        const words = fw.slice(i, j + 1), text = words.join(' '), comma = ws.slice(i, j).some(x => x.p);
        if (isName(text) && !comma) {
          const weak = j === i && guessed(ws[i]);
          cands.push({ i, j, to: null, sc: j > i ? -1 : weak ? 0.08 : 0.02 });
          if (!weak) continue;
          const hc = COMMON().has(hw[i]), h1 = nearName(hw[i], Math.min(knownWord(hw[i], K) ? 0.16 : 0.3, hc ? 0.12 : 1));
          if (h1 && h1.e.name !== text && !(hc && h1.e.n < 2)) cands.push({ i, j, to: h1.e.name, sc: h1.sc });
          continue;
        }          // (one known word can still be part of a name heard a little wrong: "kuthi paratha")
        // a food word heard as itself is never swapped for another food: a run of only such words stays, and a longer run may
        // only become a name that keeps each of them (or one that sounds the same: "kothu paratha" is "kothu parotta")
        const prot = words.filter((w, k) => ws[i + k].t0 == null && domainWord(w, K));
        if (prot.length === words.length) continue;
        const allKnown = words.every((w, k) => ws[i + k].t0 != null || knownWord(w, K)), thr = allKnown ? 0.16 : 0.3;
        // everyday English ("thank you", "feel free") becomes a food only when it sounds very close to one people eat often
        // (so such a run is only looked for under 0.12: the same answer, found sooner)
        const common = words.every((w, k) => ws[i + k].t0 == null && COMMON().has(w));
        let hit = nearName(text, common ? Math.min(thr, 0.12) : thr);
        if (hit && common && hit.e.n < 2) hit = null;
        const hws = hw.slice(i, j + 1), htext = hws.join(' ');
        if (htext !== text) {
          const hc = hws.every(w => COMMON().has(w)), h2 = nearName(htext, Math.min(hws.every(w => knownWord(w, K)) ? 0.16 : 0.3, hc ? 0.12 : 1));
          if (h2 && !(hc && h2.e.n < 2) && (!hit || h2.sc < hit.sc)) hit = h2;
        }
        if (!hit) continue;
        if (prot.length) { const toks = hit.e.name.split(' ').map(ps); if (!prot.every(w => { const a = ps(w); return toks.some(t => pdist(a, t, 9) <= 0.25 * Math.max(a.length, t.length) || (a.length >= 2 && t.startsWith(a))); })) continue; }          // ("joe wahroti" is "jowar roti")
        cands.push({ i, j, to: hit.e.name, sc: hit.sc + (comma ? 0.03 : 0) - (j - i) * 0.015 });          // a longer run that fits as well wins
      }
    }
    cands.sort((a, b) => a.sc - b.sc || (b.j - b.i) - (a.j - a.i));
    const used = new Array(ws.length).fill(false), pick = [];
    for (const c of cands) {
      let free = true; for (let k = c.i; k <= c.j; k++) if (used[k]) free = false;
      if (!free) continue;
      for (let k = c.i; k <= c.j; k++) used[k] = true;
      if (c.to && c.to !== fw.slice(c.i, c.j + 1).join(' ')) pick.push(c);
    }
    if (!pick.length) return ws;
    pick.sort((a, b) => a.i - b.i);
    const out = []; let k = 0;
    for (const c of pick) {
      while (k < c.i) out.push(ws[k++]);
      const span = ws.slice(c.i, c.j + 1);
      out.push({ t: c.to, p: span[span.length - 1].p, t0: span.map(x => (x.t0 != null ? x.t0 : x.t) + (x === span[span.length - 1] ? '' : x.p)).join(' '), fixed: 'sound' });
      k = c.j + 1;
    }
    while (k < ws.length) out.push(ws[k++]);
    return out;
  }
  // "in", "an", "end" heard between two foods is "and" ("idli in sambar"); "do" heard for two before a food at the start
  function andFix(ws, K) {
    const food = x => !!x && (x.fixed === 'sound' || domainWord(fold(x.t), K) || /^\d/.test(fold(x.t)));
    return ws.map((x, i) => {
      const w = fold(x.t);
      if (x.t0 == null && MIS_AND.has(w) && i > 0 && !ws[i - 1].p && ws[i - 1].t0 != null && food(ws[i - 1]) && food(ws[i + 1])) return Object.assign({}, x, { t: 'and', t0: x.t, fixed: 'list' });          // (only after a word put right: "pasta in white sauce" stays)
      if (x.t0 == null && w === 'do' && i === 0 && ws[1] && food(ws[1])) return Object.assign({}, x, { t: 'two', t0: x.t, fixed: 'number' });
      return x;
    });
  }
  // word-by-word alignment of two guesses (the edit steps between them): pairs [i in a, j in b] that stand for each other
  function align(a, b) {
    const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    const pairs = []; let i = n, j = m;
    while (i > 0 && j > 0) {
      if (D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { pairs.push([i - 1, j - 1]); i--; j--; }
      else if (D[i][j] === D[i - 1][j] + 1) i--; else j--;
    }
    return pairs.reverse();
  }
  // how well a guess fits here: the share of its words GymDay knows, a little less for each place down the list
  function fitOf(ws, K, i, conf) {
    const f = ws.map(x => fold(x.t)).join(' ').split(' ').filter(Boolean); if (!f.length) return -1;          // ("curd rice" put right counts as two words)
    const known = f.filter(w => knownWord(w, K)).length / f.length, dom = f.filter(w => domainWord(w, K)).length;
    return known + Math.min(dom, 3) * 0.02 - i * 0.05 + (conf && conf[i] > 0 ? conf[i] * 0.1 : 0);
  }
  /* list: the guesses for one stretch of speech; ctx: food | gym | ask | general; lang: en-IN, hi-IN, ta-IN.
     Gives { words: [{ t, p?, t0?, fixed?, opts? }], text, bi }. */
  function fix(list, ctx, lang, conf) {
    const L = (Array.isArray(list) ? list : [list]).map(s => String(s || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (!L.length) return { words: [], text: '', bi: 0 };
    const en = !lang || /^en/i.test(lang), K = en ? knownFor(ctx) : null, sure = en && ctx !== 'general' && !!K;
    const raw = L.map(toks), fixed = raw.map(ws => (sure ? applyNumbers(applyLists(ws, ctx), ctx, K) : ws));
    let bi = 0, bs = -Infinity;
    if (sure && ctx !== 'ask') fixed.forEach((ws, i) => { const s = fitOf(ws, K, i, conf); if (s > bs + 1e-9) { bs = s; bi = i; } });          // (a question, and other boxes: the phone's first guess, as before)
    let ws = fixed[bi].map(x => Object.assign({}, x));
    if (sure && ctx !== 'ask') {          // (a question is everyday English: only the lists and numbers above)
      // 4. a word from another guess: where this one's word is unknown and the other's is a food (or exercise) word
      const fa = ws.map(x => fold(x.t));
      const votes = ws.map(() => new Map());
      fixed.forEach((o, oi) => { if (oi === bi) return; const fo = o.map(x => fold(x.t)); for (const [i, j] of align(fa, fo)) { const a = fa[i], b = fo[j]; if (a === b || !b) continue; if (!knownWord(a, K) && domainWord(b, K)) votes[i].set(b, (votes[i].get(b) || 0) + 1); } });
      ws = ws.map((x, i) => { if (x.t0 != null || !votes[i].size) return x; const [b] = [...votes[i].entries()].sort((p, q) => q[1] - p[1])[0]; return Object.assign({}, x, { t: b, t0: x.t, fixed: 'guess' }); });
      // 5. two short words heard for one ("pan ear" → paneer), then one word by how it sounds
      const out = [];
      for (let i = 0; i < ws.length; i++) {
        const x = ws[i], w = fold(x.t), y = ws[i + 1];
        if (ctx !== 'ask' && x.t0 == null && y && y.t0 == null && !x.p) {
          const v = fold(y.t), m = w + v;
          if (w.length >= 2 && v.length >= 2 && !/\d/.test(m) && (!knownWord(w, K) || !knownWord(v, K)) && !LINK.has(w) && !LINK.has(v)) {
            const hit = K.has(m) ? [m, K.get(m)] : bySound(m, K, true);
            if (hit && hit[1] >= 3 && dist(m, hit[0], 2) <= 2) { out.push({ t: hit[0], p: y.p, t0: x.t + ' ' + y.t, fixed: 'sound' }); i++; continue; }
          }
        }
        if (ctx !== 'ask' && x.t0 == null && w.length >= 3 && !knownWord(w, K)) {          // (a question is everyday English: no guessing by sound there)
          const hit = bySound(w, K, true);
          if (hit && hit[1] >= 3) { out.push(Object.assign({}, x, { t: hit[0], t0: x.t, fixed: 'sound' })); continue; }
        }
        out.push(x);
      }
      ws = out;
      if (ctx === 'food' && V163() && window.__vxPhrase !== false) ws = andFix(applyNumbers(phraseFix(ws, K), ctx, K), K);          // 1.63: whole food names by sound (__vxPhrase: tests)
    }
    // what is still unsure: other choices under it (another guess's word there, or the closest known word)
    if (K) {
      const fa = ws.map(x => fold(x.t));
      ws.forEach((x, i) => {
        const w = fa[i]; if (!w) return;
        if (x.t0 != null) { x.opts = [x.t0]; return; }          // a changed word offers what was heard
        if (knownWord(w, K)) return;
        const opts = [];
        fixed.forEach((o, oi) => { if (oi === bi) return; const fo = o.map(z => fold(z.t)); for (const [ii, j] of align(fa, fo)) if (ii === i && fo[j] && fo[j] !== w && knownWord(fo[j], K) && fo[j].length >= 3 && !opts.includes(o[j].t)) opts.push(o[j].t); });
        const near = bySound(w, K, false); if (near && !opts.some(o => fold(o) === near[0])) opts.push(near[0]);
        if (opts.length) x.opts = opts.slice(0, 3);
      });
    }
    const words = ws.map(x => { const o = { t: x.t + (x.p || '') }; if (x.t0 != null) { o.t0 = x.t0 + (x.p || ''); o.fixed = x.fixed; } if (x.opts) o.opts = x.opts.map(s => s + (x.p || '')); return o; });
    return { words, text: words.map(x => x.t).join(' '), bi };
  }
  // the stretches of speech one after another: in a food box a pause is a new food, so a comma goes between them
  function join(parts, ctx) {
    const out = [];
    parts.forEach((ws, k) => {
      if (!ws.length) return;
      if (out.length && ctx === 'food') { const last = out[out.length - 1]; if (!/[,.;:!?]$/.test(last.t) && !LINK.has(fold(last.t))) { last.t += ','; if (last.t0 != null) last.t0 += ','; } }
      ws.forEach(x => out.push(Object.assign({}, x)));
    });
    return out;
  }
  window.Heard = { fix, join, fold, sound, get FOOD() { return FOOD(); }, get GYM() { return GYM(); }, _align: align, _ps: ps, _pdist: pdist, _near: (t, thr) => nearName(t, thr == null ? 0.3 : thr), _phrases: () => phrases() };
})();
