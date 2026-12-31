/* GymDay – the parts that live outside the app's own screen: the running workout on the lock screen and in the
   capsule at the top (Android 16 Live Updates), gym reminders, the home-screen widget and the optional fingerprint lock.
   The Android shell does the real work through window.Android; in a plain browser none of this exists
   (tests install a stand-in as window.__native). */
(function () {
  const A = window.App, S = window.Store, D = S.data, M = S.meta;
  const { $, esc, ACT } = A;
  const toast = m => window.toast(m);
  const N = S.isAndroid ? window.Android : (window.__native || null);
  const has = f => !!N && typeof N[f] === 'function';
  const call = (f, ...args) => { try { return N[f](...args); } catch (e) { return undefined; } };

  // ---------------- running workout: lock screen + capsule ----------------
  let lastW = D.active ? '' : 'none';
  let lastStill = -1;
  function workoutSync() {
    const a = D.active;
    if (has('stillAt') && window.Extras) {            // a "still training?" notification if the workout is left running
      const at = a ? window.Extras.lastTouch(a) + window.Extras.STILL_MS : 0;
      if (at !== lastStill) { lastStill = at; call('stillAt', String(at)); }
    }
    if (!has('workoutCard')) return;
    if (!a || M.lockNote === false) { if (lastW !== 'none') { lastW = 'none'; call('workoutClear'); } return; }
    const card = cardOf(a), sig = JSON.stringify(card);
    if (sig === lastW) return;
    if (has('notifAllowed') && !call('notifAllowed') && !M.notifAsked) { M.notifAsked = true; S.saveMeta(); call('notifAsk'); }   // Android 13+ asks once
    lastW = sig;
    call('workoutCard', sig);
  }
  // What the capsule's card (and the widget, during a workout) shows. The timer counts by itself from `base`;
  // while paused it stands still at `elapsed`. btns: up to three [what, label] pairs, handed back to noteAction(what).
  function cardOf(a) {
    const q = A.quickState();
    const btns = q.paused ? [['resume', 'Resume'], ['finish', 'Finish workout']]
      : [q.canTick && ['tick', q.tickOn && window.Cardio178 && window.Cardio178.is(S.getEx(q.tickOn.ex)) ? 'Stop ✓' : 'Tick set ✓'], q.canNext && !q.allDone && ['next', q.nextLabel], q.allDone && ['finish', 'Finish workout'], ['pause', 'Pause']].filter(Boolean).slice(0, 3);
    // 1.63: sub: the line with the next set and its weight, for the line under the timer on the lock screen card (WorkoutNotifier)
    // 1.66: ex, set and aim: the exercise in hand, its next set and what is in its boxes, for the new look's widget and card
    const it = q.tickOn, k = it ? it.sets.findIndex(s => !s.done) : -1, e = it ? S.getEx(it.ex) : null, cd = e && window.Cardio178 && window.Cardio178.is(e), big = k >= 0 && cd ? { ex: e.name, set: it.run ? 'Clock running' : 'Ready', aim: '' } : k >= 0 && e ? { ex: e.name, set: `Set ${k + 1} of ${it.sets.length}`, aim: A.setWords(it.sets[k], e) } : { ex: '', set: '', aim: '' };
    return { ...big, title: a.dayName || 'Workout', text: q.text, sub: window.__v163 !== false ? q.text : '', chip: q.chip, base: a.start + (a.paused || 0), paused: q.paused, elapsed: q.paused ? S.liveMs(a) : 0,
      done: q.done, total: q.total, segs: q.segs, btns };
  }
  // A button on the card or the widget was pressed. Runs even while the app is not on screen.
  window.noteAction = (what, here) => {
    const a = D.active, r = A.quick(String(what));
    if (r === 'saved' && a && !(here && S.isAndroid)) {          // (1.80: here: GymDay opens on it, so no notification has to say it)
      const sets = a.items.reduce((n, it) => n + (it.skipped ? 0 : it.sets.filter(s => s.done).length), 0);
      const title = (a.dayName || 'Workout') + ' saved', C8 = window.Cardio178, run = C8 && C8.only(a), text = `${A.fmtDur(S.gymMs(a))}${run ? '' : ' in the gym'} · ${C8 ? C8.did(a) : `${sets} set${sets === 1 ? '' : 's'}`}. Tap to see how it went.`, big = has('workoutSavedCard') && window.Out166 ? window.Out166.saved(a, title, text) : null;          // 1.66: with its picture
      if (big) call('workoutSavedCard', JSON.stringify(big)); else if (has('workoutSaved')) call('workoutSaved', title, text);
    } else if (r === 'empty' && has('noteToast')) call('noteToast', 'No set is ticked yet, so there is nothing to save');
    syncAll();
    return r;
  };
  /** 1.80: Finish on the lock screen, in the notification or on the widget: the phone is unlocked and GymDay opens, on the finished workout. With no set ticked
   *  there is nothing to save: then on the workout, where Finish says so. */
  window.noteFinish = () => {
    if (!D.active) return '';          // (saved a moment ago: its page is there)
    const r = window.noteAction('finish', true); if (r === 'saved' || !D.active) return r;
    A.closeSheet(); A.reset('days'); A.go('session'); setTimeout(() => { if (D.active && A.top().name === 'session') ACT.finish({ dataset: {} }); }, 60); return r;
  };
  // The widget's Start button: open today's day, ready to start (or the running workout, if there is one).
  window.onWidgetStart = id => {
    if (D.active) { A.reset('days'); A.go('session'); return; }
    A.closeSheet(); A.reset('days');
    if (id === 'today') id = todayDay();          // the app-icon shortcut
    if (id && S.getDay(id)) ACT.startDay({ dataset: { id: String(id) } });
  };
  // 1.71: the days as the phone is to know them: the weekly schedule, or, with a trainer, the workout that comes round on each of its days.
  // { by: { weekday: day id }, today: what there is to do today ('' = rest), me: the trainer's }, or null when there is neither
  function weekPlan(now) {
    now = now || Date.now(); const wd0 = new Date(now).getDay(); if (D.settings.schedule) { const by = D.settings.week || {}; return { by, today: by[wd0] || '' }; }
    try { return window.Plan171 ? window.Plan171.round(now) : null; } catch (e) { return null; }
  }
  // Today's day: the one the weekly plan has for today; with no plan, the day after the last one trained, in the order of the list.
  function todayDay() {
    if (!D.days.length) { toast('Make a day first'); return ''; }
    const wp = weekPlan();
    if (wp) {
      const id = wp.today || wp.next || '';          // on a rest day the trainer's next workout: whoever taps Start wants to train
      if (id && S.getDay(id)) return id;
      toast('Today is a rest day in your plan'); return '';
    }
    { const T = window.Today, nd = T && T.nextDay ? T.nextDay() : null; if (nd) return nd.id; }          // 1.71: the same day as on Today (a program's too)
    const last = D.sessions[0], i = last ? D.days.findIndex(d => d.id === last.dayId) : -1;
    return D.days[(i + 1) % D.days.length].id;
  }
  // The other app-icon shortcuts: Log body weight, Add food.
  window.onShortcut = to => {
    // 1.80: a tap on the running workout's card, on "saved", on "Still training?" and on the gym day's reminder leads to what it is about, not to whatever page was open last
    if (to === 'finish') { window.noteFinish(); return; }
    if (to === 'workout' || to === 'still') { if (!D.active) return; if (A.top().name !== 'session') { A.closeSheet(); A.reset('days'); A.go('session'); } if (to === 'still') setTimeout(() => { if (D.active && A.top().name === 'session') ACT.finish({ dataset: {} }); }, 60); return; }
    if (to === 'saved') { if (document.getElementById('finHero')) return; const s = D.sessions.slice(0, 5).sort((a, b) => (b.end || b.start) - (a.end || a.start))[0]; if (!s || Date.now() - (s.end || s.start) > 864e5) return; A.closeSheet(); A.reset('history'); A.go('sessionDetail', { id: s.id }); return; }
    if (to === 'today') { A.closeSheet(); A.reset('days'); return; }
    A.closeSheet();
    if (to === 'weight') { A.reset('history', 'body'); setTimeout(() => { const i = $('#bodyIn'); if (i) i.focus(); }, 350); }
    else if (to === 'food' && ACT.kcAddHome) { A.reset('days'); ACT.kcAddHome(); }
    else if (to === 'foodtab' && ACT.openCalories) { A.reset('days'); ACT.openCalories(); }                   // v1.20: the Food widget, the protein reminder
    else if (to === 'supps' && window.Supps) { A.reset('days'); A.go('supps', { day: window.Supps.today() }); }      // v1.20: a supplement reminder
    else if (to === 'mealphoto' && ACT.mealTile) { A.reset('days'); if (ACT.openCalories) ACT.openCalories(); ACT.mealTile(); }      // v1.28: the Meal photo tile
    else if (to === 'recovery' && window.Progress) { A.reset('days'); A.go('recovery'); }                                 // 1.61: the Recovery widget
  };
  ACT.capsuleFix = () => call('capsuleOpen');
  window.onNotifPerm = ok => { if (ok) { lastW = ''; workoutSync(); } if (A.inSettings()) A.rerender(); };
  ACT.notifFix = () => { if (!M.notifAsked && has('notifAsk')) { M.notifAsked = true; S.saveMeta(); call('notifAsk'); } else call('notifOpen'); };

  // ---------------- home-screen widget ----------------
  let lastWid = '';
  function widgetSync() {
    if (!has('widgetData')) return;
    const ws = A.weekStartOf(Date.now()), n = A.doneIn ? A.doneIn(ws, Infinity) : D.sessions.filter(s => s.start >= ws).length, g = D.settings.weekGoal == null ? 3 : +D.settings.weekGoal || 0;
    const d0 = new Date(ws), wk = `week of ${d0.getDate()} ${A.MONTHS_LONG[d0.getMonth()].slice(0, 3)}`;
    const l1 = g ? `${n} of ${g} workouts · ${wk}` : `${n} workout${n === 1 ? '' : 's'} · ${wk}`;
    // with a weekly schedule the widget works out "Today: …" by itself, so it is still right after midnight
    const wp = weekPlan(), sched = !!wp && !D.active;
    const l2 = D.active ? 'Workout in progress: ' + D.active.dayName : D.sessions[0] ? `Last: ${D.sessions[0].dayName}` : 'Tap to start your first workout';
    // the full widget: which days of this week were trained (Monday first), the day planned for each weekday
    // (Sunday first, as the phone counts them) so it can show and start today's day by itself, and the running workout
    const days = [0, 0, 0, 0, 0, 0, 0]; D.sessions.forEach(s => { if (s.start >= ws) days[Math.min(6, Math.floor((s.start - ws) / 86400000))] = 1; });
    if (window.Sports && window.Sports.showMode() === 'goal') (D.sports || []).forEach(x => { if (x.t >= ws && window.Sports.forGoal(x)) days[Math.min(6, Math.floor((x.t - ws) / 86400000))] = 1; });     // v1.17
    const wd0 = new Date().getDay(), plan = [0, 1, 2, 3, 4, 5, 6].map(i => { const id = wp && (wp.by[i] || (i === wd0 ? wp.today : '')), d = id && S.getDay(id); return d ? { id: d.id, name: d.name, n: (d.items || []).length } : null; });      // 1.60: n exercises
    const data = { l1, l2, sched, n, goal: g, ws, days, mins: window.Out166 ? window.Out166.weekMins(ws) : [0, 0, 0, 0, 0, 0, 0], plan, last: D.sessions[0] ? D.sessions[0].dayName : '', w: D.active ? cardOf(D.active) : null };
    const sig = JSON.stringify(data); if (sig === lastWid) return; lastWid = sig;
    call('widgetData', sig);
  }

  // ---------------- gym reminders (need the weekly schedule) ----------------
  let lastRem = '';
  const gymOn = () => !window.Use || window.Use.gym();          // 1.48: what GymDay is used for (use.js)
  function remindersSync() {
    if (!has('remindersSet')) return;
    const wp = weekPlan(), days = [0, 1, 2, 3, 4, 5, 6].map(n => { const d = wp && wp.by[n] && S.getDay(wp.by[n]); return d ? d.name : ''; });          // 1.71: or the trainer's days
    const [h, m] = String(D.settings.remindAt || '17:00').split(':').map(Number);
    const cfg = JSON.stringify({ on: !!(D.settings.remind && wp) && gymOn(), mins: (h || 0) * 60 + (m || 0), days });          // 1.48: not with food only (use.js)
    if (cfg === lastRem) return; lastRem = cfg;
    call('remindersSet', cfg);
  }

  // ---------------- v1.20: the Food widget, supplement reminders and the evening protein reminder ----------------
  const pad2 = n => String(n).padStart(2, '0');
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  const t0Now = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  let lastFood = '', lastNudge = '', lastSupp = '';
  function foodNow() {
    const C = window.Calories, F = window.Food; if (!C || !F || !C.dayOf || !F.targets) return null;
    const t0 = t0Now(), d = C.dayOf(t0), tg = F.targets(t0);
    return { d, tg };
  }
  function foodSync() {
    if (!has('foodWidgetData')) return;
    const x = foodNow(); if (!x) return;
    const o = { day: dayKey(Date.now()), kcal: Math.round(x.d.eaten), kt: x.tg ? Math.round(x.tg.kcal) : 0, p: Math.round(x.d.protein * 10) / 10, pt: x.tg ? Math.round(x.tg.p) : 0 };
    const sig = JSON.stringify(o); if (sig === lastFood) return; lastFood = sig;
    call('foodWidgetData', sig);
  }
  const nudgeOn = () => (N3() ? D.settings.pNudge === true : D.settings.pNudge !== false) && !!(window.Calories && window.Calories.on());
  function nudgeSync() {
    if (!has('proteinNudgeSet')) return;
    const x = foodNow(); if (!x) return;
    const [h, m] = String(D.settings.pNudgeAt || '19:00').split(':').map(Number);
    const o = { on: nudgeOn() && !!(x.tg && x.tg.p > 0), mins: (h || 0) * 60 + (m || 0), day: x.d.food.length ? dayKey(Date.now()) : '', got: Math.round(x.d.protein), goal: x.tg ? Math.round(x.tg.p) : 0 };
    const sig = JSON.stringify(o); if (sig === lastNudge) return; lastNudge = sig;
    call('proteinNudgeSet', sig);
  }
  function suppSync() {
    if (!has('suppRemindSet') || !window.Supps || !window.Supps.reminders) return;
    const list = window.Supps.reminders(14).concat(window.Food && window.Food.mealReminders ? window.Food.mealReminders(2) : []).sort((a, b) => a.t - b.t), sig = JSON.stringify(list); if (sig === lastSupp) return; lastSupp = sig;      // 1.41: and meal reminders
    if (list.length && has('notifAllowed') && !call('notifAllowed') && !M.notifAsked) { M.notifAsked = true; S.saveMeta(); call('notifAsk'); }
    call('suppRemindSet', sig);
  }

  // ---------------- v1.25: the Today widget and the morning brief: one JSON for both (see Brief.java) ----------------
  // "day" is the day this was written on: readiness, what was eaten and "done" are only true for that day. "plan" is what is
  // known ahead (the planned workout and the calorie target of today and the seven days after), so the brief is right on a
  // morning when the app has not been opened yet. Readiness needs last night's sleep, so it is only ever said for "day".
  let lastToday = '', todayT = null;
  // 1.51: three notifications a day at most, all on to start with (Settings → Notifications): the morning one (readiness, last
  // night's sleep and the week's workouts, 7:30), a meal reminder on a day with no food logged by 2 pm (MealCheck.java), and the
  // evening one (the day's meals, and the workout or a reminder of it, 8:30 pm). "v": 2 in the data asks for their new words; with
  // it go "sl" (last night's sleep in minutes), "wkDone" / "wkGoal" / "wkEnd" (this week's workouts, the goal, when the week ends),
  // "nm" (meals and snacks today), "wmin" (minutes trained today) and "mOn" / "mMin" (the meal reminder). The evening protein
  // reminder is off unless it is switched on: the evening one says the protein.
  const N3 = () => window.__calm !== false && window.__notif3 !== false;
  // 1.73: the afternoon one comes every day (not only with no food logged) and says the one next
  // thing, the evening one always comes, and people are asked to turn notifications on (remind173.js). "r3" in the data asks the phone for that;
  // "fo" is false for someone who trains but hasn't logged a food for two weeks: their reminders are about the gym. window.__rem173 = false: as in 1.72.
  // 1.73.1: "rq" (unless "Every day" is switched on):
  // the two come only when something is missing. "lf" and "lw" are the last days with a food and with a workout, so the phone can tell also when GymDay
  // hasn't been opened for days (MealCheck.missing on Android, Words.missing on iPhone; missing() here says the same to the page).
  const R3 = () => N3() && window.__rem173 !== false, everyDay = () => D.settings.remAll === true;
  const minsOf = (v, def) => { const m = /^(\d\d):(\d\d)$/.exec(String(v || def)) || /^(\d\d):(\d\d)$/.exec(def); return Math.min(1439, (+m[1]) * 60 + (+m[2])); };
  const AT = { brief: () => (N3() ? '07:30' : '07:00'), wrap: () => (N3() ? '20:30' : '21:00'), meal: () => '14:00' };
  const mealChkOn = () => D.settings.mealChk !== false, mealChkMin = () => minsOf(D.settings.mealChkAt, AT.meal());
  const briefOn = () => D.settings.brief !== false;
  const briefMin = () => minsOf(D.settings.briefAt, AT.brief());
  // v1.27: the evening wrap-up (Wrap.java), on at 9 pm to start with
  const wrapOn = () => D.settings.wrap !== false;
  const wrapMin = () => minsOf(D.settings.wrapAt, AT.wrap());
  // 1.63 (spec 6): notifications in fresh words. The phone picks one of each list by the day of the year (list[dayOfYear % length]);
  // the first of each list is the wording up to 1.62, so a phone that ignores "wd" says what it always said. Only the words change:
  // the numbers, their order and what they mean never do. mt/mf = morning brief (title, nothing yet), et/en/er/ed = evening wrap-up
  // (title, no meals, no workout, rest day), mr = the meal reminder's title.
  const WD163 = {
    mt: ['Good morning', 'Morning', "Here's your day", 'Your morning brief', 'Today in GymDay'],
    mf: ["Tap for today's readiness and sleep", "Open GymDay for today's readiness", 'Your readiness is one tap away'],
    et: ['Your day in GymDay', 'Your day in short', 'Today, wrapped up', 'How today went', 'Day done'],
    en: ['No meals logged today. Add them before you sleep.', "Today's meals aren't in yet. Add them before bed.", 'Nothing logged for food today. A minute now keeps your week right.'],
    er: ['No workout today', 'No training today', 'A day off the gym'],
    ed: ['Rest day', 'Rest day: recover well', 'Rest day today'],
    mr: ['Log your first meal', 'Nothing logged yet today', 'What have you eaten so far?'],
  };
  // 1.73: more wordings, and those of the afternoon with something logged: ml = the lunch isn't in yet, ms = how the day stands
  const WD173 = {
    mr: WD163.mr.concat(['What did you have for lunch?', 'Quick one: what have you eaten today?']),
    ml: ['Time to add your lunch', 'What did you have for lunch?', 'Lunch isn’t in yet'],
    ms: ['Your day so far', 'So far today', 'Halfway through the day'],
    en: WD163.en.concat(['What did you eat today? A photo of dinner is a good start.']),
    // 1.73.1: the evening with nothing logged: nt = its title, nx = what to do about it
    nt: ['Nothing logged today', 'Today is still empty', 'Don’t lose today', 'One minute for today’s meals'],
    nx: ['Add what you ate before you sleep. A photo of dinner is a good start.', 'Two or three meals take a minute. Type them, say them or take a photo.', 'Your week stays right when no day is missing. Add today’s meals now.'],
  };
  function todayData(now) {
    now = now || Date.now();
    const C = window.Calories, F = window.Food, T = window.Today, R = window.Ready, d0 = new Date(now); d0.setHours(0, 0, 0, 0);
    const t0 = d0.getTime(), food = !!(C && C.on && C.on() && C.dayOf && F && F.targets), wp = gymOn() ? weekPlan(now) : null, sched = !!wp;
    const at = i => { const d = new Date(t0); d.setDate(d.getDate() + i); return d; };
    const kt = t => { if (!food) return 0; try { const tg = F.targets(t); return tg && tg.kcal > 0 ? Math.round(tg.kcal) : 0; } catch (e) { return 0; } };
    const plDay = d => { const id = wp && ((d.getTime() === t0 && wp.today) || wp.by[d.getDay()]); return (id && S.getDay(id)) || null; }, planned = d => { const day = plDay(d); return day ? day.name : ''; };
    const nd = gymOn() && T && T.nextDay ? T.nextDay() : null, done = D.sessions.some(s => s.start >= t0 && s.start < t0 + 86400000);
    const plan = {};
    for (let i = 0; i < 8; i++) { const d = at(i), pd = plDay(d), o = { w: planned(d), kt: kt(d.getTime()) }; if (pd) o.id = pd.id; if (!sched && nd) o.up = nd.name; plan[dayKey(d.getTime())] = o; }
    const o = { day: dayKey(now), kcal: 0, kt: kt(t0), done, next: '', when: '', plan, bOn: briefOn(), bMin: briefMin(), wOn: wrapOn(), wMin: wrapMin(), food, nf: 0 };
    if (food) {
      try { const dd = C.dayOf(t0); o.kcal = Math.round(dd.eaten || 0); o.p = Math.round(dd.protein || 0); o.nf = (dd.food || []).length; } catch (e) { }
      try { const tg = F.targets(t0); if (tg && tg.p > 0) o.pt = Math.round(tg.p); } catch (e) { }
    }
    const today = D.sessions.filter(s => s.start >= t0 && s.start < t0 + 86400000).map(s => s.dayName || 'Workout');      // v1.27: for the wrap-up
    if (today.length) o.wn = [...new Set(today)].join(' + ').slice(0, 60);
    try { const lf = today.length && window.Lifted171 ? window.Lifted171.day(t0) : ''; if (lf) o.wl = lf; } catch (e) { /* the line is left out */ }          // 1.71: "You lifted an elephant", under the workout
    if (N3()) {
      o.v = 2; o.mOn = mealChkOn() && (food || R3()); o.mMin = mealChkMin();
      if (R3()) {
        const two = now - 14 * 864e5, z = at(1).getTime(), last = (l, k) => { let t = 0; for (const e of l || []) if (e[k] > t && e[k] < z) t = e[k]; return t ? dayKey(t) : ''; };
        o.r3 = 1; o.fo = !gymOn() || (D.food || []).some(e => e.t >= two) || !D.sessions.some(s => s.start >= two); if (!everyDay()) o.rq = 1; o.lf = last(D.food, 't'); o.lw = last(D.sessions, 'start');
      }
      if (window.__v163 !== false) { o.wd = {}; const W = R3() ? Object.assign({}, WD163, WD173) : WD163; for (const k in W) o.wd[k] = W[k].slice(); }          // a copy each time: nothing that changes the data can change the lists
      try { const sl = window.Progress && window.Progress.sleepOf ? window.Progress.sleepOf(now) : null; if (sl && sl.min > 0) o.sl = Math.round(sl.min); } catch (e) { }
      try { const ws = A.weekStartOf(now), we = new Date(ws); we.setDate(we.getDate() + 7); o.wkGoal = gymOn() ? (D.settings.weekGoal == null ? 3 : +D.settings.weekGoal || 0) : 0; o.wkDone = A.doneIn(ws, Infinity); o.wkEnd = we.getTime(); } catch (e) { }
      if (food && F.occasions) try { o.nm = F.occasions(C.dayOf(t0).food).length; } catch (e) { }
      const mins = D.sessions.filter(s => s.start >= t0 && s.start < t0 + 86400000 && s.end > s.start).reduce((a, s) => a + Math.max(0, s.end - s.start - (s.paused || 0)), 0) / 60000; if (mins >= 1) o.wmin = Math.round(mins);
    }
    if (sched) {
      // the next planned day: today's when it is still to do, else the first one after today
      for (let i = done ? 1 : 0; i < 8; i++) { const d = at(i), w = planned(d); if (w) { o.next = w; o.when = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()]; break; } }
    } else if (nd) o.next = nd.name;
    try { const r = gymOn() && R && R.readiness ? R.readiness(now) : null; if (r) { o.ready = r.score; o.rword = r.advice; } } catch (e) { }
    try { if (window.Dayline178) Object.assign(o, window.Dayline178.forPhone(now)); } catch (e) { }          // 1.78 (97): yesterday in one sentence, for the morning
    try { if (window.Out166) o.x = window.Out166.x(now); } catch (e) { }          // 1.66: what the new look's widgets need beside this (out166.js)
    // 1.33 (38): the brief says when last night's sleep was in the safe or the danger zone
    try { const z = o.rword != null && window.Daily && window.Daily.zoneNow ? window.Daily.zoneNow('sleep') : ''; if (z) o.rword += z === 's' ? ' · sleep in the safe zone ✓' : ' · sleep in the danger zone ⚠'; } catch (e) { }
    return o;
  }
  function todaySync() {
    if (!has('todayData')) return;
    const sig = JSON.stringify(todayData());
    // 1.70: not over the sign-in page of a first start: once there is something of yours to tell about (a workout, a food), the phone asks, once
    const mine = window.__src170 === false ? sig !== lastToday : !!((D.sessions || []).length || (D.food || []).length);
    if (!R3() && mine && (briefOn() || wrapOn() || (N3() && mealChkOn())) && has('notifAllowed') && !call('notifAllowed') && !M.notifAsked) { M.notifAsked = true; S.saveMeta(); call('notifAsk'); }
    if (sig === lastToday) return; lastToday = sig;
    call('todayData', sig);
  }
  // readiness takes a moment to work out, so this one waits until the screens have been quiet for a second
  const todayLater = () => { clearTimeout(todayT); todayT = setTimeout(() => { todaySync(); recSync(); }, 1200); };

  // ---------------- 1.61: the Recovery widget (BodyWidget.java; RecoveryView on iPhone) ----------------
  // "g": each muscle group with how recovered it is now (%) and the hours until it is fully back; "dr": each day of the list
  // with how rested it is now (%), the hours until it is fully rested and its name; "nx": the day after the last one trained
  // (with no weekly plan, the one the widget is about). The widget lets each % rise evenly to 100 by its hours (GymDay's
  // estimate does, for one workout), so it stays right without the app opened; this is sent again when a % changes.
  let lastRec = '';
  function recData(now) {
    const P = window.Progress, F = window.BodyFig, I = window.Insights;
    if (!P || !P.recovery || !P.groupRecovery || !P.dayRest || !F || !F.GROUPS || !gymOn()) return null;
    const r = P.recovery(now), g = P.groupRecovery(r), h1 = x => Math.round((x || 0) * 10) / 10;
    const o = { t: now, g: F.GROUPS.map(x => [x, g[x].pct, h1(g[x].left)]), dr: {}, nx: '' };
    for (const d of D.days) {
      const p = P.dayRest(d, r); if (p == null) continue;
      let left = 0;
      for (const it of (d.items || [])) { const ex = S.getEx(it.ex); if (!ex || !I || !I.exAreas) continue; I.exAreas(ex).main.forEach(a => { left = Math.max(left, r.left[a] || 0); }); }
      o.dr[d.id] = [p, h1(left), String(d.name || 'Workout').slice(0, 60)];
    }
    if (D.days.length) { const last = D.sessions[0], i = last ? D.days.findIndex(d => d.id === last.dayId) : -1, wp = weekPlan(now); o.nx = wp && wp.me ? wp.today || wp.next : D.days[(i + 1) % D.days.length].id; }
    return o;
  }
  function recSync() {
    if (!has('recoveryData')) return;
    let o = null; try { o = recData(Date.now()); } catch (e) { o = null; }
    if (!o) return;
    const sig = JSON.stringify([o.g.map(x => x[1]), Object.keys(o.dr).map(k => [k, o.dr[k][0], o.dr[k][2]]), o.nx]);
    if (sig === lastRec) return; lastRec = sig;
    call('recoveryData', JSON.stringify(o));
  }

  // 1.66: what was logged from a widget or a notification: added now, and the day's new numbers go back to the widgets at once
  window.onWidgetLogs = () => { if (!has('widgetLogs') || !window.Out166) return; const r = window.Out166.logs(N); if (r) { foodSync(); suppSync(); nudgeSync(); todaySync(); } };
  if (has('widgetLogs')) setTimeout(() => window.onWidgetLogs(), 60);

  function syncAll() { workoutSync(); widgetSync(); remindersSync(); foodSync(); nudgeSync(); suppSync(); todayLater(); }
  let t = null; const queue = () => { clearTimeout(t); t = setTimeout(syncAll, 250); };
  if (N) {
    const save0 = S.save; S.save = function (now) { save0(now); queue(); };            // every change the screens make goes through here
    const after0 = A.afterRender; A.afterRender = name => { if (after0) after0(name); queue(); };
    setInterval(syncAll, 60000);
  }

  // ---------------- optional fingerprint lock ----------------
  let locked = false, enabling = false, pausedAt = 0;
  function lockNow() {
    if (!M.lock || !has('unlock') || !call('canLock')) return;
    locked = true;
    if (!$('#lock')) { const o = document.createElement('div'); o.id = 'lock'; o.className = 'lock'; o.innerHTML = `<div class="brand">Gym<span>Day</span></div><p class="muted">Locked</p><button class="btn primary" data-act="lockOpen">Unlock</button>`; document.body.appendChild(o); }
    call('unlock');
  }
  ACT.lockOpen = () => call('unlock');
  window.onUnlock = ok => {
    if (enabling) { enabling = false; if (ok) { M.lock = true; S.saveMeta(); toast('Fingerprint lock is on'); } else toast('Not turned on'); if (A.inSettings()) A.rerender(); return; }
    if (ok) { locked = false; const o = $('#lock'); if (o) o.remove(); }
  };
  const back0 = window.appBack; window.appBack = () => (locked ? false : back0());
  const pause0 = window.appPause; window.appPause = () => { pausedAt = Date.now(); if (pause0) pause0(); };
  const resume0 = window.appResume; window.appResume = () => {
    if (resume0) resume0();
    window.onWidgetLogs();
    if (M.lock && !locked && pausedAt && Date.now() - pausedAt > 60000) lockNow();
    if (N && A.inSettings() && $('#sheet').classList.contains('hidden')) A.rerender();      // back from the phone's own settings
  };

  // ---------------- the rows these add to Settings → Extras ----------------
  function settingsRows() {
    if (!N) return '';
    const sw = (bind, on, title, sub, off) => `<div class="row" style="padding:6px 0"><div class="grow">${title}<div class="xs dim">${sub}</div></div><input type="checkbox" data-bind="${bind}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''} style="width:22px;height:22px"></div>`;
    let h = '';
    if (has('workoutCard')) {
      h += sw('optLockNote', M.lockNote !== false, 'Workout on the lock screen', 'Gym time, the current exercise and buttons to tick a set, go to the next exercise and pause. On Android 16 it also shows in the capsule at the top: tap the capsule for the buttons.');
      const cap = has('capsuleState') ? call('capsuleState') : 'na';
      if (M.lockNote !== false && cap === 'no') h += `<div class="row" style="padding:2px 0 8px"><span class="xs grow" style="color:var(--red)">The capsule is switched off for GymDay on this phone.</span><button class="btn sm" data-act="capsuleFix">Turn on</button></div>`;
      else if (M.lockNote !== false && cap === 'yes') h += `<div class="row" style="padding:2px 0 8px"><span class="xs dim grow">Capsule not showing? On a OnePlus it is off for new apps: open the phone's Settings, Notifications &amp; Quick Settings, Live Alerts, and turn on "Show Live Updates on Live Alerts" for GymDay.</span><button class="btn sm" data-act="capsuleFix">Open</button></div>`;
    }
    if (has('remindersSet')) {
      const wp = weekPlan(), ok = !!wp;
      h += sw('optRemind', !!D.settings.remind && ok, 'Gym reminders', ok ? (wp.me ? 'A notification on the days you train' : 'A notification on your planned gym days') : 'Turn on the weekly schedule first', !ok);
      if (D.settings.remind && ok) h += `<div class="row" style="padding:0 0 8px"><span class="small grow">Remind me at</span><input class="input" type="time" data-bind="remindAt" value="${esc(D.settings.remindAt || '17:00')}" style="width:136px"></div>`;
    }
    if (has('proteinNudgeSet') && window.Calories && window.Calories.on()) {          // v1.20
      h += sw('optPNudge', nudgeOn(), 'Evening protein reminder', 'If food is logged and protein is 10 g or more short of your target, a notification says how much is left');
      if (nudgeOn()) h += `<div class="row" style="padding:0 0 8px"><span class="small grow">Remind me at</span><input class="input" type="time" data-bind="pNudgeAt" value="${esc(D.settings.pNudgeAt || '19:00')}" style="width:120px"></div>`;
    }
    if (has('suppRemindSet') && window.Calories && window.Calories.on() && window.Food && window.Food.mealTimes) {          // 1.41
      const T = window.Food.mealTimes(), at = m => window.Food.hhmm(T[m]);
      h += sw('optMealRem', !!D.settings.mealRem, 'Meal reminders', `If breakfast, lunch or dinner isn’t logged an hour after you usually have it: about ${at('b')}, ${at('l')} and ${at('d')}`);
    }
    if (has('todayData') && N3()) h += `<div class="list-item tap nt-link" data-act="setGo" data-p="notifs" style="padding:8px 0"><div class="grow">Notifications<div class="xs dim">${R3() ? everyDay() ? 'Morning, afternoon and evening' : 'Morning, and when nothing is logged' : 'Morning, a meal reminder and the evening summary'}: ${[briefOn(), mealChkOn(), wrapOn()].filter(Boolean).length} of 3 on</div></div><span class="chev">›</span></div>`;
    else if (has('todayData')) {                                                              // v1.25
      h += sw('optBrief', briefOn(), 'Morning brief', "One notification each morning: today's workout, your calorie target and, once GymDay has last night's sleep, your readiness");
      if (briefOn()) h += `<div class="row" style="padding:0 0 8px"><span class="small grow">Send it at</span><input class="input" type="time" data-bind="briefAt" value="${esc(D.settings.briefAt || '07:00')}" style="width:120px"></div>`;
      h += sw('optWrap', wrapOn(), 'Evening wrap-up', "One notification each evening: today's workout, calories and protein, and what is on tomorrow. On a day with nothing logged, a reminder to add the day's food");
      if (wrapOn()) h += `<div class="row" style="padding:0 0 8px"><span class="small grow">Send it at</span><input class="input" type="time" data-bind="wrapAt" value="${esc(D.settings.wrapAt || '21:00')}" style="width:120px"></div>`;
    }
    const supRem = !!(window.Supps && window.Supps.reminders && window.Supps.reminders(14).length), pRem = has('proteinNudgeSet') && nudgeOn(), bRem = has('todayData') && (briefOn() || wrapOn());      // v1.20, v1.25
    if (has('notifAllowed') && !call('notifAllowed') && ((has('workoutCard') && M.lockNote !== false) || (D.settings.remind && weekPlan()) || supRem || pRem || bRem))
      h += `<div class="row" style="padding:2px 0 8px"><span class="xs grow" style="color:var(--red)">Notifications are switched off for GymDay on this phone, so ${[has('workoutCard') && M.lockNote !== false ? 'the workout on the lock screen' : '', D.settings.remind && D.settings.schedule ? 'gym reminders' : '', supRem ? 'supplement reminders' : '', pRem ? 'the protein reminder' : '', bRem ? 'the morning brief' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1')} can't show.</span><button class="btn sm" data-act="notifFix">Turn on</button></div>`;
    if (has('canLock')) { const can = !!call('canLock'); h += sw('optLock', !!M.lock && can, 'Fingerprint lock', can ? 'Ask for your fingerprint or the phone\'s PIN when GymDay opens' : 'Set a screen lock on this phone first', !can); }
    return h;
  }
  document.addEventListener('change', e => {
    const el = e.target, b = el.dataset.bind;
    if (b === 'optLockNote') { M.lockNote = el.checked; S.saveMeta(); lastW = lastW === 'none' ? 'none' : ''; workoutSync(); }
    else if (b === 'optRemind') {
      D.settings.remind = el.checked; S.save();
      if (el.checked && has('notifAllowed') && !call('notifAllowed')) call('notifAsk');
      A.rerender(); remindersSync();
    }
    else if (b === 'remindAt') { D.settings.remindAt = el.value || '17:00'; S.save(); remindersSync(); }
    else if (b === 'optMealRem') { D.settings.mealRem = el.checked; S.save(); if (el.checked && has('notifAllowed') && !call('notifAllowed')) call('notifAsk'); A.rerender(); suppSync(); }
    else if (b === 'optPNudge') { D.settings.pNudge = el.checked; S.save(); if (el.checked && has('notifAllowed') && !call('notifAllowed')) call('notifAsk'); A.rerender(); nudgeSync(); }
    else if (b === 'pNudgeAt') { D.settings.pNudgeAt = /^\d\d:\d\d$/.test(el.value) ? el.value : '19:00'; S.save(); nudgeSync(); }
    else if (b === 'optBrief') { D.settings.brief = el.checked; S.save(); if (el.checked && has('notifAllowed') && !call('notifAllowed')) call('notifAsk'); A.rerender(); todaySync(); }
    else if (b === 'briefAt') { D.settings.briefAt = /^\d\d:\d\d$/.test(el.value) ? el.value : AT.brief(); S.save(); todaySync(); if (el.closest('.nt-card')) A.rerender(); }
    else if (b === 'optMealChk') { D.settings.mealChk = el.checked; S.save(); if (el.checked && has('notifAllowed') && !call('notifAllowed')) call('notifAsk'); A.rerender(); todaySync(); }
    else if (b === 'mealChkAt') { D.settings.mealChkAt = /^\d\d:\d\d$/.test(el.value) ? el.value : AT.meal(); S.save(); todaySync(); A.rerender(); }
    else if (b === 'optYday') { if (el.checked) delete D.settings.yday; else D.settings.yday = false; S.save(); A.rerender(); todaySync(); }          // 1.78 (97)
    else if (b === 'optRemAll') { if (el.checked) D.settings.remAll = true; else delete D.settings.remAll; S.save(); A.rerender(); todaySync(); }          // 1.73.1
    else if (b === 'optWrap') { D.settings.wrap = el.checked; S.save(); if (el.checked && has('notifAllowed') && !call('notifAllowed')) call('notifAsk'); A.rerender(); todaySync(); }
    else if (b === 'wrapAt') { D.settings.wrapAt = /^\d\d:\d\d$/.test(el.value) ? el.value : AT.wrap(); S.save(); todaySync(); if (el.closest('.nt-card')) A.rerender(); }
    else if (b === 'optLock') {
      if (el.checked) { enabling = true; el.checked = false; call('unlock'); }      // prove the fingerprint works before locking the app with it
      else { M.lock = false; S.saveMeta(); toast('Fingerprint lock is off'); }
    }
  });

  // 1.51: Settings → Notifications: the three, each with its switch and its time
  function notifPage() {
    if (!N3() || !has('todayData')) return '';
    const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), food = !!(window.Calories && window.Calories.on && window.Calories.on());
    const card = (icon, title, sub, bind, on, at, mins, off, more) => `<div class="card nt-card${on && !off ? '' : ' nt-off'}"><div class="row"><span class="nt-ic" aria-hidden="true">${icon}</span><div class="grow nt-t">${title}</div><input type="checkbox" data-bind="${bind}" aria-label="${title}" ${on && !off ? 'checked' : ''} ${off ? 'disabled' : ''}></div>
      <div class="small muted nt-s">${sub}</div>${on && !off ? `<label class="nt-time"><span aria-hidden="true">🕒</span><span>${esc(A.clockOf(Math.floor(mins / 60), mins % 60, 12))}</span><input type="time" data-bind="${at}" value="${hhmm(mins)}" aria-label="${title}: the time, now ${esc(A.clockOf(Math.floor(mins / 60), mins % 60, 12))}"></label>${more || ''}` : ''}</div>`;
    const PU = window.Push178, blocked = has('notifAllowed') && !call('notifAllowed') && (briefOn() || wrapOn() || mealChkOn() || (PU && PU.card() && PU.wants())), foodNow = R3() && food && todayData().fo;
    return `<p class="small muted" style="margin:0 4px 12px">${PU && PU.card() ? 'GymDay’s own: up to three a day' : 'Up to three a day'}. Tap a time to change it.</p>
      ${blocked ? `<div class="card nt-warn" id="ntBlocked"><div class="small"><b>Notifications are switched off for GymDay on this phone.</b> Nothing below can show until they are on.</div><button class="btn primary block mt8" data-act="notifFix">Turn on notifications</button></div>` : ''}
      ${card('☀️', 'Morning', window.Dayline178 && window.Dayline178.on() ? 'Yesterday in one sentence, then readiness, last night’s sleep and your workouts this week' : 'Readiness, last night’s sleep and your workouts this week', 'optBrief', briefOn(), 'briefAt', briefMin(), false,
        window.Dayline178 ? `<label class="row nt-more"><span class="grow">Start with yesterday in one sentence</span><input type="checkbox" data-bind="optYday" ${window.Dayline178.on() ? 'checked' : ''}></label>` : '')}
      ${R3() ? card('🍽', 'Afternoon', everyDay() ? gymOn() ? food ? 'What to do next: add your lunch, or the workout still to come' : 'What to do next: the workout still to come' : 'What to add next, and what is left of the day' : foodNow ? 'Only when nothing was logged yesterday, and nothing yet today' : 'Only after three days without a workout, and not on a rest day', 'optMealChk', mealChkOn(), 'mealChkAt', mealChkMin())
      : card('🍽', 'Meal reminder', food ? 'Only on days with no food logged by this time' : 'Needs food logging: Settings → Food → Calories', 'optMealChk', mealChkOn(), 'mealChkAt', mealChkMin(), !food)}
      ${card('🌙', 'Evening', R3() && !everyDay() ? foodNow ? 'Only when nothing is logged that day' : 'Only when a workout is missing, and not on a rest day' : R3() ? !gymOn() ? 'The day’s meals, and what is still missing' : food ? 'The day’s meals and your workout, and what is still missing' : 'Your workout, and what is next' : 'The day’s meals, and your workout or a reminder of it', 'optWrap', wrapOn(), 'wrapAt', wrapMin())}
      ${R3() && (mealChkOn() || wrapOn()) ? `<div class="card nt-card"><div class="row"><span class="nt-ic" aria-hidden="true">📅</span><div class="grow nt-t">Every day</div><input type="checkbox" data-bind="optRemAll" aria-label="Afternoon and evening every day" ${everyDay() ? 'checked' : ''}></div><div class="small muted nt-s">Also when you’ve logged: what to do next in the afternoon, and how your day went in the evening</div></div>` : ''}
      ${PU ? PU.card() : ''}
      ${R3() && has('notifTest') && !blocked ? '<button type="button" class="n-link rm3-one" data-act="notifOne">Show me one now</button>' : ''}
      <p class="xs dim" style="margin:12px 6px 0">Gym-day, protein and supplement reminders are separate: Settings → More features.</p>`;
  }
  ACT.notifOne = () => { lastToday = ''; todaySync(); call('notifTest'); toast('Sent. Swipe down from the top to see it.'); };          // 1.73
  window.Native = { R3, everyDay, on: { brief: briefOn, meal: mealChkOn, wrap: wrapOn }, at: { brief: briefMin, meal: mealChkMin, wrap: wrapMin }, notifPage, settingsRows, todayData, weekPlan, changed: () => { remindersSync(); widgetSync(); foodSync(); nudgeSync(); suppSync(); todayLater(); } };
  if (N) { syncAll(); lockNow(); }
  try { const id = has('pendingStart') ? call('pendingStart') : ''; if (id) setTimeout(() => window.onWidgetStart(id === '-' ? '' : id), 500); } catch (e) { }
  try { const to = has('pendingGo') ? call('pendingGo') : ''; if (to) setTimeout(() => window.onShortcut(to), 500); } catch (e) { }
})();
