/* GymDay 1.78 · workouts from the phone's health app come in by themselves.
   · Once switched on (the last page of the first questions, a card on Today, or Settings), GymDay looks each time it is opened: every run, ride, walk, swim, yoga …
     that a watch or another app saved in Apple Health or Health Connect becomes an activity (D.sports, as one added by hand on the Food tab), with its time,
     distance, heart rate and calories. It only reads.
   · Each comes in once: by its own number there (hid), and by its time, so the same run saved by two apps, or on two phones of one account, is one. What the person
     takes out stays out (settings.hcOut). A workout logged in GymDay at the same time is that workout: nothing is added, but a run in it without a distance or a
     heart rate gets them; a run or a yoga class in the middle of a gym workout that doesn't have it comes in for itself (its minutes count once, calories.js).
     Logged in GymDay afterwards, the one that had come in goes (settle). Gym sessions are left to "Forgot to log?" (missed.js) when that is on.
   · cardio178.js asks here for what fits an exercise ("already done": pick it) and for the heart rate after its clock stops.
   On the phone the native side answers through window.Android.hcSessions and hcRead; tests put a stand-in in window.__hcSessions and window.__hcRead.
   window.__bring178 = false, before the page loads: nothing comes in by itself. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, H = window.Health; if (!A || !S || !H || window.__bring178 === false || window.__calm === false) return;
  const { ACT, esc, num } = A, D = S.data, M = S.meta, MIN = 60000, DAY = 864e5, st = () => D.settings, toast = m => window.toast(m), C8 = () => window.Cardio178, r2 = v => Math.round(v * 100) / 100;
  const N = () => (window.__hcSessions ? {} : S.isAndroid && window.Android && window.Android.hcSessions ? window.Android : window.__health && window.__health.hcSessions ? window.__health : null);
  const status = () => (window.__hcSessions ? Object.assign({ available: true, perm: { exer: true, hr: true } }, window.__hcStatus || {}) : H.status ? H.status() : {}), ios = () => !!(window.GYMDAY_IOS || status().ios), where = () => (ios() ? 'Apple Health' : 'Health Connect');
  const can = () => !!N() && status().available === true, me = () => M.bring || (M.bring = {}), on = () => can() && me().on === 1, perm = () => status().perm || {}, ready = () => can() && (on() || perm().exer === true || st().health === true);
  if (!Array.isArray(D.sports)) D.sports = [];

  // ---------------------------------------------------------------- what the health apps call it -> [the activity here, the exercise here, its name when there is no such activity]
  const T = { running: ['running', 'outdoor-run'], running_treadmill: ['running', 'treadmill'], walking: ['walking', 'brisk-walk'], hiking: ['hiking'], biking: ['cycling', 'cycling-outdoor'], biking_stationary: ['statbike', 'stationary-bike'], swimming: ['swimming', 'swimming'], rowing: ['rowing'], rowing_machine: ['rowerg', 'rowing-machine'], elliptical: ['elliptical', 'elliptical'],
    stair_climbing: ['stairs', 'stair-run'], stair_machine: ['stepper', 'stair-climber'], jump_rope: ['skipping', 'jump-rope'], hiit: ['hiit'], yoga: ['yoga'], pilates: ['pilates'], stretching: ['stretching'], tai_chi: ['taichi'], dancing: ['dance'], cricket: ['cricket'], football: ['football'], american_football: ['amfootball'], basketball: ['basketball'], volleyball: ['volleyball'], badminton: ['badminton'],
    tennis: ['tennis'], table_tennis: ['tabletennis'], squash: ['squash'], racquetball: ['racquetball'], pickleball: ['pickleball'], hockey: ['hockey'], ice_hockey: ['icehockey'], rugby: ['rugby'], handball: ['handball'], baseball: ['baseball'], softball: ['baseball', '', 'Softball'], lacrosse: ['lacrosse'], golf: ['golf'], boxing: ['boxing'], kickboxing: ['kickboxing'], martial_arts: ['martial'], wrestling: ['wrestling'], fencing: ['fencing'],
    climbing: ['climbing'], horse_riding: ['horse'], skating: ['skating'], ice_skating: ['iceskating'], skiing: ['skiing'], cross_country_skiing: ['xcski'], snowboarding: ['snowboard'], snowshoeing: ['snowshoe'], paddling: ['kayak'], surfing: ['surfing'], sailing: ['sailing'], water_polo: ['waterpolo'], gymnastics: ['gymnastics'], bowling: ['bowling'], archery: ['archery'], frisbee: ['frisbee'], bootcamp: ['bootcamp'], fitness_class: ['fitclass'], step: ['step'], circuit: ['circuit'],
    strength: ['other', '', 'Strength training'], core: ['other', '', 'Core training'], cooldown: ['stretching', '', 'Cool-down'], breathing: ['other', '', 'Breathing'], wheelchair: ['other', '', 'Wheelchair'], triathlon: ['other', '', 'Triathlon'], diving: ['other', '', 'Diving'], paragliding: ['other', '', 'Paragliding'], australian_football: ['other', '', 'Australian football'], aqua: ['aquafit'], track: ['track'], other: ['other', '', 'Workout'] };
  // no kind given, or one this version doesn't know: by its title
  const WORDS = [[/\btreadmill\b/i, 'running_treadmill'], [/\b(run|running|jog|jogging)\b/i, 'running'], [/\b(walk|walking)\b/i, 'walking'], [/\bhik(e|ing)\b/i, 'hiking'], [/\b(spin|spinning|indoor cycl\w*|stationary)\b/i, 'biking_stationary'], [/\b(ride|cycling|bike|biking|cycle)\b/i, 'biking'], [/\bswim/i, 'swimming'], [/\byoga\b/i, 'yoga'], [/\bpilates\b/i, 'pilates'], [/\belliptical\b/i, 'elliptical'], [/\brow(ing)?\b/i, 'rowing_machine'], [/\b(stairs?|stepper)\b/i, 'stair_machine'], [/\b(danc|zumba)/i, 'dancing'], [/\bhiit\b/i, 'hiit'], [/\b(strength|weights?|lifting|gym|functional|core)\b/i, 'strength'], [/\bcricket\b/i, 'cricket'], [/\b(football|soccer)\b/i, 'football'], [/\bbadminton\b/i, 'badminton'], [/\btennis\b/i, 'tennis'], [/\bstretch/i, 'stretching']];
  const typeOf = x => (T[x.type] && x.type !== 'other' ? x.type : x.kind === 'gym' ? 'strength' : (WORDS.find(([re]) => re.test(x.title || '')) || [0, x.kind === 'hiit' ? 'hiit' : 'other'])[1]), by = () => (window.Sports ? window.Sports.BY : new Map());
  const nameOf = x => { const t = T[x.t8]; if (x.t8 === 'other' && x.title) return String(x.title).trim().slice(0, 40); return t[2] || (by().get(t[0]) || {}).name || 'Workout'; };
  const APPS = { 'com.sec.android.app.shealth': 'Samsung Health', 'com.fitbit.FitbitMobile': 'Fitbit', 'com.google.android.apps.fitness': 'Google Fit', 'com.garmin.android.apps.connectmobile': 'Garmin Connect', 'com.strava': 'Strava', 'com.nike.plusgps': 'Nike Run Club', 'com.huami.watch.hmwatchmanager': 'Zepp', 'com.xiaomi.wearable': 'Mi Fitness', 'com.mi.health': 'Mi Fitness', 'com.whoop.android': 'WHOOP', 'com.withings.wiscale2': 'Withings', 'fi.polar.polarflow': 'Polar Flow', 'com.heytap.health.international': 'OHealth', 'com.heytap.health': 'OHealth', 'com.adidas.app.running': 'adidas Running' };
  const appOf = a => APPS[a] || (/^[a-z]\w*(\.\w+)+$/i.test(a || '') ? '' : String(a || '').slice(0, 40));

  // ---------------------------------------------------------------- asking the phone
  const ask = fn => (H.ask ? H.ask(fn) : Promise.resolve({ ok: false }));
  function sessions(from, to) { if (window.__hcSessions) return Promise.resolve(window.__hcSessions(from, to)); const n = N(); return n ? ask(k => n.hcSessions(k, Math.round(from), Math.round(to))) : Promise.resolve({ ok: false }); }
  function readAt(a, b) { if (window.__hcRead) return Promise.resolve(window.__hcRead(a, b)); const n = N(); return n && n.hcRead ? ask(k => n.hcRead(k, String(Math.round(a)), String(Math.round(Math.max(b, a + MIN))))) : Promise.resolve({ ok: false }); }
  // what was found, for as long as GymDay is open: id -> the session
  const F = new Map(); let looked = 0;
  function keep(items) { const now = Date.now(); for (const x of items || []) { const s = num(x.s), e = num(x.e); if (!(s > 0) || !(e > s) || e - s < MIN || e > now + 5 * MIN || e - s > DAY) continue; const o = { s, e, type: x.type || '', kind: x.kind || '', title: x.title || '', app: appOf(x.app), km: num(x.km), kc: num(x.kcal), kk: x.kk || (num(x.kcal) ? 'active' : ''), id: String(x.id || '').slice(0, 80) || `t${Math.round(s / MIN)}` }; o.t8 = typeOf(o); F.set(o.id, Object.assign(F.get(o.id) || {}, o)); } }
  // the distance of a stretch of time belongs to the workout only when that kind goes anywhere (not to the steps in a yoga class or a football match on the phone's own count)
  const DIST = new Set(['running', 'walking', 'hiking', 'biking', 'swimming', 'rowing', 'skating', 'ice_skating', 'skiing', 'cross_country_skiing', 'snowshoeing', 'paddling', 'wheelchair', 'running_treadmill']);
  /** The session with its heart rate, calories and distance: { min, km, hr, hrx, kc, kk, app, src }. */
  async function full(x) {
    if (!x.f) { const r = await readAt(x.s, x.e).catch(() => null), ok = r && r.ok; x.f = { min: Math.round((x.e - x.s) / 1000) / 60, km: x.km > 0 ? x.km : ok && num(r.km) > 0 && DIST.has(x.t8) ? num(r.km) : 0, hr: ok ? num(r.avg) : 0, hrx: ok ? num(r.max) : 0, kc: x.kc > 0 ? x.kc : ok ? num(r.kcal) : 0, kk: x.kc > 0 ? x.kk : ok ? r.kind || '' : '', app: x.app, src: 'hc' }; if (!ok) { const f = x.f; x.f = null; return f; } }
    return x.f;
  }
  async function heart(a, b) { if (!ready()) return null; const r = await readAt(a, b).catch(() => null); return r && r.ok && (num(r.avg) > 0 || num(r.kcal) > 0 || num(r.km) > 0) ? { hr: num(r.avg), hrx: num(r.max), kc: num(r.kcal), kk: r.kind || '', km: num(r.km) } : null; }

  // ---------------------------------------------------------------- is it here already?
  const out = () => (Array.isArray(st().hcOut) ? st().hcOut : []), over = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c)), part = (x, a, b) => over(x.s, x.e, a, b) / Math.max(1, Math.min(x.e - x.s, b - a));
  // the same workout from two apps, or typed by hand: at (nearly) the same time
  const twin = x => D.sports.find(y => y.hid === x.id) || D.sports.find(y => { const a = num(y.t), b = a + Math.max(1, num(y.mins)) * MIN; return Math.abs(a - x.s) < 3 * MIN || part(x, a, b) >= 0.6; });
  // typed by hand on that day without its real time: the same kind and (nearly) as long
  const minOf = x => (x.e - x.s) / MIN, near15 = (a, b) => Math.abs(a - b) <= Math.max(5, b * 0.15), sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const typed = x => D.sports.find(y => !y.hc && y.aid === T[x.t8][0] && y.aid !== 'other' && sameDay(num(y.t), x.s) && near15(num(y.mins), minOf(x)));
  const inGym = x => D.sessions.find(s => part(x, s.start, Math.max(s.end || 0, s.start + MIN)) >= 0.5) || (D.active && part(x, D.active.start, Date.now()) >= 0.5 ? D.active : null);
  const usedBy = x => D.sessions.some(s => (s.items || []).some(it => (it.sets || []).some(z => z.hid === x.id))) || !!(D.active && D.active.items.some(it => it.sets.some(z => z.hid === x.id)));
  // a cardio exercise in a workout that was going on then: what it is still missing
  function itemOf(s, x) {
    const c = C8(); if (!c) return null; const L = (s.items || []).filter(it => !it.skipped && c.is(S.getEx(it.ex)) && (s === D.active || it.sets.some(z => z.done))), L2 = L.filter(it => fits(S.getEx(it.ex), x)); return L2[0] || (L.length === 1 && (s.items || []).length === 1 ? L[0] : null);
  }
  // what a watch calls the gym session itself, or notices in between: never one more beside the workout in GymDay
  const SAME = new Set(['strength', 'other', 'hiit', 'circuit', 'core', 'bootcamp', 'fitness_class', 'walking', 'cooldown', 'stretching', 'breathing', 'gymnastics']);
  /** The workout in GymDay that this one is, or belongs to: { s, it }, or null. */
  function covered(x) {
    const s = inGym(x); if (s) { const it = itemOf(s, x); return s === D.active || it || SAME.has(x.t8) ? { s, it } : null; }
    for (const q of D.sessions) { if (Math.abs(q.start - x.s) > DAY || !sameDay(q.start, x.s)) continue; const it = itemOf(q, x), z = it ? it.sets.filter(k => k.done) : []; if (it && !z.some(k => k.hid) && near15(z.reduce((n, k) => n + num(k.w), 0), minOf(x))) return { s: q, it }; }          // (logged for that day at another time)
    return null;
  }
  async function fillGym(s, x, it) {
    const c = C8(); if (!c || !it || s === D.active) return 0;
    const z = it.sets.filter(q => q.done); if (z.length !== 1 || (num(z[0].km) > 0 && num(z[0].hr) > 0)) return 0; const f = await full(x), n = c.fill(z[0], { km: f.km, hr: f.hr, hrx: f.hrx, kc: f.kc, kk: f.kk }, S.getEx(it.ex)); if (n) z[0].hid = x.id; return n;
  }

  // ---------------------------------------------------------------- bringing in
  const tidy = v => Math.round(num(v)), idOf = x => 'hc' + Math.round(x.s / MIN).toString(36) + (T[x.t8][0] || 'x').slice(0, 6);          // (the same on every phone of an account, so a sync sees one)
  async function entry(x) {
    const f = await full(x), t = T[x.t8], o = { id: idOf(x), t: x.s, mins: Math.max(1, Math.round((x.e - x.s) / MIN)), aid: t[0], name: t[0] === 'other' || t[2] ? nameOf(x) : '', hc: 1, hid: x.id, watch: 1 }; if (x.app) o.app = x.app; if (t[1]) o.ex = t[1]; if (f.km > 0) o.km = r2(f.km); if (f.hr > 0) { o.hr = tidy(f.hr); if (f.hrx > 0) o.hrx = tidy(f.hrx); }
    if (f.kc > 0) { o.how = 'typed'; o.kc = tidy(f.kc); o.kk = f.kk === 'total' ? 'total' : 'active'; } else { const sp = by().get(t[0]) || by().get('other'), ex = t[1] ? S.getEx(t[1]) : null; o.how = 'est'; o.e = 1; o.ti = 1; o.met = ex && C8() && f.km > 0 ? Math.round(C8().metOf({ km: f.km, w: f.min }, ex) * 10) / 10 : sp ? sp.a[1] : 4; }
    return o;
  }
  const short = x => (x.t8 === 'walking' ? 10 : 5) * MIN;          // (a watch notices every little walk by itself)
  let busy = null, last = 0;
  /** Looks for new workouts and brings them in. from: the first moment to look at. The number that came in. */
  function look(from) { if (busy) return busy; busy = go(from).catch(() => 0).then(n => { busy = null; return n; }); return busy; }
  async function go(from) {
    if (!can() || (!on() && !ready())) return 0; const now = Date.now(), a = Math.max(num(from) > 0 ? new Date(from).setHours(0, 0, 0, 0) : !on() ? now - 7 * DAY : me().at ? Math.max(now - 30 * DAY, Math.min(now - 7 * DAY, me().at - DAY)) : now - 30 * DAY, now - 366 * DAY), r = await sessions(a, num(from) > 0 ? Math.min(now, a + 2 * DAY) : now); last = Date.now(); if (!r || !r.ok) { if (r && r.need && on() && perm().exer === false) me().need = 1; return 0; } delete me().need; keep(r.items); looked = Date.now(); if (!on()) return 0;
    const made = []; let filled = settle(a);
    for (const x of [...F.values()].filter(q => q.s >= a).sort((p, q) => p.s - q.s)) {
      if (x.e - x.s < short(x) || out().includes(x.id) || out().includes(idOf(x)) || usedBy(x)) continue; const g = covered(x); if (g) { filled += await fillGym(g.s, x, g.it); continue; }
      const w = twin(x); if (w) { if (w.hc && w.hid === x.id && Date.now() - x.e < 3 * DAY && !(num(w.hr) > 0)) { x.f = null; const f = await full(x); if (f.hr > 0) { w.hr = tidy(f.hr); if (f.hrx > 0) w.hrx = tidy(f.hrx); filled++; } if (f.km > 0 && !(num(w.km) > 0)) { w.km = r2(f.km); filled++; } } continue; }          // (the heart rate often comes a while after the run)
      if (typed(x) || (x.t8 === 'strength' && st().missOn === true)) continue; const o = await entry(x); if (D.sports.some(y => y.id === o.id)) continue; D.sports.push(o); made.push(o);
    }
    me().at = Date.now(); S.saveMeta(); if (made.length || filled) { S.save(true); if (made.length) tell(made); const v = document.getElementById('sheet'); if (v && v.classList.contains('hidden') && /^(days|history|calories|exercise|sessionDetail)$/.test(A.top().name)) A.rerender(); } return made.length;
  }
  /** One that had come in and has been logged in GymDay since goes: it is that workout now. (Not noted as taken out: with the workout deleted it may come back.) */
  function settle(from, only) {
    let n = 0; for (const y of D.sports.filter(q => q.hc && num(q.t) >= from)) { const x = F.get(y.hid) || { id: y.hid, s: num(y.t), e: num(y.t) + Math.max(1, num(y.mins)) * MIN, t8: Object.keys(T).find(k => T[k][0] === y.aid && (!y.ex || T[k][1] === y.ex)) || 'other', app: y.app || '', km: num(y.km), kc: num(y.kc), kk: y.kk || '' }; const own = usedBy(x), g = own ? null : covered(x); if (!own && (!g || g.s === D.active || (only && g.s !== only))) continue; D.sports.splice(D.sports.indexOf(y), 1); S.bin.not(`p:${y.id}`); n++; F.set(x.id, x); if (g) fillGym(g.s, x, g.it).then(k => { if (k) S.save(true); }); } return n;
  }
  const said = o => { const c = C8(), ex = o.ex && S.getEx(o.ex), n = window.Sports ? window.Sports.nameOf(o) : 'Workout'; return `${n}${o.km > 0 ? ` ${c && ex ? c.kmText(o.km, ex) : `${o.km} km`}` : ` ${c ? c.minText(o.mins) : `${o.mins} min`}`}`; };
  function tell(L) {
    const m = L.length === 1 ? `From ${where()}: ${said(L[0])}` : L.length === 2 ? `From ${where()}: ${L.map(said).join(' and ')}` : `${L.length} workouts came in from ${where()}`;
    const undo = () => { drop(L.map(o => o.id)); }; if (document.hidden) return; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(m, undo); else toast(m); 
  }
  // out again, and not back at the next look
  function drop(ids) { const L = D.sports.filter(y => ids.includes(y.id)); for (const y of L) D.sports.splice(D.sports.indexOf(y), 1); note(L); S.save(true); A.rerender(); return L; }
  function note(L) { const ids = L.filter(y => y.hc).flatMap(y => [y.hid, y.id]).filter(Boolean); if (ids.length) st().hcOut = out().concat(ids).slice(-300); }
  const unnote = L => { const ids = L.flatMap(y => [y.hid, y.id]); st().hcOut = out().filter(i => !ids.includes(i)); };

  // ---------------------------------------------------------------- for an exercise that is being logged by hand
  function fits(ex, x) { const t = T[x.t8], c = C8(); return !!c && c.is(ex) && (t[1] === ex.id || c.way(ex)[0] === t[0] || (c.way(ex)[0] === 'treadmill' && (t[0] === 'running' || t[0] === 'walking'))); };
  function near(ex, a, b, hid) {
    const c = C8(); if (!c || !c.is(ex)) return []; return [...F.values()].filter(x => x.id !== hid && x.s >= a - 10 * MIN && x.s < b && fits(ex, x) && !usedBy(x) && !D.sports.some(y => y.hid === x.id && !y.hc)).sort((p, q) => q.s - p.s).slice(0, 3)
      .map(x => ({ id: x.id, name: nameOf(x), line: [x.km > 0 ? c.kmText(x.km, ex) : '', c.minText(Math.round((x.e - x.s) / MIN)), A.fmtClock(x.s, 12), x.app].filter(Boolean).join(' · ') }));
  }
  // 1.80 (import180.js): everything that began between two moments, the latest first; is it in GymDay already, in any form; and one brought in because somebody said so
  const list = (a, b) => [...F.values()].filter(x => x.s >= a && x.s < b).sort((p, q) => q.s - p.s), known = x => usedBy(x) || !!covered(x) || !!twin(x) || !!typed(x);
  async function take(x) {
    const o = await entry(x); if (D.sports.some(y => y.id === o.id)) return null; st().hcOut = out().filter(i => i !== x.id && i !== o.id); D.sports.push(o); S.save(true); A.rerender(); const m = `Imported: ${said(o)}`, undo = () => { drop([o.id]); }; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(m, undo); else toast(m); return o;
  }
  // leave to look at the workouts there, without switching on that they come in by themselves
  let once = null; function allow(cb) { const n = N(); if (!n && !window.__hcSessions) return cb(false); if (ready()) return cb(true); once = cb; if (window.__hcAllow) { window.__hcAllow(); return undefined; } if (n.hcSessionsAsk) n.hcSessionsAsk(); else if (n.hcBringAsk) n.hcBringAsk(); else { once = null; cb(false); } return undefined; }
  // picked for an exercise: the activity it had come in as goes, so it isn't there twice
  // (it stays known by its number on the set, so it doesn't come in again as long as that workout is there)
  function used(id) { const L = D.sports.filter(y => y.hc && y.hid === id); for (const y of L) { D.sports.splice(D.sports.indexOf(y), 1); S.bin.not(`p:${y.id}`); } if (L.length) S.save(true); return L; }
  // what came in for an exercise, as its own page counts it
  const logged = id => D.sports.filter(y => y.ex === id && num(y.mins) > 0).map(y => ({ s: { w: y.mins, km: y.km, hr: y.hr, kc: y.kc, done: true }, t: y.t, id: y.id, sport: 1 }));

  // ---------------------------------------------------------------- on and off
  function turn(v) { const o = me(); if (v) { o.on = 1; delete o.no; if (!st().actShow) { st().actShow = 'goal'; S.save(true); } } else { o.on = 0; o.no = 2; } S.saveMeta(); if (v) look().then(n => { if (!n) toast(`On. New workouts in ${where()} come in when you open GymDay`); }); else toast('Off. What came in stays'); if (/^(settings|setPage|setup|details|days)$/.test(A.top().name)) A.rerender(); }
  // (me().dist: how far has been asked for once; a no to it is a no)
  function askOn() { const n = N(); if (!n) return; if (window.__hcSessions || (perm().exer === true && (perm().dist !== false || me().dist))) { turn(true); return; } me().dist = 1; if (n.hcBringAsk) { wait = 1; n.hcBringAsk(); } else if (n.hcSessionsAsk) { wait = 1; n.hcSessionsAsk(); } }
  let wait = 0; const p0 = window.onHealthExerPerm;
  window.onHealthExerPerm = ok => { if (once) { const f = once; once = null; f(ok); return; } if (!wait) { if (p0) p0(ok); return; } wait = 0; if (ok) turn(true); else { toast(`Not allowed. You can allow workouts for GymDay in ${where()}`); A.rerender(); } };
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'optBring') return; if (t.checked) { if (!on()) { t.checked = false; askOn(); } } else turn(false); });
  const row = o => (can() || (N() && status().install) ? `<div class="row${o && o.wrap ? ' set-wrap' : ''}">${window.SetKit && !(o && o.plain) ? window.SetKit.tile('heart-pulse') : ''}<div class="grow">Bring in my workouts<div class="xs dim">From ${where()}, each time you open GymDay</div></div><input type="checkbox" data-bind="optBring"${on() ? ' checked' : ''} aria-label="Bring in my workouts from ${where()}"></div>` : '');
  // Today, once or twice, for somebody who has not said yet (one suggestion at a time: new166.js decides)
  function card() { const o = me(); if (!can() || o.on === 1 || o.on === 0 && o.no >= 1 || (o.no || 0) >= 2 || (o.hide || 0) > Date.now() || D.active || (M.setup && !M.setup.end) || !(D.sessions.length || D.sports.length) || window.__noBring178 === true) return ''; return `<section class="card st8 br8" id="bringCard" aria-label="Bring in your workouts"><div class="st8-h"><h2>Runs, rides and yoga by themselves</h2><button type="button" class="n-ib" data-act="brNot" aria-label="Not now">✕</button></div><p>What your watch or another app saves in ${where()} can come in each time you open GymDay.</p><button type="button" class="btn sm primary" data-act="brOn">Bring them in</button></section>`; }
  ACT.brOn = () => askOn(); ACT.brNot = () => { const o = me(); o.no = (o.no || 0) + 1; o.hide = Date.now() + 7 * DAY; S.saveMeta(); A.rerender(); toast('All right. It’s in Settings when you want it'); };

  // ---------------------------------------------------------------- each time GymDay is opened
  const soon = ms => setTimeout(() => { if (on() && !document.hidden && Date.now() - last > 90000) (window.Fast && window.Fast.quiet ? window.Fast.quiet(() => look(), 3000) : look()); }, ms);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(1200); }); soon(2600);
  window.Bring178 = { on, settle: s => { const n = on() ? settle(num(s.start) - DAY, s) : 0; if (n) S.save(true); return n; }, can, ready, where, look, near, list, known, take, allow, fits, usedBy, nameOf, get: id => F.get(id), full, heart, used, logged, drop, note, unnote, row, card, askOn, turn, said, appOf, T };
})();
