/* GymDay 1.75 (113) on Today. For someone in their first seven days: "Three things to try" (a meal photo, a workout, a club), each ticked when
   it is done, ✕ hides it for good. For someone who has used GymDay on three days or more: "How is GymDay so far?", three faces and a line if
   they like, at most once in 30 days and twice in all. The answer goes to GymDay's server with the app's version and Android or iPhone, and
   only the person who looks after GymDay reads it (Settings → Account → Feedback; no names there). Off: window.__first175 = false. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || window.__first175 === false) return;
  const { VIEWS, ACT, esc } = A, D = S.data, M = S.meta, st = () => D.settings, DAY = 864e5, { ic } = N, $ = s => document.querySelector(s), toast = m => window.toast(m), C = () => window.Cloud;
  const on = () => window.__calm !== false && window.__first175 !== false, today = () => new Date().toDateString();

  // ---------------------------------------------------------------- how long and how often it has been used
  let mk = '', mt = 0;
  function firstLog() { const k = [D.sessions.length, D.food.length, (D.body || []).length].join(); if (k !== mk) { mk = k; mt = Infinity; for (const l of [D.sessions, D.food, D.body || []]) for (const x of l) { const v = +(x.start || x.t) || 0; if (v > 15e11 && v < mt) mt = v; } } return mt; }
  function seen() { const d = today(), o = M.od5 || (M.od5 = { d: '', n: 0 }); if (!M.first5) M.first5 = Date.now(); if (o.d !== d) { o.d = d; o.n = (o.n || 0) + 1; S.saveMeta(); } }
  const since = () => Math.min(M.first5 || Date.now(), firstLog());
  function used() { const s = new Set(), t = Date.now() - 45 * DAY; for (const l of [D.sessions, D.food]) for (const x of l) { const v = +(x.start || x.t) || 0; if (v > t) s.add(new Date(v).toDateString()); } return Math.max(s.size, (M.od5 || {}).n || 0); }
  if (on()) seen(); document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) seen(); });

  // ---------------------------------------------------------------- three things to try
  function steps() {
    const U = window.Use, Ca = window.Calories, l = [], P = window.Posts171;
    if (Ca && Ca.on && Ca.on() && (!U || U.food())) l.push({ k: 'photo', i: 'camera', t: 'Take a photo of a meal', s: 'GymDay names the foods and counts them', done: D.food.some(f => f.src === 'ai') });
    if (!U || U.gym()) l.push({ k: 'workout', i: 'dumbbell', t: 'Start a workout', s: 'Log your sets as you train', done: D.sessions.length > 0 || !!D.active });
    if (C() && C().configured) l.push({ k: 'club', i: 'users', t: 'Join or make a club', s: 'See what your friends train', done: !!(P && P.inClub && P.inClub()) });
    return l;
  }
  const trying = () => on() && !st().try5 && Date.now() - since() < 7 * DAY;
  function tryCard() {
    if (!trying()) return ''; const l = steps(), n = l.filter(x => x.done).length; if (l.length < 2) return ''; if (n === l.length) { st().try5 = 1; setTimeout(() => S.save(true), 0); return ''; }
    return `<section class="card fw5" id="try175" aria-label="Things to try"><div class="fw5-h"><h2>${l.length === 3 ? 'Three' : 'Two'} things to try</h2><button type="button" class="n-ib" data-act="tryX" aria-label="Hide this for good">✕</button></div>${l.map(x => `<button type="button" class="fw5-r${x.done ? ' on' : ''}" data-act="tryGo" data-k="${x.k}"${x.done ? ' disabled' : ''}><span class="fw5-i">${x.done ? ic('check', 22, 2.4) : ic(x.i, 22, 1.9)}</span><span class="grow"><b>${x.t}</b><span class="fw5-s">${x.done ? 'Done' : x.s}</span></span>${x.done ? '' : ic('chevR', 20, 2, 'n-chev')}</button>`).join('')}</section>`;
  }
  ACT.tryX = () => { st().try5 = 1; S.save(true); A.rerender(); const U = window.Motion && window.Motion.undoToast; if (U) U('Hidden', () => { delete st().try5; S.save(true); A.rerender(); }); };
  ACT.tryGo = el => { const k = el.dataset.k; if (k === 'photo') { if (ACT.quickGo) ACT.quickGo({ dataset: { to: 'photo' } }); } else if (k === 'workout') { if (D.days.length && ACT.quickGo) ACT.quickGo({ dataset: { to: 'workout' } }); else A.setRoot('workouts'); } else A.setRoot('clubs'); };

  // ---------------------------------------------------------------- how is it so far?
  const FACE = { 3: ['Good', '<circle cx="12" cy="12" r="10"/><path d="M15 10V9M9 10V9M16.472 15a6 6 0 0 1-8.943 0"/>'], 2: ['Okay', '<circle cx="12" cy="12" r="10"/><path d="M15 10V9M9 10V9M8 16h8"/>'], 1: ['Not good', '<circle cx="12" cy="12" r="10"/><path d="M15 10V9M9 10V9M9 16a5 5 0 0 1 6 0"/>'] };
  const face = (v, z) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${FACE[v] ? FACE[v][1] : ''}</svg>`;
  let fb = { v: 0, say: '', st: '' }, off = false;
  function asking() {
    const c = C(), o = st().fb5 || {}; if (!on() || off || !c || !c.feedback || !c.signedIn || !c.signedIn() || D.active) return false; if (fb.st === 'sent') return true;
    if ((o.n || 0) >= 2 || (o.t && Date.now() - o.t < 30 * DAY) || Date.now() - since() < 3 * DAY || used() < 3) return false; if (trying() && steps().length > 1 && steps().some(x => !x.done)) return false;
    if (!M.fbAt5 || M.fbAt5 < (o.t || 0)) { M.fbAt5 = Date.now(); setTimeout(() => S.saveMeta(), 0); } if (Date.now() - M.fbAt5 > 7 * DAY) { asked(); return false; }          // a week on Today without an answer is an answer
    return true;
  }
  function asked() { const o = st().fb5 || {}; st().fb5 = { t: Date.now(), n: (o.n || 0) + 1 }; delete M.fbAt5; setTimeout(() => { S.saveMeta(); S.save(true); }, 0); }
  function askCard() {
    if (!asking()) return ''; if (fb.st === 'sent') return `<section class="card fb5" id="fb175" role="status"><div class="fb5-t">${face(3, 28)}<b>Thank you. That helps.</b></div></section>`;
    return `<section class="card fb5" id="fb175" aria-label="How is GymDay so far?"><div class="fw5-h"><h2>How is GymDay so far?</h2><button type="button" class="n-ib" data-act="fbX" aria-label="Not now">✕</button></div>
      <div class="fb5-f" role="group" aria-label="Your answer">${[3, 2, 1].map(v => `<button type="button" class="fb5-b${fb.v === v ? ' on' : ''}" data-act="fbFace" data-v="${v}" aria-pressed="${fb.v === v}">${face(v, 34)}<span>${FACE[v][0]}</span></button>`).join('')}</div>
      ${fb.v ? `<label class="lbl mt12" for="fbSay">${fb.v === 3 ? 'What do you like most?' : 'What would make it better?'} <span class="muted">(if you like)</span></label><textarea class="input" id="fbSay" rows="3" maxlength="300">${esc(fb.say)}</textarea>${fb.err ? `<p class="small mt8" role="alert">${esc(fb.err)}</p>` : ''}<button type="button" class="btn primary block mt12" id="fbGo" data-act="fbSend"${fb.st === 'go' ? ' disabled' : ''}>${fb.st === 'go' ? 'Sending…' : 'Send'}</button><p class="fb5-n">Goes to the person who looks after GymDay, with your app version and whether you use Android or iPhone.</p>` : ''}</section>`;
  }
  const paint = () => { const b = $('#fb175'), t = document.createElement('div'); t.innerHTML = askCard(); if (b && t.firstElementChild) b.replaceWith(t.firstElementChild); else if (A.top().name === 'days') A.rerender(); };
  document.addEventListener('input', e => { if (e.target && e.target.id === 'fbSay') fb.say = e.target.value; });
  ACT.fbFace = el => { fb.v = +el.dataset.v; fb.err = ''; paint(); const b = document.querySelector(`.fb5-b[data-v="${fb.v}"]`); if (b) b.focus({ preventScroll: true }); };
  ACT.fbX = () => { asked(); fb = { v: 0, say: '', st: '' }; A.rerender(); toast('All right. Send feedback is always there in Settings'); };
  ACT.fbSend = async () => {
    if (!fb.v || fb.st === 'go') return; const app = window.GYMDAY_APP || {}, os = window.webkit && window.webkit.messageHandlers ? 'iphone' : S.isAndroid ? 'android' : 'web'; fb.st = 'go'; fb.err = ''; paint();
    try { await C().feedback(fb.v, fb.say.trim(), `${app.name || ''} (${app.code || ''})`, os); asked(); fb = { v: 0, say: '', st: 'sent' }; paint(); }
    catch (e) { fb.st = ''; if (e && /^(PGRST202|42883)$/.test(String(e.code || ''))) { off = true; A.rerender(); return; } fb.err = e && e.offline ? 'No signal just now. Your words are still here: send them later.' : (e && e.message) || 'That didn’t go through. Try again.'; paint(); }
  };
  { const a0 = A.afterRender; A.afterRender = name => { if (a0) a0(name); if (name !== 'days' && fb.st === 'sent') fb.st = ''; }; }

  // ---------------------------------------------------------------- the answers, for the person who looks after GymDay
  let L = null, err = '', more = false, cnt = null, busy = false, at = 0;
  async function load(next) { if (busy) return; busy = true; try { const r = await C().feedbackList(next && L && L.length ? L[L.length - 1].id : null); L = next && L ? L.concat(r.items || []) : r.items || []; more = !!r.more; cnt = r.n || null; err = ''; } catch (e) { err = (e && e.message) || 'Couldn’t load the answers.'; } busy = false; at = Date.now(); if (A.top().name === 'feedback') A.rerender(); }
  VIEWS.feedback = {
    refresh() { load(); },
    html() {
      let h = '<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Feedback</h1><div class="sub">What people said about GymDay, newest first</div></div></div>';
      if (err) return h + `<div class="card"><p class="small">${esc(err)}</p><button class="btn sm mt12" data-act="fbAgain">Try again</button></div>`; if (!L) return h + `<div class="card">${A.skel(3)}</div>`;
      if (cnt) h += `<div class="card fb5-c">${[[3, cnt.good], [2, cnt.okay], [1, cnt.bad]].map(([v, n]) => `<div>${face(v, 26)}<b>${n || 0}</b><span>${FACE[v][0]}</span></div>`).join('')}</div>`; if (!L.length) return h + '<div class="card"><p class="small muted">No answers yet. GymDay asks after a few days of use.</p></div>';
      return h + `<div class="card fb5-l">${L.map(x => { const t = +new Date(x.at); return `<div class="fb5-a">${face(x.face, 26)}<div class="grow"><b>${FACE[x.face] ? FACE[x.face][0] : ''}</b>${x.say ? `<p>${esc(x.say)}</p>` : ''}<span class="fb5-n">${A.fmtDate(t)}, ${A.fmtClock(t)}${x.app ? ' · ' + esc(x.app) : ''}${x.os ? ' · ' + ({ android: 'Android', iphone: 'iPhone', web: 'website' }[x.os] || '') : ''}</span></div></div>`; }).join('')}</div>${more ? '<button class="btn block mt8" data-act="fbMore">Show more</button>' : ''}`;
    },
    mount() { if (!L && !err && !busy) load(); else if (L && Date.now() - at > 6e4 && L.length <= 30) load(); }
  };
  ACT.fbOpen = () => A.go('feedback'); ACT.fbAgain = () => { err = ''; L = null; A.rerender(); }; ACT.fbMore = () => load(true);

  window.First175 = { on, card: news => tryCard() || (news ? '' : askCard()),          // not beside the line about what is new
     steps, asking, used, since, reset: () => { fb = { v: 0, say: '', st: '' }; off = false; L = null; err = ''; at = 0; mk = ''; } };
})();
