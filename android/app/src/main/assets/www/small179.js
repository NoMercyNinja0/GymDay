/* GymDay 1.79 · what was hard to find stands where it is needed (small179.js, small179.css).
   A microphone on every tab for Do it for me · swiping a row and holding a food, shown once by a moving hand · What is this machine? in the + menu ·
   the photo button says that it reads orders too · sharing a photo to GymDay, said once · the week's recap stands first on Monday · one line when a muscle falls behind ·
   where a lift could be in 12 weeks, after a workout · the search box shows that it understands words. What was said once is kept in Store.meta.know9 (this phone).
   window.__small179 = false: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || window.__small179 === false) return;
  const { ACT, esc, VIEWS } = A, D = S.data, M = S.meta, { ic, row } = N, $ = q => document.querySelector(q), DAY = 864e5;
  const on = () => window.__small179 !== false, told = k => !!(M.know9 && M.know9[k]), tell = k => { (M.know9 || (M.know9 = {}))[k] = Date.now(); S.saveMeta(); };
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const phone = () => S.isAndroid || !!window.__native || !!(window.webkit && window.webkit.messageHandlers), auto = () => !!navigator.webdriver && window.__know9 !== true;          // (a test sees what comes once only when it asks: window.__know9)
  const busy = () => { const s = $('#sheet'); return document.visibilityState === 'hidden' || (s && !s.classList.contains('hidden')) || !!document.body.dataset.hold || document.body.classList.contains('kc-dragging'); };

  // ---------------- 3 the microphone: at the top of Workouts, Food, Progress and Clubs, in the box on Today ----------------
  const canSay = () => !!(on() && window.Ask && window.Ask.ON() && window.Agent && window.Agent.ON() && window.Voice && window.Voice.can && window.Voice.can());
  ACT.sayIt = () => {
    if (!window.Ask) return; const signed = window.Agent && window.Agent.signed && window.Agent.signed(); window.Ask.open(null, 'do');
    if (signed && ACT.voiceInto) setTimeout(() => { if ($('#askIn')) ACT.voiceInto({ dataset: { into: 'askIn' } }); }, 260);
  };
  const micBtn = () => (canSay() ? `<button type="button" class="n-ib" data-act="sayIt" aria-label="Do it for me: say what you want done">${ic('mic', 22)}</button>` : '');

  // ---------------- 5 a moving hand, once ----------------
  // the row does what a finger would do to it, with a hand on it and the words under it; a touch anywhere ends it
  const HAND = '<svg viewBox="0 0 48 60" width="46" height="58" aria-hidden="true"><path d="M17 56c-6-6-12-14-14-20-1-4 3-6 6-3l6 6V9a4.500 4.500 0 019 0v16a4.500 4.500 0 018.500 1.500A4.500 4.500 0 0141 28.500 4 4 0 0146 32c0 10-1 17-6 24z" fill="#F4F8FF" stroke="#0A1322" stroke-width="2.200" stroke-linejoin="round"/></svg>';
  let showing = null;
  function hand(kind, r, words, done) {
    if (showing || !r) return false; const box = r.getBoundingClientRect(), el = document.createElement('div'); el.className = 'hd9'; el.setAttribute('role', 'status');
    const below = box.bottom + 128 < innerHeight - 90; el.innerHTML = `<i class="hd9-h">${HAND}</i><div class="hd9-t" style="${below ? `top:${Math.round(box.bottom + 62)}px` : `bottom:${Math.round(innerHeight - box.top + 14)}px`}"><b>${words[0]}</b><span>${words[1]}</span></div>`;
    document.body.appendChild(el); const h = el.querySelector('.hd9-h'), x0 = kind === 'swipe' ? box.right - 96 : box.left + box.width * .42, y0 = box.top + box.height / 2 - 6; h.style.left = Math.round(x0) + 'px'; h.style.top = Math.round(y0) + 'px';
    const me = showing = { el, row: r, an: [], t: 0 }, still = calm() || !r.animate, end = () => { if (showing !== me) return; showing = null; clearTimeout(me.t); me.an.forEach(a => { try { a.cancel(); } catch (e) { /* over */ } }); el.classList.add('gone'); setTimeout(() => el.remove(), 260); document.removeEventListener('pointerdown', end, true); document.removeEventListener('scroll', end, true); if (done) done(); };
    if (!still) {
      const E = 'cubic-bezier(.4, 0, .2, 1)', go = (e, k, ms) => me.an.push(e.animate(k, { duration: ms, iterations: 2, easing: E }));
      if (kind === 'swipe') { go(h, [{ transform: 'translateX(40px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .16 }, { transform: 'scale(.9)', offset: .24 }, { transform: 'translateX(-120px) scale(.9)', offset: .56 }, { transform: 'translateX(-120px)', opacity: 1, offset: .86 }, { transform: 'translateX(-120px)', opacity: 0 }], 2600); }
      else { go(h, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .14 }, { transform: 'scale(.86)', offset: .26 }, { transform: 'scale(.86)', offset: .46 }, { transform: 'translateY(46px) scale(.86)', offset: .74 }, { transform: 'translateY(46px)', opacity: 1, offset: .88 }, { transform: 'translateY(46px)', opacity: 0 }], 3000); go(r, [{ transform: 'none' }, { transform: 'none', offset: .3 }, { transform: 'scale(1.03)', offset: .44, boxShadow: '0 14px 30px rgba(0,0,0,.5)' }, { transform: 'translateY(46px) scale(1.03)', offset: .74, boxShadow: '0 14px 30px rgba(0,0,0,.5)' }, { transform: 'translateY(46px) scale(1.03)', offset: .86, boxShadow: '0 14px 30px rgba(0,0,0,.5)' }, { transform: 'none' }], 3000); r.classList.add('hd9-up'); setTimeout(() => r.classList.remove('hd9-up'), 6200); }
    }
    me.t = setTimeout(end, still ? 5200 : kind === 'swipe' ? 5300 : 6100); setTimeout(() => { if (showing === me) { document.addEventListener('pointerdown', end, true); document.addEventListener('scroll', end, true); } }, 400);
    return true;
  }
  /** Called by swipe.js the first time a row that can be swiped is on the screen: { row, acts }. True: shown here. */
  function firstSwipe(r, acts, paint) {
    if (!on() || auto() || told('swipe') || showing) return false; tell('swipe'); const l = acts.map(a => ({ again: 'repeat', copy: 'copy', stop: 'stop', edit: 'edit' }[a.id] || a.label.replace(/…$/, '').toLowerCase()));
    const w = l.length > 1 ? `${l[0]} or ${l[1]}` : l[0]; if (!hand('swipe', r, ['Swipe a row to the left', `to ${esc(w)} it`], () => paint(0))) return false;
    if (!calm()) [0, 2600].forEach(t => { setTimeout(() => { if (showing) paint(132); }, t + 620); setTimeout(() => { if (showing) paint(0); }, t + 2150); }); return true;
  }
  function firstHold() {
    if (!on() || auto() || told('hold') || !told('swipe') || Date.now() - M.know9.swipe < 6 * 3600e3 || showing || busy() || A.top().name !== 'calories' || (A.top().params || {}).part) return;          // (not on the same day as the swipe: one thing at a time)
    const rs = [...document.querySelectorAll('#kcFood .kc-meal .list-item[data-act="kcInfo"]')].filter(r => { const b = r.getBoundingClientRect(); return b.top > 70 && b.bottom < innerHeight - 190; }); if (document.querySelectorAll('#kcFood .list-item[data-act="kcInfo"]').length < 3 || !rs.length) return;
    tell('hold'); hand('hold', rs[0], ['Hold a food', 'then move it to another meal'], null);
  }

  // ---------------- 9 what a photo can be, once ----------------
  const PIC = { plate: '<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="13"/><path d="M26 31c2-5 9-6 12-2M27 36c4 3 8 2 10 0"/>', label: '<rect x="14" y="9" width="36" height="46" rx="5"/><path d="M21 19h22M21 28h13M40 28h3M21 36h13M40 36h3M21 44h13M40 44h3"/>', order: '<rect x="18" y="7" width="28" height="50" rx="7"/><path d="M25 18h14M25 26h8M37 26h2M25 33h8M37 33h2M27 46h10"/>' };
  const pic = (k, t) => `<div class="ph9-i"><svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[k]}</svg><span>${t}</span></div>`;
  const photo0 = ACT.kcPhoto; let go9 = null;
  if (photo0) ACT.kcPhoto = function (el, e, o) {
    if (!on() || auto() || told('photo') || (o && o.pics) || !(window.Read && window.Read.can())) return photo0.apply(this, arguments); tell('photo');
    const m = el && el.dataset ? el.dataset.meal || '' : ''; kinds(() => photo0({ dataset: { meal: m } }, null, o));
  };
  function kinds(f) {
    go9 = f; A.openSheet(`<h2>A photo of what?</h2><p class="small muted">GymDay reads all three.</p><div class="ph9">${pic('plate', 'Your food')}${pic('label', 'A packet’s label')}${pic('order', 'Your Swiggy or Zomato order (a screenshot)')}</div><button type="button" class="btn primary block mt16" data-act="photo9">${ic('camera', 22, 2)}<span>Choose the photo</span></button>`);
  }
  ACT.photo9 = () => { const f = go9; go9 = null; A.closeSheet(); if (f) f(); };

  // ---------------- 10 a photo shared to GymDay, said once, after a meal saved from a photo ----------------
  const save0 = ACT.rdSave; if (save0) ACT.rdSave = function () {
    const n = D.food.filter(f => f.src === 'ai').length, r = save0.apply(this, arguments); if (!on() || auto() || told('share') || !phone() || D.food.filter(f => f.src === 'ai').length <= n) return r;
    tell('share'); setTimeout(() => { if (window.Motion && window.Motion.note) window.Motion.note('A photo can come from anywhere: open it in your gallery or WhatsApp and share it to GymDay.', 'How', ACT.share9); }, 7000); return r;
  };
  ACT.share9 = () => A.openSheet(`<h2>Share a photo to GymDay</h2><ol class="st9"><li>Open the photo in your gallery, in WhatsApp or anywhere else.</li><li>Tap <b>Share</b>.</li><li>Pick <b>GymDay</b>. It reads the photo and asks you before it adds anything.</li></ol><p class="small muted">The same works for a screenshot of a food order and for a workout your watch shows.</p><button type="button" class="btn primary block mt16" data-act="closeSheet">Got it</button>`);

  // ---------------- 13 the week's recap, first on Today from Sunday evening to the end of Monday ----------------
  function recap() {
    const W = window.WeekRecap; if (!on() || !W || !W.weekOf) return ''; const w0 = W.cardWeek(); if (w0 == null || M.recapSeen === w0) return ''; const d = W.weekOf(w0); if (!d || !d.n) return '';
    const f = [[String(d.n), d.n === 1 ? 'workout' : 'workouts'], d.ms > 0 ? [A.fmtDur(d.ms), 'in the gym'] : null, d.sets ? [String(d.sets), d.sets === 1 ? 'set' : 'sets'] : null].filter(Boolean), b = d.recs && d.recs[0], say = b ? `New best: ${esc(b.ex.name)}, ${esc(b.now)}` : d.goal > 0 && d.done >= d.goal ? `Your goal of ${d.goal} is reached${d.streak > 1 ? `, ${d.streak} weeks in a row` : ''}` : d.top && d.top[0] ? `Most sets: ${esc(d.top[0].g)}` : '';
    return `<section class="card wk9" id="recapCard"><div class="dl8-h"><span class="n-k">Your week</span><button type="button" class="n-ib dl8-x" data-act="weekRecapAway" data-w="${w0}" aria-label="Put your week away">${ic('close', 20, 2.200)}</button></div><button type="button" class="wk9-b" data-act="weekRecapOpen" data-w="${w0}"><span class="wk9-f">${f.map(x => `<span><b>${x[0]}</b><i>${x[1]}</i></span>`).join('')}</span>${say ? `<span class="wk9-s">${say}</span>` : ''}<span class="n-link">See the whole week ${ic('chevR', 18, 2.200)}</span></button></section>`;
  }

  // ---------------- 14 a muscle that falls behind ----------------
  // the same sum as Balance my week (plus.js): body parts that will end the week under their sets, with a workout done this week and two in all
  function behind() {
    const P = window.Plus; if (!on() || !P || !P.balance || D.sessions.length < 2) return null; const w0 = A.weekStartOf(Date.now()); if (A.doneIn(w0, Infinity) < 1 || (D.settings.bal && D.settings.bal.ws === w0)) return null;
    const b = P.balance(), x = b && b.adds && b.adds.length ? b.low[0] : null; return x ? { g: x.g, need: x.need, n: b.adds.length, late: window.__late9 === true || (Date.now() - w0) / DAY >= 3 } : null;
  }
  const behindRow = cls => { const x = behind(); return x && x.late ? `<button type="button" class="card n-one bh9 ${cls || ''}" data-act="behind9"><span class="n-rowic">${ic('body', 22, 1.900)}</span><span class="n-rowt"><span class="n-rown">${esc(x.g)}: ${plural(x.need, 'set')} short this week</span><span class="n-rows">${x.n > 1 ? `And ${plural(x.n - 1, 'other muscle')}. ` : ''}Add ${x.n > 1 ? 'them' : 'it'} to your next workout</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>` : ''; };
  ACT.behind9 = () => { A.setRoot('history'); A.go('muscles'); setTimeout(() => { const c = $('#balCard'); if (c) { c.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); c.classList.add('find-flash'); setTimeout(() => c.classList.remove('find-flash'), 2200); } }, 350); };

  // ---------------- 15 in 12 weeks, on the page after a workout ----------------
  function weeks(s) {
    const P = window.Patterns; if (!on() || !P || !P.liftRange || !s) return ''; let best = null;
    for (const it of s.items || []) { const ex = S.getEx(it.ex); if (!ex || ex.track !== 'weight' || it.skipped || !(it.sets || []).some(S.work)) continue; let r = null; try { r = P.liftRange(ex.id); } catch (e) { continue; } if (!r || r.kind !== 'range' || r.flat || r.down || !(r.mid > r.start)) continue; const up = (r.mid - r.start) / r.start; if (!best || up > best.up) best = { ex, r, up }; }
    if (!best) return ''; const { ex, r } = best, u = r.unit, w = v => A.fmtW(v);
    return `<button type="button" class="card n-one wk12" data-act="weeks9" data-id="${esc(ex.id)}"><span class="n-rowic">${ic('chart', 22, 1.900)}</span><span class="n-rowt"><span class="n-rown">In 12 weeks: ${r.one || w(r.lo) === w(r.hi) ? `about ${w(r.mid)}` : `${w(r.lo)} to ${w(r.hi)}`} ${u}</span><span class="n-rows">${esc(ex.name)}, if you go on like this. Now ${w(r.start)} ${u}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
  }
  ACT.weeks9 = el => { const id = el.dataset.id; A.closeSheet(); setTimeout(() => { A.go('exercise', { id }); setTimeout(() => { const t = $('.ex-tab[data-t="prog"], .ex-tab[data-t="progress"]'); if (t) t.click(); setTimeout(() => { const c = $('#rangeCard'); if (c) c.scrollIntoView({ block: 'center' }); }, 120); }, 120); }, 60); };

  // ---------------- 16 the search box understands words ----------------
  const SAY = ['upper chest, no bench', 'back with dumbbells', 'legs at home', 'biceps cable', 'abs without equipment']; let sayAt = Math.floor(Math.random() * SAY.length);
  const example = () => (on() ? `Try “${SAY[sayAt % SAY.length]}”` : '');

  const af = A.afterRender; let last = ''; A.afterRender = function (name) { const r = af ? af.apply(this, arguments) : undefined; if (name !== last) { last = name; if (name === 'library') sayAt++; } if (name === 'calories') setTimeout(firstHold, 1500); return r; };
  window.Small179 = { kinds, micBtn, canSay, firstSwipe, recap, behindRow, behind, weeks, example, SAY, hand, told, tell, showing: () => !!showing };
})();
