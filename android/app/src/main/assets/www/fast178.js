/* GymDay 1.78 · quicker (ideas 23, 26): small helpers the other scripts use, so this file is the first one.
   · Whole numbers get their commas here. The browser's own way (toLocaleString) loads its language tables the first time it is asked: about a tenth
     of the time the app takes to open on a slow phone. Everything but a plain whole number in en-US or en-IN still goes the browser's way.
     Two names are put in order (localeCompare) here too when they first differ in a plain keyboard's sign: the same order, for the same reason.
     And dates and clock times, in the few ways this app writes them (Sat 3 Jan · 3 Jan 2026 · Saturday 3 January · 9:05 AM …).
   · Fast.after(read, write): what a helper wants to know about the page that was just drawn (how wide, how far down), and what it changes then. While a
     page is being drawn (app.js render) they are collected: first every helper looks, then every helper changes something. Asked one by one, with a
     change in between, the browser lays the whole page out again for each. Outside a drawing it happens at once.
   · Fast.lazy(make): a table that is built the first time it is needed, not when the app opens. Fast.lazy(make, true): needed by a page, so it is also built
     by itself when the first screen has been on for a moment and the phone has nothing else to do: a page opened later finds it ready.
   · Fast.soon(fn): after the next picture is on the screen, for what nobody can see yet (names for a screen reader, say).
   · Fast.quiet(fn, ms): when the phone has nothing else to do, at the latest after ms.
   · Fast.fonts(fn): fn runs when the page's fonts have arrived, and again when more arrive. Asking the browser for its fonts makes it work out the
     whole page's styles, so it is asked once, after the first picture, not by every script that measures letters.
   window.__fast178 = false, before the page loads: the browser's own way for numbers, and nothing waits. */
(function () {
  'use strict';
  const on = window.__fast178 !== false, N0 = Number.prototype.toLocaleString;
  // 1234567 -> 1,234,567 (en-US) or 12,34,567 (en-IN)
  function group(v, india) {
    let s = String(Math.abs(v)); const neg = v < 0 || Object.is(v, -0) ? '-' : ''; if (s.length < 4) return neg + s;
    let out = s.slice(-3); s = s.slice(0, -3); const n = india ? 2 : 3; while (s.length > n) { out = s.slice(-n) + ',' + out; s = s.slice(0, -n); } return neg + s + ',' + out;
  }
  if (on) Object.defineProperty(Number.prototype, 'toLocaleString', { configurable: true, writable: true, enumerable: false, value: function toLocaleString(l, o) {
    const v = typeof this === 'number' ? this : NaN; if (o === undefined && arguments.length === 1 && (l === 'en-US' || l === 'en-IN') && Number.isSafeInteger(v)) return group(v, l === 'en-IN');
    if (o && l === 'en-US' && only(o, 'maximumFractionDigits') === 1) {          // already rounded to that many digits, as this app always does first
      const n = o.maximumFractionDigits; if (n >= 0 && n <= 6 && Number.isFinite(v) && Math.abs(v) < 1e9 && +v.toFixed(n) === v && (v === 0 || Math.abs(v) >= 1e-6)) { const i = Math.trunc(v), f = String(Math.abs(v)).split('.')[1]; return (i === 0 && (v < 0 || Object.is(v, -0)) ? '-0' : group(i, false)) + (f ? '.' + f : ''); }
    }
    return N0.apply(this, arguments);
  } });
  // the options that are set, when they are all among these names (else 0)
  function only(o, names) { let n = 0; for (const k in o) { if (o[k] === undefined) continue; if (!names.includes(k)) return 0; n++; } return n; }

  const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], D0 = Date.prototype.toLocaleDateString, L0 = Date.prototype.toLocaleString, T0 = Date.prototype.toLocaleTimeString;
  function dateWords(d, l, o) {          // null: the browser's own way
    if (!o || (l !== 'en-GB' && l !== 'en-IN') || !only(o, 'weekday day month year')) return null; const y = d.getFullYear(); if (!(y >= 1000 && y <= 9999)) return null;
    const w = DAY[d.getDay()], n = d.getDate(), M = MON[d.getMonth()], m = M === 'September' ? 'Sept' : M.slice(0, 3), k = `${o.weekday || ''}|${o.day || ''}|${o.month || ''}|${o.year || ''}`;
    if (l === 'en-IN') return k === 'long|numeric|long|' ? `${w}, ${n} ${M}` : null;
    switch (k) {
      case 'short|||': return w.slice(0, 3);
      case 'short|numeric|short|': return `${w.slice(0, 3)} ${n} ${m}`;
      case 'short|numeric|short|numeric': return `${w.slice(0, 3)}, ${n} ${m} ${y}`;
      case '|numeric|short|numeric': return `${n} ${m} ${y}`;
      case '|numeric|short|': return `${n} ${m}`;
      case 'long|numeric|long|': return `${w} ${n} ${M}`;
      case '|numeric|long|numeric': return `${n} ${M} ${y}`;
      case '||short|': return m;
      default: return null;
    }
  }
  const put = (name, f) => { if (on) Object.defineProperty(Date.prototype, name, { configurable: true, writable: true, enumerable: false, value: f }); };
  put('toLocaleDateString', function toLocaleDateString(l, o) { const r = this instanceof Date ? dateWords(this, l, o) : null; return r === null ? D0.apply(this, arguments) : r; });
  put('toLocaleString', function toLocaleString(l, o) { const r = this instanceof Date ? dateWords(this, l, o) : null; return r === null ? L0.apply(this, arguments) : r; });
  put('toLocaleTimeString', function toLocaleTimeString(l, o) {
    if (this instanceof Date && o && !isNaN(this) && o.hour === 'numeric' && o.minute === '2-digit' && ((l === 'en-US' && only(o, 'hour minute') === 2) || (l === 'en-IN' && o.hour12 === true && only(o, 'hour minute hour12') === 3))) { const h = this.getHours(), a = h < 12 ? 'AM' : 'PM'; return `${h % 12 || 12}:${String(this.getMinutes()).padStart(2, '0')} ${l === 'en-US' ? a : a.toLowerCase()}`; }
    return T0.apply(this, arguments);
  });

  // the order the browser has them in: a space, the signs, digits, letters; capital or small only decides between two that are the same otherwise
  const C0 = String.prototype.localeCompare, AT = new Map([...' _-,;:!?.\'"()[]{}@*/\\&#%`^+<=>|~$0123456789abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, i]));
  function order(a, b) {          // null: the browser decides
    if (a === b) return 0; const x = a.toLowerCase(), y = b.toLowerCase(), n = Math.min(x.length, y.length); let i = 0; while (i < n && x[i] === y[i]) i++;
    const p = i < x.length ? AT.get(x[i]) : -1, q = i < y.length ? AT.get(y[i]) : -1; return p === undefined || q === undefined || p === q ? null : p < q ? -1 : 1;          // the first sign that differs decides
  }
  if (on) Object.defineProperty(String.prototype, 'localeCompare', { configurable: true, writable: true, enumerable: false, value: function localeCompare(b) {
    if (arguments.length === 1 && typeof this === 'string' && typeof b === 'string') { const r = order(this, b); if (r !== null) return r; }
    return C0.apply(this, arguments);
  } });

  let deep = 0; const Q = [], safe = (f, v) => { try { return f(v); } catch (e) { setTimeout(() => { throw e; }, 0); } };
  const after = (read, write) => { if (on && deep) { Q.push([read, write]); return; } const v = read ? read() : undefined; if (write) write(v); };
  const begin = () => { deep++; };
  const end = () => { if (--deep > 0) return; deep = 0; if (!warm) { warm = 1; setTimeout(ready, 900); } for (let n = 0; Q.length && n < 4; n++) { const q = Q.splice(0), v = q.map(([r]) => (r ? safe(r) : undefined)); q.forEach(([, w], i) => { if (w) safe(w, v[i]); }); } };

  const W = []; let warm = 0;
  const lazy = (make, page) => { let v, ok = false; const get = () => { if (!ok) { v = make(); ok = true; } return v; }; if (page) { W.push(get); if (warm === 2) ready(); } return get; };
  // one at a time, each in a quiet moment of its own (a tap in between is served first)
  function ready() { warm = 1; const step = () => { const f = W.shift(); if (f) safe(f); next(); }, next = () => { if (!W.length) { warm = 2; return; } setTimeout(() => quiet(step, 4000), 60); }; next(); }
  const soon = fn => { if (!on || document.visibilityState === 'hidden' || !window.requestAnimationFrame) { fn(); return; } let done = false; const go = () => { if (done) return; done = true; fn(); }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 250); };          // (250 ms: a page that is not drawn, behind another app, still gets its turn)
  const quiet = (fn, ms) => { if (window.requestIdleCallback) return window.requestIdleCallback(() => fn(), { timeout: ms || 3000 }); return setTimeout(fn, Math.min(ms || 3000, 1200)); };
  const F = []; let asked = false; const tell = () => F.slice().forEach(f => { try { f(); } catch (e) { setTimeout(() => { throw e; }, 0); } });
  const hear = () => { try { const d = document.fonts; if (!d) return; if (d.ready) d.ready.then(tell); if (d.addEventListener) d.addEventListener('loadingdone', tell); } catch (e) { /* no font events: the first measure stays */ } };
  const fonts = fn => { F.push(fn); if (asked) return; asked = true; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => soon(hear), { once: true }); else soon(hear); };
  window.Fast = { on, group, order, after, begin, end, lazy, soon, quiet, fonts };
})();
