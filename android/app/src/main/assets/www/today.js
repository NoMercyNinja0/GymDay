/* GymDay 1.22 · the Today page and the + button.
   Today (the first tab, where Days was; your days are still on it): the day at a glance in rings: calories eaten against the
   target, protein, what was burnt, last night's sleep, how recovered the muscles are, the week's workouts, and the next workout
   with Start. Every ring and number opens what is behind it. Built from what the other modules already work out
   (Calories.dayOf, Food.targets, Progress.sleepOf / recovery, App.doneIn), so the numbers are the same everywhere.
   The + button floats above the bottom bar on every tab: food, a meal photo, a barcode, eating out, an activity, body weight,
   sleep, or starting a workout, each one tap away. */
(function () {
  const A = window.App, S = window.Store;
  if (!A) return;
  const { $, esc, ACT, VIEWS } = A, D = S.data;
  const st = () => D.settings;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const hm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ' ' + r : ''}` : `${r} min`; };
  let rid = 0;

  // a ring: how much of a target is filled (0 to 1); `cls` picks its colours (tr-kcal, tr-p, tr-sleep, tr-rec, tr-week)
  function ring(p, size, w, cls) {
    const r = (size - w) / 2, c = size / 2, C = 2 * Math.PI * r, k = Math.max(0, Math.min(1, +p || 0)), id = 'trg' + (++rid);
    return `<svg class="tring ${cls || ''}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="tr-a"/><stop offset="1" class="tr-b"/></linearGradient></defs>
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" class="tr-track" stroke-width="${w}"/>
      ${k > 0 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${w}" stroke-linecap="round" class="tr-arc ring-g" style="--c:${C.toFixed(1)};--k:${(C * k).toFixed(1)}" stroke-dasharray="${(C * k).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>` : ''}</svg>`;
  }

  // ---------------- the week's workouts and the streak (the same counting as the weekly goal card) ----------------
  function week() {
    const g = st().weekGoal == null ? 3 : +st().weekGoal || 0, now = Date.now();
    const n = A.doneIn(A.weekStartOf(now), Infinity);
    let streak = g && n >= g ? 1 : 0;
    if (g) for (let b = 1; b < 520; b++) { if (A.doneIn(A.weekStartOf(now, b), A.weekStartOf(now, b - 1)) >= g) streak++; else break; }
    return { g, n, streak };
  }
  // ---------------- the next workout: today's day in the weekly plan, else the day after the last one trained ----------------
  // 1.51: the person can choose it themselves (Change on the Next workout card). The choice comes before everything below and stays until
  // that workout is done: settings.nextPick = { id, at }.
  function picked() {
    const pk = st().nextPick; if (!pk || pk.id == null) return null;
    const d = D.days.find(x => String(x.id) === String(pk.id));
    if (!d || D.sessions.some(x => String(x.dayId) === String(pk.id) && x.start >= pk.at)) { delete st().nextPick; return null; }      // done (or the day is gone): back to working it out
    return d;
  }
  function nextDay() {
    if (!D.days.length) return null;
    if (window.__calm !== false) { const pk = picked(); if (pk) return pk; }
    // 1.39 (64): a running program says what is next (Today said "Shoulders & arms" under the program's "Next: Push")
    const T = window.Trainer, w = T && T.where && (!T.on || T.on()) ? T.where() : null;
    if (w && !w.done && w.day) return w.day;
    if (st().schedule) { const id = (st().week || {})[new Date().getDay()]; return (id && S.getDay(id)) || null; }
    const last = D.sessions[0], i = last ? D.days.findIndex(d => d.id === last.dayId) : -1;
    return D.days[(i + 1) % D.days.length];
  }
  const trainedToday = () => D.sessions.find(s => s.start >= day0(Date.now())) || null;

  // ---------------- the hero: food and burn in rings ----------------
  function hero() {
    const C = window.Calories, F = window.Food;
    if (!C || !C.on || !C.on()) return '';
    const t0 = day0(Date.now()), d = C.dayOf(t0), tg = F && F.targets ? F.targets(t0) : null;
    const goal = tg ? tg.kcal : (C.goalKcal ? C.goalKcal() : 0), left = goal ? goal - d.eaten : 0;
    const pG = tg && tg.p ? tg.p : 0, p = Math.round(d.protein || 0);
    const side = [
      `<div class="th-row"><span class="th-mini">${ring(pG ? p / pG : 0, 38, 5, 'tr-p')}</span><div class="grow"><div class="th-v"><b>${n0(p)}</b> g protein${window.Daily && window.Daily.zoneMark ? window.Daily.zoneMark('protein') : ''}</div>${pG ? `<div class="th-sub">${p >= pG ? (window.Daily && window.Daily.zoneMark ? 'target reached' : 'target reached ✓') : `of ${n0(pG)} g`}</div>` : ''}</div></div>`,
      `<div class="th-row"><span class="th-mini th-ic" aria-hidden="true">🔥</span><div class="grow"><div class="th-v"><b>${n0(d.burnt)}</b> burnt</div><div class="th-sub">${d.watch ? 'from your watch' : d.base != null ? ((d.ws || []).length || (d.sp || []).length ? 'everyday + workouts' : 'everyday burn') : 'workouts and activities'}</div>${d.act && d.act.steps ? `<div class="th-sub" id="thSteps">${n0(d.act.steps)} steps</div>` : ''}</div></div>`,
    ].join('');
    return `<div class="card tap today-hero" id="kcCard" data-act="openCalories">
      <div class="th-main"><div class="th-ring">${ring(goal ? d.eaten / goal : 0, 132, 12, 'tr-kcal')}<div class="th-c"><div class="th-n countup">${n0(d.eaten)}</div><div class="th-l">kcal eaten</div></div></div>
        <div class="th-side">${side}</div></div>
      ${window.Odd && window.Odd.today().length ? `<div class="th-odd small">⚠ ${window.Odd.today().length === 1 ? 'One food' : window.Odd.today().length + ' foods'} to check on the Food tab: the number looks unusual ›</div>` : ''}
      <div class="row th-foot"><div class="grow small">${goal ? (left >= 0 ? `<b>${n0(left)}</b> kcal left of ${n0(goal)}` : `<b>${n0(-left)}</b> kcal over ${n0(goal)}`) : 'No daily target yet: set one on the Food tab'}</div><button class="btn sm" data-act="kcAddHome">+ Food</button></div></div>`;
  }

  // Food tracking off: the big ring is the week's workouts against the goal (the same words as the weekly goal card had)
  function trainHero() {
    const w = week(); if (!w.g || unsetGoal()) return '';
    const last = D.sessions[0], left = w.g - w.n, done = w.n >= w.g;
    const side = [
      `<div class="th-row"><span class="th-mini th-ic" aria-hidden="true">🔥</span><div class="grow"><div class="th-v"><b>${w.streak}</b> week${w.streak === 1 ? '' : 's'} in a row</div><div class="xs muted">${w.streak ? 'goal reached each week' : 'reach the goal to start one'}</div></div></div>`,
      last ? `<div class="th-row"><span class="th-mini th-ic" aria-hidden="true">🏋</span><div class="grow" style="min-width:0"><div class="th-v ellipsis"><b class="th-s">${esc(last.dayName || 'Workout')}</b></div><div class="xs muted">last workout · ${esc(A.sinceText ? A.sinceText(last.start) : A.fmtDate(last.start))}</div></div></div>` : '',
    ].join('');
    return `<div class="card tap today-hero goal" id="weekHero" data-act="goalEdit">
      <div class="th-main"><div class="th-ring">${ring(w.n / w.g, 132, 12, done ? 'tr-p' : 'tr-kcal')}<div class="th-c"><div class="th-n">${w.n}<span class="th-of"> / ${w.g}</span></div><div class="th-l">this week</div></div></div>
        <div class="th-side">${side}</div></div>
      <div class="row th-foot"><div class="grow"><div class="title">${done ? 'Weekly goal reached 🎉' : `${left} more workout${left > 1 ? 's' : ''} this week`}</div><div class="small muted mt4">Goal: ${w.g} a week${w.streak ? ` · 🔥 ${w.streak} week${w.streak > 1 ? 's' : ''} in a row` : ''}</div></div><span class="chev">›</span></div></div>`;
  }

  // 1.47.1 (2): no workout yet and no weekly goal chosen: the tile asks for one (it showed "0 of 3 · first week · the goal starts
  // Monday", a goal nobody had set). Food tracking off: no big ring for it either, the tile asks
  const unsetGoal = () => window.__calm !== false && st().weekGoal == null && !D.sessions.length;
  // ---------------- small ring tiles: sleep, recovery, the week ----------------
  function tiles(noWeek) {
    const P = window.Progress, C = window.Calories, out = [], zm = k => (window.Daily && window.Daily.zoneMark ? window.Daily.zoneMark(k) : '');      // 1.33 (37): ✓ or ⚠
    if (P && P.sleepOf && st().recovery !== false) {
      const sl = P.sleepOf(day0(Date.now())), need = P.sleepNeed ? P.sleepNeed(C && C.ageNow ? C.ageNow() : 0) : 7;
      out.push(`<button class="tt" data-act="${sl ? 'openRecovery' : 'todaySleep'}" id="ttSleep">${ring(sl ? sl.min / (need * 60) : 0, 46, 6, 'tr-sleep')}<span class="tt-b"><span class="k2">${window.__calm !== false ? 'Sleep and recovery' : 'Sleep'}</span><span class="tt-v">${sl ? hm(sl.min) + zm('sleep') : 'Add'}</span><span class="xs muted">${sl ? `need ${need} h` : 'last night'}</span></span></button>`);
    }
    const rd = window.Ready ? window.Ready.readiness() : null;
    // v1.23: the readiness score takes the place of the plain recovery average (the muscles are one part of it)
    if (rd) out.push(`<button class="tt" data-act="readyOpen" id="ttReady">${ring(rd.score / 100, 46, 6, 'tr-ready rd-' + rd.tone)}<span class="tt-b"><span class="k2">Readiness</span><span class="tt-v">${rd.score}${zm('ready')}</span><span class="xs muted ellipsis">${esc(rd.advice.toLowerCase())}</span></span></button>`);
    else if (P && P.recovery && st().recovery !== false && D.sessions.length) {
      const g = P.groupRecovery(P.recovery()), all = Object.keys(g), avg = all.length ? Math.round(all.reduce((a, x) => a + g[x].pct, 0) / all.length) : 100;
      const low = all.slice().sort((a, b) => g[a].pct - g[b].pct)[0];
      out.push(`<button class="tt" data-act="openRecovery" id="ttRec">${ring(avg / 100, 46, 6, 'tr-rec')}<span class="tt-b"><span class="k2">Recovery</span><span class="tt-v">${avg}%</span><span class="xs muted ellipsis">${low && g[low].pct < 100 ? `${esc(low)} ${g[low].pct}%` : 'all fresh'}</span></span></button>`);
    }
    const w = week(), left = w.g - w.n;
    if (unsetGoal() && !noWeek) out.push(`<button class="tt goal" data-act="goalEdit" id="ttWeek">${ring(0, 46, 6, 'tr-week')}<span class="tt-b"><span class="k2">Workouts</span><span class="tt-v tt-set">Set a goal</span><span class="xs muted">how many a week</span></span></button>`);
    else if (w.g && !noWeek) out.push(`<button class="tt goal" data-act="goalEdit" id="ttWeek">${ring(w.n / w.g, 46, 6, w.n >= w.g ? 'tr-p' : 'tr-week')}<span class="tt-b"><span class="k2">Workouts</span><span class="tt-v">${w.n} <span class="tt-of">of</span> ${w.g}</span><span class="xs muted">${left > 0 ? (A.firstWeekShort && A.firstWeekShort(Date.now(), left) ? `first week<br><span class="dim">the goal starts Monday</span>` : `${left} more to go<br><span class="dim">${A.weekDaysLeft && A.weekDaysLeft(Date.now()) === 1 ? 'last day' : `${A.weekDaysLeft ? A.weekDaysLeft(Date.now()) : 7} days left`}</span>`) : 'this week 🎉'}</span></span></button>`);
    return out.length ? `<div class="tts tts-${out.length}">${out.join('')}</div>` : '';
  }
  // 1.33 (9): the Sleep tile with nothing for last night: hours on a slider and Save, right here (the rest is one tap away)
  // 1.35.2 (60): and, with a watch, from this sheet too: 📷 its app's sleep screenshots (up to 10, read together, as on Recovery)
  // or ⌚ last night from the watch now (Health Connect; Apple Health on the iPhone), or how to set that up when it isn't yet
  const wOn = () => !window.Watch || window.Watch.on();          // off = no watch (watch.js)
  ACT.todaySleep = () => {
    const P = window.Progress, C = window.Calories;
    if (!P || !P.saveSleep) { A.go('recovery'); if (ACT.rcSleepForm) setTimeout(() => ACT.rcSleepForm(), 60); return; }
    const need = P.sleepNeed ? P.sleepNeed(C && C.ageNow ? C.ageNow() : 0) : 7, shots = wOn() && !!ACT.rcSleepShots, watch = wOn() && !!(window.HealthAuto || ACT.sleepWatch);
    // 1.36 (9): it starts on your usual night (the last 7 nights with sleep, to the quarter hour), not on what you need, so Save
    // without moving it doesn't log a perfect night; and it moves in 15 minutes
    const t0 = day0(Date.now()), past = []; for (let i = 0; i < 8; i++) { const s = P.sleepOf(t0 - i * 864e5); if (s && s.min > 0) past.push(s.min); if (past.length >= 7) break; }
    const start = past.length ? Math.min(12, Math.max(3, Math.round(past.reduce((a, b) => a + b, 0) / past.length / 15) / 4)) : need;
    A.openSheet(`<h2>Last night's sleep</h2><p class="small muted">How long did you sleep? Time asleep, not only in bed.</p>
      <div class="row mt12" style="gap:12px;align-items:center"><input type="range" id="tdSl" min="3" max="12" step="0.25" value="${start}" class="grow" aria-label="Hours asleep"><b id="tdSlV" style="min-width:76px;text-align:right">${hm(start * 60)}</b></div>
      ${shots || watch ? `<div class="row mt12" id="tdSlW" style="gap:8px">${shots ? '<button class="btn sm grow" data-act="todaySleepShots" id="tdSlShots">📷 Screenshots</button>' : ''}${watch ? '<button class="btn sm grow" data-act="todaySleepWatch" id="tdSlWatch">⌚ From your watch</button>' : ''}</div>
      <p class="xs dim mt8" id="tdSlNote" role="status">${shots ? 'Up to 10 screenshots of your watch app’s sleep, read together.' : 'Last night’s sleep from your watch.'}</p>` : ''}
      <div class="row mt16"><button class="btn grow" data-act="todaySleepMore">Bedtime and more</button><button class="btn primary grow" data-act="todaySleepSave">Save</button></div>`,
      sh => { const i = sh.querySelector('#tdSl'), o = sh.querySelector('#tdSlV'); if (i && o) i.addEventListener('input', () => { o.textContent = hm(+i.value * 60); }); });
  };
  // 📷: the screenshots are picked with this sheet still open (back here if none are picked); what was read opens in its place
  ACT.todaySleepShots = () => { if (ACT.rcSleepShots) ACT.rcSleepShots(); };
  // ⌚: last night now, from the watch; not set up yet (or no watch connection on this phone): the watch's own page says how
  let swBusy = false;
  ACT.todaySleepWatch = async () => {
    const HA = window.HealthAuto, P = window.Progress, t0 = day0(Date.now());
    if (!HA || !HA.on || !HA.on() || !HA.night) { A.closeSheet(); if (ACT.sleepWatch) ACT.sleepWatch(); else { A.go('recovery'); } return; }
    if (swBusy) return; swBusy = true;
    const b = $('#tdSlWatch'); if (b) { b.disabled = true; b.textContent = 'Asking Health Connect…'; }
    let r = null; try { r = await HA.night(t0); } catch (e) { r = null; } finally { swBusy = false; }
    const sl = P && P.sleepOf ? P.sleepOf(t0) : null, here = $('#tdSlWatch');
    if (sl) { if (here) A.closeSheet(); A.glowNext = ['#ttSleep']; A.rerender(); window.toast(`From your watch · ${hm(sl.min)}`); return; }
    if (!here) return;                                                    // the sheet was closed meanwhile
    here.disabled = false; here.textContent = '⌚ Try again';
    const note = $('#tdSlNote'); if (note) note.textContent = !r || !r.ok ? 'Health Connect didn’t answer. Try again in a moment.'
      : 'Health Connect has no sleep from your watch for last night yet. Open your watch’s app so it syncs, then try again, or add 📷 Screenshots.';
  };
  ACT.todaySleepSave = () => {
    const i = $('#tdSl'), P = window.Progress; if (!i || !P || !P.saveSleep) return;
    const min = Math.round(+i.value * 60); P.saveSleep(min); A.closeSheet(); A.glowNext = ['#ttSleep']; A.rerender(); window.toast(`Sleep saved · ${hm(min)}`);
  };
  ACT.todaySleepMore = () => { A.closeSheet(); A.go('recovery'); if (ACT.rcSleepForm) setTimeout(() => ACT.rcSleepForm(), 60); };

  // ---------------- the next workout ----------------
  function nextCard() {
    if (D.active || !D.days.length || st().schedule) return '';              // a running workout has its own card; a weekly plan has "Today"
    // 1.35.2: not before the first workout (it only repeated the first day card below); after today's workout it says what is
    // next time, with no Start (it pushed a second workout the same day); readiness only when its tile is hidden
    if (!D.sessions.length && window.__calm !== false) return '';
    const d = nextDay(); if (!d) return '';
    const done = trainedToday(), stt = S.dayStats(d.id), H = window.Home, tilesOff = !!(H && H.home && H.home().hide.includes('tiles'));
    // 1.65.2: Start sits beside the workout's name,
    // above the bar on a phone as the app opens, with Change under it, and the card is shorter
    if (window.__calm !== false) {
      const go = done ? '' : `<button class="btn primary nx-go" data-act="startNext" data-id="${esc(d.id)}" aria-label="Start workout: ${esc(d.name)}"><svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M1.5 1.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L2.7.9a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>Start</button>`;
      const ch = D.days.length > 1 ? `<button class="${done ? 'btn sm' : 'nx-ch'}" data-act="nextPickOpen" id="nextChange" aria-label="Change the next workout">Change${done ? '' : ' ›'}</button>` : '';
      return `<div class="card today-next nx" id="nextCard"><div class="row"><div class="grow" style="min-width:0"><div class="k2">${done ? 'Done today ✓ · next time' : 'Next workout'}</div><div class="title nx-t">${esc(d.name)}</div>
      <div class="xs muted mt4">${d.items.length} exercise${d.items.length === 1 ? '' : 's'}${stt.count ? ` · last ${A.fmtDate(stt.last)}` : ' · not done yet'}</div>${tilesOff ? rdLine() : ''}</div>
      ${go || ch ? `<div class="nx-r">${go}${ch}</div>` : ''}</div></div>`;
    }
    return `<div class="card today-next" id="nextCard"><div class="row"><div class="grow" style="min-width:0"><div class="k2">${done ? 'Done today ✓ · next time' : 'Next workout'}</div><div class="title ellipsis">${esc(d.name)}</div>
      <div class="xs muted mt4">${d.items.length} exercise${d.items.length === 1 ? '' : 's'}${stt.count ? ` · last ${A.fmtDate(stt.last)}` : ' · not done yet'}</div>${tilesOff || window.__calm === false ? rdLine() : ''}</div>
      ${window.__calm !== false ? (D.days.length > 1 ? `<button class="btn sm nd-change" data-act="nextPickOpen" id="nextChange" aria-label="Change the next workout">Change</button>` : '') : `<button class="btn sm ${done ? '' : 'primary'}" data-act="startNext" data-id="${esc(d.id)}">Start ▶</button>`}</div>
      ${window.__calm !== false && !done ? `<button class="btn primary block mt12" data-act="startNext" data-id="${esc(d.id)}">Start workout</button>` : ''}</div>`;
  }
  // 1.51: choosing the next workout day. The days in a list, the one that is next marked; "Choose day" keeps it until that workout is done.
  ACT.nextPickOpen = () => {
    const cur = nextDay(), has = !!picked();
    const one = d => { const stt = S.dayStats(d.id), on = !!cur && String(cur.id) === String(d.id);
      return `<button class="nd${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="nextPickSel" data-id="${esc(d.id)}"><span class="grow"><span class="nd-n ellipsis">${esc(d.name)}</span><span class="nd-m">${d.items.length} exercise${d.items.length === 1 ? '' : 's'} · ${stt.count ? 'last done ' + A.fmtDate(stt.last) : 'not done yet'}</span></span><span class="nd-r" aria-hidden="true"></span></button>`; };
    A.openSheet(`<h2>Choose your next day</h2><p class="small muted">This stays selected until you finish the workout.</p>
      <div class="nd-list" role="radiogroup" aria-label="Next workout day">${D.days.map(one).join('')}</div>
      ${has ? `<button class="btn ghost block mt12" data-act="nextPickAuto">Let GymDay choose again</button>` : ''}
      <div class="row gap8 mt12"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" style="flex:2" data-act="nextPickSave">Choose day</button></div>`);
  };
  ACT.nextPickSel = el => { el.parentElement.querySelectorAll('.nd').forEach(b => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); };
  ACT.nextPickSave = () => {
    const b = document.querySelector('.nd-list .nd.on'), d = b && D.days.find(x => String(x.id) === b.dataset.id); if (!d) { A.closeSheet(); return; }
    st().nextPick = { id: d.id, at: Date.now() }; S.save(true); A.closeSheet(); A.rerender(); window.toast(`Next workout: ${d.name}`);
  };
  ACT.nextPickAuto = () => { delete st().nextPick; S.save(true); A.closeSheet(); A.rerender(); window.toast('GymDay chooses the next workout again'); };

  // the readiness advice next to the workout it is about
  function rdLine() { const r = window.Ready ? window.Ready.readiness() : null; return r && !trainedToday() ? `<div class="xs mt4 rd-line rd-${r.tone}" data-act="readyOpen">Readiness ${r.score} · ${esc(r.advice.toLowerCase())} ›</div>` : ''; }
  ACT.startNext = el => ACT.startDay(el);          // its own name, so the day rows below stay the only "startDay" buttons
  const top = () => { const h = hero(), th = h ? '' : trainHero(); return (h || th) + tiles(!h && !!th) + nextCard(); };

  // ---------------- the + button ----------------
  const ROOTS_ALL = ['days', 'calories', 'library', 'clubs', 'history', 'settings'], ROOTS = ['days', 'calories'];          // 1.35.2: only on Today and Food (it covered rows and arrows on the other tabs)
  let fab = null;
  function fabPaint(name) {
    if (window.N166 && window.N166.on()) { document.body.classList.remove('has-fab'); return; }          // 1.66: + sits beside the Ask box on Today, and Food has its own Add food
    if (!fab) { fab = document.createElement('button'); fab.id = 'fab'; fab.className = 'qfab'; fab.dataset.act = 'quickAdd'; fab.setAttribute('aria-label', 'Add something'); fab.innerHTML = '<span aria-hidden="true">+</span>'; document.getElementById('app').appendChild(fab); }
    const show = (window.__calm === false ? ROOTS_ALL : ROOTS).includes(name) && A.depth() === 1 && !document.body.classList.contains('no-nav') && !$('.welcome, .auth, .auth2');
    fab.classList.toggle('hidden', !show); document.body.classList.toggle('has-fab', !!show);
  }
  const after0 = A.afterRender;
  // 1.35.2: on the first screen (the page at its top) the + steps aside while it would sit on a button, like the Next workout
  // card's Start or the daily target's Change; further down it comes and goes with the scrolling as before
  // 1.55: anywhere on the page (not only at its top), the + steps aside while it would sit on a button, a box, a chip or a row,
  // checked at 25 points of its own place; the Ask button does the same (ask.js)
  const CTRL = 'button, a, input, select, textarea, label, summary, [data-act], [role="button"], .chip';
  function overControl() {
    const w = fab.offsetWidth, h = fab.offsetHeight, x0 = fab.offsetLeft, y0 = fab.offsetTop; if (!(w > 0 && h > 0) || !document.elementsFromPoint) return false;
    const G = [0.04, 0.27, 0.5, 0.73, 0.96];          // 25 points over its whole square, corners included
    for (const fx of G) for (const fy of G) {
      for (const el of document.elementsFromPoint(x0 + w * fx, y0 + h * fy)) {
        if (el === fab || fab.contains(el)) continue;
        const c = el.closest(CTRL); if (c && c !== fab && c.closest('#view')) return true;
        break;
      }
    }
    return false;
  }
  function onButton() {
    if (!fab || window.__calm === false || fab.classList.contains('hidden')) return false;
    if (window.__v155 !== false) return overControl();
    if (window.scrollY > 40) return false;
    const f = { left: fab.offsetLeft, top: fab.offsetTop, right: fab.offsetLeft + fab.offsetWidth, bottom: fab.offsetTop + fab.offsetHeight };          // where it sits, not where its step-aside moved it
    if (!(f.right > f.left)) return false;
    return [...document.querySelectorAll('#view .btn')].some(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top; });
  }
  A.afterRender = name => { if (after0) after0(name); fabPaint(name); if (fab) window.Fast.after(() => [onButton(), window.scrollY], ([o, y]) => { fab.classList.toggle('away', o); lastY = y; }); };          // (1.78, 26: without the + nothing is asked: that alone had the whole page laid out)
  // scrolling down: the + steps aside so it never sits on what is being read; scrolling up, or back at the top: it returns
  let lastY = 0, down = false, settleT = 0;
  window.addEventListener('scroll', () => {
    if (!fab) return; const y = window.scrollY, d = y - lastY;
    // 1.55: at the end of the page it comes back too (the page has room for it under the last card), unless it would sit on something
    const end = () => window.__v155 !== false && window.scrollY + innerHeight >= document.documentElement.scrollHeight - 24;
    if (window.__v155 !== false) { clearTimeout(settleT); settleT = setTimeout(() => { if (fab) fab.classList.toggle('away', (down && window.scrollY > 80 && !end()) || onButton()); }, 160); }
    if (Math.abs(d) < 6) return;
    down = d > 0;
    fab.classList.toggle('away', (d > 0 && y > 80 && !end()) || onButton()); lastY = y;
  }, { passive: true });

  function quickTiles() {
    const C = window.Calories, food = !!(C && C.on && C.on()), nd = nextDay(), t = [];
    const N6 = window.N166 && window.N166.on() ? window.N166 : null, line = { workout: 'play', usual: 'star', food: 'food', photo: 'camera', scan: 'barcode', type: 'edit', out: 'food', activity: 'walk', weight: 'scale', sleep: 'moon', machine: 'dumbbell' };          // 1.66: the new look's line icons
    const tile = (act, ic, name, sub) => `<button class="qa" data-act="quickGo" data-to="${act}"><span class="qa-ic" aria-hidden="true">${N6 ? N6.ic(line[act] || 'plus', 22, 1.9) : ic}</span><span class="qa-t">${name}</span><span class="xs muted">${sub}</span></button>`;
    if (D.active) t.push(tile('workout', '▶', 'Open your workout', esc(D.active.dayName || 'in progress')));
    else t.push(tile('workout', '▶', 'Start a workout', nd ? esc(nd.name) : D.days.length ? 'rest day in your plan: pick a day' : 'make your first day'));
    const us = food && window.Food && window.Food.usualNow ? window.Food.usualNow() : null;
    if (us) t.push(tile('usual', '⭐', 'Your usual ' + ({ b: 'breakfast', ms: 'snack', l: 'lunch', es: 'snack', d: 'dinner' })[us.meal], `${n0(us.kcal)} kcal · one tap`));
    if (food) t.push(tile('food', '🍽', 'Add food', 'search or type it'), tile('photo', '📷', 'Meal photo', window.Small179 ? 'food, a label or an order' : 'the app reads it'), tile('scan', '▥', 'Scan a barcode', 'a packet'),
      window.__calm !== false ? tile('type', '✍', 'Type or say a meal', 'it is read for you') : tile('out', '🍴', 'Eating out', 'restaurant dishes'), tile('activity', '🏃', 'Add an activity', 'a sport, a walk, a swim'));
    t.push(tile('weight', '⚖', 'Body weight', 'log today\'s'), tile('sleep', '😴', 'Sleep & heart', 'last night'));
    if (window.Small179 && ACT.mcShoot && (!window.Use || window.Use.gym())) t.push(tile('machine', '📷', 'What is this machine?', 'a photo tells you'));          // 1.79 (6)
    return t.join('');
  }
  ACT.quickAdd = () => A.openSheet(`<h2>Add</h2><div class="qas">${quickTiles()}</div><button class="btn block mt12" data-act="closeSheet">Close</button>`);
  ACT.quickGo = el => {
    const to = el.dataset.to, C = window.Calories; A.closeSheet();
    const foodTab = fn => { if (ACT.openCalories) ACT.openCalories(); if (fn) setTimeout(fn, 30); };
    if (to === 'workout') {
      if (D.active) { A.reset('days'); A.go('session'); return; }
      const d = nextDay(); A.setRoot(!d && window.N166 && window.N166.on() ? 'workouts' : 'days');          // 1.66: with no next day the days to pick from are on Workouts
      if (d) ACT.startDay({ dataset: { id: String(d.id) } }); else if (!D.days.length) window.toast('Make a day first: + New day'); else window.toast('Pick a day and press Start ▶');
    } else if (to === 'food') foodTab(() => ACT.kcAdd && ACT.kcAdd());
    else if (to === 'usual') foodTab(() => ACT.kcUsualNow && ACT.kcUsualNow());
    else if (to === 'photo') foodTab(() => ACT.kcPhoto && ACT.kcPhoto());
    else if (to === 'scan') foodTab(() => ACT.kcScan && ACT.kcScan());
    else if (to === 'out') foodTab(() => ACT.kcOut && ACT.kcOut());
    else if (to === 'type') foodTab(() => ACT.kcType && ACT.kcType({ dataset: {} }));          // 1.47
    else if (to === 'activity') foodTab(() => ACT.mvAdd && ACT.mvAdd());
    else if (to === 'machine') { if (ACT.mcShoot) ACT.mcShoot(); }
    else if (to === 'weight') { if (window.onShortcut) window.onShortcut('weight'); }
    else if (to === 'sleep') { A.reset('days', 'recovery'); if (ACT.rcSleepForm) setTimeout(() => ACT.rcSleepForm(), 60); }
  };

  window.Today = { top, hero, trainHero, tiles, nextCard, ring, week, nextDay, quickTiles };
})();
