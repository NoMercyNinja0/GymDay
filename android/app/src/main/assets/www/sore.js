/* GymDay 1.35.1 – how sore you are, worked out by GymDay and changed to how you feel.
   GymDay works out how sore each part of each muscle should be from your workouts (below), so the day after a triceps
   workout Today already says "Triceps: sore · mostly the long head". You change it muscle by muscle (Not, A bit, Sore,
   Very); GymDay spreads your answer over the muscle's parts the way the workouts loaded them. Settings → More features →
   "Soreness for each part" (off at first) lets you set each head or part yourself. It shows on Today (the day after a
   workout and the day after that), on Recovery, on each exercise during a workout, on a workout's page, and part by part in
   Trainer mode, whose Build me a workout goes easy on the sore parts. Answers are kept with the day: checks[].sg =
   { muscle: 0 … 3 } and, part by part, checks[].sp = { part: 0 … 3 }; Recovery counts the answers.
   Soreness after training (delayed-onset muscle soreness) is slight for the first hours, strongest 1 to 2½ days later and gone
   within about 5 days; sharp pain, swelling or pain that keeps getting worse is not it, so the sheet says to rest and see a
   doctor then. */
(function () {
  const A = window.App, S = window.Store, F = window.BodyFig, I = window.Insights, P = window.Progress;
  if (!A || !S || !F || !I || !P || !P.checkFor) return;
  const { $$, esc, ACT, VIEWS } = A, D = S.data, toast = m => window.toast(m), st = () => D.settings;
  const DAY = 86400000, HR = 3600000;
  const LV = ['Not sore', 'A bit sore', 'Sore', 'Very sore'], SHORT = ['Not', 'A bit', 'Sore', 'Very'];
  const days = (a, b) => Math.round((P.day0(b) - P.day0(a)) / DAY);
  const work = s => (s.items || []).some(it => !it.skipped && (it.sets || []).some(S.work));
  const uniq = l => [...new Set(l)];
  const perPart = () => !!st().sorePart;
  const partsOfG = g => F.PARTS.filter(id => F.group(id) === g);
  const clamp = v => Math.max(0, Math.min(3, v | 0));
  // a part's own name inside its muscle: "long head" in Triceps (long head), "upper chest", "lower back"
  // 1.35.2: in everyday words ("the outer and inner", not "the outer, vastus lateralis and inner, vastus medialis")
  const PLAIN = { 'outer, vastus lateralis': 'outer', 'inner, vastus medialis': 'inner', 'rectus femoris': 'middle', 'outer, biceps femoris': 'outer', 'gluteus maximus': 'main glute', 'gluteus medius': 'side glute', 'gluteus minimus': 'small glute', 'inner gastrocnemius': 'inner', 'outer gastrocnemius': 'outer', soleus: 'lower part', brachioradialis: 'top of the forearm', tibialis: 'front' };
  const short = id => { const n = F.name(id), m = /^(.+?) \(([^)]+)\)$/.exec(n), x = m ? (m[1] === F.group(id) ? m[2] : m[1].toLowerCase()) : n.toLowerCase(); return PLAIN[x] || x; };
  // the parts a workout worked a full set's worth or more (a set counts fully where an exercise is for a part, half where it
  // works it well, a quarter where it helps), the most worked first
  function hitOf(s) { const n = I.areaSets([s]); return Object.keys(n).filter(id => n[id] >= 1).sort((a, b) => n[b] - n[a]); }
  const groupsOf = s => uniq(hitOf(s).map(id => F.group(id)));

  // ---------------- worked out: how sore each part should be ----------------
  // Each workout of the last 6 days counts its work sets for a part: a full set where the exercise is for that part, a half
  // where it works it well, a quarter where it helps; an all-out set 1.25, one rep left 1.1, two left 1, an easy one 0.75. New
  // work makes the most soreness (what you do often makes less, the repeated-bout effect): an exercise not done in the 2 weeks
  // before counts 1.5 times, a muscle not trained in the 10 days before 1.3 times (1.8 at most; 1.3 for a first workout in
  // GymDay, whose history is not known). The workout's share then follows the soreness curve: nothing in the first 4 hours,
  // rising to the most at 30 hours, the most until 60, gone by 5½ days. A day is read at midday: a score of 3 is a bit
  // sore, 6.5 sore, 12 very sore. So 11 sets for the triceps you do every week are a bit sore the next day and sore the day
  // after; the same after weeks off, or new to you, are very sore the day after.
  const curve = h => (h < 4 ? 0 : h < 30 ? (h - 4) / 26 : h <= 60 ? 1 : h < 132 ? 1 - (h - 60) / 72 : 0);
  const EFF = x => (x.eff === 0 ? 1.25 : x.eff === 1 ? 1.1 : x.eff === 3 ? 0.75 : 1);
  const levelOf = x => (x >= 12 ? 3 : x >= 6.5 ? 2 : x >= 3 ? 1 : 0);
  const noon = t => P.day0(t) + 12 * HR;
  function earlier(s, n, test) {
    const t = s.start || s.end || 0;
    return (D.sessions || []).some(o => o !== s && (o.start || 0) < t && (o.start || 0) >= t - n * DAY && (o.items || []).some(it => !it.skipped && (it.sets || []).some(S.work) && test(it)));
  }
  function loadOf(s) {
    const out = {}, newG = {}, t = s.start || s.end || 0, known = (D.sessions || []).some(o => o !== s && (o.start || 0) < t && work(o));
    for (const it of s.items || []) {
      if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex) continue;
      let n = 0; for (const x of it.sets || []) if (S.work(x)) n += EFF(x); if (!n) continue;
      const fresh = earlier(s, 14, o => o.ex === it.ex) ? 1 : 1.5, p = I.exAreas(ex);
      for (const a of Object.keys(p.lv)) {
        const g = F.group(a);
        if (!(g in newG)) newG[g] = earlier(s, 10, o => { const e = S.getEx(o.ex); return !!e && Object.keys(I.exAreas(e).lv).some(b => F.group(b) === g); }) ? 1 : 1.3;
        out[a] = (out[a] || 0) + n * p.w(a) * (known ? Math.min(1.8, fresh * newG[g]) : 1.3);
      }
    }
    return out;
  }
  function estimate1(t) {
    const sc = {};
    for (const s of D.sessions || []) {
      const e = s.end || s.start; if (!e || e > t || e < t - 6 * DAY || !work(s)) continue;
      const k = curve((t - e) / HR); if (!(k > 0)) continue;
      const L = loadOf(s); for (const a in L) sc[a] = (sc[a] || 0) + L[a] * k;
    }
    return sc;
  }
  // ---------------- 1.51: the guess, redone ----------------
  // The first guess counted sets, so the triceps you train every week came out "sore" after every workout: wrong for most people
  // and the same each time. What makes a muscle sore is work it is not used to, so now:
  // 1. a workout's sets for a muscle are set against what that muscle has had in the six weeks before. Trained five times or
  //    more, its usual sets count 0.42 each (three or four times 0.52, twice 0.7, once 0.9), and more where the workout was
  //    bigger than usual (+0.16 for each time over); not trained in those six weeks 1.4; after more than 10 days off ×1.25,
  //    more than three weeks ×1.5; an exercise not done in four weeks ×1.25 (0.35 to 1.8 in all). A first workout in GymDay
  //    counts 1.1: what came before it is not known.
  // 2. it learns from you. Every answer you gave is set against what the guess was for that muscle that day: where you were
  //    less sore than guessed the scores come down, where more they go up, for that muscle most and a little for the others
  //    (newer answers count more; an "All correct" counts less than an answer you chose). 0.3 to 3 times.
  // The soreness curve and the levels (3 a bit, 6.5 sore, 12 very) are as before.
  const V2 = () => window.__calm !== false && window.__sore2 !== false;
  const med = a => { const x = a.slice().sort((p, q) => p - q), n = x.length; return !n ? 0 : n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2; };
  const RAW = new WeakMap();
  function rawOf(s) {          // the sets each part got (as counted above, before any "new work" factor), exercise by exercise
    const live = s === D.active, key = (s.u || 0) + '|' + (s.end || 0) + '|' + (s.items || []).length; let r = live ? null : RAW.get(s);
    if (r && r.key === key) return r;
    const parts = {}, exs = [];
    for (const it of s.items || []) {
      if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex) continue;
      let n = 0; for (const x of it.sets || []) if (S.work(x)) n += EFF(x); if (!n) continue;
      const p = I.exAreas(ex), ws = {}; for (const a of Object.keys(p.lv)) { ws[a] = n * p.w(a); parts[a] = (parts[a] || 0) + ws[a]; }
      exs.push({ ex: it.ex, ws });
    }
    const groups = {}; for (const a in parts) { const g = F.group(a); groups[g] = Math.max(groups[g] || 0, parts[a]); }
    r = { key, parts, exs, groups }; if (!live) RAW.set(s, r); return r;
  }
  function loadOf2(s) {
    const t = s.start || s.end || 0, R = rawOf(s), out = { fast: {}, slow: {} }, all = D.sessions || [];
    const known = all.some(o => o !== s && (o.start || 0) < t && work(o));
    const before = all.filter(o => o !== s && (o.start || 0) < t && (o.start || 0) >= t - 42 * DAY && work(o)), info = {};
    const of = g => info[g] || (info[g] = (() => { const ls = before.map(o => [o.start || 0, rawOf(o).groups[g] || 0]).filter(x => x[1] >= 1), n = ls.length; return { n, usual: n ? med(ls.map(x => x[1])) : 0, gap: n ? (t - Math.max(...ls.map(x => x[0]))) / DAY : 99 }; })());
    for (const e of R.exs) {
      const newEx = known && !before.some(o => (o.start || 0) >= t - 28 * DAY && rawOf(o).exs.some(x => x.ex === e.ex));
      for (const a in e.ws) {
        const g = F.group(a), q = of(g); let f;
        if (!known) f = 1.1;
        else if (!q.n) f = 1.4;
        else { const r = q.usual > 0 ? (R.groups[g] || 0) / q.usual : 1; f = (q.n >= 5 ? 0.42 : q.n >= 3 ? 0.52 : q.n === 2 ? 0.7 : 0.9) + 0.16 * Math.max(0, Math.min(3, r - 1)); if (q.gap > 21) f *= 1.5; else if (q.gap > 10) f *= 1.25; }
        if (newEx) f *= 1.25;
        f = Math.max(0.35, Math.min(1.8, f));
        const to = f < 0.75 ? out.fast : out.slow; to[a] = (to[a] || 0) + e.ws[a] * f;          // 3. (below) work it is used to is felt sooner and for less long
      }
    }
    return out;
  }
  // 3. Soreness from work a muscle is used to comes sooner and goes sooner (the most from 20 to 36 hours, gone in 3½ days); from
  //    work it is not used to it is the long curve (the most from 30 to 60 hours, gone in 5 days).
  const curveSlow = h => (h < 4 ? 0 : h < 30 ? (h - 4) / 26 : h <= 60 ? 1 : h < 120 ? 1 - (h - 60) / 60 : 0);
  const curveFast = h => (h < 4 ? 0 : h < 20 ? (h - 4) / 16 : h <= 36 ? 1 : h < 84 ? 1 - (h - 36) / 48 : 0);
  function at2(s, h) {
    const kf = curveFast(h), ks = curveSlow(h); if (!(kf > 0) && !(ks > 0)) return null;
    const L = loadOf2(s), o = {}; for (const a in L.fast) o[a] = L.fast[a] * kf; for (const a in L.slow) o[a] = (o[a] || 0) + L.slow[a] * ks; return o;
  }
  function estimate2raw(t) {
    const sc = {};
    for (const s of D.sessions || []) {
      const e = s.end || s.start; if (!e || e > t || e < t - 6 * DAY || !work(s)) continue;
      const L = at2(s, (t - e) / HR); if (L) for (const a in L) sc[a] = (sc[a] || 0) + L[a];
    }
    return sc;
  }
  const gMax = (sc, g) => Math.max(0, ...partsOfG(g).map(id => sc[id] || 0));
  const TARGET = [1.5, 4.6, 9, 14.5];
  let CAL = null;
  // what your answers say: { k: {muscle: times}, all: times, n: {muscle: answers}, total }
  function calib() {
    const cs = (D.checks || []).filter(c => c.sg && c.d), all = D.sessions || [];
    const key = cs.length + '|' + cs.reduce((m, c) => Math.max(m, c.at || 0), 0) + '|' + all.length + '|' + all.reduce((m, x) => Math.max(m, x.end || x.start || 0, x.u || 0), 0);
    if (CAL && CAL.key === key) return CAL;
    const now = Date.now(), rows = [], n = {};
    for (const c of cs) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c.d); if (!m) continue;
      const t = new Date(+m[1], +m[2] - 1, +m[3], 12).getTime(); if (t > now + DAY || t < now - 365 * DAY) continue;
      let s2 = null, s1 = null;
      for (const g of Object.keys(c.sg)) {
        const v = clamp(c.sg[g]); if (!F.GROUPS.includes(g)) continue;
        s2 = s2 || estimate2raw(t); const x = gMax(s2, g);
        // an answer kept by 1.51 says whether it was chosen; an older one that is just the old guess was most likely "That's right"
        let w = 1; if (c.sv === 2) w = c.sk && c.sk[g] ? 1 : 0.6; else { s1 = s1 || estimate1(t); w = levelOf(gMax(s1, g)) === v ? 0.25 : 1; }
        if (c.sv !== 2 || (c.sk && c.sk[g]) || v > 0) n[g] = (n[g] || 0) + 1;          // an answer, not a "not sore" that was only left as guessed
        if (x < 0.75 || (v === 0 && x < 3)) continue;                 // the workouts say nothing about it
        const lr = levelOf(x) === v ? 0 : Math.max(-1.6, Math.min(1.6, Math.log(TARGET[v] / x)));
        rows.push({ g, lr, w: w * Math.pow(0.5, (now - t) / (90 * DAY)) });
      }
    }
    const W = rows.reduce((a, r) => a + r.w, 0), G = rows.reduce((a, r) => a + r.w * r.lr, 0) / (W + 4), k = {};
    for (const g of F.GROUPS) { const l = rows.filter(r => r.g === g), w = l.reduce((a, r) => a + r.w, 0); k[g] = Math.max(0.3, Math.min(3, Math.exp((l.reduce((a, r) => a + r.w * r.lr, 0) + 3 * G) / (w + 3)))); }
    return (CAL = { key, k, all: Math.exp(G), n, total: Object.values(n).reduce((a, b) => a + b, 0) });
  }
  function estimate2(t) { const sc = estimate2raw(t), c = calib(); for (const a in sc) sc[a] *= c.k[F.group(a)] || 1; return sc; }
  const estimate = t => (V2() ? estimate2(t) : estimate1(t));
  // the day's soreness: { parts: {part: 0…3}, groups: {muscle: 0…3}, you: {muscle: true where you answered}, sc: the scores }.
  // Your answer for a muscle moves its parts up or down together from what GymDay worked out, so the most worked part is
  // what you said and the others keep their place below it; a part you set yourself is what you set.
  function levelsWith(sc, sg, sp) {
    const parts = {}, groups = {}, you = {};
    for (const g of F.GROUPS) {
      const ids = partsOfG(g), mx = Math.max(0, ...ids.map(id => sc[id] || 0)), e = levelOf(mx);
      if (sg && sg[g] != null) {
        const v = clamp(sg[g]); you[g] = true;
        // (when GymDay worked out "not sore" there are no steps to keep: the parts it worked most get your answer, a part worked
        // under 60% as much one step less, under 30% two; and when the workouts hardly touched the muscle, they say nothing about
        // where: every part gets your answer)
        const info = mx >= 1.5;
        for (const id of ids) { const r = info ? (sc[id] || 0) / mx : 1; parts[id] = !v || !(r > 0) ? 0 : !info ? v : e ? clamp(levelOf(sc[id]) + v - e) : clamp(v - (r >= 0.6 ? 0 : r >= 0.3 ? 1 : 2)); }
      } else for (const id of ids) parts[id] = levelOf(sc[id] || 0);
      for (const id of ids) if (sp && sp[id] != null) { parts[id] = clamp(sp[id]); you[g] = true; }
      groups[g] = Math.max(0, ...ids.map(id => parts[id]));
    }
    return { parts, groups, you, sc };
  }
  const MEMO = new Map();
  function levelsOn(t) {
    t = t || Date.now();
    const c = P.checkOf(t), last = (D.sessions || []).reduce((m, s) => Math.max(m, s.end || s.start || 0, s.u || 0), 0);
    const k = [P.day0(t), (D.sessions || []).length, last, JSON.stringify(c ? [c.sg, c.sp] : 0), Math.floor(Date.now() / 60000), V2() ? calib().key : 1].join('|');
    if (MEMO.has(k)) return MEMO.get(k);
    if (MEMO.size > 40) MEMO.clear();
    const v = levelsWith(estimate(noon(t)), c && c.sg, c && c.sp); MEMO.set(k, v); return v;
  }
  // 1.37 (2): which workout a muscle's soreness is mostly from: the one that gives its most loaded part the biggest share of the
  // score at that time. "Still sore? … after Legs" listed the back from Pull day under Legs; a workout's page showed the day's
  // soreness from other workouts as its own
  function srcOf(g, t) {
    const tt = noon(t), ids = partsOfG(g); let best = null, bv = 0, tot = 0;
    for (const s of D.sessions || []) {
      const e = s.end || s.start; if (!e || e > tt || e < tt - 6 * DAY || !work(s)) continue;
      const k = curve((tt - e) / HR); if (!(k > 0)) continue;
      const L = V2() ? at2(s, (tt - e) / HR) || {} : loadOf(s), v = Math.max(0, ...ids.map(id => (L[id] || 0) * (V2() ? 1 : k)));
      tot += v; if (v > bv) { bv = v; best = s; }
    }
    return best ? { s: best, share: tot ? bv / tot : 0 } : null;
  }
  const ago = (t, now) => { const d = days(t, now || Date.now()); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
  // " · from Pull: back & biceps (4 days ago)", when it isn't from the workout(s) the card is about
  function fromWord(g, t, skip) {
    const r = srcOf(g, t); if (!r || (skip && skip.includes(r.s))) return '';
    return ` <span class="xs dim">· from ${esc(r.s.dayName || 'a workout')} (${ago(r.s.end || r.s.start, t)})</span>`;
  }
  // a muscle's line: "Triceps: sore · mostly the long head"
  // (all its sore parts equally sore: the one worked clearly the most, or all of them)
  function which(lv, g) {
    const all = partsOfG(g), v = lv.groups[g], ids = all.filter(id => lv.parts[id] > 0).sort((a, b) => lv.parts[b] - lv.parts[a] || (lv.sc[b] || 0) - (lv.sc[a] || 0));
    if (!v || !ids.length || all.length < 2) return '';
    if (ids.length === 1) return `the ${short(ids[0])}`;
    const top = ids.filter(id => lv.parts[id] === v);
    if (top.length < ids.length) return `mostly the ${top.slice(0, 2).map(short).join(' and ')}`;
    if ((lv.sc[ids[0]] || 0) > (lv.sc[ids[1]] || 0) * 1.15) return `mostly the ${short(ids[0])}`;
    if (ids.length < all.length) return ids.length > 2 ? `the ${ids.slice(0, 2).map(short).join(', ')} and ${ids.length - 2} more` : `the ${ids.slice(0, 2).map(short).join(' and ')}`;          // 1.38 (16): was "and more"
    return all.every(id => /head$/.test(short(id))) ? `all ${all.length} heads` : 'all of it';
  }
  const dot = v => `<span class="sr-dot sr${v}"></span>`;
  const gLine = (lv, g, from) => { const w = which(lv, g); return `<div class="small sore-l">${dot(lv.groups[g])}<b>${esc(g)}</b>: ${LV[lv.groups[g]].toLowerCase()}${w ? ` <span class="muted">· ${esc(w)}</span>` : ''}${from || ''}</div>`; };
  const soreGroups = lv => F.GROUPS.filter(g => lv.groups[g] > 0).sort((a, b) => lv.groups[b] - lv.groups[a]);
  const figs = (level, opt, cls) => `<div class="sore-figs">${[false, true].map(b => F.svg(level, b, opt).replace('class="bodyfig anat"', `class="bodyfig anat ${cls || ''}"`)).join('')}</div>`;
  const legend = () => `<div class="legend sore-leg">${LV.map((t, i) => `<span><i class="sr${i}"></i>${t}</span>`).join('')}</div>`;

  // ---------------- the card on Today: the day after a workout and the day after that ----------------
  // workouts that ended 1 or 2 days ago and weren't asked about for that day yet: [{ s, d }]
  function pending(now) {
    now = now || Date.now(); const out = [];
    for (const s of D.sessions || []) {
      const t = s.end || s.start; if (!t || t > now) continue;
      const d = days(t, now); if (d < 1 || d > 2 || (s.sa || 0) >= d || !work(s)) continue;
      const hit = hitOf(s); if (hit.length) out.push({ s, d, hit });
    }
    return out.sort((a, b) => (a.s.end || a.s.start) - (b.s.end || b.s.start));
  }
  const when = d => (d === 1 ? 'yesterday' : '2 days ago');
  // ---------------- 1.51: the card asks less, and is answered on the card ----------------
  // It asks about a muscle only where the answer is worth having: GymDay expects it to be sore (or very sore), or it has had
  // fewer than three answers for that muscle and is still learning it. "Still sore?" the day after that comes only for a muscle
  // that was sore. Each muscle has its four answers on the card, the guess already chosen: "All correct" keeps the guesses, a
  // tap changes one. "Not now" is not asked again for that workout.
  const CARD = ['Not sore', 'A bit', 'Sore', 'Very sore'];
  let cardSt = null;          // { day, sg: {muscle: level}, hit: {muscle: 1} } while the card is being answered
  function asks(now) {
    now = now || Date.now(); const p = pending(now); if (!p.length) return null;
    const lv = levelsOn(now), cal = calib(), y = P.checkOf(now - DAY), out = [];
    for (const g of soreGroups(lv)) {
      if (lv.you[g]) continue;
      const r = srcOf(g, now), x = r && p.find(q => q.s === r.s); if (!x) continue;
      const v = lv.groups[g];
      if (x.d === 2) { const was = y && y.sg && y.sg[g] != null ? clamp(y.sg[g]) : null; if (was != null ? was < 2 : v < 2) continue; }
      else if (v < 2 && (cal.n[g] || 0) >= 3) continue;
      const n = I.areaSets([x.s]);
      out.push({ g, v, s: x.s, d: x.d, sets: Math.round(Math.max(0, ...partsOfG(g).map(id => n[id] || 0))) });
    }
    return out.length ? { p, list: out, lv } : null;
  }
  function homeCard2() {
    const a = asks(); if (!a) return '';
    const day = P.day0(Date.now()); if (!cardSt || cardSt.day !== day) cardSt = { day, sg: {}, hit: {} };
    const show = a.list.slice(0, 2), more = a.list.length - show.length, dirty = Object.keys(cardSt.hit).length > 0;
    const rows = show.map((x, i) => {
      const v = cardSt.sg[x.g] != null ? cardSt.sg[x.g] : x.v;
      return `<div class="sore2-m${i ? '' : ' sore2-m0'}" data-g="${esc(x.g)}"><div class="sore2-n">${esc(x.g)}</div><div class="xs muted">${esc(x.s.dayName || 'Your workout')} ${ago(x.s.end || x.s.start)}${x.sets ? ` · ${x.sets} set${x.sets === 1 ? '' : 's'}` : ''}</div>
        <div class="sore2-b" role="radiogroup" aria-label="${esc(x.g)}: how sore">${CARD.map((t, i) => `<button class="sore2-o lv${i}${v === i ? ' on' : ''}" role="radio" aria-checked="${v === i}" data-act="soreAns" data-g="${esc(x.g)}" data-v="${i}">${t}</button>`).join('')}</div></div>`;
    }).join('');
    return `<div class="card sore2" id="soreCard"><div class="row" style="align-items:flex-start"><div class="grow"><div class="k2 sore2-k">${a.list.every(x => x.d === 2) ? 'Still sore?' : 'Sore today?'}</div><div class="sore2-h">How do your muscles feel?</div></div><button class="ib sore2-e" data-act="soreOpen" aria-label="Open the body map to change any muscle">✎</button></div>
      ${rows}${more > 0 ? `<button class="kc-lk sore2-more" data-act="soreOpen">+${more} more muscle${more === 1 ? '' : 's'} ›</button>` : ''}
      <button class="btn primary block sore2-ok" data-act="soreOk">${dirty ? 'Save' : 'All correct'}</button>
      <div style="text-align:center;margin-top:6px"><button class="linkish xs" data-act="soreSkip">Not now</button></div></div>`;
  }
  ACT.soreAns = el => {
    const g = el.dataset.g, v = clamp(+el.dataset.v); if (!cardSt) cardSt = { day: P.day0(Date.now()), sg: {}, hit: {} };
    cardSt.sg[g] = v; cardSt.hit[g] = 1;
    const row = el.closest('.sore2-b'); if (row) row.querySelectorAll('.sore2-o').forEach(b => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    const ok = (el.closest('.sore2') || document).querySelector('.sore2-ok'); if (ok) ok.textContent = 'Save';
  };
  function homeCard() {
    if (V2()) return homeCard2();
    const p = pending(); if (!p.length) return '';
    const lv = levelsOn(Date.now()), gs = soreGroups(lv); if (!gs.length) return '';
    const what = uniq(p.map(x => `${esc(x.s.dayName || 'your workout')} (${when(x.d)})`)).join(' and '), mine = gs.some(g => lv.you[g]);
    // 1.47.1 (8): one line on Today (the card with four lines and the body took most of a screen every day). The words open
    // the body map, as Change does; Right keeps GymDay's guess; ✕ is Not now
    if (window.__calm !== false) {
      const nm = gs[0] + (gs.length > 1 ? ` +${gs.length - 1}` : '');          // the sorest, and how many more (all of them for a screen reader)
      return `<div class="card sore-one" id="soreCard"><div class="row"><button class="sore-one-t grow" data-act="soreOpen"><span class="k2">${p.every(x => x.d === 2) ? 'Still sore?' : 'Sore today'}</span><span class="small sore-one-g">${dot(lv.groups[gs[0]])}<span class="sore-one-n">${esc(nm)}</span></span><span class="sr-only">: ${esc(gs.join(', '))}. ${mine ? 'What you said' : 'GymDay\'s guess'} after ${what}</span></button>
        <button class="btn sm" data-act="soreOk">Right</button><button class="btn sm primary" data-act="soreOpen">Change</button><button class="ib sore-one-x" data-act="soreSkip" aria-label="Not now">✕</button></div></div>`;
    }
    return `<div class="card" id="soreCard"><div class="row" style="align-items:flex-start;gap:10px"><div class="grow" style="min-width:0">
        <div class="k2">${p.every(x => x.d === 2) ? 'Still sore?' : 'Sore today'}</div>
        <div class="xs muted mt4">${mine ? 'What you said' : 'GymDay\'s guess'} after ${what}</div>
        <div class="sore-gl mt8">${gs.slice(0, 4).map(g => gLine(lv, g, fromWord(g, Date.now(), p.length > 1 ? null : p.map(x => x.s)))).join('')}${gs.length > 4 ? `<div class="xs muted">and ${gs.length - 4} more</div>` : ''}</div></div>
        <div class="sore-mini" aria-hidden="true">${figs(id => lv.parts[id], { tip: () => '' }, 'mini sore')}</div></div>
      <div class="row mt12" style="gap:8px"><button class="btn grow" data-act="soreOk">That’s right</button><button class="btn primary grow" data-act="soreOpen">Change it ›</button></div>
      <div class="mt8" style="text-align:center"><button class="linkish xs" data-act="soreSkip">Not now</button></div></div>`;
  }
  const mark = list => { for (const x of list) x.s.sa = Math.max(x.s.sa || 0, x.d); };
  ACT.soreSkip = () => { const p = pending(); if (V2()) { for (const x of p) x.s.sa = 2; cardSt = null; } else mark(p); S.save(true); A.rerender(); };
  // "That's right": what GymDay worked out becomes your answer for those muscles
  ACT.soreOk = el => {
    if (V2()) {
      const shown = el && el.dataset && el.dataset.all ? Infinity : 2;          // 1.66: the sheet asks about every muscle, the old card about two
      const a = asks(); if (!a) return; const now = Date.now(), c = P.checkFor(now), st0 = cardSt || { sg: {}, hit: {} }; c.sg = c.sg || {}; c.sk = c.sk || {}; c.sv = 2;
      for (const x of a.list.slice(0, shown)) { c.sg[x.g] = st0.sg[x.g] != null ? st0.sg[x.g] : x.v; if (st0.hit[x.g]) c.sk[x.g] = 1; else delete c.sk[x.g]; }
      c.at = now; mark(a.p); cardSt = null; S.save(true); A.rerender(); toast(Object.keys(st0.hit).length ? 'Saved. GymDay learns from this.' : 'Saved'); return;
    }
    const p = pending(), now = Date.now(), lv = levelsOn(now), c = P.checkFor(now); c.sg = c.sg || {};
    for (const g of uniq(soreGroups(lv).concat(p.flatMap(x => groupsOf(x.s))))) if (c.sg[g] == null) c.sg[g] = lv.groups[g];
    c.at = now; mark(p); S.save(true); A.rerender(); toast('Saved');
  };
  // (1.35) "Not sore": every muscle those workouts worked
  ACT.soreNone = () => {
    const p = pending(); if (!p.length) return; const c = P.checkFor(Date.now()); c.sg = c.sg || {};
    for (const g of uniq(p.flatMap(x => groupsOf(x.s)))) c.sg[g] = 0;
    c.at = Date.now(); mark(p); S.save(true); A.rerender(); toast('Saved: not sore');
  };

  // ---------------- the sheet: the body to tap, and each muscle (or part) with its four answers ----------------
  let sh = null;      // { sg, sp, back, groups, marks, sc }
  function open(marks) {
    const now = Date.now(), c = P.checkOf(now) || {}, lv = levelsOn(now);
    const recent = (D.sessions || []).filter(s => (s.end || s.start) > now - 5 * DAY && (s.end || s.start) <= now && work(s)).flatMap(groupsOf);
    // the sorest first; the order then stays put while you change them
    const groups = F.GROUPS.filter(g => recent.includes(g) || lv.groups[g] > 0 || (c.sg && c.sg[g] != null)).sort((a, b) => lv.groups[b] - lv.groups[a] || F.GROUPS.indexOf(a) - F.GROUPS.indexOf(b));
    // it opens on the side with more soreness to see (the triceps are on the back)
    const lit = b => F.AREAS.filter(x => x.view.includes(b ? 'b' : 'f')).reduce((t, x) => t + (lv.parts[x.id] || 0), 0);
    sh = { sg: Object.assign({}, c.sg || {}), sp: Object.assign({}, c.sp || {}), back: lit(true) > lit(false), groups, marks, sc: lv.sc, hit: Object.assign({}, c.sv === 2 && c.sk ? c.sk : {}), now };
    if (V2() && cardSt) for (const g of Object.keys(cardSt.hit)) { sh.sg[g] = cardSt.sg[g]; sh.hit[g] = 1; if (!sh.groups.includes(g)) sh.groups.push(g); }          // what was tapped on the card comes along
    if (window.BodyZoom && window.BodyZoom.forget) window.BodyZoom.forget('sore-');
    A.openSheet(sheetHtml(), null, () => { sh = null; });
  }
  const shLv = () => levelsWith(sh.sc, sh.sg, sh.sp);
  ACT.soreOpen = () => open(pending());
  ACT.soreEdit = () => open([]);
  function sheetHtml() {
    const lv = shLv(), pp = perPart();
    const chips = (v, attrs, label) => `<div class="sore-chips" role="radiogroup" aria-label="${esc(label)}">${SHORT.map((t, i) => `<button class="chip ${v === i ? 'on' : ''}" ${attrs} data-v="${i}" aria-pressed="${v === i}">${t}</button>`).join('')}</div>`;
    const rows = sh.groups.map(g => {
      const w = which(lv, g), by = lv.you[g] ? 'you said' : 'GymDay\'s guess';          // 1.36 (12): not "worked out"
      const r2 = V2() ? srcOf(g, sh.now || Date.now()) : null, why = r2 ? `${r2.s.dayName || 'a workout'} ${ago(r2.s.end || r2.s.start)}` : '';          // 1.51: where it is from
      let h = `<div class="sore-r" data-g="${esc(g)}"><div class="grow" style="min-width:0"><div class="small" style="font-weight:700">${esc(g)}</div><div class="xs dim">${V2() ? esc([why, w].filter(Boolean).join(' · ') || by) : `${w ? esc(w) + ' · ' : ''}${by}`}</div></div>${chips(lv.groups[g], `data-act="soreSetG" data-g="${esc(g)}"`, g)}</div>`;
      if (pp) h += partsOfG(g).filter(id => lv.parts[id] > 0 || (sh.sc[id] || 0) > 0 || sh.sp[id] != null).map(id => `<div class="sore-r sore-pr"><span class="small grow">${esc(short(id))}</span>${chips(lv.parts[id], `data-act="soreSet" data-part="${id}"`, F.name(id))}</div>`).join('');
      return h;
    }).join('');
    const sore = soreGroups(lv);
    const others = V2() ? F.GROUPS.filter(g => !sh.groups.includes(g)) : [], nAns = V2() ? calib().total : 0;
    const addMore = !V2() || !others.length ? '' : sh.adding ? `<div class="sore-add" id="soreAdd"><div class="xs dim" style="margin-bottom:6px">Which muscle?</div><div class="sore-addc">${others.map(g => `<button class="chip" data-act="soreAddG" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div></div>` : `<button class="kc-lk sore-addb" id="soreAddB" data-act="soreAdd">+ Add another muscle</button>`;
    return `<h2>How sore are you?</h2><p class="small muted">${V2() ? `Tap a muscle on the body (again for more) or choose below. GymDay’s guess learns from your answers${nAns ? ` (${nAns} so far)` : ''}.` : `GymDay guessed this from your workouts. Change ${pp ? 'any muscle or part' : 'any muscle'} to how you feel: tap ${pp ? 'it' : 'the muscle'} on the body (again for more)${rows ? ` or pick from <button class="linkish" data-act="soreList">the list below</button>` : ''}.`}</p>
      <div class="bp-side bf-side" role="group" aria-label="Side of the body"><button class="chip ${sh.back ? '' : 'on'}" data-act="soreSide" data-v="f" aria-pressed="${!sh.back}">Front</button><button class="chip ${sh.back ? 'on' : ''}" data-act="soreSide" data-v="b" aria-pressed="${sh.back}">Back</button></div>${legend()}
      <div class="sore-big bz" id="soreFig" data-bzk="sore-${sh.back ? 'b' : 'f'}">${F.svg(id => lv.parts[id], sh.back, { act: 'soreTap', tip: id => `${F.name(id)} · ${LV[lv.parts[id]].toLowerCase()}` }).replace('class="bodyfig anat"', 'class="bodyfig anat sore"')}</div>
      ${rows ? `<div class="sore-list mt12">${rows}</div>` : ''}${addMore}
      <p class="xs dim mt12">${pp ? '' : 'To set each head or part yourself: Settings → More features → Soreness for each part. '}Soreness after training usually shows up the next day and can last 1 to 5 days. Sharp pain, swelling, or pain that keeps getting worse is not normal soreness: rest that part and see a doctor. GymDay gives general fitness information, not medical advice.</p>${srcRows('sore')}
      ${sore.length && window.Stretch && window.Stretch.openFor ? `<button class="btn block mt12" data-act="soreStretch">🧘 Stretches for the sore muscles</button>` : ''}
      <div class="row mt12" style="gap:8px"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="soreSave">Save</button></div>`;
  }
  const redraw = () => { const p = document.querySelector('#sheet .panel'); if (!p || !sh) return; const y = p.scrollTop; p.innerHTML = '<div class="handle"></div>' + sheetHtml(); p.scrollTop = y; if (window.BodyZoom) window.BodyZoom.restore(); };
  // a muscle set by you: its parts follow it (a part set by hand for it before is let go)
  ACT.soreAdd = () => { if (!sh) return; sh.adding = true; redraw(); const a = document.getElementById('soreAdd'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); };
  ACT.soreAddG = el => { if (!sh) return; sh.adding = false; setG(el.dataset.g, 1); redraw(); };
  const setG = (g, v) => { sh.sg[g] = clamp(v); if (sh.hit) sh.hit[g] = 1; partsOfG(g).forEach(id => { delete sh.sp[id]; }); if (!sh.groups.includes(g)) sh.groups.push(g); };
  ACT.soreTap = el => {
    if (!sh) return; const id = el.dataset.part, g = F.group(id), lv = shLv();
    if (perPart()) { sh.sp[id] = (lv.parts[id] + 1) % 4; if (sh.hit) sh.hit[g] = 1; if (!sh.groups.includes(g)) sh.groups.push(g); } else setG(g, (lv.groups[g] + 1) % 4);
    redraw();
  };
  ACT.soreSetG = el => { if (!sh) return; setG(el.dataset.g, +el.dataset.v); redraw(); };
  ACT.soreSet = el => { if (!sh) return; const id = el.dataset.part; sh.sp[id] = clamp(+el.dataset.v); const g = F.group(id); if (sh.hit) sh.hit[g] = 1; if (!sh.groups.includes(g)) sh.groups.push(g); redraw(); };
  ACT.soreSide = el => { if (!sh) return; sh.back = el.dataset.v === 'b'; redraw(); };
  ACT.soreList = () => { const l = document.querySelector('#sheet .sore-list'); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); };     // 1.36 (13)
  ACT.soreSave = () => {
    if (!sh) return; const lv = shLv(), c = P.checkFor(Date.now()), sg = {};
    for (const g of sh.groups) sg[g] = lv.groups[g];          // what the sheet shows is your answer, muscle by muscle
    c.sg = sg;
    if (V2()) { c.sv = 2; c.sk = {}; for (const g of sh.groups) if (sh.hit && sh.hit[g]) c.sk[g] = 1; cardSt = null; }          // 1.51: which of them you chose (the guess learns most from those)
    const sp = {}; if (perPart()) for (const [id, v] of Object.entries(sh.sp)) sp[id] = clamp(v);
    if (Object.keys(sp).length) c.sp = sp; else delete c.sp;
    if (!Object.keys(sg).length) delete c.sg;
    c.at = Date.now(); mark(sh.marks); S.save(true);
    const n = Object.values(sg).filter(v => v > 0).length; sh = null; A.closeSheet(); A.rerender();
    toast(n ? `Saved: ${n} sore ${n === 1 ? 'muscle' : 'muscles'}` : 'Saved: not sore');
  };
  ACT.soreStretch = () => {
    if (!sh || !window.Stretch || !window.Stretch.openFor) return;
    const lv = shLv(), sore = soreGroups(lv);
    ACT.soreSave(); window.Stretch.openFor(sore);
  };

  // ---------------- on the Recovery page ----------------
  function recoveryCard() {
    const now = Date.now(), lv = levelsOn(now), gs = soreGroups(lv), mine = Object.keys(lv.you).length, hist = recent();
    return `<div class="card" id="rcSore"><div class="k2">How sore are you today?</div>
      <div class="xs muted mt4">${gs.length ? (mine ? 'What you said, part by part as GymDay spreads it' : 'GymDay\'s guess from your workouts; change it to how you feel') : mine ? 'Not sore today.' : (S.data.sessions || []).length ? 'Not sore today, from your workouts.' : 'Nothing yet: after your first workout GymDay works out how sore you should be.'}</div>
      ${gs.length ? `<div class="row mt8" style="align-items:flex-start;gap:10px"><div class="grow sore-gl" style="min-width:0">${gs.slice(0, 6).map(g => gLine(lv, g, fromWord(g, now))).join('')}${gs.length > 6 ? `<div class="xs muted">and ${gs.length - 6} more</div>` : ''}</div>
        <div class="sore-mini" aria-hidden="true">${figs(id => lv.parts[id], { tip: () => '' }, 'mini sore')}</div></div>` : ''}
      <button class="btn block mt12" data-act="soreEdit">${gs.length || mine ? 'Change it ›' : 'How sore are you? ›'}</button>
      ${hist.length ? `<div class="mt12"><div class="xs dim" style="margin-bottom:4px">The last 14 days</div>${hist.map(h => `<div class="sore-h"><span class="xs dim">${esc(A.fmtDate(h.t))}</span><span class="xs">${h.top}</span></div>`).join('')}</div>` : ''}</div>`;
  }
  function recent() {
    const out = [], now = Date.now();
    for (let i = 1; i <= 14 && out.length < 7; i++) {
      const t = now - i * DAY, lv = levelsOn(t), gs = soreGroups(lv), c = P.checkOf(t), asked = !!(c && (c.sg || c.sp));
      if (!gs.length && !asked) continue;
      out.push({ t, top: gs.length ? gs.slice(0, 3).map(g => `${dot(lv.groups[g])}${esc(g)}`).join(', ') + (gs.length > 3 ? ` +${gs.length - 3}` : '') + (lv.you[gs[0]] ? '' : ' <span class="muted">· GymDay\'s guess</span>') : 'not sore' });
    }
    return out;
  }

  // ---------------- under each workout: what it left you with ----------------
  function afterHtml(s) {
    const t = s.end || s.start; if (!t || !work(s)) return '';
    const gs0 = groupsOf(s); if (!gs0.length) return '';
    const today = P.day0(Date.now());
    const lines = [1, 2].map(d => {
      const tt = t + d * DAY, ahead = P.day0(tt) > today, lv = levelsOn(tt), gs = gs0.filter(g => lv.groups[g] > 0 && (srcOf(g, tt) || {}).s === s).sort((a, b) => lv.groups[b] - lv.groups[a]);          // 1.37 (2): its own
      const by = ahead ? 'expected' : gs.some(g => lv.you[g]) ? 'you said' : 'GymDay\'s guess';
      return `<div class="sore-h"><span class="xs dim">${d === 1 ? 'Next day' : 'Day 2'}</span><span class="xs">${gs.length ? gs.map(g => { const w = which(lv, g); return `${dot(lv.groups[g])}${esc(g)} ${LV[lv.groups[g]].toLowerCase()}${w ? ` (${esc(w)})` : ''}`; }).join(', ') : 'not sore'} <span class="muted">· ${by}</span></span></div>`;
    });
    return `<div class="card"><div class="k2">Soreness after it</div><div class="mt8">${lines.join('')}</div>${srcLine('sore')}</div>`;
  }
  if (VIEWS.sessionDetail) {
    const h0 = VIEWS.sessionDetail.html;
    VIEWS.sessionDetail.html = function (p) {
      const h = h0.call(this, p), s = (D.sessions || []).find(x => x.id === (p && p.id)); if (!s) return h;
      const more = afterHtml(s); return more ? h + more : h;
    };
  }

  // ---------------- during a workout: a line under each exercise for the muscles it works ----------------
  function exLine(ex) {
    if (!ex) return ''; const lv = levelsOn(Date.now()), p = I.exAreas(ex), lvOfG = {};
    for (const [id, l] of Object.entries(p.lv)) { if (l < 2) continue; const g = F.group(id); lvOfG[g] = Math.max(lvOfG[g] || 0, l); }      // 1.35.2: only the muscles it is for or works well, not a helper's
    const gs = Object.keys(lvOfG).filter(g => lv.groups[g] > 0).sort((a, b) => lvOfG[b] - lvOfG[a] || lv.groups[b] - lv.groups[a]);
    if (!gs.length) return '';
    return `<div class="sore-ex xs" aria-label="Soreness today: ${esc(gs.map(g => `${g} ${LV[lv.groups[g]].toLowerCase()}`).join(', '))}">${gs.slice(0, 3).map(g => `${dot(lv.groups[g])}${esc(g)}: ${LV[lv.groups[g]].toLowerCase()}`).join(' · ')}</div>`;
  }

  // ---------------- Trainer mode: each part's soreness ----------------
  function partsList(lv, n) {
    const ids = F.PARTS.filter(id => lv.parts[id] > 0).sort((a, b) => lv.parts[b] - lv.parts[a] || (lv.sc[b] || 0) - (lv.sc[a] || 0));
    return { ids, html: ids.slice(0, n || 8).map(id => `<span class="sore-p">${dot(lv.parts[id])}${esc(F.name(id))} <span class="muted">${LV[lv.parts[id]].toLowerCase()}</span></span>`).join('') + (ids.length > (n || 8) ? `<span class="sore-p muted">and ${ids.length - (n || 8)} more</span>` : '') };
  }
  function trainerHtml(inBuilder) {
    const lv = levelsOn(Date.now()), l = partsList(lv, inBuilder ? 12 : 6); if (!l.ids.length) return '';
    const mine = Object.keys(lv.you).length;
    return `<div class="sore-tr${inBuilder ? ' card' : ' mt12'}" id="${inBuilder ? 'bwSore' : 'trSore'}"><div class="row" style="align-items:flex-start;gap:10px"><div class="grow" style="min-width:0">
      <div class="xs dim">Sore today, part by part · ${mine ? 'from what you said' : 'GymDay\'s guess'}</div><div class="sore-pl mt4">${l.html}</div>
      <div class="xs dim mt4">${inBuilder ? 'The workout goes easy on these: an exercise that works a very sore part most is picked only when nothing else fits, and one for a sore part gets 2 sets, not 3.' : 'Build me a workout goes easy on these.'} <button class="linkish xs" data-act="soreEdit">Change ›</button></div></div>
      ${inBuilder ? '' : `<div class="sore-mini" aria-hidden="true">${figs(id => lv.parts[id], { tip: () => '' }, 'mini sore')}</div>`}</div></div>`;
  }

  // the card goes on Today with the other recovery cards (and in Arrange this page as "How sore are you?")
  const home0 = I.homeCards; I.homeCards = () => homeCard() + home0();
  // Settings → More features: change each part (off at first: the whole muscle)
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => `<div class="row" style="padding:6px 0"><div class="grow">Soreness for each part<div class="xs dim">Change how sore each head or part of a muscle is (the long head, the upper chest…). Off: you change the whole muscle and GymDay works out its parts.</div></div><input type="checkbox" data-bind="optSorePart" ${perPart() ? 'checked' : ''} style="width:22px;height:22px"></div>`);
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'optSorePart') { st().sorePart = t.checked; S.save(true); toast(t.checked ? 'Soreness: you can set each part now' : 'Soreness: by the whole muscle'); } });
  // Recovery counts what you said (worked-out soreness is not counted again: it comes from the same sets)
  const youParts = t => { const lv = levelsOn(t), out = {}; for (const g of Object.keys(lv.you)) for (const id of partsOfG(g)) out[id] = lv.parts[id]; return out; };
  window.Sore = { cardState: () => cardSt, CARD, ago, asks, calib, estimate1, estimate2raw, loadOf2, V2, pending, hitOf, homeCard, recoveryCard, afterHtml, exLine, trainerHtml, levelsOn, levelsWith, estimate, youParts, LV, curve, srcOf };
})();
