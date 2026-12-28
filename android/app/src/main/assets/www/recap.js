/* GymDay 1.63 (18) Week recap: one page for a Monday-to-Sunday week, all worked out on the phone from what is logged.
   Training (workouts, gym time, sets, weight lifted, the weekly goal and its streak), up to 3 new bests, the body parts with the most sets and
   the ones skipped (counted as the Muscles page counts), sleep, food and steps (counted as Daily's range words count them), arrows against the
   week before, and "One thing for next week". Where it shows: a card on Today from Sunday 17:00 to the end of Monday (M.recapSeen puts it
   away for that week), a tile in History → Progress, a chip on Insights. "Share to a club" posts one line of training to a club's chat
   (Cloud.clubs.chatSend, with Undo = chatDelete): never food, sleep or body weight.
   The page is VIEWS.weekrecap (VIEWS.recap is the monthly "This month" page). WeekRecap.weekOf(w0) is a plain function so a test can hold
   the numbers against the log. */
(function () {
  'use strict';
  const A = window.App, S = window.Store;
  if (!A || !A.VIEWS || !S) return;
  const { esc, ACT, VIEWS, $ } = A, D = S.data, M = S.meta, st = () => D.settings, toast = m => window.toast(m);
  const on = () => window.__v163 !== false;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WDS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MIN = 60000;
  const plus = (t0, n) => { const d = new Date(t0); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
  const dm = t => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}`; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const whole = v => (v > 0 && v < 0.5 ? '<1' : String(Math.round(v)));
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const hm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ' ' + r + ' min' : ''}` : `${r} min`; };
  const gymOn = () => !window.Use || !window.Use.gym || window.Use.gym();
  const foodOn = () => { const C = window.Calories; return !!(C && C.on && C.on()); };
  const BODY0 = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves'];
  const bodyList = () => (window.Plus && window.Plus.SG_BODY && window.Plus.SG_BODY.length ? window.Plus.SG_BODY : BODY0);
  const goalNow = () => (st().weekGoal == null ? 3 : +st().weekGoal || 0);
  const KINDS = ['Heaviest weight', 'Strongest set', 'Most lifted in one workout'];
  const C = () => window.Cloud;
  const signed = () => { const c = C(); return !!(c && c.configured && c.signedIn && c.signedIn()); };

  // ------------------------------------------------------------------------------------------------ the numbers of one week
  // the week that starts on Monday w0: everything the page and the card need
  function weekOf(w0) {
    const w1 = plus(w0, 7), now = Date.now(), I = window.Insights, Dl = window.Daily;
    const ss = D.sessions.filter(s => s.start >= w0 && s.start < w1).sort((a, b) => a.start - b.start);
    let ms = 0, sets = 0, vol = 0;
    for (const s of ss) {
      ms += S.gymMs(s);
      for (const it of (s.items || [])) {
        if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex) continue;
        const done = (it.sets || []).filter(x => x.done); if (!done.length) continue;
        sets += done.length; if (ex.track !== 'time') vol += done.reduce((t, x) => t + S.volOf(ex, x, s.start), 0);
      }
    }
    const goal = goalNow(), done = A.doneIn ? A.doneIn(w0, w1) : ss.length;
    let streak = 0;
    if (goal && done >= goal) { streak = 1; for (let b = 1; b < 520; b++) { if (A.doneIn(A.weekStartOf(w0, b), A.weekStartOf(w0, b - 1)) >= goal) streak++; else break; } }
    // new bests: one a body of work, the best kind first, the latest first; at most 3
    const byEx = {};
    for (const s of ss) for (const p of (s.prs || [])) {
      const ex = S.getEx(p.ex); if (!ex || !p.text) continue; const k = KINDS.indexOf(p.kind); if (k < 0) continue;
      const cur = byEx[p.ex]; if (!cur || k < cur.k || (k === cur.k && s.start >= cur.t)) byEx[p.ex] = { ex, kind: p.kind, k, text: String(p.text), t: s.start };
    }
    // the saved words are "62.5 kg (was 60)" or "62.5 × 6 (was 60 × 6)": both halves get the unit
    const unitize = t => (/^[\d.,]+(\s*×\s*[\d.,]+)?$/.test(t) ? t.replace(/^([\d.,]+)/, `$1 ${A.unit()}`) : t);
    const recs = Object.values(byEx).sort((a, b) => a.k - b.k || b.t - a.t).slice(0, 3).map(r => {
      const now_ = r.text.replace(/\s*\(was [^)]*\)\s*$/, '').trim(), was = ((r.text.match(/\(was ([^)]*)\)\s*$/) || [])[1] || '').trim();
      return Object.assign(r, { now: unitize(now_), was: unitize(was) });
    });
    // muscles: counted as the Muscles page counts them
    const groups = bodyList(); let mu = null, top = [], skipped = [];
    if (I && I.muscleStats) {
      mu = I.muscleStats(w0, w1).sets; const before = I.muscleStats(plus(w0, -28), w0).sets;
      top = groups.filter(g => mu[g] >= 0.5).sort((a, b) => mu[b] - mu[a] || groups.indexOf(a) - groups.indexOf(b)).slice(0, 2).map(g => ({ g, n: mu[g] }));
      skipped = groups.filter(g => !(mu[g] > 0) && before[g] >= 1).sort((a, b) => before[b] - before[a] || groups.indexOf(a) - groups.indexOf(b)).map(g => ({ g, before: before[g] }));
    }
    // sleep, food and steps: the same counting as Daily's range words
    let rs = null;
    if (Dl && Dl.facts && Dl.rangeStats) { const days = []; for (let i = 0; i < 7; i++) days.push(Dl.facts(plus(w0, i), true)); rs = Dl.rangeStats(days); }
    const ready = now >= plus(w0, 6) + 17 * 3600000;          // from Sunday 17:00 the week can be looked back on
    return { w0, w1, n: ss.length, ms, sets, vol, goal, done, streak, recs, groups, mu, top, skipped, rs, ready, over: now >= w1, ss };
  }

  // ------------------------------------------------------------------------------------------------ "One thing for next week"
  const missed = (w0, goal) => goal > 0 && A.doneIn(w0, plus(w0, 7)) < goal;
  function tipOf(d, p) {
    const rs = d.rs, lc = x => x.toLowerCase();
    if (d.skipped.length) {
      const g = d.skipped[0].g, go = ACT.openBalance ? ['Balance my week', 'openBalance'] : ACT.openMuscles ? ['Open Muscles', 'openMuscles'] : null;
      return { id: 'skip', text: `Add a few sets for ${lc(g)}: none this week, after ${whole(d.skipped[0].before)} in the 4 weeks before.`, go };
    }
    if (rs && rs.nights >= 3 && rs.sleep <= rs.need * 60 - 30)
      return { id: 'sleep', text: `You slept about ${hm(rs.sleep)} a night, ${hm(rs.need * 60 - rs.sleep)} under the ${rs.need} h you need. An earlier night or two would help.`, go: ACT.openRecovery ? ['Sleep & heart', 'openRecovery'] : null };
    if (rs && foodOn() && rs.withP >= 3 && rs.hitP * 2 < rs.withP)
      return { id: 'protein', text: `Your protein target was reached on ${rs.hitP} of ${rs.withP} days you logged. Add a protein food to the meals you eat most.`, go: ACT.kcWhatNow ? ['What should I eat?', 'kcWhatNow'] : null };
    if (d.goal > 0 && missed(d.w0, d.goal) && missed(plus(d.w0, -7), d.goal))
      return { id: 'goal', text: d.goal > 1 ? `The weekly goal of ${d.goal} was missed two weeks running. Try ${d.goal - 1} a week for a few weeks, then build back up.` : 'The weekly goal was missed two weeks running. Pick the day that suits you best and put it in your plan.', go: ACT.goalEdit ? ['Change goal', 'goalEdit'] : null };
    return { id: 'keep', text: 'Keep doing what you are doing.', go: null };
  }

  // ------------------------------------------------------------------------------------------------ what a club sees: training only
  const clean = s => { const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return Array.from(t).length > 40 ? Array.from(t).slice(0, 39).join('') + '…' : t; };
  function shareText(d) {
    const parts = [`My week: ${plural(d.n, 'workout')}${d.ms > 0 ? ', ' + A.fmtDur(d.ms) : ''}`];
    if (d.goal > 0 && d.done >= d.goal) parts.push('goal reached');
    const nb = d.recs.filter(r => r.kind !== KINDS[2]).map(r => `${clean(r.ex.name)} ${r.now}`);
    if (nb.length) parts.push('New bests: ' + nb.join(', '));
    return Array.from(parts.join(' · ') + '.').slice(0, 500).join('');
  }

  // ------------------------------------------------------------------------------------------------ the page
  let cur = null;                 // { w0 } while the page is open
  let clubsCache = null, clubsAsked = false;
  const firstWeek = () => { let t = Infinity; for (const s of D.sessions) if (s.start < t) t = s.start; return t === Infinity ? null : A.weekStartOf(t); };
  // the week the page opens on: this week, unless it has no workout yet and last week has
  function startWeek() {
    const w = A.weekStartOf(Date.now()), has = a => D.sessions.some(s => s.start >= a && s.start < plus(a, 7));
    const cw = cardWeek(); if (cw != null) return cw;
    return !has(w) && has(A.weekStartOf(w, 1)) ? A.weekStartOf(w, 1) : w;
  }
  const arrow = (cur_, prev, thr, fmt) => {
    if (prev == null || cur_ == null) return '';
    const dif = cur_ - prev, up = dif >= thr, down = dif <= -thr;
    return `<span class="wr-ar" aria-hidden="true">${up ? '↑' : down ? '↓' : '='}</span><span class="sr-only">, ${up ? 'up from ' + fmt(prev) + ' the week before' : down ? 'down from ' + fmt(prev) + ' the week before' : 'the same as the week before'}</span>`;
  };
  // a number stays with its unit when a long time has to wrap: "2 h" / "25 min", never "2 h 25" / "min"
  const keepUnits = t => String(t).replace(/(\d) (h|min)\b/g, '$1\u00a0$2');
  const tile = (v, k, extra) => `<div class="stat"><div class="v">${v}${extra || ''}</div><div class="k">${k}</div></div>`;
  function clubsNow() { const l = window.CloudUI && window.CloudUI.clubs ? window.CloudUI.clubs() : null; return Array.isArray(l) ? l : Array.isArray(clubsCache) ? clubsCache : []; }
  function canShare(d) { const c = C(), pr = c && c.profile ? c.profile() : null; return !!(signed() && pr && pr.share && pr.share !== 'none' && clubsNow().length && d.n > 0); }
  function shareRow(d) {
    return canShare(d) ? `<div class="card wr-share"><button class="btn primary block" data-act="recapShare">Share to a club</button><p class="xs dim mt8">One line about your training goes to the club chat. Never food, sleep or body weight.</p></div>` : '';
  }
  function html() {
    if (!cur) cur = { w0: startWeek() };
    const w0 = cur.w0, d = weekOf(w0), p = weekOf(plus(w0, -7)), now = Date.now(), isNow = plus(w0, 7) > now, fw = firstWeek();
    const canBack = fw != null && w0 > fw;
    // the title, then the two buttons that move between weeks, with words (two chevrons side by side read as one thing, and wrap at big text)
    let h = `<div class="top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Week of ${dm(w0)}</h1><div class="sub">Mon ${dm(w0)} to Sun ${dm(plus(w0, 6))}${d.ready || d.over ? '' : ' · so far'}</div></div></div>
      <div class="wr-nav"><button class="btn sm" data-act="wrWeek" data-d="-1" ${canBack ? '' : 'disabled'}><span aria-hidden="true">‹</span> Earlier week</button><button class="btn sm" data-act="wrWeek" data-d="1" ${isNow ? 'disabled' : ''}>Later week <span aria-hidden="true">›</span></button></div>`;
    const rs = d.rs, prs = p.rs;
    const anySleep = rs && rs.nights > 0, anyFood = rs && foodOn() && rs.fd > 0, anySteps = rs && rs.stp > 0;
    if (!d.n && !anySleep && !anyFood && !anySteps) return h + `<div class="empty" id="wrEmpty"><div class="big">🗓</div><h2>Nothing logged ${isNow ? 'yet' : 'this week'}</h2><p>${isNow ? 'Finish a workout and this week starts filling in.' : 'No workouts, sleep, food or steps were logged in this week.'}</p></div>`;
    h += `<div id="wrBody">`;
    // 1. training
    if (d.n) {
      const showA = p.n > 0;
      h += `<div class="stats" id="wrTrain">${tile(d.n, d.n === 1 ? 'workout' : 'workouts', showA ? arrow(d.n, p.n, 1, String) : '')}${tile(keepUnits(A.fmtDur(d.ms)), 'in the gym', showA ? arrow(d.ms, p.ms, 10 * MIN, A.fmtDur) : '')}</div>
        <div class="stats">${tile(d.sets, d.sets === 1 ? 'set' : 'sets')}${A.repsOn() && d.vol ? tile(A.fmtBig(d.vol), A.unit() + ' lifted') : ''}</div>${window.Lifted177 ? window.Lifted177.span(A.repsOn() ? d.vol : 0, d.ms, isNow ? 'So far this week' : 'That week', 'w' + w0, 'lf8Week', w0, plus(w0, 7)) : ''}`;
    }
    if (d.goal > 0 && (d.n || d.done)) {
      const reached = d.done >= d.goal;
      h += `<div class="card wr-goal" id="wrGoal"><span aria-hidden="true">${reached ? '🎯' : '🔸'}</span> ${reached ? `Goal of ${d.goal} reached${d.streak > 1 ? `, ${d.streak} weeks in a row` : ''}` : `Goal: ${d.done} of ${d.goal} workouts${d.ready || d.over ? '' : ' so far'}`}</div>`;
    }
    // 3. new bests
    if (d.recs.length) h += `<div class="card" id="wrBests"><h3 class="mb8">New bests</h3>${d.recs.map(r => `<div class="cmp-row"><span class="grow"><span aria-hidden="true">🏆</span> ${esc(r.ex.name)}<span class="xs muted" style="display:block">${esc(r.kind)}</span></span><span style="text-align:right">${esc(r.now)}${r.was ? `<span class="xs muted" style="display:block">was ${esc(r.was)}</span>` : ''}</span></div>`).join('')}</div>`;
    // 4. muscles
    if (d.mu && (d.top.length || d.skipped.length)) {
      h += `<div class="card" id="wrMuscles"><h3 class="mb8">Muscles</h3>`;
      if (d.top.length) h += `<div class="cmp-row wr-cmp"><span class="grow muted">Most sets</span><span style="text-align:right">${d.top.map(x => `${esc(x.g)} ${whole(x.n)}`).join(' · ')}</span></div>`;
      if (d.skipped.length) h += `<div class="cmp-row wr-cmp"><span class="grow muted">${d.ready || d.over ? 'Skipped' : 'Not yet this week'}</span><span style="text-align:right">${d.skipped.slice(0, 4).map(x => esc(x.g)).join(', ')}</span></div>`;
      h += `<p class="xs dim mt8">Counted as the Muscles page counts. Skipped means no set this week after some in the 4 weeks before.</p></div>`;
    }
    // 5 to 7. sleep, food, steps
    const rows = [];
    if (anySleep) rows.push(['😴', `Slept <b>${hm(rs.sleep)}</b> a night on average: ${rs.enough === rs.nights ? (rs.nights === 1 ? 'enough' : `enough on all ${rs.nights} nights`) : `${rs.enough} of ${plural(rs.nights, 'night')} reached the ${rs.need} h you need`}.${prs && prs.nights >= 3 && rs.nights >= 3 ? arrow(rs.sleep, prs.sleep, 10, hm) : ''}`]);
    if (anyFood) rows.push(['🍽', `Food logged on <b>${plural(rs.fd, 'day')}</b>${rs.withP ? `; protein target reached on ${rs.hitP} of ${rs.withP}` : ''}.`]);
    if (anySteps) rows.push(['👟', `About <b>${n0(rs.steps)} steps</b> a day.`]);
    if (rows.length) h += `<div class="card" id="wrOther"><h3 class="mb8">Away from the gym</h3>${rows.map(r => `<div class="wr-row"><span aria-hidden="true">${r[0]}</span><span class="grow">${r[1]}</span></div>`).join('')}${srcLine('sleep', 'macro')}</div>`;
    // 9. one thing for next week
    if (d.ready || d.over) {
      const t = tipOf(d, p);
      h += `<div class="card wr-tip" id="wrTip" data-tip="${t.id}"><h3 class="mb8">One thing for next week</h3><p>${esc(t.text)}</p>${t.go ? `<button class="btn mt8" data-act="wrGo" data-go="${esc(t.go[1])}">${esc(t.go[0])}</button>` : ''}</div>`;
    }
    h += `<div id="wrShare">${shareRow(d)}</div></div>`;
    return h;
  }
  // when a club list arrives after the page is drawn, the Share button joins it
  function paintShare() {
    const b = $('#wrShare'); if (!b || !cur) return;
    b.innerHTML = shareRow(weekOf(cur.w0));
  }
  function loadClubs() {
    const c = C(); if (!signed() || !c.clubs || !c.clubs.list || clubsAsked) return;
    if (clubsNow().length) { paintShare(); return; }
    clubsAsked = true;
    c.clubs.list().then(l => { clubsCache = Array.isArray(l) ? l : []; paintShare(); }).catch(() => { clubsAsked = false; });
  }
  VIEWS.weekrecap = { html, mount() { loadClubs(); }, leave() { cur = null; share = null; clubsAsked = false; } };
  ACT.weekRecapOpen = el => {
    const w = el && el.dataset && el.dataset.w ? +el.dataset.w : 0;
    cur = { w0: w > 0 ? w : startWeek() };
    const cw = cardWeek(); if (cw != null && cw === cur.w0) { M.recapSeen = cw; S.saveMeta(); }      // looked at: the card goes
    A.go('weekrecap');
  };
  ACT.wrWeek = el => {
    if (!cur) return; const dd = +el.dataset.d, w = dd < 0 ? A.weekStartOf(cur.w0, 1) : plus(cur.w0, 7), fw = firstWeek();
    if (dd < 0 && (fw == null || cur.w0 <= fw)) return; if (dd > 0 && plus(cur.w0, 7) > Date.now()) return;
    cur.w0 = w; share = null; A.rerender();
  };
  // 1.63: only the actions the tips point to, as readyGo and oddWYes do: never any other action (a delete, a reset)
  const WR_GO = new Set(['openBalance', 'openMuscles', 'openRecovery', 'kcWhatNow', 'goalEdit']);
  ACT.wrGo = el => { const a = el && el.dataset ? el.dataset.go : ''; if (a && WR_GO.has(a) && typeof ACT[a] === 'function') ACT[a]({ dataset: {} }); };

  // ------------------------------------------------------------------------------------------------ Share to a club
  let share = null;          // { w0, text, club, busy } while the sheet is open
  const showErr = m => { const b = $('#authErr'); if (b) { b.textContent = m; b.classList.remove('hidden'); } };
  function shareSheet() {
    const s = share, cl = clubsNow();
    return `<h2>Share your week</h2><p class="small muted mb8">${cl.length > 1 ? 'Pick a club. ' : ''}This is exactly what goes into the club chat:</p>
      <div class="card wr-quote" id="wrWords">${esc(s.text)}</div>
      ${cl.length > 1 ? `<div class="menu wr-clubs" role="radiogroup" aria-label="Club">${cl.map(c => `<button class="btn block${c.id === s.club ? ' on' : ''}" role="radio" aria-checked="${c.id === s.club}" data-act="wrClub" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>` : `<p class="small mb8">To: <b>${esc((cl[0] || {}).name || 'your club')}</b></p>`}
      <p class="xs dim">Only your training: never food, sleep or body weight. You can take it back with Undo.</p>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt12"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="wrSend" data-act="recapShareGo"${A.tok}${s.club ? '' : ' disabled'}>Send</button></div>`;
  }
  ACT.recapShare = () => {
    if (!cur || !signed()) return;
    const d = weekOf(cur.w0), cl = clubsNow(); if (!canShare(d)) return;
    share = { w0: cur.w0, text: shareText(d), club: cl.length === 1 ? cl[0].id : '', busy: false };
    A.openSheet(shareSheet(), null, () => { share = null; });
  };
  ACT.wrClub = el => {
    if (!share) return; const id = el.dataset.id; if (!clubsNow().some(c => c.id === id)) return; share.club = id;
    document.querySelectorAll('#sheet .wr-clubs [data-act="wrClub"]').forEach(b => { const o = b.dataset.id === id; b.classList.toggle('on', o); b.setAttribute('aria-checked', String(o)); });
    const sb = $('#wrSend'); if (sb) sb.disabled = false;
  };
  ACT.recapShareGo = async el => {
    if (!share || !share.club || share.busy || !signed()) return;
    const cl = clubsNow().find(c => c.id === share.club), pr = C().profile ? C().profile() : null;
    if (!cl || !pr || pr.share === 'none') return;
    const text = share.text, id = share.club; share.busy = true; if (el) el.disabled = true;
    try {
      const r = await C().clubs.chatSend(id, text);
      const mine = ((r && r.messages) || []).filter(m => m && m.me && m.body === text).pop();
      A.closeSheet(); share = null;
      const msg = `Sent to ${cl.name}`;
      if (mine && mine.id != null && window.Motion && window.Motion.undoToast) window.Motion.undoToast(msg, async () => { try { await C().clubs.chatDelete(mine.id); toast('Message taken back'); } catch (e) { toast((e && e.message) || 'Could not take it back'); } });
      else toast(msg);
    } catch (e) { if (share) share.busy = false; if (el) el.disabled = false; showErr((e && e.message) || 'Could not send it. Try again.'); }
  };

  // ------------------------------------------------------------------------------------------------ the Today card
  // from Sunday 17:00 to the end of Monday: the week that has just finished (or is about to)
  function cardWeek() {
    if (!on() || !gymOn()) return null;
    const now = Date.now(), d = new Date(now), dw = d.getDay();
    const back = dw === 0 && d.getHours() >= 17 ? 0 : dw === 1 ? 1 : null; if (back == null) return null;
    return A.weekStartOf(now, back);
  }
  function recapCard() {
    const w0 = cardWeek(); if (w0 == null || M.recapSeen === w0) return '';
    const w1 = plus(w0, 7), ss = D.sessions.filter(s => s.start >= w0 && s.start < w1); if (!ss.length) return '';
    const ms = ss.reduce((a, s) => a + S.gymMs(s), 0), goal = goalNow(), done = A.doneIn ? A.doneIn(w0, w1) : ss.length;
    const line = [plural(ss.length, 'workout'), ms > 0 ? A.fmtDur(ms) : '', goal > 0 && done >= goal ? 'goal reached' : ''].filter(Boolean).join(' · ');
    return `<div class="card" id="recapCard"><div class="row"><div class="k2 grow">Your week in review</div><span class="xs accent" data-act="weekRecapOpen" data-w="${w0}" role="button" tabindex="0">Open ›</span></div>
      <div class="small mt4">${esc(line)}</div>
      <div class="row mt8"><button class="btn sm primary" data-act="weekRecapOpen" data-w="${w0}">See my week</button><button class="btn sm ghost" data-act="weekRecapAway" data-w="${w0}">Put away</button></div></div>`;
  }
  ACT.weekRecapAway = el => { const w = +el.dataset.w; if (!(w > 0)) return; M.recapSeen = w; S.saveMeta(); A.rerender(); };
  const T = window.Today;
  if (T && T.top) { const top0 = T.top; T.top = () => recapCard() + top0(); }

  window.WeekRecap = { weekOf, tipOf, shareText, cardWeek, recapCard, startWeek, KINDS };
})();
