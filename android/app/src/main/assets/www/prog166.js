/* GymDay 1.66 · Progress in the new look (prog166.js; the shared pieces are in nav166.js, the styles in prog166.css). This is the
   History tab under a clearer name. This week first, with the muscles it trained lit on the body; then six tools; then the workouts, as
   a list or a calendar. The whole list with its search, and the most trained exercises, are pages of their own; every other progress page
   is under More. The parts are drawn by the same code as before (app.js, insights.js, use.js) and take their new places here.
   window.__new166 = false: the page from before. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store;
  if (!N || !N.on() || !A || !A.VIEWS || !A.VIEWS.history || !window.New166) return;
  const { VIEWS, ACT, esc } = A, D = S.data, X = window.New166, { ic, bar, row } = N;
  const old = VIEWS.history.html, n0 = X.n0, plural = X.plural;
  const page = p => { const t = document.createElement('template'); t.innerHTML = old.call(VIEWS.history, p || {}); return t.content; };
  const low = g => g.charAt(0).toLowerCase() + g.slice(1);

  // ---------------- this week ----------------
  function weekCard() {
    const T = window.Today, I = window.Insights, w = T && T.week ? T.week() : { g: 0, n: 0, streak: 0 }, from = A.weekStartOf(Date.now(), 0), ss = D.sessions.filter(s => s.start >= from);
    const items = ss.flatMap(s => (s.items || []).filter(i => !i.skipped && (i.sets || []).some(S.work))), C8 = window.Cardio178, al = C8 ? C8.all(ss, S.work) : null, sets = al ? al.sets : ss.reduce((n, s) => n + X.workSets(s), 0), ms = ss.reduce((n, s) => n + (S.gymMs ? S.gymMs(s) : s.end - s.start), 0);
    const by = I && I.muscleStats ? I.muscleStats(from, Date.now() + 60000).sets : {}, top = Object.keys(by).filter(g => by[g] > 0).sort((a, b) => by[b] - by[a]).slice(0, 2);
    const title = w.g ? `${w.n} of ${w.g} workouts` : plural(ss.length, 'workout');
    return `<section class="card np-week" id="npWeek">${X.figs(items, top.length ? `Trained this week: ${X.listOf(top).toLowerCase()}` : 'Nothing trained yet this week')}<div class="grow"><div class="n-k">This week</div><h2 class="np-h">${title}</h2>${w.g ? bar(w.n / w.g, w.n >= w.g ? 'good' : 'live') : ''}
      <div class="np-l">${sets || (al && C8.allText(al)) ? `${esc(al ? C8.allText(al) : plural(sets, 'set')).replace(/(\d) /g, '$1\u00a0')} · ${esc(A.fmtDur(ms)).replace(/ /g, '\u00a0')}${al && (!sets || al.min || al.km) ? '' : ' in the gym'}` : al ? 'Nothing done yet this week' : 'No sets yet this week'}</div>${top.length ? `<div class="n-m">Most worked: ${esc(X.listOf(top.map(low)))}</div>` : ''}${w.streak ? `<div class="n-m">${plural(w.streak, 'week')} in a row at your goal</div>` : ''}
      <button type="button" class="n-link np-go" data-act="openMuscles"><span>See muscles</span>${ic('chevR', 18, 2.2)}</button></div></section>`;
  }

  // ---------------- the tools ----------------
  const tile = (act, icon, t, sub) => `<button type="button" class="card np-t" data-act="${act}"><span class="n-rowic">${ic(icon, 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">${t}</span>${sub ? `<span class="n-rows">${sub}</span>` : ''}</span></button>`;
  const lastKg = () => { const b = (D.body || []).filter(x => x.kg > 0).sort((x, y) => y.t - x.t)[0]; return b ? `${A.fmtW(b.kg)} ${A.unit()}` : ''; };
  function tools(have) {
    const rd = window.Ready ? window.Ready.readiness() : null, yr = new Date().getFullYear(), ny = D.sessions.filter(s => new Date(s.start).getFullYear() === yr).length, kg = lastKg();
    const say = rd ? `${rd.score}, ${low(rd.advice === 'Train as planned' ? 'As planned' : rd.advice === 'Rest or keep it easy' ? 'Rest today' : rd.advice)}` : 'How rested you are';
    return `<div class="np-grid">${have.has('diOpen') ? tile('diOpen', 'spark', 'Insights', 'What changed') : ''}${tile('openRecords', 'trophy', 'Records', 'Your best lifts')}${tile('openRecovery', 'bolt', 'Recovery', esc(say))}${tile('npBody', 'scale', 'Body', kg ? `${esc(kg)}, and your size` : 'Weight and size')}${tile('openBadges', 'medal', 'Badges', 'What you earned')}${tile('openYear', 'calendar', 'Your year', plural(ny, 'workout'))}</div>
      <div class="card n-rowsbox np-more">${row('npMore', 'list', 'More', 'Muscles, strength, balance, patterns, month and week')}</div>`;
  }
  ACT.npBody = () => {
    const kg = lastKg();
    A.openSheet(`<h2>Body</h2><div class="n-rowsbox nmenu">${row('npGo', 'scale', 'Body weight', kg ? `${esc(kg)} last time` : 'Weigh yourself and see the line', { data: ' data-to="openBody"' })}${row('npGo', 'ruler', 'Measurements', 'Waist, chest, arms and more, and body fat', { data: ' data-to="openMeasure"' })}</div><button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  // every other progress page, with what it answers
  const MORE = [['openMuscles', 'body', 'Muscles', 'Sets for each body part this week'], ['openStrength', 'dumbbell', 'Strength', 'Where your main lifts stand'], ['openBalance', 'swap', 'Balance', 'Push against pull, front against back'], ['patOpen', 'spark', 'Patterns', 'Things in your log that are easy to miss'],
    ['dlOpen', 'list', 'Day by day', 'Every day in one sentence'], ['weekRecapOpen', 'news', 'Week recap', 'Last week in short'], ['openRecap', 'calendar', 'This month', 'Against the month before'], ['npTop', 'trophy', 'Most trained', 'The exercises you do most'], ['openCalories', 'food', 'Calories', 'The Food tab'], ['spMicro', 'pill', 'Vitamins', 'Against what you need each day']];
  let have = new Set();
  ACT.npMore = () => A.openSheet(`<h2>More about your progress</h2><div class="n-rowsbox nmenu">${MORE.filter(m => m[0] === 'npTop' ? D.sessions.length : m[0] === 'dlOpen' ? !!window.Dayline178 : have.has(m[0]) && ACT[m[0]]).map(m => row('npGo', m[1], m[2], m[3], { data: ` data-to="${m[0]}"` })).join('')}</div><button class="btn block mt12" data-act="closeSheet">Close</button>`);
  ACT.npGo = el => { A.closeSheet(); const f = ACT[el.dataset.to]; if (f) f({ dataset: {} }); };
  ACT.npTop = () => A.go('history', { part: 'top' });
  ACT.npAll = () => A.go('history', { part: 'all' });

  // ---------------- the page ----------------
  const seg = mode => `<div class="n-seg np-seg" role="group" aria-label="Workouts as">${[['list', 'List'], ['cal', 'Calendar']].map(([m, t]) => `<button type="button" class="n-segb${m === mode ? ' on' : ''}" data-act="histMode" data-m="${m}" aria-pressed="${m === mode}">${t}</button>`).join('')}</div>`;
  const grow = () => (window.Story178 ? window.Story178.row() : '') + (window.FunPlay178 ? window.FunPlay178.growCard() : '');          // 1.78 (71, 72, 80): last month as a story, the level and the plant, in Fun mode
  function root(P) {
    const q = s => P.querySelector(s), week = q('.week'), none = q('.empty'), list = q('#histList'), cal = q('.cal') ? q('.cal').closest('.card') : null;
    have = new Set([...P.querySelectorAll('.ptile')].map(b => b.dataset.act));
    let h = X.top('Progress');
    if (none && !list) return h + weekCard() + grow() + (week ? week.outerHTML : '') + (window.Real172 ? window.Real172.row() : '') + `<div class="card np-none"><div class="n-rown">Nothing yet</div><div class="n-rows">Finish a workout and it shows up here, with every set you logged.</div><button type="button" class="btn primary block mt12" data-act="root" data-nav="days">Start a workout</button></div>`;
    h += weekCard() + (window.Small179 ? window.Small179.behindRow() : '') + grow() + (window.Lifted171 ? window.Lifted171.sofar(true) : '') + (window.Real172 ? window.Real172.row() : '') + tools(have) + `<div class="sec-h np-sh"><span>Workouts</span>${seg(cal ? 'cal' : 'list')}</div>`;
    if (cal) return h + cal.outerHTML;
    h += week ? week.outerHTML : '';
    const rows = list ? [...list.querySelectorAll(':scope > .card > *')] : [];
    return h + `<div id="histList"><div class="card np-list">${rows.slice(0, 3).map(r => r.outerHTML).join('')}${rows.length > 3 ? `<button type="button" class="n-link np-all" data-act="npAll"><span>All ${n0(D.sessions.length)} workouts</span>${ic('chevR', 20, 2)}</button>` : ''}</div></div>`;
  }
  function part(p, P) {
    const q = s => P.querySelector(s), now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const head = (t, sub) => `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${t}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
    if (p === 'top') { const h3 = [...P.querySelectorAll('h3')].pop(), c = h3 && h3.nextElementSibling; return head('Most trained', 'The exercises you do most') + (c ? c.outerHTML : ''); }
    const sr = q('.hist-sr'), pick = q('.kc-selh'), box = sr ? sr.outerHTML : (pick ? pick.outerHTML : '') + (q('.search') ? q('.search').outerHTML : ''), l = q('#histList'), after = q('.kc-selbar');
    return head('All workouts', `${plural(D.sessions.filter(s => s.start >= m0).length, 'workout')} this month · ${n0(D.sessions.length)} in all`) + box + (l ? l.outerHTML : '') + (after ? after.outerHTML : '');
  }
  // food only (use.js): the same names and shapes, with the food days under them
  const FOOD = { diOpen: ['spark', 'What changed'], hlOpen: ['leaf', 'Your marks'], spMicro: ['pill', 'What you need'], openBody: ['scale', 'Your weight'], openMeasure: ['ruler', 'Your size'], patOpen: ['spark', 'What stands out'] };
  function food(P) {
    const tiles = [...P.querySelectorAll('.ptile')].map(b => { const f = FOOD[b.dataset.act] || ['chevR', '']; return tile(b.dataset.act, f[0], esc(b.lastElementChild ? b.lastElementChild.textContent : ''), f[1]); }).join('');
    P.querySelectorAll('.top, .ptiles').forEach(e => e.remove()); const s = P.querySelector('.sec-h'); if (s && /Progress/.test(s.textContent)) s.remove();
    const box = document.createElement('div'); box.appendChild(P); return X.top('Progress') + grow() + `<div class="np-grid">${tiles}</div>` + (window.Real172 ? window.Real172.row('mt12') : '') + box.innerHTML;
  }
  VIEWS.history.html = function (p) {
    if (p && p.part === 'all') { const P = page(p); return part('all', P); }
    A.histMax = p && p.part ? 0 : 4; let P; try { P = page(p); } finally { A.histMax = 0; }          // (1.78, 30: the four newest are enough for the three rows and the button under them)
    if (!P.querySelector('.week') && P.querySelector('#histList')) P = page(p);          // (a page that shows the list as it is gets all of it)
    if (!P.querySelector('.week')) return P.querySelector('.ptiles') || P.querySelector('.use-days') ? food(P) : old.call(this, p);
    return p && p.part ? part(p.part, P) : root(P);
  };
  window.Prog166 = { weekCard, tools };
})();
