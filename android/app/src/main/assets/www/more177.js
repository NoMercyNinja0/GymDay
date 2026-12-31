/* GymDay 1.77 · three small things where real life did not fit the app (more177.js; its styles are at the end of usual175.css).
   Three small things:
   · A meal photo knows when it was taken. A lunch photo picked at 9 pm was logged as "now". The photo's own time (what the camera
     wrote into it) now picks the day and the meal, when it is between 20 minutes and 7 days old and no meal was chosen by hand;
     the sheet says so ("from the photo: yesterday, 1:15 pm"), and Change still changes it. A photo with no time in it (a screenshot,
     one that a chat app made smaller) is logged as before.
   · A break in the middle. An hour away without Pause counted as gym time. Finish now says so when nothing was ticked for 30 minutes
     or more between two sets ("Nothing was ticked for 1 h 10 min … Take it out?"). Taken out, it counts as a pause.
   · Do it again, or keep it as a day: two buttons on a saved workout's page.
   window.__more177 = false, before the page loads: as 1.76. */
(function () {
  'use strict';
  const A = window.App, S = window.Store; if (!A || !S || window.__more177 === false) return;
  const { ACT, VIEWS, esc } = A, D = S.data, num = A.num, MIN = 60000, DAY = 864e5, toast = m => window.toast(m), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const on = () => window.__more177 !== false && window.__calm !== false;

  // ================================================================ when a photo was taken
  // What the camera wrote into a JPEG: "2026:12:27 13:15:02" (and, on newer phones, "+05:30"). Returns the moment in ms, or 0.
  function exifIn(buf) {
    try {
      const v = new DataView(buf), n = v.byteLength; if (n < 16 || v.getUint16(0) !== 0xFFD8) return 0;
      let p = 2;
      while (p + 4 <= n) {
        if (v.getUint8(p) !== 0xFF) return 0; const m = v.getUint8(p + 1), len = v.getUint16(p + 2); if (m === 0xDA || m === 0xD9 || len < 2) return 0;
        if (m === 0xE1 && p + 10 <= n && v.getUint32(p + 4) === 0x45786966 && v.getUint16(p + 8) === 0) { const t = tiff(v, p + 10, Math.min(n, p + 2 + len)); if (t) return t; }
        p += 2 + len;
      }
    } catch (e) { /* not a photo with a time in it */ }
    return 0;
  }
  function tiff(v, o, end) {
    if (o + 8 > end) return 0; const le = v.getUint16(o) === 0x4949; if (!le && v.getUint16(o) !== 0x4D4D) return 0;
    const u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le), str = (p, c) => { let s = ''; for (let i = 0; i < c && p + i < end; i++) { const ch = v.getUint8(p + i); if (!ch) break; s += String.fromCharCode(ch); } return s; };
    // one directory: { tag: [type, count, where its value is] }
    const dir = at => { const out = {}; if (!(at > 0) || o + at + 2 > end) return out; const k = u16(o + at); for (let i = 0; i < k && i < 200; i++) { const e = o + at + 2 + i * 12; if (e + 12 > end) break; const ty = u16(e + 2), c = u32(e + 4), size = c * ([0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8][ty] || 1); out[u16(e)] = [ty, c, size <= 4 ? e + 8 : o + u32(e + 8)]; } return out; };
    const text = (d, tag) => (d[tag] && d[tag][0] === 2 && d[tag][2] > 0 && d[tag][2] + d[tag][1] <= end + 1 ? str(d[tag][2], d[tag][1]) : '');
    const d0 = dir(u32(o + 4)), sub = d0[0x8769] ? dir(u32(d0[0x8769][2])) : {};
    const when = text(sub, 0x9003) || text(sub, 0x9004) || text(d0, 0x0132), off = text(sub, 0x9011) || text(sub, 0x9012) || text(sub, 0x9010);
    const m = /^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(when); if (!m) return 0;
    const [Y, Mo, Dd, h, mi, s] = [+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0)]; if (Y < 2000 || Mo < 1 || Mo > 12 || Dd < 1 || Dd > 31 || h > 23 || mi > 59 || s > 60) return 0;
    const z = /^([+-])(\d{2}):?(\d{2})$/.exec(off.trim());
    const t = z ? Date.UTC(Y, Mo - 1, Dd, h, mi, s) - (z[1] === '-' ? -1 : 1) * (+z[2] * 60 + +z[3]) * MIN : new Date(Y, Mo - 1, Dd, h, mi, s).getTime();          // no zone written: the phone's own
    return isFinite(t) ? t : 0;
  }
  /** When a picked file was taken (ms), or 0: a JPEG's own time, read from its first 256 KB. */
  async function of(file) {
    try { if (!file || !file.slice || (file.type && !/jpe?g|heic|heif|octet|^$/i.test(file.type))) return 0; return exifIn(await file.slice(0, 262144).arrayBuffer()); } catch (e) { return 0; }
  }
  /** The time to log a meal at, from its photos: the first one's, when it is 20 minutes to 7 days old. 0: log it as before. */
  const fits = (t, now) => t > 0 && t <= now - 20 * MIN && t >= now - 7 * DAY;
  function timeOf(pics) { const now = Date.now(), t = (pics || []).map(p => +p.at || 0).find(x => x > 0) || 0; return fits(t, now) ? t : 0; }
  /** A meal photo is about to be read: its own time picks the day and the meal. Returns { at, meal } or null. */
  function use(pics) {
    const C = window.Calories, F = window.Food; if (!on() || !C || !F || !C.whenAt || !C.setDay || !C.day || !F.mealAt) return null; const at = timeOf(pics); if (!at) return null;
    if (new Date(at).getHours() < 4) return null;          // after midnight a meal belongs to the evening before (the food page's own rule): left as it is
    const was = C.day(), d0 = new Date(at).setHours(0, 0, 0, 0); if (C.foodToday && was !== C.foodToday() && d0 !== was) return null;          // another day was opened by hand: that one is meant
    C.setDay(at); if (!C.whenAt(at)) { C.setDay(was); return null; }
    if (was !== C.day()) { if (C.redraw) C.redraw(); watch(was); }
    return { at, meal: F.mealAt(at) };
  }
  // the photo's day was opened for it. Closed without logging the meal: the day that was open before is open again
  let moved = null;
  function watch(day) {
    const sh = document.getElementById('sheet'), C = window.Calories; if (!sh || !window.MutationObserver) return; const m = moved = { day, to: C.day(), n: D.food.length }; let tm = 0;
    const ob = new MutationObserver(() => {
      if (moved !== m) { ob.disconnect(); return; } clearTimeout(tm); if (!sh.classList.contains('hidden')) return;
      tm = setTimeout(() => { if (moved !== m || !sh.classList.contains('hidden')) return; ob.disconnect(); moved = null; if (D.food.length <= m.n && C.day() === m.to) { C.setDay(m.day); if (C.redraw) C.redraw(); } }, 700);
    });
    ob.observe(sh, { attributes: true, attributeFilter: ['class'] });
  }
  // "yesterday, 1:15 pm" · "Sat 26 Dec, 1:15 pm" · "1:15 pm" (today)
  function said(at) { const d = A.fmtDate(at), c = A.fmtClock(at, 12).replace(' ', '\u00a0'); return /^Today$/.test(d) ? c : `${/^Yesterday$/.test(d) ? 'yesterday' : d}, ${c}`; }
  // not then after all: today, now
  ACT.ptNow = () => { const C = window.Calories, R = window.Read && window.Read.draft && window.Read.draft(); if (!C || !R) return; R.pt = 0; moved = null; if (C.whenReset) C.whenReset(); if (C.toToday) C.toToday(); if (window.Food && window.Food.mealAt) R.meal = window.Food.mealAt(Date.now()); R.w5 = false; if (C.redraw) C.redraw(); if (window.Read.kit && window.Read.kit.sheet) window.Read.kit.sheet(); toast('It will be logged for now'); };
  window.PhotoTime = { of, exifIn, timeOf, use, said, fits };

  // ================================================================ a break in the middle
  // every ticked set of the running workout, in the order it was ticked: [{ t, it, x, i, r, timed }]
  function ticks(a) { const T = []; (a.items || []).forEach((it, i) => { if (it.skipped) return; const ex = S.getEx(it.ex); (it.sets || []).forEach((x, r) => { if (x.done && x.t > 0) T.push({ t: x.t, it, x, i, r, timed: ex && ex.track === 'time' ? Math.min(600, Math.max(0, num(x.w))) * MIN : 0 }); }); }); return T.sort((p, q) => p.t - q.t); }
  /** The longest stretch with nothing ticked between two sets, when it is 30 minutes or more: { ms, from, to, out, q, p } or null.
      A timed set (a 40-minute run) explains its own minutes; pauses already taken are taken off; a break asked about before is not asked again. */
  function gap(a) {
    if (!a || a.after) return null; const T = ticks(a), no = (a.bkNo || []).concat((a.bk || []).map(b => b.qt)); let best = null;
    for (let k = 1; k < T.length; k++) { const p = T[k - 1], q = T[k]; if (no.includes(q.t)) continue; const ms = q.t - p.t - q.timed; if (ms >= 30 * MIN && (!best || ms > best.ms)) best = { ms, raw: ms, from: p.t, to: q.t - q.timed, p, q }; }
    if (!best) return null; const free = best.ms - (a.paused || 0) + (a.bk || []).reduce((s, b) => s + b.out, 0); if (free < 30 * MIN) return null;          // (the pause may have been that break)
    // what stays is a usual rest: the middle one of this workout's other sets, between 1 and 5 minutes
    const others = T.filter(x => x !== best.q && x.x.ms > 0).map(x => x.x.ms).sort((x, y) => x - y), rest = Math.max(MIN, Math.min(5 * MIN, others.length ? others[others.length >> 1] : 3 * MIN));
    best.ms = free; best.out = Math.max(0, Math.round((free - rest) / 1000) * 1000); return best.out >= 20 * MIN ? best : null;
  }
  function takeOut(a, g) {
    const out = g.out, now = Date.now(), live = it => (it.ms || 0) + (it.run ? Math.max(0, now - it.run) : 0);
    // the exercise whose clock ran through the break: the one of the set ticked after it, or the one of the set before it
    const X = num(g.q.x.at) >= out ? g.q.it : (live(g.p.it) - num(g.p.x.at) >= out ? g.p.it : null), b = { out, qt: g.q.t, i: X ? a.items.indexOf(X) : -1, sets: [] };
    a.paused = (a.paused || 0) + out;
    if (X) { X.ms = (X.ms || 0) - out; X.sets.forEach((x, r) => { if (x.done && x.t >= g.q.t && num(x.at) >= out) { x.at -= out; b.sets.push(r); } }); if (X === g.q.it && num(g.q.x.ms) >= out) { g.q.x.ms -= out; b.qms = 1; } }
    (a.bk = a.bk || []).push(b); S.save(true);
  }
  function putBack(a) {
    for (const b of a.bk || []) { a.paused = Math.max(0, (a.paused || 0) - b.out); const X = a.items[b.i]; if (X) { X.ms = (X.ms || 0) + b.out; (b.sets || []).forEach(r => { const x = X.sets[r]; if (x && x.done) x.at = num(x.at) + b.out; }); if (b.qms) { const x = X.sets.find(y => y.t === b.qt); if (x) x.ms = num(x.ms) + b.out; } } }
    if (!a.paused) delete a.paused; delete a.bk; S.save(true);
  }
  function breakHtml(a) {
    const taken = (a.bk || []).reduce((s, b) => s + b.out, 0), g = gap(a);
    const was = taken ? `<div class="bk7 bk7-done"><span class="grow">A break of ${esc(A.fmtDur(taken))} is taken out of the gym time.</span><button type="button" class="n-link" data-act="bkBack">Put it back</button></div>` : ''; if (!g) return was;
    return was + `<div class="card bk7"><b>A break in the middle?</b><p>Nothing was ticked for ${esc(A.fmtDur(g.raw))}, from ${esc(A.fmtClock(g.from, 12))} to ${esc(A.fmtClock(g.to, 12))}. Without it your gym time is ${esc(A.fmtDur(Math.max(0, S.liveMs(a) - g.out)))}.</p><div class="row"><button type="button" class="btn sm grow" data-act="bkKeep">It was training</button><button type="button" class="btn sm grow" data-act="bkOut">Take it out</button></div></div>`;
  }
  // above the two buttons of the Finish sheet; not while the gym time is being typed by hand (that time is taken as it is said)
  function paint() {
    const a = D.active, sh = document.getElementById('sheet'), old = document.getElementById('bk7'); if (old) old.remove(); if (!on() || !a || !sh || sh.classList.contains('hidden')) return;
    const save = sh.querySelector('[data-act="saveSession"]'), row = save && save.closest('.row'); if (!row || document.getElementById('afBox')) return;
    const h = breakHtml(a); if (h) row.insertAdjacentHTML('beforebegin', `<div id="bk7">${h}</div>`);
  }
  const fin0 = ACT.finish; if (fin0) ACT.finish = el => { fin0(el); paint(); };
  for (const k of ['afTile', 'afNo']) { const f0 = ACT[k]; if (f0) ACT[k] = el => { f0(el); paint(); }; }
  const save0 = ACT.saveSession; if (save0) ACT.saveSession = el => { const a = D.active, r = save0(el), s = a && D.sessions.find(x => x.id === a.id); if (s && (s.bk || s.bkNo)) { delete s.bk; delete s.bkNo; S.save(true); } return r; };
  ACT.bkOut = () => { const a = D.active, g = a && gap(a); if (!g) return; takeOut(a, g); ACT.finish(); };
  ACT.bkKeep = () => { const a = D.active, g = a && gap(a); if (!g) return; (a.bkNo = a.bkNo || []).push(g.q.t); S.save(true); paint(); };
  ACT.bkBack = () => { const a = D.active; if (!a || !a.bk) return; putBack(a); ACT.finish(); };
  window.Break177 = { gap, ticks, takeOut, putBack };

  // ================================================================ a saved workout: do it again, or keep it as a day
  // its exercises that are still in the library, with the sets that were ticked
  const itemsOf = s => (s.items || []).filter(it => !it.skipped && S.getEx(it.ex) && (it.sets || []).some(x => x.done && x.kind !== 'm' && !x.mx)).map(it => { const dn = it.sets.filter(x => x.done && x.kind !== 'w' && x.kind !== 'm'), ex = S.getEx(it.ex), r = dn.length ? Math.round(num(dn[0].r)) : 0; return { ex: it.ex, sets: Math.max(1, Math.min(20, dn.length || it.sets.filter(x => x.done).length)), reps: ex.track === 'time' || !(r > 0) ? '' : Math.min(100, r) }; });
  if (VIEWS.sessionDetail) { const d0 = VIEWS.sessionDetail.html;
    VIEWS.sessionDetail.html = function (p) {
      const h = d0.call(this, p), s = D.sessions.find(x => x.id === (p && p.id)); if (!on() || !s || !itemsOf(s).length) return h;
      const i = h.lastIndexOf('<button class="btn block mb8" data-act="shareCard"'); if (i < 0) return h;
      return h.slice(0, i) + `<div class="row ag7" id="ag7"><button type="button" class="btn grow" data-act="agAgain" data-id="${esc(s.id)}">Do it again</button><button type="button" class="btn grow" data-act="agDay" data-id="${esc(s.id)}">Keep as a day</button></div>` + h.slice(i);
    }; }
  ACT.agAgain = el => {
    const s = D.sessions.find(x => x.id === el.dataset.id); if (!s) return; const items = itemsOf(s); if (!items.length) return;
    if (D.active) { toast('A workout is running. Finish it first.'); return; }
    A.startNow({ id: s.dayId || S.uid(), name: s.dayName || 'Workout' }, items, true);
  };
  ACT.agDay = el => {
    const s = D.sessions.find(x => x.id === el.dataset.id); if (!s) return; const items = itemsOf(s); if (!items.length) return;
    const same = D.days.find(d => d.items.length === items.length && d.items.every((it, i) => it.ex === items[i].ex));
    if (same) { A.go('day', { id: same.id }); toast(`It is one of your days already: ${same.name}`); return; }
    const base = String(s.dayName || 'Workout').slice(0, 76), taken = n => D.days.some(d => d.name.toLowerCase() === n.toLowerCase()); let name = base; for (let k = 2; taken(name) && k < 50; k++) name = `${base} ${k}`;
    const d = S.addDay(name, items); A.go('day', { id: d.id }); toast(`Kept as a day: ${name}`);
  };
  window.More177 = { itemsOf, gap };
})();
