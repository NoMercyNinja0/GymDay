/* GymDay 1.80 · A run, a swim or a ride that the watch recorded is offered before it is typed (import180.js, import180.css).
   · Where one is added by hand (Already done on an exercise or in a workout, + Activity on Food, in words, said to Do it for me) GymDay looks in Apple Health or Health
     Connect for that day. Is there one that fits, it says so first, with everything it has: start and end, distance, time, pace, heart rate, calories and where it
     comes from. "Import it" saves it with one tap, "No, I'll type it" brings the boxes. With two of them a row says which.
   · It asks once in each place: who said no types in peace (the row "From Apple Health" stays under the boxes, as in 1.78).
   · Not connected yet: one line offers it, and only looks (nothing is switched on by that).
   · One that is in GymDay already (it came in by itself) says so, so a run is never there twice.
   What is found comes from bring178.js; it is saved by cardio178.js and sports.js. window.__import180 = false: nothing is asked. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, B = window.Bring178, N = window.N166; if (!A || !S || !B || !B.list || !N || window.__import180 === false) return;
  const { ACT, esc, num } = A, D = S.data, { ic } = N, MIN = 60000, DAY = 864e5, C8 = () => window.Cardio178, n0 = v => Math.round(v || 0).toLocaleString('en-US'), T = B.T, day0 = t => new Date(t).setHours(0, 0, 0, 0);
  const no = new Set(), sel = {}, places = {};          // the places where somebody said no; the one that is looked at, where there are several; what each place offers

  // ---------------------------------------------------------------- in words
  const NOUN = { running: 'run', running_treadmill: 'treadmill run', walking: 'walk', hiking: 'hike', biking: 'ride', biking_stationary: 'indoor ride', swimming: 'swim', stair_climbing: 'stair climb', yoga: 'yoga session', pilates: 'Pilates session', dancing: 'dance session', hiit: 'HIIT workout', other: 'workout', skating: 'skate', skiing: 'ski run', climbing: 'climb' };
  const GAME = new Set('cricket football american_football basketball volleyball badminton tennis table_tennis squash racquetball pickleball hockey ice_hockey rugby handball baseball softball lacrosse golf water_polo australian_football'.split(' '));
  const noun = x => NOUN[x.t8] || (GAME.has(x.t8) ? `game of ${B.nameOf(x).toLowerCase()}` : `${B.nameOf(x).toLowerCase()} workout`), many = w => (/^game of/.test(w) ? w.replace('game', 'games') : w + 's'), a = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  const dayOf = t => { const w = A.fmtDate(t); return w; }, when = x => `${dayOf(x.s)}, ${A.fmtClock(x.s, 12)} to ${A.fmtClock(x.e, 12)}`;
  const exOf = x => (T[x.t8] && T[x.t8][1] ? S.getEx(T[x.t8][1]) : null);
  // 38:40, 1:05:12; whole minutes as 38 min
  const clockOf = min => { const t = Math.round(num(min) * 60), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60, z = n => String(n).padStart(2, '0'); return h ? `${h}:${z(m)}${s ? ':' + z(s) : ' h'}` : s ? `${m}:${z(s)}` : `${m} min`; };
  /** Everything there is of it, as [number, word]. */
  function numbers(x, ex) {
    const c = C8(), f = x.f || { min: (x.e - x.s) / MIN, km: x.km, kc: x.kc, kk: x.kk, hr: 0, hrx: 0 }, e = ex && c && c.is(ex) ? ex : exOf(x), o = [], min = num(f.min), km = num(f.km), p = e && c && km > 0 ? c.paceText({ km, w: min }, e) : '';
    if (km > 0) o.push([e && c ? c.kmText(km, e) : `${Math.round(km * 100) / 100} km`, 'distance']); o.push([clockOf(min), 'time']); if (p) o.push([p.replace(/ (?:a|per) (km|100 m|500 m)$/, ' /$1'), / km\/h$/.test(p) ? 'speed' : 'pace']);
    if (num(f.hr) > 0) o.push([`${Math.round(f.hr)} bpm`, 'average heart rate']); if (num(f.hrx) > 0) o.push([`${Math.round(f.hrx)} bpm`, 'highest']); if (num(f.kc) > 0) o.push([`${n0(f.kc)} kcal`, f.kk === 'total' ? 'calories, in all' : 'active calories']); return o;
  }
  const unit8 = v => esc(v).replace(/^([\d.,:]+)[\s\u00a0]*([^\d.,:\s].*)$/, '$1<small>\u00a0$2</small>');
  const cells = (x, ex) => numbers(x, ex).map(([v, t]) => `<div><b>${unit8(v)}</b><span>${t}</span></div>`).join('') + (x.f ? '' : `<p role="status">Getting the heart rate…</p>`);
  // one line of it: "5.2 km · 38 min 40 s · 148 bpm"
  const line = (x, ex) => numbers(x, ex).filter(q => !/highest/.test(q[1])).map(q => q[0]).join(' · ');

  // ---------------------------------------------------------------- the card
  const here = x => D.sports.find(y => y.hid === x.id);
  /** key: the place; L: what fits there, the latest first; o: { ex, use: "Import it", no: "No, I'll type it" }. '' when there is nothing to ask. */
  function card(key, L, o) {
    o = o || {}; if (!L.length || no.has(key)) return ''; const x = L.find(q => q.id === sel[key]) || L[0], w = noun(L[0]), same = L.every(q => noun(q) === w), in1 = here(x); places[key] = { L, o }; if (!x.f) B.full(x).then(() => fresh(key, x));
    return `<section class="im80" data-im="${esc(key)}" aria-label="From ${esc(B.where())}"><div class="im80-h"><span class="im80-i">${ic('heart-pulse', 24, 2)}</span><div class="grow"><b>${L.length > 1 ? `I see ${L.length} ${same ? many(w) : 'workouts'} in your health data` : `I see ${a(w)} in your health data`}</b><span>${L.length > 1 ? 'Which one?' : `${in1 ? 'It’s in GymDay already. ' : ''}From ${esc(x.app || B.where())}`}</span></div></div>
      ${L.length > 1 ? `<div class="im80-s" role="radiogroup" aria-label="Which one">${L.map(q => `<button type="button" role="radio" aria-checked="${q === x}" class="${q === x ? 'on' : ''}" data-act="imSel" data-key="${esc(key)}" data-id="${esc(q.id)}"><b>${esc(same ? dayOf(q.s) + ', ' + A.fmtClock(q.s, 12) : B.nameOf(q))}</b><small>${esc(same ? line(q, o.ex) : A.fmtClock(q.s, 12))}</small></button>`).join('')}</div>` : ''}
      <p class="im80-w">${esc(when(x))}${L.length > 1 && x.app ? ` · ${esc(x.app)}` : ''}</p><div class="im80-n">${cells(x, o.ex)}</div>
      <button type="button" class="btn primary block im80-go" data-act="imTake" data-key="${esc(key)}" data-id="${esc(x.id)}">${ic(in1 && o.here ? 'check' : 'down', 20, 2.2)}<span>${in1 && o.here ? o.here : o.use || 'Import it'}</span></button><button type="button" class="n-link im80-no" data-act="imNo" data-key="${esc(key)}">${o.no || 'No, I’ll type it'}</button></section>`;
  }
  const at = key => [...document.querySelectorAll('.im80')].find(e => e.dataset.im === key);
  // its heart rate and calories have come: into the card that is open
  function fresh(key, x) { const e = at(key), p = places[key]; if (!e || !p) return; const go = e.querySelector('.im80-go'), n = e.querySelector('.im80-n'); if (go && go.dataset.id === x.id && n && x.f) n.innerHTML = cells(x, p.o.ex); else if (go && go.dataset.id === x.id && n) { const q = n.querySelector('p'); if (q) q.remove(); } }
  ACT.imSel = el => { const key = el.dataset.key, p = places[key], e = at(key); if (!p || !e) return; sel[key] = el.dataset.id; const t = document.createElement('template'); t.innerHTML = card(key, p.L, p.o); const c = t.content.firstElementChild; if (!c) return; e.replaceWith(c); const b = c.querySelector('[aria-checked="true"]'); if (b) b.focus({ preventScroll: true }); };
  ACT.imNo = el => { const key = el.dataset.key, p = places[key]; no.add(key); if (p && p.o.back) p.o.back(false); };
  ACT.imTake = el => { const p = places[el.dataset.key], x = B.get(el.dataset.id); if (!p || !x || el.disabled) return; el.disabled = true; B.full(x).then(() => { if (p.o.take) p.o.take(x); }); };
  // not connected yet: a look, nothing else
  const link = back => { if (!B.can() || B.ready() || !B.allow) return ''; again = back; return `<button type="button" class="n-link im80-ask" data-act="imAsk">${ic('heart-pulse', 20, 2)}<span>Did your watch record it? Look in ${esc(B.where())}</span></button>`; };
  let again = null;
  ACT.imAsk = () => { const f = again; B.allow(ok => { if (!ok) { window.toast(`Not allowed. You can allow workouts for GymDay in ${B.where()}`); return; } B.look().then(() => { if (f) f(); }); }); };

  // ---------------------------------------------------------------- what fits where
  const free = x => !B.usedBy(x) && !D.sports.some(y => y.hid === x.id && !y.hc);
  const forEx = (ex, t0, t1) => (B.ready() && ex ? B.list(t0 - 10 * MIN, t1).filter(x => B.fits(ex, x) && free(x)).slice(0, 4) : []);
  // an activity of that kind on that day; '' any kind: only what is not in GymDay yet, in any form
  function forDay(aid, day) { if (!B.ready()) return []; const L = B.list(day, day + DAY).filter(x => free(x) && x.e - x.s >= 5 * MIN); return (aid ? L.filter(x => T[x.t8][0] === aid) : L.filter(x => !here(x) && !B.known(x) && x.e - x.s >= 10 * MIN)).slice(0, 4); }

  // + Activity on Food: before a kind is picked, and once it is
  function sport(o, back) {
    if (!o || o.id) return ''; const key = `mv:${o.step === 'list' ? '' : o.aid}:${o.day}`, L = forDay(o.step === 'list' ? '' : o.aid, o.day);
    return card(key, L, { no: o.step === 'list' ? 'No, add another one' : 'No, I’ll type it', here: 'It’s right, close', back, take: x => { const y = here(x); if (y) { A.closeSheet(); return; } A.closeSheet(); B.take(x); } });
  }
  /** Do it for me: the one that fits what was said ({ aid, ex, day, mins }), with its words for the question; null when there is none, or it has been answered. */
  const told = new Set();
  function match(q) { const L = (q.ex ? forEx(q.ex, q.day, q.day + DAY) : forDay(q.aid || '', q.day)).filter(x => !here(x)), x = L[0]; if (!x || (!q.ex && !q.aid)) return null; return { x, key: x.id, asked: told.has(x.id), text: `${a(noun(x))}, ${when(x)}: ${line(x, q.ex)}${x.app ? ` (${x.app})` : ''}` }; }

  window.Import180 = { on: () => window.__import180 !== false, card, sport, forEx, forDay, link, line, numbers, noun, when, match, told, no, reset: p => { for (const k of [...no]) if (k.startsWith(p || '')) no.delete(k); }, full: x => B.full(x) };
})();
