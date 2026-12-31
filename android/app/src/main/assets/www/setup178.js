/* GymDay 1.78 · the first questions, all in one place.
   · Someone new (an account just made, or "Use this phone only"): short pages with a tap or two each. What GymDay is used for and the figure; kilograms or
     pounds, cm or feet, height and weight; the days they train and who makes the workouts; where they train; what they want from it; how active the day is; the
     goal, what they eat and how much oil; reminders and the watch. Only workouts: 6 pages, only food: 5. Each says why it is asked, each can be skipped. Then "You're set": the week and the
     numbers of a day; going on from there keeps the days. Closed half way, GymDay opens at the same page with what was typed still in it.
   · Skipped something: one card on Today, "Finish setting up", in place of the other suggestions, until it is done or closed twice.
   · Someone who used GymDay before 1.78: one page, once, "Check your details", with all that is known filled in; the birth month is asked there.
   · The same page is always in Settings: Your details.
   Nothing is kept twice: every answer goes where the Food tab's own setup, About me and Settings keep it (settings.me, kcAct, kcPlan, diet, weekGoal, use, figure,
   the body weight in the log, the trainer's plan or the ready-made days). How far it got is Store.meta.setup = { t, at (the open page), done: {}, skip: {}, end, no,
   d (typed, not yet saved), w (the answers about workouts), made (what the days were made from) }, on this phone
   only, as is the birth month (Store.meta.born, calories.js). window.__setup178 = false, before the page loads: the short tour of before. Styles: setup178.css. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || !A.flH || window.__setup178 === false || window.__calm === false) return;
  const { VIEWS, ACT, esc, num } = A, D = S.data, M = S.meta, ic = N.ic, DAY = 864e5, $ = s => document.querySelector(s), st = () => D.settings, C = () => window.Calories, toast = m => window.toast(m);
  const foodOn = () => !window.Use || window.Use.food(), gymOn = () => !window.Use || window.Use.gym(), me = () => st().me || {}, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const keep = () => S.saveMeta(), signed = () => !!(window.Cloud && window.Cloud.signedIn && window.Cloud.signedIn()), young = () => { const a = C() && C().ageNow ? C().ageNow() : 0; return a > 0 && a < 18; };
  const STEPS = ['use', 'body', 'when', 'where', 'train', 'act', 'food', 'more'], WHAT = { use: 'what you use GymDay for', body: 'your height and weight', when: 'the days you train', where: 'where you train', train: 'what you want from your workouts', act: 'how active your day is', food: 'your goal and what you eat', more: 'reminders and your watch' };
  const Q = () => M.setup || (M.setup = { t: Date.now(), at: '', done: {}, skip: {}, end: 0, no: 0 }), W = () => { const q = Q(); return q.w || (q.w = { week: [], how: '', place: '', kit: [], mins: 45, goal: '', lvl: '', care: [] }); };
  // who makes the workouts: the trainer (its questions are the two pages after it), the ready-made days, or the person
  const H = () => window.Hire178, planned = () => { const h = M.setup && M.setup.w ? M.setup.w.how : ''; return !!H() && (h === 'plan' || !h); };
  const list = () => STEPS.filter(s => (s === 'when' ? gymOn() : s === 'where' || s === 'train' ? gymOn() && planned() : s === 'act' || s === 'food' ? foodOn() : true)), left = () => (M.setup ? list().filter(s => !(M.setup.done || {})[s]) : []);

  // ---------------------------------------------------------------- the pieces both pages are made of
  // what is typed and not saved yet stays while the page is drawn again: { id: text }. In the first questions also when GymDay is closed (Store.meta.setup.d)
  let box = {}; const typed = () => (A.top().name === 'setup' ? Q().d || (Q().d = {}) : box), untyped = () => { if (A.top().name === 'setup') Q().d = {}; else box = {}; }, IDS = ['stH', 'stHF', 'stHI', 'stW', 'stBM', 'stBY'];
  const kgNow = () => (C() && C().weightU ? C().weightU(Date.now()) : null), blank = () => !(D.body || []).length && !D.sessions.length;
  const card = (k, v, icon, t, s, on) => `<button type="button" class="card t7-opt${on ? ' on' : ''}" role="radio" aria-checked="${!!on}" data-act="stPick" data-k="${k}" data-v="${esc(v)}"><span class="n-rowic" aria-hidden="true">${ic(icon, 24, 1.9)}</span><span class="t7-ot"><b>${t}</b><span>${s}</span></span><span class="t7-ck" aria-hidden="true">${ic('check', 18, 3)}</span></button>`;
  const chips = (k, opts, cur, label) => `<div class="chipwrap t7-wrap" role="group" aria-label="${esc(label)}" id="st_${k}">${opts.map(([v, t, sub]) => `<button type="button" class="chip${String(cur) === String(v) ? ' on' : ''}" data-act="stPick" data-k="${k}" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}">${t}${sub ? `<span class="sub">${sub}</span>` : ''}</button>`).join('')}</div>`;
  const units = (k, opts, cur) => `<span class="st8-u${wide() ? ' wide' : ''}" role="group" aria-label="${k === 'hu' ? 'Height in' : 'Weight in'}">${opts.map(([v, t]) => `<button type="button" class="${cur === v ? 'on' : ''}" data-act="stUnit" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</span>`;
  const wide = () => A.top().name === 'setup';          // (in the first questions kilograms or pounds is a question of its own, over the box)
  const lab = (t, side) => `<div class="t7-lab st8-lab${side && wide() ? ' up' : ''}"><span>${t}</span>${side || ''}</div>`;
  const heightBox = () => lab(wide() ? 'Height in' : 'Height', units('hu', wide() ? [['cm', 'Centimetres'], ['ft', 'Feet and inches']] : [['cm', 'cm'], ['ft', 'ft in']], A.inFt() ? 'ft' : 'cm')) + A.flH('stH', typed().cm || me().h || 0, { label: wide() ? 'My height' : 'Centimetres', attrs: 'aria-label="Height in centimetres"' });
  const weightBox = () => { const w = kgNow(); return lab(wide() && blank() ? 'Weight in' : 'Weight', blank() ? units('wu', wide() ? [['kg', 'Kilograms'], ['lb', 'Pounds']] : [['kg', 'kg'], ['lb', 'lb']], A.unit()) : '') + A.fl({ id: 'stW', label: wide() ? 'My weight' : A.unit() === 'lb' ? 'Pounds' : 'Kilograms', kind: 'num', value: w ? A.fmtW(Math.round(w * 10) / 10) : '', suffix: A.unit(), attrs: `aria-label="Weight in ${A.unit()}"` }); };
  const MN = A.MONTHS_LONG, bornText = b => `${MN[b.m]} ${b.y}`;
  const bornBox = b => lab('Born') + `<div class="fl-born" id="stB">${sel('stBM', 'Month', MN.map((n, i) => [i, n]), b ? b.m : '')}${sel('stBY', 'Year', Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - i).map(y => [y, y]), b ? b.y : '')}</div>`;
  const sel = (id, label, opts, cur) => A.fl({ id, label, kind: 'select', options: `<option value="">Pick</option>${opts.map(([v, t]) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${t}</option>`).join('')}` });
  const SEX = [['m', 'Male'], ['f', 'Female'], ['', 'Rather not say']], sexNow = () => (me().sex === 'm' || me().sex === 'f' ? me().sex : M.setup && M.setup.sx ? '' : null);
  const ACTI = ['book', 'walk', 'bolt', 'flame'], actNow = () => (st().kcAct ? String((C() && C().ACTS || []).reduce((r, a) => (a[0] === String(st().kcAct) ? a[0] : r), '1.2')) : '');
  const goals = () => (window.Food && window.Food.GOALS) || [['lose', 'Lose a little'], ['keep', 'Keep my weight'], ['gain', 'Gain muscle']], goalNow = () => (st().kcPlan ? (window.Food && window.Food.goalOf ? window.Food.goalOf(st().kcPlan) : st().kcPlan.goal || 'keep') : ''), lessOk = () => !young() || !!(window.Food && window.Food.mayLose && window.__grow9 !== false && window.Food.mayLose());
  const GOALT = { lose: ['leaf', 'A little under what you use, never below a safe minimum.'], keep: ['scale', 'What a usual day of yours uses.'], gain: ['dumbbell', 'A little more than you use, for slow, lean gains.'], bulk: ['trending-up', 'More than you use, to put on weight steadily.'] };
  // still growing: eating less is offered only when the weight is above the healthy range for the age (1.79, 39: food.js, mayLose)
  const goalList = () => goals().filter(g => g[0] !== 'lose' || lessOk() || goalNow() === 'lose').map(g => (g[0] === 'keep' && young() ? ['keep', 'Eat what my body needs'] : g));
  const DIETS = () => (window.Review && window.Review.DIETS) || [['veg', 'Vegetarian'], ['egg', 'Vegetarian + eggs'], ['nonveg', 'Non-veg']], OILS = [['less', 'A little'], ['usual', 'Usual'], ['more', 'A lot']];
  // the workouts
  const HOW = () => (H() ? [['plan', 'whistle', 'Plan them for me', 'Free. The exercises and weights for each of your days.']] : []).concat([['ready', 'list', '5 ready-made days', 'Push, pull, legs, shoulders and arms, for a usual gym.'], ['own', 'plus', 'I make my own', 'Pick your exercises, now or later.']]);
  const many = (k, opts, cur, label, cls) => `<div class="${cls || 'chipwrap t7-wrap'}" role="group" aria-label="${esc(label)}" id="st_${k}">${opts.map(([v, t]) => `<button type="button" class="chip${cur.includes(v) ? ' on' : ''}" data-act="stMany" data-k="${k}" data-v="${esc(v)}" aria-pressed="${cur.includes(v)}">${t}</button>`).join('')}</div>`;
  const WDS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']], byDay = a => a.slice().sort((x, y) => (x || 7) - (y || 7)), whenOk = () => { const w = W(), n = w.week.length; return n > 0 && !!w.how && (w.how !== 'plan' || (n >= 2 && n <= 6)); };
  const whenText = () => { const w = W(), n = w.week.length; return !n ? 'Tap the days you usually train.' : w.how === 'plan' && n < 2 ? 'For a plan, pick at least 2 days.' : w.how === 'plan' && n > 6 ? 'For a plan, keep at least one day to rest.' : `<b>${n === 7 ? 'Every day.' : `${plural(n, 'day')} a week.`}</b> Any other day is fine too.`; };
  // the phone's own newest weight (an iPhone's height too): it fills the boxes, and is kept only with Next
  const canFill = () => !!(window.Health && window.Health.canBody && window.Health.canBody()), both = () => { const n = window.Health && window.Health.native && window.Health.native(); return !!(n && n.hcBody); };
  const fillBtn = () => (canFill() ? `<button type="button" class="btn block st8-fill" data-act="stFill">${ic('heart', 20, 2)}<span>${both() ? 'Fill in from Health Connect' : 'Fill in my weight from Health Connect'}</span></button>` : '');
  // reminders and the watch: they change at once
  const phone = () => S.isAndroid || !!window.__native, R = () => (phone() ? window.Remind173 : null), Nt = () => window.Native,          // (the website has no reminders)
    remOn = () => !!(R() && Nt() && !R().off() && (Nt().on.meal() || Nt().on.wrap())), at = m => A.clockOf(Math.floor(m / 60), m % 60, 12);
  const remRow = () => (R() && Nt() ? `<div class="card set-page st8-sw"><div class="row"><span class="n-rowic" aria-hidden="true">${ic('bell', 22, 1.9)}</span><div class="grow">Remind me on days I forget<div class="xs dim">At ${esc(at(Nt().at.meal()))} and ${esc(at(Nt().at.wrap()))}, only when nothing is logged</div></div><input type="checkbox" data-bind="stRem"${remOn() ? ' checked' : ''} aria-label="Remind me on days I forget"></div></div>` : '');
  const watchNow = () => (window.Watch && window.Watch.answered() ? (window.Watch.on() ? '1' : '0') : ''), autoOk = () => !!(window.HealthAuto && window.HealthAuto.can && window.HealthAuto.can());
  const inRow = (bind, on, icon, t, sub) => `<div class="card set-page st8-sw mt12"><div class="row"><span class="n-rowic" aria-hidden="true">${ic(icon, 22, 1.9)}</span><div class="grow">${t}<div class="xs dim">${sub}</div></div><input type="checkbox" data-bind="${bind}"${on ? ' checked' : ''} aria-label="${t}"></div></div>`, B8 = () => (window.Bring178 && window.Bring178.can() ? window.Bring178 : null);
  const watchBox = () => (window.Watch ? lab('Do you wear a smartwatch or band?') + chips('watch', [['0', 'No'], ['1', 'Yes']], watchNow(), 'Do you wear a smartwatch or band?') + (watchNow() === '1' && autoOk() ? '' : `<p class="t7-hint">${watchNow() === '0' ? 'Everything that needs a watch stays out of your way.' : 'GymDay can bring in your sleep, heart rate and steps from it.'}</p>`) : '')
    + (B8() && watchNow() ? inRow('optBring', B8().on(), 'heart-pulse', 'Bring in my workouts', `Runs, rides, yoga and more, from ${B8().where()}`) : '')          // (a phone's running app writes there too, so also without a watch)
    + (watchNow() === '1' && autoOk() ? inRow('optHcAuto', window.HealthAuto.on(), 'watch', 'Bring in sleep, heart rate and steps', 'By itself, from Health Connect') : '');

  // ---------------------------------------------------------------- the pages
  const PAGE = {
    use: () => ['What will you use GymDay for?', 'GymDay shows only what you pick. You can change it in Settings.', card('use', 'gym', 'dumbbell', 'Workouts', 'Your days, sets and records', used('gym')) + card('use', 'food', 'food', 'Food', 'Meals, calories and protein', used('food')) + card('use', 'both', 'spark', 'Both', 'Everything GymDay does', used('both')) + lab('Your body figure') + chips('sex', SEX, sexNow(), 'Your body figure') + '<p class="t7-hint">For the muscle pictures and for your calories.</p>', !!(window.Use && window.Use.answered())],
    body: () => ['Your height and weight', foodOn() ? 'Your calories and your first weights are worked out from these.' : 'Your first weights are worked out from these.', fillBtn() + heightBox() + weightBox() + '<p class="t7-hint">Your weights in a workout are in the same unit.</p>' + (M.born ? `<p class="t7-hint">${C().ageNow() > 0 ? `You’re ${C().ageNow()}. ` : ''}Born ${bornText(M.born)}. That stays on this phone.</p>` : bornBox(null) + '<p class="t7-hint">For your age. The month and year stay on this phone and are never sent.</p>'), true],
    when: () => ['Which days do you train?', 'So the right workout is on Today.', many('week', WDS, W().week, 'Which days do you train?', 't7-days') + `<p class="t7-hint" role="status">${whenText()}</p>` + lab('Your workouts') + HOW().map(([v, i, t, s]) => card('how', v, i, t, s, W().how === v)).join(''), whenOk()],
    where: () => { const w = W(), h = H(); return ['Where do you train?', 'Only exercises you can do there go into your plan.', h.PLACE.map(([v, i, t, s]) => card('place', v, i, t, s, w.place === v)).join('') + (w.place === 'home' || w.place === 'body' ? lab('What do you have?') + many('kit', h.KIT.filter(k => w.place === 'home' || k[0] === 'pb'), w.kit, 'What do you have?') : '') + lab('Time for one workout') + `<div class="t7-mins" role="group" aria-label="Time for one workout">${h.MINS.map(m => `<button type="button" class="chip${w.mins === m ? ' on' : ''}" data-act="stPick" data-k="mins" data-v="${m}" aria-pressed="${w.mins === m}">${m === 75 ? '75+ min' : m + ' min'}</button>`).join('')}</div>`, !!w.place]; },
    train: () => { const w = W(), h = H(); return ['What do you want from your workouts?', '', h.GOAL.map(([v, i, t, s]) => card('tgoal', v, i, t, s, w.goal === v)).join('') + lab('How long have you been training?') + chips('lvl', LVLS, w.lvl, 'How long have you been training?') + lab('Go easy on') + many('care', h.CARE, w.care, 'Go easy on') + '<p class="t7-hint">The exercises that load it most are left out. If something hurts, see a doctor first.</p>', !!w.goal && w.lvl !== '']; },
    act: () => ['How active is your day?', 'Leave your workouts out here: they are added on top.', C() ? C().ACTS.map((a, i) => card('act', a[0], ACTI[i], a[1], C().ACT_SUB[i][0].toUpperCase() + C().ACT_SUB[i].slice(1), actNow() === a[0])).join('') : '', !!actNow()],
    food: () => ['What do you want from your food?', 'Your numbers for each day follow this.', goalList().map(([v, t]) => card('goal', v, GOALT[v][0], t, GOALT[v][1], goalNow() === v)).join('') + lab('I eat') + chips('diet', DIETS(), st().diet || '', 'I eat') + lab('Oil in my food at home') + chips('oil', OILS, st().oil || 'usual', 'Oil in my food at home') + '<p class="t7-hint">If you are pregnant, ill or on medicine, ask a doctor or a dietitian first.</p>', !!goalNow() && !!st().diet],
    more: () => [R() ? 'Two last things' : 'One last thing', R() ? 'Both can be changed in Settings.' : 'You can change it in Settings.', remRow() + watchBox(), true],
  };
  const LVLS = [['0', 'Less than 6 months'], ['1', '6 months to 2 years'], ['2', 'Over 2 years']];          // (the trainer's own three)
  const used = v => !!(window.Use && window.Use.answered() && window.Use.mode() === v), week = () => (st().weekGoal == null ? 3 : +st().weekGoal || 0), weekBox = () => `<div class="t7-days st8-wk" role="group" aria-label="Workouts you want each week">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" class="chip${week() === n ? ' on' : ''}" data-act="stPick" data-k="week" data-v="${n}" aria-pressed="${week() === n}">${n}</button>`).join('')}</div>`;
  const name1 = () => { const p = M.profile, n = p && p.name ? String(p.name).trim().split(/\s+/)[0] : ''; return n ? ', ' + esc(n.slice(0, 20)) : ''; };

  // the week the answers make: the trainer's plan, or the ready-made days on the days picked. Looked at first, kept with make()
  let seen = { k: '', v: null };
  function week8() {
    const q = Q(), w = W(); if (!gymOn() || !q.done.when || !w.how || w.how === 'own' || (w.how === 'plan' && !H())) return null;
    const k = JSON.stringify([w.how, w.week, w.place, w.kit, w.mins, w.goal, w.lvl, w.care, me().sex || '', kgNow() || 0]); if (seen.k === k) return seen.v;
    if (w.how === 'plan') { const x = H().look({ goal: w.goal || 'muscle', lvl: w.lvl || '0', week: w.week, mins: w.mins, place: w.place || 'gym', kit: w.kit, care: w.care }); seen = { k, v: { plan: x, rows: x.rows } }; return seen.v; }
    // three days or more: each on its weekday. Fewer: all five in turn, so nothing is left out
    const days = A.readyDays(), n = w.week.length, at = n < 3 ? null : n < 6 ? [0, 1, 2, 3, 4].slice(0, n) : n === 6 ? [0, 1, 2, 0, 1, 2] : [0, 1, 2, 3, 0, 1, 2], row = (d, wd) => ({ wd, name: d.name, n: d.items.length });
    seen = { k, v: { days, at, rows: at ? w.week.map((d, i) => row(days[at[i]], WDS.find(x => x[0] === d)[1])) : days.map(d => row(d, '')) } }; return seen.v;
  }
  function make() {
    const q = Q(), w = W(), x = week8(); if (!x || q.made === seen.k || (q.made && x.plan && !st().tr)) return;          // (answered again later: the plan follows, unless the trainer has been let go)
    if (x.plan) H().hire(x.plan);
    else { if (!q.ids) q.ids = x.days.map(d => S.addDay(d.name, d.items).id); if (x.at) { st().week = {}; w.week.forEach((d, i) => { st().week[d] = q.ids[x.at[i]]; }); st().schedule = true; } S.save(true); if (Nt() && Nt().changed) Nt().changed(); }
    q.made = seen.k; keep();
  }

  // "You're set": the week, and what a day needs
  function endHtml() {
    const F = window.Food, q = Q(), tg = foodOn() && F && F.targets ? F.targets(new Date().setHours(0, 0, 0, 0)) : null, x = week8(), ask = gymOn() && !q.done.when && !D.days.length, own = gymOn() && !!q.done.when && W().how === 'own' && !D.days.length, miss = foodOn() && !tg && left().includes('body');
    const cell = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`, sub = x ? `Your week is ready${tg ? ', and so are your numbers' : ''}.` : tg ? 'This is what your body needs in a day.' : gymOn() ? (own ? `Your goal: ${plural(W().week.length, 'workout')} a week.` : 'Your workouts are ready to log.') : '';
    const wk = x ? `<h2 class="n-sec">Your week</h2><div class="card st8-week">${x.rows.map((r, i) => `<div class="st8-wr"><span class="st8-wd">${r.wd || i + 1}</span><span class="st8-wn"><b>${esc(r.name)}</b><span>${plural(r.n, 'exercise')}${r.mins ? ` · ${r.mins} min` : ''}</span></span></div>`).join('')}<p class="t7-hint">${x.plan ? 'Swap an exercise or change the plan any time in Your trainer.' : x.at ? 'Change them however you like on Workouts.' : 'They come round in this order. Change them however you like on Workouts.'}</p></div>` : '';
    const btn = (v, icon, t, first) => `<button type="button" class="btn${first ? ' primary' : ' ghost'} block" data-act="stGoTo" data-v="${v}">${icon ? ic(icon, 20, 2.4) : ''}<span>${t}</span></button>`, eat = !gymOn() && foodOn() && !D.food.length;
    return `<div class="top t7-top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button></div>
      <section class="t7-hire st8-end"><span class="t7-face big">${ic('check', 38, 2.6)}</span><h1>You’re set${name1()}</h1>${sub ? `<p>${sub}</p>` : ''}</section>${wk}
      ${tg ? `${x ? '<h2 class="n-sec">What you need in a day</h2>' : ''}<div class="card st8-num"><div class="st8-kc"><b>${n0(tg.kcal)}</b> kcal</div><div class="st8-mac">${cell(n0(tg.p) + ' g', 'Protein')}${cell(n0(tg.c) + ' g', 'Carbs')}${cell(n0(tg.f) + ' g', 'Fat')}${cell(n0(tg.fib) + ' g', 'Fibre')}</div>${window.srcLine ? window.srcLine('kcal', 'macro') : ''}</div>` : ''}
      ${miss ? `<button type="button" class="card t7-opt st8-miss" data-act="stStep" data-s="body"><span class="n-rowic" aria-hidden="true">${ic('scale', 24, 1.9)}</span><span class="t7-ot"><b>Your numbers for each day</b><span>Add your height and weight and GymDay works them out.</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>` : ''}
      ${ask ? `<h2 class="n-sec">Your first workout</h2>${go('trainer', 'whistle', 'Hire a trainer', 'Free. It plans your week and picks your weights.')}${go('ready', 'list', 'Start with 5 ready-made days', 'Push, pull, legs and more, for a usual gym.')}${go('own', 'plus', 'Make my own day', 'Pick the exercises you want.')}` : ''}
      <div class="t7-gap"></div><div class="bottom-bar">${own ? btn('own', 'plus', 'Make my first day', true) : eat ? btn('food', 'plus', 'Add your first food', true) : ''}${ask ? `<button type="button" class="btn block" data-act="stGoTo" data-v="today">Go to Today</button>` : btn('today', '', 'Go to Today', !own && !eat)}</div>`;
  }
  const go = (v, icon, t, s) => `<button type="button" class="card t7-opt" data-act="stGoTo" data-v="${v}"><span class="n-rowic" aria-hidden="true">${ic(icon, 24, 1.9)}</span><span class="t7-ot"><b>${t}</b><span>${s}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;

  VIEWS.setup = {
    noNav: true,
    html({ s }) {
      const q = Q(); if (q.at !== s) { q.at = s; keep(); } if (s === 'end') return endHtml();
      const L = list(), i = Math.max(0, L.indexOf(s)), [t, sub, body, ok] = (PAGE[s] || PAGE.use)();
      return `<div class="top t7-top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="t7-prog" role="img" aria-label="Question ${i + 1} of ${L.length}">${L.map((x, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><span class="st8-n" aria-hidden="true">${i + 1} of ${L.length}</span><button type="button" class="n-link st8-skip" data-act="stSkip" data-s="${s}">Skip</button></div>
        <h1 class="t7-q">${t}</h1><p class="t7-sub">${sub}</p><div class="t7-body st8-b" data-s="${s}">${body}</div>
        <div class="bottom-bar"><button type="button" class="btn primary block" id="stNext" data-act="stNext" data-s="${s}"${ok ? '' : ' disabled'}>Next</button></div>`;
    },
    mount() { putBack(); },
    leave() { if (M.setup) keep(); }
  };
  // what was typed goes back into its boxes; the height kept while the unit changed is in the box already
  function putBack() { const d = typed(); for (const id of IDS) { const e = $('#' + id); if (e && d[id] != null && d[id] !== '') e.value = d[id]; } }
  document.addEventListener('input', note); document.addEventListener('change', note);
  function note(e) { const t = e.target; if (!t || !IDS.includes(t.id) || !/^(setup|details)$/.test(A.top().name)) return; typed()[t.id] = t.value; delete typed().cm; if (t.id === 'stW') delete typed().src; keep(); }

  ACT.stPick = el => {
    const { k, v } = el.dataset; if (k === 'use') { if (window.Use) window.Use.set(v, true); }
    else if (k === 'sex') { st().me = Object.assign({ h: 0, age: 0 }, me(), { sex: v }); if (v) st().figure = v; if (M.setup) { M.setup.sx = 1; keep(); } S.save(true); }
    else if (/^(how|place|tgoal|lvl|mins)$/.test(k)) { const w = W(); w[k === 'tgoal' ? 'goal' : k] = k === 'mins' ? +v : v; if (v === 'home' && !w.kit.length) w.kit = ['db']; keep(); }
    else if (k === 'oil') { st().oil = v; S.save(true); }
    else if (k === 'act') { st().kcAct = v; S.save(true); }
    else if (k === 'week') { st().weekGoal = +v; S.save(true); }
    else if (k === 'goal') { const o = st().kcPlan || {}; st().kcPlan = o.auto === false ? Object.assign({}, o, { goal: v }) : Object.assign({}, o, { goal: v, auto: true }); if (st().kcPlan.auto) st().kcGoal = 0; S.save(true); }
    else if (k === 'diet') { st().diet = v; st().oil = st().oil || 'usual'; st().salt = st().salt || 'usual'; S.save(true); }
    else if (k === 'watch') { if (window.Watch) window.Watch.set(v === '1', true); }
    again('stPick', k, v);
  };
  // the page once more, where it was, with the button just tapped still in hand
  function again(act, k, v) { const y = window.scrollY; if (!/^(setup|details)$/.test(A.top().name)) return; A.rerender(); window.scrollTo(0, y); const b = document.querySelector(`[data-act="${act}"][data-k="${k}"][data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); }
  ACT.stMany = el => { const { k } = el.dataset, w = W(), v = k === 'week' ? +el.dataset.v : el.dataset.v; w[k] = w[k].includes(v) ? w[k].filter(x => x !== v) : w[k].concat(v); if (k === 'week') w.week = byDay(w.week); keep(); again('stMany', k, el.dataset.v); };
  ACT.stUnit = el => {
    const { k, v } = el.dataset, d = typed();
    if (k === 'hu') { if ((v === 'ft') === A.inFt()) return; const cm = A.readH('stH');          // (the boxes keep the height they were written from, so there and back changes nothing)
      if (v === 'ft') st().hu = 'ft'; else delete st().hu; for (const id of ['stH', 'stHF', 'stHI']) delete d[id]; if (cm > 0) d.cm = cm; else delete d.cm; }
    else { if (v === A.unit() || !blank()) return; const x = String(($('#stW') || {}).value || '').trim(), w = num(x), o = d.wo; st().unit = v; if (w > 0) { d.stW = o && o.now === x && o.u === v ? o.was : String(Math.round(w * (v === 'lb' ? 2.20462262 : 1 / 2.20462262) * 10) / 10); d.wo = { u: v === 'lb' ? 'kg' : 'lb', was: x, now: d.stW }; } }
    S.save(true); keep(); A.rerender(); const b = document.querySelector(`[data-act="stUnit"][data-k="${k}"][data-v="${v}"]`); if (b) b.focus({ preventScroll: true });
  };
  ACT.stFill = async el => {
    if (el.disabled) return; el.disabled = true; const sp = el.querySelector('span'), was = sp.textContent; sp.textContent = 'Asking Health Connect…'; let r = null; try { r = await window.Health.bodyNow(); } catch (e) { r = { err: true }; } el.disabled = false; sp.textContent = was;
    if (!/^(setup|details)$/.test(A.top().name)) return; if (!r || r.err) { toast('Health Connect did not answer. You can type it in'); return; } if (r.no) { toast('Not allowed. You can type it in'); return; } if (r.none) { toast('Nothing there yet. You can type it in'); return; }
    const d = typed(); if (r.kg > 0) { d.stW = String(Math.round(r.kg * (A.unit() === 'lb' ? 2.20462262 : 1) * 10) / 10); d.src = d.stW; } if (r.cm > 0) { for (const id of ['stH', 'stHF', 'stHI']) delete d[id]; d.cm = r.cm; } keep(); A.rerender(); toast('Filled in. Check it, then tap Next');
  };

  // ---------------------------------------------------------------- keeping what a page says
  // the typed boxes of a page: false (with the words under the boxes) when something is not right. all: every box must be filled in
  function takeBody(all) {
    const bad = [], h = $('#stH') ? A.readH('stH') : 0, w = num(($('#stW') || {}).value), lb = A.unit() === 'lb', kg = lb ? w / 2.20462262 : w, bm = ($('#stBM') || {}).value, by = ($('#stBY') || {}).value;
    if ((all || h) && !(h >= 90 && h <= 250)) bad.push(['stH', A.hSay()]);
    if ((all || w) && !(kg > 20 && kg < 400)) bad.push(['stW', w > 0 ? `That doesn’t look like a weight. Type it in ${A.unit()}.` : 'Type your weight.']);
    let b = null; if ($('#stBM') && (all || bm || by)) {
      if (!bm) bad.push(['stBM', 'Pick the month.']); if (!by) bad.push(['stBY', 'Pick the year.']);
      if (bm && by) { b = { y: +by, m: +bm }; const was = M.born; M.born = b; const a = C().bornAge(); M.born = was; if (a < 1) { bad.push(['stBY', 'Check the year.']); b = null; } else if (a < 13 && signed()) { bad.push(['stBY', 'GymDay accounts are for people 13 and older. Is the year right?']); b = null; } }
    }
    if (bad.length) { A.fieldErrs(bad); return false; }
    if (b && !(M.born && M.born.y === b.y && M.born.m === b.m)) M.born = b;
    if (h && h !== me().h) st().me = Object.assign({ h: 0, age: 0, sex: '' }, me(), { h }); const last = kgNow(), d = typed();
    if (w && (!last || Math.abs(A.fmtW(Math.round(last * 10) / 10) - w) > 0.05) && window.Insights && window.Insights.addWeight) window.Insights.addWeight(w, Date.now(), d.src && d.src === d.stW ? 'hc' : undefined);
    if (C().bornKeep) C().bornKeep(); untyped(); keep(); S.save(true); return true;
  }
  const SAVE = { body: () => takeBody(true), when: () => { if (!whenOk()) return false; st().weekGoal = W().week.length; S.save(true); return true; }, more: () => { asked(); return true; } };
  // the question about reminders that comes by itself later has been answered here: with a no it asks once more, days later
  function asked() { if (R() && R().off() && !(M.rem173 && M.rem173.n)) { M.rem173 = { n: 1, t: Date.now(), v: 'no' }; } M.notifAsked = true; keep(); }

  function step(s, how) {
    const q = Q(), L = list(), i = L.indexOf(s); if (how === 'done') { q.done[s] = 1; delete q.skip[s]; } else if (!q.done[s]) q.skip[s] = 1; keep();
    if ((A.top().params || {}).one) { A.back(); return; }          // asked for from "You're set": back there
    // the first time through: the next page, then "You're set". Later, from the card on Today: only what is still open
    const next = q.end ? L.slice(i + 1).find(x => !q.done[x]) : L[i + 1], open = left(); if (q.end && how === 'done' && /^(when|where|train)$/.test(s) && !open.some(x => /^(when|where|train)$/.test(x))) make();
    if (next) A.go('setup', { s: next }); else if (q.end) { q.at = ''; keep(); A.reset('days'); toast(left().length ? 'Saved' : 'All set up'); } else A.go('setup', { s: 'end' });
  }
  ACT.stNext = el => { const s = el.dataset.s; if (SAVE[s] && !SAVE[s]()) return; step(s, 'done'); };
  ACT.stSkip = el => { const s = el.dataset.s; if (s === 'more') asked(); if (s === 'body') untyped(); step(s, 'skip'); };
  ACT.stStep = el => A.go('setup', { s: el.dataset.s, one: 1 });
  function end() { const q = Q(); make(); q.end = Date.now(); q.at = ''; q.d = {}; M.trOffer = 1; keep(); }          // (the trainer has just been offered: not again on Today; it stays on Workouts and in Settings)
  ACT.stGoTo = el => {
    const v = el.dataset.v; end(); if (v === 'trainer') { A.reset('days'); ACT.trBegin(); return; } if (v === 'ready') { A.reset('days'); ACT.addStarters(); return; }
    if (v === 'own') { A.reset(A.daysRoot ? A.daysRoot() : 'workouts'); if (ACT.newDay) ACT.newDay({ dataset: {} }); return; } if (v === 'food') { A.reset('calories'); if (ACT.kcAdd) ACT.kcAdd({ dataset: {} }); return; } A.reset('days');
  };

  /** Someone new: the first page opens. False when there is nothing to ask (somebody with a log, or it has been asked). */
  function begin() { if (M.setup || S.hasData()) return false; const q = Q(); M.toured = true; M.useCard = 1; q.at = STEPS[0]; keep(); A.reset('days', 'setup', { s: STEPS[0] }); window.scrollTo(0, 0); return true; }

  // ---------------------------------------------------------------- on Today, while something is still open
  function todayCard() {
    const q = M.setup, L = q ? list() : [], o = left(); if (!q || !q.end && q.at || !o.length || (q.no || 0) >= 2 || (q.hide || 0) > Date.now() || D.active) return '';
    return `<section class="card st8" id="setupCard" aria-label="Finish setting up"><div class="st8-h"><h2>Finish setting up</h2><button type="button" class="n-ib" data-act="stNot" aria-label="Not now">✕</button></div><p>${L.length - o.length} of ${L.length} done. Next: ${WHAT[o[0]]}.</p><div class="t7-prog" aria-hidden="true">${L.map(s => `<i class="${q.done[s] ? 'on' : ''}"></i>`).join('')}</div><button type="button" class="btn sm primary" data-act="stOn">Go on</button></section>`;
  }
  ACT.stOn = () => { const q = Q(); q.end = q.end || Date.now(); keep(); const o = left(); if (o.length) A.go('setup', { s: o[0] }); };
  ACT.stNot = () => { const q = Q(); q.no = (q.no || 0) + 1; q.hide = Date.now() + 2 * DAY; q.end = q.end || Date.now(); keep(); A.rerender(); toast(q.no >= 2 ? 'All right. It’s in Settings, under Your details' : 'All right. GymDay asks once more in two days'); };

  // ---------------------------------------------------------------- everything on one page: Settings → Your details, and once after the update
  VIEWS.details = {
    noNav: true,
    html({ chk }) {
      const L = C() ? C().ACTS.map((a, i) => [a[0], a[1], C().ACT_SUB[i]]) : [], w = (D.body || []).filter(b => b && b.kg > 0).sort((a, b) => b.t - a.t)[0];
      return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${chk ? 'Check your details' : 'Your details'}</h1></div></div>
        <p class="t7-sub">${chk ? 'GymDay works out your numbers from these. Is everything still right?' : 'Your daily numbers and your first weights are worked out from these.'}</p>
        <div class="st8-d"><div class="card">${bornBox(M.born || null)}<p class="t7-hint">${M.born ? '' : C() && C().ageNow() > 0 ? `So far GymDay has your age as ${C().ageNow()}. With the month it stays right by itself. ` : 'For your age. '}The month and year stay on this phone and are never sent.</p>
          ${heightBox()}${weightBox()}${w ? `<p class="t7-hint">Last logged ${esc(A.fmtDate(w.t))}. A new number is added to your weights.</p>` : ''}${fillBtn()}${lab('Body')}${chips('sex', SEX, me().sex === 'm' || me().sex === 'f' ? me().sex : st().me && 'sex' in st().me ? '' : null, 'Body')}</div>
        <div class="card">${lab('Outside the gym I am')}<div class="st8-acts">${chips('act', L, actNow(), 'Outside the gym I am')}</div>${gymOn() ? lab('Workouts you want each week') + weekBox() : ''}</div>
        ${foodOn() ? `<div class="card">${lab('My goal')}${chips('goal', goalList(), goalNow(), 'My goal')}${lab('I eat')}${chips('diet', DIETS(), st().diet || '', 'I eat')}</div>` : ''}
        ${remRow()}${window.Watch ? `<div class="card">${watchBox()}</div>` : ''}</div>
        <div class="bottom-bar"><div class="row st8-two">${chk ? '<button type="button" class="btn" data-act="dtLater">Later</button>' : ''}<button type="button" class="btn primary grow" data-act="dtOk"${chk ? ' data-chk="1"' : ''}>${chk ? 'All correct' : 'Save'}</button></div></div>`;
    },
    mount() { putBack(); },
    leave({ chk }) { box = {}; if (chk && M.chk8 && !M.chk8.ok) { M.chk8.t = Date.now(); keep(); } }
  };
  const kcalNow = () => { const F = window.Food, t = F && F.targets && foodOn() ? F.targets(new Date().setHours(0, 0, 0, 0)) : null; return t ? t.kcal : 0; }; let k0 = 0;
  ACT.detailsOpen = () => { k0 = kcalNow(); A.go('details', {}); };
  ACT.dtOk = el => {
    if (!takeBody(false)) return; const chk = !!el.dataset.chk; if (chk) { M.chk8 = Object.assign({}, M.chk8, { ok: Date.now(), due: 0 }); asked(); } if (M.setup) { for (const s of ['body', 'act', 'food']) if (known(s)) M.setup.done[s] = 1; } keep();
    const k = kcalNow(); A.back(); toast(k && k !== k0 ? (k0 && window.__kc179 !== false ? `Saved. Your target: ${n0(k0)} → ${n0(k)} kcal a day` : `Saved. Your target is ${n0(k)} kcal a day`) : chk ? 'Thanks. All up to date' : 'Saved'); if (window.Kcal179) window.Kcal179.told();
  };
  ACT.dtLater = () => A.back();
  const known = s => (s === 'body' ? me().h > 0 && !!kgNow() : s === 'act' ? !!st().kcAct : s === 'food' ? !!goalNow() && !!st().diet : false);
  // who is asked: a log from before 1.78 on this phone. At once on the first opening after the update, when nothing else is open; "Later" asks once more, two days on
  if (!M.chk8 && !M.setup && S.hasData() && M.seenVer != null && M.seenVer < 116) { M.chk8 = { due: 1, n: 0, t: 0 }; keep(); }
  const due = () => { const k = M.chk8; return !!(k && k.due && !k.ok && k.n < 2 && Date.now() - (k.t || 0) > 2 * DAY); };
  const ROOTS = ['days', 'workouts', 'calories', 'history', 'clubs', 'library'], covered = () => { const h = $('#hello166'), s = $('#sheet'); return document.hidden || (s && !s.classList.contains('hidden')) || !!(h && !h.classList.contains('go') && h.getClientRects().length) || !!$('#wait:not(.gone), #lock, #lightbox, #aiAsk'); };
  let tries = 0; function look() { if (!due() || window.__noChk178 === true || tries++ > 300) return; if (D.active || covered() || A.depth() !== 1 || !ROOTS.includes(A.top().name)) { setTimeout(look, 400); return; } M.chk8.n++; M.chk8.t = Date.now(); keep(); k0 = kcalNow(); A.go('details', { chk: 1 }); }

  // ---------------------------------------------------------------- switches, and what opens by itself
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'stRem') return; const Rm = R(), n = Nt(); if (!Rm || !n) return;
    if (!t.checked) { st().mealChk = false; st().wrap = false; S.save(true); if (n.changed) n.changed(); return; }
    delete st().mealChk; delete st().wrap; S.save(true); if (!Rm.off()) { if (n.changed) n.changed(); toast('Reminders are on'); return; }
    Rm.turnOn(); let k = 0; const see = () => { if (!/^(setup|details)$/.test(A.top().name)) return; if (!Rm.off()) { A.rerender(); return; } if (++k < 120) setTimeout(see, 500); }; t.checked = false; setTimeout(see, 500);
  });
  let opened = false; const after0 = A.afterRender;
  A.afterRender = function (name) {
    const r = after0 ? after0.apply(this, arguments) : undefined, q = M.setup, first = !opened; opened = true;
    if (first) {          // GymDay has just been opened: closed half way through the questions, it goes on there; else what was there before 1.78 may be looked through once
      if (name === 'days' && q && q.at && !q.end && !D.active) { const s = q.at; setTimeout(() => { if (A.top().name === 'days' && A.depth() === 1) A.go('setup', { s }); }, 0); } else setTimeout(look, 600);
    } else if (name === 'days' && q && q.at && !q.end && A.depth() === 1) { q.at = ''; keep(); if (todayCard()) setTimeout(() => { if (A.top().name === 'days' && !$('#setupCard')) A.rerender(); }, 0); }          // left half way: the card on Today keeps the way back
    return r;
  };
  // Settings, first page: the way back to all of it
  const set0 = VIEWS.settings.html;
  VIEWS.settings.html = function (p) {
    const h = set0.call(this, p), T = window.SetKit, a = me(), bits = [C() && C().ageNow() > 0 ? `${C().ageNow()} years` : '', a.h > 0 ? A.hText(a.h) : '', kgNow() ? `${A.fmtW(Math.round(kgNow() * 10) / 10)} ${A.unit()}` : ''].filter(Boolean);
    const r = `<div class="card set-card" id="setYou"><h3>You</h3><div class="list-item set-nav" data-act="detailsOpen" role="button" tabindex="0">${T ? T.tile('user') : ''}<div class="grow"><div class="set-t">Your details</div><div class="xs dim">${bits.length ? esc(bits.join(' · ')) : 'Age, height, weight, goal: your numbers come from these'}</div></div><span class="chev">›</span></div></div>`;
    return h.replace(/(<div class="card set-card"><h3>Workouts<\/h3>|<div class="card set-card"><h3>Look<\/h3>)/, r + '$1');
  };

  window.Setup178 = { begin, card: todayCard, left, list, due, known, STEPS };
})();
