/* GymDay 1.79 · what a stretch of work changed in the log, and putting it back (undo179.js; Do it for me uses it, agent.js).
   shot() notes every record as it is now; diff(a, b) is what changed between two of them; add() puts several stretches together (the first "before" with the
   last "after"); put(log) takes them all back. What was changed again since, by the person or by another phone, is left as it is and counted.
   Pictures that would be deleted for good are kept until nothing can be taken back any more (hold), and let go of at the next start if GymDay was closed.
   The AI permissions and other people's things are not in here: nothing done for the person can change them without a yes. */
(function () {
  'use strict';
  const S = window.Store, A = window.App; if (!S || !A) return;
  const D = S.data, M = S.meta, OWN = new Set(['ex', 'settings', 'gone', 'v']), PERM = new Set((S.PERMS || []).concat('u', 'doTalk', 'doAsk')), LOOKS = ['theme', 'textSize', 'look', 'black', 'focus', 'badgeView', 'bring'];
  const bare = t => { if (t == null) return ''; let r; try { r = JSON.parse(t); } catch (e) { return t; } if (r && typeof r === 'object' && !Array.isArray(r) && 'u' in r) { delete r.u; return JSON.stringify(r); } return t; };
  const blank = v => v == null || v === '' || (typeof v === 'object' && Object.values(v).every(blank)), empty = t => { if (t == null) return true; if (t.length > 400 || t[0] !== '{' && t[0] !== '[') return false; try { return blank(JSON.parse(t)); } catch (e) { return false; } };          // (a list the app only made ready, with nothing in it yet, is no change)
  const LEARNT = new Set(['set/kcMem', 'set/kcUs']), CLOCK = new Set(['open', 'run', 'ms', 'pauseAt', 'stillAt', 'cur', 'at', 'u', 'fin', 'finAt']), still = t => JSON.stringify(JSON.parse(t), (k, v) => (CLOCK.has(k) ? undefined : v)), real = d => [...d].filter(([k, x]) => !LEARNT.has(k) && !(k === 'k/active' && x.a && x.b && still(x.a) === still(x.b))).length;          // what GymDay learns by itself on the way: taken back too, but nothing to tell
  const same = (a, b) => a === b || bare(a) === bare(b) || (empty(a) && empty(b)), txt = v => (v === undefined ? null : JSON.stringify(v));
  const cut = k => { const i = k.indexOf('/'); return [k.slice(0, i), k.slice(i + 1)]; };
  function shot() {
    const m = new Map();
    for (const k of Object.keys(D)) {
      if (Array.isArray(D[k])) D[k].forEach((r, i) => { if (r && r.id != null) m.set(k + '/' + r.id, { t: JSON.stringify(r), i }); });
      else if (!OWN.has(k) && D[k] != null) m.set('k/' + k, { t: JSON.stringify(D[k]) });
    }
    for (const id in D.ex) if (!S.exEmpty(D.ex[id])) m.set('ex/' + id, { t: JSON.stringify(D.ex[id]) });
    for (const k in D.settings) if (!PERM.has(k) && D.settings[k] !== undefined) m.set('set/' + k, { t: JSON.stringify(D.settings[k]) });
    for (const k of LOOKS) if (M[k] !== undefined) m.set('m/' + k, { t: JSON.stringify(M[k]) });
    return m;
  }
  function diff(a, b) {
    const out = new Map();
    for (const [k, v] of b) { const w = a.get(k); if (!w) out.set(k, { a: null, b: v.t, i: v.i }); else if (w.t !== v.t && !same(w.t, v.t)) out.set(k, { a: w.t, b: v.t, i: w.i }); }
    for (const [k, v] of a) if (!b.has(k)) out.set(k, { a: v.t, b: null, i: v.i });
    return out;
  }
  function add(log, d) {
    for (const [k, x] of d) { const L = log.get(k); if (!L) { log.set(k, x); continue; } L.b = x.b; if (same(L.a, L.b)) log.delete(k); }
    return log;
  }
  const now = (g, id) => (g === 'ex' ? (D.ex[id] && !S.exEmpty(D.ex[id]) ? txt(D.ex[id]) : null) : g === 'set' ? txt(D.settings[id]) : g === 'm' ? txt(M[id]) : g === 'k' ? (D[id] == null ? null : txt(D[id])) : (r => (r ? txt(r) : null))((D[g] || []).find(r => String(r.id) === id)));
  const into = (r, t) => { const u = r.u, o = JSON.parse(t); for (const k of Object.keys(r)) delete r[k]; Object.assign(r, o); if (u != null) r.u = u; };          // the same object, so what every screen holds stays right; its own stamp, so the change goes to the other phones too
  function one(g, id, x) {
    if (g === 'set') { if (x.a == null) delete D.settings[id]; else D.settings[id] = JSON.parse(x.a); return; }
    if (g === 'm') { if (x.a == null) delete M[id]; else M[id] = JSON.parse(x.a); return; }
    if (g === 'k') { if (x.a == null) { if (id === 'active') D.active = null; else delete D[id]; } else D[id] = JSON.parse(x.a); return; }
    if (g === 'ex') { if (x.a == null) { const r = D.ex[id]; if (r) for (const k of Object.keys(r)) if (k !== 'photos') delete r[k]; if (r) Object.assign(r, { max: null, maxDate: null, notes: '', photos: [], video: '' }); } else if (D.ex[id]) into(D.ex[id], x.a); else D.ex[id] = JSON.parse(x.a); return; }
    const L = D[g] || (D[g] = []), j = L.findIndex(r => String(r.id) === id);
    if (x.a == null) { if (j >= 0) { if (S.bin && S.bin.not && S.preOf) S.bin.not(S.preOf(g) + id); L.splice(j, 1); } }
    else if (j >= 0) into(L[j], x.a); else L.splice(Math.max(0, Math.min(x.i == null ? L.length : x.i, L.length)), 0, JSON.parse(x.a));
  }
  /** Everything back as it was: { n: put back, left: changed again since, so left alone }. */
  function put(log) {
    let n = 0, left = 0, look = false, fun = false; const was = D.active && D.active.id;
    for (const [k, x] of [...log].reverse()) { const [g, id] = cut(k); if (!same(now(g, id), x.b)) { left++; continue; } one(g, id, x); n++; if (g === 'm') look = true; if (g === 'set' && id === 'fun8') fun = true; }
    D.sessions.sort((a, b) => b.start - a.start); S.save(true); if (look) S.saveMeta(); if (window.Kcal179) window.Kcal179.told();
    try { if (look && window.Look) { window.Look.apply(); window.Look.applySize(); if (window.Look.applyLook) window.Look.applyLook(); if (window.Look.applyBar) window.Look.applyBar(); } if (fun && window.Fun178) window.Fun178.apply(); } catch (e) { /* the look follows at the next start */ }
    A.closeSheet(); const at = A.top().name; if ((at === 'session' || at === 'choose') && (!D.active || D.active.id !== was)) A.setRoot('days'); else A.rerender();
    return { n, left };
  }

  // ---------------- what changed, in a few words (for the AI, so it knows whether a step did what it should) ----------------
  const short = t => { if (t == null) return 'none'; const v = JSON.parse(t); return typeof v === 'object' && v ? (Array.isArray(v) ? `[${v.length}]` : '{…}') : String(v).slice(0, 40); };
  const NAMES = { days: 'day', sessions: 'saved workout', customEx: 'own exercise', body: 'body weight', meas: 'measurement', food: 'food', myFoods: 'own food', recipes: 'recipe', supps: 'supplement', splans: 'supplement plan', slog: 'supplements taken', sports: 'activity', acts: 'activity', places: 'place', checks: 'check' };
  const dm = t => { const d = new Date(+t); return isFinite(d) && +t > 1e11 ? ` on ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; };
  function what(g, r) {
    if (!r) return ''; if (g === 'food') return `${r.name}, ${Math.round(r.kcal || 0)} kcal${dm(r.t)}`; if (g === 'body') return `${r.kg}${dm(r.t)}`; if (g === 'sessions') return `${r.dayName || 'Workout'}${dm(r.start)}, ${(r.items || []).reduce((n, it) => n + (it.sets || []).filter(s => s.done).length, 0)} sets`;
    if (g === 'days') return `${r.name}: ${(r.items || []).map(it => `${(S.getEx(it.ex) || {}).name || it.ex} ${it.sets || ''}×${it.reps || ''}`).join(', ').slice(0, 260)}`; return String(r.name || r.site || r.k || r.id || '').slice(0, 60) + dm(r.t);
  }
  function words(d, most) {
    const L = [];
    for (const [k, x] of d) {
      if (LEARNT.has(k)) continue; const [g, id] = cut(k), a = x.a && JSON.parse(x.a), b = x.b && JSON.parse(x.b);
      if (g === 'set') L.push(`setting ${id}: ${short(x.a)} → ${short(x.b)}`); else if (g === 'm') L.push(`look ${id}: ${short(x.a)} → ${short(x.b)}`);
      else if (g === 'ex') L.push(`exercise ${(S.getEx(id) || {}).name || id}: ${[...new Set(Object.keys(a || {}).concat(Object.keys(b || {})))].filter(f => f !== 'u' && !/Date$/.test(f) && JSON.stringify((a || {})[f]) !== JSON.stringify((b || {})[f]) && !(blank((a || {})[f]) && blank((b || {})[f]))).map(f => `${f} ${short(txt((a || {})[f] === undefined ? null : (a || {})[f]))} → ${short(txt((b || {})[f] === undefined ? null : (b || {})[f]))}`).join(', ')}`);
      else if (g === 'k' && id === 'active') L.push(!a ? `workout started: ${b.dayName}` : !b ? `workout ended: ${a.dayName}` : `workout going on: ${b.items.filter(it => !it.skipped).map(it => `${(S.getEx(it.ex) || {}).name || it.ex} ${it.sets.filter(s => s.done).length}/${it.sets.length}`).join(', ').slice(0, 300)}`);
      else if (g === 'k') L.push(`${id} changed`); else { const nm = NAMES[g] || g; L.push(!a ? `${nm} added: ${what(g, b)}` : !b ? `${nm} removed: ${what(g, a)}` : `${nm} changed: ${what(g, a)} → ${what(g, b)}`); }
    }
    const m = most || 6; return L.slice(0, m).map(s => s.slice(0, 320)).join('; ') + (L.length > m ? `; and ${L.length - m} more` : '');
  }

  // ---------------- pictures: not deleted for good while something can still be taken back ----------------
  let held = null; const del0 = S.deletePhoto;
  if (del0) S.deletePhoto = function (id) { if (held && id) { held.add(String(id)); M.held9 = [...held]; S.saveMeta(); return; } return del0.apply(this, arguments); };
  function hold(on) { if (on) { if (!held) held = new Set(); return; } const L = held ? [...held] : []; held = null; let used = new Set(); try { used = new Set(S.pics ? S.pics() : []); } catch (e) { return; } for (const id of L) if (!used.has(id) && !used.has(id.replace(/^t_/, ''))) try { del0(id); } catch (e) { /* gone already */ } if (M.held9) { delete M.held9; S.saveMeta(); } }
  if (Array.isArray(M.held9)) setTimeout(() => { if (!held) { held = new Set(M.held9 || []); hold(false); } }, 9000);          // GymDay was closed meanwhile

  window.Undo179 = { shot, diff, add, put, words, hold, same, real };
})();
