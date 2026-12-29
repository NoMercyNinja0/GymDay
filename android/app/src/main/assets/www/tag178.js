/* GymDay 1.78 (idea 90) · a custom exercise tagged by its name. "Incline db press" is a chest exercise with dumbbells, logged in weight and
   reps: GymDay knows that from the 526 exercises of its library. While the name is typed, the form fills in the body part, the
   muscles (main and helping), the equipment and how it is logged, and says so. Nothing is saved until Add is tapped, and a field the
   person has set is not touched again. A name the library has already is pointed out. All on the phone, no AI.
   How: the words of the name (gym128.js: toks) against the words of every library name and its other names, rare words counting more,
   equipment words less, the movement (the last word: "curl", "row") a little more; the closest ones vote. When they don't agree, or
   nothing is close, nothing is suggested.
   window.__tag178 = false, before the page loads: the empty form, as in 1.77. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, G = window.Gym128; if (!A || !S || !G || !G.toks || window.__tag178 === false) return;
  const { ACT, esc } = A;
  // the library's muscle names as the form's chips
  const CHIP = { 'Chest': 'Mid chest', 'Shoulders': 'Front delts', 'Lats (lower)': 'Lats', 'Teres major': 'Lats', 'Mid traps': 'Upper back', 'Back': 'Mid back', 'Biceps (short head)': 'Biceps', 'Biceps (long head)': 'Biceps', 'Triceps (long head)': 'Triceps',
    'Forearms (brachioradialis)': 'Forearms', 'Forearm flexors': 'Forearms', 'Forearm extensors': 'Forearms', 'Grip': 'Forearms', 'Upper abs': 'Abs', 'Lower abs': 'Abs', 'Abs (lower)': 'Abs', 'Core': 'Abs', 'Glutes (side)': 'Glutes', 'Abductors': 'Glutes', 'Legs': 'Quads',
    'Adductors (inner thigh)': 'Adductors', 'Calves (gastrocnemius)': 'Calves', 'Calves (soleus)': 'Calves' };
  const NONE = new Set(['Heart & lungs', 'Balance', 'Arms', 'Rotator cuff', 'Serratus', 'Shins', 'Hip flexors', '']);
  const chips = l => [...new Set((l || []).map(m => CHIP[m] || m).filter(m => !NONE.has(m)))];
  const EQ = [[/\bsmith\b/, 'Smith'], [/\b(dumbbell)\b/, 'Dumbbell'], [/\b(barbell|ez|trap bar|hex bar)\b/, 'Barbell'], [/\b(cable|rope|pulley|pulldown|pushdown)\b/, 'Cable'], [/\b(machine|pec deck|leg press|hack)\b/, 'Machine'], [/\b(treadmill|bike|cycle|elliptical|rower|rowing machine|stair ?master|stepper)\b/, 'Cardio'], [/\b(kettlebell|band|plate|landmine|sled|tyre|tire|sandbag|medicine|ball|ring|trx|rope climb|clubbell|mace)\b/, 'Other'], [/\b(bodyweight|push up|pull up|chin up|dip|plank|crunch|sit up|burpee|handstand|l sit|muscle up|pistol)\b/, 'Bodyweight']];
  // words that say little about the muscle
  const LIGHT = new Set(['dumbbell', 'barbell', 'cable', 'machine', 'smith', 'kettlebell', 'band', 'seated', 'standing', 'single', 'one', 'arm', 'alternating', 'plate', 'loaded', 'grip', 'wide', 'close', 'neutral', 'bar', 'ez', 'landmine', 'trx', 'ring', 'weighted', 'assisted', 'iso', 'lateral', 'supported', 'paused', 'tempo', 'slow', 'heavy', 'supine', 'lying', 'kneeling', 'half', 'full', 'reverse', 'towel', 'rope', 'strap', 'handle', 'high', 'low', 'pulley']);
  let IX = null;          // the library's names as word lists, with how rare each word is
  // the movement of a name: the last word before a dash, a bracket or a comma that is not an equipment word ("Cable Fly — Low to High": fly)
  const headOf = n => { const l = G.toks(String(n).split(/\s[—–-]\s|\(|,/)[0]).filter(w => !LIGHT.has(w)); return l[l.length - 1] || ''; };
  function index() {
    if (IX) return IX; const rows = [], df = {};
    for (const e of S.allExercises()) { if (String(e.id).startsWith('c-')) continue; const names = [e.name].concat(e.aka || []).map(n => ({ t: [...new Set(G.toks(n))], h: headOf(n) })).filter(x => x.t.length); if (names.length) rows.push({ e, names }); }
    for (const r of rows) for (const w of new Set(r.names.flatMap(x => x.t))) df[w] = (df[w] || 0) + 1;
    const n = rows.length, wt = w => Math.log(1 + n / (df[w] || 0.6)) * (LIGHT.has(w) ? 0.45 : 1); return (IX = { rows, df, wt });
  }
  // a word that is not in the library as it stands: the library word that starts with it ("incl", "tric"), or one letter away ("rasie")
  function known(w, df) {
    if (df[w]) return w; if (w.length >= 4) { const p = Object.keys(df).filter(k => k.startsWith(w)).sort((a, b) => a.length - b.length)[0]; if (p) return p; const e = window.Heard && window.Heard.near ? null : Object.keys(df).find(k => Math.abs(k.length - w.length) <= 1 && k[0] === w[0] && off(k, w) <= 1); if (e) return e; } return w;
  }
  function off(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } return d[a.length][b.length]; }
  // set by leaving each library exercise out in turn and guessing it from the others (29 Dec 2026): with these the first main muscle is
  // right 87 times in 100, and nothing is suggested when the closest names don't agree (about a third of the time in that test)
  const HEAD = 1.2, MIN = 0.42, TOP = 5, NEAR = 0.62, AGREE = 0.65, CLEAR = 0.6, WITHIN = 0.08;          // WITHIN: one name has all the words of the other
  /** { group, main: [chips], help: [chips], equip, track, same: a library exercise of that very name or null, from: [names it was learnt from] }, or null when the name says too little. skip: an exercise to leave out (for the test) */
  function suggest(name, skip) {
    name = String(name || '').replace(/\b(hammer strength|life ?fitness|technogym|precor|cybex|nautilus)\b/gi, 'machine');          // (makers of machines, not movements)
    const { rows, df, wt } = index(), q = [...new Set(G.toks(name))].map(w => known(w, df)); if (!q.length) return null; const qk = q.join(' '), qh = known(headOf(name), df), W = (w, h) => (wt(w) * (w === h ? HEAD : 1)) ** 2, nq = q.reduce((a, w) => a + W(w, qh), 0); let same = null; const L = [];
    for (const r of rows) {
      if (skip && r.e.id === skip) continue; let s = 0;
      for (const { t, h } of r.names) { if (t.join(' ') === qk) same = r.e; let x = 0, n = 0; for (const w of t) { const k = W(w, h); n += k; if (q.includes(w)) x += Math.sqrt(k * W(w, qh)); } s = Math.max(s, x / (Math.sqrt(n * nq) || 1) + (q.every(w => t.includes(w)) || t.every(w => q.includes(w)) ? WITHIN : 0)); }
      if (s > 0) L.push([s, r.e]);
    }
    if (same) return { group: same.group, main: chips(same.primary), help: chips(same.secondary).filter(m => !chips(same.primary).includes(m)), equip: same.equip, track: same.track || 'weight', same, from: [same.name] };
    L.sort((a, b) => b[0] - a[0]); if (!L.length || L[0][0] < MIN) return null;
    const alone = L[0][0] >= 0.9 && (!L[1] || L[1][0] <= L[0][0] * 0.9);          // one name is clearly the closest ("weighted plank": Plank)
    const top = alone ? [L[0]] : L.filter((x, i) => i < TOP && x[0] >= L[0][0] * NEAR), all = top.reduce((a, x) => a + x[0] ** 2, 0), vote = f => { const o = {}; for (const [s, e] of top) for (const k of f(e)) o[k] = (o[k] || 0) + s ** 2 / all; return Object.entries(o).sort((a, b) => b[1] - a[1]); };
    const g = vote(e => [e.group]); if (g[0][1] < AGREE) return null; const inG = top.filter(x => x[1].group === g[0][0]);
    const mv = vote(e => (e.group === g[0][0] ? chips(e.primary) : [])), hv = vote(e => chips((e.primary || []).concat(e.secondary || []))), share = inG.reduce((a, x) => a + x[0] ** 2 / all, 0);
    if (mv.length && mv[0][1] / share < CLEAR) return null; const main = mv.filter((m, i) => i < 3 && m[1] / share >= (i ? 0.5 : CLEAR)).map(m => m[0]), help = hv.filter(m => m[1] >= 0.45 && !main.includes(m[0])).slice(0, 4).map(m => m[0]);
    const t = ` ${q.join(' ')} `, eq = EQ.find(x => x[0].test(t)), equip = eq ? eq[1] : vote(e => [e.equip])[0][0], hold = /\b(plank|hold|hang|iso|carry|walk|sit|run|jog|sprint|bike|treadmill|wall sit)\b/.test(t) && !/\b(sit up|walking lunge)\b/.test(t);
    let track = vote(e => [e.track || 'weight'])[0][0]; if (track === 'time' && !hold) track = equip === 'Bodyweight' ? 'bw' : 'weight'; if (track !== 'time' && equip === 'Bodyweight') track = 'bw'; if (track === 'bw' && equip !== 'Bodyweight' && equip !== 'Other') track = 'weight';
    return { group: g[0][0], main, help, equip, track, same: null, from: top.slice(0, 3).map(x => x[1].name) };
  }

  // ---------------------------------------------------------------- the form (app.js: customEx)
  const $ = q => document.querySelector(q), open0 = ACT.customEx, mus0 = ACT.cxMus; let own = null, tm = 0;          // own: the fields the person has set
  if (open0) ACT.customEx = (el, e) => {
    const r = open0(el, e); own = new Set(); const n = $('#cxName'), f = n && (n.closest('.field') || n.parentNode); if (!n || !f) return r;
    f.insertAdjacentHTML('afterend', '<div id="tag8" aria-live="polite"></div>');
    n.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(fill, 260); }); n.addEventListener('blur', () => { clearTimeout(tm); fill(); });
    for (const [id, k] of [['cxGroup', 'group'], ['cxEquip', 'equip'], ['cxTrack', 'track']]) { const s = document.getElementById(id); if (s) s.addEventListener('change', () => { if (own) own.add(k); }); }
    return r;
  };
  if (mus0) ACT.cxMus = (el, e) => { if (own) own.add('mus'); return mus0(el, e); };
  const TRACK = { weight: 'weight and reps', bw: 'bodyweight', time: 'time' };
  function fill() {
    const n = $('#cxName'), box = $('#tag8'); if (!n || !box || !own) return; const name = n.value.trim(), g = name.length >= 3 ? suggest(name) : null, set = (id, v) => { const s = document.getElementById(id); if (!s) return; if (v == null) s.selectedIndex = 0; else if ([...s.options].some(o => o.value === v)) s.value = v; };
    if (!own.has('mus')) document.querySelectorAll('#cxMusP .chip').forEach(c => { const want = !g ? '' : g.main.includes(c.dataset.v) ? 'main' : g.help.includes(c.dataset.v) ? 'help' : '', is = c.classList.contains('on') ? 'main' : c.classList.contains('on2') ? 'help' : ''; for (let i = 0; i < 3 && want !== is && (c.classList.contains('on') ? 'main' : c.classList.contains('on2') ? 'help' : '') !== want; i++) mus0(c); });
    if (!own.has('mus') && g) { const row = document.getElementById('cxMusP'), c = row && row.querySelector('.chip.on, .chip.on2'); if (row && c) row.scrollLeft = Math.max(0, c.offsetLeft - row.offsetLeft - 8); }          // the chosen ones stand at the side of the screen, seen without sliding
    for (const [k, id] of [['group', 'cxGroup'], ['equip', 'cxEquip'], ['track', 'cxTrack']]) if (!own.has(k)) set(id, g ? g[k] : null);          // (a name that says nothing: the form as it opens)
    const eq = $('#cxEquip'), gr = $('#cxGroup'), tr = $('#cxTrack');
    const h = !g ? '' : g.same ? `<div class="tag8-l"><span class="grow">GymDay already has <b>${esc(g.same.name)}</b>, with its pictures and how to do it.</span><button type="button" class="btn sm" data-act="tag8Open" data-id="${esc(g.same.id)}">Open it</button></div>`
      : `<p class="tag8-l">Filled in from the name: ${esc([gr && gr.value, eq && eq.value !== 'Other' ? (eq.value === 'Smith' ? 'Smith machine' : eq.value.toLowerCase()) : '', TRACK[tr && tr.value]].filter(Boolean).join(', '))}. Change anything below.</p>`;
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }          // (the same words stay as they are: a tap on Open it ends the typing, and must still find its button)
  }
  ACT.tag8Open = el => { const id = el.dataset.id; A.closeSheet(); if (ACT.openEx) ACT.openEx({ dataset: { id } }); };
  window.Tag178 = { suggest, chips, fill };
})();
