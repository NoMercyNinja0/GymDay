/* GymDay 1.68 · what went wrong, noted on this phone only (diag168.js: a script of its own at the top of the page, so that it also
   sees a fault in the page's one big script). Nothing is sent anywhere by itself, unless the person said yes to that
   (1.78: better178.js). Settings → About → Check this phone shows the notes; a tap on Send or Share there takes them off the phone. A note is the time, the page, the fault's own words and where in the
   code it was: never a name, an email address, or anything logged. It also notes how long GymDay took to show its first screen, the
   last six times. Off: window.__diag168 = false. */
(function () {
  'use strict';
  if (window.__diag168 === false) return;
  var KEY = 'gymday-problems', OPEN = 'gymday-opens', MAX = 30, list = [], seen = 0, seenFrom = 0, saveT = 0, saved = 0, opened = 0;
  try { var raw = localStorage.getItem(KEY), a = raw ? JSON.parse(raw) : []; if (Array.isArray(a)) list = a.filter(function (x) { return x && typeof x.m === 'string' && typeof x.t === 'number'; }).slice(-MAX); } catch (e) { list = []; }
  // nothing personal in a note: sign-in tokens, email addresses, a link's query, long numbers, a value a server names as =(…), everything in
  // double quotes (a browser quotes what it could not read, which can be something typed), and text in single quotes that is long or has a
  // space in it are cut out; a short word in single quotes stays (the browser's way of naming a field in the code)
  function clean(s, n) {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    s = s.replace(/eyJ[\w-]{8,}\.[\w-]+\.[\w-]*/g, '(token)').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '(email)').replace(/\?[^\s'")]+/g, '?…')
      .replace(/"[^"]*"/g, '"…"').replace(/'([^']*)'/g, function (m, t) { return t.length > 24 || /\s/.test(t) ? "'…'" : m; }).replace(/=\s*\([^)]*\)/g, '=(…)')
      .replace(/\d{6,}/g, '#');
    return s.slice(0, n || 160);
  }
  function where(u, l, c) { u = String(u || '').split('?')[0].split('#')[0].split('/').pop(); return u ? u + (l ? ':' + l + (c ? ':' + c : '') : '') : ''; }
  function stackOf(err) {
    var st = err && err.stack ? String(err.stack).split('\n') : [], out = [];
    for (var i = 0; i < st.length && out.length < 3; i++) { var m = /([\w$.]+)?\s*\(?(?:[a-z-]+:\/\/[^\s)]*\/)?([\w.-]+\.js):(\d+):(\d+)\)?\s*$/.exec(st[i]); if (m) out.push((m[1] && m[1] !== 'at' ? m[1].slice(0, 40) + ' ' : '') + m[2] + ':' + m[3] + ':' + m[4]); }
    return out.join(' < ');
  }
  function page() { try { var t = window.App && window.App.top && window.App.top(); return t && t.name ? String(t.name).replace(/[^\w-]/g, '').slice(0, 24) : ''; } catch (e) { return ''; } }
  function save() { saved = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* no room, or no storage: the notes stay until GymDay closes */ } }
  function note(kind, msg, at, st) {
    var now = Date.now();
    if (now - seenFrom > 300000) { seenFrom = now; seen = 0; }
    if (++seen > 60) return;          // a fault that repeats without end is not written without end: 60 are handled in any five minutes
    var m = clean(msg, 160) || 'A fault with no words', w = clean(at, 60), ver = (window.GYMDAY_APP || {}).code || 0, x = null;
    for (var i = 0; i < list.length; i++) if (list[i].m === m && list[i].w === w) { x = list.splice(i, 1)[0]; break; }
    if (x) { x.n = (x.n || 1) + 1; x.t = now; x.v = ver || x.v; x.p = page() || x.p; }
    else x = { t: now, k: kind, m: m, w: w, s: clean(st, 200), p: page(), v: ver, n: 1 };
    list.push(x); if (list.length > MAX) list = list.slice(-MAX);
    clearTimeout(saveT); if (now - saved > 800) save(); else saveT = setTimeout(save, 800);          // kept at once: a fault is often the last thing before GymDay is closed
    if (kind !== 'note' && window.Diag168 && window.Diag168.hear) window.Diag168.hear();          // 1.78 (114): sent by itself only with a yes (better178.js)
  }
  window.addEventListener('error', function (e) {
    try {
      var t = e && e.target;
      if (t && t !== window && t.tagName) { if (/^(SCRIPT|LINK)$/.test(t.tagName)) note('load', 'A part of GymDay did not load', where(t.src || t.href), ''); return; }          // a picture that fails is the page's own business
      var msg = (e && e.message) || (e && e.error && e.error.message) || 'A fault with no words';
      if (/^ResizeObserver loop/.test(msg)) return;          // the browser's own remark that it measured a size twice in one picture: nothing went wrong
      note('error', msg, where(e && e.filename, e && e.lineno, e && e.colno), stackOf(e && e.error));
    } catch (x) { /* the note-taker never adds a fault of its own */ }
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    try { var r = e && e.reason; if (r && r.name === 'AbortError') return;          // someone closed a share sheet or stopped a request: not a fault
      note('promise', (r && (r.message || r.name)) || String(r), '', stackOf(r)); } catch (x) { /* as above */ }
  });
  window.addEventListener('pagehide', function () { clearTimeout(saveT); save(); });
  // how long the page took to show its first screen (from the page's own start; the phone's start of the app comes before that)
  function firstAt(ms) {
    opened = ms;
    try { var o = JSON.parse(localStorage.getItem(OPEN) || '[]'); if (!Array.isArray(o)) o = []; o.push([Date.now(), ms, (window.GYMDAY_APP || {}).code || 0]); localStorage.setItem(OPEN, JSON.stringify(o.slice(-6))); } catch (e) { /* not kept */ }
  }
  try {
    var mo = new MutationObserver(function () { var v = document.getElementById('view'); if (v && v.children.length && (v.textContent || '').length > 20) { mo.disconnect(); firstAt(Math.round(performance.now())); } });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { try { mo.disconnect(); } catch (e) { } }, 30000);
  } catch (e) { /* no observer: no opening time */ }
  window.Diag168 = {
    list: function () { return list.map(function (x) { return { t: x.t, k: x.k, m: x.m, w: x.w, s: x.s, p: x.p, v: x.v, n: x.n }; }); },
    clear: function () { list = []; seen = 0; clearTimeout(saveT); save(); },
    note: function (msg, at) { try { note('note', msg, at || '', ''); } catch (e) { } },
    opens: function () { try { var o = JSON.parse(localStorage.getItem(OPEN) || '[]'); return Array.isArray(o) ? o.filter(function (x) { return Array.isArray(x) && x[1] > 0; }) : []; } catch (e) { return []; } },
    opened: function () { return opened; }, clean: clean
  };
})();
