/* GymDay 1.78 · what helps make GymDay better, each only with a yes (better178.js; its styles are in dayline178.css). And what the person who looks after GymDay sees of them; the server's part is gymday-update-v1.28.sql.
   · 114: a fault in the app is noted on the phone (diag168.js, cleaned of anything personal). With "Send problem reports by themselves" on, the note goes to
     GymDay's server: its words, where in the code, the page's name, the app's and the phone's version. Offered once, on Today, after the first fault.
   · 105: with "Share what you put right" on, a food that was put right on Check your meal goes there too: its name and grams, before and after. Offered once,
     after the first meal that was put right.
   Both need an account (the server takes nothing from strangers) and it keeps neither who sent it nor when, only the day. Off: Settings → About GymDay.
   window.__better178 = false, before the page loads: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, C = window.Cloud; if (!A || !S || !C || !C.better || !C.configured || window.__better178 === false) return;
  const { ACT, VIEWS, esc } = A, M = S.meta, st = () => S.data.settings, DG = () => window.Diag168, DAY = 864e5, inn = () => C.signedIn(), online = () => (window.__online != null ? !!window.__online : navigator.onLine !== false), keep = () => { try { S.saveMeta(); } catch (e) { /* the next one */ } };
  const old = e => !!e && (e.status === 404 || /^(PGRST202|42883)$/.test(String(e.code || ''))), hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, os = () => (window.webkit && window.webkit.messageHandlers ? 'iphone' : S.isAndroid ? 'android' : 'web');
  const osv = () => { const u = navigator.userAgent; let m = /Android (\d+)/.exec(u); if (m) return m[1]; m = /(?:iPhone )?OS (\d+)[_.](\d+)/.exec(u); if (m) return m[1] + '.' + m[2]; m = /(Chrome|Firefox|Version)\/(\d+)/.exec(u); return m ? (m[1] === 'Version' ? 'Safari' : m[1]) + ' ' + m[2] : ''; };
  let gone = false;          // this server has none of it (older): not tried again until GymDay is opened again

  // ---------------- 114: problem reports ----------------
  const probOn = () => !!st().probOk, faults = () => (DG() ? DG().list() : []).filter(x => x.k !== 'note'), idOf = x => hash(x.m + '|' + x.w);
  let busy = false, timer = 0;
  async function send() {
    clearTimeout(timer); if (busy || gone || !probOn() || !inn() || !online() || document.hidden) return; const P = M.prob8 && M.prob8.d === today() ? M.prob8 : (M.prob8 = { d: today(), k: {} });
    const from = Math.max(+st().probOk || 0, Date.now() - 2 * DAY) - 2 * DAY, L = faults().filter(x => x.t >= from && x.t > Date.now() - 2 * DAY && !P.k[idOf(x)]).slice(-10); if (!L.length || Object.keys(P.k).length >= 20) return;          // (each fault once a day)
    busy = true; try { await C.better.problem(L.map(x => ({ k: x.k, m: x.m, w: x.w, s: x.s, p: x.p, v: x.v, n: x.n })), os(), osv()); L.forEach(x => { P.k[idOf(x)] = 1; }); keep(); } catch (e) { if (old(e)) gone = true; else if (e && e.status && e.status !== 401) { L.forEach(x => { P.k[idOf(x)] = 1; }); keep(); } } busy = false;          // (refused: not again today; no internet: at the next opening)
  }
  const soon = ms => { clearTimeout(timer); timer = setTimeout(send, ms); };
  if (DG()) DG().hear = () => { if (probOn()) soon(4000); };          // a new note: a moment later, so that several go together
  const offerable = () => !gone && !!DG() && inn() && st().probOk == null && !M.probAsk && faults().some(x => x.t > Date.now() - 3 * DAY && x.v === (window.GYMDAY_APP || {}).code);
  function card() {
    if (!offerable()) return ''; const x = faults().filter(x => x.v === (window.GYMDAY_APP || {}).code).sort((a, b) => b.t - a.t)[0]; if (!x) return ''; const w = A.fmtDate(x.t), t = /^(Today|Yesterday)$/.test(w) ? w.toLowerCase() : 'on ' + w;
    return `<section class="card fw5" id="bt8Ask" aria-label="Something went wrong"><h2>Something went wrong in GymDay</h2><p class="small muted mt8">It was ${esc(t)} at ${esc(A.fmtClock(x.t))}. Shall GymDay send reports like this by itself, so it gets fixed? Only what went wrong and where in the app: never what you log, and not who you are.</p><div class="row mt12" style="gap:10px"><button type="button" class="btn grow" data-act="btProbNo">No thanks</button><button type="button" class="btn primary grow" data-act="btProbYes">Send them</button></div></section>`;
  }
  const setProb = on => { S.setPerm('probOk', on ? Date.now() : 0); S.save(true); if (on) soon(300); };
  ACT.btProbYes = () => { M.probAsk = Date.now(); keep(); setProb(true); A.rerender(); window.toast('Thank you. You can change it in Settings → About GymDay'); };
  ACT.btProbNo = () => { M.probAsk = Date.now(); keep(); setProb(false); A.rerender(); };

  // ---------------- 105: what was put right after the AI read a meal ----------------
  const fixOn = () => !!st().fixShare, fold = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim(), r1 = x => Math.round(x * 10) / 10;
  const food = s => String(s || '').replace(/[\p{L}]+['’]s\s+/gu, '').replace(/[^\p{L}\p{M}\p{N} ,.()%&/+-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);          // "Priya's cake": only "cake" (anybody's name goes)
  /** What the read said (mine.r0: name and grams as read, name and grams as first shown) against what was saved. Only what the person changed counts: not the
      sizes GymDay changes by itself, nor a usual food it put in the place of what was read. */
  function diff(mine, items) {
    const R0 = (mine.r0 || []).map(x => ({ x: x.x, g: x.g, s: x.s == null ? x.g : x.s, f: fold(x.x), sf: fold(x.sx == null ? x.x : x.sx) })), L = items.map(it => ({ x: it.name, g: window.Read.kit.grams(it), f: fold(it.name), was: it.was ? fold(it.was.name) : '', lab: it.lab, r8: it.r8 })), out = []; if (!R0.length) return out;
    const pair = (a, b) => { a.done = b.done = 1; if (b.f !== a.sf) { const w = food(a.x), n = food(b.x); if (w && n && fold(w) !== fold(n)) out.push({ k: 'name', was: w, now: n, g0: r1(a.g), g1: r1(b.g) }); } else if (!b.lab && a.s > 0 && Math.abs(b.g - a.s) > Math.max(4, a.s * 0.12)) out.push({ k: 'amount', was: food(b.x), g0: r1(a.g), g1: r1(b.g) }); };
    for (const b of L) { const a = R0[b.r8]; if (a && !a.done) pair(a, b); } for (const a of R0) if (!a.done) { const b = L.find(b => !b.done && (b.f === a.f || b.f === a.sf)); if (b) pair(a, b); } for (const b of L) if (!b.done && b.was) { const a = R0.find(a => !a.done && a.f === b.was); if (a) pair(a, b); }
    const a2 = R0.filter(a => !a.done), b2 = L.filter(b => !b.done); if (a2.length === 1 && b2.length === 1) pair(a2[0], b2[0]);          // one gone, one new: the one was the other
    // 1.79 (23): more than one gone or new: a new one that weighs the same as exactly one that went was that one (a 110 g "chicken puff" and its ketchup gone, a 110 g paneer roll new)
    else for (const b of b2) { const same = a2.filter(a => !a.done && a.g >= 30 && b.g > 0 && Math.abs(a.g - b.g) <= Math.max(3, 0.06 * a.g)), back = same.length === 1 ? b2.filter(c => !c.done && c.g > 0 && Math.abs(same[0].g - c.g) <= Math.max(3, 0.06 * same[0].g)) : []; if (same.length === 1 && back.length === 1) pair(same[0], b); }
    for (const a of R0) if (!a.done) out.push({ k: 'gone', was: food(a.x), g0: r1(a.g) }); for (const b of L) if (!b.done) out.push({ k: 'added', now: food(b.x), g1: r1(b.g) });
    return out.filter(x => x.was || x.now).slice(0, 12);
  }
  let fbusy = false;
  async function sendFix() {
    if (fbusy || gone || !fixOn() || !inn() || !online() || !(M.fix8 || []).length) return; const q = M.fix8[0]; fbusy = true;
    try { await C.better.fix(q.l, q.s); M.fix8.shift(); if (!M.fix8.length) delete M.fix8; keep(); fbusy = false; if (M.fix8) setTimeout(sendFix, 400); return; } catch (e) { if (old(e)) { gone = true; delete M.fix8; keep(); } else if (e && e.status && e.status !== 401) { M.fix8.shift(); keep(); } } fbusy = false;
  }
  const queue = (l, s) => { M.fix8 = (M.fix8 || []).concat({ l, s }).slice(-20); keep(); setTimeout(sendFix, 600); };
  /** mealread.js, when a meal that the AI read is saved. */
  function saved(mine, items) {
    try {
      if (!mine || mine.editId || !mine.r0 || gone || !inn() || (st().fixShare != null && !fixOn())) return; const l = diff(mine, items), s = mine.photo ? 'photo' : 'typed'; if (!l.length) return; if (fixOn()) { queue(l, s); return; } if (M.fixAsk) return;
      setTimeout(() => { const sh = document.getElementById('sheet'); if (M.fixAsk || (sh && !sh.classList.contains('hidden'))) return; M.fixAsk = Date.now(); keep(); last = { l, s }; ask(); }, 900);          // (another question is open: the next time)
    } catch (e) { /* the meal is saved; this is extra */ }
  }
  let last = null; const line = x => (x.k === 'name' ? `${esc(x.was)} → <b>${esc(x.now)}</b>` : x.k === 'amount' ? `${esc(x.was)}: ${Math.round(x.g0)} g → <b>${Math.round(x.g1)} g</b>` : x.k === 'gone' ? `${esc(x.was)}: <b>not in it</b>` : `<b>${esc(x.now)}</b> added`);
  function ask() { A.openSheet(`<h2>Share what you put right?</h2><p class="small muted mt8">It shows where meal photos are read wrong, so they can get better for everyone. Only the food’s name and grams go, before and after. Never your name, your photo or your other food.</p><div class="card mt12 bt8-l">${last.l.slice(0, 4).map(x => `<div>${line(x)}</div>`).join('')}</div><div class="row mt16" style="gap:10px"><button type="button" class="btn grow" data-act="btFixNo">No thanks</button><button type="button" class="btn primary grow" data-act="btFixYes">Share it</button></div>`); }
  const setFix = on => { S.setPerm('fixShare', on ? Date.now() : 0); if (!on) { delete M.fix8; keep(); } S.save(true); };
  ACT.btFixYes = () => { const x = last; last = null; setFix(true); A.closeSheet(); if (x) queue(x.l, x.s); window.toast('Thank you. You can change it in Settings → About GymDay'); }; ACT.btFixNo = () => { last = null; setFix(false); A.closeSheet(); };

  // ---------------- Settings → About GymDay ----------------
  const row = (b, t, s, on) => `<label class="row nt-more"><span class="grow">${t}<span class="bt8-s">${s}</span></span><input type="checkbox" data-bind="${b}" ${on ? 'checked' : ''}></label>`;
  const about = () => (inn() ? `<div class="card nt-card" id="bt8"><h3>Help make GymDay better</h3>${row('btProb', 'Send problem reports by themselves', 'What went wrong and where in the app. Never what you log, and not who you are.', probOn())}${window.Read ? row('btFix', 'Share what you put right in a meal read', 'Only the food’s name and grams, before and after. Never your name, your photo or your other food.', fixOn()) : ''}</div>` : '');
  if (VIEWS.setPage) { const h0 = VIEWS.setPage.html; VIEWS.setPage.html = function (p) { const h = h0.call(this, p); if (!p || p.p !== 'about') return h; const c = about(), at = h.indexOf('</div>\n        <div class="card"><h3>'), i = at < 0 ? h.lastIndexOf('</div>') : at + 6; return c ? h.slice(0, i) + c + h.slice(i) : h; }; }
  document.addEventListener('change', e => { const t = e.target, b = t && t.dataset ? t.dataset.bind : ''; if (b === 'btProb') { M.probAsk = M.probAsk || Date.now(); setProb(t.checked); } else if (b === 'btFix') { M.fixAsk = M.fixAsk || Date.now(); setFix(t.checked); } });

  // ---------------- for the person who looks after GymDay: Settings → Account → Safety ----------------
  const L = { problems: null, readFixes: null }, err = { problems: '', readFixes: '' }, at = { problems: 0, readFixes: 0 }, load = async k => { try { const r = await (k === 'problems' ? C.better.problems() : C.better.fixes()); L[k] = (r && r.items) || []; err[k] = ''; } catch (e) { err[k] = old(e) ? 'GymDay’s server doesn’t have this yet.' : (e && e.message) || 'Couldn’t load it.'; } at[k] = Date.now(); if (A.top().name === k) A.rerender(); };
  const top = (t, s) => `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${t}</h1><div class="sub">${s}</div></div></div>`, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, day = d => { const w = A.fmtDate(+new Date(d + 'T12:00:00')); return /^(Today|Yesterday)$/.test(w) ? w.toLowerCase() : w; }, onDay = d => (/^(to|yester)day$/.test(day(d)) ? '' : 'on ') + day(d);
  const page = (k, t, s, none, item) => ({ refresh() { load(k); }, mount() { if (!L[k] && !err[k]) load(k); else if (L[k] && Date.now() - at[k] > 6e4) load(k); }, html() { const h = top(t, s); if (err[k]) return h + `<div class="card"><p class="small">${esc(err[k])}</p><button class="btn sm mt12" data-act="btAgain" data-k="${k}">Try again</button></div>`; if (!L[k]) return h + `<div class="card">${A.skel(3)}</div>`; if (!L[k].length) return h + `<div class="card"><p class="small muted">${none}</p></div>`; return h + `<div class="card bt8-p">${L[k].map(item).join('')}</div>`; } });
  VIEWS.problems = page('problems', 'Problems', 'Faults in the app, from people who let GymDay send them', 'None in the last 90 days.', (x, i) => `<div class="bt8-i"><b>${esc(x.msg)}</b><p>${esc([x.place, (x.pages || []).filter(Boolean).join(', ')].filter(Boolean).join(' · '))}</p>${x.trace ? `<p class="bt8-t">${esc(x.trace)}</p>` : ''}<span>${plural(+x.phones || 0, 'report')}, ${plural(+x.n || 0, 'time')} · ${x.since === x.last ? day(x.last) : `${day(x.since)} to ${day(x.last)}`} · version ${x.app0 === x.app1 ? x.app1 : `${x.app0} to ${x.app1}`}${(x.os || []).filter(Boolean).length ? ' · ' + esc((x.os || []).filter(Boolean).slice(0, 4).join(', ')) : ''}</span><button type="button" class="btn sm mt8" data-act="btDone" data-i="${i}">Fixed: take it off</button></div>`);
  VIEWS.readFixes = page('readFixes', 'Meal reads put right', 'What people changed most, from those who share it', 'Nothing yet.', x => `<div class="bt8-i"><b>${line({ k: x.kind, was: x.was, now: x.now, g0: +x.g0 || 0, g1: +x.g1 || 0 })}</b><span>${plural(+x.n || 0, 'time')} · last ${onDay(x.last)}${x.kind === 'name' && +x.g1 > 0 ? ` · ${Math.round(+x.g0)} g → ${Math.round(+x.g1)} g` : ''}</span></div>`);
  ACT.btProbs = () => A.go('problems'); ACT.btFixes = () => A.go('readFixes'); ACT.btAgain = el => { const k = el.dataset.k; err[k] = ''; L[k] = null; A.rerender(); load(k); };
  ACT.btDone = async el => { const x = (L.problems || [])[+el.dataset.i]; if (!x) return; el.disabled = true; try { await C.better.problemDone(x.msg, x.place); L.problems = L.problems.filter(y => y !== x); A.rerender(); window.toast('Taken off. It comes back if it happens again.'); } catch (e) { el.disabled = false; window.toast((e && e.message) || 'Couldn’t do that. Try again.'); } };
  const rows = K => `<div class="row tap" data-act="btProbs">${K ? K.tile('warn') : ''}<div class="grow">Problems<div class="xs dim">Faults in the app that phones reported</div></div><span class="chev">›</span></div><div class="row tap" data-act="btFixes">${K ? K.tile('food') : ''}<div class="grow">Meal reads put right<div class="xs dim">What people changed after a photo was read</div></div><span class="chev">›</span></div>`;

  setTimeout(() => { soon(0); sendFix(); }, 9000); window.addEventListener('online', () => { soon(3000); setTimeout(sendFix, 3500); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { soon(5000); setTimeout(sendFix, 5500); } });
  window.Better178 = { card, saved, diff, rows, about, send, sendFix, food, state: () => ({ gone, prob: M.prob8, fix: M.fix8, on: [probOn(), fixOn()] }) };
})();
