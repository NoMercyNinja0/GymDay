/* GymDay 1.76.0 (114): what is entered by hand, after it happened.
   A workout whose sets are ticked faster than anyone trains (18 sets in two minutes) was typed in after training. Finish then asks
   how long it really was and when ("Logged after training?"), with the person's usual time for that day filled in. The gym time on
   the Finish sheet and on a saved workout's page is a button: one tap changes the hours and minutes, the day and the start (a late
   start, a pause that was forgotten). A day box says which day it is in its own label: "Today", "Yesterday". A workout logged afterwards has no exercise seconds, and an older one that looks like it gets one line
   on its page. After any change of a workout's time, what the watch said about the old minutes is dropped and read again.
   Also here: a body weight or a measurement for an earlier day ("Another day").
   Off: window.__after175 = false. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || window.__after175 === false) return;
  const { ACT, VIEWS, esc, $ } = A, D = S.data, num = A.num, ic = N && N.ic ? N.ic : () => '', toast = m => window.toast(m);
  const on = () => window.__after175 !== false && window.__calm !== false, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const MIN = 60000, Y2K = 946684800000, p2 = n => String(n).padStart(2, '0');
  const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }, hm = t => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  // the moment a day ("2026-12-27") and a time ("19:05") stand for, or NaN
  const at = (dv, tv) => { const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dv || ''), b = /^(\d{1,2}):(\d{2})/.exec(tv || ''); if (!a || !b) return NaN; const d = new Date(+a[1], +a[2] - 1, +a[3], +b[1], +b[2]); return d.getMonth() === +a[2] - 1 && d.getDate() === +a[3] ? d.getTime() : NaN; };
  const undo = (m, f) => (window.Motion && window.Motion.undoToast ? window.Motion.undoToast(m, f) : toast(m));

  // ---------------------------------------------------------------- was it logged afterwards?
  // what is ticked: the sets, and the minutes its timed sets (a plank, a run) say they took
  function did(s) { let n = 0, timed = 0; for (const it of (s && s.items) || []) { if (it.skipped) continue; const ex = S.getEx(it.ex); for (const x of it.sets || []) if (x.done) { n++; if (ex && ex.track === 'time') timed += Math.min(600, Math.max(0, num(x.w))); } } return { n, timed }; }
  // the seconds one set takes this person, with the rest after it: the middle one of their last workouts (0: not known yet)
  let up = null;
  function usualPer() {
    const z = D.sessions[0], k = D.sessions.length + '|' + (z ? z.id + '|' + (z.end || 0) + '|' + (z.after || 0) : ''); if (up && up.k === k) return up.v;
    const r = []; for (const s of D.sessions.slice(0, 24)) { if (s.after || s.est) continue; const d = did(s), per = d.n ? S.gymMs(s) / 1000 / d.n : 0; if (d.n >= 4 && per >= 45 && per <= 1200) r.push(per); if (r.length >= 12) break; }
    r.sort((a, b) => a - b); up = { k, v: r.length >= 3 ? r[r.length >> 1] : 0 }; return up.v;
  }
  // ticked faster than anyone trains: under 20 seconds a set, or under a fifth of this person's own pace (a minute a set at most);
  // or a 20-minute run inside a 2-minute workout. ms: the gym time to judge by (a running workout's, so far)
  function looks(s, ms) {
    if (!s || s.est) return false; const d = did(s); if (!d.n) return false; if (ms == null) ms = S.gymMs(s); const min = ms / MIN;
    if (d.timed >= 2 && d.timed > min * 1.25 + 1) return true; if (d.n < 4) return false;
    const per = ms / 1000 / d.n, u = usualPer(); return per < 20 || (u > 0 && per < Math.min(60, u * 0.2));
  }
  // its exercise seconds say nothing: it was logged afterwards, or the timers ran a few seconds a set only
  function fake(s) { if (!s || s.est) return false; if (s.after || looks(s)) return true; const d = did(s); if (d.n < 4) return false; let ms = 0; for (const it of s.items || []) if (!it.skipped) ms += num(it.ms); return ms / d.n < 20000; }
  // how long this day usually takes (its last five times; else any of the last twelve workouts), to five minutes; 0: not known.
  // usualOf: [minutes, 1 when it is this day's own]
  function usualOf(a) {
    const mid = l => { const m = l.filter(s => !s.est && !looks(s)).map(s => S.gymMs(s) / MIN).filter(x => x >= 8 && x <= 240).sort((x, y) => x - y); return m.length ? m[m.length >> 1] : 0; }, rest = D.sessions.filter(s => s !== a);
    const own = a.dayId ? mid(rest.filter(s => String(s.dayId) === String(a.dayId)).slice(0, 5)) : 0, v = own || mid(rest.slice(0, 12)); return [v ? Math.max(10, Math.round(v / 5) * 5) : 0, own ? 1 : 0];
  }
  const usualMin = a => usualOf(a)[0];
  // what gives it away, in words: "18 sets in 2 min", "20 min of timed sets in 2 min"
  function why(s, ms) { const d = did(s); if (ms == null) ms = S.gymMs(s); const fast = d.n >= 4 && ms / 1000 / d.n < 60; return `${!fast && d.timed >= 2 ? `${Math.round(d.timed)} min of timed sets` : plural(d.n, 'set')} in ${A.fmtDur(ms)}`; }
  function strip(s) { for (const it of s.items || []) { if (!it.tm) delete it.ms; delete it.run; for (const x of it.sets || []) { delete x.t; delete x.at; delete x.ms; } } }
  // the watch's numbers were read for other minutes: they go (and what the watch said about how hard it was)
  function moved(s, w0, e0) { if (Math.abs(s.start - w0) < MIN && Math.abs((s.end || s.start) - e0) < MIN) return false; delete s.hc; if (s.feelBy === 'watch') { delete s.feel; delete s.feelBy; } if (window.Cardio178) window.Cardio178.retime(s); return true; }          // (1.78: a run's own time follows)
  // Edit's own boxes (date, start time, gym time) save on every key: on the way from 75 to 60 the time is 6 minutes for a moment. So
  // what a new time brings with it (the watch read again, no exercise seconds) is settled once, when Edit is left, against what the
  // workout was when Edit was opened
  let E0 = null; const ed = VIEWS.sessionEdit;
  if (ed) {
    const h0 = ed.html, l0 = ed.leave;
    ed.html = function (p) { const s = D.sessions.find(x => x.id === (p && p.id)); if (s && (!E0 || E0.id !== s.id)) E0 = { id: s.id, w: s.start, e: s.end || s.start, lk: looks(s) }; return h0.apply(this, arguments); };
    ed.leave = function (p) { const b = E0, s = b && p && b.id === p.id ? D.sessions.find(x => x.id === b.id) : null; E0 = null; if (s && on()) { moved(s, b.w, b.e); if (b.lk && !s.after && !looks(s)) { s.after = 1; delete s.afterNo; strip(s); } } return l0 ? l0.apply(this, arguments) : undefined; };
  }

  // ---------------------------------------------------------------- the boxes: hours and minutes, the day, the start
  // (data-nodraft: what is typed here belongs to this workout alone, so polish133's "what you typed last time is back" leaves it be)
  let T = null, E = null;          // the time being set: on the Finish sheet (T: { a, … }), or for a saved workout (E: { s, … })
  const cur = () => ($('#afBox') ? T : $('#afSheet') ? E : null), okM = m => m >= 1 && m <= 720, HOWLONG = 'Type how long it was, like 50 minutes.';
  const minsOf = t => (t.mins === '' || t.mins == null ? NaN : Math.round(num(t.mins)));          // t.mins: the minutes, '' while nothing is typed
  const hOf = m => Math.floor(m / 60), mOf = m => m % 60, val = id => String(($('#' + id) || {}).value || '').trim();
  // what an hours box and a minutes box say together, in minutes ('': both empty). 1.5 hours is an hour and a half, and 90 in the minutes box counts as typed
  const typed = (hId, mId) => { const h = val(hId), m = val(mId); return !h && !m ? '' : Math.round(num(h) * 60) + Math.round(num(m)); };
  const putHM = (hId, mId, m) => { const h = $('#' + hId), i = $('#' + mId); if (h) h.value = String(hOf(m)); if (i) i.value = String(mOf(m)); };
  // 90 in the minutes box, or 1.5 hours: written as 1 and 30 once the box is left
  const carry = (hId, mId) => { const m = typed(hId, mId), hv = num(val(hId)), mv = num(val(mId)); if (m !== '' && m >= 0 && (mv > 59 || hv % 1 !== 0 || mv % 1 !== 0)) putHM(hId, mId, m); };
  const hmHtml = (hId, mId, m, bind, more, grp) => { const has = m === 0 || m > 0, a = `autocomplete="off"${more || ''}`;
    return `<div class="row af5-r af5-hm"${grp || ''}><div class="grow">${A.fl({ id: hId, label: 'Hours', kind: 'num', mode: 'numeric', value: has ? hOf(m) : '', attrs: `min="0" max="12" enterkeyhint="next" ${a}` })}</div><div class="grow">${A.fl({ id: mId, label: 'Minutes', kind: 'num', mode: 'numeric', bind, value: has ? mOf(m) : '', attrs: `min="0" max="720" enterkeyhint="done" ${a}` })}</div></div>`; };
  // a day box says which day it is in its own label: "Today", "Yesterday", "Thu 24 Dec" ("Day" while no day up to today is in it)
  const dayWord = v => { const t = at(v, '12:00'); return isNaN(t) || t < Y2K || String(v) > ymd(Date.now()) ? 'Day' : A.fmtDate(t); };
  const dayAria = w => (w === 'Day' ? 'Day' : 'Day: ' + w);
  const dayFl = (id, v, more, cls) => { const w = dayWord(v); return A.fl({ id, label: w, kind: 'date', value: v, attrs: `min="2000-01-01" max="${ymd(Date.now())}" aria-label="${esc(dayAria(w))}" data-afw="1" data-nodraft="1"${more || ''}`, cls: 'af5-dw' + (cls ? ' ' + cls : '') }); };
  function dayPaint(i) { if (!i || !i.dataset || !i.dataset.afw) return; const w = dayWord(i.value), l = document.querySelector(`label[for="${i.id}"]`); if (l && l.textContent !== w) l.textContent = w; i.setAttribute('aria-label', dayAria(w)); }
  const onDay = e => dayPaint(e.target); document.addEventListener('input', onDay); document.addEventListener('change', onDay);
  function rangeText(t) { const m = minsOf(t), st = at(t.date, t.time); if (!okM(m) || isNaN(st)) return ''; return `${ymd(Date.now()) === t.date ? '' : A.fmtDate(st) + ', '}${A.fmtClock(st)} to ${A.fmtClock(st + m * MIN)}`; }
  const noteOf = t => (t.usual && okM(minsOf(t)) ? `${A.fmtDur(minsOf(t) * MIN)} is ${t.usual === 2 ? 'how long your workouts usually take' : 'your usual for this day'}. ` : '') + rangeText(t);
  const fields = t => `${hmHtml('afH', 'afM', minsOf(t), '', ' data-nodraft="1"', ` role="group" aria-label="${t.aft ? 'How long it was' : 'Gym time'}"`)}
      <div class="row af5-r"><div class="grow">${dayFl('afDate', t.date)}</div><div class="grow">${A.fl({ id: 'afTime', label: 'Started at', kind: 'time', value: t.time, attrs: 'data-nodraft="1"' })}</div></div>
      <p class="xs dim af5-n" id="afNote" aria-live="polite">${esc(noteOf(t))}</p>`;
  // what the boxes say: { keep } (no time typed), { err: [box, words] } or { start, mins }
  function read() {
    const m = typed('afH', 'afM'); if (m === '') return { keep: 1 };
    if (!okM(m)) return { err: m > 720 ? [num(val('afH')) > 0 ? 'afH' : 'afM', LONG] : ['afM', HOWLONG] };
    const dv = ($('#afDate') || {}).value, tv = ($('#afTime') || {}).value; let st = at(dv, tv), now = Date.now();
    if (isNaN(st) || st < Y2K) return { err: [isNaN(at(dv, '12:00')) || at(dv, '12:00') < Y2K ? 'afDate' : 'afTime', 'Pick the day and the time it started.'] };
    const en = st + m * MIN; if (en > now + MIN) return { err: ['afTime', st > now ? 'That hasn’t happened yet. Check the day and the time.' : 'That would end later than now. Check the time or how long it was.'] };
    if (en > now) st -= en - now;          // it ended this very minute
    return { start: st, mins: m };
  }
  function onType(e) {
    const el = e.target, t = el && /^af(H|M|Date|Time)$/.test(el.id || '') ? cur() : null; if (!t) return;
    if (el.id === 'afH' || el.id === 'afM') {
      if (e.type === 'change') carry('afH', 'afM');
      t.mins = typed('afH', 'afM'); t.usual = 0; t.tm = 1; const m = minsOf(t);
      // the start follows while nobody has set it. Logged afterwards: it ended when it was logged. Else: more minutes than the clock
      // counted means it began earlier (nobody trains on after Finish); fewer, that it ended earlier
      if (!t.tt && okM(m)) { const st = t.aft ? t.end0 - m * MIN : m > t.m0 ? t.end0 - t.gap - m * MIN : t.st0; t.date = ymd(st); t.time = hm(st); const d = $('#afDate'), i = $('#afTime'); if (d) d.value = t.date; if (i) i.value = t.time; }
    } else {
      if (el.id === 'afDate') t.date = el.value; else t.time = el.value; t.tt = 1;
      if (!t.aft && !t.tm) { const st = at(t.date, t.time), m = Math.round((t.end0 - st - t.gap) / MIN); if (okM(m)) { t.mins = m; putHM('afH', 'afM', m); } }          // a late start: it still ended when it did
    }
    paint(t);
  }
  document.addEventListener('input', onType); document.addEventListener('change', onType);
  // a number that is there is replaced by what is typed (the 0 of "0 hours" is not typed around)
  // (Safari puts the cursor where the finger was at the very end of the tap, so the box is selected once more right after it)
  let justIn = null; const allOf = el => { try { el.select(); } catch (x) { /* fine */ } };
  document.addEventListener('focusin', e => { const el = e.target, id = el && el.id; justIn = null; if ((id === 'afH' || id === 'afM' || id === 'sessDurH' || (id === 'sessDur' && $('#sessDurH'))) && el.value !== '') { allOf(el); justIn = el; } });
  document.addEventListener('click', e => { const el = justIn, v = el && el.value; justIn = null; if (el && e.target === el) { allOf(el); setTimeout(() => { if (document.activeElement === el && el.value === v) allOf(el); }, 0); } }, true); document.addEventListener('keydown', () => { justIn = null; }, true);
  function paint(t) { const n = $('#afNote'); if (n) n.textContent = noteOf(t); dayPaint($('#afDate')); if (t === T) { const v = $('#afV'), b = $('#sheet .af5-t'); if (v) v.innerHTML = small(shown(t)); if (b) b.setAttribute('aria-label', `Gym time: ${shown(t)}. Change it`); } }
  // Edit's gym time as hours and minutes: the minutes box is the one Edit listens to (data-bind="sessDur"), and it hears the hours
  // box through it, so Edit saves as either is typed
  const durHtml = m => `<div class="af5-cap" id="sessDurCap">Gym time</div>${hmHtml('sessDurH', 'sessDur', Math.max(0, Math.round(num(m))), 'sessDur', '', ' role="group" aria-labelledby="sessDurCap"')}`;
  // more than 12 hours is not taken: the time stays as it was, and it is said under the box
  const LONG = 'That is more than 12 hours. Check the numbers.', durMins = () => { if (!$('#sessDurH')) return null; const m = Math.max(0, typed('sessDurH', 'sessDur') || 0), s = m > 720 ? A.curSession() : null; return s ? Math.round(S.gymMs(s) / MIN) : m; };
  const onDur = e => { const el = e.target, id = el && el.id; if ((id !== 'sessDurH' && id !== 'sessDur') || !$('#sessDurH')) return; if (id === 'sessDurH') { const m = $('#sessDur'); if (m) m.dispatchEvent(new Event(e.type, { bubbles: true })); } if (e.type === 'change') carry('sessDurH', 'sessDur'); if (typed('sessDurH', 'sessDur') > 720) A.fieldErr(id, LONG); };
  document.addEventListener('input', onDur); document.addEventListener('change', onDur);

  // ---------------------------------------------------------------- Finish: "Logged after training?"
  const shown = t => (t.open && okM(minsOf(t)) ? A.fmtDur(minsOf(t) * MIN) : A.fmtDur(t.live)), small = s => esc(s).replace(/(\d[\d,.]*) (min|h)\b/g, '<span class="af5-l">$1<small> $2</small></span>');          // "1 h" and "20 min" each stay whole: with no room for both, they stand under each other
  const boxHtml = t => `<div class="af5" id="afBox"><div class="af5-h"><b>${t.aft ? 'Logged after training?' : 'Change the time'}</b><span>${t.aft ? `You ticked ${esc(why(t.a, t.live))}. Say how long it really was, so your gym time and calories are right.` : 'A late start, or a pause you forgot? Set the real time.'}</span></div>${fields(t)}
      <button type="button" class="n-link af5-no" data-act="afNo">${t.aft ? `No, ${esc(A.fmtDur(t.live))} is right` : 'Leave it as it is'}</button></div>`;
  function fill(t) {          // the boxes as they open
    const a = t.a, now = Date.now(); t.tt = 0; t.tm = 0; t.end0 = now; t.gap = Math.max(0, now - a.start - t.live);
    if (t.aft) { const [u, own] = usualOf(a), st = u ? now - u * MIN : a.start; t.mins = u || ''; t.usual = u ? (own ? 1 : 2) : 0; t.date = ymd(st); t.time = hm(st); }
    else { t.mins = Math.max(1, Math.round(t.live / MIN)); t.usual = 0; t.date = ymd(a.start); t.time = hm(a.start); }
    t.m0 = minsOf(t); t.st0 = a.start;
  }
  function draw() {
    const sh = $('#sheet'), st = sh && sh.querySelector('.stats'), t = T, old = st && st.querySelector('.stat'); if (!st || !t || !old) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'stat af5-t'; b.dataset.act = 'afTile'; b.setAttribute('aria-expanded', String(!!t.open)); b.setAttribute('aria-label', `Gym time: ${shown(t)}. Change it`);
    b.innerHTML = `<div class="v" id="afV">${small(shown(t))}</div><div class="k">gym time${ic('edit', 14, 2)}</div>`; old.replaceWith(b);
    sh.querySelectorAll('.panel > p').forEach(p => { if (/^Time on exercises:/.test(p.textContent.trim()) && (t.aft || t.exT < MIN)) p.remove(); });          // "0 min" on exercises says nothing
    const box = $('#afBox'); if (box) box.remove(); if (t.open) st.insertAdjacentHTML('afterend', boxHtml(t));
  }
  const fin0 = ACT.finish;
  ACT.finish = el => {
    fin0(el); const a = D.active, sh = $('#sheet'); if (!on() || !a || !sh || sh.classList.contains('hidden') || !sh.querySelector('[data-act="saveSession"]')) return;
    const live = S.liveMs(a), aft = looks(a, live), same = T && T.a === a, was = same && T.aft;
    if (!same) T = { a, open: false, shut: false };
    T.live = live; T.aft = aft; T.d = did(a); T.exT = a.items.reduce((n, it) => n + (A.sxKit && A.sxKit.exMs ? A.sxKit.exMs(it) : num(it.ms)), 0);
    if (aft && !T.shut && (!T.open || !was)) { T.open = true; fill(T); } else if (T.open && !aft && was) { T.open = false; } else if (T.open && !T.tm && !T.tt) fill(T);          // nothing typed yet: the boxes are for now, not for the first time Finish was opened
    draw(); if (T.open && T.aft && !T.mins) { const i = $('#afM'); if (i) setTimeout(() => { try { i.focus(); } catch (e) { /* fine */ } }, 250); }
  };
  ACT.afTile = () => { const t = T; if (!t || t.a !== D.active) return; t.open = !t.open; if (t.open) { t.shut = false; fill(t); } else if (t.aft) t.shut = true; draw(); const b = $('#sheet .af5-t'); if (b) b.focus({ preventScroll: true }); };
  ACT.afNo = () => { const t = T; if (!t) return; t.open = false; t.shut = true; draw(); const b = $('#sheet .af5-t'); if (b) b.focus({ preventScroll: true }); };
  const save0 = ACT.saveSession;
  ACT.saveSession = el => {
    const a = D.active, t = T && T.a === a ? T : null; if (!on() || !a || !t) { T = null; return save0(el); }
    if (!t.open || !$('#afBox')) { if (t.aft && t.shut) a.afterNo = 1; T = null; return save0(el); }
    if (!t.aft && !t.tt && !t.tm) { T = null; return save0(el); }          // opened, and nothing changed
    const v = read(); if (v.err) { A.fieldErr(v.err[0], v.err[1]); return; } if (v.keep) { T = null; return save0(el); }
    a.start = v.start; delete a.pauseAt; delete a.pauseEx; delete a.paused; delete a.stillAt;          // the person said how long it was: the clock and its pauses are not asked
    if (t.aft) { a.after = 1; strip(a); } else a.items.forEach(it => { if (it.run) { it.ms = (it.ms || 0) + Math.max(0, Date.now() - it.run); delete it.run; } });
    T = null; A.saveSession(v.start + v.mins * MIN);
  };

  // ---------------------------------------------------------------- a saved workout: Gym time is a button; "Logged after training?"
  if (VIEWS.sessionDetail) { const d0 = VIEWS.sessionDetail.html;
    VIEWS.sessionDetail.html = function (p) {
      let h = d0.call(this, p); const s = D.sessions.find(x => x.id === (p && p.id)); if (!on() || !s) return h;
      if (fake(s)) h = h.replace(/ · <span class="nw" title="Time on this exercise"[^>]*>[^<]*<\/span>/g, '');
      const cell = /<div class="n-stat">(<span class="n-stn">[^<]*<\/span><span class="n-stl">(?:Gym time|Time))(<\/span>)<\/div>/; if (!cell.test(h)) return h;
      h = h.replace(cell, (m, a, b) => `<button type="button" class="n-stat af5-g" data-act="afOpen" data-id="${esc(s.id)}" aria-label="${window.Cardio178 && window.Cardio178.only(s) ? 'Time' : 'Gym time'}: ${esc(A.fmtDur(S.gymMs(s)))}. Change it">${a}${ic('edit', 14, 2)}${b}</button>`);
      if (looks(s) && !s.after && !s.afterNo) { const k = h.indexOf('<div class="card n-stats pg-sum">'), z = k < 0 ? -1 : h.indexOf('</div></div>', k);
        if (z > 0) h = h.slice(0, z + 12) + `<div class="card af5-hint"><div class="grow"><b>Logged after training?</b><span>${esc(why(s))}.</span></div><button type="button" class="btn sm" data-act="afOpen" data-id="${esc(s.id)}">Set its time</button><button type="button" class="n-ib" data-act="afNot" data-id="${esc(s.id)}" aria-label="The time is right: hide this">✕</button></div>` + h.slice(z + 12); }
      return h;
    }; }
  ACT.afOpen = el => {
    const s = D.sessions.find(x => x.id === el.dataset.id); if (!s) return; const aft = looks(s) && !s.after && !s.afterNo, ms = S.gymMs(s), end = s.end || s.start, [u, own] = aft ? usualOf(s) : [0, 0], st = aft && u ? end - u * MIN : s.start;
    E = { s, aft, d: did(s), mins: aft ? (u || '') : Math.max(1, Math.round(ms / MIN)), usual: aft && u ? (own ? 1 : 2) : 0, date: ymd(st), time: hm(st), end0: end, gap: s.paused || 0, tt: 0, tm: 0, m0: Math.max(1, Math.round(ms / MIN)), st0: s.start, then: el.then };
    const run = window.Cardio178 && window.Cardio178.only(s); A.openSheet(`<h2>${aft ? 'Logged after training?' : run ? 'Time' : 'Gym time'}</h2><p class="small muted">${aft ? `${esc(why(s).replace(/^./, c => c.toUpperCase()))}. Say how long it really was, so your gym time and calories are right.` : esc(s.dayName || 'Workout')}</p><div class="af5-s" id="afSheet">${fields(E)}</div>
      <div class="row mt12"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="afSave">Save</button></div>`, sh => { const i = sh.querySelector('#afM'), h = sh.querySelector('#afH'); if (i && !i.value && !(h && h.value)) setTimeout(() => { try { i.focus(); } catch (e) { /* fine */ } }, 250); }, () => { const t = E; E = null; if (t && t.then) setTimeout(t.then, 0); });          // (1.80: from the page after the workout: back to it)
  };
  // the same tidying as after Edit: records, the order of the list, the watch read again
  function tidy(id) { const v = VIEWS.sessionEdit; if (v && v.leave) v.leave({ id }); else { D.sessions.sort((a, b) => b.start - a.start); S.save(true); } }
  ACT.afSave = () => {
    const t = E, s = t && t.s; if (!s || !D.sessions.includes(s)) { A.closeSheet(); return; }
    const v = read(); if (v.err) { A.fieldErr(v.err[0], v.err[1]); return; } if (v.keep) { A.fieldErr('afM', HOWLONG); return; }
    if (Math.abs(v.start - s.start) < MIN && Math.abs(v.mins * MIN - S.gymMs(s)) < MIN) { A.closeSheet(); return; }
    const was = JSON.stringify(s), w0 = s.start, e0 = s.end || s.start, lk = looks(s);
    s.start = v.start; if (t.aft) delete s.paused; s.end = v.start + v.mins * MIN + (s.paused || 0); moved(s, w0, e0);
    if (t.aft || (lk && !s.after && !looks(s))) { s.after = 1; delete s.afterNo; strip(s); }          // answered, or a time nobody could have ticked it in was put right
    A.closeSheet(); tidy(s.id); A.rerender();
    undo(`${window.Cardio178 && window.Cardio178.only(s) ? 'Time' : 'Gym time'}: ${A.fmtDur(S.gymMs(s))}`, () => { if (!D.sessions.includes(s)) return; const o = JSON.parse(was); for (const k of Object.keys(s)) if (!(k in o)) delete s[k]; Object.assign(s, o); tidy(s.id); A.rerender(); if (t.then && $('#finHero')) t.then(); });
  };
  ACT.afNot = el => { const s = D.sessions.find(x => x.id === el.dataset.id); if (!s) return; s.afterNo = 1; S.save(true); A.rerender(); undo('Hidden', () => { delete s.afterNo; S.save(true); A.rerender(); }); };

  // ---------------------------------------------------------------- a body weight or a measurement for an earlier day
  const BOX = { w: 'kcWIn', b: 'bodyIn' };          // the weight box whose label says which day it is for
  const dayHtml = k => (on() ? `<div class="af5-day" id="afDay_${k}"><button type="button" class="n-link" data-act="afDay" data-k="${k}">Another day</button></div>` : '');
  ACT.afDay = el => {
    const k = el.dataset.k, b = $('#afDay_' + k); if (!b) return; const t = ymd(Date.now());
    b.innerHTML = dayFl('afD_' + k, t, ` data-afd="${k}"`, 'mb0');
    const i = $('#afD_' + k); if (i) { try { i.focus(); if (i.showPicker) i.showPicker(); } catch (e) { /* the box is there to be tapped */ } }
  };
  // the moment an entry is for: the picked day at this time of day; now, when no day was picked; null: not a day up to today
  function dayT(k) { const i = $('#afD_' + k), now = Date.now(); if (!on() || !i) return now; const v = i.value; if (v === ymd(now)) return now; const t = at(v, hm(now)); return isNaN(t) || t > now || t < Y2K ? null : t; }
  const dayBad = k => { A.fieldErr('afD_' + k, 'Pick a day up to today.'); };
  const dayLow = t => { const d = A.fmtDate(t); return /^(Today|Yesterday)$/.test(d) ? d.toLowerCase() : d; };
  const daySaid = (t, said) => (ymd(t) === ymd(Date.now()) ? said : `${said} for ${dayLow(t)}`);
  document.addEventListener('change', e => { const el = e.target, k = el && el.dataset ? el.dataset.afd : ''; if (!k || !BOX[k]) return; const l = document.querySelector(`label[for="${BOX[k]}"]`), t = at(el.value, '12:00'); if (l) l.textContent = isNaN(t) || el.value === ymd(Date.now()) ? 'Today’s weight' : A.fmtDate(t) === 'Yesterday' ? 'Yesterday’s weight' : `Weight on ${A.fmtDate(t)}`; });

  window.After175 = { on, looks, fake, did, usualMin, usualPer, moved, strip, dayHtml, dayT, dayBad, daySaid, dayWord, read, durHtml, durMins };
})();
