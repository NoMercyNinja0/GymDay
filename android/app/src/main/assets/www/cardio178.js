/* GymDay 1.78 · cardio without sets, and "I've already done it".
   · A cardio exercise in a workout has one line instead of sets: time, distance, heart rate, calories; its pace is worked out. Opened, it asks: Track it now (a
     clock; the numbers come after Stop) or I've already done it. A round more is one tap away, for intervals.
   · "I've already done it" is on every exercise's page: the day, the time, and what was done (cardio: the same boxes; the others: "60 x 8, 8, 6"), typed, read from a
     screenshot of the watch, or picked from Apple Health / Health Connect (bring178.js). It is saved as a workout of that day.
   What is kept, on the set: w = minutes, as always; km, hr (average), hrx (highest), kc (calories) with kk ('active' | 'total'), src; r = the km too, for older GymDays,
   which show it in brackets. The heart rate is only on the person's own pages, never in what a club sees or a shared picture.
   window.__cardio178 = false, before the page loads: minutes and "km or level" in sets, as in 1.77. Styles: cardio178.css. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !A.sxKit || !N || !N.on() || window.__cardio178 === false || window.__calm === false) return;
  const { ACT, esc, num } = A, D = S.data, K = A.sxKit, ic = N.ic, $ = s => document.querySelector(s), toast = m => window.toast(m), C = () => window.Calories, B = () => window.Bring178, has = v => v != null && String(v) !== '';
  const n0 = v => Math.round(v || 0).toLocaleString('en-US'), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, r2 = v => Math.round(v * 100) / 100, p2 = n => String(n).padStart(2, '0');

  // ---------------------------------------------------------------- the exercises: [what it is among the activities, how its speed is said, 1: metres instead of km]
  const WAY = { 'outdoor-run': ['running', 'pace'], sprints: ['running', 'pace'], 'shuttle-run': ['running', 'pace'], treadmill: ['treadmill', 'pace'], 'brisk-walk': ['walking', 'pace'], 'cycling-outdoor': ['cycling', 'speed'], 'stationary-bike': ['statbike', 'speed'], 'fan-bike': ['statbike', 'speed'],
    elliptical: ['elliptical', 'pace'], 'rowing-machine': ['rowerg', '500', 1], 'ski-erg': ['rowerg', '500', 1], swimming: ['swimming', '100', 1], 'stair-climber': ['stepper'], 'stair-run': ['stairs'], 'jump-rope': ['skipping'], 'double-unders': ['skipping'], 'shadow-boxing': ['boxing'], 'heavy-bag': ['boxing'],
    'battle-ropes': ['circuit'], 'battle-rope-slams': ['circuit'], 'jumping-jacks': ['home'], 'high-knees': ['home'], 'butt-kicks': ['home'], 'seal-jacks': ['home'], 'squat-thrust': ['home'], 'plank-jacks': ['home'], 'lateral-shuffle': ['home'], 'a-skips': ['home'] };
  // an exercise the person made: by its name
  const OWN = [[/\b(row|rowing|erg)\b/, ['rowerg', '500', 1]], [/\b(swim|swimming|laps)\b/, ['swimming', '100', 1]], [/\b(cycl|bik|spin|peloton)/, ['statbike', 'speed']], [/\b(rope|skip|jack|box|boxing|stair|stairs|step|stepper|zumba|dance|aerobic|hiit|class|yoga)/, ['other']], [/\bwalk/, ['walking', 'pace']], [/\b(run|jog)/, ['running', 'pace']]];
  const is = ex => !!ex && ex.track === 'time' && ex.group === 'Cardio', way = ex => WAY[ex.id] || (OWN.find(([re]) => re.test(String(ex.name || '').toLowerCase())) || [0, ['other', 'pace']])[1], far = ex => !!way(ex)[1], metres = ex => !!way(ex)[2];

  // ---------------------------------------------------------------- in words
  const secs = min => Math.round(num(min) * 60), minOf = s => Math.round(s / 60 * 10000) / 10000;
  function minText(min) { const t = secs(min), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return h ? `${h}\u00a0h${m ? ` ${m}\u00a0min` : ''}${s && !m ? ` ${s}\u00a0s` : ''}` : m ? `${m}\u00a0min${s ? ` ${s}\u00a0s` : ''}` : `${s}\u00a0s`; }
  const kmText = (km, ex) => { const v = num(km); return ex && metres(ex) ? `${n0(v * 1000)}\u00a0m` : `${+v.toFixed(2)}\u00a0km`; };
  // the pace: "6:02 a km", "24.5 km/h", "2:05 per 100 m"; '' when it can't be said
  function paceText(s, ex) {
    const w = way(ex), km = num(s.km), min = num(s.w); if (!w[1] || !(km > 0) || !(min > 0)) return '';
    if (w[1] === 'speed') return `${(km / min * 60).toFixed(1)} km/h`; const d = w[1] === '100' ? 0.1 : w[1] === '500' ? 0.5 : 1, t = Math.round(min * 60 / km * d); return t >= 3600 ? '' : `${Math.floor(t / 60)}:${p2(t % 60)} ${w[1] === 'pace' ? 'a km' : `per ${w[1]} m`}`;
  }
  // one line of it, for anybody: the distance and the time. An entry of before 1.78 had one box for "km or level": it stays in brackets
  const line = (s, ex) => [num(s.km) > 0 ? kmText(s.km, ex) : '', num(s.w) > 0 ? minText(s.w) : ''].filter(Boolean).join(' · ') + (s.km == null && num(s.r) > 0 && num(s.w) > 0 ? ` (${K.fmtW(num(s.r))})` : '');
  const words = (s, ex) => line(s, ex) || (num(s.hr) > 0 || num(s.kc) > 0 ? 'done' : 'time not entered');
  // the rest, for the person: pace, heart rate, calories
  const more = (s, ex) => [paceText(s, ex), num(s.hr) > 0 ? `${Math.round(num(s.hr))} bpm` : '', num(s.kc) > 0 ? `${n0(num(s.kc))} kcal` : ''].filter(Boolean).join(' · ');
  function sum(done, ex) {
    if (done.length < 2) return done.length ? line(done[0], ex) || '1 round' : ''; const km = done.reduce((t, s) => t + num(s.km), 0), min = done.reduce((t, s) => t + num(s.w), 0);
    return done.length <= 3 && !km ? done.map(s => line(s, ex)).filter(Boolean).join(', ') : [`${done.length} rounds`, km > 0 ? kmText(km, ex) : '', min > 0 ? minText(min) : ''].filter(Boolean).join(' · ');
  }

  // ---------------------------------------------------------------- the calories: from the speed when it is known (2024 Compendium of Physical Activities: running 12028 to 12132, walking 17151 to 17231, cycling 01010 to 01060, swimming 18240 to 18290)
  const RUN = [[6.5, 6.5], [7.5, 7.8], [8, 8.5], [9, 9], [10, 9.3], [11, 10.5], [12, 11.8], [13, 12], [14, 12.5], [15, 14.8], [18, 16.8], [19, 18.5]], WALK = [[2.5, 2.3], [3.5, 2.8], [4, 3], [5, 3.8], [6, 4.8], [6.8, 5.5], [7.5, 7], [8, 8.5]], RIDE = [[12, 4], [15, 5.8], [17.5, 6.8], [20.5, 8], [24, 10], [28.5, 12], [32, 16.8]], SWIM = [[1.8, 5.8], [2.7, 8], [4.2, 10.5]];
  const at = (T, v) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (v - a) / (b - a); } return T[T.length - 1][1]; };
  function metOf(s, ex) {
    const w = way(ex), v = num(s.km) > 0 && num(s.w) > 0 ? num(s.km) / num(s.w) * 60 : 0, by = window.Sports ? window.Sports.BY : null, sp = by && by.get(w[0]);
    if (v > 0) { if (w[0] === 'running' || w[0] === 'treadmill' || w[0] === 'walking') return v < 7.2 ? at(WALK, v) : at(RUN, v); if (w[0] === 'cycling') return at(RIDE, v); if (w[0] === 'swimming') return at(SWIM, v); }
    return sp ? sp.a[1] : w[0] === 'treadmill' ? 6 : 7;
  }
  // the same for an activity (sports.js): 0 when its speed says nothing
  const metFor = (aid, km, min) => { const v = km > 0 && min > 0 ? km / min * 60 : 0; return !v ? 0 : aid === 'running' || aid === 'walking' ? (v < 7.2 ? at(WALK, v) : at(RUN, v)) : aid === 'cycling' ? at(RIDE, v) : aid === 'swimming' ? at(SWIM, v) : 0; };
  /** What a cardio set burnt: { kcal, gross (with what the body burns at rest), est }. */
  function burn(s, ex, t) {
    const c = C(), min = num(s.w); if (!c) return { kcal: 0, gross: 0, est: 1 }; const rest = c.restPerMin ? c.restPerMin(t) * min : 0;
    if (num(s.kc) > 0) return { kcal: Math.round(num(s.kc)), gross: num(s.kc) + (s.kk === 'active' ? rest : 0), est: 0 };
    const g = min > 0 && c.estKcal ? c.estKcal(metOf(s, ex), way(ex)[0], min, t) : 0; return { kcal: Math.round(g / 5) * 5, gross: g, est: 1 };
  }
  const mine = s => s.km != null || s.hr != null || s.kc != null || !!s.cd;          // made with these boxes (what was logged before counts as it always did)
  // the cardio part of a workout: { min, gross, kcal, sets, est }, or null
  function part(x) { let o = null; for (const it of (x && x.items) || []) { if (it.skipped) continue; const ex = S.getEx(it.ex); if (!is(ex)) continue; for (const s of it.sets || []) if (s.done && mine(s)) { const b = burn(s, ex, x.start); o = o || { min: 0, gross: 0, kcal: 0, sets: 0, est: 0, km: 0, src: '' }; o.src = o.src || s.src || ''; if (num(s.km) > 0) { o.km += num(s.km); o.ex = !o.ex || o.ex === ex ? ex : 1; } o.min += num(s.w); o.gross += b.gross; o.kcal += b.kcal; o.sets++; o.est = o.est || b.est; } } if (o && o.ex && o.ex !== 1) o.say = `${kmText(o.km, o.ex)} in ${minText(Math.round(o.min))}`; if (o) delete o.ex; return o; }
  // a workout that is cardio only: what its line says in place of "1 set"
  function only(x) { const L = ((x && x.items) || []).filter(it => !it.skipped && (it.sets || []).some(s => s.done)); return L.length && L.every(it => is(S.getEx(it.ex)) && it.sets.some(s => s.done && mine(s))) ? L : null; }
  const isCd = it => !it.skipped && is(S.getEx(it.ex)) && (it.sets || []).some(s => s.done && mine(s)), itDid = it => { const ex = S.getEx(it.ex), dn = it.sets.filter(s => s.done), km = dn.reduce((t, s) => t + num(s.km), 0), min = dn.reduce((t, s) => t + num(s.w), 0); return km > 0 ? kmText(km, ex) : min > 0 ? minText(Math.round(min * 60) / 60) : ''; };
  /** How many of the ticked sets are sets (a run is not one); ok: which count, S.work leaves the warm-ups out. */
  const nSets = (x, ok) => ((x && x.items) || []).reduce((n, it) => n + (it.skipped || isCd(it) ? 0 : (it.sets || []).filter(ok || (s => s.done)).length), 0);
  /** What was done, for a line under a workout's name: "12 sets", "5.2 km", "9 sets + 2 km". */
  function did(x, ok) { const n = nSets(x, ok), L = ((x && x.items) || []).filter(isCd), c = L.map(itDid).filter(Boolean); if (!L.length) return plural(n, 'set'); if (n) return [plural(n, 'set')].concat(c.slice(0, 2)).join(' + '); return L.some(it => it.sets.some(s => s.done && num(s.km) > 0)) ? c.slice(0, 3).join(' + ') : plural(L.length, 'exercise'); }
  /** Several workouts together, a week or a month: { sets, km, min } (min: the time on cardio). */
  const all = (L, ok) => L.reduce((o, x) => { o.sets += nSets(x, ok); for (const it of (x.items || []).filter(isCd)) for (const s of it.sets) if (s.done) { o.km += num(s.km); o.min += num(s.w); } return o; }, { sets: 0, km: 0, min: 0 }), allText = o => [o.sets ? plural(o.sets, 'set') : '', o.km > 0 ? `${o.km >= 100 ? n0(o.km) : Math.round(o.km * 10) / 10} km` : o.min >= 1 && !o.sets ? `${minText(Math.round(o.min))} of cardio` : ''].filter(Boolean).join(' + ');
  // what a cardio workout is called in the phone's health app (health.js writes it there when that is on)
  const KIND = { running: 'running', walking: 'walking', cycling: 'biking', statbike: 'biking_stationary', swimming: 'swimming', rowerg: 'rowing_machine', elliptical: 'elliptical', stairs: 'stair_climbing', stepper: 'stair_machine', skipping: 'jump_rope', hiit: 'hiit', dance: 'dancing', boxing: 'boxing', skierg: 'other' };
  function typeFor(x) { const L = only(x); if (!L) return ''; if (L.length > 1) return 'mixed'; const ex = S.getEx(L[0].ex), a = way(ex)[0], t = L[0].sets.filter(s => s.done).reduce((o, s) => ({ km: o.km + num(s.km), w: o.w + num(s.w) }), { km: 0, w: 0 }); return a === 'treadmill' ? (t.km > 0 && t.w > 0 && t.km / t.w * 60 < 7.2 ? 'walking' : 'running_treadmill') : KIND[a] || 'other'; }
  // a distance the phone or the watch counted in that time: only when it can be true for this exercise (steps on an exercise bike are no distance)
  const REAL = { running: [3, 26], treadmill: [2, 26], walking: [1.5, 12], cycling: [6, 90], swimming: [0.6, 9] };
  const real = (km, min, ex) => { const r = REAL[way(ex)[0]], v = num(km) > 0 && min >= 1 ? km / min * 60 : 0; return !!r && far(ex) && v >= r[0] && v <= r[1] ? Math.round(km * 1000) / 1000 : 0; };
  /** The numbers at the top of a saved workout that was cardio only (pages166.js): [[number, name]…]; null for any other. */
  function cells(x) {
    const L = only(x); if (!L) return null; const u = v => esc(v).replace(/(\d)\u00a0?([a-z/]+)/gi, '$1<small> $2</small>'), t = L.reduce((o, it) => { for (const s of it.sets) if (s.done) { o.km += num(s.km); o.w += num(s.w); } return o; }, { km: 0, w: 0 }), one = L.length === 1 ? S.getEx(L[0].ex) : null, hr = one && L[0].sets.filter(s => s.done).length === 1 ? num(L[0].sets.find(s => s.done).hr) : 0, o = [];
    if (t.km > 0) o.push([u(one ? kmText(t.km, one) : `${r2(t.km)}\u00a0km`), 'Distance']); if (t.w > 0) o.push([esc(clockText(t.w)), 'Time']); const p = one && t.km > 0 ? paceText(t, one) : ''; if (p) o.push([esc(p.replace(/ (a|per) .*$| km\/h$/, '')) + (way(one)[1] === 'speed' ? '<small> km/h</small>' : ''), way(one)[1] === 'speed' ? 'Speed' : p.replace(/^[\d:.]+ per/, 'Per').replace(/^[\d:.]+/, 'Pace')]); if (o.length < 3 && hr > 0) o.push([`${Math.round(hr)}<small> bpm</small>`, 'Heart rate']); if (o.length < 3 && !one) o.push([String(L.length), 'Exercises']); return o.length ? o : null;
  }
  const clockText = w => { const x = secs(w), h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), s = x % 60; return h ? `${h}:${p2(m)}:${p2(s)}` : `${m}:${p2(s)}`; };
  // a workout that was cardio only is as long as the time on it: when the time is changed the workout's end follows, and the other way round
  const began = new WeakMap();          // where a workout began before a longer time pushed its start back (450 typed for 45: put right, it begins where it did)
  function lengthen(x) {
    const L = only(x); if (!L || x === D.active) return; const w = L.reduce((t, it) => t + it.sets.reduce((q, s) => q + (s.done ? num(s.w) : 0), 0), 0); if (!(w > 0)) return; const ms = Math.round(w * 60000), b = began.get(x), t0 = b && b.now === x.start ? b.was : x.start;
    x.start = Math.min(t0, Date.now() - ms); x.end = x.start + ms; delete x.paused; if (x.start < t0) began.set(x, { was: t0, now: x.start }); else began.delete(x);          // (never into the time to come: it began earlier then)
  }
  function retime(x) { const L = only(x), z = L && L.length === 1 ? L[0].sets.filter(s => s.done) : []; if (z.length !== 1 || !(S.gymMs(x) >= 1000) || Math.abs(S.gymMs(x) / 60000 - num(z[0].w)) < 0.02) return; z[0].w = String(minOf(Math.round(S.gymMs(x) / 1000))); }
  /** Against the last time (app.js compareHtml): rows of [name, words, better]. */
  function versus(a, b) {
    const out = []; for (const it of (a.items || []).filter(isCd)) {
      const jt = (b.items || []).find(q => q.ex === it.ex && isCd(q)); if (!jt) continue; const ex = S.getEx(it.ex), t = q => q.sets.filter(s => s.done).reduce((o, s) => ({ km: o.km + num(s.km), w: o.w + num(s.w) }), { km: 0, w: 0 }), x = t(it), y = t(jt), nm = only(a) && only(a).length === 1 ? '' : `${ex.name}: `;
      if (x.km > 0 && y.km > 0) { const p = paceText(x, ex), q = paceText(y, ex); out.push([`${nm}Distance`, kmText(x.km, ex) === kmText(y.km, ex) ? 'the same' : `${kmText(y.km, ex)} → ${kmText(x.km, ex)}`, x.km > y.km]); if (p && q) out.push([`${nm}${way(ex)[1] === 'speed' ? 'Speed' : 'Pace'}`, p === q ? 'the same' : `${q.replace(/ (a|per) .*$| km\/h$/, '')} → ${p}`, x.w / x.km < y.w / y.km]); }
      else if (nm && x.w > 0 && y.w > 0) out.push([`${nm}Time`, minText(x.w) === minText(y.w) ? 'the same' : `${minText(y.w)} → ${minText(x.w)}`, x.w > y.w]);
    } return out;
  }
  function rowOf(x) { const L = only(x); if (!L) return ''; const d = L.map(it => { const ex = S.getEx(it.ex), dn = it.sets.filter(s => s.done), km = dn.reduce((t, s) => t + num(s.km), 0); return km > 0 ? kmText(km, ex) : ''; }).filter(Boolean).join(' + '); const hr = L.length === 1 && L[0].sets.filter(s => s.done).length === 1 ? num(L[0].sets.find(s => s.done).hr) : 0; return [d || plural(L.length, 'exercise'), hr > 0 && !(x.hc && x.hc.avg) && !(x.shot && x.shot.avg) ? `♥ ${Math.round(hr)}` : ''].filter(Boolean).join(' · '); }

  // ---------------------------------------------------------------- the boxes. key: '3_0' (exercise 3, round 0) in a workout, 'dn' in the sheet
  const box = (key, k, label, v, suf, ph, mode) => A.fl({ id: `cd${key}_${k}`, label, kind: 'num', mode, value: v, suffix: suf, ph: ph || '0', attrs: `data-cd="${k}" data-ck="${key}" min="0" autocomplete="off"${k === 'm' ? ' aria-label="Minutes"' : k === 's' ? ' aria-label="Seconds"' : ''}` });
  function boxes(s, ex, key, t) {
    const x = secs(s.w), got = has(s.w) && x > 0, h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), c = x % 60, est = got ? burn(Object.assign({}, s, { kc: '' }), ex, t) : null;
    return `<div class="cd8-l" id="cdl${key}">Time</div><div class="cd8-3 fl-grid" role="group" aria-labelledby="cdl${key}">${box(key, 'h', 'Hours', got && h ? h : '', '', '0', 'numeric')}${box(key, 'm', 'Min', got ? m : '', '', '0', 'numeric')}${box(key, 's', 'Sec', got && c ? c : '', '', '0', 'numeric')}</div>
      <div class="cd8-2 fl-grid">${far(ex) ? box(key, 'km', 'Distance', num(s.km) > 0 ? (metres(ex) ? Math.round(num(s.km) * 1000) : r2(num(s.km))) : '', metres(ex) ? 'm' : 'km') : ''}${box(key, 'hr', 'Heart rate', num(s.hr) > 0 ? Math.round(num(s.hr)) : '', 'bpm', 'Average', 'numeric')}${box(key, 'kc', 'Calories', num(s.kc) > 0 ? Math.round(num(s.kc)) : '', 'kcal', est && est.kcal ? `≈ ${n0(est.kcal)}` : 'Optional', 'numeric')}</div>
      <p class="cd8-p" id="cdp${key}" role="status">${paceLine(s, ex)}</p>`;
  }
  // the pace, or what can't be right
  const LIM = { running: 26, treadmill: 26, walking: 12, cycling: 90, statbike: 90, swimming: 9, rowerg: 26, elliptical: 30, other: 90 };
  function paceLine(s, ex) {
    const km = num(s.km), min = num(s.w), v = km > 0 && min > 0 ? km / min * 60 : 0, l = LIM[way(ex)[0]] || 90; if (v > l) return `<span class="cd8-w">That is ${Math.round(v)} km an hour. Check the ${metres(ex) ? 'metres' : 'kilometres'} and the time.</span>`;
    if (num(s.hr) > 0 && (num(s.hr) < 40 || num(s.hr) > 230)) return '<span class="cd8-w">Check the heart rate.</span>'; const p = paceText(s, ex); return p ? `<b>${p}</b>` : '';
  }
  // what is in the boxes goes on the set at once, so nothing typed is ever lost
  function read(key, s, ex) {
    const v = k => { const e = $(`#cd${key}_${k}`); return e ? e.value.trim() : null; }, pos = k => { const x = num(v(k)); return x > 0 ? x : 0; }, t = pos('h') * 3600 + pos('m') * 60 + pos('s'); s.w = t > 0 ? String(minOf(t)) : '';
    if (v('km') != null) { const km = pos('km') / (metres(ex) ? 1000 : 1); if (km > 0) { s.km = Math.round(km * 1000) / 1000; s.r = String(r2(km)); } else { if (s.km != null) s.r = ''; delete s.km; } }          // (an entry of before 1.78 keeps its "km or level")
    for (const k of ['hr', 'kc']) { const x = Math.round(pos(k)); if (x > 0) { if (s[k] !== x && k === 'kc') delete s.kk; if (s[k] !== x && k === 'hr') delete s.hrx; s[k] = x; } else { delete s[k]; if (k === 'kc') delete s.kk; else delete s.hrx; } } s.cd = 1;
  }
  const curOf = key => { if (key === 'dn') return T ? { s: T.s, ex: S.getEx(T.ex), t: T.t0() } : null; const cs = A.curSession(), [i, r] = key.split('_').map(Number), it = cs && cs.items[i], s = it && it.sets[r]; return s ? { cs, it, s, ex: S.getEx(it.ex), i, r, t: cs.start } : null; };
  document.addEventListener('input', e => {
    const t = e.target, key = t && t.dataset && t.dataset.ck; if (!key) return; const o = curOf(key); if (!o) return; read(key, o.s, o.ex); const p = $(`#cdp${key}`); if (p) p.innerHTML = paceLine(o.s, o.ex);
    const k = $(`#cd${key}_kc`); if (k) { const est = num(o.s.w) > 0 ? burn(Object.assign({}, o.s, { kc: '' }), o.ex, o.t) : null; k.placeholder = est && est.kcal ? `≈ ${n0(est.kcal)}` : 'Optional'; } if (o.cs && o.cs !== D.active) lengthen(o.cs); if (key !== 'dn') S.save();
  });
  // 90 typed as minutes becomes 1 h 30, 75 seconds 1 min 15
  document.addEventListener('change', e => { const t = e.target, key = t && t.dataset && t.dataset.ck; if (!key || !/^[hms]$/.test(t.dataset.cd)) return; const o = curOf(key); if (!o) return; const x = secs(o.s.w), q = k => $(`#cd${key}_${k}`), h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), s = x % 60; if (num(q('m').value) > 59 || num(q('s').value) > 59 || num(t.value) % 1) { q('h').value = h || ''; q('m').value = x ? m : ''; q('s').value = s || ''; } });

  // ---------------------------------------------------------------- from the watch's app, and from a screenshot
  let shot = null;          // { key, busy, err }
  const helpers = (key, ex, t0, t1) => {
    const L = B() && B().near ? B().near(ex, t0, t1, key === 'dn' ? T && T.s.hid : '') : [], z = shot && shot.key === key ? shot : null;
    return `${L.length ? `<div class="cd8-h" role="group" aria-label="From ${esc(B().where())}"><span class="cd8-l">From ${esc(B().where())}</span>${L.map(x => `<button type="button" class="cd8-hb" data-act="cdPick" data-ck="${key}" data-h="${esc(x.id)}">${ic('heart-pulse', 20, 2)}<span><b>${esc(x.name)}</b><small>${esc(x.line)}</small></span></button>`).join('')}</div>` : ''}
      ${z && z.busy ? `<div class="cd8-r" role="status">${A.aiWait ? A.aiWait('Reading your screenshot…') : 'Reading your screenshot…'}</div>` : `${z && z.err ? `<p class="cd8-w" role="alert">${esc(z.err)}</p>` : ''}<button type="button" class="n-link cd8-s1" data-act="cdShot" data-ck="${key}">${ic('camera', 20, 2)}<span>Add a screenshot of your watch or app</span></button>`}${I8() ? I8().link(() => again(key)) : ''}`;
  };
  // numbers from outside: they fill the empty boxes, and those they filled before
  function fill(s, o, ex, all) {
    const put = (k, v) => { if (v > 0 && (all || !has(s[k]) || !(num(s[k]) > 0))) { s[k] = v; return 1; } return 0; }; let n = 0; if (o.min > 0 && (all || !(num(s.w) > 0))) { s.w = String(minOf(Math.round(o.min * 60))); n++; }
    if (far(ex) && put('km', Math.round(num(o.km) * 1000) / 1000)) { s.r = String(r2(s.km)); n++; } n += put('hr', Math.round(num(o.hr))); if (num(o.hrx) > 0 && s.hr === Math.round(num(o.hr))) s.hrx = Math.round(num(o.hrx)); if (put('kc', Math.round(num(o.kc)))) { n++; if (o.kk) s.kk = o.kk; else delete s.kk; } s.cd = 1; if (o.src) s.src = o.src; return n;
  }
  // the same into the boxes on the screen, where one is still empty (nothing is drawn again: somebody is typing)
  function show(key, s, ex) { const put = (k, v) => { const e = $(`#cd${key}_${k}`); if (e && !e.value && e !== document.activeElement && v > 0) e.value = v; }; put('km', num(s.km) > 0 ? (metres(ex) ? Math.round(num(s.km) * 1000) : r2(num(s.km))) : 0); put('hr', Math.round(num(s.hr))); put('kc', Math.round(num(s.kc))); const p = $(`#cdp${key}`); if (p) p.innerHTML = paceLine(s, ex); }
  // the boxes are open: is there anything new in the phone's health app that fits? (drawn when there is, unless somebody is typing)
  function peek(key) {
    const b = B(), o = curOf(key); if (!b || !b.look || !b.ready || !b.ready() || !o) return; const ids = () => b.near(o.ex, o.t - 6 * 3600000, Date.now(), '').concat(I8() ? I8().forEx(o.ex, new Date().setHours(0, 0, 0, 0), Date.now()) : []).map(x => x.id).join(), had = ids();
    b.look().then(() => { if (ids() === had || curOf(key) == null || curOf(key).s !== o.s || A.top().name !== 'session' || /^cd\d/.test((document.activeElement || {}).id || '')) return; A.rerender(); });
  }
  const again = key => { if (key === 'dn') sheet(); else { S.save(true); A.rerender(); } };
  // ---------------------------------------------------------------- 1.80: "I see a run in your health data" (import180.js), before anything is typed
  const I8 = () => window.Import180, bare = s => !num(s.w) && !num(s.km) && !num(s.hr) && !num(s.kc);
  function offer(key, ex, s, t0, t1) { const i = I8(); if (!i || !bare(s)) return ''; const k = key === 'dn' ? `dn:${ex.id}:${T.day}` : `it:${(A.curSession() || {}).start}:${key}`; return i.card(k, i.forEx(ex, t0, t1), { ex, here: 'Use it here', back: () => again(key), take: x => take(key, x) }); }
  // the one from the watch as it is, saved at once
  async function take(key, x) {
    const o = curOf(key); if (!o) return; const y = await B().full(x), q = curOf(key); if (!q || q.s !== o.s) return; fill(o.s, y, o.ex, true); o.s.hid = x.id;
    if (key === 'dn') { T.day = ymd(x.s); T.at = hm(x.s); T.set = 1; T.app = y.app || ''; sheet(); ACT.dnSave(); return; } S.save(true); ACT.cdOk({ dataset: { si: String(o.i), ri: String(o.r) } }); if (A.top().name === 'session') A.rerender();
  }
  ACT.cdPick = el => { const key = el.dataset.ck, o = curOf(key), x = B() && B().get(el.dataset.h); if (!o || !x) return; el.disabled = true; B().full(x).then(y => { if (curOf(key) == null || curOf(key).s !== o.s) return; fill(o.s, y, o.ex, true); o.s.hid = x.id; if (key === 'dn') { T.day = ymd(x.s); T.at = hm(x.s); T.set = 1; T.app = y.app || ''; } again(key); }); };
  ACT.cdShot = async el => {
    const key = el.dataset.ck, o = curOf(key), F = window.Food, c = C(); if (!o || !F || !F.pickPhotos || !c || !c.readWorkout || (shot && shot.busy)) return; const pics = await F.pickPhotos({ max: 5, limit: 5, side: 1500, q: 0.85 }); if (!pics.length || !curOf(key) || curOf(key).s !== o.s) return;
    shot = { key, busy: true, err: '' }; again(key); let r = null, err = '';
    try { r = await c.readWorkout(pics.map(x => x.big), `${o.ex.name}, ${new Date(o.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}${num(o.s.w) > 0 ? `, about ${Math.round(num(o.s.w))} min` : ''}`); } catch (e) { err = String((e && e.message) || '').replace(/(For now, |, or )?type the calories[^.]*\.?/i, m => (/^, or/i.test(m) ? ', or type the numbers.' : 'You can type the numbers.')) || 'The screenshot couldn’t be read. You can type the numbers.'; }
    const w = r && r.workout ? c.shotOf(r.workout, pics.length) : null; if (!w && !err) err = 'No numbers could be read in that. Try the summary page of your watch’s app, or type them.'; shot = err ? { key, busy: false, err } : null; const q = curOf(key); if (!q || q.s !== o.s) { shot = null; return; }
    if (w) { if (is(o.ex)) { const n = fill(q.s, { min: w.mins, km: w.km, hr: w.avg, hrx: w.max, kc: w.kcal, kk: w.kind, src: 'shot' }, o.ex, true); if (key === 'dn') T.shot = w; toast(n ? 'Read. Check the numbers' : 'Nothing new was in it'); } else if (key === 'dn') { T.shot = w; if (w.mins > 0) T.min = String(Math.round(w.mins)); toast('Read. Check the numbers'); } } again(key);
  };

  // ---------------------------------------------------------------- in a workout
  const W6 = () => window.Work166, solo = a => !!a && a === D.active && a.items.filter(x => !x.skipped).length === 1;
  function row(s, i, r, it, ex) {
    const m = more(s, ex), t = it.sets.length > 1 ? `Round ${r + 1}` : 'Done', a = `data-si="${i}" data-ri="${r}"`;
    return `<div class="cd8-row${s.done ? ' done' : ''}"><button type="button" class="ok" data-act="setDone" ${a} aria-label="${s.done ? `${t} is ticked. Tap to untick it` : `Tick ${t.toLowerCase()}`}">${s.done ? A.tick162 : ''}</button><button type="button" class="cd8-n" data-act="setOpen" ${a} aria-label="${t}: ${esc(words(s, ex))}${m ? `, ${esc(m)}` : ''}. Change it"><b>${it.sets.length > 1 ? `${r + 1}. ` : ''}${esc(words(s, ex))}</b>${m ? `<span>${esc(m)}</span>` : ''}</button></div>`;
  }
  // the boxes with what goes with them. In a saved workout, or one that is ticked: Save closes them
  function panel(s, i, r, it, ex, o) {
    const key = `${i}_${r}`, a = `data-si="${i}" data-ri="${r}"`, cs = A.curSession(), t1 = o.edit ? (cs.end || cs.start) : Date.now(), t0 = o.edit ? cs.start : cs.start - 6 * 3600000;
    return `<div class="cd8">${it.sets.length > 1 ? `<div class="cd8-t">Round ${r + 1}</div>` : ''}${boxes(s, ex, key, cs.start)}${helpers(key, ex, t0, t1)}
      ${s.done || o.edit ? `<button type="button" class="btn block" data-act="${s.done ? 'setClose' : 'cdOk'}" ${a}>${ic('check', 20, 2.4)}<span>${s.done ? 'Save' : 'Done'}</span></button>` : `<button type="button" class="btn primary block" data-act="cdOk" ${a}>${ic('check', 20, 2.6)}<span>${solo(cs) ? 'Save it' : 'Done'}</span></button>`}
      ${it.sets.length > 1 ? `<button type="button" class="n-link cd8-x" data-act="cdDrop" ${a}>Remove this round</button>` : ''}</div>`;
  }
  // nothing logged yet: the question, the clock, or the boxes
  function now(s, i, r, it, ex, o) {
    const t = K.exMs(it), a = `data-i="${i}" data-si="${i}" data-ri="${r}"`, watch = B() && B().ready && B().ready() ? 'Your heart rate comes in from your watch after you stop.' : 'You add the distance and the heart rate after you stop.';
    if (it.run && !it.cd) return `<div class="cd8 cd8-c"><div class="cd8-clock sx-timer" data-i="${i}" role="timer" aria-label="Time on ${esc(ex.name)}">${K.fmtTimer(t)}</div><p class="cd8-p">${far(ex) || B() ? watch : 'Stop when you are done.'}</p><div class="cd8-b"><button type="button" class="btn" data-act="cdPause" ${a}>${ic('pause', 20, 2.2)}<span>Pause</span></button><button type="button" class="btn primary" data-act="cdStop" ${a}>${ic('check', 20, 2.6)}<span>Stop</span></button></div></div>`;
    if (!it.cd && t >= 1000) return `<div class="cd8 cd8-c"><div class="cd8-clock off">${K.fmtTimer(t)}</div><p class="cd8-p">Paused</p><div class="cd8-b"><button type="button" class="btn" data-act="cdStop" ${a}>${ic('check', 20, 2.4)}<span>Stop here</span></button><button type="button" class="btn primary" data-act="cdTrack" ${a}>${ic('play', 20, 1.6)}<span>Carry on</span></button></div></div>`;
    if (!it.cd && !num(s.w)) return `<div class="cd8 cd8-q"><p class="cd8-p">Do you want to track it, or have you already done it?</p><div class="cd8-b"><button type="button" class="btn" data-act="cdHave" ${a}>${ic('check', 20, 2.4)}<span>Already done</span></button><button type="button" class="btn primary" data-act="cdTrack" ${a}>${ic('play', 20, 1.6)}<span>Track it now</span></button></div></div>`;
    // a plan's "10 minutes, easy": the time is there, one tap ticks it
    if (!it.cd) return `<div class="cd8 cd8-q"><p class="cd8-p">${esc(minText(s.w))}, as planned</p><div class="cd8-b"><button type="button" class="btn" data-act="cdHave" ${a}>Change it</button><button type="button" class="btn" data-act="cdTrack" ${a}>${ic('play', 20, 1.6)}<span>Track it</span></button></div><button type="button" class="btn primary block" data-act="cdOk" ${a}>${ic('check', 20, 2.6)}<span>Done</span></button></div>`;
    const cs = A.curSession(), im = cs === D.active ? offer(`${i}_${r}`, ex, s, new Date(cs.start).setHours(0, 0, 0, 0), Date.now()) : ''; if (im) return `<div class="cd8">${im}</div>`;
    return panel(s, i, r, it, ex, o);
  }
  function body(it, i, ex, o) {
    const ci = o.edit ? W6().manIdx(it) : W6().curIdx(it), left = it.sets.some(s => !s.done); let h = '<div class="cd8-s">';
    it.sets.forEach((s, r) => { if (r === ci) h += s.done || o.edit ? panel(s, i, r, it, ex, o) : now(s, i, r, it, ex, o); else if (s.done || o.edit) h += row(s, i, r, it, ex); });
    return `${h}</div><div class="actions nact s9-act">${!left || o.edit ? `<button type="button" class="n-link" data-act="cdRound" data-i="${i}">${ic('plus', 18, 2.2)}<span>Another round</span></button>` : ''}${it.fin ? `<button type="button" class="n-link" data-act="goBackTo" data-i="${i}"><span>Go back to it</span></button>` : ''}</div>`;
  }
  const itemAt = el => { const cs = A.curSession(), i = +(el.dataset.i != null ? el.dataset.i : el.dataset.si), it = cs && cs.items[i]; return { cs, it, i, ex: it && S.getEx(it.ex), r: el.dataset.ri != null ? +el.dataset.ri : 0 }; };
  ACT.cdTrack = el => { const { it, i } = itemAt(el); if (!it) return; delete it.cd; if (!it.t0) it.t0 = Date.now(); ACT.sxStart({ dataset: { i: String(i) } }); };
  ACT.cdPause = el => { const { it } = itemAt(el); if (!it || !it.run) return; it.ms = (it.ms || 0) + (Date.now() - it.run); it.run = null; it.open = true; S.saveRun(); A.rerender(); };
  ACT.cdHave = el => { const { it, i, r } = itemAt(el); if (!it) return; it.cd = 1; it.open = true; S.save(true); A.rerender(); peek(`${i}_${r}`); };
  // the clock stops: its time is in the box; the heart rate is asked from the watch at once (it may only arrive when the watch syncs: bring178.js looks again later)
  function stop(it, s) { if (it.run) { it.ms = (it.ms || 0) + (Date.now() - it.run); it.run = null; } const t = Math.round(K.exMs(it) / 1000); if (t > 0) s.w = String(minOf(t)); s.cd = 1; s.t0 = it.t0 || Date.now() - K.exMs(it); s.t1 = Date.now(); it.cd = 1; it.open = true; }
  ACT.cdStop = el => { const { it, r, cs, i } = itemAt(el), s = it && it.sets[r]; if (!s) return; stop(it, s); S.save(true); A.rerender(); if (B() && B().heart) B().heart(s.t0, s.t1).then(o => { if (!o || cs !== D.active || !it.sets.includes(s)) return; const ex = S.getEx(it.ex); if (!fill(s, { km: real(o.km, num(s.w), ex), hr: o.hr, hrx: o.hrx, kc: o.kc, kk: o.kk }, ex)) return; S.save(true); if (A.top().name !== 'session') return; if (!/^cd\d/.test((document.activeElement || {}).id || '')) A.rerender(); else show(`${cs.items.indexOf(it)}_${it.sets.indexOf(s)}`, s, ex); }); peek(`${i}_${r}`); };
  ACT.cdOk = el => {
    const { cs, it, i, r, ex } = itemAt(el), s = it && it.sets[r]; if (!s) return; if ($(`#cd${i}_${r}_m`)) read(`${i}_${r}`, s, ex); if (it.run) stop(it, s);
    if (!(num(s.w) > 0) && !(num(s.km) > 0)) { A.fieldErrs([[`cd${i}_${r}_m`, far(ex) ? 'Type the time, or the distance.' : 'Type the time.']]); return; }
    delete it.cd; delete it.t0; if (cs === D.active && !A.inEdit()) it.sets = it.sets.filter(x => x.done || x === s); const alone = solo(cs) && !A.inEdit() && it.sets.length === 1;
    if (!s.done) ACT.setDone({ dataset: { si: String(i), ri: String(it.sets.indexOf(s)) } }); if (alone && D.active === cs) A.saveSession(late(cs, it, s));
  };
  // one exercise only, and typed as already done: the workout takes the time that was typed, up to now
  // (its end; 0 = now)
  function late(cs, it, s) { const ms = num(s.w) * 60000, x = s.hid && B() ? B().get(s.hid) : null; if (x && x.s < cs.start) { cs.start = x.s; delete cs.paused; delete cs.pauseAt; cs.after = 1; return x.e; } if (s.t1 > cs.start && ms > 0) { const e = Math.min(Date.now(), s.t1), p = e - cs.start - ms; delete cs.pauseAt; if (p >= 0) cs.paused = p; else { cs.start = e - ms; delete cs.paused; } return e; } if (!(s.t1 > 0) && ms > 60000 && S.liveMs(cs) < ms * 0.8) { cs.start = Date.now() - ms; delete cs.paused; cs.after = 1; } return 0; }
  ACT.cdRound = el => { const { it, cs } = itemAt(el); if (!it) return; const s = { w: '', r: '', done: false }; it.sets.push(s); if (cs === D.active && !A.inEdit()) { it.fin = false; delete it.finAt; it.cd = 1; it.ms = it.ms || 0; } it.open = true; S.save(true); if (A.inEdit() && ACT.setOpen) { ACT.setOpen({ dataset: { si: String(cs.items.indexOf(it)), ri: String(it.sets.length - 1) } }); return; } A.rerender(); };
  ACT.cdDrop = el => { const { it, i, r } = itemAt(el), s = it && it.sets[r]; if (!s || it.sets.length < 2) return; it.sets.splice(r, 1); delete it.cd; S.save(true); A.rerender(); if (window.Motion && window.Motion.undoToast) window.Motion.undoToast('Round removed', () => { const c = A.curSession(); if (!c || c.items[i] !== it) return; it.sets.splice(r, 0, s); S.save(true); A.rerender(); }); };
  // ticked from the lock screen, a widget or by voice while its clock runs: the clock's time is what was done
  function ticking(it, s) { if (!it || !s || s.done || num(s.w) > 0) return; const ex = S.getEx(it.ex); if (!is(ex) || !(K.exMs(it) >= 1000)) return; s.w = String(minOf(Math.round(K.exMs(it) / 1000))); s.cd = 1; s.t0 = it.t0 || Date.now() - K.exMs(it); s.t1 = Date.now(); delete it.cd; delete it.t0; }
  // Finish with a clock still running, or stopped and not ticked: it counts, with the time it has
  const fin0 = ACT.finish;
  ACT.finish = function (el) {
    const a = D.active; if (a && !A.inEdit()) { const open = a.items.filter(it => !it.skipped && is(S.getEx(it.ex)) && !it.fin && it.sets.some(s => !s.done) && (K.exMs(it) >= 30000 || it.sets.some(s => !s.done && (num(s.km) > 0 || (it.cd && num(s.w) > 0)))));
      if (open.length === 1 && solo(a) && !open[0].cd) { const it = open[0], s = it.sets.find(x => !x.done); stop(it, s); S.save(true); A.rerender(); toast(far(S.getEx(it.ex)) ? 'Stopped. Add the distance if you know it, then save' : 'Stopped. Check it, then save'); return; }
      for (const it of open) { const i = a.items.indexOf(it), s = it.sets.find(x => !x.done); if (it.run || !(num(s.w) > 0)) stop(it, s); delete it.cd; delete it.t0; it.sets = it.sets.filter(x => x.done || x === s); ACT.setDone({ dataset: { si: String(i), ri: String(it.sets.indexOf(s)) } }); if (solo(a) && it.sets.length === 1 && D.active === a) { A.saveSession(late(a, it, s)); return; } } }
    return fin0 ? fin0.apply(this, arguments) : undefined;
  };

  // ---------------------------------------------------------------- "I've already done it", for every exercise
  let T = null; const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }, hm = t => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; }, when = () => { const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(T.day || ''), b = /^(\d{1,2}):(\d{2})/.exec(T.at || ''); return a ? new Date(+a[1], +a[2] - 1, +a[3], b ? +b[1] : 12, b ? +b[2] : 0).getTime() : Date.now(); };
  const TY = () => window.Typed175, dayWord = v => (window.After175 && window.After175.dayWord ? window.After175.dayWord(v) : 'Day');
  function open(id) { const ex = S.getEx(id); if (!ex) return; const t = Math.floor((Date.now() - 45 * 60000) / 300000) * 300000; T = { ex: id, day: ymd(t), day0: ymd(Date.now()), at: hm(t), s: { w: '', r: '', done: false }, txt: '', min: '', shot: null, app: '', t0: when }; shot = null; if (I8()) I8().reset(`dn:${id}:`); if (B() && B().look) { const ids = () => B().near(ex, t - 7 * 864e5, Date.now(), '').map(x => x.id).join(), had = ids(); B().look().then(n => { if (T && T.ex === id && (n || ids() !== had) && !/^(cddn|dn)/.test((document.activeElement || {}).id || '')) sheet(); }); } sheet(); }
  // "Started at" for today, as long as nobody has touched it: now, less the time that was typed
  function follow() {
    if (!T || T.set || T.day0 !== ymd(Date.now())) return; const min = is(S.getEx(T.ex)) ? num(T.s.w) : num(T.min), t = min > 0 ? Date.now() - Math.ceil(min) * 60000 : Math.floor((Date.now() - 45 * 60000) / 300000) * 300000, d = ymd(t), h = hm(t); if (d === T.day && h === T.at) return; T.day = d; T.at = h; const a = $('#dnAt'), b = $('#dnDay'); if (a) a.value = h; if (b) { b.value = d; const l = document.querySelector('label[for="dnDay"]'); if (l) l.textContent = dayWord(d); }          // (past midnight the start can fall on the day before)
  }
  // what the typed sets were understood as
  function typed(ex) { const y = TY(); if (!y || !T.txt.trim()) return { h: '', sets: null }; const p = y.parse(T.txt, ex); return p.sets ? { sets: p.sets, h: `<p class="cd8-p"><b>${esc(y.short(p.sets, ex))}</b></p>` } : { sets: null, h: `<p class="cd8-w">${y.why ? y.why(p, ex) : 'That can’t be read yet.'}</p>` }; }
  function sheet() {
    if (!T) return; const ex = S.getEx(T.ex), c = is(ex), o = T, eg = TY() && TY().egOf ? TY().egOf(ex) : '60 x 8, 8, 6', live = !!D.active && T.day === ymd(Date.now()) && !o.edit, sc = $('#sheet .panel'), y = sc && !$('#sheet').classList.contains('hidden') && $('#dn8') ? sc.scrollTop : 0;
    const im = c && !o.edit ? offer('dn', ex, T.s, new Date(when()).setHours(0, 0, 0, 0) - (T.set ? 0 : 864e5), new Date(when()).setHours(24, 0, 0, 0)) : ''; if (im) { A.openSheet(`<h2>${esc(ex.name)}</h2><div id="dn8">${im}</div>`, null, () => { if (T === o) { T = null; shot = null; } }); T = o; return; }
    A.openSheet(`<h2>${esc(ex.name)}</h2><p class="small muted">${o.edit ? 'Change what isn’t right.' : 'Already done. Type it, or bring it in.'}</p><div id="dn8"><div class="cd8-2 cd8-w2 fl-grid">${A.fl({ id: 'dnDay', label: dayWord(T.day), kind: 'date', value: T.day, attrs: `max="${ymd(Date.now())}" min="2000-01-01"` })}${A.fl({ id: 'dnAt', label: 'Started at', kind: 'time', value: T.at })}</div>
      ${c ? boxes(T.s, ex, 'dn', when()) : `<div class="cd8-l">What you did</div>${A.fl({ id: 'dnTxt', label: 'Your sets', value: T.txt, ph: eg, attrs: 'autocomplete="off" autocapitalize="off" enterkeyhint="done" maxlength="200"' })}<div id="dnSaid">${typed(ex).h || `<p class="cd8-p">Like ${esc(eg)}</p>`}</div><div class="cd8-2 fl-grid">${A.fl({ id: 'dnMin', label: 'How long', kind: 'num', mode: 'numeric', value: T.min, suffix: 'min', ph: 'Optional' })}</div>${T.shot ? `<p class="cd8-p">${esc([T.shot.avg ? `${T.shot.avg} bpm on average` : '', T.shot.kcal ? `${n0(T.shot.kcal)} kcal` : '', T.shot.app ? `from ${T.shot.app}` : ''].filter(Boolean).join(' · '))}</p>` : ''}`}
      ${helpers('dn', ex, new Date(when()).setHours(0, 0, 0, 0), new Date(when()).setHours(24, 0, 0, 0))}${live ? '<p class="cd8-p">It goes into the workout that is running.</p>' : ''}
      <div class="row mt16"><button type="button" class="btn grow" data-act="closeSheet">Cancel</button><button type="button" class="btn primary grow" id="dnGo" data-act="dnSave">${live ? 'Add it' : 'Save'}</button></div></div>`, null, () => { if (T === o) { T = null; shot = null; if (o.edit && o.edit.then) setTimeout(() => { if (T !== o) o.edit.then(); }, 0); } });          // (drawn again: T is o again by then)
    T = o; const p = $('#sheet .panel'); if (p && y) p.scrollTop = y;
  }
  document.addEventListener('input', e => { if (!T || !e.target) return; const id = e.target.id; if (id === 'dnTxt') { T.txt = e.target.value; const s = $('#dnSaid'); if (s) s.innerHTML = typed(S.getEx(T.ex)).h || `<p class="cd8-p">Like ${esc(TY() && TY().egOf ? TY().egOf(S.getEx(T.ex)) : '60 x 8, 8, 6')}</p>`; } else if (id === 'dnMin') { T.min = e.target.value; follow(); } else if (id === 'dnAt') { T.at = e.target.value; T.set = 1; } else if (/^cddn_[hms]$/.test(id)) follow(); });
  document.addEventListener('change', e => { if (!T || !e.target || e.target.id !== 'dnDay') return; if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { T.day = e.target.value; T.set = 1; sheet(); if (B() && B().look) B().look(when()).then(n => { if (n && T) sheet(); }); } });
  ACT.dnOpen = el => open(el.dataset.id);
  /** 1.80: the numbers of a saved run or ride, typed again (a tap on a total on the page after it). then: what to show afterwards. False when it is more than one round. */
  function change(x, then) {
    const L = only(x), it = L && L.length === 1 ? L[0] : null, z = it ? it.sets.filter(s => s.done) : []; if (z.length !== 1 || !S.getEx(it.ex)) return false;
    T = { ex: it.ex, day: ymd(x.start), day0: ymd(Date.now()), at: hm(x.start), set: 1, s: Object.assign({}, z[0]), txt: '', min: '', shot: null, app: '', t0: when, edit: { x, s: z[0], then } }; shot = null; sheet(); return true;
  }
  const KEEP = ['w', 'r', 'km', 'hr', 'hrx', 'kc', 'kk', 'src', 'hid', 'cd'];
  function changed(o, t, min) {
    const { x, s, then } = o.edit; if (!D.sessions.includes(x)) { A.closeSheet(); return; } const was = JSON.stringify(x), leave = () => { const v = A.VIEWS.sessionEdit; if (v && v.leave) v.leave({ id: x.id }); else S.save(true); };
    for (const k of KEEP) if (o.s[k] != null && o.s[k] !== '') s[k] = o.s[k]; else if (k === 'w' || k === 'r') s[k] = ''; else delete s[k]; const w0 = x.start, e0 = x.end || x.start; x.start = t; if (min > 0) { x.end = t + Math.round(min * 60000); delete x.paused; } else x.end = t + (e0 - w0); x.after = 1; if (window.After175 && window.After175.moved && (x.start !== w0 || x.end !== e0)) window.After175.moved(x, w0, e0);
    A.closeSheet(); leave(); A.rerender(); const m = `Changed: ${line(s, S.getEx(o.ex)) || x.dayName}`, undo = () => { if (!D.sessions.includes(x)) return; const q = JSON.parse(was); for (const k of Object.keys(x)) if (!(k in q)) delete x[k]; Object.assign(x, q); leave(); A.rerender(); if (then && $('#finHero')) then(); }; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(m, undo); else toast(m);
  }
  ACT.dnSave = () => {
    if (!T) return; const ex = S.getEx(T.ex), c = is(ex), t = when(), bad = []; let sets = null, min = 0;
    if (t > Date.now() + 60000) bad.push(['dnAt', 'That is still to come. Check the time.']);
    if (c) { read('dn', T.s, ex); min = num(T.s.w); if (!(min > 0) && !(num(T.s.km) > 0)) bad.push(['cddn_m', far(ex) ? 'Type the time, or the distance.' : 'Type the time.']); else sets = [Object.assign({}, T.s, { done: true })]; }
    else { const p = typed(ex); if (!p.sets) { const e = document.createElement('div'), h = $('#dnSaid'); e.innerHTML = p.h; bad.push(['dnTxt', e.textContent || 'Type what you did.']); if (h && p.h) h.innerHTML = ''; } else {          // (the hint under the box becomes its message: one line, not two)
      sets = p.sets.map(s => ({ w: s.w === '' ? '' : String(s.w), r: s.r === '' ? '' : String(s.r), done: true })); min = num(T.min); } if (num(T.min) > 720) bad.push(['dnMin', 'Check how long it took.']); }
    if (!bad.length && min > 0 && t + min * 60000 > Date.now() + 5 * 60000) bad.push(['dnAt', `${minText(Math.round(min))} from then isn’t over yet. Check the time.`]);
    if (bad.length) { A.fieldErrs(bad); return; } const o = T, a = D.active, live = !!a && o.day === ymd(Date.now()); if (o.edit) { changed(o, t, min); return; }
    if (live) { let it = a.items.find(x => x.ex === ex.id && !x.sets.some(s => s.done)); if (!it) { it = { ex: ex.id, sets: [], skipped: false, ms: 0 }; a.items.push(it); } it.sets = sets; it.skipped = false; it.fin = true; it.finAt = Date.now(); it.open = false; delete it.run; delete it.cd; S.save(true); A.closeSheet(); A.rerender(); toast(`${ex.name} is in this workout, ticked`); return; }
    const long = min > 0 ? min : c ? 0 : Math.max(5, sets.length * 3), x = { id: S.uid(), dayId: '', dayName: ex.name.replace(/ — .*$/, '').slice(0, 60), start: t, end: Math.min(Date.now(), t + Math.max(1, long) * 60000), keep: true, after: 1, items: [{ ex: ex.id, sets, skipped: false, ms: 0 }] }; if (o.shot && !c) x.shot = o.shot; if (o.shot && c && o.shot.zones) x.shot = o.shot;
    T = null; A.closeSheet(); const had = o.s.hid && B() && B().used ? B().used(o.s.hid) : []; A.addSession(x); A.rerender(); const said = c ? line(sets[0], ex) : A.setsSummary(sets, ex);
    const m = `Saved: ${x.dayName}${said ? `, ${said}` : ''}`; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(m, () => { const i = D.sessions.indexOf(D.sessions.find(z => z.id === x.id)); if (i < 0) return; D.sessions.splice(i, 1); if (A.dropped) A.dropped(x); if (had.length) D.sports.push(...had.filter(y => !D.sports.some(z => z.id === y.id))); S.save(true); A.rerender(); }); else toast(m);
  };

  // ---------------------------------------------------------------- an exercise's own page: its records and its line over time
  const allOf = id => { const out = []; for (const r of S.sessionsFor(id)) for (const s of r.sets) if (r.session.keep !== false) out.push({ s, t: r.session.start, id: r.session.id }); const L = B() && B().logged ? B().logged(id) : []; return out.concat(L).sort((a, b) => a.t - b.t); };          // (what came in from the phone's health app too)
  function records(ex) {
    const L = allOf(ex.id), best = (f, less) => { let m = null; for (const x of L) { const v = f(x.s); if (v > 0 && (!m || (less ? v < m.v : v > m.v))) m = { v, x }; } return m; }, rows = [], P8 = window.Own180 && ex.id === 'outdoor-run' ? window.Own180.runs() : { far: 0, t5: 0, km: 0 }, far1 = best(s => num(s.km)), long = best(s => num(s.w)), w = way(ex), quick = w[1] ? best(s => (num(s.km) >= (metres(ex) ? 0.1 : 1) && num(s.w) > 0 ? num(s.w) / num(s.km) : 0), true) : null, day = t => `<span class="xs dim">· ${t === 1 ? 'before GymDay' : A.fmtDate(t)}</span>`;
    // 1.80: the best from before GymDay stands where it beats what is logged; the fastest 5 km, from runs of 5 km and more at their average pace
    const run5 = w[0] === 'running' ? best(s => (num(s.km) >= 4.97 && num(s.w) > 0 ? num(s.w) / num(s.km) * 5 : 0), true) : null, q5 = run5 ? Math.round(run5.v * 60) : 0, m5 = s => `${Math.floor(s / 60)}:${p2(s % 60)}`;
    if (P8.far > (far1 ? far1.v : 0)) rows.push(['Farthest', kmText(P8.far, ex), 1]); else if (far1) rows.push(['Farthest', kmText(far1.v, ex), far1.x.t]); if (P8.t5 && (!q5 || P8.t5 < q5)) rows.push(['Fastest 5 km', m5(P8.t5), 1]); else if (q5) rows.push([num(run5.x.s.km) > 5.2 ? 'Fastest 5 km (at its pace)' : 'Fastest 5 km', m5(q5), run5.x.t]); if (long) rows.push(['Longest', minText(long.v), long.x.t]); if (quick) rows.push([w[1] === 'speed' ? 'Fastest' : 'Best pace', paceText(quick.x.s, ex), quick.x.t]);
    const km = L.reduce((t, x) => t + num(x.s.km), 0) + P8.km, min = L.reduce((t, x) => t + num(x.s.w), 0), own8 = window.Own180 && ex.id === 'outdoor-run' ? window.Own180.link(P8.far || P8.t5 || P8.km ? 'Change what is from before GymDay' : 'Ran before GymDay? Add your records') : ''; if (L.length > 1 || P8.km) rows.push(['In all', [km > 0 ? kmText(km, ex) : '', min > 0 && !P8.km ? minText(Math.round(min)) : ''].filter(Boolean).join(' · '), 0]);
    return rows.length ? `<div class="card cd8-rec"><h3>Your records</h3>${rows.map(r => `<div class="cmp-row"><span class="grow muted">${r[0]}</span><span style="text-align:right"><b>${esc(r[1])}</b> ${r[2] ? day(r[2]) : ''}</span></div>`).join('')}</div>${own8}` : `<div class="empty"><p>Log ${esc(ex.name)} and your records show here.</p></div>${own8}`;
  }
  // the graph's measures: distance, time, pace or speed, heart rate (only those there is something of)
  function metrics(ex) { const L = allOf(ex.id), w = way(ex), n = f => L.filter(x => f(x.s) > 0).length, sp = s => (num(s.km) > 0 && num(s.w) > 0 ? num(s.km) / num(s.w) * 60 : 0); return [w[1] && n(s => num(s.km)) ? ['cdkm', 'Distance', s => (metres(ex) ? num(s.km) * 1000 : r2(num(s.km))), metres(ex) ? 'm' : 'km'] : null, ['top', 'Time', s => Math.round(num(s.w) * 10) / 10, 'min'], w[1] && n(sp) ? ['cdsp', 'Speed', s => Math.round(sp(s) * 10) / 10, 'km/h'] : null, n(s => num(s.hr)) ? ['cdhr', 'Heart rate', s => Math.round(num(s.hr)), 'bpm'] : null].filter(Boolean); }
  /** One point for each workout: { t, v, id }; for the Progress tab (app.js chartCard). */
  function points(ex, m) { const L = allOf(ex.id), by = new Map(); for (const x of L) { const v = m[2](x.s); if (!(v > 0)) continue; const k = x.id || x.t, o = by.get(k); if (!o) by.set(k, { t: x.t, v, id: x.id, n: 1 }); else if (m[0] === 'cdkm' || m[0] === 'top') o.v = Math.round((o.v + v) * 100) / 100; else { o.v = Math.round((o.v * o.n + v) / (o.n + 1) * 10) / 10; o.n++; } } return [...by.values()].sort((a, b) => a.t - b.t).slice(-30); }

  // the end of a workout that was cardio only (anim166.js): what stands large beside the figure
  function stats(x) {
    const L = only(x); if (!L) return null; const min = L.reduce((t, it) => t + it.sets.filter(s => s.done).reduce((q, s) => q + num(s.w), 0), 0), one = L.length === 1 ? S.getEx(L[0].ex) : null, dn = one ? L[0].sets.filter(s => s.done) : [], km = dn.reduce((t, s) => t + num(s.km), 0), o = [];
    if (one && km > 0) o.push([kmText(km, one), paceText({ km, w: min }, one) || 'in all']); if (min > 0) o.push([minText(min), one ? 'on the clock' : `on ${plural(L.length, 'exercise')}`]); const hr = dn.length === 1 ? num(dn[0].hr) : 0; if (hr > 0) o.push([`${Math.round(hr)} bpm`, 'average heart rate']); return o.length ? o : null;
  }
  // History on the exercise's page: every time it was done, in GymDay or brought in, with all its numbers
  function history(ex) {
    const L = allOf(ex.id).reverse(); if (!L.length) return ''; return `<div class="card"><div class="row"><h3 class="grow">History</h3><span class="xs muted">done ${L.length}×</span></div>${L.slice(0, 60).map(x => `<div class="list-item" data-act="${x.sport ? 'mvOpen' : 'openSession'}" data-id="${esc(x.id)}"><div class="grow"><div class="small" style="font-weight:600">${esc(words(x.s, ex))}</div><div class="xs muted">${A.fmtDate(x.t)}${more(x.s, ex) ? ` · ${esc(more(x.s, ex))}` : ''}</div></div><span class="chev">›</span></div>`).join('')}${L.length > 60 ? `<div class="xs dim mt8">${L.length - 60} older ones are in All workouts</div>` : ''}</div>`;
  }

  window.Cardio178 = { is, isCd, nSets, did, all, allText, versus, typeFor, real, cells, retime, way, far, metres, body, words, line, more, sum, minText, kmText, paceText, burn, part, only, rowOf, mine, ticking, fill, records, metrics, points, open, metOf, metFor, stats, history, change, get sheet() { return T; } };
})();
