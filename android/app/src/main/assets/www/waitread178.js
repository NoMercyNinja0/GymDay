/* GymDay 1.78 · a meal photo taken without internet (waitread178.js; its styles are in dayline178.css).
   Since 1.27 such a photo could be kept and opened later from the Food tab (Store.meta.kcWait, on this phone only). Now:
   · it is read by itself as soon as the phone is online and GymDay is running, one after the other, each once; the AI's answer is kept with it;
   · the person is told: a message in the app with "Check it", or, while GymDay is behind another app, a notification; the Food tab has a dot;
   · on Android, when GymDay is closed, the phone itself says so once it is online again (WaitJob.java): a tap opens GymDay, which reads it at once; an iPhone reminds after an hour;
   · nothing is logged by itself: Check your meal opens as after any photo, for the time the photo was taken. It waits until it is checked or deleted.
   window.__wait178 = false, before the page loads: as in 1.77. */
(function () {
  'use strict';
  const A = window.App, S = window.Store; if (!A || !S || !window.Calories || window.__wait178 === false) return;
  const { ACT, esc } = A, M = S.meta, B = S.isAndroid ? window.Android : (window.__native || null), has = f => !!B && typeof B[f] === 'function', call = (f, ...a) => { try { return B[f](...a); } catch (e) { return undefined; } };
  const RD = () => window.Read, online = () => (window.__online != null ? !!window.__online : navigator.onLine !== false), waits = () => (Array.isArray(M.kcWait) ? M.kcWait : []), day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const NM = { b: 'breakfast', ms: 'snack', l: 'lunch', es: 'snack', d: 'dinner' }, meal = w => NM[w.meal] || 'meal', Cap = s => s[0].toUpperCase() + s.slice(1), and = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const names = w => { const L = ((w.read || {}).items || []).map(x => String((x && x.name) || '').trim()).filter(Boolean); return L.length > 3 ? `${L.slice(0, 2).join(', ')} and ${L.length - 2} more` : and(L); };
  const when = w => { const d = new Date(w.t), t = day0(Date.now()), x = day0(w.t), c = A.clockOf(d.getHours(), d.getMinutes(), 12); return x === t ? `today at ${c}` : x === day0(t - 1) ? `yesterday at ${c}` : `${A.fmtDate(w.t)} at ${c}`; };
  const keep = () => { try { S.saveMeta(); } catch (e) { /* the next one */ } }, redraw = () => { badge(); if (A.top().name === 'calories' || (A.top().name === 'days' && document.getElementById('kcWait'))) A.rerender(); };
  const photos = w => (w.pics || []).map(id => S.loadPhoto(id)).filter(Boolean).map((b, i) => ({ big: b, thumb: (i === 0 && S.loadPhoto(w.id + '-t')) || b }));

  // ---------------- reading, one after the other ----------------
  let busy = '', timer = 0, pause = 0;
  const MAXTRY = 3, next = () => waits().find(w => !w.read && !w.no && (w.n || 0) < MAXTRY && !(w.hold > Date.now()));
  const soon = ms => { clearTimeout(timer); timer = setTimeout(run, ms); };
  async function run() {
    clearTimeout(timer); if (busy || !waits().length || !online() || !RD() || !RD().bg || !RD().can()) return; const w = next(); if (!w) return;
    const pics = photos(w); if (!pics.length) { done(w.id); redraw(); soon(50); return; }          // (its picture is not on this phone any more)
    busy = w.id; redraw(); let r = null, err = null;
    try { r = await RD().bg(pics, w.meal || 'l'); } catch (e) { err = e || {}; } busy = '';
    if (!waits().includes(w)) { redraw(); soon(200); return; }          // (deleted meanwhile)
    if (r && r.read.items.length) { w.read = r.read; if (r.u5) w.u5 = r.u5; w.at = Date.now(); delete w.n; keep(); pause = 0; redraw(); tell(w); phone(); soon(400); return; }
    if (!err || err.status === 422 || err.aiNo) { w.no = (err && err.message) || 'GymDay couldn’t make out any food in this photo.'; w.at = Date.now(); keep(); redraw(); tell(w); phone(); soon(400); return; }
    if (err.offline || !online()) { pause = Math.min(Math.max(pause * 2, 30000), 900000); redraw(); soon(pause); return; }          // no internet after all: later, not counted
    if (err.status === 429) { w.hold = Date.now() + 3600000; w.why = err.message || ''; keep(); redraw(); return; }          // the day's reads are used up: again in an hour
    w.n = (w.n || 0) + 1; keep(); redraw(); pause = Math.min(Math.max(pause * 2, 60000), 1800000); soon(pause);
  }

  // ---------------- telling the person ----------------
  function tell(w) {
    const t = w.read ? `Your ${meal(w)} photo has been read` : `Your ${meal(w)} photo needs a look`, s = w.read ? `${names(w)}. Tap to check ${(w.read.items || []).length === 1 ? 'it' : 'them'}.` : 'GymDay couldn’t make out the food. Tap to type it, or to let it guess.';
    if (document.hidden) { if (has('tellNow')) call('tellNow', JSON.stringify({ id: 'read', title: t, text: s, to: 'waitread' })); return; }
    const N = window.Motion && window.Motion.note; if (N) N(t, 'Check it', () => open(w.id)); else window.toast(t + '. It’s on the Food tab');
  }
  // the phone's side: how many are still to be read, and whether there is internet. Without it the phone waits for it, and then wakes GymDay, or says so when it is closed
  let last = '';
  function phone() { if (!has('waitReads')) return; const L = waits().filter(w => !w.read && !w.no), o = L.length ? { n: L.length, on: online(), title: 'You’re back online', text: L.length === 1 ? `Tap to have your ${meal(L[0])} photo read.` : `Tap to have your ${L.length} meal photos read.`, late: L.length === 1 ? `Your ${meal(L[0])} photo is waiting to be read. Open GymDay when you’re online.` : `${L.length} meal photos are waiting to be read. Open GymDay when you’re online.` } : { n: 0 }, j = JSON.stringify(o); if (j === last) return; last = j; call('waitReads', j); }
  function badge() {
    const b = document.querySelector('.nav-btn[data-nav="calories"]'), n = waits().filter(w => w.read || w.no).length; let d = document.getElementById('foodDot'); if (!b || (!d && !n)) return;          // nothing waits: the bar stays as it is
    if (!d) { b.insertAdjacentHTML('beforeend', '<i class="ndot" id="foodDot"></i>'); d = document.getElementById('foodDot'); }
    d.classList.toggle('hidden', !n); if (n) b.setAttribute('aria-label', `Food, ${n === 1 ? 'a photo' : n + ' photos'} to check`); else b.removeAttribute('aria-label');
  }

  // ---------------- no internet when the photo is taken ----------------
  let Q = null;
  function offer(pics, o) {
    if (o && o.wait && waits().some(w => w.id === o.wait)) { window.toast('No internet just now. The photo keeps waiting'); redraw(); return; }
    const me = Q = { pics: pics.slice(0, 4), o: o || {} }, n = me.pics.length;
    A.openSheet(`<h2>No internet just now</h2><div class="sh8-strip sh8-${n} wr8-p">${me.pics.map((p, i) => `<div class="sh8-p"><img src="${p.big || p.thumb}" alt="Photo ${i + 1} of your meal"></div>`).join('')}</div>
      <p class="small mt12">GymDay can keep ${n > 1 ? 'these photos' : 'this photo'} and read ${n > 1 ? 'them' : 'it'} by itself once you’re online. You’ll get a notification when it’s ready to check.</p>
      <button type="button" class="btn primary block mt12" data-act="wrKeep">Keep ${n > 1 ? 'them' : 'it'} and read ${n > 1 ? 'them' : 'it'} later</button><button type="button" class="btn block mt8" data-act="wrType">Type the meal instead</button>`, null, () => { if (Q === me && !me.gone) { Q = null; const u = window.Motion && window.Motion.undoToast; if (u) u(n > 1 ? 'Photos not kept' : 'Photo not kept', () => offer(me.pics, me.o)); } });
  }
  ACT.wrKeep = () => {
    const me = Q; if (!me) return; const id = 'w' + S.uid(), ids = []; me.pics.forEach((p, i) => { if (S.savePhoto(`${id}-${i}`, p.big || p.thumb) !== false) ids.push(`${id}-${i}`); });
    if (!ids.length) { window.toast('There’s no room for the photo on this phone. Type the meal instead.'); return; }
    S.savePhoto(id + '-t', me.pics[0].thumb || me.pics[0].big); const F = window.Food, C = window.Calories, at = me.pics[0].at, t = me.o.t0 || (at > 0 && at <= Date.now() && Date.now() - at < 7 * 864e5 ? at : 0) || (C.stampFor ? C.stampFor() : Date.now());
    if (!Array.isArray(M.kcWait)) M.kcWait = []; M.kcWait.push({ id, t, meal: me.o.meal || (F && F.mealFor ? F.mealFor(t) : ''), out: !!me.o.out, place: me.o.place || '', pics: ids }); keep();
    me.gone = 1; Q = null; A.closeSheet(); window.toast('Kept. GymDay reads it when you’re back online'); phone(); redraw();
  };
  ACT.wrType = () => { const me = Q; if (!me) return; me.gone = 1; Q = null; A.closeSheet(); ACT.kcPhoto(null, null, Object.assign({}, me.o, { pics: me.pics, old: 1 })); };

  // ---------------- the photos on the Food tab ----------------
  const state = w => (w.read ? ['ok', `Ready to check: ${names(w)}`] : w.no ? ['no', 'GymDay couldn’t make out the food'] : busy === w.id ? ['', 'Being read now'] : !online() ? ['', 'Waiting for internet. It’s read by itself'] : w.hold > Date.now() ? ['', 'Today’s reads are used up. It’s read later'] : (w.n || 0) >= MAXTRY ? ['no', 'It couldn’t be read. Tap to try again or type it'] : ['', 'Read in a moment']);
  function card() {
    const L = waits(); if (!L.length) return ''; const n = L.filter(w => w.read).length;
    return `<div class="card" id="kcWait"><h3>${n === L.length ? (n === 1 ? 'A photo to check' : `${n} photos to check`) : L.length === 1 ? 'A meal photo is waiting' : `${L.length} meal photos are waiting`}</h3>
      ${L.map(w => { const th = S.loadPhoto(w.id + '-t'), s = state(w); return `<button type="button" class="wr8-r" data-act="kcWaitOpen" data-id="${esc(w.id)}">${th ? `<img class="kc-thumb" src="${th}" alt="">` : ''}<span class="grow"><b>${esc(Cap(meal(w)))}, ${esc(when(w))}</b><span class="wr8-s${s[0] ? ' ' + s[0] : ''}">${esc(s[1])}</span></span><span class="chev" aria-hidden="true">›</span></button>`; }).join('')}</div>`;
  }
  function open(id) {
    const w = waits().find(x => x.id === id); if (!w) return; const pics = photos(w); if (!pics.length) { done(w.id); window.toast('That photo is no longer on this phone'); redraw(); return; }
    if ((w.read || w.no) && RD() && RD().openRead) { A.closeSheet(); RD().openRead(pics, w.read, { meal: w.meal, t0: w.t, wait: w.id, u5: w.u5 }, w.read ? '' : w.no); return; }
    const on = online() && RD() && RD().can();
    A.openSheet(`<h2>${esc(Cap(meal(w)))} photo</h2><div class="sh8-strip sh8-${pics.length} wr8-p">${pics.map((p, i) => `<div class="sh8-p"><img src="${p.big}" alt="Photo ${i + 1} of your meal"></div>`).join('')}</div><p class="small mt12">${busy === w.id ? 'It is being read right now. You’ll hear when it’s ready.' : on ? `Taken ${esc(when(w))}. Reading it takes a few seconds.` : `Taken ${esc(when(w))}. It’s read by itself once you’re online, and you’ll get a notification.`}</p>
      ${on && busy !== w.id ? `<button type="button" class="btn primary block mt12" data-act="wrNow" data-id="${esc(w.id)}">Read it now</button>` : ''}<button type="button" class="btn block mt8" data-act="wrOld" data-id="${esc(w.id)}">Type the meal instead</button><button type="button" class="btn block danger mt8" data-act="wrDel" data-id="${esc(w.id)}">Delete this photo</button>`);
  }
  const old = ACT.kcWaitOpen; ACT.kcWaitOpen = el => open(el.dataset.id);
  ACT.wrOld = el => { A.closeSheet(); if (old) old(el); };
  ACT.wrNow = el => { const w = waits().find(x => x.id === el.dataset.id); if (!w) return; delete w.n; delete w.hold; keep(); A.closeSheet(); pause = 0; window.toast('Reading your photo'); const L = M.kcWait, i = L.indexOf(w); if (i > 0) { L.splice(i, 1); L.unshift(w); } run(); };
  ACT.wrDel = el => {
    const L = waits(), i = L.findIndex(x => x.id === el.dataset.id); if (i < 0) return; const w = L[i]; L.splice(i, 1); keep(); A.closeSheet(); redraw(); phone(); const wipe = () => { for (const p of (w.pics || []).concat(w.id + '-t')) S.deletePhoto(p); }, u = window.Motion && window.Motion.undoToast; let back = false;
    if (u) { u('Photo deleted', () => { back = true; if (!Array.isArray(M.kcWait)) M.kcWait = []; M.kcWait.splice(Math.min(i, M.kcWait.length), 0, w); keep(); redraw(); phone(); }); setTimeout(() => { if (!back) wipe(); }, 11000); } else wipe();
  };
  /** Checked and saved, or gone: the photo makes room. */
  function done(id) { const L = waits(), i = L.findIndex(x => x.id === id); if (i < 0) return; const w = L[i]; L.splice(i, 1); keep(); for (const p of (w.pics || []).concat(w.id + '-t')) S.deletePhoto(p); badge(); phone(); }

  // ---------------- when to look ----------------
  const back = () => { pause = 0; phone(); redraw(); soon(600); };
  window.addEventListener('online', back); window.addEventListener('offline', () => { phone(); if (waits().length) redraw(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) phone(); else if (waits().length) soon(500); });
  const res0 = window.appResume; window.appResume = () => { if (res0) res0(); if (waits().length) soon(500); };
  const after0 = A.afterRender; A.afterRender = n => { if (after0) after0(n); badge(); };
  const go0 = window.onShortcut; window.onShortcut = to => { if (to !== 'waitread') { if (go0) go0(to); return; } A.closeSheet(); if (ACT.openCalories) { A.reset('days'); ACT.openCalories(); } const w = waits().find(x => x.read) || waits().find(x => x.no); if (w) setTimeout(() => open(w.id), 250); else soon(100); };
  setTimeout(() => { badge(); if (waits().length) soon(1500); }, 1200); setInterval(() => { if (!document.hidden && !busy && next() && online()) soon(0); }, 60000);
  window.WaitRead178 = { offer, card, open, done, run, waits, state, badge, names, busy: () => busy };
})();
