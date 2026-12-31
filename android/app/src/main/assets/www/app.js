/* GymDay – UI, navigation and workout logic */
(function () {
  const S = window.Store, D = S.data;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const viewEl = $('#view');
  const unit = () => D.settings.unit || 'kg';
  const V1651 = () => window.__v1651 !== false;          // 1.65.1: the cleanup (window.__v1651 = false gives 1.65.0)

  // ---------------- helpers ----------------
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(ts) {
    const d = new Date(ts), now = new Date();
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (sameDay(d, now)) return 'Today';
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (sameDay(d, y)) return 'Yesterday';
    return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}` + (d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : '');
  }
  // 1.42 (67): clock times as the phone shows them, 12-hour (9:30 pm) or 24-hour (21:30): Android says which, an iPhone's language
  // and region do. Not on a phone (the browser, tests): each place's own way, as before (own: 12 or 24; 24 when not said)
  let p24;
  const phoneClock = () => {
    try {
      if (window.Android && typeof window.Android.is24h === 'function') return !!window.Android.is24h();
      if (window.webkit && window.webkit.messageHandlers) { const hc = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle; return hc === 'h23' || hc === 'h24'; }
    } catch (e) { /* not known */ }
    return null;
  };
  const is24 = () => (window.__phone24 != null ? !!window.__phone24 : p24 === undefined ? (p24 = phoneClock()) : p24);
  function clockOf(h, m, own) {
    const p = is24(), twelve = p == null ? own === 12 : !p;
    h = ((Math.floor(h) % 24) + 24) % 24; m = ((Math.round(m) % 60) + 60) % 60;
    return twelve ? `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  function fmtClock(ts, own) { const d = new Date(ts); return clockOf(d.getHours(), d.getMinutes(), own); }
  function fmtDur(ms) { const s = Math.max(0, Math.round(ms / 1000)); const m = Math.floor(s / 60); const h = Math.floor(m / 60); if (s > 0 && s < 60 && V1651()) return 'under 1 min'; return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; }          // 1.35.2: “1 h 8 min”, as sleep is written (was “1h 8m”)
  function fmtTimer(ms) { const s = Math.max(0, Math.floor(ms / 1000)); const m = Math.floor(s / 60), h = Math.floor(m / 60); return (h ? h + ':' : '') + `${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  function fmtShort(ms) { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  // 1.65.1 (cleanup): time spent on an exercise, written so it can't be read as a clock time (“0:04” → “4 s”, “12:34” → “13 min”)
  function fmtSpent(ms) { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s} s` : `${Math.round(s / 60)} min`; }
  const gymPart = s => { const ms = S.gymMs(s); return ms > 0 || !V1651() ? ` · gym time ${fmtDur(ms)}` : ''; };          // 1.65.1: no “gym time 0 min” on a workout typed in afterwards
  function num(v) { const n = parseFloat(String(v == null ? '' : v).trim().replace(',', '.')); return isNaN(n) ? 0 : n; }      // 1.35.2: 72,5 is 72.5
  function fmtW(w) { return (Math.round(w * 100) / 100).toString(); }

  function thumb(ex, cls) {
    const pic = window.__calm !== false && window.GDMedia ? window.GDMedia.list(ex.id) : '';          // 1.52: ChatGPT's own picture of the exercise (media.js)
    if (pic) return `<img class="thumb pic3d gdm ${cls || ''}" src="${pic}" alt="" loading="lazy" decoding="async">`;
    if (ex.img && ex.img.length) return `<img class="thumb ${cls || ''}" src="${esc(String(ex.img[0]))}" alt="" loading="lazy">`;
    const tl = window.__calm !== false && window.MuscleMenu ? window.MuscleMenu.tileFor(ex) : '';          // no picture (an exercise of your own): its main muscle's picture
    if (tl) return `<img class="thumb tile3d ${cls || ''}" src="${tl}" alt="" loading="lazy">`;
    return `<div class="thumb-ph ${cls || ''}">${esc(ex.name[0])}</div>`;
  }
  const repsOn = () => D.settings.reps !== false;
  // 1.77: a hold, a carry or a crawl is timed in seconds (a 45-second plank was typed as 0.75 min, beside a box for "km / level").
  // What is stored stays minutes, so every sum, record and chart of before still holds; the cardio machines keep their minutes
  const isHold = ex => !!ex && ex.track === 'time' && ex.group !== 'Cardio' && window.__holds177 !== false;
  const secOf = min => Math.round(num(min) * 60), minOfSec = sec => Math.round(num(sec) / 60 * 10000) / 10000;
  const holdText = min => { const s = secOf(min); return s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`; };
  const cdo = ex => (window.Cardio178 && window.Cardio178.is(ex) ? window.Cardio178 : null);          // 1.78: cardio has a line of its own: time, distance, heart rate (cardio178.js)
  const timeText = (ex, min) => (isHold(ex) ? holdText(min) : cdo(ex) ? cdo(ex).minText(min) : `${fmtW(num(min))} min`);
  function setsSummary(sets, ex) {
    const done = sets.filter(s => s.done);
    if (!done.length) return '';
    const track = ex ? ex.track : 'weight';
    const n = done.length, nSets = `${n} set${n > 1 ? 's' : ''}`;
    if (track === 'time' && isHold(ex)) return done.map(s => holdText(s.w)).join(', ');
    if (cdo(ex)) return cdo(ex).sum(done, ex);
    if (track === 'time') return done.map(s => `${fmtW(num(s.w))} min` + (num(s.r) ? ` (${fmtW(num(s.r))})` : '')).join(', ');
    const ws = done.map(s => num(s.w));
    const sameW = ws.every(w => w === ws[0]);
    const hasReps = repsOn() && done.some(s => num(s.r) > 0);
    const pre = track === 'bw' ? (ex && ex.assist ? '−' : '+') : '';          // 1.49 (b): an assisted machine's weight is its help
    if (track === 'bw' && ws.every(w => !w)) return hasReps ? `${done.map(s => num(s.r)).join(', ')} reps` : nSets;
    if (!hasReps) return sameW ? `${pre}${fmtW(ws[0])} ${unit()} × ${nSets}` : `${pre}${ws.map(fmtW).join(', ')} ${unit()}`;
    if (sameW) return `${pre}${fmtW(ws[0])} ${unit()} × ${done.map(s => num(s.r)).join(', ')}`;
    return done.map(s => `${pre}${fmtW(num(s.w))}` + (num(s.r) ? `×${num(s.r)}` : '')).join(', ');
  }
  function trackCols(track, ex) {
    if (track === 'time') return ['min', 'km / level'];
    if (track === 'bw') return [(ex && ex.assist ? '−' : '+') + unit(), 'reps'];          // 1.49 (b): − = the help of an assisted machine
    return [unit() + (ex && window.__calm !== false && S.isPair(ex) ? ' each' : ''), 'reps'];          // 1.46: a pair of dumbbells: the weight of one
  }
  // the second column is reps; it is hidden when reps are switched off (cardio keeps its km / level column)
  const twoCols = track => track === 'time' || repsOn();
  function bestText(b, ex) {
    if (!b) return '—';
    if (ex.track === 'time') return timeText(ex, b.w);
    if (ex.track === 'bw' && !b.w) return repsOn() && b.r ? `${b.r} reps` : '—';
    if (ex.assist) return `−${fmtW(b.w)} ${unit()}` + (repsOn() && b.r ? ` × ${b.r}` : '');
    return `${fmtW(b.w)} ${unit()}` + (repsOn() && b.r ? ` × ${b.r}` : '');
  }
  const pad2 = n => String(n).padStart(2, '0');
  // a date inside a sentence: "today", "yesterday" or "on Sat 7 Nov"
  const whenText = ts => { const d = fmtDate(ts); return /^(Today|Yesterday)$/.test(d) ? d.toLowerCase() : 'on ' + d; };
  // 1.65.2: days since a time by the dates
  // (0 today, 1 yesterday), never by blocks of 24 hours; minus for a day still to come
  const midnightOf = ts => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const daysAgo = (ts, now) => Math.round((midnightOf(now == null ? Date.now() : now) - midnightOf(ts)) / 86400000);
  const agoDays = n => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);
  const sinceText = ts => { const d = fmtDate(ts); return /^(Today|Yesterday)$/.test(d) ? d.toLowerCase() : d; };
  const wStepSize = ex => (ex && ex.track === 'time' ? 1 : (unit() === 'lb' ? 5 : 2.5));
  const fmtBig = v => Math.round(v).toLocaleString('en-US');
  // Estimated one-rep max (Epley formula). Only sets of 1 to 12 reps are used; beyond that the estimate is poor.
  const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30));
  const okForE = s => num(s.w) > 0 && num(s.r) >= 1 && num(s.r) <= 12;
  // Records for one exercise from kept workouts. skipId leaves one workout out (to know what stood before it).
  // 1.77: before (a time) counts only the workouts that began earlier: a workout added for an earlier day is held against what came before it
  function recordsFor(exId, skipId, before) {
    const r = { w: null, e: null, vol: null }, ex0 = S.getEx(exId);          // 1.46: ex0, for what a set lifted (Store.volOf)
    for (const rec of S.sessionsFor(exId)) {
      const s = rec.session; if (s.keep === false || s.id === skipId || (before && !(s.start < before))) continue;
      let vol = 0;
      for (const x of rec.sets) {
        const w = num(x.w), reps = num(x.r);
        if (ex0 && ex0.assist) { vol += S.volOf(ex0, x, s.start); continue; }          // 1.49 (b): help is not weight lifted
        if (w > 0 && (!r.w || w > r.w.v)) r.w = { v: w, r: reps, date: s.start };
        if (okForE(x)) { const v = e1rm(w, reps); if (!r.e || v > r.e.v) r.e = { v, w, r: reps, date: s.start }; }
        vol += ex0 ? S.volOf(ex0, x, s.start) : w * reps;
      }
      if (vol > 0 && (!r.vol || vol > r.vol.v)) r.vol = { v: vol, date: s.start };
    }
    return r;
  }
  // What a finished workout beat. Only real improvements count: the first time an exercise is logged sets no record.
  function newRecords(s) {
    if (s.keep === false) return [];
    const out = [];
    for (const it of s.items) {
      if (it.skipped) continue;
      const ex = S.getEx(it.ex); if (!ex || ex.track === 'time') continue;
      const done = it.sets.filter(S.work); if (!done.length) continue;
      const before = recordsFor(ex.id, s.id, s.start);          // 1.77: what stood before this workout's own day
      if (window.Own180) window.Own180.into(before, ex, s.end || s.start);          // 1.80: and what was lifted before GymDay, once it was typed
      const topW = ex.assist ? 0 : Math.max(0, ...done.map(x => num(x.w)));          // 1.49 (b): no heaviest from an assisted machine's help
      const heavier = topW > 0 && before.w && topW > before.w.v;
      if (heavier) out.push({ ex: ex.id, kind: 'Heaviest weight', text: `${fmtW(topW)} ${unit()} (was ${fmtW(before.w.v)})` });
      if (!repsOn()) continue;
      const best = ex.assist ? null : done.filter(okForE).sort((a, b) => e1rm(num(b.w), num(b.r)) - e1rm(num(a.w), num(a.r)))[0];
      if (!heavier && best && before.e && e1rm(num(best.w), num(best.r)) > before.e.v + 0.01)
        out.push({ ex: ex.id, kind: 'Strongest set', text: `${fmtW(num(best.w))} × ${num(best.r)} (was ${fmtW(before.e.w)} × ${before.e.r})` });
      const vol = done.reduce((t, x) => t + S.volOf(ex, x, s.start), 0);
      if (vol > 0 && before.vol && vol > before.vol.v) out.push({ ex: ex.id, kind: 'Most lifted in one workout', text: `${fmtBig(vol)} ${unit()} (was ${fmtBig(before.vol.v)})` });
    }
    return out;
  }
  // What to aim for today: more weight when every set at last time's top weight reached the reps aimed for, otherwise one more rep.
  function targetFor(ex, last, planned) {
    if (!ex || ex.track !== 'weight' || !repsOn() || !last) return null;
    const done = last.sets.filter(s => num(s.w) > 0 && num(s.r) > 0); if (!done.length) return null;
    const top = Math.max(...done.map(s => num(s.w))), at = done.filter(s => num(s.w) === top);
    const most = Math.max(...at.map(s => num(s.r))), low = Math.min(...at.map(s => num(s.r)));
    const aim = num(planned && planned.reps) || most;
    const was = at.map(s => num(s.r));          // 1.36 (5): last time's reps at that weight, said beside the aim
    if (low >= aim) return { w: top + wStepSize(ex), r: aim, up: true, was };
    return { w: top, r: low + 1, up: false, was };
  }
  // 1.36 (5): the aim is every set at that many reps ("52.5 kg × 9 · one more rep than last time" read wrong when the first set had
  // already done 9 last time: it meant the 8s should become 9s)
  function tgtWords(t) {
    const was = Array.isArray(t.was) && t.was.length ? t.was.map(r => fmtW(r)).join(', ') : '';
    return t.up ? `· all your reps last time${was ? ` (${was})` : ''}: a little heavier` : `· on every set${was ? ` (last time ${was})` : ''}`;
  }
  // Weeks start on Monday.
  function weekStartOf(ts, back) { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) - 7 * (back || 0)).getTime(); }
  // 1.37 (16): the days left in the week, today included: Monday 7, Sunday 1. "2 more to go" on a Sunday said nothing of the time left
  const weekDaysLeft = ts => 7 - ((new Date(ts).getDay() + 6) % 7);
  const daysLeftText = ts => { const k = weekDaysLeft(ts); return k === 1 ? 'today is the last day' : `${k} days left with today`; };
  // 1.38 (10): the week someone starts in (no workout before it) is usually short: when the goal can't be reached in the days left,
  // it says the goal starts on Monday instead of "3 more to go · 2 days left"
  const firstWeekShort = (ts, left) => left > weekDaysLeft(ts) && !D.sessions.some(s => s.start < weekStartOf(ts));
  const weekGoal = () => (D.settings.weekGoal == null ? 3 : +D.settings.weekGoal || 0);
  // v1.17: workouts in a time span, with the activities of 20 minutes or more when the person chose to count them (sports.js)
  const doneIn = (a, z) => D.sessions.filter(s => s.start >= a && s.start < z).length + (window.Sports ? window.Sports.goalCount(a, z) : 0);
  function goalCard() {
    const g = weekGoal(); if (!g) return '';
    const ws = weekStartOf(Date.now()), n = doneIn(ws, Infinity);
    let streak = n >= g ? 1 : 0;
    for (let b = 1; b < 520; b++) { const a = weekStartOf(Date.now(), b), z = weekStartOf(Date.now(), b - 1); if (doneIn(a, z) >= g) streak++; else break; }
    const C = 2 * Math.PI * 20, p = Math.min(1, n / g);
    return `<div class="card tap goal" data-act="goalEdit"><svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="20" fill="none" stroke="var(--bg3)" stroke-width="6"/>${p > 0 ? `<circle cx="26" cy="26" r="20" fill="none" stroke="${n >= g ? 'var(--green)' : 'var(--accent)'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C * p} ${C}" transform="rotate(-90 26 26)"/>` : ''}<text x="26" y="31" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor">${n}/${g}</text></svg>
      <div class="grow"><div class="title">${n >= g ? 'Weekly goal reached 🎉' : `${g - n} more workout${g - n > 1 ? 's' : ''} this week`}</div>
      <div class="small muted mt4">Goal: ${g} a week${streak ? ` · 🔥 ${streak} week${streak > 1 ? 's' : ''} in a row` : ''}</div></div><span class="chev">›</span></div>`;
  }

  // ---------------- toast / sheet / lightbox ----------------
  let toastT = null;
  window.toast = function (msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(() => { if (t.textContent === msg) t.classList.add('hidden'); }, 2200);     // v1.17: never hides a newer message (an Undo shown since)
  };
  let sheetMount = null, sheetClose = null;
  function openSheet(html, mount, onClose) {
    const s = $('#sheet'), Mo = window.Motion;
    if (Mo) Mo.settle();          // 1.71.2: one that is still sliding away is gone now
    const again = !s.classList.contains('hidden');
    if (sheetClose) { const cb = sheetClose; sheetClose = null; cb(); }
    s.innerHTML = `<div class="panel"><div class="handle"></div>${html}</div>`;
    s.classList.remove('hidden'); if (Mo) Mo.opened(again);
    sheetMount = mount || null;
    sheetClose = onClose || null;
    if (mount) mount(s);
  }
  function closeSheet() {
    const s = $('#sheet');
    if (s.classList.contains('hidden')) return false;
    const slides = !!(window.Motion && window.Motion.leave());          // 1.71.2: the menu slides away by itself (motion.js) and is emptied when it is gone
    s.classList.add('hidden'); if (!slides) s.innerHTML = ''; sheetMount = null;
    const cb = sheetClose; sheetClose = null; if (cb) cb();
    return true;
  }
  function openLightbox(src, p) {
    const d = document.createElement('div'); d.className = 'lightbox'; d.id = 'lightbox';
    d.innerHTML = `<img src="${src}" alt="" data-p="${esc(p || '')}">`; d.addEventListener('click', closeLightbox);
    document.body.appendChild(d);
  }
  function closeLightbox() { const d = $('#lightbox'); if (!d) return false; d.remove(); return true; }

  // 1.72: the steps to the page before and after stand in a row of their own, with words: beside the title they pushed the ? onto a second line.
  // It ends the page's .top. o: act (or two), t = the words, n = the full names, off = which can't be used, mid = what stands between, d = the acts read data-d
  function steps(o) {
    const act = i => (Array.isArray(o.act) ? o.act[i] : o.act), d = i => (o.d ? ` data-d="${i ? 1 : -1}"` : ''), at = i => `data-act="${act(i)}"${d(i)} aria-label="${o.n[i]}"${o.off[i] ? ' disabled' : ''}`;
    if (!nw() || window.__steps172 === false) return `${o.mid || ''}<button class="btn icon" ${at(0)}>‹</button><button class="btn icon" ${at(1)}>›</button></div>`;
    return `</div><div class="wr-nav st-nav${o.mid ? ' st3' : ''}"><button class="btn sm" ${at(0)}><span aria-hidden="true">‹</span><span class="st-w">${o.t[0]}</span></button>${o.mid || ''}<button class="btn sm" ${at(1)}><span class="st-w">${o.t[1]}</span><span aria-hidden="true">›</span></button></div>`;
  }
  const undo = (m, f) => (window.Motion && window.Motion.undoToast ? window.Motion.undoToast(m, f) : toast(m));          // 1.33: a delete with a way back
  // ---------------- navigation ----------------
  let stack = [{ name: 'days' }];
  let rootName = 'days', tabRoot = 'days';          // 1.66: tabRoot = the tab Settings was opened from (Settings is a page over it now)
  const nw = () => !!(window.N166 && window.N166.on());          // 1.66: the new look
  const daysRoot = () => (nw() ? 'workouts' : 'days');          // 1.66: the tab the workout days are on
  const scrollMemo = {}, spotMemo = {}, pageKey = e => e.name + JSON.stringify(e.params || {});
  // 1.72: on the two longest lists (every exercise, every workout) the rows off the screen are laid out only when they come near it, so the
  // length of the page above you is a guess: coming back, the row that was at the top of the screen is put where it was
  const WAITS = / Chrome\//.test(navigator.userAgent); if (WAITS) document.documentElement.classList.add('waits');          // (an iPhone's browser moves the page while it does so: there every row is laid out at once, as before)
  const longRows = () => viewEl.querySelectorAll('#libResults .ex-card, #histList .hist-item');
  function keepSpot() {
    const k = pageKey(stack[stack.length - 1]); delete spotMemo[k]; if (window.scrollY < 60) return; const r = longRows(); if (r.length < 24) return;
    let a = 0, z = r.length - 1; while (a < z) { const m = (a + z) >> 1; if (r[m].getBoundingClientRect().bottom > 80) z = m; else a = m + 1; }
    spotMemo[k] = { i: a, id: r[a].dataset.id || '', top: r[a].getBoundingClientRect().top, y: window.scrollY };
  }
  // the rows above settle in the next frames: the row is put back until it has stood still for four of them. As soon as the page is anywhere else
  // than where this left it (a finger, a script), it is let go: a busy phone must never pull back a page that has moved on
  function toSpot(k, sp, o) {
    if (!sp || pageKey(stack[stack.length - 1]) !== k || (o && Math.abs(window.scrollY - o.y) > 1)) return; const r = longRows(); if (!r.length) return;
    let e = r[sp.i]; if (sp.id && (!e || e.dataset.id !== sp.id)) e = [...r].find(x => x.dataset.id === sp.id) || r[Math.min(sp.i, r.length - 1)]; if (!e) return;
    if (!o && WAITS) { const at = Array.prototype.indexOf.call(r, e), n = Math.ceil(2400 / Math.max(40, e.offsetHeight)); for (let j = Math.max(0, at - n); j < Math.min(r.length, at + n); j++) r[j].style.contentVisibility = 'visible'; }          // the ones around it are laid out now, so nothing moves after the first picture
    const d = e.getBoundingClientRect().top - sp.top, off = Math.abs(d) > 0.5; if (off) window.scrollTo(0, window.scrollY + d);
    const n = o ? o.n - 1 : 12, ok = off || !o ? 0 : o.ok + 1; if (n > 0 && ok < 4) { const y = window.scrollY; requestAnimationFrame(() => toSpot(k, sp, { n, ok, y })); }
  }
  // 1.78 (30): a page with years of workouts opens with its first 40 rows; the others are written right after the picture, 80 at a time, before anyone can
  // scroll to them. Coming back to the page, and drawing it again where it stands, write all of them at once: the place on the page must be there.
  const HEAD = 40; let fresh = false, rows8 = null;          // rows8: the rows still to come { list, row (one row's html) }
  const rowsHtml = (list, row) => { if (!fresh || list.length <= HEAD + 20) { rows8 = null; return list.map(row).join(''); } rows8 = { list: list.slice(HEAD), row }; return list.slice(0, HEAD).map(row).join(''); };
  function moreRows(box) {
    const r = rows8; if (!r) return; const el = box || viewEl.querySelector('#histList > .card'); if (!el || !el.isConnected) { rows8 = null; return; }
    el.insertAdjacentHTML('beforeend', r.list.splice(0, 80).map(r.row).join('')); if (!r.list.length) { rows8 = null; return; } setTimeout(() => { if (rows8 === r) moreRows(el); }, 16);
  }
  function go(name, params) {
    keepSpot();
    if (name === 'sessionEdit' && params) { const s0 = D.sessions.find(x => x.id === params.id); editWas = s0 ? { id: s0.id, start: s0.start, ex: exIdsOf(s0) } : null; }          // 1.77: the workout as it was before the edit, for the records of the workouts after it
    stack.push({ name, params: params || {} }); rows8 = null; fresh = window.__fast178 !== false; try { render(); } finally { fresh = false; } if (rows8) window.Fast.soon(() => moreRows());
  }
  // 1.78: during a workout the phone sleeps by its own timer. Until 1.77 the screen was held on
  // from the first look at the workout until Finish, on every page. "Keep the screen on" in Settings → Workouts holds it on again, only
  // while the workout's own page is open.
  const keepOn = () => D.settings.keepOn === true, awake = on => { if (S.isAndroid && window.Android && window.Android.keepAwake) window.Android.keepAwake(!!on); };
  function leaving(entry) { const v = VIEWS[entry.name]; if (v && v.leave) v.leave(entry.params || {}); }
  function back() { if (stack.length > 1) { leaving(stack.pop()); render(true); return true; } return false; }
  function setRoot(name) { stack.forEach(leaving); rootName = name; if (name !== 'settings') tabRoot = name; stack = [{ name, params: {} }]; render(); }
  // 1.35.2: Back first closes the AI question, a picture, a sheet or a page; on another tab's first page it goes to Today,
  // and only on Today does it leave the app (as most phone apps do)
  window.appBack = function () {
    if (window.Cloud && window.Cloud.aiDismiss && window.Cloud.aiDismiss()) return true;
    if (closeLightbox()) return true; if (closeSheet()) return true; if (pick && stack[stack.length - 1].name === 'picker') { lib = pick.saved; pick = null; }
    if (back()) return true;
    if (stack.length === 1 && nw() && rootName === 'settings') { setRoot(tabRoot); return true; }          // 1.66: back to the tab it was opened from
    if (stack.length === 1 && window.__calm !== false && ['calories', 'library', 'workouts', 'clubs', 'history', 'settings'].includes(rootName) && !$('#nav').classList.contains('hidden')) { setRoot('days'); return true; }
    return false;
  };
  window.appPause = function () { S.save(true); };

  let viewTimers = [];
  function later(fn, ms, repeat) { const id = repeat ? setInterval(fn, ms) : setTimeout(fn, ms); viewTimers.push({ id, repeat }); return id; }
  function clearViewTimers() { viewTimers.forEach(t => t.repeat ? clearInterval(t.id) : clearTimeout(t.id)); viewTimers = []; }

  function render(restoreScroll) {
    const cur = stack[stack.length - 1];
    const v = VIEWS[cur.name];
    clearViewTimers();
    viewEl.className = 'view' + (cur.name === 'session' ? ' session-mode' : '') + (cur.name === 'choose' ? ' choose-mode' : '');
    viewEl.innerHTML = v.html(cur.params);
    if (v.mount) v.mount(cur.params);
    const key = cur.name + JSON.stringify(cur.params || {});
    window.scrollTo(0, restoreScroll && scrollMemo[key] ? scrollMemo[key] : 0); if (restoreScroll && spotMemo[key]) toSpot(key, spotMemo[key]);
    const tabOn = nw() ? window.N166.tabOf(rootName, tabRoot) : rootName;
    $$('.nav-btn').forEach(b => b.classList.toggle('on', b.dataset.nav === tabOn));
    const nf = $('#navFood'); if (nf) nf.style.display = window.Calories && !window.Calories.on() ? 'none' : '';      // v1.12: the Food tab, unless calories are switched off
    const noNav = ['session', 'picker', 'choose'].includes(cur.name) || !!v.noNav;
    $('#nav').classList.toggle('hidden', noNav);
    document.body.classList.toggle('no-nav', noNav);
    window.Fast.begin(); try { if (window.App && window.App.afterRender) window.App.afterRender(cur.name); } finally { window.Fast.end(); }          // 1.78 (26): the helpers look at the new page together, then change it together (fast178.js)
  }
  function rerender() { // keep scroll position
    const cur = stack[stack.length - 1];
    scrollMemo[cur.name + JSON.stringify(cur.params || {})] = window.scrollY; keepSpot();
    render(true);
  }
  window.addEventListener('scroll', () => { const cur = stack[stack.length - 1]; scrollMemo[cur.name + JSON.stringify(cur.params || {})] = window.scrollY; }, { passive: true });

  // ---------------- starter days ----------------
  const STARTERS = [
    { name: 'Chest & Triceps (Push)', items: ['bench-press', 'incline-db-press', 'cable-fly-high', 'pec-deck', 'triceps-pushdown', 'overhead-cable-ext'] },
    { name: 'Back & Biceps (Pull)', items: ['lat-pulldown-wide', 'seated-cable-row', 'one-arm-db-row', 'straight-arm-pulldown', 'cable-bar-curl', 'cable-hammer-curl'] },
    { name: 'Legs', items: ['back-squat', 'leg-press', 'leg-extension', 'seated-leg-curl', 'romanian-deadlift', 'standing-calf-raise'] },
    { name: 'Shoulders & Arms', items: ['smith-ohp', 'cable-lateral-raise', 'reverse-pec-deck', 'db-shrug', 'preacher-curl', 'bayesian-curl', 'single-arm-pushdown'] },
    { name: 'Arm Day', items: ['cable-bar-curl', 'preacher-curl', 'cable-hammer-curl', 'triceps-pushdown', 'overhead-cable-ext', 'skull-crusher'] },
  ];
  // 1.35.2: a custom exercise's muscles are picked from the names the library uses (they were typed, so they rarely matched)
  const CX_MUS = ['Upper chest', 'Mid chest', 'Lower chest', 'Front delts', 'Side delts', 'Rear delts', 'Lats', 'Upper back', 'Mid back', 'Lower back', 'Upper traps', 'Biceps', 'Brachialis', 'Triceps', 'Forearms', 'Abs', 'Obliques', 'Glutes', 'Quads', 'Hamstrings', 'Adductors', 'Calves'];
  // 1.35.2: the starter days' names written the same way (the old ones stay for the tests)
  const STARTER_NAMES = ['Push: chest & triceps', 'Pull: back & biceps', 'Legs', 'Shoulders & arms', 'Arms'];
  const readyDays = () => STARTERS.map((s, i) => ({ name: window.__calm === false ? s.name : STARTER_NAMES[i] || s.name, items: s.items.filter(id => S.getEx(id)).map(ex => ({ ex, sets: 3, reps: 10 })) }));          // (1.78: the first questions can add them too)

  // ---------------- VIEWS ----------------
  const VIEWS = {};

  // ===== Days (home) =====
  // v1.9: a greeting with the person's first name (when signed in) and today's date
  function greeting() {
    const hr = new Date().getHours(), p = S.meta && S.meta.profile, nm = p && p.name ? String(p.name).trim().split(/\s+/)[0] : '';
    return (hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + (nm ? ', ' + nm : '');
  }
  const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayLong = () => { const d = new Date(); return `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`; };          // 1.78: in our own words (the browser's own way loads its language tables first, before the first screen)
  // 1.47.1 (1): the card a phone with no days yet shows
  const noDaysCard = () => `<div class="empty"><div class="big">🏋️</div><h2>No days yet</h2><p>Create a day and pick the exercises you want in it, or start from 5 ready-made days for a usual gym.</p>
          <div class="mt16"><button class="btn primary" data-act="newDay">Create a day</button></div>
          <div class="mt8"><button class="btn" data-act="addStarters">Add 5 starter days</button></div>${ACT.progImport ? `<div class="mt8"><button class="btn" data-act="progImport">Import a program</button></div>` : ''}${D.settings.plans ? `<div class="mt8"><button class="btn" data-act="plansOpen">Plans</button></div>` : ''}${ACT.daysAddCode ? `<div class="mt8"><button class="btn" data-act="daysAddCode">Add shared days</button></div>` : ''}</div>`;
  VIEWS.days = {
    html() {
      // v1.22: this is the Today page: the day in rings and the next workout first (today.js), then the cards, then your days
      let h = `<div class="top home-top"><div class="grow"><div class="eyebrow">${esc(todayLong())}</div><h1 style="--gn:${Math.max(12, greeting().length)}">${esc(greeting())}</h1></div></div>`;          // 1.65.2: --gn: its letters, so it fits one line (app165.css)
      if (D.active) {
        h += `<div class="card tap" data-act="resume" style="background:var(--accent-bg);border-color:var(--accent);box-shadow:var(--glow)"><div class="row"><div class="grow"><div class="title accent">Workout in progress</div>
          <div class="small muted">${esc(D.active.dayName)} · ${D.active.pauseAt ? 'paused at ' + fmtDur(S.liveMs(D.active)) : 'started ' + fmtDur(Date.now() - D.active.start) + ' ago'}</div></div><span class="btn sm primary">Open ▶</span></div></div>`;
      }
      // 1.47.1 (1): a phone with no days yet starts with its first step (it was below the rings and tiles, behind the bottom bar)
      const early = !D.days.length && window.__calm !== false;
      if (early) h += noDaysCard();
      h += window.CloudUI && window.CloudUI.noticeCard ? window.CloudUI.noticeCard() : '';          // 1.61: a notice from GymDay
      h += window.CloudUI && window.CloudUI.banner ? window.CloudUI.banner() : '';
      h += window.Guide && window.Guide.newsBanner ? window.Guide.newsBanner() : '';          // 1.42: what's new, as a line
      h += window.ShareDays ? window.ShareDays.card() : '';          // 1.57: days a club mate sent you
      h += window.Today ? window.Today.top() : '';
      const glance = (window.Today ? '' : goalCard()) + (window.Insights ? window.Insights.homeCards() : '');      // v1.22: the week's goal is in Today's rings
      if (glance) h += `<div class="sec-h"><span>At a glance</span></div>` + glance;
      if (!D.days.length && !early) h += noDaysCard();
      const dayBtns = `${D.settings.plans ? `<button class="btn sm" data-act="plansOpen">Plans</button>` : ''}<button class="btn sm" data-act="newDay">+ New day</button>${ACT.daysShare ? `<button class="btn sm" data-act="daysShare">Share</button>` : ''}`;      // 1.57: Share days
      if (D.days.length) h += `<div class="sec-h days-h"><span>Your days</span><span class="sec-n">${D.days.length}</span><span class="seg">${dayBtns}</span></div>`;
      for (const d of D.days) {
        const st = S.dayStats(d.id);
        // 1.38 (8): every main body part, as the Muscles page counts them (a squat: quads and glutes), in the order the day has them
        const In = window.Insights, groups = [...new Set(d.items.flatMap(i => { const ex = S.getEx(i.ex); return !ex ? [] : In && In.partsOf ? In.partsOf(ex).main : [ex.group]; }).filter(Boolean))];
        h += `<div class="card tap" data-act="openDay" data-id="${d.id}">
          <div class="row"><div class="grow"><div class="title">${esc(d.name)}</div>
            <div class="small muted mt4">${d.items.length} exercise${d.items.length === 1 ? '' : 's'}${st.count ? ` · done ${st.count}× · last ${fmtDate(st.last)}` : ' · not done yet'}</div>
            <div class="mt8">${groups.map(g => `<span class="pill">${esc(g)}</span>`).join('')}</div></div>
            <button class="btn sm primary" data-act="startDay" data-id="${d.id}">Start ▶</button></div></div>`;
      }
      if (ACT.progImport && (D.days.length || window.__calm === false)) h += V1651() ? `<div class="days-more"><button class="btn sm ghost" data-act="progImport">📷 Import a program</button>` : `<button class="linkish xs mt8" data-act="progImport">📷 Import a program from a photo or text</button>`;          // 1.65.1 (cleanup): two quiet buttons side by side, not two underlined lines      // v1.28 (1.35.2: not twice when there are no days yet)
      if (ACT.daysAddCode && D.days.length) h += V1651() ? `<button class="btn sm ghost" data-act="daysAddCode" aria-label="Add shared days (a link or code someone sent you)">📥 Add shared days</button>` : `<button class="linkish xs mt8" data-act="daysAddCode">📥 Add shared days (a link or code someone sent you)</button>`;
      if (V1651() && ACT.progImport && (D.days.length || window.__calm === false)) h += `</div>`;      // 1.57
      return h;
    }
  };

  // ===== Day: a numbered pool of exercises — drag to reorder, edit sets × reps, remove, + to add =====
  let planCtx = null; // { dayId, i } while the sets × reps panel is open
  // What the next workout will start from: the last workout, unless the plan was edited after it.
  function planLine(it, ex) {
    const pt = window.Trainer171 ? window.Trainer171.planText(it) : ''; if (pt) return pt;          // 1.71: a plan's exercise says what it asks for now
    const last = S.lastFor(ex.id);
    if (cdo(ex)) return last && !(num(it.min) && num(it.planAt) > last.session.start) ? 'Last: ' + setsSummary(last.sets, ex) : num(it.min) ? `Plan: ${fmtW(num(it.min))} min` : cdo(ex).far(ex) ? 'Time, distance and heart rate' : 'Time and heart rate';
    const planNewer = !!last && num(it.planAt) > last.session.start;
    if (last && !planNewer) return 'Last: ' + setsSummary(last.sets, ex);
    const sets = Math.max(1, Math.round(num(it.sets)) || (last ? last.sets.length : 3));
    const reps = repsOn() && ex.track !== 'time' && num(it.reps) ? ` × ${fmtW(num(it.reps))}` : '';
    return `Plan: ${sets} set${sets > 1 ? 's' : ''}${reps}`;
  }
  // 1.37 (18): "· top 52.5" (no unit, the same as last time's weight): "heaviest yet" when last time was the heaviest, else the
  // heaviest with its unit
  function bestBit(ex, xd) {
    const w = bestWord(ex, xd); return w ? ` · <span class="accent">${w}</span>` : '';
  }
  // 1.38 (11): the same words in the workout itself ("Last: 52.5 kg × 9, 8, 8 · Top set 52.5 kg" said the weight twice)
  function bestWord(ex, xd) {
    if (!xd || !xd.max) return '';
    const last = S.lastFor(ex.id), lastTop = last ? last.sets.filter(x => S.work(x) && num(x.w) > 0).reduce((m, x) => Math.max(m, num(x.w)), 0) : 0, u = ex.track === 'time' ? 'min' : unit();
    const w = ex.track === 'time' ? 'longest' : 'heaviest';
    if (lastTop && lastTop >= xd.max) return `${w} yet`;
    if (isHold(ex)) return `${w} ${holdText(xd.max)}`;
    return `${w} ${ex.track === 'bw' ? '+' : ''}${fmtW(xd.max)} ${u}`;
  }
  function planSave() {
    const d = planCtx && S.getDay(planCtx.dayId); const it = d && d.items[planCtx.i]; if (!it) return;
    const sIn = $('#planSets'), rIn = $('#planReps'), mIn = $('#planMinutes');
    if (mIn) { const v = Math.round(num(mIn.value)); if (v > 0) it.min = Math.min(600, v); else delete it.min; }          // 1.78: how long a run or a ride is meant to be
    if (sIn) { const v = Math.round(num(sIn.value)); if (v >= 1) it.sets = Math.min(20, v); }
    if (rIn) { const v = num(rIn.value); it.reps = v > 0 ? v : ''; }
    it.planAt = Date.now();
    S.save();
  }
  VIEWS.day = {
    html({ id }) {
      const d = S.getDay(id); if (!d) return `<div class="empty">Day not found</div>`;
      const st = S.dayStats(id);
      let h = `<div class="top day-top"><button class="back" data-act="back">‹</button><div class="grow" data-act="renameDay" data-id="${id}"><h1 class="ellipsis" style="font-size:22px">${window.Fun178 ? window.Fun178.dot(d, 'sp') : ''}${esc(d.name)} <span class="dim" style="font-size:14px;font-weight:400">✎</span></h1>
        <div class="sub">${d.items.length} exercise${d.items.length === 1 ? '' : 's'} to choose from${st.count ? ` · done ${st.count}×` : ''}</div></div>${d.items.length ? `<button class="btn sm primary" data-act="startDay" data-id="${id}">▶ Start</button>` : ''}<button class="btn icon" data-act="pickFor" data-id="${id}" aria-label="Add exercises" style="font-size:24px;font-weight:700;color:var(--accent)">+</button></div>`;
      if (!d.items.length) h += `<div class="empty"><p>No exercises in this day yet.</p><div class="mt12"><button class="btn primary" data-act="pickFor" data-id="${id}">+ Add exercises</button></div></div>`;
      else {
        h += (window.Pick ? window.Pick.header('day', id, d.items.length) : '') + `<div class="card" id="dayList">`;          // 1.62 (15): Select
        let n = 0;
        d.items.forEach((it, i) => {
          const ex = S.getEx(it.ex); if (!ex) return;
          const xd = D.ex[ex.id] || {}, pk = window.Pick && window.Pick.rowAttrs('day', ex.id), op = pk ? '' : ` data-act="openEx" data-id="${ex.id}"`;
          h += `<div class="day-row${pk ? pk.cls : ''}"${pk ? pk.attrs : ''} data-i="${i}">${pk ? pk.tick : ''}<div class="grip" aria-label="Drag to reorder">≡</div>
            <div class="th"${op}>${thumb(ex)}<span class="no">${++n}</span></div>
            <div class="grow"${op}><div class="nm">${esc(ex.name)}</div>
              <div class="xs muted ellipsis">${esc(ex.primary.join(', '))}</div>
              <div class="xs mt4 plan-ln"><span class="dim">${esc(planLine(it, ex))}</span>${bestBit(ex, xd)}</div></div>
            <button class="ib" data-act="planOpen" data-id="${id}" data-i="${i}" aria-label="Edit sets and reps">✎</button>
            <button class="ib x" data-act="dayRemove"${TOKA} data-id="${id}" data-i="${i}" aria-label="Remove">✕</button></div>`;
        });
        h += `</div><p class="xs dim" style="margin:-2px 2px 12px">Hold ≡ and drag to change the order. ▶ Start is at the top.</p>`;
      }
      if (ACT.daysShare && d.items.some(it => S.getEx(it.ex))) h += `<button class="btn block mt12" data-act="daysShare" data-d="${id}">Share this day</button>`;      // 1.57
      h += `<button class="btn ghost block mt12" data-act="deleteDay"${TOKA} data-id="${id}">Delete this day</button>`;
      return h + (window.Pick ? window.Pick.bar('day', id) : '');
    },
    mount({ id }) { dayDragMount(id); }
  };
  // Drag a row by its grip to reorder the day. While the finger is down rows only move with transforms
  // (nothing is re-inserted, so the touch is never lost); on release the new order is saved and redrawn.
  function dayDragMount(dayId) {
    const list = $('#dayList'); const d = S.getDay(dayId); if (!list || !d) return;
    let g = null;
    const place = () => {
      const dy = g.y - g.y0 + (window.scrollY - g.s0);
      g.row.style.transform = `translateY(${dy}px)`;
      const c = g.mid[g.from] + dy;
      let to = g.from;
      for (let j = g.from + 1; j < g.rows.length; j++) if (c > g.mid[j]) to = j;
      for (let j = g.from - 1; j >= 0; j--) if (c < g.mid[j]) to = j;
      g.to = to;
      g.rows.forEach((r, j) => {
        if (j === g.from) return;
        const sh = (j < g.from && j >= to) ? g.h : (j > g.from && j <= to) ? -g.h : 0;
        r.style.transform = sh ? `translateY(${sh}px)` : '';
      });
    };
    const tick = () => {
      if (!g) return;
      if (!document.body.contains(g.row)) { g = null; return; }
      const edge = 90, vh = window.innerHeight;
      if (g.y < edge) window.scrollBy(0, -Math.ceil((edge - g.y) / 6));
      else if (g.y > vh - edge) window.scrollBy(0, Math.ceil((g.y - (vh - edge)) / 6));
      place();
      g.raf = requestAnimationFrame(tick);
    };
    const end = commit => {
      if (!g) return;
      cancelAnimationFrame(g.raf);
      const { from, to, rows } = g; g = null;
      if (commit && to !== from) {
        const order = rows.map(r => +r.dataset.i);
        const [moved] = order.splice(from, 1); order.splice(to, 0, moved);
        const shown = new Set(order);
        d.items = order.map(i => d.items[i]).concat(d.items.filter((_, i) => !shown.has(i)));
        S.save(true);
      }
      rerender();
    };
    let hold = null;          // 1.69: { row, x, y, id, t }: a press that may become a hold
    const unhold = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
    const begin = (row, y, id, cap) => {
      const rows = $$('.day-row', list);
      const from = rows.indexOf(row); if (from < 0 || !document.body.contains(row)) return;
      const rects = rows.map(r => r.getBoundingClientRect());
      g = { row, rows, from, to: from, id, y0: y, y, s0: window.scrollY, h: rects[from].height, mid: rects.map(r => r.top + window.scrollY + r.height / 2) };
      try { if (cap) cap.setPointerCapture(id); } catch (err) { }
      row.classList.add('dragging');
      rows.forEach(r => { if (r !== row) r.classList.add('shift'); });
      if (S.isAndroid) window.Android.vibrate(15);
      g.raf = requestAnimationFrame(tick);
    };
    list.addEventListener('pointerdown', e => {
      if (g) return; unhold();
      const grip = e.target.closest('.grip'); if (grip) { e.preventDefault(); begin(grip.closest('.day-row'), e.clientY, e.pointerId, grip); return; }
      const row = e.target.closest('.day-row'); if (!row || !window.Near169 || e.button > 0 || row.classList.contains('kc-selrow') || e.target.closest('button, a, input')) return;
      const id = e.pointerId, y = e.clientY; hold = { row, x: e.clientX, y, id, t: setTimeout(() => { hold = null; if (!g && !document.body.classList.contains('kc-dragging')) begin(row, y, id, null); }, 420) };          // the same hold as for an exercise in a workout (exorder.js)
    });
    list.addEventListener('pointermove', e => { if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 6) unhold(); if (g && e.pointerId === g.id) { g.y = e.clientY; e.preventDefault(); } });
    list.addEventListener('pointerup', e => { unhold(); if (g && e.pointerId === g.id) { g.y = e.clientY; place(); end(true); quiet(); } });
    list.addEventListener('pointercancel', e => { unhold(); if (g && e.pointerId === g.id) end(false); });
    list.addEventListener('touchmove', e => { if (g && e.cancelable) e.preventDefault(); }, { passive: false });          // held: the page must not scroll away under the finger
    list.addEventListener('contextmenu', e => { if (window.Near169 && e.target.closest('.day-row')) e.preventDefault(); });
    const quiet = () => { const t0 = Date.now(), stop = e => { if (Date.now() - t0 < 350) { e.stopPropagation(); e.preventDefault(); } document.removeEventListener('click', stop, true); }; document.addEventListener('click', stop, true); setTimeout(() => document.removeEventListener('click', stop, true), 360); };          // letting go is not a tap on what now lies there
  }

  // ===== Library / picker =====
  let lib = { q: '', group: 'All', equip: 'All' };
  let pick = null; // { mode:'day'|'session'|'choose'|'swap', dayId, idx, label, ids:Set, have:Set (already there), saved:lib filters }
  // 1.33: an exercise picked from a search keeps that search for next time (on this phone)
  function libKeepQ() {
    const t = (lib.q || '').trim().slice(0, 30); if (t.length < 2) return;
    const l = Array.isArray(S.meta.libQs) ? S.meta.libQs : (S.meta.libQs = []), i = l.findIndex(x => x.toLowerCase() === t.toLowerCase());
    if (i >= 0) l.splice(i, 1); l.unshift(t); l.length = Math.min(l.length, 6); S.saveMeta();
  }
  // 1.33 (43): picking exercises, the ones you have done most in the last 90 days come first (a recent one counts more)
  function usage() {
    const m = new Map(); if (!(stack[stack.length - 1].name === 'picker' && !lib.q.trim() && lib.group === 'All')) return m;
    const now = Date.now(), from = now - 90 * 86400000;
    for (const x of D.sessions) if (x.start >= from) for (const it of x.items || []) if (it.sets && it.sets.some(y => y.done)) m.set(it.ex, (m.get(it.ex) || 0) + 1 + (x.start > now - 21 * 86400000 ? 1 : 0));
    return m;
  }
  // 1.42 (67): the exercise search forgives (new ways): plurals (squats, hammer curls), words joined or split (chinup, skull crusher),
  // the gym's short names (OHP, BSS, DB) and a letter or two off (leg extention); the closest name comes first (pull up: Pull-Up, not
  // Face Pull; bicep curl: Dumbbell Curl)
  const EX_SHORT = { ohp: 'overhead press', bss: 'bulgarian split squat', sldl: 'stiff leg deadlift', db: 'dumbbell', dbs: 'dumbbell', bb: 'barbell', kb: 'kettlebell', dl: 'deadlift', bp: 'bench press', pullup: 'pull up', chinup: 'chin up', pushup: 'push up', pushups: 'push up', pullups: 'pull up', chinups: 'chin up', situps: 'sit up', situp: 'sit up', flye: 'fly', flyes: 'fly', pulldown: 'pull down', pushdown: 'push down' };
  const exNorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const exSing = w => (w === 'ups' ? 'up' : w.length > 4 && /[^aeiou]ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 4 && /(ches|shes|sses|xes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w);
  // 1.79: "10 push ups", "3 sets squats": the number is not part of the name
  const exBare = q => { const t = String(q || '').replace(/^\s*\d+(?:[.,]\d+)?\s*(?:x|×|reps?|sets?|kgs?|lbs?|km|mins?|minutes?|hours?|h)?\s+(?=[a-z])/i, ''); return t.trim().length >= 2 ? t : String(q || ''); };
  function exLev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (x, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const row = [i]; let lo = i;
      for (let j = 1; j <= b.length; j++) { row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); lo = Math.min(lo, row[j]); }
      if (lo > max) return max + 1; prev = row;
    }
    return prev[b.length];
  }
  function exQuery(q) {
    const toks = exNorm(exBare(q)).split(' ').map(w => EX_SHORT[w] || w).join(' ').split(' ').filter(Boolean).map(exSing), phrase = toks.join(' '), squash = toks.join(''), memo = new Map();
    return e => {
      if (memo.has(e.id)) return memo.get(e.id);
      const nameW = exNorm(e.name).split(' ').filter(Boolean).map(exSing), nameS = nameW.join(''), akaL = (e.aka || []).map(a => exNorm(a).split(' ').filter(Boolean).map(exSing)), akaW = [].concat(...akaL);
      const other = exNorm(e.primary.join(' ') + ' ' + (e.secondary || []).join(' ') + ' ' + e.group + ' ' + e.equip).split(' ').filter(Boolean).map(exSing);
      let s = 0;
      for (const t of toks) {
        let v = 0;
        if (nameW.includes(t)) v = 4; else if (t.length >= 2 && nameW.some(w => w.startsWith(t))) v = 3;
        else if (akaW.some(w => w === t || (t.length >= 3 && w.startsWith(t)))) v = 3;
        else if (t.length >= 4 && (nameS.includes(t) || akaL.some(a => a.join('').includes(t)))) v = 3;
        else if (other.some(w => w === t || (t.length >= 3 && w.startsWith(t)))) v = 1;
        else if (t.length >= 5) { const max = t.length >= 8 ? 2 : 1; if (nameW.concat(akaW).some(w => exLev(w, t, max) <= max)) v = 2; }
        if (!v) { memo.set(e.id, 0); return 0; }
        s += v;
      }
      const sing = nameW.join(' ');
      if (sing === phrase) s += 10;
      else if (toks.length > 1) {                                        // a phrase (pull up, hammer curl): where it stands in the name; one word keeps the usual order
        if (sing.startsWith(phrase)) s += 6; else if (sing.includes(phrase) || akaL.some(a => a.join(' ') === phrase)) s += 4;
        if (nameS.includes(squash)) s += 2;
        s -= 0.1 * Math.max(0, nameW.length - toks.length);              // the shorter name, the closer
      }
      memo.set(e.id, s); return s;
    };
  }
  // 1.49 (b): when no exercise has every word, the ones with most of them ("seated pec deck fly" finds Pec Deck Fly): at least half the
  // words, one of them in the name or another name
  function exQueryLoose(q) {
    const toks = exNorm(exBare(q)).split(' ').map(w => EX_SHORT[w] || w).join(' ').split(' ').filter(Boolean).map(exSing), need = Math.max(1, Math.ceil(toks.length / 2));
    return e => {
      const nameW = exNorm(e.name).split(' ').filter(Boolean).map(exSing), nameS = nameW.join(''), akaL = (e.aka || []).map(a => exNorm(a).split(' ').filter(Boolean).map(exSing)), akaW = [].concat(...akaL);
      const other = exNorm(e.primary.join(' ') + ' ' + (e.secondary || []).join(' ') + ' ' + e.group + ' ' + e.equip).split(' ').filter(Boolean).map(exSing);
      let s = 0, hit = 0, strong = 0; const got = [];
      for (const t of toks) {
        let v = 0;
        if (nameW.includes(t)) v = 4; else if (t.length >= 2 && nameW.some(w => w.startsWith(t))) v = 3;
        else if (akaW.some(w => w === t || (t.length >= 3 && w.startsWith(t)))) v = 3;
        else if (t.length >= 4 && (nameS.includes(t) || akaL.some(a => a.join('').includes(t)))) v = 3;
        else if (other.some(w => w === t || (t.length >= 3 && w.startsWith(t)))) v = 1;
        if (v) { hit++; s += v; got.push(t); if (v >= 3) strong++; }
      }
      if (hit < need || !strong) return 0;
      const mp = got.join(' '), sing = nameW.join(' ');          // the words found, as a phrase: the whole name, another name, or the name inside it
      if (sing === mp) s += 10; else if (akaL.some(a => a.join(' ') === mp)) s += 6; else if (sing && (' ' + mp + ' ').includes(' ' + sing + ' ')) s += 4;
      return s + 2 * hit - 0.1 * Math.max(0, nameW.length - hit);
    };
  }
  // 1.63: describe what you want ("upper chest no bench", "back with dumbbells", "legs at home"): ExMean (exmean.js) reads the words and takes over from
  // the name search when they say more than a name; it shows what it read as chips (lib.xd: the ones left out) and keeps everything the filters above allow
  let xmLast = null;
  function libPool() {          // the exercises the Library's own filters allow, whatever the search says
    const xd = id => D.ex[id] || {};
    return S.allExercises().filter(e => {
      if (xd(e.id).hide) return false;
      if (window.Trainer && !window.Trainer.has(e) && !lib.all) return false;
      const grp = libView() === 'mus' ? 'All' : lib.group, eqp = libView() === 'mus' ? 'All' : lib.equip;
      if (grp === 'Fav') return !!xd(e.id).fav;
      if (grp === 'Mine' && !e.mine) return false;
      if (grp === 'Cal' || grp === 'Plyo') { if (e.kind !== (grp === 'Cal' ? 'cal' : 'plyo')) return false; }
      else if (grp !== 'All' && grp !== 'Mine' && e.group !== grp) return false;
      if (eqp !== 'All' && !(window.Gear179 ? window.Gear179.fits(e, eqp) : e.equip === eqp)) return false;
      return true;
    });
  }
  function libraryFiltered(loose) {
    xmLast = null;
    if (!lib.q.trim()) lib.xd = [];          // an empty box forgets what was left out
    if (!loose && window.__v163 !== false && window.__calm !== false && window.ExMean && lib.q.trim() && lib.group !== 'Hidden') {
      let nl = null, r = null;
      try { r = window.ExMean.run(exBare(lib.q), { get pool() { return libPool(); }, nameScore: exQuery, nameList: () => nl || (nl = libraryNames(false)), dropped: lib.xd || [] }); } catch (e) { r = null; }
      if (r) { lib.xd = (lib.xd || []).filter(id => r.pieces.some(x => x.id === id)); xmLast = r; return r.list; }
      lib.xd = [];
    }
    return libraryNames(loose);
  }
  function libraryNames(loose) {
    const toks = lib.q.trim().toLowerCase().split(/\s+/).filter(Boolean), calmQ = window.__calm !== false, qScore = loose ? exQueryLoose(lib.q) : calmQ && toks.length ? exQuery(lib.q) : null;
    const xd = id => D.ex[id] || {};
    const use = usage();
    return S.allExercises().filter(e => {
      if (lib.group === 'Hidden' && libView() !== 'mus') return !!xd(e.id).hide;
      if (xd(e.id).hide) return false;                                  // hidden exercises only show under "Hidden"
      if (window.Trainer && !window.Trainer.has(e) && !lib.all) return false;      // not at the gym being trained at (Trainer mode)
      const grp = libView() === 'mus' ? 'All' : lib.group, eqp = libView() === 'mus' ? 'All' : lib.equip;          // 1.49: the muscle menu searches everything
      if (grp === 'Fav') return !!xd(e.id).fav;
      if (grp === 'Mine' && !e.mine) return false;
      if (grp === 'Cal' || grp === 'Plyo') { if (e.kind !== (grp === 'Cal' ? 'cal' : 'plyo')) return false; }          // 1.49
      else if (grp !== 'All' && grp !== 'Mine' && e.group !== grp) return false;
      if (eqp !== 'All' && !(window.Gear179 ? window.Gear179.fits(e, eqp) : e.equip === eqp)) return false;
      if (toks.length && !qScore) { const hay = (e.name + ' ' + (e.aka || []).join(' ') + ' ' + e.primary.join(' ') + ' ' + (e.secondary || []).join(' ') + ' ' + e.group + ' ' + e.equip).toLowerCase(); if (!toks.every(t => hay.includes(t))) return false; }
      if (qScore && !(qScore(e) > 0)) return false;
      return true;
    }).map((e, i) => ({ e, i, f: xd(e.id).fav ? 0 : 1, u: use.get(e.id) || 0, s: qScore ? qScore(e) : 0 })).sort((a, b) => b.s - a.s || a.f - b.f || b.u - a.u || a.i - b.i).map(x => x.e);   // favourites first (1.33: in the picker, then the ones you do most)
  }
  function libHeadHtml(pickMode) {
    if (!pickMode && window.New166) return window.New166.libHead();          // 1.66: Workouts, with My days beside the Library
    if (!pickMode) return `<div class="top lib-top"><div class="grow"><h1>Library</h1><div class="sub">${S.allExercises().length} exercises · tap one for setup, max & history</div></div><div class="top-acts"><button class="btn sm" data-act="bodyPick">Body map</button>${window.Machine ? window.Machine.libBtn() : ''}<button class="btn sm" data-act="customEx">+ Custom</button></div></div>`;
    const n = pick.ids.size, swap = pick.mode === 'swap';
    return `<div class="top"><button class="back" data-act="pickCancel">‹</button><div class="grow"><h1>${swap ? 'Swap exercise' : 'Pick exercises'}</h1><div class="sub ellipsis">${swap ? 'Replacing ' + esc(pick.label || '') : n + ' selected'}</div></div>
      <button class="btn sm primary" data-act="pickDone" ${swap && !n ? 'disabled' : ''}>${swap ? 'Swap' : `Add (${n})`}</button></div>
      ${swap ? (window.Near169 ? window.Near169.swapBar(n ? S.getEx([...pick.ids][0]) : null) : '') : `<div class="bottom-bar pickbar"><button class="btn primary block" data-act="pickDone" ${n ? '' : 'disabled'}>${n ? `Done · add ${n} exercise${n === 1 ? '' : 's'}` : 'Tick the exercises you want'}</button></div>`}`;
  }
  // 1.49: the Library opens on the muscle menu (Muscles · All exercises · Favourites); picking exercises opens on the list
  const libView = () => lib.view || (stack[stack.length - 1].name === 'picker' || window.__calm === false || !window.MuscleMenu ? 'all' : 'mus');
  function libSegHtml() {
    if (!window.MuscleMenu) return '';
    const v = libView(), on = k => (k === 'mus' ? v === 'mus' : k === 'fav' ? v === 'all' && lib.group === 'Fav' : v === 'all' && lib.group !== 'Fav');
    const b = (k, t) => `<button class="lib-seg-b ${on(k) ? 'on' : ''}" data-act="libView" data-v="${k}" aria-pressed="${on(k)}">${t}</button>`;
    return `<div class="lib-seg" role="group" aria-label="Library">${b('mus', 'Muscles')}${b('all', 'All exercises')}${b('fav', '♥ Favourites')}</div>`;
  }
  function libChipsHtml() {
    const anyHidden = Object.keys(D.ex).some(id => D.ex[id].hide), lbl = { Mine: '★ Popular', Fav: '♥ Favourites', Cal: 'Calisthenics', Plyo: 'Plyometrics' };          // 1.35.2: the gym's usual exercises (was “My list”); your own picks are ♥ Favourites
    if (window.Near169) return window.Near169.libLine({ lib, view: libView(), picking: stack[stack.length - 1].name === 'picker', seg: libSegHtml, hidden: anyHidden || lib.group === 'Hidden' });          // 1.69: one line instead of three (near169.js)
    if (libView() === 'mus') return libSegHtml();
    return libSegHtml() + `<div class="chips" role="group" aria-label="Show"><span class="chips-lbl" aria-hidden="true">Show</span>${['All', 'Fav', 'Mine', 'Cal', 'Plyo'].concat(S.GROUPS, anyHidden || lib.group === 'Hidden' ? ['Hidden'] : []).map(g => `<button class="chip ${lib.group === g ? 'on' : ''}" data-act="libGroup" data-g="${g}" aria-pressed="${lib.group === g}">${lbl[g] || g}</button>`).join('')}</div>
      <div class="chips" role="group" aria-label="Equipment"><span class="chips-lbl" aria-hidden="true">Equipment</span>${['All'].concat(S.EQUIP).map(g => `<button class="chip ${lib.equip === g ? 'on' : ''}" data-act="libEquip" data-g="${g}" aria-pressed="${lib.equip === g}">${g}</button>`).join('')}</div>`;
  }
  // one exercise card of the Library's grid (1.49: also the muscle menu's lists)
  function exCard(e, pickMode) {
    const xd = D.ex[e.id] || {}, pic = window.__calm !== false && window.GDMedia ? window.GDMedia.list(e.id) : '';          // 1.52: ChatGPT's picture
    const tl = !pic && !(e.img && e.img.length) && window.__calm !== false && window.MuscleMenu ? window.MuscleMenu.tileFor(e) : '';
    const picked = pickMode && pick && pick.ids.has(e.id);
    const have = pickMode && pick && pick.have && pick.have.has(e.id);
    if (pickMode && window.Near169) return window.Near169.exRow(e, xd, picked, have, lib.q && window.Mark ? window.Mark(e.name, lib.q) : esc(e.name));
    return `<div class="ex-card ${pickMode ? 'pk' : ''} ${picked ? 'picked' : ''} ${have ? 'have' : ''}" data-act="${pickMode ? (have ? 'pickHave' : 'pickToggle') : 'openEx'}" data-id="${e.id}">
        ${pic ? `<img class="pic3d gdm" src="${pic}" alt="" loading="lazy" decoding="async">` : (e.img && e.img.length ? `<img src="${e.img[0]}" alt="" loading="lazy">` : (tl ? `<img class="tile3d" src="${tl}" alt="" loading="lazy">` : `<div class="ph">${esc(e.name[0])}</div>`))}
        ${xd.fav ? `<span class="badge fav">♥</span>` : (e.mine ? `<span class="badge">★</span>` : '')}${have ? `<span class="max">✓ added</span>` : (xd.max ? `<span class="max">${fmtW(xd.max)} ${unit()}</span>` : '')}
        <div class="body"><div class="name">${lib.q && window.Mark ? window.Mark(e.name, lib.q) : esc(e.name)}</div><div class="mus">${esc(e.primary.join(', '))}</div></div>
        ${pickMode && !have ? `<div class="check">${picked ? '✓' : ''}</div>` : ''}</div>`;
  }
  function libResultsHtml(pickMode) {
    const list = libraryFiltered(), T = window.Trainer;
    let h = T && T.missing() ? `<div class="lib-gym"><span class="grow">${lib.all ? 'Showing everything' : `${T.missing()} left out: ${esc(T.gym().name)} does not have the equipment`}</span><button data-act="libAll">${lib.all ? 'Only what it has' : 'Show all'}</button></div>` : '';
    const lq = Array.isArray(S.meta.libQs) ? S.meta.libQs : [];          // 1.33: the last exercise searches, while the box is empty
    if (!lib.q && lq.length) h += `<div class="kc-rq lib-rq" role="group" aria-label="Your last searches"><span class="xs muted">Searched</span>${lq.map(x => `<button class="chip sm" data-act="libRq" data-v="${esc(x)}">${esc(x)}</button>`).join('')}<button class="chip sm ghost" data-act="libRqClear" aria-label="Forget these searches">✕</button></div>`;
    if (xmLast) {          // 1.63: the search was read as a sentence: what it read (chips), then what fits all of it
      const xm = xmLast, X = window.ExMean;
      let body = `<div class="grid">${list.map(e => exCard(e, pickMode)).join('')}</div>`;
      if (!list.length && xm.allOff) {          // every part left out: the words as a name search, with the closest names when it finds none (as before)
        const near = lib.q.trim().split(/\s+/).length >= 2 ? libraryNames(true).slice(0, 12) : [];
        body = near.length ? `<div class="empty lib-near"><p>Nothing has every word of “${esc(lib.q.trim())}”. The closest:</p></div><div class="grid">${near.map(e => exCard(e, pickMode)).join('')}</div>` : `<div class="empty"><p>Nothing matches.</p></div>`;
      } else if (!list.length) {          // nothing fits: say so; with no "no" in it, the closest names help too (block pull: Rack Pull, Face Pull …)
        const near = !xm.no && lib.q.trim().split(/\s+/).length >= 2 ? libraryNames(true).slice(0, 12) : [];
        body = `<div class="empty xm-none"><p>Nothing fits all of that.</p><p class="xs muted">Tap ✕ on a part to leave it out.</p></div>` + (near.length ? `<h3 class="mm-sec">Names like it</h3><div class="grid">${near.map(e => exCard(e, pickMode)).join('')}</div>` : '');
      }
      return h + X.chipsHtml(xm) + body + X.askRow(xm);
    }
    // 1.49: the muscle menu, one muscle's exercises, or a search that names a muscle (its exercises first, then names like it)
    const MM = window.MuscleMenu;
    if (MM && !lib.q.trim() && libView() === 'mus') {
      const m = lib.mus && MM.listFor(lib.mus);
      return h + (m ? MM.listHtml(m, false, pickMode).html : MM.gridHtml());
    }
    let shown = null;
    const mq = MM && lib.q.trim() && lib.group !== 'Hidden' ? MM.match(lib.q) : null;
    if (mq) { const r = MM.listHtml(mq, true, pickMode); h += r.html; shown = r.ids; }
    const rest = shown ? list.filter(e => !shown.has(e.id)) : list;
    if (shown && rest.length) h += `<h3 class="mm-sec">Exercises named like it</h3>`;
    else if (!shown && !list.length) {
      const near = lib.q.trim().split(/\s+/).length >= 2 ? libraryFiltered(true).slice(0, 12) : [];          // 1.49 (b): the closest ones
      if (near.length) return h + `<div class="empty lib-near"><p>Nothing has every word of “${esc(lib.q.trim())}”. The closest:</p></div><div class="grid">${near.map(e => exCard(e, pickMode)).join('')}</div>`;
      h += `<div class="empty"><p>Nothing matches.</p></div>`;
    }
    h += `<div class="grid">${rest.map(e => exCard(e, pickMode)).join('')}</div>`;
    return h;
  }
  function libraryHtml(pickMode) {
    return `<div id="libHead"${pickMode && window.Near169 ? ' class="r9-lh"' : ''}>${libHeadHtml(pickMode)}</div>
      <div class="search${pickMode && window.Near169 ? ' r9-ls' : ''}"><span class="ic">⌕</span><input class="input" id="libq" placeholder="${window.Small179 && window.Small179.example() ? window.Small179.example() : window.New166 && !pickMode ? `Search ${S.allExercises().length} exercises` : 'Search exercise or muscle'}"${window.New166 ? ' aria-label="Search exercises or a muscle"' : ''} value="${esc(lib.q)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button class="clr ${lib.q ? '' : 'hidden'}" id="libClr" data-act="libClear" aria-label="Clear search">✕</button></div>
      <div id="libChips">${libChipsHtml()}</div><div id="libResults"${pickMode && window.Near169 ? ' class="r9-lr"' : ''}>${libResultsHtml(pickMode)}</div>`;
  }
  // Redraw the list around the search box without replacing the box itself. Replacing it on every
  // keystroke restarted the phone keyboard each time, which broke hold-to-delete and word suggestions.
  function libRefresh(resultsOnly) {
    const pickMode = stack[stack.length - 1].name === 'picker';
    const head = $('#libHead'), chips = $('#libChips'), res = $('#libResults');
    if (!head || !chips || !res) { rerender(); return; }
    if (!resultsOnly) {
      const sl = $$('.chips', chips).map(c => c.scrollLeft);
      head.innerHTML = libHeadHtml(pickMode);
      chips.innerHTML = libChipsHtml();
      $$('.chips', chips).forEach((c, i) => { c.scrollLeft = sl[i] || 0; });
    }
    res.innerHTML = libResultsHtml(pickMode);
    const clr = $('#libClr'); if (clr) clr.classList.toggle('hidden', !lib.q);
  }
  function libraryMount() {
    const q = $('#libq');
    if (q) q.addEventListener('input', () => { lib.q = q.value; libRefresh(true); });
    // bring a pre-selected filter chip (e.g. the body part when swapping) into view
    $$('#libChips .chips').forEach(row => { const on = $('.chip.on', row); if (!on) return; const x = on.offsetLeft - row.offsetLeft; if (x + on.offsetWidth > row.clientWidth - 16) row.scrollLeft = Math.max(0, x - 60); });     // 1.36: only when it is out of sight, so the row's name stays
  }
  VIEWS.library = { html() { return libraryHtml(false); }, mount: libraryMount };
  VIEWS.picker = { html() { return libraryHtml(true); }, mount: libraryMount };

  // setup photos grid (exercise page and the setup panel inside a workout)
  function photosHtml(id) {
    const xd = S.exData(id);
    return xd.photos.map(p => { const src = S.showPhoto(p); return `<div class="photo" data-act="viewPhoto" data-p="${esc(p)}">${src ? `<img src="${esc(src)}" alt="">` : `<div class="wait">loading…</div>`}<button class="del" data-act="delPhoto" data-id="${esc(id)}" data-p="${esc(p)}">✕</button></div>`; }).join('') +
      `<div class="photo add" data-act="addPhoto" data-id="${esc(id)}"><span class="plus">+</span><span class="xs">Setup photo</span></div>`;
  }
  let setupCtx = null; // exercise id while the setup panel is open inside a workout
  function setupLine(ex) {
    const xd = D.ex[ex.id] || {};
    const note = (xd.notes || '').trim().replace(/\s+/g, ' ');
    const n = (xd.photos || []).length, ph = n ? `${n} photo${n > 1 ? 's' : ''}` : '';
    if (!note && !n) return `<div class="setup-ln none" data-act="sxSetup" data-id="${ex.id}">+ Setup note</div>`;
    return `<div class="setup-ln" data-act="sxSetup" data-id="${ex.id}"><span class="tag">Setup</span>${esc(note)}${note && ph ? ' · ' : ''}${ph ? `<span class="ph">${ph}</span>` : ''}</div>`;
  }

  // ===== Exercise detail =====
  // 1.49: the exercise page in tabs: About · History · Progress · Records · Club. On top (1.52), ChatGPT's clip of the exercise on
  // repeat, or a hold's picture (media.js), else its photos; the photos then move into About. About opens with the target muscles: the 3D body,
  // front and back (main muscles red, helpers blue), the muscles named under it, then how to do it, similar exercises, setup and
  // the video. With __calm off (the older tests) the page is the 1.48 one: everything in one long page.
  const EX_TABS = [['about', 'About'], ['history', 'History'], ['progress', 'Progress'], ['records', 'Records'], ['club', 'Club']];
  const L3 = () => (window.__calm !== false && window.Live3D && window.Live3D.supported && window.Live3D.supported() ? window.Live3D : null);
  let exViewer = null, exViewerId = '';
  function exHero(ex, med) {
    // 1.52: ChatGPT's clip, played muted on repeat (the player is put in by mount); a hold has no clip and shows its picture
    if (med && med.v) return `<div class="hero3d gd-vidbox" id="hero3d" data-id="${esc(ex.id)}" role="img" aria-label="${esc(ex.name)}: ${window.GDMedia && window.GDMedia.once && window.GDMedia.once(ex.id) ? 'a video of getting into the position, which then stays on it' : 'a video of the movement, on repeat'}."><button class="h3-pp" id="h3pp" data-act="exAnimPause" aria-label="Pause" hidden>${IC_PAUSE}</button></div>`;
    if (med && med.h) return `<div class="hero3d gd-vidbox gd-hold" id="hero3d" data-id="${esc(ex.id)}" role="img" aria-label="${esc(ex.name)}: the position to hold."><img class="gd-vid" src="${med.h}" alt="" decoding="async"></div>`;
    if (ex.img && ex.img.length) return `<div class="hero" data-act="heroTap"><img id="hero" src="${esc(String(ex.img[0]))}" alt="">${ex.img.length > 1 ? '<div class="frame" id="heroLbl">start → end</div>' : ''}</div>`;
    return '';
  }
  // 1.49 (b): an assisted machine: its weight is the help, so less is stronger; no heaviest and no one-rep max
  function assistRecordsHtml(ex, id) {
    const sets = []; for (const r of S.sessionsFor(id)) if (r.session.keep !== false) for (const x of r.sets) { const w = num(x.w), n = num(x.r); if (n > 0) sets.push({ w, n, at: r.session.start }); }
    const least = sets.reduce((m, x) => (!m || x.w < m.w || (x.w === m.w && x.n > m.n) ? x : m), null);
    const mr = sets.reduce((m, x) => (!m || x.n > m.n || (x.n === m.n && x.w < m.w) ? x : m), null);
    const rows = [];
    if (least) rows.push(['Least help', least.w > 0 ? `−${fmtW(least.w)} ${unit()} × ${fmtW(least.n)}` : `no help × ${fmtW(least.n)}`, least.at]);
    if (mr) rows.push(['Most reps in a set', `${fmtW(mr.n)}${mr.w > 0 ? ` with −${fmtW(mr.w)} ${unit()}` : ''}`, mr.at]);
    const v = recordsFor(id).vol; if (v && repsOn()) rows.push(['Most lifted in one workout', `${fmtBig(v.v)} ${unit()}`, v.date]);
    const h = `<p class="xs dim mt8 asst-note">The weight here is the machine's help: less help is stronger. What a set lifts is your body weight minus the help.</p>`;
    return h + (rows.length && repsOn() ? `<div class="card"><h3>Your records</h3>${rows.map(r => `<div class="cmp-row"><span class="grow muted">${r[0]}</span><span style="text-align:right">${r[1]} <span class="xs dim">· ${fmtDate(r[2])}</span></span></div>`).join('')}</div>`
      : `<div class="empty"><p>Log this exercise and your records show here.</p></div>`);
  }
  function exRecordsHtml(ex, id, xd, best) {
    if (ex.assist) return assistRecordsHtml(ex, id);
    if (cdo(ex)) return cdo(ex).records(ex);
    const u = ex.track === 'time' ? 'min' : unit(), hold = isHold(ex);
    const tile = (k, label, val, sub, approx) => `<div class="stat tap" data-act="editMax" data-id="${id}" data-k="${k}"><div class="k2">${label}</div>
        <div class="v">${val ? (hold ? holdText(val) : (approx ? '≈ ' : '') + fmtW(val) + ` <span class="muted" style="font-size:15px;font-weight:600">${u}</span>`) : '<span class="dim">—</span>'}</div><div class="k">${sub}</div></div>`;
    const est = ex.track === 'weight' && repsOn() ? recordsFor(id).e : null, estV = est ? Math.round(est.v * 2) / 2 : 0;
    let h = `<div class="stats mt8">${tile('max', ex.track === 'time' ? 'Best time' : 'Heaviest', xd.max, xd.max ? (window.Own180 && window.Own180.isPre(id, xd.max) ? window.Own180.whenTxt(window.Own180.isPre(id, xd.max)).toLowerCase().replace('gymday', 'GymDay') : `updates itself${xd.maxDate ? ' · ' + fmtDate(xd.maxDate) : ''}`) : 'tap to enter')}
        ${ex.track === 'time' ? '' : xd.orm ? tile('orm', 'One-rep max', xd.orm, window.Max179 ? window.Max179.byTxt(xd).replace(/^Typed /, 'typed by you · ').replace(/^Typed$/, 'typed by you').replace(/^Lifted/, 'lifted') : `typed by you${xd.ormDate ? ' · ' + fmtDate(xd.ormDate) : ''}`) : tile('orm', 'One-rep max', estV, estV ? 'estimate · tap to enter yours' : 'tap to enter', !!estV)}</div>
        ${window.Max179 ? window.Max179.onPage(id) : ''}${window.Real172 ? window.Real172.best(ex, xd.max) : ''}${best ? `<p class="xs dim" style="margin:-4px 2px 12px">Best logged set: ${esc(bestText(best, ex))}</p>` : ''}`;
    if (est) h += `<p class="xs dim" style="margin:-8px 2px 12px">Estimated one-rep max: <b class="accent">${fmtW(estV)} ${unit()}</b>, based on ${fmtW(est.w)} × ${est.r} ${whenText(est.date)}.</p>${srcLine('orm')}`;
    // the best for each number of reps (the heaviest weight lifted for at least that many), most reps, the biggest workout
    if (ex.track !== 'time') {
      const sets = []; for (const r of S.sessionsFor(id)) if (r.session.keep !== false) for (const x of r.sets) { const w = num(x.w), n = num(x.r); if (w > 0 || n > 0) sets.push({ w, n, at: r.session.start }); }
      const rows = [];
      if (repsOn()) for (const k of [1, 3, 5, 8, 10, 12]) { let b = null; for (const x of sets) if (x.n >= k && x.w > 0 && (!b || x.w > b.w)) b = x; if (b) rows.push([`${k} rep${k === 1 ? '' : 's'}`, `${fmtW(b.w)} ${unit()}${b.n > k ? ` <span class="dim">(× ${fmtW(b.n)})</span>` : ''}`, b.at]); }
      const mr = sets.reduce((m, x) => (!m || x.n > m.n || (x.n === m.n && x.w > m.w) ? x : m), null);
      if (repsOn() && mr && mr.n > 0) rows.push(['Most reps in a set', `${fmtW(mr.n)}${mr.w ? ` × ${fmtW(mr.w)} ${unit()}` : ''}`, mr.at]);
      const v = recordsFor(id).vol; if (v && repsOn()) rows.push(['Most lifted in one workout', `${fmtBig(v.v)} ${unit()}`, v.date]);
      if (rows.length) h += `<div class="card"><h3>Your records</h3>${rows.map(r => `<div class="cmp-row"><span class="grow muted">${r[0]}</span><span style="text-align:right">${r[1]} <span class="xs dim">· ${fmtDate(r[2])}</span></span></div>`).join('')}</div>`;
      else h += `<div class="empty"><p>Log this exercise and your records show here.</p></div>`;
    }
    return h;
  }
  // the target muscles, front and back, in the new body: what it is for at its brightest, what helps in blue; focus = one part only
  const tmFigs = (ex, focus) => { const lv = focus ? { [focus]: 3 } : window.BodyFig.levels(ex); return [false, true].map(b => `<figure class="tm-fig nb">${window.BodyFig.svg(p => lv[p] | 0, b, {})}<figcaption>${b ? 'Back' : 'Front'}</figcaption></figure>`).join(''); };
  VIEWS.exercise = {
    html({ id, tab }) {
      const ex = S.getEx(id); if (!ex) return `<div class="empty">Exercise not found</div>`;
      const xd = S.exData(id);
      const hist = S.sessionsFor(id);
      const best = S.bestFor(id);
      const L = L3(), MM = window.MuscleMenu, calm = window.__calm !== false, M = window.GDMedia;
      const med = calm && M && M.has(ex.id) ? { v: M.video(ex.id), h: M.hold(ex.id) } : null;          // 1.52: ChatGPT's clip or a hold's picture
      let h = `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1 style="font-size:21px">${esc(ex.name)}</h1>
        <div class="sub">${esc(ex.group)} · ${esc(ex.equip)}${ex.kind === 'cal' ? ' · calisthenics' : ex.kind === 'plyo' ? ' · plyometric' : ''}${ex.mine ? ' · ★ popular' : ''}</div></div>
        <button class="btn icon" data-act="favToggle" data-id="${id}" aria-label="Favourite" style="font-size:20px;${xd.fav ? 'color:var(--red)' : ''}">${xd.fav ? '♥' : '♡'}</button></div>`;
      h += exHero(ex, med);
      if (!calm) return h + exerciseOld(ex, id, xd, hist, best);
      const t = EX_TABS.some(x => x[0] === tab) ? tab : 'about';
      h += `<div class="ex-tabs" role="tablist" aria-label="${esc(ex.name)}">${EX_TABS.map(([k, n]) => `<button class="ex-tab ${k === t ? 'on' : ''}" role="tab" aria-selected="${k === t}" data-act="exTab" data-t="${k}">${n}</button>`).join('')}</div><div class="ex-panel" role="tabpanel">`;
      if (t === 'about') {
        // the target muscles: the 3D body front and back, filled in once drawn; the 2D map where 3D can't be drawn
        h += `<div class="card tm-card"><h3>Target muscles</h3>${window.BodyFig ? `<div class="tm-figs" id="tmFigs" data-id="${esc(id)}">${tmFigs(ex)}</div>` : (window.Insights && window.Insights.exerciseBody ? window.Insights.exerciseBody(ex).replace(/^<div class="card bodycard"><h3>Where you feel it<\/h3>/, '<div class="bodycard">') : '')}
          ${(L && GDAnatomy.chips(ex)) || (MM ? MM.targetNamesHtml(ex) : '')}</div>`;
        const vars = (ex.alt || []).filter(a => !S.getEx(a));          // variations in words (High-bar, Low-bar, Pause squat)
        if (ex.parts && Object.keys(ex.parts).length) {          // 1.50: the form card: the equipment's picture, the tip, the common mistake
          const cue = (window.GDCues2 || GDCues)(ex), g = GDAnatomy.gear(ex);          // 1.52: the new exercises' mistakes (exercises2.js)
          h += `<div class="card gd-hint">${g ? `<span class="gd-gear" role="img" aria-label="${esc(g.name)}" style="${g.style}"></span>` : ''}<div class="grow">${cue.tip ? `<div class="tm-k">Form tip</div><p class="small">${esc(cue.tip)}</p>` : ''}<div class="tm-k${cue.tip ? ' mt8' : ''}">Common mistake</div><p class="small">${esc(cue.mistake)}</p>${vars.length ? `<p class="xs muted mt8">Ways to do it: ${vars.map(esc).join(' · ')}</p>` : ''}</div></div>`;
        } else if (ex.tip || vars.length) h += `<div class="card tipcard"><span class="tip-i" aria-hidden="true">💡</span><div>${ex.tip ? `<p class="small">${esc(ex.tip)}</p>` : ''}${vars.length ? `<p class="xs muted${ex.tip ? ' mt4' : ''}">Ways to do it: ${vars.map(esc).join(' · ')}</p>` : ''}</div></div>`;
        if (window.Gear179) h += window.Gear179.strip(ex);          // 1.79 (25): what it needs, with pictures
        if (ex.steps && ex.steps.length) h += `<div class="card"><h3>How to do it</h3><ol class="steps">${ex.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
        h += `<div class="row ex-do"><button class="btn grow" data-act="addToDay" data-id="${id}">+ Add to a day</button><button class="btn primary grow" data-act="exStartNow" data-id="${id}">${D.active ? '+ Add to this workout' : cdo(ex) ? '▶ Track it now' : '▶ Start now'}</button></div>${window.Cardio178 ? `<button class="btn block ex-dn" data-act="dnOpen" data-id="${id}">I’ve already done it</button>` : ''}`;
        if (MM) h += MM.similarHtml(ex);
        if (med && ex.img && ex.img.length) h += `<div class="card"><h3>Photos</h3><div class="ex-photos">${ex.img.map((src, i) => `<img src="${esc(String(src))}" alt="${i ? 'End position' : 'Start position'}" loading="lazy">`).join('')}</div></div>`;
        h += `<div class="card"><h3>My setup</h3><p class="xs dim">Seat height, pin number, grip, bench angle… Shown under the exercise name during a workout.</p>
          <textarea class="input mt8" data-bind="notes" data-id="${id}" placeholder="e.g. seat 4, pin 7, handles at ear height">${esc(xd.notes)}</textarea>
          <div class="photos">${photosHtml(id)}</div></div>`;
        h += `<div class="card"><h3>Form video</h3><div class="row mt8"><button class="btn grow" data-act="video" data-id="${id}">▶ ${xd.video ? 'Open my saved video' : ex.video ? 'Watch how to do it' : 'Search on YouTube'}</button></div>
          <input class="input mt8" data-bind="video" data-id="${id}" value="${esc(xd.video)}" placeholder="Paste a YouTube link to save your own" inputmode="url"></div>`;
        h += `<button class="btn ghost block mt8" data-act="hideToggle" data-id="${id}">${xd.hide ? 'Show in the library again' : 'Hide from the library'}</button>`;
        if (window.Extras) h += window.Extras.exerciseExtra(ex);
        if (ex.id.startsWith('c-')) h += `<button class="btn ghost block mt8" data-act="deleteCustom" data-id="${id}">Delete custom exercise</button>`;
      } else if (t === 'history' && cdo(ex) && cdo(ex).history(ex)) h += cdo(ex).history(ex);          // 1.78: with the distance and the heart rate, and what the phone's health app brought in
      else if (t === 'history') {
        if (!hist.length) h += `<div class="empty"><div class="big">◷</div><h2>Not logged yet</h2><p>Every workout with ${esc(ex.name)} shows here, with its sets.</p></div>`;
        else {
          h += `<div class="card"><div class="row"><h3 class="grow">History</h3><span class="xs muted">done ${hist.length}×</span></div>`;
          for (const r of hist.slice(0, 60)) h += `<div class="list-item" data-act="openSession" data-id="${esc(r.session.id)}"><div class="grow"><div class="small">${fmtDate(r.session.start)} <span class="dim">· ${esc(r.session.dayName)}</span></div></div><div class="small" style="font-weight:600;text-align:right">${esc(setsSummary(r.sets, ex))}</div></div>`;
          if (hist.length > 60) h += `<div class="xs dim mt8">${hist.length - 60} older workouts are in History</div>`;
          h += `</div>`;
        }
      } else if (t === 'progress') {
        h += (hist.length || (cdo(ex) && cdo(ex).metrics(ex).some(m => cdo(ex).points(ex, m).length)) ? chartCard(ex, hist) : `<div class="empty"><div class="big">📈</div><h2>No progress to show yet</h2><p>Log ${esc(ex.name)} a few times and its chart grows here.</p></div>`) + liftNote(ex) + (window.Insights ? window.Insights.goalCard(ex) + (window.Insights.rangeCard ? window.Insights.rangeCard(ex) : '') : '');
      } else if (t === 'records') {
        h += exRecordsHtml(ex, id, xd, best);
      } else if (t === 'club') {
        h += MM ? MM.clubHtml(ex) : '';
      }
      return h + `</div><div class="mt16" style="height:8px"></div>`;
    },
    mount({ id, tab }) {
      const ex = S.getEx(id), L = L3();
      if (ex && ex.img && ex.img.length > 1 && $('#hero')) {
        let f = 0;
        later(() => { const im = $('#hero'); if (!im) return; f = 1 - f; im.src = ex.img[f]; const l = $('#heroLbl'); if (l) l.textContent = f ? 'end position' : 'start position'; }, 1400, true);
      }
      // 1.52: ChatGPT's clip. One player per exercise, kept while the page is drawn again (another tab), made again only for
      // another exercise; let go (with its decoder) when the page closes (leave).
      const vbox = ex && window.GDMedia && window.GDMedia.video(ex.id) ? $('#hero3d.gd-vidbox') : null;
      if (vbox) {
        if (!exViewer || exViewerId !== ex.id) {
          if (exViewer && exViewer.v) { try { exViewer.v.destroy(); } catch (e) { } }
          const v = window.GDMedia.player(ex.id); exViewer = { v }; exViewerId = ex.id;
          v.onbad = () => { const pp = $('#h3pp'); if (pp) pp.hidden = true; };
          v.onend = () => { if (exViewer && exViewer.v === v) exAnimPP(v.paused, v.over); };          // 1.54: a hold played once: Play again
        }
        exViewer.v.attach(vbox, vbox.querySelector('.h3-pp')); exHeroReady();
      } else if (exViewer) { try { exViewer.v.destroy(); } catch (e) { } exViewer = null; exViewerId = ''; }
      if (!ex || !L) return;
      const figs = $('#tmFigs');
      const showParts=(focus='')=>{
        const {p,s}=GDAnatomy.roles(ex,focus);
        if(exViewer && exViewerId===ex.id){exViewer.focus=focus;if(exViewer.v&&exViewer.v.setHighlight)exViewer.v.setHighlight(p,s)}
        if (!figs)return;
        figs.dataset.focus=focus;
        const nb = $('#tmFigs'); if (nb && window.BodyFig) { nb.innerHTML = tmFigs(ex, focus); return; }
        L.figure(p,s).then(r => {
        if (!figs.isConnected || figs.dataset.focus!==focus)return;
        const f = $('#tmFigs'); if (!f || f.dataset.id !== id) return;
        f.innerHTML = `<figure class="tm-fig"><img src="${r.front}" alt="Front of the body: ${esc(p.join(', '))} in red"><figcaption>Front</figcaption></figure><figure class="tm-fig"><img src="${r.back}" alt="Back of the body"><figcaption>Back</figcaption></figure>`;
      }).catch(() => { const f = $('#tmFigs'); if (f && window.Insights && window.Insights.exerciseBody) if(figs.isConnected)f.outerHTML = window.Insights.exerciseBody(ex).replace(/^<div class="card bodycard"><h3>Where you feel it<\/h3>/, '<div class="bodycard">'); });
      };
      const controls=document.querySelector('.tm-card .gd-parts');
      if(controls)controls.onclick=evt=>{
        const el=evt.target.closest('button[data-region]');if(!el)return;
        const k=el.getAttribute('aria-pressed')==='true'?'':el.dataset.region;
        controls.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.region===k)));
        const tap = controls.querySelector('.gd-tap'); if (tap) tap.textContent = k ? `Showing only: ${el.dataset.title}. Tap it again to show all.` : GDAnatomy.TAP;
        showParts(k);
      };
      showParts();
    },
    leave() { if (exViewer && exViewer.v) { try { exViewer.v.destroy(); } catch (e) { } } exViewer = null; exViewerId = ''; }
  };
  function exHeroReady() {
    const b = $('#hero3d'); if (!b || !exViewer || !exViewer.v) return;
    const m = b.querySelector('.h3-msg'); if (m) m.remove();
    const pp = $('#h3pp'); if (pp) pp.hidden = !!exViewer.v.bad; exAnimPP(exViewer.v.paused, exViewer.v.over);
  }
  function exAnimPP(paused, over) { const b = $('#h3pp'); if (!b) return; b.setAttribute('aria-label', over ? 'Play again' : paused ? 'Play' : 'Pause'); b.innerHTML = over ? IC_AGAIN : paused ? IC_PLAY : IC_PAUSE; }
  // the 1.48 page, kept for the older tests (__calm off)
  function exerciseOld(ex, id, xd, hist, best) {
    let h = `<div class="mt12"><div class="hits"><span class="k">Hits</span><div>${ex.primary.map(m => `<span class="pill accent">${esc(m)}</span>`).join('')}</div></div>
        ${ex.secondary.length ? `<div class="hits"><span class="k">Also</span><div>${ex.secondary.map(m => `<span class="pill">${esc(m)}</span>`).join('')}</div></div>` : ''}</div>`;
    if (window.Insights && window.Insights.exerciseBody) h += window.Insights.exerciseBody(ex);
    if (ex.tip) h += `<p class="small muted mt4">${esc(ex.tip)}</p>`;
    if (ex.alt && ex.alt.length) h += `<div class="mt8">${ex.alt.map(a => `<span class="pill blue">${esc(a)}</span>`).join('')}</div>`;
    h += exRecordsHtml(ex, id, xd, best).replace(/<div class="card"><h3>Your records<\/h3>[\s\S]*$/, '').replace(/<div class="empty"><p>Log this exercise and your records show here\.<\/p><\/div>$/, '');
    let pCh = '', pSet = '', pVid = '', pHist = '', pHow = '';
    pCh += chartCard(ex, hist) + liftNote(ex) + (window.Insights ? window.Insights.goalCard(ex) + (window.Insights.rangeCard ? window.Insights.rangeCard(ex) : '') : '');
    pSet += `<div class="card"><h3>My setup</h3><p class="xs dim">Seat height, pin number, grip, bench angle… Shown under the exercise name during a workout.</p>
        <textarea class="input mt8" data-bind="notes" data-id="${id}" placeholder="e.g. seat 4, pin 7, handles at ear height">${esc(xd.notes)}</textarea>
        <div class="photos">${photosHtml(id)}</div></div>`;
    pVid += `<div class="card"><h3>Form video</h3><div class="row mt8"><button class="btn grow" data-act="video" data-id="${id}">▶ ${xd.video ? 'Open my saved video' : ex.video ? 'Watch how to do it' : 'Search on YouTube'}</button></div>
        <input class="input mt8" data-bind="video" data-id="${id}" value="${esc(xd.video)}" placeholder="Paste a YouTube link to save your own" inputmode="url"></div>`;
    pHist += `<div class="card"><div class="row"><h3 class="grow">History</h3><span class="xs muted">${hist.length ? `done ${hist.length}×` : 'not logged yet'}</span></div>`;
    for (const r of hist.slice(0, 6)) pHist += `<div class="list-item"><div class="grow"><div class="small">${fmtDate(r.session.start)} <span class="dim">· ${esc(r.session.dayName)}</span></div></div><div class="small" style="font-weight:600">${esc(setsSummary(r.sets, ex))}</div></div>`;
    if (hist.length > 6) pHist += `<div class="xs dim mt8">${hist.length - 6} older sessions in History</div>`;
    pHist += `</div>`;
    if (ex.steps && ex.steps.length) pHow += `<div class="card"><h3>How to do it</h3><ol class="steps">${ex.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
    const pAdd = `<button class="btn block" data-act="addToDay" data-id="${id}">+ Add to a day</button>`;
    h += pCh + pSet + pVid + pHist + pHow + pAdd;
    h += `<button class="btn ghost block mt8" data-act="hideToggle" data-id="${id}">${xd.hide ? 'Show in the library again' : 'Hide from the library'}</button>`;
    if (window.Extras) h += window.Extras.exerciseExtra(ex);
    if (ex.id.startsWith('c-')) h += `<button class="btn ghost block mt8" data-act="deleteCustom" data-id="${id}">Delete custom exercise</button>`;
    h += `<div class="mt16" style="height:8px"></div>`;
    return h;
  }

  // ===== Choose today's exercises (shown when a day is started) =====
  let choose = null; // { dayId, ids:Set of ticked exercise ids, extra:[ids added for today only] }
  function lastDaySession(dayId) { return D.sessions.filter(s => s.dayId === dayId).sort((a, b) => b.start - a.start)[0] || null; }
  function lastLine(ex) {
    const last = S.lastFor(ex.id);
    return last ? `Last: ${setsSummary(last.sets, ex)} · ${fmtDate(last.session.start)}` : 'Not done yet';
  }
  function chooseRows(d) {
    return d.items.map(it => ({ ex: S.getEx(it.ex), extra: false })).concat(choose.extra.map(x => ({ ex: S.getEx(x), extra: true }))).filter(r => r.ex);
  }
  function openChoose(d) {
    if (!d.items.length) { toast('Add exercises to this day first'); const cur = stack[stack.length - 1]; if (!(cur.name === 'day' && cur.params.id === d.id)) go('day', { id: d.id }); return; }
    choose = { dayId: d.id, ids: new Set(), extra: [] };
    if (window.Plus) window.Plus.choosing(d, choose);                 // v1.25: a busy week ticks its short version
    // 1.33 (7): it opens with last time's exercises ticked (the first time, all of them), so Start is one tap away
    if (!choose.ids.size && window.__preTick !== false) {
      const prev = lastDaySession(d.id), did = prev ? new Set(prev.items.filter(it => !it.skipped && it.sets.some(x => x.done)).map(it => it.ex)) : null;
      const ids = chooseRows(d).map(r => r.ex.id).filter(id => !did || did.has(id));
      if (ids.length) { choose.ids = new Set(ids); choose.pre = prev ? 'last' : 'all'; }
    }
    go('choose', { id: d.id });
  }
  VIEWS.choose = {
    html({ id }) {
      const d = S.getDay(id);
      if (!d || !choose || choose.dayId !== id) return `<div class="empty"><p>Pick a day to start.</p><div class="mt12"><button class="btn primary" data-act="root" data-nav="${daysRoot()}">Go to days</button></div></div>`;
      const rows = chooseRows(d);
      const n = rows.filter(r => choose.ids.has(r.ex.id)).length;
      if (window.Near169) return window.Near169.choose(d, rows, choose, n, lastDaySession(id));          // 1.69: two lines an exercise (near169.js)
      let h = `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1 class="ellipsis">${window.Fun178 ? window.Fun178.dot(d, 'sp') : ''}${esc(d.name)}</h1><div class="sub">${choose.pre === 'last' ? 'Ticked: what you did last time. Change anything' : choose.pre === 'all' ? 'All ticked. Untick what you skip today' : "Tick what you're doing today"}</div></div></div>
        <div class="chips"><button class="chip" data-act="chooseAll">Tick all</button><button class="chip" data-act="chooseNone">Clear</button>${lastDaySession(id) ? `<button class="chip" data-act="chooseLast">Same as last time</button>` : ''}${window.Plus ? window.Plus.chooseChip() : ''}</div>${window.Plus ? window.Plus.chooseNote(d, choose) : ''}
        <div class="card">`;
      for (const r of rows) {
        const on = choose.ids.has(r.ex.id);
        h += `<div class="list-item pick-row ${on ? 'on' : ''}" data-act="chooseToggle" data-id="${r.ex.id}">${thumb(r.ex)}<div class="grow" style="min-width:0"><div class="clamp2" style="font-weight:600">${esc(r.ex.name)}</div>
          <div class="xs muted ellipsis">${esc(r.ex.primary.join(', '))}${r.extra ? ' · <span class="accent">today only</span>' : ''}</div>
          <div class="xs dim clamp2 mt4">${esc(lastLine(r.ex))}</div>${window.Sore && window.Sore.exLine ? window.Sore.exLine(r.ex) : ''}</div><div class="ck">${on ? '✓' : ''}</div></div>`;
      }
      h += `</div><button class="btn block" data-act="chooseAdd">+ Add another exercise</button>
        <div class="bottom-bar"><button class="btn primary block" data-act="chooseStart" ${n ? '' : 'disabled'}>${n ? (nw() ? `${window.N166.ic('play', 22, 1.6)}<span>Start workout · ${n} exercise${n > 1 ? 's' : ''}</span>` : `Start workout · ${n} exercise${n > 1 ? 's' : ''} ▶`) : 'Tick at least one exercise'}</button></div>`;
      return h;
    },
    leave() { choose = null; }
  };
  // After adding exercises that are not in the day's list: ask whether to keep them in the day.
  function askAddToDay(dayId, ids) {
    const d = dayId ? S.getDay(dayId) : null; if (!d) return;
    const fresh = ids.filter(ex => S.getEx(ex) && !d.items.some(i => i.ex === ex));
    if (!fresh.length) return;
    openSheet(`<h2>Save to "${esc(d.name)}" too?</h2><p class="muted">${esc(fresh.map(ex => S.getEx(ex).name).join(', '))} ${fresh.length > 1 ? "aren't" : "isn't"} in this day's list yet.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Just for today</button><button class="btn primary grow" data-act="addExtrasToDay" data-day="${d.id}" data-ids="${fresh.join(',')}">Add to day</button></div>`);
  }

  // ===== Session (the live workout, or a saved one opened for editing from History) =====
  function curEntry() { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].name === 'session' || stack[i].name === 'sessionEdit') return stack[i]; return null; }
  function inEdit() { const e = curEntry(); return !!e && e.name === 'sessionEdit'; }
  function curSession() { const e = curEntry(); if (e && e.name === 'sessionEdit') return D.sessions.find(s => s.id === e.params.id) || null; return D.active; }
  // 1.49: last time's sets for the Previous column (every set ticked then, warm-ups included, in their order)
  function prevSets(ex) { const l = S.lastFor(ex.id); return l ? (l.all || l.sets) : null; }
  function prevText(p, ex) {
    if (!p) return '';
    const w = num(p.w), r = num(p.r), rr = repsOn() && r ? ' × ' + fmtW(r) : '';
    if (ex.track === 'time') return w ? timeText(ex, w) : '';
    if (ex.track === 'bw') return w ? `${ex.assist ? '−' : '+'}${fmtW(w)}${rr}` : (r && repsOn() ? `${fmtW(r)} reps` : '');
    return w ? `${fmtW(w)}${rr}` : (r && repsOn() ? `${fmtW(r)} reps` : '');
  }
  // 1.62 (21): the tick that is drawn once when you tick (anim162.js); drawn in full everywhere else
  // 1.62 (A2): guarded actions. Text that came from somewhere else (a club message, a shared day, a picture's name, an imported
  // backup) could carry a button of its own with data-act="resetYes" or "clubLeaveYes", and the click dispatcher would run it when
  // someone tapped it. The actions that delete more than one thing, end a session, change who can see a person's data, join or
  // leave a club or grant a permission therefore run only from a <button> that carries this start's secret token. GymDay's own
  // screens put it on their genuine buttons (A.tok); stored text cannot know it. Actions that run another action named in
  // the data (readyGo, oddWYes) only run the few they were made for.
  const TOK = (() => { try { const b = new Uint8Array(12); crypto.getRandomValues(b); return Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36); } })();
  const TOKA = ` data-tok="${TOK}"`;
  const GUARD = new Set(['acctDeleteYes', 'resetYes', 'signOutWipe', 'signOutKeep', 'signOutAllYes', 'pkHistDel', 'pkDayRemove', 'clubUnban', 'deleteSession', 'sessionDelQuick', 'setDelAt', 'setDelSheet', 'dayRemove', 'sxRemove', 'clubDeleteYes', 'clubNewCodeYes', 'repDo', 'repPicYes', 'clubKickYes', 'clubLeaveYes', 'clubChallengeEndYes', 'deleteDay', 'deleteDayYes', 'deleteSessionYes', 'dayRemoveYes', 'discardYes', 'sxRemoveYes', 'cfStopYes', 'cfShGo', 'dayShareGo', 'joinLinkGo', 'clubJoinGo', 'ugcBlockYes', 'ugcRulesOk', 'askYes', 'kcMeYes', 'cfAskYes', 'recapShareGo', 'askLookYes', 'vxAiYes', 'vxUpGo']);          //
  const guardOk = el => !el || !el.dataset || !GUARD.has(el.dataset.act) || (el.tagName === 'BUTTON' && el.dataset.tok === TOK);
  const TICK162 = '<svg class="tick162" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path pathLength="20" d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const IC_TICK = '<svg class="ic" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // 1.49: pick the next exercise. a.upNext is the picked exercise's key (it.nk) until it is started, done or removed.
  function upNextIdx(a, i) {
    if (!a || !a.upNext) return -1;
    const j = a.items.findIndex(x => x.nk === a.upNext), it = a.items[j];
    return j >= 0 && j !== i && !it.fin && !it.skipped && !it.run && S.getEx(it.ex) ? j : -1;
  }
  // the exercise that comes after the one at i: the picked one, else the next still to do (going round once), or -1
  function nextIdx(a, i) {
    const p = upNextIdx(a, i); if (p >= 0) return p;
    for (let k = 1; k <= a.items.length; k++) { const j = (i + k) % a.items.length, it = a.items[j]; if (j !== i && !it.fin && !it.skipped && S.getEx(it.ex)) return j; }
    return -1;
  }
  const leftAfter = (a, i) => a.items.filter((x, k) => k !== i && !x.fin && !x.skipped && !x.run && S.getEx(x.ex));
  function upNextRow(a, i) {
    if (!a || inEdit() || window.__calm === false) return '';
    const j = nextIdx(a, i), nx = j >= 0 ? a.items[j] : null, ex = nx && S.getEx(nx.ex); if (!ex) return '';
    return `<div class="upnx"><span class="upnx-l">Up next</span><span class="upnx-n">${esc(ex.name)}</span>${leftAfter(a, i).length > 1 ? `<button class="btn sm" data-act="pickNext" data-i="${i}" aria-label="Change the next exercise">Change</button>` : ''}</div>`;
  }
  let nxPick = null;          // the Pick next sheet: { i: the exercise in hand, sel: the one chosen }
  function pickHtml(a) {
    const list = a.items.map((it, k) => ({ it, k })).filter(({ it, k }) => k !== nxPick.i && !it.fin && !it.skipped && !it.run && S.getEx(it.ex));
    const one = ({ it, k }) => {
      const ex = S.getEx(it.ex), last = S.lastFor(ex.id), on = k === nxPick.sel, n = it.sets.length;
      const meta = `${n} set${n === 1 ? '' : 's'}${last && last.sets && last.sets.length ? ' · last ' + setsSummary(last.sets, ex) : ''}`;
      return `<button class="pk${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="pickNextSel" data-k="${k}">${thumb(ex)}<span class="grow"><span class="pk-n">${esc(ex.name)}</span><span class="pk-m">${esc(meta)}</span></span><span class="pk-r" aria-hidden="true"></span></button>`;
    };
    const sel = a.items[nxPick.sel], sx = sel && S.getEx(sel.ex);
    return `<h2>Pick your next exercise</h2><p class="muted small">Machine busy? Do any one that's left. The rest keep their order.</p>
      <div class="pk-list" role="radiogroup" aria-label="Next exercise">${list.map(one).join('')}</div>
      <button class="btn primary block mt12" data-act="pickNextGo">Do ${esc(sx ? sx.name : 'it')} next</button><button class="btn ghost block mt8" data-act="closeSheet">Cancel</button>`;
  }
  function itemMeta(it, ex, edit) {
    const xd = D.ex[ex.id] || {};
    const parts = [];
    if (!edit) { const last = S.lastFor(ex.id); if (last) parts.push(`Last: ${setsSummary(last.sets, ex)}`); }
    if (edit && it.ms) parts.push(`Time ${fmtShort(it.ms)}`);
    if (xd.max) parts.push(!edit && S.lastFor(ex.id) ? bestWord(ex, xd) : (isHold(ex) ? `Best ${holdText(xd.max)}` : `${ex.track === 'time' ? 'Best' : 'Heaviest'} ${fmtW(xd.max)} ${ex.track === 'time' ? 'min' : unit()}`));
    if (xd.orm && ex.track !== 'time') parts.push(`One-rep max ${fmtW(xd.orm)} ${unit()}`);
    if (!parts.length) parts.push(ex.primary.join(', '));
    return parts.join(' · ');
  }
  // ----- timing -----
  // Gym time is simply now minus the workout's start, so it keeps running whatever else happens.
  // One exercise at a time is "running": it.run = when its current stretch began, it.ms = time banked so far.
  const exMs = it => (it.ms || 0) + (it.run ? Date.now() - it.run : 0);
  function pauseRunning(s, except) { s.items.forEach(x => { if (x.run && x !== except) { x.ms = (x.ms || 0) + (Date.now() - x.run); x.run = null; } }); }
  // ----- pause: gym time and the running exercise both stop; a.paused adds up the time spent paused -----
  const IC_PAUSE = '<svg class="ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>';
  const IC_PLAY = '<svg class="ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z" fill="currentColor"/></svg>';
  const IC_AGAIN = '<svg class="ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.05-4.95" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M6.2 3.8v3.9h3.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';          // 1.54: Play again
  function pauseWorkout() {
    const a = D.active; if (!a || a.pauseAt) return false;
    const run = a.items.find(x => x.run);
    pauseRunning(a);
    a.pauseAt = Date.now(); a.stillAt = a.pauseAt;
    if (run) a.pauseEx = run.ex; else delete a.pauseEx;
    return true;
  }
  function resumeWorkout() {
    const a = D.active; if (!a || !a.pauseAt) return false;
    const now = Date.now();
    a.paused = (a.paused || 0) + Math.max(0, now - a.pauseAt); delete a.pauseAt; a.stillAt = now;
    const it = a.pauseEx && a.items.find(x => x.ex === a.pauseEx && !x.fin && !x.skipped);
    if (it && !a.items.some(x => x.run)) it.run = now;         // the exercise that was running carries on
    delete a.pauseEx;
    return true;
  }

  // ----- the workout driven from outside this screen: the capsule's card and the home-screen widget -----
  // Where the workout stands: the exercise in hand, the one after it, and what the buttons may do.
  function quickState() {
    const a = D.active; if (!a) return null;
    const live = a.items.filter(it => !it.skipped && S.getEx(it.ex));
    const cur = live.find(x => x.run) || (a.pauseAt && a.pauseEx ? live.find(x => x.ex === a.pauseEx && !x.fin) : null) || null;
    const pk = upNextIdx(a, cur ? a.items.indexOf(cur) : -1);          // 1.49: the exercise picked to come next
    const next = (pk >= 0 ? a.items[pk] : null) || live.find(x => !x.fin && x !== cur) || null;
    const target = cur || next, left = target ? target.sets.filter(s => !s.done).length : 0;
    const total = live.reduce((n, it) => n + it.sets.length, 0), done = live.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0);
    const fin = live.filter(x => x.fin).length;
    let text, chip;                                      // chip: the few characters the capsule itself has room for
    if (cur) { const ex = S.getEx(cur.ex), n = cur.sets.length, d = n - left; text = left ? `${ex.name} · set ${d + 1} of ${n}` : `${ex.name} · all ${n} sets done`; chip = left ? (n < 10 ? `Set ${d + 1}/${n}` : `${d + 1}/${n}`) : `${n}/${n} ✓`; }
    else if (next) { text = `Next: ${S.getEx(next.ex).name} · ${fin} of ${live.length} done`; chip = 'Next up'; }
    else { text = live.length ? `All ${live.length} exercises done` : 'No exercises yet'; chip = live.length ? 'Done' : ''; }
    if (a.pauseAt) chip = 'Paused';
    // 1.63: the lock screen card and the widgets say which set is next and what is in its boxes:
    // "Next: set 3 of 4 · 60 kg × 8 · Bench Press" (the weight before the name, so a narrow line cuts the name, not the
    // weight); "weight not entered" when its weight box is empty. Once every set of the exercise in hand is ticked, the
    // next set is the next exercise's first, and Tick set moves on to it (the card has no Next exercise button now).
    // Voice keeps `target` as it was.
    const v3 = window.__v163 !== false;
    const on = v3 && cur && next && !cur.sets.some(s => !s.done) ? next : target, onLeft = on ? on.sets.filter(s => !s.done).length : 0;
    if (v3 && on) {
      const k = on.sets.findIndex(s => !s.done), ex = S.getEx(on.ex);
      if (k >= 0) text = `Next: set ${k + 1} of ${on.sets.length} · ${setWords(on.sets[k], ex)} · ${ex.name}`;
    }
    return { a, cur, next, target, tickOn: v3 ? on : target, text, chip, total, done, segs: live.map(it => it.sets.length), fin, count: live.length,
      paused: !!a.pauseAt, canTick: v3 ? !!(on && onLeft) : !!(target && left), canNext: !!(cur || next), nextLabel: cur && !next ? 'Finish exercise' : 'Next exercise', allDone: live.length > 0 && (!cur && !next || !live.some(it => it.sets.some(x => !x.done))) };          // (1.80: with every set ticked on the lock screen too, where the last exercise is still running: the card had no Finish then)
  }
  // 1.63: what is in a set's boxes, in a few words: "60 kg × 8", "+10 kg × 6", "12 reps", "20 min"; a weight box left empty says so
  function setWords(s, ex) {
    const w = num(s.w), rs = String(s.r == null ? '' : s.r).trim(), reps = repsOn() && rs !== '' && num(rs) > 0, warm = s.kind === 'w' ? 'warm-up ' : '';
    if (cdo(ex)) return cdo(ex).words(s, ex);
    if (ex.track === 'time') return warm + (w > 0 ? timeText(ex, w) : 'time not entered');
    if (w > 0) return warm + `${ex.assist ? '−' : ex.track === 'bw' ? '+' : ''}${fmtW(w)} ${unit()}` + (reps ? ` × ${rs}` : '');
    if (ex.track === 'bw') return warm + (reps ? `${rs} reps` : repsOn() ? 'reps not entered' : 'bodyweight');
    return warm + 'weight not entered' + (reps ? ` · ${rs} reps` : '');
  }
  // what: 'tick' | 'next' | 'pause' | 'resume' | 'finish'. Returns a short word for what happened ('' = nothing to do).
  function quick(what) {
    const q = quickState(); if (!q || inEdit()) return '';
    const a = q.a, now = Date.now();
    const begin = it => { pauseRunning(a, it); if (!it.run) it.run = Date.now(); it.fin = false; delete it.finAt; it.open = true; if (a.upNext && it.nk === a.upNext) delete a.upNext; };
    let did = '';
    if (what === 'pause') did = pauseWorkout() ? 'paused' : '';
    else if (what === 'resume') did = resumeWorkout() ? 'resumed' : '';
    else if (what === 'tick') {
      if (!q.canTick) return '';
      if (a.pauseAt) { if (!q.cur) delete a.pauseEx; resumeWorkout(); }
      const it = q.tickOn || q.target;
      if (q.cur && it !== q.cur) { const c = q.cur; if (c.run) { c.ms = (c.ms || 0) + (Date.now() - c.run); c.run = null; } c.fin = true; c.finAt = Date.now(); c.open = false; }          // 1.63: on from an exercise whose sets are all ticked, as Next exercise did
      if (!it.run) begin(it);
      const s = it.sets.find(x => !x.done), at = exMs(it), prev = it.sets.reduce((m, x) => (x.done && x.at != null) ? Math.max(m, x.at) : m, 0);
      if (window.Cardio178) window.Cardio178.ticking(it, s);
      s.done = true; s.t = now; s.at = at; s.ms = at - prev > 0 ? at - prev : null;
      did = 'ticked';
    } else if (what === 'next') {
      if (!q.canNext) return '';
      if (a.pauseAt) { delete a.pauseEx; resumeWorkout(); }
      if (q.cur) { const it = q.cur; if (it.run) { it.ms = (it.ms || 0) + (Date.now() - it.run); it.run = null; } it.fin = true; it.finAt = Date.now(); it.open = false; }
      if (q.next) begin(q.next);
      did = 'next';
    } else if (what === 'finish') {
      if (!q.done) return 'empty';                       // nothing ticked: finishing would only throw the workout away, so that stays in the app
      saveSession(); return 'saved';
    }
    if (did) { S.save(true); const on = stack[stack.length - 1].name; if (on === 'session' || on === 'days') rerender(); }
    return did;
  }

  // v1.23: in Focus (focus.js) the one exercise on screen is always open
  function isOpen(it, edit) { if (!edit && window.Focus && window.Focus.at(it)) return true; return edit ? (window.Slim169 ? it.open === true : it.open !== false) : (it.open != null ? it.open : !!it.run); }          // (1.69: a saved workout opens folded, each exercise with its numbers)
  function sessionExHtml(it, i) {
    const ex = S.getEx(it.ex);
    if (!ex) return `<div class="sx" data-i="${i}"><div class="head"><div class="grow"><div class="name dim">Deleted exercise</div></div><button class="btn sm ghost" data-act="sxRemoveYes"${TOKA} data-i="${i}">Remove</button></div></div>`;
    const edit = inEdit();
    if (!edit && window.Work166) return window.Work166.exHtml(it, i, ex);          // 1.66: the new look (work166.js)
    if (edit && window.Slim169) return window.Slim169.editHtml(it, i, ex);          // 1.69: the same slim lines for a saved workout (work169.js)
    const cols = trackCols(ex.track, ex), two = twoCols(ex.track);
    const doneN = it.sets.filter(s => s.done).length;
    const allDone = it.sets.length && doneN === it.sets.length;
    const running = !edit && !!it.run, fin = !edit && !!it.fin, t = exMs(it);
    const open = !it.skipped && isOpen(it, edit);
    const mark = edit ? allDone : fin;
    const cs0 = curSession(), grip = !!cs0 && cs0.items.length > 1 && !(window.Focus && window.Focus.on && window.Focus.on());          // 1.33 (3): ≡ to drag it
    const meta = fin ? `Done${t ? ' · ' + fmtShort(t) : ''} · ${doneN} set${doneN === 1 ? '' : 's'} ticked`
      : (!edit && !running && t ? `Paused at ${fmtShort(t)} · ` : '') + itemMeta(it, ex, edit);
    const right = it.skipped ? ''
      : open ? `<button class="btn icon" data-act="sxMenu" data-i="${i}" aria-label="More options">⋯</button>`
        : (fin || edit) ? `<button class="btn icon" data-act="toggleSx" data-i="${i}" aria-label="Show sets">▾</button>`
          : `<button class="btn sm primary" data-act="sxStart" data-i="${i}">▶ ${t ? 'Resume' : 'Start'}</button>`;
    let h = `<div class="sx ${mark ? 'done' : ''} ${running ? 'running' : ''} ${open ? 'open' : ''} ${it.skipped ? 'skipped' : ''}${!edit && window.Focus && window.Focus.at(it) ? ' fx' : ''}" data-i="${i}">
      <div class="head">${grip ? '<span class="sx-grip" aria-hidden="true" title="Drag to move">≡</span>' : ''}<div class="th" data-act="openExFromSession" data-id="${ex.id}">${thumb(ex)}<span class="no">${i + 1}</span></div><div class="grow" data-act="toggleSx" data-i="${i}"><div class="name">${mark ? '✓ ' : ''}${esc(ex.name)}</div>
        <div class="meta">${esc(meta)}</div>${!edit && !fin && !it.skipped && window.Sore && window.Sore.exLine ? window.Sore.exLine(ex) : ''}${fin && !open ? '' : setupLine(ex)}</div>${right}</div>
      <div class="prog"><div style="width:${it.sets.length ? (doneN / it.sets.length) * 100 : 0}%"></div></div>`;
    if (open) {
      if (!edit) {
        h += running
          ? `<div class="sx-run on"><span class="dot"></span><span class="sx-timer" data-i="${i}">${fmtTimer(t)}</span><span class="grow"></span><button class="btn sm primary" data-act="sxDone" data-i="${i}">Done ✓</button></div>`
          : fin
            ? `<div class="sx-run"><span class="green small" style="font-weight:700">✓ Done${t ? ' · ' + fmtShort(t) : ''}</span><span class="grow"></span><button class="btn sm" data-act="goBackTo" data-i="${i}">↩ Go back</button></div>`
            : `<div class="sx-run"><span class="muted small">${t ? 'Paused · ' + fmtShort(t) : 'Not started'}</span><span class="grow"></span><button class="btn sm primary" data-act="sxStart" data-i="${i}">▶ ${t ? 'Resume' : 'Start'}</button><button class="btn sm" data-act="sxDone" data-i="${i}">Done ✓</button></div>`;
      }
      if (!edit && !fin && it.tgt && S.getEx(it.ex)) h += `<div class="tgt" data-act="tgtUse" data-i="${i}"><span>🎯</span><div class="grow"><b>${fmtW(it.tgt.w)} ${unit()} × ${fmtW(it.tgt.r)}</b> <span class="muted">${tgtWords(it.tgt)}</span></div><span class="use">Use</span></div>`;
      if (!edit && window.Plus) h += window.Plus.itemLines(it, i, ex, fin);      // v1.25: the form cue, the rep range, balance sets
      // 1.49: smaller set rows. A (the default): set · previous · weight · reps · ✓. B (Settings → Set rows): − and + beside the
      // weight as before. Focus keeps its big rows with − and +. Previous is last time's set in the same place; a tap copies it.
      const big = !edit && !!(window.Focus && window.Focus.at(it)), cmp = !big && window.__calm !== false, stp = !cmp || D.settings.setRows === 'b';          // (the older tests: the 1.48 rows)
      const pvOn = cmp && !edit, pvL = pvOn ? prevSets(ex) : null;
      h += `<div class="sets mt8 ${two ? '' : 'one-col'}${cmp ? ' cmp' : ''}${stp && cmp ? ' pm' : ''}${cmp && !pvOn ? ' nopv' : ''}"><div class="set-hdr"><span>set</span>${pvOn ? '<span class="pvh">previous</span>' : ''}<span>${cols[0]}</span>${two ? `<span>${cols[1]}</span>` : ''}<span>${cmp ? IC_TICK + '<span class="vh">done</span>' : ''}</span></div>`;
      it.sets.forEach((s, r) => {
        const X = window.SetX, mk = X ? X.mark(s, r, it.sets) : r + 1, pv = pvOn ? prevText(pvL && pvL[r], ex) : '';
        const wIn = `<input class="input num" type="number" inputmode="decimal" step="any" placeholder="${cols[0]}" value="${s.w == null ? '' : esc(s.w)}" data-si="${i}" data-ri="${r}" data-f="w"${cmp ? ` aria-label="${esc(cols[0])}, set ${mk}"` : ''}>`;
        h += `<div class="set-row ${s.done ? 'done' : ''} ${s.kind ? 'k-' + s.kind : ''} ${s.done && s.eff != null ? 'eff-' + s.eff : ''}"><button class="n" data-act="setKind" data-si="${i}" data-ri="${r}" aria-label="${mk}: label or move this set">${mk}</button>
          ${pvOn ? `<button class="pv" data-act="setPrev" data-si="${i}" data-ri="${r}"${pv && !s.done ? '' : ' aria-disabled="true"'} aria-label="${pv ? `Last time ${esc(pv)}${s.done ? '' : ', tap to use it'}` : 'Nothing here last time'}${s.done && s.ms ? `, this set took ${fmtShort(s.ms)}` : ''}"><span class="pvv">${pv ? esc(pv) : '–'}</span>${s.done && s.ms ? `<span class="pvt">${fmtShort(s.ms)}</span>` : ''}</button>` : ''}
          ${stp ? `<div class="wst"><button class="stb" data-act="wStep" data-si="${i}" data-ri="${r}" data-d="-1" aria-label="Less">−</button>${wIn}<button class="stb" data-act="wStep" data-si="${i}" data-ri="${r}" data-d="1" aria-label="More">+</button></div>` : wIn}
          ${two ? `<input class="input num" type="number" inputmode="decimal" step="any" placeholder="${cols[1]}" value="${s.r == null ? '' : esc(s.r)}" data-si="${i}" data-ri="${r}" data-f="r"${cmp ? ` aria-label="${esc(cols[1])}, set ${mk}"` : ''}>` : ''}
          <button class="ok" data-act="setDone" data-si="${i}" data-ri="${r}" aria-label="${s.done ? `Set ${mk} ticked` : `Tick set ${mk}`}">${s.done ? (cmp ? TICK162 : `<span>${TICK162}</span>${s.ms ? `<span class="st">${fmtShort(s.ms)}</span>` : ''}`) : '○'}</button></div>`;
        if (X) h += X.under(it, s, i, r, edit);
        if (window.NextSet) h += window.NextSet.under(it, s, i, r, edit);          // v1.23, Trainer mode: what to load for the next set
      });
      const fa = fillFrom(it, i), faTxt = fa ? `${fa.w != null && fa.w !== '' ? fmtW(+fa.w) + (ex.track === 'time' ? '' : ' ' + unit()) : ''}${two && fa.r != null && fa.r !== '' ? ' × ' + fmtW(+fa.r) : ''}`.trim() : '';
      if (fa) h += `<button class="sx-fill" data-act="setsAll" data-i="${i}" data-ri="${fa.ri}"><span aria-hidden="true">↧</span> ${esc(faTxt)} for the other sets</button>`;
      h += `</div><div class="actions"><button class="btn sm" data-act="addSet" data-i="${i}">+ Set</button><button class="btn sm ghost" data-act="removeSet" data-i="${i}">− Set</button>
        <span class="grow"></span><button class="btn sm ghost" data-act="sxSwap" data-i="${i}">Swap</button><button class="btn sm ghost red" data-act="sxRemove"${TOKA} data-i="${i}">Remove</button></div>`;
      if (running && !(window.Focus && window.Focus.on && window.Focus.on())) h += upNextRow(D.active, i);          // 1.49: Up next · Change
    } else if (it.skipped) {
      h += `<div class="actions"><button class="btn sm ghost" data-act="unskipEx" data-i="${i}">Skipped — undo</button><span class="grow"></span><button class="btn sm ghost red" data-act="sxRemoveYes"${TOKA} data-i="${i}">Remove</button></div>`;
    }
    h += `</div>`;
    return h;
  }
  VIEWS.session = {
    html() {
      const a = D.active; if (a) liveTops(a);
      if (!a) return `<div class="empty"><p>No workout in progress.</p><div class="mt12"><button class="btn primary" data-act="root" data-nav="${daysRoot()}">Go to days</button></div></div>`;
      if (window.Work166) return window.Work166.html(a);          // 1.66: the new look (work166.js)
      const finN = a.items.filter(x => x.fin).length;
      let h = `<div class="session-top"><div class="session-bar"><button class="back" data-act="back">‹</button><div class="grow" style="min-width:0"><div class="clamp2 sb-name" style="font-weight:700">${window.Fun178 ? window.Fun178.dot(a.dayId, 'sp') : ''}${esc(a.dayName)}</div><div class="timer ${a.pauseAt ? 'paused' : ''}"><span class="lbl">${a.pauseAt ? 'Paused' : 'Gym time'}</span><span id="elapsed">${fmtTimer(S.liveMs(a))}</span></div></div>
        ${window.Voice ? window.Voice.micButton() : ''}<button class="btn sm icon pausebtn" data-act="pauseToggle" aria-label="${a.pauseAt ? 'Resume workout' : 'Pause workout'}">${a.pauseAt ? IC_PLAY : IC_PAUSE}</button>
        <button class="btn sm primary" data-act="finish">Finish</button></div>
        <div class="session-strip"><span class="xs muted">${finN} of ${a.items.length} exercise${a.items.length === 1 ? '' : 's'} done${a.keep === false ? ' · numbers not saved for next time' : ''}</span><span class="grow"></span>${finN ? `<button class="btn sm" data-act="goBack">↩ Go back</button>` : ''}</div>
        <div class="session-prog" aria-hidden="true"><div style="width:${a.items.length ? Math.round(finN / a.items.length * 100) : 0}%"></div></div></div>`;
      if (a.pauseAt) h += `<div class="card pausecard"><div class="row"><div class="grow"><div class="title">Workout paused</div><div class="xs muted">Gym time is not counting. Ticking a set also carries on.</div></div><button class="btn primary" data-act="pauseToggle">${IC_PLAY} Resume</button></div></div>`;
      if (!a.items.length) h += `<div class="empty"><p>No exercises in this workout yet.</p></div>`;
      if (window.ExOrder) h += window.ExOrder.tip(a);          // v1.32: "Press and hold an exercise to move it", until the first move
      a.items.forEach((it, i) => { h += sessionExHtml(it, i); });
      h += `<button class="btn block mt8" data-act="sxAdd">+ Add exercise</button>${window.Stretch ? window.Stretch.sessionButton() : ''}
        <button class="btn ghost block mt12" data-act="discard">Discard workout</button>`;
      return h;
    },
    mount() {
      later(() => {
        const a = D.active; if (!a) return;
        const e = $('#elapsed'); if (e) e.textContent = fmtTimer(S.liveMs(a));
        $$('.sx-timer').forEach(n => { const it = a.items[+n.dataset.i]; if (it) n.textContent = fmtTimer(exMs(it)); });
      }, 1000, true);
      awake(keepOn());
    },
    leave() { awake(false); }
  };
  VIEWS.sessionEdit = {
    html({ id }) {
      const s = D.sessions.find(x => x.id === id); if (!s) return `<div class="empty">Not found</div>`;
      const d = new Date(s.start), now = new Date();
      const dateV = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`, timeV = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
      let h = `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1>Edit workout</h1><div class="sub">Saves as you go · only ticked sets count</div></div><button class="btn sm primary" data-act="back">Done</button></div>
        <div class="card">${fl({ id: 'sessName', label: 'Name', bind: 'sessName', value: s.dayName })}
          ${fl({ id: 'sessDate', label: 'Date', kind: 'date', bind: 'sessDate', value: dateV, attrs: `min="2000-01-01" max="${today}"` })}
          <div class="row"><div class="grow">${fl({ id: 'sessTime', label: 'Start time', kind: 'time', bind: 'sessTime', value: timeV })}</div>
          <div class="grow">${fl({ id: 'sessDur', label: 'Gym time', suffix: 'min', kind: 'num', mode: 'numeric', bind: 'sessDur', value: Math.round(S.gymMs(s) / 60000) })}</div></div>
          ${fl({ id: 'sessNote', label: 'Note', kind: 'area', bind: 'sessNote', value: s.note || '', ph: 'Anything you want to remember about this workout', cls: 'mb0' })}
          <div class="row mt12"><div class="grow small">Use these numbers as my starting point next time</div><input type="checkbox" data-bind="sessKeep" ${s.keep !== false ? 'checked' : ''} style="width:22px;height:22px"></div></div>`;
      if (!s.items.length) h += `<div class="empty"><p>No exercises in this workout.</p></div>`;
      s.items.forEach((it, i) => { h += sessionExHtml(it, i); });
      h += `<button class="btn block mt8" data-act="sxAdd">+ Add exercise</button>
        <button class="btn ghost block mt12" data-act="deleteSession"${TOKA} data-id="${id}">Delete this workout</button>`;
      return h;
    },
    leave({ id }) { afterEdit(id); }
  };
  function applySessTime() {
    const s = curSession(); if (!s || !inEdit()) return;
    const AF = window.After175;          // 1.76
    const dv = ($('[data-bind="sessDate"]') || {}).value, tv = ($('[data-bind="sessTime"]') || {}).value, m1 = Math.max(0, num(($('[data-bind="sessDur"]') || {}).value)), hm5 = AF && AF.durMins ? AF.durMins() : null, mins = hm5 == null ? m1 : hm5;          // 1.76: hours and minutes
    if (dv && tv) {
      const [Y, M, Dd] = dv.split('-').map(Number), [hh, mm] = tv.split(':').map(Number);
      const st = new Date(Y, M - 1, Dd, hh, mm).getTime();
      if (!isNaN(st) && st >= 946684800000) s.start = st;          // 1.30: a date typed before 2000 (or before 1970: below zero) is not taken
    }
    s.end = s.start + mins * 60000 + (s.paused || 0);
    S.save();
  }
  // Raise the stored max weight for any exercise this workout beat.
  function bumpMax(s) {
    for (const it of s.items) {
      delete it.collapsed; delete it.open;
      if (it.skipped || s.keep === false) continue;      // a workout saved with "No" never moves Top set
      const ex = S.getEx(it.ex); if (!ex || ex.assist) continue;          // 1.49 (b): an assisted machine has no Top set
      const xd = S.exData(ex.id);
      const top = it.sets.filter(x => S.work(x) && num(x.w) > 0).reduce((m, x) => Math.max(m, num(x.w)), 0);
      if (top && (!xd.max || top > xd.max)) { xd.max = top; xd.maxDate = s.end || s.start; }
    }
  }
  // v1.13: Top set moves the moment a heavier set is ticked (warm-ups don't count, nor a workout whose numbers aren't kept).
  // a.tb keeps each exercise's Top set from before this workout, so unticking, a fixed typo, Undo or Discard puts it back.
  function liveTop(a, exId) {
    const ex = S.getEx(exId); if (!a || !ex || ex.assist) return null;
    const xd = S.exData(exId), tb = a.tb || (a.tb = {});
    if (!tb[exId]) tb[exId] = { max: xd.max || null, maxDate: xd.maxDate || null };
    const base = tb[exId], was = xd.max || 0;
    let top = 0;
    if (a.keep !== false) for (const it of a.items) if (it.ex === exId && !it.skipped) for (const x of it.sets) if (S.work(x) && num(x.w) > top) top = num(x.w);
    if (top > (base.max || 0)) { if (xd.max !== top) { xd.max = top; xd.maxDate = Date.now(); } }
    else if (xd.max !== base.max) { xd.max = base.max; xd.maxDate = base.maxDate; }
    if ((xd.max || 0) !== was) S.save();
    return { ex, top: xd.max || 0, was, base: base.max || 0 };
  }
  const liveTops = a => { if (a && !inEdit()) new Set(a.items.map(it => it.ex)).forEach(id => liveTop(a, id)); };
  function restoreTops(a) {
    for (const id in (a && a.tb) || {}) { const xd = S.exData(id); xd.max = a.tb[id].max; xd.maxDate = a.tb[id].maxDate; }
  }
  function topSay(a, it, set, r, si, ri, said) {
    const time = r.ex.track === 'time', u = time ? 'min' : unit(), hold = isHold(r.ex), tv = v => (time ? timeText(r.ex, v) : `${fmtW(v)} ${u}`);
    const msg = said ? `🏆 ${said} · ${time ? 'Best time' : 'Heaviest'} updated` : r.was ? `🏆 ${time ? 'New best time' : 'Heaviest yet'} on ${r.ex.name}: ${tv(r.top)} (was ${tv(r.was)})` : `🏆 ${time ? 'Best time' : 'Heaviest'} for ${r.ex.name}: ${tv(r.top)}`;
    const undo = () => { if (D.active !== a || !set.done || a.items[si] !== it || it.sets[ri] !== set) return; ACT.setDone({ dataset: { si: String(si), ri: String(ri) } }); };   // Undo = the tick undone
    if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(msg, undo); else toast(msg);
  }
  // 1.77: a workout that lands before others (added for an earlier day, edited, deleted) changes what stood before them:
  // the records of the later workouts are worked out again, for its exercises only
  function prsAfter(t0, ids) {
    if (!ids || !ids.size) return;
    for (const s of D.sessions) {
      if (!(s.start > t0) || s.keep === false || !s.items.some(it => ids.has(it.ex))) continue;
      const order = s.items.map(it => it.ex), all = (s.prs || []).filter(p => !ids.has(p.ex)).concat(newRecords(s).filter(p => ids.has(p.ex))).sort((a, b) => order.indexOf(a.ex) - order.indexOf(b.ex));
      if (all.length) s.prs = all; else delete s.prs;
    }
  }
  const exIdsOf = s => new Set((s.items || []).map(it => it.ex));
  let editWas = null;          // the workout being edited, as it was: { id, start, ex }
  function afterEdit(id) {
    const s = D.sessions.find(x => x.id === id);
    if (s) { bumpMax(s); const prs = newRecords(s); if (prs.length) s.prs = prs; else delete s.prs; }
    if (s && window.__recday177 !== false) { const was = editWas && editWas.id === id ? editWas : null, ids = exIdsOf(s); if (was) was.ex.forEach(x => ids.add(x)); prsAfter(was ? Math.min(s.start, was.start) : 0, ids); }          // (not known how it was: every workout with one of its exercises)
    editWas = null;
    D.sessions.sort((a, b) => b.start - a.start);
    S.save(true);
    if (s && window.Health) window.Health.attach(id, true);     // its date or time may have changed
  }
  // 1.33 (34): the set just typed in, offered for every set that isn't ticked yet and has other numbers
  let lastTyped = null;          // { s: session, i, ri }
  // 1.36 (6): only between sets of the same kind, and on its own it starts from the first working set: it offered a warm-up's
  // "27.5 kg × 8 for the other sets", and one tap put the warm-up weight on every working set
  function setKind(x) { return x && (x.kind === 'w' || x.kind === 'd' || x.kind === 'm') ? x.kind : ''; }
  function fillFrom(it, i) {
    const cs = curSession(); if (!cs || it.sets.length < 2) return null;
    const ri = lastTyped && lastTyped.s === cs && lastTyped.i === i && it.sets[lastTyped.ri] ? lastTyped.ri : it.sets.findIndex(x => !setKind(x) && x.w != null && x.w !== '');
    const src = it.sets[ri]; if (!src || ((src.w == null || src.w === '') && (src.r == null || src.r === ''))) return null;
    const diff = it.sets.some((x, r) => r !== ri && !x.done && setKind(x) === setKind(src) && (String(x.w ?? '') !== String(src.w ?? '') || String(x.r ?? '') !== String(src.r ?? '')));
    return diff ? { ri, w: src.w, r: src.r } : null;
  }
  document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.si != null && t.dataset.ri != null && (t.dataset.f === 'w' || t.dataset.f === 'r')) lastTyped = { s: curSession(), i: +t.dataset.si, ri: +t.dataset.ri }; }, true);
  // (the button shows the next time the exercise is drawn: after a tick, a new set, opening it)
  function refreshSx(i) {
    const s = curSession(); const old = $(`.sx[data-i="${i}"]`); if (!s || !old || !s.items[i]) return;
    if (s === D.active && !inEdit()) { liveTop(s, s.items[i].ex); if (window.Max179) window.Max179.follow(s, s.items[i].ex); }
    const tmp = document.createElement('div'); tmp.innerHTML = sessionExHtml(s.items[i], i);
    // 1.33: the exercise redrawn stays where it was on the screen. Left alone, the browser's scroll anchoring keeps the one
    // below it in place instead, so opening an exercise on a scrolled page pushed its own name up out of sight
    const keep = document.body.classList.contains('sx-dragging') ? null : old.getBoundingClientRect().top;
    const nu = tmp.firstElementChild; old.replaceWith(nu);
    if (keep != null && keep > -40 && keep < window.innerHeight) { const d = nu.getBoundingClientRect().top - keep; if (Math.abs(d) > 1) window.scrollBy(0, d); }
  }
  // A new exercise block. The number of sets, the weights (and reps) start from the last time this exercise
  // was done, on any day. The day's planned sets x reps are only used the first time.
  function buildItem(exId, planned) {
    const ex = S.getEx(exId);
    const last = S.lastFor(exId);
    // a plan edited (✎) after the last workout wins for the next one; otherwise last time wins
    const planNewer = !!planned && !!last && num(planned.planAt) > last.session.start;
    const was = last ? (last.all || last.sets) : null;          // every set ticked last time, warm-ups included
    const n = Math.max(1, Math.round((last && !planNewer) ? was.length : (num(planned && planned.sets) || (last ? last.sets.length : 3))) || 3);
    const isTime = !!ex && ex.track === 'time';
    if (cdo(ex)) { const it = { ex: exId, sets: [{ w: num(planned && planned.min) ? String(num(planned.min)) : '', r: '', done: false }], skipped: false, ms: 0 }; return it; }          // 1.78: one line, empty: last time's run is not this one
    const sets = [];
    for (let k = 0; k < n; k++) {
      const ls = last ? (planNewer ? last.sets[Math.min(k, last.sets.length - 1)] : was[Math.min(k, was.length - 1)]) : null;
      let r = '';
      if (isTime) r = ls ? ls.r : '';
      else if (repsOn()) {
        const pr = (planned && planned.reps) || '', lr = (ls && ls.r !== '' && ls.r != null) ? ls.r : '';
        r = planNewer ? (pr !== '' ? pr : lr) : (lr !== '' ? lr : pr);
      }
      const one = { w: ls ? ls.w : '', r, done: false };
      if (ls && ls.kind === 'w' && !planNewer && k < was.length) one.kind = 'w';      // a warm-up set stays a warm-up set
      sets.push(one);
    }
    const item = { ex: exId, sets, skipped: false, ms: 0 };
    const tgt = targetFor(ex, last, planned); if (tgt) item.tgt = tgt;
    if (window.Plus) window.Plus.built(item, ex, last, planNewer, planned);      // v1.25: a rep range moves the weight up by itself (1.71: the trainer's plan sets the weight and the reps)
    return item;
  }
  // keep = false: the workout is logged as usual, but its sets/reps/weights are not the starting point next time
  let pendingStart = null; // { dayId, ids } while the "save today's numbers?" question is open
  function beginPending(keep) { const p = pendingStart; pendingStart = null; const d = p && S.getDay(p.dayId); if (d) startSession(d, p.ids, keep); }
  function startSession(day, exIds, keep) {
    const planned = id => day.items.find(it => it.ex === id) || null;
    D.active = { id: S.uid(), dayId: day.id, dayName: day.name, start: Date.now(), keep: keep !== false, items: exIds.filter(id => S.getEx(id)).map(id => buildItem(id, planned(id))) };
    if (window.Progress) window.Progress.makeEasy(D.active);          // in an easy week: half the sets, and not carried forward
    if (window.Plus) window.Plus.started(D.active, day);              // v1.25: a busy week's short version, and this week's balance sets
    const wu = window.Trainer && window.Trainer.warmups ? window.Trainer.warmups(D.active) : 0;      // v1.20: Trainer mode's warm-up sets
    S.save(true);
    choose = null;
    rootName = 'days';
    stack = [{ name: 'days', params: {} }];
    go('session');
    if (wu) window.Trainer.warmupNote(D.active, wu);
  }
  function finishSession() {
    const a = D.active; if (!a) return;
    const done = a.items.flatMap(it => it.skipped ? [] : it.sets.filter(s => s.done).map(s => ({ it, s })));
    if (!done.length) {
      openSheet(`<h2>Nothing logged yet</h2><p class="muted">Tick the ○ next to a set when you finish it. Do you want to discard this workout?</p>
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Keep going</button><button class="btn danger grow" data-act="discard">Discard</button></div>`);
      return;
    }
    const vol = done.reduce((t, { it, s }) => { const ex = S.getEx(it.ex); return ex && ex.track !== 'time' ? t + S.volOf(ex, s, a.start) : t; }, 0);
    const prs = [];
    for (const it of (a.keep === false ? [] : a.items)) {
      if (it.skipped) continue;
      const ex = S.getEx(it.ex); if (!ex || ex.assist) continue;          // 1.49 (b): no new Top set from help
      const xd = S.exData(ex.id);
      const top = it.sets.filter(s => S.work(s) && num(s.w) > 0).reduce((m, s) => Math.max(m, num(s.w)), 0);
      const old = a.tb && a.tb[ex.id] ? a.tb[ex.id].max : xd.max;                   // v1.13: Top set may have moved already
      if (top && (!old || top > old) && !prs.some(p => p.ex === ex)) prs.push({ ex, w: top, old });
    }
    const exCount = a.items.filter(it => !it.skipped && it.sets.some(s => s.done)).length;
    const exT = a.items.reduce((sum, it) => sum + exMs(it), 0);
    openSheet(`<h2>Finish workout?</h2>
      <div class="stats"><div class="stat"><div class="v">${fmtDur(S.liveMs(a))}</div><div class="k">gym time</div></div><div class="stat"><div class="v">${exCount}</div><div class="k">${exCount === 1 ? 'exercise' : 'exercises'}</div></div><div class="stat"><div class="v">${done.length}</div><div class="k">${done.length === 1 ? 'set' : 'sets'}</div></div></div>
      ${exT ? `<p class="small muted mb8">Time on exercises: <b>${fmtDur(exT)}</b></p>` : ''}
      ${a.keep === false ? `<p class="xs dim mb8">You chose not to save these numbers for next time; the workout is still logged.</p>` : ''}
      ${vol ? `<p class="small muted mb12">Total lifted: <b class="accent">${fmtBig(vol)} ${unit()}</b></p>` : ''}
      ${prs.filter(p => p.old).map(p => `<div class="pr">🏆 Heaviest yet on ${esc(p.ex.name)}: ${fmtW(p.w)} ${unit()} (was ${fmtW(p.old)})</div>`).join('')}
      ${prs.some(p => !p.old) ? `<p class="xs dim mb8">Your first heaviest, kept for: ${prs.filter(p => !p.old).map(p => esc(p.ex.name) + ' ' + fmtW(p.w) + ' ' + unit()).join(', ')}</p>` : ''}
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Keep going</button><button class="btn primary grow" data-act="saveSession">Save workout</button></div>`);
  }
  // endAt: finish the workout at an earlier moment (a workout that was left running), otherwise now
  function saveSession(endAt) {
    const a = D.active; if (!a) return;
    const now = endAt && endAt > a.start && endAt < Date.now() ? endAt : Date.now();
    a.items.forEach(it => { if (it.run) it.ms = (it.ms || 0) + Math.max(0, now - it.run); delete it.run; delete it.fin; delete it.finAt; delete it.open; });
    if (a.pauseAt) a.paused = (a.paused || 0) + Math.max(0, now - a.pauseAt);      // the pause it was finished in is not gym time either
    delete a.pauseAt; delete a.pauseEx; if (!a.paused) delete a.paused;
    a.end = now; delete a.stillAt;
    for (const it of a.items || []) for (const x of it.sets || []) delete x.wb;          // 1.42: only for the workout itself
    for (const it of a.items || []) delete it.nk; delete a.upNext;          // 1.49: Pick next is only for the workout itself
    a.items.forEach(it => { delete it.tgt; });
    if (window.Plus) window.Plus.finished(a);                         // v1.25
    const prs = newRecords(a); if (prs.length) a.prs = prs; else delete a.prs;
    bumpMax(a); delete a.tb; if (window.Max179) window.Max179.finished(a);
    D.sessions.unshift(a);
    D.sessions.sort((x, y) => y.start - x.start);
    if (D.sessions[0] !== a && window.__recday177 !== false) prsAfter(a.start, exIdsOf(a));          // 1.77: saved for an earlier day: the later workouts' records
    D.active = null;
    S.save(true);
    awake(false);
    if (window.Trainer) window.Trainer.onSaved(a);
    if (window.Bring178) window.Bring178.settle(a);          // 1.78: the same workout from the health app, brought in while it was going on elsewhere
    closeSheet();
    setRoot('history');
    summarySheet(a);
    if (window.Health) window.Health.attach(a.id);
  }

  /** 1.78: a workout logged after it was done (cardio178.js): its records, the best sets and the later workouts' records follow, as when one is saved. */
  function addSession(x) {
    const prs = newRecords(x); if (prs.length) x.prs = prs; else delete x.prs; bumpMax(x); if (window.Max179) window.Max179.logged(x); D.sessions.push(x); D.sessions.sort((a, b) => b.start - a.start); prsAfter(x.start, exIdsOf(x)); S.save(true);
    if (window.Trainer && window.Trainer.onSaved) window.Trainer.onSaved(x); if (window.Health && window.Health.attach) window.Health.attach(x.id); if (window.Bring178) window.Bring178.settle(x); return x;
  }
  // After saving: what was done, any records, and how it compares with the last time this day was done.
  function sessStat(x) {
    let sets = 0, vol = 0, cd = 0; const top = {}, C8 = window.Cardio178;
    for (const it of x.items) {
      if (it.skipped) continue; const ex = S.getEx(it.ex); if (C8 && C8.isCd(it)) { cd += it.sets.filter(st => st.done).length; continue; }          // (1.78: a run is not a set; cd: how many of those)
      for (const st of it.sets) if (st.done) { sets++; if (ex && ex.track !== 'time') { vol += S.volOf(ex, st, x.start); top[it.ex] = Math.max(top[it.ex] || 0, num(st.w)); } }
    }
    return { sets, vol, ms: S.gymMs(x), top, cd };
  }
  function compareHtml(s) {
    const prev = D.sessions.filter(x => x.dayId === s.dayId && (s.dayId || x.dayName === s.dayName) && x.id !== s.id && x.start < s.start).sort((a, b) => b.start - a.start)[0];          // (1.78: one that is no day of theirs, by its name: a run against a run)
    if (!prev) return `<p class="xs dim mt12">Do this day again and you'll see here how it compares.</p>`;
    const a = sessStat(s), b = sessStat(prev), rows = [];
    const row = (k, v, cls) => rows.push(`<div class="cmp-row"><span class="grow muted">${k}</span><span class="${cls || ''}">${v}</span></div>`);
    const dm = Math.round((a.ms - b.ms) / 60000);
    const C8 = window.Cardio178, run = C8 && C8.only(s); row(run ? 'Time' : 'Gym time', dm ? `${Math.abs(dm)} min ${dm < 0 ? 'shorter' : 'longer'}` : 'the same'); if (C8) C8.versus(s, prev).forEach(r => row(esc(r[0]), esc(r[1]), r[2] ? 'green' : ''));
    const ds = a.sets - b.sets; if (a.sets || b.sets) row('Sets', ds ? `${ds > 0 ? '+' : '−'}${Math.abs(ds)}` : 'the same', ds > 0 ? 'green' : '');
    if (repsOn() && (a.vol || b.vol)) { const dv = Math.round(a.vol - b.vol); row('Total weight lifted', dv ? `${dv > 0 ? '+' : '−'}${fmtBig(Math.abs(dv))} ${unit()}` : 'the same', dv > 0 ? 'green' : ''); }
    for (const id of Object.keys(a.top)) {
      const ex = S.getEx(id); if (!ex || !b.top[id] || a.top[id] === b.top[id]) continue;
      row(esc(ex.name), `${fmtW(b.top[id])} → ${fmtW(a.top[id])} ${unit()} ${a.top[id] > b.top[id] ? '↑' : '↓'}`, a.top[id] > b.top[id] ? 'green' : '');
    }
    return `<h3 class="mt16 mb8">Compared with ${sinceText(prev.start)}</h3><div class="cmp">${rows.slice(0, 9).join('')}</div>`;
  }
  const prsHtml = prs => prs.map(p => { const ex = S.getEx(p.ex); return `<div class="pr">🏆 ${esc(ex ? ex.name : 'Exercise')} · ${esc(p.kind.toLowerCase())}: ${esc(p.text)}</div>`; }).join('');
  let sum0 = null;          // 1.80: the goals and badges of the page after a workout: found once, shown again when it is drawn again
  function summarySheet(s, again) {
    if (nw() && window.Anim166 && window.Anim166.finish) {          // 1.66: the muscles light up beside the numbers, then the records, the week's goal and the badges, each once
      const I = window.Insights, C = window.Calories, B = I && I.sessionBody ? I.sessionBody(s) : '', got = I && I.sessionSets ? Object.entries(I.sessionSets(s)).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]) : [];
      const LF = window.Lifted171; if (LF) LF.keep(s);          // 1.71: what today's weight comes to in real life
      const was = again && sum0 && sum0.id === s.id ? sum0 : null; sum0 = was || { id: s.id, goals: I && I.goalsReached ? I.goalsReached(s) : [], badges: window.Extras && window.Extras.newBadges ? window.Extras.newBadges(s) : [] };
      window.Anim166.finish(s, { lift: (LF ? LF.card(s) : '') + (window.Trainer171 ? window.Trainer171.after(s) : '') + (window.Max179 ? window.Max179.after(s) : '') + (window.Small179 ? window.Small179.weeks(s) : '') + (window.Posts171 ? window.Posts171.finishRow(s) : ''), goals: sum0.goals, badges: sum0.badges, close: () => rerender(),
        html: `${I && I.feelHtml ? `<div class="card fe166">${I.feelHtml(s)}</div>` : ''}${B ? `<details class="card mw166"><summary><span class="grow"><b>Muscles worked</b><small>${got.map(([g, n]) => `${esc(g)} ${window.Insights.fmtSets ? window.Insights.fmtSets(n) : n}`).join(', ')}</small></span><span class="chev" aria-hidden="true">›</span></summary>${B}</details>` : ''}${C && C.burnCard ? (LF ? LF.energy(C.burnCard(s), s) : C.burnCard(s)) : ''}${LF ? LF.sofar(true) : ''}<div class="card cp166">${compareHtml(s)}</div>${window.Stretch ? window.Stretch.sheetButton(s) : ''}` }, !!again);
      return;
    }
    const st = sessStat(s), exN = s.items.filter(it => !it.skipped && it.sets.some(x => x.done)).length;
    openSheet(`<h2><span class="ws162">${TICK162}</span>Workout saved 💪</h2>
      <div class="stats"><div class="stat"><div class="v">${fmtDur(st.ms)}</div><div class="k">gym time</div></div><div class="stat"><div class="v">${exN}</div><div class="k">${exN === 1 ? 'exercise' : 'exercises'}</div></div><div class="stat"><div class="v">${st.sets}</div><div class="k">${st.sets === 1 ? 'set' : 'sets'}</div></div></div>
      ${s.prs && s.prs.length ? `<h3 class="mb8">New record${s.prs.length > 1 ? 's' : ''}</h3>${prsHtml(s.prs)}` : ''}
      ${window.Insights ? window.Insights.summaryExtra(s) : ''}
      ${compareHtml(s)}
      ${window.Stretch ? window.Stretch.sheetButton(s) : ''}
      <button class="btn primary block mt16" data-act="closeSheet">Done</button>`, null, () => rerender());      // redraw History: watch data may have arrived meanwhile
    if (window.App.drawTick) window.App.drawTick($('#sheet .ws162'));          // 1.62 (21): the tick draws itself once
  }
  // A small line chart for one exercise.
  let chartMetric = 'top';
  function chartCard(ex, hist) {
    const timed = ex.track === 'time', hold = isHold(ex), cd = cdo(ex), cdm = cd ? cd.metrics(ex) : null;
    const metrics = cd ? cdm : timed ? [['top', 'Longest']] : (repsOn() ? [['top', 'Heaviest'], ['e', 'Est. one-rep max'], ['vol', 'Total lifted']] : [['top', 'Heaviest']]);
    const m = metrics.some(x => x[0] === chartMetric) ? chartMetric : cd ? cdm[0][0] : 'top', mc = cd ? cdm.find(x => x[0] === m) : null;
    const val = r => m === 'vol' ? r.sets.reduce((t, x) => t + S.volOf(ex, x, r.session.start), 0) : m === 'e' ? Math.max(0, ...r.sets.filter(okForE).map(x => e1rm(num(x.w), num(x.r)))) : Math.max(0, ...r.sets.map(x => (hold ? secOf(x.w) : num(x.w))));
    const pts = cd ? cd.points(ex, mc) : hist.slice().reverse().map(r => ({ t: r.session.start, v: val(r), id: r.session.id })).filter(p => p.v > 0).slice(-30);
    // 1.68: the Insights graph (graphs168.js): both axes named, round marks, each workout's number under its date. Off: the chart below
    if (pts.length >= 2 && window.Graph168 && window.Graph168.on()) { const g = window.Graph168.exercise({ ex, pts, m, metrics, timed, unit: cd ? mc[3] : hold ? 's' : timed ? 'min' : unit(), fmt: v => (cd ? fmtW(Math.round(v * 100) / 100) : m === 'vol' ? fmtBig(v) : fmtW(Math.round(v * 2) / 2)) }); if (g) return g; }
    let h = `<div class="card" id="chartCard"><div class="row"><h3 class="grow">Progress</h3><span class="xs muted">${pts.length ? pts.length + ' workout' + (pts.length > 1 ? 's' : '') : ''}</span></div>`;
    if (metrics.length > 1) h += `<div class="chips mt8" style="margin-bottom:0">${metrics.map(x => `<button class="chip ${m === x[0] ? 'on' : ''}" data-act="chartMetric" data-m="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    if (pts.length < 2) return h + `<p class="small muted mt8">Log this exercise in two workouts and a chart of your progress appears here.</p></div>`;
    const W = 320, H = 130, L = 8, R = 8, T = 10, B = 20, tk = window.App.ticks3(Math.min(...pts.map(p => p.v)), Math.max(...pts.map(p => p.v)), true), lo = tk[0], hi = tk[2], span = hi - lo || 1;      // 1.33: round numbers on the left
    const x = i => L + (W - L - R) * (pts.length === 1 ? 0.5 : i / (pts.length - 1)), y = v => T + (H - T - B) * (1 - (v - lo) / span);
    const u = cd ? mc[3] : hold ? 's' : timed ? 'min' : unit(), f = v => cd ? fmtW(Math.round(v * 100) / 100) : m === 'vol' ? fmtBig(v) : fmtW(Math.round(v * 2) / 2);
    const last = pts[pts.length - 1], first = pts[0], diff = last.v - first.v;
    h += window.App.withY(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress chart: ${f(first.v)} to ${f(last.v)} ${u}"${window.App.ptsAttr(pts.map((p, i) => [x(i), y(p.v), fmtDate(p.t), `${f(p.v)} ${u}`]))}>${window.App.gridY(tk, y, L, W - R)}
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')}"/>
      ${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : 3}" fill="${i === pts.length - 1 ? 'var(--accent)' : 'var(--bg2)'}" stroke="var(--accent)" stroke-width="2"/>`).join('')}
      <text x="${L}" y="${H - 4}" font-size="11" fill="var(--dim)">${fmtDate(first.t)}</text><text x="${W - R}" y="${H - 4}" font-size="11" fill="var(--dim)" text-anchor="end">${fmtDate(last.t)}</text>
      </svg>`, tk, y, H, v => f(v)) + `
      <p class="xs muted">Now <b>${f(last.v)} ${u}</b> · ${diff === 0 ? 'same as' : (diff > 0 ? `<span class="green">+${f(Math.abs(diff))} ${u}</span> since` : `−${f(Math.abs(diff))} ${u} since`)} ${sinceText(first.t)}</p></div>`;
    return h;
  }

  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const hist = { mode: 'list', q: '', y: new Date().getFullYear(), m: new Date().getMonth() };
  function histItemHtml(s, extra) {
    const sets = s.items.reduce((t, it) => t + (it.skipped ? 0 : it.sets.filter(x => x.done).length), 0);
    const pk = window.Pick && window.Pick.rowAttrs('hist', s.id);          // 1.62 (15): while ticking several, the row is a check box
    return `<div class="hist-item${pk ? pk.cls : ''}"${pk ? pk.attrs : ' data-act="openSession"'} data-id="${s.id}">${pk ? pk.tick : ''}<div class="dot"></div><div class="grow"><div style="font-weight:600">${window.Fun178 ? window.Fun178.dot(s.dayId, 'sp') : ''}${esc(s.dayName)}${s.prs && s.prs.length ? ` <span class="xs">${nw() ? `<span class="h-pr" role="img" aria-label="${s.prs.length} new best${s.prs.length > 1 ? 's' : ''}">${window.N166.ic('trophy', 16, 2)}</span>` : '🏆'}${s.prs.length > 1 ? s.prs.length : ''}</span>` : ''}</div>
      <div class="xs muted">${nw() ? `${fmtDate(s.start)}${S.gymMs(s) > 0 ? ' · ' + fmtDur(S.gymMs(s)) : ''}` : `${fmtDate(s.start)} · ${fmtClock(s.start)}${gymPart(s)}`} · ${window.Cardio178 && (window.Cardio178.rowOf(s) || window.Cardio178.did(s)) || `${sets} set${sets === 1 ? '' : 's'}`}${s.hc && s.hc.avg ? ` · <span class="nw">♥ ${s.hc.avg}</span>` : s.shot && s.shot.avg ? ` · <span class="nw">♥ ${s.shot.avg}</span>` : ''}</div>${extra ? `<div class="xs accent mt4">${extra}</div>` : ''}${window.Each176 ? window.Each176.row(s) : ''}</div>${window.Calories && window.Calories.shotBtn ? window.Calories.shotBtn(s) : ''}<span class="chev">›</span></div>`;
  }
  // Search: every word has to appear in the day name or an exercise name; a number means "a set at least this heavy".
  // 1.37 (20): its own example, "leg day", found nothing (the day is "Legs"): words like day and workout are left out. A month
  // ("november", "nov 2026"), "today", "yesterday", "this week", "last week", "this month", "last month" or a weekday ("monday")
  // picks the dates; "60kg" is 60
  const H_SKIP = new Set('day days workout workouts session sessions the a an my on in of with at from for and gym training'.split(' '));
  const H_MON = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };
  const H_WD = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
  function histWhen(words) {
    const DAY = 86400000, now = new Date(), d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), rest = [];
    let from = -Infinity, to = Infinity, wd = null, mon = null, yr = null, used = false;
    for (let i = 0; i < words.length; i++) {
      const w = words[i], nx = words[i + 1];
      if (w === 'today') { from = d0; to = d0 + DAY; used = true; }
      else if (w === 'yesterday') { from = d0 - DAY; to = d0; used = true; }
      else if ((w === 'this' || w === 'last') && (nx === 'week' || nx === 'month')) {
        if (nx === 'week') { const ws = weekStartOf(Date.now(), w === 'last' ? 1 : 0); from = ws; to = w === 'last' ? weekStartOf(Date.now()) : Infinity; }
        else { const m0 = new Date(now.getFullYear(), now.getMonth() - (w === 'last' ? 1 : 0), 1).getTime(); from = m0; to = w === 'last' ? new Date(now.getFullYear(), now.getMonth(), 1).getTime() : Infinity; }
        used = true; i++;
      }
      else if (Object.prototype.hasOwnProperty.call(H_MON, w)) { mon = H_MON[w]; used = true; }
      else if (/^20\d\d$/.test(w)) { yr = +w; used = true; }
      else if (Object.prototype.hasOwnProperty.call(H_WD, w)) { wd = H_WD[w]; used = true; }
      else rest.push(w);
    }
    if (mon != null) { const y = yr != null ? yr : (mon <= now.getMonth() ? now.getFullYear() : now.getFullYear() - 1); from = new Date(y, mon, 1).getTime(); to = new Date(y, mon + 1, 1).getTime(); }
    else if (yr != null) { from = new Date(yr, 0, 1).getTime(); to = new Date(yr + 1, 0, 1).getTime(); }
    return { rest, used, ok: t => t >= from && t < to && (wd == null || new Date(t).getDay() === wd) };
  }
  // 1.37 (20): the search box's examples from this person's own workouts ("bench 60" found nothing for someone who benches 52.5)
  const H_GEN = new Set('barbell dumbbell dumbbells cable machine flat incline decline seated standing smith single arm one press the with and'.split(' '));
  function histHint() {
    const ss = D.sessions.slice(0, 20), by = {};
    for (const s of ss) for (const it of s.items) { const ex = S.getEx(it.ex); if (!ex || it.skipped || ex.track === 'time') continue; const w = it.sets.filter(x => S.work(x)).reduce((m, x) => Math.max(m, num(x.w)), 0); if (!(w > 0)) continue; const o = by[ex.id] || (by[ex.id] = { ex, w: 0, n: 0 }); o.n++; o.w = Math.max(o.w, w); }
    const list = Object.values(by).filter(o => o.n >= 2).sort((a, b) => b.w - a.w);          // the big lifts first: bench, squat, deadlift…, else the heaviest
    let top = null, word = '';
    for (const k of ['bench', 'squat', 'deadlift', 'row', 'pulldown']) { const o = list.find(x => x.ex.name.toLowerCase().includes(k)); if (o) { top = o; word = k; break; } }
    if (!top && list[0]) { top = list[0]; word = top.ex.name.toLowerCase().split(/[^a-z]+/).find(x => x.length > 2 && !H_GEN.has(x)) || ''; }
    const step = unit() === 'lb' ? 10 : 5;
    const day = ss[0] ? (String(ss[0].dayName || '').toLowerCase().split(/[^a-z]+/).find(x => x.length > 2) || '') : '';
    return { ex: word && top ? `${word} ${Math.max(step, Math.floor(top.w / step) * step)}` : '', day };
  }
  function histListHtml() {
    const W = histWhen(hist.q.trim().toLowerCase().replace(/(\d)\s*(kgs?|lbs?)\b/g, '$1').split(/[\s,]+/).filter(Boolean)), isNum = w => /^\d+(\.\d+)?$/.test(w);
    const words = W.rest.filter(w => !H_SKIP.has(w) && !/^(kgs?|lbs?)$/.test(w)).concat(W.rest.length && W.rest.every(w => H_SKIP.has(w)) && !W.used ? W.rest : []);
    const nums = words.filter(isNum).map(Number), toks = words.filter(w => !isNum(w));
    const SP = window.Sports, spl = SP ? SP.histList() : [];
    if (!words.length && !W.used) {
      const n = +window.App.histMax || 0, first = l => (n > 0 ? l.slice(0, n) : l);          // 1.78 (30): Progress shows three rows and used to have every workout written out for them (prog166.js)
      if (!spl.length) return `<div class="card">${rowsHtml(first(D.sessions), s => histItemHtml(s))}</div>`;
      const all = D.sessions.map(s => ({ t: s.start, s })).concat(spl.map(x => ({ t: x.t, x }))).sort((a, b) => b.t - a.t);
      return `<div class="card">${rowsHtml(first(all), o => (o.s ? histItemHtml(o.s) : SP.histItemHtml(o.x)))}</div>`;
    }
    const out = [];
    for (const s of D.sessions) {
      if (!W.ok(s.start)) continue;
      const its = s.items.filter(it => !it.skipped && it.sets.some(x => x.done)).map(it => ({ it, ex: S.getEx(it.ex) })).filter(x => x.ex);
      const nm = x => (x.ex.name + ' ' + (x.ex.aka || []).join(' ')).toLowerCase();
      if (!toks.every(t => (s.dayName + ' ' + its.map(nm).join(' ')).toLowerCase().includes(t))) continue;
      const named = its.filter(x => toks.some(t => nm(x).includes(t))), pool = named.length ? named : its;
      const hit = pool.filter(x => nums.every(n => x.it.sets.some(st => st.done && num(st.w) >= n)));
      if (nums.length && !hit.length) continue;
      out.push(histItemHtml(s, (nums.length ? hit : named).slice(0, 2).map(x => `${esc(x.ex.name)}: ${esc(setsSummary(x.it.sets, x.ex))}`).join(' · ')));
    }
    if (SP && !nums.length) for (const x of (toks.length ? SP.histMatch(toks) : spl)) if (W.ok(x.t)) out.push(SP.histItemHtml(x));
    return out.length ? `<p class="xs dim" style="margin:0 2px 8px">${out.length} workout${out.length > 1 ? 's' : ''} found</p><div class="card">${out.join('')}</div>`
      : `<div class="empty"><p>${W.used && !words.length ? 'No workouts on those dates.' : `Nothing matches. Try an exercise, a day name, a month, or a name with a weight, like “${esc(histHint().ex || 'bench 60')}”.`}</p></div>`;
  }
  function histRefresh() { rows8 = null; const l = $('#histList'); if (l) l.innerHTML = histListHtml(); const c = $('#histClr'); if (c) c.classList.toggle('hidden', !hist.q); if (window.Pick) window.Pick.sync('hist'); }
  function calendarHtml() {
    const first = new Date(hist.y, hist.m, 1), days = new Date(hist.y, hist.m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7, today = new Date();
    const by = {}; for (const s of D.sessions) { const d = new Date(s.start); if (d.getFullYear() === hist.y && d.getMonth() === hist.m) (by[d.getDate()] = by[d.getDate()] || []).push(s); }
    const SP = window.Sports, byA = {}; if (SP) for (const x of SP.histList()) { const d = new Date(x.t); if (d.getFullYear() === hist.y && d.getMonth() === hist.m) (byA[d.getDate()] = byA[d.getDate()] || []).push(x); }
    const n = Object.values(by).reduce((t, a) => t + a.length, 0), thisMonth = hist.y === today.getFullYear() && hist.m === today.getMonth();
    let h = `<div class="card"><div class="row"><button class="btn icon" data-act="histMonth" data-d="-1" aria-label="Earlier month">‹</button><div class="grow" style="text-align:center"><div class="title">${MONTHS_LONG[hist.m]} ${hist.y}</div><div class="xs muted">${n} workout${n === 1 ? '' : 's'}</div></div><button class="btn icon" data-act="histMonth" data-d="1" aria-label="Later month" ${thisMonth ? 'disabled' : ''}>›</button></div>
      <div class="cal mt12">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<div class="hd">${d}</div>`).join('')}${'<div></div>'.repeat(lead)}`;
    for (let d = 1; d <= days; d++) {
      const on = by[d], k = (on ? on.length : 0) + (byA[d] ? byA[d].length : 0);
      // 1.31: every day that has come opens its page (its workouts are on it); without daily.js a highlighted day opens its workout
      const past = new Date(hist.y, hist.m, d).getTime() <= today.getTime();
      h += `<div class="cd ${on ? 'on' : byA[d] ? 'on mv-on' : ''} ${thisMonth && today.getDate() === d ? 'today' : ''}" ${ACT.diDay ? (past ? `data-act="diDay" data-t="${new Date(hist.y, hist.m, d).getTime()}"` : '') : k ? `data-act="calDay" data-d="${d}"` : ''}>${d}${k > 1 ? `<span class="x">${k}</span>` : ''}${on && window.Fun178 ? window.Fun178.dot(on[on.length - 1].dayId, 'in') : ''}</div>`;
    }
    return h + `</div><p class="xs dim mt12">${ACT.diDay ? 'Tap a day to open it: its workout, sleep, food and the rest.' : 'Tap a highlighted day to open its workout.'}</p></div>`;
  }

  // ===== History =====
  VIEWS.history = {
    html() {
      const ss = D.sessions;
      const now = new Date();
      const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7)); const weekStart = startOfDay(monday);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const thisWeek = ss.filter(s => s.start >= weekStart).length;
      const thisMonth = ss.filter(s => s.start >= monthStart).length;
      // 1.24 (check-up): activities that count towards the weekly goal are said next to the week's workouts, so this adds up to
      // the week on Today (workouts + those activities)
      const weekActs = window.Sports && window.Sports.goalCount ? window.Sports.goalCount(weekStart, Infinity) : 0;
      let h = `<div class="top"><div class="grow"><h1>History</h1><div class="sub">${ss.length ? ss.length + (ss.length === 1 ? ' workout logged' : ' workouts logged') : 'Your finished workouts'}</div></div></div>
        <div class="stats"><div class="stat"><div class="v">${thisWeek}</div><div class="k">this week${weekActs ? ` + ${weekActs} ${weekActs === 1 ? 'activity' : 'activities'}` : ''}</div></div><div class="stat"><div class="v">${thisMonth}</div><div class="k">this month</div></div><div class="stat"><div class="v">${ss.length}</div><div class="k">total</div></div></div>
        <div class="week">`;
      for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart + i * 86400000); const ds = startOfDay(d);
        const on = ss.some(s => startOfDay(new Date(s.start)) === ds) || (window.Sports ? window.Sports.histList().some(x => startOfDay(new Date(x.t)) === ds) : false);
        // 1.31: a day that has come opens its page (daily.js); a day still ahead is plain
        const ahead = ds > startOfDay(now) || !ACT.diDay;
        h += `<${ahead ? 'div' : `button data-act="diDay" data-t="${ds}"`} class="d ${on ? 'on' : ''} ${ds === startOfDay(now) ? 'today' : ''}"><div>${DAYS[d.getDay()]}</div><div class="n">${d.getDate()}</div>${on && !ahead ? '<span class="sr-only">, trained</span>' : ''}</${ahead ? 'div' : 'button'}>`;
      }
      h += `</div>`;
      if (!ss.length && !(window.Sports && window.Sports.histList().length)) h += `<div class="empty"><div class="big">◷</div><h2>Nothing yet</h2><p>Finish a workout and it shows up here with every set you logged.</p><div class="mt12"><button class="btn primary" data-act="root" data-nav="days">Start a workout</button></div></div>`;
      else {
        // v1.9: the progress pages as labelled tiles in their own row, apart from how the list is shown
        const tile = (act, ic, lbl) => `<button class="ptile" data-act="${act}"><span class="ptile-ic">${ic}</span><span>${lbl}</span></button>`;
        h += `<div class="sec-h"><span>Progress</span></div><div class="ptiles">${ACT.diOpen ? tile('diOpen', '📊', 'Insights') : ''}${tile('openRecords', '🏆', 'Records')}${tile('openMuscles', '💪', 'Muscles')}${tile('openRecovery', '🔋', 'Recovery')}${tile('openBalance', '⚖️', 'Balance')}${tile('openStrength', '📈', 'Strength')}${tile('openRecap', '🗓', 'This month')}${window.WeekRecap && window.__v163 !== false && ACT.weekRecapOpen ? tile('weekRecapOpen', '📋', 'Week recap') : ''}${tile('openYear', '📅', 'Year')}${tile('openBadges', '🎖', 'Badges')}${window.Patterns ? tile('patOpen', '🔎', 'Patterns') : ''}${window.Calories && window.Calories.on() ? tile('openCalories', '🍽', 'Calories') + (window.Supps ? tile('spMicro', '💊', 'Vitamins') : '') : ''}${tile('openBody', '⚖', 'Body weight')}${tile('openMeasure', '📏', 'Measurements')}</div>
          <div class="sec-h"><span>Workouts</span><span class="seg"><button class="chip ${hist.mode === 'list' ? 'on' : ''}" data-act="histMode" data-m="list">List</button><button class="chip ${hist.mode === 'cal' ? 'on' : ''}" data-act="histMode" data-m="cal">Calendar</button></span></div>`;
        if (hist.mode === 'cal') h += calendarHtml();
        else h += (V1651() && window.Pick && !window.Pick.on('hist') && ss.length >= 2 ? `<div class="hist-sr">` : (window.Pick ? window.Pick.header('hist', '', ss.length) : '')) + `<div class="search"><span class="ic">⌕</span><input class="input" id="histq" placeholder="${esc((h0 => V1651() && window.Pick && ss.length >= 2 ? `Search: ${h0.ex || h0.day || MONTHS_LONG[new Date().getMonth()].toLowerCase()}…` : `Search: ${[h0.day, h0.ex, MONTHS_LONG[new Date().getMonth()].toLowerCase()].filter(Boolean).join(', ')}…`)(histHint()))}" aria-label="Search a day, an exercise, a month, or a weight like bench 60" value="${esc(hist.q)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button class="clr ${hist.q ? '' : 'hidden'}" id="histClr" data-act="histClear" aria-label="Clear search">✕</button></div>${V1651() && window.Pick && !window.Pick.on('hist') && ss.length >= 2 ? `<button class="btn sm ghost" data-act="pkStart" data-l="hist" data-id="" aria-label="Select workouts to export or delete together">Select</button></div>` : ''}<div id="histList">${histListHtml()}</div>`;
      }
      // exercise counts
      const counts = {};
      for (const s of ss) for (const it of s.items) if (!it.skipped && it.sets.some(x => x.done)) counts[it.ex] = (counts[it.ex] || 0) + 1;
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
      if (top.length) {
        h += `<h3 class="mt16 mb8">Most trained</h3><div class="card">`;
        for (const [id, n] of top) { const ex = S.getEx(id); if (!ex) continue; const b = S.bestFor(id); h += `<div class="list-item" data-act="openEx" data-id="${id}">${thumb(ex)}<div class="grow"><div class="small ellipsis" style="font-weight:600">${esc(ex.name)}</div><div class="xs muted">${n}× · best ${esc(bestText(b, ex))}</div></div><span class="chev">›</span></div>`; }
        h += `</div>`;
      }
      return h + (window.Pick ? window.Pick.bar('hist') : '');
    },
    // the list is redrawn around the search box, never the box itself (it would restart the phone keyboard)
    mount() { const q = $('#histq'); if (q) q.addEventListener('input', () => { hist.q = q.value; histRefresh(); }); }
  };
  VIEWS.records = {
    html() {
      const ids = [...new Set(D.sessions.flatMap(s => s.items.filter(it => !it.skipped && it.sets.some(x => x.done)).map(it => it.ex)))];
      const rows = ids.map(id => ({ ex: S.getEx(id), r: recordsFor(id) })).filter(x => x.ex && x.ex.track !== 'time' && x.r.w).sort((a, b) => a.ex.name.localeCompare(b.ex.name));
      let h = `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1>Records</h1><div class="sub">${rows.length ? `Your best on ${rows.length} exercise${rows.length > 1 ? 's' : ''}` : 'Your best lifts'}</div></div></div>`;
      if (!rows.length) return h + `<div class="empty"><div class="big">🏆</div><h2>No records yet</h2><p>Log a workout with weights and your best lifts are kept here.</p><div class="mt12"><button class="btn primary" data-act="root" data-nav="days">Start a workout</button></div></div>`;
      h += `<div class="card">`;
      for (const { ex, r } of rows) h += `<div class="list-item" data-act="openEx" data-id="${ex.id}">${thumb(ex)}<div class="grow" style="min-width:0"><div class="small clamp2" style="font-weight:600">${esc(ex.name)}</div>
        <div class="xs muted">Heaviest <b class="accent">${fmtW(r.w.v)} ${unit()}</b> · ${fmtDate(r.w.date)}</div>
        ${repsOn() && r.e ? `<div class="xs muted">Strongest set ${fmtW(r.e.w)} × ${r.e.r} · ${V1651() ? '≈ ' : 'about '}${fmtW(Math.round(r.e.v * 2) / 2)} ${unit()} for ${V1651() ? '1' : 'one'} rep</div>` : ''}
        ${repsOn() && r.vol ? `<div class="xs muted">Most in one workout ${fmtBig(r.vol.v)} ${unit()}</div>` : ''}</div><span class="chev">›</span></div>`;
      return h + `</div>`;
    }
  };
  VIEWS.sessionDetail = {
    html({ id }) {
      const s = D.sessions.find(x => x.id === id); if (!s) return `<div class="empty">Not found</div>`;
      // 1.35.2: what you did (the exercises and sets) first; calories, heart rate and the muscle map after them
      const calm = window.__calm !== false, hd = window.Health ? window.Health.detailHtml(s) : '', dx = window.Insights ? window.Insights.detailExtra(s) : '';
      let h = `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1 class="ellipsis">${window.Fun178 ? window.Fun178.dot(s.dayId, 'sp') : ''}${esc(s.dayName)}</h1><div class="sub">${fmtDate(s.start)} · ${fmtClock(s.start)}${window.Cardio178 && window.Cardio178.only(s) ? '' : gymPart(s)}</div></div><button class="btn sm" data-act="editSession" data-id="${id}">Edit</button></div>${calm ? '' : hd}${s.prs && s.prs.length ? prsHtml(s.prs) : ''}${calm ? '' : dx}<div class="card">`;
      if (!s.items.length) h += `<div class="muted small" style="padding:6px 0">No exercises in this workout.</div>`;
      if (s.keep === false) h += `<p class="xs dim" style="padding:2px 0 8px">These numbers are not used as your starting point next time (you answered No). Edit the workout to change that.</p>`;
      for (const it of s.items) {
        const ex = S.getEx(it.ex); if (!ex) continue;
        const done = it.sets.filter(x => x.done);
        h += `<div class="list-item" data-act="openEx" data-id="${ex.id}">${thumb(ex)}<div class="grow"><div class="small ellipsis" style="font-weight:600">${esc(ex.name)}</div>
          <div class="xs ${it.skipped || !done.length ? 'dim' : 'muted'}">${it.skipped ? 'skipped' : (done.length ? esc(setsSummary(done, ex)) : 'no sets logged')}${!it.skipped && it.ms >= 1000 && !(window.Cardio178 && window.Cardio178.isCd(it)) ? (V1651() ? ` · <span class="nw" title="${it.tm ? 'Your time' : 'Time'} on this exercise" aria-label="${fmtSpent(it.ms)} on this exercise">⏱ ${fmtSpent(it.ms)}</span>` : ` · <span class="accent">${fmtShort(it.ms)}</span>`) : ''}</div>${window.Cardio178 && window.Cardio178.isCd(it) ? (m => (m ? `<div class="xs dim">${esc(m)}</div>` : ''))(done.length === 1 ? window.Cardio178.more(done[0], ex) : '') : ''}</div><span class="chev">›</span></div>`;
      }
      h += `</div>${calm ? hd + dx : ''}<button class="btn block mb8" data-act="shareCard" data-id="${id}">Share as a picture</button><button class="btn ghost block" data-act="deleteSession"${TOKA} data-id="${id}">Delete this workout</button>`;
      return h;
    },
    mount({ id }) { if (window.Health) window.Health.opened(id); }
  };

  // ===== Settings =====
  // v1.9: the everyday settings on the page; extras, the watch, backups, help and the credits one tap away (setPage)
  // v1.26: a new look. The account on top; then tidy rows, each with an icon and what it is set to (two or three choices are
  // pills, a longer list is a small box that opens the phone's own list); Sign out and Delete my account are on the Account
  // page behind the top card. Every setting that was here still is.
  const kit = () => window.SetKit || { ic: () => '', tile: () => '<span class="set-ic"></span>', seg: () => '', val: () => '' };
  const goRow = (act, icon, title, sub) => `<button class="btn set-go" data-act="${act}">${kit().tile(icon)}<span class="grow">${title}${sub ? `<span class="xs dim">${sub}</span>` : ''}</span><span class="chev">›</span></button>`;
  const backupCards = () => `<div class="card set-card"><h3>${kit().ic('archive', 16)}Backup</h3>
          ${goRow('export', 'download', 'Export backup', 'Everything — days, logs, max weights, notes and photos — in one file. Save it to Drive now and then.')}${goRow('import', 'upload', 'Import backup', 'Bring everything back from a backup file')}${goRow('sheetExport', 'sheet', 'Export to a spreadsheet', 'Every set you have logged, as a file for Google Sheets or Excel.')}${window.Report ? goRow('reportOpen', 'trend', 'One-page report (PDF)', 'Your last 7 or 30 days on one page, for a coach, a doctor or your parents.') : ''}</div>
        <div class="card set-danger"><h3>${kit().ic('warn', 16)}Danger zone</h3><p class="xs dim mt4">Removes every day, workout, food entry and photo from this phone${window.Cloud && window.Cloud.signedIn() ? ' and your account' : ''}. It can't be undone.</p><button class="btn danger block mt12" data-act="reset">Delete all my data</button></div>`;
  const aboutCard = () => `<div class="card set-about"><span class="set-mark">${kit().ic('dumbbell', 30)}</span><h3>GymDay ${(window.GYMDAY_APP || {}).name || ''}</h3><p class="small muted mt4">Made by Venu Anand A, with Claude.</p></div>
        <div class="card set-card set-list">${goRow('whatsNew', 'gift', "What's new in this version")}${goRow('tourOpen', 'play', 'See the short tour again')}${goRow('privacyOpen', 'eye', 'Privacy policy', 'What GymDay keeps, where, and who sees it')}${window.Src170 && window.Src170.on() ? goRow('srcAll', 'heart', 'Health sources', 'Where the health numbers come from, and when to ask a doctor') : ''}${window.Terms ? goRow('termsOpen', 'scroll', 'Terms of service', 'What you agree to, and how to complain') : ''}${window.Safety && window.Safety.rulesOk ? goRow('ugcRules', 'scroll', 'Club rules') : ''}${goRow('feedback', 'mail', 'Contact', 'gymday89@gmail.com')}</div>
        <div class="card"><h3>${kit().ic('scroll', 16)}Credits</h3><p class="credit mt8">Exercise photos are from the public-domain <i>free-exercise-db</i> project. The 3D body and muscles: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, shaped and animated for GymDay; drawn with three.js (MIT License, © 2010–2026 three.js authors). The muscle and equipment pictures in the Library were made for GymDay. The pictures of real things beside the weight you lifted are from Fluent Emoji by Microsoft (MIT License) or were made for GymDay. Foods: the US Department of Agriculture's FoodData Central (FNDDS 2021–2023 and SR Legacy, and its Branded Foods for barcodes looked up online; public domain); the Indian Nutrient Databank (INDB) by Anuvaad; McCance and Widdowson's Composition of Foods Integrated Dataset 2021 (UK), which contains public sector information licensed under the Open Government Licence v3.0; AUSNUT 2023 by Food Standards Australia New Zealand (CC BY 4.0); and the FAO/INFOODS Food Composition Table for Western Africa 2019 (CC BY-NC-SA 3.0 IGO); finger millet (ragi) from the FAO's <i>Sorghum and millets in human nutrition</i> (1995). The food versions (rice by variety, rotis by flour and so on) are worked out by GymDay from these tables, each with a note saying how. About 8,900 Indian packets (and barcodes looked up online) come from Open Food Facts, © Open Food Facts contributors, made available under the Open Database Licence (ODbL). Some barcodes come from labels shared by people who use GymDay. McDonald's India's menu is from McDonald's India (North & East) published nutrition booklet; Pizza Hut's from its nutrition booklet; KFC, Burger King, Subway, Starbucks, La Pino'z, Wow! Momo and Third Wave Coffee from the numbers they list on Swiggy (November 2026); a few Domino's items worked out by GymDay from usual recipes. Supplement labels were checked against each maker's own label pictures or pharmacy listings (November 2026). ${window.Cloud && window.Cloud.signedIn() ? 'Your workouts are saved on this phone and in your GymDay account. Club mates only see what you chose under Account.' : 'Your data stays on this phone unless you sign in to an account or export a backup.'} The line icons are GymDay’s own and Lucide’s (ISC License).${window.Photo179 ? ' The check of a photo before it goes into a club uses NSFW JS’s small model, © 2019 Infinite Red, Inc. (MIT License); it runs on this phone.' : ''} The numbers in the widgets, the notifications and the pictures to share are set in Outfit, © 2021 The Outfit Project Authors (SIL Open Font License 1.1). GymDay’s voice model (downloaded only if you choose it) is Moonshine’s English Small Streaming model and library, © Moonshine AI, MIT License, which use ONNX Runtime (MIT License, © Microsoft).</p>${window.CloudUI && window.CloudUI.aboutRow ? window.CloudUI.aboutRow() : ''}</div>`;
  const SETPAGES = {
    account: ['Account', 'Your name and picture, what club mates see, sign out', 'user', () => (window.CloudUI && window.CloudUI.accountPage ? window.CloudUI.accountPage() : '')],
    extras: ['More features', window.__calm === false ? 'Schedule, plans, alerts, calories, the number pad and more' : 'Schedule, plans, alerts, the number pad and more', 'toggles', () => (window.Insights ? window.Insights.settingsCard() : '')],
    // 1.47.1 (10): the food switches on a page of their own (they were the last group in More features, under 21 others)
    food: ['Food', 'Calories, meal photos and AI reads, favourites, healthy marks', 'food', () => (window.Insights ? window.Insights.settingsCard('food') : '')],
    notifs: ['Notifications', window.__rem173 !== false ? 'Morning, afternoon and evening, each with its own time' : 'Morning, a meal reminder and the evening summary', 'bell', () => (window.Native && window.Native.notifPage ? window.Native.notifPage() : '')],          // 1.51
    health: ['Watch & Health Connect', 'Sleep, heart rate, steps, calories and weight from your watch', 'watch', () => (window.Health ? window.Health.settingsCard() : '')],
    data: ['Backup & export', 'Save everything to a file, export to a spreadsheet, delete data', 'backup', backupCards],
    about: ['About GymDay', 'Version, the short tour, credits', 'info', aboutCard],
  };
  VIEWS.setPage = {
    html({ p }) { const pg = SETPAGES[p] || SETPAGES.extras; return `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1>${pg[0]}</h1></div></div><div class="set-page" data-p="${SETPAGES[p] ? p : 'extras'}">${pg[3]() || `<div class="empty"><p>Nothing to set here on this device.</p></div>`}</div>`; }
  };
  // a row that opens one of those pages: its icon, its name, a line on what is inside and (v) what it is set to
  const setRow = (p, act, v) => { const pg = SETPAGES[p]; return `<div class="list-item set-nav" data-act="${act || 'setGo'}" data-p="${p}">${kit().tile(pg[2])}<div class="grow"><div class="set-t">${pg[0]}</div><div class="xs dim">${pg[1]}</div></div>${kit().val(v)}<span class="chev">›</span></div>`; };
  VIEWS.settings = {
    html() {
      const s = D.settings, K = kit(), hc = window.Health ? window.Health.settingsCard() : '', ex = window.Insights ? window.Insights.settingsCard() : '';
      const on = (ex.match(/<input type="checkbox"[^>]*\schecked/g) || []).length;
      const fx = window.Insights && window.__calm !== false ? window.Insights.settingsCard('food') : '', fon = (fx.match(/<input type="checkbox"[^>]*\schecked/g) || []).length;          // 1.47.1 (10)                    // how many extras are switched on
      return `<div class="top"><div class="grow"><h1>Settings</h1></div></div><div class="set-page" data-p="main">
        ${window.CloudUI ? window.CloudUI.settingsCard() : ''}
        <div class="card set-card"><h3>Workouts</h3>
        <div class="row">${K.tile('weight')}<div class="grow">Weight unit</div>${K.seg('unit', s.unit === 'lb' ? 'lb' : 'kg', [['kg', 'kg'], ['lb', 'lb']], 'Weight unit')}</div>
        ${window.Setup178 ? `<div class="row">${K.tile('ruler')}<div class="grow">Height unit</div>${K.seg('hu', inFt() ? 'ft' : 'cm', [['cm', 'cm'], ['ft', 'ft']], 'Height unit')}</div>` : ''}
        <div class="row${V1651() ? ' set-wrap' : ''}">${K.tile('ask')}<div class="grow">Start next time from this workout's numbers<div class="xs dim">Always, or asked each time you start</div></div>${K.seg('askSave', s.askSave !== false ? 'ask' : 'always', [['ask', 'Ask me'], ['always', 'Always']], "Start next time from this workout's numbers", V1651() ? { wide: true } : undefined)}</div>
        <div class="row set-wrap">${K.tile('repeat')}<div class="grow">Each set records<div class="xs dim">What you type for each set</div></div>${K.seg('reps', s.reps !== false ? 'on' : 'off', [['on', 'Weight + reps'], ['off', 'Weight only']], 'Each set records', { wide: true })}</div>
        ${window.__calm === false ? '' : `<div class="row set-wrap">${K.tile('rows')}<div class="grow">${window.N166 && window.N166.on() ? 'Set rows in a saved workout<div class="xs dim">Short rows, or with − and +</div>' : 'Set rows<div class="xs dim">Compact: last time, weight, reps and a tick. With − / +: buttons beside the weight</div>'}</div>${K.seg('setRows', s.setRows === 'b' ? 'b' : 'a', [['a', 'Compact'], ['b', 'With − / +']], 'Set rows', { wide: true })}</div>`}
        ${S.isAndroid ? `<div class="row">${K.tile('phone')}<div class="grow">Keep the screen on<div class="xs dim">In a workout. Off saves battery</div></div>${K.seg('keepOn', keepOn() ? 'on' : 'off', [['off', 'Off'], ['on', 'On']], 'Keep the screen on while a workout is open')}</div>` : ''}
        <div class="row">${K.tile('target')}<div class="grow">Weekly goal<div class="xs dim">Workouts you want each week</div></div><select class="input" data-bind="weekGoal" aria-label="Weekly goal">${[0, 1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}" ${weekGoal() === n ? 'selected' : ''}>${n || 'Off'}</option>`).join('')}</select></div>
        ${window.Bring178 ? window.Bring178.row() : ''}
        ${window.Max179 ? window.Max179.row() : ''}
        </div>
        ${window.Watch ? window.Watch.settingsCard() : ''}
        ${window.Look ? window.Look.settingsCard() : ''}
        <div class="card set-card set-list">${setRow('extras', '', on ? on + ' on' : '')}${fx ? setRow('food', '', fon ? fon + ' on' : '') : ''}${window.Native && window.Native.notifPage && window.Native.notifPage() ? setRow('notifs') : ''}${window.Widgets179 && window.Widgets179.can() ? `<div class="list-item set-nav" data-act="widgetsOpen" role="button" tabindex="0">${K.tile('phone')}<div class="grow"><div class="set-t">Widgets and shortcuts</div><div class="xs dim">On your home screen, with pictures</div></div><span class="chev">›</span></div>` : ''}${hc ? setRow('health', '', window.Health.on && window.Health.on() ? 'On' : '') : ''}${setRow('data')}${window.Uses179 ? `<div class="list-item set-nav" data-act="usesOpen" role="button" tabindex="0">${K.tile('spark')}<div class="grow"><div class="set-t">Everything GymDay can do</div><div class="xs dim">What you use, and what you haven’t tried yet</div></div><span class="chev">›</span></div>` : ''}<div class="list-item set-nav" data-act="helpOpen">${K.tile('help')}<div class="grow"><div class="set-t">Help & tips</div><div class="xs dim">How each part of GymDay works, in plain words</div></div><span class="chev">›</span></div>${window.Src170 && window.Src170.on() ? `<div class="list-item set-nav" data-act="srcAll" role="button" tabindex="0">${K.tile('heart')}<div class="grow"><div class="set-t">Health sources</div><div class="xs dim">Where the health numbers come from, with links</div></div><span class="chev">›</span></div>` : ''}<div class="list-item set-nav" data-act="feedback" role="button" tabindex="0">${K.tile('mail')}<div class="grow"><div class="set-t">Send feedback</div><div class="xs dim">An idea or something wrong? An email to GymDay, with your app version</div></div><span class="chev">›</span></div>${setRow('about', '', (window.GYMDAY_APP || {}).name || '')}</div></div>`;
    }
  };
  // ---------------- actions ----------------
  const ACT = {
    back() { window.appBack(); },
    setGo(el) { go('setPage', { p: el.dataset.p }); },
    root(el) { setRoot(el.dataset.nav); },
    closeSheet(el) { if (el && el.dataset && window.Motion && !$('#sheet').classList.contains('hidden')) window.Motion.slideOff(0, 0); else closeSheet(); },          // 1.71.2: a tap on Cancel, Done or ✕: the slide first, then the page
    // 1.35.2: the name first, and the day is made only on Save (Cancel no longer leaves an empty "New day" behind)
    newDay() {
      openSheet(`<h2>New day</h2>${fl({ id: 'dayNameIn', label: 'Name of the day', ph: 'e.g. Push day, Leg day', attrs: 'enterkeyhint="done" autocomplete="off"' })}
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="newDaySave">Save</button></div>`,
        () => { const i = $('#dayNameIn'); i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.newDaySave(); }); });
    },
    newDaySave() { const inp = $('#dayNameIn'); const v = (inp ? inp.value.trim() : '') || 'New day'; const d = S.addDay(v.slice(0, 80), []); closeSheet(); go('day', { id: d.id }); },
    addStarters() { readyDays().forEach(d => S.addDay(d.name, d.items)); render(); toast('5 days added. Change them however you like.'); },
    openDay(el) { go('day', { id: el.dataset.id }); },
    renameDay(el) {
      const d = S.getDay(el.dataset.id); if (!d) return;
      openSheet(`<h2>Day name</h2>${fl({ id: 'dayNameIn', label: 'Name of the day', value: d.name, ph: 'e.g. Arm day', attrs: 'enterkeyhint="done" autocomplete="off"' })}
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="saveDayName" data-id="${d.id}">Save</button></div>`,
        () => { const i = $('#dayNameIn'); i.focus(); i.select(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.saveDayName({ dataset: { id: d.id } }); }); });
    },
    saveDayName(el) { const d = S.getDay(el.dataset.id); const inp = $('#dayNameIn'); const v = inp ? inp.value.trim() : ''; if (d && !v) { fieldErr('dayNameIn', 'Type a name for the day.'); return; } if (d && v) { d.name = v; S.save(); } closeSheet(); rerender(); },
    planOpen(el) {
      const d = S.getDay(el.dataset.id); const i = +el.dataset.i; const it = d && d.items[i]; const ex = it && S.getEx(it.ex); if (!ex) return;
      const last = S.lastFor(ex.id);
      const sets = Math.max(1, Math.round(num(it.sets)) || (last ? last.sets.length : 3));
      const stepper = (f, val, mode) => `<div class="stp"><div class="k">${f}</div><button class="stp-b" data-act="planStep" data-f="${f}" data-d="-1" aria-label="Fewer ${f}">−</button>
        <input class="input num" id="plan${f}" data-bind="plan${f}" type="number" inputmode="${mode}" step="any" value="${val}" placeholder="–">
        <button class="stp-b" data-act="planStep" data-f="${f}" data-d="1" aria-label="More ${f}">+</button></div>`;
      planCtx = { dayId: d.id, i };
      if (cdo(ex)) { openSheet(`<h2>${esc(ex.name)}</h2>${stepper('Minutes', num(it.min) || '', 'numeric')}
        <p class="xs dim mb12">How long you plan to do it. Leave it empty to decide when you get there.</p>
        <button class="btn primary block" data-act="closeSheet">Done</button>`, null, () => { planCtx = null; rerender(); }); return; }          // 1.78: no sets for cardio
      openSheet(`<h2>${esc(ex.name)}</h2>${stepper('Sets', sets, 'numeric')}${repsOn() && ex.track !== 'time' ? stepper('Reps', num(it.reps) ? fmtW(num(it.reps)) : '', 'decimal') : ''}
        <p class="xs dim mb12">Your next workout starts with these. After that the app remembers what you actually did.</p>
        <button class="btn primary block" data-act="closeSheet">Done</button>`, null, () => { planCtx = null; rerender(); });
    },
    planStep(el) {
      const f = el.dataset.f, inp = $('#plan' + f); if (!inp) return;
      const dir = +el.dataset.d; let v = num(inp.value);
      if (f === 'Sets') v = Math.min(20, Math.max(1, Math.round(v) + dir));
      else if (f === 'Minutes') v = Math.min(600, Math.max(0, v ? Math.round(v / 5) * 5 + dir * 5 : dir > 0 ? 20 : 0));
      else if (!v) v = dir > 0 ? 10 : 0;                                   // empty box: + starts at 10
      else v = Math.min(200, Math.max(0, Math.round((v + dir * 0.5) * 2) / 2));
      inp.value = v ? fmtW(v) : '';
      planSave();
    },
    // 1.33 (11, 25): deleting is done at once, with Undo (and Recently deleted), instead of "Are you sure?"
    dayRemove(el) { ACT.dayRemoveYes(el); },
    dayRemoveYes(el) {
      const d = S.getDay(el.dataset.id), i = +el.dataset.i, it = d && d.items[i]; if (!it) return; const ex = S.getEx(it.ex);
      d.items.splice(i, 1); S.save(true); closeSheet(); rerender();
      undo(`${ex ? ex.name : 'Exercise'} taken out of ${d.name}`, () => { const d2 = S.getDay(d.id); if (!d2) return; d2.items.splice(Math.min(i, d2.items.length), 0, it); S.save(true); rerender(); });
    },
    deleteDay(el) { ACT.deleteDayYes(el); },
    deleteDayYes(el) {
      const i = D.days.findIndex(x => x.id === el.dataset.id); if (i < 0) return; const d = D.days[i];
      S.deleteDay(d.id); closeSheet(); setRoot(daysRoot());
      undo(`"${d.name}" deleted · your workouts stay in Progress`, () => { if (D.days.some(x => x.id === d.id)) return; D.days.splice(Math.min(i, D.days.length), 0, d); S.save(true); rerender(); });
    },
    startDay(el) {
      const d = S.getDay(el.dataset.id); if (!d) return;
      if (D.active) {
        openSheet(`<h2>A workout is already in progress</h2><p class="muted">${esc(D.active.dayName)} — started ${fmtDur(Date.now() - D.active.start)} ago. Starting a new one discards it.</p>
          <div class="row mt16"><button class="btn primary grow" data-act="resumeFromSheet">Resume it</button><button class="btn danger grow" data-act="startDayForce" data-id="${d.id}">Start a new one</button></div>`);
        return;
      }
      openChoose(d);
    },
    resume() { go('session'); },
    resumeFromSheet() { closeSheet(); rootName = 'days'; stack = [{ name: 'days', params: {} }]; go('session'); },
    startDayForce(el) { closeSheet(); const d = S.getDay(el.dataset.id); if (d) openChoose(d); },
    chooseToggle(el) { if (!choose) return; const id = el.dataset.id; if (choose.ids.has(id)) choose.ids.delete(id); else choose.ids.add(id); rerender(); },
    chooseAll() { const d = choose && S.getDay(choose.dayId); if (!d) return; chooseRows(d).forEach(r => choose.ids.add(r.ex.id)); rerender(); },
    chooseNone() { if (!choose) return; choose.ids.clear(); rerender(); },
    chooseLast() {
      const d = choose && S.getDay(choose.dayId); const prev = d && lastDaySession(d.id); if (!prev) return;
      const did = new Set(prev.items.filter(it => !it.skipped && it.sets.some(x => x.done)).map(it => it.ex));
      choose.ids = new Set(chooseRows(d).map(r => r.ex.id).filter(id => did.has(id)));
      rerender();
    },
    chooseAdd() {
      const d = choose && S.getDay(choose.dayId); if (!d) return;
      pick = { mode: 'choose', dayId: d.id, ids: new Set(), have: new Set(d.items.map(i => i.ex).concat(choose.extra)), saved: lib };
      lib = { q: '', group: 'All', equip: 'All' }; go('picker');
    },
    chooseStart() {
      const d = choose && S.getDay(choose.dayId); if (!d) return;
      const ids = chooseRows(d).map(r => r.ex.id).filter(id => choose.ids.has(id));
      if (!ids.length) { toast('Tick at least one exercise'); return; }
      if (D.settings.askSave === false || (window.Progress && window.Progress.easyNow())) { startSession(d, ids, true); return; }
      pendingStart = { dayId: d.id, ids };
      openSheet(`<h2>Save today's numbers for next time?</h2><p class="muted">Yes: the sets, reps and weights you do today become your starting point next time. No: the workout is still logged, but next time starts from your earlier numbers.</p>
        <div class="row mt16"><button class="btn grow" data-act="askSaveNo">No</button><button class="btn primary grow" data-act="askSaveYes">Yes</button></div>`);
    },
    askSaveNo() { closeSheet(); beginPending(false); },
    askSaveYes() {
      if (!pendingStart) return;
      openSheet(`<h2>Saved for next time</h2><p class="muted">Want this every time without being asked? You can bring the question back in Settings → Workouts.</p>
        <button class="btn primary block mt16" data-act="askSaveAlways">Always save, don't ask again</button>
        <button class="btn block mt8" data-act="askSaveOnce">Ask me next time</button>`, null, () => beginPending(true));
    },
    askSaveOnce() { closeSheet(); },
    askSaveAlways() { D.settings.askSave = false; S.save(); closeSheet(); },
    addExtrasToDay(el) {
      const d = S.getDay(el.dataset.day); const ids = (el.dataset.ids || '').split(',').filter(Boolean);
      if (d) { ids.forEach(ex => { if (!d.items.some(i => i.ex === ex)) d.items.push({ ex, sets: 3, reps: '' }); }); S.save(true); }
      if (choose && d && choose.dayId === d.id) choose.extra = choose.extra.filter(ex => !ids.includes(ex));
      closeSheet(); rerender(); if (d) toast('Saved to ' + d.name);
    },
    pickFor(el) { const d = S.getDay(el.dataset.id); pick = { mode: 'day', dayId: el.dataset.id, ids: new Set(), have: new Set(d ? d.items.map(i => i.ex) : []), saved: lib }; lib = { q: '', group: 'All', equip: 'All' }; go('picker'); },
    pickForSession() { const s = curSession(); if (!s) return; closeSheet(); pick = { mode: 'session', ids: new Set(), have: new Set(s.items.map(x => x.ex)), saved: lib }; lib = { q: '', group: 'All', equip: 'All' }; go('picker'); },
    pickToggle(el) {
      libKeepQ();
      const id = el.dataset.id;
      if (pick.mode === 'swap') pick.ids = new Set(pick.ids.has(id) ? [] : [id]);
      else if (pick.ids.has(id)) pick.ids.delete(id); else pick.ids.add(id);
      if (window.Near169 && window.Near169.ticked(pick.ids)) { const head = $('#libHead'); if (head) head.innerHTML = libHeadHtml(true); return; }          // 1.69: only the ticks and the count change, not 526 rows
      libRefresh();
    },
    libAll() { lib.all = !lib.all; libRefresh(); },
    pickHave() { toast(pick && (pick.mode === 'session' || pick.mode === 'swap') ? 'Already in this workout' : 'Already in the list'); },
    pickCancel() { if (pick) lib = pick.saved; pick = null; back(); },
    pickDone() {
      if (!pick) return;
      const p = pick, ids = [...p.ids];
      const plural = n => `${n} exercise${n > 1 ? 's' : ''} added`;
      lib = p.saved; pick = null;
      if (p.mode === 'day') {
        const d = S.getDay(p.dayId); if (d) ids.forEach(ex => { if (!d.items.some(i => i.ex === ex)) d.items.push({ ex, sets: 3, reps: '' }); });
        S.save(); back();
        if (ids.length) toast(plural(ids.length));
      } else if (p.mode === 'session') {
        const s = curSession(), edit = inEdit();
        const added = s ? ids.filter(ex => !s.items.some(i => i.ex === ex)) : [];
        added.forEach(ex => s.items.push(buildItem(ex, null)));
        S.save(true); back();
        if (added.length) toast(plural(added.length));
        if (s && !edit) askAddToDay(s.dayId, added);
      } else if (p.mode === 'swap') {
        const s = curSession(), edit = inEdit(), id = ids[0];
        if (s && id && s.items[p.idx] && !s.items.some(i => i.ex === id)) {
          const day = s.dayId ? S.getDay(s.dayId) : null;
          const planned = day ? day.items.find(it => it.ex === id) : null;
          s.items[p.idx] = buildItem(id, planned || { sets: s.items[p.idx].sets.length });
          S.save(true); back(); toast('Swapped');
          if (!edit) askAddToDay(s.dayId, [id]);
        } else back();
      } else if (p.mode === 'choose') {
        const d = S.getDay(p.dayId);
        const fresh = d && choose ? ids.filter(ex => !d.items.some(i => i.ex === ex) && !choose.extra.includes(ex)) : [];
        if (choose) { fresh.forEach(ex => choose.extra.push(ex)); ids.forEach(ex => choose.ids.add(ex)); }
        back();
        askAddToDay(p.dayId, fresh);
      } else back();
    },
    libGroup(el) { lib.group = el.dataset.g; libRefresh(); },
    libEquip(el) { lib.equip = el.dataset.g; libRefresh(); },
    libClear() { lib.q = ''; lib.xd = []; const q = $('#libq'); if (q) { q.value = ''; q.focus(); } libRefresh(true); },
    openEx(el) { libKeepQ(); go('exercise', { id: el.dataset.id }); },
    libRq(el) { lib.q = el.dataset.v || ''; lib.xd = []; const q = $('#libq'); if (q) q.value = lib.q; libRefresh(true); },
    xmDrop(el) { const k = el.dataset.k; if (!k) return; const a = lib.xd || (lib.xd = []), i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); libRefresh(true); },          // 1.63: leave a read part out / put it back
    xmAsk() { const q = (lib.q || '').trim(); if (q && window.Ask && window.Ask.ON()) window.Ask.open(q); },
    libRqClear() { S.meta.libQs = []; S.saveMeta(); libRefresh(true); },
    openExFromSession(el) { go('exercise', { id: el.dataset.id }); },
    heroTap() { const ex = S.getEx(stack[stack.length - 1].params.id); const im = $('#hero'); if (!ex || !im || ex.img.length < 2) return; const f = im.src.endsWith(ex.img[0]) ? 1 : 0; im.src = ex.img[f]; },
    editMax(el) {
      const id = el.dataset.id, k = el.dataset.k === 'orm' ? 'orm' : 'max', ex = S.getEx(id), xd = S.exData(id);
      const timed = ex.track === 'time';
      const title = k === 'orm' ? 'One-rep max' : (timed ? 'Best time' : 'Heaviest');
      const hint = k === 'orm' ? (window.Max179 ? 'The most you can lift for a single rep. It goes up by itself when you tick a heavier set.' : 'The most you can lift for a single rep. It only changes when you type it here.')
        : (timed ? 'Your longest time. It also updates itself the moment you tick a longer one.' : 'The heaviest weight you have ticked for a working set (warm-ups don\'t count). It also rises by itself the moment you tick a heavier set.' + (window.Own180 ? ' Lifted more before GymDay? Type it: it counts as your record.' : ''));
      const est = k === 'orm' && !xd.orm && ex.track === 'weight' && repsOn() ? recordsFor(id).e : null, estV = est ? Math.round(est.v * 2) / 2 : 0;     // 1.36 (8)
      openSheet(`<h2>${title} — ${esc(ex.name)}</h2>
        ${fl({ id: 'maxIn', label: timed ? 'Time' : 'Weight', kind: 'num', value: isHold(ex) ? (xd[k] ? secOf(xd[k]) : '') : xd[k] || estV || '', suffix: isHold(ex) ? 'sec' : timed ? 'min' : unit(), ph: '0' })}
        <p class="xs dim mt8">${hint}${estV ? ` It starts on GymDay's estimate, ${fmtW(estV)} ${unit()} from ${fmtW(est.w)} × ${est.r}: change it to what you really lifted.` : ''}</p>
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="saveMax" data-id="${id}" data-k="${k}">Save</button></div>${k === 'orm' && xd.orm && window.Max179 ? `<button type="button" class="btn danger block mt12" data-act="mxClear" data-id="${id}">Remove it</button>` : ''}`,
        () => { const i = $('#maxIn'); i.focus(); i.select(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.saveMax({ dataset: { id, k } }); }); });
    },
    saveMax(el) {
      const xd = S.exData(el.dataset.id), k = el.dataset.k === 'orm' ? 'orm' : 'max'; const inp = $('#maxIn'); if (!inp) return;
      const v = isHold(S.getEx(el.dataset.id)) && k === 'max' ? minOfSec(inp.value) : num(inp.value); xd[k] = v > 0 ? v : null; xd[k + 'Date'] = v > 0 ? Date.now() : null;
      const a = D.active; if (k === 'max' && a && a.tb) { a.tb[el.dataset.id] = { max: xd.max, maxDate: xd.maxDate }; liveTop(a, el.dataset.id); }
      if (k === 'orm' && window.Max179) window.Max179.typed(el.dataset.id);
      S.save(); closeSheet(); rerender();
    },
    sxSetup(el) {
      const id = el.dataset.id, ex = S.getEx(id); if (!ex) return; const xd = S.exData(id);
      openSheet(`<h2>Setup — ${esc(ex.name)}</h2>
        <textarea class="input" data-bind="notes" data-id="${id}" placeholder="e.g. seat 4, pin 7, handles at ear height">${esc(xd.notes)}</textarea>
        <div class="photos">${photosHtml(id)}</div>
        <button class="btn primary block mt16" data-act="closeSheet">Done</button>`, null, () => { setupCtx = null; rerender(); });
      setupCtx = id;
    },
    addPhoto(el) { pendingPhotoEx = el.dataset.id; $('#photoInput').value = ''; $('#photoInput').click(); },
    // Signed in, the full photo is kept in the account: show the small copy at once, then swap the full one in.
    viewPhoto(el) {
      const p = el.dataset.p, full = S.loadPhoto(p), small = full || S.showPhoto(p);
      if (small) openLightbox(small, p);
      if (!full && window.Cloud && window.Cloud.signedIn()) {
        window.Cloud.fullPhoto(p).then(d => { if (!d) return; if (!small) openLightbox(d, p); else { const im = $('#lightbox img'); if (im && im.dataset.p === p) im.src = d; } })
          .catch(() => toast(small ? 'The full-size photo needs internet' : 'This photo needs internet'));
      }
    },
    delPhoto(el, e) { e.stopPropagation(); const xd = S.exData(el.dataset.id), pid = el.dataset.p, at = xd.photos.indexOf(pid), exId = el.dataset.id; xd.photos = xd.photos.filter(p => p !== pid); S.save();
      // 1.33: Undo for a few seconds; the photo file goes once Undo has gone
      let back = false; undo('Photo removed', () => { back = true; const x2 = S.exData(exId); if (!x2.photos.includes(pid)) x2.photos.splice(Math.max(0, at), 0, pid); S.save(); if (setupCtx === exId) ACT.sxSetup({ dataset: { id: exId } }); else rerender(); });
      setTimeout(() => { if (!back && !S.exData(exId).photos.includes(pid)) S.deletePhoto(pid); }, 9000); if (setupCtx === el.dataset.id) ACT.sxSetup({ dataset: { id: el.dataset.id } }); else rerender(); },
    video(el) {
      const ex = S.getEx(el.dataset.id), xd = S.exData(el.dataset.id);
      // your own link first, then the video picked for this exercise, then a YouTube search
      const url = xd.video && /^https?:\/\//.test(xd.video) ? xd.video
        : ex.video ? 'https://www.youtube.com/watch?v=' + ex.video
        : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.name + ' proper form');
      if (S.isAndroid) window.Android.openUrl(url); else window.open(url, '_blank');
    },
    addToDay(el) {
      const id = el.dataset.id;
      if (!D.days.length) { toast('Create a day first'); return; }
      openSheet(`<h2>Add to which day?</h2>${D.days.map(d => { const has = d.items.some(i => i.ex === id); return `<button class="btn block mb8 ${has ? 'ghost' : ''}" data-act="addToDayYes" data-id="${id}" data-day="${d.id}" ${has ? 'disabled' : ''}>${esc(d.name)}${has ? ' — already in' : ''}</button>`; }).join('')}`);
    },
    addToDayYes(el) { const d = S.getDay(el.dataset.day); if (d) { d.items.push({ ex: el.dataset.id, sets: 3, reps: '' }); S.save(); } closeSheet(); toast('Added to ' + d.name); },
    // 1.39 (64): tap a muscle once for one it mainly works, twice for one it only helps (helpers count half on Muscles), again to clear
    cxMus(el) {
      const st = el.classList.contains('on') ? 'help' : el.classList.contains('on2') ? '' : 'main';
      el.classList.toggle('on', st === 'main'); el.classList.toggle('on2', st === 'help'); el.setAttribute('aria-pressed', String(!!st));
      const t = el.querySelector('.cx-h'); if (t) t.remove();
      if (st === 'help') el.insertAdjacentHTML('beforeend', '<span class="cx-h"> · helps</span>');
      el.setAttribute('aria-label', el.dataset.v + (st === 'main' ? ', main' : st === 'help' ? ' · helps' : ''));
    },
    customEx() {
      openSheet(`<h2>Custom exercise</h2>
        ${fl({ id: 'cxName', label: 'Name', ph: 'e.g. Landmine press' })}
        ${fl({ id: 'cxGroup', label: 'Body part', kind: 'select', options: S.GROUPS.map(g => `<option>${g}</option>`).join('') })}
        <div class="field"><label class="lbl">Muscles it works <span class="xs dim">(tap once: main · twice: helps)</span></label><div class="chips cx-mus" id="cxMusP">${CX_MUS.map(m => `<button class="chip" data-act="cxMus" data-v="${esc(m)}" aria-pressed="false">${esc(m)}</button>`).join('')}</div>
          <div class="xs dim mt4">Main ones count in full on Muscles, ones it helps count half.</div></div>
        ${fl({ id: 'cxMus', label: 'More main muscles', ph: 'Separate them with commas' })}
        ${fl({ id: 'cxEquip', label: 'Equipment', kind: 'select', options: S.EQUIP.map(g => `<option>${g}</option>`).join('') })}
        ${fl({ id: 'cxTrack', label: 'How to log it', kind: 'select', options: '<option value="weight">weight × reps</option><option value="bw">bodyweight (reps, optional added weight)</option><option value="time">time (minutes)</option>' })}
        <div class="row"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="customExSave">Add</button></div>`, () => $('#cxName').focus());
    },
    customExSave() {
      const name = $('#cxName').value.trim(); if (!name) { fieldErr('cxName', 'Give it a name.'); return; }
      const picked = $$('#cxMusP .chip.on').map(b => b.dataset.v), mus = [...new Set(picked.concat($('#cxMus').value.split(',').map(s => s.trim()).filter(Boolean)))];
      const helps = $$('#cxMusP .chip.on2').map(b => b.dataset.v).filter(m => !mus.includes(m));
      D.customEx.push({ id: 'c-' + S.uid(), name, group: $('#cxGroup').value, primary: mus.length ? mus : [$('#cxGroup').value], secondary: helps, equip: $('#cxEquip').value, tip: '', mine: true, track: $('#cxTrack').value, alt: [], img: [], steps: [] });
      S.save(); closeSheet(); rerender(); toast('Added to library');
    },
    deleteCustom(el) { const id = el.dataset.id; D.customEx = D.customEx.filter(e => e.id !== id); D.days.forEach(d => d.items = d.items.filter(i => i.ex !== id)); S.save(); back(); toast('Deleted'); },
    // session (live or being edited)
    toggleSx(el) {
      const s = curSession(); const it = s && s.items[+el.dataset.i]; if (!it) return; it.open = !isOpen(it, inEdit());
      // 1.35.2: opening an exercise that hasn't started starts it (no separate ▶ Start needed); a paused workout stays paused
      if (it.open && !inEdit() && s === D.active && !it.run && !it.fin && !it.skipped && !s.pauseAt && window.__calm !== false && !cdo(S.getEx(it.ex))) { pauseRunning(s, it); it.run = Date.now(); S.saveRun(); rerender(); return; }
      S.save(); refreshSx(+el.dataset.i);
    },
    setDone(el) {
      const cs = curSession(); const it = cs && cs.items[+el.dataset.si]; const s = it && it.sets[+el.dataset.ri]; if (!s) return;
      const best = () => { const x = D.ex[it.ex]; return x ? x.max + ' ' + x.maxDate + ' ' + x.orm : ''; }, was = best();
      if (!inEdit() && cs.pauseAt) resumeWorkout();
      if (window.Cardio178 && !inEdit()) window.Cardio178.ticking(it, s);
      s.done = !s.done;
      let whole = false;                                 // 1.35.2: the exercise's finished state changed: redraw the whole screen
      if (!inEdit()) {
        const calm = window.__calm !== false;          // tests keep the old ways (Start and Done by hand) with __calm = false
        if (calm && s.done && !it.run && !it.fin && cs === D.active) { pauseRunning(cs, it); it.run = Date.now(); whole = true; }      // 1.35.2: a tick starts it
        if (s.done) {   // time for this set = exercise time since the previous tick (or since Start for the first one)
          const at = exMs(it), prev = it.sets.reduce((m, x) => (x !== s && x.done && x.at != null) ? Math.max(m, x.at) : m, 0);
          s.t = Date.now(); s.at = at; s.ms = at - prev > 0 ? at - prev : null;
        } else { delete s.t; delete s.at; delete s.ms; delete s.eff; }
        // 1.42 (67): a set ticked at a weight you changed takes along the sets after it that are still at its old weight (straight
        // sets); sets you changed yourself (a pyramid, a back-off) are left as they are
        if (calm && s.done && !s.kind && cs === D.active && s.wb != null && num(s.wb) > 0 && num(s.w) > 0 && num(s.w) !== num(s.wb)) {
          const rest = it.sets.filter((x, k) => k > +el.dataset.ri && !x.done && !x.kind);
          if (rest.length && rest.every(x => x.wb == null && num(x.w) === num(s.wb))) { for (const x of rest) x.w = s.w; whole = true; }
        }
        // 1.47.1 (7): the next set with nothing in it yet starts at the weight (and reps) just done, and can still be changed. On a
        // first workout sets 2 and 3 stayed empty, and the "… for the other sets" button under them was easy to miss
        if (calm && s.done && cs === D.active) {
          const nx = it.sets[+el.dataset.ri + 1], has = v => v != null && v !== '';
          if (nx && !nx.done && setKind(nx) === setKind(s) && !has(nx.w) && has(s.w)) { nx.w = s.w; if (!has(nx.r) && has(s.r)) nx.r = s.r; }
        }
        const said = window.SetX ? window.SetX.ticked(cs, it, s, +el.dataset.si, +el.dataset.ri) : '';
        if (window.Max179 && cs === D.active) window.Max179.ticked(cs, it);          // 1.79: heavier than the one-rep max: that is the new one
        const r = liveTop(cs, it.ex);                   // v1.13: one message, the record alert's words with Top set's Undo
        // 1.35.2: only when a best from before this workout is beaten, and once per new best (not again after an untick)
        const told = cs.tbSaid || (cs.tbSaid = {});
        if (s.done && r && r.top > r.was && (!calm || (r.base > 0 && r.top > (told[it.ex] || 0)))) { told[it.ex] = r.top; topSay(cs, it, s, r, +el.dataset.si, +el.dataset.ri, said); }
        // 1.35.2: the last set ticked finishes the exercise (its time stops; ↩ Go back opens it again); an untick undoes that
        const all = it.sets.length > 0 && it.sets.every(x => x.done);
        if (calm && all && !it.fin && cs === D.active) { if (it.run) { it.ms = (it.ms || 0) + (Date.now() - it.run); it.run = null; } it.fin = true; it.finAt = Date.now(); it.open = true; whole = true; }
        else if (calm && !all && it.fin && !s.done) { it.fin = false; delete it.finAt; whole = true; }
      }
      if (cs === D.active && best() === was) S.saveRun(); else S.save(true);          // 1.78: a tick writes the workout alone at once; a new best is part of the log
      if (whole) rerender(); else refreshSx(+el.dataset.si);
    },
    sxStart(el) {
      const s = D.active; const it = s && s.items[+el.dataset.i]; if (!it || inEdit()) return;
      if (s.pauseAt) { delete s.pauseEx; resumeWorkout(); }
      pauseRunning(s, it);
      if (!it.run) it.run = Date.now();
      it.fin = false; delete it.finAt; it.open = true;
      if (s.upNext && it.nk === s.upNext) delete s.upNext;          // 1.49: the picked exercise has begun
      S.saveRun(); rerender();
    },
    // 1.49: Pick next: which exercise comes after this one (a machine is busy), without moving anything in the list
    pickNext(el) {
      const a = D.active; if (!a || inEdit()) return;
      const i = +el.dataset.i, list = leftAfter(a, i); if (!list.length) return;
      const j = nextIdx(a, i);
      nxPick = { i, sel: list.some(x => a.items.indexOf(x) === j) ? j : a.items.indexOf(list[0]) };
      openSheet(pickHtml(a));
    },
    pickNextSel(el) {
      const a = D.active; if (!a || !nxPick) return;
      nxPick.sel = +el.dataset.k;
      $$('.pk').forEach(b => { const on = +b.dataset.k === nxPick.sel; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      const g = $('[data-act="pickNextGo"]'), ex = a.items[nxPick.sel] && S.getEx(a.items[nxPick.sel].ex); if (g && ex) g.textContent = `Do ${ex.name} next`;
    },
    pickNextGo() {
      const a = D.active, it = a && nxPick ? a.items[nxPick.sel] : null; nxPick = null;
      if (!it || !S.getEx(it.ex)) { closeSheet(); return; }
      if (!it.nk) it.nk = Math.random().toString(36).slice(2, 9);
      a.upNext = it.nk; S.saveRun(); closeSheet(); rerender();
      toast(`${S.getEx(it.ex).name} is next`);
    },
    // 1.49: Previous: a tap puts last time's numbers in this set (only while it is not ticked)
    setPrev(el) {
      const cs = curSession(); const i = +el.dataset.si, ri = +el.dataset.ri, it = cs && cs.items[i]; const s = it && it.sets[ri];
      if (!s || s.done || inEdit()) return;
      const ex = S.getEx(it.ex), ps = ex && prevSets(ex), p = ps && ps[ri]; if (!p) return;
      if (s.wb === undefined && cs === D.active) s.wb = s.w == null ? '' : s.w;          // 1.42: for the rest following
      s.w = p.w == null ? '' : p.w; if (twoCols(ex.track)) s.r = p.r == null ? '' : p.r;
      lastTyped = { s: cs, i, ri }; S.save(); refreshSx(i);
    },
    sxDone(el) {   // no confirmation: Go back undoes it
      const s = D.active; const it = s && s.items[+el.dataset.i]; if (!it || inEdit()) return;
      if (it.run) { it.ms = (it.ms || 0) + (Date.now() - it.run); it.run = null; }
      it.fin = true; it.finAt = Date.now(); it.open = false;
      S.saveRun(); rerender();
    },
    goBack() {
      const s = D.active; if (!s) return;
      const fins = s.items.map((it, i) => ({ it, i })).filter(x => x.it.fin && S.getEx(x.it.ex)).sort((a, b) => (b.it.finAt || 0) - (a.it.finAt || 0));
      if (!fins.length) { toast('Nothing is marked done yet'); return; }
      if (fins.length === 1) { ACT.goBackTo({ dataset: { i: String(fins[0].i) } }); return; }
      openSheet(`<h2>Go back to which exercise?</h2><div class="card" style="background:var(--bg3)">` +
        fins.map(({ it, i }) => { const ex = S.getEx(it.ex); return `<div class="list-item" data-act="goBackTo" data-i="${i}">${thumb(ex)}<div class="grow"><div class="ellipsis small" style="font-weight:600">${i + 1}. ${esc(ex.name)}</div><div class="xs muted">done${it.ms ? ' · ' + fmtShort(it.ms) : ''}</div></div><span class="chev">›</span></div>`; }).join('') +
        `</div><button class="btn block" data-act="closeSheet">Cancel</button>`);
    },
    goBackTo(el) {
      const s = D.active; const i = +el.dataset.i; const it = s && s.items[i]; if (!it || !it.fin) return;
      const ex = S.getEx(it.ex), cur = s.items.find(x => x.run), curEx = cur && S.getEx(cur.ex);
      if (window.Motion && window.Motion.undoToast && window.__back180 !== false) {          // 1.80: it asked first, for something a tap takes back
        const was = { finAt: it.finAt, ms: it.ms }, cms = cur ? { run: cur.run, ms: cur.ms } : null; ACT.goBackYes(el);
        window.Motion.undoToast(`${ex ? ex.name : 'The exercise'} is open again${curEx ? `. ${curEx.name} is paused` : ''}`, () => { if (D.active !== s || !s.items.includes(it) || it.fin) return; delete it.run; it.ms = was.ms; it.fin = true; it.finAt = was.finAt; it.open = false; if (cur && s.items.includes(cur) && !cur.fin && !s.items.some(x => x.run)) { cur.ms = cms.ms; cur.run = cms.run; cur.open = true; } S.save(true); rerender(); }); return;
      }
      openSheet(`<h2>Go back to ${esc(ex ? ex.name : 'this exercise')}?</h2><p class="muted">It opens again and its timer carries on${it.ms ? ' from ' + fmtShort(it.ms) : ''}.${curEx ? ` ${esc(curEx.name)} is paused and keeps its time.` : ''}</p>
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="goBackYes" data-i="${i}">Go back</button></div>`);
    },
    goBackYes(el) {
      const s = D.active; const i = +el.dataset.i; const it = s && s.items[i]; if (!it) return;
      pauseRunning(s, it);
      it.fin = false; delete it.finAt; if (!it.run) it.run = Date.now(); it.open = true;
      S.save(true); closeSheet(); rerender();
      const node = $(`.sx[data-i="${i}"]`); if (node) node.scrollIntoView({ block: 'center' });
    },
    // v1.13: + Set asks which kind (on unless switched off in Settings › More features › During a workout); the first time
    // it also says where to switch it off
    setsAll(el) {
      const cs = curSession(), i = +el.dataset.i, it = cs && cs.items[i], src = it && it.sets[+el.dataset.ri]; if (!src) return;
      const was = it.sets.map(x => [x.w, x.r]); let n = 0;
      it.sets.forEach((x, r) => { if (x === src || x.done || setKind(x) !== setKind(src)) return; if (src.w != null && src.w !== '') x.w = src.w; if (src.r != null && src.r !== '') x.r = src.r; n++; });
      S.save(); refreshSx(i);
      if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(`Copied to ${n} set${n === 1 ? '' : 's'}`, () => { it.sets.forEach((x, r) => { if (was[r]) { x.w = was[r][0]; x.r = was[r][1]; } }); S.save(); refreshSx(i); });
    },
    addSet(el) {
      const s = curSession(); const it = s && s.items[+el.dataset.i]; if (!it) return;
      if (D.settings.setAsk === false) { ACT.addSetKind({ dataset: { i: el.dataset.i, k: '' } }); return; }
      const first = !S.meta.setAskSeen; if (first) { S.meta.setAskSeen = 1; S.saveMeta(); }
      const b = (k, t, sub) => `<button class="btn block mb8" data-act="addSetKind" data-i="${el.dataset.i}" data-k="${k}"><div>${t}</div><div class="xs muted" style="font-weight:500">${sub}</div></button>`;
      openSheet(`<h2>Add a set</h2>${b('', 'Normal set', 'the same weight and reps as the last one')}${b('w', 'Warm-up', 'logged, but not counted for records or for the muscle')}${b('d', 'Drop set', 'the same reps; type the lighter weight')}
        ${first ? `<p class="xs dim mt8">You can switch this question off in Settings › More features › During a workout. New sets are then normal sets straight away.</p>` : ''}
        <button class="btn ghost block mt8" data-act="closeSheet">Cancel</button>`);
    },
    addSetKind(el) {
      const s = curSession(); const i = +el.dataset.i, it = s && s.items[i]; if (!it) return;
      const last = it.sets[it.sets.length - 1], k = el.dataset.k || '', set = { w: k === 'd' || !last ? '' : last.w, r: last ? last.r : '', done: false };
      if (k === 'w' || k === 'd') set.kind = k;
      it.sets.push(set);
      // 1.51: a set added to an exercise already marked done un-ticks the exercise (there is a set left to do); it opens again, not timed until a set is ticked
      const undone = !!it.fin && s === D.active && !inEdit(); if (undone) { it.fin = false; delete it.finAt; it.open = true; }
      S.save(); closeSheet(); if (undone) rerender(); else refreshSx(i);
      { const rows = $$(`.sx[data-i="${i}"] .set-row`); if (window.Glow && rows.length) window.Glow(rows[rows.length - 1]); }          // 1.33 (33): the new set glows once
      if (k === 'd') { const inp = $(`.sx[data-i="${i}"] input[data-f="w"][data-ri="${it.sets.length - 1}"]`); if (inp) inp.focus(); }      // straight to the lighter weight
    },
    removeSet(el) {
      const s = curSession(), i = +el.dataset.i, it = s && s.items[i]; if (!it || it.sets.length <= 1) return;
      const x = it.sets.pop(); S.save(); refreshSx(i);
      if (x && (x.done || (x.w != null && x.w !== '') || (x.r != null && x.r !== ''))) undo(`Set ${it.sets.length + 1} removed`, () => { if (curSession() !== s) return; it.sets.push(x); S.save(); refreshSx(i); });
    },
    // 1.62 (11): swipe a set: delete this one (any set but the only one), with a way back
    setDelAt(el) {
      const s = curSession(), i = +el.dataset.si, r = +el.dataset.ri, it = s && s.items[i]; if (!it || it.sets.length <= 1 || !it.sets[r]) return;
      const x = it.sets.splice(r, 1)[0]; S.save(); refreshSx(i);
      undo(`Set ${r + 1} removed`, () => { if (curSession() !== s) return; it.sets.splice(Math.min(r, it.sets.length), 0, x); S.save(); refreshSx(i); });
    },
    unskipEx(el) { const s = curSession(); const it = s && s.items[+el.dataset.i]; if (!it) return; it.skipped = false; S.save(); refreshSx(+el.dataset.i); },
    sxMenu(el) {
      const s = curSession(); const i = +el.dataset.i; const it = s && s.items[i]; if (!it) return;
      const ex = S.getEx(it.ex);
      openSheet(`<h2>${esc(ex ? ex.name : 'Exercise')}</h2><div class="menu">
        ${ex ? `<button class="btn block" data-act="sxInfo" data-id="${ex.id}">ⓘ&nbsp; Setup, photos & info</button>` : ''}
        <button class="btn block" data-act="sxMove" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>▲&nbsp; Move up</button>
        <button class="btn block" data-act="sxMove" data-i="${i}" data-dir="1" ${i === s.items.length - 1 ? 'disabled' : ''}>▼&nbsp; Move down</button>
        <button class="btn block" data-act="sxSwap" data-i="${i}">⇄&nbsp; Swap for another exercise</button>
        <button class="btn danger block" data-act="sxRemove"${TOKA} data-i="${i}">✕&nbsp; Remove from this workout</button></div>`);
    },
    sxInfo(el) { closeSheet(); go('exercise', { id: el.dataset.id }); },
    sxMove(el) {
      const s = curSession(); const i = +el.dataset.i, j = i + (+el.dataset.dir); if (!s || j < 0 || j >= s.items.length) return;
      [s.items[i], s.items[j]] = [s.items[j], s.items[i]]; S.save(true); closeSheet(); rerender();
    },
    sxRemove(el) { ACT.sxRemoveYes(el); },
    sxRemoveYes(el) {
      const s = curSession(), i = +el.dataset.i, it = s && s.items[i]; if (!it) return; const ex = S.getEx(it.ex), n = it.sets.filter(x => x.done).length;
      s.items.splice(i, 1); S.save(true); closeSheet(); rerender();
      undo(`${ex ? ex.name : 'Exercise'} removed${n ? ` with its ${n} ticked set${n === 1 ? '' : 's'}` : ''}`, () => { if (curSession() !== s || s.items.includes(it)) return; s.items.splice(Math.min(i, s.items.length), 0, it); S.save(true); rerender(); });
    },
    sxSwap(el) {
      const s = curSession(); const i = +el.dataset.i; const it = s && s.items[i]; if (!it) return;
      const n = it.sets.filter(x => x.done).length; const ex = S.getEx(it.ex);
      if (n && !el.dataset.sure) {
        openSheet(`<h2>Swap ${esc(ex ? ex.name : 'this exercise')}?</h2><p class="muted">The ${n} set${n > 1 ? 's' : ''} you ticked for it will be removed. To keep them, add the other exercise instead.</p>
          <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="sxSwap" data-i="${i}" data-sure="1">Choose replacement</button></div>`);
        return;
      }
      closeSheet();
      pick = { mode: 'swap', idx: i, label: ex ? ex.name : '', ids: new Set(), have: new Set(s.items.map(x => x.ex)), saved: lib };
      lib = { q: '', group: ex && S.GROUPS.includes(ex.group) ? ex.group : 'All', equip: 'All' };
      go('picker');
    },
    sxAdd() {
      const s = curSession(); if (!s) return;
      const day = s.dayId ? S.getDay(s.dayId) : null;
      const have = new Set(s.items.map(x => x.ex));
      const more = day ? day.items.map(it => S.getEx(it.ex)).filter(ex => ex && !have.has(ex.id)) : [];
      if (!more.length) { ACT.pickForSession(); return; }
      openSheet(`<h2>Add exercise</h2><p class="xs dim mb8">Still in ${esc(day.name)}:</p><div class="card" style="background:var(--bg3)">` +
        more.map(ex => `<div class="list-item" data-act="sxAddOne" data-id="${ex.id}">${thumb(ex)}<div class="grow"><div class="ellipsis small" style="font-weight:600">${esc(ex.name)}</div><div class="xs muted ellipsis">${esc(ex.primary.join(', '))}</div></div><span class="accent" style="font-size:24px;font-weight:700">+</span></div>`).join('') +
        `</div><button class="btn block" data-act="pickForSession">Browse the full library</button>`);
    },
    sxAddOne(el) {
      const s = curSession(); if (!s || s.items.some(i => i.ex === el.dataset.id)) return;
      const day = s.dayId ? S.getDay(s.dayId) : null;
      s.items.push(buildItem(el.dataset.id, day ? day.items.find(it => it.ex === el.dataset.id) : null));
      S.save(true); closeSheet(); rerender(); toast('Added');
    },
    finish() { finishSession(); },
    saveSession() { saveSession(); },
    pauseToggle() { const a = D.active; if (!a || inEdit()) return; if (a.pauseAt) { resumeWorkout(); toast('Carrying on'); } else { pauseWorkout(); toast('Paused'); } S.saveRun(); rerender(); },
    discard() {
      openSheet(`<h2>Discard this workout?</h2><p class="muted">Nothing from it will be saved.</p><div class="row mt16"><button class="btn grow" data-act="closeSheet">Keep it</button><button class="btn danger grow" data-act="discardYes"${TOKA}>Discard</button></div>`);
    },
    discardYes() { restoreTops(D.active); if (window.Max179) window.Max179.back(D.active); D.active = null; S.save(true); awake(false); closeSheet(); setRoot('days'); toast('Workout discarded'); },
    openSession(el) { closeSheet(); go('sessionDetail', { id: el.dataset.id }); },
    openRecords() { go('records'); },
    histMode(el) { hist.mode = el.dataset.m; rerender(); },
    histMonth(el) { const d = new Date(hist.y, hist.m + (+el.dataset.d), 1); hist.y = d.getFullYear(); hist.m = d.getMonth(); rerender(); },
    histClear() { hist.q = ''; const q = $('#histq'); if (q) { q.value = ''; q.focus(); } histRefresh(); },
    calDay(el) {
      const day = +el.dataset.d, list = D.sessions.filter(s => { const d = new Date(s.start); return d.getFullYear() === hist.y && d.getMonth() === hist.m && d.getDate() === day; });
      const SP = window.Sports, acts = SP ? SP.histList().filter(x => { const d = new Date(x.t); return d.getFullYear() === hist.y && d.getMonth() === hist.m && d.getDate() === day; }) : [];
      if (list.length === 1 && !acts.length) go('sessionDetail', { id: list[0].id });
      else if (acts.length === 1 && !list.length) ACT.mvOpen({ dataset: { id: acts[0].id } });
      else if (list.length || acts.length) openSheet(`<h2>${day} ${MONTHS_LONG[hist.m]}</h2><div class="card" style="background:var(--bg3)">${list.map(s => ({ t: s.start, h: histItemHtml(s) })).concat(acts.map(x => ({ t: x.t, h: SP.histItemHtml(x) }))).sort((a, b) => a.t - b.t).map(x => x.h).join('')}</div><button class="btn block" data-act="closeSheet">Close</button>`);
    },
    goalEdit() {
      const g0 = weekGoal(), n0 = doneIn(weekStartOf(Date.now()), Infinity);
      openSheet(`<h2>Weekly goal</h2>${g0 ? `<p class="mb8" id="goalNow"><b>${n0} of ${g0}</b> done this week${n0 >= g0 ? ' · goal reached 🎉' : firstWeekShort(Date.now(), g0 - n0) ? ' · this is your first week, so the goal starts counting next week' : ` · ${g0 - n0} more to go, ${daysLeftText(Date.now())}`}. <span class="muted">${window.Sports && window.Sports.showMode() === 'goal' ? `Gym workouts count, and so do activities of ${window.Sports.GOAL_MIN} minutes or more.` : 'Gym workouts count.'} The week starts on Monday.</span></p>` : ''}<p class="muted mb12">How many workouts do you want each week?</p>
        <div class="stp"><div class="k">Workouts</div><button class="stp-b" data-act="goalStep" data-d="-1" aria-label="Fewer">−</button><input class="input num" id="goalIn" type="number" value="${weekGoal() || 3}" readonly><button class="stp-b" data-act="goalStep" data-d="1" aria-label="More">+</button></div>
        <button class="btn primary block mt16" data-act="goalDone">Done</button><button class="btn ghost block mt8" data-act="goalOff">Don't show a weekly goal</button>`, null, () => rerender());
    },
    goalStep(el) { const v = Math.min(7, Math.max(1, (weekGoal() || 3) + (+el.dataset.d))); D.settings.weekGoal = v; S.save(); const i = $('#goalIn'); if (i) i.value = v; },
    // 1.47.1 (2): Done keeps the number shown when no goal had been chosen yet (the tile said "Set a goal")
    goalDone() { if (D.settings.weekGoal == null) { D.settings.weekGoal = Math.min(7, Math.max(1, +(($('#goalIn') || {}).value) || 3)); S.save(); } closeSheet(); },
    goalOff() { D.settings.weekGoal = 0; S.save(); closeSheet(); toast('Weekly goal hidden. Turn it back on in Settings.'); },
    favToggle(el) { const xd = S.exData(el.dataset.id); if (xd.fav) delete xd.fav; else xd.fav = true; S.save(); rerender(); toast(xd.fav ? 'Added to favourites' : 'Removed from favourites'); },
    hideToggle(el) { const xd = S.exData(el.dataset.id); if (xd.hide) delete xd.hide; else xd.hide = true; S.save(); rerender(); toast(xd.hide ? 'Hidden. It is under "Hidden" in the library.' : 'Back in the library'); },
    chartMetric(el) { chartMetric = el.dataset.m; rerender(); },
    // 1.49: the exercise page's tabs (the tab bar stays in sight), Start now, and pausing the 3D animation
    exTab(el) {
      const top = stack[stack.length - 1]; if (top.name !== 'exercise') return;
      top.params = Object.assign({}, top.params, { tab: el.dataset.t }); rerender();
      const bar = $('.ex-tabs'); if (bar) { const y = bar.getBoundingClientRect().top; if (y < 0) window.scrollBy(0, y - 8); }
    },
    exStartNow(el) {
      const ex = S.getEx(el.dataset.id); if (!ex) return;
      const a = D.active;
      if (a) {
        if (!a.items.some(it => it.ex === ex.id)) { a.items.push(buildItem(ex.id, null)); S.save(true); }
        rootName = 'days'; stack = [{ name: 'days', params: {} }]; go('session');
        const i = a.items.findIndex(it => it.ex === ex.id); setTimeout(() => { const n = $(`.sx[data-i="${i}"]`); if (n) n.scrollIntoView({ block: 'center' }); }, 60);
        toast(`${ex.name} is in this workout`); return;
      }
      startSession({ id: '', name: cdo(ex) ? ex.name.replace(/ — .*$/, '') : ex.name, items: [] }, [ex.id], true);
      if (cdo(ex) && D.active && D.active.items[0]) ACT.cdTrack({ dataset: { i: '0' } });          // 1.78: the clock runs at once
    },
    exAnimPause() { const v = exViewer && exViewer.v; if (!v) return; if (v.paused || v.over) v.play(); else v.pause(); exAnimPP(v.paused, v.over); },
    // 1.49: Muscles · All exercises · Favourites, and a muscle of the menu
    libView(el) {
      const v = el.dataset.v; lib.mus = '';
      if (v === 'mus') lib.view = 'mus';
      else { lib.view = 'all'; if (v === 'fav') lib.group = 'Fav'; else if (lib.group === 'Fav') lib.group = 'All'; }
      libRefresh(); window.scrollTo(0, 0);
    },
    libMus(el) { lib.view = 'mus'; lib.mus = el.dataset.m || ''; libRefresh(); window.scrollTo(0, 0); },
    wStep(el) {
      const cs = curSession(); const it = cs && cs.items[+el.dataset.si]; const s = it && it.sets[+el.dataset.ri]; if (!s) return;
      const ex0 = S.getEx(it.ex), hold = isHold(ex0), sec = hold ? Math.max(0, secOf(s.w) + (+el.dataset.d) * 5) : 0;          // 1.77: a hold moves by 5 seconds
      const v = hold ? minOfSec(sec) : Math.max(0, Math.round((num(s.w) + (+el.dataset.d) * wStepSize(ex0)) * 100) / 100);
      if (s.wb === undefined && cs === D.active && !inEdit()) s.wb = s.w == null ? '' : s.w;          // 1.42: for the rest following
      s.w = v ? (hold ? String(v) : fmtW(v)) : ''; S.save();
      const inp = $(`input[data-si="${el.dataset.si}"][data-ri="${el.dataset.ri}"][data-f="w"]`); if (inp) inp.value = hold ? (sec || '') : s.w;
    },
    tgtUse(el) {
      const a = D.active; const it = a && a.items[+el.dataset.i]; if (!it || !it.tgt || inEdit()) return;
      it.sets.forEach(x => { if (!x.done && !setKind(x)) { x.w = fmtW(it.tgt.w); x.r = fmtW(it.tgt.r); } });          // 1.36 (6): working sets only
      S.saveRun(); refreshSx(+el.dataset.i); toast('Filled in for the sets you have left');
    },
    editSession(el) { go('sessionEdit', { id: el.dataset.id }); },
    deleteSession(el) { ACT.deleteSessionYes(el); },
    // 1.62 (11): swipe a row in History: it goes where it is (the list stays), with a way back
    sessionDelQuick(el) {
      const x = D.sessions.find(s => s.id === el.dataset.id); if (!x) return;
      D.sessions = D.sessions.filter(s => s.id !== x.id); if (window.__recday177 !== false) prsAfter(x.start, exIdsOf(x)); S.save(true); rerender();
      undo(`${x.dayName || 'Workout'} of ${fmtDate(x.start)} deleted`, () => { if (D.sessions.some(s => s.id === x.id)) return; D.sessions.push(x); D.sessions.sort(window.__recday177 === false ? (a, b) => a.start - b.start : (a, b) => b.start - a.start); if (window.__recday177 !== false) prsAfter(x.start, exIdsOf(x)); S.save(true); rerender(); });
    },
    deleteSessionYes(el) {
      const x = D.sessions.find(s => s.id === el.dataset.id); if (!x) return;
      D.sessions = D.sessions.filter(s => s.id !== x.id); if (window.__recday177 !== false) prsAfter(x.start, exIdsOf(x)); S.save(true); closeSheet(); setRoot('history');
      undo(`${x.dayName || 'Workout'} of ${fmtDate(x.start)} deleted`, () => { if (D.sessions.some(s => s.id === x.id)) return; D.sessions.push(x); D.sessions.sort(window.__recday177 === false ? (a, b) => a.start - b.start : (a, b) => b.start - a.start); if (window.__recday177 !== false) prsAfter(x.start, exIdsOf(x)); S.save(true); rerender(); });
    },
    // 1.33 (49): feedback by email, with the app's version and the phone's model filled in (nothing else about you)
    // 1.35.2: the privacy policy, from About, the sign-in screen, the welcome screen, club rules and the AI question
    privacyOpen() { const url = window.GYMDAY_PRIVACY || 'https://nomercyninja0.github.io/GymDay/privacy.html'; if (S.isAndroid && window.Android && window.Android.openUrl) window.Android.openUrl(url); else window.open(url, '_blank'); },
    feedback() {
      const GD_MAIL = window.App.mailAddr, app = window.GYMDAY_APP || {}, ua = navigator.userAgent || '';
      const am = /Android ([\d.]+); ([^;)]+?)(?: Build\/|\))/.exec(ua), im = /(iPhone|iPad)[^;]*; CPU (?:iPhone )?OS ([\d_]+)/.exec(ua);
      const phone = am ? `${am[2].trim()}, Android ${am[1]}` : im ? `${im[1]}, iOS ${im[2].replace(/_/g, '.')}` : (S.isAndroid ? 'Android' : 'a browser');
      const body = `\n\n\n---\nGymDay ${app.name || ''} (${app.code || ''})\nPhone: ${phone}\nText size: ${(document.documentElement.style.getPropertyValue('--fs') || '1').trim()} · Theme: ${document.documentElement.dataset.theme || 'dark'}`;
      const url = `mailto:${GD_MAIL}?subject=${encodeURIComponent('GymDay feedback (' + (app.name || '') + ')')}&body=${encodeURIComponent(body)}`;
      if (S.isAndroid && window.Android && window.Android.openUrl) { window.Android.openUrl(url); return; }
      openSheet(`<h2>Send feedback</h2><p class="small">Write to <b>${GD_MAIL}</b> and say which version you have: GymDay ${esc(app.name || '')} (${esc(String(app.code || ''))}).</p><a class="btn primary block mt16" href="${esc(url)}">Open my email app</a><button class="btn block mt8" data-act="closeSheet">Close</button>`);          // a browser: the address, and a link it may open
    },
    // settings
    async export() {
      // signed in, the full photos are in the account: fetch them so the backup file is complete
      if (window.Cloud && window.Cloud.signedIn()) { toast('Getting your photos for the backup…'); try { await window.Cloud.fetchAllPhotos(false); } catch (e) { toast("Couldn't fetch every photo; the backup has the small copies"); } }
      const json = S.exportJSON();
      if (S.isAndroid) window.Android.exportBackup(json);
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'gymday-backup.json'; a.click(); }
    },
    import() {
      if (S.isAndroid) window.Android.importBackup();
      else { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => window.onBackupImported(r.result); r.readAsText(f); }; i.click(); }
    },
    reset() {
      openSheet(`<h2>Delete everything?</h2><p class="muted">Days, workout history, max weights, notes and photos${window.Cloud && window.Cloud.signedIn() ? ' — on this phone <b>and in your account</b>, so they disappear from your other devices and your clubs too' : ''}. This cannot be undone — export a backup first if you're not sure.</p>
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" data-act="resetYes"${TOKA}>Delete all</button></div>`);
    },
    // signed in: the delete also reaches the account and other devices; signed out: only this phone is emptied
    resetYes() { if (window.Cloud && window.Cloud.signedIn()) S.resetAll(); else S.wipeLocal(); if (window.CloudUI && window.CloudUI.forgetLast) window.CloudUI.forgetLast(); closeSheet(); setRoot('days'); toast('All data deleted'); },          // 1.62: "all of it" takes the remembered sign-in email too
  };
  window.onBackupImported = function (json) {
    try { S.importJSON(json); setRoot('days'); toast('Backup restored'); }
    catch (e) { toast('That file is not a GymDay backup'); }
  };

  // ---------------- photos ----------------
  let pendingPhotoEx = null;
  function fileToJpeg(file, max, q) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', q));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  }
  $('#photoInput').addEventListener('change', async e => {
    const files = Array.from(e.target.files || []); const exId = pendingPhotoEx; pendingPhotoEx = null;
    if (!files.length || !exId) return;
    toast(files.length > 1 ? 'Adding photos…' : 'Adding photo…');
    const xd = S.exData(exId);
    let ok = 0;
    for (const f of files) {
      try {
        const data = await fileToJpeg(f, 1280, 0.82); const pid = 'p' + S.uid();
        if (S.savePhoto(pid, data)) { xd.photos.push(pid); ok++; try { S.savePhoto('t_' + pid, await fileToJpeg(f, 240, 0.7)); } catch (e2) { } }
      } catch (err) { console.warn(err); }
    }
    S.save(true);
    if (setupCtx === exId) ACT.sxSetup({ dataset: { id: exId } }); else rerender();
    toast(ok ? `${ok} photo${ok > 1 ? 's' : ''} saved` : 'Could not read that photo');
  });

  // ---------------- event wiring ----------------
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = ACT[el.dataset.act];
    if (fn) { e.preventDefault(); if (!guardOk(el)) return; fn(el, e); }
  });
  // 1.35.2: on iPhone (WebKit) a tap becomes a click only on an element that is, or sits inside, something with a click listener of
  // its own; the taps are handled on document, which doesn't count, so a tappable card, row or exercise (a div, not a button) did
  // nothing on iPhone. An empty listener on the app's box makes everything inside it tappable there, as on Android.
  $('#app').addEventListener('click', () => { });
  $('#nav').addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (b) setRoot(nw() && b.dataset.nav === 'workouts' && D.settings.wkTab === 'lib' ? 'library' : b.dataset.nav); });          // 1.66: Workouts opens on the half that was open last
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.si != null) { // session set field
      const cs = curSession(); const it = cs && cs.items[+t.dataset.si]; if (!it || !it.sets[+t.dataset.ri]) return;
      const x = it.sets[+t.dataset.ri]; if (t.dataset.f === 'w' && x.wb === undefined && cs === D.active && !inEdit()) x.wb = x.w == null ? '' : x.w;     // 1.42: for the rest following
      x[t.dataset.f] = t.dataset.sec && t.dataset.f === 'w' ? (t.value === '' ? '' : String(minOfSec(t.value))) : t.value; S.save();          // 1.77: a hold's box is in seconds
      if (t.dataset.f === 'w' && cs === D.active && !inEdit() && it.sets[+t.dataset.ri].done) liveTop(cs, it.ex);      // a fixed typo puts Top set right
      return;
    }
    const b = t.dataset.bind;
    if (!b) return;
    if (b === 'planSets' || b === 'planReps' || b === 'planMinutes') planSave();
    else if (b === 'notes') { S.exData(t.dataset.id).notes = t.value; S.save(); }
    else if (b === 'video') { S.exData(t.dataset.id).video = t.value.trim(); S.save(); }
    else if (b === 'sessName') { const s = curSession(); if (s && inEdit()) { s.dayName = t.value.trim() || 'Workout'; S.save(); } }
    else if (b === 'sessDur') applySessTime();
    else if (b === 'sessNote') { const s = curSession(); if (s && inEdit()) { if (t.value.trim()) s.note = t.value; else delete s.note; S.save(); } }
  });
  // ---- 1.55: kg ↔ lb. Every weight is kept in the unit that is set, so switching with weights logged asks: convert them
  // (80 kg becomes 176.4 lb), or keep the numbers (they were typed in the new unit all along). Cancel keeps the old unit.
  // Timed exercises keep their minutes. Converted to lb: 0.1 lb; to kg: 0.01 kg, or 0.1 when that close (so kg → lb → kg
  // comes back the same). Body weight: 0.01. A workout's "New record" lines are left as they were said.
  const LB = 2.20462262;
  const timedEx = id => { const ex = S.getEx(id); return !ex || ex.track === 'time'; };
  function convW(v, toLb) {
    if (v === '' || v == null) return v;
    const x = num(v); if (!(x > 0)) return v;
    let y; if (toLb) y = Math.round(x * LB * 10) / 10;
    else { y = Math.round(x / LB * 100) / 100; const t1 = Math.round(y * 10) / 10; if (Math.abs(y - t1) < 0.025) y = t1; }
    return typeof v === 'string' ? fmtW(y) : y;
  }
  function itemsOf(list, f) {
    for (const it of list || []) {
      if (!it || timedEx(it.ex)) continue;
      for (const x of it.sets || []) { if (!x) continue; if (x.w != null) x.w = f(x.w); if (x.wb != null) x.wb = f(x.wb); if (Array.isArray(x.up0)) x.up0[0] = f(x.up0[0]); }
      if (it.tgt && it.tgt.w != null) it.tgt.w = f(it.tgt.w);
      if (it.up) { if (it.up.to != null) it.up.to = f(it.up.to); if (it.up.from != null) it.up.from = f(it.up.from); }
    }
  }
  // what would be converted: { n: how many weights, ex: an example lift [name, weight], bw: the latest body weight }
  function weightsLogged() {
    let n = 0, ex = null, top = 0;
    const each = list => { for (const it of list || []) { if (!it || timedEx(it.ex)) continue; for (const x of it.sets || []) if (x && num(x.w) > 0) n++; } };
    D.sessions.forEach(s => each(s.items)); if (D.active) each(D.active.items);
    for (const id in D.ex) { const xd = D.ex[id]; if (!xd || timedEx(id)) continue; for (const k of ['max', 'orm']) if (num(xd[k]) > 0) { n++; if (k === 'max' && num(xd.max) > top) { top = num(xd.max); ex = [S.getEx(id).name, top]; } } if (xd.goal && num(xd.goal.w) > 0) n++; }
    const body = (D.body || []).filter(b => b && b.kg > 0).sort((a, b) => a.t - b.t); n += body.length; if (num(D.settings.goalKg) > 0) n++;
    if (window.Own180 && (window.Own180.lifts().length || window.Own180.totals().kg)) n++;
    return { n, ex, bw: body.length ? body[body.length - 1].kg : 0 };
  }
  function convertWeights(toLb) {
    const f = v => convW(v, toLb);
    D.sessions.forEach(s => itemsOf(s.items, f));
    if (D.active) { itemsOf(D.active.items, f); const tb = D.active.tb || {}; for (const id in tb) if (tb[id] && !timedEx(id) && tb[id].max != null) tb[id].max = f(tb[id].max); const mb = D.active.mb || {}; for (const id in mb) if (mb[id] && mb[id].orm != null) mb[id].orm = f(mb[id].orm); }
    for (const id in D.ex) {
      const xd = D.ex[id]; if (!xd || timedEx(id)) continue;
      if (xd.max != null) xd.max = f(xd.max); if (xd.orm != null) xd.orm = f(xd.orm);
      if (xd.goal) { if (xd.goal.w != null) xd.goal.w = f(xd.goal.w); if (xd.goal.from != null) xd.goal.from = f(xd.goal.from); }
      if (xd.plat && xd.plat.w != null) xd.plat.w = f(xd.plat.w);
    }
    for (const b of D.body || []) if (b && b.kg > 0) b.kg = Math.round((toLb ? b.kg * LB : b.kg / LB) * 100) / 100;
    if (num(D.settings.goalKg) > 0) D.settings.goalKg = f(num(D.settings.goalKg));
    if (window.Own180) window.Own180.conv(f);          // 1.80: what was lifted before GymDay
  }
  let unitTo = '';
  function unitAsk(to) {
    to = to === 'lb' ? 'lb' : 'kg'; const from = unit(); if (to === from) return;
    const w = window.__v155 === false ? { n: 0 } : weightsLogged();
    if (!w.n) { D.settings.unit = to; S.save(); return; }
    unitTo = to;
    const c = v => fmtW(convW(v, to === 'lb')) + ' ' + to, eg = [];
    if (w.ex) eg.push(`${esc(w.ex[0])} ${fmtW(w.ex[1])} ${from} becomes ${c(w.ex[1])}`);
    if (w.bw > 0) eg.push(`body weight ${fmtW(Math.round(w.bw * 10) / 10)} ${from} becomes ${fmtW(Math.round((to === 'lb' ? w.bw * LB : w.bw / LB) * 10) / 10)} ${to}`);
    openSheet(`<h2>Weights in ${to}</h2><p class="small muted">The weights you have logged are in ${from}. Change them to ${to} too?</p>
      ${eg.length ? `<p class="small mt8" id="unitEg">${eg.join('<br>')}</p>` : ''}
      <button class="btn primary block mt16" data-act="unitConv">Change them to ${to}</button>
      <button class="btn block mt8" data-act="unitKeep">Keep the numbers as they are</button>
      <p class="xs dim mt4">Only if you typed them in ${to} all along and just had ${from} set.</p>
      <button class="btn ghost block mt8" data-act="unitCancel">Cancel: stay in ${from}</button>`, null, () => { if (unitTo) { unitTo = ''; rerender(); } });
  }
  ACT.unitConv = () => {
    const to = unitTo; if (!to) return; const n = weightsLogged().n;
    convertWeights(to === 'lb'); D.settings.unit = to; unitTo = ''; S.save(true); closeSheet(); rerender();
    toast(`${n.toLocaleString('en-US')} weight${n === 1 ? '' : 's'} changed to ${to}`);
  };
  ACT.unitKeep = () => { const to = unitTo; if (!to) return; D.settings.unit = to; unitTo = ''; S.save(true); closeSheet(); rerender(); toast(`Weights now in ${to}. Your numbers stay as they were`); };
  ACT.unitCancel = () => { unitTo = ''; closeSheet(); rerender(); };
  document.addEventListener('change', e => {
    const t = e.target, b = t.dataset.bind;
    if (!b) return;
    if (b === 'unit') unitAsk(t.value);
    else if (b === 'hu') { if (t.value === 'ft') D.settings.hu = 'ft'; else delete D.settings.hu; S.save(); rerender(); }          // 1.78 (51)
    else if (b === 'reps') { D.settings.reps = t.type === 'radio' ? t.value === 'on' : t.checked; S.save(); }          // 1.37 (13): a choice, not "Off = …"
    else if (b === 'setRows') { D.settings.setRows = t.value === 'b' ? 'b' : 'a'; S.save(); }          // 1.49
    else if (b === 'keepOn') { if (t.value === 'on') D.settings.keepOn = true; else delete D.settings.keepOn; S.save(); }          // 1.78 (39)
    else if (b === 'askSave') { D.settings.askSave = t.type === 'radio' ? t.value === 'ask' : t.checked; S.save(); }
    else if (b === 'weekGoal') { D.settings.weekGoal = +t.value || 0; S.save(); }
    else if (b === 'sessKeep') { const cs = curSession(); if (cs && inEdit()) { cs.keep = t.checked; S.save(); } }
    else if (b === 'sessDate' || b === 'sessTime' || b === 'sessDur') applySessTime();
    else if (b === 'video') { const v = $('[data-act="video"]'); if (v) v.textContent = '▶ ' + (t.value.trim() ? 'Open my saved video' : (S.getEx(t.dataset.id) || {}).video ? 'Watch how to do it' : 'Search on YouTube'); }
  });
  // keep the keyboard from pushing the sticky rest bar around
  document.addEventListener('focusin', e => { if (e.target.matches('input,textarea')) document.body.classList.add('typing'); });
  document.addEventListener('focusout', () => document.body.classList.remove('typing'));

  // ---------------- shared with the account / clubs screens (cloudui.js) ----------------
  // 1.46: what Total lifted counts for this exercise (new ways): both dumbbells of a pair, or the share of the body a push-up, pull-up or dip lifts
  function liftNote(ex) {
    if (window.__calm === false || !repsOn() || !ex || ex.track === 'time') return '';
    if (ex.equip === 'Dumbbell' && ex.track !== 'bw') {
      const pair = S.isPair(ex);
      return `<p class="xs dim" id="liftNote" style="margin:-4px 2px 12px">Total lifted counts <b>${pair ? 'both dumbbells' : 'one dumbbell'}</b>${pair ? ': log the weight of one' : ''}. <button class="kc-lk" data-act="dbPairSet" data-ex="${esc(ex.id)}" data-v="${pair ? 0 : 1}">${pair ? 'I use one' : 'I use a pair'}</button></p>`;
    }
    const sh = ex.track === 'bw' ? S.BW_SHARE[ex.id] : 0;
    if (sh) return `<p class="xs dim" id="liftNote" style="margin:-4px 2px 12px">Total lifted counts <b>${sh === 1 ? 'your body weight' : Math.round(sh * 100) + '% of your body weight'}</b>${sh === 1 ? '' : ' (what this lifts)'} and any weight you add${S.bodyAt(Date.now()) > 0 ? '' : '. Log your body weight to count it'}.</p>`;
    return '';
  }
  ACT.dbPairSet = el => {
    const id = el.dataset.ex, m = D.settings.dbPair && typeof D.settings.dbPair === 'object' ? D.settings.dbPair : (D.settings.dbPair = {});
    m[id] = el.dataset.v === '1' ? 1 : 0; S.save(true); rerender(); toast(m[id] ? 'Total lifted counts both dumbbells' : 'Total lifted counts one dumbbell');
  };
  // 1.62 (25, 28): a wrong box says so right under itself. fieldErr(id, text) marks the box and its .fl frame, writes the words into
  // the <p class="fl-msg" role="alert"> that follows the frame (made when the form has none), ties the two together for a screen
  // reader and puts the cursor in the box. fieldOk(id) takes it all away again; so does the next thing typed or picked in the box.
  const fieldEl = id => (typeof id === 'string' ? document.getElementById(id) : id);
  const fieldBox = el => el.classList.contains('fl-group') ? el : (el.closest('.fl') || el.closest('.field') || el.parentNode);
  const isCtl = el => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);          // a group of chips (.fl-group) is not a control itself
  // the box of a row of boxes (.fl-row > .grow > .fl) keeps its message under the whole row, where there is room to read it
  // where the message goes: side by side boxes (a pair, a grid, a box with a button) get it under the whole row so it has the full width;
  // a box that has the whole width (big text stacks them) gets it right under itself
  const wideAs = (a, b) => a.getBoundingClientRect().width >= b.getBoundingClientRect().width * 0.9;
  const msgHost = box => {
    const g = box.parentNode, r = g && g.parentNode;
    if (g && g.classList.contains('fl-grid')) return wideAs(box, g) ? box : g;
    return g && r && g.classList.contains('grow') && r.classList.contains('fl-row') && !wideAs(g, r) ? r : box;
  };
  function msgOf(el, box, create) {
    const host = msgHost(box), inRow = host !== box;
    let msg = el.id ? document.getElementById(el.id + 'Msg') : null;
    if (!msg && !inRow) { const n = box.nextElementSibling; if (n && n.classList.contains('fl-msg')) msg = n; }
    if (!msg && create) {
      msg = document.createElement('p'); msg.className = 'fl-msg'; msg.setAttribute('role', 'alert'); msg.id = (el.id || 'fld') + 'Msg';
      let at = host; while (inRow && at.nextElementSibling && at.nextElementSibling.classList.contains('fl-msg')) at = at.nextElementSibling;
      host.parentNode.insertBefore(msg, at.nextSibling);
    }
    return msg;
  }
  function fieldErr(id, text, o) {
    const el = fieldEl(id); if (!el) return false;
    const box = fieldBox(el); box.classList.add('err'); if (isCtl(el)) el.setAttribute('aria-invalid', 'true');
    const msg = msgOf(el, box, true);
    if (!msg.id) msg.id = (el.id || 'fld') + 'Msg';
    msg.textContent = text; msg.hidden = false;
    el.setAttribute('aria-describedby', msg.id);
    const dt = el.closest && el.closest('details'); if (dt && !dt.open) dt.open = true;          // a box inside a folded "More" must be seen
    const f = isCtl(el) ? el : (el.querySelector('button, input, select, textarea') || el);
    if (!(o && o.focus === false) && document.activeElement !== f) { try { f.focus(); } catch (e) { /* a box that cannot take the cursor */ } }
    try { if (!(o && o.focus === false)) { if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); if (msg.scrollIntoView) msg.scrollIntoView({ block: 'nearest' }); } } catch (e) { /* old WebView */ }
    return true;
  }
  function fieldErrs(list) { let first = true; (list || []).forEach(([id, text]) => { if (fieldErr(id, text, { focus: first })) first = false; }); return !first; }
  function fieldOk(id) {
    const el = fieldEl(id); if (!el) return;
    const box = fieldBox(el); box.classList.remove('err'); el.removeAttribute('aria-invalid');
    const msg = msgOf(el, box, false);
    if (msg) { if (el.getAttribute('aria-describedby') === msg.id) el.removeAttribute('aria-describedby'); msg.hidden = true; msg.textContent = ''; }
  }
  const fieldTouched = e => { const t = e.target; if (t && t.getAttribute && t.getAttribute('aria-invalid') === 'true') fieldOk(t); };
  document.addEventListener('input', fieldTouched); document.addEventListener('change', fieldTouched);
  /** 1.62 (25): one box with its label inside (.fl). fl({ id, label, kind: 'text' | 'num' | 'select' | 'area' | 'date' | 'time', value, ph (an example, shown
      only while the box has the cursor), bind (data-bind), attrs (more attributes, as html), options (the html of a select's options), suffix (a unit at the
      right), mode ('decimal' or 'numeric' for a number), cls }). The words of an error come under it from fieldErr (made on the spot when the form has none). */
  function fl(o) {
    const id = o.id, kind = o.kind || 'text', common = `class="input${o.inCls ? ' ' + o.inCls : ''}" id="${id}"${o.bind ? ` data-bind="${o.bind}"` : ''}${o.attrs ? ' ' + o.attrs : ''}`;
    const ph = ` placeholder="${o.ph != null ? esc(o.ph) : ' '}"`;
    let ctl;
    if (kind === 'select') ctl = `<select ${common}>${o.options || ''}</select>`;
    else if (kind === 'area') ctl = `<textarea ${common}${ph}>${esc(o.value == null ? '' : o.value)}</textarea>`;
    else {
      const type = kind === 'num' ? 'number' : kind === 'date' ? 'date' : kind === 'time' ? 'time' : (o.type || 'text');
      const mode = kind === 'num' ? ` inputmode="${o.mode || 'decimal'}"${o.mode === 'numeric' ? '' : ' step="any"'}` : '';
      ctl = `<input ${common} type="${type}"${mode}${ph}${o.value != null && o.value !== '' ? ` value="${esc(o.value)}"` : ''}>`;
    }
    return `<div class="fl${o.suffix && String(o.suffix).length <= 2 ? ' fl-s' : ''}${o.cls ? ' ' + o.cls : ''}">${ctl}<label for="${id}">${esc(o.label)}</label>${o.suffix ? `<span class="fl-suffix">${esc(o.suffix)}</span>` : ''}</div>`;
  }

  // 1.78 (51): a height, in centimetres or in feet and inches as the person chose (settings.hu = 'ft'), always kept in whole centimetres.
  // flH(id, cm) writes the box, or the two boxes; readH(id) gives what is in them in cm (0 = empty); hText(cm) says it
  const inFt = () => D.settings.hu === 'ft', ftIn = cm => { const t = Math.round(cm / 2.54); return [Math.floor(t / 12), t % 12]; };
  const hText = cm => { if (!(cm > 0)) return ''; const [f, i] = ftIn(cm); return inFt() ? `${f} ft ${i} in` : `${+(+cm).toFixed(1)} cm`; };
  function flH(id, cm, o) {
    if (!inFt()) return fl(Object.assign({ id, label: 'Height', kind: 'num', value: cm > 0 ? +(+cm).toFixed(1) : '', suffix: 'cm' }, o || {}));
    const [f, i] = cm > 0 ? ftIn(cm) : ['', ''];
    return `<div class="fl-ft" id="${id}" data-ft="1"${cm > 0 ? ` data-cm="${+cm}"` : ''} role="group" aria-label="Height">${fl({ id: id + 'F', label: 'Feet', kind: 'num', mode: 'numeric', value: f, suffix: 'ft' })}${fl({ id: id + 'I', label: 'Inches', kind: 'num', mode: 'numeric', value: i, suffix: 'in' })}</div>`;
  }
  function readH(id) { const b = document.getElementById(id); if (!b) return 0; if (!b.dataset.ft) return num(b.value); const f = num(($('#' + id + 'F') || {}).value), i = num(($('#' + id + 'I') || {}).value); if (!(f > 0)) return 0; const c = +b.dataset.cm || 0, o = c ? ftIn(c) : []; return o[0] === f && o[1] === i ? c : Math.round((f * 12 + i) * 2.54); }          // (boxes left as they were written give the very height they were written from: 176 cm stays 176, not 5 ft 9 in = 175)
  const hSay = () => (inFt() ? 'Type your height in feet and inches, like 5 and 8.' : 'Type your height in centimetres, e.g. 172.');          // what an error under it says

  // 1.66: what the new workout page (work166.js) is made of
  const sxKit = { planLine, sumSets: setsSummary, bestWord, sessStatOf: x => sessStat(x), trackCols, twoCols, exMs, fmtTimer, fmtShort, fmtW, itemMeta, setupLine, prevSets, prevText, fillFrom, tgtWords, setWords, isOpen, nextIdx, leftAfter, exOf: (it, i) => sessionExHtml(it, i), typed: (i, ri) => { lastTyped = { s: curSession(), i, ri }; } };
  window.App = { steps, mailAddr: 'gymday89@gmail.com',          // 1.68: GymDay's address in one place (Feedback, and the report of Check this phone)
    sxKit, daysAgo, agoDays, tok: TOKA, guardOk, tick162: TICK162, fl, fieldErr, fieldErrs, fieldOk, liftNote, sessStat, trackCols, weekDaysLeft, firstWeekShort, e1rm, okForE, saveSession, addSession, summary: s => summarySheet(s, true), dropped: x => { prsAfter(x.start, exIdsOf(x)); }, quick, quickState, setWords, pauseWorkout, resumeWorkout, fmtTimer, 
    VIEWS, ACT, $, $$, esc, go, back, setRoot, render, rerender, openSheet, closeSheet, later,
    clockOf, fmtDate, fmtClock, fmtDur, setsSummary, fmtW, fmtBig, num, unit, repsOn, thumb, weekStartOf, doneIn, recordsFor, whenText, sinceText, refreshSx, curSession, inEdit,
    MONTHS_LONG, isHold, secOf, minOfSec, holdText, timeText, newRecords, afterRender: null, homeBits: { greeting, todayLong, noDaysCard }, tabRoot: () => tabRoot, daysRoot: () => daysRoot(),
    top: () => stack[stack.length - 1], depth: () => stack.length, rootName: () => (stack[0] || {}).name || 'days',
    // v1.22: a chart's points for the finger to read (charts.js): [[x, y or null, label, value], …]
    wStepSize, buildItem, startNow: (day, items, keep) => { if (!D.active && items.length) startSession(Object.assign({}, day, { items }), items.map(i => i.ex), keep); },          // 1.71: straight into a workout, with these exercises
    chooseState: () => choose, nextIdx, upNextIdx, upNextRow, prevSets, prevText, exCard, libState: () => lib,
    ptsAttr: list => ` data-pts="${esc(JSON.stringify(list.map(p => [+(+p[0]).toFixed(1), p[1] == null ? null : +(+p[1]).toFixed(1), String(p[2]), String(p[3])])))}"`,
    awake, keepOn,          // 1.78 (39)
    flH, readH, hText, hSay, inFt, readyDays,          // 1.78 (51)
    inSettings: () => ['settings', 'setPage'].includes(stack[stack.length - 1].name),     // v1.9: Settings and the pages behind it
    // start again from a root tab, optionally with one screen on top of it
    reset(root, name, params) { stack.forEach(leaving); rootName = root; if (root !== 'settings') tabRoot = root; stack = [{ name: root, params: {} }]; if (name) stack.push({ name, params: params || {} }); render(); },
    boot(first) {
      if (D.active) stack = [{ name: 'days', params: {} }, { name: 'session', params: {} }];
      else if (first) stack = [{ name: first, params: {} }];
      render();
    }
  };
})();
