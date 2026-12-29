/* GymDay 1.78 · yesterday in one sentence (dayline178.js; its styles are in dayline178.css).
   · The sentence is worked out from the log each time it is needed, the same for the notification, the card and the page: "You did Leg day (14 sets, 52 min) with a record on Squat, and
     logged 3 meals (1,840 kcal, 96 g protein)." Nothing is stored for it, so a workout corrected later gives the right sentence. A day with nothing logged has none: nobody is told off.
     It says what was logged and judges nothing. Under 18 the food part is only how many meals.
   · The morning's notification starts with it (native.js todayData "yl"; Brief.java, Words.swift), unless its line in Settings → Notifications → Morning is off or the card has said it.
   · The card is at the top of Today on the first opening of a day (from 4 in the morning). It goes when it is closed, or once GymDay has been left.
   · Day by day (Progress → More, or a tap on the card): every day's sentence, the newest first; a tap opens that day.
   window.__day178 = false, before the page loads: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store; if (!A || !S || !A.VIEWS || window.__day178 === false) return;
  const { ACT, VIEWS, esc } = A, D = S.data, M = S.meta, st = () => D.settings, n0 = v => Math.round(v || 0).toLocaleString('en-US'), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }, plus = (t0, n) => { const d = new Date(t0); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
  const key = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const foodOn = () => { const C = window.Calories; return !!(C && C.on && C.on() && C.dayOf && window.Food && window.Food.occasions); }, gymOn = () => !window.Use || window.Use.gym();
  const young = () => { const C = window.Calories, a = C && C.ageNow ? C.ageNow() : 0; return a > 0 && a < 18; }, cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
  const tie = s => String(s).replace(/(\d) (?=[a-z])/g, '$1\u00a0');          // (a number and its unit stay on one line)
  const and = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  // ---------------- the sentence ----------------
  function trained(t0, t1) {
    if (!gymOn()) return '';
    const out = [], prs = [], C8 = window.Cardio178, Sp = window.Sports;
    const L = D.sessions.filter(s => s.start >= t0 && s.start < t1 && s.keep !== false).map(s => ({ t: s.start, s })).concat((D.sports || []).filter(x => x.t >= t0 && x.t < t1).map(x => ({ t: x.t, x }))).sort((a, b) => a.t - b.t);
    for (const { s, x } of L) {
      if (s) {
        const did = C8 && C8.did ? C8.did(s, S.work) : plural((s.items || []).reduce((n, it) => n + (it.skipped ? 0 : (it.sets || []).filter(S.work).length), 0), 'set'), ms = S.gymMs ? S.gymMs(s) : s.end - s.start, nm = cut(s.dayName, 40);
        const facts = [/^0 /.test(did) ? '' : did, ms >= 60000 ? A.fmtDur(ms) : ''].filter(Boolean); out.push(`${!nm || /^workout$/i.test(nm) ? 'a workout' : nm}${facts.length ? ` (${tie(facts.join(', '))})` : ''}`);
        for (const p of s.prs || []) { const e = S.getEx(p.ex); if (e && !prs.includes(e.name)) prs.push(e.name); }
      } else {
        const nm = cut(Sp && Sp.nameOf ? Sp.nameOf(x) : x.name || 'Activity', 40), facts = [Sp && Sp.kmOf ? Sp.kmOf(x) : '', x.mins >= 1 ? A.fmtDur(x.mins * 60000) : ''].filter(Boolean); out.push(`${nm}${facts.length ? ` (${tie(facts.join(', '))})` : ''}`);
      }
    }
    if (!out.length) return '';
    const what = out.length > 3 ? out.slice(0, 2).join(', ') + ` and ${out.length - 2} more` : and(out);
    return what + (!prs.length ? '' : prs.length === 1 ? `, with a record on ${cut(prs[0], 40)}` : prs.length === 2 && (prs[0] + prs[1]).length < 50 ? `, with records on ${and(prs)}` : `, with ${prs.length} records`);
  }
  function eaten(t0) {
    if (!foodOn()) return '';
    let d = null; try { d = window.Calories.dayOf(t0); } catch (e) { return ''; }
    const L = (d && d.food) || [], n = L.length ? window.Food.occasions(L).length : 0; if (!n) return '';
    const facts = young() ? [] : [d.eaten >= 1 ? `${n0(d.eaten)} kcal` : '', d.protein >= 1 ? `${n0(d.protein)} g protein` : ''].filter(Boolean);
    return tie(plural(n, 'meal')) + (facts.length ? ` (${tie(facts.join(', '))})` : '');
  }
  const say = (w, f) => (w && f ? `You did ${w}, and logged ${f}.` : w ? `You did ${w}.` : f ? `You logged ${f}.` : '');
  /** One day in one sentence: { s, g } (g: its training only), or null when nothing was logged. */
  function of(t) { const t0 = day0(t), w = trained(t0, plus(t0, 1)), f = eaten(t0); return w || f ? { s: say(w, f), g: say(w, '') } : null; }

  // ---------------- for the phone's notification: today so far (it is yesterday tomorrow morning) and yesterday ----------------
  const on = () => st().yday !== false, yest = s => (s ? 'Yesterday y' + s.slice(1) : '');
  function forPhone(now) {
    now = now || Date.now(); const o = { yOn: on() }; if (!on()) return o;
    o.yl = {}; for (const t of [day0(now), plus(day0(now), -1)]) { const x = of(t); if (x) o.yl[key(t)] = [yest(x.s), yest(x.g)]; }
    if (M.yd8 && M.yd8.seen && M.yd8.d === key(now)) o.ySeen = M.yd8.d; return o;
  }

  // ---------------- the card on Today ----------------
  // M.yd8 = { d: the day, t: its first opening, s: 1 waiting for the sentence (10 minutes: another phone's log may still come in), 2 on Today, 0 gone, seen: 1 it was there }
  const EARLY = 4; let since = 0;
  function card() {
    const now = Date.now(), k = key(now); if (new Date(now).getHours() < EARLY && !(M.yd8 && M.yd8.d === k)) return '';          // (after midnight it is still the evening before)
    let y = M.yd8, ch = false; if (!y || y.d !== k) { y = M.yd8 = { d: k, t: now, s: 1 }; ch = true; }
    if (y.s === 1 && now - y.t > 600000) { y.s = 0; ch = true; }
    const x = y.s ? of(plus(day0(now), -1)) : null; if (x && y.s === 1) { y.s = 2; y.seen = 1; ch = true; } if (ch) S.saveMeta();
    if (!x) return ''; if (!since) since = now;
    return `<section class="card dl8" id="dlCard"><div class="dl8-h"><span class="n-k">Yesterday</span><button type="button" class="n-ib dl8-x" data-act="dlClose" aria-label="Close yesterday’s line">${ic('close', 20, 2.2)}</button></div><button type="button" class="dl8-b" data-act="dlOpen" aria-label="${esc(x.s)} Open day by day"><span>${esc(x.s)}</span></button></section>`;
  }
  const ic = (n, s, w) => (window.N166 && window.N166.ic ? window.N166.ic(n, s, w) : '');
  const gone = () => { if (!M.yd8 || !M.yd8.s) return false; M.yd8.s = 0; since = 0; S.saveMeta(); return true; };
  ACT.dlClose = () => { const c = document.getElementById('dlCard'); gone(); if (c) c.remove(); };
  // left: the next time Today opens it is not there any more (a glance of under two seconds does not count)
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (since && M.yd8 && M.yd8.s === 2 && Date.now() - since > 2000) gone(); } else { const c = document.getElementById('dlCard'); if (c && !(M.yd8 && M.yd8.s)) c.remove(); } });

  // ---------------- Day by day ----------------
  const PAGE = 30; let list = null;
  function days() {
    const t = day0(Date.now()), set = new Set(), add = x => { const d = day0(x); if (d < t) set.add(d); };
    if (gymOn()) { for (const s of D.sessions) if (s.keep !== false) add(s.start); for (const x of D.sports || []) add(x.t); } if (foodOn()) for (const f of D.food) if (f.src !== 'left') add(f.t);
    return [...set].sort((a, b) => b - a);
  }
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dateText = t0 => { const d = new Date(t0), t = day0(Date.now()); return t0 === plus(t, -1) ? `Yesterday, ${WD[d.getDay()]}` : `${WD[d.getDay()]}, ${d.getDate()} ${MO[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
  VIEWS.dayLines = {
    html(p) {
      const all = days(), n = Math.min(all.length, Math.max(PAGE, +(p && p.n) || PAGE)), rows = [];
      for (const t0 of all.slice(0, n)) { const x = of(t0); if (x) rows.push(`<button type="button" class="dl8-r" data-act="dlDay" data-t="${t0}"><b>${esc(dateText(t0))}</b><span>${esc(x.s)}</span></button>`); }
      return `<div class="top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Day by day</h1><div class="sub">Each day in one sentence</div></div></div>
        ${rows.length ? `<div class="card dl8-l">${rows.join('')}</div>${n < all.length ? `<button type="button" class="btn block mt12" data-act="dlMore" data-n="${n + PAGE}">Show earlier days</button>` : ''}`
        : `<div class="empty"><div class="big">🗓</div><h2>Nothing here yet</h2><p>From tomorrow, every day you log something is here in one sentence.</p></div>`}`;
    }
  };
  ACT.dlOpen = () => { list = null; if (A.top().name !== 'dayLines') A.go('dayLines', {}); };
  ACT.dlMore = el => { const y = window.scrollY; A.top().params = { n: +el.dataset.n || PAGE }; A.rerender(); window.scrollTo(0, y); };
  ACT.dlDay = el => { if (VIEWS.dayx) A.go('dayx', { t: +el.dataset.t }); };
  window.Dayline178 = { of, forPhone, card, on, days, dateText };
})();
