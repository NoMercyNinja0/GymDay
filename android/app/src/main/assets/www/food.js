/* GymDay – the food diary (v1.8).
   About 21,000 foods from open food tables (USDA, the Indian Nutrient Databank, the UK's McCance and Widdowson's,
   Australia's AUSNUT 2023, the FAO's West African table and, from v1.19, ICMR-NIN's IFCT 2017), plus about 580 versions of everyday foods made different ways
   (v1.8.1: rice by variety, rotis by flour, dals by pulse, milk by fat, fish by Indian name, regional biryanis and curries,
   millets), each worked out from those tables with a note saying how,
   each with calories, protein, carbs, fat and fibre and its own ways of measuring it: katori, cup, piece, slice, bowl,
   grams, ounces and more. Food goes into the day's meals; a meal can be repeated or copied, foods can be kept as
   favourites, My foods and My recipes; a packet's barcode is looked up in Open Food Facts; and protein powder,
   creatine and other supplements are pinned at the top so one tap logs a serving.
   Daily targets come from a goal (lose a little, keep, gain) and the everyday-burn estimate, with safe limits, or are typed. */
(function () {
  const A = window.App, S = window.Store, D = S.data, C = window.Calories;
  if (!A || !C) return;
  const { $, esc, ACT } = A;
  const toast = m => window.toast(m);
  const undoToast = (m, undo) => (window.Motion && window.Motion.undoToast ? window.Motion.undoToast(m, undo) : toast(m));
  const st = () => D.settings;
  const DAY = 86400000;
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : 0; };
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const r1 = v => Math.round((v || 0) * 10) / 10;
  const g1 = v => (v >= 10 ? String(Math.round(v)) : String(r1(v)));
  const FR = [[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [0.333, '⅓'], [0.667, '⅔']]; if (window.Amount172) FR.push([0.125, '⅛']);          // 1.72: minus goes down to ⅛
  // 1.5 → "1½", 0.25 → "¼", 2 → "2", 2.4 → "2.4"
  function fmtQ(q) {
    q = Math.round(q * 1000) / 1000; const w = Math.floor(q), fr = q - w;
    if (fr < 0.01) return String(w);
    const m = FR.find(f => Math.abs(f[0] - fr) < 0.01); if (m) return (w || '') + m[1];
    return String(Math.round(q * 100) / 100);
  }
  for (const k of ['food', 'myFoods', 'recipes', 'supps']) if (!Array.isArray(D[k])) D[k] = [];
  const NUT = ['kcal', 'p', 'c', 'f', 'fib', 'cr'];
  const zero = () => ({ kcal: 0, p: 0, c: 0, f: 0, fib: 0, cr: 0 });
  const times = (b, k) => { const o = {}; for (const n of NUT) o[n] = (b[n] || 0) * k; return o; };
  // 1.35.2 (build 59): adding food, more accurate and easier. The search puts the everyday food a word means first (as Type it
  // and the photo reader count it), an amount can be typed with the food ("2 roti", "100 g paneer"), a food starts at an amount
  // people eat (a teaspoon of sugar, 10 almonds, 100 g of chicken, not a cup), and the amount screen's quick amounts fit the
  // measure (rotis 1-4, grams 50-250). window.__calm === false keeps the old ways for the tests of older versions.
  const NW = () => window.__calm !== false;
  const V163 = () => window.__v163 !== false;          // 1.63: the AI's sugar, saturated fat and salt count; one food, many names; and so on

  // =====================================================================================================
  // Meals
  // =====================================================================================================
  const MEALS = [['b', 'Breakfast', 8], ['ms', 'Morning snack', 11], ['l', 'Lunch', 13], ['es', 'Evening snack', 17], ['d', 'Dinner', 20]];
  const MEAL_NAME = {}; MEALS.forEach(m => { MEAL_NAME[m[0]] = m[1]; });
  function mealAt(t) { const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(); return m < 240 ? 'd' : m < 630 ? 'b' : m < 720 ? 'ms' : m < 930 ? 'l' : m < 1140 ? 'es' : 'd'; }
  const mealOf = f => (MEAL_NAME[f.meal] ? f.meal : mealAt(f.t));
  const day0 = () => (C.day ? C.day() : (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })());
  const isToday = t0 => { const d = new Date(); d.setHours(0, 0, 0, 0); return t0 === d.getTime(); };
  // the moment an entry gets: now for today, otherwise the meal's usual time on the day being looked at
  function stampMeal(meal, t0) {
    if (t0 == null && C.whenT) { const w = C.whenT(); if (w) return w; }          // 1.51: the time chosen on the add sheet
    t0 = t0 == null ? day0() : t0;
    if (C.lateNight && C.lateNight(t0)) return C.lateStamp();          // 1.42: after midnight, last night's
    if (isToday(t0) && (mealAt(Date.now()) === meal || !meal)) return Date.now();
    const m = MEALS.find(x => x[0] === meal) || MEALS[2], d = new Date(t0); d.setHours(m[2], 0, 0, 0);
    return isToday(t0) && d.getTime() > Date.now() ? Date.now() : d.getTime();
  }
  const mealNow = () => (isToday(day0()) || (C.lateNight && C.lateNight(day0())) ? mealAt(Date.now()) : 'l');
  // 1.51: is an entry's time the time it was eaten? A chosen time ends in 1 ms. An older one counts when it was logged in (or within
  // an hour of) its own meal's hours; a time set by the app (the meal's usual hour, 23:59 after midnight) does not.
  const BAND = { b: [240, 630], ms: [630, 720], l: [720, 930], es: [930, 1140], d: [1140, 1680] };
  function timeKnown(e) {
    if (e.rt && window.__v155 !== false) return true;          // 1.55: eaten after midnight, at its real time
    const d = new Date(e.t), ms = d.getMilliseconds(), m = d.getHours() * 60 + d.getMinutes();
    if (ms === 1) return true;
    if ((d.getHours() === 23 && d.getMinutes() === 59) || (!d.getSeconds() && !ms)) return false;
    const b = BAND[e.meal]; if (!b) return true;
    const mm = m < 240 ? m + 1440 : m; return mm >= b[0] - 60 && mm < b[1] + 60;
  }
  const TON = () => NW() && window.__typeAdd !== false;
  function timeText(e) {
    const d = new Date(e.t);
    if (e.rt && window.__v155 !== false) return A.fmtClock(e.rt, 12) + ', after midnight';          // 1.55
    if (timeKnown(e)) return A.fmtClock(e.t, 12);
    if (d.getHours() === 23 && d.getMinutes() === 59) return 'late night';
    if (!d.getSeconds() && !d.getMilliseconds()) return 'about ' + A.fmtClock(e.t, 12);
    return 'added ' + A.fmtClock(e.t, 12);
  }
  // 1.39 (64): a food going to another day says so: "yesterday's lunch", "lunch on Wed 25" (today's is just "lunch")
  function mealOn(meal, t) {
    const nm = (MEAL_NAME[meal] || 'Lunch').toLowerCase(), d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0);
    const t0 = new Date(); t0.setHours(0, 0, 0, 0); const y = new Date(t0.getTime() - 1); y.setHours(0, 0, 0, 0);
    if (d.getTime() === t0.getTime()) return nm;
    if (d.getTime() === y.getTime()) return `yesterday's ${nm}`;
    return `${nm} on\u00a0${d.toLocaleDateString('en-GB', { weekday: 'short' })}\u00a0${d.getDate()}`;      // "on Thu 26" stays together
  }
  const redraw = () => { const t = A.top().name; if (t === 'calories' || t === 'days' || t === 'settings' || t === 'setPage') A.rerender(); };

  // =====================================================================================================
  // The food list: foods.js (about 2 MB) is loaded the first time it is needed
  // =====================================================================================================
  let DB = null, dbWait = null;
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
  // 1.71.2: made in short pieces, a few thousandths of a second each, so that a menu that is opening or a finger that is moving never waits for it. (In
  // one go it stopped everything for a third of a second on a slower phone, just when Add food was opened for the first time.)
  function* prepSteps(raw) {
    const list = [], byId = new Map(), rows = raw.f; let n = 0;
    for (const r of rows) { const x = { id: r[0], name: r[1], cu: r[2], kcal: r[3], p: r[4], c: r[5], f: r[6], fib: r[7], ps: r[8], src: r[9], gr: r[10], pop: r[11] === 1, note: r[12] || '', cr: r[13] || 0, key: ' ' + fold(r[1]) }; list.push(x); byId.set(x.id, x); if (++n % 120 === 0) yield; }
    // 1.39 (64): a packet named only like a plain food ("Coffee": 375 kcal in 100 g, "Curd", "Peanut butter") or only by a big maker
    // ("Amul", "Britannia": 10 or more of their packs have proper names) says nothing about what is in it, so a search and the
    // Packaged list leave it out; its barcode still finds it
    const plain = new Set(), first = new Map();
    for (const x of list) { if (x.src === 8) { const w = x.key.trim().split(' ')[0]; first.set(w, (first.get(w) || 0) + 1); } else if (x.src !== 7) { const nm = String(x.name); plain.add(fold(nm.split(/[,(]/)[0])); const pa = /\(([^)]+)\)/.exec(nm); if (pa) plain.add(fold(pa[1])); } if (++n % 120 === 0) yield; }      // "Curd (dahi) …": dahi too
    for (const x of list) { if (++n % 400 === 0) yield; if (x.src !== 8) continue; const k = x.key.trim(); if (plain.has(k) || (!k.includes(' ') && (first.get(k) || 0) > 10)) x.vague = true; }
    // 1.79 (43): what was taken out of the list (a label typed for one portion, a recipe whose oil was counted whole) stays known to the log, but no search and no scan finds it
    for (const r of raw.old || []) byId.set(r[0], { id: r[0], name: r[1], cu: r[2], kcal: r[3], p: r[4], c: r[5], f: r[6], fib: r[7], ps: r[8], src: r[9], gr: r[10], pop: false, note: r[12] || '', cr: r[13] || 0, key: ' ' + fold(r[1]), old: true });
    raw.f = null; raw.old = null;          // 1.78 (33): the list as it was read is not needed any more: 3 to 4 MB of the phone's memory back
    return { list, byId, cu: raw.cu || [], gr: raw.gr || [], srcs: raw.src || [], bc: raw.bc || {}, out: raw.out || null };
  }
  const prep = raw => { const g = prepSteps(raw); let r; do r = g.next(); while (!r.done); return r.value; };
  const prepSoft = raw => new Promise((res, rej) => {
    if (typeof MessageChannel !== 'function') { try { res(prep(raw)); } catch (e) { rej(e); } return; }
    const g = prepSteps(raw), ch = new MessageChannel();
    ch.port1.onmessage = () => { try { const t = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t < 3); if (r.done) { ch.port1.close(); res(r.value); } else ch.port2.postMessage(0); } catch (e) { ch.port1.close(); rej(e); } };
    ch.port2.postMessage(0);
  });
  function loadDb() {
    if (DB) return Promise.resolve(DB);
    if (dbWait) return dbWait;
    if (window.FOODDB) { DB = prep(window.FOODDB); injectDrinks(); return Promise.resolve(DB); }
    dbWait = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'foods.js'; s.async = true;
      s.onload = () => { prepSoft(window.FOODDB).then(d => { DB = d; injectDrinks(); res(DB); }).catch(e => { dbWait = null; rej(e); }); };
      s.onerror = () => { dbWait = null; s.remove(); rej(new Error("The food list couldn't be opened")); };
      document.head.appendChild(s);
    });
    return dbWait;
  }
  // 1.71.2: read ahead while nothing else is going on (on the Food tab, and a little after GymDay was opened), for someone who counts food
  let warmT = 0;
  function warm(ms) { if (DB || dbWait || warmT) return; warmT = setTimeout(() => { const go = () => { warmT = 0; if (DB || dbWait || document.visibilityState === 'hidden' || !(C.on && C.on())) return; loadDb().catch(() => { /* it is read again when it is needed */ }); }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2500 }); else go(); }, ms); }
  { const af = A.afterRender; A.afterRender = name => { if (af) af(name); if (!DB && (name === 'calories' || (name === 'days' && S.isAndroid))) warm(name === 'calories' ? 500 : 2500); }; }          // (in a browser the list is 4 MB to fetch: there it waits for the Food tab)
  // Words people use for the same food. A search word matches the start of any word in a food's name.
  const SYN = {
    curd: ['curd', 'yogurt', 'yoghurt', 'dahi'], dahi: ['dahi', 'curd', 'yogurt'], yoghurt: ['yogurt', 'yoghurt', 'curd'],
    brinjal: ['brinjal', 'eggplant', 'aubergine', 'baingan'], baingan: ['baingan', 'brinjal', 'eggplant'], aubergine: ['aubergine', 'eggplant', 'brinjal'], eggplant: ['eggplant', 'aubergine', 'brinjal'],
    bhindi: ['bhindi', 'okra', 'ladies finger'], okra: ['okra', 'bhindi'], capsicum: ['capsicum', 'bell pepper', 'sweet pepper', 'peppers sweet'],
    coriander: ['coriander', 'cilantro'], cilantro: ['cilantro', 'coriander'], courgette: ['courgette', 'zucchini'], zucchini: ['zucchini', 'courgette'],
    prawn: ['prawn', 'shrimp'], prawns: ['prawn', 'shrimp'], shrimp: ['shrimp', 'prawn'], mutton: ['mutton', 'lamb', 'goat'], goat: ['goat', 'mutton'],
    groundnut: ['groundnut', 'peanut'], groundnuts: ['groundnut', 'peanut'], chapati: ['chapati', 'chapatti', 'roti', 'phulka'], chapatti: ['chapati', 'chapatti', 'roti'], roti: ['roti', 'chapati', 'chapatti'], phulka: ['phulka', 'chapati', 'roti'],
    maize: ['maize', 'corn'], biscuit: ['biscuit', 'cookie'], biscuits: ['biscuit', 'cookie'], cookie: ['cookie', 'biscuit'], keema: ['keema', 'minced', 'mince', 'ground'], mince: ['mince', 'minced', 'ground', 'keema'],
    aloo: ['aloo', 'alu', 'potato'], alu: ['alu', 'aloo', 'potato'], gobi: ['gobi', 'gobhi', 'cauliflower'], gobhi: ['gobhi', 'gobi', 'cauliflower'], palak: ['palak', 'spinach'], methi: ['methi', 'fenugreek'],
    chana: ['chana', 'channa', 'chole', 'chickpea', 'garbanzo'], chole: ['chole', 'chana', 'chickpea'], chickpea: ['chickpea', 'chana', 'garbanzo'],
    dal: ['dal', 'dhal', 'daal', 'dahl', 'lentil'], dhal: ['dhal', 'dal', 'daal', 'lentil'], daal: ['daal', 'dal', 'dhal', 'lentil'], lentil: ['lentil', 'dal', 'dhal'],
    paneer: ['paneer', 'cottage cheese'], atta: ['atta', 'whole wheat flour', 'wheat flour'], maida: ['maida', 'flour, white', 'all purpose flour', 'wheat flour'],
    besan: ['besan', 'gram flour', 'chickpea flour'], sooji: ['sooji', 'suji', 'rava', 'semolina'], suji: ['suji', 'sooji', 'rava', 'semolina'], rava: ['rava', 'suji', 'semolina'], semolina: ['semolina', 'suji', 'rava'],
    poha: ['poha', 'flattened rice', 'chiwda'], sabudana: ['sabudana', 'tapioca', 'sago'], makhana: ['makhana', 'lotus seed', 'fox nut'], jaggery: ['jaggery', 'gur'],
    crisps: ['crisps', 'chips'], mb: ['muscleblaze'], twt: ['whole truth'], gsw: ['gold standard'], fries: ['fries', 'french fries', 'chips'], soda: ['soda', 'soft drink', 'cola', 'carbonated'], coke: ['cola', 'coke'], cola: ['cola', 'coke'],
    oats: ['oats', 'oat', 'oatmeal', 'porridge'], porridge: ['porridge', 'oatmeal', 'oats'], whey: ['whey', 'protein powder'], omelet: ['omelet', 'omelette', 'omlet'], omelette: ['omelette', 'omelet', 'omlet'],
    yogurt: ['yogurt', 'yoghurt', 'curd'], doughnut: ['doughnut', 'donut'], donut: ['donut', 'doughnut'], kebab: ['kebab', 'kabob', 'kebob', 'kabab'], kabab: ['kabab', 'kebab'],
    biryani: ['biryani', 'biriyani', 'biriani'], biriyani: ['biriyani', 'biryani'], idly: ['idly', 'idli'], idli: ['idli', 'idly'], dosa: ['dosa', 'dosai'], momo: ['momo', 'dumpling'], momos: ['momos', 'momo', 'dumpling'],
    egg: ['egg'], eggs: ['egg'], chips: ['chips', 'crisps', 'fries'], ladoo: ['ladoo', 'laddu', 'laddoo'], laddu: ['laddu', 'ladoo'],
    rajma: ['rajma', 'rajmah', 'kidney bean'], protein: ['protein', 'whey'], makhani: ['makhani', 'butter'], kheer: ['kheer', 'rice pudding', 'payasam'], payasam: ['payasam', 'kheer'],
    noodles: ['noodles', 'noodle', 'chow mein', 'lo mein', 'ramen'], shake: ['shake', 'milkshake', 'smoothie'], juice: ['juice'], salad: ['salad', 'raita', 'kachumber'],
    shawarma: ['shawarma', 'kebab wrap', 'doner', 'gyro'], chai: ['chai', 'tea'], tikka: ['tikka', 'tandoori', 'shaslik'], paratha: ['paratha', 'parantha', 'parotta'], parantha: ['parantha', 'paratha'],
    maggi: ['maggi', 'instant noodles', 'noodles, instant', 'ramen'], bhature: ['bhature', 'bhatura'], bhatura: ['bhatura', 'bhature'], dumpling: ['dumpling', 'momo', 'dim sim', 'gyoza', 'wonton'],
    // v1.8.1: the names of the food versions (rice, millets, pulses, fish) in Indian languages
    ragi: ['ragi', 'finger millet', 'nachni'], nachni: ['nachni', 'ragi'], kezhvaragu: ['kezhvaragu', 'ragi'], mandua: ['mandua', 'ragi'],
    jowar: ['jowar', 'sorghum', 'jola'], jola: ['jola', 'jowar'], jolada: ['jolada', 'jowar'], cholam: ['cholam', 'jowar', 'sorghum'], sorghum: ['sorghum', 'jowar'],
    bajra: ['bajra', 'bajre', 'pearl millet'], bajre: ['bajre', 'bajra'], kambu: ['kambu', 'bajra', 'pearl millet'], sajje: ['sajje', 'bajra'],
    thinai: ['thinai', 'foxtail'], kangni: ['kangni', 'foxtail'], navane: ['navane', 'foxtail'], varagu: ['varagu', 'kodo'], kodra: ['kodra', 'kodo'],
    samai: ['samai', 'little millet'], kutki: ['kutki', 'little millet'], kuthiraivali: ['kuthiraivali', 'barnyard'], sanwa: ['sanwa', 'barnyard'], jhangora: ['jhangora', 'barnyard'],
    panivaragu: ['panivaragu', 'proso'], korale: ['korale', 'browntop'], kuttu: ['kuttu', 'buckwheat'], buckwheat: ['buckwheat', 'kuttu'], rajgira: ['rajgira', 'amaranth'], amaranth: ['amaranth', 'rajgira'],
    seeraga: ['seeraga', 'jeeraga'], jeeraga: ['jeeraga', 'seeraga'], jeera: ['jeera', 'cumin', 'zeera'], jeerakasala: ['jeerakasala', 'kaima'], masuri: ['masuri', 'masoori'], masoori: ['masoori', 'masuri'],
    matta: ['matta', 'rosematta', 'red rice'], kavuni: ['kavuni', 'black rice'], puzhungal: ['puzhungal', 'parboiled'], ukda: ['ukda', 'parboiled'], akki: ['akki', 'rice'],
    neichoru: ['neichoru', 'ghee rice'], puliyodarai: ['puliyodarai', 'puliyogare', 'tamarind rice'], puliyogare: ['puliyogare', 'puliyodarai', 'tamarind rice'], mudde: ['mudde', 'ragi ball'],
    toor: ['toor', 'tuvar', 'arhar', 'pigeon pea'], tuvar: ['tuvar', 'toor', 'arhar'], arhar: ['arhar', 'toor'], tuvaram: ['tuvaram', 'toor'],
    moong: ['moong', 'mung', 'green gram'], mung: ['mung', 'moong'], masoor: ['masoor', 'red lentil'], urad: ['urad', 'ulundu', 'black gram', 'mungo'], ulundu: ['ulundu', 'urad'],
    lobia: ['lobia', 'black-eyed', 'black eyed', 'cowpea', 'karamani'], karamani: ['karamani', 'lobia'], matki: ['matki', 'moth'], sundal: ['sundal'],
    vanjaram: ['vanjaram', 'seer fish', 'surmai'], surmai: ['surmai', 'seer fish', 'vanjaram'], seer: ['seer', 'vanjaram', 'surmai'], neymeen: ['neymeen', 'seer fish'], kingfish: ['king fish', 'seer fish'],
    bangda: ['bangda', 'ayala', 'indian mackerel'], ayala: ['ayala', 'bangda', 'indian mackerel'], aiyla: ['aiyla', 'ayala'], kanangeluthi: ['kanangeluthi', 'indian mackerel'],
    mathi: ['mathi', 'chaala', 'sardine'], chaala: ['chaala', 'mathi', 'sardine'], sardine: ['sardine', 'mathi'], nethili: ['nethili', 'kozhuva', 'anchovy'], kozhuva: ['kozhuva', 'nethili', 'anchovy'], anchovy: ['anchovy', 'nethili'],
    pomfret: ['pomfret', 'paplet', 'vavval', 'avoli'], paplet: ['paplet', 'pomfret'], vavval: ['vavval', 'pomfret'], avoli: ['avoli', 'pomfret'], ilish: ['ilish', 'hilsa'], hilsa: ['hilsa', 'ilish'],
    rui: ['rui', 'rohu'], catla: ['catla', 'katla'], katla: ['katla', 'catla'], pangasius: ['pangasius', 'basa'], basa: ['basa', 'pangasius'], rawas: ['rawas', 'indian salmon'],
    bhetki: ['bhetki', 'barramundi'], koduva: ['koduva', 'barramundi'], sankara: ['sankara', 'red snapper'], kalava: ['kalava', 'grouper'], choora: ['choora', 'tuna'], poomeen: ['poomeen', 'milkfish'],
    eral: ['eral', 'prawn'], jhinga: ['jhinga', 'prawn'], chemmeen: ['chemmeen', 'prawn'], kolambi: ['kolambi', 'prawn'], nandu: ['nandu', 'crab'], kekda: ['kekda', 'crab'], kanava: ['kanava', 'squid'],
    meen: ['meen', 'fish'], machli: ['machli', 'fish'], macher: ['macher', 'fish'], mutta: ['mutta', 'egg'], anda: ['anda', 'egg'], kozhi: ['kozhi', 'chicken'], murgh: ['murgh', 'chicken'],
    gosht: ['gosht', 'mutton'], kaleji: ['kaleji', 'liver'], makhan: ['makhan', 'butter'], chakka: ['chakka', 'hung curd'], bhakri: ['bhakri', 'bhakhri'], godhuma: ['godhuma', 'wheat'],
    // v1.19: fresh Indian foods by their Indian names
    nariyal: ['nariyal', 'coconut'], naariyal: ['naariyal', 'nariyal', 'coconut'], nariyel: ['nariyel', 'nariyal', 'coconut'], elaneer: ['elaneer', 'tender coconut'], ilaneer: ['ilaneer', 'elaneer', 'tender coconut'],
    eleneer: ['eleneer', 'elaneer', 'tender coconut'], daab: ['daab', 'tender coconut'], dab: ['dab', 'daab', 'tender coconut'], ganna: ['ganna', 'ganne', 'sugarcane'], ganne: ['ganne', 'sugarcane'],
    gannay: ['gannay', 'ganne', 'sugarcane'], karumbu: ['karumbu', 'sugarcane'], kabbu: ['kabbu', 'sugarcane'], sugercane: ['sugarcane'],
    nimbu: ['nimbu', 'lemon', 'lime'], nimboo: ['nimboo', 'nimbu', 'lemon'], limbu: ['limbu', 'nimbu', 'lemon'], shikanji: ['shikanji', 'shikanjvi', 'nimbu'], shikanjvi: ['shikanjvi', 'shikanji'],
    chaas: ['chaas', 'buttermilk', 'chhach'], chaach: ['chaach', 'chaas', 'buttermilk'], chhach: ['chhach', 'chaas', 'buttermilk'], chhaas: ['chhaas', 'chaas', 'buttermilk'], mattha: ['mattha', 'chaas'],
    majjige: ['majjige', 'chaas', 'buttermilk'], moru: ['moru', 'neer mor', 'buttermilk'], mor: ['mor', 'moru', 'buttermilk'], buttermilk: ['buttermilk', 'chaas'],
    mosambi: ['mosambi', 'sweet lime', 'musambi'], musambi: ['musambi', 'mosambi', 'sweet lime'], mausambi: ['mausambi', 'mosambi', 'sweet lime'], mosumbi: ['mosumbi', 'mosambi'],
    sathukudi: ['sathukudi', 'mosambi', 'sweet lime'], battayi: ['battayi', 'mosambi', 'sweet lime'], santra: ['santra', 'orange'], kinnow: ['kinnow', 'santra', 'orange'],
    tarbooz: ['tarbooz', 'watermelon', 'tarbuj'], tarbuj: ['tarbuj', 'tarbooz', 'watermelon'], tarbuz: ['tarbuz', 'tarbooz', 'watermelon'], kalingad: ['kalingad', 'tarbooz', 'watermelon'],
    kharbuja: ['kharbuja', 'muskmelon', 'kharbooja'], kharbooja: ['kharbooja', 'kharbuja', 'muskmelon'], anar: ['anar', 'pomegranate'], ananas: ['ananas', 'pineapple'],
    papita: ['papita', 'papaya'], angoor: ['angoor', 'grapes'], amrood: ['amrood', 'guava', 'amrud'], amrud: ['amrud', 'amrood', 'guava'], peru: ['peru', 'amrood', 'guava'],
    chikoo: ['chikoo', 'sapota', 'chiku'], chiku: ['chiku', 'chikoo', 'sapota'], sapota: ['sapota', 'chikoo'], sitaphal: ['sitaphal', 'custard apple', 'sharifa'], sharifa: ['sharifa', 'sitaphal'],
    kathal: ['kathal', 'jackfruit'], phanas: ['phanas', 'kathal', 'jackfruit'], jamun: ['jamun', 'jambul'], jambul: ['jambul', 'jamun'], naval: ['naval', 'jamun'], nungu: ['nungu', 'ice apple', 'tadgola'],
    tadgola: ['tadgola', 'nungu', 'ice apple'], singhara: ['singhara', 'water chestnut', 'shingada'], shingada: ['shingada', 'singhara'], kela: ['kela', 'banana'], aam: ['aam', 'mango'],
    hapus: ['hapus', 'alphonso'], aapus: ['aapus', 'alphonso'], alphanso: ['alphonso'], dussehri: ['dussehri', 'dasheri'], dashehari: ['dashehari', 'dasheri'],
    bhutta: ['bhutta', 'corn', 'butta'], butta: ['butta', 'bhutta', 'corn'], makka: ['makka', 'corn', 'bhutta'], shakarkandi: ['shakarkandi', 'sweet potato'], shakarkand: ['shakarkand', 'shakarkandi', 'sweet potato'],
    moongphali: ['moongphali', 'peanuts'], mungfali: ['mungfali', 'moongphali', 'peanuts'], murmura: ['murmura', 'puffed rice'], kurmura: ['kurmura', 'murmura', 'puffed rice'], mandakki: ['mandakki', 'murmura', 'puffed rice'],
    jhalmuri: ['jhal muri'], chat: ['chat', 'chaat'], chaat: ['chaat', 'chat'], falooda: ['falooda', 'faluda'], faluda: ['faluda', 'falooda'], jigarthanda: ['jigarthanda', 'jigardanda'], jigardanda: ['jigardanda', 'jigarthanda'], jigirthanda: ['jigirthanda', 'jigarthanda'], jigartanda: ['jigartanda', 'jigarthanda'], jigardhanda: ['jigardhanda', 'jigarthanda'],      // 1.34: also typed "jigardanda"
    // v1.21.3: fizzy drinks as people type them
    lehar: ['lehar', 'evervess'], lehor: ['lehor', 'lehar', 'evervess'], evervess: ['evervess', 'lehar'], thumsup: ['thumsup', 'thums up'], thumbs: ['thumbs', 'thums'],
    redbull: ['redbull', 'red bull'], cocacola: ['cocacola', 'coca cola'], zeera: ['zeera', 'jeera', 'cumin'], sparkling: ['sparkling', 'soda', 'carbonated'],
    // v1.33: the world's dishes as people spell them
    spaetzle: ['spaetzle', 'spatzle'], kaesespaetzle: ['kaesespaetzle', 'kasespatzle'], roesti: ['roesti', 'rosti'], pasteis: ['pasteis', 'pastel'],
    varenyky: ['varenyky', 'vareniki'], souvlakia: ['souvlakia', 'souvlaki'], dolma: ['dolma', 'dolmades'], tajine: ['tajine', 'tagine'], tagine: ['tagine', 'tajine'],
    chigae: ['chigae', 'jjigae'], gimbap: ['gimbap', 'kimbap'], potsticker: ['potsticker', 'gyoza', 'jiaozi'], shumai: ['shumai', 'siu mai'], kofte: ['kofte', 'kofta'],
    // v1.33: regional names for the new Indian foods
    garijalu: ['garijalu', 'somas', 'karanji'], jantikalu: ['jantikalu', 'murukku', 'chakli'], karappusa: ['karappusa', 'kara sev', 'omapodi'], karapusa: ['karapusa', 'kara sev', 'omapodi'], ukadiche: ['ukadiche', 'kozhukattai', 'modak'], arisa: ['arisa', 'athirasam'], pappu: ['pappu', 'dal'], paruppu: ['paruppu', 'dal'], parippu: ['parippu', 'dal'], bele: ['bele', 'dal'], payasa: ['payasa', 'payasam', 'kheer'], payesh: ['payesh', 'payasam', 'kheer'], pradhaman: ['pradhaman', 'payasam'], golgappa: ['golgappa', 'pani puri'], golgappe: ['golgappe', 'pani puri'], puchka: ['puchka', 'pani puri'], phuchka: ['phuchka', 'pani puri'], gupchup: ['gupchup', 'pani puri'], vada: ['vada', 'vadai', 'vade'], vadai: ['vadai', 'vada'], vade: ['vade', 'vada'], bara: ['bara', 'bada', 'vada'], bada: ['bada', 'bara', 'vada'], bhajji: ['bhajji', 'bajji'], bajji: ['bajji', 'bhajji'], pakoda: ['pakoda', 'pakora', 'pakodi'], pakora: ['pakora', 'pakoda'], pakodi: ['pakodi', 'pakoda'], ladu: ['ladu', 'laddu', 'ladoo'], laddoo: ['laddoo', 'laddu', 'ladoo'], halva: ['halva', 'halwa'], halwa: ['halwa', 'halva'], barfi: ['barfi', 'burfi'], burfi: ['burfi', 'barfi'], kachauri: ['kachauri', 'kachori'], idiyappam: ['idiyappam', 'idiappam', 'string hoppers'], idiappam: ['idiappam', 'idiyappam'], iddiyappam: ['idiyappam'], shavige: ['shavige', 'semiya', 'vermicelli', 'sevai'], semiya: ['semiya', 'vermicelli', 'seviyan'], seviyan: ['seviyan', 'vermicelli', 'semiya'], sevai: ['sevai', 'idiyappam', 'semiya'], avalakki: ['avalakki', 'poha', 'aval'], aval: ['aval', 'poha', 'flattened rice'], atukulu: ['atukulu', 'poha'], chivda: ['chivda', 'chiwda'], chiwda: ['chiwda', 'chivda'], palya: ['palya', 'poriyal', 'thoran'], poriyal: ['poriyal', 'thoran', 'palya'], thoran: ['thoran', 'poriyal'], upperi: ['upperi', 'chips'], huli: ['huli', 'sambar'], saaru: ['saaru', 'rasam'], charu: ['charu', 'rasam'], kuzhambu: ['kuzhambu', 'kulambu'], kulambu: ['kulambu', 'kuzhambu'], kheema: ['kheema', 'keema', 'mince'], mamsam: ['mamsam', 'mutton'], kodi: ['kodi', 'chicken'], kori: ['kori', 'chicken'], murg: ['murg', 'murgh', 'chicken'], maach: ['maach', 'macher', 'fish'], chingri: ['chingri', 'prawn'], doi: ['doi', 'curd', 'dahi'], kaapi: ['kaapi', 'coffee'], kapi: ['kapi', 'coffee'], sharbat: ['sharbat', 'sherbet', 'sarbath'], sarbath: ['sarbath', 'sharbat'], sherbat: ['sherbat', 'sharbat'], pitha: ['pitha', 'pithe', 'pittha'], pithe: ['pithe', 'pitha'], pittha: ['pittha', 'pitha'], kati: ['kati', 'kathi'], pao: ['pao', 'pav'], kozhukattai: ['kozhukattai', 'kozhukkattai', 'modak'], kozhukkattai: ['kozhukkattai', 'kozhukattai'], modak: ['modak', 'modakam', 'kozhukattai'], kesari: ['kesari', 'sheera'], sheera: ['sheera', 'kesari', 'sooji halwa'], holige: ['holige', 'obbattu', 'boli', 'puran poli'], obbattu: ['obbattu', 'boli', 'holige'], puranpoli: ['puran poli', 'boli'], chakli: ['chakli', 'murukku', 'chakkuli'], murukku: ['murukku', 'chakli'], mixture: ['mixture', 'chivda', 'namkeen'], namkeen: ['namkeen', 'mixture']
  };
  Object.assign(SYN, { chapathi: ['chapathi', 'chapati', 'roti'], chappathi: ['chappathi', 'chapathi', 'chapati', 'roti'], chapathis: ['chapathi', 'chapati', 'roti'],
    parotta: ['parotta', 'porotta', 'barotta'], porotta: ['porotta', 'parotta'], barotta: ['barotta', 'parotta'] });      // 1.35.2 (59): Chennai spellings
  // 1.42 (67): everyday misspellings, read as the word they mean before the words for a food are looked up (sambhar was counted as
  // buttermilk, panner butter masala as soya chunks); the search still finds packs spelled that way (SYN)
  const FIX = { panner: 'paneer', paner: 'paneer', panir: 'paneer', sambhar: 'sambar', sambaar: 'sambar', channa: 'chana', chhole: 'chole', protien: 'protein', proteen: 'protein',
    omlette: 'omelette', omlete: 'omelette', omelete: 'omelette', briyani: 'biryani', biriani: 'biryani', kichdi: 'khichdi', kitchdi: 'khichdi', idiappam: 'idiyappam', mutter: 'matar', mattar: 'matar',
    bhendi: 'bhindi', chiken: 'chicken', chikken: 'chicken', watermellon: 'watermelon', pomegrenate: 'pomegranate', pomegranite: 'pomegranate', aple: 'apple', bananna: 'banana', brocoli: 'broccoli', brocolli: 'broccoli' };
  // 1.45 (72): Chennai spellings and Tamil words in a typed meal
  const FIX45 = { saambar: 'sambar', sambhaar: 'sambar', saambhar: 'sambar', sambaru: 'sambar', dosai: 'dosa', dosais: 'dosa', thosai: 'dosa', dhosa: 'dosa', uthappam: 'uttapam', uthapam: 'uttapam', uttappam: 'uttapam',
    uttapa: 'uttapam', oothappam: 'uttapam', utappam: 'uttapam', kuruma: 'kurma', khurma: 'kurma', parota: 'parotta', paratta: 'parotta', purotta: 'parotta', thayir: 'curd', thair: 'curd', sadam: 'rice', saadam: 'rice',
    satham: 'rice', saatham: 'rice', soru: 'rice', choru: 'rice', chutny: 'chutney', chatni: 'chutney', chatney: 'chutney', chutni: 'chutney', muttai: 'egg', kozhi: 'chicken', kaapi: 'coffee', kapi: 'coffee', moru: 'buttermilk',
    pappadam: 'papad', appalam: 'papad', appalams: 'papad', poriyal: 'poriyal', idlis: 'idli', idlies: 'idli', idlys: 'idli', vadas: 'vada', vadais: 'vadai' };
  const fixW = w => (window.__calm !== false && (FIX[w] || FIX45[w])) || w;
  Object.assign(SYN, { sambar: ['sambar', 'sambhar'], sambhar: ['sambhar', 'sambar'], paneer: ['paneer', 'cottage cheese', 'panner', 'panir'], panner: ['panner', 'paneer'], protein: ['protein', 'whey', 'protien'], channa: ['channa', 'chana', 'chole', 'chickpea'] });
  const altsOf = t => (SYN[t] || (t.length > 3 && t.endsWith('s') ? [t, t.slice(0, -1)] : [t])).map(fold);      // folded like the names: 'noodles, instant' → 'noodles instant'
  // [food, score] best first; cu = a cuisine's number or -1 for all
  // 1.24 (speed). Three things, none of which changes an answer or its order:
  // 1. the words to look for are put together once per search instead of once per food;
  // 2. the last searches are kept: deleting letters, typing them again and switching cuisine ask for the same ones;
  // 3. a search that only adds letters to the words of the one before looks through that one's matches instead of all
  //    31,000 foods: whatever has "chick" at the start of a word had "chic" there too. (Not when a word starts to stand for
  //    others: "cur" becoming "curd" also means yogurt and dahi, which "cur" never matched; then everything is searched.)
  // 1.41 (66): (13) your tea and coffee, set once (Food → About me → Your tea and coffee): a cup's size, how much of it is milk and
  // which milk, and the sugar. "tea" and "coffee" (typed, searched, a photo's Estimate) are then yours, worked out from the food list:
  // the brew, the milk, the sugar (rows "utea" and "ucoffee", made when the list opens and again when you change them)
  const DRINK = {
    tea: { nm: 'Tea', brew: ['u2710488'], ml: 150, mp: 50, mk: 'toned milk', sg: 1.5, st: 'white sugar',
      words: 'tea|chai|milk tea|masala tea|masala chai|ginger tea|elaichi tea|adrak chai|adrak wali chai|cutting chai|cutting|tea with milk|tea with milk and sugar|chai tea|tea with sugar' },
    coffee: { nm: 'Coffee', brew: ['u2710375'], ml: 150, mp: 70, mk: 'toned milk', sg: 1.5, st: 'white sugar',
      words: 'coffee|filter coffee|milk coffee|kaapi|kapi|south indian coffee|instant coffee|nescafe|bru|coffee with milk|degree coffee|coffee with milk and sugar' },
  };
  const DRINK_RE = { tea: /\b(tea|chai)\b/i, coffee: /\b(coffee|kaapi|kapi|nescafe|bru)\b/i };
  const NOT_DRINK = /\b(green|black|iced|ice|cold|lemon|herbal|chamomile|hibiscus|mint|without milk|no milk|kahwa|matcha|bubble|boba|cake|biscuit)\b/i;
  const MILKS = [['toned milk', 'Toned'], ['full cream milk', 'Full cream'], ['double toned milk', 'Double toned'], ['skimmed milk', 'Skimmed'], ['buffalo milk', 'Buffalo'], ['soy milk', 'Soy'], ['almond milk', 'Almond'], ['oat milk', 'Oat']];
  const SUGARS = [['white sugar', 'White sugar'], ['jaggery', 'Jaggery'], ['brown sugar', 'Brown sugar'], ['honey', 'Honey'], ['sweetener', 'Sweetener']];
  const drinkSet = k => { const s = ((D.settings || {}).drinks || {})[k]; return s && s.ml > 0 ? s : null; };
  function drinkParts(k, cup) {
    const s = drinkSet(k), Ck = window.Cook; if (!s || !DB || !Ck || !Ck.T) return null;
    const ml = num(cup) > 0 ? num(cup) : s.ml, mp = Math.max(0, Math.min(100, num(s.mp))) / 100;
    const mt = Ck.T.milk.find(x => x[0] === s.mk) || Ck.T.milk[1], su = Ck.T.sugar.find(x => x[0] === s.st) || Ck.T.sugar[0];
    const pick = ids => (ids || []).find(i => DB.byId.get(i)), parts = [];
    const brew = pick(DRINK[k].brew); if (brew && ml * (1 - mp) > 0) parts.push({ fid: brew, g: ml * (1 - mp), kind: 'brew' });
    const milk = pick(mt[2]); if (milk && ml * mp > 0) parts.push({ fid: milk, g: ml * mp * 1.03, kind: 'milk', t: mt[0] });
    const sg = num(s.sg) * su[3], sug = pick(su[2]); if (sg > 0) parts.push({ fid: sug || '', g: sg, kind: 'sugar', t: su[0] });
    return { parts: parts.filter(p => p.fid || p.kind === 'sugar'), g: parts.reduce((a, p) => a + p.g, 0) || ml, ml, s, mt, su };
  }
  const tspWords = n => ({ 0.5: '½', 1: '1', 1.5: '1½', 2: '2', 2.5: '2½', 3: '3' }[n] || String(n));
  function drinkWords(k) {
    const s = drinkSet(k); if (!s) return '';
    const mp = num(s.mp), milk = mp <= 0 ? 'no milk' : `${mp <= 10 ? 'a splash of' : mp <= 30 ? '¼' : mp <= 60 ? 'half' : mp <= 85 ? '¾' : 'all'} ${(MILKS.find(m => m[0] === s.mk) || MILKS[0])[1].toLowerCase()} milk`;
    const sugar = num(s.sg) > 0 ? `${tspWords(num(s.sg))} tsp ${s.st === 'white sugar' ? 'sugar' : (SUGARS.find(x => x[0] === s.st) || SUGARS[0])[1].toLowerCase()}` : 'no sugar';
    return `${s.ml} ml cup, ${milk}, ${sugar}`;
  }
  function drinkRow(k) {
    const dp = drinkParts(k); if (!dp || !dp.parts.length) return null;
    const v = { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
    for (const p of dp.parts) { const r = p.fid && DB.byId.get(p.fid); if (!r) continue; for (const m of Object.keys(v)) v[m] += num(r[m]) * p.g / dp.g; }
    const one = dp.g, nm = `Your ${DRINK[k].nm.toLowerCase()} (${drinkWords(k)})`, base = DB.byId.get('g90d897716') || DB.byId.get('g833b2ff75');
    const ps = [`1 cup (${dp.ml} ml)|${r1(one)}`].concat([[100, 'small cup'], [250, 'mug']].filter(([ml]) => ml !== dp.ml).map(([ml, w]) => `1 ${w} (${ml} ml)|${r1(one * ml / dp.ml)}`)).join(';');
    return { id: 'u' + k, name: nm, cu: 0, kcal: Math.round(v.kcal * 10) / 10, p: r1(v.p), c: r1(v.c), f: r1(v.f), fib: r1(v.fib), ps, src: 6, gr: base ? base.gr : 0, pop: true, cr: 0,
      note: `Your own ${DRINK[k].nm.toLowerCase()}, as you set it (Food → About me → Your tea and coffee): ${drinkWords(k)}. Worked out from the food list: ${dp.parts.map(p => (p.fid && DB.byId.get(p.fid) ? DB.byId.get(p.fid).name : 'sweetener') + ' ' + Math.round(p.g) + ' g').join(', ')}.`,
      key: ' ' + fold(nm) };
  }
  function injectDrinks() {
    if (!DB) return;
    for (const k of Object.keys(DRINK)) {
      const id = 'u' + k, old = DB.byId.get(id); if (old) { const i = DB.list.indexOf(old); if (i >= 0) DB.list.splice(i, 1); DB.byId.delete(id); }
      const r = drinkRow(k); if (r) { DB.list.push(r); DB.byId.set(id, r); }
    }
    nmFor = null; sKept.clear(); sLast = null;
  }
  // the words that mean your tea or coffee (new ways, once it is set)
  const DRINK_W = (() => { const o = {}; for (const [k, d] of Object.entries(DRINK)) d.words.split('|').forEach(w => { o[w.split(' ').map(x => (x.length > 4 && x.endsWith('es') && !x.endsWith('ses') ? x.slice(0, -2) : x.length > 3 && x.endsWith('s') ? x.slice(0, -1) : x)).join(' ')] = k; }); return o; })();
  const drinkAlias = k => { const d = DRINK_W[k]; return d && DB && DB.byId.get('u' + d) ? '#u' + d : ''; };
  // for How was it made?: the milk or sugar in 100 g of a tea or coffee, as you set it
  function drinkShare(name, k) {
    const n = String(name || ''); if (NOT_DRINK.test(n)) return null;
    const kind = Object.keys(DRINK_RE).find(x => DRINK_RE[x].test(n)); if (!kind) return null;
    const dp = drinkParts(kind); if (!dp) return null;
    const p = dp.parts.find(x => x.kind === k); return { per: p ? p.g / dp.g * 100 : 0, t: k === 'milk' ? dp.mt[0] : dp.su[0] };
  }
  const DR_ML = [100, 150, 200, 250], DR_MP = [[0, 'None'], [10, 'A splash'], [25, '¼'], [50, '½'], [75, '¾'], [100, 'All milk']], DR_SG = [0, 0.5, 1, 1.5, 2, 3];
  function drinksSheet() {
    const box = k => {
      const s = drinkSet(k), d = DRINK[k], v = s || d, on = (f, x) => (s && String(v[f]) === String(x) ? ' on' : '');
      const chip = (f, x, t) => `<button class="chip${on(f, x)}" data-act="kcDrSet" data-k="${k}" data-f="${f}" data-v="${esc(String(x))}" aria-pressed="${!!on(f, x)}">${esc(t)}</button>`;
      const row = s ? drinkRow(k) : null, one = row ? row.kcal * drinkParts(k).g / 100 : 0;
      return `<div class="card mt8 kc-dr" data-k="${k}" style="background:transparent;border:1px solid var(--line)"><div class="row"><b class="grow">${d.nm}</b>${s ? `<button class="btn sm" data-act="kcDrClear" data-k="${k}">Clear</button>` : '<span class="xs dim">Not set: tap your cup</span>'}</div>
        <div class="k2 mt8">Cup</div><div class="ck-chips">${DR_ML.map(ml => chip('ml', ml, ml + ' ml')).join('')}</div>
        <div class="k2 mt8">Milk</div><div class="ck-chips">${DR_MP.map(([x, t]) => chip('mp', x, t)).join('')}</div>
        ${!s || num(v.mp) > 0 ? `<div class="ck-chips">${MILKS.map(([x, t]) => chip('mk', x, t)).join('')}</div>` : ''}
        <div class="k2 mt8">Sugar</div><div class="ck-chips">${DR_SG.map(x => chip('sg', x, x ? tspWords(x) + ' tsp' : 'None')).join('')}</div>
        ${!s || num(v.sg) > 0 ? `<div class="ck-chips">${SUGARS.map(([x, t]) => chip('st', x, t)).join('')}</div>` : ''}
        ${s ? `<p class="xs dim mt8">A cup: about ${n0(one)} kcal, ${g1(row.p * drinkParts(k).g / 100)} g protein.</p>` : ''}</div>`;
    };
    A.openSheet(`<h2>Your tea and coffee</h2><p class="small muted">Set them once: then “tea” and “coffee”, typed, searched or in a meal photo, are yours, with your cup, milk and sugar.</p>
      ${box('tea')}${box('coffee')}<button class="btn primary block mt16" data-act="closeSheet">Done</button>`);
  }
  ACT.kcDrinks = () => { loadDb().then(() => drinksSheet()).catch(() => drinksSheet()); };
  ACT.kcDrSet = el => {
    const k = el.dataset.k, f = el.dataset.f; if (!DRINK[k]) return;
    const all = st().drinks = Object.assign({}, st().drinks || {}), s = all[k] = Object.assign({ ml: DRINK[k].ml, mp: DRINK[k].mp, mk: DRINK[k].mk, sg: DRINK[k].sg, st: DRINK[k].st }, all[k] || {});
    s[f] = f === 'mk' || f === 'st' ? el.dataset.v : num(el.dataset.v);
    S.save(true); injectDrinks();
    const p = document.querySelector('#sheet .panel'), y = p ? p.scrollTop : 0; drinksSheet(); const q = document.querySelector('#sheet .panel'); if (q) q.scrollTop = y;
  };
  ACT.kcDrClear = el => { const all = st().drinks || {}; delete all[el.dataset.k]; S.save(true); injectDrinks(); drinksSheet(); };

  // 1.41 (66): (12) give or take: how sure the day's calories are. Each rough guess (a photo's amount, a food matched without being
  // sure, numbers the AI worked out, an estimated How it was made line, a restaurant's dish) has a likely error; the day's is their
  // root sum of squares (they don't all go the same way), to the nearest 10 kcal
  const ROUGH = {
    photo: [0.2, 'From a photo: the AI guessed the amount'], chk: [0.3, 'Matched to a food GymDay wasn’t sure of'],
    how: [0.25, 'Worked out from what the AI saw'], est: [0.5, 'How it was made: estimated'], out: [0.2, 'Eaten out: kitchens differ'],
    whole: [0.3, 'A photo meal without its foods'],
  };
  function roughOf(e) {
    const out = []; if (!e || e.src === 'left') return out;
    const add = (name, kcal, why) => { const k = Math.max(0, num(kcal)); if (k >= 5) out.push({ name: String(name || 'Food'), kcal: k, pm: k * ROUGH[why][0], why: ROUGH[why][1], id: e.id }); };
    const photo = e.src === 'photo' || e.src === 'ai', lines = Array.isArray(e.items) && e.items.length && !e.fid ? e.items : null;
    if (lines) {
      for (const x of lines) {
        if (x.ck) { if (x.ck.w === 'e') add(x.name, x.kcal, 'est'); continue; }
        if (x.chk) add(x.name, x.kcal, 'chk');
        else if (photo && x.how && !x.fid && !x.gw) add(x.name, x.kcal, 'how');
        else if (photo && !x.gw) add(x.name, x.kcal, 'photo');
      }
      return out;
    }
    if (photo) add(e.name, e.kcal, 'whole');
    else if (e.src === 'web' || e.out || e.at) add(e.name, e.kcal, 'out');
    return out;
  }
  function giveOrTake(food) {
    const list = (food || []).flatMap(roughOf).sort((a, b) => b.pm - a.pm);
    return { pm: Math.round(Math.sqrt(list.reduce((a, r) => a + r.pm * r.pm, 0)) / 10) * 10, list };
  }

  // 1.41 (66): (14) weighed raw: a cooked food's grams from what it weighed raw, worked out by its protein (cooking adds water, oil and
  // salt, never protein): rice, dal, oats, chicken and soya chunks, as "g raw" among the amounts
  const RAW_REF = [
    [/\b(brown|red|matta|black|rosematta) rice\b/i, 7.5], [/\brice\b/i, 6.8], [/\b(dal|daal|dhal|pappu|paruppu)\b/i, 22.5],
    [/\b(oatmeal|oats? porridge|porridge|oats, cooked)\b/i, 13.2], [/\bchicken\b/i, 22], [/\bsoya chunks?\b|\bmeal maker\b|\bnutri nuggets?\b/i, 51],
  ];
  const RAW_OK = /\b(rice|dal|daal|dhal|pappu|paruppu|oatmeal|oats? porridge|chicken|soya chunks?)\b/i;
  const RAW_NO = /\b(raw|dry|uncooked|flour|powder|biryani|biriyani|pulao|pulav|fried rice|curd rice|lemon rice|tomato rice|tamarind rice|coconut rice|jeera rice|ghee rice|khichdi|pongal|noodles?|roll|sandwich|burger|pizza|soup|salad|momos?|wrap|frankie|pasta|paratha|dosa|idli|vada|samosa|puff|cutlet|halwa|payasam|kheer|ladoo|laddu|barfi|burfi|chilla|cheela|pakora|pakoda|kachori|namkeen|bhujia|puri|poori|chips|crisps|chicken nuggets?|65|manchurian|lollipop|kebab|tikka|seekh|sausage|ham|salami|bread|cake|cookie|biscuit|bar|shake|drink|mix)\b/i;
  function rawYield(x) {
    if (!x || !RAW_OK.test(x.name) || RAW_NO.test(x.name) || !(num(x.p) > 0.5) || x.src === 8) return 0;
    const cooked = /\b(cooked|boiled|steamed|soaked|grilled|roasted|baked|curry|fry|roast|masala|tadka|tarka|fry|stew|porridge|oatmeal|sambar|kuzhambu|gravy)\b/i.test(x.name) || /\bdal\b/i.test(x.name);
    if (!cooked) return 0;
    const ref = (RAW_REF.find(([re]) => re.test(x.name)) || [])[1]; if (!ref) return 0;
    const y = ref / num(x.p); return y >= 0.5 && y <= 8 ? Math.round(y * 100) / 100 : 0;          // a thin dal tadka is about 7 times its raw dal
  }

  // 1.41 (66): (16) meal reminders: an hour after you usually have breakfast, lunch or dinner, if it isn't logged yet (off until you
  // switch it on: Settings → Notifications). "Usually": the middle of the times you logged it on the last 21 days, else 8, 13 or 20 o'clock
  const REM_MEALS = ['b', 'l', 'd'], REM_LAST = { b: 11 * 60 + 30, l: 16 * 60, d: 23 * 60 };
  function mealTimes() {
    const now = Date.now(), from = now - 21 * 86400000, out = {};
    for (const m of REM_MEALS) {
      const ts = D.food.filter(e => e.src !== 'left' && e.t >= from && e.t <= now && mealOf(e) === m).map(e => { const d = new Date(e.t); return d.getHours() * 60 + d.getMinutes(); }).sort((a, b) => a - b);
      const def = (MEALS.find(x => x[0] === m) || [0, 0, 13])[2] * 60, mid = ts.length >= 3 ? ts[Math.floor(ts.length / 2)] : def;
      out[m] = Math.round(Math.min(REM_LAST[m], mid + 60) / 5) * 5;          // 1.42: to 5 minutes (9:05, not 9:06)
    }
    return out;
  }
  const hhmm = mins => A.clockOf(Math.floor(mins / 60), mins % 60, 24);          // 1.42: the phone's way
  function mealReminders(days) {
    if (!(D.settings || {}).mealRem || !(window.Calories && window.Calories.on && window.Calories.on())) return [];
    const T = mealTimes(), now = Date.now(), t0 = dayStartOf(now), out = [];
    for (let i = 0; i < (days || 2); i++) {
      const d0 = new Date(t0); d0.setDate(d0.getDate() + i); const day = d0.getTime();
      for (const m of REM_MEALS) {
        const t = day + T[m] * 60000; if (t <= now) continue;
        if (D.food.some(e => e.src !== 'left' && e.t >= day && e.t < day + 86400000 && mealOf(e) === m)) continue;
        out.push({ t, id: 'meal-' + m, title: `${MEAL_NAME[m]} isn’t logged yet`, text: 'Tap to add what you had.', go: 'foodtab' });
      }
    }
    return out;
  }

  // 1.41 (66): (17) logged twice? The same food, the same amount, on the same day within 10 minutes: a double tap, most likely
  function twice(e) {
    const now = Date.now(), key = e.fid ? 'f:' + e.fid : 'n:' + fold(e.name);
    const same = D.food.find(x => x !== e && x.src !== 'left' && (x.fid ? 'f:' + x.fid : 'n:' + fold(x.name)) === key && Math.abs(num(x.kcal) - num(e.kcal)) <= Math.max(2, num(e.kcal) * 0.02)
      && dayStartOf(x.t) === dayStartOf(e.t) && num(x.u) > 0 && now - num(x.u) >= 0 && now - num(x.u) <= 10 * 60000);
    if (!same) return;
    const mins = Math.max(1, Math.round((now - num(same.u)) / 60000));
    setTimeout(() => undoToast(`Logged twice? ${String(e.name).slice(0, 32)} was added ${mins === 1 ? 'a minute' : mins + ' minutes'} ago. Undo takes this one off.`, () => { const i = D.food.indexOf(e); if (i >= 0) { D.food.splice(i, 1); S.save(true); redraw(); } }), 60);
  }

  // 1.41 (66): (15) ½, 1½ or 2× a logged food or meal: every number and amount in it
  function scaleEntry(e, k) {
    e.kcal = Math.round(num(e.kcal) * k);
    for (const m of ['p', 'c', 'f', 'fib', 'cr']) if (num(e[m]) > 0) e[m] = r1(num(e[m]) * k);
    if (num(e.g) > 0) e.g = Math.round(num(e.g) * k * 10) / 10;
    if (num(e.mg) > 0) e.mg = Math.round(num(e.mg) * k);
    if (num(e.q) > 0) {
      e.q = Math.round(num(e.q) * k * 1000) / 1000;
      const row = e.fid && DB ? DB.byId.get(e.fid) : null, f = row ? dbFood(row) : null, u = f && e.un ? f.units.find(x => x.label === e.un) : null;
      if (u) e.per = amountText(e.q, u); else if (e.per) e.per = `${fmtQ(k)} × ${String(e.per).replace(/^[½\d.]+ × /, '')}`.slice(0, 40);
    } else if (e.per) e.per = `${fmtQ(k)} × ${e.per}`.slice(0, 40);
    if (Array.isArray(e.items)) for (const x of e.items) { x.kcal = Math.round(num(x.kcal) * k); for (const m of ['p', 'c', 'f', 'fib']) if (num(x[m]) > 0) x[m] = r1(num(x[m]) * k); for (const m of ['g', 'mg']) if (num(x[m]) > 0) x[m] = Math.round(num(x[m]) * k); }
    if (e.obk) e.obk = e.kcal;
  }
  // 1.80: only the numbers move, all by one share; the names and the amounts stay as they were logged (own180.js: a whole meal's calories typed in one number)
  function scaleNums(e, k) {
    const f = e.fid && !e.b && !e.pc && !(Array.isArray(e.items) && e.items.length) ? foodOfEntry(e) : null, own = f && f.base ? OWNK.map(m => rr2(num(f.base[m]) * k)) : null;
    const one = o => { if (num(o.kcal)) o.kcal = Math.round(num(o.kcal) * k); for (const m of ['p', 'c', 'f', 'fib']) if (num(o[m])) o[m] = r1(num(o[m]) * k); }, each = o => { for (const m of Object.keys(o)) if (typeof o[m] === 'number') o[m] = rr2(o[m] * k); return o; }, hx = o => { if (Array.isArray(o.hx)) o.hx = o.hx.map(v => (v == null ? v : rr2(num(v) * k))); };
    one(e); hx(e); if (Array.isArray(e.items)) for (const x of e.items) { one(x); hx(x); if (x.per && typeof x.per === 'object') x.per = each(Object.assign({}, x.per)); } if (e.left && Array.isArray(e.left.parts)) e.left.parts.forEach(one);
    if (e.b && typeof e.b === 'object') e.b = each(Object.assign({}, e.b)); if (own) { e.ob = {}; OWNK.forEach((m, i) => { e.ob[m] = own[i]; }); } if (own || e.obk) delete e.obk; if (typeof e.ob === 'string') delete e.ob;
  }
  ACT.kcScale = el => {
    const e = D.food.find(x => x.id === el.dataset.id), k = +el.dataset.v; if (!e || !(k > 0) || e.src === 'left') return;
    const was = JSON.parse(JSON.stringify(e));
    scaleEntry(e, k); S.save(true); infoSheet(e); redraw();
    undoToast(`${String(e.name).slice(0, 32)}: ${k === 0.5 ? 'half' : k === 1.5 ? '1½ times' : 'twice'} the amount, ${n0(e.kcal)} kcal`, () => { for (const x of Object.keys(e)) delete e[x]; Object.assign(e, was); S.save(true); if (infoId === e.id) infoSheet(e); redraw(); });
  };
  const sKept = new Map(), S_KEEP = 32, S_FULL = 6000;
  let sLast = null, dbAt = null, dbFor = null;
  const placeIn = () => { if (dbFor !== DB) { dbAt = new Map(); DB.list.forEach((x, i) => dbAt.set(x, i)); dbFor = DB; } return dbAt; };
  function search0(q, cu) {
    if (!DB) return [];
    const fq = fold(q), toks = fq.split(' ').filter(Boolean).map(fixW);          // 1.42: everyday misspellings
    if (!toks.length) return [];
    const cuk = cu >= 0 ? cu : -1, ck = cuk + '|' + toks.join(' '), kept = sKept.get(ck);
    if (kept && kept.db === DB) {
      sKept.delete(ck); sKept.set(ck, kept);                 // the newest is kept longest
      for (const x of kept.best) if (x.near) delete x.near;
      for (const x of kept.near) x.near = true;
      if (kept.full) sLast = kept;
      return NOUT() ? kept.best.concat(kept.near).filter(x => !isChainRow(x)) : kept.best.concat(kept.near);
    }
    const alts = toks.map(altsOf), needles = alts.map(a => a.map(t => ' ' + t)), out = [], full = [];
    // every word now looked for begins with a word looked for last time: the matches are among last time's
    const from = sLast && sLast.db === DB && sLast.cu === cuk && sLast.full && sLast.needles.length === needles.length
      && needles.every((a, i) => a.every(t => sLast.needles[i].some(o => t.startsWith(o)))) ? sLast : null;
    for (const x of from ? from.full : DB.list) {
      if (cu >= 0 && x.cu !== cu) continue;
      if (x.vague) continue;                                 // 1.39: a packet whose name says nothing
      let sc = 0, ok = true;
      for (const a of needles) {
        let best = -1, whole = false;
        // 1.35.2: a whole word counts more than the start of a longer one ("egg" is egg before eggplant)
        for (const t of a) { const i = x.key.indexOf(t); if (i >= 0 && (best < 0 || i < best)) { best = i; const nx = x.key.charAt(i + t.length); whole = !nx || !/[a-z0-9]/.test(nx); } }
        if (best < 0) { ok = false; break; }
        sc += best === 0 ? (whole ? 30 : 16) : best < 12 ? (whole ? 12 : 8) : 4;
      }
      if (!ok) continue;
      full.push(x);
      out.push([sc + extra(x, toks.length === 1 ? alts[0] : [fq]), x]);
    }
    // 1.35.2: one word that names Indian food too ("roti", "curd"): the other cuisines' dishes and the foreign packs come after it
    // (roti canai and two Indonesian packs came before tandoori roti); plain foods of no cuisine (rice, egg, milk) are not moved
    if (toks.length === 1) {
      const w = ' ' + toks[0] + ' ', has = x => (' ' + x.key + ' ').replace(/[^a-z0-9]+/g, ' ').includes(w);
      if (out.some(r => r[1].cu === 0 && has(r[1]))) for (const r of out) if (r[1].cu >= 1 && r[1].cu <= 12) r[0] -= 25;
    }
    out.sort((a, b) => b[0] - a[0] || (a[1].key < b[1].key ? -1 : 1));
    // 1.35.2: a few everyday words go straight to the everyday food ("curd" is home curd, not yogurt or curd rice)
    const sf = toks.length === 1 && SEARCH_FIRST[toks[0]];
    if (sf) { const i = out.findIndex(r => r[1].name === sf); if (i > 0) out.unshift(out.splice(i, 1)[0]); }
    // 1.35.2 (59): the everyday food the words mean comes first, the one Type it and the photo reader count ("tea" is chai with milk
    // and sugar, "egg" a boiled egg, "rice" cooked rice, "dal" dal tadka, "coffee" filter coffee), even when its name hasn't the word typed
    if (NW()) {
      const nm = everyday(toks);
      if (nm && nm !== sf) { const i = out.findIndex(r => isAlias(r[1], nm)); if (i > 0) out.unshift(out.splice(i, 1)[0]); else if (i < 0) { const x = aliasRow(nm); if (x && (cu < 0 || x.cu === cu)) out.unshift([0, x]); } }
    }
    let best = out.slice(0, 80).map(r => r[1]);
    // v1.11: a label GymDay checked by hand (source 7) comes before the packs of the same thing from Open Food Facts (8)
    const p8 = best.findIndex(x => x.src === 8);
    if (p8 >= 0) { const mine = best.filter((x, i) => x.src === 7 && i > p8); if (mine.length) { best = best.filter(x => !mine.includes(x)); best.splice(p8, 0, ...mine); } }
    for (const x of best) if (x.near) delete x.near;        // v1.19: a food an earlier search (the photo matcher's too) marked as a close match is a full match here
    let nearList = [], nearAll = null;
    if (!(best.length >= 8 || toks.length < 2)) {
      // "paneer butter masala": also the foods that have all but one of the words
      const seen = new Set(best), near = [];
      // those are among last time's matches and near matches too, when last time looked for near matches (in the list's own order)
      let pool = DB.list;
      if (from && from.nearAll) { const at = placeIn(); pool = from.full.concat(from.nearAll).sort((a, b) => at.get(a) - at.get(b)); }
      nearAll = [];
      for (const x of pool) {
        if (seen.has(x) || (cu >= 0 && x.cu !== cu)) continue;
        let hits = 0, sc = 0;
        for (const a of needles) { let b = -1; for (const t of a) { const i = x.key.indexOf(t); if (i >= 0 && (b < 0 || i < b)) b = i; } if (b >= 0) { hits++; sc += b === 0 ? 30 : 8; } }
        if (hits >= toks.length - 1 && hits >= 1) { nearAll.push(x); near.push([sc + extra(x, null) - 40, x]); }
      }
      near.sort((a, b) => b[0] - a[0]);
      nearList = near.slice(0, 40).map(r => { r[1].near = true; return r[1]; });
    }
    // what the next search may look through: only kept while it is short enough to be worth keeping
    const small = full.length <= S_FULL && (!nearAll || nearAll.length <= S_FULL);
    const mine = { db: DB, cu: cuk, needles, best: best.slice(), near: nearList.slice(), full: small ? full : null, nearAll: small ? nearAll : null };
    sLast = { db: DB, cu: cuk, needles, full, nearAll };
    sKept.set(ck, mine);
    if (sKept.size > S_KEEP) sKept.delete(sKept.keys().next().value);
    return NOUT() ? (nearList.length ? best.concat(nearList) : best).filter(x => !isChainRow(x)) : nearList.length ? best.concat(nearList) : best;
  }
  // 1.35.2 (59): more everyday words for the search (only the search: Type it and the photo reader have ALIAS)
  // 1.35.2 (59): paneer is the measured Indian paneer (McCance and Widdowson's: 26 g protein, 1 g carbs, 25 g fat in 100 g, near
  // Amul's label of 20, 4.5 and 25), not USDA's "Paneer (cottage cheese)" with 22.5 g carbs; for Type it and the photo reader too
  // 1.40 (65): paneer is India's own food table's (IFCT 2017, L003: 18.9 g protein, 24.8 g fat, 2.4 g carbs in 100 g, 305 kcal),
  // not McCance and Widdowson's 26 g of protein: 150 g of paneer counted about 10 g of protein too many
  const PANEER = '#fL003';
  const ALIAS2 = { paneer: PANEER, 'paneer cube': PANEER, 'fresh paneer': PANEER, 'malai paneer': PANEER, 'paneer piece': PANEER };
  const SEARCH_FIRST2 = { paneer: PANEER, 'fresh paneer': PANEER, 'paneer cubes': PANEER, idli: '#iASC144', idly: '#iASC144', idlis: '#iASC144', roti: 'Chapati/Roti', rotis: 'Chapati/Roti', chapathi: 'Chapati/Roti', chappathi: 'Chapati/Roti', parotta: 'Kerala parotta', porotta: 'Kerala parotta', barotta: 'Kerala parotta', 'kerala parotta': 'Kerala parotta',
    oats: 'Oats, raw', oat: 'Oats, raw', 'rolled oats': 'Oats, raw', 'oats raw': 'Oats, raw', 'raw oats': 'Oats, raw' };
  let nmAt = null, nmFor = null;
  const rowByName = nm => { if (!DB) return null; if (nmFor !== DB) { nmAt = new Map(); for (const x of DB.list) if (!nmAt.has(x.name)) nmAt.set(x.name, x); nmFor = DB; } return nmAt.get(nm) || null; };
  // 1.40 (65): an alias names its food by name or, where two tables use the same name, by id ("#iASC144")
  const aliasRow = ak => (!DB || !ak ? null : ak[0] === '#' ? DB.byId.get(ak.slice(1)) || null : rowByName(ak));
  const isAlias = (x, ak) => !!x && !!ak && (ak[0] === '#' ? x.id === ak.slice(1) : x.name === ak);
  // 1.40 (65): words whose everyday food depends on what you eat (Food → About me → what you eat): biryani is chicken biryani
  // unless you are vegetarian (veg biryani) or eat eggs (egg biryani); a burger is a chicken burger or an aloo tikki burger
  const dietOf = () => String((D.settings || {}).diet || '');
  const DIET_ALIAS = {
    biryani: () => (/^veg/.test(dietOf()) ? '#iASC123' : /^egg/.test(dietOf()) ? '#g87ebd2bb3' : '#g1edf8e708'),
    burger: () => (/^(veg|egg)/.test(dietOf()) ? '#cmcd-aloo-tikki-burger' : '#a13506004'),
  };
  DIET_ALIAS.biriyani = DIET_ALIAS.biryani; DIET_ALIAS.briyani = DIET_ALIAS.biryani;
  function everyday(toks) {
    const words = toks.map(lstem), k = words.join(' '), k2 = words.filter(w => !LPLAIN.has(w)).join(' ');
    const dk = drinkAlias(k) || (k2 ? drinkAlias(k2) : ''); if (dk) return dk;                   // 1.41: your tea and coffee
    const dz = DIET_ALIAS[k] || DIET_ALIAS[k2]; if (dz) return dz();
    return SEARCH_FIRST2[toks.join(' ')] || SEARCH_FIRST2[k] || ALIAS3()[k] || ALIAS()[k] || (k2 && k2 !== k ? SEARCH_FIRST2[k2] || ALIAS3()[k2] || ALIAS()[k2] : '') || '';
  }
  const SEARCH_FIRST = { curd: 'Curd (dahi) from toned milk', dahi: 'Curd (dahi) from toned milk', chapati: 'Chapati/Roti', chapatti: 'Chapati/Roti', phulka: 'Chapati/Roti' };
  const KINDS = /^(whey|protein|creatine|isolate|concentrate|yeast|casein|bar|lassi)$/;          // 1.35.2: not paneer (a brand came before plain paneer)
  function extra(x, qs) {             // qs: the query, or for one word every word it can stand for (curd: yogurt too)
    const k = x.key.slice(1); let sc = 0, b = 0;
    // 1.35.2: a name that ends with the word counts nearly as much as one that starts with it (tandoori roti, butter naan:
    // Indian names put the food last), and a word the typed one stands for counts less than the word typed (curd before yogurt)
    (qs || []).forEach((q, i) => { if (!q) return; const v = k === q ? 120 : k.startsWith(q + ' ') ? 50 : k.endsWith(' ' + q) ? 45 : k.startsWith(q) ? 35 : 0; b = Math.max(b, i === 0 ? v : v * 0.6); });
    if (qs && qs[0] && k.startsWith(qs[0])) b += 12;      // the word typed beats a word it stands for (brinjal before eggplant)
    sc += b;
    if (NW() && qs && qs[0] && k === qs[0] + ' raw') sc += 40;       // 1.35.2 (59): "orange" is the fruit before orange juice
    if (x.pop) sc += 45;                       // the plain everyday version: boiled egg, cooked rice, roti, dal…
    if (x.cu === 0 && qs && qs[0] && (' ' + k + ' ').replace(/[^a-z0-9]+/g, ' ').includes(' ' + qs[0].split(' ')[0] + ' ')) sc += 18;      // 1.35.2: Indian food first when it has the very word typed (tandoori roti before roti canai and the foreign packs)
    if (x.src === 1 && x.note.startsWith("INDB's own")) sc -= 140;  // 1.34: an INDB recipe found far off comes after the usual one its note names (kulfi, appam, rasmalai…), staple or not
    sc += [8, 8, 0, 4, 4, 1, 8, 8, 0, 6, 0, 0, 0, 9][x.src] || 0;   // v1.19: 13 = ICMR-NIN's IFCT 2017, measured on Indian food, a little ahead   // dishes as eaten first (US, India, GymDay's versions), then the UK and Australian tables, then raw ingredients; packs (8) only when their name is typed
    // v1.9.1: "whey", "protein", "creatine"… bring up the brands (their names start with the maker, so they'd sink below "Whey, acid, dried")
    if (x.src === 7 && qs && qs[0]) { const w = qs[0].split(' ')[0]; if (KINDS.test(w) && x.key.includes(' ' + w)) sc += 100; }      // right after the everyday one ("Whey protein powder")
    return sc - Math.min(30, k.length / 5);    // shorter names first
  }
  function browse(cu) { return DB ? DB.list.filter(x => x.cu === cu && x.src !== 2 && !x.vague).sort((a, b) => (a.key < b.key ? -1 : 1)).slice(0, 150) : []; }

  // ---------------------------------------------------------------- a food, ready to be measured
  // { fid, name, sub, base: values for factor 1, units: [{ label, f (factor of base), g (grams), gram (the 'g' unit) }], def: unit index, kind }
  const LIQ = /\b(milk|juice|tea|coffee|soda|water|lassi|buttermilk|chaas|shake|smoothie|drink|beer|wine|cola|lemonade|beverage|nectar|kombucha|kefir|cocoa|latte|cappuccino|espresso|soup|broth|stock)\b/i;
  // 1.65: drinks, soups and rasam are measured in ml. A food is one by its group in the tables (milks, juices, tea, coffee, soft drinks,
  // waters, shakes, nutrition drinks, alcohol, soups) or by its name (lassi, buttermilk, chaas, rasam, coconut water, chai, latte...),
  // never when its name says it is dry, a powder, frozen, a dessert, a sauce or a solid made with a drink (milk powder, tea biscuit,
  // ice cream, kulfi, curd, cheese, ghee, condensed milk), nor a noodle soup (ramen, pho: eaten from a bowl). window.__v165 === false: off.
  const V165 = () => window.__v165 !== false && NW();
  const DRINK_GROUP = new Set(['Milk, reduced fat', 'Milk, whole', 'Milk, lowfat', 'Milk, nonfat', 'Flavored milk, whole', 'Plant-based milk', 'Flavored milk, lowfat',
    'Flavored milk, reduced fat', 'Flavored milk, nonfat', 'Milk shakes and other dairy drinks', 'Smoothies and grain drinks', 'Fruit drinks', 'Citrus juice',
    'Other fruit juice', 'Apple juice', 'Vegetable juice', 'Coffee', 'Tea', 'Soft drinks', 'Diet soft drinks', 'Flavored or carbonated water', 'Other diet drinks',
    'Beer', 'Liquor and cocktails', 'Wine', 'Tap water', 'Bottled water', 'Enhanced water', 'Nutritional beverages', 'Sport and energy drinks',
    'Diet sport and energy drinks', 'Fresh drinks (India)', 'Protein drinks (brands)', 'Soda and sparkling water drinks (brands)', 'Masala and fruit fizzy drinks (brands)',
    'Soft drinks (brands)', 'Energy drinks (brands)', 'Packaged drinks', 'Packaged milk and dairy drinks', 'Alcoholic drinks', 'Soups, broth-based', 'Soups, cream-based']);
  const DRINK_NM = /\b(milk|milkshakes?|shakes?|smoothies?|lassi|buttermilk|chaa?s|chhaa?s|chaach|mattha|majjige|neer mor|juices?|nectar|teas?|chai|coffee|kaa?pi|latte|cappuccino|espresso|americano|mocha|frapp(?:e|é|uccino)|macchiato|cold brew|hot chocolate|drinking chocolate|cocoa drink|sodas?|colas?|lemonade|nimbu pani|shikanji|shikanjvi|sharbat|sherbet|sarbath|cordial|jigarthanda|thandai|falooda|kombucha|kefir|ayran|doogh|horchata|beers?|lager|ales?|stout|cider|wines?|whisk(?:e)?y|vodka|rum|gin|brandy|tequila|sake|liqueurs?|mocktail|punch|energy drink|sports drink|electrolyte|ors|aam panna|jaljeera|jal jeera|sol ?kadhi|panakam|neera|drinks?|beverages?)\b|\b(?:orange|lemon|lime|mango|fruit|blackcurrant|pineapple|rose|kokum|lichi|litchi|ginger|nimbu|adrak) (?:\S+ )?squash\b/i;
  const WATER_W = /^(?:water|plain water|drinking water|mineral water)$|\b(coconut|tender coconut|mineral|soda|tonic|drinking|plain|tap|bottled|lemon|jeera|zeera|barley|sabja|nimbu|flavou?red|sparkling|vitamin|enhanced|electrolyte|rose|cucumber|infused|protein|alkaline|glucose)\s+water\b|\b(nariyal pani|elaneer|ilaneer|jeere ka pani|zeere ka pani)\b/i;
  const SOUP_W = /\b(soups?|rasam|saaru|charu|shorba|broth|bisque|chowder|consomm[eé]|gazpacho|borscht|mulligatawny|manchow)\b/i;
  const SOUP_NOT = /\b(ramen|pho|udon|soba|laksa|thukpa|noodle bowls?|soupy|meals?|thali|combo|platter|vada|vadai|sticks?|cubes?|paste|concentrate|condensed|cup noodles|powders?|dry|dried|mix|instant|premix|seasoning|masala|stock cubes?)\b|\b(?:rasam|sambar|saaru|charu|soup)\s+(?:rice|sadam|sadham|annam|bath)\b|\brice\s+(?:with|and)\s+(?:rasam|soup)\b/i;
  const DRINK_DRY = /\b(powders?|powdered|dry|dried|granules?|premix|drink mix|mix powder|instant (?:coffee|tea|mix|premix)|leaves|leaf|dust tea|danedar|tea bags?|beans?|ground coffee|filter coffee powder|tablets?|effervescent|sachets? of powder)\b/i;
  const DRINK_NOT = /\b(condensed|milkmaid|ice ?creams?|kulfi|frozen|popsicles?|ice pops?|lolly|lollies|cones?|tricone|cornetto|sundae|cassata|jelly|jellies|pudding|custard|cakes?|biscuits?|bikis|bikies|bikkis|cookies?|crackers?|rusks?|bread|buns?|bars?|candy|candies|toffees?|fudge|brownies?|muffins?|donuts?|doughnuts?|croissants?|pastry|pastries|tarts?|pies?|waffles?|wafers?|rolls?|crispy|pancakes?|souffl[eé]|mousse|trifle|alaska|drops|cheese|paneer|curd|yogh?urt|dahi|ghee|butter(?! ?milk)|creams?(?! soda)|creamer|half and half|sauce|gravy|dips?|chutney|pickles?|jam|syrup|sorbet|granita|kheer|payasam|payasa|rabri|rabdi|basundi|halwa|halva|porridge|oats|oatmeal|cereals?|cornflakes|muesli|granola|peda|burfi|barfi|sandesh|rasgulla|rasmalai|ras malai|kalakand|khoa|khova|kova|mawa|chhena|mithai|laddus?|ladoos?|balls?|batter|battered|vinegar|baking|bicarbonate|chestnut|spinach|nuts?|seeds?|kernels?|coconut malai)\b|\bmilk chocolate\b|\bmilk rice\b|\bdairy milk\b|\bchocolates? (?:bar|chips?|spread)\b|\bsmoothie bowl\b|\bfruit cocktail\b|\b(?:shrimp|prawn) cocktail\b/i;
  const ALCO = /\b(beers?|lager|ales?|stout|cider|wines?|whisk(?:e)?y|vodka|rum|gin|brandy|tequila|sake|liqueurs?|spirits?|alcoholic|port|sherry|vermouth|cocktail)\b/i;
  const PACK_NOT = new Set(['Chocolates and sweets (packs)', 'Biscuits and cookies (packs)', 'Snacks and namkeen (packs)', 'Bread and bakery (packs)', 'Spices and masalas (packs)',
    'Sauces, spreads and pickles (packs)', 'Flours, rice and dals (packs)', 'Frozen foods (packs)', 'Oils and fats (packs)', 'Nuts, seeds and dried fruit (packs)',
    'Breakfast cereals and oats (packs)', 'Noodles, pasta and ready meals (packs)', 'Protein powders (brands)', 'Creatine (brands)', 'Protein foods and bars (brands)',
    'Ice cream and frozen dairy desserts', 'Gelatins, ices, sorbets', 'Candy not containing chocolate', 'Candy containing chocolate', 'Sweets', 'Cookies and brownies',
    'Cakes and pies', 'Pudding', 'Sugars and honey', 'Jams, syrups, toppings', 'Sugars, sweets and snacks', 'Regional Indian sweets (worked out by GymDay)']);
  const SOUP_GROUP = new Set(['Soups, broth-based', 'Soups, cream-based']);
  const dkCache = new Map();
  // the food itself, not what it is cooked in or served with: "Apricot, canned in pear juice" is an apricot, "Fish in coconut milk"
  // a fish, "Rose sharbat (rose syrup in water)" a sharbat
  const headOf = nm => String(nm || '').split(',')[0].split(/\s+\(/)[0].split(/\s+(?:with|in|made with|made from|cooked in|served with|topped with|without|plus|on)\s+/i)[0];
  // '' (not one), 'drink' or 'soup' (soups and rasam: in ml too)
  function drinkKind(x) {
    if (!x || !V165()) return '';
    const key = x.id || x.fid || x.name; if (key && dkCache.has(key)) return dkCache.get(key);
    const nm = String(x.name || ''), hd = headOf(nm), gr = DB && x.gr != null ? DB.gr[x.gr] || '' : '', kc = +x.kcal || 0;
    let k = '';
    const bare = nm.replace(/\([^)]*\)/g, ' ');          // what the brackets add ("dry ginger" in a coffee) doesn't make it dry
    if (PACK_NOT.has(gr)) k = '';
    else if (SOUP_W.test(bare) || SOUP_GROUP.has(gr) || /\brasam\b/i.test(nm)) { if (!SOUP_NOT.test(nm) && !DRINK_DRY.test(bare) && kc < 250) k = 'soup'; }          // (a noodle bowl or a soup powder: as before)
    else if (!DRINK_DRY.test(bare) && !DRINK_NOT.test(hd) && (DRINK_GROUP.has(gr) || DRINK_NM.test(hd) || WATER_W.test(hd))) {
      const alco = ALCO.test(hd) || /Liquor|Alcoholic|^Wine$|^Beer$/.test(gr);
      const dryTea = /\b(teas?|chai|coffee|kaa?pi)\b/i.test(hd) && !/\b(latte|cappuccino|mocha|frapp|cold coffee|shake|milk)\b/i.test(nm) && kc > 150;
      if (!dryTea && kc <= (alco ? 450 : 250)) k = 'drink';
    }
    if (key) dkCache.set(key, k);
    return k;
  }
  // grams in one ml: from the food's own measures ("1 glass (250 ml)" weighing 258 g; a fluid ounce; a US cup of 240 ml), else by its
  // kind (milks, lassi and shakes 1.03; juices and soft drinks 1.04; tea, coffee, water, alcohol, soups and rasam 1.0)
  function mlPerG(x, units) {
    for (const u of units || []) { const m = /\(\s*(?:about\s+)?([\d.]+)\s*ml\s*\)/i.exec(u.label || ''); if (m && u.g > 0 && +m[1] > 0) { const d = u.g / +m[1]; if (d > 0.8 && d < 1.3) return d; } }
    const floz = (units || []).find(u => /^1 fl oz\b/.test(u.label) && u.g > 0), cup = (units || []).find(u => /^1 cup\b/.test(u.label) && !/\(/.test(u.label) && u.g > 0);
    const d0 = floz ? floz.g / 29.57 : cup && (x.src === 0 || x.src === 2) ? cup.g / 240 : 0;
    if (d0 > 0.8 && d0 < 1.3) return Math.round(d0 * 1000) / 1000;
    const nm = String(x.name || '');
    if (/\b(milk|lassi|shake|smoothie|buttermilk|chaa?s|badam|thandai|falooda|jigarthanda|kefir|ayran|doogh)\b/i.test(nm)) return 1.03;
    if (/\b(juice|nectar|soda|cola|soft drink|energy drink|squash|sharbat|sherbet|sarbath|lemonade|cordial|punch)\b/i.test(nm) || /drinks \(brands\)|Soft drinks|Fruit drinks|juice/i.test(DB && x.gr != null ? DB.gr[x.gr] || '' : '')) return 1.04;
    return 1;
  }
  // a label that repeats its own weight ("1 serving (25 g)" of 25 g) loses it: the weight is written after every amount anyway
  const bare = s => String(s || '').replace(/\s*\([\d.]+\s*g\)$/, ''), sameUnit = (label, un) => label === un || bare(label) === bare(un);
  const unitIs = (u, un) => !!u && (sameUnit(u.label, un) || (!!u.alias && sameUnit(u.alias, un)));      // 1.39: '1 small bowl' was '1 bowl'
  // 1.39 (64): the US tables' measures in plain words ("1 piece, cooked, excluding refuse (yield from 1 lb raw meat with refuse)" is
  // "1 piece, cooked"; "1 cup (1 NLEA serving)" is "1 cup"); food logged under the old name still matches (alias). Measures nobody here
  // counts with (pounds, quarts, an inch of something, "1 oz yields", a whole bird's "unit (yield from 1 lb …)") are junk: not shown
  const US_JUNK = /^[\d./ ]+(lbs?|pounds?|quarts?|pints?|gallons?)\b|\byields\b|\b(package|recipe) yield\b|^[\d./ ]+units?\b.*\(\s*yield|^[\d./ ]+oz\b.*\byield\b|\b(linear|cubic) inch/i;
  const plainUnit = l => l.replace(/,? excluding refuse/i, '').replace(/\s*\(\s*yield[^)]*(\)|$)/i, '').replace(/\s*\(\d+ NLEA serv[^)]*(\)|$)/i, '').replace(/^1 NLEA serving$/i, '1 serving').replace(/ without refuse\b/i, '').replace(/\s+/g, ' ').trim();      // (the tables' names are cut at 40 letters, often inside the brackets)
  function portionsOf(ps) {
    const out = portionsOf0(ps), seen = new Set(out.filter(u => !u.alias).map(u => u.label));
    out.forEach(u => { if (u.alias && !u.bowl) { if (seen.has(u.label)) { u.label = u.alias; delete u.alias; } else seen.add(u.label); } });      // two measures may not end up with one name
    return out;
  }
  function portionsOf0(ps) {
    return ps ? ps.split(';').map(s => {
      const i = s.lastIndexOf('|'), g = +s.slice(i + 1); let label = s.slice(0, i);
      const m = label.match(/\s*\(([\d.]+)\s*g\)$/); if (m && Math.abs(+m[1] - g) < 0.6) label = label.slice(0, m.index);
      if (US_JUNK.test(label)) return { label, g, junk: true };
      const pl = plainUnit(label); if (pl && pl !== label) return Object.assign(mineUnit({ label: pl, g }), { alias: label });
      // 1.39 (64): a food table's own bowl far from the usual 250 ml (157 g of paneer in butter sauce, 401 g of kheer) is a small or a
      // big bowl, so "a bowl here is the usual size" stays true and My bowl doesn't scale it; food logged as "1 bowl" still matches it
      if (/^1 bowl$/i.test(label) && g > 0 && (g < 200 || g > 300)) return { label: g < 200 ? '1 small bowl' : '1 big bowl', g, alias: '1 bowl', bowl: true };
      return mineUnit({ label, g });
    }).filter(u => u.g > 0 && u.label) : [];
  }
  // v1.23 My bowl, glass and spoon: a katori, bowl, glass, cup, tablespoon or teaspoon in the food list is a standard
  // size (150, 250, 250, 240, 15 and 5 ml, or the size its label gives). Sizes the person measured (settings.mine, in ml)
  // scale those units, for every food. Units with other words in front ("1 small glass", "1 serving spoon") are left alone.
  const MINE = [['katori', 'Katori (small bowl)', 150, /^katoris?$/], ['bowl', 'Bowl', 250, /^bowls?$/], ['glass', 'Glass', 250, /^glass(es)?$/], ['cup', 'Cup', 240, /^cups?$/], ['tbsp', 'Tablespoon', 15, /^(tablespoons?|tbsp)$/], ['tsp', 'Teaspoon', 5, /^(teaspoons?|tsp)$/]];
  const mineOf = () => (st().mine && typeof st().mine === 'object' ? st().mine : {});
  function mineKind(label) { const m = /^(?:([\d.]+)\s+)?([a-z]+)\b/i.exec(label || ''); if (!m) return null; const k = MINE.find(x => x[3].test(m[2].toLowerCase())); return k ? { k: k[0], std: k[2], n: +m[1] > 0 ? +m[1] : 1 } : null; }
  function mineUnit(u) {
    const kind = mineKind(u.label); if (!kind) return u;
    u.mk = kind.k;
    const my = +mineOf()[kind.k]; if (!(my > 0)) return u;
    const ml = /\(([\d.]+)\s*ml\)/i.exec(u.label), std = ml ? +ml[1] / kind.n : kind.std;
    if (!(std > 0) || Math.abs(my - std) < 0.5) return u;
    u.g = Math.round(u.g * my / std * 10) / 10; u.mine = my;
    if (ml) u.label = u.label.replace(ml[0], `(${Math.round(my * kind.n)} ml)`);
    return u;
  }
  // v1.13: home cooking with more or less oil than the recipes in the tables (asked once on the Food tab): curries, sabzis, dals,
  // biryanis, pulaos, upma, poha and parathas from the Indian tables and GymDay's versions get 3 g more fat in 100 g, or up to 2 g less
  const OILY = /\b(curry|sabzi|sabji|subzi|masala|fry|stir|bhurji|kurma|korma|kootu|kuzhambu|poriyal|thoran|avial|aviyal|dal|daal|dhal|sambar|kadhi|kadai|kadhai|makhani|do ?pyaza|keema|chole|chana|channa|rajma|biryani|pulao|pulav|pilaf|fried rice|khichdi|khichri|upma|poha|paratha|parantha|thepla|bharta|bhartha|bhindi|baingan|aloo|gobi|palak|saag|methi|matar|mushroom|paneer|tadka|tarka|jeera rice|lemon rice|tamarind rice|pongal|vangi|bisi bele|sundal|bhujia)\b/i;
  const NOT_OILY = /\b(halwa|kheer|payasam|ladoo|laddu|burfi|barfi|jamun|jalebi|rasgulla|rasmalai|sandesh|mysore pak|sweet|chutney|raita|salad|soup|pickle|achar|juice|shake|lassi|chai|tea|coffee|pakora|pakoda|samosa|vada|wada|bonda|kachori|puri|poori|bhatura|bhature|chips|fritter|cutlet|tikki|roll|rolls|sandwich|pizza|burger|raw|boiled|steamed|powder|flour|mix|premix|plain|cooked|sprouted|sprouts|soaked|pancake|omelette|omelet|omlet|tart|biscuit|cookie|cake|fricassee|dosa|uttapam|cheese|pasta|noodles|chat masala|chaat masala|garam masala)\b/i;
  const OIL_WORD = { more: 'more oil than the recipe: 3 g more fat in 100 g', less: 'less oil than the recipe: less fat in 100 g' };
  function oilDelta(x) {
    const lvl = st().oil; if (lvl !== 'more' && lvl !== 'less') return 0;
    if (!(x.src === 1 || x.src === 6) || !OILY.test(x.name) || NOT_OILY.test(x.name) || !(x.f >= 1 && x.f <= 25)) return 0;
    return lvl === 'more' ? 3 : -Math.min(2, Math.round(x.f * 5) / 10);
  }
  // 1.35.2 (59): the amount a food starts at, as people eat it. The tables' first measure was often a cup of anything (a cup of
  // sugar: 802 kcal; of paneer: 736), one almond, a slice of mango, a tablespoon of cooked rice, an American 480 ml coffee or a
  // whole 1 kg packet of suji. [the measure, how many of it (0: one, or 100 g)]
  const SPOONY = /^(sugar|brown sugar|jaggery|gur|honey|salt|syrup|maple syrup|golden syrup|jam|jelly|marmalade|ketchup|tomato ketchup|tomato sauce|mayonnaise|mayo|mustard|vinegar|soy sauce|chil+i sauce|hot sauce|barbecue sauce|bbq sauce|peanut butter|almond butter|nutella|chocolate spread|butter|margarine|cream cheese|cream|whipped cream|sour cream|chocolate syrup|condensed milk|salad dressing)\b|\b(dressing|spread|syrup|ketchup|mayonnaise|chutney powder|podi|pickle|achar|relish)\b/i;
  const NOT_SPOON = /\b(chicken|paneer|naan|roti|cookies?|biscuits?|cakes?|bread|toast|sandwich|fish|mutton|rice|noodles|pasta|pizza|burger|popcorn|milk|lassi|tea|coffee|soup|chips|croissant|muffin|bun|roll|puff|chocolate bar|ice cream|candy)\b/i;
  const TSP1 = /^(sugar|brown sugar|jaggery|gur|salt)\b/i;
  const SPOON_OK = /\b(spread|butter|oil|ghee|sauce|dressing|syrup|honey|sugar|jaggery|jam|jelly|paste|powder|spices?|seeds?|herbs?|seasoning|salt|pepper|vinegar|essence|extract|bitters|cocoa|instant|gravy|stock|chutney|pickle|achar|relish|mustard|ketchup|mayonnaise|cream|yeast|baking|gelatine?|lard|dripping|margarine|tahini|hummus|dip|masala|podi|chilli|chili|garlic|ginger|juice|desiccated|grated|flax|chia|sesame|flour|breadcrumbs|batter|sprinkles)\b/i;
  const MEATY = /\b(chicken|mutton|lamb|goat|beef|pork|fish|prawns?|shrimps?|crab|lobster|paneer|tofu|cheese|turkey|salmon|tuna|meat|keema|mince|squid)\b/i;
  const DISHY = /\b(curry|gravy|masala|soup|stew|rice|salad|biryani|pulao|noodles?|pasta|dip|sauce|casserole|chowder|kurma|korma|stroganoff|with|and|sandwich|wrap|roll|pie|pizza|burger|spread|dressing|loaf|balls?|cake|kofta|bake|jalfrezi|handi|kadai|kadhai|makhani|lollipop|65|platter|sub|taco|burrito|quesadilla|omelet|omelette|nuggets|popcorn|fingers|strips)\b/i;
  const PIECE_U = /^1 (breast|thigh|drumstick|leg|wing|fillet|steak|cutlet|kebab|patty|chop|tikka|seekh|boti)\b/i;
  const MEAL_DISH = /\b(biryani|biriyani|pulao|pulav|fried rice|curd rice|lemon rice|tamarind rice|puliyodarai|puliyogare|tomato rice|coconut rice|jeera rice|ghee rice|khichdi|khichri|pongal|upma|uppuma|poha|aval|noodles|hakka|chow mein|kothu|bisi bele|vangi bath|chitranna|pasta|macaroni|sambar rice|sambar sadam|rasam rice|rasam sadam|dal rice|rajma chawal)\b/i;
  const NOT_MEAL = /\b(sweet|sakkarai|chakkara|kheer|payasam|raw|dry|powder|flour|mix)\b/i;
  const NOT_SIDE = /\b(halwa|kheer|payasam|ladoo|laddu|burfi|sweet|powder|flour|raw|leaves|paste|mix|premix|instant)\b/i;
  const SIDE_DISH = /\b(sambar|sambhar|rasam|saaru|charu|dal|daal|dhal|kootu|kuzhambu|kozhambu|curry|kurma|korma|gravy|kadhi|sabzi|sabji|poriyal|thoran|avial|aviyal|stew|masala)\b/i;
  function sensible(x, units, def) {
    const nm = x.name, u = units[def], gi = units.findIndex(v => v.gram);
    if (!u) return [def, 0];
    const hh = v => !v.gram && !v.ml && v.label !== 'oz' && !v.junk, find = re => units.findIndex(v => hh(v) && re.test(v.label));
    const us = USUAL45[x.id];                                   // 1.45: a usual amount of its own (a small bag of chips, 2 rusks, a can)
    if (us) { if (typeof us[0] === 'number') { if (gi >= 0) return [gi, us[0]]; } else { const i = find(us[0]); if (i >= 0) return [i, us[1] || 0]; } }
    // 1.40 (65): a dish eaten as the whole meal (biryani, fried rice, pulao, curd rice, khichdi, pongal, upma, poha, noodles)
    // starts at a plate, not a katori ("chicken biryani" was 120 g, 196 kcal); a curry, dal, sambar or rasam at a katori, not the
    // Indian table's own bowl (rasam was 390 g, sambar 257 g); an omelette at 2 eggs; dates at 3 (one was 100 g, about 12 dates)
    if (MEAL_DISH.test(nm) && !NOT_MEAL.test(nm) && /^1 (katori|cup|small bowl|bowl)\b/i.test(u.label) && u.g < 200) {
      const p = units.findIndex(v => hh(v) && /^1 (plate|bowl)\b/i.test(v.label) && v.g >= 150 && v.g <= 360); if (p >= 0) return [p, 0];      // 1.45: 150 (was 200)
    }
    if (SIDE_DISH.test(nm) && !MEAL_DISH.test(nm) && !NOT_SIDE.test(nm) && u.g > 200) { const k = find(/^1 katori\b/i); if (k >= 0) return [k, 0]; }
    if (/\b(omelet|omelette|omlet)\b/i.test(nm)) { const e = find(/^1 egg\b/i); if (e >= 0) return [e, 2]; }
    if (/^dates?\b/i.test(nm)) { const e = find(/^1 date\b/i); if (e >= 0) return [e, 3]; }
    // a pack's label with no serving size ("1 serving (100 g)"): its own small pack (a 22 g chocolate bar, not 100 g)
    if (x.src === 8 && /^1 serving\b/i.test(u.label) && u.g === 100) { const p = units.findIndex(v => hh(v) && /^1 pack\b/i.test(v.label) && v.g >= 5 && v.g <= 60); if (p >= 0) return [p, 0]; }
    // sugar, honey, jam, sauces, dressings, spreads: a spoon (sugar, jaggery and salt a teaspoon)
    if (SPOONY.test(nm) && !NOT_SPOON.test(nm) && !/^1 (tbsp|tablespoons?|tsp|teaspoons?|sachet|packet|individual|cube|portion|serving|pat)\b/i.test(u.label)) {
      const t = TSP1.test(nm) ? find(/^1 (tsp|teaspoons?)\b/i) : -1, i = t >= 0 ? t : find(/^1 (tbsp|tablespoons?)\b/i);
      if (i >= 0) return [i, 0];
    }
    // a whole packet of more than 250 g (a kilo of suji) or 600 kcal (200 g of thattai): one serving of it, else 100 g (15 g of ghee or oil)
    if (/^1 pack\b/.test(u.label) && (u.g > 250 || x.kcal * u.g / 100 > 600)) {
      const i = units.findIndex(v => hh(v) && !/^1 pack\b/.test(v.label)); if (i >= 0) return [i, 0];
      if (gi >= 0) return [gi, x.kcal >= 700 && /\b(oils?|ghee|butter|vanaspati|dalda)\b/i.test(nm) ? 15 : 0];
    }
    // a tablespoon of cooked rice or barley (the Australian table's first measure): a cup, katori or piece of it, else 100 g
    if (/^1 (tbsp|tablespoons?|tsp|teaspoons?)\b/i.test(u.label) && !SPOON_OK.test(nm) && !SPOONY.test(nm) && x.kcal < 500) {
      const i = find(/^1 (cup|katori|bowl|glass|piece|slice|serving|medium|small|large|whole|fruit|roti|egg|biscuit|bar)\b/i); return [i >= 0 ? i : gi >= 0 ? gi : def, 0];
    }
    // chicken, fish, paneer or tofu by the cup: a piece the table has (a breast, a fillet), cheese by the slice, else 100 g
    if (MEATY.test(nm) && !DISHY.test(nm) && /^1 cups?\b/i.test(u.label)) {
      const pc = find(PIECE_U); if (pc >= 0 && units[pc].g >= 25 && units[pc].g <= 250) return [pc, 0];
      const sl = /\bcheese\b/i.test(nm) && !/paneer|cottage/i.test(nm) ? find(/^1 slice\b/i) : -1; if (sl >= 0) return [sl, 0];
      if (gi >= 0) return [gi, 0];
    }
    // an American coffee shop's 480 ml "medium": a cup or a glass
    if (/^1 (medium|regular|large)\b/i.test(u.label) && u.g >= 400 && LIQ.test(nm)) { const i = units.findIndex(v => hh(v) && /^1 (cup|glass|mug|can)\b/i.test(v.label) && v.g <= 400); if (i >= 0) return [i, 0]; }
    // a slice of mango, one grape or berry: the fruit, or a cup of it
    if (/,\s*raw\b|\bfruit\b/i.test(nm) && /^1 (slice|chunk|piece|wedge|segment|berry|grape|cherry)\b/i.test(u.label) && u.g < 40) {
      const w = nm.split(/[ ,]/)[0].toLowerCase().replace(/(es|s)$/, ''), i = units.findIndex(v => hh(v) && new RegExp('^1 (' + w + '|fruit|medium|whole)\\b', 'i').test(v.label));
      const c = i >= 0 ? i : find(/^1 cups?\b/i); if (c >= 0) return [c, 0];
    }
    // one almond, peanut or raisin (under 3 g): about 12 g of them (10 almonds)
    if (hh(u) && u.g > 0 && u.g < 3) return [def, Math.min(30, Math.max(5, Math.round(12 / u.g / 5) * 5))];
    if (/^oats, raw$/i.test(nm) && /^1 cup\b/.test(u.label)) return [def, 0.5];          // a cup of raw oats is 80 g: half a cup
    if (/^cheese, paneer$/i.test(nm)) { const i = find(/^1 small katori\b/i); if (i >= 0) return [i, 0]; }      // paneer: 100 g, not one cube
    // 1.45: flax, chia, pumpkin or sunflower seeds by the cup (916 kcal): a tablespoon of them, 10 g
    if (/\bseeds?\b/i.test(nm) && x.kcal > 400 && /^1 cup\b/i.test(u.label)) { const i = find(/^1 (tbsp|tablespoons?)\b/i); return i >= 0 ? [i, 0] : gi >= 0 ? [gi, 10] : [def, 0]; }
    // 1.45: a soup or a drink a table gives no measure for: a bowl or glass of 250 g, not 100 g
    if (u.gram && x.src !== 7 && x.src !== 8 && x.kcal < 150 && LIQ.test(nm) && !/\b(powder|dry|dried|concentrate|condensed|mix|leaves|beans|granules|syrup|cordial)\b/i.test(nm)) return [def, 250];
    return [def, 0];
  }
  function dbFood(x) {
    const base = { kcal: x.kcal, p: x.p, c: x.c, f: x.f, fib: x.fib, cr: x.cr || 0 };       // per 100 g (v1.9.1: brands of creatine carry it)
    // 1.45 (72): carbs are counted without the fibre everywhere. The US tables' "carbohydrate, by difference" includes it; India's,
    // the UK's and Australia's tables give the carbohydrate a body can use. Calories stay the table's own.
    if (NW() && (x.src === 0 || x.src === 2) && x.fib > 0 && x.c > 0) base.c = Math.max(0, Math.round((x.c - x.fib) * 10) / 10);
    const od = oilDelta(x); if (od) { base.f = Math.round((base.f + od) * 10) / 10; base.kcal = Math.round((base.kcal + 9 * od) * 10) / 10; }
    const units = portionsOf(x.ps).map(u => ({ label: u.label, g: u.g, f: u.g / 100, mk: u.mk, mine: u.mine, alias: u.alias, junk: u.junk }));
    // 1.40 (65): a curry, dal, sambar or rasam measured only in a bowl of more than 200 g gets a katori of 150 g too
    if (NW() && SIDE_DISH.test(x.name) && !MEAL_DISH.test(x.name) && !NOT_SIDE.test(x.name) && !units.some(u => /\bkatori\b/i.test(u.label)) && units.some(u => u.g > 200 && /\bbowl\b/i.test(u.label))) {
      const k = mineUnit({ label: '1 katori', g: 150 }); units.splice(0, 0, { label: k.label, g: k.g, f: k.g / 100, mk: k.mk, mine: k.mine });
    }
    units.push({ label: 'g', g: 1, f: 0.01, gram: true });
    units.push({ label: 'oz', g: 28.35, f: 0.2835 });
    const dk = drinkKind(x);
    if (dk) {
      // 1.65: a drink, soup or rasam: ml before grams, with its own grams in a ml; each measure says its ml ("1 glass (250 ml)")
      const d = mlPerG(x, units);
      for (const u of units) {
        if (u.gram || u.label === 'oz') continue;
        const m = /\(\s*(?:about\s+)?([\d.]+)\s*ml\s*\)/i.exec(u.label), sp = /^1 (tbsp|tablespoons?)\b/i.test(u.label) ? 15 : /^1 (tsp|teaspoons?)\b/i.test(u.label) ? 5 : 0;
        if (m && +m[1] > 0) u.mlPer = +m[1]; else if (sp) u.mlPer = sp; else if (u.g >= 30) u.mlPer = Math.round(u.g / d);          // (a 2 g "serving" of a pack says grams)
      }
      units.splice(units.findIndex(u => u.gram), 0, { label: 'ml', g: d, f: d / 100, ml: true });
    } else if ((x.src !== 7 && LIQ.test(x.name)) || /drink|beverage|milk|juice|soup/i.test(DB.gr[x.gr] || '')) {      // a brand's name ("Filter Coffee" powder) doesn't make it a drink
      const floz = units.find(u => /^1 fl oz\b/.test(u.label)), cup = units.find(u => /^1 cup\b/.test(u.label));
      const gml = floz ? floz.g / 29.57 : cup ? cup.g / 240 : 1;
      if (gml > 0.8 && gml < 1.3) units.push({ label: 'ml', g: gml, f: gml / 100, ml: true });
    }
    let def = units.findIndex(u => /^1 (medium|regular)\b/i.test(u.label));
    // 1.35: a cooking fat's usual amount is a spoon, not its first measure (a cup of oil or ghee is about 1,960 kcal)
    if (def < 0 && x.kcal >= 700 && /\b(oils?|ghee|vanaspati|dalda)\b|^butter\b/i.test(x.name)) def = units.findIndex(u => /^1 (tbsp|tablespoon)\b/i.test(u.label));
    if (def < 0) def = units.findIndex(u => !u.gram && !u.ml && u.label !== 'oz' && !(u.junk && NW()) && !/typical serving/i.test(u.label));
    if (def < 0) def = units.findIndex(u => u.gram);            // no household measure in the table: 100 g
    let defQ = 0; if (NW()) [def, defQ] = sensible(x, units, def);
    if (dk && NW()) {
      // 1.65: measured, a drink starts in ml (its usual grams turned into ml: a 260 g can is 250 ml), else at 100 ml; and a can, bottle or
      // glass rather than one fluid ounce of beer or a soft drink (the US tables' first measure)
      const mi = units.findIndex(u => u.ml), d = mi >= 0 ? units[mi].g : 1;
      if (units[def] && units[def].gram && mi >= 0) { def = mi; defQ = defQ > 0 ? (defQ / d >= 100 ? Math.round(defQ / d / 25) * 25 : Math.max(5, Math.round(defQ / d / 5) * 5)) : 100; }
      else if (units[def] && /^1 fl oz\b/i.test(units[def].label) && x.kcal < 150) { const c = units.findIndex(u => /^1 (can|bottle|can or bottle|glass|cup|mug|tumbler)\b/i.test(u.label) && u.mlPer >= 150 && u.mlPer <= 500 && !u.junk); if (c >= 0) { def = c; defQ = 0; } }
    }
    if (NW()) { const ry = rawYield(x); if (ry) units.push({ label: 'g raw', g: ry, f: ry / 100, raw: true }); }      // 1.41: weighed raw
    const cu = x.cu >= 0 ? DB.cu[x.cu] : '';
    const note = x.src === 8 ? `Barcode ${x.id.slice(1)}. The pack's label as shared on Open Food Facts: check it against your pack, makers change recipes.` : x.note || '';
    return { fid: x.id, name: x.name, sub: [cu, DB.srcs[x.src]].filter(Boolean).join(' · '), tag: [cu && !String(SHORT[x.src] || '').startsWith(cu + ' ') ? cu : '', SHORT[x.src]].filter(Boolean).join(' · '), note: od ? (note ? note + ' ' : '') + `Your home cooking: ${OIL_WORD[st().oil]}.` : note, base, units, def, defQ, kind: 'db', per100: true, src: x.src, oil: od, dk };
  }
  // v1.13: the food in the tables that a photo line names ("Dal tadka, 1 katori" → Dal tadka), with its numbers for the grams the AI judged.
  // Only a confident match: most of the line's words are in the food's name, it is a dish as eaten (not raw, dry or a powder), and its
  // calories are not wildly different from the AI's (2.5 times or more either way means it is probably another food).
  const LSTOP = new Set(['scoop', 'scoops', 'can', 'cans', 'bottle', 'bottles', 'pack', 'packs', 'packet', 'packets', 'tin', 'tins', 'sachet', 'sachets', 'cube', 'cubes', 'with', 'and', 'the', 'some', 'small', 'medium', 'large', 'big', 'full', 'half', 'plate', 'plates', 'bowl', 'bowls', 'katori', 'katoris', 'cup', 'cups', 'glass', 'piece', 'pieces', 'pcs', 'slice', 'slices', 'serving', 'servings', 'tbsp', 'tsp', 'gms', 'grams', 'homemade', 'home', 'style', 'indian', 'fresh', 'hot', 'one', 'two', 'three', 'four', 'five', 'six',
    // v1.15: the amounts the photo reader writes into its lines ("Sambar with carrots and shallots, approx. 0.3 cup")
    'approx', 'approximately', 'about', 'around', 'roughly', 'estimated', 'est', 'portion', 'portions', 'handful', 'spoon', 'spoons', 'tablespoon', 'tablespoons', 'teaspoon', 'teaspoons', 'ladle', 'ladles', 'glasses', 'sized', 'size', 'nos', 'each', 'quarter', 'dish', 'food', 'item', 'meal', 'special', 'tasty', 'delicious', 'yummy', 'leftover', 'leftovers', 'litre', 'litres', 'liter', 'liters', 'ltr', 'ltrs', 'kilo', 'kilos', 'kgs', 'inch', 'inches']);
  const AMTW = new Set([...LSTOP, 'g', 'gm', 'ml', 'kg', 'of', 'a', 'an', 'x', 'no', 'pc', 'little', 'bit', 'few', 'seven', 'eight', 'nine', 'ten']);
  const isAmt = part => fold(part).replace(/\d+/g, ' ').split(' ').filter(Boolean).every(w => AMTW.has(w));     // "approx. 0.3 cup", "3 pieces", "2"
  const LPLAIN = new Set(['cooked', 'boiled', 'plain', 'white', 'steamed', 'average', 'prepared', 'regular', 'typical', 'edible', 'part',
    'restaurant', 'recipe', 'from', 'takeaway', 'homemade']);                 // v1.16: home or restaurant is a choice of version, not another food
  // v1.16: a food whose name starts with one of these is a part of a dish (the sauce of a pasta), never the dish a line names
  const PARTW = new Set('sauce gravy dressing dip topping spread seasoning stock broth batter dough paste marinade syrup icing frosting filling crust base'.split(' '));
  // vegetables a line may name that a dish in the tables calls "vegetables" ("Pasta with cream sauce and added vegetables")
  const VEGW = new Set('mushroom carrot pea bean capsicum pepper broccoli spinach corn onion tomato cabbage cauliflower zucchini brinjal eggplant okra beetroot potato'.split(' '));
  const lstem = w => (w.length > 4 && w.endsWith('es') && !w.endsWith('ses') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
  // v1.14: the everyday name of a food → the food in the list it means (the words matched alone pick a dish: "Curd" was a curd dip,
  // "Rice" a salted American rice, "Boiled egg" the white only). The key is the line's words without the plain ones, in order.
  const ALIAS = window.Fast.lazy(() => {          // (1.78, 23: made at the first search or line that is read, not when the app opens; ALIAS3 too)
    const o = {}, put = (name, keys) => keys.split('|').forEach(k => { o[k.split(' ').map(lstem).join(' ')] = name; });
    put('Curd (dahi) from toned milk', 'curd|dahi|yogurt|yoghurt|curd dahi|dahi curd|home curd|homemade curd|thayir|mosaru|perugu');
    put('Ponni rice, cooked', 'rice|sona masoori rice|ponni rice|chawal|sadam|annam|rice chawal');
    put('Egg, whole, boiled or poached', 'egg|hard egg|egg hard|whole egg');
    put('Paneer (cottage cheese)', 'paneer|cottage cheese|paneer cube');
    put('Kidney bean curry (Rajmah curry)', 'rajma|rajmah|rajma curry|rajma masala|rajma gravy|kidney bean curry');
    put('Chickpeas curry (Safed channa curry)', 'chole|chhole|chana masala|chole masala|channa masala|chana curry|chole curry|chickpea curry|kabuli chana curry');
    put('Oatmeal Porridge', 'oat|oatmeal|oat porridge|oatmeal porridge|oats porridge');
    put('Instant noodles, cooked (masala noodles, as made from a 70 g pack)', 'maggi|maggie|maggi noodle|maggi masala|maggi masala noodle|instant noodle|masala noodle|yippee|yippee noodle|top ramen');      // 1.35.2: "maggi" was a Japanese ramen bowl
    put('Peanuts', 'peanut|groundnut|moongfali|roasted peanut|peanut roasted');
    put('Ghee, clarified butter', 'ghee|cow ghee|desi ghee|pure ghee|clarified butter|neyyi|tuppa');      // 1.35: "ghee" was matched to a sweet fried in it
    put('Sunflower oil', 'oil|cooking oil|refined oil|refined sunflower oil');                               // 1.35: "oil" alone is the usual cooking oil
    put('Chai with milk and sugar (1½ tsp a cup)', 'tea|milk tea|masala tea|masala chai|chai|ginger tea|elaichi tea');
    put('Gulab jamen/jambu, homemade', 'gulab jamun|gulab jamoon');                 // v1.19: "jamun" alone is the fruit now (below)
    // v1.19: fresh Indian foods by the names a photo line or a person uses (keys are the words without the plain ones: "corn on the cob" → corn cob)
    put('Coconut water, tender (elaneer, nariyal pani, daab, ilaneer)', 'coconut water|tender coconut|tender coconut water|elaneer|ilaneer|eleneer|nariyal pani|nariyal paani|naariyal pani|daab|daab water|fresh coconut water|green coconut water|coconut water fresh|tender coconut drink');
    put('Buttermilk, masala chaas (salted and spiced: mattha, majjige, ghol)', 'buttermilk|chaas|chaach|chhach|chhachh|chhaas|masala chaas|masala buttermilk|spiced buttermilk|mattha|majjige|indian buttermilk|salted buttermilk|chaas buttermilk|buttermilk chaas|ghol');
    put('Neer mor (thin spiced buttermilk, moru, sambharam)', 'neer mor|moru|sambharam|nir mor|neermor');
    put('Sugarcane juice (ganne ka ras, karumbu juice, oos ras)', 'sugarcane juice|ganne ras|ganna juice|ganne juice|karumbu juice|cane juice|sugar cane juice|ganna ras|sugarcane');
    put('Mosambi juice, fresh, no sugar (sweet lime, sathukudi)', 'mosambi juice|sweet lime juice|musambi juice|mausambi juice|mosumbi juice|sathukudi juice|fresh mosambi juice');
    put('Mosambi (sweet lime, sathukudi, battayi), fruit', 'mosambi|musambi|mausambi|sweet lime|sathukudi|battayi');
    put('Nimbu pani, sweet and salted (shikanji, shikanjvi)', 'nimbu pani|nimbu paani|nimboo pani|shikanji|shikanjvi|lemon pani|masala nimbu pani');
    put('Nimbu pani, sweet (lemonade, nimbu sharbat)', 'nimbu sharbat|sweet nimbu pani|sweet lemon water');
    put('Nimbu pani, no sugar (lemon water)', 'lemon water|lime water|warm lemon water');
    put('Fresh lime soda, sweet', 'fresh lime soda|lime soda|nimbu soda|fresh lime');
    put('Goli soda / banta (sweet lemon soda)', 'goli soda|banta|banta soda|marble soda|lemon soda');
    put('Bhutta, roasted, with lemon and salt (desi corn on the cob)', 'bhutta|butta|roasted bhutta|bhutta roasted|roasted corn|corn cob|roasted corn cob|desi corn|masala bhutta|grilled corn|charcoal corn|corn roasted|grilled corn cob');
    put('Sweet corn cup with butter (masala corn, corn chaat)', 'corn chaat|masala corn|sweet corn cup|corn cup|butter corn|american corn cup|sweet corn chaat|butter sweet corn');
    put('Jamun (jambul, naval pazham, neredu, nerale)', 'jamun|jamun fruit|java plum|black plum|jambul|naval pazham|indian blackberry|jambolan|neredu');
    put('Sitaphal (custard apple, sharifa, seetha pazham)', 'custard apple|sitaphal|sitafal|sugar apple|sharifa|seetha pazham|seethaphal');
    put('Chikoo (sapota, chiku)', 'chikoo|chiku|sapota|sapodilla|chickoo');
    put('Kathal, ripe (jackfruit bulbs, chakka, palapazham, phanas)', 'jackfruit|ripe jackfruit|jackfruit bulb|kathal|chakka pazham|palapazham|phanas|jack fruit');
    put('Nungu (ice apple, tadgola, palm fruit, thati munjalu)', 'ice apple|nungu|tadgola|palm fruit|palmyra fruit|toddy palm fruit|thati munjalu');
    put('Amla (Indian gooseberry, nellikai, usirikaya)', 'amla|indian gooseberry|nellikai|nellikka|amla fruit|gooseberry');
    put('Fruit chaat (cut fruits with chaat masala and lemon)', 'fruit chaat|fruit chat|chaat fruit|cut fruit chaat|masala fruit');
    put('Jungle jalebi (ganga imli, kodukkapuli, Manila tamarind)', 'jungle jalebi|ganga imli|manila tamarind|kodukkapuli|vilayati imli');
    put('Ber (Indian jujube, bor, elanthai, regu pandu)', 'ber|indian jujube|ber fruit|elanthai|jujube|bor fruit');
    put('Shakarkandi, roasted (sweet potato, plain)', 'shakarkandi|roasted shakarkandi|roasted sweet potato|shakarkand|baked sweet potato');
    put('Shakarkandi chaat (roasted sweet potato with lemon and chaat masala)', 'shakarkandi chaat|sweet potato chaat|shakarkand chaat');
    put('Sweet lassi, thick (Punjabi lassi)', 'punjabi lassi|thick lassi|sweet lassi|meethi lassi|lassi sweet');
    put('Roasted chana (bhuna chana, phutana, futana)', 'roasted chana|bhuna chana|roasted gram|phutana|futana|roasted chickpea|chana roasted|roasted bengal gram');
    put('Murmura (puffed rice, mandakki, pori, kurmura)', 'murmura|puffed rice|mandakki|kurmura|muri|pori');
    put('Jhal muri (puffed rice with mustard oil, Kolkata)', 'jhal muri|jhalmuri|jhaal muri');
    put('Bhel puri', 'bhel|bhel puri|bhelpuri|bhel poori|bhel chaat');
    put('Singhara, raw (water chestnut, shingada)', 'singhara|water chestnut|shingada|singhada');
    put('Vada', 'vada|medu vada|uzhunnu vada|ulundu vadai|vadai|medhu vadai|urad vada');
    put('Rice kheer (Chawal ki kheer)', 'kheer|rice kheer|payasam|rice payasam|chawal kheer');
    put('Vegetable curry', 'vegetable curry|veg curry|mixed vegetable curry|mix veg|mixed veg|mixed vegetable|mixed vegetable sabzi|sabzi|subzi|sabji|mixed sabzi|vegetable sabzi|veg sabzi');
    put('Dal tadka (toor dal)', 'dal|daal|dhal|dal tadka|dal fry|yellow dal|toor dal|arhar dal|tuvar dal');
    put('Rice dal porridge (Chawal dal ki khichdi/khichri)', 'khichdi|khichri|khichadi|moong dal khichdi|dal khichdi');
    put('Rasam with tamarind (Puli rasam/ Chintapandu rasam/ Charu/Saaru)', 'rasam|puli rasam|tamarind rasam|tomato rasam|pepper rasam|saaru|charu|chaaru');
    put('Jeera rice with basmati rice', 'jeera rice|cumin rice|zeera rice');
    put('Rice, brown, wholegrain, boiled in unsalted water', 'brown rice|rice brown');
    put('Filter coffee with milk and sugar', 'coffee|filter coffee|milk coffee|kaapi|kapi|south indian coffee');
    put('Dates, dried, flesh and skin', 'date|dates|khajoor|khajur|dried date|dry date');
    put('Walnuts, kernel only', 'walnut|akhrot');
    put('Puri, homemade', 'poori|puri|puri bhaji|poori masala');
    put('Ladoo, round ball', 'ladoo|laddu|laddoo|besan ladoo|boondi ladoo');
    put('Paneer in butter sauce', 'paneer butter masala|paneer makhani|butter paneer|paneer butter');
    put('Butter chicken', 'butter chicken|chicken makhani|murgh makhani');
    // 1.40 (65): drinks and sweets whose names are numbers (bestRow writes them as words)
    put('#bd84072a3a', 'sevenup');
    put('#p7622201710606', 'fivestar|fivestar chocolate|cadbury fivestar');
    return o;
  }, true);
  // 1.40 (65): everyday words that picked the wrong food (typed, read from a photo, and first in the search), in the new ways
  const ALIAS3A = () => {
    const o = {}, put = (name, keys) => keys.split('|').forEach(k => { o[k.split(' ').map(lstem).join(' ')] = name; });
    put(PANEER, 'paneer|cottage cheese|paneer cube|fresh paneer|malai paneer|paneer piece');      // IFCT 2017, not the UK's 26 g protein
    put('#echicken65', 'chicken 65|chicken sixty five');                                  // a number in a dish's name: not 65 plates
    put('#iOSR076', 'gobi 65|gobhi 65|cauliflower 65');
    put('#epaneer65', 'paneer 65');
    put('#g9ce50a4f5', 'soya 65|soya chunk 65|meal maker 65');
    put('#g06668d122', 'milk|plain milk|toned milk|doodh|paal|hot milk|warm milk|cold milk|milk plain|boiled milk');        // was curd
    put('#u2710742', 'whey|whey protein|protein powder|protein shake|protein shakes|whey shake|whey shakes|whey isolate|protein scoop|whey protein shake');      // was whey soup
    put('#iASC144', 'idli|idly|plain idli|idli plain|steamed idli');                    // the Indian table's idli, a usual 40 g each (food_fix140.py)
    put('#g3393be52b', 'pongal|ven pongal|venn pongal|khara pongal|ghee pongal|pongal ghee|milagu pongal');      // was sweet pongal
    put('#g910063295', 'soya chunk|soya|meal maker|nutri nugget|soya nugget|soyabean chunk|soybean chunk|soya chunk boiled|boiled soya chunk');      // was fried Soya 65
    put('#u2707451', 'dry soya chunk|soya chunk dry|raw soya chunk|soya chunk raw|uncooked soya chunk');
    put('#g8d369252f', 'fish fry|fried fish|meen varuval|meen fry|fish tawa fry|tawa fish|fish varuval|fish fry tawa');      // was a UK fish stir-fry
    put('#g220244697', 'noodle|noodles|hakka noodles|veg noodles|hakka noodle|veg noodle|vegetable noodle|chow mein|chowmein|veg hakka noodle|veg chow mein');      // was Korean japchae
    put('#gb24c8cf0a', 'chicken noodles|chicken hakka noodles|chicken noodle|chicken hakka noodle|chicken chow mein');
    put('#ge883a1f42', 'egg noodles|egg hakka noodles|egg noodle|egg hakka noodle|egg chow mein');
    put('#g5a6855b37', 'gobi manchurian|cauliflower manchurian|gobhi manchurian|gobi manchurian dry|manchurian');      // was gobi 65
    put('#iBFP039', 'upma|rava upma|sooji upma|suji upma|semolina upma|uppuma|uppittu|uppumavu');      // was a US upma with 87 kcal in 100 g
    put('#k12-373', 'lassi|sweet lassi|meethi lassi|lassi sweet');      // was a thin salted lassi, 423 g
    put('#iASC022', 'salted lassi|namkeen lassi|salt lassi|lassi salted|chaas lassi');
    put('#g7a268a476', 'vada|vadai|medu vada|ulundu vada|ulundu vadai|uzhunnu vada|urad vada|medu vadai');      // was a 30 g US vada
    put('#u2707198', 'omelette|omelettes|omelet|omlet|egg omelette|plain omelette|masala omelette|onion omelette|omelette egg');      // was 389 kcal (about 5 tsp of oil)
    put('#u2709203', 'date|dates|khajoor|khajur|pericham pazham|dried date');                 // was 100 g (about 12 dates)
    put('#u2708616', 'pizza|cheese pizza|pizza slice|pizza piece|margherita pizza|margherita');      // 2 slices were 100 g
    put('#iBFP554', 'khichdi|khichri|khichadi|dal khichdi|moong dal khichdi');          // was a thin plain khichdi (57 kcal in 100 g)
    put('#g68ece3a10', 'pulao|pulav|veg pulao|vegetable pulao|veg pulav|pulao rice');   // was "with brown rice"
    put('#cmcd-aloo-tikki-burger', 'veg burger|aloo tikki burger|vegetable burger|aloo burger');
    put('#a13506004', 'chicken burger|crispy chicken burger');
    return o;
  };
  // 1.45 (72): about 45 more everyday words that picked the wrong food (see fix145b.py), in the new ways
  const ALIAS3B = o => {
    const put = (name, keys) => keys.split('|').forEach(k => { o[k.split(' ').map(w => lstem(fixW(w))).join(' ')] = name; });
    put('#u2709421', 'chips|potato chips|crisps|lays|lays chips|wafers|potato wafers|aloo chips');
    put('#u2709456', 'french fries|fries|finger chips|french fry');
    put('#u2707592', 'toast|toasted bread|bread toast');
    put('#g395b9af3e', 'cutlet|veg cutlet|vegetable cutlet');
    put('#u2707971', 'biscuit|marie|marie biscuit|tea biscuit|marie gold');
    put('#iASC428', 'cake|sponge cake|tea cake|cake slice');
    put('#iBFP483', 'pastry|cake pastry|cream pastry');
    put('#e145salad', 'salad|veg salad|vegetable salad|green salad|kachumber|mixed salad|cucumber salad|onion salad|side salad');
    put('#g09d23a6af', 'sprouts|moong sprouts|sprouted moong|sprout salad|sprouts salad|mung sprouts|sprouts chaat');
    put('#gd3493f383', 'mixture|madras mixture|south indian mixture|kara mixture');
    put('#g469927917', 'podi|idli podi|milagai podi|gunpowder|chutney powder|dosa podi');
    put('#iOSR105', 'puttu|rice puttu|arisi puttu|kerala puttu');
    put('#iASC219', 'avial|aviyal|aviyel');
    put('#iBFP269', 'bhindi|bhindi masala|bhindi fry|bhindi sabzi|bhindi sabji|okra fry|ladies finger fry|lady finger fry|vendakkai fry|vendakkai poriyal|ladies finger|lady finger');
    put('#iASC177', 'baingan bharta|baingan bhartha|baingan ka bharta|brinjal bharta|brinjal bhartha|bharta|bhartha|eggplant bharta');
    put('#echickentikka', 'chicken tikka|tikka chicken|murgh tikka');
    put('#iASC241', 'tandoori chicken|chicken tandoori|tandoori');
    put('#gd11ed066a', 'shawarma|chicken shawarma|shawarma roll|shawarma wrap');
    put('#u2707678', 'croissant|butter croissant');
    put('#u2709260', 'pineapple|pineapple slice|ananas');
    put('#u2709246', 'papaya|ripe papaya|papaya fruit');
    put('#u2709660', 'carrot|gajar');
    put('#u2709719', 'tomato|tamatar|thakkali');
    put('#k13-570', 'tofu|tofu cubes');
    put('#u2707654', 'bun|bread bun|pav|ladi pav|pao|dinner roll|bread roll');
    put('#u2710375', 'black coffee|coffee black|americano|coffee without milk|black filter coffee');
    put('#iASC008', 'lime juice|nimbu pani|nimbu paani|lemonade|limbu pani|lime water');
    put('#u2708461', 'granola');
    put('#a12511014', 'muesli');
    put('#u2710541', 'coke|coca cola|cocacola|pepsi|thums up|thumbs up|cola|soft drink|cool drink|fizzy drink|sprite|fanta|mirinda|limca|mountain dew');
    put('#u2710537', 'diet coke|coke zero|diet pepsi|pepsi black|zero coke|coke diet');
    put('#u2710756', 'red bull|redbull|energy drink|monster|sting');
    put('#k17-648', 'chocolate|milk chocolate|chocolate bar|dairy milk|cadbury dairy milk|cadbury');
    put('#s170187', 'walnut|akhrot');
    put('#s174981', 'rusk|toast rusk|tea rusk');
    put('#u2707429', 'papad|papadum|pappad|poppadom|roasted papad');
    put('#epaneertikkar', 'paneer tikka');
    put('#u2707903', 'brownie|chocolate brownie');
    put('#u2706460', 'fish curry|meen kuzhambu|meen curry|fish kuzhambu|fish gravy|meen kulambu');
    put('#k11-444', 'egg fried rice|egg rice');
    put('#g1baa217de', 'puri bhaji|poori bhaji|poori masala|puri masala|poori kizhangu|puri sabzi|poori sabji|puri aloo');
    put('#g2abf99746', 'pepper chicken|chicken pepper fry|pepper chicken fry|milagu kozhi');
    put('#u2707899', 'cookie');
    put('#e145dalrice', 'dal rice|dal chawal|paruppu sadam|paruppu rice|dal bhat');
    put('#e145rajmachawal', 'rajma chawal|rajma rice');
    put('#e145pavbhaji', 'pav bhaji|pao bhaji');
    put('#e145thali', 'thali|veg thali|north indian thali');
    put('#e145meals', 'meals|full meals|veg meals|south indian meals|mini meals|lunch meals|unlimited meals|sappadu');
    put('#u2707430', 'sambar|sambhar|sambar plain|vegetable sambar');          // 97, 86 and 49 kcal in the three tables: the middle one
    put('#ekulfir', 'kulfi|malai kulfi|kulfi stick');
    put('#u2709795', 'onion|raw onion');
    put('#u2709800', 'capsicum|bell pepper|shimla mirch|green capsicum');
    put('#u2709938', 'mushroom');
    put('#u2709249', 'peach');
    put('#u2709239', 'kiwi|kiwi fruit');
    put('#u2709231', 'cherry|cherries');
    put('#fE045', 'muskmelon|kharbuja|musk melon|cantaloupe');
    put('#gbd9a7156a', 'egg white|egg whites|boiled egg white');
    put('#u2705929', 'chicken|plain chicken|boiled chicken');
    put('#u2705968', 'grilled chicken|grilled chicken breast|chicken grilled|grill chicken');
    put('#g0f28c8509', 'mutton kuzhambu|mutton kulambu|goat curry');
    put('#g72eab165b', 'mutton|plain mutton|goat meat');
    put('#u2707527', 'pista|pistachio|pistachios');
    put('#u2707485', 'badam|almond|almonds');
    put('#u2710260', 'jaggery|gur|vellam|bellam');
    put('#k12-332', 'cream|fresh cream|malai');
    put('#u2705770', 'cheese slice|slice cheese|cheese slices|processed cheese');
    put('#u2705405', 'soy milk|soya milk');
    put('#u2707709', 'brown bread|wheat bread|atta bread');
    put('#u2708216', 'pop corn|popcorn');
    put('#iOSR014', 'kesari|rava kesari|kesari bath|sooji halwa|suji halwa|sheera|sooji ka halwa');
    put('#iBFP240', 'egg masala|egg gravy|muttai masala');
    put('#g320dd3e4e', 'mutton chukka|mutton sukka|mutton fry|mutton varuval|mutton pepper fry');
    put('#g809b37a86', 'keerai|greens|keerai masiyal|spinach poriyal');
    put('#g5d7ac9da9', 'paruppu|parupu|pappu');
    put('#g8d02974ff', 'mor|more|neer moru|majjiga');
    put('#gc66ddd907', 'badam kheer|badam paal');
    put('#ge7adb72b0', 'milk sweet');
    put('#gcad17f463', 'bread butter jam|butter jam bun|bun butter jam');
    put('#e145malt', 'horlicks|boost|bournvita|complan|milo|malt drink|health drink|malted milk|horlicks milk|boost milk|bournvita milk');
    put('#u2709240', 'lychee|litchi');
    put('#u2707899', 'cookies');
    put('#u2709786', 'garlic|poondu|lahsun');
    put('#k13-890', 'ginger|inji|adrak');
    // 1.80: found while the names of photographed foods were held against the list
    put('#ekheerr', 'kheer|payasam|paal payasam|pal payasam|rice payasam|arisi payasam|chawal ki kheer');          // was kheer kadam, a milk sweet (312 kcal in 100 g)
    put('#iASC285', 'semiya payasam|semiya kheer|seviyan kheer|vermicelli payasam|sevai payasam');
    put('#k11-998', 'fried papad|papad fried|fried appalam|appalam fried|deep fried papad|fried pappad');          // was grilled papad
    put('#a22204003', 'roasted almond|roasted almonds|almond roasted|roasted badam|badam roasted');          // was honey roasted
    put('#a24705010', 'green chilli|green chillies|green chilies|green chili|hari mirch|pachai milagai|raw green chilli');          // was a raita
    put('#iASC129', 'veg fried rice|vegetable fried rice|fried rice veg|fried rice vegetable');          // was the one with brown rice
    put('#a13406011', 'spring roll|spring rolls|veg spring roll|vegetable spring roll');          // was a Filipino meat roll
    put('#a19803005', 'milkshake|milk shake|strawberry milkshake|vanilla milkshake|chocolate milkshake|strawberry shake|vanilla shake|chocolate shake');          // was the fruit alone
    put('#iASC507', 'pickle|achar|achaar|oorugai|urugai|mango pickle|aam ka achar|mangai oorugai');          // was small onion pickle
    put('#iASC509', 'mixed pickle|mixed vegetable pickle|mix pickle|vegetable pickle');
    put('#iASC005', 'aam panna|aam ka panna|raw mango drink');          // was the fruit
    put('#g1ab1fa172', 'lemon tea|sulaimani');
    put('#u2710386', 'latte|cafe latte|coffee latte');          // was a matcha one
    put('#a11101003', 'green tea');
    put('#s173757', 'boiled chickpea|boiled chickpeas|chickpea boiled|boiled chana|boiled channa|chana boiled');
  };
  const ALIAS3 = window.Fast.lazy(() => { const o = ALIAS3A(); ALIAS3B(o); return o; }, true);
  // a usual amount for foods whose first measure isn't one: [the measure, how many] or [grams]
  const USUAL45 = { u2709421: [/^1 small single serving bag/i], u2709456: [110], u2707971: [/^1 cookie/i, 3], iASC219: [150], iASC177: [150], u2709260: [/^1 slice/i, 2], u2709246: [/^1 cup\b/i],
    u2710375: [/^1 cup \(8 fl oz\)/i], iASC008: [250], u2708461: [45], a12511014: [45], u2710541: [260], u2710537: [260], u2710756: [/^1 can or bottle \(8 fl oz\)/i], u2705629: [65], 'k17-648': [25],
    s170187: [/^1 oz \(14 halves\)/i], u2707512: [28], u2708216: [/^1 small single serving bag/i], s174981: [/^1 rusk/i, 2], iOSR014: [100], iASC244: [200], u2709238: [100], u2709631: [/^1 katori/i],
    u2706460: [/^1 katori/i], iOSR103: [/^1 pesarattu/i, 2], 'k11-444': [300], u2709719: [/^1 whole/i], iBFP269: [/^1 katori/i], u2709795: [50], u2709800: [60], u2709938: [/^1 katori/i], u2709231: [/^1 cherry/i, 10], gaa7b8330e: [/^100 g/i], g72eab165b: [/^100 g/i], u2705822: [100], u2705862: [100], u2705929: [100],
    u2710260: [5], 'k12-332': [15], u2705770: [/^1 slice/i], u2705704: [/^1 slice/i], 'k17-836': [25], a16802004: [30], u2709240: [/^1 lychee/i, 8], 'k13-890': [5] };
  const CHAIN2 = new Set(['burger', 'pizza', 'la', 'third', 'wow', 'taco', 'dunkin', 'baskin', 'cafe', 'biryani', 'madurai', 'hotel', 'the', 'k']);
  const NOUT = () => window.__calm !== false;          // 1.47: no eating out, no chains' own dishes (a logged one still opens)
  const isChainRow = x => (x.src >= 9 && x.src <= 12) || x.src === 14 || /^Restaurant chains: /.test((DB && DB.gr[x.gr]) || '');      // v1.34: the famous places too
  const RAWOK = /fruit|vegetable|nut|seed|salad|banana|apple|citrus|berr|melon|grape|tomato|lettuce|onion|carrot|cucumber|mango|orange/i;
  // v1.15: a line is tried as written without its brackets, then each name around a "/" ("Beetroot poriyal / stir-fry"), then the dish
  // before "with" ("Sambar with carrots and shallots") or before a comma, then what the brackets say; the first that finds a food wins
  let lastSure = false;                // v1.16: the last bestRow found the food itself (an alias, or every word with at most one more)
  const SAUCES = [[/\b(red|arrabbiata|arrabiata|marinara|napoletana) sauce\b/gi, 'tomato-based sauce'], [/\b(white|alfredo|bechamel|béchamel|cheese|creamy) sauce\b/gi, 'cream sauce'],
    [/\b(arrabb?iata|marinara|napoletana)\b/gi, 'in tomato-based sauce'], [/\balfredo\b/gi, 'in cream sauce']];       // "Penne alfredo" is a pasta in cream sauce
  // v1.15/1.16: the ways a line can be written, tried in order: each name around a "/" ("Beetroot poriyal / stir-fry") with what
  // comes after "with" as a detail that may or may not be in the food's name ("Sambar with carrots and shallots"); then the dish
  // before a comma or "in"; what the brackets say; the last word when it is a kind of dish. Only the first way may be a loose match,
  // and only a match of the first way is "sure".
  const stemsOf = t => [...new Set(fold(t).replace(/\b\d+(\.\d+)?\b/g, ' ').split(' ').filter(w => w.length > 2 && !LSTOP.has(w) && !/^\d/.test(w)).map(lstem))];
  // 1.40 (65): drinks and sweets whose names are numbers (a typed "7up" wasn't found; "5 star" was a Christmas star biscuit)
  const NUM_NAMES = [[/\b(7\s*-?\s*up|seven\s*up)\b/gi, 'sevenup'], [/\b(5|five)\s*-?\s*star\b/gi, 'fivestar']];
  function bestRow0(name, strict, opts) {
    lastSure = false;
    if (!DB) return null;
    let raw = String(name || ''); for (const [re, to] of SAUCES) raw = raw.replace(re, to);
    for (const [re, to] of NUM_NAMES) raw = raw.replace(re, to);
    const main = raw.replace(/\([^)]*\)/g, ' '), tries = [], seen = new Set();
    const add = (x, tail) => { x = String(x || '').trim(); if (x && !isAmt(x) && !seen.has(x)) { seen.add(x); tries.push([x, tail || []]); } };
    const alts = main.split('/').map(x => x.trim()).filter(Boolean);
    for (const a of alts) { const [hd, ...tl] = a.split(/\bwith\b/i); add(hd, stemsOf(tl.join(' '))); }
    for (const a of alts) { const hd = a.split(/\bwith\b/i)[0]; add(hd.split(',')[0]); add(hd.split(/\bin\b/i)[0].split(',')[0]); }
    (raw.match(/\(([^)]*)\)/g) || []).forEach(x => add(x.slice(1, -1)));
    const hw = lastWord(main.split(/\b(?:with|in)\b|,/i)[0]);                       // "Mushroom pasta in cream sauce" is a pasta
    if (hw && DISHW.has(hw)) add(hw);                                                  // "Mixed vegetable sambar" → sambar
    for (let i = 0; i < tries.length; i++) {
      const r = bestOne(tries[i][0], strict || i > 0, opts, hw, tries[i][1]); if (!r) continue;
      let sure = i === 0 && lastSure;
      if (!sure) for (let j = i + 1; j < tries.length; j++) { const r2 = bestOne(tries[j][0], true, opts, hw, []); if (r2 && r2.id === r.id && lastSure) { sure = true; break; } }
      lastSure = sure;
      return r;
    }
    return null;
  }
  // 1.63 (22): one food, many names. foodnames.js (window.FOOD_NAMES) holds the other names of dishes (a whole phrase) and the
  // regional words of ingredients and kinds of dish. The rule, in order: 1. the whole phrase is another name of a dish: the plain
  // name is looked up instead, and the match is sure; 2. otherwise today's matcher, and a sure match stays exactly as it was;
  // 3. otherwise each word found in the lists is swapped for the list's own and the line is tried again (then the ending
  // kuzhambu or sabzi as curry or poriyal), when the line has such a word: a food the matcher is sure of is taken, but as a guess, so
  // the line says "Check this", with what was typed; 4. otherwise what today's matcher gave. The search of the food list does the same with what it is asked for.
  const FN_DROP = new Set('g gm gms gram grams kg ml l litre litres liter liters cup cups bowl bowls katori katoris glass glasses plate plates piece pieces pc pcs slice slices tbsp tsp no nos x of a an one two three four five six half quarter small medium large big'.split(' '));
  const FNV = () => window.__v163 !== false && !!window.FOOD_NAMES && typeof window.FOOD_NAMES === 'object';
  let fnIdx = null, lastNm = null;                 // lastNm: how the last bestRow found its food by another name: { plain } (rule 1) or { tw } (rule 3, a guess)
  function fnIndex() {
    const src = window.FOOD_NAMES; if (!src) return null;
    if (fnIdx && fnIdx.src === src) return fnIdx;
    const dishes = new Map(), words = new Map(), tails = new Map();
    const eat = (m, o) => { for (const to of Object.keys(o || {})) for (const a of Array.isArray(o[to]) ? o[to] : []) { const k = fold(a); if (k && !m.has(k)) m.set(k, to); } };
    eat(dishes, src.dishes); eat(words, src.words); eat(tails, src.tails);
    return (fnIdx = { src, dishes, words, tails, retry: src.retry && typeof src.retry === 'object' ? src.retry : {} });
  }
  // what a line says without its brackets, numbers and amount words: "2 katori Mosaranna (home)" is "mosaranna"
  const fnPhrase = name => fold(String(name || '').replace(/\([^)]*\)/g, ' ')).split(' ').filter(w => w && !FN_DROP.has(w) && !/^\d+[a-z]{0,3}$/.test(w)).join(' ');
  const plainOf = name => { if (!FNV()) return ''; const ix = fnIndex(); return ix ? ix.dishes.get(fnPhrase(name)) || '' : ''; };
  // the phrase with the list's own words for the regional ones (a kind of dish only as the last word), then with its ending tried as
  // the endings that may be in the list instead (kuzhambu: curry; sabzi: curry, then poriyal). [] when no word of the line is one
  // of the lists' regional words: such a line is left to today's matcher.
  function fnSwaps(ix, name) {
    const ts = fnPhrase(name).split(' ').filter(Boolean); if (!ts.length) return [];
    let ch = 0;
    const sw = ts.map((t, i) => { const to = ix.words.get(t) || (i === ts.length - 1 ? ix.tails.get(t) : '') || ''; if (to && to !== t) { ch++; return to; } return t; });
    if (!ch) return [];
    const at = sw.length - 1, last = sw[at], out = [sw.join(' ')];
    for (const e of Array.isArray(ix.retry[last]) ? ix.retry[last] : []) out.push(sw.slice(0, at).concat(e).join(' '));
    return out.filter((x, i) => x && out.indexOf(x) === i && x !== ts.join(' '));
  }
  function bestRow(name, strict, opts) {
    lastNm = null;
    if (!FNV()) return bestRow0(name, strict, opts);
    const ix = fnIndex(), pl = ix ? ix.dishes.get(fnPhrase(name)) : '';
    if (pl) { const r = bestRow0(pl, strict, opts); if (r) { lastNm = { plain: pl }; return r; } }          // 1. another name of a dish
    const r0 = bestRow0(name, strict, opts), s0 = lastSure;
    if (r0 && s0) return r0;                                                                          // 2. today's matcher, sure
    if (ix) for (const c of fnSwaps(ix, name)) {                                                      // 3. the list's own words: a guess
      const r = bestRow0(c, strict, opts);
      if (r && lastSure) { lastSure = false; lastNm = { tw: fnPhrase(name) }; return r; }          // only a food the matcher is sure of; it stays a guess
    }
    lastSure = s0;                                                                                    // 4. today's result
    return r0;
  }
  function search(q, cu) {
    const L = search1(q, cu); if (!L.length || (L[0].src !== 8 && L[0].src !== 7)) return L;
    const S = [...new Set(sfWords(sfBare(q)))]; if (!S.length) return L;          // 1.80: the list's own food of that name before a packet ("Greek yogurt" was one maker's, "green tea" a pack of dry leaves)
    const i = L.slice(0, 40).findIndex(x => x.src !== 7 && x.src !== 8 && !isChainRow(x) && sfNames(x).some(G => sfIs(S, G, RAWOK.test(DB.gr[x.gr] || '')))); if (i > 0) { const M = L.slice(), x = M.splice(i, 1)[0]; M.unshift(x); return M; }
    return L;
  }
  function search1(q, cu) {
    if (!DB || !FNV()) return search0(q, cu);
    const ix = fnIndex(), pl = ix ? ix.dishes.get(fnPhrase(q)) : '';
    if (pl) return search0(pl, cu);                                                                   // another name of a dish: the plain name's foods
    const r = search0(q, cu);
    if (!ix || r.some(x => !x.near)) return r;
    for (const c of fnSwaps(ix, q)) {                                                                 // nothing has all the words: the list's own words
      const r2 = search0(c, cu);
      if (r2.some(x => !x.near)) { const seen = new Set(r2); return r2.concat(r.filter(x => !seen.has(x))); }
    }
    return r;
  }
  const DISHW = new Set('sambar sambhar rasam curry poriyal thoran kootu kuzhambu kurma korma dal daal rice biryani pulao khichdi pongal dosa idli uttapam roti chapati paratha sabzi sabji fry upma poha halwa kheer payasam salad soup raita chutney pickle vada bonda bajji pakora samosa roll sandwich burger pizza noodles pasta spaghetti penne macaroni fettuccine lasagna lasagne risotto wrap burrito taco stew porridge cake ladoo tikka kebab omelette bhurji'.split(' ').map(lstem));
  function lastWord(name) { const w = fold(name).replace(/\b\d+(\.\d+)?\b/g, ' ').split(' ').filter(x => x.length > 2 && !LSTOP.has(x) && !/^\d/.test(x)); return w.length ? lstem(w[w.length - 1]) : ''; }
  const VEGN = new Set(['vegetable', 'vegetabl', 'veg', 'veggie']);
  const SEASONW = new Set('salt pepper lemon lime chilli chili spice spices herb herbs coriander cilantro mint ketchup vinegar seasoning'.split(' ').map(lstem)), RICEW = lstem('rice');      // v1.21.5
  const PASTAW = new Set('penne spaghetti fettuccine fettucine macaroni fusilli linguine rigatoni farfalle noodle'.split(' ').map(lstem));
  // a food that is a part of a dish: its name starts with one ("Sauce, pasta, white") or its dish before "with" or a comma is one ("Spaghetti sauce with added vegetables")
  const isPart = nm => PARTW.has(lstem(nm.split(' ')[0])) || PARTW.has(lastWord(nm.split(/\bwith\b|,/)[0]));
  const MEATW = new Set('ham bacon beef pork meat meatball chicken turkey mutton lamb goat fish tuna salmon prawn shrimp crab sausage pepperoni egg'.split(' ').map(lstem));
  const DISH_NUM = /([a-z])\s*(65|555)\b(?!\s*(?:g|gm|gms|gr|grams?|kg|ml|l|litres?|liters?|oz|%|pcs?|pieces?|nos?|plates?|bowls?|cups?|katoris?|x)\b)/g;
  // 1.45 (72): the words a food is called by: its name and the other names in its brackets ("(ulundu vadai, urad vada)", "(dahi)"),
  // not what the brackets describe ("(Uzbek pilaf with lamb and carrots)", "(plate with 2 pav)": "carrot" was a plov, "pav" a misal)
  const DESCW = new Set('with and in of on over from for style plate about made per the or to no not without each usual plus kind type like served topped filled stuffed mixed using'.split(' '));
  function nameWords(x) {
    if (x.nw45) return x.nw45;
    const nm = String(x.name), out = new Set(fold(nm.replace(/\([^)]*\)/g, ' ')).split(' ').filter(w => w.length > 2 && !LSTOP.has(w)).map(lstem));
    for (const b of nm.match(/\(([^)]*)\)/g) || []) for (const seg of b.slice(1, -1).split(/[,;:\/]/)) {
      const ws = fold(seg).split(' ').filter(Boolean);
      if (ws.length && ws.length <= 4 && !/\d/.test(seg) && !ws.some(w => DESCW.has(w))) ws.filter(w => w.length > 2 && !LSTOP.has(w)).forEach(w => out.add(lstem(w)));
    }
    return (x.nw45 = out);
  }
  let firstIdx = null;
  function firstRows(w) {
    if (!firstIdx || firstIdx.db !== DB) {
      const m = new Map();
      for (const x of DB.list) { if (x.src === 7 || x.src === 8 || isChainRow(x)) continue; const k = lstem(fixW(fold(String(x.name).replace(/\([^)]*\)/g, ' ')).split(' ')[0] || '')); if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(x); } }
      firstIdx = { db: DB, m };
    }
    return (firstIdx.m.get(w) || []).slice().sort((a, b) => (b.pop ? 1 : 0) - (a.pop ? 1 : 0) || a.name.length - b.name.length).slice(0, 40);
  }
  function bestOne(name, strict, opts, hw, tail) {
    const out = !!(opts && opts.out);
    tail = (tail || []).filter(w => !LPLAIN.has(w));
    // 1.40 (65): 65 and 555 after a word (chicken 65, gobi 65), with no unit after them, are the dish's name, not an amount
    const q = fold(name).replace(DISH_NUM, '$1 x$2').replace(/\b\d+(\.\d+)?\b/g, ' ').replace(/\bx(65|555)\b/g, '$1');
    const words = [...new Set(q.split(' ').filter(w => (w.length > 2 || w === '65') && !LSTOP.has(w) && (!/^\d/.test(w) || w === '65' || w === '555')).map(fixW).map(lstem))];      // 1.42: misspellings
    if (!words.length) return null;
    const wk = words.filter(w => !LPLAIN.has(w) || (w === 'white' && words.includes('egg'))).join(' ');
    const dz = NW() && DIET_ALIAS[wk], dk = NW() && drinkAlias(wk), ak = dk || (dz && dz()) || (NW() && (ALIAS3()[wk] || ALIAS2[wk])) || ALIAS()[wk], al = ak && aliasRow(ak);
    // v1.21.5: plain rice is the alias for "rice", but a line that names foods after "with" ("Rice with soya chunks and vegetables",
    // "Rice with sambar") is the rice dish of them when the list has one: a rice whose name has every one of those foods.
    // Vegetables in general and seasonings (salt, lemon…) don't make a dish.
    const riceTail = al && words.length === 1 && words[0] === RICEW ? tail.filter(w => !words.includes(w) && !VEGW.has(w) && !VEGN.has(w) && !SEASONW.has(w)) : [];
    if (al && !riceTail.length) { lastSure = true; return al; }
    const all = words.concat(tail.filter(w => !words.includes(w)));
    const veg = all.some(w => VEGW.has(w)), part = PARTW.has(hw || words[words.length - 1]);      // the line itself is a sauce (or the like)
    const said = new Set(all), meatSaid = all.some(w => MEATW.has(w));
    const qw = new Set(fold(name + ' ' + tail.join(' ')).split(' ')), syn = new Set(); all.forEach(w => (SYN[w] || []).forEach(x => syn.add(lstem(fold(x)))));
    const lw = hw && DISHW.has(hw) && words.includes(hw) ? hw : words.length >= 2 && DISHW.has(words[words.length - 1]) ? words[words.length - 1] : '';
    const has = (nw, w) => nw.has(w) || (SYN[w] || []).some(y => nw.has(lstem(fold(y)))) || (VEGW.has(w) && [...VEGN].some(v => nw.has(v))) || (PASTAW.has(w) && nw.has('pasta'));
    let best = null, bs = -1e9, bq = null;
    const cands = search0(words.join(' '), -1).slice(0, 80), ids = new Set(cands.map(x => x.id));
    if (NW() && words.length === 1) for (const x of firstRows(words[0])) if (!ids.has(x.id)) { ids.add(x.id); cands.push(x); }      // 1.45: "carrot" looks at Carrots, raw too
    const more = q2 => { if (q2) for (const x of search0(q2, -1).slice(0, 40)) if (!ids.has(x.id)) { ids.add(x.id); cands.push(x); } };
    if (veg || tail.length) more(all.filter(w => !VEGW.has(w)).join(' '));            // "with added vegetables" for a mushroom pasta
    if (all.some(w => PASTAW.has(w))) more(all.map(w => (PASTAW.has(w) ? 'pasta' : w)).filter(w => !VEGW.has(w)).join(' '));      // spaghetti, penne… are pasta in the tables
    for (const x of cands) {
      if (x.src === 8 || x.src === 7) continue;                                       // packets and brands only by their own name
      const nm = fold(x.name), cw = nm.split(' ').filter(w => w.length > 2 && !LSTOP.has(w)).map(lstem), nw = NW() ? nameWords(x) : new Set(cw);
      const mw = new Set(fold(String(x.name).replace(/\([^)]*\)/g, ' ')).split(' ').filter(w => w.length > 2 && !LSTOP.has(w)).map(lstem));      // without the other names in brackets
      if (isChainRow(x)) { if (NOUT()) continue; const n0 = nm.split(' '), chain = n0.slice(0, CHAIN2.has(n0[0]) ? 2 : 1); if (!chain.every(w => qw.has(w))) continue;      // a chain's dish only when the line names the chain
        if (NW()) { const cs = chain.map(w => lstem(fixW(w))); if (!words.some(w => !cs.includes(w) && has(nw, w))) continue; } }      // 1.45: and a word of the dish ("pista" was Pista House's sweet)
      if (/\begg (white|yolk)\b/.test(nm) && !/\b(white|yolk)\b/.test(q)) continue;      // an egg is the whole egg
      if (!part && isPart(nm)) continue;                                                 // v1.16: a sauce only when the line is a sauce
      if (lw && !has(nw, lw)) continue;
      const hit = words.filter(w => has(nw, w)).length, cover = hit / words.length, opt = tail.filter(w => !words.includes(w) && has(nw, w)).length;
      if (cover < 0.6) continue;
      const rawOk = RAWOK.test(DB.gr[x.gr] || '');                                    // fruit, vegetables and nuts are eaten raw
      if (/\b(raw|uncooked|dry|dried|powder|flour|mix|premix|instant|frozen|canned)\b/.test(nm.replace(rawOk ? /\braw\b/g : /^$/, ' ')) && !/\b(raw|dry|dried|powder|salad|instant)\b/.test(q)) continue;
      // words the line didn't say count against a food, except the plain ones ("white, cooked" rice is just rice); meat it didn't say, more
      const ex = [...mw].filter(w => !said.has(w) && !LPLAIN.has(w) && !syn.has(w) && !(rawOk && w === 'raw') && !(veg && VEGN.has(w)) && w !== 'added' && !(VEGN.has(w) && all.some(v => VEGN.has(v))));
      const extra = ex.length, meat = meatSaid ? 0 : ex.filter(w => MEATW.has(w)).length;
      if (strict && (cover < 1 || extra > (words.length >= 2 ? 1 : 0))) continue;      // v1.14: by name alone, only the food itself ("Dates" is not a date chutney)
      // v1.16: eaten out, the restaurant version of a dish; at home, the home-made one
      const rest = /\b(restaurant|takeaway|take away)\b/.test(nm), home = /\b(home recipe|homemade|home made)\b/.test(nm);
      const sc = (NW() && words.every(w => has(mw, w)) ? 1.2 : 0) + cover * 10 - extra * 0.6 - meat * 2.4 + opt * 2 + (cover === 1 && !extra ? 1 : 0) + (x.pop ? 1.5 : 0) + ([1, 6, 9, 10, 11].includes(x.src) ? 0.8 : 0) + (out ? (rest ? 1.2 : home ? -0.6 : 0) : (home ? 1.2 : rest ? -0.6 : 0)) - (/\b(ready to heat|frozen meal|diet)\b/.test(nm) ? 1 : 0);
      if (sc > bs) { bs = sc; best = x; bq = { cover, extra }; }
    }
    if (al) {                                                                           // v1.21.5: the rice dish, or plain rice after all
      const bw = best && new Set(fold(best.name).split(' ').filter(w => w.length > 2 && !LSTOP.has(w)).map(lstem));
      if (!(best && riceTail.every(w => has(bw, w)) && lastWord(String(best.name).split(/\bwith\b|,|\(/i)[0]) === RICEW)) { lastSure = true; return al; }
    }
    if (best) lastSure = bq.cover === 1 && bq.extra <= 1;
    return best;
  }
  // v1.16: the AI only says what a food is and how much; its numbers are never used. Every line gets a food from the list: the match
  // above, or the closest guess (sure: false, so the line says "Check this" and offers the closest foods). No grams: the food's own
  // first portion. Very far from what the AI thought it was (4×): probably another food, so also "Check this".
  function guessRow(name, opts) {
    const main = String(name || '').replace(/\([^)]*\)/g, ' ');
    const ws = fold(main).replace(/\b\d+(\.\d+)?\b/g, ' ').split(' ').filter(w => w.length > 2 && !LSTOP.has(w) && !LPLAIN.has(w) && !/^\d/.test(w));
    for (const w of ws.slice().reverse()) { const r = bestOne(w, true, opts, ''); if (r) return r; }   // the dish word first ("pasta"), then the rest
    return search0(ws.join(' '), -1).find(x => x.src !== 7 && x.src !== 8 && (x.src < 9 || x.src > 12) && !(NW() && isChainRow(x)) && !isPart(fold(x.name))) || null;
  }
  const firstGrams = f => { const d = (f.units || [])[f.def]; if (NW() && d && d.g > 0 && (d.gram || f.defQ > 0)) return d.g * (f.defQ > 0 ? f.defQ : d.gram ? 100 : 1); const u = d && !d.gram && !d.ml && d.g > 0 ? d : (f.units || []).find(u => !u.gram && !u.ml && u.label !== 'oz' && u.g > 0); return u ? u.g : 100; };
  function lineFood(name, g, opts) {
    if (!DB) return null;
    opts = opts || {};
    let best = bestRow(name, false, opts), sure = lastSure;
    const nm = best ? lastNm : null;                                                           // 1.63 (22): found by another name (plain), or a guess from the words typed (tw)
    if (!best) { best = guessRow(name, opts); sure = false; }
    if (!best) return null;
    const f = dbFood(best), grams = g > 0 ? g : firstGrams(f), v = {}, match = sure;          // match (v1.20): the name alone matched surely
    for (const m of ['kcal', 'p', 'c', 'f', 'fib']) v[m] = num(f.base[m]) * grams / 100;
    if (!(g > 0) || (opts.ai > 0 && (v.kcal > opts.ai * 4 || v.kcal * 4 < opts.ai))) sure = false;      // 4×: the AI guesses low, but not that low
    const out = { name: best.name, fid: best.id, src: best.src, g: grams, v, sure, match };
    if (nm && nm.tw) out.tw = nm.tw; else if (nm && nm.plain) out.pl = nm.plain;
    return out;
  }
  // 1.80: the list's food that IS the one named, or null. A food read from a photo (typed or said, too) then takes the list's numbers for 100 g, as when
  // it is picked by hand ("Greek yogurt" had two). Stricter than a typed line: the words said are exactly one of the food's names, in any order (its name,
  // a name beside a "/", one in its brackets), or the whole name has a food of its own in the by-hand tables ("roti", "curd"). How it is cooked counts, and so
  // does everything beside it: "Pickle" is not small onion pickle, a whey shake not its powder, yogurt with honey not yogurt. o.per: the reader's own numbers
  // for 100 g: a food far away from them isn't the same one, and of two foods with the name (a light and a milky tea) the nearer one is it
  const SF_EASY = new Set('plain homemade home style regular average typical simple normal fresh hot cooked prepared recipe usual restaurant takeaway small medium large big edible part nfs'.split(' ')), SF_JOIN = new Set('and with the of from in for made'.split(' '));
  const sfWords = t => fold(String(t || '')).split(' ').filter(w => w.length > 1 && !/^\d/.test(w) && !SF_JOIN.has(w)).map(fixW).map(lstem);
  const sfBare = t => (/\bjuice\b/i.test(t) ? String(t).replace(/\b(?:no|without|no added|without added) sugar\b|\bunsweetened\b|\b100 ?%/gi, ' ') : String(t || ''));          // a juice is without sugar unless it says so
  // a name as groups: each group is one word, or words beside a "/" that mean the same ("Chapati/Roti")
  const sfGroups = t => sfBare(t).replace(/&/g, ' ').split(/[\s,;:]+/).filter(Boolean).map(w => w.split('/').map(sfWords).filter(l => l.length)).filter(g => g.length).map(g => g.map(l => l.join(' ')));
  function sfNames(x) {          // [the name as groups, whether its plain words ("plain", "cooked") may go unsaid]
    if (x.sf80) return x.sf80; const nm = String(x.name), out = [[sfGroups(nm.replace(/\([^)]*\)/g, ' ')), 1]];
    // the other names in its brackets; what follows a ";" or a ":" there is what it is made of ("(thecha; green chilli, garlic)")
    for (const b of nm.match(/\(([^)]*)\)/g) || []) for (const seg of b.slice(1, -1).split(/[;:]/)[0].split(',')) { const ws = fold(seg).split(' ').filter(Boolean); if (ws.length && ws.length <= 4 && !/\d/.test(seg) && !ws.some(w => w !== 'with' && DESCW.has(w))) out.push([sfGroups(seg), 0]); }
    return (x.sf80 = out.filter(g => g[0].length));
  }
  const sfSame = (a, b) => a === b || (SYN[a] || []).some(y => lstem(fold(y)) === b) || (SYN[b] || []).some(y => lstem(fold(y)) === a);
  // S: the words said (stems); a name of a food of the list is it when each says every word of the other. raw: fruit, vegetables and nuts are raw without saying so
  const sfIs = (S, [G, main], raw) => {
    const easy = w => SF_EASY.has(w) || (raw && (w === 'raw' || w === 'whole')), S1 = S.filter(w => !easy(w)), G1 = main ? G.filter(g => !g.every(easy)) : G;
    return (G1.length ? G1 : G).every(g => g.some(a => S.some(s => sfSame(s, a)))) && (S1.length ? S1 : S).every(s => G.some(g => g.some(a => sfSame(s, a))));
  };
  function sameFood(name, opts) {
    if (!DB) return null; const o = opts || {}, per = o.per || {}, k = num(per.kcal), rawOf = x => RAWOK.test(DB.gr[x.gr] || ''), kc = x => num(dbFood(x).base.kcal);
    const said = [String(name || '').replace(/\([^)]*\)/g, ' ')], own = x => x && x.src !== 7 && x.src !== 8 && !isChainRow(x);
    for (const b of String(name || '').match(/\(([^)]*)\)/g) || []) { const ws = fold(b).split(' ').filter(Boolean); if (ws.length >= 2 && ws.length <= 4 && !/\d/.test(b) && !ws.some(w => DESCW.has(w))) said.push(b.slice(1, -1)); }
    const near = (x, r, d) => { const v = kc(x); return !(k > 0) || Math.abs(v - k) <= d || (v > 0 && v <= k * r && k <= v * r); };
    const far = x => { const b = dbFood(x).base; return !(k > 0) ? 0 : (4 * Math.abs(num(b.p) - num(per.p)) + 4 * Math.abs(num(b.c) - num(per.c)) + 9 * Math.abs(num(b.f) - num(per.f))) / Math.max(20, (k + num(b.kcal)) / 2); };          // how unlike its numbers are, as a share of its calories
    for (const t of said) {
      const S = [...new Set(sfWords(sfBare(t)))]; if (!S.length) continue; const is = x => own(x) && sfNames(x).some(G => sfIs(S, G, rawOf(x)));
      let r = bestRow(t, false, o); const sure = lastSure, nm = lastNm;          // the food the line gets by hand
      if (r && !(own(r) && near(r, 2, 40) && (is(r) || (sure && nm && nm.plain) || (sure && S.length && (() => { const wk = S.filter(w => !LPLAIN.has(w)).join(' '), ak = wk && (drinkAlias(wk) || (DIET_ALIAS[wk] && DIET_ALIAS[wk]()) || ALIAS3()[wk] || ALIAS2[wk] || ALIAS()[wk]), al = ak && aliasRow(ak); return !!al && al.id === r.id; })())))) r = null;
      if (r && far(r) <= 0.3) return r;
      const L = search0(S.join(' '), -1).slice(0, 60).filter(x => is(x) && near(x, 1.45, 25)).sort((a, b) => far(a) - far(b) || (b.pop ? 1 : 0) - (a.pop ? 1 : 0)), n = L[0];
      if (r) return n && n.id !== r.id && far(n) < far(r) / 2 ? n : r; if (n) return n;
    }
    return null;
  }
  // 1.45 (72): a typed line with more than one food: "podi dosa with 100 ml sambar", "3 chapati with 150 g chicken curry", "idli and
  // sambar", "bread with butter". Each food is its own line with its own amount (what came after "with" was dropped and its amount
  // went to the first food). The line stays whole when the list has that dish itself: a food whose name has the words after
  // "with"/"and" too and starts with the dish typed ("Chai with milk and sugar", "Plain dosa with sambar and chutney", "Sweet and
  // sour chicken"; not "Pudding, bread & butter" for bread with butter). Words that only describe the dish stay with it ("with
  // less oil", "with vegetables", "with white sauce"). Ghee, butter, oil, sugar or honey with no amount is a teaspoon, said in the line.
  const TP_MOD = new Set('extra less more little light lite without added some bit skin bone bones boneless filling stuffing topping toppings gravy ice hot cold warm thick thin spicy mild sweet plain fresh salt'.split(' ').map(lstem));
  const TP_WET = new Set('oats oat oatmeal porridge cornflakes cereal muesli dalia daliya kanji kanjee tea chai coffee kaapi shake milkshake smoothie malt cocoa bournvita horlicks boost complan milo lassi'.split(' ').map(lstem));
  const TP_LIQ = new Set('milk water'.split(' ').map(lstem));
  const TP_TSP = new Set('ghee butter oil sugar jaggery honey malai nei vennai makhan'.split(' ').map(lstem));
  const TP_PHRASE = [[/\bmac\s*(?:and|n|&|'n'?)\s*cheese\b/gi, 'macaroni and cheese'], [/\bpb\s*(?:and|n|&)\s*j\b/gi, 'peanut butter and jelly sandwich']];
  const tpAmt = s => /\d|[½¼¾⅓⅔]/.test(s) || /\b(half|quarter|one|two|three|four|five|six|an?)\b/i.test(s);
  const tpStems = t => [...new Set(fold(t).replace(/\b\d+(\.\d+)?\b/g, ' ').split(' ').filter(w => w.length > 2 && !LSTOP.has(w) && !/^\d/.test(w)).map(fixW).map(lstem))];
  const tpHas = (nw, w) => nw.has(w) || (SYN[w] || []).some(y => nw.has(lstem(fold(y)))) || [...nw].some(n => (SYN[n] || []).some(y => lstem(fold(y)) === w));
  function typedParts(line) {
    let s = String(line || '').replace(/\s+/g, ' ').trim(); if (!DB || !s) return s ? [s] : [];
    for (const [re, to] of TP_PHRASE) s = s.replace(re, to);
    const segs = [], re = /\s+(along with|served with|with|w\/|and|aur|n)\s+/gi; let last = 0, m, join = '';
    while ((m = re.exec(s))) { segs.push({ j: join, t: s.slice(last, m.index).trim() }); join = /^(and|aur|n)$/i.test(m[1]) ? 'and' : 'with'; last = m.index + m[0].length; }
    segs.push({ j: join, t: s.slice(last).trim() });
    const parts = segs.filter(x => x.t); if (parts.length < 2) return [s];
    // 1.47: when every part plainly names an everyday food, they are separate foods ("2 parotta with chicken salna" was one salna)
    if (window.__calm !== false && window.Staples && !window.Staples.forLine(s) && parts.every(x => window.Staples.forLine(x.t))) return parts.map((x, i) => (i && !tpAmt(x.t) && tpStems(x.t).length === 1 && TP_TSP.has(tpStems(x.t)[0]) ? '1 tsp ' + x.t : x.t));          // ghee on a roti: a teaspoon
    // the list has this dish itself
    if (!parts.slice(1).some(x => tpAmt(x.t))) {
      const r = bestRow(s, false, {});
      if (r) {
        const nm = String(r.name), nw = new Set(tpStems(nm)), head = new Set(tpStems(nm.replace(/\([^)]*\)/g, ' ').split(/\bwith\b|,/i)[0]));
        const first = tpStems(parts[0].t), tails = parts.slice(1).map(x => tpStems(x.t));
        // joined by "and": only a dish whose own name has those two words around its "and" ("sweet and sour", "macaroni and cheese")
        const seq = fold(nm.replace(/&/g, ' and ')).split(' ').filter(Boolean).map(w => lstem(fixW(w))), eq = (x, w) => x === w || tpHas(new Set([x]), w);
        const pair = (a, b) => !!a && !!b && seq.some((x, i) => eq(x, a) && seq[i + 1] === 'and' && eq(seq[i + 2] || '', b));
        const ands = parts.every((x, i) => i === 0 || x.j !== 'and' || pair(tpStems(parts[i - 1].t).slice(-1)[0], tails[i - 1][0]));
        // a count of pieces ("2 idli with sambar and chutney") is not a count of plates: the dish needs that measure itself
        const uwm = tpAmt(parts[0].t) ? /\b(katori|cup|bowl|plate|piece|slice|glass|roti|chapati|idli|dosa|egg|tbsp|tablespoon|tsp|teaspoon|serving|scoop|cube|can|bottle|pack|sachet)/i.exec(parts[0].t) : null;
        const measure = !uwm || dbFood(r).units.some(u => !u.gram && !u.ml && new RegExp('\\b' + uwm[1], 'i').test(u.label));
        if (ands && measure && first.length && first.every(w => tpHas(nw, w)) && first.some(w => tpHas(head, w)) && tails.every(ws => ws.length && ws.every(w => tpHas(nw, w)))) return [s];
      }
    }
    const out = [parts[0].t];
    for (const p of parts.slice(1)) {
      const ws = tpStems(p.t), amt = tpAmt(p.t), back = () => { out[out.length - 1] += (p.j === 'and' ? ' and ' : ' with ') + p.t; };
      if (!amt && (!ws.length || ws.every(w => TP_MOD.has(w) || VEGN.has(w) || SEASONW.has(w)) || PARTW.has(lastWord(p.t)))) { back(); continue; }      // it describes the dish
      if (!amt && ws.length === 1 && TP_LIQ.has(ws[0]) && TP_WET.has(lastWord(out[out.length - 1].split(/\bwith\b/i)[0]))) { back(); continue; }      // porridge with milk, tea with milk: made with it
      if (!amt && ws.length === 1 && TP_TSP.has(ws[0])) { out.push('1 tsp ' + p.t); continue; }
      if (!amt && !bestRow(p.t, false, {})) { back(); continue; }                                    // not a food of the list: left as it was
      out.push(p.t);
    }
    return out;
  }
  // the chain a typed line names with a dish ("A2B podi dosa", "podi dosa at A2B"): the first word of its dishes in the list (two
  // for Burger King, Pizza Hut…). A word that is also a food ("Chutneys") only at the start of the line.
  let chainKeys = null;
  function chainOf(name) {
    if (!DB) return '';
    if (!chainKeys || chainKeys.db !== DB) {
      const m = new Map(); for (const x of DB.list) if (isChainRow(x)) { const n0 = fold(x.name).split(' '), k = n0.slice(0, CHAIN2.has(n0[0]) ? 2 : 1).join(' '); if (k.length >= 3) m.set(k, (m.get(k) || 0) + 1); }
      chainKeys = { db: DB, m, common: new Map() };
    }
    const t = ' ' + fold(name).replace(/\b\d+(\.\d+)?\b/g, ' ').replace(/\s+/g, ' ').trim() + ' '; let best = '';
    const common = k => { const c = chainKeys.common; if (!c.has(k)) c.set(k, !k.includes(' ') && DB.list.some(x => !isChainRow(x) && x.src !== 8 && (x.key + ' ').includes(' ' + lstem(k)))); return c.get(k); };
    for (const [k, n] of chainKeys.m) if (n >= 2 && k.length > best.length && t.includes(' ' + k + ' ') && (t.startsWith(' ' + k + ' ') || !common(k))) best = k;
    return best && tpStems(sansChain(name, best)).length ? best : '';
  }
  const sansChain = (name, k) => String(name || '').replace(new RegExp('\\b' + String(k).split(' ').join("\\W*") + "(?:'s)?(?![a-z0-9])", 'i'), ' ').replace(/\s+\b(at|from|in|of)\s*$/i, ' ').replace(/\s+/g, ' ').trim();
  const isChain = fid => { const x = DB && DB.byId.get(fid); return !!x && isChainRow(x); };
  // the numbers of a food the person picked, for the line's grams
  function valuesAt(fid, g) {
    const x = DB && DB.byId.get(fid); if (!x) return null;
    const f = dbFood(x), grams = g > 0 ? g : firstGrams(f), v = {};
    for (const m of ['kcal', 'p', 'c', 'f', 'fib']) v[m] = num(f.base[m]) * grams / 100;
    return { name: x.name, fid: x.id, g: grams, v };
  }
  // the closest foods for a line, for "Check this": the pick first, then the list's own search for its words (no packets or chains)
  function altsFor(name, opts, fid) {
    if (!DB) return [];
    let nm0 = String(name || ''); for (const [re, to] of SAUCES) nm0 = nm0.replace(re, to);
    const main = nm0.replace(/\([^)]*\)/g, ' ');
    const ws = fold(main).replace(/\b\d+(\.\d+)?\b/g, ' ').split(' ').filter(w => w.length > 2 && !LSTOP.has(w) && !/^\d/.test(w));
    const hw = lastWord(main.split(/\b(?:with|in)\b|,/i)[0]), partOk = PARTW.has(hw);
    const names = new Set(), out = [], seen = new Set(fid ? [fid] : []), push = x => { if (x && !seen.has(x.id) && !names.has(x.name) && x.src !== 7 && x.src !== 8 && (x.src < 9 || x.src > 12) && (partOk || !isPart(fold(x.name)))) { seen.add(x.id); names.add(x.name); out.push(x); } };
    if (fid && DB.byId.get(fid)) names.add(DB.byId.get(fid).name);
    push(bestRow(name, false, opts)); push(guessRow(name, opts));
    for (const x of search(ws.join(' '), -1).slice(0, 30)) { push(x); if (out.length >= 6) break; }
    if (out.length < 6 && ws.some(w => PASTAW.has(lstem(w)))) for (const x of search(ws.map(w => (PASTAW.has(lstem(w)) ? 'pasta' : w)).join(' '), -1).slice(0, 30)) { push(x); if (out.length >= 6) break; }
    if (out.length < 6) { const h = lastWord(main.split(/\b(?:with|in)\b|,/i)[0]); if (h) for (const x of search(h, -1).slice(0, 20)) { push(x); if (out.length >= 6) break; } }
    return out.slice(0, 6).map(x => ({ id: x.id, name: x.name, kcal: Math.round(num(dbFood(x).base.kcal)) }));
  }
  function searchList(q) {
    if (!DB || !String(q || '').trim()) return [];
    return search(q, -1).filter(x => x.src !== 8).slice(0, 8).map(x => ({ id: x.id, name: x.name, kcal: Math.round(num(dbFood(x).base.kcal)) }));
  }
  function tableFor(name, g, aiKcal, opts) {
    if (!DB || !(g > 0)) return null;
    const best = bestRow(name, false, opts); if (!best) return null;
    const f = dbFood(best), k = g / 100, v = {};
    for (const m of ['kcal', 'p', 'c', 'f', 'fib']) v[m] = num(f.base[m]) * k;
    if (aiKcal > 0 && (v.kcal > aiKcal * 2.5 || v.kcal * 2.5 < aiKcal)) return null;
    return { name: best.name, fid: best.id, src: best.src, g, v, oil: f.oil || 0 };
  }
  // v1.14: a food logged by its name only (typed, a web answer, a photo line the list couldn't count) gets the list's food of that
  // name for its vitamins and minerals: { fid, name, g } with the grams its calories make (the calories stay as logged). Not for a
  // name that is several foods ("Rice, dal, sabzi"), and not when the grams would be past belief.
  function nameFor(name, kcal) {
    if (!DB || !(kcal > 0) || /\b(whey|protein|shake|supplement|powder|capsules?|tablets?|gainer)\b/i.test(name)) return null;     // supplements are logged as supplements
    const parts = String(name || '').replace(/\([^)]*\)/g, ' ').replace(/\bwith\b.*$/i, ' ').split(/,|\+|&|\band\b/i).map(x => x.trim()).filter(x => x && !isAmt(x));
    if (parts.length !== 1) return null;                                    // several foods in one name ("Rice, dal, sabzi")
    const best = bestRow(parts[0], true); if (!best) return null;
    const per = num(dbFood(best).base.kcal); if (!(per >= 5)) return null;
    const g = kcal / per * 100; if (!(g >= 1 && g <= 2500)) return null;
    return { fid: best.id, name: best.name, g: Math.round(g) };
  }
  // a photo line (or a typed food, a web answer) whose numbers aren't the list's: its name's food, for vitamins and minerals. With
  // grams, only a food whose calories for those grams are near its own (else it is probably another food); without, nameFor.
  function matchLine(o) {
    if (!DB || o.fid || !(num(o.kcal) > 0)) return o;
    delete o.mfid; delete o.mg;
    if (num(o.g) > 0) { const t = tableFor(o.name, num(o.g), num(o.kcal)); if (t) { o.mfid = t.fid; o.mg = Math.round(num(o.g)); } return o; }
    const m = nameFor(o.name, num(o.kcal)); if (m) { o.mfid = m.fid; o.mg = m.g; }
    return o;
  }
  // v1.14: the app's own numbers for what was logged without a food from the list, once for each entry (rc). A photo meal's lines
  // that have grams get the list's calories, protein, carbs, fat and fibre for those grams (the lines are what the AI saw, the
  // numbers are the app's); every other line, and a typed food or a web answer, keeps its calories and gets its name's food for
  // vitamins and minerals. Returns how many photo lines got new numbers. A meal whose total was set by hand keeps it.
  const RC = 4;                         // v1.15: entries counted by v1.14 (rc 1) are tried again with the better matching; v1.16 (rc 3): no AI numbers left; v1.21.5 (rc 4): rice with soya chunks, sambar, curd or ghee is that rice dish
  function fixEntry(e) {
    if (!e || (e.rc || 0) >= RC || e.src === 'left') return 0;
    let ch = 0;
    if (Array.isArray(e.items) && e.items.length && !e.fid) {
      const sum0 = e.items.reduce((a, x) => a + Math.round(num(x.kcal)), 0), whole = Math.abs(sum0 - num(e.kcal)) <= 2;
      for (const x of e.items) {
        if (x.pk || x.how) continue;                                         // the person picked this food themselves; v1.26: or it was worked out from its nutrients or a pack's label
        // v1.16: every line from the food list, matched again (1.14 and 1.15 sometimes took a sauce for the dish). A line without
        // grams (before 1.12) keeps its calories, as grams of the list's food.
        let t = whole ? lineFood(x.name, num(x.g), { out: !!(e.out || e.at), ai: num(x.kcal) }) : null;
        if (t && !(num(x.g) > 0) && num(x.kcal) > 0 && t.v.kcal > 0) t = Object.assign(valuesAt(t.fid, t.g * num(x.kcal) / t.v.kcal), { sure: false });
        if (t) {
          const was = x.fid, k0 = Math.round(num(x.kcal));
          for (const k of ['kcal', 'p', 'c', 'f', 'fib']) { const v = k === 'kcal' ? Math.round(t.v.kcal) : r1(t.v[k]); if (v > 0 || k === 'kcal') x[k] = v; else delete x[k]; }
          x.fid = t.fid; x.g = Math.round(t.g); delete x.mfid; delete x.mg; delete x.tw; if (t.sure) { delete x.chk; delete x.fn; } else { x.chk = 1; x.fn = t.name; if (t.tw) x.tw = t.tw; }
          if (was !== x.fid || k0 !== x.kcal) ch++;
        } else if (!x.fid && !x.mfid) matchLine(x);
      }
      if (ch) {
        e.kcal = e.items.reduce((a, x) => a + Math.round(num(x.kcal)), 0);
        for (const k of ['p', 'c', 'f', 'fib']) { const v = r1(e.items.reduce((a, x) => a + num(x[k]), 0)); if (v > 0) e[k] = v; else delete e[k]; }
      }
    } else if (!e.fid && num(e.kcal) > 0 && e.name) matchLine(e);
    e.rc = RC;
    return ch;
  }
  // a meal's leftovers follow its lines' new numbers (each part keeps its share)
  function fixLeft(ids) {
    for (const lv of D.food || []) {
      if (lv.src !== 'left' || !lv.left || !Array.isArray(lv.left.parts)) continue;
      let ch = false;
      for (const p of lv.left.parts) {
        if (!ids.has(p.of) || p.item == null) continue;
        const e = D.food.find(x => x.id === p.of), x = e && e.items && e.items[p.item]; if (!x) continue;
        const s = num(p.share); if (!(s > 0)) continue;
        for (const k of ['kcal', 'p', 'c', 'f', 'fib']) p[k] = r1(num(x[k]) * s);
        if (x.fid || x.mfid) { p.fid = x.fid || x.mfid; const g = num(x.g) > 0 ? num(x.g) : num(x.mg); if (g > 0) p.g = Math.round(g * s); }
        ch = true;
      }
      if (ch) {
        lv.kcal = -Math.round(lv.left.parts.reduce((a, p) => a + num(p.kcal), 0));
        for (const k of ['p', 'c', 'f', 'fib']) { const v = r1(lv.left.parts.reduce((a, p) => a + num(p[k]), 0)); if (v > 0) lv[k] = -v; else delete lv[k]; }
      }
    }
  }
  const needsFix = e => e && (e.rc || 0) < RC && e.src !== 'left' && !e.sp && (Array.isArray(e.items) && e.items.length ? !e.fid : !e.fid && num(e.kcal) > 0 && !!e.name);
  let fixing = null;
  // every entry still to do; past photo meals whose calories change are said once, with Undo
  function recount() {
    if (fixing) return fixing;
    if (!(D.food || []).some(needsFix)) return Promise.resolve(0);
    fixing = loadDb().then(async () => { try {
      const todo = D.food.filter(needsFix); if (!todo.length) return 0;
      const before = new Map(todo.map(e => [e.id, JSON.parse(JSON.stringify(e))])), lefts = D.food.filter(e => e.src === 'left').map(e => [e, JSON.parse(JSON.stringify(e))]);
      let kcal0 = 0, kcal1 = 0; const meals = [];
      for (let i = 0; i < todo.length; i++) {                              // a few at a time, so the screen never stalls
        const e = todo[i], k0 = num(e.kcal), n = fixEntry(e); if (n) { kcal0 += k0; kcal1 += num(e.kcal); meals.push(e.id); }
        if (i % 4 === 3) await new Promise(r => setTimeout(r, 0));
      }
      if (meals.length) fixLeft(new Set(meals));
      S.save(true);
      if (A.top().name === 'calories') A.rerender();
      if (meals.length) {
        const d = Math.round(kcal1 - kcal0), say = `${meals.length} photo meal${meals.length === 1 ? '' : 's'} recounted from the food list${d ? ` · ${d > 0 ? '+' : '−'}${n0(Math.abs(d))} kcal in all` : ''}`;
        const undo = window.Motion && window.Motion.undoToast;
        if (undo) undo(say, () => {
          for (const e of D.food) { const b = before.get(e.id); if (b && meals.includes(e.id)) { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, b, { rc: RC }); (e.items || []).forEach(matchLine); } }
          for (const [e, b] of lefts) if (D.food.includes(e)) { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, b); }
          S.save(true); if (A.top().name === 'calories') A.rerender();
        }); else toast(say);
      }
      return meals.length;
    } finally { fixing = null; } }, () => { fixing = null; return 0; }).catch(() => 0);
    return fixing;
  }
  // the table each food comes from, short, for lists. 1.36 (16): plain words, not codes (USDA, INDB, AU, FAO, ICMR-NIN)
  const SHORT = ['US table', 'Indian table', 'US table', 'UK table', 'Australian table', 'West African table', "GymDay's estimate", 'Checked label', 'Packet',
    "Chain's numbers", "Chain's numbers", 'Partly estimated', 'Estimate', 'Measured in India', 'Partly estimated'];
  const myId = id => 'y:' + id, recId = id => 'r:' + id, supId = id => 'n:' + id;
  // v1.27 Your usual portion: the amount of a food the person chose themselves, the middle one of their last 12 in 120 days:
  // foods added from the list, My foods or a scan with an amount, and photo or typed lines whose grams they typed or picked
  // (gw). Grams the AI estimated are never learned from. At least 3 are needed. { g, n } or null.
  let usualMemo = null, usualKey = '';
  function usualMap() {
    const last = D.food[D.food.length - 1], key = D.food.length + ':' + (last ? last.id + ':' + (last.u || 0) : '');
    if (usualMemo && usualKey === key) return usualMemo;
    const since = Date.now() - 120 * 86400000, by = new Map(), add = (fid, g, t) => { if (!fid || !(g > 0)) return; if (!by.has(fid)) by.set(fid, []); by.get(fid).push([t, g]); };
    for (const e of D.food) {
      if (!(e.t >= since)) continue;
      if (Array.isArray(e.items) && e.items.length) { for (const x of e.items) if (x.gw) add(x.fid || x.kf, num(x.g), e.t); }
      else if (e.fid && (e.src === 'list' || e.src === 'my' || e.src === 'scan')) add(e.fid, num(e.g), e.t);
    }
    const out = new Map();
    for (const [fid, a] of by) { if (a.length < 3) continue; const g = a.sort((x, y) => y[0] - x[0]).slice(0, 12).map(x => x[1]).sort((x, y) => x - y); out.set(fid, { g: Math.round(g[Math.floor((g.length - 1) / 2)]), n: g.length }); }
    usualMemo = out; usualKey = key; return out;
  }
  const usual = fid => (fid ? usualMap().get(fid) || null : null);
  function myFood(m) {
    const base = { kcal: num(m.kcal), p: num(m.p), c: num(m.c), f: num(m.f), fib: num(m.fib), cr: num(m.cr) };       // per serving
    const units = [{ label: m.per || '1 serving', f: 1, g: m.g > 0 ? m.g : 0 }];
    if (m.g > 0 && m.pack > 0 && Math.abs(m.pack - m.g) >= 0.6) units.push({ label: '1 pack', g: m.pack, f: m.pack / m.g });          // 1.21.1: a scanned packet's size
    if (m.g > 0) { units.push({ label: 'g', g: 1, f: 1 / m.g, gram: true }); units.push({ label: 'oz', g: 28.35, f: 28.35 / m.g }); }
    return { fid: myId(m.id), name: m.name, sub: m.code ? 'My foods · barcode ' + m.code : m.lab ? 'My foods · from its label' : 'My foods', base, units, def: 0, kind: 'my', code: m.code || '', doubt: m.doubt ? 1 : 0, hx: Array.isArray(m.hx) ? m.hx : null };
  }
  function recipeFood(r) {
    const n = Math.max(1, num(r.serves) || 1), tot = recipeTotal(r), base = times(tot, 1 / n);
    const units = [{ label: '1 serving', f: 1 }, { label: `whole recipe (${fmtQ(n)} serving${n === 1 ? '' : 's'})`, f: n }];
    if (r.cooked > 0) { const per = r.cooked / n; units[0].g = per; units.push({ label: 'g', g: 1, f: 1 / per, gram: true }); }
    return { fid: recId(r.id), name: r.name, sub: `My recipe · ${r.items.length} ingredient${r.items.length === 1 ? '' : 's'}`, base, units, def: 0, kind: 'recipe' };
  }
  function suppFood(sp) {
    const base = { kcal: num(sp.kcal), p: num(sp.p), c: num(sp.c), f: num(sp.f), fib: num(sp.fib), cr: num(sp.cr) };
    const units = [{ label: sp.serv || '1 serving', f: 1, g: sp.g > 0 ? sp.g : 0 }];
    if (sp.g > 0) units.push({ label: 'g', g: 1, f: 1 / sp.g, gram: true });
    return { fid: supId(sp.id), name: suppName(sp), sub: KIND[sp.kind] || 'Supplement', base, units, def: 0, kind: 'supp' };
  }
  // a product from Open Food Facts: per 100 g when the label gives it, otherwise per serving
  function offFood(p) {
    const has100 = p.per100 && p.per100.kcal != null, base = Object.assign(zero(), has100 ? p.per100 : p.perServ || {});
    const units = [];
    if (has100) {
      if (p.servG > 0) units.push({ label: p.serv ? `serving (${p.serv})` : `serving (${g1(p.servG)} g)`, g: p.servG, f: p.servG / 100 });
      const pg = qtyG(p.qty); if (pg > 0 && !(p.servG > 0 && Math.abs(pg - p.servG) < 0.6)) units.push({ label: '1 pack', g: pg, f: pg / 100 });          // 1.21.1: the whole packet
      units.push({ label: 'g', g: 1, f: 0.01, gram: true }); units.push({ label: 'oz', g: 28.35, f: 0.2835 });
    } else units.push({ label: p.serv ? `serving (${p.serv})` : '1 serving', f: 1, g: p.servG || 0 });
    const from = { shared: 'GymDay users', usda: 'USDA', web: 'Found on the web', same: 'Same product, another pack' }[p.src] || 'Open Food Facts';      // 1.60 (1.65.1: same)
    return { fid: 'o:' + p.code, name: p.name, sub: from + (p.code ? ' · ' + p.code : ''), base, units, def: 0, kind: 'off', per100: has100, off: p };
  }
  // an entry with no food behind it (typed, a photo): the same again
  function againFood(e) {
    return { fid: '', name: e.name, sub: 'Same as ' + (e.src === 'ai' || e.src === 'photo' ? 'the photo' : 'before'), base: { kcal: e.kcal || 0, p: e.p || 0, c: e.c || 0, f: e.f || 0, fib: e.fib || 0, cr: e.cr || 0 }, units: [{ label: e.per && !/same as/.test(e.per) ? e.per : 'as before', f: 1 }], def: 0, kind: 'again', from: e };
  }
  function foodById(fid) {
    if (!fid) return null;
    const [k, id] = [fid.slice(0, 2), fid.slice(2)];
    if (k === 'y:') { const m = D.myFoods.find(x => String(x.id) === id); return m ? myFood(m) : null; }
    if (k === 'r:') { const r = D.recipes.find(x => String(x.id) === id); return r ? recipeFood(r) : null; }
    if (k === 'n:') { const s = D.supps.find(x => String(x.id) === id); return s ? suppFood(s) : null; }
    if (DB) { const x = DB.byId.get(fid); return x ? dbFood(x) : null; }
    return null;
  }

  // =====================================================================================================
  // Logging
  // =====================================================================================================
  function entryOf(food, q, ui, meal, t) {
    const u = food.units[ui] || food.units[0], v = times(food.base, u.f * q);
    const e = { id: S.uid(), t: t || stampMeal(meal), meal, name: String(food.name || 'Food').slice(0, 80), kcal: Math.max(0, Math.round(v.kcal)) };
    for (const k of ['p', 'c', 'f', 'fib', 'cr']) { const x = r1(v[k]); if (x > 0) e[k] = x; }
    if (food.fid) e.fid = food.fid;
    e.q = Math.round(q * 1000) / 1000; e.un = u.label;          // (u is the store's 'last changed' stamp on every record)
    if (u.g > 0) e.g = Math.round(u.g * q * 10) / 10;
    e.per = amountText(q, u);
    e.src = { db: 'list', my: 'my', recipe: 'recipe', supp: 'supp', off: 'scan', again: (food.from && food.from.src) || 'typed' }[food.kind] || 'list';
    if (food.kind === 'off') { e.b = food.base; e.uf = u.f; e.ul = food.units.map(x => [x.label, r1(x.f * 1000) / 1000, x.g || 0]); }
    { const hx = V163() && (food.kind === 'off' || food.kind === 'my') ? food.hx || (food.off && food.off.hx) : null; if (Array.isArray(hx) && hx.some(v => v != null)) e.hx = hx.slice(0, 3); }          // 1.63: the label's sugars, saturated fat and salt in 100 g
    if (food.kind === 'again' && food.from && food.from.pic) e.pic = food.from.pic;
    if (food.kind === 'again' && food.from && Array.isArray(food.from.items) && food.from.items.length) {      // v1.14: a photo meal again keeps its foods
      const k = u.f * q;
      e.items = food.from.items.map(x => { const o = { name: x.name, kcal: Math.round(num(x.kcal) * k) }; for (const m of ['p', 'c', 'f', 'fib']) if (num(x[m]) > 0) o[m] = r1(num(x[m]) * k);
        for (const m of ['g', 'mg']) if (num(x[m]) > 0) o[m] = Math.round(num(x[m]) * k); if (x.fid) o.fid = x.fid; if (x.mfid) o.mfid = x.mfid; if (V163() && Array.isArray(x.hx)) o.hx = x.hx.slice(0, 3); return o; });
      if (food.from.rc) e.rc = food.from.rc;
    }
    return e;
  }
  function unitText(u) { if (!u) return ''; if (u.raw) return 'g raw'; if (u.gram) return 'g'; if (u.ml) return 'ml'; if (u.label === 'oz') return 'oz'; return u.label.replace(/^1 pack\b/, '1 whole packet').replace(/^1 /, ''); }
  const plural = w => (/(ss|sh|ch|x|z)$/i.test(w) ? w + 'es' : /s$/i.test(w) ? w : /[^aeiou]y$/i.test(w) ? w.slice(0, -1) + 'ies' : w + 's');
  function amountText(q, u) {
    if (!u) return fmtQ(q);
    if (u.raw) return `${g1(q)} g raw (${g1(u.g * q)} g cooked)`;            // 1.41: weighed raw
    if (u.gram || u.ml || u.label === 'oz') return `${g1(q)} ${unitText(u)}`;
    // 1.21.1: "2 servings", "2 whole packets"; a size already in the name ("serving (250 ml)") is said once, as the total
    let name = unitText(u); const pm = name.match(/\s*\((?:about\s+)?([\d.,]+)\s*(g|ml)\)\s*$/i), ml = !!pm && /ml/i.test(pm[2]);          // 1.35.2: “(about 160 g)” too, so it isn't said twice
    if (pm && u.g > 0) name = name.slice(0, pm.index);
    if (q > 1) name = name.replace(/^(serving|whole packet)\b/, '$1s');
    // 1.65: in ml, the number the measure's own label says ("1 glass (250 ml)" weighing 258 g is 250 ml, not 258), or a drink's ml
    const mlTot = V165() ? (u.mlPer > 0 ? u.mlPer * q : ml ? num(String(pm[1]).replace(/,/g, '')) * q : 0) : 0;
    if (mlTot > 0) name = name.replace(/\s*\([^)]*\bfl oz\b[^)]*\)/i, '');          // "1 can (12 fl oz)" says its ml once: "1 can (355 ml)"
    const g = mlTot > 0 ? ` (${g1(mlTot)} ml)` : u.g > 0 ? ` (${g1(u.g * q)} ${ml ? 'ml' : 'g'})` : '';
    if (NW() && q > 1 && /^1 /.test(u.label)) name = name.replace(/^([^,(]*?)([a-z]+)(\s*)(?=$|[,(])/i, (m0, pre, w, sp) => (/^(katori|tsp|tbsp|oz|fl|g|ml|kg|nfs|medium|small|large|regular)$/i.test(w) ? m0 : pre + plural(w) + sp));      // 1.35.2 (59): 2 rotis, 3 idlis, 2 rumali rotis
    return /^1 /.test(u.label) || /^(serving|whole|as before)/.test(u.label) ? `${fmtQ(q)} ${name}${g}` : `${fmtQ(q)} × ${name}${g}`;
  }
  function log(e) { D.food.push(e); S.save(true); if (NW()) twice(e); return e; }
  // an entry's food again, measured the way it was (for changing it)
  function foodOfEntry(e) {
    if (e.b && e.ul) return { fid: e.fid, name: e.name, sub: 'Open Food Facts', base: e.b, units: e.ul.map(x => ({ label: x[0], f: x[1], g: x[2], gram: x[0] === 'g' })), def: 0, kind: 'off', hx: Array.isArray(e.hx) ? e.hx : null };
    const f = e.fid ? foodById(e.fid) : null;
    return f && e.ob && typeof e.ob === 'object' ? ownOn(f, e.ob) : f;          // 1.47: logged with your own numbers for it (a favourite's). 1.80: ob is also the oil of one dish ('less'): that opened with 0 kcal
  }

  // =====================================================================================================
  // Daily targets: from a goal and the everyday-burn estimate, with safe limits, or typed
  // =====================================================================================================
  // 1.79: a fourth goal, Gain weight
  const GOALS = [['lose', 'Lose a little'], ['keep', 'Keep my weight'], ['gain', 'Gain muscle'], ['bulk', 'Gain weight']];
  const plan = () => st().kcPlan || null;
  const ageNow = () => (C.ageNow ? C.ageNow() : 0);
  // what a day like the last two weeks uses: everyday burn plus the average a day that workouts and activities added
  function upkeep(t) { const u = upkeepParts(t); return u ? u.m : null; }
  // v1.21.10: in its parts: the everyday burn, and what the last 14 days' workouts and activities added, as an average a day
  function upkeepParts(t) {
    const base = C.everyday ? C.everyday(t || Date.now()) : null; if (base == null) return null;
    // 1.36 (1): the 14 days before the day began, the same all day long (it moved with the clock, and today's own workout raised
    // today's target after it), and a past day's own 14 days on Insights
    const d0 = dayStartOf(t || Date.now()), from = d0 - 14 * DAY, ws = D.sessions.filter(s => s.start >= from && s.start < d0), sps = (D.sports || []).filter(x => x.t >= from && x.t < d0);
    // 1.46: an activity over a workout's minutes counts them once here too (Calories.dupOff; nothing comes off in the old ways)
    const wsB = ws.map(s => { const b = C.burnOf(s); return { s, b, add: b.net || 0 }; });
    const sp = C.actBurn && C.addOf ? sps.reduce((a, x) => { const b = C.actBurn(x), add = C.addOf(b, x, C.everyday(x.t), false); return a + add - (C.dupOff ? C.dupOff({ x, b, add }, wsB).off : 0); }, 0) : 0;     // v1.17: activities too
    const wsAdd = wsB.reduce((a, x) => a + x.add, 0), extra = (wsAdd + sp) / 14;
    return { base, extra, wsN: ws.length, spN: sps.length, wsAdd, spAdd: sp, m: Math.round((base + extra) / 10) * 10 };
  }
  // the safe minimum a calorie target is never set below: the resting burn and a tenth more, at least 1,400 kcal (women), 1,600 (men)
  // or 1,500. 1.33: the charts' danger zone for calories starts under it (daily.js)
  function kcalFloor(t) { const rest = C.rest ? C.rest(t || Date.now()) || 0 : 0, sex = (st().me || {}).sex; return Math.max(rest * 1.1, sex === 'f' ? 1400 : sex === 'm' ? 1600 : 1500); }
  const kcalMin = t => Math.round(kcalFloor(t) / 10) * 10;
  // the least protein a body needs in a day (ICMR-NIN's RDA for the age and sex, see protRda), for the weight logged; 0 with no weight
  function protMin(t) { const kg = C.weightKg ? C.weightKg(t || Date.now()) || 0 : 0; return kg > 0 ? Math.round(protRda() * kg) : 0; }
  // 1.79 (the Indian Academy of Pediatrics: hold the weight while growing): under 18, eating less to lose weight is only for
  // someone whose weight is above the healthy range for their age, that is above the World Health Organization's line for overweight, BMI for age +1 SD (growth reference 5 to 19 years, 2007).
  // For everyone else who is still growing GymDay offers no such goal and takes nothing off, and says why. TOP: that line at 10, 11 … 18 years. window.__grow9 = false: as before.
  const TOP = { m: [18.5, 19.2, 19.9, 20.8, 21.8, 22.7, 23.5, 24.3, 24.9], f: [19.0, 19.9, 20.8, 21.8, 22.7, 23.5, 24.1, 24.5, 24.8] };
  const growing = () => ageNow() > 0 && ageNow() < 18, bmiNow = t => { const h = num((st().me || {}).h) / 100, kg = C.weightKg ? C.weightKg(t || Date.now()) || 0 : 0; return h > 0 && kg > 0 ? kg / (h * h) : 0; };
  const bmiTop = () => { const i = Math.max(0, Math.min(7, Math.floor(ageNow()) - 10)), x = (st().me || {}).sex, at = s => (TOP[s][i] + TOP[s][i + 1]) / 2; return x === 'm' || x === 'f' ? at(x) : (at('m') + at('f')) / 2; };          // (the middle of that year of life)
  const mayLose = t => window.__grow9 === false || !growing() || bmiNow(t) > bmiTop();
  const goalOf = pl => (pl && pl.goal === 'lose' && !mayLose() ? 'keep' : (pl && pl.goal) || 'keep'), goalsNow = () => (mayLose() ? GOALS : GOALS.filter(g => g[0] !== 'lose'));
  function auto(goal, t) {
    const m0 = upkeep(t); if (m0 == null) return null; const grow = goal === 'lose' && !mayLose(t); if (grow) goal = 'keep';
    const pl0 = plan(), adj = smartOn() && pl0 && pl0.auto && num(pl0.adj) ? num(pl0.adj) : 0, m = m0 + adj;          // v1.20: the smart target's change
    const kg = (C.weightKg && C.weightKg(t || Date.now())) || 70, young = ageNow() > 0 && ageNow() < 18;
    let kcal = m, note = '';
    // 1.79 (the calorie check): each step against its source. Losing: a cut of about 500 kcal a day is the usual advice for adults
    // (AHA/ACC/TOS 2013: 500 to 750 kcal under, or 1,200-1,500 kcal a day for women and 1,500-1,800 for men), so 15%, at most 500, is
    // on its gentle side, and the floor sits inside those ranges; under 18 the first aim is to hold the weight while growing (Indian
    // Academy of Pediatrics 2023), so the cut stays at 10% and 250 kcal at most. An adult whose BMI is under 18.5 (underweight) gets
    // no cut at all. Gaining muscle: 10% over, at most 300 kcal (reviews of trained adults: 10 to 20% over; a bigger surplus mostly
    // adds fat). Gaining weight: about 15% over, between 300 and 500 kcal (NHS: adults could add about 300 to 500 kcal a day).
    const hM = num((st().me || {}).h) / 100, kgNow = C.weightKg ? C.weightKg(t || Date.now()) || 0 : 0, thin = window.__kc179 !== false && ageNow() >= 19 && hM > 0 && kgNow > 0 && kgNow / (hM * hM) < 18.5;
    if (goal === 'lose') {
      const cut = young ? Math.min(0.10 * m, 250) : Math.min(0.15 * m, 500);
      const floor = kcalFloor(t);
      kcal = thin ? m : Math.max(m - cut, Math.min(m, floor));
      note = thin ? 'Your weight is low for your height (a BMI under 18.5), so GymDay sets no cut: this is what you use. A doctor can say what is right for you.' : young ? 'A small, gentle cut, because you are still growing. A doctor or dietitian can help with a plan that suits you.' : 'About 15% under what you use, never more than 500 kcal, and never below a safe minimum.';
    } else if (goal === 'gain') { kcal = m + Math.min(0.10 * m, 300); note = 'About 10% over what you use (at most 300 kcal), for slow, lean gains.'; }
    else if (goal === 'bulk') { kcal = m + Math.min(500, Math.max(300, 0.15 * m)); note = 'About 15% over what you use, between 300 and 500 kcal, to put on weight steadily.' + (young ? ' If you are underweight, a doctor can say what is right while you are growing.' : ''); }
    else note = grow ? (bmiNow(t) > 0 ? 'While you are growing, GymDay takes calories off only when your weight is above the healthy range for your age. Yours isn’t, so this is what a day like your last two weeks uses. A doctor can say what is right for you.' : 'While you are growing, GymDay takes calories off only when your weight is above the healthy range for your age. Add your height and weight in About me and it can tell. Until then this is what you use.') : 'What a day like your last two weeks uses.';
    kcal = Math.round(kcal / 10) * 10;
    return Object.assign(split(kcal, kg, goal === 'lose'), { kcal, goal, auto: true, note: adj ? note + ` It includes your smart change of ${adj > 0 ? '+' : '−'}${n0(Math.abs(adj))} kcal, from your weight trend.` : note, upkeep: m, kg, guessKg: !(C.weightKg && C.weightKg(Date.now())), adj, formula: m0, grow: grow ? 1 : 0 });
  }

  // =====================================================================================================
  // v1.20 Smart calorie target (Settings → Food: on until turned off). What a body really uses is what it ate, less what its weight
  // change stands for: over the last three weeks, the average of the days with food logged (at least 800 kcal and two foods, so
  // half-logged days don't count), minus the weight trend (a straight line through the weigh-ins) × 7,700 kcal a kg. When that is
  // 100 kcal or more away from GymDay's estimate, the Food tab suggests moving the target by the difference, at most 250 kcal at a
  // time and 500 in all (under 18: at most 200 down, and only above the healthy range for the age), rounded to 50. Nothing changes until the person taps to use it. It needs 4
  // weigh-ins over 10 days and 10 logged days; after a change it waits two weeks, after "Not now" one week.
  // =====================================================================================================
  function smartOn() { return st().kcSmart !== false; }
  function smartRead(now) {
    const pl = plan(); if (!pl || !pl.auto || !smartOn() || !C.dayOf) return null;
    const end = new Date(now || Date.now()).setHours(0, 0, 0, 0), from = end - 21 * DAY;
    const ws0 = (D.body || []).filter(x => x.kg > 0 && x.t >= from && x.t < end + DAY).sort((a, b) => a.t - b.t), seen = new Set();
    const ws = NW() ? ws0.filter(w => { const k = new Date(w.t).setHours(0, 0, 0, 0); if (seen.has(k)) return false; seen.add(k); return true; }) : ws0;      // 1.46: the first weigh-in of each day
    const days = []; let part = 0;                                    // 1.46: part-logged days are left out (Calories.partOf)
    for (let t = from; t < end; t += DAY) { const d = C.dayOf(t); if (d.eaten >= 800 && d.food.filter(e => e.src !== 'left').length >= 2) { if (C.partOf && C.partOf(d.t0)) part++; else days.push(d.eaten); } }
    const okW = ws.length >= 4 && ws[ws.length - 1].t - ws[0].t >= 10 * DAY, okF = days.length >= 10;
    if (!okW || !okF) return { ready: false, weighs: ws.length, days: days.length, part };
    // 1.46: the first four weeks of creatine add water weight: read as food, it would lower the target for no reason
    const crAt = NW() ? creatineStart(end) : 0; if (crAt && end + DAY - crAt < 28 * DAY) return { ready: false, weighs: ws.length, days: days.length, part, creatine: crAt };
    const kgOf = v => (st().unit === 'lb' && window.__v1651 !== false ? v / 2.20462262 : v);          // 1.65.1: the log is in the unit set; 7,700 kcal is for a kg
    const xs = ws.map(w => (w.t - ws[0].t) / DAY), ys = ws.map(w => kgOf(w.kg)), mx = xs.reduce((a, x) => a + x, 0) / xs.length, my = ys.reduce((a, y) => a + y, 0) / ys.length;
    const den = xs.reduce((a, x) => a + (x - mx) * (x - mx), 0); if (!(den > 0)) return { ready: false, weighs: ws.length, days: days.length, part };
    const ls = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den, ts = NW() && C.tsSlope ? C.tsSlope(xs.map((x, i) => [x, ys[i]])) : null, slope = ts != null ? ts : ls;      // 1.46: a trend that one odd weigh-in doesn't swing (Calories.tsSlope);                       // kg a day
    const ate = days.reduce((a, x) => a + x, 0) / days.length, used = ate - slope * 7700, est = upkeep(end);
    if (est == null) return null;
    const young = ageNow() > 0 && ageNow() < 18, old = num(pl.adj);
    let want = Math.round((used - est) / 50) * 50; want = Math.max(young ? (mayLose() ? -200 : 0) : -500, Math.min(500, want));          // 1.79 (39): someone growing, in the healthy range: never lowered (a weight that goes up is growing)
    let step = want - old; step = Math.max(-250, Math.min(250, step)); step = Math.round(step / 50) * 50;
    return { ready: true, part, slope, ate: Math.round(ate), used: Math.round(used), est, old, step, adj: old + step, weighs: ws.length, days: days.length, kgChange: slope * ((ws[ws.length - 1].t - ws[0].t) / DAY), span: Math.round((ws[ws.length - 1].t - ws[0].t) / DAY) };
  }
  // 1.46 (14): when the creatine being taken now was started (it is logged in the food diary, with its grams): the first day of the
  // run that reaches into the last two weeks, a run being days with creatine no more than 30 days apart. 0 when there is none.
  const dm46 = ts => { const d = new Date(ts); return `${d.getDate()} ${A.MONTHS_LONG[d.getMonth()].slice(0, 3)}`; };
  function creatineStart(end) {
    const ts = (D.food || []).filter(e => num(e.cr) > 0 && e.t < end + DAY && e.t >= end - 150 * DAY).map(e => e.t).sort((a, b) => a - b);
    if (!ts.length || end + DAY - ts[ts.length - 1] > 14 * DAY) return 0;
    let s = ts[0]; for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > 30 * DAY) s = ts[i];
    return s;
  }
  // 1.46 (13) Watch check. On days counted from the watch, is its number about what the body really uses (what was eaten, less what
  // the weight change stands for: smartRead's `used`)? It needs the smart target's three weeks to be ready and 14 whole watch days
  // in them. The correction offered (settings.kcWatchK) stays between 0.80 and 1.15, and under 18 never below 0.92; nothing changes
  // until the person takes it. { n, watch, used, cur, next } or null.
  function watchRead(now) {
    if (!NW() || st().kcWatchChk === false || !C.watchK) return null;
    const r = smartRead(now); if (!r || !r.ready) return null;
    const end = new Date(now || Date.now()).setHours(0, 0, 0, 0), from = end - 21 * DAY; let n = 0, sum = 0;
    for (let t = from; t < end; t += DAY) { const d = C.dayOf(t); if (d.watch && d.cut == null && d.wv > 0) { n++; sum += d.burnt; } }
    if (n < 14 || !(sum > 0)) return null;
    const cur = C.watchK(), watch = sum / n, young = ageNow() > 0 && ageNow() < 18;
    const next = Math.round(Math.max(young ? 0.92 : 0.8, Math.min(1.15, cur * r.used / watch)) * 100) / 100;
    return { n, watch: Math.round(watch), used: r.used, cur, next, young };
  }
  function watchCard(t0) {
    const today = new Date().setHours(0, 0, 0, 0); if (t0 !== today || !NW()) return '';
    if (num(st().kcWatchSkip) && Date.now() - st().kcWatchSkip < 14 * DAY) return '';
    if (num(st().kcWatchAt) && Date.now() - st().kcWatchAt < 28 * DAY) return '';
    const r = watchRead(); if (!r || Math.abs(r.next - r.cur) < 0.05) return '';
    const pct = Math.round(Math.abs(1 - r.next) * 100), lower = r.next < 1, say = pct ? `${pct}% ${lower ? 'lower' : 'higher'}` : '';
    return `<div class="card kc-smart" id="kcWatchChk"><div class="k2">⌚ Watch check</div>
      <p class="small mt4">On ${r.n} days counted from your watch, they came to about <b>${n0(r.watch)} kcal</b> a day. What you logged and your weight trend say your body uses about <b>${n0(r.used)} kcal</b>.</p>
      <p class="small mt8">${say ? `Count watch days <b>${say}</b> than the watch says?` : 'Count watch days as the watch says again?'}</p>
      <p class="xs dim mt4">A watch works calories out from heart rate and movement, and can be well off for some people. This is only as right as your log.${r.young ? ' You are still growing, so it never lowers them much.' : ''}</p>
      <div class="row mt12" style="gap:8px"><button class="btn grow" data-act="kcWatchNo">Not now</button><button class="btn primary grow" data-act="kcWatchUse" data-v="${r.next}">${say ? `Count ${say}` : 'As the watch says'}</button></div></div>`;
  }
  ACT.kcWatchUse = el => {
    const v = num(el.dataset.v), was = { k: st().kcWatchK, at: st().kcWatchAt }; if (!(v >= 0.8 && v <= 1.15)) return;
    if (v === 1) delete st().kcWatchK; else st().kcWatchK = v; st().kcWatchAt = Date.now(); S.save(true); redraw();
    undoToast(v === 1 ? 'Watch days count as the watch says' : `Watch days count ${Math.round(Math.abs(1 - v) * 100)}% ${v < 1 ? 'lower' : 'higher'}`, () => { if (was.k) st().kcWatchK = was.k; else delete st().kcWatchK; if (was.at) st().kcWatchAt = was.at; else delete st().kcWatchAt; S.save(true); redraw(); });
  };
  ACT.kcWatchNo = () => { st().kcWatchSkip = Date.now(); S.save(true); redraw(); toast('OK. It will look again in two weeks'); };
  // 1.46 (2): do the steps agree with "Outside the gym I am…" in About me? From the 14 days before today, 10 of them with steps:
  // their middle day against the levels' usual steps (4,000, 7,500, 11,000 and 14,000: halfway between is where one level ends).
  // Hard physical work shows little in steps, so "Very active" is never talked down.
  function stepsLevel(now) {
    if (!NW() || !C.actOf || !C.actLevel) return null;
    const end = dayStartOf(now || Date.now()), a = [];
    for (let i = 1, t = end - DAY; i <= 14; i++, t -= DAY) { const x = C.actOf(t); if (x && x.steps > 0) a.push(x.steps); }
    if (a.length < 10) return null; a.sort((p, q) => p - q);
    const med = a[Math.floor((a.length - 1) / 2)], band = med < 5750 ? 0 : med < 9250 ? 1 : med < 12500 ? 2 : 3, cur = C.actLevel();
    return band === cur || cur === 3 ? null : { med, n: a.length, band, cur };
  }
  function levelCard(t0) {
    const today = new Date().setHours(0, 0, 0, 0); if (t0 !== today || !NW() || !C.ACTS) return '';
    if (num(st().kcLvlSkip) && Date.now() - st().kcLvlSkip < 30 * DAY) return '';
    const r = stepsLevel(); if (!r) return '';
    return `<div class="card kc-smart" id="kcLvl"><div class="k2">👟 Your steps</div>
      <p class="small mt4">On ${r.n} of the last 14 days you walked about <b>${n0(Math.round(r.med / 100) * 100)} steps</b> a day. That is a <b>${esc(C.ACTS[r.band][1].toLowerCase())}</b> day; About me says <b>${esc(C.ACTS[r.cur][1].toLowerCase())}</b>.</p>
      <p class="xs dim mt4">The level sets your everyday burn and so your targets. Steps miss cycling, swimming and carrying things: leave it if your day has plenty of those.</p>
      <div class="row mt12" style="gap:8px"><button class="btn grow" data-act="kcLvlNo">Leave it</button><button class="btn primary grow" data-act="kcLvlUse" data-v="${r.band}">Change to ${esc(C.ACTS[r.band][1])}</button></div></div>`;
  }
  ACT.kcLvlUse = el => {
    const b = Math.round(num(el.dataset.v)), was = st().kcAct; if (!C.ACTS || !C.ACTS[b]) return;
    const K = window.Kcal179, k0 = K && K.on() ? K.look() : null; st().kcAct = C.ACTS[b][0]; st().kcLvlSkip = Date.now(); S.save(true); redraw();
    undoToast(k0 ? K.say(k0, `About me: ${C.ACTS[b][1]}`) : `About me: ${C.ACTS[b][1]}`, () => { st().kcAct = was; delete st().kcLvlSkip; S.save(true); if (K) K.told(); redraw(); });
  };
  ACT.kcLvlNo = () => { st().kcLvlSkip = Date.now(); S.save(true); redraw(); toast('OK. It will look again in a month'); };
  // 1.46 Part-logged days (Calories.partOf): said on the day itself, with a way to count it anyway
  function partCard(t0) {
    const p = C.partOf ? C.partOf(t0) : null; if (!p) return '';
    const nm = p.miss.map(m => MEAL_NAME[m].toLowerCase()), names = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' or ' + nm[nm.length - 1] : nm[0];
    return `<div class="card kc-part" id="kcPart"><div class="small"><b>Part-logged?</b> No ${names} was logged and the day is well under your usual (${n0(p.kcal)} against about ${n0(p.med)} kcal), so it is left out of your averages and the smart target.</div>
      <div class="row mt8"><button class="btn sm grow" data-act="kcFullDay" data-t="${t0}">That’s everything I ate</button></div></div>`;
  }
  ACT.kcFullDay = el => {
    const t0 = +el.dataset.t, full = st().kcFull && typeof st().kcFull === 'object' ? st().kcFull : (st().kcFull = {});
    full[C.keyDay(t0)] = 1;
    const old = C.keyDay(t0 - 120 * DAY); for (const k of Object.keys(full)) if (k < old) delete full[k];
    S.save(true); redraw(); toast('Counted as a full day');
  };
  function smartCard(t0) {
    const pl = plan(), today = new Date().setHours(0, 0, 0, 0); if (t0 !== today || !pl || !pl.auto || !smartOn()) return '';
    if (pl.smartSkip && Date.now() - pl.smartSkip < 7 * DAY) return '';
    if (pl.adjAt && Date.now() - pl.adjAt < 14 * DAY) return '';
    const r = smartRead();
    if (r && r.creatine && r.weighs >= 4 && pl.crSaid !== r.creatine) return `<div class="card kc-smart" id="kcSmart"><div class="k2">🎯 Smart target</div>
      <p class="small mt4">It is waiting. You started creatine on ${dm46(r.creatine)}, and the first weeks of creatine add water weight: read as food, that would lower your target for no reason. It looks at your weight again from ${dm46(r.creatine + 28 * DAY)}.</p>
      <div class="row mt12"><button class="btn grow" data-act="kcSmartCr" data-v="${r.creatine}">OK</button></div></div>`;
    if (!r || !r.ready || Math.abs(r.step) < 100) return '';
    const tg = targets(), now = tg ? tg.kcal : 0, next = now + r.step, up = r.kgChange >= 0;
    return `<div class="card kc-smart" id="kcSmart"><div class="k2">🎯 Smart target</div>
      <p class="small mt4">${Math.abs(r.kgChange) < 0.15 ? `Your weight stayed about the same over ${r.span} days` : `Your weight went ${up ? 'up' : 'down'} about ${C.wText && window.__v1651 !== false ? C.wText(Math.abs(r.kgChange)) : g1(Math.abs(r.kgChange)) + ' kg'} in ${r.span} days`} while you logged about ${n0(r.ate)} kcal a day, so your body uses about <b>${n0(r.used)} kcal</b> a day: ${n0(Math.abs(r.used - r.est))} ${r.used > r.est ? 'more' : 'less'} than GymDay worked out.</p>
      <p class="small mt8">Suggested target: <b>${n0(next)} kcal</b> a day (${r.step > 0 ? '+' : '−'}${n0(Math.abs(r.step))}).</p>
      <p class="xs dim mt4">It's only as right as your log: it assumes you log everything you eat and weigh yourself the same way each time.${r.part ? ` ${r.part} part-logged day${r.part === 1 ? ' was' : 's were'} left out.` : ''}${ageNow() > 0 && ageNow() < 18 ? mayLose() ? ' You are still growing, so it never lowers your target much.' : ' You are still growing, so it never lowers your target.' : ''}</p>
      <div class="row mt12" style="gap:8px"><button class="btn grow" data-act="kcSmartNo">Not now</button><button class="btn primary grow" data-act="kcSmartUse" data-v="${r.adj}">Use ${n0(next)} kcal</button></div></div>`;
  }
  ACT.kcSmartUse = el => {
    const pl = plan(); if (!pl || !pl.auto) return; const was = { adj: pl.adj, adjAt: pl.adjAt };
    const k0 = (targets() || {}).kcal; pl.adj = Math.round(num(el.dataset.v)); pl.adjAt = Date.now(); if (!pl.adj) delete pl.adj; S.save(true); if (window.Kcal179) window.Kcal179.told(); redraw();
    undoToast(k0 && window.__kc179 !== false ? `Your target: ${n0(k0)} → ${n0((targets() || {}).kcal)} kcal a day` : `Daily target changed to ${n0((targets() || {}).kcal)} kcal`, () => { if (was.adj) pl.adj = was.adj; else delete pl.adj; if (was.adjAt) pl.adjAt = was.adjAt; else delete pl.adjAt; S.save(true); redraw(); });
  };
  ACT.kcSmartCr = el => { const pl = plan(); if (!pl) return; pl.crSaid = num(el.dataset.v); S.save(true); redraw(); };
  ACT.kcSmartNo = () => { const pl = plan(); if (!pl) return; pl.smartSkip = Date.now(); S.save(true); redraw(); toast("OK. It will look again in a week"); };
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (C.on && C.on() && NW() && (!window.Watch || window.Watch.on()) ? `<div class="row" style="padding:6px 0"><div class="grow">Watch check<div class="xs dim">Compares the days counted from your watch with what you logged and your weight trend, and offers to count watch days a little lower or higher${C.watchK && C.watchK() !== 1 ? `. Now: ${Math.round(Math.abs(1 - C.watchK()) * 100)}% ${C.watchK() < 1 ? 'lower' : 'higher'}` : ''}. Off: watch days count as the watch says</div></div><input type="checkbox" data-bind="optWatchChk" ${st().kcWatchChk !== false ? 'checked' : ''} style="width:22px;height:22px"></div>
    <div class="row" style="padding:6px 0"><div class="grow">Steps in the everyday burn<div class="xs dim">On a day with steps but no calories from a watch, your everyday burn goes up or down a little with the steps</div></div><input type="checkbox" data-bind="optSteps" ${st().kcStepsOff ? '' : 'checked'} style="width:22px;height:22px"></div>` : ''));
  document.addEventListener('change', e => {
    const t = e.target, b = t && t.dataset ? t.dataset.bind : '';
    if (b === 'optWatchChk') { st().kcWatchChk = t.checked; if (!t.checked) { delete st().kcWatchK; delete st().kcWatchAt; delete st().kcWatchSkip; } S.save(true); toast(t.checked ? 'Watch check is on' : 'Watch check is off: watch days count as the watch says'); }
    else if (b === 'optSteps') { if (t.checked) delete st().kcStepsOff; else st().kcStepsOff = 1; S.save(true); toast(t.checked ? 'Steps move your everyday burn' : 'Steps no longer move your everyday burn'); }
  });
  window.SettingsRows.push(() => (C.on && C.on() ? `<div class="row" style="padding:6px 0"><div class="grow">Smart calorie target<div class="xs dim">Suggests a new daily target from your weight trend and what you log; nothing changes until you tap to use it. Off: no suggestions, and the target goes back to GymDay's formula</div></div><input type="checkbox" data-bind="optSmartKcal" ${smartOn() ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''));
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'optSmartKcal') return;
    const K = window.Kcal179, k0 = K && K.on() ? K.look() : null; st().kcSmart = t.checked; const pl = plan(); if (!t.checked && pl) { delete pl.adj; delete pl.adjAt; delete pl.smartSkip; }
    S.save(true); const said = t.checked ? 'Smart calorie target is on' : 'Smart calorie target is off: the target is back to the formula'; toast(k0 ? K.say(k0, said) : said);
  });
  // v1.18: protein, fat, carbs and fibre for a day of `kcal`, checked against ICMR-NIN 2020 (Nutrient Requirements for Indians):
  // protein 1.6 g a kg (1.8 when cutting) for someone who trains (sports nutrition: 1.4-2.0 g a kg; 1.6 is where gains level off),
  //   never under ICMR-NIN's RDA for the age and sex (0.83-0.91 g a kg, its table 2a), which is the minimum for someone who doesn't;
  // fat about 27% of calories and at least 0.6 g a kg, kept between 20% (ICMR-NIN's minimum for adults) and 35% (its upper AMDR);
  // carbs the rest, kept within 45-65% of calories (ICMR-NIN's AMDR from 3 years) when fat can make the room;
  // fibre 15 g for each 1,000 kcal (ICMR-NIN 2020: about 30 g in 2,000 kcal; its table gives a 2,110 kcal man 30 g, a 2,710 kcal one 40 g).
  const protRda = () => {
    const a = ageNow(), f = (st().me || {}).sex === 'f';
    if (!(a > 0) || a > 18) return 0.83;
    return a <= 12 ? (f ? 0.90 : 0.91) : a <= 15 ? (f ? 0.87 : 0.89) : (f ? 0.83 : 0.86);
  };
  function split(kcal, kg, lose, pFix) {
    const pk = Math.max(protRda(), Math.min(2.2, lose ? 1.8 : 1.6)) * kg, p = pFix != null ? Math.round(pFix) : window.__v1651 === false ? Math.round(pk / 5) * 5 : Math.round(pk);          // 1.65.1: to the gram (a kg more is 1.6 g more; to 5 g it often showed no change)
    let f = Math.min(Math.max(0.6 * kg, 0.27 * kcal / 9), 0.35 * kcal / 9);
    if ((kcal - p * 4 - f * 9) < 0.45 * kcal) f = Math.max(0.20 * kcal / 9, (0.55 * kcal - p * 4) / 9);          // room for carbs: fat down, not under 20%
    if ((kcal - p * 4 - f * 9) > 0.65 * kcal) f = Math.min(0.35 * kcal / 9, (0.35 * kcal - p * 4) / 9);          // carbs over 65%: a little more fat
    f = Math.round(f / 5) * 5;
    const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4 / 5) * 5), fib = Math.round(kcal / 1000 * 15);
    return { p, c, f, fib };
  }
  // 1.65.1: a typed target remembers which numbers were typed (pl.own: 'kcal', 'p', 'c', 'f', 'fib'). Those stay as typed; the rest
  // follow GymDay's formula with the weight of the day, so a new weight still moves protein when only calories were typed.
  // Targets typed before 1.65.1 have no list: all five stay as typed, as before.
  const typedK = (k, pl) => !!(pl && pl.auto === false && pl.kcal > 0) && (!Array.isArray(pl.own) || window.__v1651 === false || pl.own.includes(k));
  function ownTargets(pl, t) {
    const own = new Set(pl.own), goal = pl.goal || 'keep', a = own.has('kcal') ? null : auto(goal, t);
    const kcal = a ? a.kcal : pl.kcal, kg = (C.weightKg && C.weightKg(t || Date.now())) || 70;
    const s = split(kcal, kg, goal === 'lose', own.has('p') ? num(pl.p) : null);
    const f = own.has('f') ? num(pl.f) : s.f, c = own.has('c') ? num(pl.c) : own.has('f') ? Math.max(0, Math.round((kcal - s.p * 4 - f * 9) / 4 / 5) * 5) : s.c;
    return Object.assign(a ? { upkeep: a.upkeep, note: a.note, adj: a.adj, formula: a.formula } : {}, { kcal, p: s.p, c, f, fib: own.has('fib') ? num(pl.fib) : s.fib, goal, auto: false, own: [...own], kg, guessKg: !(C.weightKg && C.weightKg(Date.now())) });
  }
  // the targets in force: { kcal, p, c, f, fib, goal, auto } or null when none is set
  function targets(t) {
    const pl = plan();
    if (pl && pl.auto) { const a = auto(pl.goal, t); if (a) return a; }
    if (pl && !pl.auto && pl.kcal > 0) return Array.isArray(pl.own) && window.__v1651 !== false ? ownTargets(pl, t) : Object.assign({ goal: pl.goal || '' }, pl);
    if (st().kcGoal > 0) { const g = st().kcGoal, kg = (C.weightKg && C.weightKg(Date.now())) || 70; return Object.assign(split(g, kg, false), { kcal: g, goal: '', auto: false }); }
    return null;
  }

  // =====================================================================================================
  // On the Calories screen
  // =====================================================================================================
  const totals = list => { const o = zero(); for (const e of list) for (const k of NUT) o[k] += num(e[k]); return o; };          // 1.42.1: num (text was strung together: NaN)
  function ring(v, max) {
    const R = 30, L = 2 * Math.PI * R, k = max > 0 ? Math.min(1, v / max) : 0, over = max > 0 && v > max;
    return `<svg class="kc-ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${R}" class="kc-ring0"/><circle cx="38" cy="38" r="${R}" class="kc-ring1${over ? ' over' : ''}" stroke-dasharray="${(L * k).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 38 38)"/></svg>`;
  }
  const MAC = [['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat'], ['fib', 'Fibre']];
  // 1.37 (5): carbs and fat are a range, not a number to reach: "Carbs 287 / 510 g" under "Reach" read as "eat 510 g of carbs".
  // GymDay's own targets: ICMR-NIN's share of the day's calories (carbs 45% to 65%, fat 20% to 35%), in grams for the target's
  // calories, widened to take in GymDay's own number when protein pushed it out. A typed target: give or take 10% (the old rule:
  // a little over or under is fine). { lo, hi, typed }
  const r5 = x => Math.round(x / 5) * 5;
  function rangeOf(k, tg) {
    if (!tg || !(tg[k] > 0) || (k !== 'c' && k !== 'f')) return null;
    const pl = plan(), typed = typedK(k, pl), t = tg[k];
    if (typed) return { lo: Math.round(t * 0.9), hi: Math.round(t * 1.1), typed: true };
    const [a, b, per] = k === 'c' ? [0.45, 0.65, 4] : [0.20, 0.35, 9];
    return { lo: Math.min(r5(a * tg.kcal / per), t), hi: Math.max(r5(b * tg.kcal / per), t), typed: false };
  }
  // a range bar: green inside the range, amber over it, with a mark where the range starts
  const rangeBar = (k, nm, v, R) => {
    const w = Math.min(100, R.hi > 0 ? v / R.hi * 100 : 0), cls = v > R.hi ? ' over' : v >= R.lo ? ' met' : '';
    return `<div class="kc-mac kc-rng${cls}" data-k="${k}" data-act="kcMac" role="button" tabindex="0" aria-label="${nm}: ${n0(v)} grams, keep within ${n0(R.lo)} to ${n0(R.hi)}. See how it is set and today's foods"><div class="xs kc-mac-n">${nm} <span class="kc-go">›</span></div><div class="bar"><div style="width:${w.toFixed(1)}%"></div><i class="kc-lo" style="left:${(R.lo / R.hi * 100).toFixed(1)}%"></i></div><div class="xs muted"><b>${g1(v)}</b> / ${n0(R.lo)}–${n0(R.hi)} g</div></div>`;
  };
  // v1.12: limits to stay under. Saturated fat: under 10% of the day's calories (WHO, ICMR-NIN). Salt: 5 g (ICMR-NIN, WHO).
  // Sugars: 90 g in a 2,000 kcal day (the UK and EU reference intake for all sugars, milk and fruit included), scaled to the target:
  // the food tables don't keep added sugar apart, so ICMR-NIN's own limit (added sugar under 5% of calories, Dietary Guidelines for
  // Indians 2024: about 25 g in 2,000 kcal) is shown in words under the bars, as `add`.
  const limitsFor = tg => { const k = tg && tg.kcal > 0 ? tg.kcal : 2000; return { sg: Math.round(90 * k / 2000), sf: Math.round(k * 0.1 / 9), salt: 5, add: Math.round(k * 0.05 / 4) }; };
  const macBar = (k, nm, v, t, kind, extra) => {
    const pct = t > 0 ? v / t * 100 : 0, w = Math.min(100, pct), cls = kind === 'goal' ? (pct >= 100 ? ' met' : '') : kind === 'range' ? (pct > 110 ? ' over' : '') : (pct > 100 ? ' over' : '');
    return `<div class="kc-mac${cls}" data-k="${k}" data-act="kcMac" role="button" tabindex="0" aria-label="${nm}: see the target and today's foods"><div class="xs kc-mac-n">${nm} <span class="kc-go">›</span></div><div class="bar"><div style="width:${w.toFixed(1)}%"></div></div><div class="xs muted"><b>${g1(v)}</b>${t ? ` / ${n0(t)}` : ''} g${extra || ''}</div></div>`;
  };
  // 1.36 (4): a limit GymDay can't tell: no bar, "?" and the limit
  const macUnknown = (k, nm, t) => `<div class="kc-mac kc-unk" data-k="${k}" data-act="kcMac" role="button" tabindex="0" aria-label="${nm}: not enough data. See the limit and today's foods"><div class="xs kc-mac-n">${nm} <span class="kc-go">›</span></div><div class="bar"><div style="width:0%"></div></div><div class="xs muted">${V163() ? `<span class="kc-unk-v"><b>?</b>${t ? ` / ${n0(t)}` : ''} g</span><span class="kc-unk-t">Not enough data</span>` : `<b>?</b>${t ? ` / ${n0(t)}` : ''} g · not enough data`}</div></div>`;
  // v1.20 Caffeine. A food from the US tables (FNDDS 2021-2023, SR Legacy) counts USDA's own caffeine number (caf.js); any other food
  // counts by its name, with USDA's number for the same drink, in mg in 100 g: espresso 212, brewed coffee 40, coffee with milk (latte)
  // 36, instant coffee made up 26, tea 20 (Indian chai is brewed strong, so hot black tea's number), green tea 12, cola 10, energy drinks
  // 32 (Red Bull: 80 mg in 250 ml), dark chocolate 80, milk chocolate 20, cocoa powder 230. A drink logged with no weight counts one cup
  // (150 g). The limit: 400 mg a day for adults (US FDA, EFSA, Health Canada); under 18, 2.5 mg for each kg of body weight (Health
  // Canada's advice for children and teenagers), 100 mg when no weight is logged.
  const CAF_RULES = [[/\b(espresso|ristretto|doppio)\b/, 212], [/\bcold brew\b|\bamericano\b|\bblack coffee\b|\bcoffee,? (brewed|black)\b/, 40], [/\bdecaf/, 1],
    [/\b(latte|cappuccino|flat white|macchiato|mocha|kaapi|filter coffee|cold coffee|frappe|frappuccino)\b|\bcoffee\b.*\bmilk\b/, 36], [/\binstant coffee|nescafe|\bbru\b/, 26], [/\bcoffee\b/, 36],
    [/\bgreen tea\b|\bmatcha\b/, 12], [/\b(chai|tea)\b/, 20], [/\b(cola|coke|thums up|pepsi|diet coke)\b/, 10], [/\b(energy drink|red bull|monster|sting energy|\bsting\b|hell energy|charged)\b/, 32],
    [/\bdark chocolate\b|\bchocolate, dark\b/, 80], [/\bcocoa powder\b/, 230], [/\bchocolate\b/, 20]];
  const CAF_NOT = /\b(biscuit|biscuits|cookie|cookies|cake|rusk|bun|teaspoon|tea time|teatime|tea-time|steak|tea tree|chocolate milk|milkshake|ice cream|flavou?red milk|herbal|tulsi|chamomile|peppermint|ginger lemon|lemongrass|hibiscus|rooibos|cola nut|coca-cola zero caffeine)\b/;
  function cafPer100(fid, name) {
    const C0 = window.CAFFEINE; if (C0 && fid && C0[fid] != null) return C0[fid];
    if (fid && /^[us]\d/.test(fid)) return 0;                                 // a US table food with no caffeine number has none
    const nm = String(name || '').toLowerCase(); if (!nm || CAF_NOT.test(nm)) return 0;
    for (const [re, v] of CAF_RULES) if (re.test(nm)) return v;
    return 0;
  }
  // mg of caffeine in one diary entry (a photo, typed or thali meal by each of its foods; leftovers take theirs off)
  function entryCaf(e) {
    if (e.src === 'left') return -((e.left && e.left.parts) || []).reduce((a, x) => a + (num(x.g) > 0 ? cafPer100(x.fid, x.name) * num(x.g) / 100 : 0), 0);
    if (Array.isArray(e.items) && e.items.length && !e.fid) return e.items.reduce((a, x) => { const g = num(x.g) || (cafPer100(x.fid, x.tb ? x.tb.name : x.name) ? 150 : 0); return a + cafPer100(x.fid, x.tb ? x.tb.name : x.name) * g / 100; }, 0);
    const per = cafPer100(e.fid, e.name); if (!per) return 0;
    return per * (num(e.g) > 0 ? num(e.g) : 150) / 100;
  }
  const cafLimit = () => { const a = ageNow(); if (a > 0 && a < 18) { const kg = C.weightKg ? C.weightKg(Date.now()) : 0; return kg > 0 ? Math.round(2.5 * kg) : 100; } return 400; };
  const dayCaf = d => Math.max(0, d.food.reduce((a, e) => a + entryCaf(e), 0));
  function limitBars(d, tg) {
    const SP = window.Supps; if (!SP || !SP.dayExtra) return '';
    // 1.65.2: this part takes its place at once: it came a second after the page opened and pushed everything under it down 200 px. Until
    // the numbers are in, a day with food shows the bars empty with no numbers; a day without food has none to wait for (all are 0)
    const rdy = SP.ready(), wait = !rdy && d.food.length > 0;
    if (!rdy) SP.loadMicro({ idle: true }).then(() => { if (A.top().name === 'calories') A.rerender(); }).catch(() => { });
    const key = SP.keyOf(d.t0), x = rdy ? SP.dayExtra(key) : { sg: 0, sf: 0, na: 0, foods: 0, nsg: 0, nsf: 0, nna: 0 }, nv = V163(), na = rdy ? ((SP.dayData(key).tot || {}).na || 0) + (nv ? x.na || 0 : 0) : 0, L = limitsFor(tg);
    const part = n => (x.foods > n ? ` <span class="dim" title="Some foods have no number for this">·</span>` : '');
    const cf = dayCaf(d), cl = cafLimit(), cfPct = cl > 0 ? cf / cl * 100 : 0;          // v1.20: caffeine, in mg
    const cfBar = `<div class="kc-mac kc-caf${cfPct > 100 ? ' over' : ''}" data-k="cf" data-act="kcMac" role="button" tabindex="0" aria-label="Caffeine: see the limit and today's foods"><div class="xs kc-mac-n">Caffeine <span class="kc-go">›</span></div><div class="bar"><div style="width:${Math.min(100, cfPct).toFixed(1)}%"></div></div><div class="xs muted"><b>${n0(cf)}</b> / ${n0(cl)} mg</div></div>`;
    // 1.36 (4): with fewer than half of the day's foods carrying the number, a bar would look low ("5.4 / 150 g") when GymDay simply
    // doesn't know: "?" instead, and the note says how many foods are missing it
    const thin = n => x.foods > 0 && n < x.foods / 2;
    const bar2 = (k, nm, v, t, n) => (thin(n) ? macUnknown(k, nm, t) : macBar(k, nm, v, t, 'limit', part(n)));
    const miss = x.foods - (nv ? Math.min(x.nsg, x.nsf, x.nna) : Math.min(x.nsg, x.nsf)), dayWord = isToday(d.t0) ? "today's" : "the day's";
    const saltBar = nv ? bar2('na', 'Salt', na * 2.5 / 1000, L.salt, x.nna) : macBar('na', 'Salt', na * 2.5 / 1000, L.salt, 'limit');          // 1.63: Salt can say "?" too
    const thinAny = thin(x.nsg) || thin(x.nsf) || (nv && thin(x.nna));
    return `${wait ? '<div class="kc-wait" aria-busy="true">' : ''}<div class="kc-sec">Stay under${wait ? ' <span class="kc-spin"></span>' : ''}</div><div class="kc-macs kc-lims">${bar2('sg', 'Sugars', x.sg, L.sg, x.nsg)}${bar2('sf', 'Sat. fat', x.sf, L.sf, x.nsf)}${saltBar}${cfBar}</div>
      <p class="xs dim mt4">Sugars counts all sugar, milk and fruit included. ICMR-NIN asks to keep <b>added</b> sugar (in tea, sweets, drinks) under ${L.add} g a day, 5% of your calories.</p>
      ${miss > 0 ? (nv ? `<p class="xs dim mt4 kc-lim-note">${thinAny ? `<b>Not enough data:</b> ${miss} of ${dayWord} ${x.foods} foods have no number for these, so GymDay can't tell yet.` : `${miss} of ${dayWord} ${x.foods} foods have no number for these, so they can be a little low.`}</p>`
        : `<p class="xs dim mt4">${thin(x.nsg) || thin(x.nsf) ? `<b>Not enough data:</b> ${miss} of ${dayWord} ${x.foods} foods have no sugar or saturated fat number (typed foods often don't), so GymDay can't tell these yet. Foods picked from the list have them.` : `${miss} of ${dayWord} ${x.foods} foods have no sugar or saturated fat number (foods the list doesn't have), so these can be a little low.`}</p>`) : ''}${wait ? '</div>' : ''}`;
  }
  // 1.35.2: on the Food tab a small card with one button; the form itself opens in a sheet (it was a whole screen up front)
  function setupCard() {
    if (window.__calm === false) return setupForm();
    return `<div class="card kc-tgask" id="kcTargetAsk"><div class="row" style="gap:10px"><div class="grow" style="min-width:0"><div class="k2">Your daily limits</div><p class="small muted mt4">Your weight, height, age and goal, once: then GymDay shows what you need each day.</p></div><button class="btn sm primary" data-act="kcSetupOpen">Set them</button></div></div>`;
  }
  ACT.kcSetupOpen = () => A.openSheet(`<h2>Your daily limits</h2>${setupForm(true)}`);
  // 1.47.1 (3, 5): in the sheet the title is the sheet's own (it was there twice), and what you eat is asked here too
  function setupForm(inSheet) {
    const m = st().me || {}, w = C.weightU && window.__v1651 !== false ? C.weightU(Date.now()) : C.weightKg ? C.weightKg(Date.now()) : null, age = ageNow(), sex = m.sex || '', act = String(st().kcAct || '1.2'), goal = goalOf(plan());
    const chips = (k, list, cur, lab) => `<div class="row ks-chips fl-group" id="ks_${k}" data-k="${k}" data-v="${esc(cur)}" role="group" aria-label="${esc(lab || k)}">${list.map(([v, nm]) => `<button class="chip ${cur === v ? 'on' : ''}" data-act="ksPick" data-v="${v}">${nm}</button>`).join('')}</div>`;
    const dietQ = inSheet && window.__calm !== false && window.Review && window.Review.DIETS ? `<label class="lbl mt8">I eat</label>${chips('diet', window.Review.DIETS, st().diet || '', 'I eat')}<p class="xs dim">So the foods GymDay suggests fit you.</p>` : '';
    return `<div class="card" id="kcTarget">${inSheet ? '' : '<div class="k2">Your daily limits</div>'}<p class="small muted">Fill this in once: GymDay works out the calories, protein, carbs, fat and fibre your body needs, and the bars below fill up as you eat.</p>
      <div class="row fl-row mt8 wrap8${S.meta.born ? ' born8' : ''}"><div class="grow">${A.fl({ id: 'ksW', label: 'Weight', kind: 'num', value: w ? A.fmtW(Math.round(w * 10) / 10) : '', suffix: A.unit() })}</div>
        <div class="grow">${A.flH('ksH', m.h)}</div>
        <div class="grow">${C.ageField ? C.ageField('ksA') : A.fl({ id: 'ksA', label: 'Age', kind: 'num', mode: 'numeric', value: age || '' })}</div></div>
      <label class="lbl mt8">Body</label>${chips('sex', [['m', 'Male'], ['f', 'Female']], sex, 'Body')}
      <label class="lbl mt8">Outside the gym I am</label>${chips('act', (C.ACTS || [['1.2', 'Mostly sitting'], ['1.4', 'On my feet a lot'], ['1.6', 'Very active']]).map((a, i) => [a[0], a[1] + (C.ACT_SUB ? `<span class="sub">${C.ACT_SUB[i]}</span>` : '')]), act, 'Outside the gym I am')}
      <p class="xs dim">Your workouts are added on top, so leave them out here.</p>
      <label class="lbl mt8">My goal</label>${chips('goal', goalsNow(), goal, 'My goal')}${dietQ}
      <p class="xs dim mt12">If you are pregnant, ill or on medicine, ask a doctor or a dietitian first.</p><button class="btn primary block mt12" data-act="kcSetup">Show my limits</button>${srcLine('kcal', 'macro')}</div>`;
  }
  ACT.ksPick = el => { const row = el.parentNode; row.dataset.v = el.dataset.v; A.fieldOk(row); row.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); };
  ACT.kcSetup = () => {
    // 1.47.1: the form in the sheet first (the target card on the page has the same id)
    const card = $('#sheet #kcTarget') || $('#kcTarget'), pick = k => ((card && card.querySelector(`.ks-chips[data-k="${k}"]`)) || {}).dataset || {};
    const w = num(($('#ksW') || {}).value), h = A.readH('ksH'), a = C.ageRead ? C.ageRead('ksA') : Math.round(num(($('#ksA') || {}).value)), sex = pick('sex').v || '', act = pick('act').v || '1.2', goal = pick('goal').v || 'keep';
    const dq = card && card.querySelector('.ks-chips[data-k="diet"]'), diet = dq ? dq.dataset.v || '' : '';          // 1.47.1 (3)
    const bad = [];                                                          // 1.62: each one is said under its own box
    if (!(w > 20 && w < 400)) bad.push(['ksW', w > 0 ? `That doesn't look like a weight. Type it in ${A.unit()}.` : 'Type your weight.']);
    if (!(h >= 90 && h <= 250)) bad.push(['ksH', A.hSay()]);
    if (!(a >= 10 && a <= 100)) bad.push(['ksA', S.meta.born ? 'Pick the month and year you were born.' : 'Type your age, from 10 to 100.']);
    if (sex !== 'm' && sex !== 'f') bad.push([card && card.querySelector('.ks-chips[data-k="sex"]'), 'Pick male or female: the formulas differ.']);
    if (dq && !diet) bad.push([dq, 'Pick what you eat.']);
    if (bad.length) { A.fieldErrs(bad.filter(b => b[0])); return; }
    const last = C.weightU && window.__v1651 !== false ? C.weightU(Date.now()) : C.weightKg ? C.weightKg(Date.now()) : null;
    if (!last || Math.abs(A.fmtW(last) - w) > 0.05) { if (window.Insights && window.Insights.addWeight) window.Insights.addWeight(w, Date.now()); }
    if (C.ageTake) C.ageTake('ksA'); st().me = { h, age: a, ageAt: Date.now(), sex }; st().kcAct = act; st().kcPlan = { goal, auto: true }; st().kcGoal = 0;
    if (diet) { st().diet = diet; st().oil = st().oil || 'usual'; st().salt = st().salt || 'usual'; }
    S.save(true); A.closeSheet(); toast('Your daily limits are set'); redraw();
    // 1.47.1 (4): the new target at the top of the screen, glowing once (the page stayed where it was, often further down)
    if (window.__calm !== false && A.top().name === 'calories') requestAnimationFrame(() => { const el = $('#view #kcTarget'); if (!el) return; window.scrollTo(0, Math.max(0, window.scrollY + el.getBoundingClientRect().top - 12)); if (window.Glow) window.Glow(el, false); });
  };
  function targetCard(d) {
    const tg = targets(d.t0), tot = totals(d.food);
    if (!tg) return (window.Kcal179 ? window.Kcal179.card(d.t0) : '') + setupCard();
    return ((window.Kcal179 ? window.Kcal179.card(d.t0) : '') || smartCard(d.t0) || watchCard(d.t0) || levelCard(d.t0)) + partCard(d.t0) + targetCard0(d, tg, tot);          // 1.46: one of these at a time (1.79: the calorie check's card first, once)
  }
  function targetCard0(d, tg, tot) {
    const bar = ([k, nm]) => { const R = rangeOf(k, tg); return R ? rangeBar(k, nm, tot[k], R) : macBar(k, nm, tot[k], tg[k], k === 'p' || k === 'fib' ? 'goal' : 'range'); };
    const bars = `<div class="kc-mgs"><div class="kc-mg"><div class="kc-sec">Reach</div><div class="kc-macs kc-m2">${[MAC[0], MAC[3]].map(bar).join('')}</div></div>
      <div class="kc-mg"><div class="kc-sec">Keep within</div><div class="kc-macs kc-m2">${[MAC[1], MAC[2]].map(bar).join('')}</div></div></div>`;
    const cr = tot.cr > 0 ? `<div class="xs muted mt8">Creatine: <b>${g1(tot.cr)} g</b></div>` : '';
    const left = tg.kcal - tot.kcal, gl = (GOALS.find(g => g[0] === tg.goal) || [])[1];
    return `<div class="card" id="kcTarget"><div class="row" style="gap:12px">${ring(tot.kcal, tg.kcal)}<div class="grow" style="min-width:0"><div class="k2">Daily target${gl ? ' · ' + gl.toLowerCase() : ''}${tg.adj ? ` · smart ${tg.adj > 0 ? '+' : '−'}${n0(Math.abs(tg.adj))}` : ''}</div>
      <div class="title"><b>${n0(tot.kcal)}</b> <span class="muted small">/ ${n0(tg.kcal)} kcal</span></div><div class="xs ${left >= 0 ? 'muted' : 'accent'}">${left >= 0 ? `${n0(left)} left` : `${n0(-left)} over`}</div>${tgWhyBtn(tg)}</div>
      <button class="btn sm" data-act="kcPlan">Change</button></div>${bars}${limitBars(d, tg)}${cr}${srcLine('kcal', 'macro', 'limit', 'caf')}
      <button class="kc-vit mt12" data-act="spMicro" data-day="${window.Supps ? window.Supps.keyOf(d.t0) : ''}"><span class="grow">Vitamins and minerals</span><span class="accent">›</span></button></div>`;
  }

  // ---------------------------------------------------------------- v1.21.10: how the calorie target is worked out
  // The target is a usual day (the everyday burn + the daily average of what the last 14 days' workouts and activities added, and a
  // smart change if one was taken) plus or minus the goal's part: the same on rest days, on purpose. A line on the card, and a sheet.
  function tgWhyBtn(tg) {
    const pl = plan(), typed = typedK('kcal', pl) || (!pl && st().kcGoal > 0);
    const txt = typed || !tg.upkeep ? 'the number you typed' : tg.goal === 'gain' || tg.goal === 'bulk' ? `usual day ${n0(tg.upkeep)} + ${n0(tg.kcal - tg.upkeep)} to gain` : tg.goal === 'lose' && tg.upkeep - tg.kcal > 0 ? `usual day ${n0(tg.upkeep)} − ${n0(tg.upkeep - tg.kcal)} to lose` : `your usual day, ${n0(tg.upkeep)}`;
    return `<button class="kc-tgwhy" data-act="kcTargetWhy">${txt} <span aria-hidden="true">›</span></button>`;
  }
  ACT.kcTargetWhy = () => {
    const t0 = C.day ? C.day() : Date.now(), tg = targets(t0); if (!tg) return;
    const pl = plan(), typed = typedK('kcal', pl) || (!pl && st().kcGoal > 0);
    const ep = C.everydayParts ? C.everydayParts(t0) : null, u = upkeepParts(t0), mine = typed ? auto((pl && pl.goal) || 'keep', t0) : null;
    const row = (name, sub, v, cls) => `<div class="list-item ${cls || ''}"><div class="grow" style="min-width:0"><div class="small" style="font-weight:600">${name}</div>${sub ? `<div class="xs muted">${sub}</div>` : ''}</div><div class="small right" style="font-weight:700">${v}</div></div>`;
    let body;
    if (typed) body = `<p class="small">Your target of <b>${n0(tg.kcal)} kcal</b> is the number you typed in <b>Change</b>.${mine ? ` GymDay's own, worked out from your usual day, would be <b>${n0(mine.kcal)} kcal</b>.` : ''}</p>`;
    else {
      const adj = tg.adj || 0, gp = tg.kcal - tg.upkeep, ex = u ? Math.round(u.extra) : 0;
      body = (ep ? row('Everyday burn', `your body at rest ${n0(ep.rest)} + a normal day's moving about${ep.young ? ' and growing' : ''} ${n0(ep.life)} (${esc(ep.level.toLowerCase())})`, n0(ep.every)) : '')
        + (u ? row('Your workouts and activities', `the 14 days before today: ${u.wsN} workout${u.wsN === 1 ? '' : 's'}${u.spN ? ` and ${u.spN} activit${u.spN === 1 ? 'y' : 'ies'}` : ''} added ${n0(u.wsAdd + u.spAdd)} kcal, about ${n0(ex)} a day`, `+ ${n0(ex)}`) : '')
        + (adj ? row('Smart change', 'from your weight trend, which you took', `${adj > 0 ? '+' : '−'} ${n0(Math.abs(adj))}`) : '')
        + row('Your usual day', 'rounded to 10 kcal', `≈ ${n0(tg.upkeep)}`, 'kc-tw-sum')
        + (tg.goal === 'gain' ? row('To gain muscle', 'about 10% more, at most 300 kcal, for slow, lean gains', `+ ${n0(gp)}`) : tg.goal === 'bulk' ? row('To gain weight', 'about 15% more, between 300 and 500 kcal', `+ ${n0(gp)}`)
          : tg.goal === 'lose' ? (gp < 0 ? row('To lose fat', ageNow() > 0 && ageNow() < 18 ? 'a small cut while you are growing: 10%, at most 250 kcal' : 'about 15% under what you use, at most 500 kcal', `− ${n0(-gp)}`) : row('To lose fat', 'no cut: you are at the safe minimum, or your weight is low for your height', '− 0')) : '')
        + row('Your daily target', '', `${n0(tg.kcal)} kcal`, 'kc-tw-sum')
        + `<p class="xs muted mt8"><b>It stays the same on rest days, on purpose.</b> Muscle is built over weeks, and a lot of it on rest days, so eating about the same every day suits ${tg.goal === 'gain' || tg.goal === 'bulk' ? 'gaining' : 'your goal'}. Your Burnt changes with each day instead: on a rest day it is lower, so that day's "eaten − burnt" shows a bigger surplus, and the days even out over the week. The target moves when your weight, your activity level or your last two weeks change.</p>`;
    }
    A.openSheet(`<h2>Your daily target</h2>${body}
      <p class="xs dim mt8">An estimate from general guidelines (the sources below), not medical advice: for one person it can be a few hundred kcal off, and your weight over a few weeks is the real check. If you have a health condition, ask a doctor or dietitian what is right for you.</p>${srcRows('kcal')}
      <div class="row mt16" style="gap:8px"><button class="btn grow" data-act="kcPlan">Change</button><button class="btn grow" data-act="closeSheet">Close</button></div>`);
  };

  // ---------------------------------------------------------------- v1.21.10: tap Eaten to see what made it up
  ACT.kcEatenWhy = () => {
    const t0 = C.day ? C.day() : Date.now(), d = C.dayOf(t0), dl = C.dayLabel ? C.dayLabel(t0) : 'Today', tot = totals(d.food), K = Math.max(0, tot.kcal);
    const pc = (g, per) => (K > 0 ? Math.round(g * per / K * 100) : 0);
    // 1.38 (5): carbs' and fat's share against ICMR-NIN's ranges (carbs 45–65%, fat 20–35% of the calories): "36% of kcal" for fat
    // said nothing about being over its range, while the Food card's grams said "in range" for the day's target
    const mac = (nm, g, per, lo, hi) => { const p = pc(g, per), say = lo && K > 0 && g > 0 ? (p > hi ? ` <span class="kc-ew-o">over ${hi}%</span>` : p < lo ? ` <span class="kc-ew-u">under ${lo}%</span>` : ' <span class="kc-ew-ok">✓</span>') : '';
      return `<div class="kc-ew-m"><div class="k2">${nm}</div><div class="v">${n0(g)} g</div>${per ? `<div class="k">${p}% of kcal${say}</div>` : '<div class="k">&nbsp;</div>'}</div>`; };
    const F = macFoods('kcal', d), top = F.rows.filter(r => r.v > 0).slice(0, 5);
    const gt = NW() ? giveOrTake(d.food) : null;          // 1.41: how sure the day's calories are
    const gtHtml = gt && gt.pm >= 30 ? `<div class="kc-gt-box mt8" style="background:var(--bg3);border-radius:12px;padding:8px 10px"><div class="small"><b>Give or take about ${n0(gt.pm)} kcal.</b> ${gt.list.length === 1 ? 'This was a rough guess' : 'These were rough guesses'}:</div>
      ${gt.list.slice(0, 8).map(r => `<div class="list-item tap kc-gt-r" data-act="kcInfo" data-id="${esc(r.id)}"><div class="grow" style="min-width:0"><div class="small ellipsis">${esc(r.name)}</div><div class="xs dim">${esc(r.why)}</div></div><span class="small" style="white-space:nowrap">${n0(r.kcal)} ± ${n0(r.pm)}</span></div>`).join('')}
      <p class="xs dim mt4">Weigh it, or tap a line to change it, and the day's total gets surer.</p></div>` : '';
    const meal = m => ((MEALS.find(x => x[0] === m) || [])[1] || '');
    // the amount, when there is one (typed foods often have only calories); a photo meal says how many foods
    const amt = e => { if (e.src === 'left') return 'not eaten'; if (Array.isArray(e.items) && e.items.length && !e.fid) return `${e.items.length} food${e.items.length === 1 ? '' : 's'}`;
      return e.per ? String(e.per) : num(e.g) > 0 ? `${g1(e.g)} g` : ''; };
    const topHtml = top.length ? top.map(r => `<div class="kc-read-r"><span class="ellipsis">${r.supp ? '💊 ' : ''}${esc(r.name)}${r.n > 1 ? ` <small class="kc-dim">× ${r.n}</small>` : ''}${r.meals.length ? ` <small class="kc-dim">· ${esc(r.meals.map(meal).filter(Boolean).join(', '))}</small>` : ''}</span><b>${n0(r.v)}</b><small class="kc-dim">${K > 0 ? Math.round(r.v / K * 100) : 0}%</small></div>`).join('') : '';
    const byMeal = MEALS.map(([m, nm]) => {
      const es = d.food.filter(e => mealOf(e) === m); if (!es.length) return '';
      const kc = es.reduce((a, e) => a + num(e.kcal), 0), p = es.reduce((a, e) => a + num(e.p), 0);
      return `<div class="kc-ew-meal"><div class="row"><b class="grow">${nm}</b><span class="small"><b>${n0(kc)}</b> kcal${p ? ` · ${n0(p)} g protein` : ''}${K > 0 ? ` <small class="kc-dim">· ${Math.round(kc / K * 100)}%</small>` : ''}</span></div>
        ${es.map(e => `<div class="list-item tap kc-ew-f" data-act="kcInfo" data-id="${esc(e.id)}"><div class="grow" style="min-width:0"><div class="small ellipsis">${e.src === 'left' ? '🍽 ' : ''}${esc(e.src === 'left' ? 'Leftovers' : e.name)}</div>${amt(e) ? `<div class="xs muted ellipsis">${esc(amt(e))}</div>` : ''}</div><div class="right small"><b>${n0(e.kcal)}</b>${num(e.p) ? `<div class="xs muted">${g1(e.p)} g protein</div>` : ''}</div></div>`).join('')}</div>`;
    }).join('');
    A.openSheet(`<h2>Eaten</h2><p class="small muted">${esc(dl)}</p>
      ${d.food.length ? `<div class="stats mt8"><div class="stat"><div class="k2">Eaten</div><div class="v">${n0(K)}</div><div class="k">kcal${gt && gt.pm >= 30 ? ` · give or take ${n0(gt.pm)}` : ''}</div></div></div>${gtHtml}
      <div class="kc-ew-macs mt8">${mac('Protein', tot.p, 4)}${mac('Carbs', tot.c, 4, 45, 65)}${mac('Fat', tot.f, 9, 20, 35)}${mac('Fibre', tot.fib, 0)}</div>
      ${K > 0 && (tot.c > 0 || tot.f > 0) ? `<p class="xs dim mt4">ICMR-NIN's ranges, as a share of what you ate: carbs 45–65%, fat 20–35%.${pc(tot.f, 9) > 35 || pc(tot.c, 4) > 65 ? ' A day over now and then is fine; it is the usual day that matters.' : ''}</p>${srcRows('nin')}` : ''}
      <div class="sp-sub">Most of it came from</div><div class="kc-ew-top">${topHtml}</div>
      <div class="sp-sub">By meal</div>${byMeal}<p class="xs dim mt8">Tap a food to see everything in it, or to change it.</p>${window.Real172 ? window.Real172.day(K, t0) + window.Real172.link() : ''}`
      : `<p class="small muted mt8">No food logged ${dl === 'Today' ? 'today' : 'that day'} yet.</p>`}
      <button class="btn block mt16" data-act="closeSheet">Close</button>`);
  };

  // ---------------------------------------------------------------- v1.19: tap a bar to see its target
  // The day's amount against the target, how the target is set (with this person's own numbers), and the day's foods that gave it,
  // most first. It only shows: the card's Change button is still the way to change a target.
  const MAC_INFO = { p: ['Protein', 'goal'], c: ['Carbs', 'range'], f: ['Fat', 'range'], fib: ['Fibre', 'goal'], sg: ['Sugars', 'limit'], sf: ['Saturated fat', 'limit'], na: ['Salt', 'limit'], cf: ['Caffeine', 'limit'] };
  const pctOf = (g, per, kcal) => (kcal > 0 ? Math.round(g * per / kcal * 100) : 0);
  // 1.37 (5): what the range is
  function rangeWords(k, tg) {
    const R = rangeOf(k, tg); if (!R) return '';
    const nm = k === 'c' ? 'carbs' : 'fat';
    return R.typed ? `Keep ${nm} within <b>${n0(R.lo)}–${n0(R.hi)} g</b>: your ${n0(tg[k])} g, give or take 10%. A little over or under is fine while your calories are on target. The bar turns green inside the range and amber above it.`
      : `Keep ${nm} within <b>${n0(R.lo)}–${n0(R.hi)} g</b>: ${k === 'c' ? '45% to 65%' : '20% to 35%'} of your ${n0(tg.kcal)} kcal${k === 'c' ? ' (4 kcal a gram)' : ' (9 kcal a gram)'}, ICMR-NIN's range${(k === 'c' ? R.lo < r5(0.45 * tg.kcal / 4) || R.hi > r5(0.65 * tg.kcal / 4) : R.lo < r5(0.2 * tg.kcal / 9) || R.hi > r5(0.35 * tg.kcal / 9)) ? `, made wider to take in GymDay's ${n0(tg[k])} g` : ''}. Anywhere in it is fine while your calories are on target: the bar turns green inside it and amber above it.`;
  }
  // how the target for k is set, as short paragraphs
  function macWhy(k, tg, t0) {
    const pl = plan(), typed = !!(pl && pl.auto === false && pl.kcal > 0), legacy = !pl && st().kcGoal > 0, tK = k => typedK(k, pl);
    const kcal = tg.kcal, K = n0(kcal), goal = tg.goal || 'keep', lose = goal === 'lose';
    const kg = tg.kg || (C.weightKg && C.weightKg(t0)) || (C.weightKg && C.weightKg(Date.now())) || 70, guess = tg.auto ? !!tg.guessKg : !(C.weightKg && C.weightKg(Date.now()));
    const mine = typed ? auto(goal, t0) : null, own = (what, v) => `You typed ${what} in <b>Change</b>.${mine ? ` GymDay's own number would be ${v(mine)}.` : ''}`;
    const P = [], a = ageNow(), sex = (st().me || {}).sex, rda = protRda();
    const kcalLine = () => {
      if (tK('kcal')) return `Your ${K} kcal a day is the number you typed in <b>Change</b>.`;
      if (legacy) return `Your ${K} kcal a day is the goal you typed.`;
      const up = tg.upkeep ? n0(tg.upkeep) : '';
      return `Your ${K} kcal a day ${goal === 'gain' ? `is what a day like your last two weeks uses (${up} kcal) plus about 10%, at most 300 kcal, to gain muscle slowly` : goal === 'bulk' ? `is what a day like your last two weeks uses (${up} kcal) plus about 15%, between 300 and 500 kcal, to gain weight steadily` : goal === 'lose' ? `is what a day like your last two weeks uses (${up} kcal) less a small, safe cut` : `is what a day like your last two weeks uses`}.${tg.adj ? ` That includes your smart change of ${tg.adj > 0 ? '+' : '−'}${n0(Math.abs(tg.adj))} kcal from your weight trend (GymDay's formula alone says ${n0(tg.formula)}).` : ''}`;
    };
    if (k === 'p') {
      if (tK('p')) P.push(own(`${n0(tg.p)} g`, m => `${n0(m.p)} g`));
      else {
        const per = Math.max(rda, lose ? 1.8 : 1.6);
        P.push(`<b>${per} g for each kg you weigh</b>: ${per} × ${g1(kg)} kg${st().unit === 'lb' && window.__v1651 !== false ? ` (${A.fmtW(Math.round(kg * 2.20462262 * 10) / 10)} lb)` : ''} = ${Math.abs(per * kg - tg.p) < 0.05 || (window.__v1651 !== false && Math.round(per * kg) === tg.p) ? `<b>${n0(tg.p)} g</b>` : `${g1(per * kg)} g, rounded to <b>${n0(tg.p)} g</b>`}.${guess ? ' No body weight is logged yet, so 70 kg is used: log your weight for your own number.' : ''}`);
        P.push(lose ? 'While eating less to lose fat, a little more protein (1.8 g a kg) helps keep your muscle.'
          : 'In studies of people who lift weights, extra protein stops adding muscle at about 1.6 g a kg a day; sports nutrition advice is 1.4 to 2.0 g.');
      }
      P.push(`ICMR-NIN 2020's daily need for ${a > 0 && a <= 18 ? `a ${sex === 'f' ? 'girl' : sex === 'm' ? 'boy' : 'child'} of ${a}` : 'an adult'} who doesn't train is ${rda} g a kg (${n0(rda * kg)} g). Training needs more, and GymDay never sets less than that.`);
    } else if (k === 'c') {
      if (tK('c')) P.push(own(`${n0(tg.c)} g`, m => `${n0(m.c)} g`));
      else {
        const pk = tg.p * 4, fk = tg.f * 9, left = kcal - pk - fk, pc = pctOf(tg.c, 4, kcal);
        P.push(`Carbs fill the rest of your ${K} kcal after protein (${n0(tg.p)} g × 4 = ${n0(pk)} kcal) and fat (${n0(tg.f)} g × 9 = ${n0(fk)} kcal): ${n0(left)} kcal ÷ 4 = ${g1(left / 4)} g, rounded to <b>${n0(tg.c)} g</b>, ${pc}% of your calories.`);
        P.push(`ICMR-NIN advises 45% to 65% of calories from carbs.${pc < 45 ? ' Yours is under 45% because protein and the minimum fat take up more of your calories.' : pc > 65 ? ' Yours is over 65% because fat is already at its 35% top.' : ''}`);
      }
      P.push(kcalLine());
      P.push(rangeWords(k, tg));
    } else if (k === 'f') {
      if (tK('f')) P.push(own(`${n0(tg.f)} g`, m => `${n0(m.f)} g`));
      else {
        const base = Math.min(Math.max(0.6 * kg, 0.27 * kcal / 9), 0.35 * kcal / 9), rest = (kcal - tg.p * 4 - base * 9) / kcal;
        const floorKg = 0.6 * kg > 0.27 * kcal / 9;
        P.push(`${floorKg ? `At least 0.6 g for each kg you weigh (${g1(0.6 * kg)} g), more than 27% of your calories would give.` : `About 27% of your ${K} kcal: ${n0(0.27 * kcal)} kcal ÷ 9 kcal a gram = ${g1(0.27 * kcal / 9)} g.`}${rest < 0.45 ? ' Then a little less, to leave 45% of your calories for carbs.' : rest > 0.65 ? ' Then a little more, so carbs stay under 65% of your calories.' : ''} Rounded: <b>${n0(tg.f)} g</b>, ${pctOf(tg.f, 9, kcal)}% of your calories.`);
        P.push("ICMR-NIN asks for at least 20% of calories from fat; GymDay keeps it between 20% and 35%.");
      }
      P.push(kcalLine());
      P.push(rangeWords(k, tg));
    } else if (k === 'fib') {
      if (tK('fib')) P.push(own(`${n0(tg.fib)} g`, m => `${n0(m.fib)} g`));
      else P.push(`<b>15 g for every 1,000 kcal</b> you eat: ${K} kcal × 15 ÷ 1,000 = <b>${n0(tg.fib)} g</b>. ICMR-NIN 2020 advises about 30 g in a 2,000 kcal day, so the target grows with your calories.`);
      if (!tK('fib')) P.push(kcalLine());
    } else if (k === 'sg') {
      const L = limitsFor(tg);
      P.push(`<b>90 g in a 2,000 kcal day</b> (the UK and EU reference intake for all sugars), for your ${K} kcal: 90 × ${K} ÷ 2,000 = <b>${n0(L.sg)} g</b>.`);
      P.push(`This counts all sugar, the sugar in milk and fruit too, because the food tables don't keep added sugar apart. ICMR-NIN's own limit is for <b>added</b> sugar (in tea, sweets, cold drinks): under 5% of your calories, about ${n0(L.add)} g a day.`);
    } else if (k === 'sf') {
      const L = limitsFor(tg);
      P.push(`<b>Under 10% of your calories</b> (ICMR-NIN and WHO): 10% of ${K} kcal is ${n0(kcal * 0.1)} kcal, ÷ 9 kcal a gram = <b>${n0(L.sf)} g</b>.`);
      P.push('Saturated fat is mostly in ghee, butter, cheese, cream, coconut oil, fatty meat, and in biscuits and fried snacks made with palm oil or vanaspati.');
    } else if (k === 'cf') {
      const young = a > 0 && a < 18, kgW = C.weightKg ? C.weightKg(Date.now()) : 0;
      P.push(young ? (kgW > 0 ? `<b>2.5 mg for each kg you weigh</b>: 2.5 × ${g1(kgW)} kg = <b>${n0(cafLimit())} mg</b>. That is Health Canada's limit for children and teenagers; caffeine hits a growing body harder, and energy drinks are not advised under 18.` : `<b>100 mg</b> until your body weight is logged; then 2.5 mg for each kg you weigh (Health Canada's limit for children and teenagers).`)
        : '<b>400 mg a day</b>: the most that is safe for healthy adults (US FDA, the European Food Safety Authority and Health Canada). About 4 cups of brewed coffee.');
      P.push('Counted from each food: the US tables give caffeine for their foods; other foods count by their name with the US number for the same drink. A cup of chai has about 30 mg, filter coffee with milk about 55, an espresso about 60, a 250 ml can of Red Bull 80, a 300 ml cola about 30. A pre-workout counts only if you log it as a food.');
    } else if (k === 'na') {
      const s = (D.settings || {}).salt;
      P.push('<b>5 g of salt a day</b>, about 2,000 mg of sodium: the limit ICMR-NIN and WHO set for everyone, whatever your calories.');
      P.push(`GymDay counts your foods' sodium × 2.5 as salt. Home dishes whose recipes leave the salt out count the salt usually cooked with${s === 'none' ? ', and none at all, as you said you cook without salt (only what the ingredients have)' : s === 'less' ? ', less of it, as you said you cook with less' : s === 'more' ? ', more of it, as you said you cook with more' : ''}. A dish can have its own salt: tap it on the Food tab, then Salt.`);
    }
    return P.map(x => `<p class="small mt8">${x}</p>`).join('');
  }
  // the day's foods behind k: [{ name, v, n, meal }] most first (photo meals by each food in them), plus foods with no number for it
  function macFoods(k, d) {
    const rows = [], key = window.Supps ? window.Supps.keyOf(d.t0) : '', SP = window.Supps;
    let none = 0, total = 0;
    if (k === 'cf') {                     // v1.20: caffeine, by each food
      for (const e of d.food) {
        const its = e.src !== 'left' && Array.isArray(e.items) && e.items.length && !e.fid ? e.items : null;
        if (its) { for (const x of its) { const nm = x.tb ? x.tb.name : x.name, g = num(x.g) || (cafPer100(x.fid, nm) ? 150 : 0), v = cafPer100(x.fid, nm) * g / 100; if (v > 0) { total += v; const y = rows.find(r => r.name === (x.name || e.name)); if (y) { y.v += v; y.n++; } else rows.push({ name: x.name || e.name, v, n: 1, meals: e.meal ? [e.meal] : [] }); } } continue; }
        const v = entryCaf(e); if (!v) continue; total += v;
        const nm = e.src === 'left' ? 'Leftovers (not drunk)' : e.name, y = rows.find(r => r.name === nm);
        if (y) { y.v += v; y.n++; } else rows.push({ name: nm, v, n: 1, meals: e.meal ? [e.meal] : [] });
      }
      rows.sort((a, b) => b.v - a.v);
      return { rows: rows.filter(r => Math.abs(r.v) >= 0.5), none: 0, total: Math.max(0, total) };
    }
    const add = (name, v, meal, supp, ai) => { const nm = String(name || 'Food'), y = rows.find(r => r.name === nm && !!r.supp === !!supp); if (y) { y.v += v; y.n++; y.ai = y.ai && !!ai; if (meal && !y.meals.includes(meal)) y.meals.push(meal); } else rows.push({ name: nm, v, n: 1, meals: meal ? [meal] : [], supp, ai: !!ai }); };
    const lineName = (r, e) => (e && Array.isArray(e.items) && r.name.startsWith(e.name + ': ') ? r.name.slice(e.name.length + 2) : r.name);
    if (k === 'p' || k === 'c' || k === 'f' || k === 'fib' || k === 'kcal') {          // v1.21.10: calories too (the Eaten sheet)
      for (const e of d.food) {
        total += num(e[k]);
        if (e.src === 'left') { if (num(e[k])) add('Leftovers (not eaten)', num(e[k]), e.meal); continue; }
        const its = Array.isArray(e.items) && e.items.length && !e.fid ? e.items : null;
        if (its && its.some(x => num(x[k]) > 0)) { for (const x of its) if (num(x[k]) > 0) add(x.name || e.name, num(x[k]), e.meal); continue; }
        if (num(e[k]) > 0) add(e.name, num(e[k]), e.meal);
        else if (num(e.kcal) > 0 && ['p', 'c', 'f', 'fib'].every(j => e[j] == null) && !(its && its.some(x => ['p', 'c', 'f', 'fib'].some(j => num(x[j]) > 0)))) none++;
      }
    } else if (SP && SP.ready()) {
      if (k === 'na') {
        const dd = SP.dayData(key), xa = V163() ? SP.dayExtra(key) : null; total = ((dd.tot.na || 0) + (xa ? xa.na || 0 : 0)) * 2.5 / 1000;
        for (const x of dd.by.na || []) add(x.name, x.v * 2.5 / 1000, '', x.from === 'supp');
        if (xa) for (const r of xa.by.na || []) { const e = d.food.find(y => y.id === r.id); add(lineName(r, e), r.v * 2.5 / 1000, e ? e.meal : '', false, true); }          // 1.63: the AI's numbers
        none = xa ? Math.max(0, xa.foods - xa.nna) : (dd.gaps.na || 0) + dd.nodata.length;
      } else {
        const x = SP.dayExtra(key); total = x[k];
        for (const r of x.by[k] || []) { const e = d.food.find(y => y.id === r.id); add(lineName(r, e), r.v, e ? e.meal : '', false, r.ai); }
        none = x.foods - (k === 'sg' ? x.nsg : x.nsf);
      }
      const sum = rows.reduce((a, r) => a + r.v, 0);
      if (total - sum < -0.05) add('Leftovers (not eaten)', total - sum, '');
    }
    rows.sort((a, b) => b.v - a.v);
    return { rows: rows.filter(r => Math.abs(r.v) >= 0.05), none, total };
  }
  ACT.kcMac = el => {
    const k = el.dataset.k, info = MAC_INFO[k]; if (!info) return;
    const SP = window.Supps;
    if ((k === 'sg' || k === 'sf' || k === 'na') && SP && !SP.ready()) { SP.loadMicro().then(() => ACT.kcMac(el)).catch(() => { }); return; }
    const t0 = C.day ? C.day() : Date.now(), d = C.dayOf(t0), tg = targets(t0); if (!tg) return;
    const [name, kind] = info, L = limitsFor(tg), F = macFoods(k, d);
    const target = k === 'sg' ? L.sg : k === 'sf' ? L.sf : k === 'na' ? L.salt : k === 'cf' ? cafLimit() : tg[k], v = Math.max(0, F.total), unit = k === 'na' ? 'g salt' : k === 'cf' ? 'mg' : 'g';
    const fmt = x => (k === 'na' ? String(r1(x)) : k === 'cf' ? n0(x) : g1(x)), pct = target > 0 ? Math.round(v / target * 100) : 0;
    const dl = C.dayLabel ? C.dayLabel(t0) : 'Today';
    let status;
    if (kind === 'goal') status = v >= target ? `<b>Reached</b>${v > target ? ` (${fmt(v - target)} g above, which is fine)` : ''}.` : `<b>${fmt(target - v)} g</b> to go to reach ${n0(target)} g.`;
    else if (kind === 'range') { const R = rangeOf(k, tg) || { lo: target, hi: target };
      status = v > R.hi ? `<b>${fmt(v - R.hi)} g</b> over the top of the range (${n0(R.lo)}–${n0(R.hi)} g).` : v >= R.lo ? `<b>In the range</b> of ${n0(R.lo)}–${n0(R.hi)} g.` : `<b>${fmt(R.lo - v)} g</b> to go to the range of ${n0(R.lo)}–${n0(R.hi)} g.`; }
    else status = v <= target ? `<b>${fmt(target - v)} ${unit}</b> under the limit.` : `<b>${fmt(v - target)} ${unit}</b> over the limit.`;
    const meal = m => ((MEALS.find(x => x[0] === m) || [])[1] || '');
    const rowsHtml = F.rows.length ? F.rows.map(r => `<div class="kc-read-r"><span class="ellipsis">${r.supp ? '💊 ' : ''}${esc(r.name)}${r.n > 1 ? ` <small class="kc-dim">× ${r.n}</small>` : ''}${r.ai ? ` <small class="kc-dim kc-ai-est">· AI's estimate</small>` : ''}${r.meals.length ? ` <small class="kc-dim">· ${esc(r.meals.map(meal).filter(Boolean).join(', '))}</small>` : ''}</span><b>${r.v < 0 ? '−' : ''}${fmt(Math.abs(r.v))} ${unit}${v > 0 && r.v > 0 ? `<small class="kc-pct">${Math.round(r.v / v * 100)}%</small>` : ''}</b></div>`).join('')
      : `<p class="small muted">${d.food.length ? `None of ${dl === 'Today' ? "today's" : 'the day\'s'} foods had any.` : `No food logged ${dl === 'Today' ? 'today' : 'that day'} yet.`}</p>`;
    const noneTxt = F.none > 0 ? `<p class="xs dim mt4">${F.none} food${F.none === 1 ? ' has' : 's have'} no ${({ p: 'protein', c: 'carbs', f: 'fat', fib: 'fibre', sg: 'sugar', sf: 'saturated fat', na: 'salt' })[k]} number (${k === 'p' || k === 'c' || k === 'f' || k === 'fib' ? 'logged with calories only' : V163() ? "not in the food list, and the AI gave none" : "foods the list doesn't have"}), so ${F.none === 1 ? 'it adds' : 'they add'} nothing here and the total can be a little low.</p>` : '';
    A.openSheet(`<h2>${esc(name)}</h2>
      <div class="stats mt8"><div class="stat"><div class="k2">${esc(dl)}</div><div class="v">${fmt(v)}</div><div class="k">${unit}</div></div>
        ${kind === 'range' && rangeOf(k, tg) ? `<div class="stat"><div class="k2">Keep within</div><div class="v">${n0(rangeOf(k, tg).lo)}–${n0(rangeOf(k, tg).hi)}</div><div class="k">${unit}</div></div></div>`
          : `<div class="stat"><div class="k2">${kind === 'limit' ? 'Keep under' : 'Your target'}</div><div class="v">${n0(target)}</div><div class="k">${unit} · ${pct}%</div></div></div>`}
      <p class="small kc-mac-st">${status}</p>${k === 'na' && SP && SP.saltHtml ? SP.saltHtml(SP.keyOf(t0), 'mac') : ''}
      <div class="sp-sub">How it is set</div>${macWhy(k, tg, t0)}${srcRows(...({ p: ['prot', 'issn', 'ninN'], c: ['nin'], f: ['nin'], fib: ['nin', 'who'], sg: ['who', 'dgi'], sf: ['who', 'dgi'], na: ['who', 'dgi'], cf: ['caf'] })[k])}
      <div class="sp-sub">${dl === 'Today' ? "Today's foods" : 'Foods that day'}</div>${rowsHtml}${noneTxt}
      <button class="btn block mt16" data-act="closeSheet">Close</button>`);
  };

  // ---------------------------------------------------------------- pinned supplements
  const KIND = { protein: 'Protein powder', creatine: 'Creatine', other: 'Supplement' };
  // how many servings an entry is: logged in grams, it is its weight over one serving's
  const servingsOf = (e, sp) => (sp.g > 0 && num(e.g) > 0 ? num(e.g) / sp.g : e.un === 'g' ? 0 : num(e.q) || 1);
  const suppName = sp => [sp.brand, sp.name].map(s => String(s || '').trim()).filter(Boolean).join(' ') || KIND[sp.kind] || 'Supplement';
  function pinsHtml(d) {
    const pins = D.supps.filter(sp => sp.pin !== false);
    const card = sp => {
      const n = d.food.filter(e => e.fid === supId(sp.id)).reduce((a, e) => a + servingsOf(e, sp), 0), im = sp.pic ? S.loadPhoto(sp.pic) : '';
      const what = sp.kind === 'creatine' ? `${g1(num(sp.cr) || num(sp.g))} g creatine` : `${g1(num(sp.p))} g protein · ${n0(sp.kcal)} kcal`;
      return `<div class="kc-pin" data-id="${esc(sp.id)}"><button class="kc-pin-main" data-act="kcSuppAdd" data-id="${esc(sp.id)}" aria-label="Add one ${esc(sp.serv || 'serving')} of ${esc(suppName(sp))}">
        ${im ? `<img src="${im}" alt="">` : `<span class="kc-pin-ic">${sp.kind === 'creatine' ? 'Cr' : sp.kind === 'protein' ? 'P' : '+'}</span>`}
        <span class="kc-pin-t"><b class="ellipsis">${esc(suppName(sp))}</b><span class="xs muted ellipsis">${esc(sp.serv || '1 serving')} · ${what}</span><span class="xs ${n ? 'green' : 'dim'}">${n ? `${isToday(d.t0) ? 'Today' : 'That day'}: ${fmtQ(Math.round(n * 100) / 100)} ×` : 'Tap to add one'}</span></span></button>
        <button class="kc-pin-ed" data-act="kcSuppEdit" data-id="${esc(sp.id)}" aria-label="Change ${esc(suppName(sp))}">✎</button>${n ? `<button class="kc-pin-less" data-act="kcSuppLess" data-id="${esc(sp.id)}" aria-label="Take back one ${esc(String(sp.serv || 'serving').replace(/^1\s+/, ''))} of ${esc(suppName(sp))}">−</button>` : ''}</div>`;
    };
    return `<div id="kcPins" class="kc-pins">${pins.map(card).join('')}<button class="kc-pin kc-pin-new" data-act="kcSuppNew"><span class="kc-pin-ic">+</span><span class="kc-pin-t"><b>${pins.length ? 'Another supplement' : 'Your protein or creatine'}</b><span class="xs muted">Photo of the packet, barcode or typed: then one tap adds a serving</span></span></button></div>`;
  }

  // ---------------------------------------------------------------- the meals
  const NEW6 = !!(window.N166 && window.N166.on());          // 1.66: the new look says protein, carbs and fat in full
  function mealsHtml(d) {
    const by = {}; MEALS.forEach(m => { by[m[0]] = []; });
    d.food.forEach(e => by[mealOf(e)].push(e));
    const row = e => { if (e.src === 'left' && window.Leftover) return window.Leftover.rowHtml(e);       // v1.13: what was left on the plate
      const im = e.pic ? S.loadPhoto(e.pic) : ''; const mac = (NEW6 ? [e.p ? `protein ${n0(e.p)} g` : '', e.c ? `carbs ${n0(e.c)} g` : '', e.f ? `fat ${n0(e.f)} g` : ''] : [e.p ? `P ${g1(e.p)}` : '', e.c ? `C ${g1(e.c)}` : '', e.f ? `F ${g1(e.f)}` : '']).filter(Boolean).join(' · ');          // 1.38 (18): no break inside "F 4.5"
      const on = selOn && sel.ids.has(e.id);
      return `<div class="list-item tap${selOn ? ' kc-selrow' : ''}${on ? ' on' : ''}" data-act="${selOn ? 'kcSelTog' : 'kcInfo'}" data-id="${esc(e.id)}"${selOn ? ` role="checkbox" aria-checked="${on}" aria-selected="${on}"` : ''}>${selOn ? `<span class="kc-tick" aria-hidden="true">${on ? '✓' : ''}</span>` : ''}${im ? `<img class="kc-thumb" src="${im}" alt="">` : ''}<div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(e.name)}</div>
        <div class="xs muted clamp2">${window.Healthy && !selOn ? window.Healthy.dotsOf(e) : ''}${TON() ? `<span class="kc-t${timeKnown(e) ? '' : ' kc-t0'}">${esc(timeText(e))}</span>${(e.per && !/^same as/.test(e.per)) || mac ? ' · ' : ''}` : ''}${esc(e.per && !/^same as/.test(e.per) ? e.per : '')}${e.per && mac && !/^same as/.test(e.per) ? ' · ' : ''}${mac}${e.src === 'ai' ? ' · read from the photo' : ''}${(e.items || []).some(x => x.chk) ? ' · <span class="kc-chkdot">check a food</span>' : ''}</div></div>${!selOn && bumpable(e) ? `<span class="kc-bump"><button class="kc-bb" data-act="kcBump" data-id="${esc(e.id)}" data-d="-1" aria-label="Less ${esc(e.name)}">−</button><button class="kc-bb" data-act="kcBump" data-id="${esc(e.id)}" data-d="1" aria-label="More ${esc(e.name)}">+</button></span>` : ''}<div class="small" style="font-weight:700">${n0(e.kcal)}</div></div>${selOn ? '' : window.Odd ? window.Odd.foodStrip(e) : ''}`; };
    const selOn = !!(sel && sel.t0 === d.t0);
    const y = C.prevDay ? C.prevDay(d.t0) : d.t0 - DAY;
    let h = `<div id="kcFood">${window.Food175 && !selOn ? window.Food175.forgot(d) : ''}`;          // 1.75: a food had on most days that is not in today's log
    // 1.62 (15): one Select for the whole day's food (every meal); while ticking, All and None take its place
    const nPick = d.food.filter(e => e.src !== 'left').length;
    if (selOn) h += `<div class="kc-selh row"><span class="grow small" style="font-weight:600">Tap foods to tick them</span><button class="btn sm ghost" data-act="kcSelAll">All</button><button class="btn sm ghost" data-act="kcSelNone">None</button></div>`;
    else if (nPick >= 2) h += `<div class="kc-selh row"><span class="grow"></span><button class="btn sm ghost" data-act="kcSelStart" aria-label="Select foods to move, copy or delete together">Select</button></div>`;
    if (!d.food.length) {
      const yd = C.dayOf ? C.dayOf(y) : null;
      if (window.__v1651 === false || (yd && yd.food.length)) h += `<div class="card kc-empty"><p class="small muted">Nothing eaten is logged for ${isToday(d.t0) ? 'today' : 'this day'} yet.</p>${yd && yd.food.length ? `<button class="btn sm mt8" data-act="kcCopyDay">Copy all of ${isToday(d.t0) ? "yesterday's" : 'the day before’s'} food (${n0(yd.eaten)} kcal)</button>` : ''}</div>`;
    }
    for (const [k, nm] of MEALS) {
      const list = by[k].sort((a, b) => a.t - b.t), kc = list.reduce((a, e) => a + (e.kcal || 0), 0), usual = list.length ? '' : usualHtml(k, d.t0);
      // 1.35.2: an empty snack is one slim "+ Morning snack" line, not a whole card
      if (!list.length && (k === 'ms' || k === 'es') && !usual && !selOn && window.__calm !== false) { h += `<div class="kc-snack0" data-meal="${k}"><button class="btn sm ghost" data-act="kcAdd" data-meal="${k}">+ ${nm}</button></div>`; continue; }
      h += `<div class="card kc-meal" data-meal="${k}"><div class="row kc-mh"><div class="grow"><b>${nm}</b>${list.length ? ` <span class="xs muted">· ${n0(kc)} kcal</span>` : ''}</div>
        ${window.ClubFood && !selOn ? window.ClubFood.shareBtn(k, nm, list.filter(e => e.src !== 'left').length) : ''}<button class="ib kc-more" data-act="kcMealMenu" data-meal="${k}" aria-label="More for ${nm}">⋯</button><button class="btn sm" data-act="kcAdd" data-meal="${k}">+ Add</button></div>${list.map(row).join('')}${list.length && !selOn && window.Leftover ? window.Leftover.askHtml(k, d) : ''}${usual}</div>`;          // 1.78: "Left some? Take a photo" under the meal eaten last
    }
    if (selOn) { const n = selList().length; h += `<div class="kc-selbar" role="toolbar" aria-label="${n} selected"><button class="btn sm primary" data-act="kcSelDone">Done</button><b class="grow" aria-live="polite">${n} selected</b><button class="btn sm" data-act="kcSelMove" ${n ? '' : 'disabled'}>Move</button><button class="btn sm" data-act="kcSelCopy" ${n ? '' : 'disabled'}>Copy</button><button class="btn sm danger" data-act="kcSelDel" ${n ? '' : 'disabled'}>Delete</button></div>`; }
    return h + `</div>`;
  }
  // 1.33 (18): − and + on a food logged from the list change it by one step (one serving, half a serving, 10 g) in place
  const bumpable = e => !!(e.fid && e.un && e.un !== 'pieces' && !e.pc && !(e.items && e.items.length) && !/^[n]:/.test(e.fid) && e.src !== 'ai' && e.src !== 'photo' && e.src !== 'left' && e.src !== 'web');
  ACT.kcBump = el => {
    const e = D.food.find(x => x.id === el.dataset.id); if (!e || !bumpable(e)) return;
    const go = () => {
      const f = foodOfEntry(e), ui = f ? f.units.findIndex(u => unitIs(u, e.un)) : -1;
      if (!f || ui < 0) { toast('Tap the food to change it'); return; }
      const st0 = stepOf(f.units[ui]), q0 = num(e.q) || 1, d = +el.dataset.d;
      const q = d > 0 ? Math.floor(q0 / st0 + 1e-9) * st0 + st0 : Math.ceil(q0 / st0 - 1e-9) * st0 - st0;
      const i = D.food.indexOf(e); if (i < 0) return;
      if (!(q > 0)) {           // below the last step: it goes, with Undo
        D.food.splice(i, 1); S.save(true); redraw();
        undoToast(`${e.name} removed`, () => { D.food.push(e); S.save(true); redraw(); });
        return;
      }
      const n = entryOf(f, q, ui, mealOf(e), e.t); n.id = e.id; for (const k of ['pic', 'big', 'at']) if (e[k]) n[k] = e[k]; if (e.src) n.src = e.src;
      D.food[i] = n; S.save(true); redraw();
      const row = document.querySelector(`.kc-meal [data-id="${CSS.escape(n.id)}"]`); if (row) { const b = row.querySelector('.small[style*="700"]'); if (b) b.classList.add('kc-bumped'); }
    };
    if (e.fid && !/^[yrno]:/.test(e.fid) && !DB) loadDb().then(go, () => toast("The food list couldn't be opened")); else go();
  };
  // 1.33 (17): several foods at once: tick them, then move, copy or delete them together
  let sel = null;          // { t0: the day, ids: Set of entry ids }
  ACT.kcSelStart = el => {
    const t0 = day0(), meal = el && el.dataset ? el.dataset.meal : '';
    sel = { t0, ids: new Set(meal ? mealList(t0, meal).filter(e => e.src !== 'left').map(e => e.id) : []) };
    A.closeSheet(); A.rerender(); toast('Tap foods to tick or untick them');
  };
  ACT.kcSelTog = el => { if (!sel) return; const id = el.dataset.id; if (sel.ids.has(id)) sel.ids.delete(id); else sel.ids.add(id); A.rerender(); };
  ACT.kcSelDone = () => { sel = null; A.rerender(); };
  ACT.kcSelAll = () => { if (!sel) return; sel.ids = new Set(d0food(sel.t0).map(e => e.id)); A.rerender(); };
  ACT.kcSelNone = () => { if (!sel) return; sel.ids = new Set(); A.rerender(); };
  // while ticking, the page carries body.sel-mode (the swipes, pull to refresh and the + buttons stay off); leaving the page or the day ends it
  { const after0 = A.afterRender; A.afterRender = name => { if (sel && (name !== 'calories' || sel.t0 !== day0())) sel = null; document.body.classList.toggle('sel-mode', !!sel || !!(window.Pick && window.Pick.any())); if (after0) after0(name); }; }
  { const hook0 = A.backHook; A.backHook = () => { if (sel && A.top().name === 'calories' && $('#sheet').classList.contains('hidden')) { sel = null; A.rerender(); return true; } return hook0 ? hook0() : false; }; }          // Back leaves ticking first
  const selList = () => (sel ? D.food.filter(e => sel.ids.has(e.id) && e.src !== 'left') : []);
  // 1.39 (64): Move takes foods to another day too (a week either side of the day being looked at), not only to another meal:
  // the day first (it starts on this one), then the meal, which moves them
  let mv = null;          // { ids, day }
  function moveSheet(l) {
    const t0 = day0(); mv = { ids: l.map(e => e.id), day: t0 };
    const days = []; for (let i = -6; i <= 7; i++) { const x = new Date(t0); x.setDate(x.getDate() + i); x.setHours(0, 0, 0, 0); days.push(x.getTime()); }
    const lbl = t => { const x = new Date(t); return isToday(t) ? 'Today' : `${x.toLocaleDateString('en-GB', { weekday: 'short' })} ${x.getDate()}`; };
    A.openSheet(`<h2>Move ${l.length === 1 ? esc(l[0].name) : `${l.length} foods`}</h2><p class="small muted">Pick the day, then the meal.</p>
      <label class="lbl mt8">Day</label><div class="kc-days" id="kcMvDays" role="group" aria-label="Day">${days.map(t => `<button class="chip ${t === t0 ? 'on' : ''}" data-act="kcMvDay" data-t="${t}" aria-pressed="${t === t0}">${lbl(t)}</button>`).join('')}</div>
      <label class="lbl mt12">Meal</label><div class="kc-meals">${MEALS.map(([k, nm]) => `<button class="chip" data-act="kcSelMoveTo" data-v="${k}">${nm}</button>`).join('')}</div>
      <button class="btn block mt16" data-act="closeSheet">Cancel</button>`);
  }
  ACT.kcSelMove = () => { const l = selList(); if (l.length) moveSheet(l); };
  ACT.kcMoveDay = el => { const e = D.food.find(x => x.id === (el && el.dataset && el.dataset.id)); if (!e) return; infoId = null; moveSheet([e]); };
  ACT.kcMvDay = el => {
    if (!mv) return; mv.day = +el.dataset.t;
    el.parentNode.querySelectorAll('.chip').forEach(c => { const on = c === el; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
  };
  ACT.kcSelMoveTo = el => {
    const m = el.dataset.v, l = mv ? D.food.filter(e => mv.ids.includes(e.id)) : selList(); if (!MEAL_NAME[m] || !l.length) return;
    const day = mv ? mv.day : day0(), was = l.map(e => [e, e.meal, e.t]);
    l.forEach(e => { if (dayStartOf(e.t) !== day) e.t = stampMeal(m, day); e.meal = m; });
    S.save(true); A.closeSheet(); sel = null; mv = null; redraw();
    undoToast(`${l.length} food${l.length === 1 ? '' : 's'} moved to ${mealOn(m, l[0].t)}`, () => { was.forEach(([e, w, t]) => { e.t = t; if (w) e.meal = w; else delete e.meal; }); S.save(true); redraw(); });
  };
  ACT.kcSelDel = () => {
    const l = selList(); if (!l.length) return;
    const ids = new Set(l.map(e => e.id)); D.food = D.food.filter(e => !ids.has(e.id)); S.save(true); sel = null; redraw();
    undoToast(`${l.length} food${l.length === 1 ? '' : 's'} removed`, () => { D.food.push(...l); S.save(true); redraw(); });
  };
  ACT.kcSelCopy = () => { const l = selList(); if (l.length) daysSheet(l, '', 'sel'); };
  // 1.33 (42): the same meal on several days: tick the days (a week either side), and the meal it goes to
  let cp = null;          // { list, meal ('' = each food's own meal), days: Set of day starts, from }
  function daysSheet(list, meal, from) {
    cp = cp && cp.list === list ? cp : { list, meal, days: new Set(), from };
    const t0 = day0(), days = []; for (let i = -6; i <= 7; i++) { const x = new Date(t0); x.setDate(x.getDate() + i); x.setHours(0, 0, 0, 0); if (x.getTime() !== t0) days.push(x.getTime()); }
    const lbl = t => { const x = new Date(t); return isToday(t) ? 'Today' : `${x.toLocaleDateString('en-GB', { weekday: 'short' })} ${x.getDate()}`; };
    const kc = list.reduce((a, e) => a + (e.kcal || 0), 0);
    A.openSheet(`<h2>Copy to other days</h2><p class="small muted">${list.length} food${list.length === 1 ? '' : 's'} · ${n0(kc)} kcal. Tick every day it goes to.</p>
      <div class="kc-days mt8" role="group" aria-label="Days">${days.map(t => `<button class="chip ${cp.days.has(t) ? 'on' : ''}" data-act="kcCpDay" data-t="${t}" aria-pressed="${cp.days.has(t)}">${lbl(t)}</button>`).join('')}</div>
      <label class="lbl mt12">Meal</label><div class="kc-meals">${from === 'sel' ? `<button class="chip ${!cp.meal ? 'on' : ''}" data-act="kcCpMeal" data-v="">As they are</button>` : ''}${MEALS.map(([k, nm]) => `<button class="chip ${cp.meal === k ? 'on' : ''}" data-act="kcCpMeal" data-v="${k}">${nm}</button>`).join('')}</div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="kcCpGo" ${cp.days.size ? '' : 'disabled'}>Copy${cp.days.size ? ` to ${cp.days.size} day${cp.days.size === 1 ? '' : 's'}` : ''}</button></div>`, null, () => { if (cp && cp.done) cp = null; });
  }
  ACT.kcCpDay = el => { if (!cp) return; const t = +el.dataset.t; if (cp.days.has(t)) cp.days.delete(t); else cp.days.add(t); daysSheet(cp.list, cp.meal, cp.from); };
  ACT.kcCpMeal = el => { if (!cp) return; cp.meal = el.dataset.v || ''; daysSheet(cp.list, cp.meal, cp.from); };
  ACT.kcCpGo = () => {
    if (!cp || !cp.days.size) return;
    const made = []; [...cp.days].sort().forEach(t => cp.list.filter(e => e.src !== 'left').forEach(e => made.push(log(copyOf(e, t, cp.meal || mealOf(e))))));
    const n = cp.days.size; cp.done = true; cp = null; if (sel) sel = null; A.closeSheet(); redraw();
    undoToast(`Copied to ${n} day${n === 1 ? '' : 's'} · ${made.length} food${made.length === 1 ? '' : 's'}`, () => { const ids = new Set(made.map(e => e.id)); D.food = D.food.filter(e => !ids.has(e.id)); S.save(true); redraw(); });
  };
  ACT.kcMealDays = el => { const l = mealList(day0(), el.dataset.meal).filter(e => e.src !== 'left'); if (l.length) daysSheet(l, el.dataset.meal, 'meal'); };

  // =====================================================================================================
  // Adding food: search, browse, recent, frequent, favourites, My foods, My recipes
  // =====================================================================================================
  let add = null;          // { meal, q, tab, cu, online: [], busy, recipe (a recipe being made) }
  const favs = () => (Array.isArray(st().kcFav) ? st().kcFav : (st().kcFav = []));
  let shown = [];
  const key = f => f.fid || 'n:' + fold(f.name);

  // ---------------------------------------------------------------- 1.47 (75): favourite foods
  // kcFav stays the list of keys, in their order (versions before 1.47 read it); kcFavX holds what each one adds: { m: 'last' (the
  // same as last time: the default) | 'set' (a set amount: un, q), own: your calories and macros for it, in the food's own terms
  // (per 100 g of a food from the list), t }. Your numbers count from when they are set: an entry made with them keeps a copy
  // (e.ob), so a later change leaves the meals already logged as they were.
  const favX = () => (st().kcFavX && typeof st().kcFavX === 'object' && !Array.isArray(st().kcFavX) ? st().kcFavX : (st().kcFavX = {}));
  const OWNK = ['kcal', 'p', 'c', 'f', 'fib'], rr2 = v => Math.round(v * 100) / 100;
  function favToggle(k, on) {
    const l = favs(), i = l.indexOf(k); if (on === undefined) on = i < 0;
    if (on && i < 0) { l.unshift(k); favX()[k] = Object.assign({ m: 'last' }, favX()[k] || {}, { t: Date.now() }); }
    else if (!on && i >= 0) { l.splice(i, 1); delete favX()[k]; }
    S.save(true); return on;
  }
  const supKey = k => k.startsWith('n:') && (D.supps || []).some(s => 'n:' + s.id === k);          // a supplement's id starts with n: too
  // the food behind a favourite: from the list, My foods, a recipe, a supplement, or a typed or photo food (the latest one of that name)
  function favBase(k) {
    if (!k) return null;
    if (k.startsWith('n:') && !supKey(k)) { let e = null; for (const x of D.food) if (x && !x.fid && x.src !== 'left' && 'n:' + fold(x.name) === k && (!e || x.t > e.t)) e = x; return e ? againFood(e) : null; }
    return foodById(k);
  }
  function ownOn(f, own) { const had = !!f.own; f.base = Object.assign({}, f.base); for (const k of OWNK) f.base[k] = num(own[k]); f.own = Object.assign({}, own); if (!had) { f.sub = 'Your numbers' + (f.sub ? ' · ' + f.sub : ''); if (f.tag) f.tag = 'Your numbers · ' + f.tag; } return f; }
  const ownNow = f => { const x = f && NW() ? favX()[key(f)] : null; return x && x.own ? ownOn(f, x.own) : f; };          // a favourite's own numbers, wherever it is added
  function withOwn(e, f) {
    if (!e || !f || !f.own || e.pc) return e;
    e.ob = {}; for (const k of OWNK) e.ob[k] = rr2(num(f.own[k]));
    if (f.kind === 'again') { delete e.items; delete e.rc; }          // your numbers are for the whole of it
    return e;
  }
  function favFood(k) { const f = favBase(k), x = favX()[k]; return f && x && x.own ? ownOn(f, x.own) : f; }
  // the last time a food was had: on its own, or as a line of a meal (read by the AI, a photo, a typed list)
  function lastOf(k) {
    const typed = k.startsWith('n:') && !supKey(k); let best = null;
    for (const e of D.food) {
      if (!e || e.src === 'left' || !(e.t > 0) || (best && e.t <= best.t)) continue;
      if (typed) { if (!e.fid && 'n:' + fold(e.name) === k) best = { t: e.t, e }; continue; }
      if (e.fid === k) { best = { t: e.t, e }; continue; }
      if (Array.isArray(e.items)) { const x = e.items.find(y => y && (y.fid === k || y.mfid === k)); if (x) best = { t: e.t, e, x }; }
    }
    return best;
  }
  // what one tap adds: { ui, q } in the food's measures (or { pi, pc }: by pieces, as last time), from the set amount, else the
  // amount had last time, else one usual serving
  function favAmt(k, f, x) {
    x = x || favX()[k] || {}; const U = f.units, gi = U.findIndex(u => u.gram), L = lastOf(k);
    if (x.m === 'set' && x.un) { const ui = U.findIndex(u => unitIs(u, x.un)); if (ui >= 0 && x.q > 0) return { ui, q: x.q, L }; }
    if (L && f.kind === 'again') return { ui: 0, q: 1, L };
    if (L && L.x) {
      const n = num(L.x.n), ea = num(L.x.ea), g = num(L.x.g);
      if (n > 0 && ea > 0) { const ui = U.findIndex(u => !u.gram && !u.ml && !u.junk && u.g > 0 && Math.abs(u.g - ea) / ea < 0.08); if (ui >= 0) return { ui, q: n, L }; }
      if (g > 0 && gi >= 0) return { ui: gi, q: Math.round(g), L };
    } else if (L) {
      const e = L.e;
      if (e.pc && !x.own) { const pi = pieceOf(f); if (pi) return { pi, pc: Object.assign(pcDefault(pi), e.pc, { on: true }), L }; }
      if (e.un) { const ui = U.findIndex(u => unitIs(u, e.un)); if (ui >= 0 && num(e.q) > 0) return { ui, q: num(e.q), L }; }
      if (num(e.g) > 0 && gi >= 0) return { ui: gi, q: Math.round(num(e.g)), L };
    }
    const a = shownAmt(f); return { ui: U[a.ui] ? a.ui : 0, q: a.q, L };
  }
  function favEntry(k, meal, t) {
    const f = favFood(k); if (!f) return null;
    const a = favAmt(k, f), e = a.pc ? pieceEntry(f, a.pi, a.pc, meal, t) : entryOf(f, a.q, f.units[a.ui] ? a.ui : 0, meal, t);
    return withOwn(e, f);
  }
  const noG = s => String(s || '').replace(/\s*\((?:about\s+)?[\d.,]+\s*(?:g|ml)[^)]*\)\s*$/i, '');          // "3 chapatis (129 g)": "3 chapatis"
  const favAmtText = (e, f) => (f && f.kind === 'again' ? (num(e.q) === 1 ? 'as before' : `${fmtQ(num(e.q))} × as before`) : noG(e.per || ''));
  function lastText(L) {
    if (!L) return '';
    const x = L.x, e = L.e, o = x || e, d0 = dayStartOf(Date.now());
    const day = L.t >= d0 ? 'Today' : L.t >= d0 - 86400000 ? 'Yesterday' : new Date(L.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    let amt = x ? (num(x.n) > 0 && /, /.test(x.name || '') ? x.name.slice(x.name.indexOf(', ') + 2) : num(x.g) > 0 ? g1(num(x.g)) + ' g' : '') : e.per && !/^same as/i.test(e.per) ? e.per : '';
    if (x && num(x.g) > 0 && amt && !/\d\s*(g|ml)\b/.test(amt)) amt += ` (${g1(num(x.g))} g)`;
    const mac = [['p', 'P'], ['c', 'C'], ['f', 'F'], ['fib', 'Fibre']].filter(([k]) => num(o[k]) >= 0.5).map(([k, l]) => `${l} ${g1(num(o[k]))} g`);
    return [day, MEAL_NAME[mealOf(e)] || '', amt, `${n0(o.kcal)} kcal`].concat(mac).filter(Boolean).join(' · ');
  }
  const starBtn = (food, i) => {
    if (!NW()) return '';
    const on = favs().includes(key(food)), nm = esc(food.name);
    return `<button class="kc-starb${on ? ' on' : ''}" data-act="kcStar" data-i="${i}" aria-pressed="${on}" aria-label="${on ? `${nm} is a favourite: tap to take it out` : `Keep ${nm} in favourites`}"></button>`;
  };
  // the strip on top of Recent: one tap adds what each favourite is set to
  function favStrip() {
    const ks = favs();
    if (!ks.length) return TA() ? '' : `<div class="kc-favs kc-favs0"><span class="xs muted">★ Tap ☆ on a food to keep it here: then one tap adds it</span></div>`;          // 1.58: not on the cleaner Add food
    const meal = (add && add.meal) || mealNow();
    const chips = ks.map(k => {
      const f = favFood(k), e = f ? favEntry(k, meal) : null; if (!e) return '';
      const amt = favAmtText(e, f);
      return `<button class="kc-favchip" data-act="kcFavAdd" data-k="${esc(k)}"><span class="sr-only">Add </span><span class="kc-favnm">${esc(f.name)}</span><span class="xs muted">${esc(amt ? amt + ' · ' : '')}${n0(e.kcal)} kcal</span></button>`;
    }).join('');
    return `<div class="kc-favs" role="group" aria-label="Favourites"><div class="row"><span class="xs muted grow">★ Favourites · one tap adds</span><button class="chip sm ghost" data-act="kcFavList">✎ Edit</button></div><div class="kc-favrow">${chips}</div></div>`;
  }
  // a favourite as a row of the Favourites tab: its + adds what it is set to
  function favRowFood(k) {
    const f = favFood(k); if (!f) return null;
    f.fv = k; const a = favAmt(k, f);
    if (a.pc) f.last = Object.assign({}, a.L && a.L.e); else f.want = { ui: a.ui, q: a.q };
    return f;
  }
  function history(days) {
    const from = Date.now() - days * DAY, seen = new Map();
    for (const e of D.food.slice().sort((a, b) => b.t - a.t)) {
      if (e.t < from) break; if (e.src === 'left') continue;          // what was left on the plate is no food to add again (it stood in Recent with its minus)
      const k = e.fid || 't:' + fold(e.name); const s = seen.get(k); if (s) { s.n++; continue; }
      seen.set(k, { e, n: 1 });
    }
    return [...seen.values()];
  }
  // 1.33 (15): the amount each food was last logged at by hand (from the list, not a photo or typed line), so a search
  // result shows it and the amount screen starts on it. Built from the log each time the list is painted (a few thousand entries).
  function lastMap() {
    const m = new Map();
    for (const e of D.food) if (e.fid && (e.un || e.pc) && e.src !== 'ai' && e.src !== 'photo' && e.src !== 'web' && e.src !== 'left') { const o = m.get(e.fid); if (!o || e.t > o.t) m.set(e.fid, e); }
    return m;
  }
  // 1.33 (16): the last searches that a food was added from (on this phone)
  const rqs = () => (Array.isArray(S.meta.kcQs) ? S.meta.kcQs : (S.meta.kcQs = []));
  function rqKeep(q) {
    q = String(q || '').trim().slice(0, 40); if (q.length < 2) return;
    const l = rqs(), f = fold(q), i = l.findIndex(x => fold(x) === f); if (i >= 0) l.splice(i, 1);
    l.unshift(q); l.length = Math.min(l.length, 8); S.saveMeta();
  }
  // 1.33 (22): the letters typed, in bold, in each result's name
  let hiQ = '';
  const nameHtml = n => (hiQ && window.Mark ? window.Mark(n, hiQ, altsOf) : esc(n));
  // 1.33 (27): "Did you mean…?" A word that starts no word in the list is put right with the nearest word that does
  // (one letter off, or two in a long word: missing, extra, wrong or two swapped), the commoner word first.
  let vocab = null; const dymKept = new Map();
  function vocabOf() {
    if (vocab && vocab.db === DB) return vocab.w;
    const m = new Map();
    for (const x of DB.list) for (const w of x.key.split(' ')) if (w.length >= 3 && !/\d/.test(w)) { const c = m.get(w) || [0, 0]; c[x.src === 8 ? 1 : 0]++; m.set(w, c); }
    vocab = { db: DB, w: [...m.entries()].map(([w, c]) => [w, c[0] * 4 + c[1], c[0] > 0 || c[1] >= 10]) }; return vocab.w;      // [word, weight, known: in a food table or in 10 packs or more]
  }
  function dist(a, b, max) {         // optimal string alignment distance, given up once it is over max
    const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1;
    let p2 = null, p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < low) low = v;
      }
      if (low > max) return max + 1;
      p2 = p; p = c;
    }
    return p[m];
  }
  function didYouMean(q, have) {
    if (!DB) return '';
    const fq0 = fold(q), k = fq0 + '|' + (have || 0); if (dymKept.has(k)) return dymKept.get(k);
    const toks = fq0.split(' ').filter(Boolean); let out = '';
    if (toks.length && toks.length <= 4) {
      const W = vocabOf(); let changed = false;
      const fixed = toks.map(t => {
        if (t.length < 4 || /\d/.test(t)) return t;
        const alts = altsOf(t);
        if (W.some(([w, , ok]) => ok && alts.some(a => w.startsWith(a.split(' ')[0])))) return t;      // a word only a few packs spell that way ("chiken") is a slip too
        const max = t.length >= 7 ? 2 : 1; let best = '', bd = max + 1, bn = 0;
        for (const [w, n, ok] of W) {
          if (!ok || w.length < t.length - max) continue;
          const d = Math.min(dist(t, w, max), w.length > t.length ? dist(t, w.slice(0, t.length), max) : max + 1);
          if (d < bd || (d === bd && n > bn)) { bd = d; best = w; bn = n; }
        }
        if (bd > max) return t;
        changed = true; return best;
      });
      if (changed) { const fq = fixed.join(' '), core = NW() ? fixed.filter(t => !/\d/.test(t) && !AMTW.has(t)).join(' ') || fq : fq; if (search0(core, -1).filter(x => !x.near).length > (have || 0)) out = fq; }
    }
    dymKept.set(k, out); if (dymKept.size > 40) dymKept.delete(dymKept.keys().next().value);
    return out;
  }
  ACT.kcDym = el => { if (!add) return; add.q = el.dataset.v || ''; const i = $('#kcQ'); if (i) i.value = add.q; add.online = []; paint(); };
  ACT.kcRq = el => { if (!add) return; add.q = el.dataset.v || ''; const i = $('#kcQ'); if (i) i.value = add.q; add.online = []; paint(); };
  ACT.kcRqClear = () => { S.meta.kcQs = []; S.saveMeta(); if (add) paint(); };
  // 1.33 (41): sort the foods found by protein or calories (in 100 g)
  ACT.kcSort = el => { if (!add) return; add.sort = el.dataset.v || ''; paint(); };
  function histFood(h) { const f = h.e.fid ? (foodOfEntry(h.e) || null) : null; if (f) { f.last = h.e; return ownNow(f); } return ownNow(againFood(h.e)); }
  // 1.35.2 (59): the amount a row shows and its + adds: the one typed with the search ("2 roti"), else the last one, else the usual one
  function shownAmt(food) {
    if (food.want) return food.want;
    if (food.last && food.last.un) { const i = food.units.findIndex(x => unitIs(x, food.last.un)); if (i >= 0) return { ui: i, q: food.last.q > 0 ? food.last.q : 1 }; }
    const ui = food.units[food.def] ? food.def : 0, u = food.units[ui];
    return { ui, q: food.defQ > 0 ? food.defQ : u && u.gram ? 100 : 1 };
  }
  function rowHtml(food, i) {
    if (food.last && food.last.pc && !(NW() && food.want)) {
      const l = food.last, star = !NW() && favs().includes(key(food)) ? '<span class="kc-star on" aria-label="Favourite">★</span>' : '';
      return `<div class="list-item tap kc-row" data-act="kcPick" data-i="${i}">${starBtn(food, i)}<div class="grow" style="min-width:0"><div class="small kc-nm" style="font-weight:600">${star}${nameHtml(food.name)}</div>
      <div class="xs muted">${esc(l.per || '')}${l.p >= 1 ? ` · P ${g1(l.p)} g` : ''}</div></div><div class="small" style="font-weight:700">${n0(l.kcal)}</div>${plusBtn(food, i)}</div>`;
    }
    let u = food.units[food.last ? Math.max(0, food.units.findIndex(x => unitIs(x, food.last.un))) : food.def] || food.units[0];
    let q = food.last && food.last.q > 0 ? food.last.q : u.gram ? 100 : 1;
    if (NW()) { const a = shownAmt(food); u = food.units[a.ui] || food.units[0]; q = a.q; }
    const v = times(food.base, u.f * q);
    const star = !NW() && favs().includes(key(food)) ? '<span class="kc-star on" aria-label="Favourite">★</span>' : '';
    // 1.37 (12): a typed or photo food again read "1 as before · P 8 g · Same as before": once is enough
    const again = food.kind === 'again' && u.label === 'as before' && q === 1;
    const line = again ? [food.sub, v.p >= 1 ? `P ${g1(v.p)} g` : ''] : [amountText(q, u), v.p >= 1 ? `P ${g1(v.p)} g` : '', food.tag || food.sub || ''];
    return `<div class="list-item tap kc-row" data-act="kcPick" data-i="${i}">${starBtn(food, i)}<div class="grow" style="min-width:0"><div class="small kc-nm" style="font-weight:600">${star}${nameHtml(food.name)}</div>
      <div class="xs muted">${esc(line.filter(Boolean).join(' · '))}</div></div><div class="small" style="font-weight:700">${n0(v.kcal)}</div>${plusBtn(food, i)}</div>`;
  }
  // 1.33 (40): ＋ adds the food at the amount its row shows (the last amount, or one serving) without opening it
  const plusBtn = (food, i) => (add && !add.recipe && (food.kind !== 'again' || food.from) ? `<button class="kc-plus" data-act="kcQuick" data-i="${i}" aria-label="Add ${esc(food.name)} as shown">+</button>` : '');
  function quickEntry(food, meal) {
    if (NW() && food.want) { const a = food.want; return entryOf(food, a.q, food.units[a.ui] ? a.ui : 0, meal); }
    if (food.last && food.last.pc) { const pi = pieceOf(food); if (pi) return pieceEntry(food, pi, Object.assign(pcDefault(pi), food.last.pc, { on: true }), meal); }
    const ui = Math.max(0, food.last ? food.units.findIndex(x => unitIs(x, food.last.un)) : food.def || 0), u = food.units[ui] || food.units[0];
    const q = food.last && food.last.q > 0 ? food.last.q : u.gram ? 100 : 1;
    if (NW()) { const a = shownAmt(food); return entryOf(food, a.q, food.units[a.ui] ? a.ui : 0, meal); }
    return entryOf(food, q, food.units[ui] ? ui : 0, meal);
  }
  ACT.kcQuick = el => {
    const f = shown[+el.dataset.i]; if (!f || !add) return;
    const m0 = add.meal || mealNow(), e = log((f.fv && favEntry(f.fv, m0)) || withOwn(quickEntry(f, m0), f));          // 1.47: a favourite adds what it is set to
    if (f.kind === 'off' && f.off && f.off.code && !D.myFoods.some(m => m.code === f.off.code)) keepOff(f.off);
    kept(e, f.name); redraw();
    const row = el.closest('.list-item'); if (row && window.Glow) window.Glow(row);
  };
  // after a food is added from the search: the search stays open for the next one (8), with what was added and Done
  function kept(e, nm) {
    if (!add) return;
    if (add.q) rqKeep(add.q);
    add.added = (add.added || []).concat([{ id: e.id, name: nm, kcal: e.kcal }]);
    const b = $('#kcAdded'); if (b) b.outerHTML = addedHtml(); else paint();
    const dn = $('#kcAddDone'); if (dn) dn.hidden = false;
    undoToast(`${nm} added to ${mealOn(e.meal, e.t)} · ${n0(e.kcal)} kcal`, () => {
      D.food = D.food.filter(x => x.id !== e.id); S.save(true);
      if (add && add.added) { add.added = add.added.filter(x => x.id !== e.id); const b2 = $('#kcAdded'); if (b2) b2.outerHTML = addedHtml(); }
      redraw();
    });
  }
  const addedHtml = () => {
    const l = (add && add.added) || []; if (!l.length) return '<div id="kcAdded" hidden></div>';
    const tot = l.reduce((a, x) => a + (x.kcal || 0), 0), last = l[l.length - 1];
    return `<div id="kcAdded" class="kc-added" role="status">✓ <b>${esc(last.name)}</b> added${l.length > 1 ? ` · ${l.length} foods, ${n0(tot)} kcal so far` : ` · ${n0(last.kcal)} kcal`}</div>`;
  };
  ACT.kcAddDone = () => { A.closeSheet(); add = null; };          // (closing first: what was added glows, see glowAdded)
  // 1.33 (33): when the search closes, what was added from it glows once in its meal (the first one scrolled into view)
  function glowAdded(list) {
    if (!list || !list.length || !window.Glow) return;
    setTimeout(() => { if (!$('#sheet').classList.contains('hidden')) return; list.forEach((x, i) => { const r = document.querySelector(`.kc-meal .list-item[data-id="${CSS.escape(x.id)}"]`); if (r) window.Glow(r, i === 0); }); }, 60);
  }
  // ---------------------------------------------------------------- 1.23: your usual meals, and "What should I eat now?"
  // A meal's usual: the foods that were in that meal on at least 40% of the days it was logged in the 28 days before
  // (and on at least 3 of them), each at the amount it was had last. Offered in the meal while it is empty.
  const dayStartOf = t => { const x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); };
  function usualOf(meal, t0) {
    if (st().kcUsual === false) return null;
    const from = t0 - 28 * DAY, days = new Map();
    for (const e of D.food) { if (e.t < from || e.t >= t0 || e.src === 'left' || e.sp || mealOf(e) !== meal) continue; const k = dayStartOf(e.t); if (!days.has(k)) days.set(k, []); days.get(k).push(e); }
    const n = days.size; if (n < 3) return null;
    const seen = new Map();
    for (const [k, list] of days) for (const e of list) { const id = e.fid || 't:' + fold(e.name); if (!seen.has(id)) seen.set(id, { e, days: new Set() }); const x = seen.get(id); x.days.add(k); if (e.t > x.e.t) x.e = e; }
    const items = [...seen.values()].filter(x => x.days.size >= 3 && x.days.size / n >= 0.4).sort((a, b) => b.days.size - a.days.size || (a.e.t % DAY) - (b.e.t % DAY)).slice(0, 6).map(x => x.e);
    if (!items.length) return null;
    return { meal, items, n, kcal: items.reduce((a, e) => a + num(e.kcal), 0), p: items.reduce((a, e) => a + num(e.p), 0) };
  }
  function usualHtml(meal, t0) {
    const u = usualOf(meal, t0); if (!u) return '';
    const names = u.items.slice(0, 3).map(e => esc(e.name)).join(' · ') + (u.items.length > 3 ? ` · and ${u.items.length - 3} more` : '');
    return `<div class="kc-usual" data-meal="${meal}"><div class="grow" style="min-width:0"><div class="xs muted">Your usual ${MEAL_NAME[meal].toLowerCase()}</div><div class="small ellipsis" style="font-weight:600">${names}</div><div class="xs muted">${n0(u.kcal)} kcal · ${g1(u.p)} g protein</div></div><button class="btn sm primary" data-act="kcUsual" data-meal="${meal}">+ Add</button></div>`;
  }
  function addUsual(meal, t0) {
    const u = usualOf(meal, t0); if (!u) return null;
    const made = u.items.map(e => copyOf(e, t0, meal)); made.forEach(e => { delete e.ok; D.food.push(e); }); S.save(true);
    const ids = new Set(made.map(e => e.id));
    undoToast(`Your usual ${MEAL_NAME[meal].toLowerCase()} added · ${n0(u.kcal)} kcal`, () => { D.food = D.food.filter(x => !ids.has(x.id)); S.save(true); redraw(); });
    redraw(); return made;
  }
  ACT.kcUsual = el => { addUsual(el.dataset.meal, day0()); };
  // the usual for the meal the clock says, if today's is still empty (for the + sheet)
  function usualNow() { const t0 = dayStartOf(Date.now()), m = mealAt(Date.now()); if (D.food.some(e => e.t >= t0 && e.t < t0 + DAY && mealOf(e) === m)) return null; return usualOf(m, t0); }
  ACT.kcUsualNow = () => { const t0 = dayStartOf(Date.now()); if (C.toToday) C.toToday(); addUsual(mealAt(Date.now()), t0); };

  // "What should I eat now?": from foods you logged in the last 60 days, the ones that best fill what is left of today.
  const SHARE = { b: 0.25, ms: 0.08, l: 0.32, es: 0.10, d: 0.25 };
  function whatNow() {
    const t0 = dayStartOf(Date.now()), d = C.dayOf(t0), tg = targets(t0), meal = mealAt(Date.now());
    if (!tg) return { none: 'target' };
    const leftK = Math.round(tg.kcal - d.eaten), leftP = Math.max(0, Math.round(tg.p - (d.protein || 0)));
    const order = MEALS.map(m => m[0]), has = m => d.food.some(e => mealOf(e) === m), open = order.slice(order.indexOf(meal)).filter(m => m === meal || !has(m));
    const part = SHARE[meal] / open.reduce((a, m) => a + SHARE[m], 0);
    const budget = leftK > 0 ? Math.max(120, Math.round(leftK * part / 10) * 10) : 0, wantP = Math.round(leftP * part);
    const eatenNow = new Set(d.food.map(e => e.fid || 't:' + fold(e.name)));
    const cands = history(60).filter(h => h.e.src !== 'left' && !h.e.sp && h.e.kcal > 0 && !(h.e.items && h.e.items.length > 1)).map(h => ({ e: h.e, n: h.n, kcal: h.e.kcal, p: h.e.p || 0 }));
    if (cands.length < 4) return { none: 'history', leftK, leftP, meal, budget };
    let list;
    if (leftK <= 60) list = cands.filter(c => c.kcal <= 160).sort((a, b) => a.kcal - b.kcal || b.p - a.p);                       // at or over the target: the lightest things you eat
    else {
      list = cands.filter(c => c.kcal <= Math.max(budget * 1.3, 180)).map(c => {
        const ps = wantP > 0 ? Math.min(c.p, wantP) / wantP : c.p / Math.max(c.kcal, 1) * 4, close = budget ? Math.max(0, 1 - Math.abs(c.kcal - budget) / budget) : 0;
        return Object.assign(c, { sc: (leftP > 0 ? 0.6 : 0.2) * Math.min(1, ps) + (leftP > 0 ? 0.3 : 0.7) * close + 0.1 * Math.min(1, c.n / 5) + (eatenNow.has(c.e.fid || 't:' + fold(c.e.name)) ? -0.15 : 0) });
      }).sort((a, b) => b.sc - a.sc);
    }
    return { leftK, leftP, meal, budget, wantP, list: list.slice(0, 6), tg, usual: leftK > 60 ? usualOf(meal, t0) : null, has: has(meal) };
  }
  function whatSheet() {
    const w = whatNow(), mn = w.meal ? MEAL_NAME[w.meal].toLowerCase() : '', fs = fuelState();
    let h = `<h2>What should I eat now?</h2>${fs ? `<div class="card mb12" id="fuelNow"><div class="k2">⚡ Fuel for today’s workout</div>${fuelHtml(fs, true)}</div>` : ''}`;
    if (w.none === 'target') h += `<p class="muted">Set your daily target first (the card at the top of the Food tab), so GymDay knows what is left of your day.</p>`;
    else {
      h += `<div class="stats"><div class="stat"><div class="k2">${w.leftK >= 0 ? 'Calories left' : 'Over today'}</div><div class="v">${n0(Math.abs(w.leftK))}</div><div class="k">kcal</div></div><div class="stat"><div class="k2">Protein to go</div><div class="v">${w.leftP > 0 ? n0(w.leftP) : '✓'}</div><div class="k">${w.leftP > 0 ? 'g' : 'target reached'}</div></div></div>`;
      if (w.none === 'history') h += `<p class="muted mt12">Log your food for a few days and GymDay will suggest from what you actually eat.</p>`;
      else {
        h += `<p class="small mt12">${w.leftK > 60 ? `For ${mn}: about <b>${n0(w.budget)} kcal</b>${w.wantP > 0 ? ` with <b>${n0(w.wantP)} g</b> of protein or more` : ''}, so the rest of the day still fits.` : w.leftK >= -60 ? `You are at your target for today. Still hungry? These are the lightest things you eat:` : `You are ${n0(-w.leftK)} kcal over today's target. One day over changes nothing; if you are hungry, eat. The lightest things you eat:`}</p>`;
        if (w.usual && !w.has) h += `<div class="kc-usual mt12"><div class="grow" style="min-width:0"><div class="xs muted">Your usual ${mn}</div><div class="small ellipsis" style="font-weight:600">${w.usual.items.slice(0, 3).map(e => esc(e.name)).join(' · ')}${w.usual.items.length > 3 ? ' …' : ''}</div><div class="xs muted">${n0(w.usual.kcal)} kcal · ${g1(w.usual.p)} g protein</div></div><button class="btn sm primary" data-act="kcWhatUsual">+ Add</button></div>`;
        h += `<div class="sp-sub">From what you eat</div>` + (w.list.length ? `<div class="kc-what">${w.list.map((c, i) => `<div class="list-item"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(c.e.name)}</div><div class="xs muted ellipsis">${esc(c.e.per && !/^same as/.test(c.e.per) ? c.e.per + ' · ' : '')}${n0(c.kcal)} kcal · ${g1(c.p)} g protein${w.leftP > 0 && c.p >= 1 ? ` · <span class="green">${Math.min(100, Math.round(c.p / w.leftP * 100))}% of the protein left</span>` : ''}</div></div><button class="btn sm" data-act="kcWhatAdd" data-i="${i}">+ Add</button></div>`).join('')}</div>` : `<p class="small muted">Nothing you have logged lately fits what is left. Search for something small instead.</p>`);
        h += `<p class="xs dim mt12">Suggestions are foods you logged in the last 60 days, at the amount you last had, ranked by how much of the protein and calories left for ${mn || 'now'} they fill. They are ideas, not rules.</p>`;
      }
    }
    whatList = (w.list || []).map(c => c.e);
    h += `<div class="list-item tap mt12" data-act="kcFridgeStart"><span class="sp-ic">📷</span><div class="grow"><div class="small" style="font-weight:600">What can I make?</div><div class="xs muted">A photo of your fridge or shelf: dishes from what you have, with what they bring</div></div><span class="chev">›</span></div>
      <div class="list-item tap" data-act="kcProteinMeals"><span class="sp-ic">🥚</span><div class="grow"><div class="small" style="font-weight:600">Protein per meal</div><div class="xs muted">Which of your meals are light on protein, and what from your own foods fixes it</div></div><span class="chev">›</span></div>`;
    A.openSheet(h + `<div class="row mt16"><button class="btn grow" data-act="kcAdd">Search food</button><button class="btn primary grow" data-act="closeSheet">Done</button></div>`);
  }
  let whatList = [];
  ACT.kcWhatNow = () => { if (C.toToday) C.toToday(); if (A.top().name !== 'calories') A.setRoot('calories'); whatSheet(); };
  ACT.kcWhatAdd = el => {
    const e = whatList[+el.dataset.i]; if (!e) return;
    const t0 = dayStartOf(Date.now()), o = copyOf(e, t0, mealAt(Date.now())); delete o.ok; D.food.push(o); S.save(true); redraw();
    whatSheet(); toast(`${o.name} added to ${mealOn(o.meal, o.t)} · ${n0(o.kcal)} kcal`);
  };
  ACT.kcWhatUsual = () => { const t0 = dayStartOf(Date.now()); addUsual(mealAt(Date.now()), t0); whatSheet(); };

  // 1.22: the search-everything page (find.js): your foods and recipes first, then the food list, as the add sheet's own rows
  // (a tap opens the amount sheet for today, at the meal for this time of day)
  function findRows(q, n) {
    shown = []; add = null;
    const aq = amtTyped(String(q || '').trim()); if (aq) q = aq.q;          // 1.79: "2 roti" is 2 of roti here too
    const fq = fold(q); if (!fq) return [];
    if (C.toToday) C.toToday();
    const push = f => { if (aq) f.want = wantFor(f, aq); shown.push(f); return rowHtml(f, shown.length - 1); };
    const hit = name => { const k = ' ' + fold(name); return fq.split(' ').every(t => altsOf(t).some(a => k.includes(' ' + a))); };
    const rows = D.myFoods.filter(m => hit(m.name)).map(myFood).concat(D.recipes.filter(r => hit(r.name)).map(recipeFood)).map(push);
    hiQ = q;
    if (DB) { let all = search(q, -1); if (aq) all = all.filter(x => !x.near); all.forEach(x => { delete x.near; }); for (const x of all) { if (rows.length >= n) break; rows.push(push(dbFood(x))); } }
    hiQ = '';
    return rows.slice(0, n);
  }
  // 1.35.2 (59): an amount typed with the food: "2 roti", "100g chicken", "1 cup rice", "half plate biryani", "rice 1 cup", "milk 200 ml"
  const AU = { g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', gr: 'g', kg: 'kg', ml: 'ml', l: 'l', ltr: 'l', litre: 'l', liter: 'l', litres: 'l', liters: 'l',
    cup: 'cup', cups: 'cup', mug: 'cup', mugs: 'cup', katori: 'katori', katoris: 'katori', bowl: 'bowl', bowls: 'bowl', glass: 'glass', glasses: 'glass', tumbler: 'glass', tumblers: 'glass',
    plate: 'plate', plates: 'plate', piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece', slice: 'slice', slices: 'slice', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
    tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', scoop: 'scoop', scoops: 'scoop', serving: 'serving', servings: 'serving', handful: 'handful', handfuls: 'handful' };
  const QN = { half: 0.5, quarter: 0.25, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1, an: 1 }, QF = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
  const AMT_N = '(\\d+(?:\\.\\d+)?(?:\\s*[½¼¾])?|\\d+\\s*/\\s*\\d+|[½¼¾]|half|quarter|one|two|three|four|five|six|seven|eight|nine|ten|an?)';
  const AMT_U = '(' + Object.keys(AU).sort((a, b) => b.length - a.length).join('|') + ')';
  const AMT_A = new RegExp('^' + AMT_N + '\\s*' + AMT_U + '?\\.?\\s+(?:of\\s+)?(.+)$'), AMT_B = new RegExp('^(.+?)\\s+' + AMT_N + '\\s*' + AMT_U + '?\\.?$');
  function amtOf(q) {
    const t = String(q || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ').trim(); if (!t) return null;
    const val = x => { x = x.trim(); if (QN[x] != null) return QN[x]; const f = /^(\d+)\s*\/\s*(\d+)$/.exec(x); if (f) return +f[1] / Math.max(1, +f[2]); const m = /^(\d+(?:\.\d+)?)?\s*([½¼¾])?$/.exec(x); return m ? (m[1] ? +m[1] : 0) + (m[2] ? QF[m[2]] : 0) : 0; };
    let m = AMT_A.exec(t), n = 0, u = '', rest = '', w = '';
    if (m) { w = m[1]; n = val(m[1]); u = m[2] ? AU[m[2]] : ''; rest = m[3]; }
    else if ((m = AMT_B.exec(t))) { rest = m[1]; w = m[2]; n = val(m[2]); u = m[3] ? AU[m[3]] : ''; }
    rest = String(rest || '').trim();
    if (!(n > 0) || rest.length < 3) return null;
    if (u === 'kg') { u = 'g'; n *= 1000; } if (u === 'l') { u = 'ml'; n *= 1000; }
    if (!u && n > 30) return null;                   // "chicken 65": part of the name, not how many
    if (!(n <= 5000)) return null;
    return { n: Math.round(n * 1000) / 1000, u, q: rest, w };
  }
  // the amount in what was typed, unless the number belongs to a food's name
  function amtTyped(q0) {
    const aq = NW() && q0 ? amtOf(q0) : null; if (!aq || aq.u) return aq;
    const ph = ' ' + fold(aq.w + ' ' + aq.q.split(' ')[0]);
    if (/^(fry|fried|boil|boiled|roast|roasted|bake|baked|grill|grilled|done|cooked|raw)$/.test(aq.q)) return null;          // "half fry", "half boil"
    return !/^an?$/.test(aq.w) && DB && search0(q0, -1).filter(x => !x.near).slice(0, 3).some(x => x.key.startsWith(ph) || ((x.src === 7 || x.src === 8) && (x.key + ' ').includes(ph + ' '))) ? null : aq;      // "5 star", "24 mantra"
  }
  const UNIT_RE = { cup: /^1 cups?\b/i, katori: /\bkatoris?\b/i, bowl: /\bbowls?\b/i, glass: /\b(glass(es)?|tumblers?)\b/i, plate: /\bplates?\b/i, piece: /\b(pieces?|pcs?)\b/i, slice: /\bslices?\b/i,
    tbsp: /\b(tbsp|tablespoons?)\b/i, tsp: /\b(tsp|teaspoons?)\b/i, scoop: /\bscoops?\b/i, serving: /\bservings?\b/i, handful: /\bhandfuls?\b/i };
  const STD_G = { cup: 240, katori: 150, bowl: 250, glass: 250, plate: 300, tbsp: 15, tsp: 5, scoop: 30, handful: 30 };
  // the typed amount in one food's measures: { ui, q }
  function wantFor(food, a) {
    if (!a || !food || !Array.isArray(food.units) || !food.units.length) return null;
    const U = food.units, gi = U.findIndex(u => u.gram), mi = U.findIndex(u => u.ml), hh = u => !u.gram && !u.ml && u.label !== 'oz';
    const cnt = u => { const m = /^\s*(\d+(?:\.\d+)?)\s/.exec(u.label); return m && +m[1] > 0 ? +m[1] : 1; };
    if (a.u === 'g') return gi >= 0 ? { ui: gi, q: a.n } : null;
    if (a.u === 'ml') return mi >= 0 ? { ui: mi, q: a.n } : gi >= 0 ? { ui: gi, q: a.n } : null;
    if (a.u) {
      const re = UNIT_RE[a.u], i = re ? U.findIndex(u => hh(u) && re.test(u.label)) : -1;
      if (i >= 0) return { ui: i, q: a.n / cnt(U[i]) };
      if (STD_G[a.u] && mi >= 0 && /^(glass|cup|bowl|katori)$/.test(a.u)) return { ui: mi, q: Math.round(STD_G[a.u] * a.n) };
      if (STD_G[a.u] && gi >= 0) return { ui: gi, q: Math.round(STD_G[a.u] * a.n) };
    }
    // how many: of its usual measure when that counts things (1 roti, 1 egg, 1 idli), else of its first measure
    const d = U[food.def] && hh(U[food.def]) ? food.def : U.findIndex(hh);
    return d >= 0 ? { ui: d, q: a.n / cnt(U[d]) } : null;
  }
  const amtWord = a => (a.u === 'g' || a.u === 'ml' ? `${g1(a.n)} ${a.u}` : a.u ? `${fmtQ(a.n)} ${a.u}${a.n > 1 && !/^(katori|tbsp|tsp)$/.test(a.u) ? (a.u === 'glass' ? 'es' : 's') : ''}` : fmtQ(a.n));
  // 1.51: Add food opens on typing. The search box is gone (the foods are found from what is typed, a photo or a barcode); the
  // list keeps what is yours: recent, favourites, your foods and recipes, each one tap to add
  const TATABS = ['recent', 'fav', 'my', 'rec'], TA = () => TON() && !!add && !add.recipe;
  const TABS = [['recent', 'Recent'], ['pop', 'Popular'], ['freq', 'Frequent'], ['fav', 'Favourites'], ['my', 'My foods'], ['rec', 'My recipes']];
  // 1.36 (16): the same dish from two or three tables ("Plain dosa", Indian table; "Dosa, plain", US table) was two or three rows
  // one after another. Now it is one row, the best match (or the one you have logged before), with the others folded under it:
  // "2 other versions". Only food-table rows and GymDay's versions fold; a chain's menu, a label or a packet never does.
  // The same dish = the same words in any order, any plural, leaving out a, an, the, of and homemade.
  const DK_SKIP = new Set(['a', 'an', 'the', 'of', 'homemade']), FOLDS = new Set([0, 1, 2, 3, 4, 5, 6, 12, 13]);
  const dishKey = name => fold(name).split(' ').filter(w => w && !DK_SKIP.has(w)).map(w => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w)).sort().join(' ');
  function foldRows(xs, LM, pushD) {
    const groups = [], at = new Map();
    for (const x of xs) {
      const k = FOLDS.has(x.src) ? dishKey(x.name) : '';
      if (k && at.has(k)) { at.get(k).push(x); continue; }
      const g = [x]; groups.push(g); if (k) at.set(k, g);
    }
    const open = add.vOpen || (add.vOpen = new Set());
    let h = '';
    for (const g of groups) {
      if (g.length > 1) { const mi = g.findIndex(x => LM.has(x.id)); if (mi > 0) g.unshift(g.splice(mi, 1)[0]); }
      h += pushD(g[0]);
      if (g.length < 2) continue;
      const k = dishKey(g[0].name), on = open.has(k), n = g.length - 1;
      h += `<button class="kc-vmore" data-act="kcVers" data-k="${esc(k)}" aria-expanded="${on}">${on ? 'Hide' : n} other version${n === 1 ? '' : 's'}${on ? '' : ' ›'}</button>`;
      if (on) h += `<div class="kc-vers">${g.slice(1).map(pushD).join('')}</div>`;
    }
    return { h, n: groups.length };
  }
  ACT.kcVers = el => { if (!add) return; const o = add.vOpen || (add.vOpen = new Set()), k = el.dataset.k; if (o.has(k)) o.delete(k); else o.add(k); paint(); };
  function listHtml() {
    shown = [];
    const push = f => { shown.push(f); return rowHtml(f, shown.length - 1); };
    const q0 = (add.q || '').trim(), LM = lastMap();
    // 1.35.2 (59): "2 roti" looks for roti and counts each food for 2 of it (not when the number is in a food's name: "5 star", "chicken 65")
    const aq = amtTyped(q0), q = aq ? aq.q : q0, fq = fold(q), wantOf = f => { if (aq) f.want = wantFor(f, aq); return f; };
    const pushD = x => { const f = ownNow(dbFood(x)), l = LM.get(f.fid); if (l) f.last = l; return push(wantOf(f)); };
    let h = '';
    if (!DB) h += `<p class="small muted mt12"><span class="kc-spin"></span> Opening the food list…</p>`;
    if (q) {
      const hit = name => { const k = ' ' + fold(name); return fq.split(' ').every(t => altsOf(t).some(a => k.includes(' ' + a))); };
      const mine = D.myFoods.filter(m => hit(m.name)).map(m => ownNow(myFood(m))), recs = D.recipes.filter(r => hit(r.name)).map(r => ownNow(recipeFood(r)));
      // 1.39 (64): foods logged before with no food behind them (typed, read from a photo, "Same as before") come up by their name
      // too ("milk" finds "Milk, 1 glass", logged 11 days running): a name starting with what was typed first, then the most often had
      const st0 = x => (fold(x.e.name).startsWith(fq) ? 1 : 0), past = history(365).filter(x => !x.e.fid && x.e.src !== 'left' && hit(x.e.name)).sort((a, b) => st0(b) - st0(a) || b.n - a.n || b.e.t - a.e.t).slice(0, 4).map(histFood);
      hiQ = q;
      if (aq) h += `<p class="xs muted kc-amtq" role="status">Amount you typed: <b>${esc(amtWord(aq))}</b>. Tap + to add it, or a food to change it.</p>`;
      if (mine.length || recs.length || past.length) h += `<div class="kc-sec">Yours</div>` + mine.concat(recs, past).map(f => push(wantOf(f))).join('');
      const all = DB ? search(q, add.cu) : [], near = all.filter(x => x.near); let res = all.filter(x => !x.near);
      all.forEach(x => { delete x.near; });
      const dym = DB && res.length < 3 ? didYouMean(q, res.length) : '';
      if (dym) { h += `<div class="list-item tap kc-dym" data-act="kcDym" data-v="${esc(dym)}"><div class="grow small">Did you mean <b>${esc(dym)}</b>?</div><div class="accent">›</div></div>`; if (!res.length) { hiQ = dym; h += `<div class="kc-sec">Foods for “${esc(dym)}”</div>` + foldRows(search(dym, add.cu).filter(x => !x.near).slice(0, 8), LM, pushD).h; hiQ = q; } }
      if (res.length > 1) {
        const so = add.sort || '';
        if (so === 'p') res = res.slice().sort((a, b) => (b.p || 0) - (a.p || 0)); else if (so === 'kcal') res = res.slice().sort((a, b) => (a.kcal || 0) - (b.kcal || 0));
        h += `<div class="kc-sort" role="group" aria-label="Sort the foods found"><span class="xs muted">Sort</span>${[['', 'Best match'], ['p', 'Most protein'], ['kcal', 'Fewest kcal']].map(([k, nm]) => `<button class="chip sm ${so === k ? 'on' : ''}" data-act="kcSort" data-v="${k}" aria-pressed="${so === k}">${nm}</button>`).join('')}${so ? '<span class="xs dim">in 100 g</span>' : ''}</div>`;
      }
      if (res.length) { const fr = foldRows(res, LM, pushD); h += `<div class="kc-sec">${add.cu >= 0 ? esc(DB.cu[add.cu]) + ' · ' : ''}Foods · ${res.length >= 80 ? 'best matches' : fr.n + ' found'}</div>` + fr.h; }
      if (near.length) h += `<div class="kc-sec">Close matches</div>` + foldRows(near, LM, pushD).h;
      hiQ = '';
      if (add.online && add.online.length) h += `<div class="kc-sec">Packaged foods · Open Food Facts</div>` + add.online.map(p => push(offFood(p))).join('');
      if (DB && !all.length && !mine.length && !recs.length && !past.length) h += `<p class="small muted mt12">Nothing in the list matches “${esc(q)}”${add.cu >= 0 ? ` in ${esc(DB.cu[add.cu])}` : ''}.</p>`;
      h += `<div class="list-item tap" data-act="kcOnline"><div class="grow"><div class="small" style="font-weight:600">${add.busy ? '<span class="kc-spin"></span> Searching packaged foods…' : `Search packaged foods online for “${esc(q)}”`}</div><div class="xs muted">Open Food Facts: millions of products, with their labels</div></div><div class="accent">›</div></div>`;
      h += `<div class="list-item tap" data-act="kcOwn"><div class="grow"><div class="small" style="font-weight:600">Add “${esc(q)}” with your own numbers</div><div class="xs muted">calories, and protein, carbs, fat and fibre if you know them</div></div><div class="accent">›</div></div>`;
      return h;
    }
    if (add.cu >= 0 && DB) {
      const list = browse(add.cu);
      const fr = foldRows(list, LM, pushD);
      return h + `<div class="kc-sec">${esc(DB.cu[add.cu])} · ${list.length >= 150 ? 'the first 150, type to find more' : fr.n + ' foods'}</div>` + fr.h;
    }
    if (!add.recipe && !TA() && rqs().length && (!NW() || add.focus)) h += `<div class="kc-rq${NW() ? ' one' : ''}" role="group" aria-label="Your last searches"><span class="xs muted">Searched</span>${rqs().map(x => `<button class="chip sm" data-act="kcRq" data-v="${esc(x)}">${esc(x)}</button>`).join('')}<button class="chip sm ghost" data-act="kcRqClear" aria-label="Forget these searches">✕</button></div>`;
    h += `<div class="kc-tabs">${(TA() ? TABS.filter(x => TATABS.includes(x[0])) : TABS).map(([k, nm]) => `<button class="chip ${add.tab === k ? 'on' : ''}" data-act="kcTab" data-v="${k}">${nm}</button>`).join('')}</div>`;
    if (NW() && add.tab === 'recent' && !add.recipe) h += favStrip();          // 1.47: favourites on top of Recent
    let list = [];
    if (add.tab === 'recent') list = history(90).slice(0, 25).map(histFood);
    else if (add.tab === 'pop') list = DB ? popList().map(dbFood) : [];
    else if (add.tab === 'freq') list = history(60).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 25).map(histFood);
    else if (add.tab === 'fav') list = NW() ? favs().map(favRowFood).filter(Boolean) : favs().map(k => { if (k.startsWith('n:')) { const e = D.food.slice().reverse().find(x => !x.fid && 'n:' + fold(x.name) === k); return e ? againFood(e) : null; } return foodById(k); }).filter(Boolean);
    else if (add.tab === 'my') list = D.myFoods.map(m => ownNow(myFood(m)));
    else if (add.tab === 'rec') list = D.recipes.map(r => ownNow(recipeFood(r)));
    h += list.map(push).join('');
    if (!list.length && !(add.tab === 'pop' && !DB)) h += `<p class="small muted mt12">${{ recent: 'Foods you add show up here.', pop: '', freq: 'Foods you add often show up here.', fav: 'Tap ☆ on a food to keep it here.', my: 'Foods you make or scan are kept here.', rec: 'A recipe adds up its ingredients, so a home dish is one tap.' }[add.tab]}</p>`;
    if (add.tab === 'my') h += `<button class="btn block mt12" data-act="kcNewFood">+ New food</button>`;
    if (add.tab === 'fav' && NW() && !add.recipe && favs().length) h += `<button class="btn block mt12" data-act="kcFavList">✎ Change or arrange favourites</button>`;
    if (add.tab === 'rec') h += `<button class="btn block mt12" data-act="kcRecipeNew">+ New recipe</button><div class="kc-ways mt8"><button class="kc-way" data-act="kcRecipeShot" data-cam="1"><span>📷</span>Photo of a recipe</button><button class="kc-way" data-act="kcRecipeShot"><span>🖼</span>From the gallery</button><button class="kc-way" data-act="kcRecipePaste"><span>📋</span>Paste one</button><button class="kc-way" data-act="kcRecipeLink"><span>🔗</span>From a link</button></div><p class="xs dim mt4">A cookbook page, a screenshot, pasted text or a link (a recipe site or a YouTube video): the AI reads the ingredients, GymDay counts them from its own food list.</p>`;
    return h;
  }
  function cuChips() {
    if (!DB) return '';
    if (NW() && add && !add.recipe && !(add.q || '').trim() && !(add.cu >= 0) && !add.cuShow) return '';          // 1.48: out of the way until wanted
    return `<div class="kc-cus" role="group" aria-label="Cuisine"><button class="chip ${add.cu < 0 ? 'on' : ''}" data-act="kcCu" data-v="-1">All</button>${DB.cu.map((c, i) => `<button class="chip ${add.cu === i ? 'on' : ''}" data-act="kcCu" data-v="${i}">${esc(c)}</button>`).join('')}</div>`;
  }
  const paint = () => { const l = $('#kcList'); if (l) l.innerHTML = listHtml(); const c = $('#kcCus'); if (c) c.innerHTML = cuChips(); };
  // 1.58: a cleaner Add food (asked on 16 Dec: "make it cleaner, less shabby"). One line says the meal and the time (Change
  // opens the meals and the times under it), then the box to type in, Find these foods, Photo, Barcode and More with drawn
  // icons instead of emoji, and the lists under plain tabs. The words "Tap ☆…" no longer sit on top of Recent.
  const ICO = {
    cam: '<path d="M4 8.6A2.6 2.6 0 0 1 6.6 6h1.5l1.5-2h4.8l1.5 2h1.5A2.6 2.6 0 0 1 20 8.6v7.8a2.6 2.6 0 0 1-2.6 2.6H6.6A2.6 2.6 0 0 1 4 16.4z"/><circle cx="12" cy="12.4" r="3.3"/>',
    bar: '<path d="M4 5.5v13" stroke-width="2"/><path d="M7.3 5.5v13" stroke-width="1.2"/><path d="M10.3 5.5v13" stroke-width="2.4"/><path d="M13.6 5.5v13" stroke-width="1.2"/><path d="M16.6 5.5v13" stroke-width="2"/><path d="M20 5.5v13" stroke-width="1.4"/>',
    more: '<circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    less: '<path d="M6 14.5l6-6 6 6"/>',
    quick: '<path d="M4.5 19.5h4L19 9a2.1 2.1 0 0 0-3-3L5.5 16.5z"/><path d="M14.4 7.6l2.9 2.9"/>',
    cmp: '<path d="M4 9l4-4 4 4M8 5v11"/><path d="M20 15l-4 4-4-4M16 19V8"/>',
    thali: '<circle cx="12" cy="12" r="8.4"/><circle cx="9.2" cy="10" r="1.9"/><circle cx="14.7" cy="9.7" r="1.9"/><circle cx="12.4" cy="14.8" r="2.1"/>',
    recipe: '<path d="M4.5 10.5h15v5a3.5 3.5 0 0 1-3.5 3.5H8a3.5 3.5 0 0 1-3.5-3.5z"/><path d="M2.5 10.5h19"/><path d="M9.5 7.2c0-1.1 1.2-1.1 1.2-2.4M13.5 7.2c0-1.1 1.2-1.1 1.2-2.4"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l2.9 1.9"/>',
    down: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>',
  };
  const ico = k => `<svg class="kc-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICO[k]}</svg>`;
  const capFirst = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
  function whenLabel() {
    if (!add || !C.whenNow || !C.whenOn || !C.whenOn()) return '';
    const w = C.whenNow(add.meal);
    return w.k === 'now' ? 'now' : w.k === 'm30' ? '30 min ago' : w.k === 'h1' ? '1 hr ago' : w.k === 'about' ? 'about ' + A.fmtClock(w.t, 12) : A.fmtClock(w.t, 12);
  }
  const taSumHtml = () => { const wl = whenLabel(); return `<b>${esc(capFirst(mealOn(add.meal, day0())))}</b>${wl ? `<span class="kc-ta-sep" aria-hidden="true">·</span><span class="kc-ta-wl">${esc(wl)}</span>` : ''}`; };
  const taSum = () => { const s = $('.kc-ta2 .kc-ta-wt'); if (s && add) s.innerHTML = taSumHtml(); const b = $('.kc-ta2 .kc-ta-when'); if (b && add) b.setAttribute('aria-label', `${capFirst(mealOn(add.meal, day0()))}${whenLabel() ? ', ' + whenLabel() : ''}. ${add.pick ? 'Hide' : 'Change'} the meal or the time`); };
  ACT.kcTaPick = () => {
    if (!add) return; add.pick = !add.pick;
    const p = $('#kcTaPick'); if (p) p.hidden = !add.pick;
    const b = $('.kc-ta2 .kc-ta-when'); if (b) { b.setAttribute('aria-expanded', String(add.pick)); const c = b.querySelector('.kc-ta-wc span'); if (c) c.textContent = add.pick ? 'Hide' : 'Change'; }
    taSum();
  };
  function typeAddSheet() {
    add.focus = false; add.q = ''; add.cu = -1; if (!TATABS.includes(add.tab)) add.tab = 'recent';
    const V = window.Voice, ai = !!(window.Read && window.Read.can()), pick = !!add.pick;
    A.openSheet(`<div class="kc-add kc-ta kc-ta2"><div class="kc-ta-head"><h2>Add food</h2><button class="btn sm" id="kcAddDone" data-act="kcAddDone">Done</button></div>${addedHtml()}
      <button class="kc-ta-when" type="button" data-act="kcTaPick" aria-expanded="${pick}" aria-controls="kcTaPick">${ico('clock')}<span class="kc-ta-wt">${taSumHtml()}</span><span class="kc-ta-wc"><span>${pick ? 'Hide' : 'Change'}</span>${ico('down')}</span></button>
      <div class="kc-ta-pick" id="kcTaPick"${pick ? '' : ' hidden'}><div class="kc-meals" role="group" aria-label="Meal">${MEALS.map(([k, nm]) => `<button class="chip ${add.meal === k ? 'on' : ''}" data-act="kcMealPick" data-v="${k}">${nm}</button>`).join('')}</div>${C.whenRow ? C.whenRow(add.meal) : ''}</div>
      <div class="kc-tbox"><label class="kc-tl" for="kcTypeIn">Type what you ate</label><div class="row kc-tr"><textarea class="input grow" id="kcTypeIn" rows="2" maxlength="2000" placeholder="2 rotis, 1 katori dal, curd" autocapitalize="off" enterkeyhint="done">${esc(add.text || '')}</textarea>${V ? V.micFor('kcTypeIn') : ''}</div></div>
      <p class="xs dim kc-tai" id="kcTypeAi">${ai ? 'Say it your way, with amounts: 2 rotis, 150 g rice, with ghee. What you type goes to the AI service set up for your account, only to be read.' : 'Amounts help: 2 rotis, 1 katori, 150 g. Commas, “and” or “with” split the foods.'}</p>
      <button class="btn primary block kc-tgo" id="kcTypeGo" data-act="kcTypeGo">Find these foods</button>
      <div class="kc-ways kc-ways2"><button class="kc-way" data-act="kcPhoto">${ico('cam')}Photo</button><button class="kc-way" data-act="kcScan">${ico('bar')}Barcode</button><button class="kc-way kc-way-more" data-act="${add.ways ? 'kcWaysLess' : 'kcWaysAll'}" aria-label="${add.ways ? 'Fewer ways to add' : `More ways to add: quick add, thali, recipe${window.Packs179 ? ', which pack is better' : ''}`}" aria-expanded="${!!add.ways}">${ico(add.ways ? 'less' : 'more')}</button></div>
      ${add.ways ? `<div class="kc-ways kc-ways3"><button class="kc-way" data-act="kcOwn">${ico('quick')}Quick add</button><button class="kc-way" data-act="kcThali" data-meal="${esc(add.meal)}">${ico('thali')}Thali</button><button class="kc-way" data-act="kcRecipeNew">${ico('recipe')}Recipe</button>${window.Packs179 ? `<button class="kc-way" data-act="packCmp">${ico('cmp')}Which pack is better?</button>` : ''}</div>` : ''}
      <div id="kcCus" hidden></div><div id="kcList" class="kc-list">${listHtml()}</div></div>`,
      s => {
        s.querySelector('.panel').classList.add('kc-tall');
        taSum();
        const i = s.querySelector('#kcTypeIn');
        const go = s.querySelector('#kcTypeGo'), dim = () => { const no = !i.value.trim(); go.classList.toggle('kc-tgo0', no); go.setAttribute('aria-disabled', String(no)); }; dim();          // (1.69: said to a screen reader too)
        if (window.Near169) window.Near169.food(s);          // 1.69: the box is one line until it is used, so the foods you had before stand higher (near169.js)
        i.addEventListener('input', () => { if (add) add.text = i.value; dim(); });
        i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACT.kcTypeGo(); } });
        // a time that is chosen picks its meal, until a meal is tapped; the line at the top follows both
        if (C.whenHook) C.whenHook(w => {
          if (!add || !$('.kc-ta')) return;
          if (!add.mealSet && w && !w.auto) { const m = mealAt(w.t); if (m !== add.meal) { add.meal = m; document.querySelectorAll('.kc-ta .kc-meals .chip').forEach(c => c.classList.toggle('on', c.dataset.v === m)); const r = $('.kc-ta .kc-when'); if (r) r.dataset.meal = m; } }
          taSum();
        });
      }, () => { const a = add; if (C.whenHook) C.whenHook(null); glowAdded(a && a.added ? a.added.slice() : []); });
    if (!DB) loadDb().then(() => { if (add && $('#kcList')) paint(); }).catch(() => { /* recent and favourites don't need the list */ });
  }
  ACT.kcTypeGo = () => {
    if (!add) return; const i = $('#kcTypeIn'); if (i) add.text = i.value;
    const text = String(add.text || '').trim(); if (!text) { toast('Type what you ate first'); if (i) i.focus(); return; }
    const M = window.Meals; if (!M || !M.typed) return;
    const meal = add.meal; if (M.typed(text, meal) !== false) add.text = '';
  };
  // 1.71.2: said, it goes straight on: Send reads the meal, with no second tap (Stop shows the words first, as before)
  window.VoiceOn = window.VoiceOn || {};
  window.VoiceOn.kcTypeIn = {
    label: 'Send', busy: 'Reading your meal…', can: () => !!(add && window.Read && window.Read.can()),
    go: (text, heard) => { if (!add) return false; const i = $('#kcTypeIn'), t = String(i ? i.value : add.text || '').trim(), all = (t ? t + ', ' : '') + text; add.text = ''; if (A.draftDone) A.draftDone(); window.Read.text(all, { meal: add.meal, said: 1, heard: t ? '' : heard }); }
  };
  function addSheet() {
    if (TA()) return typeAddSheet();
    const rec = add.recipe; add.focus = false;
    A.openSheet(`<div class="kc-add"><div class="row"><h2 class="grow" style="margin:0">${rec ? 'Add an ingredient' : 'Add to ' + esc(mealOn(add.meal, day0()))}</h2>${rec ? `<button class="btn sm" data-act="kcRecipeBack">Back to recipe</button>` : `<button class="btn sm primary" id="kcAddDone" data-act="kcAddDone" ${add.added && add.added.length ? '' : 'hidden'}>Done</button>`}</div>${rec ? '' : addedHtml()}
      ${rec ? '' : `<div class="kc-meals" role="group" aria-label="Meal">${MEALS.map(([k, nm]) => `<button class="chip ${add.meal === k ? 'on' : ''}" data-act="kcMealPick" data-v="${k}">${nm}</button>`).join('')}</div>`}
      ${NW() ? `<div class="kc-qw"><input class="input" id="kcQ" placeholder="Search foods" aria-label="Search foods" autocomplete="off" enterkeyhint="search" value="${esc(add.q || '')}"></div>` : `<input class="input" id="kcQ" placeholder="Search 32,000 foods: dosa, ragi roti, Maggi…" autocomplete="off" enterkeyhint="search" value="${esc(add.q || '')}">`}
      ${rec ? '' : NW() && add.ways ? `<div class="kc-ways kc-waysx"><button class="kc-way" data-act="kcPhoto"><span>📷</span>Photo</button><button class="kc-way" data-act="kcScan"><span>▥</span>Barcode</button><button class="kc-way" data-act="kcType" data-meal="${esc(add.meal)}"><span>✍</span>Type it</button><button class="kc-way" data-act="kcOwn"><span>✎</span>Quick add</button><button class="kc-way" data-act="kcRecipeNew"><span>🍲</span>Recipe</button><button class="kc-way" data-act="kcThali" data-meal="${esc(add.meal)}"><span>🍛</span>Thali</button><button class="kc-way" data-act="kcCuShow" aria-label="Browse foods by cuisine"><span>🌏</span>Cuisines</button><button class="kc-way" data-act="kcWaysLess" aria-label="Fewer ways to add"><span>⌃</span>Less</button></div>`
        : window.__calm === false ? `<div class="kc-ways"><button class="kc-way" data-act="kcPhoto"><span>📷</span>Photo</button><button class="kc-way" data-act="kcScan"><span>▥</span>Barcode</button><button class="kc-way" data-act="kcOwn"><span>✎</span>Quick add</button><button class="kc-way" data-act="kcRecipeNew"><span>🍲</span>Recipe</button><button class="kc-way" data-act="kcType" data-meal="${esc(add.meal)}"><span>✍</span>Type it</button><button class="kc-way" data-act="kcThali" data-meal="${esc(add.meal)}"><span>🍛</span>Thali</button>${window.Orders ? `<button class="kc-way" data-act="ordShot" data-meal="${esc(add.meal)}"><span>🧾</span>Order</button><button class="kc-way" data-act="packCmp"><span>⚖</span>Compare</button>` : ''}</div>`
        : `<div class="kc-ways kc-ways4"><button class="kc-way" data-act="kcPhoto"><span>📷</span>Photo</button><button class="kc-way" data-act="kcScan"><span>▥</span>Barcode</button><button class="kc-way" data-act="kcType" data-meal="${esc(add.meal)}"><span>✍</span>Type it</button><button class="kc-way" data-act="kcWaysAll" aria-label="More ways to add: quick add, recipe, thali, cuisines"><span>⋯</span>More</button></div>`}
      <div id="kcCus">${cuChips()}</div><div id="kcList" class="kc-list">${listHtml()}</div></div>`,
      s => {
        s.querySelector('.panel').classList.add('kc-tall');
        const i = s.querySelector('#kcQ'); let tm = 0;
        i.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { if (!add) return; add.q = i.value; add.online = []; paint(); }, 110); });
        i.addEventListener('keydown', e => { if (e.key === 'Enter') { i.blur(); } });
        if (NW()) {                                                             // 1.48: the last searches show while the box is in use
          let ft = 0;
          i.addEventListener('focus', () => { clearTimeout(ft); if (!add || add.focus) return; add.focus = true; if (!(add.q || '').trim()) paint(); });
          i.addEventListener('blur', () => { clearTimeout(ft); ft = setTimeout(() => { if (!add || !add.focus || document.activeElement === i) return; add.focus = false; if (!(add.q || '').trim() && $('#kcList')) paint(); }, 250); });
          const l = s.querySelector('#kcList'); if (l) l.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.kc-rq')) e.preventDefault(); });
        }
      }, () => { const a = add; glowAdded(a && a.added ? a.added.slice() : []); });
    if (!DB) loadDb().then(() => { if (add && $('#kcList')) paint(); }).catch(e => { const l = $('#kcList'); if (l) l.innerHTML = `<p class="small muted mt12">${esc(e.message || "The food list couldn't be opened")}. Quick add still works.</p>`; });
  }
  ACT.kcAdd = el => {
    const meal = el && el.dataset && MEAL_NAME[el.dataset.meal] ? el.dataset.meal : (add && add.meal) || mealNow();
    add = { meal, q: '', tab: D.food.length ? 'recent' : 'pop', cu: -1, online: [], mealSet: !!(el && el.dataset && MEAL_NAME[el.dataset.meal]) };
    if (C.whenReset) C.whenReset();
    addSheet();
  };
  ACT.kcAddHome = () => { if (C.toToday) C.toToday(); A.go('calories'); add = null; ACT.kcAdd(); };
  ACT.kcMealPick = el => { if (!add) return; add.meal = el.dataset.v; add.mealSet = true; el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); const h = $('.kc-add h2'); if (h && !$('.kc-ta2')) h.textContent = 'Add to ' + mealOn(add.meal, day0());
    const w = $('.kc-add .kc-when'); if (w && C.whenRow) { const t = document.createElement('div'); t.innerHTML = C.whenRow(add.meal); if (t.firstChild) w.parentNode.replaceChild(t.firstChild, w); } taSum(); };          // 1.51: "About 8:00 am" follows the meal
  ACT.kcTab = el => { if (!add) return; add.tab = el.dataset.v; paint(); };
  ACT.kcCu = el => { if (!add) return; const v = +el.dataset.v; add.cu = add.cu === v ? -1 : v; paint(); };
  ACT.kcOnline = async () => {
    if (!add || add.busy) return; const q = (add.q || '').trim(); if (!q) return;
    add.busy = true; paint();
    try { add.online = await offSearch(q); if (!add.online.length) toast('No packaged food found online for that'); }
    catch (e) { toast((e && e.message) || "Couldn't search online. Check the internet connection."); }
    if (add) { add.busy = false; paint(); }
  };

  // =====================================================================================================
  // v1.11: Eating out. A photo of the plate first (the AI is told it's a restaurant meal), then the person's own restaurants
  // (each keeps what was eaten there, synced), chain menus (McDonald's India) and restaurant dishes by cuisine at the
  // serving sizes restaurants give (foods.js doc.out, built by food_eatout.py).
  // =====================================================================================================
  const places = () => (Array.isArray(D.places) ? D.places : (D.places = []));
  let out = null;            // { meal, place (id or ''), view: '' | 'cat' | 'chain' | 'place', i, q }
  let lastPlace = '';        // the restaurant picked last, until the app is closed
  let outShown = [];
  const outCats = () => (DB && DB.out && Array.isArray(DB.out.c) ? DB.out.c : []);
  // a dish as a restaurant serves it: its restaurant servings first, under the name on the menu
  function outFood(fid, shown) {
    const x = DB && DB.byId.get(fid); if (!x) return null;
    const f = dbFood(x), ps = portionsOf((DB.out && DB.out.p && DB.out.p[fid + '|' + shown]) || '');
    if (ps.length) { f.units = ps.map(u => ({ label: u.label, g: u.g, f: u.g / 100 })).concat(f.units); f.def = 0; f.defQ = 0; }
    if (shown && fold(shown) !== fold(x.name)) { f.note = `Counted as “${x.name}” from the food list. ${f.note || ''}`.trim(); f.name = shown; }
    f.sub = 'Eating out · ' + (f.sub || ''); return f;
  }
  let chainsKept = null;
  function chainsOf() {
    if (chainsKept && chainsKept.db === DB) return chainsKept.list;
    const by = new Map(), meta = (DB.out && DB.out.k) || {};
    for (const x of DB.list) if (isChainRow(x)) { const g = String(DB.gr[x.gr] || '').replace(/^Restaurant chains: /, ''); if (!by.has(g)) by.set(g, []); by.get(g).push(x); }
    const list = [...by.entries()].map(([name, rows]) => ({ name, rows: rows.sort((a, b) => (a.key < b.key ? -1 : 1)), kind: (meta[name] || [])[0] || 'Fast food & pizza', city: (meta[name] || [])[1] || '' }))
      .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
    chainsKept = { db: DB, list };
    return list;
  }
  // v1.34: where a chain's numbers come from, in a few words
  const chainWhere = c => c.rows.every(x => x.src === 12) ? 'estimates from a nutrition database' : c.rows.every(x => x.src === 14) ? 'worked out by GymDay from its menu'
    : c.rows.some(x => x.src === 11 || x.src === 14) ? 'its own numbers, some worked out' : 'its own numbers';
  const PKINDS = ['South Indian', 'Biryani & kebabs', 'North Indian & street food', 'Sweets & desserts', 'Cafés & bakeries', 'Fast food & pizza'];
  const KIND_IC = { 'South Indian': '🥞', 'Biryani & kebabs': '🍛', 'North Indian & street food': '🍲', 'Sweets & desserts': '🍨', 'Cafés & bakeries': '☕', 'Fast food & pizza': '🍔' };
  const chainRow = c => `<div class="list-item tap" data-act="kcOutChain" data-v="${esc(c.name)}"><span class="sp-ic">${KIND_IC[c.kind] || '🍔'}</span><div class="grow" style="min-width:0"><div class="small" style="font-weight:600">${esc(c.name)}</div><div class="xs muted ellipsis">${c.city ? esc(c.city) + ' · ' : ''}${c.rows.length} items, ${chainWhere(c)}</div></div><span class="chev">›</span></div>`;
  function chainsHtml() {
    const all = chainsOf(), open = out.kinds || (out.kinds = {});
    return PKINDS.map(k => { const cs = all.filter(c => c.kind === k); if (!cs.length) return ''; const on = !!open[k];
      return `<button class="list-item tap kc-kind" data-act="kcOutKind" data-v="${esc(k)}" aria-expanded="${on}"><span class="sp-ic">${KIND_IC[k]}</span><div class="grow" style="min-width:0;text-align:left"><div class="small" style="font-weight:600">${esc(k)}</div><div class="xs muted ellipsis">${esc(cs.slice(0, 4).map(c => c.name).join(', '))}${cs.length > 4 ? '…' : ''}</div></div><span class="xs muted">${cs.length}</span><span class="chev">${on ? '⌃' : '⌄'}</span></button>${on ? `<div class="kc-kindlist">${cs.map(chainRow).join('')}</div>` : ''}`; }).join('');
  }
  const placeOf = id => places().find(p => p.id === id) || null;
  // what was eaten at a restaurant is kept with it: the same food and amount is one tap next time
  function placeKeep(id, e) {
    const p = placeOf(id); if (!p) return;
    const k = (e.fid || '') + '|' + fold(e.name), items = Array.isArray(p.items) ? p.items : (p.items = []);
    const keep = { k, name: e.name, kcal: e.kcal, per: e.per || '' };
    for (const f of ['fid', 'q', 'un', 'g', 'p', 'c', 'f', 'fib']) if (e[f] != null && e[f] !== '') keep[f] = e[f];
    if (e.pc) keep.pc = e.pc; if (Array.isArray(e.items)) keep.items = e.items;
    const i = items.findIndex(x => x.k === k);
    if (i >= 0) { keep.n = (items[i].n || 1) + 1; items.splice(i, 1); } else keep.n = 1;
    items.unshift(keep); if (items.length > 80) items.length = 80;
    p.t = Date.now(); S.save(true);
  }
  function outRow(f, i, sub) {
    const u = f.units[f.def] || f.units[0], v = times(f.base, u.f * (u.gram ? 100 : 1));
    return `<div class="list-item tap" data-act="kcOutPick" data-i="${i}"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(f.name)}</div>
      <div class="xs muted ellipsis">${esc(sub || amountText(u.gram ? 100 : 1, u))}${v.p >= 1 ? ` · P ${g1(v.p)} g` : ''}</div></div><div class="small" style="font-weight:700">${n0(v.kcal)}</div></div>`;
  }
  // a dish eaten at one of the person's restaurants, as it was logged there
  function keptRow(it, i) {
    return `<div class="list-item tap" data-act="kcOutPick" data-i="${i}"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(it.name)}</div>
      <div class="xs muted ellipsis">${esc(it.per || '')}${it.p >= 1 ? ` · P ${g1(it.p)} g` : ''}${it.n > 1 ? ` · had ${it.n} times` : ''}</div></div><div class="small" style="font-weight:700">${n0(it.kcal)}</div><button class="ib kc-again" data-act="kcOutAgain" data-i="${i}" aria-label="Add ${esc(it.name)} again">+</button></div>`;
  }
  function outListHtml() {
    outShown = [];
    const push = (f, sub) => { outShown.push(f); return outRow(f, outShown.length - 1, sub); };
    const q = fold(out.q || '');
    if (!DB) return `<p class="small muted mt12"><span class="kc-spin"></span> Opening the menus…</p>`;
    if (q) {
      const qw = q.split(' ').filter(Boolean).map(altsOf);           // 1.34: other spellings too ("jigardanda" finds Jigarthanda)
      const hit = s => { const t = ' ' + fold(s); return qw.every(a => a.some(w => t.includes(' ' + w))); };
      let h = '';
      const pl = places().filter(p => hit(p.name));
      if (pl.length) h += `<div class="kc-sec">Your restaurants</div>` + pl.map(p => `<div class="list-item tap" data-act="kcOutPlace" data-id="${esc(p.id)}"><span class="sp-ic">📍</span><div class="grow small" style="font-weight:600">${esc(p.name)}</div><span class="chev">›</span></div>`).join('');
      const dishes = []; for (const [, ds] of outCats()) for (const [fid, shown] of ds) if (hit(shown)) dishes.push([fid, shown]);
      if (dishes.length) h += `<div class="kc-sec">Restaurant dishes</div>` + dishes.slice(0, 40).map(([fid, shown]) => { const f = outFood(fid, shown); return f ? push(f) : ''; }).join('');
      const plc = chainsOf().filter(c => hit(c.name) || hit(c.name + ' ' + c.city));
      if (plc.length) h += `<div class="kc-sec">Places</div>` + plc.slice(0, 8).map(chainRow).join('');
      const ch = []; for (const c of chainsOf()) for (const x of c.rows) if (hit(x.name)) ch.push(x);
      if (ch.length) h += `<div class="kc-sec">Chains</div>` + ch.slice(0, 30).map(x => push(dbFood(x))).join('');
      if (!h) h += `<p class="small muted mt12">No restaurant dish called “${esc(out.q)}” in the app. Look it up on the web, take a photo of it, or look in the whole food list.</p>`;
      h += `<div class="list-item tap" data-act="kcMenu" data-q="${esc(out.q)}"><span class="sp-ic">🌐</span><div class="grow"><div class="small" style="font-weight:600">Is “${esc(out.q)}” a restaurant? Get its menu</div><div class="xs muted">The menu it serves now, from the web, then each item with its sizes and choices</div></div><div class="accent">›</div></div>`;
      h += `<div class="list-item tap" data-act="kcOutWeb" data-q="${esc(out.q)}"><span class="sp-ic">🔎</span><div class="grow"><div class="small" style="font-weight:600">Look up “${esc(out.q)}” on the web</div><div class="xs muted">The calories and macros, from the restaurant's own numbers where they're online</div></div><div class="accent">›</div></div>`;
      return h + `<div class="list-item tap" data-act="kcOutAll"><div class="grow"><div class="small" style="font-weight:600">Search the whole food list for “${esc(out.q)}”</div><div class="xs muted">32,000 foods and packs</div></div><div class="accent">›</div></div>`;
    }
    if (out.view === 'cat') {
      const c = outCats()[out.i]; if (!c) { out.view = ''; return outListHtml(); }
      return `<button class="btn sm mt8" data-act="kcOutHome">‹ All</button><div class="kc-sec">${esc(c[0])} · ${c[1].length}</div>` + c[1].map(([fid, shown]) => { const f = outFood(fid, shown); return f ? push(f) : ''; }).join('');
    }
    if (out.view === 'chain') {
      const c = chainsOf().find(x => x.name === out.i); if (!c) { out.view = ''; return outListHtml(); }
      return `<button class="btn sm mt8" data-act="kcOutHome">‹ All</button><div class="kc-sec">${esc(c.name)} · ${c.rows.length} items</div><p class="xs muted">${c.city ? esc(c.city) + '. ' : ''}Numbers: ${chainWhere(c)}${c.rows.some(x => x.src === 14) ? '. Tap a dish to see how' : ''}.</p>` + c.rows.map(x => push(dbFood(x))).join('');
    }
    if (out.view === 'place') {
      const p = placeOf(out.i); if (!p) { out.view = ''; return outListHtml(); }
      const items = (p.items || []).slice().sort((a, b) => (b.n || 1) - (a.n || 1));
      outShown = items.map(it => ({ kept: it }));
      return `<div class="row mt8"><button class="btn sm" data-act="kcOutHome">‹ All</button><div class="grow"></div><button class="btn sm danger" data-act="kcOutForget" data-id="${esc(p.id)}">Forget this place</button></div>
        <div class="kc-sec">📍 ${esc(p.name)}${items.length ? ` · what you've had here` : ''}</div>${items.map(keptRow).join('')}
        ${items.length ? '' : `<p class="small muted mt8">Nothing yet. Take a photo of your plate, or pick dishes below: they're kept with ${esc(p.name)} for next time.</p>`}
        <div class="list-item tap mt8" data-act="kcMenu" data-q="${esc(p.name)}"><span class="sp-ic">🌐</span><div class="grow"><div class="small" style="font-weight:600">${esc(p.name)}’s menu from the web</div><div class="xs muted">What it serves now, with each item's sizes and choices</div></div><span class="chev">›</span></div>
        <div class="kc-sec">Restaurant dishes</div>${catsHtml()}`;
    }
    const ps = places().slice().sort((a, b) => (b.t || 0) - (a.t || 0));
    return `<div class="kc-sec">Your restaurants</div>
      <div class="kc-fr kc-places">${ps.slice(0, 12).map(p => `<button class="chip ${out.place === p.id ? 'on' : ''}" data-act="kcOutPlace" data-id="${esc(p.id)}">📍 ${esc(p.name)}</button>`).join('')}<button class="chip" data-act="kcOutNew">+ A place</button></div>
      ${ps.length ? '' : `<p class="xs dim mt4">Add the place you're eating at: what you eat there is kept with it, so next time it's one tap.</p>`}
      <div class="kc-sec">Chains and famous places</div>${chainsHtml()}
      <div class="list-item tap" data-act="kcMenu"><span class="sp-ic">🌐</span><div class="grow"><div class="small" style="font-weight:600">A restaurant's menu from the web</div><div class="xs muted">The menu it serves now, then each item with its sizes, milk, extras and other choices</div></div><span class="chev">›</span></div>
      ${window.Orders ? `<div class="list-item tap" data-act="ordShot" data-meal="${esc(out ? out.meal : '')}"><span class="sp-ic">🧾</span><div class="grow"><div class="small" style="font-weight:600">From an order screenshot</div><div class="xs muted">Swiggy, Zomato or a bill: each item with that restaurant's numbers</div></div><span class="chev">›</span></div>` : ''}
      <div class="list-item tap" data-act="kcOutWeb"><span class="sp-ic">🔎</span><div class="grow"><div class="small" style="font-weight:600">Not here? Look it up on the web</div><div class="xs muted">Type the order in your own words (“flat white, small, skimmed milk”): the numbers are found online, with the pages they came from</div></div><span class="chev">›</span></div>
      <div class="kc-sec">Restaurant dishes</div>${catsHtml()}`;
  }
  const catsHtml = () => outCats().map(([c, ds], i) => `<div class="list-item tap" data-act="kcOutCat" data-i="${i}"><div class="grow"><div class="small" style="font-weight:600">${esc(c)}</div><div class="xs muted ellipsis">${esc(ds.slice(0, 4).map(d => d[1]).join(', '))}…</div></div><span class="xs muted">${ds.length}</span><span class="chev">›</span></div>`).join('');
  const outPaint = () => { const l = $('#kcOutList'); if (l) l.innerHTML = outListHtml(); const at = $('#kcOutAt'); if (at) at.innerHTML = atHtml(); };
  const atHtml = () => { const p = out && out.place ? placeOf(out.place) : null; return p ? `📍 At <b>${esc(p.name)}</b> · <button class="linkish" data-act="kcOutLeave">not here</button>` : ''; };
  function outSheet() {
    out = out || { meal: mealNow(), place: lastPlace, view: '', i: 0, q: '' };
    A.openSheet(`<div class="kc-add"><h2 style="margin:0">Eating out</h2>
      <div class="kc-meals mt8" role="group" aria-label="Meal">${MEALS.map(([k, nm]) => `<button class="chip ${out.meal === k ? 'on' : ''}" data-act="kcOutMeal" data-v="${k}">${nm}</button>`).join('')}</div>
      <p class="small mt8" id="kcOutAt">${atHtml()}</p>
      <button class="btn primary block mt8 kc-outphoto" data-act="kcOutPhoto">📷 Photo of your plate<span class="xs">The AI reads it as a restaurant meal: bigger portions, more oil</span></button>
      <input class="input mt12" id="kcOutQ" placeholder="A dish or a restaurant: dosa, McSpicy…" aria-label="Search a dish or a restaurant" autocomplete="off" enterkeyhint="search" value="${esc(out.q || '')}">
      <div id="kcOutList" class="kc-list">${outListHtml()}</div></div>`,
      s => {
        s.querySelector('.panel').classList.add('kc-tall');
        const i = s.querySelector('#kcOutQ'); let tm = 0;
        i.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { if (!out) return; out.q = i.value; outPaint(); }, 120); });
        i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
      });
    if (!DB) loadDb().then(() => { if (out && $('#kcOutList')) outPaint(); }).catch(() => { });
  }
  ACT.kcOut = () => { if (NOUT()) return; out = null; outSheet(); };          // 1.47: eating out is gone from the app (new ways)
  ACT.kcOutMeal = el => { if (!out) return; out.meal = el.dataset.v; el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); };
  ACT.kcOutHome = () => { if (!out) return; out.view = ''; out.q = ''; const i = $('#kcOutQ'); if (i) i.value = ''; outPaint(); };
  ACT.kcOutCat = el => { if (!out) return; out.view = 'cat'; out.i = +el.dataset.i; outPaint(); $('#kcOutList').scrollIntoView({ block: 'start' }); };
  ACT.kcOutKind = el => { if (!out) return; const k = el.dataset.v; out.kinds = out.kinds || {}; out.kinds[k] = !out.kinds[k]; outPaint(); };
  ACT.kcOutChain = el => { if (!out) return; out.view = 'chain'; out.i = el.dataset.v; outPaint(); $('#kcOutList').scrollIntoView({ block: 'start' }); };
  ACT.kcOutPlace = el => { if (!out) return; const id = el.dataset.id; out.place = lastPlace = id; out.view = 'place'; out.i = id; out.q = ''; const i = $('#kcOutQ'); if (i) i.value = ''; outPaint(); };
  ACT.kcOutLeave = () => { if (!out) return; out.place = lastPlace = ''; if (out.view === 'place') out.view = ''; outPaint(); };
  ACT.kcOutNew = () => {
    A.openSheet(`<h2>Where are you eating?</h2><div class="mt8">${A.fl({ id: 'kcPlaceName', label: 'Name of the place', ph: 'e.g. Paradise Biryani, Koramangala', attrs: 'maxlength="60" autocomplete="off" enterkeyhint="done"' })}</div>
      <p class="xs dim mt8">What you eat here is kept with it, so next time it's one tap. It's kept with your data, and synced if you're signed in.</p>
      <div class="row mt16"><button class="btn" data-act="kcOutNewBack">Back</button><button class="btn primary grow" data-act="kcOutNewSave">Eating here</button></div>`,
      s => { const i = s.querySelector('#kcPlaceName'); if (i && !('ontouchstart' in window)) i.focus(); });
  };
  ACT.kcOutNewBack = () => outSheet();
  ACT.kcOutNewSave = () => {
    const name = String(($('#kcPlaceName') || {}).value || '').trim().slice(0, 60); if (!name) { A.fieldErr('kcPlaceName', 'Type the name of the place.'); return; }
    let p = places().find(x => fold(x.name) === fold(name));
    if (!p) { p = { id: S.uid(), name, items: [], t: Date.now() }; places().push(p); S.save(true); }
    out = out || { meal: mealNow(), view: '', i: 0, q: '' }; out.place = lastPlace = p.id; out.view = 'place'; out.i = p.id; out.q = ''; outSheet();
  };
  ACT.kcOutForget = el => {
    const id = el.dataset.id, p = placeOf(id); if (!p) return;
    D.places = places().filter(x => x.id !== id); if (D.gone) D.gone['w:' + id] = Date.now(); S.save(true);
    if (out) { if (out.place === id) out.place = ''; out.view = ''; } if (lastPlace === id) lastPlace = '';
    outPaint();
    undoToast(`${p.name} forgotten`, () => { places().push(p); if (D.gone) delete D.gone['w:' + id]; S.save(true); outPaint(); });
  };
  ACT.kcOutAll = () => { const q = out ? out.q : ''; add = { meal: out ? out.meal : mealNow(), q, tab: 'recent', cu: -1, online: [] }; addSheet(); };
  ACT.kcOutPick = el => {
    const x = outShown[+el.dataset.i]; if (!x || !out) return;
    if (x.kept) {                                            // the same as last time at this place
      const it = x.kept, f = it.fid ? (outFood(it.fid, it.name) || foodById(it.fid)) : null;
      if (f && (f.units.some(u => unitIs(u, it.un)) || (it.pc && pieceOf(f)))) return openPick(f, { back: 'out', meal: out.meal, entry: it });
      return ACT.kcOutAgain(el);
    }
    openPick(x, { back: 'out', meal: out.meal, byAmount: true });
  };
  // one tap: the same dish and amount as last time at this place
  ACT.kcOutAgain = (el, ev) => {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const x = outShown[+el.dataset.i]; if (!x || !x.kept || !out) return; const it = x.kept;
    const e = { id: S.uid(), t: stampMeal(out.meal), meal: out.meal, name: it.name, kcal: it.kcal || 0, src: it.fid ? 'list' : 'typed' };
    for (const f of ['fid', 'q', 'un', 'g', 'p', 'c', 'f', 'fib', 'per', 'pc', 'items']) if (it[f] != null) e[f] = it[f];
    if (out.place) e.at = out.place;
    log(e); if (out.place) placeKeep(out.place, e);
    redraw(); outPaint();
    undoToast(`${it.name} added to ${mealOn(e.meal, e.t)} · ${n0(e.kcal)} kcal`, () => { D.food = D.food.filter(y => y.id !== e.id); S.save(true); redraw(); });
  };
  // ---------------------------------------------------------------- v1.12: a dish that isn't in the app, looked up on the web
  let web = null;
  const BASIS = { restaurant: "the restaurant's own numbers", 'delivery app': 'its Swiggy or Zomato listing', database: 'a nutrition database', estimate: 'an estimate from the recipe' };
  // v1.25: an item's choices. Its sizes carry the whole item's numbers; every other choice says what it changes (minus allowed),
  // growing with the size where the server marked it. sel = one index for a pick-one group, a list of indexes for a pick-any group.
  const selOf = r => ((r && r.groups) || []).map(g => {
    if (!g.one) return g.options.map((o, i) => (o.sel ? i : -1)).filter(i => i >= 0);
    const s = g.options.findIndex(o => o.sel), u = g.options.findIndex(o => o.usual);
    return s >= 0 ? s : Math.max(0, u);
  });
  function orderCalc(r, sel) {
    const gs = (r && r.groups) || [], zi = gs.findIndex(g => g.sizes), names = [], amt = o => (o && (o.ml || o.grams)) || 0;
    let kcal = r.kcal || 0, p = r.protein || 0, c = r.carbs || 0, f = r.fat || 0, fib = r.fibre != null ? r.fibre : null, g = r.grams || 0, k = 1, est = false, serving = r.serving || '';
    if (zi >= 0 && sel) {
      const zg = gs[zi], o = zg.options[sel[zi]], u = zg.options.find(x => x.usual) || zg.options[0];
      if (o) {
        names.push(o.name);
        if (o !== u) {
          k = amt(o) && amt(u) ? amt(o) / amt(u) : (u.kcal > 0 ? o.kcal / u.kcal : 1);
          kcal = o.kcal; p = o.protein; c = o.carbs; f = o.fat; if (fib != null) fib *= k; g = amt(o) || g * k; if (o.est) est = true;
          serving = o.name + (o.ml ? ` (${n0(o.ml)} ml)` : o.grams ? ` (${n0(o.grams)} g)` : '');
        }
      }
    }
    gs.forEach((gr, i) => {
      if (i === zi || !sel) return;
      for (const j of (gr.one ? [sel[i]] : (sel[i] || []))) {
        const o = gr.options[j]; if (!o || o.usual) continue;
        const m = o.scales ? k : 1;
        kcal += o.kcal * m; p += o.protein * m; c += o.carbs * m; f += o.fat * m; names.push(o.name); if (o.est) est = true;
      }
    });
    return { kcal: Math.max(0, kcal), p: Math.max(0, p), c: Math.max(0, c), f: Math.max(0, f), fib: fib != null ? Math.max(0, fib) : null, g, names, est, serving, k };
  }
  function webResHtml() {
    const w = web, r = w && w.r; if (!r || !r.found) return '';
    const calc = orderCalc(r, w.sel), est = new Set(r.estimated || []);
    const m = (k, nm, v) => `<div class="stat"><div class="k2">${nm}</div><div class="v">${g1(v * w.n)}</div><div class="k">g${est.has(k) || calc.est ? ' · estimate' : ''}</div></div>`;
    const sub = (o, gr) => {
      if (gr.sizes) return `${o.ml ? n0(o.ml) + ' ml · ' : o.grams ? n0(o.grams) + ' g · ' : ''}${n0(o.kcal)} kcal`;
      if (o.usual) return 'as it comes';
      const v = Math.round(o.kcal * (o.scales ? calc.k : 1));
      return `${o.est ? '≈ ' : ''}${v > 0 ? '+' : v < 0 ? '−' : ''}${n0(Math.abs(v))} kcal`;
    };
    const groups = (r.groups || []).map((gr, gi) => `<div class="kc-sec">${esc(gr.name)}${gr.one ? '' : ' · pick any'}</div><div class="kc-opts" role="group" aria-label="${esc(gr.name)}">${gr.options.map((o, oi) => {
      const on = gr.one ? w.sel[gi] === oi : (w.sel[gi] || []).includes(oi);
      return `<button class="chip ${on ? 'on' : ''}" data-act="kcWebOpt" data-g="${gi}" data-i="${oi}" aria-pressed="${on}">${esc(o.name)}<span class="sub">${sub(o, gr)}</span></button>`;
    }).join('')}</div>`).join('');
    return `<div class="card mt12 kc-webres"><div class="small" style="font-weight:700">${esc(r.name)}</div><div class="xs muted">${esc([r.place, calc.serving].filter(Boolean).join(' · '))}</div>
        <div class="row mt8" style="gap:8px;align-items:baseline"><div class="title">${calc.est ? '≈ ' : ''}<b>${n0(calc.kcal * w.n)}</b> kcal</div><span class="kc-badge ${r.basis === 'restaurant' || r.basis === 'delivery app' ? 'b-table' : 'b-est'}">${esc(BASIS[r.basis] || 'online')}</span></div>
        <div class="stats mt8">${m('protein', 'Protein', calc.p)}${m('carbs', 'Carbs', calc.c)}${m('fat', 'Fat', calc.f)}</div>
        ${groups}
        ${calc.est ? `<p class="xs muted mt8">≈ The restaurant doesn't publish numbers for every choice, so those were worked out from what goes in.</p>` : ''}
        ${r.note ? `<p class="xs muted mt8">${esc(r.note)}</p>` : ''}
        ${(r.sources || []).length ? `<div class="xs mt8 kc-web-src">From: ${r.sources.map((x, i) => `<a href="#" data-act="kcWebLink" data-i="${i}">${esc(x.title)}</a>`).join(' · ')}</div>` : ''}
        ${w.at ? `<p class="xs dim mt8">Kept on this phone since ${agoWords(w.at)} · <button class="linkish" data-act="kcWebGo">Look again</button></p>` : ''}
        <p class="xs dim mt8">Found online by the AI, so check it against the menu if you can. Restaurants change their recipes.</p></div>
        <div class="kc-qty"><button class="btn" data-act="kcWebN" data-d="-0.5" aria-label="Less">−</button><div class="grow"><b>${fmtQ(w.n)}</b><div class="xs muted">${w.n === 1 ? 'serving' : 'servings'}</div></div><button class="btn" data-act="kcWebN" data-d="0.5" aria-label="More">+</button></div>
        <button class="btn primary block mt12" data-act="kcWebAdd">Add to ${esc(mealOn(w.meal, day0()))}</button>`;
  }
  const webPaint = () => { const el = $('#kcWebRes'); if (el && web && web.r && web.r.found) el.innerHTML = webResHtml(); else webSheet(); };
  function webSheet() {
    const w = web, r = w.r;
    let body = '';
    if (w.busy) body = A.aiWait(`Searching the web for ${esc(w.q)}${w.where ? ' at ' + esc(w.where) : ''}… this can take half a minute.`);
    else if (w.err) body = `<p class="small mt12">${esc(w.err)}</p>`;
    else if (r && r.found) body = `<div id="kcWebRes">${webResHtml()}</div>`;
    else if (r) body = `<p class="small mt12">Couldn't find ${esc(w.q)} online${w.where ? ' at ' + esc(w.where) : ''}.</p>${(r.alts || []).length ? `<div class="kc-sec">Did you mean</div><div class="row" style="gap:8px;flex-wrap:wrap">${r.alts.map(a => `<button class="chip" data-act="kcWebAlt" data-v="${esc(a)}">${esc(a)}</button>`).join('')}</div>` : ''}`;
    const failed = !w.busy && (w.err || (r && !r.found)), fromMenu = w.from === 'menu' && !!menu;
    A.openSheet(`<h2>Look it up on the web</h2>
      <div class="mt8">${A.fl({ id: 'kcWebQ', label: 'The dish or drink', value: w.q, ph: 'e.g. Flat white, small, skimmed milk', attrs: 'maxlength="120" autocomplete="off"', cls: 'mb4' })}</div>
      <div class="xs dim mb12">Say the size and any changes in your own words: they come back as choices you can tap.</div>
      ${A.fl({ id: 'kcWebW', label: 'Restaurant (optional)', value: w.where, ph: 'e.g. Starbucks, KFC, a local cafe', attrs: 'maxlength="60" autocomplete="off"', cls: 'mb0' })}
      <button class="btn ${r && r.found ? '' : 'primary'} block mt12" data-act="kcWebGo" ${w.busy ? 'disabled' : ''}>🔎 Search the web</button>
      ${body}
      ${failed ? `<button class="btn primary block mt12" data-act="kcOutPhoto">📷 Take a photo of it instead</button>` : ''}
      <button class="btn block mt8" data-act="kcWebBack">${fromMenu ? '‹ Back to the menu' : '‹ Back to eating out'}</button>`);
  }
  ACT.kcOutWeb = el => {
    const p = out && out.place ? placeOf(out.place) : null;
    web = { q: (el && el.dataset && el.dataset.q) || (out && out.q) || '', where: p ? p.name : '', meal: out ? out.meal : mealNow(), n: 1, r: null, sel: [] };
    webSheet(); if (web.q) setTimeout(() => ACT.kcWebGo(), 0);
  };
  ACT.kcWebBack = () => { const m = web && web.from === 'menu' && menu; web = null; if (m) menuSheet(); else outSheet(); };
  ACT.kcWebAlt = el => { if (!web) return; web.q = el.dataset.v; ACT.kcWebGo(); };
  ACT.kcWebN = el => { if (!web) return; web.n = Math.max(0.5, Math.min(10, web.n + (+el.dataset.d || 0))); webPaint(); };
  ACT.kcWebOpt = el => {
    const w = web, r = w && w.r; if (!r || !r.found) return;
    const gi = +el.dataset.g, oi = +el.dataset.i, gr = (r.groups || [])[gi]; if (!gr || !gr.options[oi]) return;
    if (gr.one) w.sel[gi] = oi;
    else { const a = (w.sel[gi] || []).slice(), at = a.indexOf(oi); if (at >= 0) a.splice(at, 1); else a.push(oi); w.sel[gi] = a.sort((x, y) => x - y); }
    webPaint();
  };
  ACT.kcWebLink = (el, ev) => { if (ev && ev.preventDefault) ev.preventDefault(); const x = web && web.r && (web.r.sources || [])[+el.dataset.i]; if (x && /^https:\/\//.test(x.uri)) window.open(x.uri, '_blank'); };
  ACT.kcWebGo = async () => {
    if (!web) return;
    const qi = $('#kcWebQ'), wi = $('#kcWebW');
    if (qi) web.q = String(qi.value || '').trim(); if (wi) web.where = String(wi.value || '').trim();
    if (web.q.length < 2) { A.fieldErr('kcWebQ', 'Type the dish first.'); return; }
    const mine = web; mine.busy = true; mine.err = ''; mine.r = null; mine.n = 1; mine.sel = []; mine.at = 0; webSheet();
    let r = null, err = '';
    try {
      if (window.__orderAi) r = await window.__orderAi(mine.q, mine.where);                                            // tests
      else if (window.__webAi) r = await window.__webAi(mine.q, mine.where);                                           // tests from before 1.25
      else {
        const Cl = window.Cloud;
        if (!Cl || !Cl.configured || !Cl.webLookup) err = "Looking dishes up needs the account's server. Take a photo of it instead.";
        else if (!Cl.signedIn()) err = 'Sign in (Settings → Account) to look dishes up on the web. For now, take a photo of it.';
        else r = Cl.orderLookup ? await Cl.orderLookup(mine.q, mine.where) : await Cl.webLookup(mine.q, mine.where);
      }
    } catch (e) { err = (e && e.status === 404) ? "Looking dishes up isn't switched on for this account's server yet. Take a photo of it instead." : ((e && e.message) || "The web search didn't answer. Try again, or take a photo of it."); }
    if (web !== mine) return;
    mine.busy = false; mine.err = err; mine.r = r; mine.sel = selOf(r);
    // an item opened from a fetched menu is kept with that menu, so the same order next time costs nothing
    if (r && r.found && mine.from === 'menu' && mine.ik && menuKey(mine.q) === mine.ik && menu) {
      const sv = savedMenu(menu.place);
      if (sv) {
        sv.items = sv.items || {}; sv.items[mine.ik] = { at: Date.now(), r };
        const ks = Object.keys(sv.items).sort((a, b) => sv.items[b].at - sv.items[a].at); ks.slice(ITEM_KEEP).forEach(k => delete sv.items[k]);
        S.saveMeta();
      }
    }
    webSheet();
  };
  ACT.kcWebAdd = () => {
    const w = web, r = w && w.r; if (!r || !r.found) return;
    const calc = orderCalc(r, w.sel), opts = calc.names;
    let nm = r.place && !fold(r.name).includes(fold(r.place).split(' ')[0]) ? `${r.name} (${r.place})` : r.name;
    if (opts.length) nm += ' · ' + opts.join(', ');
    const e = { id: S.uid(), t: stampMeal(w.meal), meal: w.meal, name: nm.slice(0, 80),
      kcal: Math.round(calc.kcal * w.n), p: r1(calc.p * w.n), c: r1(calc.c * w.n), f: r1(calc.f * w.n), src: 'web', q: w.n, un: 'serving', per: calc.serving || '1 serving',      // 1.42.1: numbers (g1 gave text)
      web: { basis: r.basis, est: r.estimated || [], src: (r.sources || []).slice(0, 3).map(x => x.title) } };
    if (opts.length) e.web.opts = opts.slice(0, 12);
    if (calc.est) e.web.ch = 1;
    if (calc.fib != null) e.fib = r1(calc.fib * w.n);
    if (calc.g > 0) e.g = Math.round(calc.g * w.n);
    if (out && out.place) e.at = out.place;
    log(e); if (out && out.place) placeKeep(out.place, e); recount();
    const back = w.from === 'menu' && !!menu;
    web = null; if (back) menuSheet(); else A.closeSheet();
    redraw();
    undoToast(`${e.name} added · ${n0(e.kcal)} kcal`, () => { D.food = D.food.filter(y => y.id !== e.id); S.save(true); redraw(); });
  };

  // ---------------------------------------------------------------- v1.25: a restaurant's menu from the web
  // The first time a restaurant is opened on a day its menu is fetched; opened again that day it is not fetched again; a place
  // that isn't opened is never fetched: only its name is kept, for one tap next time. Opened again within ten minutes is the same visit even across midnight, and going to an item and back
  // never fetches. settings.menuDays lets the person change it: 0 = once a day, 2, 7, 30 days, -1 = only with Refresh.
  // The last menu fetched stays on this phone (Store.meta, never synced) to show while a new one is on its way or when a fetch
  // fails. Nothing runs in the background.
  const MENU_KEEP = 12, ITEM_KEEP = 40, DAY_MS = 86400000, GRACE_MS = 10 * 60000;
  const MENU_AGES = [[0, 'the first time I open it each day', ''], [2, 'after 2 days', 'two days'], [7, 'after a week', 'a week'], [30, 'after a month', 'a month'], [-1, 'only when I tap Refresh', '']];
  const menuDays = () => { const v = D.settings.menuDays == null ? 0 : +D.settings.menuDays; return MENU_AGES.some(c => c[0] === v) ? v : 0; };
  const MBASIS = { restaurant: 'its own menu', 'delivery app': 'its Swiggy or Zomato listing', 'other site': 'another website' };
  const menus = () => (S.meta.menus && typeof S.meta.menus === 'object' ? S.meta.menus : (S.meta.menus = {}));
  const menuKey = s => fold(s).replace(/[^a-z0-9 ]/g, '').trim();
  const fresh = at => { if (!(at > 0)) return false; const age = Date.now() - at, d = menuDays(); return age < GRACE_MS || d < 0 || (d === 0 && new Date(at).toDateString() === new Date(at + age).toDateString()) || (d > 0 && age < d * DAY_MS); };
  const agoWords = at => A.agoDays(A.daysAgo(at));          // 1.65.2: by the dates
  function savedMenu(place) {
    const m = menus(), k = menuKey(place); if (!k) return null;
    if (m[k]) return m[k];
    for (const x of Object.keys(m)) if (m[x].r && menuKey(m[x].r.place) === k) return m[x];
    return null;
  }
  let menu = null;                                            // { place, q, busy, err, r, at, old }
  // v1.27 Best picks on a menu: what fits what is left of today. Each item's own calories (where the menu shows them) against
  // this meal's share of the calories left, worked out as What should I eat now? does; its protein from the closest
  // restaurant food in GymDay's list for those calories (so "about"). The three that fit best, filling the protein still to go,
  // are at the top; every item that fits gets a ✓. Nothing is marked without a daily target.
  function menuFit(r) {
    if (!r || !r.found || !C || !C.dayOf) return null;
    let w; try { w = whatNow(); } catch (e) { return null; }
    if (!w || w.none === 'target') return null;
    if (!(w.leftK > 60)) return { over: true, w, best: [], fit: new Set() };
    const budget = Math.max(150, w.budget || 0), wantP = w.wantP || 0, all = [];
    r.groups.forEach((g, gi) => g.items.forEach((it, ii) => {
      if (!(it.kcal > 0)) return;
      let p = 0; try { const t = lineFood(it.name, 100, { out: true }); if (t && t.v && t.v.kcal > 0) p = Math.round(num(t.v.p) / t.v.kcal * it.kcal); } catch (e) { }
      const fits = it.kcal <= budget * 1.15, close = Math.max(0, 1 - Math.abs(it.kcal - budget) / budget), ps = wantP > 0 ? Math.min(p, wantP) / wantP : Math.min(1, p * 4 / it.kcal / 0.3);
      all.push({ gi, ii, it, p, fits, sc: 0.55 * close + 0.45 * ps });
    }));
    const ok = all.filter(x => x.fits);
    return { w, budget, best: ok.slice().sort((a, b) => b.sc - a.sc).slice(0, 3), fit: new Set(ok.map(x => x.gi + ':' + x.ii)), n: all.length };
  }
  function menuListHtml() {
    const m = menu, r = m && m.r; if (!r || !r.found) return '';
    const q = fold(m.q || ''), hit = s => !q || q.split(' ').every(w => (' ' + fold(s)).includes(' ' + w));
    const fit = q ? null : menuFit(r), mn = fit && fit.w.meal ? MEAL_NAME[fit.w.meal].toLowerCase() : 'now';
    const top = !fit ? '' : fit.over ? `<p class="xs muted mt8" id="kcBest">You are at or over today’s calories, so nothing here is marked as fitting.</p>`
      : !fit.n ? '' : fit.best.length ? `<div class="kc-sec" id="kcBest">Best picks for ${esc(mn)} · about ${n0(fit.budget)} kcal left for it</div>` + fit.best.map(x => `<div class="list-item tap kc-best" data-act="kcMenuItem" data-g="${x.gi}" data-i="${x.ii}"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(x.it.name)}</div><div class="xs muted">${n0(x.it.kcal)} kcal${x.p ? ` · about ${n0(x.p)} g protein` : ''}${fit.w.leftP > 0 && x.p ? ` · <span class="green">${Math.min(100, Math.round(x.p / fit.w.leftP * 100))}% of the protein to go</span>` : ''}</div></div><span class="chev">›</span></div>`).join('')
      : `<p class="xs muted mt8" id="kcBest">Nothing with calories on this menu fits the about ${n0(fit.budget)} kcal left for ${esc(mn)}.</p>`;
    const h = r.groups.map((g, gi) => {
      const its = g.items.map((it, ii) => [it, ii]).filter(([it]) => hit(it.name) || hit(g.name));
      return its.length ? `<div class="kc-sec">${esc(g.name)}</div>` + its.map(([it, ii]) => `<div class="list-item tap" data-act="kcMenuItem" data-g="${gi}" data-i="${ii}"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${it.veg === true ? '<span class="kc-veg" role="img" aria-label="Vegetarian"></span>' : it.veg === false ? '<span class="kc-veg non" role="img" aria-label="Not vegetarian"></span>' : ''}${esc(it.name)}</div>${it.serving ? `<div class="xs muted ellipsis">${esc(it.serving)}</div>` : ''}</div>${fit && fit.fit.has(gi + ':' + ii) ? '<span class="kc-fit" role="img" aria-label="Fits what is left today">✓</span>' : ''}${it.kcal ? `<span class="xs muted">${n0(it.kcal)} kcal</span>` : ''}<span class="chev">›</span></div>`).join('') : '';
    }).join('');
    return h ? top + h : `<p class="small muted mt12">Nothing on this menu matches “${esc(m.q)}”.</p>`;
  }
  function menuSheet() {
    const m = menu, r = m.r;
    let body = '';
    if (m.busy && !(r && r.found)) body = `<div id="kcMenuBusy">${A.aiWait(`Finding ${esc(m.place)}'s menu on the web… this can take a minute.`)}</div>`;
    else if (r && r.found) {
      const n = r.groups.reduce((a, g) => a + g.items.length, 0);
      body = `${m.busy ? `<div id="kcMenuBusy">${A.aiWait(`Getting the menu it serves now… this can take a minute. Meanwhile, here is the one fetched ${agoWords(m.at)}.`)}</div>` : ''}${m.err ? `<p class="small mt12">${esc(m.err)}</p>` : ''}
        <p class="xs muted mt12" id="kcMenuAbout"><b>${esc(r.place || m.place)}</b> · ${n} items${r.as_of ? ' · menu of ' + esc(r.as_of) : ''} · from ${esc(MBASIS[r.basis] || 'the web')} · fetched ${agoWords(m.at)}${m.busy ? '' : ` · <button class="linkish" data-act="kcMenuRefresh">Refresh</button>`}</p>
        <input class="input mt8" id="kcMenuQ" placeholder="Find on this menu" autocomplete="off" enterkeyhint="search" value="${esc(m.q || '')}">
        <div id="kcMenuList" class="kc-list">${menuListHtml()}</div>
        ${r.more ? `<p class="xs dim mt8">The menu is longer than this list. For anything missing, use the row below.</p>` : ''}
        <div class="list-item tap mt8" data-act="kcMenuOther"><span class="sp-ic">🔎</span><div class="grow"><div class="small" style="font-weight:600">Something else from ${esc(r.place || m.place)}</div><div class="xs muted">Type the order in your own words, with its size and changes</div></div><span class="chev">›</span></div>
        ${r.note ? `<p class="xs muted mt8">${esc(r.note)}</p>` : ''}
        ${(r.sources || []).length ? `<div class="xs mt8 kc-web-src">From: ${r.sources.map((x, i) => `<a href="#" data-act="kcMenuLink" data-i="${i}">${esc(x.title)}</a>`).join(' · ')}</div>` : ''}
        <p class="xs dim mt8">Found online by the AI. Menus change, so check against the menu in front of you. Tap an item for its sizes and choices.</p>
        <div class="row mt12" id="kcMenuAge" style="gap:10px;align-items:center"><label class="xs muted grow" for="kcMenuDays">This restaurant’s menu is fetched again</label><select class="input" id="kcMenuDays" data-bind="menuDays" style="width:auto;max-width:56%">${MENU_AGES.map(([v, t]) => `<option value="${v}" ${menuDays() === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
    } else if (m.err) body = `<p class="small mt12">${esc(m.err)}</p>`;
    else if (r) body = `<p class="small mt12">Couldn't find a menu for ${esc(m.place)} online.</p>${(r.alts || []).length ? `<div class="kc-sec">Did you mean</div><div class="row" style="gap:8px;flex-wrap:wrap">${r.alts.map(a => `<button class="chip" data-act="kcMenuAlt" data-v="${esc(a)}">${esc(a)}</button>`).join('')}</div>` : ''}
        <p class="xs dim mt8">A small local place may have no menu online. Take a photo of your plate instead, or look up one dish.</p>`;
    const kept = Object.values(menus()).filter(x => x && x.r && x.r.found).sort((a, b) => (b.at || 0) - (a.at || 0));
    const keptHtml = !m.busy && !(r && r.found) && kept.length ? `<div class="kc-sec">Restaurants you have looked up</div><div class="kc-opts">${kept.map(x => `<button class="chip" data-act="kcMenuOpen" data-v="${esc(x.typed)}">${esc(x.r.place || x.typed)}<span class="sub">${fresh(x.at) ? 'fetched ' + agoWords(x.at) : 'tap to fetch its menu now'}</span></button>`).join('')}</div>` : '';
    A.openSheet(`<div class="kc-add"><h2 style="margin:0">A menu from the web</h2>
      <div class="mt8">${A.fl({ id: 'kcMenuP', label: 'Name of the place', value: m.place, ph: "e.g. Starbucks, Haldiram's, a cafe near you", attrs: 'maxlength="60" autocomplete="off" enterkeyhint="search"', cls: 'mb0' })}</div>
      <button class="btn ${r && r.found ? '' : 'primary'} block mt12" data-act="kcMenuGo" ${m.busy ? 'disabled' : ''}>🌐 Get the menu</button>
      ${!m.busy && !r && !m.err ? `<p class="xs dim mt8">The AI searches the web for the menu this place serves now. ${menuDays() === 0 ? 'It is fetched the first time you open the restaurant each day; open it again that day and it shows at once, at no cost. A place you don’t open is never fetched.' : menuDays() > 0 ? `A menu you have fetched is kept on this phone and fetched again when you open it after ${MENU_AGES.find(c => c[0] === menuDays())[2]}.` : 'A menu you have fetched is kept on this phone and only fetched again when you tap Refresh.'}</p>` : ''}
      ${body}${keptHtml}
      <button class="btn block mt12" data-act="kcMenuBack">‹ Back to eating out</button></div>`,
      s => {
        s.querySelector('.panel').classList.add('kc-tall');
        const i = s.querySelector('#kcMenuQ'), pi = s.querySelector('#kcMenuP'); let tm = 0;
        if (i) i.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { if (!menu) return; menu.q = i.value; const l = $('#kcMenuList'); if (l) l.innerHTML = menuListHtml(); }, 120); });
        if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
        if (pi) pi.addEventListener('keydown', e => { if (e.key === 'Enter') { pi.blur(); ACT.kcMenuGo(); } });
      });
  }
  const menuShow = sv => { menu.r = sv.r; menu.at = sv.at; menu.place = sv.typed || menu.place; menu.err = ''; menu.q = ''; };
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'menuDays') return;
    const v = +t.value; if (!MENU_AGES.some(c => c[0] === v)) return;
    D.settings.menuDays = v; S.save(true); toast(v === 0 ? 'Menus are fetched the first time you open a restaurant each day' : v > 0 ? `Menus are fetched again after ${MENU_AGES.find(c => c[0] === v)[2]}` : 'Menus are only fetched again when you tap Refresh');
  });
  ACT.kcMenu = el => {
    if (NOUT()) return;
    const p = out && out.place ? placeOf(out.place) : null, typed = (el && el.dataset && el.dataset.q) || '';
    menu = { place: typed || (p ? p.name : ''), q: '', r: null, at: 0, err: '' };
    const sv = menu.place ? savedMenu(menu.place) : null;
    if (sv && fresh(sv.at)) { menuShow(sv); menuSheet(); }
    else { menuSheet(); if (typed || sv) setTimeout(() => ACT.kcMenuGo(), 0); }
  };
  ACT.kcMenuBack = () => { menu = null; outSheet(); };
  ACT.kcMenuOpen = el => { if (!menu) return; menu.place = el.dataset.v || ''; const pi = $('#kcMenuP'); if (pi) pi.value = menu.place; ACT.kcMenuGo(); };
  ACT.kcMenuAlt = el => { if (!menu) return; const pi = $('#kcMenuP'); if (pi) pi.value = el.dataset.v || ''; ACT.kcMenuGo(); };
  ACT.kcMenuRefresh = () => ACT.kcMenuGo(null, null, true);
  ACT.kcMenuLink = (el, ev) => { if (ev && ev.preventDefault) ev.preventDefault(); const x = menu && menu.r && (menu.r.sources || [])[+el.dataset.i]; if (x && /^https:\/\//.test(x.uri)) window.open(x.uri, '_blank'); };
  const menuFly = {};                                         // a fetch on its way, by place: opening the place again joins it instead of paying twice
  function menuFetch(place) {
    const k = menuKey(place); if (menuFly[k]) return menuFly[k];
    const run = (async () => {
      let r = null, err = '';
      try {
        if (window.__menuAi) r = await window.__menuAi(place);                                                        // tests
        else {
          const Cl = window.Cloud;
          if (!Cl || !Cl.configured || !Cl.menuLookup) err = "Getting menus needs the account's server. Take a photo of your plate instead.";
          else if (!Cl.signedIn()) err = 'Sign in (Settings → Account) to get menus from the web.';
          else r = await Cl.menuLookup(place, '');
        }
      } catch (e) { err = (e && e.status === 404) ? "Getting menus isn't switched on for this account's server yet." : ((e && e.message) || "The web search didn't answer. Try again in a minute."); }
      let keep = null;
      if (r && r.found) {
        // kept even when the sheet was left meanwhile (it was paid for); the same place fetched again keeps the items opened from it
        const m = menus(), old = savedMenu(place);
        keep = { typed: place, at: Date.now(), r: { found: true, place: r.place || '', as_of: r.as_of || '', basis: r.basis || '', more: !!r.more, groups: r.groups || [], note: r.note || '', sources: (r.sources || []).slice(0, 5) }, items: (old && old.items) || {} };
        for (const x of Object.keys(m)) if (m[x] === old) delete m[x];
        m[k] = keep;
        Object.keys(m).sort((a, b) => (m[b].at || 0) - (m[a].at || 0)).slice(MENU_KEEP).forEach(x => delete m[x]);
        S.saveMeta();
      }
      return { r, err, keep };
    })();
    menuFly[k] = run; run.then(() => { delete menuFly[k]; }, () => { delete menuFly[k]; });
    return run;
  }
  ACT.kcMenuGo = async (_el, _ev, force) => {
    if (!menu || menu.busy) return;
    const pi = $('#kcMenuP'); if (pi) menu.place = String(pi.value || '').trim();
    if (menu.place.length < 2) { A.fieldErr('kcMenuP', 'Type the name of the place first.'); return; }
    const mine = menu, sv = savedMenu(mine.place);
    if (sv && fresh(sv.at) && force !== true) { menuShow(sv); menuSheet(); return; }
    mine.busy = true; mine.err = '';
    if (sv && sv.r && sv.r.found) menuShow(sv); else mine.r = null;          // the last menu fetched shows while the new one is on its way
    menuSheet();
    const { r, err, keep } = await menuFetch(mine.place);
    if (menu !== mine) return;                                  // the sheet was left: what came is kept for next time, nothing is drawn
    mine.busy = false;
    const q0 = mine.q, typing = !!document.activeElement && document.activeElement.id === 'kcMenuQ';
    if (keep) { menuShow(keep); mine.q = q0; }
    else if (sv && sv.r && sv.r.found) { menuShow(sv); mine.q = q0; mine.err = (err || "Couldn't find a newer menu just now.") + ` Showing the menu fetched ${agoWords(sv.at)}.`; }      // better than nothing
    else { mine.err = err; mine.r = r; }
    if (web) return;                                            // an item is open: the menu is drawn when the person comes back to it
    menuSheet();
    if (typing) { const i = $('#kcMenuQ'); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { /* not a text box */ } } }
  };
  ACT.kcMenuItem = el => {
    const r = menu && menu.r, g = r && r.groups[+el.dataset.g], it = g && g.items[+el.dataset.i]; if (!it) return;
    const sv = savedMenu(menu.place), ik = menuKey(it.name), c = sv && sv.items && sv.items[ik];
    web = { q: it.name, where: r.place || menu.place, meal: out ? out.meal : mealNow(), n: 1, r: null, sel: [], from: 'menu', ik };
    if (c && c.r && c.r.found && fresh(c.at)) { web.r = c.r; web.sel = selOf(c.r); web.at = c.at; webSheet(); }
    else { webSheet(); setTimeout(() => ACT.kcWebGo(), 0); }
  };
  ACT.kcMenuOther = () => { if (!menu) return; web = { q: '', where: (menu.r && menu.r.place) || menu.place, meal: out ? out.meal : mealNow(), n: 1, r: null, sel: [], from: 'menu' }; webSheet(); };
  ACT.kcOutPhoto = () => { const o = { out: true, place: out ? out.place : '', meal: out ? out.meal : '' }; A.closeSheet(); if (ACT.kcPhoto) ACT.kcPhoto(null, null, o); };

  // =====================================================================================================
  // v1.11: counting pieces. A curry is pieces + gravy, counted apart: the pieces as the cooked meat, fish, egg or paneer, and
  // the gravy as what is left of the dish's numbers once a usual share of pieces is taken out (a chicken curry is about 40%
  // chicken by weight). Fried and grilled dishes are pieces only; a biryani is its rice plus the pieces on top.
  // Sizes are the part eaten (no bone): small / medium / large, bone-in or boneless.
  // =====================================================================================================
  const PC_MEAT = { chicken: 'g97716cd13', mutton: 'g1be1d9a41', fish: 'gaa55b8e05', prawn: 'g83bcf5ec7', egg: 'u2707154', paneer: 'k12-495' };
  const PC_SHARE = { chicken: 0.4, mutton: 0.4, fish: 0.4, prawn: 0.35, egg: 0.35, paneer: 0.3 };
  const PC_SIZE = {
    chicken: { bone: [30, 45, 65], boneless: [15, 25, 40] }, mutton: { bone: [20, 35, 50], boneless: [15, 25, 40] },
    fish: { bone: [40, 60, 90], boneless: [25, 40, 60] }, prawn: { each: [5, 10, 20] }, egg: { each: [40, 50, 60] }, paneer: { each: [10, 15, 25] } };
  const PC_WHAT = { chicken: ['piece', 'pieces'], mutton: ['piece', 'pieces'], fish: ['piece', 'pieces'], prawn: ['prawn', 'prawns'], egg: ['egg', 'eggs'], paneer: ['paneer cube', 'paneer cubes'] };
  const PC_WORD = [['prawn', /\b(prawns?|shrimps?|jhinga|eral|chemmeen|kolambi|royyala)\b/], ['egg', /\b(egg|eggs|anda|mutta|motte)\b/], ['paneer', /\b(paneer|cottage cheese)\b/],
    ['chicken', /\b(chicken|murgh|murg|kozhi|koli)\b/], ['mutton', /\b(mutton|lamb|goat|gosht|mangsho)\b/],
    ['fish', /\b(fish|meen|machli|macher|rohu|rui|seer|surmai|vanjaram|pomfret|bangda|ayala|mackerel|sardines?|mathi|katla|catla|hilsa|ilish|basa|tilapia|tuna|salmon|bhetki|kingfish|neymeen|karimeen|pangasius|rawas|sankara|kalava)\b/]];
  const PC_NOT = /\b(keema|kheema|mince|minced|soup|sandwich|burger|pizza|rolls?|wraps?|kathi|salad|noodles?|fried rice|pasta|momos?|dumplings?|samosa|puffs?|pie|pickle|achar|powder|paste|raw|dried|sauce|stock|broth|frankie|paratha|parantha|dosa|uttapam|omelet|omelette|scrambled|bhurji|cakes?|pudding|halwa|kheer|chilla|cheela|patties|sandwiches|curry cut|cooked \(|spread|frozen|canned|breaded|nuggets?|fingers?|sausages?|salami|ham|bacon|biscuits?|or turkey|excluding|separable|trimmed|weighed with|giblets|broilers or fryers|with rice|rice with|and rice|nuggets?|potato|potatoes|chips|stir fry|stir-fry)\b/;
  const PC_BIRYANI = /\b(biryani|biriyani|biriani|pulao|pulav|tehri)\b/;
  const PC_CURRY = /\b(curry|curried|gravy|masala|korma|kurma|qorma|makhani|butter|kadai|kadhai|karahi|handi|rogan|vindaloo|stew|pyaza|saag|saagwala|palak|xacuti|chettinad|salan|jalfrezi|bhuna|kosha|kalia|jhol|moilee|molee|pulusu|kuzhambu|kulambu|varutha|lababdar|pasanda|shahi|matar|mughlai|nihari|rezala|kolhapuri|malvani|goan|kerala|dum|mappas|peri peri curry)\b/;
  const PC_DRY = /\b(tandoori|tikka|kebabs?|kababs?|kabobs?|seekh|shami|galouti|reshmi|malai|tangdi|lollipops?|wings?|drumsticks?|65|fry|fried|pakoras?|pakodas?|grilled|barbecued?|bbq|chilli|chili|manchurian|popcorn|strips?|tenders?|cutlets?|chops?|sukka|roast|roasted|pepper|tawa|rava|amritsari|broast)\b/;
  const PC_BONELESS = /\b(butter chicken|makhani|tikka|malai|reshmi|chilli|chili|manchurian|65|popcorn|strips?|boneless|kebabs?|kababs?|seekh|shami|galouti|lababdar|kadai|kadhai|jalfrezi|fillets?)\b/;
  const pcCache = new Map();
  // null, or { kind, mode: 'curry' | 'dry' | 'biryani', sizes: { bone, boneless } | { each }, meat (per 100 g), rest (gravy or rice, per 100 g) }
  function pieceOf(food) {
    if (!food || food.kind !== 'db' || !DB) return null;
    if (pcCache.has(food.fid)) return pcCache.get(food.fid);
    const x = DB.byId.get(food.fid), nm = ' ' + fold(food.name) + ' ';
    let r = null;
    if (x && x.src !== 2 && x.src !== 8 && x.src !== 9 && !PC_NOT.test(nm)) {          // dishes, not SR Legacy's cuts, packs or menus
      const kind = (PC_WORD.find(([, rx]) => rx.test(nm)) || [])[0];
      const mode = !kind ? '' : PC_BIRYANI.test(nm) ? 'biryani' : PC_CURRY.test(nm) ? 'curry' : PC_DRY.test(nm) && kind !== 'egg' ? 'dry' : '';
      if (mode) r = pcBuild(food, kind, mode, nm);
    }
    pcCache.set(food.fid, r); return r;
  }
  function pcBuild(food, kind, mode, nm) {
    const sizes = mode === 'dry' ? dryPieceSizes(kind, nm) : PC_SIZE[kind];
    const r = { kind, mode, sizes, bone: !!sizes.bone, boneless: !!sizes.boneless, defBone: sizes.bone && !(sizes.boneless && PC_BONELESS.test(nm)) ? 1 : 0 };
    if (mode === 'dry') { r.meat = food.base; return r; }
    const m0 = DB.byId.get(PC_MEAT[kind]); if (!m0) return null;
    const meat = { kcal: m0.kcal, p: m0.p, c: m0.c, f: m0.f, fib: m0.fib, cr: 0 }, d = food.base;
    // the usual share of pieces, made smaller when this dish's own numbers can't hold that much meat (a thin, light curry)
    let m = mode === 'biryani' ? 0.22 : PC_SHARE[kind];
    for (const k of ['p', 'kcal']) if (meat[k] > 0) m = Math.min(m, 0.9 * (d[k] || 0) / meat[k]);
    m = Math.max(0, m);
    const rest = {}; for (const k of NUT) rest[k] = Math.max(0, ((d[k] || 0) - m * (meat[k] || 0)) / (1 - m));
    r.meat = meat; r.rest = rest; r.share = m; r.meatName = m0.name;
    return r;
  }
  function dryPieceSizes(kind, nm) {
    if (kind === 'paneer') return { each: [15, 25, 35] };
    if (kind === 'prawn') return PC_SIZE.prawn;
    if (/\b(wings?|lollipops?)\b/.test(nm)) return { bone: [20, 30, 40] };
    if (/\b(kebabs?|kababs?|kabobs?|seekh|shami|galouti|cutlets?|chops?)\b/.test(nm)) return { each: [30, 45, 60] };
    if (kind === 'fish') return { bone: [40, 60, 90], boneless: [30, 45, 70] };
    if (/\b(tandoori|tangdi|drumsticks?|roast|roasted|broast|fried chicken|chicken fry|leg)\b/.test(nm) && !/\btikka\b/.test(nm)) return { bone: [60, 90, 130], boneless: [25, 35, 50] };
    if (kind === 'mutton') return { bone: [20, 35, 50], boneless: [15, 25, 40] };
    return { each: [15, 25, 35] };                     // tikka, 65, chilli, manchurian, malai: bite-size boneless pieces
  }
  const PC_SZN = ['small', 'medium', 'large'];
  const pcGrams = (pi, pc) => { const z = pi.sizes.each || (pc.b && pi.sizes.bone ? pi.sizes.bone : pi.sizes.boneless || pi.sizes.bone); return z[Math.max(0, Math.min(2, pc.s))]; };
  const PC_KATORI = 150, PC_RICE = { k: 100, p: 250 };          // a katori of gravy; biryani rice by the katori and by the plate
  const pcRestG = (pi, pc) => (pi.mode === 'biryani' ? (pc.rp ? PC_RICE.p : PC_RICE.k) * (pc.gv || 0) : pi.mode === 'curry' ? PC_KATORI * (pc.gv || 0) : 0);
  function pcVals(pi, pc) {
    const pg = (pc.n || 0) * pcGrams(pi, pc), rg = pcRestG(pi, pc), a = times(pi.meat, pg / 100), b = pi.rest ? times(pi.rest, rg / 100) : times(pi.meat, 0);
    const o = {}; for (const k of NUT) o[k] = (a[k] || 0) + (b[k] || 0);
    o.g = pg + rg; return o;
  }
  function pcText(pi, pc) {
    const w = PC_WHAT[pi.kind] || ['piece', 'pieces'], n = pc.n || 0;
    const what = pi.mode === 'dry' && (pi.kind === 'chicken' || pi.kind === 'mutton' || pi.kind === 'fish') ? ['piece', 'pieces'] : w;
    const sz = [PC_SZN[pc.s] || 'medium', pi.bone && pi.boneless ? (pc.b ? 'bone-in' : 'boneless') : pi.bone ? 'bone-in' : ''].filter(Boolean).join(', ');
    const pcs = n > 0 ? `${fmtQ(n)} ${n === 1 ? what[0] : what[1]} (${sz})` : '';
    const rest = pi.mode === 'curry' && pc.gv > 0 ? `${fmtQ(pc.gv)} katori gravy` : pi.mode === 'biryani' && pc.gv > 0 ? `${fmtQ(pc.gv)} ${pc.rp ? (pc.gv > 1 ? 'plates' : 'plate') : 'katori'} rice` : '';
    return pi.mode === 'biryani' ? [rest, pcs].filter(Boolean).join(' + ') : [pcs, rest].filter(Boolean).join(' + ') || 'nothing yet';
  }
  function pcDefault(pi) {
    return { on: true, n: pi.kind === 'paneer' ? 6 : pi.kind === 'prawn' ? 6 : 2, s: 1, b: pi.defBone, gv: pi.mode === 'curry' ? 0.5 : pi.mode === 'biryani' ? 1 : 0, rp: pi.mode === 'biryani' ? 1 : 0 };
  }
  function pcHtml(pi, pc) {
    const w = PC_WHAT[pi.kind] || ['piece', 'pieces'], z = n => g1(pcGrams(pi, Object.assign({}, pc, { s: n })));
    const gvs = pi.mode === 'curry' ? [0, 0.25, 0.5, 0.75, 1, 1.5, 2] : [0, 0.5, 1, 1.5, 2];
    return `<div id="kcPc">
      <label class="lbl mt12">${pi.mode === 'dry' ? 'How many pieces' : `How many ${esc(pi.mode === 'dry' ? 'pieces' : w[1])}`}</label>
      <div class="kc-qty"><button class="btn" data-act="kcPcLess" aria-label="One fewer">−</button><input class="input kc-qin" id="kcPcN" type="text" inputmode="decimal" value="${g1n(pc.n)}" aria-label="Pieces"><button class="btn" data-act="kcPcMore" aria-label="One more">+</button></div>
      <label class="lbl mt12">Size of a piece <span class="xs dim">(the part eaten)</span></label>
      <div class="kc-fr" id="kcPcS">${PC_SZN.map((nm, i) => `<button class="chip ${pc.s === i ? 'on' : ''}" data-act="kcPcSize" data-v="${i}">${nm[0].toUpperCase() + nm.slice(1)} <span class="dim">${z(i)} g</span></button>`).join('')}</div>
      ${pi.bone && pi.boneless ? `<div class="kc-fr mt8" id="kcPcB"><button class="chip ${pc.b ? 'on' : ''}" data-act="kcPcBone" data-v="1">Bone-in</button><button class="chip ${!pc.b ? 'on' : ''}" data-act="kcPcBone" data-v="0">Boneless</button></div>` : ''}
      ${pi.mode === 'dry' ? '' : `<label class="lbl mt12">${pi.mode === 'curry' ? 'Gravy <span class="xs dim">(katori, 150 g)</span>' : 'Rice'}</label>
      ${pi.mode === 'biryani' ? `<div class="kc-fr" id="kcPcR"><button class="chip ${!pc.rp ? 'on' : ''}" data-act="kcPcRice" data-v="0">Katori <span class="dim">${PC_RICE.k} g</span></button><button class="chip ${pc.rp ? 'on' : ''}" data-act="kcPcRice" data-v="1">Plate <span class="dim">${PC_RICE.p} g</span></button></div>` : ''}
      <div class="kc-fr mt8" id="kcPcG">${gvs.map(x => `<button class="chip ${Math.abs((pc.gv || 0) - x) < 0.001 ? 'on' : ''}" data-act="kcPcGv" data-v="${x}">${x ? fmtQ(x) : 'None'}</button>`).join('')}</div>`}
      <p class="xs dim mt8">${pi.mode === 'dry' ? `Each piece counts as ${esc(food0name(pi))}.` : `Pieces count as ${esc(String(pi.meatName || '').toLowerCase())}; the ${pi.mode === 'curry' ? 'gravy' : 'rice'} is the rest of the dish (worked out with ${Math.round(pi.share * 100)}% of it as pieces).`}</p>
    </div>`;
  }
  const food0name = () => (pk && pk.food ? pk.food.name.toLowerCase() : 'the dish');
  function pcPaint() {
    if (!pk || !pk.pc || !pk.pi) return;
    const pc = pk.pc, ni = $('#kcPcN'); if (ni && document.activeElement !== ni) ni.value = g1n(pc.n);
    document.querySelectorAll('#kcPcS .chip').forEach(c => c.classList.toggle('on', +c.dataset.v === pc.s));
    document.querySelectorAll('#kcPcB .chip').forEach(c => c.classList.toggle('on', +c.dataset.v === (pc.b ? 1 : 0)));
    document.querySelectorAll('#kcPcR .chip').forEach(c => c.classList.toggle('on', +c.dataset.v === (pc.rp ? 1 : 0)));
    document.querySelectorAll('#kcPcG .chip').forEach(c => c.classList.toggle('on', Math.abs(+c.dataset.v - (pc.gv || 0)) < 0.001));
    document.querySelectorAll('#kcPcS .chip .dim').forEach((d, i) => { d.textContent = g1(pcGrams(pk.pi, Object.assign({}, pc, { s: i }))) + ' g'; });
  }
  // an entry made by pieces: the food's id, the pieces and gravy kept (pc), so changing it opens the same way
  function pieceEntry(food, pi, pc, meal, t) {
    const v = pcVals(pi, pc);
    const e = { id: S.uid(), t: t || stampMeal(meal), meal, name: String(food.name || 'Food').slice(0, 80), kcal: Math.max(0, Math.round(v.kcal)) };
    for (const k of ['p', 'c', 'f', 'fib', 'cr']) { const x = r1(v[k]); if (x > 0) e[k] = x; }
    e.fid = food.fid; e.q = pc.n; e.un = 'pieces'; e.g = Math.round(v.g * 10) / 10; e.per = pcText(pi, pc);
    e.pc = { n: pc.n, s: pc.s, b: pc.b ? 1 : 0, gv: pc.gv || 0, rp: pc.rp ? 1 : 0 }; e.src = 'list';
    return e;
  }

  // ---------------------------------------------------------------- how much of it
  let pk = null;           // { food, q, ui, meal, editId, back: 'add' | 'recipe', pi (pieces: what they are), pc (pieces: how many) }
  function pkVals() { if (pk.pc && pk.pc.on && pk.pi) return pcVals(pk.pi, pk.pc); const u = pk.food.units[pk.ui]; return times(pk.food.base, u.f * pk.q); }
  function pkPaint() {
    const v = pkVals(), u = pk.food.units[pk.ui], set = (id, x) => { const e = $('#' + id); if (e) e.textContent = x; };
    set('kcTot', n0(v.kcal)); set('kcN', pk.pc && pk.pc.on && pk.pi ? pcText(pk.pi, pk.pc) + (v.g > 0 ? ` · ${g1(v.g)} g` : '') : amountText(pk.q, u));
    pcPaint();
    MAC.forEach(([k]) => set('kcV' + k, g1(v[k])));
    const cr = $('#kcVcr'); if (cr) cr.textContent = g1(v.cr);
    const qi = $('#kcQty'); if (qi && document.activeElement !== qi) qi.value = g1n(pk.q);
    const fr = $('#kcFr'); if (fr && NW()) { const sig = quickQs(u).join(','); if (fr.dataset.sig !== sig) { fr.dataset.sig = sig; fr.innerHTML = frChips(u); } }
    document.querySelectorAll('#kcUnits .chip').forEach((c, i) => c.classList.toggle('on', (c.dataset.i != null ? +c.dataset.i : i) === pk.ui));
    document.querySelectorAll('#kcFr .chip').forEach(c => c.classList.toggle('on', Math.abs(+c.dataset.v - pk.q) < 0.001));
    const P = packInfo(pk.food);
    if (P) {
      document.querySelectorAll('.kc-pkb').forEach(b => { const on = b.dataset.w === 's' ? pk.ui === P.si : P.pi >= 0 && pk.ui === P.pi; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      const l = $('#kcPkLine'); if (l) l.innerHTML = packLine();
    }
  }
  const g1n = q => String(window.Amount172 ? Math.round(q * 1000) / 1000 : Math.round(q * 100) / 100);          // (1.72: ⅛ is 0.125)
  // 1.35.2 (59): the quick amounts under the box fit the measure: rotis and eggs 1 to 4, almonds 5 to 30, katoris ½ to 3, grams 50 to 250
  function quickQs(u) {
    if (!NW() || !u) return [0.25, 0.5, 0.75, 1, 1.5, 2, 3];
    if (u.raw) return [25, 50, 75, 100, 150];
    if (u.gram) return [50, 100, 150, 200, 250];
    if (u.ml) return [100, 150, 200, 250, 300];
    if (u.label === 'oz' || /^1 (fl )?oz\b/i.test(u.label)) return [1, 2, 3, 4, 6];
    if (/^1 (tbsp|tablespoons?|tsp|teaspoons?)\b/i.test(u.label)) return [0.5, 1, 2, 3, 4];
    if (u.g > 0 && u.g < 3) return [5, 10, 15, 20, 30];
    if (/^1 (cups?|katoris?|bowls?|glass|plates?|mugs?|tumblers?|ladles?|servings?|scoops?|cans?|bottles?|pack)\b/i.test(u.label) || u.g >= 150) return [0.5, 1, 1.5, 2, 3];
    return [0.5, 1, 2, 3, 4];
  }
  const frChips = u => quickQs(u).map(x => `<button class="chip" data-act="kcFrac" data-v="${x}">${NW() && u && u.raw ? x + ' g raw' : NW() && u && u.gram ? x + ' g' : NW() && u && u.ml ? x + ' ml' : fmtQ(x)}</button>`).join('');
  // "1/2", "1 1/2", "½", "1½" as a number
  const fracOf = v => { const t = String(v == null ? '' : v).trim(); let m = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(t); if (m) return +m[1] + +m[2] / Math.max(1, +m[3]); m = /^(\d+)\s*\/\s*(\d+)$/.exec(t); if (m) return +m[1] / Math.max(1, +m[2]);
    m = /^(\d+(?:[.,]\d+)?)?\s*([½¼¾])$/.exec(t); if (m) return (m[1] ? num(m[1]) : 0) + QF[m[2]]; return num(t); };
  // measures nobody in India counts with (USDA's "Guideline amount per fl oz of beverage", a Keurig cup), and a second "oz"
  const JUNK_U = /^(guideline amount|1 100 calorie|1 keurig|1 microwave cup|1 fast food order|1 small pot|1 large pot|1 single serving container)/i;
  function unitsShown(f) {
    const all = f.units.map((u, i) => i); if (!NW()) return all;
    const ownOz = f.units.some(u => /^1 oz\b/i.test(u.label)), many = f.units.filter(u => !u.gram && !u.ml && u.label !== 'oz').length >= 2;
    return all.filter(i => { const u = f.units[i]; if (pk && i === pk.ui) return true; if (u.label === 'oz') return !(ownOz || many); return !u.junk && !JUNK_U.test(u.label); });
  }
  const stepOf = u => (u.gram || u.ml ? 10 : u.label === 'oz' ? 0.5 : 0.5);
  // v1.12: where a food's numbers come from, as a small coloured badge (Help explains them)
  const BADGE = { 0: ['Food table', 'b-table'], 1: ['Food table', 'b-table'], 2: ['Food table', 'b-table'], 3: ['Food table', 'b-table'], 4: ['Food table', 'b-table'], 5: ['Food table', 'b-table'],
    6: ['GymDay\'s estimate', 'b-est'], 7: ['Checked label', 'b-label'], 8: ['Packet, typed in by shoppers', 'b-shop'], 9: ["Chain's own numbers", 'b-label'], 10: ["Chain's own numbers", 'b-label'],
    11: ['Calories from the chain, the rest estimated', 'b-est'], 12: ['Estimate from a nutrition database', 'b-est'], 13: ['Indian food table (ICMR-NIN)', 'b-table'] };
  const KINDB = { my: ['Your food', 'b-shop'], recipe: ['Your recipe', 'b-shop'], supp: ['Your supplement', 'b-label'], off: ['Packet, typed in by shoppers', 'b-shop'] };
  const ENTRYB = { ai: ['AI estimate from a photo', 'b-est'], photo: ['AI estimate from a photo', 'b-est'], web: ['Found online', 'b-est'], typed: ['Typed by you', 'b-shop'], scan: ['Packet, typed in by shoppers', 'b-shop'] };
  function badgeOf(f) {
    if (f.kind === 'db' && BADGE[f.src]) return BADGE[f.src];
    if (KINDB[f.kind]) return KINDB[f.kind];
    if (f.kind === 'again' && f.from) return ENTRYB[f.from.src] || ['As logged before', 'b-shop'];
    return null;
  }
  const badge = f => { const b = badgeOf(f); return b ? `<span class="kc-badge ${b[1]}">${esc(b[0])}</span>` : ''; };
  // =====================================================================================================
  // 1.21.1: a packet's label gives its numbers per serving, so a packaged food asks plainly: one serving, or the whole packet?
  // Two big choices on the amount screen and a line saying exactly what is being added. When the label doesn't say how big the
  // packet is, Whole packet asks once for the weight printed on it and keeps it for that food (settings.packG). The screen starts
  // on what was logged last time for that food (the first time, per serving). Packaged foods: the Open Food Facts packs in the
  // list, products found online or by barcode, and scanned products kept in My foods.
  // =====================================================================================================
  const packG = () => (st().packG && typeof st().packG === 'object' ? st().packG : (st().packG = {}));
  const isPack = u => !!u && /^1 pack\b/.test(u.label);
  function qtyG(s) {          // "200 g", "1 kg", "6 x 25 g", "500 ml" → grams (ml as grams); 0 when unclear
    const t = String(s || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2'), k = u => (/^k/.test(u) || /^l/.test(u) ? 1000 : /^cl/.test(u) ? 10 : 1);
    let m = t.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(kg|gm|gr|g|ml|cl|ltr|litres?|liters?|l)\b/);
    let g = m ? +m[1] * +m[2] * k(m[3]) : 0;
    if (!g) { m = t.match(/(\d+(?:\.\d+)?)\s*(kg|gm|grams?|gr|g|ml|cl|ltr|litres?|liters?|l)\b/); g = m ? +m[1] * k(m[2]) : 0; }
    return g >= 1 && g <= 10000 ? Math.round(g * 10) / 10 : 0;
  }
  function packInfo(f) {
    if (!f || !(f.kind === 'off' || (f.kind === 'db' && f.src === 8) || (f.kind === 'my' && f.code))) return null;
    return { si: f.units.findIndex(u => !u.gram && !u.ml && u.label !== 'oz' && !isPack(u)), pi: f.units.findIndex(isPack), gi: f.units.findIndex(u => u.gram) };
  }
  function addPack(f, g) {          // a remembered or typed packet size becomes a unit, after the serving
    const P = packInfo(f); if (!P || P.pi >= 0 || P.gi < 0 || !(g > 0)) return false;
    f.units.splice(P.si >= 0 ? P.si + 1 : 0, 0, { label: '1 pack', g, f: f.units[P.gi].f * g });
    return true;
  }
  const wtOf = u => { const m = u.label.match(/\(([\d.,]+\s*(?:g|ml|l|kg))\)/i); return m ? m[1] : `${g1(u.g)} g`; };
  function packLine() {
    const P = packInfo(pk.food); if (!P) return '';
    const U = pk.food.units, u = U[pk.ui], sv = P.si >= 0 ? U[P.si] : null, pu = P.pi >= 0 ? U[P.pi] : null, q = pk.q;
    if (u === sv) {
      const tot = sv.g * q, whole = pu && Math.abs(tot - pu.g) <= pu.g * 0.03;
      return `You're adding <b>${esc(amountText(q, sv))}</b>${whole ? ', about the whole packet.' : pu && tot < pu.g ? `, not the whole packet (${esc(wtOf(pu))}).` : !pu && q === 1 ? ', not the whole packet.' : '.'}`;
    }
    if (u === pu) return `You're adding <b>${q === 1 ? `the whole packet (${esc(wtOf(pu))})` : esc(amountText(q, pu))}</b>${sv && sv.g > 0 && q === 1 && pu.g / sv.g >= 1.5 ? `, about ${fmtQ(Math.round(pu.g / sv.g * 2) / 2)} servings.` : '.'}`;
    return `You're adding <b>${esc(amountText(q, u))}</b>.`;
  }
  function packHtml() {
    const P = packInfo(pk.food); if (!P) return '';
    const U = pk.food.units, sv = P.si >= 0 ? U[P.si] : null, pu = P.pi >= 0 ? U[P.pi] : null;
    const btn = (w, on, top, sub) => `<button class="kc-pkb${on ? ' on' : ''}" data-act="kcPkWay" data-w="${w}" aria-pressed="${on}"><b>${top}</b><span>${esc(sub)}</span></button>`;
    return `<div class="kc-pk" role="group" aria-label="One serving or the whole packet">${sv ? btn('s', pk.ui === P.si, 'Per serving', sv.label === '1 serving' || /^serving\b/.test(sv.label) ? wtOf(sv) : `${unitText(sv)} · ${g1(sv.g)} g`) : ''}${btn('p', !!pu && pk.ui === P.pi, 'Whole packet', pu ? wtOf(pu) : 'Add its weight')}</div>
      <div id="kcPkAsk"></div><p class="kc-pkline" id="kcPkLine" aria-live="polite">${packLine()}</p>`;
  }
  ACT.kcPkWay = el => {
    if (!pk) return; const P = packInfo(pk.food); if (!P) return;
    if (el.dataset.w === 's') { if (P.si >= 0) { pk.ui = P.si; pk.q = 1; pkPaint(); } return; }
    if (P.pi >= 0) { pk.ui = P.pi; pk.q = 1; pkPaint(); return; }
    if (P.gi < 0) { toast("This food has no weight to work from: use Per serving"); return; }
    const box = $('#kcPkAsk'); if (!box) return;
    box.innerHTML = `<div class="kc-pkask"><div class="row fl-row"><div class="grow">${A.fl({ id: 'kcPkG', label: 'Whole packet weight', suffix: 'g', ph: 'for example 200', attrs: 'inputmode="decimal" autocomplete="off" aria-label="Weight of the whole packet in grams" enterkeyhint="done"' })}</div><button class="btn primary fl-btn" data-act="kcPkSet">Use</button></div><p class="xs dim mb8">The weight printed on the packet's label.</p></div>`;
    const i = $('#kcPkG'); if (i) { i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.kcPkSet(); } }); setTimeout(() => i.focus(), 30); }
  };
  ACT.kcPkSet = () => {
    if (!pk) return; const i = $('#kcPkG'), g = Math.round(num(i && i.value) * 10) / 10;
    if (!(g >= 1 && g <= 10000)) { A.fieldErr('kcPkG', 'Type the weight printed on the packet, in grams.'); return; }
    if (pk.food.fid) { packG()[pk.food.fid] = g; S.save(true); }
    if (!addPack(pk.food, g)) return;
    const P = packInfo(pk.food); pk.ui = P.pi; pk.q = 1; pickSheet();
  };
  function pickSheet() {
    const f = pk.food, fav = favs().includes(key(f)), v = pkVals(), u = f.units[pk.ui];
    const per = f.per100 ? `<p class="xs dim mt8">Per 100 ${f.src === 7 && /^Label per 100 ml:/.test(f.note || '') ? 'ml' : 'g'}: ${n0(f.base.kcal)} kcal · protein ${g1(f.base.p)} g · carbs ${g1(f.base.c)} g · fat ${g1(f.base.f)} g · fibre ${g1(f.base.fib)} g</p>` : '';
    A.openSheet(`<div class="row"><h2 class="grow${String(f.name || '').length > 60 ? ' h2-long' : ''}" style="margin:0">${esc(f.name)}</h2>${f.kind !== 'again' ? `<button class="ib kc-fav ${fav ? 'on' : ''}" data-act="kcFav" aria-label="${fav ? 'Remove from favourites' : 'Keep as a favourite'}" aria-pressed="${fav}">${fav ? '★' : '☆'}</button>` : ''}</div>
      <p class="xs muted">${badge(f)} ${f.sub ? esc(f.sub) : ''}</p>${f.note ? (f.note.length > 90 && window.__calm !== false ? `<details class="kc-notex"><summary class="xs dim">ⓘ How these numbers were worked out</summary><p class="xs dim kc-note">${esc(f.note)}</p></details>` : `<p class="xs dim kc-note">${esc(f.note)}</p>`) : ''}
      <div class="kc-big"><div><span id="kcTot" class="kc-kcal">${n0(v.kcal)}</span> kcal</div><div class="xs muted" id="kcN">${esc(amountText(pk.q, u))}</div></div>
      <div class="kc-mrow">${MAC.map(([k, nm]) => `<div><b id="kcV${k}">${g1(v[k])}</b><span class="xs muted">${nm} g</span></div>`).join('')}${f.base.cr > 0 ? `<div><b id="kcVcr">${g1(v.cr)}</b><span class="xs muted">Creatine g</span></div>` : ''}</div>
      ${pk.pi ? `<div class="kc-fr mt12" id="kcPcM" role="group" aria-label="Count by"><button class="chip ${pk.pc && pk.pc.on ? 'on' : ''}" data-act="kcPcMode" data-v="1">By pieces</button><button class="chip ${!(pk.pc && pk.pc.on) ? 'on' : ''}" data-act="kcPcMode" data-v="0">By amount</button></div>` : ''}
      ${packHtml()}
      ${pk.pi && pk.pc && pk.pc.on ? pcHtml(pk.pi, pk.pc) : `<label class="lbl mt12">How much</label>
      <div class="kc-qty"><button class="btn" data-act="kcLess" aria-label="Less">−</button><input class="input kc-qin" id="kcQty" type="text" inputmode="decimal" value="${g1n(pk.q)}" aria-label="Amount"><button class="btn" data-act="kcMore" aria-label="More">+</button></div>
      <div class="kc-fr" id="kcFr" data-sig="${quickQs(u).join(',')}">${frChips(u)}</div>
      <div class="row mt12"><label class="lbl grow" style="margin:0">Measured in</label>${f.units.some(x => x.gram) ? `<button class="chip ${st().gramsFirst ? 'on' : ''}" data-act="kcGramsFirst" aria-pressed="${st().gramsFirst ? 'true' : 'false'}" title="New foods start in grams, for weighing on a kitchen scale">⚖ Weigh in grams</button>` : ''}</div>
      <div class="kc-units" id="kcUnits">${unitsShown(f).map(i => { const x = f.units[i]; return `<button class="chip ${i === pk.ui ? 'on' : ''}" data-act="kcUnit" data-i="${i}">${esc(NW() ? unitText(x).replace(/\s*\((?:about\s+)?[\d.,]+\s*g\)$/i, '') : unitText(x))}${x.g > 0 && !x.gram && !x.ml && !x.raw && x.label !== 'oz' && !/\(\d+(\.\d+)? ?ml\)$/.test(x.label) ? ` <span class="dim">${x.mlPer > 0 && V165() ? g1(x.mlPer) + ' ml' : g1(x.g) + ' g'}</span>` : ''}</button>`; }).join('')}</div>${mineLine(f)}`}
      ${pk.back === 'recipe' ? '' : `<label class="lbl mt12">Meal</label><div class="kc-meals">${MEALS.map(([k, nm]) => `<button class="chip ${pk.meal === k ? 'on' : ''}" data-act="kcPkMeal" data-v="${k}">${nm}</button>`).join('')}</div>`}
      ${window.Packs179 && window.Packs179.can(f) && pk.back !== 'recipe' ? `<button type="button" class="n-link pk9-go" data-act="pk9From">Is another pack better? Compare them</button>` : ''}${per}${f.kind === 'off' && f.off && f.off.code && window.__calm !== false ? `<p class="xs dim mt8 kc-offnote">${f.off.doubt ? '⚠️ These numbers don’t add up: check them against the label. ' : f.off.part === -1 ? '⚠️ These look like the numbers of one portion, not of 100 g: check them, or photograph the label. ' : f.off.part > 0 ? `The shared label gave one portion (${g1(f.off.part)} g): GymDay turned it into 100 g. Check it against the pack. ` : f.off.kj ? 'Its calories were typed in kJ and are turned into kcal here. ' : f.off.worked ? 'No calories given: worked out from protein, carbs and fat. ' : f.off.src === 'shared' ? 'Read from the label by someone who uses GymDay. ' : f.off.src === 'usda' ? 'From USDA’s food data, as the maker gave it in the US. ' : f.off.src === 'web' ? 'Found on the web by the AI: check it against your packet. ' : 'From Open Food Facts, filled in by people. '}<button class="linkish" data-act="kcCodeLabel" data-cam="1" data-code="${esc(f.off.code)}">Read the label instead</button>${f.off.src === 'shared' && window.Cloud && window.Cloud.signedIn && window.Cloud.signedIn() ? ` · <button class="linkish" data-act="kcBcReport" data-code="${esc(f.off.code)}">Wrong numbers? Report</button>` : ''}</p>` : ''}${f.kind === 'my' && f.code && offNew === f.code ? `<p class="xs dim mt8 kc-offnote">Open Food Facts, the free food list anyone can add to, doesn’t have this packet’s numbers yet. <button class="linkish" data-act="kcOffAdd">Add them there</button></p>` : ''}${f.kind === 'my' && f.doubt && window.__calm !== false ? `<p class="xs dim mt8 kc-offnote kc-labdoubt">⚠️ The numbers read from this label don’t add up: check them against the pack, and change them in My foods if they are wrong.</p>` : ''}
      <div class="row mt16">${pk.editId ? `<button class="btn danger" data-act="kcDel">Remove</button>` : `<button class="btn" data-act="kcPkBack">Back</button>`}<button class="btn primary grow" data-act="kcPickAdd">${pk.editId ? 'Save' : pk.back === 'recipe' ? 'Add to recipe' : 'Add'}</button></div>`,
      s => {
        const qi = s.querySelector('#kcQty');
        if (qi) { qi.addEventListener('input', () => {
          if (NW() && pk) {
            const m = /^\s*(\d+(?:[.,]\d+)?)\s*(g|gm|gms|grams?|ml)\s*$/i.exec(qi.value), wi = m ? pk.food.units.findIndex(u => (/ml/i.test(m[2]) ? u.ml : u.gram)) : -1;
            if (m && wi >= 0) { if (!(pk.pc && pk.pc.on)) { pk.ui = wi; pk.q = Math.max(0.01, num(m[1])); qi.value = g1n(pk.q); pkPaint(); } return; }
            const x = fracOf(qi.value); if (x > 0 && x <= 100000) { pk.q = x; delete pk.dec; pkPaint(); } return;          // (1.72: a typed amount decides again between quarters and tenths)
          }
          const x = num(qi.value); if (x > 0 && x <= 100000) { pk.q = x; pkPaint(); } }); qi.addEventListener('focus', () => qi.select()); }
        const ni = s.querySelector('#kcPcN');
        if (ni) { ni.addEventListener('input', () => { const x = num(ni.value); if (x >= 0 && x <= 200 && pk && pk.pc) { pk.pc.n = Math.round(x * 2) / 2; pkPaint(); } }); ni.addEventListener('focus', () => ni.select()); }
      });
    pkPaint();
  }
  function openPick(food, o) {
    o = o || {}; if (offNew && food.code !== offNew) offNew = '';
    if (packInfo(food) && food.fid) {          // 1.21.1: a remembered packet size; and it starts on what was logged last time for this food
      if (packG()[food.fid] > 0) addPack(food, packG()[food.fid]);
      if (!o.entry && !food.last) { let l = null; for (const e of D.food) if (e.fid === food.fid && e.un && (!l || e.t > l.t)) l = e; if (l) food.last = l; }
    }
    if (!o.entry && !food.last && food.fid) { const l = lastMap().get(food.fid); if (l) food.last = l; }       // 1.33 (15)
    let ui = food.def || 0, q = 1;
    if (o.entry && o.entry.un) { const i = food.units.findIndex(x => unitIs(x, o.entry.un)); if (i >= 0) { ui = i; q = o.entry.q > 0 ? o.entry.q : 1; } }
    else if (food.last && food.last.un) { const i = food.units.findIndex(x => unitIs(x, food.last.un)); if (i >= 0) { ui = i; q = food.last.q > 0 ? food.last.q : 1; } }
    const want = NW() && !o.entry && food.want && food.units[food.want.ui] ? food.want : null;
    // v1.12: with a kitchen scale (Weigh in grams), a food not logged before starts in grams, with a by-pieces dish counted by amount
    const gi = food.units.findIndex(x => (food.dk && V165() ? x.ml : x.gram));          // 1.65: a drink, soup or rasam is measured in ml
    if (st().gramsFirst && gi >= 0 && !(o.entry || food.last) && !want) { ui = gi; q = 100; o.byAmount = true; }
    if (food.units[ui] && food.units[ui].gram && !(o.entry || food.last) && !want) q = 100;
    if (want) { ui = want.ui; q = want.q; o.byAmount = true; }             // 1.35.2 (59): "2 roti" opens on 2 rotis
    else if (NW() && !(o.entry || food.last) && food.defQ > 0 && ui === food.def) q = food.defQ;      // 10 almonds
    pk = { food, q, ui, meal: o.meal || (add && add.meal) || mealNow(), editId: o.editId || null, back: o.back || (add && add.recipe ? 'recipe' : 'add') };
    // v1.11: a curry, a fried or grilled dish or a biryani opens counted by pieces, unless it was last logged by amount
    const pi = pieceOf(food);
    if (pi) {
      pk.pi = pi;
      const was = o.entry || food.last;
      pk.pc = was && was.pc ? Object.assign(pcDefault(pi), was.pc, { on: true }) : Object.assign(pcDefault(pi), { on: !(was && was.un) && !o.byAmount });
    }
    pickSheet();
  }
  ACT.kcPcMode = el => { if (!pk || !pk.pc) return; pk.pc.on = el.dataset.v === '1'; pickSheet(); };
  const pcSet = n => { if (!pk || !pk.pc) return; pk.pc.n = Math.max(0, Math.min(200, n)); pkPaint(); };
  ACT.kcPcMore = () => { if (pk && pk.pc) pcSet(Math.floor(pk.pc.n + 1e-9) + 1); };
  ACT.kcPcLess = () => { if (pk && pk.pc) pcSet(Math.ceil(pk.pc.n - 1e-9) - 1); };
  ACT.kcPcSize = el => { if (!pk || !pk.pc) return; pk.pc.s = +el.dataset.v; pkPaint(); };
  ACT.kcPcBone = el => { if (!pk || !pk.pc) return; pk.pc.b = +el.dataset.v; pkPaint(); };
  ACT.kcPcGv = el => { if (!pk || !pk.pc) return; pk.pc.gv = +el.dataset.v; pkPaint(); };
  ACT.kcPcRice = el => { if (!pk || !pk.pc) return; pk.pc.rp = +el.dataset.v; pkPaint(); };
  ACT.kcPick = el => { const f = shown[+el.dataset.i]; if (!f) return; if (add) add.q0 = add.q || ''; openPick(f); };      // (search results carry their last amount: see lastMap)
  const setQ = (q, stepped) => { if (!pk) return; if (!stepped) delete pk.dec; pk.q = Math.max(0.01, Math.min(100000, Math.round(q * 1000) / 1000)); pkPaint(); };
  // 1.72 (amount172.js): a counted measure goes by quarters down to ⅛, or by tenths when it is not on a quarter (until an amount is typed or a chip
  // tapped); things counted in ones (idlis, eggs) go by one while they are whole. Grams, ml and oz as before
  const BOWLS = /^1 (cups?|katoris?|bowls?|glass|plates?|mugs?|tumblers?|ladles?|servings?|scoops?|cans?|bottles?|pack|tbsp|tablespoons?|tsp|teaspoons?)\b/i;
  const amtStep = (u, q, d, o) => { const AM = window.Amount172; if (!AM || !u || u.gram || u.ml || u.raw || u.label === 'oz' || /^1 (fl )?oz\b/i.test(u.label || '')) return null; if (o.dec == null || o.decU !== u) { o.dec = AM.tenths(q); o.decU = u; } return AM.next(q, d, { dec: o.dec, piece: !(BOWLS.test(u.label || '') || u.g >= 150) }); };
  ACT.kcMore = () => { if (!pk) return; const u = pk.food.units[pk.ui], a = amtStep(u, pk.q, 1, pk); if (a != null) { setQ(a, true); return; } const s = stepOf(u); setQ(Math.floor(pk.q / s + 1e-9) * s + s); };
  ACT.kcLess = () => { if (!pk) return; const u = pk.food.units[pk.ui], a = amtStep(u, pk.q, -1, pk); if (a != null) { setQ(a, true); return; } const s = stepOf(u), n = Math.ceil(pk.q / s - 1e-9) * s - s; setQ(n > 0 ? n : s >= 1 ? 1 : 0.25); };
  ACT.kcFrac = el => setQ(+el.dataset.v);
  ACT.kcGramsFirst = () => {
    st().gramsFirst = !st().gramsFirst; S.save(true);
    if (pk && st().gramsFirst) { const gi = pk.food.units.findIndex(x => (pk.food.dk && V165() ? x.ml : x.gram)); if (gi >= 0 && gi !== pk.ui) { const el = document.querySelector(`[data-act="kcUnit"][data-i="${gi}"]`); if (el) { ACT.kcUnit(el); } } if (pk.pc) pk.pc.on = false; }
    if (pk) pickSheet();
    toast(st().gramsFirst ? 'New foods start in grams: weigh them and type the number' : 'New foods start in their usual serving');
  };
  ACT.kcUnit = el => {
    if (!pk) return; const i = +el.dataset.i, a = pk.food.units[pk.ui], b = pk.food.units[i]; if (!b || i === pk.ui) return;
    // switching keeps about the same amount of food when both sizes are known (v1.21.3: but a drink's glass, can or bottle counts one whole)
    const grams = a.g > 0 ? a.g * pk.q : 0;
    pk.ui = i; pk.q = grams > 0 && b.g > 0 ? (b.gram || b.ml ? Math.round(grams / b.g) : /^(glass|can|bottle) \(\d+ ml\)$/.test(b.label) ? 1 : Math.max(0.25, Math.round(grams / b.g * 4) / 4)) : (b.gram ? 100 : 1);
    pkPaint();
  };
  ACT.kcPkMeal = el => { if (!pk) return; pk.meal = el.dataset.v; el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); };
  ACT.kcPkBack = () => { if (pk && pk.back === 'recipe') { pk = null; return recipeSheet(); } if (pk && pk.back === 'out') { pk = null; return outSheet(); } pk = null; if (add) addSheet(); else A.closeSheet(); };
  ACT.kcFav = el => {
    if (!pk) return; const k = key(pk.food), on = favToggle(k);          // 1.47: with what each favourite adds (kcFavX)
    el.classList.toggle('on', on); el.textContent = on ? '★' : '☆'; el.setAttribute('aria-pressed', String(on));
    toast(on ? 'Kept in favourites' : 'Removed from favourites');
  };
  ACT.kcPickAdd = () => {
    if (!pk) return; const f = pk.food, byPc = !!(pk.pc && pk.pc.on && pk.pi);
    if (byPc ? !(pcVals(pk.pi, pk.pc).g > 0) : !(pk.q > 0)) { toast(byPc ? 'Add a piece or some gravy' : 'Type how much'); return; }
    const make = (meal, t) => (byPc ? pieceEntry(f, pk.pi, pk.pc, meal, t) : withOwn(entryOf(f, pk.q, pk.ui, meal, t), f));          // 1.47: your numbers stay with it
    if (pk.back === 'recipe' && recipe) {
      const e = make(null, Date.now()); delete e.t; delete e.meal; delete e.id;
      recipe.items.push(e); pk = null; recipeSheet(); return;
    }
    if (pk.editId) {
      const i = D.food.findIndex(x => x.id === pk.editId); if (i < 0) { pk = null; A.closeSheet(); return; }
      const old = D.food[i], e = make(pk.meal, old.t);
      e.id = old.id; if (old.pic) e.pic = old.pic; if (old.src === 'ai' || old.src === 'photo') e.src = old.src;
      if (pk.meal !== mealOf(old) && isToday(day0()) === false) e.t = stampMeal(pk.meal, day0());
      D.food[i] = e; S.save(true); pk = null; add = null; A.closeSheet(); toast('Saved'); redraw(); return;
    }
    const e = log(make(pk.meal));
    if (pk.back === 'out' && out && out.place) { e.at = out.place; placeKeep(out.place, e); }
    if (f.kind === 'off' && f.off && f.off.code && !D.myFoods.some(m => m.code === f.off.code)) keepOff(f.off);
    const nm = f.name, kc = e.kcal, back = pk.back, a0 = add; pk = null; add = null;
    if (back === 'add' && a0 && !a0.recipe && window.__keepAdd !== false) {          // 1.33 (8): the search stays open for the next food (tests of older versions: window.__keepAdd = false)
      add = Object.assign(a0, { q: '', online: [], cu: -1, tab: 'recent', sort: '' });
      if (a0.q0) rqKeep(a0.q0);
      addSheet(); add.q0 = ''; kept(e, nm); redraw(); return;
    }
    if (back === 'out' && out) outSheet(); else A.closeSheet();          // eating out: back to the menu for the next dish
    undoToast(`${nm} added to ${mealOn(e.meal, e.t)} · ${n0(kc)} kcal`, () => { D.food = D.food.filter(x => x.id !== e.id); S.save(true); redraw(); });
    redraw();
  };
  // changing an entry: the food it came from when it is still known, otherwise its numbers
  const edit0 = ACT.kcEdit;
  ACT.kcEdit = el => {
    const e = D.food.find(x => x.id === el.dataset.id); if (!e) return;
    if (Array.isArray(e.items) && e.items.length && ACT.kcShotEdit && ACT.kcShotEdit(e)) return;          // v1.11: a photo meal opens with its lines
    const open = () => { const f = foodOfEntry(e); if (f && (f.units.some(u => unitIs(u, e.un)) || (e.pc && pieceOf(f)))) { add = null; openPick(f, { entry: e, editId: e.id, meal: mealOf(e) }); } else ownSheet(e); };
    if (e.fid && !e.fid.match(/^[yrno]:/) && !DB) loadDb().then(open, () => ownSheet(e)); else open();
  };
  void edit0;

  // =====================================================================================================
  // v1.20: tap a food to see everything in it. Calories, protein, carbs, fat and fibre against the day's targets; sugars, saturated
  // fat and salt against their limits; then, one tap away, the vitamins and minerals against the day's needs (ICMR-NIN 2020, as on
  // the Vitamins page). A meal read from a photo lists each of its foods too. The ✎ at the top right opens the screens that change
  // it (what tapping a food did before).
  // =====================================================================================================
  let infoId = null;
  const pctOfDay = (v, t) => (t > 0 && v ? Math.round(v / t * 100) : null);
  function infoRow(nm, v, unit, t, dec, kind) {
    const pc = pctOfDay(v, t), w = pc == null ? 0 : Math.max(0, Math.min(100, pc));
    const av = Math.abs(v || 0), k = av >= 10 ? 1 : av >= 1 ? 10 : 100, val = v == null ? '?' : (av >= 10 ? n0(v) : String(Math.round(v * k) / k)).replace('-', '−');      // 2 figures for small amounts; 1.37 (17): ? when not known
    return `<div class="kci-row${kind ? ' kci-' + kind : ''}"><span class="grow">${nm}</span><b>${val}${v == null ? '' : ' ' + unit}</b><span class="kci-pct">${pc == null ? '' : pc === 0 ? 'under 1%' : String(pc).replace('-', '−') + '%'}</span></div>`
      + (t > 0 && v ? `<div class="kci-bar${kind === 'limit' && pc > 100 ? ' over' : ''}"><div style="width:${w}%"></div></div>` : '');
  }
  function infoVitamins(e) {
    const SP = window.Supps, SD = window.SUPPDATA; if (!SP || !SD || !SP.entryMicro) return '';
    if (!SP.ready()) {
      const id = e.id; SP.loadMicro().then(() => { if (infoId === id) infoSheet(D.food.find(x => x.id === id)); }).catch(() => { });
      return `<p class="xs dim"><span class="kc-spin"></span> Adding up its vitamins and minerals…</p>`;
    }
    const m = SP.entryMicro(e, 0);
    if (!m) return `<p class="xs muted">${e.src === 'left' ? 'The foods left have no vitamin and mineral numbers.' : "This food has no vitamin and mineral numbers (it isn't from the food list, or was typed by you)."}</p>`;
    const N = SP.myNeeds(), gaps = new Set(m.gaps || []);
    const rows = SD.NUTS.map(([k, nm, unit, , , dec]) => {
      const need = (N.o[k] || {}).need || 0, v = m.v[k] || 0;
      if (!v && gaps.has(k)) return `<div class="kci-row kci-none"><span class="grow">${nm}</span><span class="xs dim">no number in the table</span><span class="kci-pct"></span></div>`;
      return infoRow(nm, v, unit, need, dec, 'mn');
    }).join('');
    const miss = (m.miss || []).length ? `<p class="xs dim mt8">Not counted here: ${esc(m.miss.slice(0, 4).join(', '))}${m.miss.length > 4 ? '…' : ''} (no numbers for ${m.miss.length === 1 ? 'it' : 'them'}).</p>` : '';
    return `${rows}${miss}<p class="xs dim mt8">The % is of what you need in a whole day for your age and sex (ICMR-NIN 2020).</p>`;
  }
  function infoSheet(e) {
    if (!e) { infoId = null; return; }
    const left = e.src === 'left', tg = targets(e.t), L = limitsFor(tg), SP = window.Supps;
    const d = new Date(e.rt && window.__v155 !== false ? e.rt : e.t), when = `${MEAL_NAME[mealOf(e)] || 'Food'} · ${A.fmtClock(e.t, 24)}`;
    const amt = e.per && !/^same as/.test(e.per) ? e.per : num(e.g) > 0 ? `${Math.round(num(e.g))} g` : '';
    const big = e.big ? S.loadPhoto(e.big) : '', pic = big || (e.pic ? S.loadPhoto(e.pic) : '');
    const x = SP && SP.ready() && SP.entryExtra ? SP.entryExtra(e) : null, mi = SP && SP.ready() && SP.entryMicro ? SP.entryMicro(e, 0) : null;
    const naL = mi && mi.v && mi.v.na != null ? mi.v.na : null, naA = V163() && x && x.nna > 0 ? x.na : null;          // 1.63: a food the AI read has its own salt number
    const na = naL == null && naA == null ? null : (naL || 0) + (naA || 0);
    const kc = tg && tg.kcal > 0 ? pctOfDay(e.kcal, tg.kcal) : null;
    const rTop = k => { const R = rangeOf(k, tg); return R ? R.hi : tg ? tg[k] : 0; };          // the % of carbs and fat: of the top of the range
    let h = `<div class="row kci-head"><div class="grow" style="min-width:0"><h2 class="kci-name${!left && String(e.name || '').length > 60 ? ' h2-long' : ''}">${esc(left ? 'Leftovers' : e.name)}</h2><div class="xs muted mt4">${TON() && !left ? `${esc(MEAL_NAME[mealOf(e)] || 'Food')} · <label class="kci-when${timeKnown(e) ? '' : ' kc-t0'}"><span>${esc(timeText(e))}</span> <span class="kci-when-p" aria-hidden="true">✎</span><input type="time" class="kci-when-in" data-id="${esc(e.id)}" aria-label="Change the time you ate this, now ${esc(timeText(e))}" value="${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}"></label>` : esc(when)}${amt ? ' · ' + esc(amt) : ''}</div></div>
      <button class="kci-pen" id="kcInfoEdit" data-act="kcInfoEdit" data-id="${esc(e.id)}" aria-label="Change this food" title="Change">✎</button></div>
      ${pic ? `<img class="kci-pic${big ? '' : ' sm'}" src="${pic}" alt="">` : ''}
      <div class="kci-kcal"><b>${left ? '−' + n0(-e.kcal) : n0(e.kcal)}</b> kcal${kc != null ? ` <span class="small muted">· ${String(kc).replace('-', '−')}% of your ${n0(tg.kcal)} kcal day</span>` : ''}</div>
      ${left ? '' : `<div class="kci-move" role="group" aria-label="Move to another meal or day"><span class="kci-mvl" aria-hidden="true">Move to</span>${MEALS.map(([k, nm]) => `<button class="chip${mealOf(e) === k ? ' on' : ''}" data-act="kcMoveTo" data-id="${esc(e.id)}" data-v="${k}" aria-pressed="${mealOf(e) === k}">${nm}</button>`).join('')}<button class="chip" data-act="kcMoveDay" data-id="${esc(e.id)}">Another day ›</button></div>`}
      ${!left && NW() ? `<div class="kci-move kci-scale" role="group" aria-label="Change the amount"><span class="kci-mvl" aria-hidden="true">Amount</span>${[['0.5', '½'], ['1.5', '1½'], ['2', '2×']].map(([v, t]) => `<button class="chip" data-act="kcScale" data-id="${esc(e.id)}" data-v="${v}" aria-label="${v === '0.5' ? 'Half' : v === '1.5' ? 'One and a half times' : 'Twice'} the amount">${t}</button>`).join('')}${window.Leftover ? window.Leftover.chip(e) : ''}</div>` : ''}
      <div class="kci-sec">Reach</div>
      ${infoRow('Protein', num(e.p), 'g', tg ? tg.p : 0, 1, 'goal')}${infoRow('Fibre', num(e.fib), 'g', tg ? tg.fib : 0, 1, 'goal')}
      ${num(e.cr) > 0 ? infoRow('Creatine', num(e.cr), 'g', 0, 1) : ''}
      <div class="kci-sec">Keep within</div>
      ${infoRow('Carbs', num(e.c), 'g', rTop('c'), 1, 'range')}${infoRow('Fat', num(e.f), 'g', rTop('f'), 1, 'range')}
      <div class="kci-sec">Stay under</div>
      ${infoRow('Sugars', x && x.nsg ? x.sg : null, 'g', L.sg, 1, 'limit')}${infoRow('Sat. fat', x && x.nsf ? x.sf : null, 'g', L.sf, 1, 'limit')}${infoRow('Salt', na == null ? null : na * 2.5 / 1000, 'g', L.salt, 1, 'limit')}
      ${SP && SP.ready() && ((x && (!x.nsg || !x.nsf)) || na == null) ? `<p class="xs dim kci-q"><b>?</b> means ${V163() ? 'there is no number for this food (it is not in the food tables, and the AI gave none)' : 'the food tables have no number for this food'}, so it adds nothing to that day's total.</p>` : ''}
      ${!left && SP && SP.ready() && SP.saltable && SP.saltable(e) ? saltRow(e) : ''}${!left ? oilRow(e) : ''}`;
    if (!tg) h += `<p class="xs dim mt8">Set your daily target (Food tab, Your daily limits) to see how much of your day each one is.</p>`;
    const lines = left ? ((e.left && e.left.parts) || []) : Array.isArray(e.items) ? e.items : [];
    if (lines.length) {
      h += `<div class="kci-sec">${left ? 'Left on the plate' : `In this meal · ${lines.length} food${lines.length === 1 ? '' : 's'}`}</div>` + lines.map(l => {
        const sg = left ? -1 : 1, g = num(l.g), mac = [['P', l.p], ['C', l.c], ['F', l.f], ['Fibre', l.fib]].filter(([, v]) => num(v) > 0).map(([k, v]) => `${k} ${g1(num(v))}`).join(' · ');
        return `<div class="kci-food"><div class="row"><span class="grow small" style="font-weight:600">${esc(left && window.__left178 !== false ? String(l.name || 'Food').replace(/,\s*[\d.,]+\s*(?:g|ml)$/i, '') : l.name || 'Food')}</span><b class="small">${sg < 0 ? '−' : ''}${n0(num(l.kcal))} kcal</b></div>
          <div class="xs muted">${g > 0 ? `${n0(g)} g` : l.share ? `${Math.round(l.share * 100)}% of it` : ''}${(g > 0 || l.share) && mac ? ' · ' : ''}${mac}${l.chk ? ' · <span class="kc-chkdot">check this food</span>' : ''}</div></div>`;
      }).join('');
    }
    h += `<details class="kci-vm"${A.top().name === 'calories' && infoOpen ? ' open' : ''}><summary><span class="grow">Vitamins and minerals</span><span class="kci-chev" aria-hidden="true">›</span></summary>${infoVitamins(e)}</details>`;
    const row = !left && e.fid && DB ? DB.byId.get(e.fid) : null, srcName = row && DB.srcs[row.src];
    const from = left ? 'Taken off the meal it was left from.' : e.src === 'ai' ? "Read from your photo: the AI named each food and its grams; every number is the food list's for those grams."
      : row && row.src === 6 ? 'Numbers worked out by GymDay from the food tables for this version of the dish.' : srcName ? 'Numbers from ' + srcName + '.' : e.src === 'typed' ? 'Typed by you; each food was matched to the food list.' : e.src === 'club' ? "From a club mate's meal, with their numbers. Change them if yours was different." : !e.fid && !lines.length ? 'Your own numbers.' : '';
    if (from) h += `<p class="xs dim mt12">${esc(from)}</p>`;
    h += srcLine('foods', 'kcal', 'macro', 'limit');          // 1.70
    const tok = ++infoTok;       // the sheet it replaces (the same food, drawn again) must not let go of this one
    A.openSheet(`<div class="kci">${h}</div>`, s => { const dt = s.querySelector('.kci-vm'); if (dt) dt.addEventListener('toggle', () => { infoOpen = dt.open; }); }, () => { if (infoTok === tok) infoId = null; });
    infoId = e.id;
  }
  // v1.21.7: the salt this one dish was cooked with (No salt / Less / Usual / More); the home setting (Sodium page) otherwise
  const SALT_WORD = { none: 'no salt', less: 'less salt', usual: 'usual salt', more: 'more salt' };
  function saltRow(e) {
    const SP = window.Supps, lv = SP.saltLevel(e), out = !!(e.out || e.at);
    return `<div class="kci-salt" role="group" aria-label="Salt in this food"><span class="kci-mvl" aria-hidden="true">Salt</span>${SP.SALT_LEVELS.map(([v, nm]) => `<button class="chip${lv === v ? ' on' : ''}" data-act="kcSalt" data-id="${esc(e.id)}" data-v="${v}" aria-pressed="${lv === v}">${nm}</button>`).join('')}</div>
      <p class="xs dim kci-salt-note">${e.salt ? 'Set for this food. ' : ''}${out ? 'Eaten out: counted with usual salt unless you pick one.' : `Your home cooking: ${SALT_WORD[SP.homeSalt()]} (change it on the Sodium page).`}</p>`;
  }
  ACT.kcSalt = el => {
    const e = D.food.find(x => x.id === el.dataset.id), SP = window.Supps, v = el.dataset.v;
    if (!e || !SP || !SP.SALT_LEVELS.some(x => x[0] === v)) return;
    const def = e.out || e.at ? 'usual' : SP.homeSalt();
    if (v === def) delete e.salt; else e.salt = v;                      // the same as the default: it follows the home setting again
    S.save(true); infoSheet(e); redraw();
  };
  // ---- 1.23: my bowl, glass and spoon (the sheet, its line on the amount sheet, its row in Settings)
  function mineLine(f) {
    const kinds = [...new Set((f.units || []).map(u => u.mk).filter(Boolean))]; if (!kinds.length) return '';
    const m = mineOf(), set = kinds.filter(k => +m[k] > 0), nm = k => MINE.find(x => x[0] === k)[1].replace(/ \(.*/, '').toLowerCase();
    return `<p class="xs dim kc-mine">${set.length ? `Using your own ${set.map(k => `${nm(k)} (${n0(m[k])} ml)`).join(', ')}.` : `A ${kinds.map(nm).join(' or ')} here is the usual size (${kinds.map(k => MINE.find(x => x[0] === k)[2] + ' ml').join(', ')}).`} <span class="accent" data-act="kcMine" role="button" tabindex="0">${set.length ? 'Change' : 'Is yours different? Set it once'}</span></p>`;
  }
  ACT.kcMine = () => {
    const m = mineOf(), back = pk ? 1 : 0;
    A.openSheet(`<h2>My bowl, glass and spoon</h2><p class="small muted">Measure yours once and every food uses your sizes. Fill it with water to where you usually fill it, then pour the water into a measuring jug, or weigh it (1 g of water is 1 ml). Leave a box empty to keep the usual size.</p>
      <div class="kc-minef fl-grid">${MINE.map(([k, nm, std]) => A.fl({ id: 'mine_' + k, label: nm.replace(/ \(.*/, ''), kind: 'num', value: +m[k] > 0 ? m[k] : '', suffix: 'ml', ph: 'usual ' + std, attrs: 'min="1" max="2000"' })).join('')}</div>
      <p class="xs dim mt8">Usual sizes: katori 150 ml, bowl 250 ml, glass 250 ml, cup 240 ml, tablespoon 15 ml, teaspoon 5 ml. Food you have already logged keeps its numbers; this counts from now on.</p>
      <div class="row mt16"><button class="btn" data-act="kcMineClear">Usual sizes</button><button class="btn primary grow" data-act="kcMineSave" data-back="${back}">Save</button></div>`);
  };
  const LIM = { katori: [40, 600], bowl: [80, 1500], glass: [60, 1000], cup: [50, 800], tbsp: [5, 40], tsp: [2, 15] };
  function mineDone(msg, back) { S.save(true); A.closeSheet(); toast(msg); if (back && pk) { const f = pk.food.fid && DB ? foodById(pk.food.fid) : null; if (f) { const o = { meal: pk.meal, editId: pk.editId, back: pk.back }; openPick(f, o); } } else redraw(); if (A.inSettings()) A.rerender(); }
  ACT.kcMineSave = el => {
    const out = {};
    const bad = [];
    for (const [k, nm] of MINE) { const raw = String(($('#mine_' + k) || {}).value || '').trim(); if (!raw) continue; const v = num(raw); if (!(v >= LIM[k][0] && v <= LIM[k][1])) { bad.push(['mine_' + k, `Type its size in ml, from ${LIM[k][0]} to ${n0(LIM[k][1])}.`]); continue; } out[k] = Math.round(v * 10) / 10; }
    if (bad.length) { A.fieldErrs(bad); return; }
    if (Object.keys(out).length) st().mine = out; else delete st().mine;
    mineDone(Object.keys(out).length ? 'Saved: foods now use your sizes' : 'Back to the usual sizes', el.dataset.back === '1');
  };
  ACT.kcMineClear = () => { delete st().mine; mineDone('Back to the usual sizes', false); };
  window.SettingsRows.push(() => (C.on && C.on() ? `<div class="row" style="padding:6px 0"><div class="grow">My bowl, glass and spoon<div class="xs dim">${Object.keys(mineOf()).length ? 'Yours: ' + MINE.filter(x => +mineOf()[x[0]] > 0).map(x => `${x[1].replace(/ \(.*/, '').toLowerCase()} ${n0(mineOf()[x[0]])} ml`).join(', ') : 'Measure your katori, bowl, glass, cup and spoons once; every food then uses your sizes'}</div></div><button class="btn sm" data-act="kcMine">${Object.keys(mineOf()).length ? 'Change' : 'Set'}</button></div>` : ''));

  // ---- 1.23: the oil in one dish, like its salt: Less / Usual / More. The entry's fat and calories move by what the
  // level changes in each home-cooked food in it (curries, dals, sabzis, rice dishes, parathas: the same foods the
  // home-cooking setting applies to). `ob` is the level its numbers hold now and `obk` the calories at that moment:
  // if the entry is changed afterwards its numbers are fresh, at the home level, and the note is dropped.
  const OIL_LEVELS = [['less', 'Less'], ['usual', 'Usual'], ['more', 'More']];
  const OIL_SAY = { less: 'less oil', usual: 'usual oil', more: 'more oil' };
  const homeOil = () => (st().oil === 'more' || st().oil === 'less' ? st().oil : 'usual');
  const oilAt = (x, lvl) => (lvl === 'more' ? 3 : lvl === 'less' ? -Math.min(2, Math.round(x.f * 5) / 10) : 0);      // grams of fat in 100 g, against the recipe
  const oilable = x => !!x && (x.src === 1 || x.src === 6) && OILY.test(x.name) && !NOT_OILY.test(x.name) && x.f >= 1 && x.f <= 25;
  function oilParts(e) {
    if (!DB || !e || e.src === 'left') return [];
    if (Array.isArray(e.items) && e.items.length) return e.items.map(x => ({ line: x, row: x.fid ? DB.byId.get(x.fid) : null, g: num(x.g) })).filter(p => oilable(p.row) && p.g > 0);
    const row = e.fid && !String(e.fid).includes(':') ? DB.byId.get(e.fid) : null, g = num(e.g);
    return oilable(row) && g > 0 ? [{ line: null, row, g }] : [];
  }
  const oilLevel = e => (e.ob && e.obk === e.kcal && OIL_LEVELS.some(l => l[0] === e.ob) ? e.ob : homeOil());
  function setOil(e, v) {
    const parts = oilParts(e), was = oilLevel(e); if (!parts.length || !OIL_LEVELS.some(l => l[0] === v)) return false;
    let df = 0;
    for (const p of parts) { const d = (oilAt(p.row, v) - oilAt(p.row, was)) * p.g / 100; df += d; if (p.line) { p.line.f = Math.max(0, r1(num(p.line.f) + d)); p.line.kcal = Math.max(0, Math.round(num(p.line.kcal) + 9 * d)); } }
    e.f = Math.max(0, r1(num(e.f) + df)); e.kcal = Math.max(0, Math.round(num(e.kcal) + 9 * df));
    if (v === homeOil()) { delete e.ob; delete e.obk; } else { e.ob = v; e.obk = e.kcal; }
    return true;
  }
  function oilRow(e) {
    const parts = oilParts(e); if (!parts.length) return '';
    const lv = oilLevel(e), g = parts.reduce((a, p) => a + p.g, 0);
    const eff = v => { const d = parts.reduce((a, p) => a + (oilAt(p.row, v) - oilAt(p.row, lv)) * p.g / 100, 0); return Math.round(9 * d); };
    return `<div class="kci-salt kci-oil" role="group" aria-label="Oil in this food"><span class="kci-mvl" aria-hidden="true">Oil</span>${OIL_LEVELS.map(([v, nm]) => `<button class="chip${lv === v ? ' on' : ''}" data-act="kcOil" data-id="${esc(e.id)}" data-v="${v}" aria-pressed="${lv === v}">${nm}</button>`).join('')}</div>
      <p class="xs dim kci-salt-note">${lv !== homeOil() ? 'Set for this food. ' : ''}${lv !== 'more' ? `More would add about ${n0(eff('more'))} kcal here` : `Usual would take off about ${n0(-eff('usual'))} kcal here`}${parts.length > 1 || (e.items || []).length > 1 ? ` (the ${parts.length} home-cooked food${parts.length === 1 ? '' : 's'} in it, ${n0(g)} g)` : ''}. Your home cooking: ${OIL_SAY[homeOil()]} (change it under Overview → What you eat).</p>`;
  }
  ACT.kcOil = el => {
    const e = D.food.find(x => x.id === el.dataset.id); if (!e) return;
    if (setOil(e, el.dataset.v)) { S.save(true); infoSheet(e); redraw(); }
  };
  let infoOpen = false, infoTok = 0;
  ACT.kcInfo = el => {
    const e = D.food.find(x => x.id === (el && el.dataset && el.dataset.id)); if (!e) return;
    infoOpen = false;
    if (!DB && e.fid && !String(e.fid).includes(':')) loadDb().then(() => { if (infoId === e.id) infoSheet(e); }).catch(() => { });
    infoSheet(e);
  };
  ACT.kcInfoEdit = el => {
    const e = D.food.find(x => x.id === el.dataset.id); if (!e) return;
    infoId = null;
    if (e.src === 'left' && ACT.lvOpen) ACT.lvOpen({ dataset: { meal: e.meal || '', id: window.__left178 === false ? '' : e.id } }); else { A.closeSheet(); ACT.kcEdit({ dataset: { id: e.id } }); }
  };

  // ---------------------------------------------------------------- quick add / typed, and changing a typed entry
  let ownId = null;
  function ownSheet(e) {
    ownId = e && e.id ? e.id : null;
    const v = e || {}, meal = ownId ? mealOf(v) : (add && add.meal) || mealNow();
    const fld = (id, label, val, mode, unit) => `<div class="grow">${A.fl({ id, label, kind: 'num', mode: mode || 'decimal', value: val > 0 ? val : '', suffix: unit || 'g' })}</div>`;
    A.openSheet(`<h2>${ownId ? 'Change this entry' : 'Quick add'}</h2>
      ${!ownId && !v.code && ownRead() ? `<button class="btn block r8-lab" data-act="kcCodeLabel" data-code="">${window.N166 && window.N166.icons && window.N166.icons.camera ? window.N166.ic('camera', 20, 2) : '📷'}<span>Read a packet’s label</span></button>` : ''}
      ${A.fl({ id: 'kcName', label: 'What was it', kind: 'area', inCls: 'grow-box', ph: 'e.g. home dal and two rotis', value: v.name || (add && add.q) || '', attrs: 'rows="1" maxlength="600" enterkeyhint="done"' })}
      <div class="row fl-row">${fld('kcKcal', 'Calories', v.kcal, 'numeric', 'kcal')}${fld('kcProt', 'Protein', v.p)}</div>
      <div class="row fl-row">${fld('kcCarb', 'Carbs', v.c)}${fld('kcFat', 'Fat', v.f)}${fld('kcFib', 'Fibre', v.fib)}</div>
      <p class="xs dim mt8">Only calories are needed. A packet's label has the rest. Change protein, carbs or fat and the calories follow (4 kcal a gram, 9 for fat); change the calories and the rest keep their share.</p>
      <label class="lbl mt12">Meal</label><div class="kc-meals" id="kcOwnMeal">${MEALS.map(([k, nm]) => `<button class="chip ${meal === k ? 'on' : ''}" data-act="kcOwnMeal" data-v="${k}">${nm}</button>`).join('')}</div>
      ${ownId ? '' : `<div class="row mt12"><div class="grow small">Keep it in My foods<div class="xs dim">${v.code ? `with its barcode, ${esc(v.code)}, so the next scan finds it` : 'so next time it is one tap'}</div></div><input type="checkbox" id="kcKeep" ${v.code ? 'checked' : ''} style="width:22px;height:22px" aria-label="Keep it in My foods"></div>`}
      <div class="row mt16">${ownId ? `<button class="btn danger" data-act="kcDel">Remove</button>` : `<button class="btn" data-act="kcOwnBack">Back</button>`}<button class="btn primary grow" data-act="kcOwnSave">${ownId ? 'Save' : 'Add'}</button></div>`,
      s => { s.dataset.meal = meal; s.dataset.code = ownId ? '' : String(v.code || '').replace(/\D/g, ''); const i = s.querySelector(v.name ? '#kcKcal' : '#kcName'); if (i && !('ontouchstart' in window)) i.focus(); follow(s); });
    pk = null;
  }
  // v1.11: the numbers move together. Each box remembers the numbers when it was entered, so typing 3, 30, 300 works.
  function follow(s) {
    const F = { kcKcal: 'kcal', kcProt: 'p', kcCarb: 'c', kcFat: 'f', kcFib: 'fib' }, box = k => s.querySelector('#' + Object.keys(F).find(id => F[id] === k));
    const now = () => { const o = {}; for (const id in F) o[F[id]] = num((s.querySelector('#' + id) || {}).value); return o; };
    let ref = null; const typed = new Set();          // what the person typed themselves is never changed for them
    s.querySelector('.panel').addEventListener('focusin', e => { if (F[e.target.id]) ref = now(); });
    s.querySelector('.panel').addEventListener('input', e => {
      const k = F[e.target.id]; if (!k) return; typed.add(k); if (k === 'fib') return; if (!ref) ref = now();
      const v = num(e.target.value), r2 = x => Math.round(x * 10) / 10;
      if (k === 'kcal') {
        if (!(ref.kcal > 0)) return;                                   // nothing to keep the share of
        for (const m of ['p', 'c', 'f', 'fib']) { const b = box(m); if (b && ref[m] > 0 && !typed.has(m)) b.value = r2(ref[m] * v / ref.kcal); }
      } else {
        const b = box('kcal'); if (!b || typed.has('kcal')) return;
        const base = ref.kcal > 0 ? ref.kcal : 4 * (ref.p + ref.c) + 9 * ref.f;
        const kc = Math.max(0, Math.round(base + (k === 'f' ? 9 : 4) * (v - ref[k])));
        b.value = kc > 0 ? kc : '';
      }
    });
  }
  ACT.kcOwn = () => ownSheet(null);
  ACT.kcOwnBack = () => { if (add) addSheet(); else A.closeSheet(); };
  ACT.kcOwnMeal = el => { const s = $('#sheet'); s.dataset.meal = el.dataset.v; el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); };
  ACT.kcOwnSave = () => {
    const val = id => num(($('#' + id) || {}).value), name = (($('#kcName') || {}).value || '').replace(/\s+/g, ' ').trim(), kcal = val('kcKcal');
    const meal = MEAL_NAME[$('#sheet').dataset.meal] ? $('#sheet').dataset.meal : mealNow();
    const mac = { p: val('kcProt'), c: val('kcCarb'), f: val('kcFat'), fib: val('kcFib') }, bad = [];
    if (!name) bad.push(['kcName', 'Give it a name first.']);
    if (!(kcal > 0) || kcal > 20000) bad.push(['kcKcal', 'Type its calories.']);
    for (const [k, id] of [['p', 'kcProt'], ['c', 'kcCarb'], ['f', 'kcFat'], ['fib', 'kcFib']]) if (mac[k] < 0 || mac[k] > 2000) bad.push([id, "That number doesn't look right."]);
    if (bad.length) { A.fieldErrs(bad); return; }
    if (ownId) {
      const e = D.food.find(x => x.id === ownId);
      if (e) {
        e.name = name.slice(0, 600); e.kcal = Math.round(kcal);
        for (const k in mac) { if (mac[k] > 0) e[k] = r1(mac[k]); else delete e[k]; }
        if (e.src === 'ai') e.src = 'photo';
        if (meal !== mealOf(e)) { e.meal = meal; if (!isToday(day0())) e.t = stampMeal(meal, day0()); } else e.meal = meal;
        delete e.fid; delete e.q; delete e.un; delete e.b; delete e.ul; delete e.uf; delete e.mfid; delete e.mg; delete e.rc;
        if (e.per && !/^same as/.test(e.per) && e.src !== 'photo') delete e.per;
        S.save(true);
      }
      ownId = null; A.closeSheet(); toast('Saved'); redraw(); recount(); return;
    }
    const e = { id: S.uid(), t: stampMeal(meal), meal, name: name.slice(0, 600), kcal: Math.round(kcal), src: 'typed' };
    for (const k in mac) if (mac[k] > 0) e[k] = r1(mac[k]);
    log(e); recount();
    const code = String($('#sheet').dataset.code || '').replace(/\D/g, ''), keep = !!($('#kcKeep') || {}).checked;
    if (keep && !D.myFoods.some(x => fold(x.name) === fold(name))) { D.myFoods.push(Object.assign({ id: S.uid(), name: name.slice(0, 600), kcal: Math.round(kcal), per: '1 serving' }, code ? { code } : {}, ...Object.keys(mac).map(k => (mac[k] > 0 ? { [k]: r1(mac[k]) } : {})))); S.save(true);
      if (code) bcShare(D.myFoods[D.myFoods.length - 1], 'typed', st().bcShare !== false); }      // 1.60
    else if (keep && code) { const m0 = D.myFoods.find(x => fold(x.name) === fold(name)); if (m0 && !m0.code) { m0.code = code; S.save(true); } }      // 1.39: the barcode goes with it
    add = null; A.closeSheet(); toast(`${name} added · ${n0(kcal)} kcal${keep && code ? ' · the next scan finds it' : ''}`); redraw();
  };
  ACT.kcDel = () => {
    const id = (pk && pk.editId) || ownId; const i = D.food.findIndex(x => x.id === id); if (i < 0) return;
    const f = D.food.splice(i, 1)[0]; pk = null; ownId = null; S.save(true); A.closeSheet(); redraw();
    undoToast(f.name + ' removed', () => { D.food.push(f); S.save(true); redraw(); });
    if (f.pic) setTimeout(() => { if (!D.food.some(x => x.pic === f.pic)) S.deletePhoto(f.pic); }, 8000);
  };

  // ---------------------------------------------------------------- My foods: a new one
  function newFoodSheet(m) {
    m = m || {};
    const fld = (id, label, val, unit, ph) => `<div class="grow">${A.fl({ id, label, kind: 'num', value: val > 0 ? val : '', suffix: unit || 'g', ph })}</div>`;
    A.openSheet(`<h2>${m.id ? 'Change my food' : 'New food'}</h2>
      ${A.fl({ id: 'mfName', label: 'Name', kind: 'area', inCls: 'grow-box', ph: "e.g. Mom's rajma", value: m.name || '', attrs: 'rows="1" maxlength="600" enterkeyhint="done"' })}
      <div class="row fl-row"><div class="grow">${A.fl({ id: 'mfPer', label: 'One serving is', value: m.per || '1 serving', ph: '1 katori, 1 bar, 1 cup…', attrs: 'maxlength="40"' })}</div>${fld('mfG', 'It weighs', m.g, 'g', 'Optional')}</div>
      <p class="xs muted mt8">What one serving holds:</p>
      <div class="row fl-row">${fld('mfKcal', 'Calories', m.kcal, 'kcal')}${fld('mfP', 'Protein', m.p)}</div>
      <div class="row fl-row">${fld('mfC', 'Carbs', m.c)}${fld('mfF', 'Fat', m.f)}${fld('mfFib', 'Fibre', m.fib)}</div>
      <div class="row mt16">${m.id ? `<button class="btn danger" data-act="kcMyDel" data-id="${esc(m.id)}">Delete</button>` : `<button class="btn" data-act="kcOwnBack">Back</button>`}<button class="btn primary grow" data-act="kcNewFoodSave" data-id="${esc(m.id || '')}">Save</button></div>`);
  }
  ACT.kcNewFood = () => newFoodSheet(null);
  ACT.kcNewFoodSave = el => {
    const v = id => num(($('#' + id) || {}).value), name = (($('#mfName') || {}).value || '').replace(/\s+/g, ' ').trim();
    const bad = [];
    if (!name) bad.push(['mfName', 'Give it a name first.']);
    if (!(v('mfKcal') > 0)) bad.push(['mfKcal', 'Type its calories.']);
    if (bad.length) { A.fieldErrs(bad); return; }
    const m = { name: name.slice(0, 600), per: ((($('#mfPer') || {}).value || '').trim() || '1 serving').slice(0, 40), kcal: Math.round(v('mfKcal')) };
    for (const [k, id] of [['g', 'mfG'], ['p', 'mfP'], ['c', 'mfC'], ['f', 'mfF'], ['fib', 'mfFib']]) if (v(id) > 0) m[k] = r1(v(id));
    const old = el.dataset.id ? D.myFoods.find(x => String(x.id) === el.dataset.id) : null;
    if (old) { for (const k of ['g', 'p', 'c', 'f', 'fib']) delete old[k]; Object.assign(old, m); } else D.myFoods.push(Object.assign({ id: S.uid() }, m));
    S.save(true); toast(old ? 'Saved' : `${m.name} is in My foods`);
    if (add) { add.tab = 'my'; add.q = ''; addSheet(); } else A.closeSheet();
  };
  ACT.kcMyDel = el => {
    const i = D.myFoods.findIndex(x => String(x.id) === el.dataset.id); if (i < 0) return;
    const m = D.myFoods.splice(i, 1)[0]; S.save(true); undoToast(m.name + ' deleted from My foods', () => { D.myFoods.push(m); S.save(true); });
    if (add) addSheet(); else A.closeSheet();
  };

  // =====================================================================================================
  // My recipes: ingredients from the list, divided into servings
  // =====================================================================================================
  let recipe = null;       // the recipe being made or changed: { id?, name, serves, cooked, items: [entry-like] }
  function recipeTotal(r) { return totals(r.items || []); }
  function recipeSheet() {
    const r = recipe, tot = recipeTotal(r), n = Math.max(1, num(r.serves) || 1);
    A.openSheet(`<h2>${r.id ? 'Change recipe' : 'New recipe'}</h2>
      ${r.ai ? `<p class="xs muted" id="rcAi">Read by the AI: what goes in and how much${r.guess ? '. It guessed the number of servings, so check it' : ''}. Every number below is from GymDay's own food list for that weight. Remove what is wrong and add the right food.${r.note ? ' ' + esc(r.note) : ''}</p>` : ''}
      ${A.fl({ id: 'rcName', label: 'Name', kind: 'area', inCls: 'grow-box', ph: 'e.g. Chicken curry, my way', value: r.name || '', attrs: 'rows="1" maxlength="600" enterkeyhint="done"' })}
      <div class="row fl-row"><div class="grow">${A.fl({ id: 'rcServes', label: 'Servings', kind: 'num', value: r.serves || 1, ph: 'How many it makes' })}</div>
        <div class="grow">${A.fl({ id: 'rcCooked', label: 'Cooked weight', kind: 'num', value: r.cooked > 0 ? r.cooked : '', suffix: 'g', ph: 'Optional' })}</div></div>
      <p class="xs dim mt4" id="rcCookedWhy">The cooked weight is optional: weigh the whole pot once it is cooked, and you can log it by weight too (a 300 g bowl of it), not only by servings.</p>
      <div class="kc-sec">Ingredients</div><div class="fl-group" id="rcIng" role="group" aria-label="Ingredients"><div id="rcItems">${r.items.length ? r.items.map((e, i) => `<div class="list-item"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(e.name)}</div><div class="xs muted">${esc(e.per || '')}${e.as && fold(e.as) !== fold(e.name) ? ` · for “${esc(e.as)}”` : ''}${e.miss ? ' · <span class="accent">not in the food list: remove it and add the right food</span>' : e.chk ? ' · <span class="accent">check</span>' : ''}</div></div><div class="small" style="font-weight:700">${n0(e.kcal)}</div><button class="ib x" data-act="kcRecipeDelItem" data-i="${i}" aria-label="Remove ${esc(e.name)}">✕</button></div>`).join('') : `<p class="small muted">No ingredients yet.</p>`}</div>
      <button class="btn block mt8" data-act="kcRecipeAddItem">+ Add an ingredient</button></div>
      <p class="small mt12">Whole recipe: <b>${n0(tot.kcal)}</b> kcal · P ${g1(tot.p)} · C ${g1(tot.c)} · F ${g1(tot.f)} g<br><span class="muted">One serving: <b>${n0(tot.kcal / n)}</b> kcal · ${g1(tot.p / n)} g protein</span></p>
      <div class="row mt16">${r.id ? `<button class="btn danger" data-act="kcRecipeDel">Delete</button>` : `<button class="btn" data-act="kcRecipeCancel">Cancel</button>`}<button class="btn primary grow" data-act="kcRecipeSave">Save recipe</button></div>`,
      s => s.querySelector('.panel').addEventListener('input', e => {
        const t = e.target; if (!recipe) return;
        if (t.id === 'rcName') recipe.name = t.value.replace(/\s+/g, ' '); else if (t.id === 'rcServes') recipe.serves = num(t.value); else if (t.id === 'rcCooked') recipe.cooked = num(t.value);
      }));
  }
  ACT.kcRecipeNew = () => { recipe = { name: '', serves: 1, cooked: 0, items: [], meal: add ? add.meal : mealNow() }; add = null; recipeSheet(); };
  ACT.kcRecipeAddItem = () => { if (!recipe) return; add = { meal: recipe.meal || mealNow(), q: '', tab: 'recent', cu: -1, online: [], recipe }; addSheet(); };
  ACT.kcRecipeBack = () => { add = null; if (recipe) recipeSheet(); };
  ACT.kcRecipeDelItem = el => { if (!recipe) return; recipe.items.splice(+el.dataset.i, 1); recipeSheet(); };
  ACT.kcRecipeCancel = () => { recipe = null; A.closeSheet(); };
  ACT.kcRecipeSave = () => {
    if (!recipe) return; const name = String(recipe.name || '').trim();
    const bad = [];
    if (!name) bad.push(['rcName', 'Give the recipe a name.']);
    if (!(num(recipe.serves) > 0) || num(recipe.serves) > 100) bad.push(['rcServes', 'How many servings does it make? From 1 to 100.']);
    if (!recipe.items.some(e => !e.miss)) bad.push(['rcIng', 'Add at least one ingredient.']);
    if (bad.length) { A.fieldErrs(bad); return; }
    const r = { id: recipe.id || S.uid(), name: name.slice(0, 600), serves: Math.round(num(recipe.serves) * 100) / 100, items: recipe.items.filter(e => !e.miss).map(e => { const o = Object.assign({}, e); delete o.id; delete o.t; delete o.meal; delete o.pic; delete o.u; delete o.chk; delete o.as; return o; }) };
    if (recipe.cooked > 0) r.cooked = Math.round(recipe.cooked);
    const i = D.recipes.findIndex(x => x.id === r.id); if (i >= 0) D.recipes[i] = r; else D.recipes.push(r);
    S.save(true); const meal = recipe.meal; recipe = null; toast(`${r.name} saved in My recipes`);
    add = { meal: meal || mealNow(), q: '', tab: 'rec', cu: -1, online: [] }; addSheet();
  };
  ACT.kcRecipeDel = () => {
    if (!recipe || !recipe.id) return; const i = D.recipes.findIndex(x => x.id === recipe.id); if (i < 0) return;
    const r = D.recipes.splice(i, 1)[0]; S.save(true); recipe = null; A.closeSheet(); undoToast(r.name + ' deleted', () => { D.recipes.push(r); S.save(true); });
  };
  ACT.kcRecipeEdit = el => { const r = D.recipes.find(x => x.id === el.dataset.id); if (!r) return; recipe = JSON.parse(JSON.stringify(r)); recipeSheet(); };

  // ---------------------------------------------------------------- v1.25: a recipe read from photos or from pasted text
  // The AI only says what goes in and how much (grams). Every number is the food list's own for that weight, as with a photo of
  // a meal. A food the list isn't sure of is marked "check"; one it doesn't have counts nothing until the right food is added.
  let rread = null;
  function ingredient(name, grams) {
    const lf = lineFood(name, grams), f = lf ? foodById(lf.fid) : null;
    if (!f) return { name: String(name).slice(0, 60), kcal: 0, per: `${n0(grams)} g`, g: Math.round(grams), chk: 1, miss: 1 };
    const e = entryOf(f, lf.g, Math.max(0, f.units.findIndex(u => u.gram)), null, Date.now());
    delete e.t; delete e.meal; delete e.id;
    if (!lf.sure) e.chk = 1;
    e.as = String(name).slice(0, 60);                 // what the recipe called it
    return e;
  }
  async function recipeFrom(o) {
    const meal = add ? add.meal : ((recipe && recipe.meal) || mealNow()), mine = rread = {};
    A.openSheet(`<h2>Reading the recipe</h2>${A.aiWait(o.url ? 'Opening the link and reading the recipe… up to a minute.' : o.text ? 'Reading what you pasted… about 10 seconds.' : 'Reading the photo… about 10 seconds.')}`);
    let r = null, err = '';
    try {
      if (window.__recipeAi) r = await window.__recipeAi(o);                                                           // tests
      else {
        const Cl = window.Cloud;
        if (!Cl || !Cl.configured || !Cl.recipeRead) err = "Reading recipes needs the account's server. Add the ingredients by hand for now.";
        else if (!Cl.signedIn()) err = 'Sign in (Settings → Account) to have recipes read. For now, add the ingredients by hand.';
        else r = await Cl.recipeRead(o);
      }
      if (!DB) await loadDb();
    } catch (e) { err = (e && e.status === 404) ? "Reading recipes isn't switched on for this account's server yet." : ((e && e.message) || "The recipe couldn't be read just now. Try again."); }
    if (rread !== mine) return; rread = null;
    const rc = r && r.recipe;
    if (!rc || !(rc.items || []).length) {
      A.openSheet(`<h2>Recipe not read</h2><p class="small mt12">${esc(err || (o.url ? "No recipe could be read from that link. Copy the recipe's text from the page and paste it instead." : 'No recipe could be read from that. Try a clearer photo, or paste the recipe as text.'))}</p>
        <div class="row mt16">${o.url ? `<button class="btn grow" data-act="kcRecipePaste">Paste the text</button>` : `<button class="btn grow" data-act="kcRecipeNew">Add it by hand</button>`}<button class="btn primary grow" data-act="closeSheet">Close</button></div>`);
      return;
    }
    recipe = { name: String(rc.name || '').slice(0, 80), serves: num(rc.serves) > 0 ? num(rc.serves) : 1, cooked: 0, items: rc.items.slice(0, 40).map(x => ingredient(x.name, num(x.grams))), meal, ai: 1, guess: !!rc.serves_guess, note: String(r.note || '').slice(0, 200) };
    if (o.url) recipe.link = String(o.url).slice(0, 500);            // v1.28: where it came from
    add = null; recipeSheet();
  }
  ACT.kcRecipeShot = async el => { const cam = !!(el && el.dataset && el.dataset.cam), pics = await pickPhotos({ max: cam ? 1 : 4, camera: cam, side: 1600 }); if (!pics || !pics.length) return; recipeFrom({ images: pics.map(p => p.big) }); };
  ACT.kcRecipePaste = () => {
    A.openSheet(`<h2>Paste a recipe</h2><p class="small muted">The ingredients with their amounts, and how many it serves if it says. The steps can stay in; they are ignored.</p>
      <div class="mt8">${A.fl({ id: 'rcPaste', label: 'The recipe', kind: 'area', ph: 'Paneer butter masala (serves 4)\n250 g paneer\n2 tbsp butter\n400 g tomatoes\n…', attrs: 'rows="10" maxlength="6000"', cls: 'fl-tall mb0' })}</div>
      <div class="row mt16"><button class="btn" data-act="kcRecipeTab">Back</button><button class="btn primary grow" data-act="kcRecipeRead">Read it</button></div>`);
  };
  ACT.kcRecipeTab = () => { add = add || { meal: mealNow(), q: '', tab: 'rec', cu: -1, online: [] }; add.tab = 'rec'; addSheet(); };
  ACT.kcRecipeRead = () => {
    const t = String(($('#rcPaste') || {}).value || '').trim(), u = linkIn(t);
    if (u && t.length < u.length + 40) { recipeFrom({ url: u }); return; }        // v1.28: just a link (and maybe a few words) is opened
    if (t.length < 20) { A.fieldErr('rcPaste', 'Paste the whole recipe first.'); return; } recipeFrom({ text: t });
  };
  // v1.28: a recipe from a link: a recipe site, a YouTube video (its description), a post. Some sites (Instagram) don't open for the server.
  const linkIn = t => { const m = String(t || '').match(/https?:\/\/[^\s"<>]{4,500}/i); return m ? m[0].replace(/[).,;!?'"]+$/, '') : ''; };
  ACT.kcRecipeLink = () => {
    A.openSheet(`<h2>Recipe from a link</h2><p class="small muted">Paste the link of a recipe page or a YouTube cooking video. The AI opens it and reads the ingredients; GymDay counts them from its own food list.</p>
      <div class="mt8">${A.fl({ id: 'rcLink', label: 'Link to the recipe', type: 'url', ph: 'https://…', attrs: 'inputmode="url" autocomplete="off" enterkeyhint="go"' })}</div>
      <p class="xs dim mt8">Instagram and some other sites don't open for apps. If a link doesn't work, copy the recipe's text and use Paste one.</p>
      <div class="row mt16"><button class="btn" data-act="kcRecipeTab">Back</button><button class="btn primary grow" data-act="kcRecipeLinkGo">Read it</button></div>`,
      sh => { const i = sh.querySelector('#rcLink'); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.kcRecipeLinkGo(); }); });
  };
  ACT.kcRecipeLinkGo = () => { const u = linkIn(($('#rcLink') || {}).value); if (!u) { A.fieldErr('rcLink', 'Paste the whole link, starting with https://.'); return; } recipeFrom({ url: u }); };

  // ---------------------------------------------------------------- v1.25: protein per meal
  // The last 14 days with food logged (not today, which isn't over): what each meal brought on the days it was eaten, against its
  // share of the day's protein target (the shares "What should I eat now?" uses). A main meal under 70% of its share, eaten on 3
  // or more of those days, is light. The fixes are the person's own foods of the last 60 days with the most protein for their calories.
  function proteinMeals(now) {
    const t0 = dayStartOf(now || Date.now()), tg = targets(t0), per = {};
    MEALS.forEach(m => { per[m[0]] = { days: 0, p: 0 }; });
    let days = 0, sum = 0;
    for (let i = 1; i <= 28 && days < 14; i++) {
      const dt = new Date(t0); dt.setDate(dt.getDate() - i);
      const d = C.dayOf(dt.getTime()); if (!d || !d.food || !d.food.length) continue;
      days++; sum += d.protein || 0;
      const seen = {};
      for (const e of d.food) { const m = mealOf(e); if (per[m]) { per[m].p += num(e.p); seen[m] = 1; } }
      Object.keys(seen).forEach(m => { per[m].days++; });
    }
    if (!tg || !(tg.p > 0)) return { days, none: 'target' };
    if (days < 3) return { days, none: 'days' };
    const rows = MEALS.map(([m]) => { const x = per[m], avg = x.days ? x.p / x.days : 0, aim = tg.p * SHARE[m], main = SHARE[m] >= 0.2; return { m, days: x.days, avg, aim, main, light: main && x.days >= 3 && avg < 0.7 * aim }; });
    return { days, tg, avgDay: sum / days, rows };
  }
  // something to add to the meal, not a second meal: at most 350 kcal, a good share of it protein; what fills more of the gap
  // and is richer in protein comes first, with a little extra for foods already eaten at that meal
  function proteinFix(m, gap) {
    gap = Math.max(5, gap || 0);
    return history(60).filter(h => h.e.src !== 'left' && !h.e.sp && h.e.kcal > 0 && h.e.kcal <= 350 && num(h.e.p) >= 4 && num(h.e.p) * 4 / h.e.kcal >= 0.18 && !(h.e.items && h.e.items.length > 1))
      .map(h => ({ e: h.e, sc: 0.6 * Math.min(1, num(h.e.p) / gap) + 0.3 * Math.min(1, num(h.e.p) * 4 / h.e.kcal / 0.6) + (mealOf(h.e) === m ? 0.1 : 0) }))
      .sort((a, b) => b.sc - a.sc).slice(0, 3).map(x => x.e);
  }
  // ---------------------------------------------------------------- v1.27: Fuel for today's workout (Trainer mode only)
  // What to eat before and after today's workout, timed to when the person usually trains (the middle start time of their last
  // 10 workouts; at least 3 are needed). Following the ISSN position stand on nutrient timing (2017): a meal with carbohydrate
  // and some protein in the hours before, something small and easy (mostly carbohydrate) in the last hour, and 20–40 g of
  // protein afterwards (about 0.3 g for each kg of body weight). The foods come from the person's own log of the last 60 days,
  // at the amount they last had; nothing is added without a tap.
  const fuelOn = () => !!D.settings.trainer;
  function usualStart() {
    const ss = D.sessions.slice().sort((a, b) => b.start - a.start).slice(0, 10).map(x => { const d = new Date(x.start); return d.getHours() * 60 + d.getMinutes(); });
    if (ss.length < 3) return null; ss.sort((a, b) => a - b); return ss[Math.floor((ss.length - 1) / 2)];
  }
  const hm = m => A.clockOf(Math.floor(m / 60), m % 60, 12);          // 1.42: the phone's way (12 or 24 hours)
  function fuelState(now) {
    now = now || Date.now();
    if (!fuelOn() || D.active) return null;
    const t0 = dayStartOf(now), mins = Math.round((now - t0) / 60000), today = D.sessions.filter(x => x.start >= t0 && x.start < t0 + DAY);
    const kg = (() => { const b = (D.body || []).filter(x => x.kg > 0).sort((x, y) => y.t - x.t)[0]; return b ? (st().unit === 'lb' && window.__v1651 !== false ? b.kg / 2.20462262 : b.kg) : 0; })();          // 1.65.1: kg (the log is in the unit set)
    const pGoal = kg > 0 ? Math.max(15, Math.min(40, Math.round(kg * 0.3))) : 20;
    if (today.length) {
      const end = Math.max(...today.map(x => x.end || x.start));
      return now - end <= 3 * 3600000 ? { k: 'after', ago: Math.max(0, Math.round((now - end) / 60000)), pGoal, kg } : null;
    }
    const sched = !!D.settings.schedule, wk = D.settings.week || {};
    if (sched && !(wk[new Date(now).getDay()] && S.getDay(wk[new Date(now).getDay()]))) return null;      // a rest day in the weekly plan
    if (!sched && window.Plan171) { const r7 = window.Plan171.round(now); if (r7 && !r7.today) return null; }          // 1.71: a rest day in the trainer's plan
    if (!sched && D.sessions.filter(x => x.start >= now - 14 * DAY).length < 2) return null;
    const u = usualStart(); if (u == null) return null;
    const until = u - mins;
    if (until > 240 || until < -30) return null;
    return { k: until > 60 ? 'meal' : 'snack', at: u, until, pGoal, kg };
  }
  let fuelList = [];
  function fuelFoods(st) {
    const share = (e, k, f) => num(e[k]) * f / Math.max(1, e.kcal);
    const h = history(60).map(x => x.e).filter(e => e.src !== 'left' && !e.sp && e.kcal > 0 && !(e.items && e.items.length > 1));
    let list;
    if (st.k === 'meal') list = h.filter(e => e.kcal >= 250 && e.kcal <= 700 && share(e, 'c', 4) >= 0.45 && share(e, 'f', 9) <= 0.3).sort((a, b) => Math.abs(a.kcal - 450) - Math.abs(b.kcal - 450));
    else if (st.k === 'snack') list = h.filter(e => e.kcal >= 60 && e.kcal <= 250 && share(e, 'c', 4) >= 0.55 && share(e, 'f', 9) <= 0.25 && num(e.fib) <= 4).sort((a, b) => share(b, 'c', 4) - share(a, 'c', 4) || a.kcal - b.kcal);
    else list = h.filter(e => num(e.p) >= st.pGoal * 0.6 && e.kcal <= 650).sort((a, b) => Math.abs(num(a.p) - st.pGoal) - Math.abs(num(b.p) - st.pGoal) || num(b.p) * 4 / b.kcal - num(a.p) * 4 / a.kcal);
    return list.slice(0, 2);
  }
  function fuelHtml(st, inSheet) {
    const C0 = window.Calories, cal = !!(C0 && C0.on && C0.on());
    const say = st.k === 'after' ? `<b>After your workout${st.ago > 5 ? ` (${st.ago < 60 ? st.ago + ' min' : Math.round(st.ago / 60) + ' h'} ago)` : ''}:</b> about ${st.pGoal} g of protein${st.kg ? ` (0.3 g for each of your ${Math.round(st.kg)} kg)` : ''}, with some carbs, within the next couple of hours.`
      : st.k === 'meal' ? `<b>Before your workout</b> <span class="muted">(you usually start at ${hm(st.at)}, in about ${st.until >= 90 ? Math.round(st.until / 60) + ' h' : st.until + ' min'})</span>: a normal meal with carbs and some protein, not too heavy on fat or fibre.`
      : `<b>${st.until > 0 ? `Your workout is in about ${st.until} min` : 'Workout time'}</b> <span class="muted">(you usually start at ${hm(st.at)})</span>: if you are hungry, something small and easy, mostly carbs, like a banana or toast.`;
    const foods = cal ? fuelFoods(st) : [];
    fuelList = foods;
    return `<div class="small${inSheet ? '' : ' mt4'}">${say}</div>${foods.length ? `<div class="fu-list mt8">${foods.map((e, i) => `<div class="list-item"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(e.name)}</div><div class="xs muted">${n0(e.kcal)} kcal${num(e.p) ? ` · ${g1(num(e.p))} g protein` : ''}${num(e.c) ? ` · ${g1(num(e.c))} g carbs` : ''}</div></div><button class="btn sm" data-act="fuelAdd" data-i="${i}">+ Add</button></div>`).join('')}</div>` : cal ? `<p class="xs muted mt8">Nothing in your last 60 days fits this well yet.</p>` : ''}`;
  }
  function fuelCard() {
    const st = fuelState(); if (!st) return '';
    return `<div class="card" id="fuelCard"><div class="k2">⚡ Fuel for today’s workout</div>${fuelHtml(st)}<p class="xs dim mt8">Trainer mode · timed to when you usually train · ideas, not rules.</p></div>`;
  }
  ACT.fuelAdd = el => {
    const e = fuelList[+el.dataset.i]; if (!e) return;
    const o = copyOf(e, dayStartOf(Date.now()), mealAt(Date.now())); delete o.ok; D.food.push(o); S.save(true); redraw();
    undoToast(`${o.name} added to ${mealOn(o.meal, o.t)} · ${n0(o.kcal)} kcal`, () => { D.food = D.food.filter(y => y.id !== o.id); S.save(true); redraw(); });
  };
  if (window.Insights && window.Insights.homeCards) { const fh0 = window.Insights.homeCards; window.Insights.homeCards = () => fh0() + fuelCard(); }
  let pmList = [];
  function proteinSheet() {
    const r = proteinMeals(); pmList = [];
    let h = `<h2>Protein per meal</h2>`;
    if (r.none === 'target') h += `<p class="muted">Set your daily target first (the card at the top of the Food tab), so GymDay knows how much protein a day you are aiming for.</p>`;
    else if (r.none) h += `<p class="muted">Log your food on ${3 - r.days} more day${3 - r.days === 1 ? '' : 's'} and this shows which of your meals are light on protein.</p>`;
    else {
      const light = r.rows.filter(x => x.light), names = light.map(x => MEAL_NAME[x.m]).join(' and ');
      h += `<p class="small">${light.length ? `<b>${names}</b> ${light.length > 1 ? 'are' : 'is'} light on protein.` : 'None of your main meals is light on protein.'} <span class="muted">Your last ${r.days} logged days: ${n0(r.avgDay)} g a day, against a target of ${n0(r.tg.p)} g.</span></p><div class="card mt12">`;
      for (const x of r.rows) {
        if (!x.days && !x.main) continue;
        h += `<div class="pm-row ${x.light ? 'low' : ''}"><div class="row"><span class="grow small" style="font-weight:600">${MEAL_NAME[x.m]}</span><span class="small"><b>${g1(x.avg)}</b> of ${n0(x.aim)} g</span></div>
          <div class="bar mt4" role="img" aria-label="${n0(x.avg)} of ${n0(x.aim)} grams"><div style="width:${Math.min(100, x.aim ? x.avg / x.aim * 100 : 0).toFixed(0)}%"></div></div>
          <div class="xs muted mt4">${x.days ? `logged on ${x.days} of ${r.days} days` : 'not logged on these days'}${x.light ? ' · <b>light</b>' : ''}</div>`;
        if (x.light) {
          const fx = proteinFix(x.m, x.aim - x.avg);
          if (fx.length) h += `<div class="xs mt8">From what you eat, any one of these would lift it:</div>` + fx.map(e => { pmList.push({ e, m: x.m }); return `<div class="list-item tap" data-act="kcPmAdd" data-i="${pmList.length - 1}"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(e.name)}</div><div class="xs muted ellipsis">${esc(e.per && !/^same as/.test(e.per) ? e.per + ' · ' : '')}${n0(e.kcal)} kcal</div></div><span class="small green" style="font-weight:700">+${g1(num(e.p))} g</span><span class="accent small" style="font-weight:700">Add</span></div>`; }).join('');
          else h += `<div class="xs muted mt8">Nothing you logged lately is rich in protein. Eggs, curd, paneer, dal, milk, chicken or fish would lift it.</div>`;
        }
        h += `</div>`;
      }
      h += `</div><p class="xs dim mt12">Each meal's aim is its usual share of your day's protein target: about a quarter at breakfast and at dinner, a third at lunch, the rest in snacks. Spreading protein over the day helps your muscles use it; the day's total still matters most. Add puts the food in today's meal.</p>`;
    }
    A.openSheet(h + `<button class="btn primary block mt16" data-act="closeSheet">Done</button>`);
  }
  ACT.kcProteinMeals = () => { if (C.toToday) C.toToday(); if (A.top().name !== 'calories') A.setRoot('calories'); proteinSheet(); };
  ACT.kcPmAdd = el => {
    const x = pmList[+el.dataset.i]; if (!x) return;
    const o = copyOf(x.e, dayStartOf(Date.now()), x.m); delete o.ok; D.food.push(o); S.save(true); redraw();
    A.closeSheet(); undoToast(`${o.name} added to ${mealOn(o.meal, o.t)} · ${n0(o.kcal)} kcal`, () => { D.food = D.food.filter(y => y.id !== o.id); S.save(true); redraw(); });
  };

  // ---------------------------------------------------------------- v1.25: What can I make? (a photo of the fridge or a shelf)
  // The AI says what it can see and a few dishes as foods with grams. GymDay counts each dish from its own food list and says
  // whether it fits what is left of today; picking one opens it as lines to check and add, like a typed meal.
  const DIET_WORDS = { veg: 'vegetarian, no eggs', egg: 'vegetarian who eats eggs', nonveg: 'eats meat, fish and eggs' };
  let fridge = null;
  function dishNums(d) {
    let kcal = 0, p = 0, miss = 0;
    for (const x of d.items) { const lf = lineFood(x.name, num(x.grams)); if (lf) { kcal += lf.v.kcal; p += lf.v.p; } else miss++; }
    return { kcal: Math.round(kcal), p: Math.round(p), miss };
  }
  function fridgeSheet() {
    const fr = fridge; if (!fr) return;
    let h = `<h2>What can I make?</h2>`;
    if (fr.busy) h += A.aiWait('Looking at what you have… about 15 seconds.');
    else if (fr.err) h += `<p class="small mt12">${esc(fr.err)}</p><button class="btn primary block mt12" data-act="kcFridgeStart">📷 Try another photo</button>`;
    else {
      const w = whatNow(), mn = MEAL_NAME[fr.meal].toLowerCase(), budget = w && w.budget > 0 ? w.budget : 0;
      if (fr.seen.length) h += `<p class="small mt8"><span class="muted">I can see:</span> ${esc(fr.seen.join(', '))}.</p>`;
      if (w && !w.none) h += `<p class="small mt8">Left today: <b>${n0(Math.max(0, w.leftK))} kcal</b>${w.leftP > 0 ? ` and <b>${n0(w.leftP)} g</b> of protein` : ''}${budget ? `. A sensible ${mn}: about ${n0(budget)} kcal.` : '.'}</p>`;
      h += fr.dishes.map((d, i) => {
        const fit = !budget ? '' : d.kcal <= budget * 1.3 ? `<span class="kc-badge b-label">fits ${mn}</span>` : `<span class="kc-badge b-est">more than ${mn}'s share</span>`;
        return `<div class="card mt12 kc-dish"><div class="row" style="gap:8px;align-items:baseline"><div class="small grow" style="font-weight:700">${esc(d.name)}</div>${fit}</div>
          <div class="small mt4"><b>${n0(d.kcal)}</b> kcal · <b>${n0(d.p)}</b> g protein${d.mins ? ` · about ${n0(d.mins)} min` : ''}</div>
          <div class="xs muted mt4">${esc(d.items.map(x => `${x.name} ${n0(x.grams)} g`).join(' · '))}${d.miss ? ` · ${d.miss} not in the food list` : ''}</div>
          ${d.uses.length ? `<div class="xs muted mt4">Uses your ${esc(d.uses.join(', '))}</div>` : ''}
          ${d.how.length ? `<details class="mt8"><summary class="xs accent">How to make it</summary><ol class="xs" style="margin:6px 0 0 18px;padding:0">${d.how.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>` : ''}
          <button class="btn sm primary mt8" data-act="kcFridgeUse" data-i="${i}">Add to ${esc(mn)}</button></div>`;
      }).join('');
      h += `<p class="xs dim mt12">The dishes are the AI's ideas from your photo. The calories and protein are GymDay's own, counted from its food list for one serving, so check the amounts when you add one.</p>
        ${fr.note ? `<p class="xs muted mt4">${esc(fr.note)}</p>` : ''}<button class="btn block mt12" data-act="kcFridgeStart">📷 Another photo</button>`;
    }
    A.openSheet(h + `<button class="btn block mt8" data-act="closeSheet">Close</button>`);
  }
  // the camera for what is in front of you, or up to three pictures already taken
  ACT.kcFridgeStart = () => {
    A.openSheet(`<h2>What can I make?</h2><p class="muted small">A photo of the inside of your fridge, a kitchen shelf or your shopping. GymDay suggests a few dishes from what it can see and counts each one.</p>
      <div class="kc-ways mt16"><button class="kc-way" data-act="kcFridge" data-cam="1"><span>📷</span>Take a photo</button><button class="kc-way" data-act="kcFridge"><span>🖼</span>From the gallery</button></div>
      <p class="xs dim mt12">Best photo: the door open, the light on, labels facing you. The picture is sent to the AI service set up for your account, only to be read.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button></div>`);
  };
  ACT.kcFridge = async el => {
    const cam = !!(el && el.dataset && el.dataset.cam);
    const pics = await pickPhotos({ max: cam ? 1 : 3, camera: cam, side: 1400 }); if (!pics || !pics.length) return;
    if (C.toToday) C.toToday();
    const mine = fridge = { busy: true, meal: mealAt(Date.now()), seen: [], dishes: [], note: '' }; fridgeSheet();
    let r = null, err = '';
    try {
      const ctx = [DIET_WORDS[D.settings.diet] || '', 'wants enough protein'].filter(Boolean).join('; ');
      if (window.__fridgeAi) r = await window.__fridgeAi(pics.map(p => p.big), ctx);                                   // tests
      else {
        const Cl = window.Cloud;
        if (!Cl || !Cl.configured || !Cl.fridgeRead) err = "This needs the account's server.";
        else if (!Cl.signedIn()) err = 'Sign in (Settings → Account) to use What can I make?';
        else r = await Cl.fridgeRead(pics.map(p => p.big), ctx);
      }
      if (!DB) await loadDb();
    } catch (e) { err = (e && e.status === 404) ? "This isn't switched on for this account's server yet." : ((e && e.message) || "The photo couldn't be read just now. Try again."); }
    if (fridge !== mine) return;
    mine.busy = false;
    if (!r || !(r.dishes || []).length) { mine.err = err || 'No food could be made out in that photo. Try a closer photo with the light on.'; fridgeSheet(); return; }
    const budget = (whatNow() || {}).budget || 0;
    mine.seen = (r.seen || []).slice(0, 30); mine.note = String(r.note || '').slice(0, 200);
    mine.dishes = r.dishes.slice(0, 6).map(d => Object.assign({ name: String(d.name || 'Dish').slice(0, 60), uses: (d.uses || []).slice(0, 8), how: (d.how || []).slice(0, 5), mins: num(d.mins), items: (d.items || []).filter(x => x && x.name && num(x.grams) > 0).slice(0, 8) }))
      .filter(d => d.items.length).map(d => Object.assign(d, dishNums(d)));
    // the ones that fit this meal first, then the most protein
    mine.dishes.sort((a, b) => ((budget && a.kcal <= budget * 1.3 ? 0 : 1) - (budget && b.kcal <= budget * 1.3 ? 0 : 1)) || (b.p - a.p));
    if (!mine.dishes.length) mine.err = 'No dish could be worked out from that photo. Try another one.';
    fridgeSheet();
  };
  ACT.kcFridgeUse = el => {
    const fr = fridge, d = fr && fr.dishes[+el.dataset.i]; if (!d || !C.linesSheet) return;
    C.linesSheet({ items: d.items.map(x => ({ name: `${x.name}, ${Math.round(num(x.grams))} g` })), meal: fr.meal, title: d.name, note: 'From What can I make? Check the amounts against what you really serve yourself.' });
  };

  // =====================================================================================================
  // A meal again: repeat yesterday's, copy to today, save as a recipe, clear
  // =====================================================================================================
  const copyOf = (e, t0, meal) => { const o = Object.assign({}, e, { id: S.uid(), meal: meal || mealOf(e) }); o.t = stampMeal(o.meal, t0); delete o.u; delete o.pic; return o; };
  function mealList(t0, meal) { const d = C.dayOf(t0); return d.food.filter(e => mealOf(e) === meal); }
  const d0food = t0 => C.dayOf(t0).food.filter(e => e.src !== 'left');
  ACT.kcMealMenu = el => {
    const meal = el.dataset.meal, t0 = day0(), y = C.prevDay ? C.prevDay(t0) : t0 - DAY, mine = mealList(t0, meal), ys = mealList(y, meal), nm = MEAL_NAME[meal];
    const b = (act, label, sub) => `<div class="list-item tap" data-act="${act}" data-meal="${meal}"><div class="grow"><div class="small" style="font-weight:600">${label}</div>${sub ? `<div class="xs muted">${sub}</div>` : ''}</div><div class="accent">›</div></div>`;
    A.openSheet(`<h2>${nm}</h2>
      ${mine.some(e => e.src !== 'left') && window.__left178 !== false ? b('lvOpen', mine.some(e => e.src === 'left') ? 'Change the leftovers' : 'Leftovers', 'take a photo of what you left, or type its weight') : ''}
      ${window.Own180 && mine.some(e => e.src !== 'left') ? b('owMeal', 'Change the calories', `${n0(mine.reduce((a, e) => a + num(e.kcal), 0))} kcal: type what the whole meal had`) : ''}
      ${ys.length ? b('kcMealRepeat', `Repeat ${isToday(t0) ? "yesterday's" : 'the day before’s'} ${nm.toLowerCase()}`, ys.map(e => esc(e.name)).join(', ').slice(0, 120) + ` · ${n0(ys.reduce((a, e) => a + e.kcal, 0))} kcal`) : ''}
      ${window.ClubFood ? window.ClubFood.menuRow(meal, mine.filter(e => e.src !== 'left').length) : ''}
      ${mine.length && !isToday(t0) ? b('kcMealToday', 'Copy this meal to today', `as today's ${nm.toLowerCase()}`) : ''}
      ${mine.some(e => e.src !== 'left') ? b('kcMealDays', 'Copy to other days', 'the same meal on several days, a week either side') : ''}
      ${d0food(t0).length >= 2 ? b('kcSelStart', 'Select foods', 'tick several, then move, copy or delete them together') : ''}
      ${mine.some(e => e.src !== 'left') && window.__left178 === false ? b('lvOpen', mine.some(e => e.src === 'left') ? 'Change the leftovers' : 'Leftovers', 'a photo of what is left on the plate, or its weight from your scale') : ''}
      ${mine.filter(e => e.src !== 'left').length >= 2 ? b('kcMealRecipe', 'Save this meal as a recipe', 'then it is one tap next time') : ''}
      ${mine.length ? b('kcMealClear', `Clear ${nm.toLowerCase()}`, `${mine.length} item${mine.length === 1 ? '' : 's'}`) : ''}
      ${!ys.length && !mine.length ? `<p class="small muted">Nothing here yet, and nothing in ${nm.toLowerCase()} the day before to repeat.</p>` : ''}
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Close</button><button class="btn primary grow" data-act="kcAdd" data-meal="${meal}">+ Add food</button></div>`);
  };
  ACT.kcMealRepeat = el => {
    const meal = el.dataset.meal, t0 = day0(), y = C.prevDay ? C.prevDay(t0) : t0 - DAY, ys = mealList(y, meal); if (!ys.length) return;
    const made = ys.filter(e => e.src !== 'left').map(e => log(copyOf(e, t0, meal))); A.closeSheet(); redraw();      // leftovers stay with the meal they were left from
    undoToast(`${MEAL_NAME[meal]} repeated · ${n0(made.reduce((a, e) => a + e.kcal, 0))} kcal`, () => { const ids = new Set(made.map(e => e.id)); D.food = D.food.filter(e => !ids.has(e.id)); S.save(true); redraw(); });
  };
  ACT.kcMealToday = el => {
    const meal = el.dataset.meal, mine = mealList(day0(), meal); if (!mine.length) return;
    const t = new Date(); t.setHours(0, 0, 0, 0); const made = mine.filter(e => e.src !== 'left').map(e => log(copyOf(e, t.getTime(), meal)));
    A.closeSheet(); toast(`Copied to today's ${MEAL_NAME[meal].toLowerCase()} · ${n0(made.reduce((a, e) => a + e.kcal, 0))} kcal`); redraw();
  };
  ACT.kcMealClear = el => {
    const meal = el.dataset.meal, mine = mealList(day0(), meal); if (!mine.length) return;
    const ids = new Set(mine.map(e => e.id)); D.food = D.food.filter(e => !ids.has(e.id)); S.save(true); A.closeSheet(); redraw();
    undoToast(`${MEAL_NAME[meal]} cleared`, () => { D.food.push(...mine); S.save(true); redraw(); });
  };
  ACT.kcMealRecipe = el => {
    const meal = el.dataset.meal, mine = mealList(day0(), meal); if (mine.length < 2) return;
    recipe = { name: MEAL_NAME[meal] + ' as usual', serves: 1, cooked: 0, meal, items: mine.filter(e => e.src !== 'left').map(e => { const o = Object.assign({}, e); delete o.id; delete o.t; delete o.meal; delete o.pic; delete o.u; return o; }) };
    recipeSheet();
  };
  ACT.kcCopyDay = () => {
    const t0 = day0(), y = C.prevDay ? C.prevDay(t0) : t0 - DAY, ys = C.dayOf(y).food; if (!ys.length) return;
    const made = ys.filter(e => e.src !== 'left').map(e => log(copyOf(e, t0))); redraw();
    undoToast(`Copied ${made.length} item${made.length === 1 ? '' : 's'} · ${n0(made.reduce((a, e) => a + e.kcal, 0))} kcal`, () => { const ids = new Set(made.map(e => e.id)); D.food = D.food.filter(e => !ids.has(e.id)); S.save(true); redraw(); });
  };

  // =====================================================================================================
  // Daily target sheet
  // =====================================================================================================
  const KP_OWN = { kpKcal: 'kcal', kpP: 'p', kpC: 'c', kpF: 'f', kpFib: 'fib' };
  ACT.kcPlan = () => {
    const pl = plan() || {}, goal = goalOf(pl), a = auto(goal), cur = targets() || a || {}, young = ageNow() > 0 && ageNow() < 18;
    const fld = (id, label, v) => `<div class="grow"><label class="lbl">${label}</label><input class="input kp" id="${id}" type="number" inputmode="numeric" value="${v > 0 ? Math.round(v) : ''}" placeholder="–"></div>`;
    A.openSheet(`<h2>Daily target</h2>
      <label class="lbl">My goal</label><div class="row" style="gap:8px;flex-wrap:wrap" id="kpGoal">${goalsNow().map(([k, nm]) => `<button class="chip ${goal === k ? 'on' : ''}" data-act="kcPlanGoal" data-v="${k}">${nm}</button>`).join('')}</div>
      <p class="xs muted mt8" id="kpNote">${a ? esc(a.note) + (a.guessKg ? ' Log your body weight for a closer number; 70 kg is assumed.' : '') : 'To work these out for you, add your height and age in About me. Or type your own numbers below.'}</p>
      ${young ? `<p class="xs mt8 kc-young">You're under 18 and still growing, so GymDay ${mayLose() ? 'keeps any cut small and never sets a low target' : 'doesn’t offer eating less: that is only for a weight above the healthy range for your age'}. Eating enough protein and energy matters more than the number on the scale.</p>` : ''}
      <div class="row mt12" style="gap:10px">${fld('kpKcal', 'Calories (kcal)', cur.kcal)}${fld('kpP', 'Protein (g)', cur.p)}</div>
      <div class="row mt8" style="gap:10px">${fld('kpC', 'Carbs (g)', cur.c)}${fld('kpF', 'Fat (g)', cur.f)}${fld('kpFib', 'Fibre (g)', cur.fib)}</div>
      <p class="xs dim mt8">${window.__v1651 === false ? (pl.auto === false ? 'These are your own numbers.' : 'Change any number to use your own; protein is about 1.6 g for each kg you weigh.') : pl.auto === false && !Array.isArray(pl.own) ? 'These are your own numbers.' : pl.auto === false ? 'The numbers you typed stay as they are; the others follow your weight.' : 'Change any number to use your own; the others keep following your weight. Protein is about 1.6 g for each kg you weigh.'}</p>${srcLine('kcal', 'macro')}
      <div class="row mt16">${a ? `<button class="btn" data-act="kcPlanAuto">Use GymDay's numbers</button>` : `<button class="btn" data-act="kcMe">About me</button>`}<button class="btn primary grow" data-act="kcPlanSave">Save</button></div>
      ${plan() || st().kcGoal > 0 ? `<button class="btn block mt8 subtle" data-act="kcPlanOff">No target</button>` : ''}`,
      s => { s.dataset.goal = goal; s.dataset.typed = pl.auto === false ? '1' : ''; s.dataset.own = pl.auto === false ? (Array.isArray(pl.own) ? pl.own : ['kcal', 'p', 'c', 'f', 'fib']).join(',') : ''; s.querySelector('.panel').addEventListener('input', e => { if (e.target.classList.contains('kp')) { s.dataset.typed = '1'; const k = KP_OWN[e.target.id], o = new Set(String(s.dataset.own || '').split(',').filter(Boolean)); if (k) o.add(k); s.dataset.own = [...o].join(','); } }); });
  };
  ACT.kcPlanGoal = el => {
    const s = $('#sheet'); s.dataset.goal = el.dataset.v; el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el));
    const a = auto(el.dataset.v); if (!a) return;
    s.dataset.typed = ''; s.dataset.own = ''; [['kpKcal', 'kcal'], ['kpP', 'p'], ['kpC', 'c'], ['kpF', 'f'], ['kpFib', 'fib']].forEach(([id, k]) => { const i = $('#' + id); if (i) i.value = a[k]; });
    const n = $('#kpNote'); if (n) n.textContent = a.note;
  };
  ACT.kcPlanAuto = () => { const s = $('#sheet'), el = s.querySelector(`[data-act="kcPlanGoal"][data-v="${s.dataset.goal}"]`); if (el) ACT.kcPlanGoal(el); };
  ACT.kcPlanSave = () => {
    const s = $('#sheet'), goal = s.dataset.goal || 'keep', v = id => Math.round(num(($('#' + id) || {}).value)), a = auto(goal);
    // 1.79: from what to what, when there was one before
    const K9 = window.Kcal179 && window.Kcal179.on() ? window.Kcal179 : null, b9 = K9 ? K9.look() : null, told9 = said => (K9 ? (b9.tg ? K9.say(b9, said) : (K9.told(), said)) : said);
    if (!s.dataset.typed && a) { const old = plan() || {}; st().kcPlan = Object.assign({ goal, auto: true }, old.auto && old.adj ? { adj: old.adj, adjAt: old.adjAt } : {}); st().kcGoal = 0; S.save(true); A.closeSheet(); toast(told9('Target set')); redraw(); return; }
    const t = { goal, auto: false, kcal: v('kpKcal'), p: v('kpP'), c: v('kpC'), f: v('kpF'), fib: v('kpFib') };
    if (window.__v1651 !== false) t.own = String(s.dataset.own || 'kcal,p,c,f,fib').split(',').filter(k => ['kcal', 'p', 'c', 'f', 'fib'].includes(k));          // 1.65.1: only these stay fixed
    // 1.79: the least a typed target can be is 1,200 kcal (the lowest daily amount the adult guideline gives; it was 800, which is only for diets under a doctor)
    const least = window.__kc179 === false ? 800 : 1200;
    if (!(t.kcal >= least && t.kcal <= 10000)) { toast(`A daily target is between ${n0(least)} and 10,000 kcal`); return; }
    const young = ageNow() > 0 && ageNow() < 18, up = upkeep();
    if (young && up && t.kcal < up - (mayLose() ? 300 : 100)) { toast(mayLose() ? `While you're still growing, keep it within 300 kcal of what you use (about ${n0(up)})` : `While you're still growing, eat what you use, about ${n0(up)} kcal, or more`); return; }          // (1.79: 100, for a rounded number)
    for (const k of ['p', 'c', 'f', 'fib']) if (t[k] < 0 || t[k] > 1500) { toast("A number doesn't look right"); return; }
    st().kcPlan = t; st().kcGoal = t.kcal; S.save(true); A.closeSheet(); toast(told9('Target saved')); redraw();
  };
  ACT.kcPlanOff = () => { delete st().kcPlan; st().kcGoal = 0; S.save(true); if (window.Kcal179) window.Kcal179.told(); A.closeSheet(); toast('No daily target'); redraw(); };

  // =====================================================================================================
  // Barcodes and Open Food Facts
  // =====================================================================================================
  const OFF = 'https://world.openfoodfacts.org';
  const V160 = () => window.__v160 !== false && window.__calm !== false;          // 1.60: shared labels, USDA, the web
  const FIELDS = 'code,product_name,product_name_en,generic_name,brands,serving_size,serving_quantity,quantity,nutriments';
  async function getJson(url, ms) {
    const ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(() => ctl && ctl.abort(), ms || 12000);
    try { const r = await fetch(url, { signal: ctl ? ctl.signal : undefined }); if (!r.ok) throw { status: r.status }; return await r.json(); }
    catch (e) { if (e && e.status === 404) return null; throw new Error("Couldn't reach Open Food Facts. Check the internet connection."); }
    finally { clearTimeout(tm); }
  }
  // 1.63: a packet's sugars, saturated fat and salt in 100 g, [sugar, sat fat, salt] in g, null where the label has none (a serving's
  // numbers are scaled by its weight; salt from sodium × 2.5 when only sodium is given); numbers over 100 g in 100 g are not believed
  function offHx(n, servG) {
    const f = x => { const v = x == null || x === '' ? NaN : parseFloat(String(x).replace(',', '.')); return isFinite(v) ? v : null; };
    const pick = (a, b) => { const v100 = f(n[a]), vs = f(n[b]), v = v100 != null ? v100 : vs != null && servG > 0 ? vs * 100 / servG : null; return v != null && v >= 0 && v <= 100 ? v : null; };
    const sug = pick('sugars_100g', 'sugars_serving'), sat = pick('saturated-fat_100g', 'saturated-fat_serving');
    let salt = pick('salt_100g', 'salt_serving'); if (salt == null) { const na = pick('sodium_100g', 'sodium_serving'); if (na != null && na * 2.5 <= 100) salt = na * 2.5; }
    return sug == null && sat == null && salt == null ? null : [sug == null ? null : r1(sug), sat == null ? null : r1(sat), salt == null ? null : Math.round(salt * 100) / 100];
  }
  function parseOff(p) {
    if (!p) return null; const n = p.nutriments || {}, kc = (a, b) => (n[a] != null ? num(n[a]) : n[b] != null ? num(n[b]) / 4.184 : null);
    const k100 = kc('energy-kcal_100g', 'energy_100g'), kS = kc('energy-kcal_serving', 'energy_serving');
    const per = suf => ({ kcal: suf === '_100g' ? k100 : kS, p: num(n['proteins' + suf]), c: num(n['carbohydrates' + suf]), f: num(n['fat' + suf]), fib: num(n['fiber' + suf]), cr: 0 });
    const one = v => (Array.isArray(v) ? v[0] || '' : v || '');                                // the newer search gives lists
    const name = String(one(p.product_name) || one(p.product_name_en) || one(p.generic_name) || '').trim(), brand = String(one(p.brands)).split(',')[0].trim();
    if (!name && !brand) return null;
    const named = brand && name && fold(name).includes(fold(brand)) ? name : [brand, name].filter(Boolean).join(' ');       // "Haldiram Aloo Bhujia", not "Haldiram Haldiram …"
    const out = { code: String(p.code || ''), name: named.slice(0, 80) || 'Product', brand, product: name, serv: String(p.serving_size || '').slice(0, 30), servG: num(p.serving_quantity),
      per100: k100 != null ? per('_100g') : null, perServ: kS != null ? per('_serving') : null, qty: String(p.quantity || '') };
    if (V163()) { const hx = offHx(n, num(p.serving_quantity)); if (hx) out.hx = hx; }
    if (window.__calm !== false) offCheck(out, n, per);
    return out;
  }
  // 1.44: Open Food Facts is filled in by people, so its numbers are checked before they are used
  const atw = o => 4 * o.p + 4 * o.c + 9 * o.f;                                                  // what protein, carbs and fat give
  const hasMac = o => !!o && (o.p > 0 || o.c > 0 || o.f > 0);
  // 1.79 (47): a dry food has little water in it, so its protein, carbs, fat and fibre come to 75 g or more in 100 g. Far less than that: the label was typed for one portion
  // ("Lay's chips, 100 kcal"). Of the 8,838 Indian packs in the list 184 were like that. With the portion's weight they are turned into 100 g; without it the person is told.
  const DRYF = /\b(biscuits?|cookies?|crackers?|rusks?|chips|crisps|namkeen|bhujia|sev|mixture|nachos|chakli|murukku|chivda|gathiya|khakhra|makhana|popcorn|chocolates?|toffees?|cand(?:y|ies)|chikki|noodles?|ramen|pasta|pazzta|macaroni|spaghetti|vermicelli|penne|atta|flour|maida|besan|rava|sooji|suji|oats|muesli|granola|corn ?flakes|almonds?|cashews?|walnuts?|pista(?:chio)?s?|peanuts?|whey|protein powder|snackbar|wafers?|papad|(?:turmeric|chilli|coriander) powder|peanutbutter|sugar|jaggery)\b/i;
  const WETF = /\b(milks?|shakes?|milkshake|lassi|juice|drinks?|beverage|smoothie|soda|water|ice ?creams?|gelato|kulfi|sundae|cones?|frozen|cakes?|breads?|buns?|sauce|soup|cooked|ready to eat|curry|gravy|paste|batter|dips?|shirataki|konjac|udon|fresh|spread|salad|kheer|halwa|pudding|yogh?urts?|curd|latte|coffee|tea|muffins?|brownies?|parathas?|rotis?|naan|pickles?|chutney|in oil|in brine|cup|rtd|ml|liquid|creamer|syrup|truffles?|mousse|cassata|dessert|sandwich|momos?|pizza|unsweetened|sugar ?free|zero sugar|no added sugar|less sugar|butter|cheese|dough|parotta|pav|gnocchi|kimchi|tempayy|tofu|paneer|dressing|smoodh|magnum|amul|baskin|kwality|havmor|arun|naturals|bites|coated|dates?|shrikhand|sticks?|bars?|ice|nic|minus ?30|get[- ]?a[- ]?way|dinshaws?|brooklyn|dumont|hocco|milky ?mist)\b/i;
  const OILF = /\b(ghee|(?:olive|mustard|sunflower|groundnut|coconut|sesame|gingelly|rice bran|soya?bean|pomace) oil)\b/i;
  const dryPart = (name, v) => { const n = String(name || '').replace(/peanut butter/gi, 'peanutbutter').replace(/(protein|energy|nutrition|granola|cereal|fruit|muesli|snack) (bars?|wafers?)/gi, 'snackbar'); if (!v || !(v.kcal >= 0)) return false; if (OILF.test(n) && !/\b(in|roasted|mayo\w*|sauce|dressing|biscuits?|cookies?|rice|dosa|upma|chips|capsules?|khakhra|lad+oo?s?|mysore|besan|masala|roast|jaggery|pongal|makhana|sweets?|atta|rava|halwa)\b/i.test(n)) return v.f < 60; const t = v.p + v.c + v.f; const all = t + (t + (v.fib || 0) <= 100 ? v.fib || 0 : 0); return DRYF.test(n) && !WETF.test(n) && v.kcal > 0 && v.kcal < 400 && all < (/\b(noodles?|pasta|pazzta|ramen|maggi)\b/i.test(n) ? 78 : 66); };
  function portionCheck(o) {
    if (!o.per100 || o.worked || !dryPart(o.name, o.per100)) return; const w = o.servG, k = 100 / w, x = o.per100, y = { kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: (x.fib || 0) * k, cr: (x.cr || 0) * k }, t = y.p + y.c + y.f;
    if (w >= 4 && w < 90 && t >= 76 && t <= 103 && y.kcal <= 905 && !dryPart(o.name, y)) { o.per100 = y; o.part = w; if (Array.isArray(o.hx)) o.hx = o.hx.map(h => (h == null ? h : h * k)); } else o.part = -1;
  }
  function offCheck(o, n, per) {
    const macs100 = ['proteins_100g', 'carbohydrates_100g', 'fat_100g'].some(k => n[k] != null);
    if (!o.per100 && n['energy-kj_100g'] != null && macs100) { o.per100 = per('_100g'); o.per100.kcal = num(n['energy-kj_100g']) / 4.184; }
    if (!o.per100 && macs100) { const x = per('_100g'); if (hasMac(x)) { x.kcal = Math.round(atw(x)); o.per100 = x; o.worked = 1; } }      // no calories: from protein, carbs and fat
    // kJ typed as kcal: more than 900 kcal in 100 g isn't food, and protein, carbs and fat say it's about a quarter of that
    const kj = x => x && x.kcal > 0 && hasMac(x) && Math.abs(x.kcal / 4.184 - atw(x)) < Math.abs(x.kcal - atw(x)) * 0.5;
    if (o.per100 && o.per100.kcal > 900 && kj(o.per100)) { o.per100.kcal = Math.round(o.per100.kcal / 4.184); o.kj = 1; if (o.perServ && kj(o.perServ)) o.perServ.kcal = Math.round(o.perServ.kcal / 4.184); }
    // only a serving's numbers and its weight: per 100 g worked out, so it can be weighed
    if (!o.per100 && o.perServ && o.perServ.kcal != null && o.servG > 0) { const k = 100 / o.servG, s = o.perServ; o.per100 = { kcal: s.kcal * k, p: s.p * k, c: s.c * k, f: s.f * k, fib: s.fib * k, cr: 0 }; }
    // impossible numbers, or calories far from what protein, carbs and fat give: to be checked against the label
    const odd = (x, hundred) => !!x && ((hundred && (x.p > 100 || x.c > 100 || x.f > 100 || x.p + x.c + x.f > 105 || x.kcal > 900)) ||
      (hasMac(x) && x.kcal > 0 && Math.abs(x.kcal - atw(x)) > Math.max(60, 0.35 * Math.max(x.kcal, atw(x)))));
    o.doubt = odd(o.per100, true) || (!o.per100 && odd(o.perServ, false)); if (!o.doubt) portionCheck(o);
  }
  async function offProduct(code) {
    const NWb = window.__calm !== false, forms = NWb ? codeForms(code).slice(0, V160() ? 5 : 3) : [code];
    for (const c of forms) {
      let j;
      if (window.__off) j = { status: 1, product: await window.__off(c) };                      // tests
      else {
        const url = `${OFF}/api/v2/product/${encodeURIComponent(c)}.json?fields=${FIELDS}`;
        try { j = await getJson(url); } catch (e) { if (!NWb) throw e; await new Promise(r => setTimeout(r, 1200)); j = await getJson(url); }      // 1.44: once more
      }
      const p = j && j.status === 1 ? parseOff(j.product) : null;
      if (p) return p;
    }
    return null;
  }
  // v1.11: Open Food Facts' newer search (search.openfoodfacts.org, quick, and it answers apps that aren't signed in);
  // the older one is tried if it fails. Indian products first; ones already in the built-in list are left out (they're above).
  async function offSearch(q) {
    let list;
    if (window.__offSearch) list = await window.__offSearch(q);                              // tests
    else {
      try { list = ((await getJson(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=40&langs=en&fields=${FIELDS},countries_tags`, 12000)) || {}).hits || []; }
      catch (e) { list = null; }
      if (!list || !list.length) list = ((await getJson(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=${FIELDS}`, 15000)) || {}).products || [];
    }
    const india = p => (Array.isArray(p.countries_tags) ? p.countries_tags : []).includes('en:india');
    const have = c => !!(DB && c && ((DB.byId.has('p' + c) && !DB.byId.get('p' + c).old) || DB.bc[c]));
    return list.slice().sort((a, b) => india(b) - india(a)).map(parseOff)
      .filter(p => p && !have(p.code) && (p.per100 && p.per100.kcal != null || p.perServ && p.perServ.kcal != null)).slice(0, 20);
  }
  // a scanned product is kept in My foods, so the next scan needs no internet
  function keepOff(p) {
    const f = offFood(p), u = f.units[0], v = times(f.base, u.f);
    const m = { id: S.uid(), name: p.name, code: p.code, per: unitText(u) === 'g' ? '100 g' : unitText(u), kcal: Math.round(v.kcal) };
    const pg = qtyG(p.qty); if (pg > 0) m.pack = pg;          // 1.21.1
    if (V163() && Array.isArray(p.hx)) m.hx = p.hx.slice(0, 3);          // 1.63: its sugars, saturated fat and salt in 100 g
    if (u.gram) { m.per = '100 g'; m.g = 100; const w = times(f.base, 1); m.kcal = Math.round(w.kcal); for (const k of ['p', 'c', 'f', 'fib']) if (w[k] > 0) m[k] = r1(w[k]); }
    else { if (u.g > 0) m.g = r1(u.g); for (const k of ['p', 'c', 'f', 'fib']) if (v[k] > 0) m[k] = r1(v[k]); }
    D.myFoods.push(m); S.save(true); return m;
  }
  // 1.44: a product number's last digit is a check digit, worked out from the rest; a UPC-E (8 digits) written out as its UPC-A
  const gtinOk = d => { if (!/^(\d{8}|\d{12,14})$/.test(d)) return false; let s = 0; for (let i = d.length - 2, k = 0; i >= 0; i--, k++) s += +d[i] * (k % 2 ? 1 : 3); return (10 - s % 10) % 10 === +d[d.length - 1]; };
  const upcE = e => { if (!/^[01]\d{7}$/.test(e)) return ''; const m = e.slice(1, 7), l = m[5];
    return e[0] + (l <= '2' ? m.slice(0, 2) + l + '0000' + m.slice(2, 5) : l === '3' ? m.slice(0, 3) + '00000' + m.slice(3, 5) : l === '4' ? m.slice(0, 4) + '00000' + m[4] : m.slice(0, 5) + '0000' + l) + e[7]; };
  // the forms one product's number is written in: as read, its UPC-A (from a UPC-E), 12 digits with a leading 0, 13 without it
  function codeForms(c) {
    c = String(c || '').replace(/\D/g, ''); const out = [c], a = c.length === 8 && !gtinOk(c) ? upcE(c) : '';
    if (a && gtinOk(a)) out.push(a);
    for (const x of out.slice()) { if (x.length === 12) out.push('0' + x); if (x.length === 13 && x[0] === '0') out.push(x.slice(1)); }
    return [...new Set(out)];
  }
  const codeOk = c => gtinOk(c) || (c.length === 8 && gtinOk(upcE(c)));
  // The number on a barcode: GymDay's own camera screen on the phone (1.44; Play services' scanner when it can't), typed anywhere else
  let scanWait = null;
  window.onBarcode = (k, code, err) => {
    const w = scanWait; scanWait = null;
    if (w) w(code ? { code } : { err: err || 'cancelled' });
    else if (code && window.__calm !== false) { if (A.top && A.top().name !== 'calories') A.setRoot('calories'); lookUp(String(code), k === 'supp'); }      // 1.44: Android restarted the page while the camera was open
  };
  // 1.44: a scan that came back while the page was being started again
  setTimeout(() => { if (window.__calm === false) return; try { const s = window.Android && window.Android.takeScan ? window.Android.takeScan() : ''; if (s) { const a = JSON.parse(s); window.onBarcode(a[0], a[1], a[2]); } } catch (e) { } }, 1500);
  function scanCode(why) {
    if (window.__scan) return Promise.resolve(window.__scan()).then(c => (c ? { code: String(c) } : { err: 'cancelled' }));      // tests
    if (S.isAndroid && window.Android && window.Android.scanBarcode) return new Promise(res => { scanWait = res; try { window.Android.scanBarcode(why || 'food'); } catch (e) { scanWait = null; res({ err: 'unavailable' }); } });
    return Promise.resolve({ err: 'unavailable' });
  }
  function typeCode(title, then) {
    A.openSheet(`<h2>${title}</h2><p class="muted small">Type the numbers under the barcode.</p>
      <div class="mt8">${A.fl({ id: 'kcCode', label: 'Barcode number', ph: 'e.g. 8901234567890', attrs: 'maxlength="14" inputmode="numeric" autocomplete="off" enterkeyhint="done"', cls: 'mb0' })}</div>
      <div class="row mt16"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="kcCodeGo">Look it up</button></div>`,
      s => { s.dataset.next = then; const i = s.querySelector('#kcCode'); if (!('ontouchstart' in window)) i.focus(); });
  }
  // a barcode in the built-in list of Indian packs (v1.11): found without the internet; other pack sizes of a product too
  async function packOf(code) {
    try { await loadDb(); } catch (e) { return null; }
    const c = String(code || '').replace(/\D/g, ''); if (!c) return null;
    for (const t of [c, c.replace(/^0+/, ''), '0' + c]) { const x = DB.byId.get('p' + t) || (DB.bc[t] ? DB.byId.get(DB.bc[t]) : null); if (x && !x.old) return x; }
    return null;
  }
  // a pack from the list, in the shape a product from Open Food Facts has (for a protein tub pinned from its barcode)
  function packAsOff(x, code) {
    const u = portionsOf(x.ps)[0], m = /\(([^)]*)\)/.exec(u ? u.label : '');
    const base = { kcal: x.kcal, p: x.p, c: x.c, f: x.f, fib: x.fib, cr: x.cr || 0 };
    return { code, name: x.name, brand: '', product: x.name, serv: u && /serving/.test(u.label) && m ? m[1] : '', servG: u && /serving/.test(u.label) ? u.g : 0, per100: base, perServ: null, qty: '' };
  }
  // 1.60: a product from GymDay's shared labels, in the shape Open Food Facts' products have
  function sharedAsOff(x) {
    if (!x || !(num(x.kcal) >= 0)) return null;
    // 1.62 (A13): a shared label whose calories are more than 25% away from what its protein, carbs and fat add up to (4, 4 and 9 per
    // gram) is not trusted; GymDay looks in the next place (Open Food Facts, USDA) instead. Only when all three numbers are there.
    const given = v => v !== null && v !== undefined && v !== '' && isFinite(+v);
    if (given(x.p) && given(x.c) && given(x.f)) {
      if (num(x.p) < 0 || num(x.c) < 0 || num(x.f) < 0) return null;
      const est = 4 * num(x.p) + 4 * num(x.c) + 9 * num(x.f);
      if (Math.abs(num(x.kcal) - est) > 0.25 * est) return null;
    }
    const g = num(x.g), per = String(x.per || '').trim(), is100 = g === 100 || /^100\s*(g|ml)\b/i.test(per);
    const mac = { kcal: num(x.kcal), p: num(x.p), c: num(x.c), f: num(x.f), fib: num(x.fib), cr: 0 };
    const name = String(x.name || '').trim(), brand = String(x.brand || '').trim();
    const named = brand && name && !fold(name).includes(fold(brand)) ? brand + ' ' + name : name || brand;
    return fixServ({ code: String(x.code || ''), name: named.slice(0, 80) || 'Product', brand, product: name, serv: is100 ? '' : per.slice(0, 30), servG: is100 ? 0 : g > 0 ? g : 0,
      per100: is100 ? mac : null, perServ: is100 ? null : mac, qty: '', src: 'shared' });
  }
  // only a serving's numbers and its weight: per 100 g worked out, so it can be weighed (as for Open Food Facts)
  function fixServ(p) {
    if (!p) return p;
    for (const k of ['per100', 'perServ']) if (p[k]) p[k] = Object.assign({ kcal: 0, p: 0, c: 0, f: 0, fib: 0, cr: 0 }, p[k]);
    if (!(p.per100 && p.per100.kcal != null) && p.perServ && p.perServ.kcal != null && p.servG > 0) { const k = 100 / p.servG, x = p.perServ; p.per100 = { kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: x.fib * k, cr: 0 }; }
    return p;
  }
  const hasNums = p => !!p && (p.per100 && p.per100.kcal != null || p.perServ && p.perServ.kcal != null);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  // 1.60: the web searched by the AI for a barcode found nowhere else (in the Not found sheet, while the label can be read)
  // 1.65.1: the search gets the
  // name another list gave (hint), the brands whose barcodes start with the same company digits (maker), or a photo of the packet's
  // front (image); a name with no numbers shows the packets called like it; nothing found offers the photo of the front
  let bcWeb = null, bcHint = '', bcMaker = '', bcSame = [];
  async function bcWebSearch(code, o) {
    o = o || {};
    const C = window.Cloud, v2 = V1651(), box = () => { const b = $('#kcBcWeb'), sh = $('#sheet'); return b && sh && sh.dataset.code === code ? b : null; };
    let r = null, err = null;
    try { r = await (v2 ? C.barcodeLookup(code, codeForms(code), true, { hint: o.hint || '', maker: o.maker || '', image: o.image || '' }) : C.barcodeLookup(code, codeForms(code), true)); } catch (e) { err = e; }
    const b = box(); if (!b) return;
    const p = r && r.product ? fixServ(Object.assign(r.product, { src: 'web' })) : null;
    if (v2 && p && !hasNums(p) && p.name) {          // 1.65.1: the product is known, its numbers are not online
      bcWeb = null;
      const nm = p.product || p.name, idx = addSame(sameByName(code, nm, p.brand));
      b.innerHTML = `<p class="small">It’s <b>${esc(p.name)}</b>${p.qty ? ` (${esc(p.qty)})` : ''}, but its label’s numbers aren’t online.</p><div class="kc-bcsame-w">${sameHtml(idx)}</div><p class="xs dim mt8">${idx.length ? 'Not one of these? ' : ''}Read its label below: it’s kept with this barcode.</p>`;
      sameMore(code, nm, p.brand, () => { const x = box(); return x ? x.querySelector('.kc-bcsame-w') : null; });
      return;
    }
    if (!p || !hasNums(p)) {
      bcWeb = null;
      const why = err ? (err.aiNo ? 'Not searched: reading by AI is off.' : err.message || "The web search didn't answer.") : v2 && o.image ? 'The AI couldn’t find this packet’s numbers online.' : 'Not on the web either, as far as the search could tell.';
      const front = v2 && !o.image && !(err && err.aiNo) ? `<button class="btn block mt8" data-act="kcBcFront" data-code="${esc(code)}">📷 Photo of the front: the AI finds the packet</button>` : '';
      b.innerHTML = `<p class="small">${esc(why)}${/label/i.test(why) ? '' : ' Read the label below.'}</p>${front}`;
      return;
    }
    bcWeb = p;
    const x = p.per100 && p.per100.kcal != null ? p.per100 : p.perServ, per = p.per100 && p.per100.kcal != null ? 'per 100 g' : 'per ' + (p.serv || 'serving');
    const from = (p.sources || []).map(s => host(s.uri)).filter((h, i, a) => h && a.indexOf(h) === i).slice(0, 3).join(', ');
    b.innerHTML = `<div class="kc-bcfound"><p class="small"><b>${esc(p.name)}</b></p>
      <p class="xs muted mt4">${n0(x.kcal)} kcal ${esc(per)} · protein ${g1(x.p)} g · carbs ${g1(x.c)} g · fat ${g1(x.f)} g</p>
      <p class="xs dim mt4">Found on the web by the AI${v2 && o.image ? ' from your photo' : ''}${from ? ' (' + esc(from) + ')' : ''}${p.sure === 'high' ? '' : ', not sure it is the same pack'}.${p.doubt ? ' ⚠️ The numbers don’t add up.' : ''} Check it against your packet.</p>
      <button class="btn primary block mt8" data-act="kcBcUse">Use this</button></div>`;
  }
  // 1.65.1: the same product in another pack: packets in GymDay's list called like the name (of its brand, when known), and then
  // Open Food Facts' products with numbers; each as a product with the scanned barcode, so a pick is kept with it in My foods
  const V1651 = () => window.__v1651 !== false && window.__calm !== false;
  const nameToks = s => fold(String(s || '')).replace(/\b\d+(\.\d+)?\s*(g|gm|gms|gram|grams|kg|ml|l|ltr|litre|liter|pcs?|n)\b/g, ' ').split(' ').filter(w => w.length > 2 && !/^\d+$/.test(w));
  const brandTok = b => nameToks(b)[0] || '';
  function likeName(cand, name, brand) {
    const want = nameToks(name), have = new Set(nameToks(cand)), bt = brandTok(brand);
    if (bt && !have.has(bt) && !fold(cand).includes(bt)) return 0;
    const hit = want.filter(w => have.has(w) || [...have].some(h => h.startsWith(w) || w.startsWith(h))).length;
    return want.length ? hit / want.length : 0;
  }
  function sameByName(code, name, brand) {
    if (!DB || !name) return [];
    const q = [brandTok(brand) && !nameToks(name).includes(brandTok(brand)) ? brand : '', name].filter(Boolean).join(' ').slice(0, 80), out = [];
    let r = []; try { r = search(q) || []; } catch (e) { r = []; }
    for (const x of r) {
      if (!x || x.src !== 8 || x.near || x.vague || likeName(x.name, name, brand) < 0.6) continue;
      out.push(Object.assign(packAsOff(x, code), { src: 'same', from: 'GymDay’s list', alt: String(x.id).slice(1) }));
      if (out.length >= 3) break;
    }
    return out;
  }
  function addSame(list) {
    const idx = [];
    for (const c of list || []) {
      if (bcSame.length >= 6 || bcSame.some(x => fold(x.name) === fold(c.name))) continue;
      bcSame.push(c); idx.push(bcSame.length - 1);
    }
    return idx;
  }
  function sameHtml(idx) {
    if (!idx || !idx.length) return '';
    return `<div class="kc-bcsame mt12"><p class="xs dim">Is it one of these? The same product in another pack size has the same numbers in 100 g.</p>${idx.map(i => { const c = bcSame[i], x = c.per100 && c.per100.kcal != null ? c.per100 : c.perServ; return `<button class="kc-same" data-act="kcBcSame" data-i="${i}"><span class="grow"><b>${esc(c.name)}</b><span class="xs muted">${x ? n0(x.kcal) + (c.per100 && c.per100.kcal != null ? ' kcal in 100 g' : ' kcal a serving') + ' · ' : ''}${esc(c.from)}</span></span><span class="accent" aria-hidden="true">›</span></button>`; }).join('')}</div>`;
  }
  // Open Food Facts' products with numbers called like the name, added where the list is (when it is still there)
  async function sameMore(code, name, brand, where) {
    if (!name) return;
    let list = [];
    try { list = await offSearch([brandTok(brand) && !nameToks(name).includes(brandTok(brand)) ? brand : '', name].filter(Boolean).join(' ').slice(0, 80)); } catch (e) { list = []; }
    const found = list.filter(p => likeName(p.name, name, brand) >= 0.6).slice(0, 2).map(p => Object.assign({}, p, { code, src: 'same', from: 'Open Food Facts', alt: p.code }));
    const el = where(); if (!el || !found.length) return;
    const idx = addSame(found); if (!idx.length) return;
    const box = el.querySelector('.kc-bcsame');
    if (box) box.insertAdjacentHTML('beforeend', sameHtml(idx).replace(/^<div class="kc-bcsame mt12"><p class="xs dim">[^<]*<\/p>/, '').replace(/<\/div>$/, ''));
    else el.insertAdjacentHTML('beforeend', sameHtml(idx));
  }
  // the brands of the packets in GymDay's list whose barcodes start with the same company digits (the first 7 of 13): a clue for the search.
  // A brand is the name's "(BRAND)", else its first word, or its first two words when nearly all of this maker's names with that first
  // word go on with the same second one ("Yellow Diamond"); spellings of one brand count together, shown as the most used one
  let makerIx = null;
  const brandKey = b => fold(b).replace(/ s$/, '').replace(/s$/, '').replace(/(.)\1+/g, '$1').replace(/ /g, '');
  function makerOf(code) {
    const c = String(code || '').replace(/\D/g, '');
    if (!DB || c.length !== 13) return '';
    if (!makerIx) {
      const by = new Map();
      for (const x of DB.list) { if (x.src === 8 && /^p\d{13}$/.test(String(x.id))) { const k = String(x.id).slice(1, 8); if (!by.has(k)) by.set(k, []); by.get(k).push(String(x.name)); } }
      makerIx = new Map();
      const words = n => n.replace(/^\(([^)]{2,30})\)\s*/, '').split(/[\s,]+/).filter(Boolean);
      for (const [k, names] of by) {
        const after = new Map();          // first word -> { second word -> count }, names of 3 words or more
        for (const n of names) { const w = words(n); if (w.length > 2) { const f = brandKey(w[0]); if (!after.has(f)) after.set(f, new Map()); const s = after.get(f); s.set(w[1], (s.get(w[1]) || 0) + 1); } }
        const two = f => { const s = after.get(f); if (!s) return ''; const all = [...s.values()].reduce((x, y) => x + y, 0), top = [...s.entries()].sort((x, y) => y[1] - x[1])[0]; return all >= 3 && top[1] >= 0.8 * all ? top[0] : ''; };
        const mm = new Map();
        for (const n of names) {
          const m = /^\(([^)]{2,30})\)/.exec(n), w = words(n), w2 = !m && w.length > 2 && two(brandKey(w[0])) === w[1] ? w[1] : '';
          const b = String(m ? m[1] : w[0] ? w[0] + (w2 ? ' ' + w2 : '') : '').replace(/[^\p{L}\p{N}'& .-]/gu, '').trim();
          if (b.length < 2 || /^\d/.test(b)) continue;
          const key = brandKey(b), o = mm.get(key) || { n: 0, sp: new Map() };
          o.n++; o.sp.set(b, (o.sp.get(b) || 0) + 1); mm.set(key, o);
        }
        makerIx.set(k, mm);
      }
    }
    const mm = makerIx.get(c.slice(0, 7)); if (!mm) return '';
    return [...mm.values()].filter(o => o.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3).map(o => [...o.sp.entries()].sort((x, y) => y[1] - x[1])[0][0]).join(', ');
  }
  ACT.kcBcSame = el => {
    const c = bcSame[+((el && el.dataset.i) || -1)]; if (!c) return;
    add = add || { meal: mealNow(), q: '', tab: 'my', cu: -1, online: [] };
    openPick(offFood(c));
  };
  // 1.65.1: a photo of the packet's front: the AI recognises the product and looks for its label online
  ACT.kcBcFront = async el => {
    const code = String((el && el.dataset.code) || '').replace(/\D/g, ''); if (!code) return;
    const ph = await pickPhoto(true); if (!ph) return;
    const b = $('#kcBcWeb'), sh = $('#sheet'); if (!b || !sh || sh.dataset.code !== code) return;
    b.innerHTML = `<div class="row" style="gap:10px;align-items:center"><img class="kc-bcfront" src="${ph.thumb || ph.big}" alt="The front of the packet"><p class="small grow">🔎 Looking at the packet and searching the web… up to a minute.</p></div>`;
    bcWebSearch(code, { image: ph.big, hint: bcHint, maker: bcMaker });
  };
  ACT.kcBcUse = () => {
    const p = bcWeb; if (!p) return;
    add = add || { meal: mealNow(), q: '', tab: 'my', cu: -1, online: [] };
    openPick(offFood(p));
  };
  ACT.kcBcReport = async el => {
    const code = String((el && el.dataset.code) || ''), C = window.Cloud; if (!code || !C || !C.barcodeReport) return;
    try { const r = await C.barcodeReport(code); toast(r && r.reports >= 3 ? 'Thanks. It’s taken down: the next label read for it replaces it.' : 'Thanks. It’s taken down once 3 people report it.'); }
    catch (e) { toast(e.message || 'That didn’t go through. Try again.'); }
  };
  // 1.60: what a label says, shared so the next person who scans the barcode finds it (only when the person allows it)
  function bcShare(m, src, share) {
    const C = window.Cloud;
    if (!V160() || !share || !m || !m.code || m.doubt || !C || !C.barcodePut || !(C.signedIn && C.signedIn())) return Promise.resolve(false);
    const item = { code: m.code, name: m.name, brand: m.brand || '', per: m.per || (m.g > 0 ? g1(m.g) + ' g' : '1 serving'), g: m.g > 0 ? m.g : null, kcal: m.kcal, p: m.p || 0, c: m.c || 0, f: m.f || 0, fib: m.fib || 0, src };
    return C.barcodePut(item).then(r => !!(r && r.saved), () => false);
  }
  const shareOn = () => { const b = $('#kcBcShare'); if (b) { st().bcShare = !!b.checked; S.save(true); return !!b.checked; } return st().bcShare !== false; };
  async function lookUp(code, forSupp) {
    const forms = window.__calm !== false ? codeForms(code) : [code];
    const mine = D.myFoods.find(m => m.code && forms.includes(m.code));
    if (mine && !forSupp) { add = add || { meal: mealNow(), q: '', tab: 'my', cu: -1, online: [] }; return openPick(myFood(mine)); }
    const pack = await packOf(code);
    if (pack) {
      if (forSupp) return suppFromOff(packAsOff(pack, code));
      add = add || { meal: mealNow(), q: '', tab: 'my', cu: -1, online: [] }; return openPick(dbFood(pack));
    }
    toast('Looking up ' + code + '…');
    let p = null, named = null, offErr = null;
    const C = window.Cloud, v = V160();
    // 1.60: labels read by people who use GymDay come first: their numbers are from the packet itself
    if (v && C && C.barcodeGet) { const x = await C.barcodeGet(forms); if (x && x.code) p = sharedAsOff(x); }
    if (!p) {
      try { const o = await offProduct(code); if (!v || hasNums(o)) p = o; else if (o) named = o; }      // 1.60: a name with no numbers is not a find
      catch (e) { offErr = e; }
    }
    // 1.60: USDA's branded foods (US products; many protein powders and bars sold in India too), through GymDay's server
    if (!p && v && C && C.barcodeLookup && C.signedIn && C.signedIn()) {
      try { const r = await C.barcodeLookup(code, forms, false); if (r && r.product && hasNums(r.product)) p = fixServ(Object.assign(r.product, { src: 'usda' })); } catch (e) { }
    }
    if (!p) {
      if (offErr && !named && !forSupp && window.__calm !== false && ownRead()) return notFound(code, null, true);          // 1.78 (93): no internet: the phone can still read the label
      if (offErr && !named) { toast(offErr.message); if (forSupp) suppForm(Object.assign(suppDraft || {}, { code }), 'type'); return; }
      if (!forSupp && window.__calm !== false) return notFound(code, named);                         // 1.44: the label, read once
      toast("That barcode isn't in Open Food Facts yet. Type it in from the label instead."); if (forSupp) suppForm(Object.assign(suppDraft || {}, { code }), 'type'); else ownSheet({ name: '', code }); return;
    }
    if (forSupp) return suppFromOff(p);
    add = add || { meal: mealNow(), q: '', tab: 'my', cu: -1, online: [] };
    openPick(offFood(p));
    if (p.doubt && window.__calm !== false) toast(p.src === 'usda' ? "USDA's numbers for this don't add up: check them against the label" : "Open Food Facts' numbers for this don't add up: check them against the label");
  }
  // 1.75: a pack scanned once for one of the person's usual foods: its numbers in 100 g, from the places a scan looks in. { id, name } (My foods,
  // the food list), { code, name, per }, or { err: cancelled | unavailable | not_product | downloading | offline | none }. o.code: a number typed by hand
  async function scanPack(o) {
    const r = o && o.code ? { code: String(o.code) } : await scanCode('food'); if (!r.code) return { err: r.err || 'cancelled' };
    const code = String(r.code), forms = codeForms(code), m = (D.myFoods || []).find(q => q.code && forms.includes(q.code)); if (m) { const b = myFood(m), g = b.units[0].g > 0 ? b.units[0].g : 0; return { id: myId(m.id), name: m.name, kcal: g ? b.base.kcal * 100 / g : 0 }; }
    const x = await packOf(code); if (x) return { id: x.id, name: x.name, kcal: x.kcal };
    const C = window.Cloud; let p = null; try { if (C && C.barcodeGet) { const y = await C.barcodeGet(forms); if (y && y.code) p = sharedAsOff(y); } } catch (e) { /* the public list then */ }
    if (!p) { try { const y = await offProduct(code); if (hasNums(y)) p = y; } catch (e) { return { err: 'offline', code }; } }
    const q = p ? p.per100 || (p.perServ && p.servG > 0 ? times(p.perServ, 100 / p.servG) : null) : null; if (!q || !(q.kcal > 0)) return { err: 'none', code };
    return { code, name: p.name, kcal: q.kcal, per: { kcal: Math.round(q.kcal), p: r1(q.p), c: r1(q.c), f: r1(q.f), fib: r1(q.fib) } };
  }
  // 1.44: a barcode found nowhere: its label read once (kept with the barcode, so the next scan finds it, offline too), or typed
  function notFound(code, named, away) {
    offAsked = away ? '' : code;          // Open Food Facts was asked and has nothing (or only a name)
    // 1.54: a pack with no nutrition label: a photo of it, read as a meal with the AI's best guess (not kept with the barcode)
    const guess = window.__v154 !== false && window.Read && window.Read.can && window.Read.can();
    const C = window.Cloud, v = V160(), signed = !!(v && C && C.signedIn && C.signedIn()), web = signed && !!C.barcodeLookup, share = signed && !!C.barcodePut;
    const nm = v && named && named.name ? named.name : '';
    bcWeb = null;
    // 1.65.1: what Open Food Facts calls it (without numbers) and the brands with the same company digits help the web search;
    // packets in GymDay's list called like it are offered at once
    const v2 = V1651(), nmProd = v2 && named ? named.product || named.name || '' : '';
    bcSame = []; bcHint = v2 && nm ? (nm + (named.qty ? ' ' + named.qty : '')).slice(0, 120) : ''; bcMaker = v2 && !nm ? makerOf(code) : '';
    const sameTop = v2 && nmProd ? addSame(sameByName(code, nmProd, named.brand)) : [];
    A.openSheet(`<h2>Not found yet</h2><p class="muted small">${esc(code)}${nm ? ` (${esc(nm)})` : ''} isn't in GymDay's list${away ? ', and Open Food Facts can’t be reached right now' : `${v ? (signed ? ', Open Food Facts or USDA' : ' or Open Food Facts') : ' or in Open Food Facts'} yet${nm ? ' with its numbers' : ''}`}. Read its label once: it's kept with this barcode, so the next scan finds it, even offline${share ? ', and the next person who scans it finds it too' : ''}.</p>
      ${v2 ? `<div id="kcBcSame">${sameHtml(sameTop)}</div>` : ''}
      ${web && !away ? `<div class="kc-bcweb mt12" id="kcBcWeb" aria-live="polite"><p class="small">🔎 Searching the web for this barcode…${v2 ? ' up to a minute.' : ''}</p></div>` : ''}
      <div class="kc-ways mt12"${guess ? ' style="grid-template-columns:1fr 1fr"' : ''}><button class="kc-way" data-act="kcCodeLabel" data-cam="1" data-code="${esc(code)}"><span>📷</span>Photo of the label</button><button class="kc-way" data-act="kcCodeLabel" data-code="${esc(code)}"><span>🖼</span>From the gallery</button><button class="kc-way" data-act="kcCodeType" data-code="${esc(code)}"><span>⌨️</span>Type it in</button>${guess ? `<button class="kc-way" data-act="kcCodeGuess" data-code="${esc(code)}"><span>🤔</span>No label: AI guess</button>` : ''}</div>
      ${share ? `<label class="kc-bcshare mt12"><input type="checkbox" id="kcBcShare"${st().bcShare === false ? '' : ' checked'}><span class="small">Share what the label says with everyone who uses GymDay: only the product and its numbers, never your name.</span></label>` : ''}
      <p class="xs dim mt12">Best: the nutrition table on the back, flat and in focus.${guess ? ' No table on the pack? “No label: AI guess” takes a photo of the food or the pack and the AI guesses what it is and how much is in it, marked Guess, for you to check.' : ''} ${ownRead() ? 'Your phone reads the numbers itself. Only if it can’t is the picture sent to the AI service set up for your account, to be read and nothing else.' : 'The picture is sent to the AI service set up for your account, only to be read.'}</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button></div>`, s => { s.dataset.code = code; });
    if (v2 && nmProd) sameMore(code, nmProd, named.brand, () => { const sh = $('#sheet'); return sh && sh.dataset.code === code ? $('#kcBcSame') : null; });
    if (web && !away) v2 ? bcWebSearch(code, { hint: bcHint, maker: bcMaker }) : bcWebSearch(code);
  }
  // what the AI read from a label, as a food of yours with the barcode (per serving, with its grams when the label says)
  // 1.45 (72): do a label's numbers add up? Calories far from what its protein, carbs and fat give (4, 4 and 9 kcal a gram, fibre
  // 2, with room for either way of counting fibre), or more protein, carbs and fat than the serving weighs. g = the serving's grams.
  function labelDoubt(o) {
    if (window.__calm === false || !o) return false;
    const kcal = num(o.kcal), p = num(o.p), c = num(o.c), f = num(o.f), fib = num(o.fib), g = num(o.g);
    if (g > 0 && p + c + f > 1.05 * g + 1) return true;
    if (g > 0 && kcal > 9.05 * g + 5) return true;
    if (!(kcal > 0) || !(p > 0 || c > 0 || f > 0)) return false;
    const lo = 4 * p + 4 * Math.max(0, c - fib) + 2 * fib + 9 * f, hi = 4 * p + 4 * c + 2 * fib + 9 * f;
    return kcal < lo - Math.max(25, 0.35 * lo) || kcal > hi + Math.max(25, 0.35 * hi);
  }
  function labelFood(r, code) {
    const L = (r && r.label) || {}, v = (a, b) => num(L[a] != null ? L[a] : L[b]);
    const kcal = v('kcal', 'calories'), p = v('protein', 'p'), c = v('carbs', 'c'), f = v('fat', 'f'), fib = num(L.fibre != null ? L.fibre : L.fiber != null ? L.fiber : L.fib);
    if (!(kcal > 0 || p + c + f > 0)) return null;
    const g = num(L.serving_g), brand = String(L.brand || '').trim(), prod = String(L.product || L.name || '').trim();
    const name = (brand && prod && !fold(prod).includes(fold(brand)) ? brand + ' ' + prod : prod || brand || 'Pack ' + code).slice(0, 80);
    const m = { id: S.uid(), name, code, per: String(L.serving_label || L.serving || (g > 0 ? g1(g) + ' g' : '1 serving')).slice(0, 30), kcal: Math.round(kcal > 0 ? kcal : atw({ p, c, f })), lab: 1 };
    if (g > 0) m.g = r1(g);
    for (const [k, x] of [['p', p], ['c', c], ['f', f], ['fib', fib]]) if (x > 0) m[k] = r && r.own ? Math.round(x * 100) / 100 : r1(x);
    if (labelDoubt({ kcal, p, c, f, fib, g })) m.doubt = 1;      // 1.45
    if (V163() && g > 0) {          // 1.63: the label's sugars, saturated fat and salt (one serving) as in 100 g, like a scanned product's
      const in100 = k => { const x = L[k] == null || L[k] === '' ? NaN : Number(L[k]), v = x * 100 / g; return isFinite(v) && x >= 0 && v <= 100 ? v : null; };
      const [sug, sat, salt] = r && r.own && r.hx ? r.hx : [in100('sugar'), in100('sat'), in100('salt')];          // (the phone's own reading has them for 100 g already)
      if (sug != null || sat != null || salt != null) m.hx = [sug == null ? null : r1(sug), sat == null ? null : r1(sat), salt == null ? null : Math.round(salt * 100) / 100];
    }
    return m;
  }
  // 1.78 (93): the phone reads the label itself: in a few seconds, without internet, and the picture goes nowhere. Its numbers are used only when they prove each other
  // (label178.js) and the person says yes; otherwise the AI reads the picture, as before
  const ownRead = () => !!(window.Read178 && window.Read178.can()), aiHere = () => { const C = window.Cloud; return !!(window.__labelAi || (C && C.configured && C.labelPhoto && C.signedIn && C.signedIn() && navigator.onLine !== false)); };
  let offNew = '', offAsked = '';          // a packet whose label was just kept and that Open Food Facts has no numbers for: offered once to add it there (on their own page, with an account of theirs)
  ACT.kcOffAdd = () => { const u = offNew ? 'https://world.openfoodfacts.org/product/' + offNew : ''; if (!u) return; if (S.isAndroid && window.Android && window.Android.openUrl) window.Android.openUrl(u); else window.open(u, '_blank', 'noopener'); };
  let lab8 = null;          // the label on the screen: { got, code, share, ph, name, warn }
  const NOREAD = "The numbers couldn't be read from that photo. Try the nutrition table, flat and sharp, or type them in.", codeNo = el => String((el && el.dataset.code) || '').replace(/\D/g, '');
  ACT.kcCodeLabel = async el => {
    const code = codeNo(el), share = shareOn(), own = ownRead(), nm = bcWeb && bcWeb.name ? String(bcWeb.name) : bcHint;
    const ph = await pickPhoto(!!(el && el.dataset.cam), own); if (!ph) return;
    let gone = false; A.openSheet(`<h2>Reading the label…</h2><img class="kc-shot" src="${ph.thumb || ph.big}" alt="The label"><p class="muted small mt8">A few seconds.</p>`, null, () => { gone = true; });
    if (own) {
      const got = await window.Read178.label(ph.full || ph.big); if (gone) return;
      if (got.ok) { lab8 = { got, code, share, ph, name: nm }; return labelSheet(); }
      if (!aiHere()) { toast(NOREAD); return code ? notFound(code, null, navigator.onLine === false) : ownSheet(null); }
    }
    return labelAi(code, share, ph);
  };
  async function labelAi(code, share, ph) {
    let r = null; const back = () => (code ? notFound(code) : ownSheet(null));
    try { r = await readLabel([ph.big], []); } catch (e) { toast((e && e.message) || "The label couldn't be read."); return back(); }
    const m = labelFood(r, code);
    if (!m) { toast(NOREAD); return back(); }
    labelKeep(m, r, code, share);
  }
  function labelKeep(m, r, code, share) {
    const forms = code ? codeForms(code) : [], i = code ? D.myFoods.findIndex(x => x.code && forms.includes(x.code)) : -1; if (!code) delete m.code;          // one kept before from Open Food Facts: put right
    const mine = i >= 0 ? Object.assign(D.myFoods[i], m, { id: D.myFoods[i].id }) : (D.myFoods.push(m), m);
    S.save(true);
    add = add || { meal: mealNow(), q: '', tab: 'my', cu: -1, online: [] };
    offNew = code && offAsked === code ? code : ''; openPick(myFood(mine)); toast(code ? 'Kept with its barcode: the next scan finds it' : 'Kept in My foods');
    if (r && r.label && r.label.brand) mine.brand = String(r.label.brand).slice(0, 60);
    if (code) bcShare(mine, 'label', share).then(ok => { if (ok) toast('Kept with its barcode, and shared: the next person who scans it finds it too'); });
  }
  // what the phone read, next to the photo, for a yes: for 100 g and for one serving, as labels have it
  function labelSheet(fix) {
    const o = lab8; if (!o) return; const n = o.got.n, g = o.got.serv > 0 && o.got.serv !== 100 ? o.got.serv : 0, k = g / 100, per = g ? g1(g) + (o.got.servMl ? ' ml' : ' g') : '', hun = o.got.ml ? '100 ml' : '100 g', dec = (x, d) => { const p = d && x > 0 && x < 1 ? 100 : d ? 10 : 1; return (Math.round(x * p) / p).toLocaleString('en-US'); };
    const row = (key, nm, u, d, sub) => (n[key] == null ? '' : `<tr${sub ? ' class="sub"' : ''}><th scope="row">${nm}</th><td>${dec(n[key], d)} ${u}</td>${per ? `<td>${dec(n[key] * k, d)} ${u}</td>` : ''}</tr>`), name = A.fl({ id: 'labName', label: 'What is it', kind: 'text', value: o.name || '', ph: 'e.g. Marie biscuits', attrs: 'maxlength="80" enterkeyhint="done"' }), num0 = (id, label, key, unit) => `<div class="grow">${A.fl({ id, label, kind: 'num', mode: 'decimal', value: n[key] > 0 ? Math.round(n[key] * 100) / 100 : '', suffix: unit || 'g' })}</div>`;
    A.openSheet(`<h2>${fix ? 'Change the numbers' : 'Read by your phone'}</h2><img class="kc-shot kc-pack" src="${o.ph.big}" alt="The photo of the label">
      ${fix ? `<div class="mt12">${name}</div><p class="xs muted mt12 r8-cap">What ${hun} holds, as on the label.</p><div class="row fl-row">${num0('labKcal', 'Calories', 'kcal', 'kcal')}${num0('labP', 'Protein', 'p')}</div><div class="row fl-row">${num0('labC', 'Carbs', 'c')}${num0('labF', 'Fat', 'f')}${num0('labFib', 'Fibre', 'fib')}</div><div class="row fl-row"><div class="grow">${A.fl({ id: 'labServ', label: 'One serving is (if it says)', kind: 'num', mode: 'decimal', value: g || '', suffix: o.got.ml || o.got.servMl ? 'ml' : 'g' })}</div></div><p class="xs dim mt8" id="labSay" role="status"></p>`
      : `<p class="small mt8">Are these the numbers on the label?</p><div class="kc-read r8-box"><table class="r8-t"><thead><tr><td></td><th scope="col">${hun}</th>${per ? `<th scope="col">${per}</th>` : ''}</tr></thead><tbody>${row('kcal', 'Calories', 'kcal', 0)}${row('p', 'Protein', 'g', 1)}${row('c', 'Carbs', 'g', 1)}${row('sug', 'of which sugars', 'g', 1, 1)}${row('f', 'Fat', 'g', 1)}${row('sat', 'saturated', 'g', 1, 1)}${row('fib', 'Fibre', 'g', 1)}${n.salt != null ? row('salt', 'Salt', 'g', 1) : row('na', 'Sodium', 'mg', 0)}</tbody></table></div><div class="mt12">${name}</div>`}
      ${fix ? '' : `<p class="xs dim mt8">Read on this phone; the photo was sent nowhere. Two readings agree, and the calories fit the protein, carbs and fat.</p>${aiHere() ? '<button class="btn block mt8" data-act="kcLabAi">Have the AI read it instead</button>' : ''}`}
      <div class="row mt16"><button class="btn" data-act="${fix ? 'kcLabBack">Back' : 'kcLabFix">Change'}</button><button class="btn primary grow" data-act="kcLabKeep">${fix && o.warn ? 'Keep it anyway' : 'Keep it'}</button></div>`, s => { s.dataset.lab = fix ? 'fix' : 'see'; }, () => { delete $('#sheet').dataset.lab; });
  }
  const labName = () => (($('#labName') || {}).value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  ACT.kcLabFix = () => { if (lab8) { lab8.name = labName(); lab8.warn = 0; labelSheet(1); } };
  ACT.kcLabBack = () => { if (lab8) { lab8.name = labName(); labelSheet(); } };
  ACT.kcLabAi = () => { const o = lab8; if (!o) return; lab8 = null; A.openSheet(`<h2>Reading the label…</h2><img class="kc-shot" src="${o.ph.thumb || o.ph.big}" alt="The label"><p class="muted small mt8">A few seconds.</p>`); labelAi(o.code, o.share, o.ph); };
  ACT.kcLabKeep = () => {
    const o = lab8; if (!o) return; o.name = labName(); const bad = o.name ? [] : [['labName', 'Give it a name first.']];
    if ($('#sheet').dataset.lab === 'fix') {
      const v = id => num(($('#' + id) || {}).value), n = { kcal: v('labKcal'), p: v('labP'), c: v('labC'), f: v('labF'), fib: v('labFib') }, serv = v('labServ'); if (!(n.kcal > 0) || n.kcal > 905) bad.push(['labKcal', n.kcal > 905 ? '100 g holds 900 kcal at most.' : 'Type its calories.']); for (const [key, id] of [['p', 'labP'], ['c', 'labC'], ['f', 'labF'], ['fib', 'labFib']]) if (n[key] < 0 || n[key] > 100) bad.push([id, "That number doesn't look right."]); if (serv < 0 || serv > 2000) bad.push(['labServ', "That number doesn't look right."]); if (bad.length) return A.fieldErrs(bad);
      if (!o.warn && labelDoubt(Object.assign({ g: 100 }, n))) { o.warn = 1; const t = $('#labSay'), b = $('#sheet [data-act="kcLabKeep"]'); if (t) { t.className = 'xs r8-say-bad mt8'; t.textContent = 'These numbers don’t add up: the calories are far from what the protein, carbs and fat give. Look at the label once more.'; } if (b) b.textContent = 'Keep it anyway'; return; }
      const same = ['kcal', 'p', 'c', 'f'].every(key => Math.abs(n[key] - Math.round((o.got.n[key] || 0) * 100) / 100) < .006); o.got = Object.assign({}, o.got, { serv, n: same ? Object.assign({}, o.got.n, { fib: n.fib > 0 ? n.fib : o.got.n.fib }) : n });
    } else if (bad.length) return A.fieldErrs(bad);
    const r = window.Read178.asLabel(o.got, o.name), m = labelFood(r, o.code); if (!m) return; lab8 = null; labelKeep(m, r, o.code, o.share);
  };
  ACT.kcCodeType = el => ownSheet({ name: '', code: String((el && el.dataset.code) || '') });
  // 1.54: no nutrition label: a photo of the food or the pack, read as a meal with the AI's best guess
  ACT.kcCodeGuess = async () => {
    const R = window.Read; if (!R || !R.photo) return;
    const ph = await pickPhoto(true); if (!ph) return;
    R.photo([ph], { guess: 1, meal: (add && add.meal) || mealNow() });
  };
  // started from the page (not from inside the add sheet): any earlier, closed add sheet's meal no longer counts
  const fromPage = el => !(el && el.closest && el.closest('.kc-add'));
  const photo0 = ACT.kcPhoto;
  if (photo0) ACT.kcPhoto = (el, e, o) => { if (fromPage(el)) add = null; return photo0(el, e, o); };
  ACT.kcScan = async el => {
    const forSupp = !!(el && el.dataset && el.dataset.for === 'supp');
    if (!forSupp && fromPage(el)) add = null;
    const r = await scanCode(forSupp ? 'supp' : 'food');
    if (r.code) return lookUp(r.code, forSupp);
    if (r.err === 'cancelled') return;
    if (r.err === 'not_product') toast("That isn't a product barcode");
    if (r.err === 'downloading') toast('Google Play is getting the barcode scanner ready. Try again in a minute, or type the number now.');
    typeCode(forSupp ? 'Barcode on the packet' : 'Barcode', forSupp ? 'supp' : 'food');
  };
  ACT.kcCodeGo = () => {
    const c = String(($('#kcCode') || {}).value || '').replace(/\D/g, ''), forSupp = $('#sheet').dataset.next === 'supp';
    if (c.length < 6 || c.length > 14) { A.fieldErr('kcCode', 'A barcode has 8 to 14 numbers.'); return; }
    if (window.__calm !== false && !codeOk(c)) { A.fieldErr('kcCode', "That number doesn't add up: check the digits against the pack (the last one is a check digit)."); return; }      // 1.44
    lookUp(c, forSupp);
  };

  // =====================================================================================================
  // Supplements: protein, creatine and others, pinned at the top of the food page
  // =====================================================================================================
  let suppDraft = null;          // { id?, kind, brand, name, serv, g, kcal, p, c, f, fib, cr, pic, thumb, code, read (what the AI read) }
  // a photo of the packet, made smaller first: 1200 px to read the small print, and a thumbnail kept on this phone
  function shrink(img, side, q) {
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q);
  }
  // full (1.78): the picture itself comes along, for the phone's own reader, which reads small print from more than 1,200 pixels
  function pickPhoto(camera, full) {
    const load = src => new Promise(res => { const img = new Image(); img.onload = () => { try { res(Object.assign({ big: shrink(img, 1200, 0.85), thumb: shrink(img, 160, 0.6) }, full ? { full: img } : null)); } catch (e) { res(null); } }; img.onerror = () => res(null); img.src = src; });
    if (window.__pickImage) return Promise.resolve(window.__pickImage(camera)).then(d => (d ? load(d).then(r => r || { big: d, thumb: d }) : null));      // tests
    return new Promise(resolve => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (camera) inp.setAttribute('capture', 'environment'); inp.style.display = 'none'; document.body.appendChild(inp);
      inp.addEventListener('cancel', () => { inp.remove(); resolve(null); });      // 1.46.1: closed without a photo
      inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0]; inp.remove(); if (!f) { resolve(null); return; }
        const url = URL.createObjectURL(f); load(url).then(r => { URL.revokeObjectURL(url); if (!r) toast("That picture couldn't be opened"); resolve(r); });
      });
      inp.click();
    });
  }
  // v1.12: one photo or several (up to max) of the same meal or product, each made smaller first: [{ big, thumb }].
  // The gallery lets you pick several at once; the camera takes one at a time, and "+ Add a photo" adds the next.
  // v1.27: pictures handed over as data (shared to GymDay from another app), made smaller the same way: [{ big, thumb }]
  // 1.74: a picture as tall as a phone's screen is a screenshot: a larger copy goes with it, so that small print can be read
  const scrOf = (img, side) => (window.Order174 && side < 1568 && img.naturalHeight >= 1.9 * img.naturalWidth && img.naturalHeight > side ? { scr: shrink(img, 1568, 0.85) } : null);
  async function picsFrom(list, o) {
    o = o || {}; const side = o.side || 1200, q = o.q || 0.85, out = [];
    const load = src => new Promise(res => { const img = new Image(); img.onload = () => { try { res(Object.assign({ big: shrink(img, side, q), thumb: shrink(img, 160, 0.6) }, scrOf(img, side))); } catch (e) { res(null); } }; img.onerror = () => res(null); img.src = src; });
    for (const x of (list || []).slice(0, 4)) { if (typeof x !== 'string' || !/^data:image\//.test(x)) continue; out.push((await load(x)) || { big: x, thumb: x }); }
    return out;
  }
  // 1.78: was this file just made by the camera? By its name: "shot-…jpg" from GymDay's own Android app, "image.jpg" from an iPhone, a
  // number from Chrome on Android; or by the time in it (the last 3 minutes)
  const camName = f => /^(?:shot-\d+\.jpg|image\.jpe?g|\d{12,14}\.jpe?g)$/i.test(String((f && f.name) || ''));
  async function pickPhotos(o) {
    o = o || {};
    // 1.35.2: every picture picked here is for GymDay's server to read: an account and a yes to AI reading come first
    if (!o.noAi && window.__calm !== false && window.Cloud && window.Cloud.aiReady && !(await window.Cloud.aiReady(o.what))) return [];      // (tests with __calm = false: as before)
    // 1.35.2 (60): up to 10 for watch screenshots (o.limit: the most the caller takes in all, for the message)
    const max = Math.max(1, Math.min(10, o.max || 1)), side = o.side || 1200, q = o.q || 0.85;
    const load = src => new Promise(res => { const img = new Image(); img.onload = () => { try { res(Object.assign({ big: shrink(img, side, q), thumb: shrink(img, 160, 0.6) }, scrOf(img, side))); } catch (e) { res(null); } }; img.onerror = () => res(null); img.src = src; });
    if (window.__pickImage) return Promise.resolve(window.__pickImage(!!o.camera, max)).then(async d => {          // tests: one picture, or a list of them
      const out = []; for (const x of (Array.isArray(d) ? d : d ? [d] : []).slice(0, max)) { const r = (await load(x)) || { big: x, thumb: x }; if (o.camera || window.__pickCam) r.cam = 1; out.push(r); } return out;
    });
    return new Promise(resolve => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
      if (o.camera) inp.setAttribute('capture', 'environment'); else if (max > 1) inp.multiple = true;
      document.body.appendChild(inp);
      inp.addEventListener('cancel', () => { inp.remove(); resolve([]); });      // 1.46.1: closed without a photo
      inp.addEventListener('change', async () => {
        const fs = Array.from(inp.files || []); inp.remove();
        if (fs.length > max) toast(`Up to ${o.limit || 4} ${o.limit > 4 ? 'screenshots' : 'photos'}: ${max === 1 ? 'the first one is' : `the first ${max} are`} used`);
        const out = [];
        for (const f of fs.slice(0, max)) { const url = URL.createObjectURL(f); const r = await load(url); URL.revokeObjectURL(url); if (r) { const at = window.PhotoTime ? await window.PhotoTime.of(f) : 0; if (at) r.at = at; if (o.camera || camName(f)) r.cam = 1; out.push(r); } }          // 1.77: at: when the photo was taken; 1.78: cam: just taken with the camera
        if (fs.length && !out.length) toast(fs.length > 1 ? "Those pictures couldn't be opened" : "That picture couldn't be opened");
        resolve(out);
      });
      inp.click();
    });
  }
  // the photos of one meal or product side by side, each with an ✕ (del: its action), and room for more (add: its action)
  function photoStrip(pics, o) {
    o = o || {};
    return `<div class="kc-strip${o.tall ? ' tall' : ''}">${pics.map((x, i) => `<div class="kc-sp"><img src="${x.big || x.thumb}" alt="${esc(o.what || 'Photo')} ${i + 1}">${o.one && pics.length === 1 ? '' : `<span class="kc-sp-n">${i + 1}</span>`}${o.del && (pics.length > 1 || o.one) ? `<button class="kc-sp-x" data-act="${o.del}" data-i="${i}" aria-label="Remove ${esc((o.what || 'photo').toLowerCase())} ${i + 1}">✕</button>` : ''}</div>`).join('')}${o.add && pics.length < (o.max || 4) ? `<button class="kc-sp-add" data-act="${o.add}"><span>+</span>${esc(o.addText || 'Add a photo')}<small>${pics.length} of ${o.max || 4}</small></button>` : ''}</div>`;
  }
  const bigsOf = d => (d.pics && d.pics.length ? d.pics.map(x => x.big) : d.big ? [d.big] : []);
  // answers: the person's answers to the AI's questions (the second read), or nothing (the first read, which may ask)
  // v1.12: dataUrl can be a list: several photos of the same packet (the front and the back), read together
  function readLabel(dataUrl, answers) {
    const list = Array.isArray(dataUrl) ? dataUrl : [dataUrl];
    if (window.__labelAi) return Promise.resolve(window.__labelAi(list.length > 1 ? list : list[0], answers));              // tests
    const Cl = window.Cloud;
    if (!Cl || !Cl.configured || !Cl.labelPhoto) return Promise.reject({ quiet: true, message: 'Type what the label says.' });
    if (!Cl.signedIn()) return Promise.reject({ message: 'Sign in (Settings → Account) to have the label read for you. For now, type what it says.' });
    const raw = list.map(x => String(x).replace(/^data:image\/\w+;base64,/, ''));
    return Cl.labelPhoto(raw.length > 1 ? raw : raw[0], answers ? { answers } : { ask: ASK }).catch(e => {
      if (e && e.status === 404) throw { message: "Reading labels isn't switched on for this account's server yet. Type what it says." };
      const msg = (e && e.message) || "The label couldn't be read.";
      throw { message: /\btype\b/i.test(msg) ? msg : msg + ' You can type it instead.' };
    });
  }
  const SFIELDS = [['spKcal', 'kcal', 'Calories'], ['spP', 'p', 'Protein (g)'], ['spC', 'c', 'Carbs (g)'], ['spF', 'f', 'Fat (g)'], ['spFib', 'fib', 'Fibre (g)'], ['spCr', 'cr', 'Creatine (g)']];
  function suppStart() {
    const k = (suppDraft && suppDraft.kind) || 'protein';
    A.openSheet(`<h2>Add a supplement</h2><p class="muted small">Pinned at the top of your food page: one tap adds a serving, and it counts in your calories and protein.</p>
      <label class="lbl mt12">What is it</label><div class="row" style="gap:8px;flex-wrap:wrap" id="spKind">${Object.entries(KIND).map(([v, nm]) => `<button class="chip ${k === v ? 'on' : ''}" data-act="kcSuppKind" data-v="${v}">${nm}</button>`).join('')}</div>
      <div class="kc-ways mt16"><button class="kc-way" data-act="kcSuppPhoto" data-cam="1"><span>📷</span>Photo of the label</button><button class="kc-way" data-act="kcSuppPhoto"><span>🖼</span>From the gallery</button><button class="kc-way" data-act="kcScan" data-for="supp"><span>▥</span>Barcode</button><button class="kc-way" data-act="kcSuppType"><span>✎</span>Type it</button></div>
      <p class="xs dim mt12">Best photo: the nutrition table on the back, flat and in focus. The picture is sent to the AI service set up for your account, only to be read.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button></div>`);
  }
  ACT.kcSuppNew = () => { suppDraft = { kind: 'protein' }; suppStart(); };
  ACT.kcSuppKind = el => { suppDraft = suppDraft || {}; suppDraft.kind = el.dataset.v; el.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); };
  ACT.kcSuppType = () => { suppForm(Object.assign({ serv: suppDraft && suppDraft.kind === 'creatine' ? '1 scoop' : '1 scoop' }, suppDraft || {}), 'type'); };
  ACT.kcSuppPhoto = async el => {
    const ds = (el && el.dataset) || {}, had = ds.more && suppDraft && suppDraft.pics ? suppDraft.pics : [];
    if (had.length >= 4) return;
    const got = await pickPhotos({ max: 4 - had.length, camera: !!ds.cam, side: 1200, q: 0.85, noAi: ownRead() && !aiHere() }); if (!got.length) return;          // (1.78: the phone reads it itself when the AI can't be asked: then no account is needed)
    if (ds.more && (!suppDraft || suppDraft.pics !== had)) return;                       // the sheet was closed meanwhile
    const pics = had.concat(got).slice(0, 4);
    const mine = suppDraft = Object.assign(suppDraft || { kind: 'protein' }, { pics, thumb: pics[0].thumb, big: pics[0].big, busy: true, note: '', again: false });
    readSuppPics(mine);
  };
  // the label's photos, read together (again after one is added or taken out)
  async function readSuppPics(mine) {
    mine.busy = true; mine.again = false; mine.note = '';
    suppForm(mine, 'reading');
    let r;
    try { r = await readLabel(bigsOf(mine)); }
    catch (e) {
      if (suppDraft !== mine) return;
      if (ownRead()) {          // 1.78 (93): the AI can't be reached (no internet, not signed in): the phone reads the numbers, the name is typed
        for (const x of bigsOf(mine)) { const got = await window.Read178.label(x); if (suppDraft !== mine) return; if (got.ok) { mine.busy = false; const n = got.n, was = { brand: mine.brand, name: mine.name }; useLabel(mine, window.Read178.asLabel(got, mine.name || ''), 'Your phone read these numbers itself. Check them against the label, and add its name with “Change something”.'); Object.assign(mine, { brand: mine.brand || was.brand || '', name: mine.name || was.name || '' }); return n; } }
      }
      mine.busy = false; mine.note = (e && e.message) || 'Type what the label says.'; suppForm(mine, 'type'); return;
    }
    if (suppDraft !== mine) return;
    mine.busy = false;
    const qs = askList(r);
    if (!qs.length) { useLabel(mine, r); return; }
    // part of it couldn't be read: the AI's questions first, then a second read with the answers
    ask({ qs, img: mine.big, intro: "Part of the label couldn't be read. Tap an answer, or type your own.",
      done: async answers => {
        if (suppDraft !== mine) return;
        mine.busy = true; mine.again = true; suppForm(mine, 'reading');
        let r2;
        try { r2 = await readLabel(bigsOf(mine), answers); }
        catch (e) { if (suppDraft !== mine) return; useLabel(mine, r, r && r.label ? "It couldn't read the label again just now, so this is what it read the first time." : "It couldn't read the label again just now. Type what it says."); return; }
        if (suppDraft !== mine) return;
        mine.busy = false; useLabel(mine, r2 && r2.label ? r2 : r);
      },
      skip: () => { if (suppDraft === mine) useLabel(mine, r); },
      cancel: () => { if (suppDraft === mine) suppDraft = null; } });
  }
  ACT.kcSuppPicDel = el => {
    const d = suppDraft; if (!d || d.busy || !d.pics || d.pics.length < 2) return;
    d.pics.splice(+el.dataset.i, 1); d.thumb = d.pics[0].thumb; d.big = d.pics[0].big;
    readSuppPics(d);
  };
  // what the AI read (r = the server's answer), shown back for a yes or no; nothing usable: typing it in
  function useLabel(mine, r, note) {
    const L = (r && r.label) || {};
    const got = { brand: String(L.brand || '').slice(0, 40), name: String(L.product || L.name || '').slice(0, 60), serv: String(L.serving_label || L.serving || '').slice(0, 30), g: num(L.serving_g),
      kcal: num(L.kcal), p: num(L.protein != null ? L.protein : L.p), c: num(L.carbs != null ? L.carbs : L.c), f: num(L.fat != null ? L.fat : L.f), fib: num(L.fibre != null ? L.fibre : L.fiber != null ? L.fiber : L.fib), cr: num(L.creatine_g != null ? L.creatine_g : L.cr) };
    if (L.kind && KIND[L.kind]) got.kind = L.kind;
    mine.busy = false;
    if (got.brand || got.name || got.kcal || got.p || got.cr) { mine.read = got; Object.assign(mine, got); if (!mine.serv) mine.serv = '1 scoop'; mine.note = note || (labelDoubt(got) ? 'These numbers don’t add up (the calories are far from what the protein, carbs and fat give): check them against the label before you save.' : '') || (r && r.note ? String(r.note).slice(0, 200) : ''); suppForm(mine, 'confirm'); }
    else { mine.note = note || "The label couldn't be read from that photo. Type what it says, or try a sharper photo of the nutrition table."; suppForm(mine, 'type'); }
  }
  function suppFromOff(p) {
    const d = Object.assign(suppDraft || { kind: 'protein' }, { code: p.code, brand: p.brand, name: p.product || p.name });
    const per = p.perServ && p.perServ.kcal != null ? p.perServ : null, k = per ? 1 : p.servG > 0 ? p.servG / 100 : null;
    const v = per || (k && p.per100 ? times(p.per100, k) : null);
    d.serv = p.serv ? (/scoop/i.test(p.serv) ? p.serv : '1 serving (' + p.serv + ')') : '1 scoop'; if (p.servG > 0) d.g = r1(p.servG);
    if (v) { d.kcal = Math.round(v.kcal || 0); d.p = r1(v.p); d.c = r1(v.c); d.f = r1(v.f); d.fib = r1(v.fib); }
    d.read = v ? { brand: d.brand, name: d.name, serv: d.serv, g: d.g, kcal: d.kcal, p: d.p, c: d.c, f: d.f, fib: d.fib, cr: d.cr || 0 } : null;
    d.note = v ? 'From Open Food Facts.' : "Open Food Facts knows this product but not what one serving holds. Type it from the label.";
    suppDraft = d; suppForm(d, v ? 'confirm' : 'type');
  }
  // mode: reading (the AI is reading the photo) · confirm (show what was read: right or not?) · type (a form to fill in or correct)
  function suppForm(d, mode) {
    suppDraft = d; const keep = d, im = d.big || d.thumb || (d.pic ? S.loadPhoto(d.pic) : '');      // the big picture to check against; only the thumbnail is kept
    const kindRow = `<div class="row" style="gap:8px;flex-wrap:wrap">${Object.entries(KIND).map(([v, nm]) => `<button class="chip ${d.kind === v ? 'on' : ''}" data-act="kcSuppKind" data-v="${v}">${nm}</button>`).join('')}</div>`;
    let body;
    if (mode === 'reading') body = `<div class="kc-ai">${A.aiWait(d.again ? 'Reading the label again with your answers…' : 'Reading the label…', 'Brand, serving size and what one serving holds.')}</div>`;
    else if (mode === 'confirm') {
      const r = d.read || d, line = (k, label, unit) => (num(r[k]) > 0 ? `<div class="kc-read-r"><span>${label}</span><b>${g1(num(r[k]))}${unit}</b></div>` : '');
      body = `<p class="small mt8">${d.code && !d.thumb ? 'Found it' : 'This is what the label says'}. <b>Is it right?</b></p>
        <div class="kc-read"><div class="kc-read-h"><b>${esc(suppName(r) || 'Your supplement')}</b><span class="xs muted">${esc(KIND[d.kind] || '')}</span></div>
          <div class="kc-read-r"><span>One serving</span><b>${esc(r.serv || '1 scoop')}${num(r.g) > 0 ? ` · ${g1(num(r.g))} g` : ''}</b></div>
          ${line('kcal', 'Calories', ' kcal')}${line('p', 'Protein', ' g')}${line('c', 'Carbs', ' g')}${line('f', 'Fat', ' g')}${line('fib', 'Fibre', ' g')}${line('cr', 'Creatine', ' g')}</div>
        ${d.note ? `<p class="xs dim mt8">${esc(d.note)}</p>` : ''}
        <div class="row mt16" style="gap:8px"><button class="btn grow" data-act="kcSuppNo">No, I'll type it</button><button class="btn grow" data-act="kcSuppFix">Change something</button></div>
        <button class="btn primary block mt8" data-act="kcSuppYes">Yes, save it</button>`;
    } else {
      const fld = ([id, k, label]) => { const u = k === 'kcal' ? 'kcal' : 'g'; return `<div class="grow">${A.fl({ id, kind: 'num', label: label.replace(/\s*\((g|kcal)\)\s*$/i, ''), value: num(d[k]) > 0 ? g1n(num(d[k])) : '', suffix: u })}</div>`; };
      body = `${d.note ? `<p class="xs ${d.read ? 'dim' : 'muted'} mt8">${esc(d.note)}</p>` : ''}
        <label class="lbl mt12">What is it</label>${kindRow}
        <div class="row fl-row mt12"><div class="grow">${A.fl({ id: 'spBrand', label: 'Brand', value: d.brand || '', ph: 'e.g. MuscleBlaze', attrs: 'maxlength="40"' })}</div><div class="grow">${A.fl({ id: 'spName', label: 'Product', value: d.name || '', ph: 'e.g. Biozyme Whey', attrs: 'maxlength="60"' })}</div></div>
        <div class="row fl-row"><div class="grow">${A.fl({ id: 'spServ', label: 'One serving is', value: d.serv || '1 scoop', ph: '1 scoop', attrs: 'maxlength="30"' })}</div><div class="grow">${A.fl({ id: 'spG', label: 'It weighs', kind: 'num', value: num(d.g) > 0 ? g1n(num(d.g)) : '', suffix: 'g', ph: 'e.g. 33' })}</div></div>
        <p class="xs muted mt12">What one serving holds (the label's “per serving” column):</p>
        <div class="row fl-row">${SFIELDS.slice(0, 2).map(fld).join('')}</div>
        <div class="row fl-row">${SFIELDS.slice(2, 5).map(fld).join('')}</div>
        <div class="row fl-row">${fld(SFIELDS[5])}<div class="grow"></div></div>
        <div class="row mt16">${d.id ? `<button class="btn danger" data-act="kcSuppDel">Delete</button>` : `<button class="btn" data-act="closeSheet">Cancel</button>`}<button class="btn primary grow" data-act="kcSuppSave">Save and pin it</button></div>`;
    }
    const pics = !d.id && d.pics && d.pics.length ? d.pics : null, more = pics && mode !== 'reading' && pics.length < 4;
    const head = pics && pics.length > 1 ? photoStrip(pics, { what: 'Photo', del: mode === 'reading' ? '' : 'kcSuppPicDel', add: more ? 'kcSuppMore' : '', addText: 'Add a photo' })
      : im ? `<img class="kc-shot kc-pack" src="${im}" alt="The packet">${more ? `<button class="kc-addpic" data-act="kcSuppMore">+ Add another photo of the pack <span class="xs muted">· the front and the back are read together</span></button>` : ''}` : '';
    A.openSheet(`<h2>${d.id ? 'Change supplement' : mode === 'confirm' ? 'Check the label' : 'Your supplement'}</h2>${head}${body}`,
      null, () => { if (mode === 'reading' && suppDraft === keep && keep.busy) suppDraft = null; });      // closed while reading: the answer is dropped
  }
  ACT.kcSuppMore = () => ACT.kcSuppPhoto({ dataset: { more: '1' } });
  ACT.kcSuppYes = () => { if (!suppDraft) return; saveSupp(Object.assign({}, suppDraft, suppDraft.read || {}), true); };
  ACT.kcSuppFix = () => { if (suppDraft) suppForm(suppDraft, 'type'); };
  ACT.kcSuppNo = () => { if (!suppDraft) return; for (const k of ['kcal', 'p', 'c', 'f', 'fib', 'cr', 'g']) delete suppDraft[k]; suppDraft.read = null; suppDraft.note = 'Type the numbers from the label: the “per serving” column.'; suppForm(suppDraft, 'type'); };
  ACT.kcSuppSave = () => {
    const d = suppDraft; if (!d) return;
    const v = id => num(($('#' + id) || {}).value), t = id => String(($('#' + id) || {}).value || '').trim();
    const o = Object.assign({}, d, { brand: t('spBrand').slice(0, 40), name: t('spName').slice(0, 60), serv: (t('spServ') || '1 scoop').slice(0, 30), g: v('spG') });
    SFIELDS.forEach(([id, k]) => { o[k] = v(id); });
    if (!o.brand && !o.name) { A.fieldErr('spBrand', 'Type its brand or name.'); return; }
    if (o.kind === 'creatine' && !(o.cr > 0) && o.g > 0) o.cr = o.g;          // a scoop of creatine is creatine
    const idOf = k => (SFIELDS.find(f => f[1] === k) || [])[0];
    if (!(o.kcal > 0) && !(o.p > 0) && !(o.cr > 0)) { A.fieldErr(o.kind === 'creatine' ? idOf('cr') || 'spG' : idOf('kcal') || 'spG', o.kind === 'creatine' ? 'Type how many grams of creatine one serving has.' : 'Type its calories and protein per serving.'); return; }
    { const big = []; if (o.kcal > 2000) big.push([idOf('kcal'), "That number doesn't look right."]); if (o.p > 200) big.push([idOf('p'), "That number doesn't look right."]); if (o.cr > 50) big.push([idOf('cr'), "That number doesn't look right."]); if (o.g > 1000) big.push(['spG', "That number doesn't look right."]); if (big.length) { A.fieldErrs(big.filter(b => b[0])); return; } }
    saveSupp(o, false);
  };
  function saveSupp(o, confirmed) {
    const sp = { id: o.id || S.uid(), kind: KIND[o.kind] ? o.kind : 'other', brand: String(o.brand || '').slice(0, 40), name: String(o.name || '').slice(0, 60), serv: String(o.serv || '1 scoop').slice(0, 30), pin: true };
    for (const k of ['g', 'kcal', 'p', 'c', 'f', 'fib', 'cr']) { const x = num(o[k]); if (x > 0) sp[k] = k === 'kcal' ? Math.round(x) : r1(x); }
    if (!sp.brand && !sp.name) sp.name = KIND[sp.kind];
    if (o.code) sp.code = String(o.code);
    if (confirmed) sp.ok = 1;
    if (o.thumb) { const id = 'supp-' + sp.id; if (S.savePhoto(id, o.thumb) !== false) sp.pic = id; } else if (o.pic) sp.pic = o.pic;
    const i = D.supps.findIndex(x => x.id === sp.id); if (i >= 0) D.supps[i] = Object.assign({}, D.supps[i], sp); else D.supps.push(sp);
    S.save(true); suppDraft = null; A.closeSheet(); toast(`${suppName(sp)} pinned: tap it to add a serving`); redraw();
  }
  ACT.kcSuppEdit = (el, e) => { if (e) e.stopPropagation(); const sp = D.supps.find(x => x.id === el.dataset.id); if (!sp) return; suppForm(JSON.parse(JSON.stringify(sp)), 'type'); };
  ACT.kcSuppDel = () => {
    const d = suppDraft; if (!d || !d.id) return; const i = D.supps.findIndex(x => x.id === d.id); if (i < 0) return;
    const sp = D.supps.splice(i, 1)[0]; S.save(true); suppDraft = null; A.closeSheet(); redraw();
    undoToast(suppName(sp) + ' unpinned', () => { D.supps.splice(Math.min(i, D.supps.length), 0, sp); S.save(true); redraw(); });
  };
  // one tap: one serving, now (or in the usual meal on another day), with a way back
  ACT.kcSuppAdd = el => {
    const sp = D.supps.find(x => x.id === el.dataset.id); if (!sp) return;
    const t0 = day0(), meal = isToday(t0) ? mealAt(Date.now()) : 'b', e = log(entryOf(suppFood(sp), 1, 0, meal, stampMeal(meal, t0)));
    try { if (S.isAndroid && window.Android && window.Android.vibrate) window.Android.vibrate(8); } catch (x) { }
    redraw();
    undoToast(`${suppName(sp)}: ${sp.serv || '1 serving'} added${sp.kind === 'creatine' ? '' : ` · ${g1(num(sp.p))} g protein`}`, () => { D.food = D.food.filter(x => x.id !== e.id); S.save(true); redraw(); });
  };

  // v1.12: the − on a pinned card takes one serving back from the day shown: from the latest one first, with a way back
  ACT.kcSuppLess = (el, ev) => {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const sp = D.supps.find(x => x.id === el.dataset.id); if (!sp) return;
    const t0 = day0(), t1 = (() => { const x = new Date(t0); x.setDate(x.getDate() + 1); return x.getTime(); })(), fid = supId(sp.id);
    const e = D.food.filter(x => x.fid === fid && x.t >= t0 && x.t < t1).sort((a, b) => b.t - a.t)[0]; if (!e) return;
    const was = JSON.parse(JSON.stringify(e)), food = suppFood(sp), grams = e.un === 'g', one = grams ? num(sp.g) : 1, q = num(e.q) || 1;
    if (q - one > 0.001) {                                       // two scoops in one go: one scoop less
      const ui = Math.max(0, food.units.findIndex(u => u.label === e.un)), ne = entryOf(food, q - one, ui, e.meal, e.t);
      for (const k of ['kcal', 'p', 'c', 'f', 'fib', 'cr', 'g']) { if (ne[k] != null) e[k] = ne[k]; else delete e[k]; }
      e.q = ne.q; e.per = ne.per; S.save(true);
    } else { D.food = D.food.filter(x => x !== e); S.save(true); }
    try { if (S.isAndroid && window.Android && window.Android.vibrate) window.Android.vibrate(8); } catch (x) { }
    redraw();
    undoToast(`${suppName(sp)}: one ${String(sp.serv || 'serving').replace(/^1\s+/, '')} taken back`, () => { const i = D.food.findIndex(x => x.id === was.id); if (i >= 0) D.food[i] = was; else D.food.push(was); S.save(true); redraw(); });
  };

  // =====================================================================================================
  // When the AI can't tell (v1.8.1): it asks up to 3 questions with tap answers, then reads the photo again with
  // them. A choice can be typed instead ("Other…"), and "Skip, just guess" keeps its first guess.
  // Used by meal photos (calories.js) and label photos (below).
  // =====================================================================================================
  const ASK = 3;
  let asking = null;        // { qs, ans: [{ on: [choice indexes], other, typing }], done(answers), skip(), cancel(), moved }
  const clean = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
  // the questions in the server's answer, checked again here: at most 3, each with up to 4 different choices
  function askList(r) {
    const out = [], qs = r && Array.isArray(r.questions) ? r.questions : [];
    for (const x of qs) {
      const q = clean(x && (x.q || x.question), 160); if (!q) continue;
      const options = [], seen = new Set();
      for (const o of Array.isArray(x.options) ? x.options : []) {
        const t = clean(typeof o === 'object' && o ? o.label || o.text : o, 50), k = t.toLowerCase();
        if (!t || seen.has(k) || /^(other|others|something else|not sure|don'?t know|skip)\b/i.test(t)) continue;
        seen.add(k); options.push(t); if (options.length === 4) break;
      }
      out.push({ q, options, multi: !!x.multi && options.length > 1 });
      if (out.length === ASK) break;
    }
    return out;
  }
  function askOne(a, i) {
    const x = a.qs[i], s = a.ans[i];
    return `<div class="kc-q" data-qi="${i}"><div class="kc-q-t">${a.qs.length > 1 ? `<span class="kc-q-n">${i + 1}</span>` : ''}<span>${esc(x.q)}${x.multi ? ' <span class="xs dim">(pick any)</span>' : ''}</span></div>
      <div class="kc-q-o">${x.options.map((o, j) => `<button class="chip${s.on.includes(j) ? ' on' : ''}" data-act="kcQPick" data-qi="${i}" data-oi="${j}" aria-pressed="${s.on.includes(j)}">${esc(o)}${j === 0 && x.options.length > 1 && window.__do179 !== false ? '<i class="rec9">Most likely</i>' : ''}</button>`).join('')}${x.options.length ? `<button class="chip${s.typing ? ' on' : ''}" data-act="kcQOther" data-qi="${i}" aria-pressed="${s.typing}">Other…</button>` : ''}</div>
      <input class="input mt8${s.typing ? '' : ' hidden'}" data-kq="${i}" maxlength="80" placeholder="Type your answer" value="${esc(s.other)}" enterkeyhint="done" autocomplete="off"></div>`;
  }
  // o: { qs, img, title, intro, done(answers), skip(), cancel() }
  function ask(o) {
    const a = asking = { qs: o.qs, ans: o.qs.map(x => ({ on: [], other: '', typing: !x.options.length })), done: o.done, skip: o.skip, cancel: o.cancel, moved: false };
    const nw = window.__calm !== false, one = nw && o.qs.length === 1;          // 1.43: one question, said shortly
    A.openSheet(`<h2>${esc(o.title || (one ? 'One quick question' : 'A few quick questions'))}</h2>${o.img ? `<img class="kc-shot kc-ask-img" src="${o.img}" alt="Your photo">` : ''}
      <p class="small muted mt8">${esc(o.intro || (one ? (o.qs[0].multi ? 'Tap what fits, or skip.' : 'Tap an answer, or skip.') : "The AI couldn't tell everything from the photo. Tap an answer, or type your own."))}</p>
      <div id="kcQs">${a.qs.map((x, i) => askOne(a, i)).join('')}</div>
      <div class="row mt16" style="gap:8px"><button class="btn grow" data-act="kcQSkip">Skip, just guess</button><button class="btn primary grow" data-act="kcQDone">Done</button></div>`,
      s => s.querySelector('.panel').addEventListener('input', e => { const t = e.target, i = t && t.dataset ? t.dataset.kq : null; if (i == null || asking !== a || !a.ans[+i]) return; a.ans[+i].other = t.value; }),
      () => { if (asking === a && !a.moved) { asking = null; if (a.cancel) a.cancel(); } });       // closed: nothing is logged
  }
  function askRedraw(a, i, focus) {
    const el = document.querySelector(`#kcQs .kc-q[data-qi="${i}"]`); if (!el) return;
    el.outerHTML = askOne(a, i);
    if (focus) { const inp = document.querySelector(`#kcQs [data-kq="${i}"]`); if (inp) { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { } } }
  }
  ACT.kcQPick = el => {
    const a = asking, i = +el.dataset.qi, j = +el.dataset.oi; if (!a || !a.qs[i]) return;
    const s = a.ans[i];
    if (a.qs[i].multi) s.on = s.on.includes(j) ? s.on.filter(x => x !== j) : s.on.concat(j).sort((p, q) => p - q);
    else { s.on = s.on.length === 1 && s.on[0] === j ? [] : [j]; s.typing = false; }      // one answer: tapping it again clears it
    askRedraw(a, i);
    // 1.43: the only question, with one answer: tapped, it goes straight on (a moment to see it picked)
    if (window.__calm !== false && a.qs.length === 1 && !a.qs[i].multi && s.on.length === 1) setTimeout(() => { if (asking === a && a.ans[i].on.length === 1) ACT.kcQDone(); }, 220);
  };
  ACT.kcQOther = el => {
    const a = asking, i = +el.dataset.qi; if (!a || !a.qs[i]) return;
    const s = a.ans[i]; s.typing = !s.typing; if (s.typing && !a.qs[i].multi) s.on = [];
    askRedraw(a, i, s.typing);
  };
  // [{ q, a }]: the choices picked and anything typed; nothing → "Not sure"
  function answersOf(a) {
    return a.qs.map((x, i) => {
      const s = a.ans[i], typed = s.typing ? clean(s.other, 80) : '';
      return { q: x.q, a: s.on.map(j => x.options[j]).filter(Boolean).concat(typed ? [typed] : []).join(', ') || 'Not sure' };
    });
  }
  ACT.kcQDone = () => {
    const a = asking; if (!a) return;
    const ans = answersOf(a); a.moved = true; asking = null;
    if (ans.every(x => x.a === 'Not sure')) a.skip(); else a.done(ans);        // nothing answered: the first guess, without a second read
  };
  ACT.kcQSkip = () => { const a = asking; if (!a) return; a.moved = true; asking = null; a.skip(); };

  // =====================================================================================================
  // Press and hold a food, then drag it to another meal (v1.8.1). Order inside a meal stays by time.
  // Touch: hold still ~0.42 s (moving first is a scroll); mouse on a laptop: hold the button down the same time.
  // 1.21, smoother: the page only scrolls once the food is carried towards the top or bottom edge, at the same speed on
  // a 60, 90 or 120 Hz screen; the meal under the finger comes from the cards' boxes, so the outline doesn't blink off in
  // the gaps between cards; a redraw meanwhile (a sync, say) keeps hold of the food; on letting go the meal it went to
  // stays put on the screen and the food glides into its place (or back where it was, when nothing changes).
  // =====================================================================================================
  const HOLD = 420, SLOP = 6;           // SLOP: under the phone's own 8 px, so a scroll that has begun never turns into a drag
  let dg = null;            // { row, id, from, ghost, x, y, x0, y0, y1, target, raf, on, pid, moved, last, acc }
  let dragDone = 0;         // the tap that ends a drag must not also open the food
  const dgCalm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const dgBuzz = ms => { try { if (S.isAndroid && window.Android && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const rowAt = el => (el && el.closest ? el.closest('#kcFood .kc-meal .list-item[data-act="kcInfo"]:not(.kc-left), #kcFood .kc-meal .list-item.kc-selrow.on') : null);
  const foodRow = id => [...document.querySelectorAll('#kcFood .kc-meal .list-item[data-act="kcInfo"], #kcFood .kc-meal .list-item.kc-selrow')].find(r => r.dataset.id === id) || null;
  const mealCard = m => document.querySelector(`#kcFood .kc-meal[data-meal="${m}"]`);
  // where the bottom bar starts: nothing under it can take a drop, and the bottom scroll zone ends there
  const viewBottom = () => { const n = document.getElementById('nav'); if (n && !n.classList.contains('hidden')) { const r = n.getBoundingClientRect(); if (r.height > 0) return Math.min(window.innerHeight, r.top); } return window.innerHeight; };
  function mealCardAt(y) {
    y = Math.min(y, viewBottom() - 1);
    let best = null, bd = Infinity;
    for (const c of document.querySelectorAll('#kcFood .kc-meal')) {
      const r = c.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) return c;
      const d = y < r.top ? r.top - y : y - r.bottom; if (d < bd) { bd = d; best = c; }
    }
    return bd <= 28 ? best : null;          // in the gap between two cards: the nearer one, so the outline never blinks off
  }
  function dragArm(row, x, y, pid) {
    dragStop(false);
    // 1.62 (15): a ticked row, held while ticking, takes every ticked food with it as one stack
    const fromSel = row.classList.contains('kc-selrow'), ids = fromSel ? selList().map(e => e.id) : [row.dataset.id];
    dg = { row, id: row.dataset.id, ids, fromSel, stack: fromSel && ids.length > 1, from: row.closest('.kc-meal').dataset.meal, x, y, x0: x, y0: y, on: false, pid };
    dg.t = setTimeout(dragLift, HOLD);
  }
  // can the dragged food(s) go to this meal? one food: any other meal; a stack: any meal that doesn't already hold all of them
  const dgCan = m => !!m && (dg.stack ? dg.ids.some(i => { const e = D.food.find(x => x.id === i); return e && mealOf(e) !== m; }) : m !== dg.from);
  // the stack: the held row on top, two more ticked rows under it (they fly in from where they are), and a count
  function stackGhost(r) {
    const g = document.createElement('div'); g.className = 'kc-ghost kc-stack'; g.setAttribute('aria-hidden', 'true');
    g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
    const layers = [dg.row].concat(dg.ids.filter(i => i !== dg.id).map(foodRow).filter(Boolean).slice(0, 2)), calm = dgCalm(), fin = [];
    layers.forEach((src, k) => {
      const c = src.cloneNode(true); c.className = 'list-item kc-sk'; ['data-act', 'data-id', 'tabindex', 'role', 'aria-checked', 'aria-selected'].forEach(a => c.removeAttribute(a));
      const tick = c.querySelector('.kc-tick'); if (tick) tick.remove();
      c.style.zIndex = String(3 - k);
      const to = `translateY(${7 * k}px) scale(${1 - 0.04 * k})`, dy = src.getBoundingClientRect().top - r.top;
      c.style.transform = calm || !k ? to : `translateY(${dy}px)`; c.style.opacity = String(1 - 0.08 * k);
      g.appendChild(c); fin.push([c, to]);
    });
    const n = document.createElement('span'); n.className = 'kc-stack-n'; n.textContent = String(dg.ids.length); g.appendChild(n);
    const to = document.createElement('span'); to.className = 'kc-ghost-to'; g.appendChild(to);
    document.body.appendChild(g);
    if (!calm) { void g.offsetWidth; fin.forEach(([c, t]) => { c.style.transition = 'transform .2s cubic-bezier(.2, .8, .2, 1)'; c.style.transform = t; }); }
    return g;
  }
  function dragLift() {
    if (!dg || dg.on || !document.body.contains(dg.row)) { dragStop(false); return; }
    const r = dg.row.getBoundingClientRect();
    let g;
    if (dg.stack) g = stackGhost(r);
    else {
      g = dg.row.cloneNode(true);
      g.classList.add('kc-ghost'); g.style.transition = 'none'; g.removeAttribute('data-act'); g.removeAttribute('tabindex'); g.removeAttribute('role'); g.setAttribute('aria-hidden', 'true');
      g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; g.style.width = r.width + 'px';
      const to = document.createElement('span'); to.className = 'kc-ghost-to'; g.appendChild(to);          // "→ Lunch" while over another meal
      document.body.appendChild(g);
    }
    Object.assign(dg, { ghost: g, on: true, target: dg.stack ? null : dg.from, y1: dg.y, lx: dg.x, ly: dg.y, armed: !dg.stack, moved: false, last: 0, acc: 0 });
    dg.row.classList.add('kc-lift'); if (dg.stack) dg.ids.forEach(i => { const x = foodRow(i); if (x) x.classList.add('kc-lift'); });
    document.body.classList.add('kc-dragging');
    dgBuzz(15);
    dragPaint(); dg.raf = requestAnimationFrame(dragTick);
  }
  function dragPaint() {
    if (!dg || !dg.on) return;
    dg.ghost.style.transform = `translate3d(0, ${dg.y - dg.y0}px, 0) scale(1.03)`;
    if (!dg.armed) {          // a stack held still, then let go, goes back: it only chooses a meal once it has been carried a little
      if (Math.abs(dg.x - dg.lx) <= 14 && Math.abs(dg.y - dg.ly) <= 14) return;
      dg.armed = true;
    }
    const card = mealCardAt(dg.y), meal = card ? card.dataset.meal : null;
    if (meal === dg.target && (!card || !dgCan(meal) || card.classList.contains('kc-drop'))) return;
    const other = !!card && dgCan(meal), changed = meal !== dg.target;
    dg.target = meal;
    document.querySelectorAll('#kcFood .kc-meal.kc-drop').forEach(c => { if (c !== card || !other) c.classList.remove('kc-drop'); });
    if (other) { card.classList.add('kc-drop'); if (changed) dgBuzz(6); }
    const to = dg.ghost.querySelector('.kc-ghost-to'); if (to) to.textContent = other ? '→ ' + MEAL_NAME[meal] : '';
  }
  function dragTick(now) {
    if (!dg || !dg.on) return;
    const dt = dg.last ? Math.min(48, Math.max(0, now - dg.last)) : 16; dg.last = now;
    if (!dg.moved && Math.abs(dg.y - dg.y1) > 14) dg.moved = true;           // nothing scrolls until the food is really carried
    const bot = viewBottom(), zone = Math.min(110, bot * 0.16);
    let v = 0;                                                                // px a second; up is negative
    if (dg.moved) {
      // only towards the way the food went: lifted low on the screen and carried up, the page doesn't run downwards
      if (dg.y < zone && dg.y < dg.y1 - 6) v = -Math.min(1, (zone - dg.y) / zone);
      else if (dg.y > bot - zone && dg.y > dg.y1 + 6) v = Math.min(1, (dg.y - (bot - zone)) / zone);
      v = v ? Math.sign(v) * (140 + 1060 * v * v) : 0;
    }
    if (v) {
      dg.acc += v * dt / 1000;
      const step = dg.acc < 0 ? Math.ceil(dg.acc) : Math.floor(dg.acc);
      if (step) { const sy = window.scrollY; window.scrollBy(0, step); dg.acc -= step; if (window.scrollY === sy) dg.acc = 0; }
    } else dg.acc = 0;
    dragPaint(); dg.raf = requestAnimationFrame(dragTick);
  }
  // the ghost glides onto a row's place, then goes; with "reduce motion" it simply goes
  function settle(g, row, done) {
    if (!g) { if (done) done(); return; }
    const r = row && document.body.contains(row) ? row.getBoundingClientRect() : null;
    let fin = false; const end = () => { if (fin) return; fin = true; g.remove(); if (done) done(); };
    if (!r || !r.height || dgCalm()) { end(); return; }
    g.style.transition = 'transform .17s cubic-bezier(.2, .8, .2, 1), box-shadow .17s';
    g.style.transform = `translate3d(0, ${r.top - (parseFloat(g.style.top) || 0)}px, 0) scale(1)`; g.style.boxShadow = 'none';
    g.addEventListener('transitionend', end, { once: true }); setTimeout(end, 220);
  }
  function dragStop(commit) {
    if (!dg) return; const d = dg; dg = null;
    clearTimeout(d.t); cancelAnimationFrame(d.raf);
    if (!d.on) return;
    dragDone = Date.now();
    document.body.classList.remove('kc-dragging');
    document.querySelectorAll('#kcFood .kc-meal.kc-drop').forEach(c => c.classList.remove('kc-drop'));
    const stackOk = d.stack ? d.armed && d.ids.some(i => { const e = D.food.find(x => x.id === i); return e && mealOf(e) !== d.target; }) : d.target !== d.from;
    if (commit && d.target && MEAL_NAME[d.target] && stackOk) { moveTo(d.fromSel ? d.ids : d.id, d.target, d.ghost, d.row); return; }
    const row = document.body.contains(d.row) ? d.row : foodRow(d.id);          // let go over its own meal (or nowhere): it floats back
    settle(d.ghost, row, () => { document.querySelectorAll('#kcFood .kc-lift').forEach(x => x.classList.remove('kc-lift')); if (d.row) d.row.classList.remove('kc-lift'); });
  }
  // `id` is one food's id, or a list of ids (a stack from select mode: they all go, and select mode ends)
  function moveTo(id, meal, ghost, oldRow) {
    const ids = Array.isArray(id) ? id : [id], es = ids.map(i => D.food.find(x => x.id === i)).filter(Boolean), e = es[0];
    if (!e) { if (ghost) ghost.remove(); return; }
    if (oldRow) oldRow.classList.remove('kc-lift'); document.querySelectorAll('#kcFood .kc-lift').forEach(x => x.classList.remove('kc-lift'));
    const tops = {}; MEALS.forEach(([k]) => { const c = mealCard(k); if (c) tops[k] = c.getBoundingClientRect().top; });
    const was = es.map(x => [x, x.meal]); es.forEach(x => { x.meal = meal; }); if (Array.isArray(id)) sel = null; S.save(true); redraw();
    // the meal it went to stays where it was on the screen, however much the meals above it grew or shrank
    const c1 = mealCard(meal);
    if (c1 && tops[meal] != null) { const dy = c1.getBoundingClientRect().top - tops[meal]; if (Math.abs(dy) > 0.5) window.scrollBy(0, dy); }
    // the other meals slide to their new places instead of jumping there
    if (!dgCalm()) MEALS.forEach(([k]) => {
      const c = mealCard(k); if (!c || tops[k] == null || k === meal) return;
      const dy = tops[k] - c.getBoundingClientRect().top; if (Math.abs(dy) < 1 || Math.abs(dy) > window.innerHeight) return;
      c.style.transition = 'none'; c.style.transform = `translateY(${dy}px)`; void c.offsetWidth;
      c.style.transition = 'transform .2s cubic-bezier(.2, .8, .2, 1)'; c.style.transform = '';
      setTimeout(() => { c.style.transition = ''; }, 260);
    });
    const row = foodRow(e.id);
    if (row && ghost) { row.classList.add('kc-landing'); settle(ghost, row, () => row.classList.remove('kc-landing')); }
    else if (ghost) ghost.remove();
    undoToast(`${es.length === 1 ? e.name : es.length + ' foods'} moved to ${MEAL_NAME[meal].toLowerCase()}`, () => { was.forEach(([z, w]) => { const x = D.food.find(y => y.id === z.id); if (!x) return; if (w) x.meal = w; else delete x.meal; }); S.save(true); redraw(); });
  }
  // the one-tap way, from a food's details (1.21): no dragging needed, and TalkBack can do it too
  ACT.kcMoveTo = el => {
    const id = el.dataset.id, m = el.dataset.v, e = D.food.find(x => x.id === id);
    if (!e || !MEAL_NAME[m] || mealOf(e) === m) return;
    infoId = null; A.closeSheet(); moveTo(id, m);
  };
  // touch. The finger's events keep going to the element it first touched, even after a redraw has taken that element
  // off the page, and from there they no longer reach the document; so they are also listened for on that element (1.21).
  let tEl = null;
  function tMove(e) {
    if (e.__kc) return; e.__kc = true;
    if (!dg || dg.pid !== 'touch') return;
    const t = e.touches[0]; if (!t) return; dg.x = t.clientX; dg.y = t.clientY;
    if (!dg.on) {          // still deciding: moving first, or the page already scrolling, means a scroll and not a drag
      if (!e.cancelable || Math.abs(dg.x - dg.x0) > SLOP || Math.abs(dg.y - dg.y0) > SLOP) dragStop(false);
      return;
    }
    if (e.cancelable) e.preventDefault();          // the food is held: the page must not scroll under the finger as well
  }
  function tEnd(e) {
    if (e.__kc) return; e.__kc = true;
    if (dg && dg.pid === 'touch') { if (e.changedTouches[0] && dg.on) { dg.x = e.changedTouches[0].clientX; dg.y = e.changedTouches[0].clientY; dragPaint(); } if (dg.on && e.cancelable) e.preventDefault(); dragStop(true); }
    untouch();
  }
  function tCancel(e) { if (e.__kc) return; e.__kc = true; if (dg && dg.pid === 'touch') dragStop(false); untouch(); }
  function untouch() { if (!tEl) return; tEl.removeEventListener('touchmove', tMove); tEl.removeEventListener('touchend', tEnd); tEl.removeEventListener('touchcancel', tCancel); tEl = null; }
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { dragStop(false); return; }
    const row = rowAt(e.target); if (!row) return;
    untouch(); tEl = e.target;
    tEl.addEventListener('touchmove', tMove, { passive: false }); tEl.addEventListener('touchend', tEnd); tEl.addEventListener('touchcancel', tCancel);
    dragArm(row, e.touches[0].clientX, e.touches[0].clientY, 'touch');
  }, { passive: true });
  document.addEventListener('touchmove', tMove, { passive: false });          // (also what lets a held food stop the page scrolling)
  document.addEventListener('touchend', tEnd);
  document.addEventListener('touchcancel', tCancel);
  // mouse (the laptop copy)
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const row = rowAt(e.target); if (!row) return;
    dragArm(row, e.clientX, e.clientY, 'mouse');
  });
  document.addEventListener('pointermove', e => {
    if (!dg || dg.pid !== 'mouse' || e.pointerType !== 'mouse') return;
    dg.x = e.clientX; dg.y = e.clientY;
    if (!dg.on) { if (Math.abs(dg.x - dg.x0) > SLOP || Math.abs(dg.y - dg.y0) > SLOP) dragStop(false); return; }
    e.preventDefault();
  });
  document.addEventListener('pointerup', e => { if (dg && dg.pid === 'mouse' && e.pointerType === 'mouse') { dg.x = e.clientX; dg.y = e.clientY; dragPaint(); dragStop(true); } });
  document.addEventListener('click', e => { if (Date.now() - dragDone < 350 && rowAt(e.target)) { e.stopPropagation(); e.preventDefault(); dragDone = 0; } }, true);
  document.addEventListener('contextmenu', e => { if (rowAt(e.target)) e.preventDefault(); });       // a long press shows no menu
  document.addEventListener('dragstart', e => { if (rowAt(e.target)) e.preventDefault(); });        // nor starts the phone's own picture drag
  const after9 = A.afterRender;
  A.afterRender = name => {
    if (after9) after9(name);
    if (!dg || document.body.contains(dg.row)) return;
    const row = dg.on && name === 'calories' ? foodRow(dg.id) : null;          // drawn again mid-drag: keep hold of the same food
    if (!row) { dragStop(false); return; }
    dg.row = row; row.classList.add('kc-lift'); dg.target = undefined; dragPaint();
  };

  if (window.__recount !== false) setTimeout(() => { recount(); }, 2500);       // v1.14: past photo meals and typed foods, once (tests: __recount)
  // 1.35.2: Popular starts with what people here eat most days (it was A to Z: Ada pradhaman, Adai…), then the other Indian
  // dishes, then the rest, each name once
  const POP_TOP = ['chapati/roti', 'rice, white, cooked', 'dal', 'egg, whole, boiled', 'toned milk', 'curd (dahi)', 'banana, raw', 'idli', 'plain dosa', 'poha', 'upma',
    'paneer (cottage cheese)', 'chicken breast, grilled', 'chicken curry', 'sambar', 'plain parantha', 'egg omelet or scrambled', 'chai (milk tea', 'filter coffee', 'oatmeal porridge',
    'whey protein powder', 'peanut butter', 'almonds', 'apple, raw', 'kidney bean curry', 'chickpeas curry', 'soya chunks curry', 'chicken biryani', 'curd rice', 'masala dosa',
    'palak paneer', 'butter chicken', 'bread, wheat', 'buttermilk', 'sweet potato, boiled', 'potato, boiled', 'creatine monohydrate'];
  let popMemo = null;
  function popList() {
    if (popMemo && popMemo.db === DB) return popMemo.l;
    const all = DB.list.filter(x => x.pop), seen = new Set(), out = [], low = x => x.name.toLowerCase();
    const take = x => { const k = low(x); if (seen.has(k)) return; seen.add(k); out.push(x); };
    for (const t of POP_TOP) { const x = all.find(y => low(y) === t) || all.find(y => low(y).startsWith(t)); if (x) take(x); }
    all.slice().sort((a, b) => (a.cu === 0) - (b.cu === 0) || (a.key < b.key ? 1 : -1)).reverse().forEach(take);
    popMemo = { db: DB, l: out }; return out;
  }

  // ---------------------------------------------------------------- 1.47 (75): favourite foods: ☆, the strip, changing them
  ACT.kcStar = el => {
    const f = shown[+el.dataset.i]; if (!f) return;
    const k = key(f), at = favs().indexOf(k), x0 = favX()[k] ? JSON.parse(JSON.stringify(favX()[k])) : null, on = favToggle(k);
    if (add && $('#kcList')) paint();
    const b = document.querySelector(`#kcList .kc-starb[data-i="${el.dataset.i}"]`); if (b) b.focus();
    if (on) toast('Kept in favourites: on top of Recent');
    else undoToast(`${f.name} taken out of favourites`, () => { const l = favs(); if (!l.includes(k)) { l.splice(Math.max(0, Math.min(at, l.length)), 0, k); if (x0) favX()[k] = x0; S.save(true); } if (add && $('#kcList')) paint(); });
  };
  ACT.kcFavAdd = el => {
    if (!add || add.recipe) return;
    const k = el.dataset.k, f = favBase(k), e0 = f ? favEntry(k, add.meal || mealNow()) : null; if (!e0) return;
    const e = log(e0); kept(e, f.name); redraw();
    const c = document.querySelector(`.kc-favchip[data-k="${CSS.escape(k)}"]`); if (c && window.Glow) window.Glow(c);
  };
  // the list: tap one to change it; press and hold (or ≡) to move it, ↑ ↓ too
  let fvBack = null, fvDragged = 0, fv = null;          // fv: the favourite being changed: { k, m, ui, q, ownOn, ob (your numbers, in the food's own terms) }
  function favListHtml() {
    const ks = favs();
    if (!ks.length) return `<p class="small muted" style="padding:10px 4px">No favourites yet. In Add food, tap ☆ on any food to keep it.</p>`;
    const meal = mealNow();
    return ks.map(k => {
      const f = favFood(k), x = favX()[k] || {}, e = f ? favEntry(k, meal) : null;
      if (!e) return `<div class="row fv-row" data-k="${esc(k)}"><span class="fv-grip" aria-hidden="true">≡</span><div class="grow small muted">${esc(k.startsWith('n:') ? k.slice(2) : 'A food')}: no longer in the list</div><button class="btn sm" data-act="kcFvRemove" data-k="${esc(k)}">Remove</button></div>`;
      const nm = esc(f.name);
      return `<div class="row fv-row" data-k="${esc(k)}"><span class="fv-grip" aria-hidden="true">≡</span><div class="grow tap" data-act="kcFavOne" data-k="${esc(k)}" role="button" tabindex="0" aria-label="Change ${nm}" style="min-width:0"><div class="small kc-nm" style="font-weight:600">${nm}</div><div class="xs muted">${x.m === 'set' ? 'Set' : 'Same as last time'}: ${esc(favAmtText(e, f))} · ${n0(e.kcal)} kcal${x.own ? ' · your numbers' : ''}</div></div><button class="ib fv-mv" data-act="kcFavMove" data-k="${esc(k)}" data-d="-1" aria-label="Move ${nm} up">↑</button><button class="ib fv-mv" data-act="kcFavMove" data-k="${esc(k)}" data-d="1" aria-label="Move ${nm} down">↓</button></div>`;
    }).join('');
  }
  ACT.kcFavList = () => {
    if (!DB) { const l = $('#fvList'); if (l) l.innerHTML = '<p class="small muted"><span class="kc-spin"></span> Opening the food list…</p>'; loadDb().then(() => ACT.kcFavList()).catch(() => toast("The food list couldn't be opened")); return; }
    if ($('#kcList')) fvBack = 'add'; else if (!$('#fvEd') && !$('#fvList')) fvBack = null;
    fv = null;
    A.openSheet(`<h2>Favourite foods</h2><p class="small muted">Tap one to change what it adds, or to use your own calories and macros for it. Press and hold one (or drag ≡) to move it; ↑ ↓ work too. The first ones come first in Recent.</p>
      <div class="card mt12 fv-list" id="fvList">${favListHtml()}</div>
      <button class="btn primary block mt12" data-act="kcFavListDone">Done</button>`, mountFavList);
  };
  ACT.kcFavListDone = () => { fv = null; const b = fvBack; fvBack = null; if (b === 'add' && add) addSheet(); else A.closeSheet(); };
  ACT.kcFavMove = el => {
    const l = favs(), i = l.indexOf(el.dataset.k), j = i + (+el.dataset.d || 0); if (i < 0 || j < 0 || j >= l.length) return;
    l.splice(j, 0, l.splice(i, 1)[0]); S.save(true);
    const b = $('#fvList'); if (b) b.innerHTML = favListHtml();
    const n = document.querySelector(`.fv-mv[data-k="${CSS.escape(el.dataset.k)}"][data-d="${el.dataset.d}"]`); if (n) n.focus();
  };
  function mountFavList(sh) {
    const list = sh.querySelector('#fvList'); if (!list) return;
    let dg = null, hold = 0, armed = null;
    const rows = () => [...list.querySelectorAll('.fv-row')];
    const lift = row => { if (!row) return; dg = { row }; row.classList.add('fv-lift'); try { if (S.isAndroid && window.Android && window.Android.vibrate) window.Android.vibrate(15); } catch (x) { } };
    const moveTo = y => {
      const over = rows().find(r => { if (r === dg.row) return false; const b = r.getBoundingClientRect(); return y >= b.top && y <= b.bottom; }); if (!over) return;
      const b = over.getBoundingClientRect(); list.insertBefore(dg.row, y > b.top + b.height / 2 ? over.nextSibling : over);
    };
    const end = ok => {
      clearTimeout(hold); armed = null; if (!dg) return;
      dg.row.classList.remove('fv-lift'); dg = null; fvDragged = Date.now();
      if (!ok) { list.innerHTML = favListHtml(); return; }
      const ks = rows().map(r => r.dataset.k), l = favs(), rest = l.filter(k => !ks.includes(k));
      l.splice(0, l.length, ...ks, ...rest); S.save(true);
    };
    // ≡ lifts at once (a mouse too)
    list.addEventListener('pointerdown', e => { const g = e.target.closest('.fv-grip'); if (!g || dg) return; e.preventDefault(); lift(g.closest('.fv-row')); if (dg) { dg.id = e.pointerId; document.addEventListener('pointermove', gMove); document.addEventListener('pointerup', gUp); document.addEventListener('pointercancel', gOff); } try { g.setPointerCapture(e.pointerId); } catch (x) { } });          // (1.78, 115: only its own finger moves it)
    const mine = e => dg && !dg.touch && e.pointerId === dg.id, gone = () => { document.removeEventListener('pointermove', gMove); document.removeEventListener('pointerup', gUp); document.removeEventListener('pointercancel', gOff); }, stop = ok => { gone(); if (list.isConnected) end(ok); else dg = null; };
    function gMove(e) { if (mine(e)) moveTo(e.clientY); } function gUp(e) { if (mine(e)) stop(true); } function gOff(e) { if (mine(e)) stop(false); }          // (1.78, 115: heard on the whole page: a finger that lifts beside the list ends it too)
    // press and hold anywhere on a row; moving first is a scroll
    list.addEventListener('touchstart', e => {
      if (dg || e.touches.length !== 1 || e.target.closest('button, .fv-grip')) return;
      const row = e.target.closest('.fv-row'); if (!row) return;
      const t = e.touches[0]; armed = { x: t.clientX, y: t.clientY }; clearTimeout(hold);
      hold = setTimeout(() => { if (armed && !dg) { lift(row); if (dg) dg.touch = true; } }, 380);
    }, { passive: true });
    list.addEventListener('touchmove', e => {
      const t = e.touches[0]; if (!t) return;
      if (dg && dg.touch) { if (e.cancelable) e.preventDefault(); moveTo(t.clientY); return; }
      if (armed && (Math.abs(t.clientX - armed.x) > 8 || Math.abs(t.clientY - armed.y) > 8)) { clearTimeout(hold); armed = null; }
    }, { passive: false });
    list.addEventListener('touchend', () => { if (dg && dg.touch) end(true); else { clearTimeout(hold); armed = null; } });
    list.addEventListener('touchcancel', () => { if (dg && dg.touch) end(false); else { clearTimeout(hold); armed = null; } });
    list.addEventListener('click', e => { if (Date.now() - fvDragged < 450) { e.stopPropagation(); e.preventDefault(); } }, true);
    list.addEventListener('contextmenu', e => { if (e.target.closest('.fv-row')) e.preventDefault(); });
  }
  // one favourite: what one tap adds, and your own numbers for it
  ACT.kcFavOne = el => {
    if (Date.now() - fvDragged < 450) return;
    const k = el.dataset.k, f = favBase(k); if (!f) return;
    if ($('#kcList')) fvBack = 'add';          // opened straight from Add food: back there after
    const x = favX()[k] || {}, a = favAmt(k, f, { m: 'last', own: true });
    let ui = a.ui, q = a.q;
    if (x.m === 'set' && x.un) { const j = f.units.findIndex(u => unitIs(u, x.un)); if (j >= 0 && x.q > 0) { ui = j; q = x.q; } }
    fv = { k, m: x.m === 'set' ? 'set' : 'last', ui, q, ownOn: !!x.own, ob: x.own ? Object.assign({}, x.own) : null };
    favOneSheet();
  };
  // what the sheet would add now: the food (with your numbers when they are on), the amount, the entry
  function fvNow() {
    const f = favBase(fv.k); if (!f) return null;
    const ff = fv.ownOn && fv.ob ? ownOn(f, fv.ob) : f;
    const a = fv.m === 'set' ? { ui: ff.units[fv.ui] ? fv.ui : 0, q: fv.q } : favAmt(fv.k, ff, { m: 'last', own: fv.ownOn ? fv.ob : null });
    const e = a.pc ? pieceEntry(ff, a.pi, a.pc, mealNow()) : entryOf(ff, a.q, ff.units[a.ui] ? a.ui : 0, mealNow());
    return { f: ff, a, e: withOwn(e, ff) };
  }
  const fvAmtFull = n => (n.f.kind === 'again' ? favAmtText(n.e, n.f) : n.e.per || '');
  function fvSumHtml(n) {
    const e = n.e, mac = [['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat'], ['fib', 'Fibre']].map(([k, l]) => `${l} ${g1(num(e[k]))} g`).join(' · ');
    return `<div class="small" style="font-weight:600">${esc(fvAmtFull(n))} · ${n0(e.kcal)} kcal</div><div class="xs muted">${mac}${n.f.own ? ' · your numbers' : ''}</div>`;
  }
  function ownBoxes(n) {
    const v = n.e, fld = (id, label, val) => `<div class="grow"><label class="lbl" for="${id}">${label}</label><input class="input" id="${id}" type="number" inputmode="decimal" step="any" min="0" value="${val}"></div>`;
    return `<p class="xs muted mt8" id="fvOwnFor">Your numbers for ${esc(fvAmtFull(n))}</p>
      <div class="row" style="gap:10px">${fld('fvK', 'Calories (kcal)', Math.round(num(v.kcal)))}${fld('fvP', 'Protein (g)', g1(num(v.p)))}</div>
      <div class="row mt8" style="gap:10px">${fld('fvC', 'Carbs (g)', g1(num(v.c)))}${fld('fvF', 'Fat (g)', g1(num(v.f)))}${fld('fvFib', 'Fibre (g)', g1(num(v.fib)))}</div>`;
  }
  function favOneSheet() {
    const n = fvNow(); if (!n) { fv = null; ACT.kcFavList(); return; }
    const f = n.f, L = lastOf(fv.k), U = f.units, again = f.kind === 'again';
    const opts = U.map((u, i) => (u.junk || u.label === 'oz' || u.raw ? '' : `<option value="${i}" ${i === fv.ui ? 'selected' : ''}>${esc(unitText(u))}</option>`)).join('');
    const q = `<input class="input" id="fvQ" type="number" inputmode="decimal" step="any" min="0" value="${g1n(fv.q)}" aria-label="How much" style="width:84px;flex:none;text-align:center">`;
    A.openSheet(`<div id="fvEd"><h2 class="${String(f.name).length > 60 ? 'h2-long' : ''}">${esc(f.name)}</h2>
      <p class="small muted">${L ? 'Last time: ' + esc(lastText(L)) : 'Not had yet: until then one tap adds one usual serving.'}</p>
      <label class="lbl mt12">One tap adds</label>
      <div class="kc-meals" role="radiogroup" aria-label="One tap adds"><button class="chip ${fv.m === 'last' ? 'on' : ''}" role="radio" aria-checked="${fv.m === 'last'}" data-act="kcFvMode" data-v="last">Same as last time</button><button class="chip ${fv.m === 'set' ? 'on' : ''}" role="radio" aria-checked="${fv.m === 'set'}" data-act="kcFvMode" data-v="set">A set amount</button></div>
      ${fv.m !== 'set' ? '' : `<div class="row mt8" style="gap:8px"><button class="ib fv-step" data-act="kcFvStep" data-d="-1" aria-label="Less">−</button>${q}<button class="ib fv-step" data-act="kcFvStep" data-d="1" aria-label="More">+</button>${again ? '<span class="small muted grow">× as before</span>' : ''}</div>${again ? '' : `<select class="input mt8 fv-unit" id="fvUnit" aria-label="Measure">${opts}</select>`}`}
      <div class="card mt8" id="fvSum" role="status" aria-live="polite">${fvSumHtml(n)}</div>
      <div class="row mt16" style="padding:6px 0"><div class="grow">My own calories and macros<div class="xs dim">For your version of it. They count from now on: meals you already logged keep their numbers.</div></div><input type="checkbox" id="fvOwn" ${fv.ownOn ? 'checked' : ''} aria-label="Use my own calories and macros"></div>
      <div id="fvOwnBox">${fv.ownOn ? ownBoxes(n) : ''}</div>
      <div class="row mt16"><button class="btn danger" data-act="kcFvRemove" data-k="${esc(fv.k)}">Remove</button><button class="btn" data-act="kcFvBack">Back</button><button class="btn primary grow" data-act="kcFvSave">Save</button></div></div>`);
  }
  const FVK = { fvK: 'kcal', fvP: 'p', fvC: 'c', fvF: 'f', fvFib: 'fib' };
  function fvRefresh(typing) {
    const n = fvNow(); if (!n) return; const s = $('#fvSum'); if (s) s.innerHTML = fvSumHtml(n);
    if (!fv.ownOn) return;
    const p = $('#fvOwnFor'); if (p) p.textContent = 'Your numbers for ' + fvAmtFull(n);
    if (typing) return;
    for (const id in FVK) { const i = $('#' + id); if (i && document.activeElement !== i) i.value = FVK[id] === 'kcal' ? Math.round(num(n.e.kcal)) : g1(num(n.e[FVK[id]])); }
  }
  document.addEventListener('input', e => {
    const t = e.target; if (!fv || !t || !t.id || !$('#fvEd')) return;
    if (t.id === 'fvQ') { const v = num(t.value); if (v > 0) { fv.q = v; delete fv.dec; fvRefresh(); } return; }
    if (FVK[t.id]) {          // your numbers are typed for the amount shown; kept in the food's own terms, so another amount scales them
      const n = fvNow(); if (!n) return; const u = n.f.units[n.a.ui] || n.f.units[0], k = u.f * num(n.a.q);
      if (k > 0) { fv.ob = fv.ob || {}; fv.ob[FVK[t.id]] = Math.max(0, num(t.value)) / k; }
      fvRefresh(true);
    }
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!fv || !t || !$('#fvEd')) return;
    if (t.id === 'fvUnit') {          // another measure: the same weight in it
      const f = favBase(fv.k); if (!f) return; const a = f.units[fv.ui], b = f.units[+t.value]; if (!b) return;
      const w = a ? a.f * fv.q : 0; fv.ui = +t.value;
      fv.q = w > 0 && b.f > 0 ? (b.gram || b.ml ? Math.max(1, Math.round(w / b.f)) : Math.max(0.25, Math.round(w / b.f * 4) / 4)) : 1;
      const qi = $('#fvQ'); if (qi) qi.value = g1n(fv.q); fvRefresh();
    } else if (t.id === 'fvOwn') {
      fv.ownOn = t.checked;
      if (fv.ownOn && !fv.ob) { const f = favBase(fv.k); fv.ob = {}; for (const k of OWNK) fv.ob[k] = num(f && f.base[k]); }
      const n = fvNow(), b = $('#fvOwnBox'); if (b) b.innerHTML = fv.ownOn && n ? ownBoxes(n) : ''; fvRefresh();
    }
  });
  ACT.kcFvMode = el => {
    if (!fv) return; const v = el.dataset.v === 'set' ? 'set' : 'last'; if (v === fv.m) return;
    if (v === 'set') { const n = fvNow(); if (n && !n.a.pc) { fv.ui = n.a.ui; fv.q = n.a.q; } }
    fv.m = v; favOneSheet();
  };
  ACT.kcFvStep = el => {
    if (!fv) return; const f = favBase(fv.k); if (!f) return;
    const u = f.units[fv.ui] || f.units[0] || {}, d = +el.dataset.d || 0;
    const step = u.gram || u.ml ? 10 : /katori|cup|bowl|plate|glass|serving|tbsp|tsp|scoop|as before/i.test(u.label || '') ? 0.5 : 1;
    const a = d ? amtStep(u, num(fv.q) || 1, d, fv) : null;          // 1.72: quarters or tenths, as everywhere
    fv.q = a != null ? Math.round(a * 1000) / 1000 : Math.max(step, Math.round((num(fv.q) + d * step) / step) * step);
    const qi = $('#fvQ'); if (qi) qi.value = g1n(fv.q); fvRefresh();
  };
  ACT.kcFvSave = () => {
    if (!fv) return; const n = fvNow(), f = favBase(fv.k); if (!n || !f) return;
    if (fv.m === 'set' && !(fv.q > 0 && fv.q <= 5000)) { toast('Type how much'); return; }
    if (fv.ownOn && (!(num(n.e.kcal) >= 0) || num(n.e.kcal) > 20000 || ['p', 'c', 'f', 'fib'].some(k => num(n.e[k]) < 0 || num(n.e[k]) > 2000))) { toast("A number doesn't look right"); return; }
    const x = Object.assign({}, favX()[fv.k] || {}, { m: fv.m, t: Date.now() });
    if (fv.m === 'set') { x.un = (f.units[fv.ui] || f.units[0]).label; x.q = Math.round(fv.q * 1000) / 1000; } else { delete x.un; delete x.q; }
    if (fv.ownOn && fv.ob) { x.own = {}; for (const k of OWNK) x.own[k] = rr2(num(fv.ob[k])); } else delete x.own;
    favX()[fv.k] = x; if (!favs().includes(fv.k)) favs().unshift(fv.k);
    S.save(true); fv = null; toast('Saved: from now on'); ACT.kcFavList();
  };
  ACT.kcFvBack = () => { fv = null; ACT.kcFavList(); };
  ACT.kcFvRemove = el => {
    const k = (el && el.dataset && el.dataset.k) || (fv && fv.k); if (!k) return;
    const at = favs().indexOf(k), x0 = favX()[k] ? JSON.parse(JSON.stringify(favX()[k])) : null, f = favBase(k);
    favToggle(k, false); fv = null; ACT.kcFavList();
    undoToast(`${f ? f.name : 'It'} taken out of favourites`, () => {
      const l = favs(); if (!l.includes(k)) { l.splice(Math.max(0, Math.min(at, l.length)), 0, k); if (x0) favX()[k] = x0; S.save(true); }
      const b = $('#fvList'); if (b) b.innerHTML = favListHtml(); else if (add && $('#kcList')) paint();
    });
  };
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (NW() ? `<div class="row" style="padding:6px 0"><div class="grow">Favourite foods<div class="xs dim">${favs().length ? `${favs().length} kept: change what each one adds, your own numbers for it, or their order` : 'In Add food, tap ☆ on a food to keep it on top of Recent'}</div></div><button class="btn sm" data-act="kcFavList">Edit</button></div>` : ''));

  // 1.35.2: Add food shows Photo, Barcode, Type it and More; More shows the other five (Quick add, Recipe, Thali, Order, Compare)
  ACT.kcWaysAll = () => { if (!add) return; add.ways = true; addSheet(); };
  ACT.kcWaysLess = () => { if (!add) return; add.ways = false; addSheet(); };                    // 1.48
  ACT.kcCuShow = () => { if (!add) return; add.cuShow = !add.cuShow; if (!add.cuShow) add.cu = -1; paint(); const c = $('#kcCus'); if (c && add.cuShow && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); };
  // 1.51: a food's time is changed on its own page (the ✎ beside the time)
  document.addEventListener('change', ev => {
    const i = ev.target; if (!i || !i.classList || !i.classList.contains('kci-when-in')) return;
    const e = D.food.find(x => x.id === i.dataset.id), m = /^(\d{1,2}):(\d{2})/.exec(i.value || ''); if (!e || !m) return;
    const d = new Date(dayStartOf(e.t)); d.setHours(+m[1], +m[2], 0, 1);
    if (window.__v155 !== false && +m[1] < 4 && window.__calm !== false) {          // 1.55: 0:00 to 3:59 is that night's, after midnight
      const nx = new Date(dayStartOf(e.t)); nx.setDate(nx.getDate() + 1); nx.setHours(+m[1], +m[2], 0, 0);
      if (nx.getTime() > Date.now()) { toast("That time hasn't come yet"); infoSheet(e); return; }
      const st0 = new Date(dayStartOf(e.t)); st0.setHours(23, 59, 0, 0);
      e.t = st0.getTime() + Math.min(59000, Math.floor((nx.getTime() - dayStartOf(nx.getTime())) / 240)); e.rt = nx.getTime();
      S.save(true); redraw(); infoSheet(e); toast('Time changed to ' + A.fmtClock(e.rt, 12) + ', after midnight'); return;
    }
    if (d.getTime() > Date.now()) { toast("That time hasn't come yet"); infoSheet(e); return; }
    e.t = d.getTime(); delete e.rt; S.save(true); redraw(); infoSheet(e); toast('Time changed to ' + A.fmtClock(e.t, 12));
  });
  // 1.51: the times of eating in a day. Foods within 45 minutes of each other are one meal or snack; a food with no known time goes
  // with its meal's others, or stands alone at "about" its meal's usual hour. Leftovers take from their meal.
  function occasions(list) {
    const out = [], usualAt = (m, t) => { const x = MEALS.find(y => y[0] === m) || MEALS[2], d = new Date(dayStartOf(t)); d.setHours(x[2], 0, 0, 0); return d.getTime(); };
    const put = (o, e) => { o.kcal += num(e.kcal); o.p += num(e.p); o.n++; if (e.src !== 'left') o.names.push(e.name); if (/^(b|l|d)$/.test(mealOf(e))) o.kind = 'meal'; };
    const at = e => (e.rt && window.__v155 !== false ? e.rt : e.t);          // 1.55: after midnight, the real time
    const l = list.slice().sort((a, b) => at(a) - at(b)), known = l.filter(e => e.src !== 'left' && timeKnown(e)), rest = l.filter(e => e.src === 'left' || !timeKnown(e));
    for (const e of known) {
      let o = out.length ? out[out.length - 1] : null; if (o && at(e) - o.t1 > 45 * 60000) o = null;
      if (!o) { o = { t: at(e), t1: at(e), known: true, meal: mealOf(e), kind: 'snack', kcal: 0, p: 0, n: 0, names: [] }; out.push(o); }
      o.t1 = at(e); put(o, e);
    }
    for (const e of rest) {
      const m = mealOf(e); let o = out.find(x => x.meal === m);
      if (!o) { if (e.src === 'left') continue; o = { t: usualAt(m, e.t), t1: 0, known: false, meal: m, kind: 'snack', kcal: 0, p: 0, n: 0, names: [] }; out.push(o); }
      put(o, e);
    }
    return out.filter(o => o.n && (o.kcal > 0 || o.names.length)).sort((a, b) => a.t - b.t);
  }
  const minsOf = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
  // the day's meal times as dots on a line (bigger = more calories; a ring = a time GymDay guessed), with the way to the pattern
  function timesCard(d) {
    if (!TON() || st().mealTimes === false) return '';
    const oc = occasions(d.food), t0 = d.t0 != null ? d.t0 : (oc[0] ? dayStartOf(oc[0].t) : 0);
    if (!oc.length && window.__v1651 !== false) return `<div class="card kc-times kc-times0" id="kcTimes"><div class="row"><div class="k2 grow">Meal times</div><button class="kc-lk kc-times-go" data-act="epOpen">Eating pattern ›</button></div></div>`;          // 1.65.1 (cleanup): no empty timeline and its explanation
    const mOf = t => (window.__v155 !== false && t0 && t - t0 >= 864e5 ? minsOf(t) + 1440 : minsOf(t));          // 1.55: after midnight: 24:40
    const ms = oc.map(o => mOf(o.t));
    const lo = Math.min(300, ...ms.map(m => m - 30)), hi = Math.max(1380, ...ms.map(m => m + 30)), x = m => Math.max(0, Math.min(100, (m - lo) / (hi - lo) * 100));
    const say = oc.map(o => (o.known ? '' : 'about ') + A.fmtClock(o.t, 12)), list = say.length > 1 ? say.slice(0, -1).join(', ') + ' and ' + say[say.length - 1] : say[0] || '';
    const dots = oc.map(o => { const sz = Math.round(10 + 10 * Math.min(1, Math.max(0, o.kcal) / 800)); return `<i class="kc-tl-d${o.known ? '' : ' kc-tl-d0'}" style="left:${x(mOf(o.t)).toFixed(1)}%;width:${sz}px;height:${sz}px"></i>`; }).join('');
    const ax = [[360, '6 am'], [720, 'Noon'], [1080, '6 pm'], [1320, '10 pm']].filter(a => a[0] >= lo && a[0] <= hi).map(a => `<span style="left:${x(a[0]).toFixed(1)}%">${a[1]}</span>`).join('');
    return `<div class="card kc-times" id="kcTimes"><div class="row"><div class="k2 grow">Meal times</div><button class="kc-lk kc-times-go" data-act="epOpen">Eating pattern ›</button></div>
      <div class="kc-tline" role="img" aria-label="${oc.length ? `Food logged at ${esc(list)}` : 'No food logged for this day yet'}"><div class="kc-tl-l"></div>${dots}</div><div class="kc-tl-ax" aria-hidden="true">${ax}</div>
      ${oc.length ? '' : '<p class="xs dim" style="margin:6px 0 0">Each food keeps the time you ate it. They show here as you log them.</p>'}</div>`;
  }
  ACT.epOpen = () => { if (A.VIEWS.eatPattern) A.go('eatPattern'); };
  // 1.62 (11): what a swipe on a food row does: Delete (with Undo, as in the row's own sheet) and Copy to other days
  const swipeDel = id => {
    const i = D.food.findIndex(x => x.id === id); if (i < 0) return;
    const f = D.food.splice(i, 1)[0]; S.save(true); redraw();
    undoToast(f.name + ' removed', () => { if (!D.food.some(x => x.id === f.id)) D.food.push(f); S.save(true); redraw(); });
    if (f.pic) setTimeout(() => { if (!D.food.some(x => x.pic === f.pic)) S.deletePhoto(f.pic); }, 8000);
  };
  const swipeCopy = id => { const e = D.food.find(x => x.id === id); if (e && e.src !== 'left') daysSheet([e], mealOf(e), 'swipe'); };
  window.Food = { mayLose, bmiTop, goalOf, goalsNow, dryPart, packOf, scanCode, picked: () => (pk ? pk.food : null), pickPhoto, GOALS, split, usualMeal: usualOf, history, scanPack, codeOk, copyAt: (e, meal, t) => { const o = copyOf(e, dayStartOf(t), meal); o.t = t; delete o.ok; return o; }, drinkKind, mlOf: x => (x ? mlPerG(x, portionsOf(x.ps).map(u => ({ label: u.label, g: u.g }))) : 1), plainOf, picking: () => !!sel, swipeDel, swipeCopy, vocab: () => (DB ? vocabOf() : []), timeKnown, timeText, occasions, timesCard, TON, watchRead, stepsLevel, creatineStart, labelDoubt, typedParts, chainOf, sansChain, isChain, giveOrTake, roughOf, drinkParts, drinkShare, drinkRow, injectDrinks, rawYield, mealTimes, mealReminders, hhmm, scaleEntry, scaleNums, mealOn, rangeOf, dym: (q, n) => didYouMean(q, n || 0), fuelState, fuelCard, menuFit, usual, picsFrom, proteinMeals, proteinFix, orderCalc, selOf, menuFresh: at => fresh(at), searchFresh: () => { sKept.clear(); sLast = null; }, openPick: (f, o) => openPick(f, o), packInfo, qtyG, offFood, smartRead, cafPer100, entryCaf, cafLimit, dayCaf, pickPhotos, photoStrip, tableFor, nameFor, matchLine, fixEntry, recount, RC, isAmt, lineFood, sameFood, oily: x => OILY.test(x.name) && !NOT_OILY.test(x.name), valuesAt, altsFor, searchList, findRows, usualOf, usualNow, whatNow, oilParts, oilLevel, setOil, MINE, mineUnit, portionsOf, rowById: id => (DB ? DB.byId.get(id) || null : null), dbReady: () => !!DB, dbRaw: () => DB, chainsOf: () => (DB ? chainsOf() : []), oilDelta, limitsFor, stampMeal, byName: n => (DB ? DB.list.find(x => x.name === n) || null : null), placeKeep, mealFor: () => (add && add.meal) || mealNow(), loadDb, search: (q, cu) => search(q, cu == null ? -1 : cu), dbFood, targets, auto, kcalMin, protMin, targetCard, pinsHtml, mealsHtml, mealAt, mealOf, MEALS, entryOf, amountText, fmtQ, offProduct, parseOff, totals, unitsOf: x => dbFood(x).units, myFood, recipeFood, suppFood, ASK, ask, askList };
})();
