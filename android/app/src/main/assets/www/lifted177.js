/* GymDay 1.77 · real-life things you can tap (lifted177.js; its styles are at the end of usual175.css):
   · Lifted so far: every thing is a button. One that is passed says when it was passed, in which workout, how long that took and which
     exercises the weight came from; the next one and the ones still to come say how far it is and about how long at the pace of the
     last four weeks. Each has its weight and its source.
   · Your shelf: every thing a workout of yours has been (a small car three times, two tigers once …), the newest first; a tap shows those
     workouts. The things no workout has been yet are grey, and say what a workout would have to weigh.
   · The week recap and the month page say what the whole week or month came to, and gym time as matches: "as long as 3 football
     matches". Durations are the ones the sports' own rules give (and one record); the sources are on Lifted so far, beside those of
     the weights. A week or month with one workout says what that workout says.
   All of it goes with the switch of 1.71 (Real-life comparisons). window.__lift177 = false, before the page loads: as 1.76. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, L = window.Lifted171; if (!A || !S || !N || !N.on() || !L || window.__lift177 === false) return;
  const { VIEWS, ACT, esc } = A, D = S.data, { ic } = N, T = L.T, PATH = L.PATH, NAME = L.NAME, DAY = 86400000;
  const plural = (n, w) => `${A.fmtBig(n)} ${w}${n === 1 ? '' : 's'}`, own = kg => (A.unit() === 'lb' ? kg / 0.45359237 : kg), big = kg => L.num(own(kg));
  const nth = n => { const v = n % 100, s = v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'; return `${n}${s}`; };
  const cap = s => String(s).replace(/^(an?|the) /i, '').replace(/^./, c => c.toUpperCase()), kgOfS = s => L.kgOf(L.sum(s).v);
  const srcBtn = k => `<button type="button" class="n-link lf8-src" data-act="lfSrc" data-k="${esc(k)}"><span>Source: ${esc(T[k][4])}</span>${ic('arrow-up-right', 16, 2)}</button>`;

  // ---------------------------------------------------------------- what everything had added up to by the end of one workout
  function upTo(sid) {
    const b8 = window.Own180 ? window.Own180.totals() : { n: 0, kg: 0 }, by = new Map(), gr = new Map(); let n = b8.n, first = 0, tot = b8.kg; if (b8.kg > 0) by.set('·', b8.kg);          // 1.80: from before GymDay
    for (let i = D.sessions.length - 1; i >= 0; i--) {
      const s = D.sessions[i], once = L.sum(s).once; n++; if (!first) first = s.start;
      for (const it of s.items || []) {
        if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex || ex.track === 'time') continue; let v = 0;
        for (const x of it.sets || []) if (x.done) v += once ? S.loadOf(ex, x, s.start) : S.volOf(ex, x, s.start);
        if (v > 0) { const kg = L.kgOf(v); by.set(ex.id, (by.get(ex.id) || 0) + kg); gr.set(ex.group || 'Other', (gr.get(ex.group || 'Other') || 0) + kg); tot += kg; }
      }
      if (s.id === sid) break;
    }
    return { ex: [...by.entries()].sort((p, q) => q[1] - p[1]), gr: [...gr.entries()].sort((p, q) => q[1] - p[1]), n, first, tot };
  }
  // the pace of the last four weeks: what a week and what one workout came to (null with fewer than two workouts)
  function pace() { const now = Date.now(), R = D.sessions.filter(s => s.start > now - 28 * DAY), kg = R.reduce((t, s) => t + kgOfS(s), 0); return R.length >= 2 && kg > 0 ? { week: kg / 4, each: kg / R.length } : null; }
  function eta(toGo) {
    const p = pace(); if (!p || !(toGo > 0)) return ''; const n = Math.ceil(toGo / p.each), w = toGo / p.week, pw = own(p.week), st = pw >= 10000 ? 100 : pw >= 1000 ? 50 : 10, at = `At your pace of the last four weeks (about ${L.num(Math.max(st, Math.round(pw / st) * st))} a week)`;
    if (n <= 1) return 'At your pace: one more workout like your last ones.'; if (n <= 6) return `At your pace: about ${n} more workouts like your last ones.`;
    if (w < 9) return `${at}: about ${Math.max(2, Math.round(w))} weeks.`; const m = w / 4.345; if (m < 24) return `${at}: about ${Math.round(m)} months.`;
    const y = m / 12; return y <= 20 ? `${at}: about ${Math.round(y)} years.` : `${at}: more than 20 years.`;
  }

  // ---------------------------------------------------------------- one step of "Lifted so far"
  function stepSheet(p) {
    if (!T[p]) return; const all = L.all(), kg = all.kg, W = T[p][0], i = PATH.indexOf(p), passed = kg >= W, nx = PATH.find(q => kg < T[q][0]) === p;
    let h = `<div class="lf8-top">${L.pic(p)}<div class="grow"><small>${passed ? 'Passed' : nx ? 'Next' : 'Still to come'}</small><h2>${esc(NAME[p])}</h2><span class="lf8-w">${esc(L.wt(W))}</span></div></div>
      <p class="small muted lf8-say">${esc(T[p][3](L.wt(W)))}</p>${srcBtn(p)}`;
    if (passed) {
      const s = D.sessions.find(x => { const b = all.by[x.id]; return b && b[0] < W && b[1] >= W; });
      if (!s && window.Own180 && window.Own180.totals().kg >= W) h += `<p class="small muted lf8-note">You had lifted that before GymDay.</p>${window.Own180.link('Change your totals')}`;          // 1.80
      if (s) {
        const u = upTo(s.id), days = Math.round((s.start - u.first) / DAY), prev = i > 0 ? D.sessions.find(x => { const b = all.by[x.id], w0 = T[PATH[i - 1]][0]; return b && b[0] < w0 && b[1] >= w0; }) : null;
        const since = prev && prev.id !== s.id ? D.sessions.filter(x => x.start > prev.start && x.start <= s.start).length : 0, top = u.ex.slice(0, 5), mx = top.length ? top[0][1] : 1, g = u.gr.slice(0, 3).filter(x => x[1] / u.tot >= 0.08);
        h += `<button type="button" class="card lf8-when" data-act="openSession" data-id="${esc(s.id)}"><span class="grow"><b>You passed it in your ${nth(u.n)} workout</b><span>${esc(s.dayName || 'Workout')} · ${esc(A.fmtDate(s.start))}${u.n > 1 && !(window.Own180 && window.Own180.totals().n) ? ` · ${days < 1 ? 'the same day as your first' : `${plural(days, 'day')} after your first`}` : ''}</span>${since > 0 && i > 0 ? `<span>${plural(since, 'workout')} after ${esc(T[PATH[i - 1]][1])}</span>` : ''}</span>${ic('chevR', 20, 2)}</button>`;
        if (top.length) h += `<div class="sec-h lf8-h"><span>What got you there</span><span class="dim">${esc(big(u.tot))}</span></div><div class="card lf8-ex">${top.map(([id, v]) => { const ex = S.getEx(id); return `<div class="lf8-row"><span class="lf8-n">${esc(id === '·' ? 'Before GymDay' : ex ? ex.name : 'Exercise')}</span><span class="lf8-v">${esc(big(v))}</span><span class="lf8-bar"><i style="width:${Math.max(3, Math.round(v / mx * 100))}%"></i></span></div>`; }).join('')}${u.ex.length > top.length ? `<p class="xs dim lf8-more">and ${plural(u.ex.length - top.length, 'more exercise')}</p>` : ''}</div>
          <p class="small muted lf8-note">Everything you had lifted by the end of that workout${g.length ? `: mostly ${esc(g.map(x => `${String(x[0]).toLowerCase()} (${Math.round(x[1] / u.tot * 100)}%)`).join(', ').replace(/, ([^,]*)$/, ' and $1'))}` : ''}.</p>`;
        const x = kg / W; if (x >= 2) h += `<p class="small muted lf8-note">By now you have lifted its weight ${x >= 10 ? A.fmtBig(Math.floor(x)) : Math.floor(x * 10) / 10} times over.</p>`;
      }
    } else {
      const pc = Math.max(1, Math.min(99, Math.floor(kg / W * 100))), e = eta(W - kg);
      h += `<div class="card lf8-go"><span class="lf8-pc"><b>${pc}%</b><span>of the way</span></span><span class="lf7-b"><i style="width:${pc}%"></i></span><span class="lf8-of">${esc(big(kg))} of ${esc(L.wt(W))} · <b>${esc(L.wt(W - kg))} to go</b></span></div>${e ? `<p class="small muted lf8-note">${esc(e)}</p>` : ''}`;
      const before = PATH.slice(0, i).filter(q => kg < T[q][0]).length; if (before > 0) h += `<p class="small muted lf8-note">${before === 1 ? '1 thing comes' : `${before} things come`} before it${before <= 3 ? `: ${esc(PATH.slice(0, i).filter(q => kg < T[q][0]).map(q => T[q][1]).join(', ').replace(/, ([^,]*)$/, ' and $1'))}` : ''}.</p>`;
    }
    A.openSheet(h + '<button type="button" class="btn block mt16" data-act="closeSheet">Close</button>');
  }
  ACT.lfThing = el => stepSheet(el.dataset.k);

  // ---------------------------------------------------------------- your shelf: what each workout has been
  const E = () => window.Each176, ofS = s => (E() && E().of ? E().of(s) : L.of(s));
  function shelf() {          // { got: [{ k, L: [[s, n]…] }…] newest first, rest: [k…] lightest first }
    const by = new Map(); for (const s of D.sessions) { const c = ofS(s); if (!c) continue; if (!by.has(c.k)) by.set(c.k, []); by.get(c.k).push([s, c.n]); }
    const got = [...by.entries()].map(([k, l]) => ({ k, L: l })).sort((p, q) => q.L[0][0].start - p.L[0][0].start);
    // not yet: what a workout up to half again as heavy as the heaviest one could be. The rest is for a week, a month or everything together
    const top = D.sessions.reduce((m, s) => Math.max(m, kgOfS(s)), 0), no = Object.keys(T).filter(k => !by.has(k)).sort((p, q) => T[p][0] - T[q][0]);
    return { got, rest: no.filter(k => T[k][0] * 0.9 <= top * 1.5), far: no.filter(k => T[k][0] * 0.9 > top * 1.5).length };
  }
  function shelfRow() {
    if (!L.on() || !D.sessions.length) return ''; const sh = shelf(); if (!sh.got.length) return '';
    return `<button type="button" class="card lf8-shelf" id="lf8Shelf" data-act="lfShelf">${L.pic(sh.got[0].k)}<span class="grow"><b>Your shelf</b><span>${sh.got.length === 1 ? 'The thing your workout has been' : `${sh.got.length} things your workouts have been`}</span></span>${ic('chevR', 20, 2)}</button>`;
  }
  ACT.lfShelf = () => A.go('shelf');
  VIEWS.shelf = {
    html() {
      const sh = shelf(), cell = (k, c) => `<button type="button" data-act="lfOne" data-k="${esc(k)}"${c ? ' class="ok"' : ''}>${L.pic(k)}<b>${esc(cap(T[k][1]))}</b><span>${c ? (c === 1 ? 'once' : `${c} workouts`) : esc(L.wt(T[k][0]))}</span></button>`;
      let h = `<div class="top pg-top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Your shelf</h1><div class="sub">${sh.got.length === 1 ? '1 thing' : `${sh.got.length} things`}</div></div></div>`;
      if (!sh.got.length) return h + `<div class="card n-hero"><h2 class="n-h">Nothing on it yet</h2><div class="n-p">Finish a workout with weights and what it comes to in real life is put here.</div></div>`;
      h += `<p class="small muted lf8-lead">What each of your workouts came to in real life. Tap one to see those workouts.</p><div class="card lf7-gc"><div class="lf7-g lf8-g">${sh.got.map(x => cell(x.k, x.L.length)).join('')}</div></div>`;
      if (sh.rest.length) h += `<div class="sec-h"><span>Not yet</span><span class="dim">${sh.rest.length}</span></div><div class="card lf7-gc"><div class="lf7-g lf8-g">${sh.rest.map(k => cell(k, 0)).join('')}</div></div>`;
      if (sh.far) h += `<p class="small muted lf8-far">${sh.far === 1 ? 'One more thing is' : `${sh.far} more things are`} too heavy for one workout. ${sh.far === 1 ? 'It is' : 'They are'} for a week, a month or everything you lifted together.</p>`;
      return h;
    }
  };
  ACT.lfOne = el => {
    const k = el.dataset.k; if (!T[k]) return; const W = T[k][0], x = shelf().got.find(y => y.k === k), rows = x ? x.L : [];
    let h = `<div class="lf8-top">${L.pic(k)}<div class="grow"><small>${rows.length ? (rows.length === 1 ? 'One workout' : `${rows.length} workouts`) : 'Not yet'}</small><h2>${esc(cap(T[k][1]))}</h2><span class="lf8-w">${esc(L.wt(W))}</span></div></div>
      <p class="small muted lf8-say">${esc(T[k][3](L.wt(W)))}</p>${srcBtn(k)}`;
    if (rows.length) h += `<div class="card n-rowsbox lf8-ws">${rows.slice(0, 30).map(([s, n]) => `<button type="button" class="n-row" data-act="openSession" data-id="${esc(s.id)}"><span class="n-rowt"><span class="n-rown">${esc(s.dayName || 'Workout')}</span><span class="n-rows">${esc(A.fmtDate(s.start))} · ${esc(big(kgOfS(s)))}${n > 1 ? ` · ${n} of them` : ''}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`).join('')}</div>${rows.length > 30 ? `<p class="xs dim lf8-more">and ${rows.length - 30} more</p>` : ''}`;
    else { const mine = D.sessions.slice(0, 12).map(kgOfS).filter(v => v > 0), avg = mine.length ? mine.reduce((a, b) => a + b, 0) / mine.length : 0, n = avg > 0 ? Math.max(1, Math.round(avg / W)) : 1, lots = L.LOTS[k] || 12;
      h += `<p class="small muted lf8-note">${avg > 0 && n > lots ? `Too light for your usual workouts: at most ${lots} of them are counted, ${esc(L.wt(W * lots))}.` : avg > 0 && n > 1 ? `A workout of about ${esc(L.wt(W * n))} would be ${n} of them.` : `A workout of about ${esc(L.wt(W))} would be this.`}${avg > 0 ? ` Your last workouts came to about ${esc(big(avg))} each.` : ''}</p>`; }
    A.openSheet(h + '<button type="button" class="btn block mt16" data-act="closeSheet">Close</button>');
  };

  // ---------------------------------------------------------------- time in real life: how long matches are, by their own rules
  // [minutes, one of it, several of it, what the time is, who says so, where, its icon]. Read on 28 Dec 2026
  const TT = {
    hoop: [40, 'a basketball game', 'basketball games', 'An international basketball game has four quarters of 10 minutes.', 'Olympics.com', 'https://www.olympics.com/en/sports/basketball/', 'basketball'],
    hockey: [60, 'a hockey match', 'hockey matches', 'A hockey match has four quarters of 15 minutes.', 'Olympics.com', 'https://www.olympics.com/en/sports/hockey/', 'hockey-stick'],
    football: [90, 'a football match', 'football matches', 'A football match has two halves of 45 minutes.', 'The IFAB', 'https://theifab.com/laws/latest/the-duration-of-the-match', 'football'],
    marathon: [119.5, 'the fastest marathon ever run', '', 'The marathon world record, set in London in April 2026, is 1 hour 59 minutes 30 seconds.', 'World Athletics', 'https://www.worldathletics.org/en/news/ratified-world-records-sawe-ehammer-charlton-mcrae-yan-duplantis-assefa', 'person-running'],
    t20: [190, 'a T20 international', 'T20 internationals', 'A T20 international is set for two innings of 1 hour 25 minutes, with 20 minutes between them.', 'ICC', 'https://www.icc-cricket.com/news/mens-t20i-match-clause-12-start-of-play-cessation-of-play', 'cricket'],
    test: [360, 'a day of Test cricket', 'days of Test cricket', 'A day of Test cricket has 6 hours of play.', 'ICC', 'https://www.icc-cricket.com/news/mens-test-match-clause-12-start-of-play-cessation-of-play', 'cricket'],
  };
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973; };
  const tpic = k => ic(TT[k][6], 30, 1.8);
  /** So many of something for a time in ms: { k, n, short, more }, or null when nothing comes close (within an eighth) or it is under half an hour. */
  function pickT(ms, seed) {
    const min = ms / 60000; if (!(min >= 30)) return null;
    const C = Object.keys(TT).map(k => { const x = min / TT[k][0], n = Math.max(1, Math.round(x)); return { k, n, x, e: Math.abs(x - n) / n }; }).filter(c => c.x >= 0.9 && c.n <= 12 && c.e <= 0.125 && (c.n === 1 || TT[c.k][2])); if (!C.length) return null;
    const sc = c => c.e * 2.2 + (c.n === 1 ? 0 : c.n <= 4 ? 0.05 + c.n * 0.03 : 0.2 + c.n * 0.02) + hash(seed + c.k) * 0.5, c = C.map(o => [sc(o), o]).sort((p, q) => p[0] - q[0])[0][1];
    return { k: c.k, n: c.n, short: c.x < c.n * 0.985, more: c.x > c.n * 1.04 };
  }
  const tThings = c => (c.n === 1 ? TT[c.k][1] : `${c.n} ${TT[c.k][2]}`);
  /** The card for a stretch of time (a week, a month): what its weight came to, and its gym time as matches. vol: in the person's unit. */
  function span(vol, ms, words, seed, id, from, to) {
    if (!L.on()) return ''; const kg = L.kgOf(vol || 0), in1 = from ? D.sessions.filter(s => s.start >= from && s.start < to) : [], c1 = in1.length === 1 ? ofS(in1[0]) : null;          // one workout in it: its own thing
    const c = c1 || (kg >= L.LEAST ? L.pick(kg, '', seed) : null), t = pickT(ms || 0, seed); if (!c && !t) return '';
    return `<button type="button" class="card lf8-span" id="${esc(id || 'lf8Span')}" data-act="liftedOpen">${c ? `<span class="lf8-s">${L.pic(c.k)}<span class="grow"><b>${esc(words)} you lifted ${c.short ? 'almost ' : ''}${esc(L.things(c))}</b><span>${esc(L.num(vol))}. ${esc(T[c.k][3](L.wt(T[c.k][0])))}</span></span></span>` : ''}${t ? `<span class="lf8-s lf8-t">${tpic(t.k)}<span class="grow"><b>${esc(A.fmtDur(ms))} in the gym: ${t.short ? 'almost as long as' : t.more ? 'longer than' : 'as long as'} ${esc(tThings(t))}</b><span>${esc(TT[t.k][3])}</span></span></span>` : ''}</button>`;
  }
  // where the times come from: under the sources of the weights, on "Lifted so far"
  const sources = () => `<details class="card lf7-src lf8-tsrc"><summary><span class="grow">Where the times come from</span>${ic('chevD', 20, 2)}</summary>${Object.keys(TT).map(k => `<button type="button" class="lf7-sr" data-act="lf8Src" data-k="${k}">${tpic(k)}<span class="grow"><b>${esc(TT[k][3])}</b><span>${esc(TT[k][4])}</span></span>${ic('arrow-up-right', 18, 2)}</button>`).join('')}<p>Playing time by the rules of each sport. A real match with its breaks takes longer.</p></details>`;
  ACT.lf8Src = el => { const x = TT[el.dataset.k]; if (!x) return; try { if (S.isAndroid && window.Android && window.Android.openUrl) { window.Android.openUrl(x[5]); return; } } catch (e) { /* the browser's own way */ } window.open(x[5], '_blank', 'noopener'); };

  // the month page (This month against last month): what the month came to, above the comparison
  if (VIEWS.recap && window.Glance && window.Glance.monthFacts) { const r0 = VIEWS.recap.html;
    VIEWS.recap.html = function (p) {
      const h = r0.call(this, p), m = /<h1>([A-Za-z]+) (\d{4})<\/h1>/.exec(h), mi = m && A.MONTHS_LONG ? A.MONTHS_LONG.indexOf(m[1]) : -1, i = h.indexOf('<div class="card" id="vsCard">'); if (mi < 0 || i < 0) return h;
      const f = window.Glance.monthFacts(+m[2], mi), c = f && f.n ? span(A.repsOn() ? f.vol : 0, f.ms, f.cur ? 'So far this month' : `In ${m[1]}`, `m${m[2]}-${mi}`, 'lf8Month', new Date(+m[2], mi, 1).getTime(), new Date(+m[2], mi + 1, 1).getTime()) : ''; return c ? h.slice(0, i) + c + h.slice(i) : h;
    }; }

  window.Lifted177 = { stepSheet, upTo, pace, eta, shelf, shelfRow, span, pickT, sources, TT };
})();
