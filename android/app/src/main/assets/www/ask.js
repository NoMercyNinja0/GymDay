/* GymDay 1.51 · Ask (ask.js).
   A question about training, food or your own log, answered by the AI service set up for your account. It is reached from
   the "Ask a question" bar under the greeting on Today and from a small round button on the other screens (not during a
   workout, where a stray tap costs a set). The sheet is a short chat: your question, a short answer (one or two sentences,
   up to three points, one next step), a card for each exercise it names that GymDay has (Add to a day / Start workout) and
   up to three follow-up questions to tap. Nothing is kept: the chat is cleared when the sheet closes.
   What is sent: the question, the earlier turns of this chat, and a summary GymDay writes on the phone from the log (the plan,
   the last workouts and best sets, sets a muscle this week, today's and the week's food totals, sleep, soreness, body weight).
   No name, no e-mail, no photos; an age is never sent, only whether the under-18 rules apply (they do when no age is known).
   It is asked for once ("Before you ask"). 30 questions a day per person, counted by the server. Each answer has "Report this
   AI answer". Switch: Settings → More features → Ask. The server's kind is "ask" (gd-meal-photo). */
(function () {
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const { $, esc, ACT, VIEWS } = A, D = S.data, M = S.meta, toast = m => window.toast(m), DAY = 86400000;
  const st = () => D.settings;
  const ON = () => window.__calm !== false && window.__ask !== false && st().ask !== false;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US'), r1 = v => Math.round(v * 10) / 10;
  const fold = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const dm = t => { const d = new Date(t); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`; };
  const unit = () => (st().unit === 'lb' ? 'lb' : 'kg');

  // ---------------- the summary of the log that goes with a question ----------------
  const workSets = it => (it.sets || []).filter(S.work);
  const setText = (x, ex) => (x.w && A.isHold && A.isHold(ex) ? A.holdText(x.w) : ex && ex.track === 'time' ? `${x.w || x.r || '?'} min` : `${x.w !== '' && x.w != null ? x.w : 'bodyweight'}${x.r !== '' && x.r != null ? '×' + x.r : ''}`);
  const topSet = (it) => workSets(it).slice().sort((a, b) => (parseFloat(b.w) || 0) - (parseFloat(a.w) || 0) || (parseFloat(b.r) || 0) - (parseFloat(a.r) || 0))[0] || null;
  // the lifts a question names ("How is my bench press going?"): at least two words of an exercise's name, or its one telling word (squat, deadlift)
  const GEN = new Set('press curl row raise fly extension pull push up down leg back front side single one arm seated standing incline decline flat wide close grip high low bar barbell dumbbell cable machine smith rope bench my the how going'.split(' '));
  function askedLifts(q, by) {
    const qt = new Set(toks(q)); if (!qt.size) return [];
    return [...by.keys()].map(id => { const ex = S.getEx(id); if (!ex) return null; const hit = [...new Set(toks(ex.name))].filter(w => qt.has(w)); return hit.length >= 2 || (hit.length === 1 && !GEN.has(hit[0])) ? { id, n: hit.length, len: by.get(id).length } : null; })
      .filter(Boolean).sort((a, b) => b.n - a.n || b.len - a.len).slice(0, 4).map(x => x.id);
  }
  function summary(now, q) {
    now = now || Date.now();
    const L = [], C = window.Calories, F = window.Food, P = window.Progress, I = window.Insights, T = window.Today, add = s => { if (s) L.push(s); };
    const d = new Date(now); add(`Now: ${dm(now)} ${d.getFullYear()}, ${A.clockOf(d.getHours(), d.getMinutes(), 12)}. Weights are in ${unit()}.`);
    const age = C && C.ageNow ? C.ageNow() : 0;
    add(age >= 18 ? 'The person is an adult.' : age > 0 ? 'The person is under 18.' : 'Age not given: follow the under-18 rules to be safe.');
    try { const v1651 = window.__v1651 !== false && C && C.weightU, w = v1651 ? C.weightU(now) : C && C.weightKg ? C.weightKg(now) : 0; if (w > 0) add(`Body weight: ${r1(w)} ${v1651 ? unit() : 'kg'}.`); } catch (e) { /* not known */ }          // 1.65.1: in the person's unit, as the line above says
    const ses = (D.sessions || []).filter(s => s.start && s.start <= now).sort((a, b) => b.start - a.start);
    // the week
    try { const ws = A.weekStartOf(now), g = st().weekGoal == null ? 3 : +st().weekGoal || 0, n = A.doneIn(ws, Infinity); add(`This week: ${n} workout${n === 1 ? '' : 's'} done${g ? ` of a goal of ${g}` : ''}.`); } catch (e) { /* no week */ }
    // the plan
    const days = (D.days || []).slice(0, 8);
    if (days.length) { add('PLAN (their days):'); days.forEach((dy, i) => add(`${i + 1}. ${dy.name}: ${(dy.items || []).slice(0, 10).map(it => (S.getEx(it.ex) || {}).name).filter(Boolean).join(', ') || 'no exercises yet'}`)); }
    try { const nd = T && T.nextDay ? T.nextDay() : null; if (nd) add(`Next workout: ${nd.name}.`); } catch (e) { /* none */ }
    const eq = [...new Set(days.flatMap(dy => (dy.items || []).map(it => (S.getEx(it.ex) || {}).equip)).filter(Boolean))]; if (eq.length) add(`Equipment they use: ${eq.slice(0, 8).join(', ')}.`);
    // the last workouts
    if (ses.length) {
      add('LAST WORKOUTS (newest first):');
      for (const s of ses.slice(0, 6)) {
        const mins = s.end > s.start ? Math.round((s.end - s.start - (s.paused || 0)) / 60000) : 0;
        const its = (s.items || []).filter(it => !it.skipped && workSets(it).length).slice(0, 9).map(it => { const ex = S.getEx(it.ex), ws = workSets(it), t = topSet(it); return ex ? (window.Cardio178 && window.Cardio178.isCd(it) ? `${ex.name} ${window.Cardio178.sum(ws, ex).replace(/\u00a0/g, ' ')}` : `${ex.name} ${ws.length} set${ws.length === 1 ? '' : 's'}, top ${setText(t, ex)}`) : ''; }).filter(Boolean);
        add(`- ${dm(s.start)}${s === D.active ? ' (in progress)' : ''} · ${s.dayName || 'Workout'}${mins ? ` · ${mins} min` : ''}: ${its.join('; ') || 'nothing ticked'}`);
      }
      // the lifts over time: the most trained, first and latest top set and the best
      const by = new Map();
      for (const s of ses.slice(0, 60)) for (const it of s.items || []) { if (it.skipped) continue; const t = topSet(it); if (!t || !(parseFloat(t.w) > 0)) continue; const l = by.get(it.ex) || []; l.push({ t: s.start, w: parseFloat(t.w), r: parseFloat(t.r) || 0 }); by.set(it.ex, l); }
      const asked = q ? askedLifts(q, by) : [];
      const lifts = asked.map(id => [id, by.get(id)]).concat([...by.entries()].filter(([id, l]) => l.length >= 2 && !asked.includes(id)).sort((a, b) => b[1].length - a[1].length).slice(0, 10 - asked.length));          // the ones the question names come first, even with one workout
      if (lifts.length) { add('LIFTS OVER TIME (top set: earliest shown, latest, best):'); for (const [id, l] of lifts) { const ex = S.getEx(id); if (!ex) continue; const first = l[l.length - 1], last = l[0], best = l.slice().sort((a, b) => b.w - a.w || b.r - a.r)[0]; add(`- ${ex.name}: ${first.w}×${first.r || '?'} (${dm(first.t)}) → ${last.w}×${last.r || '?'} (${dm(last.t)}); best ${best.w}×${best.r || '?'}; ${l.length} workouts`); } }
      // sets a muscle, this week and the one before
      try {
        const F0 = window.BodyFig, ws = A.weekStartOf(now), a = I.areaSets(ses.filter(s => s.start >= ws)), b = I.areaSets(ses.filter(s => s.start >= ws - 7 * DAY && s.start < ws));
        const g = o => { const out = {}; for (const id of Object.keys(o)) { const k = F0.group(id); out[k] = Math.max(out[k] || 0, o[id]); } return out; }, ga = g(a), gb = g(b);
        const ks = F0.GROUPS.filter(k => (ga[k] || 0) >= 1 || (gb[k] || 0) >= 1); if (ks.length) add('SETS A MUSCLE (this week / last week): ' + ks.map(k => `${k} ${Math.round(ga[k] || 0)}/${Math.round(gb[k] || 0)}`).join(', ') + '.');
      } catch (e) { /* no figure */ }
    } else add('No workouts logged yet.');
    // food
    try {
      if (C && C.on && C.on() && C.dayOf) {
        const t0 = C.foodToday ? C.foodToday() : new Date(now).setHours(0, 0, 0, 0), dd = C.dayOf(t0), tg = F && F.targets ? F.targets(t0) : null;
        add(`FOOD TODAY so far: ${n0(dd.eaten)} kcal, ${n0(dd.protein)} g protein${tg && tg.kcal > 0 ? ` (their targets: ${n0(tg.kcal)} kcal${tg.p > 0 ? ', ' + n0(tg.p) + ' g protein' : ''})` : ''}.`);
        if (dd.food.length) add('Eaten today: ' + dd.food.filter(e => e.src !== 'left').slice(0, 14).map(e => `${String(e.name).slice(0, 40)} (${n0(e.kcal)} kcal${e.p ? ', ' + n0(e.p) + ' g protein' : ''})`).join('; ') + '.');
        let k = 0, p = 0, n = 0, t = t0; for (let i = 0; i < 7; i++) { t = C.prevDay ? C.prevDay(t) : t - DAY; const x = C.dayOf(t); if (x.food.length) { k += x.eaten; p += x.protein; n++; } }
        if (n) add(`Food, the 7 days before today: ${n} day${n === 1 ? '' : 's'} logged, average ${n0(k / n)} kcal and ${n0(p / n)} g protein a day.`);
      }
    } catch (e) { /* no food */ }
    // sleep, readiness, soreness
    try { const sl = P && P.sleepOf ? P.sleepOf(now) : null; if (sl && sl.min > 0) add(`Sleep last night: ${Math.floor(sl.min / 60)} h ${Math.round(sl.min % 60)} min.`); } catch (e) { /* none */ }
    try { const r = window.Ready && window.Ready.readiness ? window.Ready.readiness(now) : null; if (r) add(`Readiness today: ${Math.round(r.score)} of 100 (${r.advice}).`); } catch (e) { /* none */ }
    try { const So = window.Sore, lv = So ? So.levelsOn(now) : null, gs = lv ? Object.keys(lv.groups).filter(g => lv.groups[g] > 0) : []; if (gs.length) add('Sore today: ' + gs.map(g => `${g} ${So.LV[lv.groups[g]].toLowerCase()}${lv.you[g] ? '' : ' (GymDay\'s guess)'}`).join(', ') + '.'); } catch (e) { /* none */ }
    return L.join('\n').slice(0, 6800);
  }

  // ---------------- an exercise the answer names, found in GymDay ----------------
  const ALT = { db: 'dumbbell', bb: 'barbell', ohp: 'overhead press', rdl: 'romanian deadlift', pullup: 'pull up', pushup: 'push up', chinup: 'chin up', situp: 'sit up', dumbbells: 'dumbbell', presses: 'press', curls: 'curl', rows: 'row', raises: 'raise', squats: 'squat', lunges: 'lunge', dips: 'dip', flyes: 'fly', flys: 'fly', flies: 'fly', extensions: 'extension', pulldowns: 'pulldown', pushups: 'push up', pullups: 'pull up' };
  const one = w => (w.length > 4 && /(ches|shes|sses|xes)$/.test(w) ? w.slice(0, -2) : w.length > 2 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);          // curls -> curl, ups -> up; press stays
  const toks = s => fold(s).split(' ').flatMap(w => (ALT[w] || w).split(' ')).map(one).filter(w => w && !/^(the|a|an|with|on|of|and)$/.test(w));
  function matchEx(name) {
    const want = toks(name); if (!want.length) return null;
    const mine = new Set((D.days || []).flatMap(dy => (dy.items || []).map(it => it.ex))), ws = new Set(want); let best = null, bs = 0;
    for (const ex of S.allExercises()) {
      const have = toks(ex.name), hs = new Set(have); let both = 0; for (const w of ws) if (hs.has(w)) both++;
      if (!both) continue;
      // every word asked for is in the name (the shortest such name, one in their plan first), or most words are shared
      const jac = both / (ws.size + hs.size - both), all = both === ws.size;
      const sc = (all ? 1 : 0) + jac + (fold(ex.name) === fold(name) ? 1 : 0) + (mine.has(ex.id) ? 0.3 : 0);
      if ((all || jac >= 0.6) && sc > bs) { bs = sc; best = ex; }
    }
    return best;
  }

  // ---------------- the chat ----------------
  let chat = null;          // { turns: [{ q, a, err, cards: [{ id, add }] }], busy, pend }
  const today = () => new Date().toISOString().slice(0, 10);
  const freeDay = () => !!(M.askLeft && M.askLeft.d === today() && M.askLeft.free);          // 1.63: an account with no daily limit (the server says so)
  const left = () => (freeDay() ? 30 : M.askLeft && M.askLeft.d === today() && M.askLeft.n != null ? M.askLeft.n : 30);
  const online = () => navigator.onLine !== false;
  const signed = () => !!window.__askAi || !!(window.Cloud && window.Cloud.configured && window.Cloud.signedIn && window.Cloud.signedIn());
  const agreed = () => !!st().askOk || (!!window.__askAi && window.__askFirst !== true);          // (tests: __askFirst shows "Before you ask")
  const call = body => (window.__askAi ? Promise.resolve().then(() => window.__askAi(body)) : window.Cloud.ask(body));
  // 1.63 (spec 10): Ask looks through the whole log. The person allows it once (askLook, through Store.setPerm; 0 = not now). Without
  // it the app never sends `can`. Tests that stand the AI in (__askAi) have it allowed unless they say __askLookFirst.
  const V163 = () => window.__v163 !== false;
  const lookAllowed = () => !!st().askLook || (!!window.__askAi && st().askLook == null && window.__askLookFirst !== true);
  const canLook = () => V163() && !!window.AskLook && lookAllowed();
  const lookAsk = () => V163() && !!window.AskLook && agreed() && st().askLook == null && !lookAllowed();          // asked once, at the first question after the update, of people who had already allowed Ask
  const ICON = `<svg class="ask-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.1 7.5L3 21l1.9-5.6A8.4 8.4 0 1 1 21 11.5z"/><path d="M9 9.5v4M12 8v7M15 9.5v4"/></svg>`;
  const starters = () => {
    const by = {}; for (const s of (D.sessions || []).slice(-30)) for (const it of s.items || []) by[it.ex] = (by[it.ex] || 0) + 1;
    const top = Object.keys(by).sort((a, b) => by[b] - by[a]).map(id => S.getEx(id)).find(Boolean);
    return [['dumbbell', 'What can I do for upper chest?'], ['trend', top ? `How is my ${top.name.toLowerCase()} going?` : 'How many sets should I do a week?'], ['food', 'What should I eat after training?'], ['calendar', "What's planned for my next workout?"]];
  };
  const N6 = window.N166 && window.N166.on() ? window.N166 : null;          // 1.66: the new look
  ACT.askEx = el => { A.closeSheet(); A.go('exercise', { id: el.dataset.id }); };
  function cardHtml(c, ti, ci) {
    const ex = S.getEx(c.id); if (!ex) return '';
    const inDays = (D.days || []).filter(d => (d.items || []).some(i => i.ex === ex.id)).map(d => d.name);
    const head = N6 ? `<button type="button" class="nq-ex" data-act="askEx" data-id="${esc(ex.id)}">${A.thumb(ex, 'ask-th')}<span class="n-rowt"><span class="n-rown">${esc(ex.name)}</span><span class="n-rows">${esc(c.why || [ex.group, ex.equip].filter(Boolean).join(' · '))}</span></span>${N6.ic('chevR', 20, 2, 'n-chev')}</button>`          // 1.66: a tap opens the exercise, with its progress
      : `<div class="row" style="gap:12px;align-items:center">${A.thumb(ex, 'ask-th')}<div class="grow" style="min-width:0"><div class="ask-cn">${esc(ex.name)}</div><div class="xs muted">${esc(c.why || ex.group || '')}</div></div></div>`;
    return `<div class="ask-card" data-ex="${esc(ex.id)}">${head}
      ${c.add ? `<div class="ask-days" role="group" aria-label="Add ${esc(ex.name)} to which day?">${(D.days || []).map(d => { const has = (d.items || []).some(i => i.ex === ex.id); return `<button class="chip${has ? ' on' : ''}" data-act="askAddTo" data-t="${ti}" data-c="${ci}" data-day="${esc(d.id)}" ${has ? 'disabled' : ''}>${esc(d.name)}${has ? ' ✓' : ''}</button>`; }).join('') || '<span class="xs muted">Make a day first, on Today.</span>'}</div>`
        : `<div class="row ask-cb"><button class="btn grow" data-act="askAdd" data-t="${ti}" data-c="${ci}">${inDays.length ? 'In ' + esc(inDays[0]) + ' ✓' : N6 ? N6.ic('plus', 20, 2.2) + '<span>Add to a day</span>' : 'Add to a day'}</button><button class="btn primary grow" data-act="askStart" data-id="${esc(ex.id)}">${D.active ? 'Add to this workout' : 'Start workout'}</button></div>`}</div>`;
  }
  function turnHtml(t, i, last) {
    let h = `<div class="ask-q"><span>${esc(t.q)}</span></div>`;
    if (t.err) return h + `<div class="ask-err" role="status"><div class="ask-et">${esc(t.err.t)}</div><div class="small muted">${esc(t.err.m)}</div>${t.err.retry ? `<button class="btn sm mt8" data-act="askRetry">Try again</button>` : ''}${t.err.go ? `<button class="btn sm mt8" data-act="setGo" data-p="account">Open Account</button>` : ''}</div>`;
    if (!t.a) return h + `<div class="ask-think" role="status"><span class="${N6 ? 'orb166' : 'ask-dots'}" aria-hidden="true"><i></i><i></i><i></i></span><div><div class="ask-et">${t.look ? 'Looking through your whole log' : 'Thinking'}</div><div class="small muted">${t.look ? 'Working out the numbers on this phone.' : 'Looking through your GymDay data.'}</div></div></div>`;
    const a = t.a;
    h += `<div class="ask-a"><p class="ask-t">${esc(a.answer)}</p>${a.points.length ? `<ul class="ask-pts">${a.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}${a.next ? `<p class="ask-next"><b>Next:</b> ${esc(a.next)}</p>` : ''}${t.looked && t.looked.length ? `<div class="ask-looked">${t.looked.map(l => `<div class="xs dim">Looked up: ${esc(l)}</div>`).join('')}</div>` : ''}
      ${t.cards.map((c, ci) => cardHtml(c, i, ci)).join('')}
      ${last && a.chips.length ? `<div class="ask-chips" role="group" aria-label="Follow-up questions">${a.chips.map((c, i) => `<button class="chip" data-act="askQ" data-q="${esc(c)}">${esc(c)}${i === 0 && a.chips.length > 1 && !t.own && window.__do179 !== false ? '<i class="rec9">Recommended</i>' : ''}</button>`).join('')}</div>` : ''}
      ${t.own ? own(a, i) + '</div>' : `${window.Src170 && window.Src170.on() ? `<p class="ask-src">General information, not medical advice. <button type="button" class="n-link" data-act="srcAll">Health sources</button></p>` : ''}${window.Safety && window.Safety.aiLink ? window.Safety.aiLink('Ask', t.q + ' → ' + a.answer) : ''}</div>`}`;
    return h;
  }
  // 1.78: under an answer worked out on the phone. One with a daily target in it also says what the target rests on, as every other such number does
  function own(a, i) {
    const ai = signed() ? `<button type="button" class="n-link" data-act="askAi" data-t="${i}">Ask the AI instead</button>` : '', from = 'From your log, worked out on your phone.';
    return a.src && window.Src170 && window.Src170.on() ? `<p class="ask-src">${from}</p><div class="ask-src ask-src2">${ai}<button type="button" class="n-link" data-act="srcOpen" data-k="${esc(a.src)}">Health sources</button></div>` : `<p class="ask-src">${from}${ai ? ' ' + ai : ''}</p>`;
  }
  // 1.65: Do it for me (agent.js) is the switch's other side: its own empty screen, its first-time question and what it did
  const DO = () => window.__v165 !== false && !!window.Agent && window.Agent.ON();
  const isDo = () => !!chat && chat.mode === 'do' && DO();
  const okSigned = () => (isDo() ? window.Agent.signed() : signed());
  const OWN = () => !isDo() && !!window.AskLog178;          // 1.78 (98): questions about the person's own log are answered on the phone (asklog178.js)
  function bodyHtml() {
    if (isDo()) return window.Agent.bodyHtml(chat.doPend != null);
    if (!signed() && OWN()) return chat.turns.length ? chat.turns.map((t, i) => turnHtml(t, i, i === chat.turns.length - 1)).join('')          // 1.78 (98): the person's own log answers without an account
      : `<div class="ask-empty do2 ask1"><div class="do-hero"><div class="ask-big">${ICON}</div><h3>Ask about your own log</h3><p class="small muted">Your workouts, records and food are answered on your phone. For other questions, sign in on Settings → Account.</p></div><button class="ask-s do-ex" data-act="askQ" data-q="When did I last work out?"><span class="do-ex-k">Try</span><span class="grow">“When did I last work out?”</span><span class="ask-go" aria-hidden="true">↗</span></button></div>`;
    if (!signed()) return `<div class="ask-empty"><div class="ask-big">${ICON}</div><h3>Sign in to ask</h3><p class="small muted">Ask uses the AI service of your GymDay account. Sign in on Settings → Account, then ask here.</p><button class="btn primary mt12" data-act="setGo" data-p="account">Open Account</button></div>`;
    if (chat.pend != null && chat.lookAsk && agreed()) return `<div class="ask-agree" id="askAgree"><h3>One more thing GymDay sends</h3><p class="small mt8">For some questions, like “how many leg days did I do in November?”, GymDay works the answer out on your phone from your whole log and sends the <b>result</b> to GymDay's server, which asks <b>Claude, an AI made by Anthropic</b>.</p>
      <ul class="small mt8 ai-ask-l"><li>What goes is the result of a lookup: counts, totals, averages, dates, the names of your exercises, days and foods, and up to 20 entries from your log (for example the sets of one exercise, or your weigh-ins, sleep or steps, some of which may come from Health Connect or Apple Health). Never your whole log. No name, e-mail or photos.</li><li>It is used only to answer you. GymDay's server doesn't keep it, and the chat is cleared when you close it.</li></ul>
      <p class="xs dim mt8">You can change this any time in Settings → More features. <span class="accent" role="button" tabindex="0" data-act="privacyOpen">Privacy policy</span></p>
      <div class="row mt16"><button class="btn grow" data-act="askLookNo">Not now</button><button class="btn primary grow" data-act="askLookYes"${A.tok}>Allow</button></div></div>`;
    // 1.70: the same, in fewer words, so what goes and both answers are on the screen together
    if (chat.pend != null && !agreed() && window.__src170 !== false) return `<div class="ask-agree" id="askAgree"><h3>Before you ask</h3><p class="small mt8">GymDay sends your question and a short summary of your log to its server, which asks <b>Claude, an AI made by Anthropic</b>.</p>
      <ul class="small mt8 ai-ask-l"><li>In the summary: your plan, last workouts and best sets, what you ate today and your food totals, last night’s sleep, readiness, soreness, body weight, and whether you are 18 or over. Some of it may come from Health Connect or Apple Health. No name, email or photos.</li>${V163() && window.AskLook ? '<li>Some questions also send a lookup in your log: totals, dates, names and up to 20 entries, never the whole log.</li>' : ''}<li>It is used only to answer you. GymDay’s server doesn’t keep it.</li><li>General fitness information, not medical advice.</li></ul>
      <p class="xs dim mt8">Ask can be switched off in Settings → More features. <span class="accent" role="button" tabindex="0" data-act="privacyOpen">Privacy policy</span></p>
      <div class="row mt16"><button class="btn grow" data-act="askNo">Not now</button><button class="btn primary grow" data-act="askYes"${A.tok}>Allow</button></div></div>`;
    if (chat.pend != null && !agreed()) return `<div class="ask-agree" id="askAgree"><h3>Before you ask</h3><p class="small mt8">To answer, GymDay sends your question and a short summary of your log to GymDay's server, which asks <b>Claude, an AI made by Anthropic</b>.</p>
      <ul class="small mt8 ai-ask-l"><li>The summary has your plan, your last workouts and best sets, what you ate today and your food totals, last night’s sleep, your readiness, soreness and body weight, and whether you are 18 or over. Some of it may come from Health Connect or Apple Health. No name, e-mail or photos.</li>${V163() && window.AskLook ? '<li>For some questions GymDay also sends the result of a lookup in your log: counts, totals, averages, dates, names and up to 20 entries (never your whole log).</li>' : ''}<li>It is used only to answer you. GymDay's server doesn't keep it, and the chat is cleared when you close it.</li><li>Answers are general fitness information, not medical advice.</li></ul>
      <p class="xs dim mt8">You can switch Ask off in Settings → More features. <span class="accent" role="button" tabindex="0" data-act="privacyOpen">Privacy policy</span></p>
      <div class="row mt16"><button class="btn grow" data-act="askNo">Not now</button><button class="btn primary grow" data-act="askYes"${A.tok}>Allow</button></div></div>`;
    if (!chat.turns.length && window.__v1651 !== false) { const st = starters(), one = st[1][1].startsWith('How is my') ? st[1] : st[0]; return `<div class="ask-empty do2 ask1"><div class="do-hero"><div class="ask-big">${ICON}</div><h3>What would you like to know?</h3><p class="small muted">About training, food or your own log.</p></div><button class="ask-s do-ex" data-act="askQ" data-q="${esc(one[1])}"><span class="do-ex-k">Try</span><span class="grow">“${esc(one[1])}”</span><span class="ask-go" aria-hidden="true">↗</span></button></div>`; }
    if (!chat.turns.length) return `<div class="ask-empty"><div class="ask-big">${ICON}</div><h3>What would you like to know?</h3>${starters().map(([ic, q]) => `<button class="ask-s" data-act="askQ" data-q="${esc(q)}">${window.SetKit ? window.SetKit.ic(ic, 20) : ''}<span class="grow">${esc(q)}</span><span class="ask-go" aria-hidden="true">↗</span></button>`).join('')}</div>`;
    return chat.turns.map((t, i) => turnHtml(t, i, i === chat.turns.length - 1)).join('');
  }
  const noteText = () => {
    if (!okSigned() && OWN()) return 'Your own log: no account needed';
    const n = left(), lim = freeDay() ? 'no daily limit on your account' : n <= 0 ? 'no questions left today' : n + (n === 1 ? ' question' : ' questions') + ' left today';
    if (isDo() && window.__v1651 !== false) return lim.charAt(0).toUpperCase() + lim.slice(1);          // 1.65.1: the page above already says it asks before every change
    return `${isDo() ? 'Asks you before every change' : 'Cleared when you close'} · ${lim}`;
  };
  const swHtml = () => `<div class="ask-sw grow" role="tablist" aria-label="Ask or Do it for me">${[['ask', 'Ask'], ['do', 'Do it for me']].map(([m, t]) => `<button class="ask-swb${chat.mode === m ? ' on' : ''}" role="tab" aria-selected="${chat.mode === m}" data-act="askMode" data-m="${m}">${t}</button>`).join('')}</div>`;
  const boxText = () => (isDo() ? 'Tell GymDay what to do' : 'Ask a question');
  function modeUi() {
    const h = document.querySelector('#askSheet .ask-h'); if (!h || !chat) return;
    const sw = h.querySelector('.ask-sw'); if (sw) sw.outerHTML = swHtml();
    const i = $('#askIn'); if (i) { i.placeholder = boxText(); i.setAttribute('aria-label', boxText()); }
    const s = $('#askSend'); if (s) s.setAttribute('aria-label', isDo() ? 'Send what to do' : 'Send the question');
    const sh = $('#askSheet'); if (sh) sh.classList.toggle('ask-do', isDo());
  }
  function paint(end) {
    const b = $('#askBody'); if (!b || !chat) return; b.innerHTML = bodyHtml(); const n = $('#askNote'); if (n) n.textContent = noteText(); modeUi();
    const ft = document.querySelector('#askSheet .ask-foot'); if (ft && window.__v155 !== false) ft.hidden = (!okSigned() && !OWN()) || (window.__src170 !== false && !!b.querySelector('.ask-agree'));          // 1.55: nothing to type into until signed in
    const s = $('#askSend'); if (s) s.disabled = !!chat.busy;
    if (end) { const p = document.querySelector('#sheet .panel'); if (p) p.scrollTop = p.scrollHeight; }
  }
  function open(q, mode) {
    if (!ON()) return;
    chat = { turns: [], busy: false, pend: null, mode: (mode || st().askMode) === 'do' && DO() ? 'do' : 'ask', doPend: null };
    const V = window.Voice;
    const head = N6 ? `<div class="ask-h nq-h"><button type="button" class="n-ib" data-act="askClose" aria-label="Close">${N6.ic('close', 22)}</button><h2>Ask GymDay</h2><span></span>${DO() ? swHtml() : ''}</div>`
      : `<div class="row ask-h"><span class="ask-logo">${ICON}</span>${DO() ? swHtml() : '<h2 class="grow" style="margin:0">Ask</h2>'}<button class="ib" data-act="askClose" aria-label="Close">✕</button></div>`;
    A.openSheet(`<div class="ask" id="askSheet">${head}
      <div class="ask-body" id="askBody" aria-live="polite">${bodyHtml()}</div>
      <div class="ask-foot"${!okSigned() && !OWN() && window.__v155 !== false ? ' hidden' : ''}><p class="xs muted ask-note" id="askNote">${noteText()}</p>
        <div class="ask-box"><textarea class="input grow" id="askIn" rows="1" maxlength="${window.__speak179 === false ? 400 : 4000}" placeholder="${boxText()}" aria-label="${boxText()}" enterkeyhint="send" data-voice="ask"></textarea>${V && V.can() ? V.micFor('askIn') : ''}<button class="ask-send" id="askSend" data-act="askSend" aria-label="${isDo() ? 'Send what to do' : 'Send the question'}">${N6 ? N6.ic('send', 22, 2.2) : '➤'}</button></div></div></div>`,
      s => { s.querySelector('.panel').classList.add('kc-tall', 'ask-panel'); s.querySelector('#askSheet').classList.toggle('ask-do', isDo()); const i = s.querySelector('#askIn'); i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACT.askSend(); } }); },
      () => { chat = null; });
    if (q) send(q);
  }
  const errOf = e => {
    if (!online()) return { t: 'No internet', m: 'Reconnect and try again.', retry: true };
    if (e && e.offline) return { t: 'No internet', m: 'Reconnect and try again.', retry: true };
    let reason = ''; try { reason = (JSON.parse((e && e.raw) || '{}') || {}).reason || ''; } catch (x) { reason = ''; }
    const st0 = e && e.status;
    if (st0 === 429 || reason === 'limit') { M.askLeft = { d: today(), n: 0 }; S.saveMeta(); return { t: 'Back tomorrow', m: 'All 30 questions used today.' }; }
    if (st0 === 401 || reason === 'signed_out') return { t: 'Sign in again', m: 'Your sign-in ran out. Open Settings → Account.', go: true };
    if (e && e.aiNo) return { t: 'AI is switched off', m: 'Turn on AI reads in Settings → Food to ask.' };
    return { t: "Couldn't answer just now", m: String((e && e.message) || 'Try again in a moment.').slice(0, 160), retry: true };
  };
  function send(q, ai) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, isDo() ? 4000 : 2000);          // 1.79: as long as someone spoke
    if (!chat || chat.busy || q.length < 2) return;
    // 1.78 (98): the phone knows it: answered at once, nothing is sent and no question is used up. ai: "Ask the AI instead"
    const own = OWN() && !ai ? window.AskLog178.answer(q) : null;
    if (own) { chat.pend = null; chat.turns.push({ q, a: own, err: null, cards: [], own: 1 }); paint(true); if (window.Anim166) window.Anim166.answer(); return; }
    if (!okSigned() && OWN()) { chat.turns.push({ q, a: null, err: { t: 'Sign in for this one', m: 'Questions about your own workouts, records and food are answered on your phone. Others use the AI of your GymDay account.', go: true }, cards: [] }); paint(true); return; }
    if (!okSigned()) { paint(); return; }
    if (isDo()) {
      if (!window.Agent.agreed()) { chat.doPend = q; paint(); return; }
      if (left() <= 0) { toast('All 30 questions are used today. Back tomorrow.'); return; }
      const voice = Date.now() - (window.__askVoiceAt || 0) < 4000;
      chat.doPend = null; window.Agent.start(q, { voice }); return;
    }
    if (!agreed()) { chat.pend = q; chat.lookAsk = false; paint(); return; }
    if (lookAsk()) { chat.pend = q; chat.lookAsk = true; paint(); return; }          // 1.63: "One more thing GymDay sends"
    if (left() <= 0) { chat.turns.push({ q, a: null, err: { t: 'Back tomorrow', m: 'All 30 questions used today.' }, cards: [] }); paint(true); return; }
    const hist = chat.turns.filter(t => t.a && (!t.own || canLook())).flatMap(t => [{ r: 'u', t: t.q }, { r: 'a', t: [t.a.answer].concat(t.a.points, t.a.next ? [t.a.next] : []).join(' ').slice(0, 400) }]).slice(-6);
    const turn = { q, a: null, err: null, cards: [] }; chat.turns.push(turn); chat.busy = true; chat.pend = null; paint(true);
    const mine = chat; let ctx = ''; try { ctx = summary(Date.now(), q); } catch (e) { ctx = ''; }
    // 1.63 (spec 10): with the person's OK the first call says `can`; the server may answer { look: [...] } instead of an answer. The phone
    // works the lookups out over the whole log and sends the result (step 2); the answer to that is shown. The question is counted once.
    const can = canLook(), body = { q, ctx, hist }; if (can) body.can = 1;
    let counted = false;
    const count = r => {
      if (r && r.left != null) M.askLeft = { d: today(), n: Math.max(0, +r.left || 0) }; else if (!counted && !freeDay()) M.askLeft = { d: today(), n: Math.max(0, left() - 1) };
      if (V163() && r && r.free === true && M.askLeft) M.askLeft.free = 1;          // 1.63: no daily limit: nothing is counted down here either
      counted = true; S.saveMeta();
    };
    call(body).then(r => {
      if (chat !== mine) return null;
      if (can && r && !(r.ask && r.ask.answer) && Array.isArray(r.look) && r.look.length) {
        count(r); turn.look = true; paint(true);
        let res; try { res = window.AskLook.run(r.look.slice(0, 3)); } catch (e) { res = { found: 'LOOKUP 1 could not be run.', done: [] }; }
        return call({ q, ctx, hist, can: 1, step: 2, found: res.found }).then(r2 => { if (chat === mine) turn.looked = res.done.map(d => d.label); return r2; });
      }
      return r;
    }).then(r => {
      if (chat !== mine) return;
      const a = (r && r.ask) || null; if (!a || !a.answer) throw new Error("The assistant didn't answer just now. Try again.");
      turn.a = { answer: String(a.answer), points: (a.points || []).map(String).slice(0, 3), next: String(a.next || ''), chips: (a.chips || []).map(String).slice(0, 3), off: !!a.off };
      const seen = new Set(); turn.cards = (a.exercises || []).map(x => { const ex = matchEx(x && x.name); return ex && !seen.has(ex.id) && seen.add(ex.id) ? { id: ex.id, why: String((x && x.why) || '') } : null; }).filter(Boolean).slice(0, 3);
      count(r);
    }).catch(e => { if (chat !== mine) return; turn.err = errOf(e); }).then(() => { if (chat !== mine) return; chat.busy = false; paint(true); if (turn.a && window.Anim166) window.Anim166.answer(); });
  }
  ACT.askOpen = () => open();
  // 1.65: Ask / Do it for me, remembered for next time
  ACT.askMode = el => { if (!chat) return; const m = el.dataset.m === 'do' && DO() ? 'do' : 'ask'; if (chat.mode === m) return; chat.mode = m; chat.doPend = null; st().askMode = m; S.save(); paint(); const i = $('#askIn'); if (i && !('ontouchstart' in window)) i.focus(); };
  // "Before Do it for me": Allow goes on with what was typed, Not now leaves it in the box
  const doPend = ok => { if (!chat) return; const q = chat.doPend; chat.doPend = null; if (ok && q) send(q); else { paint(); const i = $('#askIn'); if (i && q && !i.value) i.value = q; } };
  ACT.askClose = () => A.closeSheet();
  ACT.askSend = () => {
    const i = $('#askIn'); if (!i) return; const q = i.value; if (q.trim().length < 2) { i.focus(); return; }
    if (!okSigned() && !OWN()) { toast('Sign in first: Settings → Account'); paint(); return; }          // 1.55: what was typed stays
    i.value = ''; if (A.draftDone) A.draftDone(); send(q);          // (1.78: a question that was sent is done: it came back in the box the next time Ask was opened)
  };
  ACT.askQ = el => send(el.dataset.q);
  ACT.askAi = el => { if (!chat || chat.busy) return; const i = +el.dataset.t, t = chat.turns[i]; if (!t || !t.own) return; chat.turns.splice(i, 1); send(t.q, true); };          // 1.78 (98)
  ACT.askRetry = () => { if (!chat || chat.busy) return; const t = chat.turns.pop(); if (t) send(t.q); };
  ACT.askYes = () => { if (!chat) return; S.setPerm('askOk', Date.now()); if (V163() && window.AskLook) S.setPerm('askLook', Date.now()); S.save(); const q = chat.pend; chat.pend = null; if (q) send(q); else paint(); };          // 1.63: "Before you ask" now names the lookups, so Allow covers them
  // 1.63 (spec 10): the lookups' own choice: from "One more thing GymDay sends" in the chat, and from Settings → More features
  const lookChose = on => {
    S.setPerm('askLook', on ? Date.now() : 0); S.save(true);
    if (chat) { const q = chat.pend; chat.pend = null; chat.lookAsk = false; if (q) send(q); else paint(); return; }
    toast(on ? 'Ask can look through your whole log' : 'Ask won’t look through your whole log'); A.rerender();
  };
  ACT.askLookYes = () => lookChose(true);
  ACT.askLookNo = () => lookChose(false);
  ACT.askNo = () => { if (!chat) return; chat.pend = null; paint(); };
  ACT.askAdd = el => { if (!chat) return; const c = (chat.turns[+el.dataset.t] || { cards: [] }).cards[+el.dataset.c]; if (!c) return; c.add = true; paint(); };
  ACT.askAddTo = el => {
    if (!chat) return; const c = (chat.turns[+el.dataset.t] || { cards: [] }).cards[+el.dataset.c], d = S.getDay(el.dataset.day); if (!c || !d) return;
    if (!(d.items || []).some(i => i.ex === c.id)) { d.items.push({ ex: c.id, sets: 3, reps: '' }); S.save(true); }
    c.add = false; paint(); toast('Added to ' + d.name);
  };
  ACT.askStart = el => { const id = el.dataset.id; A.closeSheet(); if (ACT.exStartNow) ACT.exStartNow({ dataset: { id } }); };

  // ---------------- the ways in: the bar on Today, the small button elsewhere ----------------
  const bar = () => (ON() ? `<button class="ask-bar" id="askBar" data-act="askOpen">${ICON}<span class="grow">Ask a question</span><span class="ask-bar-go" aria-hidden="true">›</span></button>` : '');
  if (VIEWS.days) { const h0 = VIEWS.days.html; VIEWS.days.html = function (p) { const h = h0.call(this, p), b = bar(); if (!b) return h; const k = '</h1></div></div>', i = h.indexOf(k); return i < 0 ? b + h : h.slice(0, i + k.length) + b + h.slice(i + k.length); }; }
  function fab() {
    let f = document.getElementById('askFab');
    if (!ON()) { if (f) f.remove(); return; }
    if (!f) { f = document.createElement('button'); f.id = 'askFab'; f.className = 'ask-fab'; f.type = 'button'; f.setAttribute('aria-label', 'Ask a question'); f.dataset.act = 'askOpen'; f.innerHTML = ICON; document.body.appendChild(f); }
    document.body.classList.toggle('v152', window.__v152 !== false);          // 1.52: room under the last card for the button (style.css)
    const top = A.top ? A.top().name : '';
    f.classList.toggle('hidden', /^(session|welcome|tour|lock|signin|code|name|hire|trSetup|postNew|setup|details)$/.test(top) || (top === 'trPlan' && !!A.VIEWS.trPlan.noNav) || !!document.getElementById('askBar') || !!document.querySelector('#nAsk:not(.hidden)') || (!!window.Small179 && window.Small179.canSay() && !!document.querySelector('#view .top-tools [data-act="sayIt"]')));          // 1.62: and not over the sign-in screens
    if (window.__v155 !== false) { clearTimeout(settleT); settleT = setTimeout(settle, 120); }
  }
  let fabT = 0; const later = () => { clearTimeout(fabT); fabT = setTimeout(fab, 60); };
  try { const v = document.getElementById('view'); if (v) new MutationObserver(later).observe(v, { childList: true }); } catch (e) { /* no observer: the first look only */ }
  setTimeout(fab, 300);
  // 1.52: the button gets out of the way of what you are reading: it slides away while you scroll down a page and comes back
  // when you scroll up, stop near the end of the page, or open another page.
  // 1.55: like the +, it never sits on a button, a box, a chip or a row: wherever it would (at the top of a page, at its end,
  // where the scrolling stops), it steps aside. Checked at its own place (not where stepping aside moved it), at 25 points.
  const CTRL = 'button, a, input, select, textarea, label, summary, [data-act], [role="button"], .chip';
  function overControl(f) {
    if (window.__v155 === false || !f) return false;
    const w = f.offsetWidth, h = f.offsetHeight; if (!(w > 0 && h > 0)) return false;
    const x0 = f.offsetLeft, y0 = f.offsetTop;
    const G = [0.04, 0.27, 0.5, 0.73, 0.96];          // 25 points over its whole square, corners included
    for (const fx of G) for (const fy of G) {
      const els = document.elementsFromPoint ? document.elementsFromPoint(x0 + w * fx, y0 + h * fy) : [];
      for (const el of els) {
        if (el === f || f.contains(el)) continue;
        const c = el.closest(CTRL); if (c && c !== f && c.closest('#view')) return true;
        break;          // only what is right under the button
      }
    }
    return false;
  }
  let lastY = 0, down = false, settleT = 0;
  function settle() {
    const f = document.getElementById('askFab'); if (!f || window.__v152 === false || f.classList.contains('hidden')) return;
    const y = window.scrollY || 0, end = y + innerHeight >= document.documentElement.scrollHeight - 24;
    f.classList.toggle('ask-away', (down && y >= 60 && !end) || overControl(f));
  }
  window.addEventListener('scroll', () => {
    const f = document.getElementById('askFab'); if (!f || window.__v152 === false) return;
    const y = window.scrollY || 0, dy = y - lastY, end = y + innerHeight >= document.documentElement.scrollHeight - 24; lastY = y;
    if (dy > 6) down = true; else if (dy < -6) down = false;
    if (y < 60 || dy < -6 || end) f.classList.toggle('ask-away', overControl(f)); else if (dy > 6) f.classList.add('ask-away');
    clearTimeout(settleT); settleT = setTimeout(settle, 160);
  }, { passive: true });
  try {
    const v = document.getElementById('view');
    if (v && window.__v155 === false) new MutationObserver(() => { lastY = window.scrollY || 0; const f = document.getElementById('askFab'); if (f) f.classList.remove('ask-away'); }).observe(v, { childList: true });
    // 1.55: another page: the button comes back unless it would sit on something there; the same page drawn again (a card
    // opened, a row added): looked at again where it is. Once a frame at most, before it is painted, so it never flashes over a button.
    let lastPage = '', raf = 0;
    if (v && window.__v155 !== false) new MutationObserver(() => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0; const name = A.top ? A.top().name : '';
        if (name !== lastPage) { lastPage = name; lastY = window.scrollY || 0; down = false; }
        settle();
      });
    }).observe(v, { childList: true, subtree: true });
  } catch (e) { /* no observer */ }
  // Settings → More features
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (window.__calm !== false && window.__ask !== false ? `<div class="row" style="padding:6px 0"><div class="grow">Ask<div class="xs dim">Ask a question about training, food or your own log: the bar on Today and the small button on other screens. 30 questions a day${V163() && window.AskLook ? '. For some questions it also sends the result of a lookup in your log: counts, totals, averages, dates, names and up to 20 entries' : ''}${DO() ? '. Its other side, Do it for me, does things in GymDay for you' + (window.__do179 === false || st().doAsk === true ? ' and asks before every change' : ', and one tap undoes them') : ''}</div></div><input type="checkbox" data-bind="optAsk" ${st().ask !== false ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''));
  // 1.63: Ask looking through the whole log: on or off (the choice is asked in the chat, the first time)
  window.SettingsRows.push(() => (window.__calm !== false && window.__ask !== false && st().ask !== false && V163() && window.AskLook && st().askOk
    ? `<div class="row" style="padding:6px 0" id="askLookRow"><div class="grow">Ask looks through your whole log<div class="xs dim">${st().askLook ? 'On: for some questions GymDay sends the result of a lookup in your log' : 'Off: Ask answers from the short summary only'}</div></div>${st().askLook ? '<button class="btn sm" data-act="askLookNo" aria-label="Turn off Ask looking through your whole log">Turn off</button>' : `<button class="btn sm primary" data-act="askLookYes"${A.tok} aria-label="Allow Ask to look through your whole log">Allow</button>`}</div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'optAsk') return; st().ask = t.checked; S.save(true); toast(t.checked ? 'Ask is on' : 'Ask is off'); fab(); });
  window.Ask = { ON, open, summary, matchEx, left, state: () => chat, fab, toks, canLook, doPend, paint: () => { if (chat) paint(); } };
})();
