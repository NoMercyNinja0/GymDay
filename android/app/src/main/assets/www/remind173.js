/* GymDay 1.73 · turning reminders on (remind173.js; its styles are in remind173.css). What the reminders say is the phone's (MealCheck.java, Wrap.java; Words.swift on iPhone) with the page's numbers (native.js, "r3").
   · on the first opening after the update, when the phone doesn't let GymDay notify: one page with what a reminder looks like, when they come, and one big button. On a new phone it comes
     after the first questions. Closed without a yes it is asked once more, two days later, and never again by itself;
   · 1.73.1: they come only on the days with nothing logged (native.js, "rq"), unless Every day is switched on;
   · Turn on: the phone's own question; where the phone doesn't ask any more, its settings page opens. After a no in the phone's question: one more line and the same button.
   window.__rem173 = false, before the page loads: reminders as in 1.72, and no question. window.__noAsk173 = true: the question never comes by itself (tests). */
(function () {
  'use strict';
  const A = window.App, S = window.Store, Nt = window.Native; if (!A || !S || !Nt || !Nt.R3 || !Nt.R3()) return;
  const { ACT, esc } = A, D = S.data, M = S.meta, DAY = 864e5, $ = s => document.querySelector(s), B = S.isAndroid ? window.Android : (window.__native || null);
  const has = f => !!B && typeof B[f] === 'function', call = (f, ...a) => { try { return B[f](...a); } catch (e) { return undefined; } }, N6 = window.N166, ic = (n, s, w) => (N6 && N6.ic ? N6.ic(n, s, w) : '');
  if (N6 && N6.icons && !N6.icons.bellRing) N6.icons.bellRing = '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M22 8c0-2.3-.8-4.3-2-6"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/>';          // Lucide (ISC)
  const off = () => has('notifAllowed') && call('notifAllowed') === false, gym = () => !window.Use || window.Use.gym(), food = () => !!(window.Calories && window.Calories.on && window.Calories.on()), clock = m => A.clockOf(Math.floor(m / 60), m % 60, 12);
  const kept = () => M.rem173 || {}, due = () => { const k = kept(); return !k.n || (k.n === 1 && Date.now() - k.t > 2 * DAY); };

  // ---------------- what a reminder looks like: two of them, in this person's words ----------------
  const dayName = () => { try { const wp = Nt.weekPlan && Nt.weekPlan(), id = wp && (wp.today || wp.next), d = (id && S.getDay(id)) || (window.Today && window.Today.nextDay && window.Today.nextDay()) || D.days[0]; return d && d.name ? String(d.name).slice(0, 24) : 'Push day'; } catch (e) { return 'Push day'; } };
  const note = (k, t, s, m) => `<span class="rm3-n ${k}"><i>${ic('dumbbell', 19, 2.2)}</i><b>${esc(t)}</b><small>${esc(clock(m))}</small><em>${esc(s)}</em></span>`;
  function preview() {
    const y = new Date(); y.setDate(y.getDate() - 2); const d = dayName(), since = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][y.getDay()];
    const a = food() ? [`Nothing logged since ${since}`, 'Type it, say it or take a photo.'] : [`${d} is still to do today`, 'Tap Start when you’re there.'], b = food() ? ['Nothing logged today', 'A photo of dinner is a good start.'] : ['Did you train today?', 'Adding a workout takes a minute.'];
    return `<div class="rm3-p" aria-hidden="true"><span class="rm3-b">${ic('bellRing', 26, 2)}</span>${note('a', a[0], a[1], Nt.at.meal())}${note('b', b[0], b[1], Nt.at.wrap())}</div>`;
  }
  /** Of the last three full days, those with nothing logged. */
  function missed() { const d0 = new Date(); d0.setHours(0, 0, 0, 0); let n = 0; for (let i = 1; i < 4; i++) { const f = new Date(d0); f.setDate(f.getDate() - i); const a = f.getTime(), z = a + DAY; if (!D.food.some(e => e.t >= a && e.t < z) && !D.sessions.some(s => s.start >= a && s.start < z)) n++; } return n; }

  // ---------------- the question ----------------
  let open = false, wait = null, again = false;
  function page(kind) {
    const t1 = `<b>${esc(clock(Nt.at.meal()))}</b>`, t2 = `<b>${esc(clock(Nt.at.wrap()))}</b>`, what = gym() && food() ? 'A meal or a workout' : gym() ? 'A workout' : 'A meal', n = missed();
    const [h, p] = kind === 'no' ? ['Reminders are still off', 'Your phone won’t let GymDay remind you yet, so a day can slip by without a word. Tap the button once more and choose <b>Allow</b>.']
      : kind === 'again' && n ? ['Don’t lose another day', `Nothing was logged on ${n} of the last 3 days. A short reminder at ${t1} or ${t2} would have caught that. Once you’ve logged, it stays quiet.`]
      : ['Turn on your reminders', `${what} is easy to forget. When nothing is logged, GymDay reminds you, at ${t1} or ${t2}. Once you’ve logged, it stays quiet.`];
    return `<div class="rm3">${preview()}<h2>${h}</h2><p class="rm3-t">${p}</p>${kind === 'no' ? '' : `<p class="rm3-s">Only about your own day, never ads. A short summary comes in the morning. Change the times or turn any of them off in Settings.</p>`}</div>
      <button type="button" class="btn primary block lg rm3-go" data-act="remOn">Turn on reminders</button><button type="button" class="n-link rm3-no" data-act="remNo">Not now</button>`;
  }
  function ask() {
    const k = kept(); again = !!k.n; M.rem173 = { n: (k.n || 0) + 1, t: Date.now(), v: '' }; S.saveMeta(); Remind.now = true;
    put(again ? 'again' : 'first');
  }
  function put(kind) { open = false; A.openSheet(page(kind), null, () => { if (!open) return; open = false; if (kept().v === '') { M.rem173.v = 'no'; S.saveMeta(); window.toast('You can turn them on in Settings, under Notifications'); } }); open = true; }
  ACT.remNo = () => { wait = null; A.closeSheet(); };

  /** The next one that is due, as "at 2:00 pm" or "tomorrow at 7:30 am". */
  function next() {
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), all = [['brief', Nt.on.brief()], ['meal', Nt.on.meal()], ['wrap', Nt.on.wrap()]].filter(x => x[1]).map(x => Nt.at[x[0]]()).sort((a, b) => a - b); if (!all.length) return '';
    const t = all.find(x => x > m + 1); return t != null ? `at ${clock(t)}` : `tomorrow at ${clock(all[0])}`;
  }
  function yes() {
    wait = null; if (M.rem173) M.rem173.v = 'yes'; else M.rem173 = { n: 1, t: Date.now(), v: 'yes' }; S.saveMeta();
    if (open) { open = false; A.closeSheet(); } if (Nt.changed) Nt.changed(); if (A.inSettings()) A.rerender();
    const n = next(); window.toast(!n ? 'Notifications are on' : Nt.everyDay && !Nt.everyDay() ? 'Reminders are on. Once you’ve logged, GymDay stays quiet' : `Reminders are on. The next one comes ${n}`);
  }
  function no() { const w = wait; wait = null; if (!open) return; if (w && w.last) { A.closeSheet(); return; } put('no'); }
  function turnOn(last) {
    wait = { t: Date.now(), last: !!last }; M.notifAsked = true; S.saveMeta();
    // they have just said yes to the two: a switch that was off is on again
    if (open) { let ch = false; for (const k of ['mealChk', 'wrap']) if (D.settings[k] === false) { delete D.settings[k]; ch = true; } if (ch) S.save(); }
    if (has('notifTurnOn')) call('notifTurnOn'); else call('notifAsk');
  }
  ACT.remOn = () => { if (wait && Date.now() - wait.t < 1000) return; turnOn(!!(open && $('.rm3 h2') && /still off/.test($('.rm3 h2').textContent))); };          // a double tap asks once
  ACT.notifFix = () => turnOn();          // the same way from Settings
  const perm0 = window.onNotifPerm;
  window.onNotifPerm = (ok, how) => {
    if (perm0) perm0(ok); if (ok && (wait || open)) { yes(); return; } if (!wait) return;
    if (how === 'settings') { wait.set = true; return; }          // the phone's page is open: the answer is there when they are back
    if (how == null && Date.now() - wait.t < 900 && has('notifOpen')) { wait.set = true; call('notifOpen'); return; }          // an iPhone asks once only: a no at once is its settings' no
    no();
  };
  const resume0 = window.appResume;
  window.appResume = () => {
    if (resume0) resume0(); start(); if (open && !wait && !off()) { yes(); return; }          // turned on in the phone's own settings meanwhile
    if (wait && wait.set) { let k = 0; const w = wait, see = () => { if (wait !== w) return; if (!off()) { yes(); return; } if (++k < 5) setTimeout(see, 350); else no(); }; setTimeout(see, 200); }
  };

  // ---------------- by itself: at once after the update; on a new phone after its first questions ----------------
  const ROOTS = ['days', 'workouts', 'calories', 'history', 'clubs', 'library'], sheetUp = () => { const s = $('#sheet'); return !!s && !s.classList.contains('hidden'); };
  const covered = () => { const h = $('#hello166'); return !!(h && !h.classList.contains('go') && h.getClientRects().length) || !!$('#wait:not(.gone), #lock, #lightbox, #aiAsk'); };
  const fresh = !M.toured && !S.hasData(); let quiet = 0, seen = false, timer = 0, till = 0;
  function look() {
    timer = 0; if (Remind.now || !due() || !off() || Date.now() > till) return;
    if (sheetUp()) seen = true;
    const free = !document.hidden && !D.active && !sheetUp() && !covered() && ROOTS.includes(A.top().name) && A.depth() === 1; quiet = free ? quiet || Date.now() : 0;
    // a new phone: what it is used for, the trainer and the tour come first (they open one after the other)
    const long = !fresh ? 250 : 1400, first = !fresh || (M.toured && (seen || S.hasData()));
    if (free && first && Date.now() - quiet >= long) { ask(); return; }
    timer = setTimeout(look, 200);
  }
  function start() { if (timer || window.__noAsk173 === true) return; till = Date.now() + 20 * 60000; quiet = 0; timer = setTimeout(look, 200); }
  const Remind = window.Remind173 = { now: false, ask, page, next, missed, due, off, turnOn };
  if (B) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), { once: true }); else start(); }
})();
