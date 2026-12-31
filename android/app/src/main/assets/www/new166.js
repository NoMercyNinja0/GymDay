/* GymDay 1.66 · the new look: Today and Workouts (new166.js; the shared pieces are in nav166.js, the styles in new166.css).
   Today: today's workout with its muscles lit and one big Start; readiness, sleep and the week in one row; food in one line; the
   soreness check as one row (a tap asks); then the cards that have something to say, in the person's own order; and one box at the
   bottom, by the thumb, that both searches and asks, with + beside it. The days moved to Workouts, with the Library beside them.
   Settings and Help open from the round button at the top. Every feature of the old pages is still here. window.__new166 = false: the pages from before. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store;
  if (!N || !N.on() || !A || !A.VIEWS) return;
  const { VIEWS, ACT, esc } = A, D = S.data, M = S.meta, { ic, ring, bar, seg, row } = N;
  const $ = s => document.querySelector(s), st = () => D.settings;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const hm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ' ' + r : ''}` : `${r} min`; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const tpl = h => { const t = document.createElement('template'); t.innerHTML = h; return t; };
  const gymOn = () => !window.Use || window.Use.gym(), foodOn = () => !!(window.Calories && window.Calories.on && window.Calories.on()) && (!window.Use || window.Use.food());
  const nm = x => esc(String(x == null ? '' : x));

  // ---------------- the top of a page: its name, Search and the round button ----------------
  const initial = () => { const p = M.profile, n = p && p.name ? String(p.name).trim() : ''; return n ? esc([...n][0].toUpperCase()) : ''; };
  function meBtn() {
    const pic = window.CloudUI && window.CloudUI.mePic ? window.CloudUI.mePic() : '';
    return `<button type="button" class="n-me" data-act="nMe" aria-label="Your profile, settings and help">${pic ? `<img src="${esc(pic)}" alt="">` : initial() || ic('user', 22)}</button>`;
  }
  const tools = search => `<span class="top-tools">${search !== false && window.Small179 ? window.Small179.micBtn() : ''}${search !== false && VIEWS.find ? `<button type="button" class="n-ib" data-act="findOpen" aria-label="Search everything">${ic('search', 22)}</button>` : ''}${meBtn()}</span>`;
  const top = (title, o) => { o = o || {}; return `<div class="top n-top${o.date ? ' n-hello' : ''}"><div class="grow">${o.date ? `<div class="n-date">${esc(o.date)}</div>` : ''}<h1>${esc(title)}</h1></div>${tools(o.search)}</div>`; };
  // the round button: Settings, Help, what this page is, what's new (and Clubs while its tab is hidden)
  ACT.nMe = () => {
    const p = M.profile, name = p && p.name ? String(p.name).trim() : '', C = window.Cloud, out = !!(C && C.signedIn && !C.signedIn());
    A.openSheet(`<h2>${name ? esc(name) : 'You'}</h2><div class="n-rowsbox mt12">
      ${row('nMeGo', 'gear', 'Settings', 'Your account, units, reminders, the look', { data: ' data-to="settings"' })}
      ${window.Uses179 ? row('nMeGo', 'spark', 'Everything GymDay can do', `${window.Uses179.fresh().length} things you haven’t used yet`, { data: ' data-to="uses"' }) : ''}
      ${row('nMeGo', 'help', 'Help and tips', 'How everything works', { data: ' data-to="help"' })}
      ${row('nMeGo', 'info', 'About this page', 'What it shows and how its numbers are worked out', { data: ' data-to="here"' })}
      ${ACT.whatsNew ? row('nMeGo', 'news', 'What’s new', '', { data: ' data-to="news"' }) : ''}
      ${out ? row('nMeGo', 'users', 'Clubs', 'Train with friends', { data: ' data-to="clubs"' }) : ''}</div>
      <button class="btn block mt16" data-act="closeSheet">Close</button>`);
  };
  ACT.nMeGo = el => {
    const to = el.dataset.to; A.closeSheet();
    if (to === 'settings') A.setRoot('settings'); else if (to === 'uses') ACT.usesOpen(); else if (to === 'help') A.go('help'); else if (to === 'clubs') A.setRoot('clubs');
    else if (to === 'here') { if (ACT.helpHere) ACT.helpHere(); } else if (to === 'news') ACT.whatsNew();
  };
  // Settings is a page over the tab it was opened from
  ACT.nBack = () => { window.appBack(); };
  const set0 = VIEWS.settings.html;
  VIEWS.settings.html = function (p) { const h = set0.call(this, p); return h.replace(/<div class="top([^"]*)">/, (x, c) => `<div class="top${c}"><button type="button" class="back" data-act="nBack" aria-label="Back">‹</button>`); };

  // ---------------- a day: its muscles, its body figures, how long it takes ----------------
  function litOf(items) {
    const F = window.BodyFig, lv = {}; if (!F || !F.levels) return lv;
    for (const it of items || []) { const ex = S.getEx(it.ex); if (!ex) continue; for (const [p, v] of Object.entries(F.levels(ex))) lv[p] = Math.max(lv[p] || 0, v | 0); }
    return lv;
  }
  // front and back, small: what the workout is for at its brightest, what it works well in blue
  const figs = (items, label) => { const F = window.BodyFig; if (!F || !F.svg) return ''; const lv = litOf(items), f = id => ((lv[id] | 0) >= 2 ? lv[id] | 0 : 0); return `<div class="n-figs" role="img" aria-label="${esc(label)}">${F.svg(f, false, {})}${F.svg(f, true, {})}</div>`; };
  function groupsOf(items) {
    const I = window.Insights; return [...new Set((items || []).flatMap(i => { const ex = S.getEx(i.ex); return !ex ? [] : I && I.partsOf ? I.partsOf(ex).main : [ex.group]; }).filter(Boolean))];
  }
  const listOf = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  // about how long this day takes: the middle one of its last five times, to 5 minutes
  function aboutMin(d) {
    const L = D.sessions.filter(x => String(x.dayId) === String(d.id) && x.end > x.start).slice(0, 5).map(x => (S.gymMs ? S.gymMs(x) : x.end - x.start) / 60000).filter(m => m >= 8 && m <= 240).sort((a, b) => a - b);
    return L.length ? Math.max(10, Math.round(L[L.length >> 1] / 5) * 5) : 0;
  }
  const workSets = s => (s.items || []).reduce((n, it) => n + (it.skipped ? 0 : (it.sets || []).filter(S.work).length), 0);
  const minsOf = s => Math.max(1, Math.round((S.gymMs ? S.gymMs(s) : s.end - s.start) / 60000));

  // ---------------- today's workout ----------------
  const PLAY = ic('play', 22, 1.6);
  const hero = (k, title, lines, fig, main, links, cls) => `<section class="card n-hero${cls ? ' ' + cls : ''}" id="nextCard"><div class="n-heroh"><div class="grow"><div class="n-k">${k}</div><h2 class="n-h">${title}</h2>${lines.filter(Boolean).map((l, i) => `<div class="${i ? 'n-m' : 'n-p'}">${l}</div>`).join('')}</div>${fig || ''}</div>${main || ''}${links ? `<div class="n-links">${links}</div>` : ''}</section>`;
  const link = (act, t, o) => `<button type="button" class="n-link" data-act="${act}"${(o && o.data) || ''}${o && o.id ? ` id="${o.id}"` : ''}${o && o.label ? ` aria-label="${esc(o.label)}"` : ''}>${t}</button>`;
  function workoutCard() {
    const T = window.Today; if (!T || !T.nextDay) return '';
    if (D.active) {
      const a = D.active, its = a.items || [], t = a.pauseAt ? `Paused at ${A.fmtDur(S.liveMs(a))}` : `${A.fmtDur(Date.now() - a.start)} so far`;
      return hero('Workout in progress', nm(a.dayName || 'Workout'), [esc(t), plural(its.length, 'exercise')], figs(its, 'The muscles of this workout'), `<button type="button" class="btn primary n-main" data-act="resume">${PLAY}<span>Open workout</span></button>`, '', 'n-on');
    }
    const sched = !!st().schedule, d = T.nextDay(), today = D.sessions.filter(s => s.start >= day0(Date.now()));
    const wk = st().week || {}, tm = sched && wk[(new Date().getDay() + 1) % 7] ? S.getDay(wk[(new Date().getDay() + 1) % 7]) : null, tmLine = sched ? `Tomorrow: ${tm ? nm(tm.name) : 'rest'}` : '';
    const done = today.length ? (sched && d ? today.find(s => String(s.dayId) === String(d.id)) : today[0]) : null;
    const change = D.days.length > 1 ? link('nextPickOpen', 'Change day', { id: 'nextChange', label: 'Change the next workout' }) : '';
    if (done) {          // after today's workout: what was done, and what is next time (no second Start the same day)
      return hero(`<span class="n-ok">${ic('check', 16, 2.6)}</span>Done today`, (window.Fun178 ? window.Fun178.dot(done.dayId, 'sp') : '') + nm(done.dayName || 'Workout'), [`${esc(A.fmtDur(S.gymMs ? S.gymMs(done) : done.end - done.start))} · ${window.Cardio178 ? window.Cardio178.did(done, S.work) : plural(workSets(done), 'set')}`, sched ? tmLine : d ? `Next time: ${nm(d.name)}` : ''], figs((done.items || []).filter(i => !i.skipped), 'The muscles you trained today'), '',
        link('openSession', 'See the workout', { data: ` data-id="${esc(done.id)}"` }) + (sched ? '' : change), 'n-did');
    }
    if (!d) return hero('Your plan today', 'Rest day', [tmLine], '', '', D.days.length ? link('nextPickOpen', 'Train anyway', { id: 'nextChange' }) : '', 'n-did');          // a weekly plan with nothing for today
    const stt = S.dayStats(d.id), mins = aboutMin(d), g = groupsOf(d.items);
    return hero(sched ? 'Your plan today' : 'Today’s workout', (window.Fun178 ? window.Fun178.dot(d, 'sp') : '') + nm(d.name), [`${plural(d.items.length, 'exercise')}${mins ? ` · ${mins}\u00a0min` : ''}`, stt.count ? `Last done ${esc(A.fmtDate(stt.last))}` : 'Not done yet', tmLine],
      figs(d.items, g.length ? `Trains ${listOf(g).toLowerCase()}` : 'The muscles this workout trains'),
      d.items.length ? `<button type="button" class="btn primary n-main" data-act="startNext" data-id="${esc(d.id)}" aria-label="Start workout: ${esc(d.name)}">${PLAY}<span>Start workout</span></button>` : `<button type="button" class="btn primary n-main" data-act="openDay" data-id="${esc(d.id)}">${ic('plus', 22, 2.2)}<span>Add exercises</span></button>`,
      change + link('openDay', 'Edit this day', { data: ` data-id="${esc(d.id)}"` }));
  }

  // no days yet: the first step, and the ways to skip it
  function noDays() {
    const r = [window.Trainer171 && !window.Trainer171.hired() ? row('trOpen', 'whistle', 'Hire a trainer', 'It makes your days for you. Free') : '', ACT.addStarters ? row('addStarters', 'list', 'Add 5 ready-made days', 'For a usual gym: push, pull, legs and more') : '', ACT.openPrograms ? row('openPrograms', 'calendar', 'Follow a program', 'A few weeks, planned day by day') : '',
      ACT.progImport ? row('progImport', 'camera', 'Import a program', 'From a photo or text') : '', st().plans && ACT.plansOpen ? row('plansOpen', 'note', 'Plans', '') : '', ACT.daysAddCode ? row('daysAddCode', 'down', 'Add shared days', 'With a link or code someone sent you') : ''];
    return `<section class="card n-hero n-first" id="firstDay"><div class="n-k">Start here</div><h2 class="n-h">Make your first day</h2><div class="n-p">A day is a list of exercises you do together, like Push or Legs. Pick the ones you want in it.</div>
      <button type="button" class="btn primary n-main" data-act="newDay">${ic('plus', 22, 2.2)}<span>Create a day</span></button><div class="n-or">Or begin with one of these</div>${r.join('')}</section>`;
  }

  // 1.71: with a trainer, its words stand on today's workout
  const nextCard = () => (window.Trainer171 && window.Trainer171.hero(workoutCard)) || workoutCard();

  // ---------------- readiness, sleep and the week ----------------
  const RT = { good: 'good', ok: 'live', low: 'warn', rest: 'bad' };
  const part = (id, act, r, num, lab, sub, tone) => `<button type="button" class="n-stat" id="${id}" data-act="${act}"><span class="n-st1">${r}<b class="n-stn${String(num).replace(/<[^>]+>/g, '').length > 6 ? ' n-long' : ''}">${num}</b></span><span class="n-stl">${lab}</span><span class="n-sts${tone ? ' tt-' + tone : ''}">${sub}</span></button>`;
  const unset = () => st().weekGoal == null && !D.sessions.length;
  function stats(noWeek) {
    const P = window.Progress, C = window.Calories, out = [];
    if (gymOn()) {
      const rd = window.Ready ? window.Ready.readiness() : null;
      if (rd) out.push(part('ttReady', 'readyOpen', ring(rd.score / 100, 28, 4, RT[rd.tone]), rd.score, 'Readiness', esc(rd.advice === 'Train as planned' ? 'As planned' : rd.advice === 'Rest or keep it easy' ? 'Rest today' : rd.advice), RT[rd.tone] === 'live' ? '' : RT[rd.tone]));
      else if (P && P.recovery && st().recovery !== false && D.sessions.length) {
        const g = P.groupRecovery(P.recovery()), all = Object.keys(g), avg = all.length ? Math.round(all.reduce((a, x) => a + g[x].pct, 0) / all.length) : 100, low = all.slice().sort((a, b) => g[a].pct - g[b].pct)[0];
        out.push(part('ttRec', 'openRecovery', ring(avg / 100, 28, 4, avg >= 80 ? 'good' : avg >= 50 ? 'warn' : 'bad'), avg + '%', 'Recovery', low && g[low].pct < 100 ? `${esc(low)} ${g[low].pct}%` : 'All fresh', ''));
      }
    }
    if (P && P.sleepOf && st().recovery !== false) {
      const sl = P.sleepOf(day0(Date.now())), need = P.sleepNeed ? P.sleepNeed(C && C.ageNow ? C.ageNow() : 0) : 7, k = sl ? sl.min / (need * 60) : 0;
      // 1.66.1: by the lines the rest of GymDay draws: up to 15 minutes short still counts as enough, over 2 hours short is red
      // (this tile said amber for a night 10 minutes short, and red under four fifths of the need, where the charts said amber)
      const R1 = window.N166.rule() && !!sl, tone = R1 ? window.N166.t6(window.N166.tone.sleep(sl.min, need)) : k >= 1 ? 'good' : k >= 0.8 ? 'warn' : 'bad', enough = R1 ? tone === 'good' : k >= 1;
      out.push(sl ? part('ttSleep', 'openRecovery', ring(k, 28, 4, tone), hm(sl.min), 'Sleep', enough ? 'Enough' : `Need ${need} h`, tone) : part('ttSleep', 'todaySleep', `<span class="n-stic">${ic('moon', 22, 1.9)}</span>`, 'Add', 'Sleep', 'Last night', ''));
    }
    if (gymOn() && !noWeek) {
      const w = window.Today && window.Today.week ? window.Today.week() : { g: 0, n: 0 }, left = w.g - w.n;
      if (unset()) out.push(part('ttWeek', 'goalEdit', ring(0, 28, 4), 'Set', 'This week', 'Your goal', ''));
      else if (w.g) out.push(part('ttWeek', 'goalEdit', ring(w.n / w.g, 28, 4, left > 0 ? 'live' : 'good'), `${w.n} of ${w.g}`, 'This week', left > 0 ? (A.firstWeekShort && A.firstWeekShort(Date.now(), left) ? 'Starts Monday' : `${left} to go`) : 'Goal reached', left > 0 ? '' : 'good'));
    }
    if (!gymOn() && ACT.useWeigh) {
      const b = (D.body || []).filter(x => x.kg > 0).sort((x, y) => y.t - x.t)[0], days = b ? Math.floor((day0(Date.now()) - day0(b.t)) / 86400000) : 0;
      out.push(part('ttWeight', 'useWeigh', `<span class="n-stic">${ic('scale', 22, 1.9)}</span>`, b ? `${esc(A.fmtW(b.kg))} ${esc(A.unit())}` : 'Add', 'Weight', b ? (days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days + ' days ago') : 'Today’s', ''));
    }
    return out.length ? `<div class="card n-stats n-stats-${out.length}">${out.join('')}</div>` : '';
  }

  // ---------------- food in one line; with food switched off, the week's goal and the streak ----------------
  function foodCard() {
    const C = window.Calories, F = window.Food; if (!foodOn()) return '';
    const t0 = day0(Date.now()), d = C.dayOf(t0), tg = F && F.targets ? F.targets(t0) : null, goal = tg ? tg.kcal : (C.goalKcal ? C.goalKcal() : 0), left = goal ? goal - d.eaten : 0, pG = tg && tg.p ? tg.p : 0, p = Math.round(d.protein || 0);
    const odd = window.Odd ? window.Odd.today().length : 0, steps = d.act && d.act.steps ? d.act.steps : 0;
    const big = goal ? (left >= 0 ? [n0(left), 'kcal left'] : [n0(-left), 'kcal over']) : [n0(d.eaten), 'kcal eaten'];
    const facts = [goal ? `${n0(d.eaten)} eaten` : '', `${n0(d.burnt)} burnt`].filter(Boolean).join(' · '), stp = steps ? `<span id="thSteps">${n0(steps)} steps</span>` : '';          // the steps stand beside the protein when there is room, under it when there isn't
    return `<section class="card n-food" id="kcCard"><div class="n-foodr"><button type="button" class="n-foodb" data-act="openCalories" aria-label="Food today: ${esc(big.join(' '))}, ${esc(facts)}${steps ? `, ${n0(steps)} steps` : ''}${pG ? `, protein ${p} of ${n0(pG)} g` : ''}">${ring(goal ? d.eaten / goal : 0, 56, 7, !goal ? 'live' : window.N166.rule() ? window.N166.t6(window.N166.tone.kcal(d.eaten, goal)) : left < 0 ? 'warn' : 'live', ic('food', 22, 1.9))}
        <span class="n-foodt"><span class="n-foodn"><b class="countup">${big[0]}</b> ${big[1]}</span><span class="n-m">${facts}</span>${pG ? `${bar(p / pG, p >= pG ? 'good' : 'live')}<span class="n-foodp"><span>Protein ${n0(p)} of ${n0(pG)} g</span>${stp}</span>` : `<span class="n-foodp"><span>${goal ? `Protein ${n0(p)} g` : 'No daily target yet: set one on Food'}</span>${stp}</span>`}</span></button>
        <button type="button" class="btn n-add" data-act="kcAddHome">${ic('plus', 20, 2.2)}<span>Food</span></button></div>
      ${odd ? `<button type="button" class="n-warnrow" data-act="openCalories">${ic('info', 20, 2)}<span class="grow">${odd === 1 ? 'One food' : odd + ' foods'} to check: the number looks unusual</span>${ic('chevR', 18, 2)}</button>` : ''}</section>`;
  }
  function weekCard() {
    const w = window.Today && window.Today.week ? window.Today.week() : null; if (!w || !w.g || unset()) return '';
    const left = w.g - w.n;
    return `<button type="button" class="card n-food n-week" id="weekHero" data-act="goalEdit"><span class="n-foodb">${ring(w.n / w.g, 56, 7, left > 0 ? 'live' : 'good', ic('flame', 22, 1.9))}<span class="n-foodt"><span class="n-foodn"><b>${w.n} of ${w.g}</b> workouts this week</span><span class="n-m">${left > 0 ? `${left} more to reach your goal` : 'Goal reached'}</span><span class="n-foodp">${w.streak ? `${plural(w.streak, 'week')} in a row` : 'Reach the goal to start a streak'}</span></span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
  }

  // ---------------- the soreness check: one row; a tap asks, muscle by muscle ----------------
  const low = g => (/^[A-Z][a-z]/.test(g) ? g[0].toLowerCase() + g.slice(1) : g);
  function soreRow() {
    const So = window.Sore; if (!So || !So.homeCard) return ''; if (!So.V2 || !So.V2()) return So.homeCard();
    const a = So.asks(); if (!a) return '';
    const g = a.list.map(x => x.g), who = g.length === 1 ? g[0] : g.length === 2 ? `${g[0]} and ${low(g[1])}` : `${g[0]}, ${low(g[1])} and ${g.length - 2} more`, x = a.list[0], when = So.ago(x.s.end || x.s.start);
    return `<button type="button" class="card n-one" id="soreCard" data-act="nSore"><span class="n-rowic">${ic('body', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">${a.list.every(y => y.d === 2) ? 'Still sore?' : 'How do your muscles feel?'}</span><span class="n-rows">${esc(who)}, after ${esc(when)}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
  }
  ACT.nSore = () => {
    const So = window.Sore, a = So && So.asks ? So.asks() : null; if (!a) return;
    const cs = So.cardState && So.cardState(), had = cs && cs.day === day0(Date.now()) ? cs : { sg: {}, hit: {} }, dirty = Object.keys(had.hit || {}).length > 0;
    A.openSheet(`<div class="sore2 n-sore"><h2>How do your muscles feel?</h2><p class="small muted">GymDay’s guess is marked. Change what isn’t right.</p>
      ${a.list.map(x => { const v = had.sg[x.g] != null ? had.sg[x.g] : x.v; return `<div class="sore2-m" data-g="${esc(x.g)}"><div class="sore2-n">${esc(x.g)}</div><div class="xs muted">${esc(x.s.dayName || 'Your workout')} ${So.ago(x.s.end || x.s.start)}${x.sets ? ` · ${plural(x.sets, 'set')}` : ''}</div>
        <div class="sore2-b" role="radiogroup" aria-label="${esc(x.g)}: how sore">${So.CARD.map((t, i) => `<button type="button" class="sore2-o lv${i}${v === i ? ' on' : ''}" role="radio" aria-checked="${v === i}" data-act="soreAns" data-g="${esc(x.g)}" data-v="${i}">${t}</button>`).join('')}</div></div>`; }).join('')}
      <button class="btn primary block sore2-ok mt16" data-act="nSoreOk">${dirty ? 'Save' : 'All correct'}</button>
      <div class="n-links mt8">${link('nSoreBody', 'Show the body')}${link('nSoreNo', 'Not now')}</div></div>`);
  };
  ACT.nSoreOk = () => { A.closeSheet(); ACT.soreOk({ dataset: { all: '1' } }); };
  ACT.nSoreNo = () => { A.closeSheet(); ACT.soreSkip(); };
  ACT.nSoreBody = () => { A.closeSheet(); ACT.soreOpen(); };

  // ---------------- Today ----------------
  const P0 = () => !!(window.Progress && window.Progress.sleepOf) && st().recovery !== false;
  // What waits for the person, in its order: the list has it above its cards, Today as cards (cards181.js) one a screen, in the same order.
  function waits() {
    const H = window.Home, CU = window.CloudUI, G = window.Guide, U = window.Use, gym = gymOn(), L = [], add = (k, h) => { if (h) L.push({ k, h }); return h || ''; };
    add('notice', CU && CU.noticeCard ? CU.noticeCard() : ''); add('reports', window.Safety && window.Safety.waitCard ? window.Safety.waitCard() : '');          // 1.79: reports that wait, for the person who looks after GymDay
    add('signin', CU && CU.banner ? CU.banner() : '');
    const news = add('news', G && G.newsBanner ? G.newsBanner() : '');
    const k9 = add('changed', (window.Kcal179 && window.Kcal179.today()) || (window.Changed179 && window.Changed179.card()) || '');          // 1.79: the target changed with the update: said first, and nothing else is suggested until it is confirmed
    add('shared', window.ShareDays ? window.ShareDays.card() : '');
    add('workin', window.WorkIn176 ? window.WorkIn176.card() : '');          // 1.76
    const wk9 = add('week', window.Small179 && !(H && H.home().hide.includes('recap')) ? window.Small179.recap() : '');          // 1.79 (13): from Sunday evening to the end of Monday the week comes first
    add('dayline', window.Dayline178 ? window.Dayline178.card() : '');          // 1.78 (97): yesterday in one sentence, on the day's first opening
    add('use', !k9 && U && U.card ? U.card() : '');
    // 1.75: one suggestion at a time: three things to try in the first week, later how it is so far; else a trainer
    // 1.78: before all of them, what is still open of the first questions (setup178.js)
    const su = k9 || (window.Setup178 && window.Setup178.card()) || (window.Better178 && window.Better178.card()) || '', of = su || !window.Trainer171 ? '' : window.Trainer171.offer(), fw = su || (window.First175 && !/trBegin/.test(of) ? window.First175.card(!!news) : ''), u9 = su || fw || !window.Uses179 ? '' : window.Uses179.card(), qu = su || fw || u9 || !window.FunPlay178 ? '' : window.FunPlay178.questCard(); if (!k9 && !fw && !qu && !u9) add('offer', of);          // 1.79 (1): at each opening one thing this person has never used; it stands under the next workout
             // 1.78 (73): in Fun mode the day's quest comes before the trainer's offer
    if (su && !k9) add('setup', su);
    if (gym && !D.days.length && !D.active) add('nodays', noDays());
    if (!su) add('first', fw || qu);
    const br = !su && !fw && !u9 && !qu && !of && window.Bring178 ? window.Bring178.card() : ''; add('bring', br);          // 1.78: workouts from the phone's health app
    if (!su && !fw && !u9 && !qu && !of && !br && gym && window.Small179) add('behind', window.Small179.behindRow());          // 1.79 (14): from Thursday on, a muscle that falls behind
    return { list: L, u9, wk9 };
  }
  VIEWS.days.html = function () {
    const B = A.homeBits, H = window.Home, U = window.Use, gym = gymOn(), wt = waits(), u9 = wt.u9, wk9 = wt.wk9;
    let h = top(B.greeting(), { date: B.todayLong(), search: false }) + wt.list.map(x => x.h).join('');
    const wk = !foodOn() && gym ? weekCard() : '', cards = [];
    if (gym && (D.days.length || D.active)) cards.push({ k: 'next', h: nextCard() });
    cards.push({ k: 'tiles', h: stats(!!wk) }, { k: 'hero', h: foodCard() || wk }, { k: 'sore', h: gym ? soreRow() : '' });
    // the other cards, as they were (each shows only when it has something to say)
    const t = tpl((window.Today ? window.Today.top() : '') + (window.Insights ? window.Insights.homeCards() : ''));
    for (const el of [...t.content.children]) {
      const k = H ? H.keyOf(el) : ''; if (['next', 'tiles', 'hero', 'sore', 'today'].includes(k) || el.classList.contains('sec-h') || el.classList.contains('home-arr')) continue;
      if (wk9 && k === 'recap') continue;
      if (!gym && U && U.GYM_CARDS && U.GYM_CARDS.includes(el.id)) continue;
      cards.push({ k: k || 'other', h: el.outerHTML });
    }
    const cfg = H ? H.home() : { order: [], hide: [] }, ord = H ? H.ordered(cfg) : [], rank = k => { const i = ord.indexOf(k); return i < 0 ? 1000 : i; };
    const cs = cards.map((c, i) => ({ c, i })).filter(x => x.c.h && !cfg.hide.includes(x.c.k)).sort((x, y) => rank(x.c.k) - rank(y.c.k) || x.i - y.i).map(x => x.c.h); if (u9) cs.splice(Math.min(1, cs.length), 0, u9); h += cs.join('');
    const sr = window.srcLine(...[P0() ? 'sleep' : '', gym ? 'ready' : '', foodOn() ? 'kcal' : ''].filter(Boolean));          // 1.70: who the numbers on this page come from
    return h + `<div class="n-end">${link('homeArrange', 'Arrange this page')}</div>${sr ? `<div class="src-page">${sr}</div>` : ''}`;
  };

  // ---------------- Workouts: the days, with the Library beside them ----------------
  const wkTop = cur => top('Workouts') + seg([['days', 'My days'], ['lib', 'Library']], cur, 'nWkTab', 'Workouts');
  ACT.nWkTab = el => { const v = el.dataset.v === 'lib' ? 'lib' : 'days'; st().wkTab = v; S.save(true); A.setRoot(v === 'lib' ? 'library' : 'workouts'); };
  function dayRow(d, next) {
    const stt = S.dayStats(d.id), g = groupsOf(d.items), on = !!next && String(next.id) === String(d.id);
    return `<div class="card tap n-day${on ? ' next' : ''}" data-act="openDay" data-id="${esc(d.id)}"><div class="grow"><div class="n-dayt"><span>${window.Fun178 ? window.Fun178.dot(d, 'sp') : ''}${esc(d.name)}</span>${on ? '<span class="n-tag">Next</span>' : ''}</div><div class="n-m">${plural(d.items.length, 'exercise')} · ${stt.count ? `last ${esc(A.fmtDate(stt.last)).replace(/^Yesterday/, 'yesterday').replace(/^Today/, 'today')}` : 'not done yet'}</div>${g.length ? `<div class="n-dayg">${g.map(esc).join(' · ')}</div>` : ''}</div>
      ${d.items.length ? `<button type="button" class="n-go${on ? ' on' : ''}" data-act="${d.prog === 'me' && window.Trainer171 && window.Trainer171.hired() ? 'trStart' : 'startDay'}" data-id="${esc(d.id)}" aria-label="Start ${esc(d.name)}">${ic('play', 24, 1.6)}</button>` : ''}</div>`;
  }
  VIEWS.workouts = {
    html() {
      const T = window.Today, next = !D.active && T && T.nextDay ? T.nextDay() : null, Tr = window.Trainer, tr = Tr && (!Tr.on || Tr.on());
      let h = wkTop('days') + (window.ShareDays ? window.ShareDays.card() : '') + (window.WorkIn176 ? window.WorkIn176.card() : '');          // days a club mate sent; 1.76: someone working in
      if (D.active) h += `<div class="card n-running"><div class="grow"><div class="n-k">Workout in progress</div><div class="n-rown">${nm(D.active.dayName || 'Workout')}</div></div><button type="button" class="btn n-add" data-act="resume">Open</button></div>`;
      const T7 = window.Trainer171, mine = T7 && T7.hired() && window.Plan171.where() ? window.Plan171.where().days : [], own = D.days.filter(d => !mine.includes(d));
      if (T7) h += T7.wkCard();
      if (mine.length) h += `<div class="n-sec">Your plan</div>${mine.map(d => dayRow(d, next)).join('')}${own.length ? `<div class="n-sec">Your other days</div>${own.map(d => dayRow(d, next)).join('')}` : ''}`;          // 1.71: the trainer's plan in its order, then the person's own days
      else h += D.days.length ? D.days.filter(d => next && String(d.id) === String(next.id)).concat(D.days.filter(d => !next || String(d.id) !== String(next.id))).map(d => dayRow(d, next)).join('') : noDays();          // the next one first
      if (D.days.length) h += `<div class="n-btns"><button type="button" class="btn grow" data-act="newDay">${ic('plus', 20, 2.2)}<span>New day</span></button>${ACT.openPrograms ? `<button type="button" class="btn grow" data-act="openPrograms">${ic('list', 20, 2)}<span>Programs</span></button>` : ''}${ACT.daysShare ? `<button type="button" class="n-ib n-ib48" data-act="daysShare" aria-label="Share days">${ic('share', 22)}</button>` : ''}</div>`;
      const more = [
        tr && ACT.openBuilder ? row('openBuilder', 'wand', 'Build me a workout', 'From the muscles you pick and the time you have') : '',
        tr && Tr.at && ACT.openGym && !(window.Trainer171 && window.Trainer171.hired()) ? row('openGym', 'house', `Training at ${esc(Tr.at())}`, 'What your gym has') : '',
        st().plans && ACT.plansOpen ? row('plansOpen', 'list', 'Ready-made plans', '') : '',
        window.Typed175 ? window.Typed175.row() : '',          // 1.75
        ACT.progImport && D.days.length ? row('progImport', 'camera', 'Import a program', 'From a photo or text') : '',
        ACT.daysAddCode && D.days.length ? row('daysAddCode', 'down', 'Add shared days', 'With a link or code someone sent you') : ''].filter(Boolean);
      if (more.length) h += `<div class="card n-rowsbox">${more.join('')}</div>`;
      return h;
    }
  };
  const libHead = () => `${wkTop('lib')}<div class="n-btns n-libacts"><button type="button" class="btn grow" data-act="bodyPick">${ic('body', 20, 2)}<span>Body map</span></button>${window.Machine ? `<button type="button" class="btn grow" data-act="mcShoot">${ic('camera', 20, 2)}<span>Machine</span></button>` : ''}<button type="button" class="btn grow" data-act="customEx">${ic('plus', 20, 2.2)}<span>Custom</span></button></div>`;

  // ---------------- the one box: search and ask, with + beside it (Today, above the bar) ----------------
  let box = null;
  const askOn = () => !!(window.Ask && window.Ask.ON && window.Ask.ON());
  function boxPaint(name) {
    const show = name === 'days' && A.depth() === 1 && !document.body.classList.contains('no-nav') && !$('.welcome, .auth, .auth2');
    if (!box) { if (!show) return; box = document.createElement('div'); box.id = 'nAsk'; box.className = 'n-ask'; $('#app').appendChild(box); }
    if (show) {
      const ask = askOn(), mic = ask && window.Voice && window.Voice.can && window.Voice.can() && ACT.voiceInto;
      box.innerHTML = `<div class="n-askin"><button type="button" class="n-askb" data-act="findOpen">${ic('search', 22)}<span>${ask ? 'Ask GymDay or search' : 'Search everything'}</span></button>${mic ? `<button type="button" class="n-askm" data-act="nAskMic" aria-label="${window.Small179 && window.Small179.canSay() ? 'Do it for me: say what you want done' : 'Ask by voice'}">${ic('mic', 22)}</button>` : ''}</div><button type="button" class="n-plus" data-act="quickAdd" aria-label="Add something">${ic('plus', 26, 2.2)}</button>`;
    }
    box.classList.toggle('hidden', !show); document.body.classList.toggle('n-askon', show);
  }
  ACT.nAskMic = () => { if (!askOn()) return; if (window.Small179 && window.Small179.canSay()) { ACT.sayIt(); return; }          /* 1.79 (3): what is said here is done; a question gets its answer there too */ ACT.askOpen(); setTimeout(() => { if ($('#askIn') && ACT.voiceInto) ACT.voiceInto({ dataset: { into: 'askIn' } }); }, 260); };
  const after0 = A.afterRender;
  A.afterRender = name => { boxPaint(name); if (after0) after0(name); if (window.Ask && window.Ask.fab) window.Ask.fab(); };

  window.New166 = { waits, nextCard, soreRow, hero, top, tools, libHead, litOf, figs, groupsOf, aboutMin, listOf, workSets, minsOf, link, hm, n0, plural, boxPaint };
})();
