/* GymDay 1.79 · The equipment, piece by piece, with pictures (gear179.js, gear179.css). 62 drawings.
   Which of the 526 exercises needs what was written by hand from each exercise's own steps; a piece that only helps has a question mark.
   Used in: Library → All exercises → Equipment (pick one from its picture), an exercise's page (You need), and My gym (take away what your gym doesn't have).
   window.__gear179 = false: the eight kinds as words, as before. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || window.__gear179 === false) return;
  const { ACT, esc, VIEWS } = A, { ic } = N, D = S.data, st = () => D.settings, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const USE = { 
    'smith': 'smith-ohp smith-bench smith-incline-bench smith-close-grip-bench smith-hip-thrust smith-decline-bench smith-row smith-squat smith-rdl smith-hip-raise smith-shrug smith-split-squat smith-calf-raise',
    'bench': 'smith-ohp smith-bench smith-incline-bench smith-close-grip-bench smith-hip-thrust close-grip-bench wrist-curl reverse-wrist-curl bench-press incline-bench hip-thrust barbell-rollout-bench seated-barbell-twist reverse-grip-bench wide-grip-bench seal-row seated-barbell-ohp skull-crusher overhead-ez-ext db-shoulder-press arnold-press incline-db-curl concentration-curl spider-curl overhead-db-ext incline-db-press db-bench-press db-fly db-pullover one-arm-db-row chest-supported-row bulgarian-split-squat incline-db-fly db-squeeze-press neutral-grip-db-press incline-rear-delt-fly incline-hammer-curl db-skull-crusher db-wrist-curl db-reverse-wrist-curl db-kickback db-y-raise seated-cable-crunch incline-cable-fly cable-fly-lying bench-knee-tuck dragon-flag',
    'situp': 'smith-decline-bench decline-bench press-sit-up decline-db-press decline-db-fly decline-situp decline-oblique-crunch decline-reverse-crunch band-sit-up',
    'plate?': 'smith-calf-raise single-leg-calf-raise heel-elevated-goblet-squat db-calf-raise',
    'barbell': 'barbell-ohp back-squat front-squat good-morning rack-pull z-press barbell-lunge zercher-squat overhead-squat push-press barbell-thruster box-squat barbell-row yates-row pendlay-row romanian-deadlift stiff-leg-deadlift conventional-deadlift sumo-deadlift barbell-rollout-knees barbell-rollout-toes barbell-side-bend barbell-shrug upright-row barbell-curl reverse-curl floor-press snatch-grip-deadlift drag-curl behind-back-wrist-curl b-stance-rdl barbell-glute-bridge zercher-carry power-clean hang-clean clean-and-jerk barbell-snatch deficit-deadlift close-grip-bench wrist-curl reverse-wrist-curl bench-press incline-bench hip-thrust barbell-rollout-bench seated-barbell-twist reverse-grip-bench wide-grip-bench seal-row seated-barbell-ohp decline-bench press-sit-up',
    'rack': 'barbell-ohp back-squat front-squat good-morning rack-pull z-press barbell-lunge zercher-squat overhead-squat push-press barbell-thruster box-squat inverted-row wide-inverted-row underhand-inverted-row bodyweight-triceps-extension',
    'box': 'box-squat step-up seated-box-jump box-jump depth-jump',
    'plate': 'deficit-deadlift russian-twist weighted-crunch otis-up plate-twist svend-press plate-front-raise plate-pinch',
    'ezbar': 'ez-bar-curl skull-crusher overhead-ez-ext ez-preacher-curl',
    'preacher': 'ez-preacher-curl db-preacher-curl preacher-curl',
    'trapbar': 'trap-bar-deadlift trap-bar-shrug',
    'landmine': 't-bar-row meadows-row landmine-180 landmine-press landmine-squat',
    'dumbbell': 'db-shoulder-press arnold-press incline-db-curl concentration-curl spider-curl overhead-db-ext incline-db-press db-bench-press db-fly db-pullover one-arm-db-row chest-supported-row bulgarian-split-squat incline-db-fly db-squeeze-press neutral-grip-db-press incline-rear-delt-fly incline-hammer-curl db-skull-crusher db-wrist-curl db-reverse-wrist-curl db-kickback db-y-raise decline-db-press decline-db-fly db-preacher-curl step-up single-leg-calf-raise heel-elevated-goblet-squat db-calf-raise db-lateral-raise front-raise db-shrug db-curl hammer-curl farmers-walk goblet-squat walking-lunge single-leg-rdl db-side-bend spell-caster suitcase-carry db-rear-delt-fly reverse-lunge db-rdl db-floor-press db-bent-over-row renegade-row single-arm-db-press lean-away-lateral-raise db-upright-row db-rear-delt-row db-external-rotation cuban-press zottman-curl cross-body-hammer-curl single-arm-overhead-db-ext db-split-squat db-squat curtsy-lunge db-deadlift db-sumo-squat db-snatch db-thruster',
    'pecdeck': 'reverse-pec-deck pec-deck',
    'chestpress': 'machine-chest-press',
    'legext': 'leg-extension leg-extension-single',
    'legpress': 'leg-press leg-press-calf-raise leg-press-single leg-press-high-wide',
    'hacksquat': 'hack-squat reverse-hack-squat',
    'legcurl': 'lying-leg-curl',
    'calfmachine': 'standing-calf-raise',
    'captain': 'captains-chair',
    'ghd': 'glute-ham-raise ghd-sit-up',
    'assist': 'assisted-dip assisted-pull-up',
    'latpull': 'lat-pulldown-wide-neutral lat-pulldown-wide lat-pulldown-close lat-pulldown-neutral lat-pulldown-reverse lat-pulldown-single',
    'skierg': 'ski-erg',
    'cablerow': 'seated-cable-row seated-cable-row-wide single-arm-cable-row',
    'cable': 'seated-cable-crunch incline-cable-fly cable-fly-lying bosu-cable-crunch cable-lateral-raise cable-rear-delt-fly face-pull bayesian-curl cable-bar-curl cable-hammer-curl triceps-pushdown single-arm-pushdown overhead-cable-ext cable-fly-high cable-fly-mid cable-fly-low straight-arm-pulldown glute-kickback cable-crunch rope-crunch standing-cable-crunch cable-crunch-twist cable-reverse-crunch cable-side-bend cable-russian-twist cable-woodchop cable-lift cable-judo-flip pallof-press pallof-press-rotation cable-pull-through cable-chest-press single-arm-cable-fly lat-pulldown-crossover cable-shrug cable-y-raise cable-front-raise cable-upright-row cable-external-rotation cable-internal-rotation high-cable-curl single-arm-cable-curl rope-pushdown reverse-grip-pushdown cable-kickback cross-body-cable-ext cable-wrist-curl standing-cable-knee-raise cable-hip-abduction cable-hip-adduction horizontal-cable-woodchop',
    'bosu': 'bosu-cable-crunch',
    'pullup': 'pull-up chin-up hanging-leg-raise hanging-pike hanging-alt-knee-raise gorilla-chin-crunch toes-to-bar hanging-windshield-wipers hanging-oblique-knee-raise muscle-up archer-pull-up scapula-pull-up front-lever back-lever dead-hang wide-grip-pull-up neutral-grip-pull-up commando-pull-up l-sit-pull-up chest-to-bar-pull-up negative-pull-up one-arm-chin-up towel-pull-up flexed-arm-hang straight-bar-dip hanging-l-sit weighted-pull-up band-assisted-pull-up',
    'dipbelt': 'weighted-pull-up',
    'band': 'band-assisted-pull-up band-sit-up band-pull-apart band-face-pull',
    'dipbars': 'dips-triceps dips-chest dip-bar-leg-raise',
    'parallettes?': 'l-sit deficit-push-up',
    'bench?': 'bench-dip decline-push-up copenhagen-plank single-leg-hip-thrust incline-push-up',
    'box?': 'elevated-pike-push-up box-pistol-squat step-down lateral-step-up',
    'hyper': 'back-extension roman-chair-side-bend',
    'mat?': 'plank crunch crunch-hands-overhead cross-body-crunch bicycle-crunch oblique-crunch side-lying-oblique-crunch tuck-crunch elbow-to-knee heel-taps toe-touches cocoons side-jackknife reverse-crunch lying-leg-raise lying-knee-tuck seated-knee-tuck bent-knee-hip-raise bottoms-up flutter-kicks sit-up three-quarter-sit-up v-up janda-sit-up frog-sit-up side-plank push-up-side-plank butt-ups dead-bug hollow-hold hollow-rock lying-windshield-wipers bird-dog bear-plank plank-shoulder-taps side-plank-hip-dips plank-up-down rkc-plank superman glute-bridge frog-pump single-leg-glute-bridge fire-hydrant donkey-kick v-sit reverse-plank star-side-plank sphinx-push-up reverse-nordic',
    'shoes?': 'outdoor-run sprints brisk-walk stair-run shuttle-run',
    'abwheel': 'ab-wheel',
    'swissball': 'crunch-legs-on-ball ball-crunch ball-knee-tuck ball-side-bend stir-the-pot ball-pike ball-leg-curl ball-pass ball-rollout',
    'trx': 'trx-knee-tuck trx-fallout trx-row trx-push-up trx-y-fly trx-biceps-curl trx-triceps-extension trx-hamstring-curl',
    'miniband': 'banded-lateral-walk clamshell',
    'medball': 'mb-partner-twist mb-slam mb-sit-up-throw mb-sit-up-throw-one med-ball-slam med-ball-chest-pass wall-ball med-ball-rotational-throw',
    'tyre': 'sledgehammer-swings tire-flip',
    'kettlebell': 'kb-windmill kb-windmill-advanced kb-windmill-double kb-figure-8 kb-pass-between-legs bent-press turkish-get-up kettlebell-swing kb-american-swing kb-single-arm-swing kb-deadlift kb-clean kb-clean-press kb-snatch kb-press kb-push-press kb-bottoms-up-press kb-high-pull kb-halo kb-around-the-world kb-gorilla-row kb-front-squat kb-thruster kb-rack-carry kb-overhead-carry kb-plank-drag',
    'sled': 'sled-push sled-pull sled-drag sled-rope-pull',
    'battlerope': 'battle-ropes battle-rope-slams',
    'wristroller': 'wrist-roller',
    'gripper': 'hand-gripper',
    'sliders': 'slider-leg-curl body-saw',
    'rings': 'ring-chin-up ring-row skin-the-cat ring-muscle-up ring-push-up ring-fly ring-dip ring-support-hold',
    'sandbag': 'sandbag-clean sandbag-shouldering sandbag-carry sandbag-squat',
    'yoke': 'yoke-carry',
    'stone': 'atlas-stone',
    'log': 'log-press',
    'climbrope': 'rope-climb',
    'jumprope': 'double-unders jump-rope',
    'bag': 'heavy-bag',
    'rower': 'rowing-machine',
    'treadmill': 'treadmill',
    'bike': 'stationary-bike',
    'stairs': 'stair-climber',
    'elliptical': 'elliptical',
    'airbike': 'fan-bike',
    'roadbike': 'cycling-outdoor'  };
  const NAME = { barbell: 'Barbell', ezbar: 'EZ bar', trapbar: 'Trap bar', landmine: 'Landmine', rack: 'Squat rack', plate: 'Weight plate', dumbbell: 'Dumbbells', kettlebell: 'Kettlebell', bench: 'Bench', situp: 'Decline bench', preacher: 'Preacher bench', hyper: 'Back extension bench', ghd: 'GHD bench',
    smith: 'Smith machine', legpress: 'Leg press', hacksquat: 'Hack squat', legext: 'Leg extension', legcurl: 'Lying leg curl', calfmachine: 'Calf raise machine', chestpress: 'Chest press', pecdeck: 'Pec deck', assist: 'Assisted pull-up', captain: 'Captain’s chair', cable: 'Cable machine', latpull: 'Lat pulldown', cablerow: 'Cable row',
    pullup: 'Pull-up bar', dipbars: 'Dip bars', parallettes: 'Parallettes', rings: 'Rings', climbrope: 'Climbing rope', mat: 'Mat', box: 'Box',
    treadmill: 'Treadmill', bike: 'Exercise bike', airbike: 'Air bike', rower: 'Rowing machine', elliptical: 'Elliptical', stairs: 'Stair climber', skierg: 'Ski machine', jumprope: 'Skipping rope', roadbike: 'Bicycle', shoes: 'Running shoes',
    band: 'Long band', miniband: 'Mini band', trx: 'TRX straps', swissball: 'Exercise ball', bosu: 'BOSU', medball: 'Medicine ball', abwheel: 'Ab wheel', sliders: 'Sliders', dipbelt: 'Dip belt', gripper: 'Hand gripper', wristroller: 'Wrist roller', battlerope: 'Battle ropes', bag: 'Punching bag',
    sandbag: 'Sandbag', sled: 'Sled', tyre: 'Tyre', yoke: 'Yoke', stone: 'Atlas stone', log: 'Log' };
  // [title, its pieces, the kinds of exercises (My gym's switches) that bring them]
  const SETS = [['Weights and bars', 'dumbbell barbell kettlebell ezbar trapbar landmine plate'], ['Racks and benches', 'rack bench smith situp preacher hyper ghd'], ['Machines', 'legpress hacksquat legext legcurl calfmachine chestpress pecdeck assist captain'], ['Cables', 'cable latpull cablerow'],
    ['Bars to hang from', 'pullup dipbars parallettes rings climbrope'], ['Cardio', 'treadmill bike airbike rower elliptical stairs skierg jumprope roadbike shoes'], ['Small things', 'mat box band miniband trx swissball bosu medball abwheel sliders dipbelt gripper wristroller battlerope bag'], ['Strongman', 'sandbag sled tyre yoke stone log']].map(([t, k]) => [t, k.split(' ')]);
  const need = {}, help = {}; for (const [k, ids] of Object.entries(USE)) { const h = k.endsWith('?'), key = h ? k.slice(0, -1) : k; for (const id of ids.split(' ')) ((h ? help : need)[id] = (h ? help : need)[id] || []).push(key); }
  const at = k => SETS.findIndex(x => x[1].includes(k)) * 100 + SETS.find(x => x[1].includes(k))[1].indexOf(k); for (const o of [need, help]) for (const id of Object.keys(o)) o[id].sort((a, b) => at(a) - at(b));          // the weight first, then what it stands on
  const needs = id => need[id] || [], all = id => needs(id).concat(help[id] || []), pic = k => `img/g/${k}.webp`, img = (k, c) => `<img${c ? ` class="${c}"` : ''} src="${pic(k)}" alt="" width="300" height="300" loading="lazy" decoding="async">`;
  const seen = e => !(D.ex[e.id] || {}).hide, count = {}; const countOf = k => { if (!Object.keys(count).length) for (const e of S.allExercises()) for (const x of all(e.id)) count[x] = (count[x] || 0) + (seen(e) ? 1 : 0); return count[k] || 0; };

  // ---------------- the library's filter: one of the eight kinds, or one piece ('g:legpress') ----------------
  const isPiece = v => typeof v === 'string' && v.startsWith('g:') && !!NAME[v.slice(2)];
  const fits = (e, v) => (isPiece(v) ? all(e.id).includes(v.slice(2)) : e.equip === v);
  const label = v => (isPiece(v) ? NAME[v.slice(2)] : v);
  const KIND = { All: 'Any', Smith: 'Smith machine', Bodyweight: 'Body weight', Cardio: 'Cardio', Machine: 'Any machine', Cable: 'Any cable', Barbell: 'Any bar' };
  function sheet(cur) {
    for (const k of Object.keys(count)) delete count[k];
    const chips = ['All', 'Bodyweight', 'Machine', 'Cable', 'Barbell', 'Cardio'].concat(isPiece(cur) || ['All', 'Bodyweight', 'Machine', 'Cable', 'Barbell', 'Cardio'].includes(cur) ? [] : [cur]).map(x => `<button type="button" class="chip${x === cur ? ' on' : ''}" data-act="r9Pick" data-to="libEquip" data-g="${esc(x)}" aria-pressed="${x === cur}">${esc(KIND[x] || x)}</button>`).join('');
    A.openSheet(`<h2>Which equipment?</h2><div class="r9-opts" role="group" aria-label="A whole kind">${chips}</div>${SETS.map(([t, ks]) => `<div class="n-sec g9-h">${t}</div><div class="g9-g">${ks.map(k => `<button type="button" class="g9-t${cur === 'g:' + k ? ' on' : ''}" data-act="r9Pick" data-to="libEquip" data-g="g:${k}" aria-pressed="${cur === 'g:' + k}" aria-label="${esc(NAME[k])}, ${plural(countOf(k), 'exercise')}">${img(k)}<b>${esc(NAME[k])}</b><span>${countOf(k)}</span></button>`).join('')}</div>`).join('')}
      <div class="n-rowsbox g9-my">${N.row('g9Gym', 'house', 'My gym', 'Leave out what it doesn’t have')}</div><button class="btn block mt12" data-act="closeSheet">Close</button>`);
  }
  ACT.g9Gym = () => { A.closeSheet(); A.go('gym'); };

  // ---------------- an exercise's page: You need ----------------
  const strip = ex => { const a = needs(ex.id), b = help[ex.id] || []; if (!a.length && !b.length) return ''; return `<div class="card g9-n"><h3>${a.length ? 'You need' : 'Good to have'}</h3><div class="g9-nl">${a.concat(b).map((k, i) => `<button type="button" class="g9-nb" data-act="g9Use" data-k="${k}" aria-label="${esc(NAME[k])}${i >= a.length && a.length ? ', good to have' : ''}: every exercise with it">${img(k)}<span>${esc(NAME[k])}${i >= a.length && a.length ? '<small>if you have it</small>' : ''}</span></button>`).join('')}</div></div>`; };
  // every exercise that uses this piece, in the library
  ACT.g9Use = el => { const v = 'g:' + el.dataset.k; if (!isPiece(v)) return; A.setRoot('library'); if (ACT.libView) ACT.libView({ dataset: { v: 'all' } }); ACT.libEquip({ dataset: { g: v } }); window.scrollTo(0, 0); };

  // ---------------- My gym: the eight kinds, and piece by piece ----------------
  const T = () => window.Trainer, place = () => T().gym(), OFF = { Barbell: 'barbell ezbar trapbar landmine', Dumbbell: 'dumbbell', Cable: 'cable latpull cablerow', Machine: 'legpress hacksquat legext legcurl calfmachine chestpress pecdeck assist captain', Smith: 'smith', Cardio: 'treadmill bike airbike rower elliptical stairs' };
  const gone = g => new Set((g || place()).not || []), byKind = g => new Set(((g || place()).off || []).flatMap(k => (OFF[k] || '').split(' '))), lacks = (ex, g) => { const n = (g || place()).not; return !!(n && n.length) && needs(ex.id).some(k => n.includes(k)); };
  const list = () => { const off = byKind(); return SETS.map(([t, ks]) => [t, ks.filter(k => !['mat', 'shoes', 'parallettes'].includes(k) && !off.has(k))]).filter(x => x[1].length); };
  const KPIC = { Barbell: 'barbell', Dumbbell: 'dumbbell', Cable: 'cable', Machine: 'chestpress', Smith: 'smith', Bodyweight: 'pullup', Cardio: 'treadmill', Other: 'swissball' };
  const kindPic = k => (KPIC[k] ? img(KPIC[k], 'g9-kp') : '');
  function row() { const n = [...gone()].filter(k => !byKind().has(k)); return `<button type="button" class="card g9-pc" data-act="g9Pieces"><span class="g9-mini" aria-hidden="true">${['legpress', 'bench', 'latpull'].map(k => img(k)).join('')}</span><span class="grow"><b>Piece by piece</b><span>${n.length ? `Missing: ${esc(n.slice(0, 3).map(k => NAME[k].toLowerCase()).join(', '))}${n.length > 3 ? ` and ${n.length - 3} more` : ''}` : 'Is one machine missing?'}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`; }
  const leftOut = () => { const n = T().missing(); return n ? `${plural(n, 'exercise')} left out` : 'Nothing left out'; };
  VIEWS.gear = { html() { const not = gone(); return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Piece by piece</h1><div class="sub">Tap what ${esc(T().at())} doesn’t have</div></div></div><p class="g9-left" id="g9left" role="status">${leftOut()}</p>${list().map(([t, ks]) => `<div class="n-sec g9-h">${t}</div><div class="g9-g">${ks.map(k => { const has = !not.has(k); return `<button type="button" class="g9-t g9-has${has ? '' : ' no'}" data-act="g9Has" data-k="${k}" aria-pressed="${has}" aria-label="${esc(NAME[k])}">${img(k)}<b>${esc(NAME[k])}</b><i aria-hidden="true">${has ? ic('check', 14, 3) : ''}</i></button>`; }).join('')}</div>`).join('')}`; } };
  ACT.g9Pieces = () => A.go('gear');
  ACT.g9Has = el => { const g = place(), k = el.dataset.k, s = gone(g); if (!NAME[k]) return; if (s.has(k)) s.delete(k); else s.add(k); g.not = [...s]; st().gymUse = true; S.save(); const has = !s.has(k); el.classList.toggle('no', !has); el.setAttribute('aria-pressed', String(has)); const i = el.querySelector('i'); if (i) i.innerHTML = has ? ic('check', 14, 3) : ''; const l = document.getElementById('g9left'); if (l) l.textContent = leftOut(); };

  // the form card's picture went with this: the strip shows the exact pieces
  if (window.GDAnatomy) { const g0 = window.GDAnatomy.gear; window.GDAnatomy.gear = e => (all(e.id).length ? null : g0 ? (e.equip === 'Machine' ? null : g0(e)) : null); }
  window.Gear179 = { needs, all, name: k => NAME[k], pic, fits, label, isPiece, sheet, strip, lacks, kindPic, row, NAME, SETS, USE };
})();
