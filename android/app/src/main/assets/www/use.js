/* GymDay 1.48 · What GymDay is used for (use.js): workouts, food, or both.
   D.settings.use = 'gym' | 'food' | 'both' (synced with the account). Not set = both; or workouts only on a phone whose old
   Calories switch was off. The half that isn't used is hidden and paused, never deleted: pick Both and it is all back.
     · Workouts only: the Food tab and everything that counts food. calories.js answers Calories.on() with false, which is the
       switch every food screen already asks (the rings on Today, reminders, supplements, vitamins, the Healthy check), and a
       club shows no Food tab;
     · Food only: the Library tab, your days and the next workout, soreness, recovery and readiness, the trainer, the workout
       switches in Settings, "Start a workout" in the + sheet, and a club's Workouts tab. History shows the food days.
   Sleep, steps and the watch, body weight and measurements, club chat and Settings stay in every case.
   Where it is set: the first card of the short tour on a new phone (insights.js asks Use.ask), one card on Today for a phone
   already in use (until answered or closed), and Settings → "I use GymDay for".
   New ways only (window.__calm === false keeps everything as it was, for the older tests). Every module asks Use.gym() / Use.food(). */
(function () {
  'use strict';
  const A = window.App, S = window.Store;
  if (!A || !S || !A.VIEWS) return;
  const { ACT, VIEWS, esc } = A, D = S.data, M = S.meta;
  const NW = () => window.__calm !== false;
  const st = () => D.settings;
  const MODES = ['gym', 'food', 'both'];
  const raw = () => (MODES.includes(st().use) ? st().use : '');
  const mode = () => (!NW() ? 'both' : raw() || (st().kcal === false ? 'gym' : 'both'));
  const gym = () => mode() !== 'food', food = () => mode() !== 'gym';
  const answered = () => !!raw();
  const NAME = { gym: 'Workouts', food: 'Food', both: 'Both' };
  const SAID = { gym: 'Workouts only. Food is hidden: Settings brings it back.', food: 'Food only. Workouts are hidden: Settings brings them back.', both: 'Workouts and food are both shown.' };

  function set(m, quiet) {
    if (!MODES.includes(m)) return;
    const was = mode();
    st().use = m; if (m !== 'gym' && st().kcal === false) st().kcal = true;          // Food is wanted again: the old switch goes on with it
    M.useCard = 1; S.saveMeta(); S.save(true);
    if (window.Native && window.Native.changed) window.Native.changed();
    const r = A.rootName();
    if ((m === 'gym' && r === 'calories') || (m === 'food' && (r === 'library' || r === 'workouts'))) A.setRoot('days'); else A.rerender();
    if (!quiet && m !== was) window.toast(SAID[m]);
  }

  // ---------------- the question ----------------
  let then = null;
  const opt = (v, ic, t, sub) => `<button class="use-opt${mode() === v && answered() ? ' on' : ''}" data-act="usePick" data-v="${v}"><span class="use-ic" aria-hidden="true">${ic}</span><span class="use-b"><span class="use-t">${t}</span><span class="xs muted">${sub}</span></span></button>`;
  function sheet() {
    A.openSheet(`<div class="tour use-ask"><h2>What will you use GymDay for?</h2><p class="muted">GymDay shows only what you pick. You can change it any time in Settings, and nothing you log is ever deleted.</p></div>
      <div class="use-opts" role="group" aria-label="What will you use GymDay for?">${opt('gym', '🏋️', 'Workouts', 'Your days, sets and records')}${opt('food', '🍽', 'Food', 'Meals, calories and protein')}${opt('both', '✨', 'Both', 'Everything GymDay does')}</div>`);
  }
  /** Asks once on a phone that has not answered (new ways). `after` runs when one is picked. True when the question is shown. */
  function ask(after) { if (!NW() || answered()) return false; then = after || null; sheet(); return true; }
  ACT.usePick = el => { const f = then; then = null; A.closeSheet(); set(el.dataset.v, !!f); if (f) f(); };
  ACT.useChoose = () => { then = null; sheet(); };
  ACT.useCardNo = () => { M.useCard = 1; S.saveMeta(); A.rerender(); };

  // ---------------- the bottom bar ----------------
  const after0 = A.afterRender;
  A.afterRender = name => {
    if (after0) after0(name);
    let moved = false;
    for (const k of ['library', 'workouts']) { const lib = document.querySelector(`#nav [data-nav="${k}"]`), d = gym() ? '' : 'none'; if (lib && lib.style.display !== d) { lib.style.display = d; moved = true; } }
    if (moved && window.NavBar162) window.NavBar162.restyle();          // 1.66: a tab came or went: the bar's highlight is measured again
    document.body.dataset.use = mode();
  };

  // ---------------- Today ----------------
  const GYM_CARDS = ['weekHero', 'nextCard', 'todayCard', 'goalsHome', 'stuckCard', 'easyCard', 'soreCard', 'recCard', 'trainerCard', 'progCard', 'busyCard', 'balCard', 'missCard', 'harderCard', 'mileCard', 'wrapCard', 'fuelCard'];
  const tpl = h => { const t = document.createElement('template'); t.innerHTML = h; return t; };
  // a phone already in use that never answered: one card, until it is answered or closed (a first-time tip, so not with tips off)
  const cardOn = () => NW() && !answered() && !M.useCard && window.__tips !== false && S.hasData() && !D.active;
  const CARD = `<div class="card use-card" id="useCard"><div class="row"><div class="grow"><div class="title">Only here for food, or only for workouts?</div><div class="small muted mt4">GymDay can hide the half you don't use. Nothing is deleted.</div></div><button class="btn icon" data-act="useCardNo" aria-label="Not now">✕</button></div><button class="btn sm primary mt12" data-act="useChoose">Choose</button></div>`;
  function weightTile() {
    const b = (D.body || []).filter(x => x.kg > 0).sort((x, y) => y.t - x.t)[0];
    const days = b ? Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(b.t).setHours(0, 0, 0, 0)) / 86400000) : 0;
    return `<button class="tt" data-act="useWeigh" id="ttWeight"><span class="tt-ic" aria-hidden="true">⚖</span><span class="tt-b"><span class="k2">Weight</span><span class="tt-v">${b ? esc(A.fmtW(b.kg)) + ' <span class="tt-of">' + esc(A.unit()) + '</span>' : 'Add'}</span><span class="xs muted">${b ? (days <= 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago') : 'log today’s'}</span></span></button>`;
  }
  ACT.useWeigh = () => { if (ACT.kcWeigh) ACT.kcWeigh(); else if (window.onShortcut) window.onShortcut('weight'); };
  const days0 = VIEWS.days.html;
  VIEWS.days.html = function (p) {
    const h = days0.call(this, p);
    if (!NW() || (gym() && !cardOn())) return h;
    const t = tpl(h), c = t.content;
    if (!gym()) {
      GYM_CARDS.forEach(id => { const el = c.getElementById(id); if (el) el.remove(); });
      c.querySelectorAll('#ttWeek, #ttReady, #ttRec, [data-act="openDay"], [data-act="progImport"]').forEach(el => el.remove());
      [...c.children].forEach(el => {
        if (el.classList.contains('sec-h') && /^your days/i.test(el.textContent.trim())) el.remove();
        else if (el.classList.contains('empty') && el.querySelector('[data-act="newDay"]')) el.remove();          // "No days yet"
      });
      let tts = c.querySelector('.tts');
      if (!tts) { tts = document.createElement('div'); const hero = c.getElementById('kcCard'); if (hero) hero.after(tts); else c.append(tts); }
      tts.insertAdjacentHTML('beforeend', weightTile());
      tts.className = 'tts tts-' + tts.children.length;
      [...c.children].forEach(el => { if (el.classList.contains('sec-h') && /at a glance/i.test(el.textContent) && (!el.nextElementSibling || el.nextElementSibling.classList.contains('sec-h'))) el.remove(); });
    }
    if (cardOn()) { const at = c.querySelector('.tts') || c.querySelector('.today-hero') || c.querySelector('.top'); if (at) at.insertAdjacentHTML('afterend', CARD); }
    return t.innerHTML;
  };

  // ---------------- the + sheet: no "Start a workout" with food only ----------------
  const quick0 = ACT.quickAdd;
  if (quick0) ACT.quickAdd = function () {
    quick0.apply(this, arguments);
    if (!gym() && !D.active) document.querySelectorAll('#sheet .qa[data-to="workout"]').forEach(el => el.remove());
  };

  // ---------------- History with food only: the food days ----------------
  const hist0 = VIEWS.history.html;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  function foodHistory() {
    const C = window.Calories, tile = (act, ic, lbl) => (ACT[act] ? `<button class="ptile" data-act="${act}"><span class="ptile-ic">${ic}</span><span>${lbl}</span></button>` : '');
    let h = `<div class="top"><div class="grow"><h1>History</h1><div class="sub">Your food and body over time</div></div></div>`;
    h += `<div class="sec-h"><span>Progress</span></div><div class="ptiles">${tile('diOpen', '📊', 'Insights')}${tile('hlOpen', '🥗', 'Healthy check')}${window.Supps ? tile('spMicro', '💊', 'Vitamins') : ''}${tile('openBody', '⚖', 'Body weight')}${tile('openMeasure', '📏', 'Measurements')}${window.Patterns ? tile('patOpen', '🔎', 'Patterns') : ''}</div>`;
    const rows = [];
    if (C && C.dayOf && C.foodToday && C.prevDay) {
      let t = C.foodToday();
      for (let i = 0; i < 60 && rows.length < 30; i++) { const d = C.dayOf(t); if (d.food && d.food.length) rows.push([t, d]); t = C.prevDay(t); }
    }
    h += `<div class="sec-h"><span>Food days</span>${rows.length ? `<span class="sec-n">${rows.length}</span>` : ''}</div>`;
    if (!rows.length) return h + `<div class="empty"><div class="big">🍽</div><h2>Nothing yet</h2><p>Log a meal on the Food tab and the day shows up here.</p><div class="mt12"><button class="btn primary" data-act="openCalories">Open Food</button></div></div>`;
    h += `<div class="card use-days">` + rows.map(([t, d]) => `<div class="list-item tap" data-act="useFoodDay" data-t="${t}"><div class="grow" style="min-width:0"><div class="small" style="font-weight:600">${esc(C.dayLabel ? C.dayLabel(t) : A.fmtDate(t))}</div><div class="xs muted">${d.food.length} food${d.food.length === 1 ? '' : 's'} · ${n0(d.protein)} g protein</div></div><div class="use-kc"><b>${n0(d.eaten)}</b><span class="xs muted"> kcal</span></div><span class="chev">›</span></div>`).join('') + `</div>`;
    return h;
  }
  VIEWS.history.html = function (p) { return NW() && !gym() ? foodHistory() : hist0.call(this, p); };
  ACT.useFoodDay = el => { if (ACT.openCalories) ACT.openCalories(); if (ACT.kcDay) ACT.kcDay({ dataset: { t: el.dataset.t } }); };

  // ---------------- the Food tab reached some other way with workouts only (a widget, a shortcut) ----------------
  const cal0 = VIEWS.calories.html, calM0 = VIEWS.calories.mount;
  VIEWS.calories.html = function (p) {
    if (NW() && !food()) return `<div class="top"><div class="grow"><h1>Food</h1></div></div><div class="empty"><div class="big">🍽</div><h2>Food is hidden</h2><p>GymDay is set to workouts only. Nothing you logged was deleted.</p><div class="mt16"><button class="btn primary" data-act="useBoth">Show Food again</button></div><div class="mt8"><button class="btn" data-act="root" data-nav="days">Back to Today</button></div></div>`;
    return cal0.call(this, p);
  };
  if (calM0) VIEWS.calories.mount = function (p) { if (NW() && !food()) return; return calM0.call(this, p); };
  ACT.useBoth = () => set('both');

  // ---------------- Settings ----------------
  const HINT = { gym: 'Workouts only. The Food tab, calories, supplements and food reminders are hidden and paused.', food: 'Food only. Your days, the exercise Library, records, soreness and the trainer are hidden.', both: 'Workouts and food. Pick one to hide the half you don’t use.' };
  function settingsCard() {
    const K = window.SetKit; if (!NW() || !K) return '';
    return `<div class="card set-card" id="setUse"><h3>I use GymDay for</h3>
      <div class="row set-wrap">${K.tile('sparkles')}<div class="grow">${NAME[mode()] === 'Both' ? 'Workouts and food' : NAME[mode()] + ' only'}<div class="xs dim">${window.__v1651 === false ? HINT[mode()] : HINT[mode()].replace(/^[^.]+\. /, '')} Nothing you logged is deleted.</div></div>${K.seg('useMode', mode(), [['gym', 'Workouts'], ['food', 'Food'], ['both', 'Both']], 'I use GymDay for', { wide: true })}</div></div>`;
  }
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'useMode') set(t.value); });
  const set0 = VIEWS.settings.html;
  VIEWS.settings.html = function (p) {
    const h = set0.call(this, p);
    if (!NW()) return h;
    const t = tpl(h), c = t.content, page = c.querySelector('.set-page');
    if (page) { const first = page.firstElementChild; if (first) first.insertAdjacentHTML('afterend', settingsCard()); else page.insertAdjacentHTML('afterbegin', settingsCard()); }
    if (!gym()) c.querySelectorAll('.set-card').forEach(el => { const h3 = el.querySelector('h3'); if (h3 && h3.textContent.trim() === 'Workouts') el.remove(); });
    if (!food()) c.querySelectorAll('.set-nav[data-p="food"]').forEach(el => el.remove());
    return t.innerHTML;
  };
  // More features with food only: the switches that are about workouts are out of the way
  const GYM_BINDS = ['optSchedule', 'schedDay', 'optPlans', 'optTrainer', 'optWarmups', 'optRecovery', 'optSorePart', 'optBusy', 'optDeload', 'optRemind', 'remindAt', 'optStuck', 'optStrength'];
  const page0 = VIEWS.setPage.html;
  VIEWS.setPage.html = function (p) {
    const h = page0.call(this, p);
    if (!NW() || gym() || (p && p.p && p.p !== 'extras')) return h;
    const t = tpl(h), c = t.content;
    c.querySelectorAll('.xgrp[data-g="workout"]').forEach(el => el.remove());
    c.querySelectorAll('.xgrp').forEach(g => {
      [...g.children].forEach(row => { const k = row.matches('[data-bind]') ? row : row.querySelector('[data-bind]'); if (k && GYM_BINDS.includes(k.dataset.bind)) row.remove(); });
      if (![...g.children].some(x => x.tagName !== 'H3')) g.remove();
    });
    return t.innerHTML;
  };

  window.Use = { mode, gym, food, answered, set, ask, settingsCard, NAME, card: () => (cardOn() ? CARD : ''), GYM_CARDS, isNew: NW };
})();
