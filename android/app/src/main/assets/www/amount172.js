/* GymDay 1.72 · how an amount goes up and down (amount172.js). One rule for Check your meal, the amount of a food from the list and a
   favourite's amount:
   · a counted amount on a quarter goes by quarters: 1 → ¾ → ½ → ¼ → ⅛, and no lower; up again ⅛ → ¼ → ½ …;
   · one that is not on a quarter (1.3, as the AI read it or as it was typed) goes by tenths, is shown with one decimal place, and stays in tenths
     until an amount is typed (the caller keeps that: o.dec);
   · whole pieces (2 idlis) go by one while they are whole, and by quarters below one;
   · grams and millilitres go as before (the callers' own steps).
   window.__amt172 = false, before the page loads: halves, as in 1.71. */
(function () {
  'use strict';
  if (window.__amt172 === false) return;
  const onQ = n => Math.abs(n * 4 - Math.round(n * 4)) < 0.02, is8 = n => Math.abs(n - 0.125) < 0.012, whole = n => Math.abs(n - Math.round(n)) < 0.02;
  /** Tenths (true) or quarters (false) for this amount. */
  const tenths = n => !(onQ(+n || 0) || is8(+n || 0));
  /** The next amount. n: now; d: +1 or −1; o.dec: in tenths; o.piece: a thing counted in ones (an idli, a slice). */
  function next(n, d, o) {
    o = o || {}; n = +n || 0; d = d < 0 ? -1 : 1;
    if (o.dec) return Math.max(0.1, Math.round((n + d * 0.1) * 10) / 10);
    if (o.piece && whole(n) && (d > 0 ? n >= 1 : n >= 2)) return Math.round(n) + d;
    if (d < 0) return n <= 0.26 ? 0.125 : Math.round((n - 0.25) * 4) / 4;
    return n < 0.24 ? 0.25 : Math.round((n + 0.25) * 4) / 4;
  }
  const G = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
  /** The amount as it is shown: 1¼, ¾, ⅛ on a quarter; in tenths, or off a quarter, one decimal place. */
  function show(n, dec) {
    n = +n || 0; if (dec || tenths(n)) return String(Math.round(n * 10) / 10);
    if (is8(n)) return '⅛'; const w = Math.floor(n + 0.01), f = Math.round((n - w) * 4) / 4; return f ? (w || '') + G[f] : String(w);
  }
  window.Amount172 = { next, show, tenths };
})();
