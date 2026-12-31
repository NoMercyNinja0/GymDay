/* GymDay 1.71 · Your trainer: how it thinks (plan171.js). What the person sees of it is trainer171.js.
   Everything here runs on the phone, from what the person answered (settings.tr) and their own log:
   · make(): a week of workouts. A split by the days they can train; for every movement (squat, press, row …) the exercise that fits their gym,
     their level, what they already do and what goes well for them; as many as fit the minutes they have;
   · next(): what to lift next time. Every set at the top of the rep range: heavier. Else one more rep. Far under it: lighter. After a break: lighter;
   · first(): a careful weight for an exercise they have never done, from a lift they know, else from body weight;
   · where(): which workout of the plan is next. A missed day is not lost: the plan waits;
   · advice(): at most one suggestion at a time.
   How many sets and how often come from the sources on the page "Health sources" (src170.js, topic "plan").
   window.__tr171 = false, before the page loads: Trainer mode as it was in 1.70. */
(function () {
  'use strict';
  const A = window.App, S = window.Store; if (!A || !S || window.__tr171 === false) return;
  const D = S.data, M = S.meta, DAY = 86400000, st = () => D.settings, tr = () => st().tr || null;
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

  // =====================================================================================================
  // The exercises the trainer works with, by movement and in the order it likes them.
  // [level from, level to, what it loads most (s shoulder, b lower back, k knee, w wrist and elbow), what it needs at home, how heavy a beginner's
  //  ten reps are, as a part of body weight: men, women (each hand for dumbbells)]. '+' in front: only for someone who already does it.
  // =====================================================================================================
  const L = {
    SQ: { 'back-squat': [1, 2, 'bk', '', .6, .4], 'leg-press': [0, 2, '', '', 1.1, .8], 'hack-squat': [1, 2, 'k', '', .5, .35], 'smith-squat': [0, 2, 'k', '', .5, .35], 'goblet-squat': [0, 1, '', '', .2, .14], 'horizontal-leg-press': [0, 2, '', '', 1, .7], 'heel-elevated-goblet-squat': [1, 2, 'k', '', .2, .14], 'db-squat': [0, 2, '', '', .15, .1],
      '+front-squat': [2, 2, 'kwb', '', .45, .3], '+box-squat': [1, 2, 'b', '', .55, .38], '+belt-squat': [1, 2, 'k', '', .6, .4], '+pendulum-squat': [1, 2, 'k', '', .4, .28], '+v-squat': [1, 2, 'k', '', .6, .4], '+leg-press-single': [0, 2, '', '', .5, .35], 'split-squat': [0, 2, 'k', '', 0, 0], 'air-squat': [0, 1, '', '', 0, 0], 'box-pistol-squat': [1, 2, 'k', '', 0, 0] },
    HG: { 'romanian-deadlift': [1, 2, 'b', '', .55, .38], 'db-rdl': [0, 2, 'b', '', .18, .12], 'conventional-deadlift': [1, 2, 'b', '', .8, .55], 'trap-bar-deadlift': [1, 2, 'b', '', .8, .55], 'cable-pull-through': [0, 2, '', '', .3, .22], 'back-extension': [0, 2, '', 'gym', 0, 0], 'kettlebell-swing': [1, 2, 'b', 'kb', .2, .14],
      '+sumo-deadlift': [1, 2, 'b', '', .8, .55], '+stiff-leg-deadlift': [1, 2, 'b', '', .5, .35], '+smith-rdl': [1, 2, 'b', '', .5, .35], '+single-leg-rdl': [1, 2, 'b', '', .1, .07], '+rack-pull': [1, 2, 'b', '', .9, .6], 'single-leg-glute-bridge': [1, 2, '', '', 0, 0], 'glute-bridge': [0, 2, '', '', 0, 0] },
    GL: { 'hip-thrust': [1, 2, '', 'bn', .7, .55], 'hip-thrust-machine': [0, 2, '', '', .7, .5], 'smith-hip-thrust': [0, 2, '', '', .6, .45], 'hip-abduction': [0, 2, '', '', .45, .4], 'glute-kickback': [0, 2, '', '', .1, .08], 'leg-press-high-wide': [0, 2, '', '', 1, .75], 'barbell-glute-bridge': [0, 2, '', '', .6, .45], 'db-sumo-squat': [0, 2, 'k', '', .25, .18],
      '+glute-kickback-machine': [0, 2, '', '', .3, .25], 'single-leg-hip-thrust': [1, 2, '', '', 0, 0], 'single-leg-glute-bridge': [0, 2, '', '', 0, 0], 'glute-bridge': [0, 1, '', '', 0, 0] },
    LU: { 'bulgarian-split-squat': [1, 2, 'k', 'bn', .09, .06], 'reverse-lunge': [0, 2, '', '', .09, .06], 'walking-lunge': [0, 2, 'k', '', .09, .06], 'db-split-squat': [0, 2, 'k', '', .09, .06], 'step-up': [0, 2, 'k', '', .08, .055], '+smith-split-squat': [1, 2, 'k', '', .25, .16], '+barbell-lunge': [1, 2, 'kb', '', .3, .2], 'split-squat': [0, 2, 'k', '', 0, 0], 'forward-lunge': [0, 1, 'k', '', 0, 0] },
    QI: { 'leg-extension': [0, 2, 'k', '', .4, .28], '+leg-extension-single': [1, 2, 'k', '', .18, .12], 'reverse-nordic': [1, 2, 'k', '', 0, 0] },
    HI: { 'seated-leg-curl': [0, 2, '', '', .37, .25], 'lying-leg-curl': [0, 2, '', '', .32, .2], '+standing-leg-curl': [0, 2, '', '', .16, .1], 'slider-leg-curl': [0, 2, '', 'sl', 0, 0], '+nordic-curl': [2, 2, 'k', '', 0, 0] },
    CA: { 'standing-calf-raise': [0, 2, '', '', .6, .45], 'seated-calf-raise': [0, 2, '', '', .35, .25], 'leg-press-calf-raise': [0, 2, '', '', .9, .7], 'smith-calf-raise': [0, 2, '', '', .55, .4], 'db-calf-raise': [0, 2, '', '', .15, .11], '+donkey-calf-raise': [0, 2, '', '', .6, .45], 'single-leg-calf-raise': [0, 2, '', '', .08, .06], 'bodyweight-calf-raise': [0, 2, '', '', 0, 0] },
    HP: { 'bench-press': [1, 2, 'sw', 'bn', .45, .25], 'db-bench-press': [0, 2, '', 'bn', .18, .09], 'machine-chest-press': [0, 2, '', '', .42, .22], 'smith-bench': [0, 2, 's', '', .4, .22], 'neutral-grip-db-press': [0, 2, '', 'bn', .16, .08], 'cable-chest-press': [0, 2, '', '', .15, .08], '+plate-loaded-chest-press': [0, 2, '', '', .4, .22], '+decline-bench': [1, 2, 's', '', .48, .27], '+decline-machine-press': [0, 2, '', '', .45, .25], '+dips-chest': [1, 2, 's', 'gym', 0, 0],
      'db-floor-press': [0, 2, '', '', .16, .08], 'push-up': [1, 2, 'w', '', 0, 0], 'incline-push-up': [0, 0, 'w', '', 0, 0], 'knee-push-up': [0, 0, 'w', '', 0, 0], 'deficit-push-up': [2, 2, 'w', '', 0, 0] },
    IP: { 'incline-db-press': [0, 2, '', 'bn', .15, .08], 'incline-bench': [1, 2, 's', 'bn', .38, .2], 'incline-machine-press': [0, 2, '', '', .35, .2], 'smith-incline-bench': [0, 2, 's', '', .35, .2], 'decline-push-up': [1, 2, 'w', '', 0, 0], 'incline-push-up': [0, 0, 'w', '', 0, 0], 'knee-push-up': [0, 0, 'w', '', 0, 0], 'wide-push-up': [1, 2, 'sw', '', 0, 0] },
    CF: { 'pec-deck': [0, 2, '', '', .38, .2], 'cable-fly-mid': [0, 2, '', '', .1, .05], 'cable-fly-low': [0, 2, '', '', .08, .04], 'cable-fly-high': [0, 2, '', '', .11, .055], 'db-fly': [1, 2, 's', 'bn', .1, .05], '+incline-db-fly': [1, 2, 's', 'bn', .09, .045], '+single-arm-cable-fly': [0, 2, '', '', .09, .045] },
    VP: { 'db-shoulder-press': [0, 2, 's', '', .13, .07], 'barbell-ohp': [1, 2, 'sbw', '', .32, .2], 'machine-shoulder-press': [0, 2, 's', '', .3, .16], 'smith-ohp': [0, 2, 's', '', .3, .18], 'landmine-press': [0, 2, '', 'gym', .15, .08], '+seated-barbell-ohp': [1, 2, 's', '', .32, .2], '+arnold-press': [1, 2, 's', '', .11, .06], 'pike-push-up': [0, 2, 'sw', '', 0, 0], 'elevated-pike-push-up': [2, 2, 'sw', '', 0, 0] },
    SD: { 'db-lateral-raise': [0, 2, '', '', .065, .035], 'cable-lateral-raise': [0, 2, '', '', .05, .03], 'machine-lateral-raise': [0, 2, '', '', .25, .15], '+lean-away-lateral-raise': [1, 2, '', '', .06, .03], '+upright-row': [1, 2, 's', '', .28, .17] },
    RD: { 'face-pull': [0, 2, '', '', .2, .12], 'reverse-pec-deck': [0, 2, '', '', .28, .16], 'cable-rear-delt-fly': [0, 2, '', '', .05, .03], 'db-rear-delt-fly': [0, 2, '', '', .055, .03], '+incline-rear-delt-fly': [0, 2, '', 'bn', .055, .03], 'band-face-pull': [0, 2, '', 'bd', 0, 0], 'band-pull-apart': [0, 2, '', 'bd', 0, 0] },
    HR: { 'seated-cable-row': [0, 2, '', '', .5, .33], 'chest-supported-row': [0, 2, '', 'bn', .15, .1], 'one-arm-db-row': [0, 2, '', '', .2, .12], 'barbell-row': [1, 2, 'b', '', .45, .28], 'machine-row': [0, 2, '', '', .45, .3], 'chest-supported-t-bar-row': [0, 2, '', '', .35, .2], 't-bar-row': [1, 2, 'b', '', .35, .2], 'seated-cable-row-wide': [0, 2, '', '', .45, .3],
      '+pendlay-row': [1, 2, 'b', '', .42, .26], '+yates-row': [1, 2, 'b', '', .5, .3], '+smith-row': [1, 2, 'b', '', .42, .26], '+meadows-row': [1, 2, 'b', '', .2, .12], '+machine-low-row': [0, 2, '', '', .45, .3], '+machine-high-row': [0, 2, '', '', .45, .3], '+single-arm-cable-row': [0, 2, '', '', .22, .14], '+seal-row': [1, 2, '', '', .35, .22], 'db-bent-over-row': [1, 2, 'b', '', .15, .1], 'inverted-row': [0, 2, '', 'pb', 0, 0], 'superman': [0, 2, '', '', 0, 0] },
    VL: { 'lat-pulldown-wide': [0, 2, '', '', .5, .33], 'pull-up': [2, 2, '', 'pb', 0, 0], 'lat-pulldown-close': [0, 2, '', '', .52, .34], 'lat-pulldown-neutral': [0, 2, '', '', .5, .33], 'machine-lat-pulldown': [0, 2, '', '', .5, .33], 'chin-up': [1, 2, 'w', 'pb', 0, 0], 'assisted-pull-up': [0, 1, '', '', .4, .5], '+lat-pulldown-reverse': [0, 2, 'w', '', .5, .33], '+lat-pulldown-single': [0, 2, '', '', .22, .14], '+wide-grip-pull-up': [1, 2, '', 'pb', 0, 0], '+neutral-grip-pull-up': [1, 2, '', 'pb', 0, 0], '+weighted-pull-up': [2, 2, '', 'pb', 0, 0],
      'negative-pull-up': [0, 1, '', 'pb', 0, 0], 'db-pullover': [0, 2, 's', 'bn', .2, .12], '+straight-arm-pulldown': [0, 2, '', '', .25, .15] },
    BI: { 'db-curl': [0, 2, '', '', .1, .055], 'cable-bar-curl': [0, 2, '', '', .24, .13], 'hammer-curl': [0, 2, '', '', .11, .06], 'incline-db-curl': [1, 2, '', 'bn', .085, .05], 'ez-bar-curl': [0, 2, '', '', .26, .15], 'cable-hammer-curl': [0, 2, '', '', .24, .13], 'preacher-curl': [0, 2, '', '', .25, .14], 'bayesian-curl': [1, 2, '', '', .1, .06], '+barbell-curl': [1, 2, 'w', '', .28, .16], '+machine-biceps-curl': [0, 2, '', '', .28, .15], '+ez-preacher-curl': [1, 2, '', '', .22, .13], '+db-preacher-curl': [1, 2, '', 'bn', .09, .05], '+concentration-curl': [0, 2, '', '', .09, .05], '+spider-curl': [1, 2, '', 'bn', .08, .045], '+high-cable-curl': [1, 2, '', '', .1, .06], '+single-arm-cable-curl': [0, 2, '', '', .11, .06] },
    TR: { 'triceps-pushdown': [0, 2, '', '', .27, .15], 'overhead-cable-ext': [0, 2, 'w', '', .2, .12], 'rope-pushdown': [0, 2, '', '', .24, .13], 'overhead-db-ext': [0, 2, 'sw', '', .15, .09], 'skull-crusher': [1, 2, 'w', 'bn', .25, .14], 'close-grip-bench': [1, 2, 'w', 'bn', .38, .2], 'db-kickback': [0, 1, '', '', .05, .03], 'db-skull-crusher': [1, 2, 'w', 'bn', .08, .05], '+single-arm-pushdown': [0, 2, '', '', .1, .06], '+triceps-extension-machine': [0, 2, 'w', '', .3, .17], '+seated-dip-machine': [0, 2, 's', '', .5, .3], '+dips-triceps': [1, 2, 's', 'gym', 0, 0], '+overhead-ez-ext': [1, 2, 'sw', '', .22, .13],
      'diamond-push-up': [1, 2, 'w', '', 0, 0], 'bench-dip': [0, 2, 's', '', 0, 0] },
    CO: { 'cable-crunch': [1, 2, '', '', .3, .2], 'machine-crunch': [0, 2, 'b', '', .35, .22], 'hanging-leg-raise': [1, 2, '', 'pb', 0, 0], 'captains-chair': [0, 2, '', '', 0, 0], 'reverse-crunch': [0, 2, 'b', '', 0, 0], 'dead-bug': [0, 2, '', '', 0, 0], 'pallof-press': [0, 2, '', '', .12, .08], 'ab-wheel': [1, 2, 'b', 'gym', 0, 0], 'lying-leg-raise': [1, 2, 'b', '', 0, 0], 'bicycle-crunch': [0, 2, 'b', '', 0, 0], 'bird-dog': [0, 2, '', '', 0, 0] },
    CD: { 'treadmill': [0, 2, 'k', '', 0, 0], 'stationary-bike': [0, 2, '', '', 0, 0], 'elliptical': [0, 2, '', '', 0, 0], 'rowing-machine': [0, 2, 'b', '', 0, 0], 'brisk-walk': [0, 2, '', '', 0, 0], 'jumping-jacks': [0, 2, 'k', '', 0, 0] },
  };
  const AT = {}, RATIO = {}, EXTRA = new Set();          // exercise -> its movements; how heavy it is next to the others; only for someone who does it
  for (const p of Object.keys(L)) for (const k of Object.keys(L[p])) { const id = k.replace('+', ''); if (k !== id) { EXTRA.add(id); L[p][id] = L[p][k]; delete L[p][k]; } (AT[id] || (AT[id] = [])).push(p); if (L[p][id][4]) RATIO[id] = [L[p][id][4], L[p][id][5]]; }
  const FAM = { HP: 'press', IP: 'press', VP: 'press', CF: 'press', TR: 'press', SD: 'press', HR: 'pull', VL: 'pull', BI: 'pull', RD: 'pull', SQ: 'leg', LU: 'leg', QI: 'leg', CA: 'leg', HG: 'hip', GL: 'hip', HI: 'hip' };
  const GROUP = { SQ: 'Quads', LU: 'Quads', QI: 'Quads', HG: 'Hamstrings', HI: 'Hamstrings', GL: 'Glutes', CA: 'Calves', HP: 'Chest', IP: 'Chest', CF: 'Chest', VP: 'Shoulders', SD: 'Shoulders', RD: 'Shoulders', HR: 'Back', VL: 'Back', BI: 'Biceps', TR: 'Triceps', CO: 'Core', CD: '' };

  // =====================================================================================================
  // A week of workouts
  // =====================================================================================================
  // a workout's places: [movement, how it is trained (M the main lift, S second, I small, C core and calves), what counts first when time is short], in the order they are done
  const DAYS = {
    UA: [['HP', 'M', 1], ['HR', 'M', 2], ['VP', 'S', 3], ['VL', 'S', 4], ['CF', 'I', 9], ['SD', 'I', 6], ['RD', 'I', 8], ['BI', 'I', 5], ['TR', 'I', 7], ['CO', 'C', 10]],
    UB: [['VL', 'M', 2], ['IP', 'M', 1], ['HR', 'S', 3], ['CF', 'I', 6], ['SD', 'I', 5], ['RD', 'I', 8], ['TR', 'I', 4], ['BI', 'I', 7], ['CO', 'C', 10]],
    LA: [['SQ', 'M', 1], ['HG', 'S', 2], ['LU', 'S', 8], ['QI', 'I', 4], ['HI', 'I', 3], ['GL', 'I', 7], ['CA', 'C', 5], ['CO', 'C', 6]],
    LB: [['SQ', 'M', 1], ['HG', 'S', 2], ['LU', 'S', 3], ['GL', 'I', 7], ['HI', 'I', 4], ['QI', 'I', 8], ['CA', 'C', 5], ['CO', 'C', 6]],
    LS: [['HG', 'M', 1], ['SQ', 'S', 2], ['LU', 'S', 3], ['GL', 'I', 7], ['HI', 'I', 4], ['QI', 'I', 8], ['CA', 'C', 5], ['CO', 'C', 6]],          // for strength: the deadlift day
    FA: [['SQ', 'M', 1], ['HP', 'M', 2], ['HR', 'M', 3], ['HI', 'I', 6], ['SD', 'I', 5], ['TR', 'I', 7], ['BI', 'I', 8], ['CA', 'C', 9], ['CO', 'C', 4]],
    FB: [['HG', 'M', 1], ['VL', 'M', 2], ['VP', 'S', 3], ['LU', 'S', 3.2], ['CF', 'I', 8], ['BI', 'I', 6], ['RD', 'I', 7], ['CA', 'C', 9], ['CO', 'C', 5]],
    FC: [['SQ', 'M', 1], ['IP', 'M', 2], ['HR', 'S', 3], ['GL', 'S', 4], ['SD', 'I', 6], ['TR', 'I', 7], ['BI', 'I', 8], ['CA', 'C', 9], ['CO', 'C', 5]],
    PA: [['HP', 'M', 1], ['IP', 'S', 2], ['VP', 'S', 3], ['CF', 'I', 6], ['SD', 'I', 4], ['TR', 'I', 5], ['TR', 'I', 7]],
    PB: [['IP', 'M', 1], ['HP', 'S', 2], ['VP', 'S', 4], ['CF', 'I', 6], ['SD', 'I', 3], ['TR', 'I', 5], ['TR', 'I', 7]],
    QA: [['VL', 'M', 1], ['HR', 'M', 2], ['HR', 'S', 5], ['RD', 'I', 4], ['BI', 'I', 3], ['BI', 'I', 6], ['CO', 'C', 7]],
    QB: [['HR', 'M', 1], ['VL', 'S', 2], ['VL', 'S', 5], ['RD', 'I', 4], ['BI', 'I', 3], ['BI', 'I', 6], ['CO', 'C', 7]],
  };
  const SPLIT = { 2: [['Full body A', 'FA'], ['Full body B', 'FB']], 3: [['Full body A', 'FA'], ['Full body B', 'FB'], ['Full body C', 'FC']], 4: [['Upper A', 'UA'], ['Lower A', 'LA'], ['Upper B', 'UB'], ['Lower B', 'LB']],
    5: [['Upper', 'UA'], ['Lower', 'LA'], ['Push', 'PB'], ['Pull', 'QB'], ['Legs', 'LB']], 6: [['Push A', 'PA'], ['Pull A', 'QA'], ['Legs A', 'LA'], ['Push B', 'PB'], ['Pull B', 'QB'], ['Legs B', 'LB']] };
  const REPS = { muscle: { M: [6, 10], S: [8, 12], I: [10, 15], C: [10, 15] }, strength: { M: [4, 6], S: [6, 10], I: [8, 12], C: [10, 15] }, fit: { M: [8, 12], S: [10, 15], I: [12, 15], C: [12, 20] } };
  const rangeFor = (goal, cls, lvl) => (cls === 'M' && lvl === 0 ? (goal === 'strength' ? [5, 8] : [8, 12]) : (REPS[goal] || REPS.muscle)[cls]);
  // moves with body weight have a range of their own: how hard they are doesn't change with a plate
  const BWR = { 'glute-bridge': [15, 20], 'single-leg-glute-bridge': [10, 15], 'single-leg-hip-thrust': [10, 15], 'air-squat': [15, 20], 'split-squat': [10, 15], 'forward-lunge': [10, 15], 'box-pistol-squat': [5, 8], 'reverse-nordic': [6, 10], 'slider-leg-curl': [8, 12], 'nordic-curl': [3, 6], 'back-extension': [10, 15], 'bodyweight-calf-raise': [15, 20],
    'push-up': [8, 15], 'incline-push-up': [8, 15], 'knee-push-up': [8, 15], 'decline-push-up': [8, 15], 'wide-push-up': [8, 15], 'deficit-push-up': [8, 12], 'diamond-push-up': [6, 12], 'pike-push-up': [6, 12], 'elevated-pike-push-up': [5, 8], 'bench-dip': [8, 15], 'dips-chest': [5, 10], 'dips-triceps': [5, 10], 'inverted-row': [8, 12], 'superman': [10, 15],
    'pull-up': [4, 8], 'chin-up': [4, 8], 'wide-grip-pull-up': [4, 8], 'neutral-grip-pull-up': [4, 8], 'weighted-pull-up': [4, 8], 'negative-pull-up': [3, 5], 'assisted-pull-up': [6, 10], 'band-face-pull': [15, 20], 'band-pull-apart': [15, 20],
    'dead-bug': [8, 12], 'bird-dog': [8, 12], 'reverse-crunch': [10, 15], 'bicycle-crunch': [12, 20], 'lying-leg-raise': [8, 12], 'hanging-leg-raise': [8, 12], 'captains-chair': [8, 15], 'ab-wheel': [6, 10] };
  const aimOf = rr => (rr[1] - rr[0] <= 2 ? rr[0] + 1 : Math.round((rr[0] + rr[1]) / 2));
  const SETS = { muscle: { M: [3, 4, 4], S: [3, 3, 3], I: [2, 3, 3], C: [2, 3, 3] }, strength: { M: [3, 4, 5], S: [3, 3, 3], I: [2, 2, 3], C: [2, 2, 3] }, fit: { M: [3, 3, 3], S: [2, 3, 3], I: [2, 2, 3], C: [2, 2, 2] } };
  // minutes one set takes with the rest after it, and the most exercises for the time there is
  const PACE = { muscle: { M: 2.6, S: 2.2, I: 1.8, C: 1.5 }, strength: { M: 3.4, S: 2.5, I: 1.9, C: 1.5 }, fit: { M: 2.1, S: 1.9, I: 1.6, C: 1.4 } };
  const MOST = m => (m <= 30 ? 4 : m <= 45 ? 6 : m <= 60 ? 7 : 8);
  const FOCUS = { chest: { CF: 3.4, HP: 0, IP: 0 }, back: { HR: 0, VL: 0, RD: 3.6 }, shoulders: { SD: 2.4, RD: 3.6, VP: 1.6 }, arms: { BI: 3.3, TR: 3.4 }, legs: { SQ: 0, QI: 2.6, HI: 2.4, LU: 3 }, glutes: { GL: 1.6, HG: 0, LU: 3.2 }, core: { CO: 2.6 } };
  const PLUS = { chest: ['HP', 'IP'], back: ['HR', 'VL'], shoulders: ['SD'], arms: ['BI', 'TR'], legs: ['SQ'], glutes: ['GL'], core: ['CO'] };          // one set more of these

  // how fast this person goes from set to set, next to the usual: from their own timed exercises
  function pace() {
    const r = [], AF = window.After175; for (const s of D.sessions.slice(0, 30)) { if (AF && AF.fake(s)) continue; for (const it of s.items || []) { const n = (it.sets || []).filter(x => x.done).length; if (!it.skipped && it.ms > 0 && n >= 2) r.push(it.ms / n / 60000); } }          // 1.76: not from a workout that was logged afterwards
    if (r.length < 12) return 1; r.sort((a, b) => a - b); return clamp(r[r.length >> 1] / 2.2, 0.75, 1.35);
  }

  // ---------------- what there is to train with ----------------
  const gymOf = () => (window.Trainer && window.Trainer.gyms ? window.Trainer.gyms().find(g => g.id === 'gym') || window.Trainer.gym() : { off: [] });
  function can(id, o) {
    const ex = S.getEx(id); if (!ex || (D.ex[id] || {}).hide) return false; const c = (AT[id] || []).map(p => L[p][id])[0], need = c ? c[3] : '', kit = o.place === 'body' ? (o.kit || []).filter(k => k === 'pb') : o.kit || [];
    if (o.place === 'gym') return !(o.off || gymOf().off || []).includes(ex.equip) && !(window.Gear179 && window.Gear179.lacks(ex, gymOf()));
    if (need === 'gym' || ['Cable', 'Machine', 'Smith', 'Cardio'].includes(ex.equip)) return false;
    if (ex.equip === 'Barbell' && !kit.includes('bb')) return false; if (ex.equip === 'Dumbbell' && !kit.includes('db')) return false;
    if (ex.equip === 'Other' && need !== 'sl' && !kit.includes(need)) return false;
    return !['bn', 'pb'].includes(need) || kit.includes(need);
  }
  // what the log says about an exercise: how often lately, liked, stuck, going up
  function known() {
    const now = Date.now(), n = {}, up = {}; for (const s of D.sessions) { if (s.start < now - 150 * DAY) break; for (const it of s.items || []) if (!it.skipped && (it.sets || []).some(S.work)) n[it.ex] = (n[it.ex] || 0) + (s.start > now - 45 * DAY ? 1 : 0.5); }
    for (const id of Object.keys(n)) { const g = gain(id, now - 60 * DAY); if (g > 0) up[id] = g; }
    const stuck = new Set(); try { if (window.Extras && window.Extras.stuckList) window.Extras.stuckList(true).forEach(p => stuck.add(p.ex.id)); } catch (e) { /* no list, no hint */ }
    return { n, up, stuck };
  }
  const e1 = (w, r) => (w > 0 && r > 0 ? w * (1 + Math.min(r, 15) / 30) : 0);
  const bestSet = sets => (sets || []).filter(S.work).reduce((m, x) => { const e = e1(num(x.w), num(x.r) || 8); return e > m.e ? { e, w: num(x.w), r: num(x.r) } : m; }, { e: 0, w: 0, r: 0 });
  // how much an exercise went up since a day (in the unit used), by its heaviest working set of one workout
  function gain(id, since) {
    const L1 = S.sessionsFor(id).filter(r => r.session.keep !== false && r.session.start >= since); if (L1.length < 2) return 0;
    const top = r => Math.max(0, ...r.sets.filter(S.work).map(x => num(x.w))); return Math.round((top(L1[0]) - top(L1[L1.length - 1])) * 100) / 100;
  }
  const LAST = new Set(['superman', 'air-squat', 'reverse-nordic', 'split-squat', 'forward-lunge', 'glute-bridge', 'negative-pull-up']);          // when there is nothing better to load
  const hits = (c, care) => (care || []).some(k => (c[2] || '').includes(k));
  // the exercises for one movement, best first
  function rank(p, o, used, K) {
    const main = o.cls === 'M', out = []; Object.keys(L[p]).forEach((id, i) => {
      const c = L[p][id], n = K.n[id] || 0; if (!can(id, o) || (o.day && o.day.includes(id)) || hits(c, o.care)) return;
      if (EXTRA.has(id) && n < 2 && !(D.ex[id] || {}).fav) return; if ((o.lvl < c[0] || o.lvl > c[1]) && n < 3) return;
      const ex = S.getEx(id); let v = 10 - i * 0.7;
      if (o.goal === 'strength' && main && ex.equip === 'Barbell' && o.lvl > 0) v += p === 'HG' && /deadlift/.test(id) && id !== 'romanian-deadlift' ? 5 : 3;
      if (o.lvl === 0) v += ex.equip === 'Barbell' ? -4 : 0.8;
      if (o.place !== 'gym' && ex.track === 'weight') v += 2;          // at home: what can be loaded comes first
      if (LAST.has(id)) v -= o.place === 'gym' || id === 'superman' ? 9 : 4;
      v += n >= 4 ? 3.5 : n >= 1 ? 2 : 0; if ((D.ex[id] || {}).fav) v += 3; if (K.stuck.has(id)) v -= 3; if (K.up[id]) v += 1.5;
      v -= (used[id] || 0) * (main && o.goal === 'strength' && ex.equip === 'Barbell' ? 1 : 6);
      if (o.avoid && o.avoid.includes(id)) v -= 5; out.push([v, id]);
    });
    return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  const SPARE = ['GL', 'HR', 'HP', 'CO', 'CA', 'HG', 'VL', 'SQ', 'SD', 'BI', 'TR', 'RD', 'HI', 'LU'];
  // one workout: the places of its kind, filled in the order that counts, until the time is used
  function fill(kind, t, used, K, o) {
    o = o || {}; const lvl = t.lvl | 0, goal = REPS[t.goal] ? t.goal : 'muscle', mins = +t.mins || 45, pc = o.pace || pace(), F = FOCUS[t.focus] || {}, more = PLUS[t.focus] || [], tail = goal === 'fit' && mins >= 45;
    const slots = DAYS[kind].map((s, i) => ({ p: s[0], c: s[1], pr: s[0] in F && F[s[0]] ? Math.min(s[2], F[s[0]]) : s[2], i }));
    if (t.focus === 'arms' && /^U/.test(kind)) slots.push({ p: 'BI', c: 'I', pr: 7.4, i: 7.5 }, { p: 'TR', c: 'I', pr: 7.6, i: 8.5 });
    if (t.focus === 'chest' && /^(P|UA)/.test(kind)) slots.push({ p: 'IP', c: 'S', pr: 3.5, i: 0.5 });
    if (t.focus === 'glutes' && !slots.some(s => s.p === 'GL') && /^F/.test(kind)) slots.push({ p: 'GL', c: 'S', pr: 2.5, i: 3.5 });
    if (t.focus === 'glutes') slots.forEach(s => { if (s.p === 'GL') s.c = 'S'; });
    const least = mins <= 30 ? 3 : 4, seen = {}, day = [], got = []; let left = mins - 4 - (tail ? 10 : 0), most = MOST(mins) + (t.place === 'body' ? 1 : 0);
    for (const s of slots.sort((a, b) => a.pr - b.pr)) {
      if (got.length >= most) break; if (s.p === 'IP' && t.focus === 'chest' && seen.IP) continue;
      const id = rank(s.p, { place: t.place, kit: t.kit, off: o.off, care: t.care, lvl, goal, cls: s.c, day, avoid: o.avoid }, used, K)[0]; if (!id) continue;
      const ex = S.getEx(id), heavy = goal !== 'strength' || s.c !== 'M' || (['SQ', 'HP', 'IP', 'VP'].includes(s.p) && ex.equip !== 'Dumbbell') || (/deadlift/.test(id) && !/romanian|stiff/.test(id)), rr = BWR[id] || rangeFor(goal, heavy ? s.c : 'S', lvl);          // sets of 4 to 6 only on lifts that take them well
      let n = SETS[goal][s.c][lvl]; if (o.days >= 5 && lvl < 2 && (s.c === 'M' || (s.c === 'S' && !lvl))) n--; if (/deadlift/.test(id) && s.c === 'M') n = Math.min(n, /romanian|stiff/.test(id) ? 4 : 3); if (mins <= 45 && s.c === 'M') n = Math.min(n, goal === 'strength' ? 4 : 3); if (mins <= 30) n = Math.min(n, s.c === 'M' ? 3 : 2); if (more.includes(s.p) && !seen[s.p] && mins > 30) n = Math.min(5, n + 1);
      const per = PACE[goal][s.c] * pc; if (got.length < least) while (n > 2 && n * per + 1 > (left / (least - got.length)) * 1.4) n--;          // room for the first ones, with fewer sets when time is short
      const cost = n * per + 1; if (got.length >= 3 && cost > left + 2) continue;
      seen[s.p] = 1; left -= cost; day.push(id); used[id] = (used[id] || 0) + 1; got.push({ i: s.i, cost, it: item(id, n, rr, s.p, s.c) });
    }
    // little to choose from (nothing at home, sore joints): what there is for the rest of the body, so a workout is never two exercises
    for (let k = 0; k < 2 && got.length < least; k++) for (const p of SPARE) { if (got.length >= least || (got.length >= 3 && left < 4)) break; const id = rank(p, { place: t.place, kit: t.kit, off: o.off, care: t.care, lvl, goal, cls: 'I', day }, used, K)[0]; if (!id) continue; const cost = 2 * PACE[goal].I * pc + 1; left -= cost; day.push(id); used[id] = (used[id] || 0) + 1; got.push({ i: 20 + got.length, cost, it: item(id, 2, rangeFor(goal, 'I', lvl), p, 'I') }); }
    // time left over, for someone with years behind them: one more set of the second lifts, then of the main ones
    if (lvl === 2) for (const c of ['S', 'M']) for (const x of got) { const k = PACE[goal][c] * pc; if (x.it.c === c && left >= k + 2 && x.it.sets < (c === 'M' ? 5 : 4) && !/deadlift/.test(x.it.ex)) { x.it.sets++; x.cost += k; left -= k; } }
    const items = got.sort((a, b) => a.i - b.i).map(x => x.it); let used2 = got.reduce((a, x) => a + x.cost, 4);
    if (tail) { const id = rank('CD', { place: t.place, kit: t.kit, off: o.off, care: t.care, lvl, goal, cls: 'I', day }, used, K)[0]; if (id) { items.push({ ex: id, sets: 1, reps: '', p: 'CD', c: 'T', min: 10 }); used2 += 10; } }
    return { items, mins: Math.max(15, Math.round(used2 / 5) * 5) };
  }
  function item(id, n, rr, p, c) { rr = BWR[id] || rr; return { ex: id, sets: n, reps: aimOf(rr), rr: rr.slice(), p, c }; }
  /** The plan for these answers: { days: [{ name, kind, items, mins }] }. avoid: exercises to change this time. */
  function make(t, o) {
    o = Object.assign({ pace: pace() }, o || {}); const n = clamp((t.week || []).length || 3, 2, 6), K = known(), used = {};
    o.days = n; const week = (split, u) => split.map(([name, kind]) => Object.assign({ name, kind }, fill(kind === 'LB' && t.goal === 'strength' ? 'LS' : kind, t, u, K, o)));
    let days = week(SPLIT[n], used); const off = d => d.items.filter(i => i.c !== 'T').some(i => i.i === undefined && SPLIT_OF[d.kind] && GROUP[i.p] && !SPLIT_OF[d.kind].includes(GROUP[i.p]) && i.p !== 'CO');
    if (n > 3 && days.some(off)) days = week(Array.from({ length: n }, (_, i) => ['Full body ' + 'ABCDEF'[i], ['FA', 'FB', 'FC'][i % 3]]), {});          // an upper-body day that would need leg moves to be full: whole-body days then
    return { days: trim(days, t) };
  }
  const SPLIT_OF = {}; for (const k of ['UA', 'UB', 'PA', 'PB', 'QA', 'QB']) SPLIT_OF[k] = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Core']; for (const k of ['LA', 'LB', 'LS']) SPLIT_OF[k] = ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'];
  // a muscle never gets more in a week than GymDay calls a good week (20 sets, 22 for the one with extra work): the smaller lifts give up a set first
  function trim(days, t) {
    const F = { chest: ['Chest'], back: ['Back'], shoulders: ['Shoulders'], arms: ['Biceps', 'Triceps'], legs: ['Quads', 'Hamstrings'], glutes: ['Glutes'], core: ['Core'] }[t.focus] || [], order = { I: 0, C: 0, S: 1, M: 2 };
    const lim = x => (F.includes(x) ? 22 : 20), cut = {};
    for (let k = 0; k < 60; k++) {
      const v = weekSets(days, 0), over = Object.keys(v).filter(x => v[x] > lim(x)).sort((a, b) => v[b] - lim(b) - v[a] + lim(a)); let c = null;
      for (const g of over) { c = days.flatMap((d, k2) => d.items.filter(i => i.c !== 'T' && GROUP[i.p] === g && i.sets > 2).map(i => ({ d, i, k2 }))).sort((a, b) => order[a.i.c] - order[b.i.c] || b.i.sets - a.i.sets || (cut[a.k2] || 0) - (cut[b.k2] || 0))[0]; if (c) break; }
      if (!c) break; c.i.sets--; cut[c.k2] = (cut[c.k2] || 0) + (PACE[t.goal] || PACE.muscle)[c.i.c];
    }
    days.forEach((d, i) => { if (cut[i]) d.mins = Math.max(20, Math.round((d.mins - cut[i]) / 5) * 5); });
    return days;
  }
  // one workout for the muscles asked for (Build me a workout): the first movement of each, then the second, as many as fit; seed: another mix each time
  const PART = { Chest: ['HP', 'IP', 'CF'], Back: ['VL', 'HR', 'HR'], Shoulders: ['VP', 'SD', 'RD'], Biceps: ['BI', 'BI'], Triceps: ['TR', 'TR'], Quads: ['SQ', 'QI', 'LU'], Hamstrings: ['HG', 'HI'], Glutes: ['GL', 'LU', 'HG'], Calves: ['CA', 'CA'], Core: ['CO', 'CO'] }, CLS = { HP: 'M', VL: 'M', HR: 'M', SQ: 'M', HG: 'M', IP: 'S', VP: 'S', LU: 'S', GL: 'S', CA: 'C', CO: 'C' };
  function whereNow() { const G = window.Trainer, t = tr(); if (t) return t; const home = st().gymId === 'home', off = home && G && G.gyms ? (G.gyms().find(g => g.id === 'home') || {}).off || [] : []; return { goal: 'muscle', lvl: 1, place: home ? 'home' : 'gym', kit: home ? ['bn', 'pb'].concat(off.includes('Dumbbell') ? [] : ['db'], off.includes('Barbell') ? [] : ['bb'], off.includes('Other') ? [] : ['bd', 'kb']) : [], care: [] }; }
  function one(parts, mins, seed, sore) {
    const t = Object.assign({ goal: 'muscle', lvl: 1, place: 'gym', kit: [], care: [] }, whereNow()), K = known(), day = [], used = {}, pc = pace(), out = [], slots = [], goal = REPS[t.goal] ? t.goal : 'muscle'; let left = mins - 4, big = 0;
    for (let k = 0; k < 4; k++) for (const g of parts) { const p = (PART[g] || [])[parts.length === 1 && k >= PART[g].length ? k % PART[g].length : k]; if (p) slots.push({ p, g, k }); }
    for (const s of slots) {
      if (out.length >= MOST(mins)) break; const c = CLS[s.p] === 'M' && big < 2 && !s.k ? 'M' : CLS[s.p] === 'M' ? 'S' : CLS[s.p] || 'I', L1 = rank(s.p, { place: t.place, kit: t.kit, care: t.care, lvl: t.lvl | 0, goal, cls: c, day }, used, K); if (!L1.length) continue;
      const id = L1[seed ? (seed * 7 + slots.indexOf(s) * 3) % Math.min(3, L1.length) : 0], hurt = sore ? sore(S.getEx(id)) : 0; if (hurt >= 3 && out.length) continue; let n = SETS[goal][c][t.lvl | 0]; if (mins <= 30) n = Math.min(n, c === 'M' ? 3 : 2); if (hurt >= 2) n = Math.min(n, 2);
      const cost = n * PACE[goal][c] * pc + 1; if (out.length >= 3 && cost > left + 2) continue; left -= cost; day.push(id); if (c === 'M') big++; out.push(Object.assign(item(id, n, rangeFor(goal, c === 'M' && S.getEx(id).equip === 'Dumbbell' && goal === 'strength' ? 'S' : c, t.lvl | 0), s.p, c), { g: s.g, hurt }));
    }
    const o = { M: 0, S: 1, I: 2, C: 3 }; return out.map((it, i) => ({ it, i })).sort((a, b) => o[a.it.c] - o[b.it.c] || a.i - b.i).map(x => x.it);
  }
  // the other exercises for the same movement, best first (Swap)
  function others(id, t, day, p0) {
    const K = known(), ps = p0 && L[p0] ? [p0] : AT[id] || [], out = []; for (const p of ps) for (const x of rank(p, { place: t.place, kit: t.kit, care: t.care, lvl: t.lvl | 0, goal: t.goal, cls: 'S', day: day || [] }, {}, K)) if (x !== id && !out.includes(x)) out.push(x);
    return out;
  }
  // the same workout somewhere else, or in less time: for today only
  function fit(d, t, o) {
    const K = known(), day = [], used = {}, tt = Object.assign({}, t, o); let its = d.items.map(it => Object.assign({}, it, { p: it.p || (AT[it.ex] || [])[0] }));
    if (o.place) its = its.map(it => { if (can(it.ex, tt)) { day.push(it.ex); return it; } if (!it.p) return null; const id = rank(it.p, { place: tt.place, kit: tt.kit, care: tt.care, lvl: tt.lvl | 0, goal: tt.goal, cls: it.c || 'S', day }, used, K)[0]; if (!id) return null; day.push(id); return Object.assign({}, item(id, it.sets || 3, it.rr || [8, 12], it.p, it.c || 'S'), { was: it.ex, min: it.min }); }).filter(Boolean);
    if (o.mins) {
      const pc = pace(), g = PACE[tt.goal] || PACE.muscle, big = { M: 0, S: 1, I: 2, C: 3, T: 4 }, seen = new Set(), short = its.map((it, i) => ({ it: Object.assign({}, it, { sets: Math.min(+it.sets || 3, o.mins <= 30 ? 2 : 3) }), i, r: big[it.c] == null ? 1.5 : big[it.c] })).filter(x => x.it.c !== 'T').sort((a, b) => a.r - b.r || a.i - b.i);
      let left = o.mins - 2; const out = []; for (const first of [true, false]) for (const x of short) { if (out.includes(x)) continue; const gr = GROUP[x.it.p] || (S.getEx(x.it.ex) || {}).group; if (first && seen.has(gr)) continue; const cost = x.it.sets * (g[x.it.c] || 2.2) * pc + 0.7; if (out.length >= 2 && cost > left) continue; seen.add(gr); out.push(x); left -= cost; }
      its = out.sort((a, b) => a.i - b.i).map(x => x.it);
    }
    return its;
  }
  const minsOf = (items, t) => { const pc = pace(), g = PACE[(t || {}).goal] || PACE.muscle; return Math.max(10, Math.round((items.reduce((a, it) => a + (it.c === 'T' ? it.min || 10 : (+it.sets || 3) * (g[it.c] || 2.2) * pc + 1), 3)) / 5) * 5); };

  // =====================================================================================================
  // How heavy
  // =====================================================================================================
  const step = ex => A.wStepSize(ex), down = (v, s) => Math.floor(v / s + 1e-6) * s, near = (v, s) => Math.round(v / s) * s, tidy = v => Math.round(v * 100) / 100;
  const least = ex => { const lb = A.unit() === 'lb'; return ex.equip === 'Barbell' || ex.equip === 'Smith' ? (lb ? 45 : 20) : ex.equip === 'Dumbbell' || ex.equip === 'Cable' ? (lb ? 5 : 2.5) : lb ? 10 : 5; };
  const bodyNow = () => { const l = (D.body || []).filter(x => x.kg > 0).sort((a, b) => b.t - a.t)[0]; if (l) return +l.kg; const m = st().me || {}; return num(m.w) || 0; };
  const sexNow = () => { const v = (st().me || {}).sex || st().stdFor; return v === 'f' ? 1 : v === 'm' ? 0 : -1; };
  const ageNow = () => { try { return (window.Calories && window.Calories.ageNow && window.Calories.ageNow()) || 0; } catch (e) { return 0; } };
  const ratio = id => { const r = RATIO[id], s = sexNow(); return !r ? 0 : s < 0 ? (r[0] + r[1]) / 2 : r[s]; };
  // what someone could do for about ten reps of an exercise in the last 120 days
  const TEN = 1 + 10 / 30;
  let memo = { k: '' };          // the log read once for all of them: { exercise: [ten reps, how many workouts] }
  function tens() {
    const now = Date.now(), k = [D.sessions.length, (D.sessions[0] || {}).id, (D.sessions[0] || {}).end, Math.floor(now / 3600000)].join(':'); if (memo.k === k) return memo.v; const v = {};
    for (const s of D.sessions) { if (s.start < now - 120 * DAY) break; if (s.keep === false) continue; for (const it of s.items || []) { if (it.skipped) continue; const e = bestSet(it.sets).e; if (!e) continue; const x = v[it.ex] || (v[it.ex] = [0, 0]); x[0] = Math.max(x[0], e / TEN); x[1]++; } }
    memo = { k, v }; return v;
  }
  const tenOf = id => (tens()[id] || [0])[0];
  /** A careful first weight: { w, from } (from: the lift it is worked out from, '' = body weight), or null when there is nothing to go by. */
  function first(ex, reps, lvl) {
    if (!ex || ex.track === 'time') return null; { const m = window.Max179 ? window.Max179.startOf(ex, reps) : 0; if (m) return { w: m, from: 'max' }; }          // 1.79: a one-rep max they typed says more than any other lift
    const R = ratio(ex.id); if (!R) return null; const ps = AT[ex.id] || [], fam = FAM[ps[0]]; let best = null;
    if (!ex.assist) for (const [id, [t, n]] of Object.entries(tens())) {
      if (id === ex.id || !RATIO[id] || !S.getEx(id) || S.getEx(id).assist) continue; const same = (AT[id] || []).some(p => ps.includes(p)), kin = same || (AT[id] || []).some(p => FAM[p] === fam); if (!kin) continue;
      const v = (same ? 10 : 0) + Math.min(n, 9); if (!best || v > best.v) best = { v, id, w: t * R / ratio(id) * (same ? 0.9 : 0.78) };
    }
    const bw = bodyNow(), age = ageNow(), k = (ex.assist ? [1, 0.75, 0.5] : [0.9, 1.15, 1.4])[lvl | 0] * (age && (age < 16 || age >= 60) ? 0.8 : 1); let w = best ? best.w : bw ? bw * R * k : 0; if (!w) return null;
    if (ex.assist) return { w: tidy(Math.max(0, near(w, step(ex)))), from: '' };
    w = w * TEN / (1 + Math.min(reps || 10, 15) / 30); { const s = step(ex), d = down(w, s), n = near(w, s); w = w - d > w * 0.25 && n <= w * 1.15 ? n : d; }          // light dumbbells come in big steps: the nearest one when the one under it would be far too light
    return { w: tidy(Math.max(least(ex), w)), from: best ? best.id : '' };
  }

  // ---------------- the rep range an exercise is trained in: the person's own, else the plan's, else worked out from how they train it ----------------
  const own = id => { const x = (D.ex[id] || {}).rr; return Array.isArray(x) && +x[0] >= 1 && +x[1] > +x[0] ? [+x[0], +x[1]] : null; };
  const planItem = id => { const w = where(); if (!w) return null; for (const d of [w.day].concat(w.days)) { const it = d && d.items.find(x => x.ex === id); if (it && it.rr) return it; } return null; };
  function rangeOf(id) {
    if (!on() || !tr()) return null; const it = planItem(id); if (it) return it.rr.slice(); const ex = S.getEx(id); if (!ex || ex.track !== 'weight' || !(tr().mode === 'own' || where())) return null;
    const L2 = S.sessionsFor(id).slice(0, 5), r = L2.flatMap(x => x.sets.filter(S.usual).map(y => num(y.r))).filter(Boolean).sort((a, b) => a - b); if (r.length < 3) return rangeFor(tr().goal, (AT[id] || []).some(p => ['SQ', 'HG', 'HP', 'HR', 'VL', 'IP', 'VP'].includes(p)) ? 'S' : 'I', tr().lvl | 0);
    const m = r[r.length >> 1]; return m <= 6 ? [4, 6] : m <= 8 ? [6, 10] : m <= 11 ? [8, 12] : [10, 15];
  }

  /** What to do next time: { k, w, r: [reps of each set], was: [reps last time], from, top, days }.
      k: first (never done) · up (heavier) · more (one more rep) · keep (the same again) · down (too heavy last time) · back (after a break) · new (other reps than last time) */
  function next(ex, last, rr, n, o) {
    o = o || {}; const now = o.now || Date.now(), s1 = step(ex), as = !!ex.assist; if (!rr) return null; const lo = rr[0], hi = rr[1], all = v => Array(n).fill(v);
    const done = last ? last.sets.filter(x => S.usual(x) && num(x.r) > 0 && (num(x.w) > 0 || ex.track === 'bw')) : [];
    if (!done.length) { const f = ex.track === 'weight' || as ? first(ex, aimOf(rr), (tr() || {}).lvl) : null; return { k: 'first', w: f ? f.w : 0, from: f ? f.from : '', r: all(aimOf(rr)), was: [], top: 0 }; }
    const top = as ? Math.min(...done.map(x => num(x.w))) : Math.max(...done.map(x => num(x.w))), at = done.filter(x => num(x.w) === top), was = at.map(x => num(x.r)), low = Math.min(...was), days = Math.floor((day0(now) - day0(last.session.start)) / DAY), easy = at.every(x => x.eff === 3) || (last.session.feel === 'easy' && last.session.feelBy === 'you'), base = { was, top, days };
    if (ex.track === 'bw' && !as) { const all1 = was.length >= Math.min(n, 2) && low >= hi; return Object.assign(base, { k: all1 ? 'hard' : 'more', w: top, r: all(0).map((_, i) => (all1 ? hi : clamp((was[i] == null ? low : was[i]) + 1, 1, hi))) }); }
    // a step that is big next to the weight (5 kg dumbbells to 7.5): more reps first, and fewer are fine after it. Without this the weight would go up and down for weeks
    const rel = as ? 0 : s1 / Math.max(top, 0.1), need = rel <= 0.13 ? 0 : Math.min(8, Math.round(rel * 14)), under = need ? Math.max(3, Math.min(lo - 2, lo - need)) : lo - 2, past = S.sessionsFor(ex.id).filter(r => r.session.start <= last.session.start).slice(0, 12), repsAt = (r, f) => r.sets.filter(x => S.usual(x) && num(x.r) > 0 && f(num(x.w))).map(x => num(x.r));
    const failed = need ? past.filter(r => { const q = repsAt(r, w => w > top + 0.01); return q.length && Math.min(...q) < under; }).length : 0, goal = base.goal = hi + (failed ? Math.min(12, need + 3 * (failed - 1)) : rel > 0.6 ? 3 : 0);          // tried once and too heavy: more reps before the next try
    if (days >= 21) { const cut = days >= 60 ? 0.8 : 0.9, w = as ? tidy(top + s1) : tidy(Math.max(least(ex), near(top * cut, s1))); return Object.assign(base, { k: 'back', w: Math.min(w, as ? w : top), r: all(clamp(low, lo, hi)) }); }
    // other reps than last time (a new plan): the weight for them, from last time's best set, a little careful
    const same = low < lo && !as ? past.filter(r => Math.abs(Math.max(0, ...r.sets.filter(S.usual).map(x => num(x.w))) - top) < 0.01) : [], stuck = same.length >= 3 && past[2] === same[2] && same.slice(0, 3).every(r => Math.min(...repsAt(r, w => Math.abs(w - top) < 0.01)) < lo) && top > least(ex);          // three times in a row short of the reps: a step back, then up again
    if (low < under || stuck || Math.max(...was) > goal + 3) { const b = bestSet(done), aim = aimOf(rr), w = as ? top : tidy(Math.max(least(ex), stuck ? Math.min(top - s1, near(top * 0.92, s1)) : down(b.e / (1 + aim / 30) * 0.95, s1))); if (as || w !== top) return Object.assign(base, { k: !o.fresh && (stuck || low < under) && w < top ? 'down' : 'new', w, r: all(aim) }); }
    if ((was.length >= Math.min(n, 2) || was.length === done.length) && (low >= goal || (easy && low >= (need ? hi : lo)))) { const legs = !as && ((tr() || {}).lvl | 0) < 2 && top >= (A.unit() === 'lb' ? 135 : 60) && (AT[ex.id] || []).some(p => ['SQ', 'HG', 'GL'].includes(p)), w = as ? Math.max(0, tidy(top - s1)) : tidy(top + s1 * (legs ? 2 : 1));          // legs take a bigger step (5 kg from 60 kg)
      return Object.assign(base, { k: 'up', w, r: all(easy && low < hi ? clamp(low, lo, hi) : need ? Math.max(5, lo - Math.round(need / 2)) : lo), easy: easy && low < goal }); }
    if (low < lo) return Object.assign(base, { k: 'keep', w: top, r: all(need ? Math.min(lo, low + 1) : lo) });
    return Object.assign(base, { k: 'more', w: top, r: all(0).map((_, i) => clamp((was[i] == null ? low : was[i]) + 1, lo, goal)), big: need > 0 && low >= hi });
  }

  // =====================================================================================================
  // Where the plan is
  // =====================================================================================================
  const WEEKS = 6, on = () => !!st().trainer;
  // week 1 is the week of the plan's first training day: hired on a Saturday for Mondays, it starts on Monday
  function firstDay(at) { const L = (tr() || {}).week || []; for (let k = 0; k < 7; k++) { const x = day0(at) + k * DAY + 12 * 3600000; if (L.includes(new Date(x).getDay())) return x; } return at; }
  function where() {
    const pg = st().program; if (!pg || pg.id !== 'me' || !Array.isArray(pg.dayIds)) return null; const days = pg.dayIds.map(id => S.getDay(id)).filter(Boolean); if (!days.length) return null;
    const c = days.map(d => (pg.skip || {})[d.id] || 0); for (const s of D.sessions) { if ((s.end || s.start) < pg.start) break; const i = days.findIndex(d => String(d.id) === String(s.dayId)); if (i >= 0) c[i]++; }
    const hi = Math.max(...c), n = c.map(x => Math.max(x, hi - 1)), idx = n.indexOf(Math.min(...n)), now = Date.now(), wk = Math.floor((A.weekStartOf(now) - A.weekStartOf(firstDay(pg.start))) / (7 * DAY) + 0.1) + 1;
    return { me: true, p: { id: 'me', name: 'Your plan', weeks: WEEKS, week: days.map((_, i) => i), reps: [], days: [] }, pg, at: c.reduce((a, b) => a + b, 0), week: Math.max(1, wk), idx, dayId: days[idx].id, day: days[idx], days, counts: c, done: false };
  }
  const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  /** Today against the week: { today: is it a training day, done (this week), goal, behind, state: 'go' | 'rest' | 'done', next: the next training day as a word } */
  function week(now) {
    now = now || Date.now(); const t = tr() || {}, wk = (t.week || []).slice(), ws = A.weekStartOf(now), d0 = day0(now), from = Math.max(ws, day0((st().program || {}).start || t.at || ws)), did = D.sessions.filter(s => s.start >= ws && s.start < ws + 7 * DAY), today = did.some(s => s.start >= d0);
    let due = 0, room = 0; for (let x = from; x < ws + 7 * DAY - 1; x = day0(x + 30 * 3600000)) if (wk.includes(new Date(x).getDay())) { room++; if (x < d0 - 1) due++; }          // room: the plan's workouts this week (fewer in the week it starts; what was done before it doesn't count)
    const doneN = did.filter(s => s.start >= from).length, goal = wk.length, plan = wk.includes(new Date(now).getDay()), behind = Math.max(0, due - doneN + (today ? 1 : 0)) > 0 && doneN < room;
    let nx = null; for (let k = 1; k <= 7; k++) { const x = new Date(day0(now) + k * DAY + 12 * 3600000); if (wk.includes(x.getDay())) { nx = { k, name: k === 1 ? 'tomorrow' : NAMES[x.getDay()] }; break; } }
    return { today: plan, done: did.length, goal, n: doneN, of: room, behind, state: today ? 'done' : !wk.length || behind || (plan && doneN < room) ? 'go' : 'rest', next: nx, missed: behind && !plan };
  }

  // =====================================================================================================
  // One suggestion at a time
  // =====================================================================================================
  const no = k => ((M.trNo || {})[k] || 0) > Date.now();
  function advice() {
    const t = tr(); if (!t || !on()) return null; const w = where(), now = Date.now();
    if (w && w.week > WEEKS && !no('fresh')) return { k: 'fresh', n: w.week };
    if (w && w.week >= 3 && !no('days')) { let n = 0; for (let k = 1; k <= 2; k++) n += Math.min(7, D.sessions.filter(s => s.start >= A.weekStartOf(now, k) && s.start < A.weekStartOf(now, k - 1)).length); const avg = n / 2, plan = (t.week || []).length; if (plan > 2 && avg <= plan - 1.5) return { k: 'days', from: plan, to: Math.max(2, Math.round(avg)) }; }
    if (w && !no('time')) { const ids = new Set(w.days.map(d => String(d.id))), L3 = D.sessions.filter(s => s.start >= w.pg.start && ids.has(String(s.dayId)) && s.end > s.start).slice(0, 4).map(s => (S.gymMs ? S.gymMs(s) : s.end - s.start) / 60000).filter(m => m >= 10 && m <= 240).sort((a, b) => a - b); if (L3.length >= 3) { const m = L3[L3.length >> 1]; if (m > (+t.mins || 45) * 1.3 + 3) return { k: 'time', from: +t.mins || 45, to: Math.round(m / 5) * 5 }; } }
    if (!(w && w.week < 3) && window.Progress && window.Progress.easyNow && !window.Progress.easyNow() && window.Progress.hardRun && window.Progress.hardRun() >= 5 && !no('easy')) return { k: 'easy', n: window.Progress.hardRun() };
    if (!(w && w.week < 4) && window.Extras && window.Extras.stuckList) { const mine = new Set((w ? w.days : D.days).flatMap(d => d.items.map(i => i.ex))), L4 = window.Extras.stuckList(true).filter(p => mine.has(p.ex.id) && !no('stuck-' + p.ex.id) && !(D.ex[p.ex.id] || {}).plat); if (L4.length) return { k: 'stuck', id: L4[0].ex.id }; }
    if (t.mode === 'own' && D.days.length && !no('low')) { const v = weekSets(D.days, (t.week || []).length), L5 = Object.entries(v).filter(([g, n]) => ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings'].includes(g) && n < 6).sort((a, b) => a[1] - b[1]); if (L5.length) return { k: 'low', g: L5[0][0], n: Math.round(L5[0][1]) }; }
    return null;
  }
  // the sets a week a list of days gives each body part, when all of them are done once (more days than trainings: their share of it)
  function weekSets(days, perWeek) {
    const v = { Chest: 0, Back: 0, Shoulders: 0, Biceps: 0, Triceps: 0, Quads: 0, Hamstrings: 0, Glutes: 0, Calves: 0, Core: 0 }, I = window.Insights, k = perWeek && days.length ? Math.min(2, perWeek / days.length) : 1;
    for (const d of days) for (const it of d.items) { const ex = S.getEx(it.ex); if (!ex || ex.track === 'time') continue; const p = I && I.partsOf ? I.partsOf(ex) : { main: [ex.group], help: [] }, n = Math.max(1, +it.sets || 3); p.main.forEach(g => { if (g in v) v[g] += n * k; }); p.help.forEach(g => { if (g in v) v[g] += n * k / 2; }); }
    return v;
  }

  // ---------------- what the log says, to fill in the answers ----------------
  function guess() {
    const now = Date.now(), n = D.sessions.length, out = { lvl: null, week: null, mins: null, n }; if (n < 3) return out; const old = D.sessions[n - 1].start, months = (now - old) / (30 * DAY);
    out.lvl = n < 25 ? 0 : n < 150 && months < 24 ? 1 : 2; const c = [0, 0, 0, 0, 0, 0, 0], L6 = D.sessions.filter(s => s.start > now - 42 * DAY), wks = Math.max(1, Math.min(6, Math.ceil((now - Math.max(old, now - 42 * DAY)) / (7 * DAY))));
    L6.forEach(s => c[new Date(s.start).getDay()]++); const per = clamp(Math.round(L6.length / wks), 2, 6); if (L6.length >= 4) out.week = [1, 2, 3, 4, 5, 6, 0].map(d => [d, c[d]]).sort((a, b) => b[1] - a[1]).slice(0, per).map(x => x[0]).sort((a, b) => (a || 7) - (b || 7));
    const m = D.sessions.slice(0, 12).map(s => (S.gymMs ? S.gymMs(s) : s.end - s.start) / 60000).filter(x => x >= 12 && x <= 200).sort((a, b) => a - b); if (m.length >= 3) { const v = m[m.length >> 1]; out.mins = v < 38 ? 30 : v < 53 ? 45 : v < 68 ? 60 : 75; }
    return out;
  }

  /** The workout that comes round on each of the trainer's days, for the parts that know a weekly schedule (widgets, notifications, reminders, food before
      a workout): { by: { weekday: day id }, today: what there is to do today ('' = rest, or done), next: the next one's id }, or null without a plan. */
  function round(now) {
    now = now || Date.now(); const w = on() && tr() ? where() : null, wk = (tr() || {}).week || []; if (!w || !wk.length) return null;
    const wd0 = new Date(now).getDay(), t0 = day0(now), did = D.sessions.some(s => s.start >= t0 && s.start < t0 + DAY), late = !did && !wk.includes(wd0) && week(now).state === 'go', ids = w.days.map(d => d.id), by = {}; let c = late ? 1 : 0;          // late: a missed one, for today
    for (let k = did ? 1 : 0; k < 8; k++) { const wd = new Date(t0 + k * DAY + DAY / 2).getDay(); if (wk.includes(wd) && !by[wd]) by[wd] = ids[(w.idx + c++) % ids.length]; }
    return { by, today: did ? '' : late ? ids[w.idx] : by[wd0] || '', next: ids[w.idx], me: true };
  }
  window.Plan171 = { round, L, AT, GROUP, WEEKS, NAMES, on, tr, make, fill, others, fit, one, whereNow, minsOf, first, next, rangeOf, planItem, rangeFor, aimOf, own, where, week, advice, weekSets, guess, gain, tenOf, can, known, bodyNow, sexNow, least, no };
})();
