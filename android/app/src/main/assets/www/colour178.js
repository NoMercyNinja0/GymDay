/* GymDay 1.78 · any colour (colour178.js).
   GymDay's look is one colour family: blue and cyan, the navy surfaces, the bluish greys. The joiner (tools/bundle.py) gives every colour of that family in the
   styles a name (--k3d9bff); here they are all turned by one angle, and what a script draws goes through K('#3D9BFF').
   · each colour keeps its exact brightness (the number contrast is measured with), so every word stays as readable as it is in the usual look, in any colour,
     dark and light; where a screen can't show a colour that strong it is made less colourful, never lighter or darker;
   · green, amber and red are never turned: they mean good, careful and stop. Nor are colours that stand for one of several things (sleep stages, readiness);
   · the finished list is kept on the phone and put in before the first picture (first166.js), so nothing is worked out when GymDay opens.
   Not chosen: no name is set anywhere, and every colour is exactly the one written in the styles. */
(function () {
  'use strict';
  const KEY = 'gymday-fun', H = document.documentElement, RAD = Math.PI / 180;
  const toLin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), toS = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055), LIN = Array.from({ length: 256 }, (_, i) => toLin(i / 255));
  const lum = (r, g, b) => 0.2126 * LIN[r] + 0.7152 * LIN[g] + 0.0722 * LIN[b];
  // Oklab (Björn Ottosson, public domain): a space in which an equal step looks equal
  const lab = (r, g, b) => { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  const rgb = (L, a, b) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
  // the colour of brightness y with that hue (cos, sin) and colourfulness c, if a screen can show it
  function at(y, c, cs, sn) { let lo = 0, hi = 1.05, x; for (let i = 0; i < 20; i++) { const L = (lo + hi) / 2; x = rgb(L, c * cs, c * sn); if (0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2] < y) lo = L; else hi = L; } return x.every(v => v > -0.0006 && v < 1.0006) ? x : null; }
  /** One colour turned by deg degrees, v times as colourful, at the same brightness. */
  function turn(r, g, b, deg, v) {
    if (!deg && v === 1) return [r, g, b]; const y = lum(r, g, b), o = lab(LIN[r], LIN[g], LIN[b]), c0 = Math.hypot(o[1], o[2]) * v, h = Math.atan2(o[2], o[1]) + deg * RAD, cs = Math.cos(h), sn = Math.sin(h);
    let x = at(y, c0, cs, sn); if (!x) { let lo = 0, hi = c0; for (let i = 0; i < 14; i++) { const c = (lo + hi) / 2, t = at(y, c, cs, sn); if (t) { lo = c; x = t; } else hi = c; } if (!x) x = at(y, 0, 1, 0) || [y, y, y]; }
    // whole numbers from 0 to 255, the ones around it whose brightness is nearest
    const w = x.map(t => Math.min(1, Math.max(0, toS(Math.min(1, Math.max(0, t))))) * 255), fl = w.map(Math.floor); let best = null, bd = 9;
    for (let i = 0; i < 8; i++) { const q = fl.map((n, k) => Math.min(255, n + ((i >> k) & 1))), d = Math.abs(lum(q[0], q[1], q[2]) - y) + 1e-5 * q.reduce((s, n, k) => s + Math.abs(n - w[k]), 0); if (d < bd) { bd = d; best = q; } } return best;
  }
  const h2 = n => (n < 16 ? '0' : '') + n.toString(16), hueOf = (r, g, b) => { const o = lab(LIN[r], LIN[g], LIN[b]); return ((Math.atan2(o[2], o[1]) / RAD) + 360) % 360; }, HOME = hueOf(0x3D, 0x9B, 0xFF);          // the usual blue

  // ---------------- what is chosen: { h: the colour's place on the wheel (0 to 359), v: how strong (0 to 130, per cent) }, or null ----------------
  let now = null, memo = new Map(); const fns = [], degOf = c => ((c.h - HOME) + 540) % 360 - 180, keyOf = c => (c ? `${c.h}/${c.v}/${(window.GYMDAY_APP || {}).code || 0}` : '');
  const usual = c => !c || (Math.abs(degOf(c)) < 0.5 && c.v === 100);
  /** A colour that a script draws, turned like the rest: '#22E3FF' or 'rgba(34,227,255,.5)'. Anything else comes back as it is. */
  function K(s) {
    if (!now) return s; let r = memo.get(s); if (r != null) return r; r = s; let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
    if (m) { const x = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1], q = turn(...[0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)), degOf(now), now.v / 100); r = '#' + q.map(h2).join(''); }
    else if ((m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(s))) { const q = turn(+m[1], +m[2], +m[3], degOf(now), now.v / 100); r = m[4] == null ? `rgb(${q.join(',')})` : `rgba(${q.join(',')},${m[4]})`; }
    memo.set(s, r); return r;
  }
  const names = () => (getComputedStyle(H).getPropertyValue('--k178') || '').replace(/["']/g, '').trim().split(/\s+/).filter(x => /^t?[0-9a-f]{6}([0-9a-f]{2})?$/.test(x));          // (t…: three plain numbers, for a colour that is mixed with how see-through it is)
  // The pictures of the body (the Library, the lists, the picture before the 3D one) are files: they are turned by the browser's own filter, by the angle that brings
  // their blues nearest to the turned ones. Real photos are left as they are.
  function filter(d, v) {
    const from = [[0x19, 0xC8, 0xFF], [0x3A, 0x86, 0xFF], [0x6C, 0x80, 0xAE], [0x2B, 0x3A, 0x63]], to = from.map(c => turn(...c, d, v)); let best = '', bd = 1e9;
    for (let t = 0; t < 360; t += 4) { const c = Math.cos(t * RAD), n = Math.sin(t * RAD), M = [[.213 + c * .787 - n * .213, .715 - c * .715 - n * .715, .072 - c * .072 + n * .928], [.213 - c * .213 + n * .143, .715 + c * .285 + n * .14, .072 - c * .072 - n * .283], [.213 - c * .213 - n * .787, .715 - c * .715 + n * .715, .072 + c * .928 + n * .072]];
      for (let q = 0; q <= 14; q++) { const f = q / 10; let e = 0; from.forEach((p, i) => { const r = M.map(m => m[0] * p[0] + m[1] * p[1] + m[2] * p[2]), g = .213 * r[0] + .715 * r[1] + .072 * r[2]; for (let k = 0; k < 3; k++) e += (Math.min(255, Math.max(0, g + (r[k] - g) * f)) - to[i][k]) ** 2; }); if (e < bd) { bd = e; best = `hue-rotate(${t}deg) saturate(${f})`; } } }
    return best;
  }
  function sheet(c) { const d = degOf(c), v = c.v / 100; return 'html{--kfil:' + filter(d, v) + ';' + names().map(n => { const t = n[0] === 't', x = t ? n.slice(1) : n, q = turn(...[0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)), d, v); return `--k${n}:${t ? q.join(', ') : '#' + q.map(h2).join('') + x.slice(6)}`; }).join(';') + '}'; }
  function put(css) { let e = document.getElementById('funCss'); if (!css) { if (e) e.remove(); return; } if (!e) { e = document.createElement('style'); e.id = 'funCss'; document.head.appendChild(e); } if (e.textContent !== css) e.textContent = css; }
  const tidy = c => { if (!c || typeof c !== 'object') return null; const h = Math.round(+c.h), v = Math.round(+c.v); return Number.isFinite(h) && Number.isFinite(v) ? { h: ((h % 360) + 360) % 360, v: Math.min(130, Math.max(0, v)) } : null; };
  /** set(null) is the usual look; try: only shown, not kept (while a finger moves on the wheel). */
  function set(c, tryOut) {
    c = tidy(c); if (usual(c)) c = null; const k = keyOf(c), was = keyOf(now); now = c; if (k !== was) memo = new Map(); let kept = ''; try { kept = localStorage.getItem(KEY) || ''; } catch (e) { /* no storage: worked out each time */ }
    const css = !c ? '' : kept.startsWith(k + '\n') ? kept.slice(k.length + 1) : sheet(c); put(css); if (c) H.dataset.hue = '1'; else delete H.dataset.hue;
    if (!tryOut) try { if (!c) { if (kept) localStorage.removeItem(KEY); } else if (!kept.startsWith(k + '\n')) localStorage.setItem(KEY, k + '\n' + css); } catch (e) { /* as above */ }
    if (k !== was) fns.forEach(f => { try { f(); } catch (e) { setTimeout(() => { throw e; }, 0); } });
  }
  window.K178 = K; window.Colour178 = { set, now: () => (now ? { h: now.h, v: now.v } : null), turn, lum, hueOf, K, HOME: Math.round(HOME), on: f => fns.push(f), names, sheet, tidy };
})();
