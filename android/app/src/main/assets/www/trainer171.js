/* GymDay 1.71 · Your trainer: what the person sees (trainer171.js; how it thinks is plan171.js, its styles are in trainer171.css).
   Asked for on 25 Dec 2026: ask at the first start whether they want a trainer, make it obvious ("hire a trainer"), nice, easy and personal.
   · hire: what a trainer does, and a few questions, one to a page, filled in from the log where it can be;
   · the plan: a week of workouts to look through, swap in and start;
   · Today: one line that matters today above the workout, and "Change today" (less time, another place, easier, another workout);
   · in a workout: today's weight and reps are set, with the reason in one line; after it: what to lift next time;
   · "Your trainer": the week, what went up, one suggestion at most, and every answer, each to be changed on its own.
   How it talks is the person's choice: calm, strict or funny. The plan is the same. It all runs on the phone.
   window.__tr171 = false, before the page loads: Trainer mode as it was in 1.70. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, P = window.Plan171, W = window.New166; if (!A || !S || !N || !N.on() || !P || !W) return;
  const { VIEWS, ACT, esc } = A, D = S.data, M = S.meta, { ic, row } = N, { figs, plural, link, listOf, groupsOf } = W, K = A.sxKit, st = () => D.settings, tr = P.tr, $ = s => document.querySelector(s), toast = m => window.toast(m);
  const DAY = 86400000, day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }, gymOn = () => !window.Use || window.Use.gym(), low = t => t.charAt(0).toLowerCase() + t.slice(1), cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  N.icons.whistle = '<path d="M14.7 12.6h5.4a1.1 1.1 0 0 0 1.1-1.1V9.8a1.1 1.1 0 0 0-1.1-1.1H9.3a5.6 5.6 0 1 0 5.4 3.9z"/><circle cx="9.3" cy="14.3" r="1.5"/><path d="M9.3 5.6V3.4M13.2 5.9l1.3-1.8M5.4 5.9L4.1 4.1"/>';
  const hired = () => P.on() && !!tr();
  const who = () => { const n = M.profile && M.profile.name ? String(M.profile.name).trim().split(/\s+/)[0] : ''; return n.length <= 14 ? n : ''; }, whoC = () => (who() ? ', ' + who() : '');
  const face = s => `<span class="t7-face${s ? ' ' + s : ''}" aria-hidden="true">${ic('whistle', s === 'big' ? 38 : 24, s === 'big' ? 1.6 : 1.9)}</span>`;

  // ---------------- names and weights in a sentence ----------------
  const SHORT = { 'bench-press': 'Bench press', 'back-squat': 'Squat', 'conventional-deadlift': 'Deadlift', 'romanian-deadlift': 'Romanian deadlift', 'db-rdl': 'Dumbbell Romanian deadlift', 'lat-pulldown-wide': 'Lat pulldown', 'lat-pulldown-close': 'Close-grip pulldown', 'lat-pulldown-neutral': 'Neutral-grip pulldown', 'seated-cable-row': 'Seated row', 'chest-supported-row': 'Chest-supported row', 'one-arm-db-row': 'One-arm row', 'db-bench-press': 'Dumbbell press', 'incline-db-press': 'Incline dumbbell press', 'incline-bench': 'Incline bench press', 'smith-incline-bench': 'Incline press', 'incline-machine-press': 'Incline press', 'machine-chest-press': 'Chest press', 'smith-bench': 'Smith bench press', 'barbell-ohp': 'Overhead press', 'smith-ohp': 'Overhead press', 'db-shoulder-press': 'Shoulder press', 'machine-shoulder-press': 'Shoulder press', 'cable-bar-curl': 'Cable curl', 'cable-hammer-curl': 'Rope hammer curl', 'triceps-pushdown': 'Triceps pushdown', 'overhead-cable-ext': 'Overhead triceps extension', 'overhead-db-ext': 'Overhead triceps extension', 'db-lateral-raise': 'Lateral raise', 'seated-leg-curl': 'Leg curl', 'lying-leg-curl': 'Lying leg curl', 'standing-calf-raise': 'Calf raise', 'assisted-pull-up': 'Assisted pull-up' };
  // a library name as it reads in a sentence: "Hanging Leg / Knee Raise" -> "Hanging leg / knee raise"; names of people and places, and letters, stay
  const PROPER = /^(Romanian|Bulgarian|Smith|Arnold|Zottman|Bayesian|Pallof|Nordic|Turkish|Russian|Yates|Pendlay|Meadows|Cuban|Hindu|Copenhagen|Spiderman|Cossack|Zercher|American|Swiss|T-Bar|V-Bar)$/i;
  const short = ex => SHORT[ex.id] || (ex.mine && !ex.img ? ex.name : ex.name.replace(/\s*\([^)]*\)/g, '').replace(/ — .*$/, '').split(' ').map((w, i) => (!i || PROPER.test(w) || /[A-Z].*[A-Z]/.test(w) || /^[A-Z]$/.test(w) ? w : w.toLowerCase())).join(' '));
  const each = ex => ex.track === 'weight' && / each$/.test(K.trackCols(ex.track, ex)[0]);
  const kg = (ex, w) => `${A.fmtW(w)}\u00a0${A.unit()}${ex && each(ex) ? ' each' : ''}`;
  const are = g => (/s$/i.test(g) ? 'are' : 'is'), them = g => (/s$/i.test(g) ? 'them' : 'it');
  const rrText = rr => (rr ? `${rr[0]}–${rr[1]}` : '');

  // =====================================================================================================
  // How it talks
  // =====================================================================================================
  const VOICE = [['calm', 'leaf', 'Calm', '“One good set at a time. We’ll get there.”'], ['strict', 'timer', 'Strict', '“Three sets. Good form. Then you rest.”'], ['funny', 'spark', 'Funny', '“The bar missed you. Don’t keep it waiting.”']];
  const LINES = {
    ask: [() => 'I have a few quick questions, then I’ll plan your week.', () => 'A few quick questions first. Then we start.', () => 'A few quick questions first. No wrong answers, I promise.'],
    firstPlan: [() => 'Your first workout. I picked careful weights. If a set feels too easy, add a little.', () => 'First workout. Careful weights, good form. After that we go up.', () => 'Your first workout! The weights start out shy. They’ll get braver.'],
    firstPick: [() => 'Your first workout. Pick weights you could lift 2 more times. I’ll take it from there.', () => 'First workout. Pick weights you could lift 2 more times. After that I pick them.', () => 'Your first workout! Pick weights that put up a small fight. I’ll take it from there.'],
    firstBody: [() => 'Your first workout. End each set while your form is still good.', () => 'First workout. Good form on every rep. Then we do more.', () => 'Your first workout! No weights needed. Gravity brings its own.'],
    firstRest: [o => `Your first workout is ${o.when}. If you’d rather start today, go ahead.`, o => `First workout: ${o.when}. Or start today.`, o => `Your first workout is ${o.when}. Too excited to wait? Start today.`],
    firstDay: [o => `First time for ${o.d}. The weights are a careful guess, so change them if you need to.`, o => `First time for ${o.d}. Find the right weights today.`, o => `First time for ${o.d}. You two will get along.`],
    dayPick: [o => `First time for ${o.d}. Pick weights you could lift 2 more times.`, o => `First time for ${o.d}. Find the right weights today.`, o => `First time for ${o.d}. You two will get along.`],
    up: [o => `${o.n} goes up to ${o.w} today${o.k ? `, and so ${o.k === 1 ? 'does one more lift' : `do ${o.k} more lifts`}` : o.r ? `. You did ${o.r} reps on every set last time` : ''}.`, o => `${o.n}: ${o.w} today.${o.k ? ` ${o.k === 1 ? 'One more lift goes' : `${o.k} more lifts go`} up too.` : ' You did every rep last time.'}`, o => `${o.n} goes up to ${o.w}. Last time looked far too easy.`],
    more: [o => `On ${low(o.n)}, stay at ${o.w} and try for one more rep.`, o => `${o.n}: ${o.w} again. One more rep on every set.`, o => `${o.n}: same ${o.w}, one more rep. The weight won’t notice.`],
    sore: [o => `Your ${o.m} ${are(o.m)} still sore. How about ${o.d} today?`, o => `Your ${o.m} ${are(o.m) === 'are' ? 'need' : 'needs'} another day. Do ${o.d} today.`, o => `Your ${o.m} ${are(o.m)} still complaining. Let’s do ${o.d} instead.`],
    sore0: [o => `Your ${o.m} ${are(o.m)} still sore. An easier version is fine today.`, o => `Your ${o.m} ${are(o.m)} still sore. Take the easier version today.`, o => `Your ${o.m} ${are(o.m)} still complaining. Let’s keep it short today.`],
    tired: [o => `You slept ${o.h}. An easier workout is fine today.`, o => `${o.h} of sleep isn’t enough. Take the easier version today.`, o => `${o.h} of sleep? Let’s not chase a record today.`],
    back: [o => (o.n >= 21 ? `Good to see you again. After ${o.n} days off I made the weights a little lighter.` : `Good to see you again. It’s been ${o.n} days, so take the first sets slowly.`), o => (o.n >= 21 ? `${o.n} days off. The weights are a little lighter today. Build them back up.` : `${o.n} days off. Ease in, then back to work.`), o => (o.n >= 21 ? `${o.n} days! The dumbbells missed you so much, they lost some weight.` : `${o.n} days! The dumbbells were asking about you.`)],
    missed: [o => `${o.day} didn’t work out, and that’s fine. ${o.d} is waiting for you today.`, o => `${o.d} was for ${o.day}. Do it today and you’re back on plan.`, o => `${o.d} waited for you on ${o.day}. It forgives you.`],
    week1: [() => 'One workout this week, and it’s today.', () => 'One workout this week. Do it today.', () => 'One workout this week, and it’s today. No hiding.'],
    week: [o => `Workout ${o.i} of ${o.n} this week. You’re on track.`, o => `Workout ${o.i} of ${o.n} this week. Keep it going.`, o => `Workout ${o.i} of ${o.n} this week. Your sofa is getting lonely.`],
    rest: [o => (o.m ? `Rest day. Your ${o.m} ${are(o.m)} ${o.p}% rested. Let ${them(o.m)} rest today.` : 'Rest day. Your muscles grow while you rest.'), () => 'Rest day. Rest is part of the plan, so do it properly.', () => 'Rest day. Today’s workout: one sofa, as many sets as you like.'],
    full: [o => `All ${o.n} workouts done this week. Enjoy the rest.`, o => `${o.n} of ${o.n} done. That’s the week. Now rest.`, o => `${o.n} of ${o.n}! Tell your sofa you’re coming home.`],
    done: [o => `Well done${whoC()}. ${o.n} goes up to ${o.w} next time.`, o => `Good work${whoC()}. ${o.n} goes to ${o.w} next time.`, o => `Nice one${whoC()}. ${o.n} asked for ${o.w} next time, and I said yes.`],
    done0: [() => `Well done${whoC()}. Next time, go for one more rep.`, () => `Good work${whoC()}. Next time: one more rep.`, () => `Nice one${whoC()}. You may now take the stairs slowly.`],
    prog: [o => `Week ${o.w} of ${o.n}. Aim for ${o.r} reps on every set.`, o => `Week ${o.w} of ${o.n}. ${o.r} reps on every set.`, o => `Week ${o.w} of ${o.n}. ${o.r} reps a set, and no counting quietly.`],
  };
  const voice = v => Math.max(0, ['calm', 'strict', 'funny'].indexOf(v || (tr() || {}).voice || 'calm')), say = (k, o, v) => LINES[k][voice(v)](o || {});

  // =====================================================================================================
  // Hiring: what it does, then the questions
  // =====================================================================================================
  const WHAT = [['calendar', 'Plans your week', 'Around your days, time and gym.'], ['weight', 'Picks your weights', 'And makes them heavier in time.'], ['heart-pulse', 'Looks after you', 'Easier when you’re sore or tired.'], ['trending-up', 'Tells you what’s next', 'What to lift, after every workout.']];
  const whatRows = n => `<div class="t7-what">${WHAT.slice(0, n || 4).map(([i, t, s]) => `<div class="t7-w"><span class="n-rowic" aria-hidden="true">${ic(i, 22, 1.9)}</span><div><b>${t}</b><span>${s}</span></div></div>`).join('')}</div>`;
  VIEWS.hire = {
    noNav: true,
    html() {
      return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button></div>
        <section class="t7-hire">${face('big')}<h1>Hire a trainer</h1><p>Free, and built into GymDay.${D.sessions.length >= 3 ? ` It already knows your last ${Math.min(D.sessions.length, 200)} workouts.` : ''}</p></section>
        <div class="card t7-wc">${whatRows()}</div>
        <p class="t7-foot">A few quick questions, about a minute. Your trainer is GymDay itself, not a person, and works without internet.</p>
        <div class="bottom-bar"><button type="button" class="btn primary block" data-act="trBegin">${ic('whistle', 22, 2)}<span>Hire my trainer</span></button></div>`;
    }
  };
  /** Settings, Workouts, Search and the card on Today all open this: the trainer, its questions, or what it does. */
  ACT.trOpen = () => { if (hired()) A.go('trainer'); else if (P.on() || M.trQ) ACT.trBegin(); else A.go('hire'); };

  const GOAL = [['muscle', 'biceps-flexed', 'Build muscle', 'Bigger and stronger. What most people choose.'], ['strength', 'weight', 'Get stronger', 'Lift heavier on the big lifts.'], ['fit', 'heart-pulse', 'Get fit', 'More energy, a bit of everything.']];
  const LVL = [['0', 'footprints', 'I’m new to it', 'Less than 6 months'], ['1', 'dumbbell', 'I know my way around', '6 months to 2 years'], ['2', 'award', 'I’ve trained for years', 'More than 2 years']];
  const PLACE = [['gym', 'dumbbell', 'At a gym', 'Machines, cables and free weights'], ['home', 'house', 'At home', 'With the things I have'], ['body', 'person-arms-spread', 'Without equipment', 'Just me and the floor']];
  const KIT = [['db', 'Dumbbells'], ['bn', 'Bench'], ['bb', 'Barbell and rack'], ['pb', 'Pull-up bar'], ['bd', 'Bands'], ['kb', 'Kettlebell']];
  const FOC = [['', 'Everything'], ['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['legs', 'Legs'], ['glutes', 'Glutes'], ['core', 'Core']];
  const CARE = [['s', 'Shoulder'], ['b', 'Lower back'], ['k', 'Knee'], ['w', 'Wrist or elbow']];
  const WD = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']], ord = a => a.slice().sort((x, y) => (x || 7) - (y || 7)), MINS = [30, 45, 60, 75];
  const nameOf = (L, v) => (L.find(x => String(x[0]) === String(v)) || [])[2] || '';
  const hasOwn = () => D.days.some(d => d.prog !== 'me' && d.items.length) && D.sessions.length >= 3;

  // the answers so far: kept on this phone until the plan is made, so nothing is lost if GymDay is closed half way
  const WEEKS8 = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };          // 1.78: the days to start from, for the workouts a week asked for in the first questions
  const week8 = () => { const w = M.setup && M.setup.w && M.setup.w.week; return Array.isArray(w) && w.length >= 2 && w.length <= 6 ? ord(w) : null; };          // (the very days, when they were picked there)
  function Q() {
    if (M.trQ) return M.trQ; const g = P.guess(), t = tr() || {};
    M.trQ = { mode: t.mode || '', goal: t.goal || '', lvl: t.lvl != null ? String(t.lvl) : '', lvl0: g.lvl == null ? '' : String(g.lvl), week: t.week || g.week || week8() || WEEKS8[+st().weekGoal] || [1, 3, 5], mins: t.mins || g.mins || 45, n: g.n, place: t.place || '', kit: t.kit || [], focus: t.focus || '', care: t.care || [], voice: t.voice || '' }; return M.trQ;
  }
  const keep = () => S.saveMeta(), steps = () => (hasOwn() ? ['mode'] : []).concat(Q().mode === 'own' ? ['goal', 'lvl', 'when', 'voice'] : ['goal', 'lvl', 'when', 'where', 'more', 'voice']);
  ACT.trBegin = () => { Q(); keep(); A.closeSheet(); A.go('trSetup', { s: steps()[0] }); };
  const opt = (k, v, icon, t, s, on, note) => `<button type="button" class="card t7-opt${on ? ' on' : ''}" role="radio" aria-checked="${!!on}" data-act="trPick" data-k="${k}" data-v="${esc(v)}"><span class="n-rowic" aria-hidden="true">${ic(icon, 24, 1.9)}</span><span class="t7-ot"><b>${t}</b><span>${s}</span>${note ? `<i>${note}</i>` : ''}</span><span class="t7-ck" aria-hidden="true">${ic('check', 18, 3)}</span></button>`;
  const chip = (k, v, t, on, many) => `<button type="button" class="chip${on ? ' on' : ''}" data-act="${many ? 'trMany' : 'trOne'}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(t)}</button>`;
  const PAGE = {
    mode: q => ['What should I do with your days?', `You have ${plural(D.days.filter(d => d.prog !== 'me').length, 'day')} of your own.`, opt('mode', 'plan', 'spark', 'Make me a new plan', 'Your own days stay in the list, under it.', q.mode === 'plan') + opt('mode', 'own', 'list', 'Keep my days', 'I pick the weights and tell you what’s next.', q.mode === 'own')],
    goal: q => ['What do you want most?', '', GOAL.map(([v, i, t, s]) => opt('goal', v, i, t, s, q.goal === v)).join('')],
    lvl: q => ['How long have you been training?', '', LVL.map(([v, i, t, s]) => opt('lvl', v, i, t, s, (q.lvl || q.lvl0) === v, !q.lvl && q.lvl0 === v ? `My guess from your ${plural(q.n, 'workout')}` : '')).join('')],
    when: q => ['When can you train?', '', `<div class="t7-lab">Days</div><div class="t7-days" role="group" aria-label="Days">${WD.map(([d, t]) => `<button type="button" class="chip${q.week.includes(d) ? ' on' : ''}" data-act="trDay" data-v="${d}" aria-pressed="${q.week.includes(d)}">${t}</button>`).join('')}</div>
      <p class="t7-hint" id="t7n">${whenText(q)}</p><div class="t7-lab">Time for one workout</div><div class="t7-mins" role="group" aria-label="Time">${MINS.map(m => chip('mins', m, m === 75 ? '75+ min' : m + ' min', q.mins === m)).join('')}</div>`, 1],
    where: q => ['Where do you train?', '', PLACE.map(([v, i, t, s]) => opt('place', v, i, t, s, q.place === v)).join('') + (q.place === 'home' || q.place === 'body' ? `<div class="t7-lab">What do you have?</div><div class="chipwrap t7-wrap" role="group" aria-label="What do you have?">${KIT.filter(k => q.place === 'home' || k[0] === 'pb').map(([v, t]) => chip('kit', v, t, q.kit.includes(v), true)).join('')}</div>` : ''), q.place === 'home' || q.place === 'body'],
    more: q => ['Anything I should know?', '', `<div class="t7-lab">Give extra work to</div><div class="chipwrap t7-wrap" role="group" aria-label="Give extra work to">${FOC.map(([v, t]) => chip('focus', v, t, q.focus === v)).join('')}</div>
      <div class="t7-lab">Go easy on</div><div class="chipwrap t7-wrap" role="group" aria-label="Go easy on">${CARE.map(([v, t]) => chip('care', v, t, q.care.includes(v), true)).join('')}</div><p class="t7-hint">I leave out the exercises that load it most. If something hurts, see a doctor first.</p>${aboutYou()}`, 1],
    voice: () => ['How should I talk to you?', 'Only the words change, not the plan.', VOICE.map(([v, i, t, s]) => opt('voice', v, i, t, s, Q().voice === v)).join('')],
  };
  const whenText = q => { const n = q.week.length, l = +(q.lvl || q.lvl0 || 1); return n < 2 ? 'Pick at least 2 days.' : n > 6 ? 'Keep at least one day to rest.' : `<b>${n} days a week.</b>${!l && n > 4 ? ' When you’re new, 3 or 4 are plenty.' : ''}`; };
  // for the first weights: only asked when GymDay doesn't know them, and nothing breaks without them
  const needYou = () => !P.bodyNow() || P.sexNow() < 0;
  function aboutYou() {
    if (!needYou() || D.sessions.length >= 10) return ''; const q = Q(), lbl = [['m', 'Man'], ['f', 'Woman']];
    return `<div class="t7-lab">For careful first weights</div><div class="t7-you">${P.bodyNow() ? '' : `<label class="t7-kg"><input class="input num" id="t7kg" type="number" inputmode="decimal" step="any" min="20" max="400" placeholder="Your weight" value="${esc(q.kg || '')}" aria-label="Your weight in ${A.unit()}"><span>${A.unit()}</span></label>`}${P.sexNow() < 0 ? `<div class="chipwrap t7-wrap" role="group" aria-label="Man or woman">${lbl.map(([v, t]) => chip('sex', v, t, q.sex === v)).join('')}</div>` : ''}</div><p class="t7-hint">You can leave this empty. It stays with your body weight and About me.</p>`;
  }
  VIEWS.trSetup = {
    noNav: true,
    html({ s, one }) {
      const q = Q(), L = steps(), i = Math.max(0, L.indexOf(s)), [t, sub, body, next] = PAGE[s] ? PAGE[s](q) : PAGE.goal(q), first = !one && i === 0;
      return `<div class="top t7-top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button>${one ? '<div class="grow"></div>' : `<div class="t7-prog" role="img" aria-label="Question ${i + 1} of ${L.length}">${L.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>`}</div>
        ${first ? `<div class="t7-hi">${face()}<span>Hi${whoC()}. I’m your trainer.</span></div>` : ''}<h1 class="t7-q">${t}</h1>${sub ? `<p class="t7-sub">${sub}</p>` : ''}<div class="t7-body" data-s="${esc(s)}" role="${next === 1 ? 'group' : 'radiogroup'}" aria-label="${esc(t)}">${body}</div>
        ${next || one ? `<div class="bottom-bar"><button type="button" class="btn primary block" id="t7next" data-act="trNext" data-s="${esc(s)}"${ready(s) ? '' : ' disabled'}>${one ? 'Save' : 'Next'}</button></div>` : ''}`;
    },
    mount({ s }) { const k = $('#t7kg'); if (k) k.addEventListener('input', () => { Q().kg = k.value; keep(); }); if (s === 'more' && k) k.addEventListener('keydown', e => { if (e.key === 'Enter') k.blur(); }); }
  };
  const ready = s => { const q = Q(); return s === 'when' ? q.week.length >= 2 && q.week.length <= 6 : s === 'where' ? !!q.place : s === 'goal' ? !!q.goal : s === 'lvl' ? !!(q.lvl || q.lvl0) : s === 'voice' ? !!q.voice : true; };
  const top = () => A.top().params || {};
  let going = 0;
  function goNext(s) {
    if (top().one) return saveOne(s); const L = steps(), i = L.indexOf(s); if (s === 'lvl' && !Q().lvl) Q().lvl = Q().lvl0; keep();
    if (i < L.length - 1) A.go('trSetup', { s: L[i + 1] }); else finish();
  }
  // a tap on an answer: it lights up, then the next question comes by itself (not where there is more to choose)
  ACT.trPick = el => {
    const { k, v } = el.dataset, q = Q(); q[k] = v; keep(); if (k === 'place' && v !== 'gym') { if (v === 'home' && !q.kit.length) q.kit = ['db']; A.rerender(); return; }
    el.parentElement.querySelectorAll('.t7-opt').forEach(b => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); const nb = $('#t7next'); if (nb) nb.disabled = false;
    if (top().one) return; clearTimeout(going); going = setTimeout(() => { if (A.top().name === 'trSetup' && top().s === (k === 'place' ? 'where' : k)) goNext(top().s); }, 220);
  };
  ACT.trOne = el => { const { k, v } = el.dataset, q = Q(); q[k] = k === 'mins' ? +v : k === 'sex' && q.sex === v ? '' : v; keep(); el.parentElement.querySelectorAll('.chip').forEach(b => { const on = String(q[k]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); };
  ACT.trMany = el => { const { k, v } = el.dataset, q = Q(), on = !q[k].includes(v); q[k] = on ? q[k].concat(v) : q[k].filter(x => x !== v); keep(); el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); };
  ACT.trDay = el => { const v = +el.dataset.v, q = Q(), on = !q.week.includes(v); q.week = ord(on ? q.week.concat(v) : q.week.filter(x => x !== v)); keep(); el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); const n = $('#t7n'); if (n) n.innerHTML = whenText(q); const b = $('#t7next'); if (b) b.disabled = !ready('when'); };
  ACT.trNext = el => { const s = el.dataset.s; if (ready(s)) goNext(s); };

  // the weight and sex given here are the app's own (body weight, About me): asked once, used everywhere
  function saveYou(q) {
    const kgv = parseFloat(String(q.kg || '').replace(',', '.')); if (kgv >= 20 && kgv <= 700 && !P.bodyNow()) { if (!D.body) D.body = []; D.body.push({ t: Date.now(), kg: Math.round(kgv * 10) / 10 }); }
    if ((q.sex === 'm' || q.sex === 'f') && P.sexNow() < 0) { const m = st().me || (st().me = {}); m.sex = q.sex; }
  }
  const clean = q => ({ v: 1, mode: q.mode === 'own' ? 'own' : 'plan', goal: q.goal || 'muscle', lvl: +(q.lvl || q.lvl0 || 0), week: ord(q.week), mins: +q.mins || 45, place: q.place || 'gym', kit: q.place === 'gym' ? [] : q.kit.filter(k => q.place === 'home' || k === 'pb'), focus: q.focus || '', care: q.care || [], voice: q.voice || 'calm' });
  let draft = null;          // a plan that is being looked at, not started yet: { t, days, why, fresh }
  function finish() {
    const q = Q(); saveYou(q); const t = clean(q);
    if (t.mode === 'own') { startOwn(t); return; }
    setPlace(t); draft = { t, days: P.make(t).days, making: 1 }; A.go('trPlan', { n: 1 });
  }
  // where they train is also what the Library and Build me a workout go by (My gym)
  function setPlace(t) {
    const G = window.Trainer; if (!G || !G.gyms) return; const L = G.gyms(); if (t.place === 'gym') { st().gymId = (L.find(g => g.id === 'gym') || L[0]).id; return; }
    const h = L.find(g => g.id === 'home'); if (!h) return; h.off = ['Cable', 'Machine', 'Smith', 'Cardio'].concat(t.kit.includes('bb') ? [] : ['Barbell'], t.kit.includes('db') ? [] : ['Dumbbell'], t.kit.includes('bd') || t.kit.includes('kb') ? [] : ['Other']); st().gymId = 'home';
  }
  function saveOne(s) {
    const q = Q(), t = clean(q), was = tr() || {}; if (s === 'voice' || t.mode === 'own') { st().tr = Object.assign({}, was, t, { at: was.at || Date.now() }); st().weekGoal = t.week.length; delete M.trQ; keep(); S.save(true); A.back(); toast('Changed'); return; }
    setPlace(t); draft = { t, days: P.make(t).days, change: 1 }; const w = A.top(); w.name = 'trPlan'; w.params = { n: 1 }; A.render();
  }

  // =====================================================================================================
  // The plan: a week to look through
  // =====================================================================================================
  // what an exercise of a day asks for now
  function ask(it, fresh) { const ex = S.getEx(it.ex); if (!ex) return null; const rr = P.own(it.ex) && ex.track === 'weight' ? P.own(it.ex) : it.rr || P.rangeOf(it.ex), last = S.lastFor(it.ex), n = it.rr || !last ? Math.max(1, +it.sets || 3) : Math.max(1, last.sets.filter(S.work).length); return { ex, it, rr, n, x: rr && ex.track !== 'time' ? P.next(ex, last, rr, n, { fresh: fresh || (!!last && +it.planAt > last.session.start) }) : null }; }
  /** What an exercise of the plan asks for now, as its row on a day says it: '' for a day of the person's own. */
  const planText = it => { if (!hired() || !it || !it.c) return ''; const a = ask(it); return a ? exMeta(a) : ''; };
  const exMeta = a => (a.it.c === 'T' ? `${a.it.min || 10} minutes, easy` : `${a.n} × ${rrText(a.rr) || a.it.reps || 10}${a.x && a.x.w ? ` · ${kg(a.ex, a.x.w)}${a.ex.assist ? ' help' : ''}${a.x.k === 'first' ? ' to start' : ''}` : ''}`);
  // the weekday each workout comes round on: the next one on the next training day, and so on
  function wdOf(t, n) {
    const o = t.week || [], w = draft ? null : P.where(), at = w ? w.idx : 0, now = Date.now(), did = D.sessions.some(s => s.start >= day0(now)), out = []; let c = 0;
    for (let k = did ? 1 : 0; k < 15 && c < n; k++) { const wd = new Date(day0(now) + k * DAY + 12 * 3600000).getDay(); if (o.includes(wd)) { out[(at + c) % n] = (WD.find(x => x[0] === wd) || [])[1]; c++; } }
    return i => out[i] || '';
  }
  function dayCard(d, i, t, open, wd) {
    const g = groupsOf(d.items), mins = d.mins || P.minsOf(d.items, t);
    return `<details class="card t7-day"${open ? ' open' : ''}><summary><span class="t7-dh"><span class="t7-wd">${wd}</span><b>${esc(d.name)}</b><span>${plural(d.items.length, 'exercise')} · ${mins} min</span><span class="t7-g">${esc(listOf(g.slice(0, 4)))}</span></span>${figs(d.items, `Trains ${listOf(g).toLowerCase()}`)}<span class="t7-ar" aria-hidden="true">${ic('chevD', 20, 2)}</span></summary>
      <div class="t7-exs">${d.items.map((it, k) => { const a = ask(it, true); return !a ? '' : `<div class="t7-ex"><div class="t7-exo" data-act="openEx" data-id="${esc(it.ex)}">${A.thumb(a.ex)}<span class="grow"><b>${esc(a.ex.name)}</b><span>${esc(exMeta(a))}</span></span></div>${it.c === 'T' ? '' : `<button type="button" class="n-ib" data-act="trSwap" data-d="${i}" data-i="${k}" aria-label="Swap ${esc(a.ex.name)}">${ic('swap', 22, 2)}</button>`}</div>`; }).join('')}</div></details>`;
  }
  const planDays = () => { const w = P.where(); return draft ? draft.days : w ? w.days : []; }, planT = () => (draft ? draft.t : tr() || {});
  const opened = new Set();
  VIEWS.trPlan = {
    get noNav() { return !!draft; },
    html({ n }) {
      if (n && !draft) return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button></div><div class="empty"><h2>Your plan is on Today</h2><div class="mt12"><button type="button" class="btn primary" data-act="root" data-nav="days">Open Today</button></div></div>`;
      const t = planT(), L = planDays(), w = P.where(), wds = wdOf(t, L.length);
      if (draft && draft.making) return `<div class="t7-make" id="t7make" role="status">${face('big')}<h1>Making your plan</h1><ul>${[`${plural(t.week.length, 'workout')} for your week`, t.place === 'gym' ? 'Exercises your gym has' : t.place === 'home' ? 'Exercises you can do at home' : 'Exercises that need no equipment', D.sessions.length >= 3 ? 'Weights from your own log' : 'Careful first weights'].map((x, i) => `<li style="--i:${i}">${ic('check', 20, 2.6)}<span>${x}</span></li>`).join('')}</ul></div>`;
      const mins = Math.round(L.reduce((a, d) => a + (d.mins || P.minsOf(d.items, t)), 0) / Math.max(1, L.length) / 5) * 5;
      return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${draft ? 'Your plan' + (who() ? ', ' + esc(who()) : '') : 'Your plan'}</h1><div class="sub">${plural(t.week.length, 'workout')} a week · ${mins} min each</div></div></div>
        <p class="t7-sub">${esc(why(t, L))}</p>${L.map((d, i) => dayCard(d, i, t, opened.has(i), wds(i))).join('')}
        ${draft ? `<div class="t7-end">${link('trAgain', 'Change my answers')}</div><div class="t7-gap"></div><div class="bottom-bar"><button type="button" class="btn primary block" data-act="trUse">${draft.change ? 'Use this plan' : 'Start with this plan'}</button></div>` : `<div class="t7-end">${link('trNew', 'Make a new plan')}</div>${w ? window.srcLine('plan') : ''}`}`;
    },
    mount() { if (draft && draft.making) { const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; setTimeout(() => { if (draft && draft.making) { delete draft.making; if (A.top().name === 'trPlan') { A.rerender(); window.scrollTo(0, 0); } } }, calm ? 300 : 1500); } },
    leave() { opened.clear(); }
  };
  document.addEventListener('toggle', e => { const el = e.target; if (el && el.classList && el.classList.contains('t7-day')) { const i = [...document.querySelectorAll('.t7-day')].indexOf(el); if (el.open) opened.add(i); else opened.delete(i); } }, true);
  // why the plan looks like this, in one or two sentences
  function why(t, L) {
    const k = P.known(), mine = new Set(L.flatMap(d => d.items.map(i => i.ex)).filter(id => k.n[id] >= 1)), often = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings'].map(g => L.filter(d => d.items.some(i => P.GROUP[i.p] === g)).length), least = Math.min(...often), says = least >= 2 ? 'Every big muscle gets trained twice a week.' : least === 1 ? 'Together they train every big muscle.' : '';
    const f = t.focus ? ` Extra work for your ${(FOC.find(x => x[0] === t.focus) || [])[1].toLowerCase()}.` : '', c = (t.care || []).length ? ` It goes easy on your ${listOf(t.care.map(x => (CARE.find(y => y[0] === x) || [])[1].toLowerCase()))}.` : '';
    return ((mine.size >= 3 ? `${mine.size} of these you already do. ` : '') + says + f + c).trim();
  }
  ACT.trAgain = () => { const one = draft && draft.change; draft = null; if (one) { A.back(); return; } A.reset('days'); A.go('trSetup', { s: steps()[0] }); };
  ACT.trNew = () => { delete M.trQ; Q(); keep(); A.go('trSetup', { s: steps()[0] }); };
  const dayOf = (name, prog) => D.days.find(d => d.name === name && d.prog === prog);
  function usePlan() {          // the days of the plan being looked at, kept and used from now on. True: the first plan
    const now = Date.now(), t = Object.assign({ at: now }, draft.t), same = draft.change && P.where() && P.where().days.map(d => d.name).join() === draft.days.map(d => d.name).join(), old = D.days.filter(d => d.prog === 'me'), ids = [];
    for (const x of draft.days) {
      const items = x.items.map(it => { const o = { ex: it.ex, sets: it.sets, reps: it.reps, p: it.p, c: it.c, planAt: now }; if (it.rr) o.rr = it.rr; if (it.min) o.min = it.min; return o; });
      let d = old.find(o => o.name === x.name && !ids.includes(o.id)); if (d) d.items = items; else d = Object.assign(S.addDay(x.name, items), { prog: 'me' }); d.mins = x.mins; ids.push(d.id);
    }
    old.filter(d => !ids.includes(d.id)).forEach(d => S.deleteDay(d.id));
    const mine = ids.map(id => S.getDay(id)).filter(Boolean), rest = D.days.filter(d => !ids.includes(d.id)); D.days.splice(0, D.days.length, ...mine, ...rest);          // the plan's days first
    const had = st().program && st().program.id === 'me' ? st().program : null; st().program = same && had ? Object.assign(had, { dayIds: ids }) : { id: 'me', start: now, at: 0, dayIds: ids };
    if (st().schedule) { t.sched = 1; st().schedule = false; } delete st().nextPick;
    st().tr = t; st().trainer = true; st().trAsk = 'yes'; st().weekGoal = t.week.length; const first = !had; draft = null; delete M.trQ; keep(); S.save(true); if (window.Native && window.Native.changed) window.Native.changed(); return first;
  }
  ACT.trUse = () => {
    if (!draft) return; const first = usePlan(); A.reset('days'); window.scrollTo(0, 0); toast(first ? 'Your trainer is ready' : 'Your plan is changed');
    const go = after; after = null; if (go) setTimeout(() => { if (A.top().name === 'days' && $('#sheet').classList.contains('hidden')) go('hired'); }, 2600);
  };
  /** 1.78: the first questions (setup178.js) ask what the trainer needs, so the week is there when they are done. look(answers): the week as it would be, nothing is
      kept: { t, days, rows: [{ wd, name, n, mins }] }, the next workout first. hire(look): used from now on. */
  function look(q) { const t = clean(Object.assign({ mode: 'plan', kit: [], care: [], focus: '', voice: 'calm' }, q)), days = P.make(t).days, was = draft; draft = { t, days }; const wd = wdOf(t, days.length); draft = was; return { t, days, rows: days.map((d, i) => ({ wd: wd(i), name: d.name, n: d.items.length, mins: d.mins || P.minsOf(d.items, t) })) }; }
  function hire(x) { setPlace(x.t); draft = { t: x.t, days: x.days }; usePlan(); }
  window.Hire178 = { GOAL, LVL, PLACE, KIT, CARE, WD, MINS, ord, look, hire };
  function startOwn(t) {
    st().tr = Object.assign({ at: Date.now() }, t); st().trainer = true; st().trAsk = 'yes'; st().weekGoal = t.week.length; if (st().program && st().program.id === 'me') delete st().program; delete M.trQ; keep(); S.save(true); A.reset('days'); window.scrollTo(0, 0); toast('Your trainer is ready');
    const go = after; after = null; if (go) setTimeout(() => go('hired'), 2600);
  }

  // ---------------- swapping an exercise in the plan ----------------
  let sw = null;
  ACT.trSwap = el => {
    const d = planDays()[+el.dataset.d], it = d && d.items[+el.dataset.i]; if (!it) return; const ex = S.getEx(it.ex), t = planT(), L = P.others(it.ex, t, d.items.map(x => x.ex), it.p).slice(0, 6), k = P.known(); sw = { d: +el.dataset.d, i: +el.dataset.i };
    A.openSheet(`<h2>Swap ${esc(low(short(ex)))}</h2><p class="small muted">These train the same muscles${t.place === 'gym' ? ' and your gym has them' : ''}.</p>${L.length ? `<div class="t7-sw">${L.map(id => { const e = S.getEx(id); return `<button type="button" class="t7-so" data-act="trSwapTo" data-id="${esc(id)}">${A.thumb(e)}<span class="grow"><b>${esc(e.name)}</b><span>${esc(e.equip === 'Smith' ? 'Smith machine' : e.equip)}${k.n[id] ? ' · you do this one' : ''}</span></span></button>`; }).join('')}</div>` : '<p class="muted mt12">Nothing else fits here. You can add any exercise on the day’s own page.</p>'}<button type="button" class="btn block mt12" data-act="closeSheet">Keep it</button>`);
  };
  ACT.trSwapTo = el => {
    const d = sw && planDays()[sw.d], it = d && d.items[sw.i], id = el.dataset.id; if (!it) return; const n = P.fit({ items: [] }, planT(), {}) && S.getEx(id); if (!n) return; it.ex = id; const ex = n; if (ex.track !== 'weight' || !it.rr) { const r = P.rangeFor(planT().goal, it.c === 'T' ? 'I' : it.c || 'S', planT().lvl); it.rr = it.rr || r; } if (!draft) { it.planAt = Date.now(); S.save(true); } opened.add(sw.d); A.closeSheet(); A.rerender(); toast(`Swapped for ${short(ex)}`);
  };

  // =====================================================================================================
  // Today
  // =====================================================================================================
  const hmS = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
  const setsFor = (items, g) => items.reduce((n, it) => { const ex = S.getEx(it.ex), I = window.Insights; return n + (ex && (I && I.partsOf ? I.partsOf(ex).main : [ex.group]).includes(g) ? +it.sets || 3 : 0); }, 0);
  const lastEnd = () => (D.sessions[0] ? D.sessions[0].start : 0);
  /** What the trainer says today: { k, line, act, state, day, wk } (act: one button beside it, or null). */
  function today() {
    const T = window.Today, t = tr(), d = T && T.nextDay ? T.nextDay() : null, w = P.where(), wk = P.week(), now = Date.now(), old = !w && window.Trainer && window.Trainer.where ? window.Trainer.where() : null, base = { day: d, wk, w }; if (!t) return Object.assign(base, { k: 'ask', state: 'go', line: say('ask'), act: { a: 'trBegin', t: 'Answer them' } });
    const did = D.sessions.filter(s => s.start >= day0(now));
    if (did.length) { const up = nextOf(did[0]).find(a => a.x.k === 'up'); return Object.assign(base, { state: 'done', did: did[0], k: up ? 'done' : 'done0', line: up ? say('done', { n: short(up.ex), w: kg(up.ex, up.x.w) }) : say('done0') }); }
    if (!d) return Object.assign(base, { state: 'rest', k: 'rest', line: say('rest') });
    if (wk.state === 'rest' && w && w.at === 0 && wk.next) return Object.assign(base, { state: 'first', k: 'firstRest', line: say('firstRest', { when: wk.next.k === 1 ? 'tomorrow' : 'on ' + wk.next.name }) });
    if (wk.state === 'rest') {
      if (wk.of > 1 && wk.n >= wk.of) return Object.assign(base, { state: 'rest', k: 'full', line: say('full', { n: wk.of }) });
      let m = null; try { const r = window.Progress.groupRecovery(window.Progress.recovery()); const g = groupsOf(d.items).concat(Object.keys(r)).filter(x => r[x] && r[x].pct < 95 && x !== 'Forearms').sort((a, b) => r[a].pct - r[b].pct)[0]; if (g && lastEnd() > now - 4 * DAY) m = { m: g.toLowerCase(), p: r[g].pct }; } catch (e) { /* no numbers, the plain sentence */ }
      return Object.assign(base, { state: 'rest', k: 'rest', line: say('rest', m || {}) });
    }
    const out = (k, o, act) => Object.assign(base, { state: 'go', k, line: say(k, o), act: act || null });
    const Ld = d.items.map(it => ask(it)).filter(a => a && a.x), knows = Ld.some(a => a.x.k !== 'first' || a.x.w > 0), loads = Ld.some(a => a.ex.track === 'weight'); if (w && w.at === 0 && !Ld.some(a => a.x.k !== 'first')) return out(knows ? 'firstPlan' : loads ? 'firstPick' : 'firstBody');
    // still sore where today's workout works most: another workout of the plan that leaves it alone, or an easier one
    const so = window.Sore && window.Sore.levelsOn ? window.Sore.levelsOn(now).groups : {}, hurt = groupsOf(d.items).filter(g => so[g] >= 2 && setsFor(d.items, g) >= 4).sort((a, b) => so[b] - so[a])[0];
    if (hurt) { const L = w ? w.days : D.days, i = L.findIndex(x => String(x.id) === String(d.id)), alt = L.slice(i + 1).concat(L.slice(0, Math.max(0, i))).find(x => x.items.length && !groupsOf(x.items).some(g => so[g] >= 2 && setsFor(x.items, g) >= 4)); return alt ? out('sore', { m: hurt.toLowerCase(), d: alt.name }, { a: 'trDoDay', id: alt.id, t: `Do ${alt.name}` }) : out('sore0', { m: hurt.toLowerCase() }, { a: 'trEasy', t: 'Make it easier' }); }
    const Pr = window.Progress, sl = Pr && Pr.sleepOf && st().recovery !== false ? Pr.sleepOf(day0(now)) : null, need = Pr && Pr.sleepNeed ? Pr.sleepNeed(window.Calories && window.Calories.ageNow ? window.Calories.ageNow() : 0) : 7;
    if (sl && sl.min > 0 && sl.min < need * 60 - 100) return out('tired', { h: hmS(sl.min) }, { a: 'trEasy', t: 'Make it easier' });
    const off = lastEnd() ? Math.floor((day0(now) - day0(lastEnd())) / DAY) : 0; if (off >= 10) return out('back', { n: off });
    if (wk.missed && w) { const wd = missedDay(now); if (wd) return out('missed', { d: d.name, day: wd }); }
    if (old && !old.done && old.p.reps) return out('prog', { w: old.week, n: old.p.weeks, r: old.p.reps[Math.min(old.p.reps.length, old.week) - 1] });
    const L = Ld, ups = L.filter(a => a.x.k === 'up'), big = ups.find(a => a.it.c === 'M') || ups[0];
    if (big) return out('up', { n: short(big.ex), w: kg(big.ex, big.x.w), k: ups.length - 1, r: Math.min(...big.x.was) });
    if (loads && L.filter(a => a.x.k === 'first').length > L.length / 2) return out(knows ? 'firstDay' : 'dayPick', { d: d.name });
    const m = L.find(a => a.x.k === 'more' && a.x.w > 0); if (m && wk.n % 2 === 0) return out('more', { n: short(m.ex), w: kg(m.ex, m.x.w) });
    const of = Math.max(wk.of, wk.n + 1), turn = () => out(of === 1 ? 'week1' : 'week', { i: wk.n + 1, n: of });
    return m && wk.n >= wk.of ? out('more', { n: short(m.ex), w: kg(m.ex, m.x.w) }) : turn();
  }
  function missedDay(now) { const t = tr(), ws = A.weekStartOf(now); for (let k = 1; k < 7; k++) { const x = day0(day0(now) - k * DAY + 12 * 3600000); if (x < ws || x < day0(t.at || 0)) return ''; const wd = new Date(x).getDay(); if ((t.week || []).includes(wd) && !D.sessions.some(s => s.start >= x && s.start < x + DAY)) return k === 1 ? 'Yesterday' : P.NAMES[wd]; } return ''; }
  const strip = x => `<button type="button" class="t7-say" data-act="${x.k === 'ask' ? 'trBegin' : 'trOpen'}" aria-label="Your trainer: ${esc(x.line)}">${face()}<span class="t7-st"><b>Your trainer</b><span>${esc(x.line)}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>${x.act ? `<div class="t7-act"><button type="button" class="btn sm" data-act="${x.act.a}"${x.act.id ? ` data-id="${esc(x.act.id)}"` : ''}>${esc(x.act.t)}</button></div>` : ''}`;
  const first = () => (D.sessions.length ? 'First workout of your plan' : 'Your first workout');
  const into = (h, s) => h.replace(/(<section class="card n-hero)([^>]*>)/, (m, a, b) => `${a} t7-hero${b}${s}`);
  /** Today's workout card with the trainer's words on it. base() draws the card as it is without a trainer. */
  function hero(base) {
    if (!P.on() || D.active) return ''; const x = today(); if (!x) return ''; const s = strip(x), w = x.w, d = x.day, PLAY = ic('play', 22, 1.6);
    if (!w || !d) return into(base(), s).replace(/<button type="button" class="n-link" data-act="nextPickOpen"[^>]*>Change day<\/button>/, m => (x.state === 'go' && d ? link('trToday', 'Change today', { data: ` data-id="${esc(d.id)}"` }) : m));
    const mins = W.aboutMin(d) || d.mins || P.minsOf(d.items, tr()), n = `${plural(d.items.length, 'exercise')} · ${mins}\u00a0min`, id = ` data-id="${esc(d.id)}"`, g = groupsOf(d.items), F = figs(d.items, `Trains ${listOf(g).toLowerCase()}`), when = x.wk.next ? x.wk.next.name : '';
    if (x.state === 'done') return into(W.hero(`<span class="n-ok">${ic('check', 16, 2.6)}</span>Done today`, esc(x.did.dayName || 'Workout'), [`${esc(A.fmtDur(S.gymMs ? S.gymMs(x.did) : x.did.end - x.did.start))} · ${window.Cardio178 ? window.Cardio178.did(x.did, S.work) : plural(W.workSets(x.did), 'set')}`, `Next: ${esc(d.name)}${when ? `, ${when}` : ''}`], figs((x.did.items || []).filter(i => !i.skipped), 'The muscles you trained today'), '', link('openSession', 'See the workout', { data: ` data-id="${esc(x.did.id)}"` }) + link('trOpen', 'My plan'), 'n-did'), s);
    if (x.state === 'first') return into(W.hero(first(), esc(d.name), [cap(when), n], F, `<button type="button" class="btn primary n-main" data-act="trStart"${id}>${PLAY}<span>Start today</span></button>`, link('trToday', 'Change today', { data: id }) + link('openDay', 'See the exercises', { data: id })), s);
    if (x.state === 'rest') return into(W.hero('Rest day', `Next: ${esc(d.name)}`, [when ? cap(when) : '', n], F, '', link('trStart', 'Train anyway', { data: id }) + link('trOpen', 'My plan'), 'n-did'), s);
    return into(W.hero(w.at === 0 && !x.wk.n && w.week === 1 ? first() : `Week ${w.week} · workout ${x.wk.n + 1} of ${Math.max(x.wk.of, x.wk.n + 1)}`, esc(d.name), [n, S.dayStats(d.id).count ? `Last done ${esc(A.fmtDate(S.dayStats(d.id).last))}` : ''], F, `<button type="button" class="btn primary n-main" data-act="trStart"${id} aria-label="Start workout: ${esc(d.name)}">${PLAY}<span>Start workout</span></button>`, link('trToday', 'Change today', { data: id }) + link('openDay', 'See the exercises', { data: id })), s);
  }
  // starting: the trainer chose the exercises, so nothing is asked in between
  ACT.trStart = el => { const d = S.getDay(el.dataset.id); if (!d) return; if (D.active) { ACT.startDay(el); return; } A.startNow(d, d.items); };
  ACT.trDoDay = el => { const d = S.getDay(el.dataset.id); if (!d) return; st().nextPick = { id: d.id, at: Date.now() }; S.save(true); A.rerender(); window.scrollTo(0, 0); toast(`${d.name} it is`); };

  // ---------------- Change today ----------------
  let alt = null;          // today's workout, changed for today only: { d, items, t, keep }
  const curDay = el => S.getDay(el && el.dataset && el.dataset.id) || (window.Today && window.Today.nextDay());
  ACT.trToday = el => {
    const d = curDay(el); if (!d) return; alt = { d }; const t = tr() || {}, here = t.place || 'gym';
    A.openSheet(`<h2>Change ${esc(d.name)} for today</h2><div class="n-rowsbox mt12">${row('trLess', 'clock', 'Less time', 'The most useful part, in 20, 30 or 45 minutes')}${row('trElse', 'house', here === 'gym' ? 'I’m not at the gym' : 'I’m somewhere else', 'The same muscles with what you have there')}${row('trEasy', 'leaf', 'Make it easier', 'Fewer sets and nothing heavier')}${row('nextPickOpen', 'swap', 'Do another workout', 'Pick any of your days')}${row('trPickEx', 'list', 'Choose the exercises myself', '')}</div><button type="button" class="btn block mt12" data-act="closeSheet">Keep it as it is</button>`);
  };
  ACT.trPickEx = () => { const d = alt && alt.d; A.closeSheet(); if (d) ACT.startDay({ dataset: { id: d.id } }); };
  ACT.trLess = () => { if (!alt) return; A.openSheet(`<h2>How long do you have?</h2><div class="t7-mins mt12">${[20, 30, 45].map(m => `<button type="button" class="chip" data-act="trMinsGo" data-v="${m}">${m} min</button>`).join('')}</div><button type="button" class="btn block mt16" data-act="trToday" data-id="${esc(alt.d.id)}">Back</button>`); };
  ACT.trMinsGo = el => { if (!alt) return; const m = +el.dataset.v; show(P.fit(alt.d, tr() || {}, { mins: m }), `${alt.d.name}, ${m} min`, true); };
  ACT.trElse = () => {
    if (!alt) return; const t = tr() || {}, here = t.place || 'gym'; if (!alt.kit) alt.kit = (t.homeKit || t.kit || []).slice();
    A.openSheet(`<h2>Where are you?</h2><div class="n-rowsbox mt12">${PLACE.filter(p => p[0] !== here).map(([v, i, n, s]) => row('trPlaceGo', i, n, v === 'home' ? 'With the things ticked below' : s, { data: ` data-v="${v}"` })).join('')}</div>${here === 'home' ? '' : `<div class="t7-lab">What do you have there?</div><div class="chipwrap t7-wrap">${KIT.map(([v, n]) => `<button type="button" class="chip${alt.kit.includes(v) ? ' on' : ''}" data-act="trKit" data-v="${v}" aria-pressed="${alt.kit.includes(v)}">${n}</button>`).join('')}</div>`}<button type="button" class="btn block mt16" data-act="trToday" data-id="${esc(alt.d.id)}">Back</button>`);
  };
  ACT.trKit = el => { if (!alt) return; const v = el.dataset.v, on = !alt.kit.includes(v); alt.kit = on ? alt.kit.concat(v) : alt.kit.filter(x => x !== v); el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); };
  ACT.trPlaceGo = el => { if (!alt) return; const p = el.dataset.v, t = tr(); if (p === 'home' && t) { t.homeKit = alt.kit; S.save(true); } show(P.fit(alt.d, t || {}, { place: p, kit: alt.kit }), `${alt.d.name}, ${p === 'gym' ? 'at the gym' : p === 'home' ? 'at home' : 'without equipment'}`, true); };
  ACT.trEasy = el => { if (!alt || !alt.d || (el && el.dataset.id)) alt = { d: curDay(el) }; if (!alt.d) return; show(alt.d.items.filter(it => it.c !== 'T').map(it => Object.assign({}, it, { sets: Math.max(1, Math.ceil((+it.sets || 3) * 0.6)), ez: 1 })), `${alt.d.name}, easier`, false); };
  function show(items, title, kp) {
    if (!items.length) { toast('Nothing in this workout fits there'); return; } Object.assign(alt, { items, keep: kp });
    const t = tr() || {}; A.openSheet(`<h2>${esc(title)}</h2><p class="small muted">${plural(items.length, 'exercise')}, about ${P.minsOf(items, t)} minutes. Only for today.</p><div class="t7-list">${items.map(it => { const ex = S.getEx(it.ex), a = ask(it); return `<div class="t7-li"><b>${esc(ex.name)}</b><span>${it.c === 'T' ? `${it.min || 10} min` : `${+it.sets || 3} × ${it.ez && a.x && a.x.was.length ? Math.min(...a.x.was) : rrText(it.rr) || it.reps || 10}`}</span></div>`; }).join('')}</div>
      <div class="row mt16" style="gap:8px"><button type="button" class="btn" data-act="trToday" data-id="${esc(alt.d.id)}">Back</button><button type="button" class="btn primary grow" data-act="trAltGo">${ic('play', 20, 1.6)}<span>Start workout</span></button></div>`);
  }
  ACT.trAltGo = () => { if (!alt || !alt.items) return; const { d, items, keep: kp } = alt; alt = null; A.closeSheet(); if (D.active) { ACT.startDay({ dataset: { id: d.id } }); return; } A.startNow({ id: d.id, name: d.name, items }, items, kp); };

  // =====================================================================================================
  // In a workout, and after it
  // =====================================================================================================
  /** Called for every exercise a workout starts with (Plus.built). For the plan's exercises it sets the weight and the reps; true when it did. */
  function built(item, ex, last, planned, planNewer) {
    if (!hired() || !A.repsOn() || !ex || !planned || !planned.c) return false;
    if (ex.track === 'time') { if (planned.min) { item.sets = [{ w: String(planned.min), r: '', done: false }]; return true; } return false; }
    const rr = (ex.track === 'weight' && P.own(ex.id)) || planned.rr; if (!rr) return false; const n = Math.max(1, Math.min(12, +planned.sets || 3)), x = P.next(ex, last, rr, n, { fresh: planNewer }); if (!x) return false;
    if ((planned.ez || (window.Progress && window.Progress.easyNow && window.Progress.easyNow())) && x.was.length) { x.k = 'ez'; x.w = x.top; x.r = Array(n).fill(Math.max(1, Math.min(...x.was) - 1)); }
    item.sets = item.sets.filter(s => s.kind === 'w').concat(x.r.map(r => ({ w: x.w > 0 ? A.fmtW(x.w) : '', r: String(r), done: false })));
    delete item.tgt; if (ex.track === 'weight') item.rr = rr.slice(); item.tr = { k: x.k, was: x.was, top: x.top, days: x.days || 0, hi: rr[1], lo: rr[0], w: x.w, to: x.goal || rr[1] }; if (x.big) item.tr.big = 1; if (x.from) item.tr.from = x.from; if (x.easy) item.tr.easy = 1;
    if (x.k === 'up' && !ex.assist) { item.up = { from: x.top, to: x.w, n: x.was.length, hi: rr[1] }; item.sets.forEach((s, i) => { if (s.kind !== 'w') s.up0 = [A.fmtW(x.top), String(x.was[Math.min(i, x.was.length - 1)])]; }); }
    return true;
  }
  /** The one line under an exercise in a running workout: today's weight and why. '' for exercises the trainer has nothing to say about. */
  function line(it, i, ex) {
    if (!it || !hired() || !ex || ex.track === 'time') return ''; const t = it.tr || (it.rr ? { k: it.up ? 'up' : 'range', lo: it.rr[0], hi: it.rr[1], w: it.up ? it.up.to : 0, was: [] } : null); if (!t) return ''; const w = v => kg(ex, v), was = t.was || [], few = was.length ? (was.length > 1 && new Set(was).size === 1 ? `${was[0]} on every set` : was.join(', ')) : '', L = (icon, b, s, end, cls) => `<div class="pl-line t7-line${cls ? ' ' + cls : ''}"><span class="t7-li2" aria-hidden="true">${ic(icon, 18, 2.1)}</span><div class="grow"><b>${b}</b>${s ? ` <span class="muted">${s}</span>` : ''}</div>${end || ''}</div>`;
    if (t.k === 'up' && it.up) return L('trending-up', `${w(t.w)} today.`, t.easy ? 'Last time was easy.' : `You did ${Math.min(...was)}${new Set(was).size > 1 ? ' or more' : ''} on every set.`, `<button type="button" class="btn sm" data-act="upUndo" data-i="${i}">Undo</button>`, 'up');
    if (t.k === 'range') return L('target', `${t.lo}–${t.hi} reps.`, `At ${t.hi} on every set the weight goes up.`);
    if (t.k === 'up') return ex.assist ? L('trending-up', `${w(t.w)} of help today.`, 'Less than last time.') : L('target', `${t.lo}–${t.hi} reps.`, `At ${t.to || t.hi} on every set the weight goes up.`);
    if (t.k === 'first') return t.w ? L('whistle', `Start with ${w(t.w)}.`, t.from === 'max' ? 'Worked out from your one-rep max. Too easy? Add a little.' : t.from && S.getEx(t.from) ? `Worked out from your ${low(short(S.getEx(t.from)))}. Too easy? Add a little.` : 'A careful first weight. Too easy? Add a little.') : ex.track === 'bw' ? L('whistle', `${t.lo}–${t.hi} reps.`, 'Stop when your form goes.') : L('whistle', `${t.lo}–${t.hi} reps.`, 'Pick a weight you could lift 2 more times.');
    if (t.k === 'back') return L('whistle', `${w(t.w)} today.`, `A little lighter after ${t.days} days off.`);
    if (t.k === 'new') return L('whistle', `${w(t.w)} today.`, `For ${t.lo}–${t.hi} reps, worked out from your ${w(t.top)} × ${Math.max(...was)}.`);
    if (t.k === 'down') return L('whistle', `${w(t.w)} today.`, `${w(t.top)} was a bit too heavy.`);
    if (t.k === 'keep') return L('target', `${w(t.top)} again.`, `Get to ${t.lo} on every set.`);
    if (t.k === 'ez') return L('leaf', 'Easier today.', 'The same weight, fewer sets.');
    if (t.k === 'hard') return L('trending-up', `${t.hi} on every set last time.`, 'Ready for a harder kind, or a little weight.');
    return ex.track === 'bw' && !t.top ? L('target', 'One more rep.', `Last time ${few}.`) : L('target', `${w(t.top)}, one more rep.`, t.big ? `Last time ${few}. The next weight is a big step: ${t.to} on every set first.` : `Last time ${few}. At ${t.to || t.hi} on every set it goes up.`);
  }
  /** What a finished workout means for next time, the most useful first: [{ ex, x }] */
  function nextOf(s) {
    if (!s || s.keep === false || !hired()) return []; const out = [], d = S.getDay(s.dayId), rank = { up: 0, hard: 1, down: 2, more: 3, keep: 4 };
    for (const it of s.items || []) { const ex = S.getEx(it.ex); if (!ex || it.skipped || ex.track === 'time') continue; const sets = (it.sets || []).filter(S.usual); if (!sets.length) continue; const pl = d && d.items.find(x => x.ex === it.ex), rr = P.own(it.ex) || (pl && pl.rr) || P.rangeOf(it.ex); if (!rr) continue; const x = P.next(ex, { sets, session: s }, rr, pl && pl.rr ? Math.max(1, +pl.sets || 3) : sets.length, { now: s.start + DAY }); if (x && x.k !== 'first') out.push({ ex, x, rr }); }
    return out.sort((a, b) => (rank[a.x.k] == null ? 5 : rank[a.x.k]) - (rank[b.x.k] == null ? 5 : rank[b.x.k]));
  }
  function after1(s) {
    const L = nextOf(s); if (!L.length) return ''; const up = L.find(a => a.x.k === 'up'), txt = a => (a.x.k === 'up' ? (a.ex.assist ? `${kg(a.ex, a.x.w)} of help` : kg(a.ex, a.x.w)) : a.x.k === 'hard' ? 'A harder kind' : a.x.k === 'down' || a.x.k === 'new' ? kg(a.ex, a.x.w) : a.x.w > 0 ? `${kg(a.ex, a.x.w)}, one more rep` : 'One more rep'), n = L.filter(a => a.x.k === 'up').length, show3 = L.slice(0, Math.max(3, Math.min(4, n)));
    return `<div class="card t7-next" id="t7next3"><div class="t7-say as">${face()}<span class="t7-st"><b>Your trainer</b><span>${esc(up ? say('done', { n: short(up.ex), w: kg(up.ex, up.x.w) }) : say('done0'))}</span></span></div><div class="t7-nl"><h3>Next time</h3>${show3.map(a => `<div class="t7-nr${a.x.k === 'up' || a.x.k === 'hard' ? ' up' : ''}">${ic(a.x.k === 'up' || a.x.k === 'hard' ? 'trending-up' : 'target', 20, 2.1)}<span class="grow">${esc(short(a.ex))}</span><b>${esc(txt(a))}</b></div>`).join('')}</div></div>`;
  }

  // "How did it feel?" on the same page: the trainer hears it, and what comes next changes at once
  const feel0 = ACT.feelSet;
  if (feel0) ACT.feelSet = el => { const id = el.dataset.id; feel0(el); const c = $('#t7next3'), s = c && D.sessions.find(x => x.id === id), h = s ? after1(s) : ''; if (h) c.outerHTML = h; };

  // =====================================================================================================
  // The trainer's own page
  // =====================================================================================================
  const dayWord = t => { const k = Math.round((day0(Date.now()) - day0(t)) / DAY); return k === 0 ? 'today' : k === 1 ? 'yesterday' : 'on ' + P.NAMES[new Date(t).getDay()]; };
  function weekList(w, wk) {
    const ws = A.weekStartOf(Date.now()), t = tr(), did = {}; D.sessions.filter(s => s.start >= ws).forEach(s => { if (!did[s.dayId]) did[s.dayId] = s; });
    // the days still to come this week, given to the workouts in their order
    const now = Date.now(), slots = []; for (let k = wk.state === 'done' ? 1 : 0; k < 7; k++) { const x = new Date(day0(now) + k * DAY + 12 * 3600000); if (x.getTime() >= ws + 7 * DAY) break; if (t.week.includes(x.getDay()) || (k === 0 && wk.behind)) slots.push(k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : P.NAMES[x.getDay()]); }
    const order = w.days.slice(w.idx).concat(w.days.slice(0, w.idx)), when = {}; let j = 0; order.forEach(d => { if (!did[d.id]) when[d.id] = slots[j++] || 'Next week'; });
    return `<div class="card t7-week"><h2>This week</h2>${w.days.map(d => { const s = did[d.id], nx = String(d.id) === String(w.dayId) && !s; return `<button type="button" class="t7-wr${s ? ' ok' : nx ? ' nx' : ''}" data-act="${s ? 'openSession' : 'openDay'}" data-id="${esc(s ? s.id : d.id)}"><span class="t7-dot" aria-hidden="true">${s ? ic('check', 16, 3) : ''}</span><span class="grow"><b>${esc(d.name)}</b><span>${s ? `Done ${dayWord(s.start)}` : esc(when[d.id])}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`; }).join('')}</div>`;
  }
  function gains() {
    const w = P.where(), from = w ? Math.min(w.pg.start, Date.now() - 28 * DAY) : Date.now() - 56 * DAY, ids = [...new Set((w ? w.days : D.days).flatMap(d => d.items.map(i => i.ex)))], L = ids.map(id => ({ ex: S.getEx(id), g: P.gain(id, from) })).filter(x => x.ex && x.ex.track === 'weight' && x.g > 0).sort((a, b) => b.g - a.g).slice(0, 4);
    if (!L.length) return ''; return `<div class="card t7-gain"><h2>Going up</h2>${L.map(({ ex, g }) => { const t = Math.max(0, ...((S.lastFor(ex.id) || { sets: [] }).sets.filter(S.work).map(x => +x.w || 0))); return `<button type="button" class="t7-gr" data-act="openEx" data-id="${esc(ex.id)}"><span class="grow">${esc(short(ex))}</span><b>${esc(kg(ex, t))}</b><i>+${A.fmtW(g)}</i></button>`; }).join('')}</div>`;
  }
  function tip() {
    const a = P.advice(); if (!a) return ''; const B = (act, t, main, data) => `<button type="button" class="btn${main ? ' primary' : ''} grow" data-act="${act}"${data || ''}>${t}</button>`, no = (k, t) => B('trNo', t || 'Not now', 0, ` data-k="${k}"`); let h = '', t = '', b = '';
    if (a.k === 'fresh') { h = 'Time for a fresh plan'; t = `Your ${P.WEEKS}-week plan is done. I keep the lifts that go up and change the ones that stopped.`; b = no('fresh', 'Keep this one') + B('trFresh', 'Make it', 1); }
    else if (a.k === 'days') { h = `${a.to} days may suit you better`; t = `You planned ${a.from} workouts a week and did about ${a.to}. A ${a.to}-day plan still trains everything.`; b = no('days', `Keep ${a.from}`) + B('trFewer', `Plan ${a.to} days`, 1, ` data-n="${a.to}"`); }
    else if (a.k === 'time') { h = 'Your workouts run long'; t = `You wanted ${a.from} minutes and they take about ${a.to}. I can cut them to fit.`; b = B('trTimeOk', `${a.to} is fine`, 0, ` data-v="${a.to}"`) + B('trCut', `Fit ${a.from} min`, 1); }
    else if (a.k === 'easy') { h = `${a.n} hard weeks in a row`; t = 'An easier week now, with half the sets, often brings your numbers back up.'; b = no('easy') + B('easyOn', 'Easier week', 1); }
    else if (a.k === 'stuck') { const ex = S.getEx(a.id), o = P.others(a.id, Object.assign({ place: 'gym', goal: 'muscle', lvl: 1 }, tr()), daysWith(a.id).flatMap(d => d.items.map(i => i.ex)))[0]; if (!ex) return ''; h = `${short(ex)} is stuck`; t = `It hasn’t gone up in 4 weeks. ${o ? `Swap it for ${low(short(S.getEx(o)))} for a while?` : 'A lighter week, then one more set, often gets it moving.'}`; b = no('stuck-' + a.id) + (o ? B('trStuck', 'Swap it', 1, ` data-id="${esc(a.id)}" data-o="${esc(o)}"`) : B('platStart', '3-week plan', 1, ` data-id="${esc(a.id)}"`)); }
    else if (a.k === 'low') { h = `More for your ${a.g.toLowerCase()}`; t = `Your days give ${are(a.g) === 'are' ? 'them' : 'it'} about ${plural(a.n, 'set')} a week. 10 or more work better.`; b = no('low') + B('trAdd', 'Add an exercise', 1, ` data-g="${esc(a.g)}"`); }
    return `<div class="card t7-tip" id="t7tip"><h2>${ic('lightbulb', 20, 2)}${esc(h)}</h2><p>${esc(t)}</p><div class="row" style="gap:8px">${b}</div></div>`;
  }
  const fold = { me: 0, more: 0 };
  document.addEventListener('toggle', e => { const el = e.target; if (el && el.id === 't7me') fold.me = el.open ? 1 : 0; else if (el && el.id === 't7more') fold.more = el.open ? 1 : 0; }, true);
  const daysWith = id => { const w = P.where(); return (w ? w.days : D.days).filter(d => d.items.some(i => i.ex === id)); };
  VIEWS.trainer = {
    html() {
      if (!hired()) return VIEWS.hire.html();
      const t = tr(), w = P.where(), wk = P.week(), x = today(), own = !w, set = (s, i, k, v) => row('trChange', i, k, esc(v), { data: ` data-s="${s}"` }), days = listOf(ord(t.week).map(d => (WD.find(y => y[0] === d) || [])[1]));
      const care = (t.care || []).map(c => (CARE.find(y => y[0] === c) || [])[1].toLowerCase()), foc = (FOC.find(y => y[0] === (t.focus || '')) || [])[1];
      return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Your trainer</h1><div class="sub">${w ? `Week ${w.week}${w.week <= P.WEEKS ? ` of ${P.WEEKS}` : ''} of your plan` : 'Working with your own days'}</div></div></div>
        <div class="card t7-talk"><div class="t7-say as">${face()}<span class="t7-st"><span>${esc(x ? x.line : '')}</span></span></div></div>${tip()}${w ? weekList(w, wk) + `<div class="t7-end">${link('trWhole', 'See the whole plan')}</div>` : ''}${gains()}
        <details class="card n-rowsbox t7-me" id="t7me"${fold.me ? ' open' : ''}><summary><span class="n-rowic" aria-hidden="true">${ic('sliders-horizontal', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">What I go by</span><span class="n-rows">${esc([nameOf(GOAL, t.goal), plural(t.week.length, 'day') + ' a week', t.mins === 75 ? '75+ min' : t.mins + ' min', own ? '' : low(nameOf(PLACE, t.place))].filter(Boolean).join(', '))}</span></span><span class="t7-ar" aria-hidden="true">${ic('chevD', 20, 2)}</span></summary>${set('goal', 'flag', 'Goal', nameOf(GOAL, t.goal))}${set('lvl', 'award', 'Experience', (LVL.find(y => +y[0] === +t.lvl) || [])[3])}${set('when', 'calendar', 'Days and time', `${days}, ${t.mins === 75 ? '75 min or more' : t.mins + ' min'}`)}${own ? '' : set('where', 'map-pin', 'Place', nameOf(PLACE, t.place) + (t.place === 'home' && (t.kit || []).length ? `: ${listOf(t.kit.map(k2 => (KIT.find(y => y[0] === k2) || [])[1].toLowerCase()))}` : ''))}${own ? '' : set('more', 'heart', 'Extra work and care', [foc === 'Everything' ? 'Everything evenly' : `More ${foc.toLowerCase()}`, care.length ? `easy on ${listOf(care)}` : ''].filter(Boolean).join(', '))}${set('voice', 'mic', 'How I talk', (VOICE.find(y => y[0] === t.voice) || VOICE[0])[2])}</details>
        <details class="card n-rowsbox t7-me" id="t7more"${fold.more ? ' open' : ''}><summary><span class="n-rowic" aria-hidden="true">${ic('wand', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">More I can do</span><span class="n-rows">One workout, programs, warm-up sets</span></span><span class="t7-ar" aria-hidden="true">${ic('chevD', 20, 2)}</span></summary>${row('openBuilder', 'wand', 'Build me one workout', 'For the muscles and the time you pick')}${row('openPrograms', 'list', 'Ready-made programs', 'Push pull legs, upper lower, 5 × 5 and more')}${t.place === 'gym' ? row('openGym', 'dumbbell', 'What my gym has', 'I leave out what it doesn’t') : ''}<label class="row n-row t7-sw1"><span class="n-rowic">${ic('flame', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">Warm-up sets</span><span class="n-rows">Light sets before the first big lifts</span></span><input type="checkbox" data-bind="optWarmups" ${st().warmups !== false ? 'checked' : ''}></label></details>
        <div class="t7-end">${own ? link('trPlanMe', 'Make me a plan') : link('trNew', 'Make a new plan')}${link('trBye', 'Let my trainer go')}</div>${window.srcLine('plan')}`;
    }
  };
  ACT.trWhole = () => { draft = null; A.go('trPlan'); };
  ACT.trChange = el => { delete M.trQ; const q = Q(); q.mode = (tr() || {}).mode || 'plan'; keep(); A.go('trSetup', { s: el.dataset.s, one: 1 }); };
  ACT.trPlanMe = () => { delete M.trQ; const q = Q(); q.mode = 'plan'; keep(); A.go('trSetup', { s: q.place ? 'goal' : 'goal' }); };
  ACT.trNo = el => { (M.trNo || (M.trNo = {}))[el.dataset.k] = Date.now() + (el.dataset.k === 'fresh' ? 21 : 14) * DAY; keep(); A.rerender(); };
  const planFor = (t, o) => { setPlace(t); draft = { t, days: P.make(t, o).days, change: 1 }; A.go('trPlan', { n: 1 }); };
  ACT.trFresh = () => { const w = P.where(), k = P.known(), all = w ? [...new Set(w.days.flatMap(d => d.items.map(i => i.ex)))] : []; planFor(Object.assign({}, tr()), { avoid: all.filter(id => k.stuck.has(id) || (!k.up[id] && (k.n[id] || 0) >= 3)) }); };
  ACT.trFewer = el => { const n = +el.dataset.n, t = Object.assign({}, tr()), c = {}; D.sessions.filter(s => s.start > Date.now() - 42 * DAY).forEach(s => { const x = new Date(s.start).getDay(); c[x] = (c[x] || 0) + 1; }); t.week = ord(t.week.slice().sort((a, b) => (c[b] || 0) - (c[a] || 0)).slice(0, n)); planFor(t); };
  ACT.trTimeOk = el => { const t = tr(), v = +el.dataset.v; t.mins = v < 53 ? 45 : v < 68 ? 60 : 75; (M.trNo || (M.trNo = {})).time = Date.now() + 21 * DAY; keep(); S.save(true); A.rerender(); toast('Good, I’ll plan for that'); };
  ACT.trCut = () => { const w = P.where(), t = tr(); if (!w) return; let n = 0; w.days.forEach(d => { if (d.items.length > 3) { d.items.pop(); n++; } else d.items.forEach(it => { if (+it.sets > 2) { it.sets = +it.sets - 1; it.planAt = Date.now(); n++; } }); d.mins = P.minsOf(d.items, t); }); (M.trNo || (M.trNo = {})).time = Date.now() + 21 * DAY; keep(); S.save(true); A.rerender(); toast(n ? 'One exercise less in every workout' : 'Already short'); };
  ACT.trStuck = el => { const { id, o } = el.dataset, L = daysWith(id), was = L.map(d => { const i = d.items.findIndex(x => x.ex === id); return [d, i, Object.assign({}, d.items[i])]; }); if (!S.getEx(o)) return; was.forEach(([d, i]) => { d.items[i] = Object.assign({}, d.items[i], { ex: o, planAt: Date.now() }); }); S.save(true); A.rerender(); const m = `${short(S.getEx(o))} from now on`; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(m, () => { was.forEach(([d, i, it]) => { d.items[i] = it; }); S.save(true); A.rerender(); }); else toast(m); };
  const HELP = { Chest: 'HP', Back: 'HR', Shoulders: 'SD', Quads: 'SQ', Hamstrings: 'HI' };
  ACT.trAdd = el => { const g = el.dataset.g, p = HELP[g], L = D.days.filter(d => d.items.length); if (!p || !L.length) return; const d = L.slice().sort((a, b) => setsFor(b.items, g) - setsFor(a.items, g) || a.items.length - b.items.length)[0], t = Object.assign({ place: 'gym', goal: 'muscle', lvl: 1, kit: [], care: [] }, tr()), id = P.others('', t, d.items.map(i => i.ex), p)[0]; if (!id) { toast('Nothing fits here'); return; } const it = { ex: id, sets: 3, reps: 10, planAt: Date.now() }; d.items.push(it); S.save(true); A.rerender(); const m = `${short(S.getEx(id))} added to ${d.name}`; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(m, () => { const i = d.items.indexOf(it); if (i >= 0) d.items.splice(i, 1); S.save(true); A.rerender(); }); else toast(m); };
  ACT.trBye = () => { const w = P.where(); A.openSheet(`<h2>Let your trainer go?</h2><p class="muted">Your workouts and records stay. You can hire it again any time in Settings, under Trainer mode.</p>${w ? `<button type="button" class="btn block mt16" data-act="trByeGo" data-v="keep">Yes, and keep the plan’s days</button><button type="button" class="btn block mt8" data-act="trByeGo" data-v="drop">Yes, and remove the plan’s days</button>` : '<button type="button" class="btn block mt16" data-act="trByeGo" data-v="keep">Yes</button>'}<button type="button" class="btn primary block mt8" data-act="closeSheet">Keep my trainer</button>`); };
  ACT.trByeGo = el => { const w = P.where(); if (w && el.dataset.v === 'drop') w.days.forEach(d => S.deleteDay(d.id)); else if (w) w.days.forEach(d => { delete d.prog; }); if (st().program && st().program.id === 'me') delete st().program; if ((tr() || {}).sched) st().schedule = true; st().trainer = false; S.save(true); A.closeSheet(); A.reset('days'); toast('Your trainer is off. Settings has it when you want it back.'); };

  // =====================================================================================================
  // Where it is offered: the first start, Today, Workouts, Settings
  // =====================================================================================================
  let after = null;
  /** The first start, after "What will you use GymDay for?": true when the question is shown; then() goes on with the tour. */
  function askFirst(then) {
    if (st().trAsk || P.on() || !gymOn() || D.sessions.length) return false; after = then || null;
    A.openSheet(`<div class="tour t7-first">${face('big')}<h2>Do you want a trainer?</h2><p class="muted">It’s free and part of GymDay. You always know what to do next.</p>${whatRows(3)}</div><div class="row mt16" style="gap:8px"><button type="button" class="btn grow" data-act="trNoFirst">No, thanks</button><button type="button" class="btn primary grow" data-act="trYesFirst">Hire a trainer</button></div>`);
    return true;
  }
  ACT.trYesFirst = () => { A.closeSheet(); ACT.trBegin(); };
  ACT.trNoFirst = () => { st().trAsk = 'no'; S.save(true); A.openSheet(`<div class="tour t7-first">${face('big')}<h2>No problem</h2><p class="muted">You make your own days, and GymDay remembers your weights. If you want a trainer later, it’s in Settings, under <b>Trainer mode</b>.</p></div><button type="button" class="btn primary block mt16" data-act="trOkFirst">OK</button>`); };
  ACT.trOkFirst = () => { const go = after; after = null; A.closeSheet(); if (go) go(); };

  // someone who already uses GymDay: one card on Today, until it is opened or closed
  function offer() {
    if (!gymOn() || D.active) return ''; if (M.trQ && !hired() && !P.on()) return `<div class="card t7-offer" id="trOffer">${face()}<div class="grow"><b>Finish hiring your trainer</b><span>Your answers are still here.</span></div><button type="button" class="btn sm primary" data-act="trBegin">Go on</button></div>`;
    if (P.on() || st().trAsk || M.trOffer || !(D.sessions.length || D.days.length)) return '';
    return `<div class="card t7-offer" id="trOffer">${face()}<div class="grow"><b>Hire a trainer</b><span>Free. It plans your week and picks your weights${D.sessions.length >= 5 ? `, from the ${D.sessions.length} workouts you’ve logged` : ''}.</span></div><button type="button" class="n-ib t7-x" data-act="trOfferNo" aria-label="Not now">${ic('close', 20, 2.2)}</button><button type="button" class="btn sm primary t7-go" data-act="trOpen">Show me</button></div>`;
  }
  ACT.trOfferNo = () => { M.trOffer = 1; keep(); A.rerender(); toast('It’s on Workouts and in Settings when you want it'); };
  // on Workouts: always there
  function wkCard() {
    if (!gymOn()) return ''; const w = P.where(), wk = P.week();
    if (hired()) return `<button type="button" class="card t7-wk" data-act="trOpen">${face()}<span class="grow"><b>Your trainer</b><span>${w ? `Week ${w.week}${w.week <= P.WEEKS ? ` of ${P.WEEKS}` : ''} · ${wk.of || wk.n ? `${Math.min(wk.n, wk.of || wk.n)} of ${plural(wk.of || wk.n, 'workout')} done` : wk.next ? `starts ${wk.next.name}` : 'starts next week'}` : 'Working with your own days'}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
    return `<button type="button" class="card t7-wk new" data-act="trOpen">${face()}<span class="grow"><b>Hire a trainer</b><span>Free. It plans your week and picks your weights.</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
  }
  // in Settings, on the first page: the row the first start points to
  const set0 = VIEWS.settings.html;
  VIEWS.settings.html = function (p) {
    const h = set0.call(this, p); if (!gymOn()) return h; const T = window.SetKit, r = `<div class="list-item set-nav t7-set" data-act="trOpen" role="button" tabindex="0" id="setTrainer">${T && T.tile ? `<span class="set-ic t7-setic">${ic('whistle', 20, 2)}</span>` : ''}<div class="grow"><div class="set-t">Trainer mode</div><div class="xs dim">${hired() ? 'Your trainer: your plan, your answers, how it talks' : 'Hire a trainer. It plans your week and picks your weights'}</div></div>${T && T.val ? T.val(P.on() ? 'On' : 'Off') : ''}<span class="chev">›</span></div>`;
    return h.replace(/(<div class="card set-card"><h3>Workouts<\/h3>)/, `$1${r}`);
  };

  window.Trainer171 = { hired, today, hero, built, line, planText, after: after1, nextOf, askFirst, offer, wkCard, say, LINES, VOICE, short, kg, draft: () => draft, steps, face, clean };
})();
