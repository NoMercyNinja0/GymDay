/* GymDay 1.79 · one-rep maxes (max179.js; its styles are in max179.css).
   · The first time an exercise with weights is open in a workout, one card in it asks "Your one-rep max here?": type it, or "I don't know". Once for an exercise;
     left without an answer in two workouts, it isn't asked again. After it the card says where to change it: Settings → Workouts → One-rep maxes.
   · That page lists them all, with what the sets point to now: change, remove, add, and two switches (ask me; tell me when to try again).
   · due(): the best set since the max was set is better than the best one up to then, so the max is likely up by as much. GymDay says so in the exercise ("Time to
     try a new max?", with both sets), after the workout and on the exercise's page. Not in the first 7 days, not in an easy week or after a break, "Later" waits
     2 weeks, an attempt that failed 4. At most 10% more at a time. Under 16 nothing is suggested; under 18 it is only for with someone experienced beside them.
   · "Try it" puts the warm-up steps and the attempt into the workout as sets (steps after NSCA's one-rep max test, src170.js 'mx'). The attempt's kind is 'm'
     (an older GymDay shows it as a normal set), its warm-ups are 'w' with mx. No countdown: how long to rest is said in words.
   · A ticked set heavier than the max is the new max by itself (a.mb keeps the one from before, so an untick or Discard puts it back).
   · An attempt is not how someone trains: it counts for records and the heaviest, but next time's weights, the trainer, a plateau and the odd-number check leave it
     out (Store.usual, Store.lastFor).
   window.__max179 = false, before the page loads: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store; if (!A || !S || window.__max179 === false || window.__calm === false) return;
  const { ACT, VIEWS, esc, num } = A, D = S.data, M = S.meta, DAY = 864e5, st = () => D.settings, $ = s => document.querySelector(s), toast = m => window.toast(m);
  const u = () => A.unit(), W = v => `${A.fmtW(v)} ${u()}`, ic = (n, s, w) => (window.N166 && window.N166.ic ? window.N166.ic(n, s || 20, w || 2.1) : ''), day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const xOf = id => D.ex[id] || {}, reps1 = r => `${A.fmtW(r)} ${r === 1 ? 'rep' : 'reps'}`;
  /** Exercises a one-rep max makes sense for: weights and reps, not a machine's help, not cardio or a hold. */
  const able = ex => !!ex && ex.track === 'weight' && !ex.assist && A.repsOn() && !(window.Cardio178 && window.Cardio178.is(ex));
  const askOn = () => st().ormAsk !== false, tryOn = () => st().ormTry !== false;
  const age = () => { try { return (window.Calories && window.Calories.ageNow && window.Calories.ageNow()) || 0; } catch (e) { return 0; } }, tooYoung = () => { const a = age(); return a > 0 && a < 16; }, young = () => { const a = age(); return a > 0 && a < 18; };
  const step = ex => A.wStepSize(ex), down = (v, s) => Math.floor(v / s + 1e-6) * s, near = (v, s) => Math.round(v / s) * s, tidy = v => Math.round(v * 100) / 100;
  const least = ex => (window.Plan171 && window.Plan171.least ? window.Plan171.least(ex) : 0);

  // =====================================================================================================
  // What the sets say
  // =====================================================================================================
  let memo = { k: '' };
  /** The best sets of an exercise around the day its max was set: { base, cur } each { w, r, e, t }, or null. */
  function around(id) {
    const x = xOf(id), at = +x.ormDate || 0, k = [id, D.sessions.length, (D.sessions[0] || {}).id, (D.sessions[0] || {}).end, at, x.orm, u()].join('|'); if (memo.k === k) return memo.v;
    let base = null, cur = null; const L = S.sessionsFor(id).filter(r => r.session.keep !== false);
    const eat = (o, s, t) => { const w = num(s.w), r = num(s.r), e = A.e1rm(w, r); return !o || e > o.e + 1e-9 ? { w, r, e, t } : o; };
    for (const row of L) for (const s of row.sets) { if (!S.usual(s) || !A.okForE(s)) continue; const t = +s.t || row.session.start; if (t > at) cur = eat(cur, s, t); else if (t > at - 120 * DAY) base = eat(base, s, t); }
    if (!base && at) {          // nothing before it: the first workout after it is the measure
      const first = L.filter(r => r.session.start > at && r.sets.some(s => S.usual(s) && A.okForE(s))).slice(-1)[0]; cur = null;
      if (first) for (const row of L) { if (row.session.start < first.session.start) continue; for (const s of row.sets) if (S.usual(s) && A.okForE(s)) { if (row === first) base = eat(base, s, row.session.start); else cur = eat(cur, s, row.session.start); } }
    }
    memo = { k, v: { base, cur } }; return memo.v;
  }
  /** GymDay's estimate from the best set of up to 12 reps: rounded to half a unit, 0 = none yet. */
  const estOf = id => { const e = A.recordsFor(id).e; return e ? Math.round(e.v * 2) / 2 : 0; };
  /** Time to try a new one: { to, orm, base, cur } or null. */
  function due(id, now) {
    const ex = S.getEx(id), x = xOf(id), orm = num(x.orm), at = +x.ormDate || 0; now = now || Date.now();
    if (!tryOn() || !able(ex) || !(orm > 0) || !at || tooYoung() || now - at < 7 * DAY || (+x.ormWait || 0) > now) return null;
    if (window.Progress && window.Progress.easyNow && window.Progress.easyNow()) return null;
    const { base, cur } = around(id); if (!base || !cur || cur.e < base.e * 1.02 || now - cur.t > 42 * DAY) return null;
    const last = S.lastFor(id); if (!last || now - last.session.start > 21 * DAY) return null;          // after a break the weights come first
    const s = step(ex), up = orm * Math.max(cur.e / base.e, num(x.ormR) > 1 ? cur.e / orm : 0), to = tidy(down(Math.min(orm * 1.1, Math.max(up, cur.w > orm ? cur.w : 0)), s));
    return to >= orm + s - 0.01 ? { to, orm, base, cur, id } : null;
  }
  const setTxt = o => `${W(o.w)} × ${A.fmtW(o.r)}`;
  const whyDue = d => `You do ${setTxt(d.cur)} now. ${xOf(d.id).ormBy === 'lift' ? 'When you lifted' : 'With your max of'} ${W(d.orm)} it was ${setTxt(d.base)}.`;
  /** The warm-up steps to an attempt: NSCA's test, in the exercise's own steps. from: the heaviest warm-up already there. */
  function steps(ex, to, from) {
    const s = step(ex), out = []; let last = from || 0;
    for (const [k, r] of [[0.5, 8], [0.7, 4], [0.85, 2]]) { const w = tidy(Math.max(least(ex), near(to * k, s))); if (w > last + 0.01 && w <= to - s + 0.01) { out.push({ w, r }); last = w; } }
    return out;
  }

  // =====================================================================================================
  // A max that goes up by itself
  // =====================================================================================================
  const kept = x => ({ orm: x.orm || null, ormDate: x.ormDate || null, ormBy: x.ormBy, ormR: x.ormR, ormWait: x.ormWait });
  const put = (x, o) => { for (const k of ['orm', 'ormDate', 'ormBy', 'ormR', 'ormWait']) if (o[k] == null) { if (k === 'orm' || k === 'ormDate') x[k] = null; else delete x[k]; } else x[k] = o[k]; };
  /** The max of one exercise after a set of the workout that is on was ticked, unticked or changed. Returns { was, to } when it went up just now. */
  function live(a, id) {
    const ex = S.getEx(id), x = D.ex[id]; if (!a || !x || !able(ex) || a.keep === false) return null; const base = (a.mb || {})[id] || kept(x); if (!(num(base.orm) > 0)) return null;
    let top = null; for (const it of a.items || []) if (it.ex === id && !it.skipped) for (const s of it.sets) if (S.work(s) && num(s.r) >= 1 && num(s.w) > (top ? top.w : num(base.orm))) top = { w: num(s.w), r: num(s.r) };
    if (top) { if (num(x.orm) === top.w && (num(x.ormR) || 1) === top.r) return null; const was = num(x.orm); (a.mb || (a.mb = {}))[id] = base; put(x, { orm: top.w, ormDate: Date.now(), ormBy: 'lift', ormR: top.r > 1 ? top.r : null }); return top.w > was ? { was, to: top.w } : null; }
    if ((a.mb || {})[id]) { put(x, base); delete a.mb[id]; if (!Object.keys(a.mb).length) delete a.mb; }
    return null;
  }
  /** The same after a number was changed on the page, saved when the max moved. */
  function follow(a, id) { const x = D.ex[id], was = x && x.orm; live(a, id); if (x && x.orm !== was) S.save(); }
  const back = a => { for (const id in (a && a.mb) || {}) if (D.ex[id]) put(D.ex[id], a.mb[id]); told = null; seen.clear(); };          // (a workout discarded: what was said in it goes too)
  /** A finished workout: the maxes follow what was changed after its tick, and what was only for the workout itself goes. */
  function finished(a) {
    for (const id of new Set((a.items || []).map(it => it.ex))) live(a, id); delete a.mb;
    for (const id of seen) { const x = D.ex[id]; if (x && !(x.orm > 0) && !x.ormNo) { const n = (M.mx9 = M.mx9 || {})[id] = ((M.mx9 || {})[id] || 0) + 1; if (n >= 2) { x.ormNo = Date.now(); delete M.mx9[id]; } S.saveMeta(); } } seen.clear(); told = null;          // shown in two workouts and left alone: not asked again
  }
  /** A workout logged afterwards: a heavier set than the max is the max too. */
  function logged(a) { for (const it of a.items || []) { const x = D.ex[it.ex]; if (!x || !(num(x.orm) > 0) || !able(S.getEx(it.ex)) || a.keep === false) continue; for (const s of it.sets || []) if (S.work(s) && num(s.r) >= 1 && num(s.w) > num(x.orm)) put(x, { orm: num(s.w), ormDate: Math.max(+x.ormDate || 0, a.start), ormBy: 'lift', ormR: num(s.r) > 1 ? num(s.r) : null }); } }

  // =====================================================================================================
  // In the workout
  // =====================================================================================================
  const seen = new Set(); let told = null, asking = '';          // told: { id, k: 'set' | 'no' | 'up' }, said in the exercise after an answer until it is tapped away or the next set is ticked
  const box = (cls, t, s, b, more) => `<div class="mx9${cls ? ' ' + cls : ''}"${more || ''}><span class="mx9-i" aria-hidden="true">${ic(cls === 'ok' ? 'check' : cls === 'go' ? 'trending-up' : 'weight', 20, cls === 'ok' ? 2.6 : 2.1)}</span><div class="mx9-c"><div class="mx9-t"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</div>${b ? `<div class="mx9-b">${b}</div>` : ''}</div></div>`;
  const btn = (act, t, id, main) => `<button type="button" class="btn sm${main ? ' primary' : ''}" data-act="${act}" data-id="${esc(id)}">${t}</button>`;
  /** The card inside an open exercise: the question, what was said after it, or the time to try again. */
  function card(it, i, ex, fin, peek) {          // (1.80: peek: only drawn, not on the screen yet)
    if (!D.active || A.inEdit() || !able(ex) || it.skipped) return ''; const id = ex.id, x = xOf(id);
    if (told && told.a !== D.active.id) told = null;          // said in another workout
    if (told && told.id === id) {
      if (told.k === 'set' && x.orm > 0) return box('ok', `One-rep max: ${W(x.orm)}`, `You can change it in Settings → Workouts → One-rep maxes.${tooYoung() ? '' : ' When your weight for reps goes up, GymDay tells you it’s time to try a new one.'}`, btn('mxOk', 'OK', id), ' role="status"');
      if (told.k === 'no') { const e = estOf(id); return box('ok', 'No problem', `${e ? `Your sets point to about ${W(e)}.` : 'GymDay works one out from your sets.'} You can add yours any time in Settings → Workouts → One-rep maxes.`, btn('mxOk', 'OK', id), ' role="status"'); }
      if (told.k === 'up' && x.orm > 0) return box('ok', `New one-rep max: ${W(x.orm)}`, `It was ${W(told.was)}. It’s saved in Settings → Workouts → One-rep maxes.`, btn('mxOk', 'OK', id), ' role="status"');
    }
    if (fin) return '';
    if (askOn() && !(x.orm > 0) && !x.ormNo) { if (!peek) seen.add(id); const e = estOf(id); return box('', 'Your one-rep max here?', `The most you can lift once${ex.pair || (S.isPair && S.isPair(ex)) ? ', in each hand' : ''}.${e ? ` Your sets point to about ${W(e)}.` : ''}`, btn('mxNo', 'I don’t know', id) + btn('mxType', 'Type it', id, true)); }
    if (it.sets.some(S.work) || it.sets.some(s => s.kind === 'm')) return '';          // tired from the sets, or already trying
    const d = due(id); return d ? box('go', 'Time to try a new max?', `${whyDue(d)} GymDay suggests ${W(d.to)}.`, btn('mxLater', 'Later', id) + btn('mxTry', 'Try it', id, true)) : '';
  }
  /** Under the attempt while it is the set in hand. */
  function under(it, s, i, r) {
    if (s.kind !== 'm' || s.done || A.inEdit() || it.fin || it.sets.findIndex(x => !x.done) !== r) return '';
    return `<div class="mx9-u"><span>Rest 2 to 4 minutes first.${young() ? ' Only with a trainer or someone experienced beside you.' : ' Have someone spot you, or set the safety bars.'}</span><button type="button" class="n-link" data-act="mxMiss" data-si="${i}" data-ri="${r}">I didn’t get it</button></div>`;
  }
  const at = id => { const a = D.active; return a ? a.items.findIndex(it => it.ex === id && !it.skipped) : -1; };
  const redraw = id => { const i = at(id); if (A.top().name === 'session' && i >= 0 && A.refreshSx) A.refreshSx(i); else A.rerender(); };
  ACT.mxType = el => { asking = el.dataset.id; ACT.editMax({ dataset: { id: el.dataset.id, k: 'orm' } }); };
  ACT.mxNo = el => { const x = S.exData(el.dataset.id); x.ormNo = Date.now(); told = { id: el.dataset.id, k: 'no', a: D.active && D.active.id }; S.save(true); redraw(el.dataset.id); };
  ACT.mxClear = el => { const x = S.exData(el.dataset.id); x.orm = null; x.ormDate = null; typed(el.dataset.id); S.save(true); A.closeSheet(); A.rerender(); toast('One-rep max removed'); };
  ACT.mxOk = el => { told = null; redraw(el.dataset.id); };
  ACT.mxLater = el => { const x = S.exData(el.dataset.id); x.ormWait = Date.now() + 14 * DAY; S.save(true); toast('OK. GymDay asks again in about 2 weeks'); redraw(el.dataset.id); };
  // called by app.js once a max was typed (or cleared) anywhere
  function typed(id) {
    const x = S.exData(id); delete x.ormBy; delete x.ormR; delete x.ormWait; if (x.orm > 0) delete x.ormNo; else x.ormNo = Date.now();          // cleared by hand: not asked again
    const a = D.active; if (a && a.mb) { delete a.mb[id]; if (!Object.keys(a.mb).length) delete a.mb; } if (a) live(a, id);
    if (asking === id && x.orm > 0) told = { id, k: 'set', a: D.active && D.active.id }; asking = '';
    // the first time here and nothing to start from: a careful first weight worked out from the max, to take over with one tap
    const i = at(id), it = i >= 0 && a.items[i], ex = S.getEx(id); if (it && x.orm > 0 && able(ex) && !it.tgt && !S.lastFor(id) && it.sets.every(s => !s.done && !(num(s.w) > 0))) { const r = num(it.sets[0] && it.sets[0].r) || 10, w = startOf(ex, r); if (w) it.tgt = { w, r, up: false, by: 'max' }; }
  }
  /** A careful working weight from a typed max: a little under what the same formula allows for those reps. 0 = none. */
  function startOf(ex, reps) { const m = num(xOf(ex.id).orm); if (!able(ex) || !(m > 0)) return 0; const w = m * 0.92 / (1 + Math.min(Math.max(reps || 10, 1), 15) / 30); return tidy(Math.max(least(ex), down(w, step(ex)))); }

  // ---------------- Try it ----------------
  let plan = null;          // { id, to }
  const warmOf = it => Math.max(0, ...it.sets.filter(s => s.kind === 'w').map(s => num(s.w)));
  function stepsHtml() {
    const ex = S.getEx(plan.id), i = at(plan.id), it = D.active && D.active.items[i], L = steps(ex, plan.to, it ? warmOf(it) : 0), rest = L.length === 1 ? ['2 minutes'] : L.length === 2 ? ['1 minute', '2 to 4 minutes'] : ['1 minute', '2 minutes', '2 to 4 minutes'];
    return `${L.map((x, k) => `<li><span>${k + 1}</span><b>${W(x.w)} × ${x.r}</b><i>then rest ${rest[k]}</i></li>`).join('')}<li class="top"><span>${L.length + 1}</span><b>${W(plan.to)} × 1</b><i>your attempt</i></li>`;
  }
  ACT.mxTry = el => {
    const id = el.dataset.id, ex = S.getEx(id), d = due(id), x = xOf(id); if (!ex || !D.active || at(id) < 0) return; plan = { id, to: d ? d.to : tidy(num(x.orm) + step(ex)) };
    A.openSheet(`<h2>Try a new max</h2><p class="muted mx9-ex">${esc(ex.name)} · your max is ${W(x.orm)}</p>
      <div class="mx9-w" role="group" aria-label="The weight to try"><button type="button" class="stb" data-act="mxStep" data-d="-1" aria-label="Less">${ic('minus', 22, 2.2)}</button><b id="mxW" aria-live="polite">${W(plan.to)}</b><button type="button" class="stb" data-act="mxStep" data-d="1" aria-label="More">${ic('plus', 22, 2.2)}</button></div>
      <ol class="mx9-l" id="mxL">${stepsHtml()}</ol>
      <p class="small mx9-s">${young() ? '<b>Only with a trainer or someone experienced beside you.</b> ' : '<b>Have someone spot you</b>, or set the safety bars. '}Stop if anything hurts or your form goes. On your own? Do 3 to 5 heavy reps instead: GymDay works your max out from them.</p>
      <div class="row mt16"><button type="button" class="btn grow" data-act="closeSheet">Not now</button><button type="button" class="btn primary grow" data-act="mxAdd">Add to workout</button></div>${window.srcLine ? window.srcLine('mx') : ''}`);
  };
  ACT.mxStep = el => { if (!plan) return; const ex = S.getEx(plan.id), s = step(ex), m = num(xOf(plan.id).orm); plan.to = tidy(Math.min(Math.max(s, plan.to + (+el.dataset.d) * s), Math.max(down(m * 1.25, s), m + 2 * s))); const b = $('#mxW'), l = $('#mxL'); if (b) b.textContent = W(plan.to); if (l) l.innerHTML = stepsHtml(); };
  ACT.mxAdd = () => {
    const a = D.active, p = plan, i = p ? at(p.id) : -1; A.closeSheet(); if (!a || i < 0) return; const it = a.items[i], ex = S.getEx(p.id), k = it.sets.findIndex(s => !s.done && s.kind !== 'w'), j = k < 0 ? it.sets.length : k;
    const add = steps(ex, p.to, warmOf(it)).map(x => ({ w: A.fmtW(x.w), r: String(x.r), done: false, kind: 'w', mx: 1 })).concat({ w: A.fmtW(p.to), r: '1', done: false, kind: 'm' }); it.sets.splice(j, 0, ...add);
    if (it.fin) { it.fin = false; delete it.finAt; } it.open = true; S.saveRun(); if (A.top().name === 'session') A.rerender(); const gone = () => { if (D.active !== a) return; it.sets = it.sets.filter(s => !add.includes(s) || s.done); S.saveRun(); if (A.top().name === 'session') A.rerender(); };
    const msg = `Added: ${add.length > 1 ? `${add.length - 1} warm-up ${add.length === 2 ? 'set' : 'sets'} and ` : ''}your attempt at ${W(p.to)}`; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(msg, gone); else toast(msg);
  };
  ACT.mxMiss = el => {
    const a = D.active, it = a && a.items[+el.dataset.si], s = it && it.sets[+el.dataset.ri]; if (!s || s.kind !== 'm' || s.done) return; const x = S.exData(it.ex), now = Date.now();
    it.sets = it.sets.filter(y => y !== s && !(y.mx && !y.done)); if (!it.sets.length) it.sets.push({ w: '', r: '', done: false }); x.ormWait = now + 28 * DAY; S.save(true); A.rerender(); toast(`That happens. Your max stays ${W(x.orm)}; GymDay asks again in about 4 weeks`);
  };
  const setDone0 = ACT.setDone; ACT.setDone = function (el) { const a = D.active, cs = A.curSession(), it = cs && cs.items[+el.dataset.si]; if (it && cs === a && told && told.id === it.ex) told = null; return setDone0.apply(this, arguments); };
  /** After a tick or an untick (app.js): true when the max changed, so the whole log is written. */
  function ticked(a, it) { const x = D.ex[it.ex], was = x ? x.orm : null, up = live(a, it.ex); if (up) told = { id: it.ex, k: 'up', was: up.was, a: D.active && D.active.id }; else if (told && told.k === 'up' && told.id === it.ex) told = null; return (x ? x.orm : null) !== was; }

  // =====================================================================================================
  // After the workout, on the exercise's page, and the page of all of them
  // =====================================================================================================
  /** One line in "Workout saved": the maxes worth trying next time. */
  function after(s) {
    const L = (s.items || []).map(it => S.getEx(it.ex)).filter((ex, i, a) => ex && a.indexOf(ex) === i).map(ex => ({ ex, d: due(ex.id) })).filter(x => x.d).slice(0, 2); if (!L.length) return '';
    return `<div class="card mx9-a">${L.map(({ ex, d }) => `<div class="mx9-ar"><span class="mx9-i" aria-hidden="true">${ic('trending-up', 20)}</span><div><b>${esc(ex.name)}: time to try a new max</b><span>${esc(whyDue(d))} Next time, try ${W(d.to)}: tap Try it in the workout.</span></div></div>`).join('')}</div>`;
  }
  /** On an exercise's page, under its two tiles. */
  const onPage = id => { const d = due(id); return d ? `<div class="mx9 go pg"><span class="mx9-i" aria-hidden="true">${ic('trending-up', 20)}</span><div class="mx9-c"><div class="mx9-t"><b>Time to try a new max?</b><span>${esc(whyDue(d))} GymDay suggests ${W(d.to)}: tap Try it the next time you do it in a workout.</span></div></div></div>` : ''; };
  const byTxt = x => `${x.ormBy === 'lift' ? 'Lifted' : 'Typed'}${x.ormDate ? ' ' + A.fmtDate(x.ormDate).replace(/^(Today|Yesterday)$/, m => m.toLowerCase()) : ''}`;
  function rowsOf() {
    const last = {}; for (const s of D.sessions) for (const it of s.items || []) if (!last[it.ex] && !it.skipped && (it.sets || []).some(x => x.done && num(x.w) > 0)) last[it.ex] = s.start;
    const have = Object.keys(D.ex).filter(id => num(D.ex[id].orm) > 0 && S.getEx(id) && S.getEx(id).track === 'weight').sort((a, b) => (last[b] || 0) - (last[a] || 0) || S.getEx(a).name.localeCompare(S.getEx(b).name));
    const none = Object.keys(last).filter(id => !have.includes(id) && able(S.getEx(id)) && last[id] > Date.now() - 180 * DAY).sort((a, b) => last[b] - last[a]);
    return { have, none };
  }
  const SHOW = 12, sw = (bind, on, t, s) => `<div class="row"><div class="grow">${t}<div class="xs dim">${s}</div></div><input type="checkbox" data-bind="${bind}"${on ? ' checked' : ''} aria-label="${t}"></div>`;
  VIEWS.maxes = {
    html(p) {
      const { have, none } = rowsOf(), all = p && p.all, L = all ? have : have.slice(0, SHOW), R = all ? none : none.slice(0, SHOW);
      const line = id => { const ex = S.getEx(id), x = xOf(id), d = due(id), e = estOf(id); return `<button type="button" class="mx9-r" data-act="editMax" data-k="orm" data-id="${esc(id)}"><span class="grow"><b>${esc(ex.name)}</b><span>${byTxt(x)}${d ? '' : e ? ` · your sets point to ${W(e)}` : ''}</span>${d ? `<span class="go">Time to try ${W(d.to)}</span>` : ''}</span><em>${W(x.orm)}</em><i class="chev" aria-hidden="true">›</i></button>`; };
      return `<div class="top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>One-rep maxes</h1><div class="sub">The most you can lift once</div></div></div>
        <div class="card set-card mx9-sw">${sw('optOrmAsk', askOn(), 'Ask me the first time', 'When I do an exercise that has none yet')}${tooYoung() ? '' : sw('optOrmTry', tryOn(), 'Tell me when to try again', 'When my weight for reps has gone up')}</div>
        ${have.length ? `<div class="card mx9-list"><h3>Yours</h3>${L.map(line).join('')}</div>` : ''}
        ${none.length ? `<div class="card mx9-list"><h3>${have.length ? 'Not added yet' : 'Add yours'}</h3>${R.map(id => { const ex = S.getEx(id), e = estOf(id); return `<button type="button" class="mx9-r" data-act="editMax" data-k="orm" data-id="${esc(id)}"><span class="grow"><b>${esc(ex.name)}</b><span>${e ? `Your sets point to about ${W(e)}` : 'No estimate yet'}</span></span><em class="add">Add</em></button>`; }).join('')}</div>` : ''}
        ${!all && (have.length > SHOW || none.length > SHOW) ? '<button type="button" class="btn block mt12" data-act="mxAll">Show all</button>' : ''}
        ${!have.length && !none.length ? `<div class="empty"><h2>Nothing here yet</h2><p>Log an exercise with weights and it shows here, ready for its one-rep max.</p></div>` : `<p class="xs dim mx9-n">A max goes up by itself when you tick a heavier set.</p>${window.srcLine ? `<div class="src-page">${window.srcLine('orm', 'mx')}</div>` : ''}`}`;
    }
  };
  ACT.mxAll = () => { const y = window.scrollY; A.top().params = { all: 1 }; A.rerender(); window.scrollTo(0, y); };
  ACT.mxOpen = () => { if (A.top().name !== 'maxes') A.go('maxes', {}); };
  document.addEventListener('change', e => { const t = e.target, b = t && t.dataset && t.dataset.bind; if (b !== 'optOrmAsk' && b !== 'optOrmTry') return; st()[b === 'optOrmAsk' ? 'ormAsk' : 'ormTry'] = !!t.checked; S.save(true); });
  /** The row in Settings → Workouts. */
  const row = () => { const n = Object.keys(D.ex).filter(id => num(D.ex[id].orm) > 0 && S.getEx(id)).length, K = window.SetKit; return `<div class="row set-nav mx9-set" data-act="mxOpen" role="button" tabindex="0">${K ? K.tile('weight') : ''}<div class="grow">One-rep maxes<div class="xs dim">See, change or add them</div></div>${K && K.val ? K.val(n ? `${n} saved` : '') : ''}<span class="chev">›</span></div>`; };

  window.Max179 = { able, card, under, ticked, live, follow, back, finished, logged, typed, due, steps, startOf, after, onPage, row, around, estOf, byTxt, said: () => told };
})();
