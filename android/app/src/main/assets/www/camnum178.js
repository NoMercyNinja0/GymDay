/* GymDay 1.78 · the weight written on a plate, a dumbbell or a machine's stack (camnum178.js).
   The phone's own text reader (read178.js) gives the words of a picture and where they stand; this file picks out the numbers that can be a weight, the best first:
   large, near the middle, with kg or lb beside it, and a size weights really come in. Nothing is ever filled in from here: the person taps the number.
   find(page) → [{ v, u: 'kg' | 'lb' | '', s }]   page = { w, h, words: [{ t, q: [8 numbers] }] }
   offer(list, unit) → [{ v, u, from }] in the person's own unit; from: what is written, when it was in the other unit
   steady() → a small memory over the last pictures of a moving camera: a number is offered once two of them have shown it */
(function () {
  'use strict';
  const LB = 0.45359237, FR = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3 }, med = l => { const a = l.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
  const unitOf = t => { const m = /^[\s(\[/|.·-]*(k\s?gs?|k9|kilos?|lbs?|ibs?|1bs?|lb5|pounds?|#)[\s)\]/|.,·-]*$/i.exec(t); return m ? (/^k/i.test(m[1]) ? 'kg' : 'lb') : ''; };
  // "22.5KG", "22,5", "2½", "45lbs", "20kg/44lb", "O" for 0 beside digits
  const PART = /(\d{1,3}(?:[.,·]\d{1,2})?|[.,]\d{1,2})\s*([½¼¾])?\s*(k\s?gs?|kilos?|lbs?|ibs?|1bs?(?![\d.])|pounds?)?/iy;
  function numbers(t) {
    let s = String(t).trim().replace(/^[^\d½¼¾.,]+(?=\d)/, m => (/[a-z]/i.test(m) ? m : '')).replace(/(\d)[oO](?![a-z])/g, '$10').replace(/(^|[^a-z])[oO](?=[.,]?\d)/gi, '$10').replace(/(\d)[lI|](?=\d|$)/g, '$11'); const out = []; if (/^[½¼¾]$/.test(s)) return [{ v: FR[s], u: '', f: 1 }];
    if (/[a-z]/i.test(s.replace(/kgs?|kilos?|lbs?|ibs?|1bs?|pounds?/gi, '')) || /\d[:x×*%]\d|%|\d{4,}|[a-z]\d/i.test(s.replace(/(kgs?|lbs?)[/|]?(?=\d)/gi, ' '))) return []; let i = 0; while (i < s.length) { PART.lastIndex = i; const m = PART.exec(s); if (!m || !m[0]) { if (!/[\s/|()\[\]·.,+\-–=#]/.test(s[i])) return out.length ? out : []; i++; continue; } let v = parseFloat(m[1].replace(/[,·]/, '.')); if (m[2]) v += FR[m[2]]; out.push({ v, u: m[3] ? unitOf(m[3]) : '', dot: /^[.,]/.test(m[1]) ? 1 : 0, n: m[1].replace(/\D/g, '').length }); i = PART.lastIndex; } return out;
  }
  const box = o => { const q = o.q, dx = (q[2] - q[0] + q[4] - q[6]) / 2, dy = (q[3] - q[1] + q[5] - q[7]) / 2, hx = (q[6] - q[0] + q[4] - q[2]) / 2, hy = (q[7] - q[1] + q[5] - q[3]) / 2, w = Math.hypot(dx, dy) || 1, h = Math.hypot(hx, hy) || 1; return { t: String(o.t), x: (q[0] + q[2] + q[4] + q[6]) / 4, y: (q[1] + q[3] + q[5] + q[7]) / 4, w, h, ux: dx / w, uy: dy / w }; };
  // how far b stands from a, along a's line and across it, in a's own height
  const rel = (a, b) => { const x = b.x - a.x, y = b.y - a.y; return { along: (x * a.ux + y * a.uy) / a.h, across: (-x * a.uy + y * a.ux) / a.h }; };
  // is it a size that weights come in? 1 yes, 0 perhaps, -1 hardly
  const size = (v, u) => { const on = s => Math.abs(v / s - Math.round(v / s)) < 1e-6; if (v <= 0) return -1; if (u === 'lb') return v > 1000 ? -1 : on(2.5) || (v <= 15 && on(1.25)) || (v <= 30 && on(1)) ? 1 : 0; if (v > (u ? 500 : 1000)) return -1; if (on(2.5) || (v <= 60 && on(1)) || (v <= 12 && on(.25)) || (v <= 100 && on(.5))) return 1; return 0; };
  function find(page) {
    const W = ((page && page.words) || []).filter(o => o && o.q && o.q.length === 8 && String(o.t).trim()).map(box); if (!W.length) return [];
    // two halves of one number: "22" and ".5", "2" and "0" cast into a plate close together, "2" and "½"
    const N = []; for (const o of W) for (const n of numbers(o.t)) N.push(Object.assign({}, o, n, { src: o }));
    for (const a of N) { if (a.gone || a.f || a.dot || a.u) continue; for (const b of N) { if (b === a || b.gone || b.src === a.src || !(b.dot || b.f || (a.n === 1 && b.n === 1 && a.v > 0))) continue; const r = rel(a, b), gap = r.along - (a.w + b.w) / 2 / a.h; if (Math.abs(r.across) > (b.f ? .6 : .4) || gap < -.35 || gap > (b.f ? .8 : b.dot ? .45 : .3) || b.h < (b.f ? .3 : .6) * a.h || b.h > 1.6 * a.h || r.along <= 0) continue; a.v = b.dot || b.f ? a.v + b.v : a.v * 10 + b.v; a.u = a.u || b.u; a.x = (a.x + b.x) / 2; a.y = (a.y + b.y) / 2; a.w += b.w; a.n += b.n || 0; b.gone = 1; break; } }
    const U = W.map(o => Object.assign(o, { k: unitOf(o.t) })).filter(o => o.k), pw = (page.w || Math.max(...W.map(o => o.x + o.w))) || 1, ph = (page.h || Math.max(...W.map(o => o.y + o.h))) || 1, top = Math.max(...N.filter(a => !a.gone && !a.dot && !a.f).map(a => a.h), 1), out = [];
    // whose unit is it? Each kg or lb goes to the number it stands next to: right of it, under or over it, or (seldom) before it
    const live = N.filter(a => !a.gone && !a.dot && !a.f && a.v > 0 && a.n <= 5), dist = (a, o) => { const r = rel(a, o), gap = Math.abs(r.along) - (a.w + o.w) / 2 / a.h, x = Math.abs(r.across); if (x < .8 && r.along > 0 && gap < 1.6) return Math.max(0, gap) + .5 * x; if (x > .55 && x < 2.2 && gap < .25) return x - .2 + Math.max(0, gap) + .15 * Math.abs(r.along); if (x < .5 && r.along < 0 && gap < 1) return Math.max(0, gap) + 1; return 1e9; };
    for (const o of U) { let b = null, bd = 1e9; for (const a of live) if (!a.u) { const d = dist(a, o); if (d < bd) { bd = d; b = a; } } if (b && !(b.ud <= bd)) { b.ud = bd; b.uk = o.k; } }
    for (const a of live) { const u = a.u || a.uk || ''; const z = size(a.v, u); if (z < 0) continue;
      const mid = Math.hypot((a.x - pw / 2) / (pw / 2), (a.y - ph / 2) / (ph / 2)) / Math.SQRT2, s = a.h / top + .9 * (1 - mid) + (u ? .4 : 0) + .25 * z - (a.h < .012 * ph ? .8 : 0); out.push({ v: Math.round(a.v * 100) / 100, u, s, h: a.h }); }
    out.sort((a, b) => b.s - a.s); const L = []; for (const o of out) if (!L.some(x => x.v === o.v && (x.u === o.u || !o.u || !x.u))) L.push(o); else { const x = L.find(x => x.v === o.v && (x.u === o.u || !x.u)); if (x && !x.u && o.u) x.u = o.u; } return L.slice(0, 24);
  }
  /** In the person's own unit. A plate that says both ("20 kg · 44 lb") is offered once, with the number in their unit. */
  function offer(list, unit) {
    const me = unit === 'lb' ? 'lb' : 'kg', r = v => Math.round(v * 10) / 10, own = [], out = []; for (const o of list || []) if (!o.u || o.u === me) own.push(o.v); for (const o of list || []) { const same = !o.u || o.u === me, v = same ? o.v : r(me === 'kg' ? o.v * LB : o.v / LB); if (!same && own.some(x => Math.abs(x - v) <= .035 * v + .06)) continue; if (out.some(x => x.v === v)) continue; out.push(same ? { v, u: me } : { v, u: me, from: String(o.v).replace(/\.0$/, '') + ' ' + o.u }); } return out.slice(0, 5);
  }
  /** A number must be seen in two of the last five pictures; it stays while it is still seen now and then. */
  function steady() {
    const last = []; return { add(list) { last.push(list || []); if (last.length > 5) last.shift(); const T = new Map(); last.forEach((l, i) => l.forEach(o => { const k = o.v + '|' + o.u, t = T.get(k) || { o, n: 0, s: 0 }; t.n++; t.s += o.s; if (i === last.length - 1 || !t.now) t.o = o; t.now = i === last.length - 1; T.set(k, t); })); return [...T.values()].filter(t => t.n >= 2).sort((a, b) => b.s / b.n * Math.min(3, b.n) - a.s / a.n * Math.min(3, a.n)).map(t => t.o); }, clear() { last.length = 0; } };
  }
  window.Cam178 = { find, offer, steady, numbers, unitOf };
})();
