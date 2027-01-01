/* GymDay 1.66 · Food in the new look (food166.js; the shared pieces are in nav166.js, the styles in food166.css).
   One card says where the day stands (what is left, eaten, burnt, the target, protein, carbs, fat); Add food with Photo and Scan beside
   it; then the meals straight away; then rows for everything else. The long cards became pages of their own: all targets and limits,
   burnt and activities, more about this day, how the numbers are worked out. They are drawn by the same code as before (calories.js,
   food.js, supps.js, review.js): this file takes their parts and puts them in their new places, so no number is worked out twice.
   A part this file does not know stays on the page. window.__new166 = false: the page from before. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store, C = window.Calories;
  if (!N || !N.on() || !A || !A.VIEWS || !A.VIEWS.calories || !C) return;
  const { VIEWS, ACT, esc } = A, { ic, ring, bar, row } = N;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const old = VIEWS.calories.html, F = () => window.Food;
  const page = p => { const t = document.createElement('template'); t.innerHTML = old.call(VIEWS.calories, p || {}); return t.content; };
  const take = (el, keepText) => (el ? keepText ? el.textContent.replace(/\s+/g, ' ').trim() : el.outerHTML : '');
  const dm = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const dayName = t0 => { const l = C.dayLabel(t0); return /^(Today|Yesterday)$/.test(l) ? `${l}, ${dm(t0)}` : l; };
  // the small headings of older cards begin with an emoji; here they are words
  const plain = el => { el.querySelectorAll('.k2, h3').forEach(x => { const n = x.firstChild; if (n && n.nodeType === 3) n.nodeValue = n.nodeValue.replace(/^[\s\p{Extended_Pictographic}\uFE0F\u200D]+/u, ''); }); return el; };

  // ---------------- the day in one card ----------------
  function summary(d, tg) {
    const f = F(), goal = tg ? tg.kcal : 0, left = goal - d.eaten, gt = f && f.giveOrTake ? f.giveOrTake(d.food) : null, tot = f && f.totals ? f.totals(d.food) : {};
    const line = (act, id, t, v, sub) => `<button type="button" class="nf-r" id="${id}" data-act="${act}"><span class="nf-rl">${t}${sub ? `<small>${sub}</small>` : ''}</span><b>${v}</b>${ic('chevR', 16, 2.2, 'n-chev')}</button>`;
    const mac = (k, nm) => {
      const N6 = window.N166, R1 = N6 && N6.rule && N6.rule();          // 1.66.1: one colour rule: carbs and fat turn green inside their range (they stayed blue)
      const v = tot[k] || 0, r = k === 'p' ? null : f.rangeOf(k, tg), hi = r ? r.hi : tg[k], tone = k === 'p' ? (v >= tg.p ? 'good' : 'live') : r && v > r.hi ? 'warn' : R1 && r && v >= r.lo ? 'good' : 'blue';
      const of = r ? `of ${n0(r.lo)} to ${n0(r.hi)} g` : `of ${n0(tg[k])} g`;
      return `<button type="button" class="nf-m" data-act="kcMac" data-k="${k}" aria-label="${nm}: ${n0(v)} ${of}"><span class="nf-ml">${nm}</span><b>${n0(v)} g</b>${bar(hi > 0 ? v / hi : 0, tone)}<span class="nf-mt">${of}</span></button>`;
    };
    // 1.66.1: the ring by the one rule: blue while getting there, green within a tenth of the target, amber more than a tenth over
    // (it turned amber at the first calorie over, while the Eaten chart calls a day within a tenth of its target safe)
    const N6k = window.N166, kt = !goal ? 'live' : N6k && N6k.rule && N6k.rule() ? N6k.t6(N6k.tone.kcal(d.eaten, goal)) : left < 0 ? 'warn' : 'live';
    return `<section class="card nf-sum" id="kcSum"><div class="nf-top">${ring(goal ? d.eaten / goal : 0, 116, 10, kt, `${goal ? `<span class="nf-liq${kt === 'warn' ? ' over' : kt === 'good' ? ' full' : ''}" aria-hidden="true" data-p="${Math.max(0, Math.min(1, d.eaten / goal)).toFixed(3)}" data-day="${d.t0}" style="--p:${Math.max(0, Math.min(1, d.eaten / goal)).toFixed(3)}"><i></i></span>` : ''}<span class="nf-big"><b>${n0(goal ? Math.abs(left) : d.eaten)}</b><span>kcal ${goal ? (left >= 0 ? 'left' : 'over') : 'eaten'}</span></span>`)}
      <div class="nf-rows">${line('kcEatenWhy', 'kcEaten', 'Eaten', n0(d.eaten), gt && gt.pm >= 30 ? `give or take ${n0(gt.pm)}` : '')}${line('kcBurntWhy', 'kcBurnt', 'Burnt', n0(d.burnt))}${goal ? line('kcTargetWhy', 'kcGoalRow', 'Target', n0(goal)) : ''}</div></div>
      ${tg ? `<div class="nf-macs">${mac('p', 'Protein')}${mac('c', 'Carbs')}${mac('f', 'Fat')}</div><button type="button" class="n-link nf-all" data-act="nfPart" data-p="limits"><span>All targets and limits</span>${ic('chevR', 20, 2)}</button>${srcLine('kcal', 'macro')}` : ''}</section>`;
  }

  // ---------------- the meals: one card, a section for each ----------------
  function meals(box) {
    if (!box) return '';
    const sel = !!box.querySelector('.kc-selbar'); box.classList.add('card', 'nf-meals');
    const sh = box.querySelector('.kc-selh'); let pick = '';
    if (sh && !sel) { sh.remove(); pick = `<div class="nf-pick"><button type="button" class="n-link" data-act="kcSelStart" aria-label="Select foods to move, copy or delete together">Select foods</button></div>`; }
    const em = box.querySelector('.kc-empty'); if (em) em.classList.remove('card');
    box.querySelectorAll('.kc-meal').forEach(m => {
      m.classList.remove('card'); const h = m.querySelector('.kc-mh'), k = m.dataset.meal; if (!h) return;
      const nm = take(h.querySelector('b'), true), kc = take(h.querySelector('.grow .xs'), true).replace(/^·\s*/, ''), has = !!m.querySelector('.list-item');
      const tap = has && !sel && !!window.Own180;          // 1.80: the meal's calories are tapped to type them
      h.innerHTML = `<${tap ? `button type="button" data-act="owMeal" data-meal="${esc(k)}" aria-label="${esc(nm)}: ${esc(kc)}. Change the meal’s calories"` : 'div'} class="grow${tap ? ' ow8-mt' : ''}"><b class="nf-mn">${esc(nm)}</b><span class="nf-mk">${kc || 'Nothing yet'}</span></${tap ? 'button' : 'div'}>${sel ? '' : `<button type="button" class="n-ib nf-more" data-act="kcMealMenu" data-meal="${esc(k)}" aria-label="More for ${esc(nm)}">${ic('more', 24)}</button><button type="button" class="n-ib nf-plus" data-act="kcAdd" data-meal="${esc(k)}" aria-label="Add to ${esc(nm.toLowerCase())}">${ic('plus', 24, 2.2)}</button>`}`;
      m.classList.toggle('nf-none', !has);
      const us = m.querySelector('.kc-usual'), u = us && us.querySelector('.btn');
      if (u) { const l = [...us.querySelectorAll('.grow > div')]; if (l.length === 3) { l[0].remove(); l[2].textContent = 'Your usual · ' + l[2].textContent.trim(); } u.className = 'n-link'; u.textContent = 'Add'; u.setAttribute('aria-label', `Add your usual ${nm.toLowerCase()}`); }
    });
    box.querySelectorAll('.kc-snack0 .btn').forEach(b => { b.className = 'n-link'; });
    if (pick) box.insertAdjacentHTML('beforeend', pick);
    return box.outerHTML;
  }

  // ---------------- the page ----------------
  const ADDS = { kcPhoto: ['camera', 'Photo'], kcScan: ['barcode', 'Scan'], kcType: ['edit', 'Type'] };
  function root(P) {
    const f = F(), t0 = C.day ? C.day() : Date.now(), d = C.dayOf(t0), tg = f && f.targets ? f.targets(d.t0) : null, q = s => P.querySelector(s), used = new Set(), mark = el => { if (el) used.add(el); return el; };
    const T = window.New166.top('Food');
    let h = T + `<div class="nf-day"><button type="button" class="n-ib" data-act="kcPrev" aria-label="The day before">${ic('chevL', 22)}</button><div class="grow"><b>${esc(dayName(d.t0))}</b>${q('.kc-day [data-act="kcToday"]') ? `<button type="button" class="n-link" data-act="kcToday">Go to today</button>` : ''}</div><button type="button" class="n-ib" data-act="kcNext" aria-label="The day after"${q('.kc-day [data-act="kcNext"]') && q('.kc-day [data-act="kcNext"]').disabled ? ' disabled' : ''}>${ic('chevR', 22)}</button></div>`;
    ['.top', '.kc-day', '.stats', '.kc-adds', '.kc-adds2'].forEach(s => mark(q(':scope > ' + s) || q(s)));
    const late = mark(q('.kc-late')); if (late) h += `<p class="n-m nf-late">${esc(late.textContent)}</p>`;
    const setup = mark(q('#kcTargetAsk')); if (setup) h += `<div class="card nf-set" id="kcTargetAsk"><div class="n-rown">Your daily limits</div><div class="n-rows">Your weight, height, age and goal, once. Then GymDay shows what you need each day.</div><button type="button" class="btn grow mt12" data-act="kcSetupOpen">Set them</button>${srcLine('kcal', 'macro')}</div>`;
    h += summary(d, tg);
    // 1.79: the calorie check's one question, once, straight under the day's numbers (kcal179.js)
    if (window.Fixed179) h += window.Fixed179.row();          // 1.79 (43, 47): foods of the log whose numbers were wrong in the list
    const k9 = mark(q('#kc9')); if (k9) h += `<div class="card n-rowsbox nf-k9" id="kc9">${row('kc9Open', 'calculator', esc(k9.dataset.title || ''), esc(k9.dataset.sub || ''))}</div>`;
    h += `<div class="nf-adds"><button type="button" class="btn primary n-main" data-act="kcAdd">${ic('plus', 22, 2.2)}<span>Add food</span></button>${[...P.querySelectorAll('.kc-adds [data-act]')].map(b => b.dataset.act).filter(a => ADDS[a]).map(a => `<button type="button" class="btn nf-ad" data-act="${a}">${ic(ADDS[a][0], 24, 1.9)}<span>${ADDS[a][1]}</span></button>`).join('')}</div>`;
    const wait = mark(q('#kcWait')); if (wait) h += wait.outerHTML;          // photos taken without a signal
    const plan = q('.ml-planbtn'), box = mark(q('#kcFood'));
    // a plan for the day (meals.js) comes before the meals; the button that makes one is a row further down
    [...P.children].forEach(el => { if (!used.has(el) && el !== plan && /\bml-/.test(el.className || '')) h += mark(el).outerHTML; });
    h += meals(box);
    const rows = [], add = (c, r) => { if (c) rows.push(r); };
    add(q('.kc-adds2 [data-act="hlOpen"]'), row('hlOpen', 'leaf', 'Healthy check', 'What is good in your day and what to go easy on'));
    add(q('.kc-adds2 [data-act="kcWhatNow"]'), row('kcWhatNow', 'spark', 'What should I eat?', 'Ideas that fit what is left'));
    add(mark(plan), row(plan ? plan.dataset.act : '', 'calendar', plan ? esc(plan.textContent.replace(/^[^\p{L}]+/u, '').trim()) : '', ''));
    if (rows.length) h += `<div class="card n-rowsbox">${rows.join('')}</div>`;
    // supplements that are due, and the ones pinned for one tap, stay on the page; without any they are rows
    const sp = mark(q('#spCard')), pins = mark(q('#kcPins')), pin1 = pins && pins.querySelector('.kc-pin:not(.kc-pin-new)');
    if (sp && sp.querySelector('.sp-chips')) { sp.querySelectorAll('.sp-link').forEach(x => x.remove()); h += sp.outerHTML; }
    if (pin1) h += pins.outerHTML;
    // one thing to answer or know at a time: a day over its target, a day logged in part, the target or the activity level, what they eat, the week
    const tips = ['#kcOver', '#kcPart', '.kc-smart:not(#kc9)', '#rvAsk', '#kcWeekCard'].map(s => q(s)).filter(Boolean), other = [...P.children].filter(el => !used.has(el) && !['kcTarget', 'rvCard', 'kcTimes', 'acCard', 'kcWork', 'kcMore'].includes(el.id) && !el.classList.contains('kc-how') && !tips.includes(el));
    const tip = tips[0] || other[0]; if (tip) { plain(tip); h += tip.outerHTML; }
    // everything else, one tap away
    const rv = q('#rvCard'), rvL = rv ? [...rv.querySelectorAll('.rv-l .small')].slice(0, 2).map(x => x.textContent.trim()).join(' · ') : '', oc = f && f.occasions ? f.occasions(d.food).filter(o => o.known) : [], more = [];
    const key = window.Supps && window.Supps.keyOf ? window.Supps.keyOf(d.t0) : '', ws = d.ws.length + d.sp.length;
    if (rv) more.push(row(rv.dataset.act || 'rvOpenDay', 'chart', 'Overview of the day', esc(rvL) || 'What is going well and what is missing'));
    if (q('#kcTimes')) more.push(row('epOpen', 'clock', 'Meal times', oc.length ? esc(oc.map(o => A.fmtClock(o.t, 12)).join(', ')) : 'When you eat, and your pattern'));
    if (window.Food175 && window.Food175.row()) more.push(window.Food175.row());          // 1.75
    if (window.Supps && ACT.spMicro) more.push(row('spMicro', 'pill', 'Vitamins and minerals', 'From your food and supplements', { data: ` data-day="${key}"` }));
    more.push(row('nfPart', 'flame', 'Burnt and activities', ws ? `${n0(d.burnt)} kcal · ${ws} workout${ws === 1 ? '' : 's'} or activit${ws === 1 ? 'y' : 'ies'}` : `${n0(d.burnt)} kcal · add a sport, a walk or a swim`, { data: ' data-p="burnt"' }));
    more.push(row('nfPart', 'list', 'More', window.Graph172 ? 'Eaten and burnt, body weight, supplements, About me' : 'The chart, body weight, supplements, About me', { data: ' data-p="more"' }));
    return h + `<div class="card n-rowsbox nf-rest">${more.join('')}</div>`;
  }

  // ---------------- the pages behind the rows ----------------
  const TITLE = { limits: 'Targets and limits', burnt: 'Burnt', more: 'More about food', how: 'How it is worked out' };
  function part(p, P) {
    const q = s => P.querySelector(s), t0 = C.day ? C.day() : Date.now();
    let h = `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${TITLE[p] || 'Food'}</h1>${p === 'how' ? '' : `<div class="sub">${esc(dayName(t0))}</div>`}</div></div>`;
    if (p === 'limits') {
      const c = q('#kcTarget'), ask = q('#kcTargetAsk'); if (!c) return h + (ask ? ask.outerHTML : '');
      const rg = c.querySelector('.kc-ring, .row > svg'), vit = c.querySelector('.kc-vit'); if (rg) rg.remove(); if (vit) vit.remove(); c.classList.add('nf-lim');
      return h + c.outerHTML + `<div class="card n-rowsbox">${window.Supps && ACT.spMicro ? row('spMicro', 'pill', 'Vitamins and minerals', '', { data: ` data-day="${window.Supps.keyOf(t0)}"` }) : ''}${row('kcMe', 'user', 'About me', 'Height, age, how active you are, your goal')}</div>`;
    }
    if (p === 'burnt') return h + take(q('#kcWork')) + (window.Own180 ? window.Own180.stepsRow(t0) : '') + take(q('#acCard'));
    if (p === 'more') {
      const key = window.Supps && window.Supps.keyOf ? window.Supps.keyOf(t0) : '', d = C.dayOf(t0), ac = q('#acCard'), pins = q('#kcPins');
      const rows = [window.Supps && ACT.spOpen ? row('spOpen', 'pill', 'Supplements', 'Multivitamins, omega-3, vitamin D, counted with your food', { data: ` data-day="${key}"` }) : '',
        pins ? row('kcSuppNew', 'bag', pins.querySelector('.kc-pin:not(.kc-pin-new)') ? 'Another protein or creatine' : 'Your protein or creatine', 'From its packet or barcode, then one tap adds a serving') : '',
        ac ? (ac.dataset.act ? row('acView', 'watch', d.phone ? 'Your day from your phone' : 'Your day from your watch', d.act && d.act.steps ? `${n0(d.act.steps)} steps${d.act.ka ? ` · ${n0(d.act.ka)} kcal from moving` : ''}` : '') : row('nfPart', 'watch', 'Your day from your watch', 'Add screenshots of it, or type its calories', { data: ' data-p="burnt"' })) : '',
        row('kcMe', 'user', 'About me', 'Height, age, how active you are, your goal'), row('nfPart', 'info', 'How these numbers are worked out', '', { data: ' data-p="how"' })];
      return h + take(q('#kcDiff')) + take(q('#kcChart')) + take(q('#kcWeight')) + `<div class="card n-rowsbox">${rows.join('')}</div><div class="src-page">${srcLine('burn', 'kcal', 'weight')}</div>`;          // 1.70
    }
    const how = q('.kc-how'); if (how) { const s = how.querySelector('summary'); if (s) s.remove(); }
    return h + `<div class="card nf-how">${how ? how.innerHTML : ''}${srcRows('kcal', 'macro', 'limit', 'caf', 'burn', 'effort', 'vit')}</div>`;
  }
  ACT.nfPart = el => A.go('calories', { part: el.dataset.p });
  VIEWS.calories.html = function (p) {
    const P = page(p); if (!P.querySelector('.kc-day')) return old.call(this, p);          // Food is hidden, or a page this file does not know
    return p && p.part ? part(p.part, P) : root(P);
  };
  window.Food166 = { summary, meals };
})();
