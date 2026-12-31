/* GymDay – data layer. Persists through the Android bridge when present, otherwise localStorage. */
(function () {
  const A = window.Android;
  const isAndroid = !!(A && typeof A.load === 'function');

  const DEFAULT = {
    v: 1,
    settings: { unit: 'kg', rest: 90, autoRest: true, vibrate: true, reps: true, askSave: true },
    ex: {},          // id -> { max, maxDate, notes, photos:[], video }
    customEx: [],    // user-added exercises
    days: [],        // { id, name, created, items:[{ex, sets, reps}] }
    sessions: [],    // finished sessions
    body: [],        // body-weight entries { id, t, kg }
    meas: [],        // body measurements { id, t, site, v }
    food: [],        // things eaten { id, t, name, kcal, p }
    myFoods: [],     // foods the user saved { id, name, kcal, p, per }
    gone: {},        // deleted records: key -> when (so a delete reaches the user's other devices)
    active: null     // session in progress (stays on this device)
  };

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // lists that travel with the account besides days and workouts: [key in the data, prefix of its change stamps]
  const LISTS = [['body', 'b:'], ['meas', 'm:'], ['food', 'f:'], ['myFoods', 'y:'], ['recipes', 'r:'], ['supps', 'n:'], ['splans', 'q:'], ['slog', 'l:'], ['places', 'w:'], ['acts', 'a:'], ['checks', 'z:'], ['sports', 'p:']];      // v1.8: my recipes, pinned supplements; v1.10: supplement schedules and the days changed; v1.11: restaurants eaten at

  // ---------- how the log is kept on this phone (1.78) ----------
  // Two files: the whole log (the "base", as ever: gymday-data.json, on the website localStorage.gymday) and a small one with what changed since (the
  // "journal"). Until 1.77 every tick of a set wrote the whole log again, which after a year is well over a megabyte each time. Now a save adds ONE line to the
  // journal: the records that changed, the ones deleted, where new ones stand in their list, and the few other parts of the log (the running workout…).
  // Opening GymDay reads the base, then the lines in their order. Each line carries its length and a checksum, so one that was cut off (the phone went
  // off in the middle) is left out and the rest still counts; and the name of the base it belongs to ("_g" at the front of the base), so lines written
  // before a newer base are never laid over it. The whole log is written again when the journal gets long, and whenever more than single records
  // changed (a merge with the account, a backup, a reset), when a line could not be added, or when anything about the lines looked wrong.
  const ALL = [['days', 'd:'], ['sessions', 's:'], ['customEx', 'c:']].concat(LISTS), LIST_OF = {}; for (const [k, p] of ALL) LIST_OF[p] = k;
  const canLog = window.__log178 !== false && (!isAndroid || (typeof A.logAppend === 'function' && typeof A.logLoad === 'function')), LOG_MAX = 262144, LINES_MAX = 400;
  let GEN = '', logLen = 0, lines = 0, needBase = true;          // the base's name, what the journal holds, and whether the next write has to be a whole one
  const h32 = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
  const idOf = r => String(r ? r.id : ''), isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  // one line laid over the log it belongs to
  function applyLine(o, L) {
    const by = {}, at = l => by[l] || (by[l] = { s: [], d: new Set() });
    for (const k of L.d || []) { if (k.startsWith('x:')) { if (o.ex) delete o.ex[k.slice(2)]; } else { const l = LIST_OF[k.slice(0, 2)]; if (l) at(l).d.add(k.slice(2)); } }
    for (const k in L.s || {}) { if (k === 'set') o.settings = L.s[k]; else if (k.startsWith('x:')) { if (!isObj(o.ex)) o.ex = {}; o.ex[k.slice(2)] = L.s[k]; } else { const l = LIST_OF[k.slice(0, 2)]; if (l) at(l).s.push([k.slice(2), L.s[k]]); } }
    for (const l in by) {
      let a = Array.isArray(o[l]) ? o[l] : []; const B = by[l]; if (B.d.size) a = a.filter(r => !B.d.has(idOf(r)));
      if (B.s.length) {
        let ix = null; if (B.s.length > 8) { ix = new Map(); a.forEach((r, i) => { const id = idOf(r); if (!ix.has(id)) ix.set(id, i); }); }
        const fresh = new Map(); for (const [id, rec] of B.s) { const i = ix ? (ix.has(id) ? ix.get(id) : -1) : a.findIndex(r => r && (r.id === id || String(r.id) === id)); if (i >= 0) a[i] = rec; else fresh.set(id, rec); }
        const pos = L.o && L.o[l]; if (pos && Array.isArray(pos[0])) for (const [i, id] of pos) if (fresh.has(id)) { a.splice(Math.max(0, Math.min(+i || 0, a.length)), 0, fresh.get(id)); fresh.delete(id); }
        for (const rec of fresh.values()) a.push(rec);          // a record is never left out, whatever is said about its place
      }
      o[l] = a;
    }
    for (const l in L.o || {}) {          // a list put in another order: all its ids
      const ids = L.o[l]; if (!Array.isArray(ids) || !ids.length || Array.isArray(ids[0]) || !Array.isArray(o[l])) continue; const m = new Map(), dup = []; for (const r of o[l]) { const id = idOf(r); if (m.has(id)) dup.push(r); else m.set(id, r); }
      const out = []; for (const id of ids) if (m.has(id)) { out.push(m.get(id)); m.delete(id); } o[l] = out.concat([...m.values()], dup);
    }
    for (const k in L.k || {}) o[k] = L.k[k];
    if (L.gs || L.gd) { if (!isObj(o.gone)) o.gone = {}; Object.assign(o.gone, L.gs || {}); for (const k of L.gd || []) delete o.gone[k]; }
    for (const k of L.r || []) delete o[k];
  }
  // the lines of the journal, in order: { n: how many counted, bad: how many could not be read, other: how many belong to an older base, gap: a line in the middle is missing }
  function replay(o, text) {
    const R = { n: 0, bad: 0, other: 0, gap: false };
    for (const ln of String(text || '').split('\n')) {
      if (!ln) continue; const m = /^(\d+):([0-9a-z]+):/.exec(ln.slice(0, 24)), j = m ? ln.slice(m[0].length) : ''; let L = null;
      if (m && j.length === +m[1] && h32(j) === m[2]) { try { L = JSON.parse(j); } catch (e) { L = null; } } if (!isObj(L)) { R.bad++; continue; } if (L.g !== GEN) { R.other++; continue; } applyLine(o, L); R.n++; if (R.bad) R.gap = true;
    } return R;
  }
  const logRead = () => { try { if (isAndroid) return typeof A.logLoad === 'function' ? A.logLoad() || '' : ''; const t = localStorage.getItem('gymday-log') || ''; return t.startsWith(GEN) ? t.slice(GEN.length) : ''; } catch (e) { return ''; } };
  function loadRaw() {
    let s = ''; try { s = isAndroid ? A.load() : localStorage.getItem('gymday'); } catch (e) { console.warn('load failed', e); }
    if (!s) return null; let o = null; try { o = JSON.parse(s); } catch (e) { console.warn('load failed', e); try { if (!isAndroid) localStorage.setItem('gymday-bad', s); } catch (x) { /* no room */ } return null; }          // (a file that can't be read is put aside, not written over)
    if (!isObj(o)) return null; GEN = (/^\{"_g":"([\w.]{3,40})",/.exec(s) || [])[1] || ''; delete o._g; if (!GEN) return o;
    const t = logRead(), R = t ? replay(o, t) : { n: 0, bad: 0, other: 0 }; logLen = t.length; lines = R.n; needBase = !!(R.bad || R.other);
    if (R.gap) { const time = k => (Array.isArray(o[k]) ? o[k].sort((x, y) => ((y && y.t) || 0) - ((x && x.t) || 0)) : 0); if (Array.isArray(o.sessions)) o.sessions.sort((x, y) => (y.start || 0) - (x.start || 0)); ['food', 'body', 'meas'].forEach(time); }          // a line is missing: the lists that go by time are put in order again
    return o;
  }

  // 1.30: the meal plan saved what you eat as 'v' / 'e' / 'n'; everything else reads 'veg' / 'egg' / 'nonveg'
  const DIET_LONG = { v: 'veg', e: 'egg', n: 'nonveg' };
  // 1.35.2: calmer at first. A new phone starts with these extras off, and a phone from before 1.35.2 switches to them once
  //. Every one is still in Settings → More features, to switch back on.
  // Today's page starts with five kinds of card (CALM_HIDE are the others, in Arrange this page). Tests keep the old ways
  // with window.__calm = false.
  const CALM = { askSave: false, deload: false, stuck: false, setAsk: false, patterns: false, strength: false, kcSmart: false, pNudge: false, brief: false, wrap: false, ckOn: false };
  const CALM_HIDE = ['sleepw', 'week7', 'fuel', 'shot', 'goals', 'stuck', 'easy', 'rec', 'busy', 'bal', 'pat', 'miss', 'harder', 'mile', 'wrapd'];
  function tidySettings(s) {
    if (DIET_LONG[s.diet]) s.diet = DIET_LONG[s.diet];
    if (!s.calm2 && window.__calm !== false) {
      Object.assign(s, CALM); s.calm2 = 1;
      if (s.home && (Array.isArray(s.home.order) || Array.isArray(s.home.hide))) s.home = { order: Array.isArray(s.home.order) ? s.home.order : [], hide: CALM_HIDE.slice() };
    }
    // 1.51: the three Progress extras (stuck alerts, strength level, patterns) and the three notifications
    // (morning, the meal reminder, evening) are on from the start. They are switched on once, on a new phone and on one from
    // before 1.51 (the calmer start had switched them off); after that they stay as the person sets them. Their cards on Today
    // stay under Arrange this page, as before.
    if (!s.on151 && window.__calm !== false && window.__on151 !== false) {
      delete s.stuck; delete s.patterns; delete s.strength;
      if (window.__notif3 !== false) { delete s.brief; delete s.wrap; delete s.mealChk; }
      s.on151 = 1;
    }
    return s;
  }
  // 1.42.1 (68): a dish added from a restaurant's menu on the web kept protein, carbs, fat and fibre as text ("12.5"), and the day's
  // totals strung the text together (NaN, or a wrong number). Wherever food is kept, such text is made a number again.
  const NUMK = ['kcal', 'p', 'c', 'f', 'fib', 'cr', 'g', 'mg', 'q'];
  function tidyNums(list, depth) {
    if (!Array.isArray(list) || depth > 2) return;
    for (const o of list) {
      if (!o || typeof o !== 'object') continue;
      for (const k of NUMK) if (typeof o[k] === 'string' && o[k].trim() !== '' && isFinite(+o[k])) { o[k] = +o[k]; needBase = true; }
      tidyNums(o.items, depth + 1);
    }
  }
  function tidyFood(d) { for (const k of ['food', 'myFoods', 'recipes', 'places']) tidyNums(d[k], 0); }
  // 1.62: ids. The app makes them from letters, digits and _ . : - only, and screens put them into attributes. A backup
  // file (or data an older version took from one and synced) could carry any text there; such an id is replaced by one made from it,
  // the same on every phone, so a sync still sees one entry, and a workout keeps its day (dayId gets the same treatment).
  const ID_OK = /^[\w.:-]{1,80}$/;
  const idOk = v => v == null || v === '' || (typeof v === 'string' && ID_OK.test(v)) || (typeof v === 'number' && isFinite(v));          // '' is a quick workout's day
  function idFrom(v) {
    const t = typeof v === 'string' ? v : (JSON.stringify(v) || String(v));
    let h = 0x811c9dc5;
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'x' + h.toString(36) + t.length.toString(36);
  }
  function idLists(d) { const out = [d.days, d.sessions]; for (const [k] of LISTS) out.push(d[k]); return out.filter(Array.isArray); }
  function idsBad(d) {
    if (!d || typeof d !== 'object') return false;
    if (d.active && typeof d.active === 'object' && !idOk(d.active.dayId)) return true;
    return idLists(d).some(l => l.some(o => o && typeof o === 'object' && (!idOk(o.id) || !idOk(o.dayId))));
  }
  function tidyIds(d) {
    if (!idsBad(d)) return d; if (d === data) needBase = true;          // (1.78: what was put right is written with the whole log)
    for (const l of idLists(d)) for (const o of l) if (o && typeof o === 'object') { if (!idOk(o.id)) o.id = idFrom(o.id); if (!idOk(o.dayId)) o.dayId = idFrom(o.dayId); }
    if (d.active && typeof d.active === 'object' && !idOk(d.active.dayId)) d.active.dayId = idFrom(d.active.dayId);
    return d;
  }
  // (1.78: a copy of the empty log, not the empty log itself: on a new phone what was logged in the first session went into it, and signing out or "Delete all my
  // data" in that same session brought it back)
  const data = Object.assign({}, JSON.parse(JSON.stringify(DEFAULT)), loadRaw() || {}), set0 = JSON.stringify(data.settings);
  data.settings = tidySettings(Object.assign({}, DEFAULT.settings, data.settings || {})); if (JSON.stringify(data.settings) !== set0) needBase = true;
  tidyFood(data);
  if (!data.gone) data.gone = {};
  for (const [k] of LISTS) if (!Array.isArray(data[k])) data[k] = [];
  tidyIds(data);

  // ---------- this device only: sign-in and sync bookkeeping (never part of the synced data) ----------
  let metaWas = '';          // 1.78: what is written, so the same text is not written again
  function loadMeta() {
    try { const s = (isAndroid && A.metaLoad) ? A.metaLoad() : localStorage.getItem('gymday-meta'); if (s) { const m = JSON.parse(s) || {}; metaWas = s; return m; } } catch (e) { console.warn('meta load failed', e); }
    return {};
  }
  const meta = loadMeta();
  function saveMeta() {
    const s = JSON.stringify(meta); if (s === metaWas) return;
    try { if (isAndroid && A.metaSave) { if (A.metaSave(s) === false) return; } else localStorage.setItem('gymday-meta', s); metaWas = s; } catch (e) { console.warn('meta save failed', e); }
  }

  // ---------- change stamps (for syncing between devices) ----------
  // Every record carries u = when it last changed, and a deleted record leaves a note in data.gone.
  // Both are worked out here at save time by comparing with the last saved copy, so no screen has to remember to.
  const exEmpty = d => !d || (!d.max && !d.orm && !String(d.notes || '').trim() && !(d.photos || []).length && !d.video && !d.fav && !d.hide && !d.goal && !d.ormNo);
  function records() {
    const out = [];
    for (const d of data.days) out.push(['d:' + d.id, d]);
    for (const s of data.sessions) out.push(['s:' + s.id, s]);
    for (const c of data.customEx) out.push(['c:' + c.id, c]);
    for (const [k, pre] of LISTS) for (const r of (data[k] || [])) out.push([pre + r.id, r]);
    for (const id in data.ex) if (!exEmpty(data.ex[id])) out.push(['x:' + id, data.ex[id]]);
    out.push(['set', data.settings]);
    return out;
  }
  // 1.78: `snap` holds each record's own text, stamp included, so looking for changes is one plain JSON.stringify a record (it was one with a function
  // called for every value: four times as slow on a year of logs), and the same texts go into the journal as they are.
  let snap = new Map(), lastT = 0;
  const bare = t => { try { const r = JSON.parse(t); delete r.u; return JSON.stringify(r); } catch (e) { return t; } };          // a record's text without its stamp, as the bin keeps it
  function resnap() { snap = new Map(); for (const [k, rec] of records()) snap.set(k, JSON.stringify(rec)); }
  function stamp() {
    const n0 = Date.now(), now = lastT = lastT >= n0 && lastT - n0 < 1000 ? lastT + 1 : n0, seen = new Set();          // (two saves in one millisecond get two stamps; a clock put back is followed)
    if (!data.gone) data.gone = {};
    for (const [k, rec] of records()) {
      const s = JSON.stringify(rec), twice = seen.has(k); seen.add(k); if (twice) needBase = true; if (snap.get(k) === s || (twice && bare(s) === bare(snap.get(k) || ''))) continue;
      rec.u = Math.max(now, (+rec.u || 0) + 1); snap.set(k, JSON.stringify(rec)); delete data.gone[k];          // (always a later stamp than the one it had, so the change wins on the other phones too)
    }
    // v1.23 Recently deleted: what this save finds gone is kept on this phone for 30 days (snap holds its last saved text).
    // A big sweep in one go (a restored backup, "Delete all my data") is not a slip of the finger and is left out.
    const lost = [...snap.keys()].filter(k => !seen.has(k)), keep = !binOff && lost.length <= 150;
    let dirty = false;
    for (const k of lost) {
      if (keep && !binNot.delete(k) && k !== 'set' && !BIN_SKIP.some(p => k.startsWith(p))) { if (!Array.isArray(meta.bin)) meta.bin = []; meta.bin.push({ k, j: bare(snap.get(k)), at: now }); dirty = true; }
      snap.delete(k); data.gone[k] = now;
    }
    if (Array.isArray(meta.bin) && meta.bin.length) {            // back again (Undo, or restored), or older than 30 days: out of the bin
      const n = meta.bin.length;
      meta.bin = meta.bin.filter(b => !seen.has(b.k) && now - b.at < BIN_DAYS * 86400000).slice(-BIN_MAX);
      if (dirty || meta.bin.length !== n) saveMeta();
    }
  }
  const BIN_DAYS = 30, BIN_MAX = 300, BIN_SKIP = ['l:', 'x:'];      // not kept: a supplement's day notes, an exercise's emptied record
  let binOff = false;
  const binNot = new Set();          // 1.78: records that made way for another by themselves (bring178.js): nobody deleted those
  // put deleted records back: [key@when, …]. Each gets a new change stamp, so the other devices get it back too.
  function binRestore(ids) {
    const want = new Set(ids); let n = 0;
    for (const b of (meta.bin || [])) {
      if (!want.has(b.k + '@' + b.at)) continue;
      let rec; try { rec = JSON.parse(b.j); } catch (e) { continue; }
      const pre = b.k.slice(0, 2), id = b.k.slice(2), l = LISTS.find(x => x[1] === pre);
      const list = pre === 'd:' ? data.days : pre === 's:' ? data.sessions : pre === 'c:' ? data.customEx : l ? (data[l[0]] = data[l[0]] || []) : null;
      if (!list || list.some(r => String(r.id) === id)) continue;
      list.push(rec); n++;
    }
    if (n) { data.sessions.sort((a, b) => b.start - a.start); save(true); }
    return n;
  }
  const bin = { list: () => (Array.isArray(meta.bin) ? meta.bin : []), restore: binRestore, empty: () => { meta.bin = []; saveMeta(); }, not: k => binNot.add(k), DAYS: BIN_DAYS };
  resnap();

  let revN = 0; const rev = () => revN;          // 1.72: goes up with every change that is saved, so a count made from the log can be kept until the next one
  // ---------- writing (1.78): what this phone's files hold, and the difference to what is in memory ----------
  // W: each record's text as it was last written, the empty exercise notes (they are no records, but were always kept), each list's ids in their order, the
  // other parts of the log, and the notes of what was deleted
  const W = { r: new Map(), x: new Map(), o: {}, k: {}, g: {} }, OWN = new Set(ALL.map(([k]) => k).concat('ex', 'settings', 'gone'));
  const idsOf = l => (data[l] || []).map(idOf), emptyEx = () => { const m = new Map(); for (const id in data.ex) if (exEmpty(data.ex[id])) m.set(id, JSON.stringify(data.ex[id])); return m; };
  const partsOf = () => { const o = {}; for (const k in data) { if (OWN.has(k)) continue; const t = JSON.stringify(data[k]); if (t !== undefined) o[k] = t; } return o; };
  function written() { W.r = new Map(snap); W.x = emptyEx(); W.o = {}; for (const [l] of ALL) W.o[l] = idsOf(l); W.k = partsOf(); W.g = Object.assign({}, data.gone); }
  // where new records stand: null (nothing to say), [[place, id]…] when the rest kept its order, else all the ids
  function places(was, now) {
    if (was.length === now.length && was.every((v, i) => v === now[i])) return null; const N = new Set(now), O = new Set(was), kept = was.filter(v => N.has(v)), add = [], rest = []; now.forEach((v, i) => { if (O.has(v)) rest.push(v); else add.push([i, v]); });
    return rest.length === kept.length && rest.every((v, i) => v === kept[i]) ? (add.length ? add : null) : now;
  }
  /** What changed since the last write, as one line's JSON; '' when nothing did. `put(true)` notes it as written. */
  function delta() {
    const S = [], del = [], o = {}, x = emptyEx(), ids = {}, k = partsOf(), ks = [], r = [], gs = {}, gd = []; let any = false;
    for (const [key, t] of snap) if (W.r.get(key) !== t) S.push([key, t]); for (const key of W.r.keys()) if (!snap.has(key) && !(key.startsWith('x:') && x.has(key.slice(2)))) del.push(key);
    for (const [id, t] of x) if (W.x.get(id) !== t || W.r.has('x:' + id)) S.push(['x:' + id, t]); for (const id of W.x.keys()) if (!x.has(id) && !snap.has('x:' + id)) del.push('x:' + id);
    for (const [l] of ALL) { ids[l] = idsOf(l); const q = places(W.o[l] || [], ids[l]); if (q) { o[l] = q; any = true; } }
    for (const n in k) if (W.k[n] !== k[n]) ks.push(JSON.stringify(n) + ':' + k[n]); for (const n in W.k) if (!(n in k)) r.push(n);
    const G = data.gone || {}; for (const n in G) if (W.g[n] !== G[n]) gs[n] = G[n]; for (const n in W.g) if (!(n in G)) gd.push(n);
    const gsN = Object.keys(gs).length; if (!any && !S.length && !del.length && !ks.length && !r.length && !gsN && !gd.length) return { t: '' };
    return { t: `{"g":"${GEN}"${S.length ? `,"s":{${S.map(([key, t]) => JSON.stringify(key) + ':' + t).join(',')}}` : ''}${del.length ? `,"d":${JSON.stringify(del)}` : ''}${any ? `,"o":${JSON.stringify(o)}` : ''}${ks.length ? `,"k":{${ks.join(',')}}` : ''}${r.length ? `,"r":${JSON.stringify(r)}` : ''}${gsN ? `,"gs":${JSON.stringify(gs)}` : ''}${gd.length ? `,"gd":${JSON.stringify(gd)}` : ''}}`,
      put() { for (const [key, t] of S) { if (snap.has(key)) W.r.set(key, t); else W.r.delete(key); } for (const key of del) W.r.delete(key); W.x = x; W.o = ids; W.k = k; W.g = Object.assign({}, G); } };
  }
  let said = false; const failed = () => { console.warn('save failed'); if (!said) { said = true; setTimeout(() => { if (window.toast) window.toast('GymDay couldn’t save that. Is your phone’s storage full?'); }, 300); } return false; };
  // one line more in the journal; false: it could not be added (or another tab of the website wrote meanwhile), so the whole log is written instead
  function append(j) {
    const ln = `\n${j.length}:${h32(j)}:${j}`; try {
      if (isAndroid) { if (A.logAppend(ln) === false) return false; } else { const t = localStorage.getItem('gymday-log') || ''; if (!t.startsWith(GEN) || t.length !== GEN.length + logLen) return false; localStorage.setItem('gymday-log', t + ln); }
    } catch (e) { return false; } logLen += ln.length; lines++; return true;
  }
  // the whole log. The new base has a new name, so whatever the journal still holds is of an older one even if the phone stops between the two steps
  function writeBase() {
    const g = `${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}`, s = JSON.stringify(data); let ok = false;
    try { if (isAndroid) { ok = A.save(canLog ? `{"_g":"${g}",${s.slice(1)}` : s) !== false; if (ok && canLog && A.logClear) A.logClear(); } else { localStorage.setItem('gymday', canLog ? `{"_g":"${g}",${s.slice(1)}` : s); ok = true; if (canLog) localStorage.setItem('gymday-log', g); } } catch (e) { ok = false; }
    if (!ok) { needBase = true; return failed(); } said = false; needBase = !canLog; GEN = canLog ? g : ''; logLen = 0; lines = 0; written(); return true;
  }
  let tidyT = null;
  function write(whole) {
    revN++; if (whole || needBase || !canLog || !GEN) return writeBase(); const d = delta(); if (!d.t) return true; if (d.t.length > LOG_MAX / 2 || !append(d.t)) return writeBase(); d.put();
    if ((logLen > LOG_MAX || lines > LINES_MAX) && !tidyT) tidyT = setTimeout(() => { tidyT = null; const go = () => { if (logLen > LOG_MAX || lines > LINES_MAX) { stamp(); writeBase(); } }; if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 20000 }); else go(); }, 4000); return true;          // (the long journal becomes a new base in a quiet moment)
  }
  if (!needBase) written();
  // the iPhone's app says afterwards when a line, or the whole log, could not be written: the whole log is tried once more (at most once a minute), and the person is told
  let failAt = 0; window.onSaveFail = () => { needBase = true; failed(); }; window.onLogFail = () => { needBase = true; if (Date.now() - failAt < 60000) return; failAt = Date.now(); save(true); };

  let saveTimer = null;
  function save(now) {
    revN++; if (saveTimer) clearTimeout(saveTimer);
    const doSave = () => { saveTimer = null; stamp(); write(); };
    if (now) doSave(); else saveTimer = setTimeout(doSave, 400);   // one write after a burst of typing, not one per key
    if (window.Cloud) window.Cloud.touch();
  }
  // A change still waiting for its write is written at once when the page is closed, reloaded or put in the background.
  const flushSave = () => { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; stamp(); write(); } };
  /** 1.78: a tick in the running workout: only that workout is written, at once; the look at everything else comes 0.4 s later, as after typing. Never for the
      moment a workout begins or ends (then it has to be in one write with the list it goes to). */
  function saveRun() {
    const a = data.active, was = W.k.active; if (!a || !a.id || !was || needBase || !canLog || !GEN || !was.includes(`"id":${JSON.stringify(a.id)}`)) { save(true); return; }
    revN++; const t = JSON.stringify(a); if (t !== was) { if (!append(`{"g":"${GEN}","k":{"active":${t}}}`)) { save(true); return; } W.k.active = t; } save();
  }
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) return; flushSave(); if (logLen > LOG_MAX / 4 || lines > LINES_MAX / 4) { stamp(); writeBase(); } });          // (1.78: going away with a long journal: the whole log once)

  // ---------- syncing: what goes to the account, and how two copies are combined ----------
  // Same text for the same content whatever order the keys are in (the server reorders keys).
  function stable(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  // 1.62 (B2): the AI permissions: photos and screenshots read by AI (aiOk), Ask (askOk), the photo reader told about the person
  // (aiMe) and what GymDay remembers about their food sent with a meal (aiKnow). Set one only through setPerm, when the person
  // chooses: the value goes in settings as before (every screen reads it there) and its own record keeps when it was chosen.
  const PERMS = ['aiOk', 'askOk', 'aiMe', 'aiKnow', 'askLook', 'vxAi', 'doOk', 'probOk', 'fixShare'];          // 1.63: askLook = Ask may send the result of a lookup in the log; vxAi = the words heard in a food box checked by AI (0 = not now); 1.65: doOk = Do it for me may send the screen it works on (agent.js)
  function setPerm(k, v) {
    if (!PERMS.includes(k)) return;
    const off = v == null || v === false;
    if (off) delete data.settings[k]; else data.settings[k] = v;
    if (!data.perm || typeof data.perm !== 'object') data.perm = {};
    data.perm[k] = { v: off ? null : v, t: Date.now() };
  }
  // Everything except the workout in progress.
  function syncDoc() {
    stamp();
    const ex = {}; for (const id in data.ex) if (!exEmpty(data.ex[id])) ex[id] = data.ex[id];
    return JSON.parse(JSON.stringify({ v: data.v || 1, settings: data.settings, perm: data.perm && typeof data.perm === 'object' ? data.perm : {}, ex, customEx: data.customEx, days: data.days, sessions: data.sessions, body: data.body || [], meas: data.meas || [], food: data.food || [], myFoods: data.myFoods || [], recipes: data.recipes || [], supps: data.supps || [], splans: data.splans || [], slog: data.slog || [], places: data.places || [], acts: data.acts || [], checks: data.checks || [], sports: data.sports || [], gone: data.gone || {} }));
  }
  // ---------- 1.78: only what changed goes to the account (gd_save2, server v1.26) ----------
  // Until 1.77 the whole log was sent after every change. Now a save sends the records whose stamp is from after the last save, each with its place in its list,
  // what was deleted, and a few sums over EVERY list (how many, their stamps, their places, their names). The server lays the changes over what it has and
  // works out the same sums; if one differs it saves nothing and says so, and the whole log is sent as before. So a mistake here costs a longer upload,
  // never a record.
  const stampOf = r => Math.floor(+(r && r.u)) || 0, nameNo = s => { const n = s.length; return (n ? s.charCodeAt(n - 1) : 0) + (n > 1 ? 128 * s.charCodeAt(n - 2) : 0) + (n > 2 ? 16384 * s.charCodeAt(n - 3) : 0); };
  function sums(a) { let x = 0, y = 0, z = 0; a.forEach((r, i) => { const u = stampOf(r); x += u % 999983; y += (i + 1) * (u % 1000003); z += (i + 1) * nameNo(idOf(r)); }); return [a.length, x, y, z]; }
  const BY_HAND = ['days', 'customEx', 'myFoods', 'recipes', 'supps', 'splans', 'places'];          // lists whose order is the person's, not the time's
  const orders = d => { const o = {}; for (const l of BY_HAND) o[l] = h32(((d || data)[l] || []).map(idOf).join()); return o; };
  /** The sums over everything: the server works out the same from what it has. */
  function check() {
    const c = {}; for (const [l] of ALL) c[l] = sums(data[l] || []);
    let n = 0, x = 0, y = 0; for (const id in data.ex) { const r = data.ex[id]; if (exEmpty(r)) continue; const u = stampOf(r); n++; x += u % 999983; y += nameNo(id) * (u % 1009 + 1); } c.ex = [n, x, y]; c.set = stampOf(data.settings);
    n = x = 0; for (const k in data.gone || {}) { n++; x += (Math.floor(+data.gone[k]) || 0) % 999983; } c.gone = [n, x]; return c;
  }
  const checkNo = c => h32(JSON.stringify(c || check())), permNo = d => h32(stable(isObj((d || data).perm) ? (d || data).perm : {}));
  /** A moment, kept when the account has what this phone has now: everything changed from now on has a stamp of at least `at`; the order of the lists the person
   *  sorts; the sums; the permissions; and the stamps from after it that are there already (another phone's clock runs ahead), or those records would be sent every time.
   *  base: the account has this instead (another phone saved in between, and both were put together). What differs from it is still to be sent, whatever its stamp says. */
  function moment(base) {
    stamp(); const at = lastT + 1, m = { at, ord: orders(base), sum: checkNo(), perm: permNo(base), era }, had = {}; let n = 0;
    for (const [k, rec] of records()) { const u = stampOf(rec); if (u >= at) { had[k] = u; n++; } } for (const k in data.gone || {}) if (data.gone[k] >= at) { had['-' + k] = data.gone[k]; n++; }
    if (n) m.had = had;
    if (base) {
      const must = differs(base), M = new Set(must), re = ALL.filter(([l, pre]) => { const here = new Set(idsOf(l)), same = a => (a || []).map(idOf).filter(id => here.has(id) && !M.has(pre + id)).join(); return same(data[l]) !== same(base[l]); }).map(x => x[0]);
      const drop = Object.keys(base.gone || {}).filter(k => !(k in (data.gone || {})) && !M.has(k)); n += must.length + drop.length;
      if (must.length) m.must = must; if (re.length) m.re = re; if (drop.length) m.drop = drop;          // (re: the same records in another order; drop: notes of deletes that are over a year old now)
    }
    if (n > 400) { m.at = 0; delete m.had; delete m.must; delete m.re; delete m.drop; } return m;          // (a clock that far off: the whole log each time, as before)
  }
  // the records that are not the same in the log on this phone and in that one: their keys, and '-' + key for what was deleted
  function differs(base) {
    const B = new Map(), out = []; for (const [l, pre] of ALL) for (const r of base[l] || []) B.set(pre + idOf(r), stable(r)); for (const id in base.ex || {}) B.set('x:' + id, stable(base.ex[id])); B.set('set', stable(base.settings));
    for (const [k, rec] of records()) if (B.get(k) !== stable(rec)) out.push(k);
    const g = base.gone || {}; for (const k in data.gone || {}) if (g[k] !== data.gone[k]) out.push('-' + k); return out;
  }
  /** What changed since that moment: { n: how much, odd: nothing by the stamps, yet it is not the same as then, p: the patch for the server }.
   *  whole: with the order of every list (asked when the sums differ: a list was sorted again in between, which no stamp tells). */
  function patch(sent, whole) {
    stamp(); const at = sent.at, c = check(), p = { lists: {}, chk: c }, G = data.gone || {}, L = l => p.lists[l] || (p.lists[l] = {}), gone = {}, ex = { set: {}, del: [] }, now = orders(), had = sent.had || {}, must = new Set(sent.must || []), fresh = (k, u) => must.has(k) || (u >= at && had[k] !== u); let n = 0;
    const ids = {}, there = (l, id) => (ids[l] || (ids[l] = new Set(idsOf(l)))).has(id), note = k => { if (k in G) gone[k] = G[k]; };          // (a note of a delete can stand beside a record that was changed after it, on a phone whose clock is ahead)
    for (const k in G) if (fresh('-' + k, G[k])) { gone[k] = G[k]; n++; const l = LIST_OF[k.slice(0, 2)], id = k.slice(2); if (l) { if (!there(l, id)) (L(l).del = L(l).del || []).push(id); } else if (k.startsWith('x:') && !(data.ex[id] && !exEmpty(data.ex[id]))) ex.del.push(id); }
    for (const [l, pre] of ALL) { const a = data[l] || [], set = []; a.forEach((r, i) => { const k = pre + idOf(r); if (fresh(k, stampOf(r))) { set.push([i, r]); note(k); } }); if (set.length) { L(l).set = set; n += set.length; } if ((l in now && now[l] !== (sent.ord || {})[l]) || (sent.re && sent.re.includes(l))) { L(l).ids = idsOf(l); n++; } else if (whole && a.length > 1) L(l).ids = idsOf(l); }
    for (const id in data.ex) { const r = data.ex[id]; if (!exEmpty(r) && fresh('x:' + id, stampOf(r))) { ex.set[id] = r; note('x:' + id); n++; } } if (Object.keys(ex.set).length || ex.del.length) p.ex = ex;
    if (fresh('set', c.set)) { p.settings = data.settings; n++; } p.perm = isObj(data.perm) ? data.perm : {}; if (sent.perm !== permNo()) n++;
    if (Object.keys(gone).length) p.gone = gone; const drop = (sent.drop || []).filter(k => !(k in G)); if (drop.length) { p.drop = drop; n++; } return { n, odd: !n && !!sent.sum && sent.sum !== checkNo(c), p };
  }
  // a = this device, b = the account. Record by record the newer one wins (the account's on a tie),
  // a record only one side has is kept, and a delete wins over anything older than it.
  function mergeDocs(a, b) {
    a = a || {}; b = b || {};
    if (idsBad(a)) a = tidyIds(JSON.parse(JSON.stringify(a)));          // 1.62
    if (idsBad(b)) b = tidyIds(JSON.parse(JSON.stringify(b)));
    const gone = Object.assign({}, b.gone || {});
    for (const k in (a.gone || {})) gone[k] = Math.max(gone[k] || 0, a.gone[k]);
    const alive = (k, rec) => !(gone[k] && gone[k] >= (rec.u || 0));
    // The account's order comes first and anything only this device has is added after it. Every device
    // follows the same rule, so they all end up with the same order instead of taking turns rewriting it.
    const list = (la, lb, pre) => {
      const map = new Map(), order = [];
      for (const r of lb || []) { if (r && r.id != null && !map.has(r.id)) { map.set(r.id, r); order.push(r.id); } }
      for (const r of la || []) {
        if (!r || r.id == null) continue;
        const cur = map.get(r.id);
        if (!cur) { map.set(r.id, r); order.push(r.id); } else if ((r.u || 0) > (cur.u || 0)) map.set(r.id, r);
      }
      return order.map(id => map.get(id)).filter(r => alive(pre + r.id, r));
    };
    const out = { v: Math.max(a.v || 1, b.v || 1) };
    const sa = a.settings || {}, sb = b.settings || {};
    out.settings = Object.assign({}, (b.settings && (sb.u || 0) >= (sa.u || 0)) ? sb : sa);
    // 1.62 (B2): the AI permissions travel in a record of their own, one time per permission, and the latest deliberate choice wins
    // on every phone. They are laid over whichever settings record won, so an unrelated settings change on a phone that had not
    // heard of a withdrawal can never bring the permission back. (An older version drops this record when it saves; every 1.62
    // phone still has its own copy and puts it back at its next sync.)
    out.perm = {};
    const pa = a.perm && typeof a.perm === 'object' ? a.perm : {}, pb = b.perm && typeof b.perm === 'object' ? b.perm : {};
    const okP = x => !!x && typeof x === 'object' && isFinite(+x.t) && +x.t <= Date.now() + 864e5;          // (a time far in the future is no choice)
    for (const k of PERMS) {
      const x = okP(pa[k]) ? pa[k] : null, y = okP(pb[k]) ? pb[k] : null, w = x && y ? (+y.t >= +x.t ? y : x) : x || y;
      if (!w) continue;
      out.perm[k] = { v: w.v == null ? null : w.v, t: +w.t };
      if (w.v == null) delete out.settings[k]; else out.settings[k] = w.v;
    }
    out.ex = {};
    for (const id in (b.ex || {})) if (!exEmpty(b.ex[id])) out.ex[id] = b.ex[id];
    for (const id in (a.ex || {})) {
      const r = a.ex[id]; if (exEmpty(r)) continue;
      const cur = out.ex[id];
      if (!cur || (r.u || 0) > (cur.u || 0)) out.ex[id] = r;
    }
    for (const id in out.ex) if (!alive('x:' + id, out.ex[id])) delete out.ex[id];
    out.customEx = list(a.customEx, b.customEx, 'c:');
    out.days = list(a.days, b.days, 'd:');
    out.body = list(a.body, b.body, 'b:').sort((x, y) => (y.t || 0) - (x.t || 0));
    out.meas = list(a.meas, b.meas, 'm:').sort((x, y) => (y.t || 0) - (x.t || 0));
    out.food = list(a.food, b.food, 'f:').sort((x, y) => (y.t || 0) - (x.t || 0));
    out.myFoods = list(a.myFoods, b.myFoods, 'y:');
    out.recipes = list(a.recipes, b.recipes, 'r:');
    out.supps = list(a.supps, b.supps, 'n:');
    out.splans = list(a.splans, b.splans, 'q:');
    out.places = list(a.places, b.places, 'w:');
    out.acts = list(a.acts, b.acts, 'a:');
    out.sports = list(a.sports, b.sports, 'p:');                             // v1.17: activities added on the Food tab (sports.js)
    out.checks = list(a.checks, b.checks, 'z:');                             // v1.13: sleep and how sore, one a day (Recovery)                                   // v1.13: a day's activity read from watch screenshots
    out.slog = list(a.slog, b.slog, 'l:');
    out.sessions = list(a.sessions, b.sessions, 's:').sort((x, y) => ((y.start || 0) - (x.start || 0)) || (String(x.id) < String(y.id) ? -1 : 1));
    const old = Date.now() - 400 * 86400000;
    out.gone = {}; for (const k in gone) if (gone[k] > old) out.gone[k] = gone[k];
    return JSON.parse(JSON.stringify(out));
  }
  // Put a combined copy in place of what is in memory (the objects every screen already holds stay the same ones).
  function applyDoc(doc) {
    const active = data.active;
    Object.keys(data).forEach(k => delete data[k]);
    Object.assign(data, JSON.parse(JSON.stringify(DEFAULT)), JSON.parse(JSON.stringify(doc)));
    data.settings = tidySettings(Object.assign({}, DEFAULT.settings, data.settings || {}));
    tidyFood(data);
    if (!data.gone) data.gone = {};
    for (const [k] of LISTS) if (!Array.isArray(data[k])) data[k] = [];
    data.active = active;
    tidyIds(data);
    resnap();
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    write(true);
  }
  // Empty this device without leaving delete notes behind (used when switching account or signing out):
  // a note left here would later delete the same things from whichever account signs in next.
  // 1.78: every picture this log points at. Until 1.77 only the photos of exercises went when the log was deleted or the phone was signed out: those of meals, of
  // supplements and of meals still waiting to be read stayed behind, unseen, in GymDay's own folder.
  function picsOf(d) {
    const s = new Set(); for (const id in d.ex || {}) for (const p of (d.ex[id] || {}).photos || []) s.add(p); for (const f of d.food || []) for (const p of [f.pic, f.big].concat(f.more || [])) if (p) s.add(p);
    for (const x of d.supps || []) if (x.pic) s.add(x.pic); for (const x of d.splans || []) if (x.own && x.own.pic) s.add(x.own.pic); return [...s].filter(p => typeof p === 'string');
  }
  function dropPics() { for (const p of picsOf(data)) deletePhoto(p); for (const w of Array.isArray(meta.kcWait) ? meta.kcWait : []) for (const p of (w.pics || []).concat(w.id + '-t')) deletePhoto(p); }
  function wipeLocal() {
    dropPics();
    data.active = null;
    anew(); applyDoc({}); sideOut();
  }
  // 1.75: what this phone keeps beside the log (the small pictures of usual foods, the places ordered from, how long GymDay has been used) goes with it
  function sideOut() { for (const k of ['gymday-us175', 'gymday-places']) try { localStorage.removeItem(k); } catch (e) { /* no storage */ } for (const k of ['uzPic', 'first5', 'od5', 'fbAt5', 'born', 'setup', 'chk8', 'yd8', 'kcWait']) delete meta[k]; saveMeta(); }          // (1.78: the birth month and how far the first questions got)
  function hasData() { return !!(data.days.length || data.sessions.length || data.customEx.length || LISTS.some(([k]) => (data[k] || []).length) || Object.keys(data.ex).some(id => !exEmpty(data.ex[id]))); }

  // ---------- photos ----------
  const photoCache = {};
  function savePhoto(id, dataUrl) {
    photoCache[id] = dataUrl;
    if (isAndroid) return A.savePhoto(id, dataUrl);
    try { localStorage.setItem('gymday-photo-' + id, dataUrl); return true; } catch (e) { return false; }
  }
  // a photo fetched from the account: keep it for this visit even if the browser has no room to store it
  function cachePhoto(id, dataUrl) { if (!savePhoto(id, dataUrl)) photoCache[id] = dataUrl; }
  function loadPhoto(id) {
    if (photoCache[id]) return photoCache[id];
    let d = '';
    if (isAndroid) d = A.loadPhoto(id); else d = localStorage.getItem('gymday-photo-' + id) || '';
    if (d) photoCache[id] = d;
    return d;
  }
  // Each setup photo can have a small preview stored as 't_<id>'. When signed in, the full photo lives in the
  // account and only the preview stays on the phone (cloud.js); in phone-only mode the full photo stays here.
  function dropFull(id) {
    delete photoCache[id];
    if (isAndroid) A.deletePhoto(id); else localStorage.removeItem('gymday-photo-' + id);
  }
  function deletePhoto(id) { dropFull(id); dropFull('t_' + id); }
  const showPhoto = id => loadPhoto('t_' + id) || loadPhoto(id);        // what a small tile shows
  function memPhoto(id, dataUrl) { photoCache[id] = dataUrl; }           // held for this visit only, never stored

  // ---------- exercises ----------
  const GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Cardio'];
  const EQUIP = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Smith', 'Bodyweight', 'Cardio', 'Other'];

  function allExercises() { return window.EXERCISES.concat(data.customEx || []); }
  // 1.72: found by its id at once. Every count of a workout asks for each of its exercises, and going through the whole list each time was most of the wait on pages that add up years of workouts
  let exIdx = null, exOf = null, exLen = -1;
  function getEx(id) {
    const E = window.EXERCISES; if (exOf !== E || exLen !== E.length) { exIdx = new Map(); for (const e of E) if (!exIdx.has(e.id)) exIdx.set(e.id, e); exOf = E; exLen = E.length; }
    const e = exIdx.get(id); if (e) return e; for (const c of data.customEx || []) if (c.id === id) return c; return undefined;
  }
  function exData(id) {
    if (!data.ex[id]) data.ex[id] = { max: null, maxDate: null, notes: '', photos: [], video: '' };
    const d = data.ex[id];
    if (!d.photos) d.photos = [];
    return d;
  }

  // ---------- days ----------
  function addDay(name, items) {
    const d = { id: uid(), name: name || 'New day', created: Date.now(), items: items || [] };
    data.days.push(d); save(); return d;
  }
  function getDay(id) { return data.days.find(d => d.id === id); }
  function deleteDay(id) { data.days = data.days.filter(d => d.id !== id); save(); }

  // ---------- sessions / stats ----------
  function sessionsFor(exId) {
    const out = [];
    for (const s of data.sessions) {
      for (const it of s.items) {
        if (it.ex === exId && !it.skipped) {
          const done = (it.sets || []).filter(x => x.done);
          // warm-up sets are logged, but records, targets and charts are about the working sets (all: every ticked set)
          const hard = done.filter(x => x.kind !== 'w');
          if (done.length) out.push({ session: s, sets: hard.length ? hard : done, all: done, item: it });      // item: v1.25 (its own timer, its usual number of sets)
        }
      }
    }
    return out.sort((a, b) => b.session.start - a.session.start);
  }
  // the starting point for next time: the latest workout whose numbers the owner chose to keep
  // 1.79: an attempt at a one-rep max (kind 'm') and the warm-ups to it (mx) are not how someone trains: next time starts from the other sets
  const daily = x => x.kind !== 'm' && !x.mx;
  function lastFor(exId) {
    for (const r of sessionsFor(exId)) {
      if (r.session.keep === false) continue; if (r.all.every(daily)) return r;
      const all = r.all.filter(daily), sets = r.sets.filter(daily); if (all.length) return Object.assign({}, r, { sets: sets.length ? sets : all, all });
    }
    return null;
  }
  function bestFor(exId) {
    let best = null; const as = !!(getEx(exId) || {}).assist;          // 1.49 (b): an assisted machine's best set is the least help
    for (const r of sessionsFor(exId)) for (const s of r.sets) {
      const w = +s.w || 0, reps = +s.r || 0;
      if (as && !(reps > 0)) continue;
      if (!best || (as ? w < best.w : w > best.w) || (w === best.w && reps > best.r)) best = { w, r: reps, date: r.session.start };
    }
    return best;
  }
  function dayStats(dayId) {
    const ss = data.sessions.filter(s => s.dayId === dayId);
    return { count: ss.length, last: ss.length ? Math.max(...ss.map(s => s.start)) : null };
  }

  // ---------- backup ----------
  function exportJSON() {
    const photos = {};
    for (const id in data.ex) for (const p of (data.ex[id].photos || [])) { const d = loadPhoto(p) || loadPhoto('t_' + p); if (d) photos[p] = d; }
    return JSON.stringify({ app: 'gymday', exported: Date.now(), data, photos });
  }
  // 1.62 (A3): a backup file is whatever someone put in it, so what comes out of it is rebuilt: an exercise of your own keeps only its
  // plain fields (no pictures by address, ids and lengths in bounds) and a photo is kept only under a plain id and only if it is
  // really a picture; names that could reach into the object's own parts ("__proto__") are dropped while it is read
  const PHOTO_ID = /^[A-Za-z0-9_-]{1,64}$/, PHOTO_DATA = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  const cutS = (v, n) => Array.from(String(v == null ? '' : v)).slice(0, n).join('');
  const strsOf = (a, n, m) => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string').slice(0, m).map(x => cutS(x, n));
  function cleanCustomEx(list) {
    return (Array.isArray(list) ? list : []).filter(c => c && typeof c === 'object' && typeof c.id === 'string' && /^c-[A-Za-z0-9_-]{1,60}$/.test(c.id) && typeof c.name === 'string' && c.name.trim()).slice(0, 1000).map(c => ({
      id: c.id, name: cutS(c.name, 80), group: cutS(c.group, 40), primary: strsOf(c.primary, 40, 12), secondary: strsOf(c.secondary, 40, 12), equip: cutS(c.equip, 40), tip: cutS(c.tip, 400), mine: true,
      track: ['weight', 'bw', 'time'].includes(c.track) ? c.track : 'weight', alt: strsOf(c.alt, 80, 12), img: [], steps: strsOf(c.steps, 300, 20) }));
  }
  function importJSON(str) {
    const obj = JSON.parse(str, (k, v) => (k === '__proto__' ? undefined : v));
    if (!obj || obj.app !== 'gymday' || !obj.data) throw new Error('Not a GymDay backup');
    const keepP = {}; PERMS.forEach(k => { if (data.settings && data.settings[k] != null) keepP[k] = data.settings[k]; });          // 1.62 (B2): a backup file never changes the AI permissions
    const keepR = data.perm && typeof data.perm === 'object' ? JSON.parse(JSON.stringify(data.perm)) : {};
    Object.keys(data).forEach(k => delete data[k]);
    Object.assign(data, JSON.parse(JSON.stringify(DEFAULT)), obj.data);
    data.settings = tidySettings(Object.assign({}, DEFAULT.settings, data.settings || {}));
    PERMS.forEach(k => { if (keepP[k] != null) data.settings[k] = keepP[k]; else delete data.settings[k]; });
    data.perm = keepR;
    tidyFood(data);
    if (!data.gone) data.gone = {};
    data.customEx = cleanCustomEx(data.customEx);
    for (const [k] of LISTS) if (!Array.isArray(data[k])) data[k] = [];
    if (!Array.isArray(data.days)) data.days = [];
    if (!Array.isArray(data.sessions)) data.sessions = [];
    tidyIds(data);          // 1.62: a backup's ids never carry markup
    for (const id in (data.ex || {})) { const x = data.ex[id]; if (x && Array.isArray(x.photos)) x.photos = x.photos.filter(p => typeof p === 'string' && PHOTO_ID.test(p)); }
    for (const id in (obj.photos || {})) { const d = obj.photos[id]; if (PHOTO_ID.test(id) && typeof d === 'string' && PHOTO_DATA.test(d)) savePhoto(id, d); }
    anew(); needBase = true; binOff = true; try { save(true); } finally { binOff = false; }
  }
  // everything replaced at once (a backup, "Delete all my data"): the next save to the account is the whole log, not what changed
  let era = 0; function anew() { era++; if (meta.sent) { meta.sent = null; saveMeta(); } }
  function resetAll() {
    dropPics();
    Object.keys(data).forEach(k => delete data[k]);
    Object.assign(data, JSON.parse(JSON.stringify(DEFAULT))); for (const [k] of LISTS) if (!Array.isArray(data[k])) data[k] = [];          // (1.78: every list is there again at once, not only after the next start)
    data.settings = tidySettings(data.settings);
    anew(); needBase = true; binOff = true; try { save(true); } finally { binOff = false; }
    meta.bin = []; sideOut();                                   // "Delete all my data" means all of it
  }

  // 1.46 (15, 16): what one rep of a set moves, in the unit weights are logged in. In the new ways a body-weight exercise counts the
  // share of the body it lifts plus any weight added, and an exercise done with a pair of dumbbells counts both of them.
  // BW_SHARE: pull-ups, chin-ups and dips lift the whole body; a push-up 64% of it, from the knees 49%, with the feet on a 30 cm
  // box 70% (Ebben and others, 2011: the force under the hands as a share of body mass). Other body-weight exercises stay as they
  // were (their reps, and any weight added). DB_PAIR: the dumbbell exercises done with one in each hand; settings.dbPair[id] (1 or 0)
  // is the person's own answer for an exercise.
  // 1.49: the diamond and clap push-ups keep the push-up's shape (64%); the archer pull-up, the muscle-up and the handstand push-up lift the whole body
  const BW_SHARE = { 'push-up': 0.64, 'knee-push-up': 0.49, 'decline-push-up': 0.7, 'archer-push-up': 0.64, 'pull-up': 1, 'chin-up': 1, 'dips-triceps': 1, 'dips-chest': 1,
    'diamond-push-up': 0.64, 'clap-push-up': 0.64, 'archer-pull-up': 1, 'muscle-up': 1, 'handstand-push-up': 1, 'assisted-dip': 1, 'assisted-pull-up': 1,
    // 1.52: the pull-ups, dips and push-ups that came with the v2 artwork (exercises2.js)
    'wide-grip-pull-up': 1, 'neutral-grip-pull-up': 1, 'commando-pull-up': 1, 'l-sit-pull-up': 1, 'chest-to-bar-pull-up': 1, 'negative-pull-up': 1, 'ring-chin-up': 1,
    'one-arm-chin-up': 1, 'weighted-pull-up': 1, 'towel-pull-up': 1, 'ring-muscle-up': 1, 'ring-dip': 1, 'straight-bar-dip': 1,
    'wide-push-up': 0.64, 'spiderman-push-up': 0.64, 'one-arm-push-up': 0.64, 'ring-push-up': 0.64, 'deficit-push-up': 0.64 };
  const DB_PAIR = new Set(['db-shoulder-press', 'arnold-press', 'db-lateral-raise', 'front-raise', 'db-shrug', 'db-curl', 'incline-db-curl', 'spider-curl', 'hammer-curl', 'incline-db-press', 'db-bench-press', 'db-fly',
    'chest-supported-row', 'bulgarian-split-squat', 'walking-lunge', 'step-up', 'spell-caster', 'db-rear-delt-fly', 'incline-db-fly', 'reverse-lunge', 'db-rdl',          // 1.49: the new pair exercises
    'decline-db-press', 'db-squeeze-press', 'db-floor-press', 'neutral-grip-db-press', 'decline-db-fly', 'db-bent-over-row', 'renegade-row', 'db-y-raise', 'db-upright-row',
    'incline-rear-delt-fly', 'db-rear-delt-row', 'cuban-press', 'zottman-curl', 'cross-body-hammer-curl', 'incline-hammer-curl', 'db-skull-crusher', 'db-split-squat',
    'db-squat', 'db-deadlift', 'db-calf-raise', 'db-thruster', 'curtsy-lunge']);          // 1.52: the pair exercises that came with the v2 artwork
  const numS = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : 0; };
  let bodyList = null, bodyKey = '';
  function bodyAt(t) {                                          // body weight (kg) at a time: the last weigh-in up to then, else the first one after
    const b = data.body || [], key = b.length + ':' + (b.length ? b[0].kg + ':' + b[b.length - 1].t + ':' + b[b.length - 1].kg : '');
    if (!bodyList || bodyKey !== key) { bodyList = b.filter(x => x && x.kg > 0).slice().sort((p, q) => p.t - q.t); bodyKey = key; }
    const a = bodyList; if (!a.length) return 0;
    let lo = 0, hi = a.length - 1, i = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m].t <= t) { i = m; lo = m + 1; } else hi = m - 1; }
    return (i >= 0 ? a[i] : a[0]).kg;
  }
  function isPair(ex) {
    if (!ex || ex.equip !== 'Dumbbell' || ex.track === 'time' || ex.track === 'bw') return false;
    const o = data.settings.dbPair && typeof data.settings.dbPair === 'object' ? data.settings.dbPair[ex.id] : null;
    return o === 1 ? true : o === 0 ? false : DB_PAIR.has(ex.id);
  }
  function loadOf(ex, x, t) {
    const w = numS(x && x.w); if (!ex || ex.track === 'time') return 0;
    if (ex.assist) {             // 1.49 (b): an assisted machine: the weight is its help, so a set lifts body weight × share − help (0 with no weigh-in)
      const kg = bodyAt(t || Date.now()) * (BW_SHARE[ex.id] || 1) * (window.__v155 === false && data.settings.unit === 'lb' ? 2.20462 : 1);      // 1.55: the body log is already in the unit set
      return window.__calm === false || !(kg > 0) ? 0 : Math.max(0, kg - w);
    }
    if (window.__calm === false) return w;
    if (ex.track === 'bw') { const sh = BW_SHARE[ex.id], kg = sh ? bodyAt(t || Date.now()) : 0; return kg > 0 ? kg * sh * (window.__v155 === false && data.settings.unit === 'lb' ? 2.20462 : 1) + w : w; }
    return isPair(ex) ? 2 * w : w;
  }
  const volOf = (ex, x, t) => loadOf(ex, x, t) * numS(x && x.r);
  // How long a workout took: from its start to its end, without the time it was paused.
  const gymMs = s => Math.max(0, (s.end || s.start) - s.start - (s.paused || 0));
  // The same for the workout that is running now (frozen while it is paused).
  const liveMs = (a, now) => Math.max(0, (a.pauseAt || now || Date.now()) - a.start - (a.paused || 0));
  // a ticked set that counts as work (a warm-up set does not)
  const work = x => !!x.done && x.kind !== 'w';
  // 1.79: work as it is usually done: not an attempt at a one-rep max
  const usual = x => work(x) && x.kind !== 'm';
  window.Store = { rev, volOf, loadOf, isPair, bodyAt, BW_SHARE, DB_PAIR, CALM, CALM_HIDE, data, save, saveRun, uid, isAndroid, gymMs, liveMs, work, usual, GROUPS, EQUIP, allExercises, getEx, exData, addDay, getDay, deleteDay,
    sessionsFor, lastFor, bestFor, dayStats, savePhoto, loadPhoto, deletePhoto, dropFull, showPhoto, memPhoto, cachePhoto, exportJSON, importJSON, resetAll,
    meta, saveMeta, exEmpty, preOf: k => ({ days: 'd:', sessions: 's:', customEx: 'c:' }[k] || (LISTS.find(x => x[0] === k) || [])[1] || ''), pics: () => picsOf(data), stable, hash, syncDoc, moment, patch, era: () => era, mergeDocs, applyDoc, wipeLocal, hasData, bin, setPerm, PERMS, log: () => ({ on: canLog, gen: GEN, len: logLen, lines, base: needBase }), whole: () => { stamp(); return writeBase(); } };
})();
