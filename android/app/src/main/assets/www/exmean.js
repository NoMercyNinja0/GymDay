/* GymDay 1.63 · describe what you want: the exercise search that reads a sentence (exmean.js).
   "upper chest no bench", "back with dumbbells", "legs at home", "triceps cable one arm", "posture", "abs no equipment", "pull no machine".
   ExMean.parse(q) reads a search into parts: muscles wanted (or not), equipment wanted (or not), things an exercise needs (bench, rack,
   pull-up bar, box, wall), a place (home), a kind (plyo, calisthenics), one side at a time, a goal (posture, bigger arms) and the words
   it did not understand. ExMean.run(q, ctx) finds and puts in order the exercises that fit every part.
   It takes over from the name search only when the search has a "no" word, a place, a goal, push / pull / legs, a kind, one side with
   something else, or a muscle part that no exercise name has; or when the name search finds nothing and the words are understood.
   A search that matches names well stays a name search (the words are one exercise's name; one muscle on its own is the muscle menu's).
   The page (app.js) shows what was understood as chips under the search box; the cross on a chip leaves that part out (and the plus
   puts it back). The order: what the exercise is mainly for first, then what it also works well; inside each, favourites, the ones
   done most in the last 90 days, the gym's usual ones, the bigger lifts, then by name. */
(function () {
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const D = S.data;
  const MM = () => window.MuscleMenu, BF = () => window.BodyFig;
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const sing = w => (w === 'ups' ? 'up' : w.length > 4 && /[^aeiou]ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 4 && /(ches|shes|sses|xes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w);          // as the name search does (app.js exSing)
  const keyOf = t => norm(t).split(' ').filter(Boolean).map(sing).join(' ');
  const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const list = s => s.split(',').map(x => x.trim()).filter(Boolean);

  // ---------------- the words ----------------
  const NEG = new Set(['no', 'without', 'not', 'except', 'excluding', 'avoid', 'minus']);
  const SKIP = new Set(['a', 'an', 'the', 'any', 'much', 'more', 'of']);                          // between "no" and what it leaves out
  const FILL = new Set(list('for, with, exercise, workout, move, something, good, best, great, top, that, this, those, these, hit, work, target, i, want, need, to, my, a, an, the, and, or, only, using, use, on, in, at, of, some, any, me, give, show, find, idea, stuff, please, can, do, you, what, day, get, make, gym, s, t, d, m, ll, ve, re').map(keyOf));
  // equipment: [id, what the chip says, the words, how an exercise fits]
  const EQ = [
    ['barbell', 'Barbell', 'barbell, bb, bar, olympic bar, olympic barbell', { eq: ['Barbell'] }],
    ['dumbbell', 'Dumbbells', 'dumbbell, db, dumbell, dumbel', { eq: ['Dumbbell'] }],
    ['cable', 'Cable', 'cable, pulley, cable machine, cable station', { eq: ['Cable'] }],
    ['machine', 'Machine', 'machine', { eq: ['Machine'] }],
    ['smith', 'Smith machine', 'smith, smith machine, smith bar', { eq: ['Smith'] }],
    ['bodyweight', 'Bodyweight', 'bodyweight, body weight, bw, bodyweight only', { eq: ['Bodyweight'] }],
    ['freew', 'Free weights', 'free weight, free weights', { eq: ['Barbell', 'Dumbbell'] }],
    ['kettlebell', 'Kettlebell', 'kettlebell, kb, kettle bell', { re: /\bkettlebell/ }],
    ['band', 'Bands', 'band, resistance band, elastic band, loop band', { re: /\bbands?\b/ }],
    ['rings', 'Rings', 'ring, gymnastic ring, gym ring', { re: /\brings?\b/ }],
    ['ezbar', 'EZ bar', 'ez bar, ez curl bar, e z bar, ez', { re: /\bez\b/ }],
    ['trapbar', 'Trap bar', 'trap bar, hex bar, hexbar', { re: /\b(trap|hex) bar\b/ }],
    ['trx', 'TRX', 'trx, suspension trainer, suspension', { re: /\b(trx|suspension)\b/ }],
    ['medball', 'Medicine ball', 'medicine ball, med ball, medball', { re: /\b(medicine|med) ball\b/ }],
    ['swiss', 'Stability ball', 'stability ball, swiss ball, exercise ball, gym ball', { re: /\b(stability|swiss|exercise) ball\b|\bon a ball\b/ }],
    ['sled', 'Sled', 'sled, prowler', { re: /\b(sled|prowler)\b/ }],
    ['landmine', 'Landmine', 'landmine', { re: /\blandmine\b/ }],
    ['plate', 'Plate', 'plate, weight plate', { re: /\bplates?\b/ }],
  ];
  // what an exercise needs, read once from its name and its first two steps (info() below); the last words only count after "no"
  const NEED = [
    ['bench', 'bench', 'bench, flat bench, incline bench, decline bench, preacher bench, weight bench', 'incline, decline, preacher'],
    ['rack', 'rack', 'rack, squat rack, power rack, power cage, cage, squat stand', ''],
    ['bar', 'pull-up bar', 'pull up bar, pullup bar, chin up bar, chinup bar, hanging bar, doorway bar, door bar', ''],
    ['box', 'box', 'box, plyo box, jump box', ''],
    ['wall', 'wall', 'wall', ''],
  ];
  const PLACE = list('home, at home, house, hotel, hotel room, apartment');
  const KIND = [['plyo', 'Plyometrics', 'plyo, plyometric, plyometrics, jumping, jump, hop'], ['cal', 'Calisthenics', 'calisthenics, calisthenic, callisthenics, street workout']];
  const SIDE = [['arm', 'one arm', 'one arm, single arm, one hand, single hand, 1 arm, one armed, single armed'], ['leg', 'one leg', 'one leg, single leg, 1 leg, one legged, single legged'], ['any', 'one side', 'unilateral, one side, one sided, single side, one at a time']];
  const HEADS = [['long head', ['bicepsLong', 'tricepsLong']], ['short head', ['bicepsShort']], ['lateral head', ['tricepsLat']], ['outer head', ['tricepsLat']], ['medial head', ['tricepsMed']]];

  // groups of parts (the ids of body.js); push, pull and legs are the parts of the muscles they name
  const P = {
    chest: ['upperChest', 'midChest', 'lowerChest'], tri: ['tricepsLong', 'tricepsLat', 'tricepsMed'], bi: ['bicepsLong', 'bicepsShort', 'brachialis'],
    back: ['latsUpper', 'latsLower', 'rhomboids', 'midTraps', 'lowerTraps', 'teres'], quads: ['rectusFem', 'vastusLat', 'vastusMed'], hams: ['hamsOuter', 'hamsInner'],
    glutes: ['gluteMain', 'gluteSide'], calves: ['gastroMed', 'gastroLat', 'soleus'], core: ['absUpper', 'absLower', 'obliques'], fore: ['brachiorad', 'foreFlex', 'foreExt'],
  };
  P.push = P.chest.concat(['frontDelt', 'sideDelt'], P.tri); P.pull = P.back.concat(['rearDelt', 'upperTraps'], P.bi);
  P.legs = P.quads.concat(P.hams, P.glutes, P.calves); P.upper = P.push.concat(P.pull);
  const CATS = [
    ['push', 'Push', 'push, push day', P.push], ['pull', 'Pull', 'pull, pull day', P.pull], ['legs', 'Legs', 'legs, leg day, lower body', P.legs], ['upper', 'Upper body', 'upper body', P.upper],
    ['core', 'Core', 'core', P.core],
  ];
  const GOALS = [
    ['posture', 'Posture', 'posture, better posture, fix posture, good posture, slouching', ['rearDelt', 'midTraps', 'lowerTraps', 'rhomboids', 'lowerBack']],
    ['arms', 'Bigger arms', 'bigger arms, big arms, arms, arm size', P.bi.concat(P.tri, P.fore)],
    ['wide', 'Wider back', 'wider back, wide back, back width, v taper, vtaper, width', ['latsUpper', 'latsLower', 'sideDelt']],
    ['capped', 'Round shoulders', 'round shoulders, capped shoulders, boulder shoulders', ['sideDelt']],
    ['glutes', 'Glutes', 'booty', P.glutes],
    ['jump', 'Jump higher', 'jump higher, higher jump, vertical, vertical jump, jump height', P.quads.concat(P.glutes, P.calves), { kind: 'plyo' }],
  ];
  const RAWONLY = new Set(['legs', 'arms', 'push', 'pull']);                                           // "leg" and "arm" are words of exercise names; "push" and "pull" are read as they are

  // every phrase and what it means: looked up as typed first, then with plurals taken off
  const OWN = new Map();
  function add(words, d) { for (const w of list(words)) { const raw = norm(w); OWN.set('r:' + raw, d); if (!RAWONLY.has(raw)) OWN.set('s:' + keyOf(w), d); } }
  const lookup = (raw, sg) => OWN.get('r:' + raw) || OWN.get('s:' + sg) || null;
  for (const [id, label, say, f] of EQ) add(say, { t: 'eq', id, label, f });
  for (const [id, label, say] of NEED) add(say, { t: 'need', id, label });
  const NEGONLY = new Map();                                                                                     // words that mean a need only after "no"
  for (const [id, label, , negSay] of NEED) for (const w of list(negSay)) NEGONLY.set(keyOf(w), { t: 'need', id, label });
  for (const w of PLACE) add(w, { t: 'place', id: 'home' });
  for (const [id, label, say] of KIND) add(say, { t: 'kind', id, label });
  for (const [id, label, say] of SIDE) add(say, { t: 'side', id, label });
  for (const [id, label, say, parts] of CATS) add(say, { t: 'cat', id, label, parts });
  for (const [id, label, say, parts, x] of GOALS) add(say, { t: 'goal', id, label, parts, x });
  for (const [w, parts] of HEADS) add(w, { t: 'head', id: keyOf(w), parts });
  add('cardio, conditioning', { t: 'cardio', id: 'cardio', label: 'Cardio' });
  add('equipment, weight', { t: 'noeq', id: 'noeq', label: 'No equipment' });                                    // only after "no" (or before "free")
  add('gym', { t: 'nogym', id: 'nogym', label: 'No gym' });
  const GRIPPY = new Set(['close', 'wide', 'narrow', 'reverse', 'neutral', 'overhand', 'underhand', 'pronated', 'supinated', 'hammer', 'medium', 'v', 'staggered', 'mixed']);   // "close grip": a grip, not the forearm

  // ---------------- the exercise names, as phrases ----------------
  let gramSig = '', grams = new Set(), gramList = [];
  function nameGrams() {
    const all = S.allExercises(), sig = all.length + ':' + (all[all.length - 1] || {}).id;
    if (sig === gramSig) return grams;
    const g = new Set(), arr = [];
    for (const e of all) for (const nm of [e.name].concat(e.aka || [])) {
      const w = norm(nm).split(' ').filter(Boolean).map(sing);
      for (let i = 0; i < w.length; i++) for (let n = 1; i + n <= w.length; n++) { const k = w.slice(i, i + n).join(' '); if (!g.has(k)) { g.add(k); arr.push(k); } }
    }
    gramSig = sig; grams = g; gramList = arr; return g;
  }
  // do these words (a phrase) stand together in some exercise's name or other name? the last word may be half typed
  function inNames(k, half) {
    const g = nameGrams(); if (g.has(k)) return true;
    return half ? gramList.some(x => x.startsWith(k)) : false;
  }

  // ---------------- what each exercise needs, which side it is for ----------------
  const INFO = new WeakMap();
  function info(e) {
    let r = INFO.get(e); if (r) return r;
    const nm = ' ' + norm(e.name) + ' ', ak = (e.aka || []).map(norm).join(' '), st = ' ' + norm((e.steps || []).slice(0, 2).join(' ')) + ' ', hay = nm + ak + ' ';
    const cardio = e.equip === 'Cardio', need = new Set();
    if ((!cardio && /\b(bench|benches|incline|decline|preacher)\b/.test(nm)) || /\b(bench|benches|preacher)\b/.test(st)) need.add('bench');
    if (/\brack\b/.test(nm) || /\b(squat rack|power rack|rack|cage)\b/.test(st)) need.add('rack');
    if ((e.equip !== 'Machine' && e.equip !== 'Cable' && /\b(pull up|pullup|chin up|chinup|chin|hanging|toes to bar|muscle up|dead hang|front lever|back lever|skin the cat)\b/.test(nm)) || /\b(pull up bar|chin up bar|hang from a (\w+ )?bar|hang from the (\w+ )?bar|overhead bar|high bar|sturdy bar)\b/.test(st)) need.add('bar');
    if (/\b(box|plyo box)\b/.test(nm) || /\b(box|platform)\b/.test(st)) need.add('box');
    if (/\bwall\b/.test(nm) || /\bwall\b/.test(st)) need.add('wall');
    const arm = /\b(one|single|1) (arm|hand)\b|\bunilateral\b|\barcher\b|\bsuitcase\b/.test(hay), leg = /\b(one|single|1) leg\b|\bunilateral\b|\bpistol\b|\bsplit squat\b|\blunges?\b|\bstep (ups?|downs?)\b|\bcurtsy\b|\bhop\b/.test(hay), side = /\b(one|single|1) side\b/.test(hay);
    r = { hay, need, one: { arm, leg, any: arm || leg || side }, words: new Set(hay.split(' ').filter(Boolean).map(sing)), lv: null };
    INFO.set(e, r); return r;
  }
  const levelsOf = e => { const i = info(e); return i.lv || (i.lv = (BF() && BF().levels(e)) || {}); };
  // how an exercise uses these parts: 2 = what it is for, 1 = it also works them well, 0 = no
  function roleOf(e, parts) {
    const lv = levelsOf(e), vals = Object.values(lv); if (!vals.length) return 0;
    const top = Math.max(...vals), mine = Math.max(0, ...parts.map(p => lv[p] | 0));
    return mine === 0 ? 0 : mine === top ? 2 : mine >= 2 ? 1 : 0;
  }

  // ---------------- reading a search ----------------
  function muscleAt(raw) {
    const m = MM() && MM().match; if (!m) return null;
    const r = m(raw); return r && r.parts && r.parts.length ? r : null;
  }
  function parse(q) {
    const raw = norm(q).split(' ').filter(Boolean), key = raw.map(sing), key2 = raw.map(w => (w.length >= 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : sing(w))), N = raw.length, pieces = [], left = [], seen = new Set();   // left: the words that mean nothing of their own, { w, at }
    let fill = 0;                                                                              // little words skipped (for, with, and, on): the search is a sentence
    const put = p => { if (!seen.has(p.id)) { seen.add(p.id); pieces.push(p); } return p; };
    // what the words from i are: a target of "no" (equipment, need, "equipment", "gym", a muscle) or a piece of their own
    function readAt(i, neg) {
      for (let n = Math.min(4, N - i); n >= 1; n--) {
        const r = raw.slice(i, i + n).join(' '), k = key.slice(i, i + n).join(' ');
        let d = lookup(r, k);
        const free = key[i + n] === 'free';                                                    // "barbell free", "weights free"
        if (d && !neg && !free && (d.t === 'noeq' || d.t === 'nogym')) d = null;                // "equipment" and "gym" alone mean nothing
        if (!d && neg) d = NEGONLY.get(k) || null;
        // push, pull and legs inside the name of an exercise (pull up, push press, legs on a ball) are words, not the day's muscles
        if (d && d.t === 'cat' && (d.id === 'push' || d.id === 'pull' || d.id === 'legs') && n === 1) {
          const before = i > 0 ? key[i - 1] + ' ' + key[i] : '', after = i + 1 < N ? key[i] + ' ' + key[i + 1] : '', before2 = i > 0 ? key2[i - 1] + ' ' + key2[i] : '', after2 = i + 1 < N ? key2[i] + ' ' + key2[i + 1] : '';
          if ((before && inNames(before)) || (after && inNames(after, i + 1 >= N - 1)) || (before2 && inNames(before2)) || (after2 && inNames(after2, i + 1 >= N - 1))) d = null;
        }
        if (d) return { n, d, r, free };
        const m = muscleAt(r);
        if (m) {
          if (n === 1 && raw[i] === 'grip' && i > 0 && GRIPPY.has(key[i - 1])) continue;       // "close grip" is a grip, not the forearm
          if (n === 1 && raw[i] === 'back' && i + 1 < N && ['squat', 'extension'].includes(key[i + 1])) continue;   // "back squat", "back extension"
          return { n, m, r };
        }
      }
      return null;
    }
    let i = 0;
    while (i < N) {
      if (NEG.has(key[i])) {                                                                   // no X, without X, not X, except X
        let j = i + 1; while (j < N && SKIP.has(key[j])) j++;
        const hit = j < N ? readAt(j, true) : null;
        if (hit) {
          if (hit.m) { put({ id: 'nm:' + hit.m.parts.join('+'), kind: 'nm', label: 'No ' + hit.r, parts: hit.m.parts, hard: true }); i = j + hit.n; continue; }
          if (negPiece(hit.d, hit.r, put)) { i = j + hit.n; continue; }
        }
        left.push({ w: raw[i], at: i }); i++; continue;
      }
      const hit = readAt(i, false);
      if (hit) {
        if (hit.free && hit.d && ['eq', 'need', 'noeq'].includes(hit.d.t)) { negPiece(hit.d, hit.r, put); i += hit.n + 1; continue; }
        if (hit.d && hit.d.t === 'need') { for (let k = 0; k < hit.n; k++) left.push({ w: raw[i + k], at: i + k }); i += hit.n; continue; }   // bench, rack, box, wall: only "no bench" says something; wanted, they are words of a name (bench press)
        if (hit.d) { posPiece(hit.d, hit.r, put); i += hit.n; continue; }
        const m = hit.m, parts = m.parts.slice();
        if (m.key === 'abs') parts.push('obliques');                                           // abs: the abs and the obliques
        put({ id: 'm:' + keyOf(hit.r), kind: 'muscle', label: cap(hit.r), parts, part: !!m.part, words: norm(hit.r).split(' ').map(sing) });
        i += hit.n; continue;
      }
      if (FILL.has(key[i])) { fill++; i++; continue; }
      left.push({ w: raw[i], at: i }); i++;
    }
    // a head ("long head") with biceps or triceps: that head of that muscle
    const heads = pieces.filter(x => x.head);
    for (const h of heads) {
      const mate = pieces.find(x => x.kind === 'muscle' && !x.head && x.parts.some(pp => h.parts.includes(pp)));
      if (mate) { mate.parts = mate.parts.filter(pp => h.parts.includes(pp)); mate.label += ' ' + h.label.toLowerCase(); mate.id += '+' + h.id; mate.part = true; pieces.splice(pieces.indexOf(h), 1); }
    }
    for (let a = 0; a < left.length;) {                                                         // words side by side are one piece (“close grip bench press”)
      let b = a; while (b + 1 < left.length && left[b + 1].at === left[b].at + 1) b++;
      const text = left.slice(a, b + 1).map(x => x.w).join(' ');
      put({ id: 'w:' + text, kind: 'word', label: '“' + text + '”', word: text }); a = b + 1;
    }
    return { raw, key, key2, pieces, N, fill };
  }
  function negPiece(d, r, put) {
    if (d.t === 'eq') put({ id: 'ne:' + d.id, kind: 'ne', label: 'No ' + d.label.toLowerCase(), f: d.f, hard: true });
    else if (d.t === 'need') put({ id: 'nn:' + d.id, kind: 'nn', label: 'No ' + (d.id === 'bar' ? 'pull-up bar' : r), need: d.id, hard: true });
    else if (d.t === 'noeq') put({ id: 'e:bodyweight', kind: 'eq', label: 'No ' + r, f: { eq: ['Bodyweight'], bare: true }, hard: true });
    else if (d.t === 'nogym') put({ id: 'p:home', kind: 'place', label: 'No gym', hard: true });
    else if (d.t === 'kind') put({ id: 'nk:' + d.id, kind: 'nk', label: 'No ' + r, kindv: d.id, hard: true });
    else if (d.t === 'cardio') put({ id: 'nc:cardio', kind: 'nc', label: 'No ' + r, hard: true });
    else return false;
    return true;
  }
  function posPiece(d, r, put) {
    if (d.t === 'eq') put({ id: 'e:' + d.id, kind: 'eq', label: d.label, f: d.f });
    else if (d.t === 'need') put({ id: 'n:' + d.id, kind: 'need', label: cap(r), need: d.id });
    else if (d.t === 'place') put({ id: 'p:home', kind: 'place', label: cap(r), hard: true });
    else if (d.t === 'kind') put({ id: 'k:' + d.id, kind: 'kind', label: cap(r), kindv: d.id, hard: !/^(jump|jumps|jumping|hop|hops|hopping)$/.test(r) });   // "jump" on its own is still a name search
    else if (d.t === 'side') put({ id: 's:' + d.id, kind: 'side', label: cap(r), side: d.id, hard: 'side' });
    else if (d.t === 'cat') put({ id: 'c:' + d.id, kind: 'cat', label: cap(r), parts: d.parts, hard: d.id === 'push' || d.id === 'pull' || d.id === 'legs' });   // core and upper body only when the name search finds nothing
    else if (d.t === 'goal') put({ id: 'g:' + d.id, kind: 'goal', label: cap(r), parts: d.parts, x: d.x || null, hard: true });
    else if (d.t === 'head') put({ id: 'm:' + d.id, kind: 'muscle', label: cap(r), parts: d.parts, part: true, words: [], head: true });
    else if (d.t === 'cardio') put({ id: 'c:cardio', kind: 'cardio', label: cap(r) });
  }

  // ---------------- finding and putting in order ----------------
  function useCounts() {
    const f = MM() && MM().useCounts; if (f) return f();
    const m = {}, from = Date.now() - 90 * 86400000;
    for (const s of D.sessions) if (s.start >= from) for (const it of s.items || []) if ((it.sets || []).some(x => x.done)) m[it.ex] = (m[it.ex] || 0) + 1;
    return m;
  }
  const HOME = e => e.equip === 'Bodyweight' || e.equip === 'Dumbbell';
  // 1.79 (25): what an exercise needs is known piece by piece (gear179.js): "without equipment" is without a pull-up bar too, and "at home" is without a rack or a gym's bench
  const needs = e => (window.Gear179 ? window.Gear179.needs(e.id) : []), GYMONLY = ['rack', 'hyper', 'ghd', 'situp', 'dipbars', 'captain', 'preacher', 'climbrope'];
  const grpOf = {}; const groupOf = p => { if (!(p in grpOf)) { const n = {}; for (const e of S.allExercises()) if (roleOf(e, [p]) === 2) n[e.group] = (n[e.group] || 0) + 1; grpOf[p] = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; } return grpOf[p]; };          // a part's body part: upper chest is Chest
  const fits = (f, e, i) => (f.bare && needs(e).length ? false : f.eq && f.eq.includes(e.equip)) || (f.re && f.re.test(i.hay));
  // ctx: { pool: the exercises the page's filters allow, nameScore: the name search (app.js exQuery), nameList: () => what the name search finds, dropped: [chip ids] }
  // returns null (a name search), or { took, pieces: [{id, label, off}], list, nWords }
  function run(q, ctx) {
    const p = parse(q); if (!p.pieces.length) return null;
    // some words are the name of one exercise ("pull up", "legs on a ball", "one arm dumbbell row"): a name search
    if (p.N >= 2 && (inNames(p.key.join(' '), true) || inNames(p.key2.join(' '), true))) return null;
    const mm = MM(); if (mm && mm.match && mm.match(q)) return null;                              // one muscle on its own: the muscle menu's search
    if (!p.pieces.some(x => x.kind !== 'word')) return null;                                       // nothing but words: a name search
    const nameFound = () => ctx.nameList().length > 0;
    const hasOther = p.pieces.some(x => x.kind !== 'side');
    const hard = p.fill > 0 || p.pieces.some(x => x.hard === true || (x.hard === 'side' && hasOther) || (x.kind === 'muscle' && x.part && !inNames(keyOf(x.label))));
    if (!hard && nameFound()) return null;                                                         // the name search finds it: leave it
    const dropped = new Set(ctx.dropped || []);
    const pieces = p.pieces.map(x => ({ id: x.id, label: x.label, off: dropped.has(x.id) })), on = p.pieces.filter(x => !dropped.has(x.id));
    if (!on.some(x => x.kind !== 'word')) return { took: true, pieces, list: ctx.nameList(), nWords: p.N, allOff: true };   // every reading left out: the words as a name search
    const w = { eq: [], noEq: [], need: [], noNeed: [], kinds: [], noKinds: [], sides: [], parts: [], noParts: [], words: [], cardio: false, noCardio: false, home: false, x: null };
    for (const x of on) {
      if (x.kind === 'eq') w.eq.push(x.f); else if (x.kind === 'ne') w.noEq.push(x.f);
      else if (x.kind === 'need') w.need.push(x.need); else if (x.kind === 'nn') w.noNeed.push(x.need);
      else if (x.kind === 'place') w.home = true;
      else if (x.kind === 'kind') w.kinds.push(x.kindv); else if (x.kind === 'nk') w.noKinds.push(x.kindv);
      else if (x.kind === 'side') w.sides.push(x.side);
      else if (x.kind === 'cardio') w.cardio = true; else if (x.kind === 'nc') w.noCardio = true;
      else if (x.kind === 'cat' || x.kind === 'muscle') w.parts.push(x);
      else if (x.kind === 'goal') { w.parts.push(x); if (x.x) w.x = x.x; }
      else if (x.kind === 'nm') w.noParts.push(x);
      else if (x.kind === 'word') w.words.push(x.word);
    }
    const leftScore = w.words.length ? ctx.nameScore(w.words.join(' ')) : null;
    const used = useCounts(), xd = id => D.ex[id] || {}, found = [];
    const catWords = w.parts.filter(x => x.kind === 'cat' && /^[a-z]+$/.test(x.label.toLowerCase())).map(x => sing(x.label.toLowerCase()));   // push, pull, legs: the exercises named that come first
    for (const e of ctx.pool) {
      const i = info(e);
      if (w.eq.length && !w.eq.some(f => fits(f, e, i))) continue;                                 // any of the equipment wanted (barbell or dumbbell)
      if (w.noEq.some(f => fits(f, e, i) || (f.eq && f.eq.some(n => i.words.has(sing(n.toLowerCase())))))) continue;
      if (w.need.some(n => !i.need.has(n)) || w.noNeed.some(n => i.need.has(n))) continue;
      if (w.home && (!(HOME(e) || /\b(bands?|kettlebells?)\b/.test(i.hay)) || needs(e).some(k => GYMONLY.includes(k)))) continue;
      if (w.cardio && e.equip !== 'Cardio' && e.group !== 'Cardio') continue;
      if (w.noCardio && (e.equip === 'Cardio' || e.group === 'Cardio')) continue;
      if (w.kinds.length && !w.kinds.includes(e.kind)) continue;
      if (w.noKinds.includes(e.kind)) continue;
      if (w.sides.length && !w.sides.some(s => i.one[s])) continue;
      if (leftScore && !(leftScore(e) > 0)) continue;
      let role = w.parts.length ? 0 : 2, lvw = 0, share = 0;
      if (w.parts.length) {
        const lv = levelsOf(e), top = Math.max(0, ...Object.values(lv)), tops = Object.keys(lv).filter(pp => lv[pp] === top), mine = new Set();
        for (const x of w.parts) {
          let r = roleOf(e, x.parts);
          if (x.kind !== 'muscle' && r === 1) r = 0;                                                // push, pull, legs and goals name many muscles: only what it is mainly for
          if (!r && w.words.length && x.kind === 'muscle' && x.words.length && x.words.every(t => i.words.has(t))) r = 1;      // "chest supported row": chest is in the name
          if (r > role) role = r;
          for (const pp of x.parts) { mine.add(pp); const l = lv[pp] | 0; if (l > lvw) lvw = l; }
        }
        if (w.x && w.x.kind === e.kind) role = 3;                                                  // jump higher: the plyo exercises first
        if (role === 0) continue;
        share = tops.length ? tops.filter(pp => mine.has(pp)).length / tops.length : 0;           // how much of what it is mainly for is what was asked
      }
      if (w.noParts.some(x => roleOf(e, x.parts) === 2)) continue;
      found.push({ e, role, gr: role === 1 && w.parts.some(x => x.kind === 'muscle' && x.parts.some(pp => groupOf(pp) === e.group)) ? 1 : 0, nb: catWords.some(t => i.words.has(t)) ? 1 : 0, lvw, band: share >= 0.7 ? 2 : share >= 0.4 ? 1 : 0, f: xd(e.id).fav ? 0 : 1, u: used[e.id] || 0, m: e.mine ? 1 : 0, s: Object.values(levelsOf(e)).reduce((t, l) => t + l, 0) });
    }
    // what it is mainly for first, then what also works it (the stronger the better); inside each, the ones made for what was asked (most of their main work is it)
    // before the bit-of-everything ones; then favourites, the ones done most (last 90 days), the gym's usual ones, the bigger lifts, then by name
    found.sort((a, b) => b.role - a.role || b.nb - a.nb || (a.role === 1 ? b.gr - a.gr || b.lvw - a.lvw : 0) || b.band - a.band || a.f - b.f || b.u - a.u || b.m - a.m || b.s - a.s || a.e.name.localeCompare(b.e.name));
    if (!found.length && !hard && !dropped.size) return null;                                      // nothing found and not asked for: the name search's closest names help more
    return { took: true, pieces, list: found.map(r => r.e), nWords: p.N, no: on.some(x => /^No /.test(x.label)) };
  }

  // ---------------- what the page shows ----------------
  function chipsHtml(r) {
    const esc = A.esc;
    const c = r.pieces.map(p => `<button class="chip sm xm-chip${p.off ? ' off' : ''}" data-act="xmDrop" data-k="${esc(p.id)}" aria-pressed="${p.off ? 'false' : 'true'}" title="${p.off ? 'Tap to put it back' : 'Tap to leave it out'}">${esc(p.label)}<span class="xm-x" aria-hidden="true"></span></button>`).join('');
    return `<div class="kc-rq xm-read" role="group" aria-label="Read as"><span class="xs muted">Read as</span>${c}</div>`;
  }
  const askRow = r => (window.Ask && window.Ask.ON && window.Ask.ON() && r.nWords >= 3 ? `<button class="btn block xm-ask" data-act="xmAsk">Ask about this ›</button>` : '');

  window.ExMean = { parse, run, chipsHtml, askRow, info };
})();
