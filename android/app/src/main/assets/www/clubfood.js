/* GymDay 1.48 (77): food in clubs. What club mates see of each other's food: who ate what on a day, each meal with its
   calories, protein, carbs and fat; meals put up with a photo; food challenges and the week's food board.
   Nothing about food is shared until the person says yes (one switch, also in Settings → Account). While it is off they can
   look, but are in no food challenge and not on the board. Weight, measurements and targets never go.
   Nobody is ranked by how little they ate: the board and the challenges count days (logged, protein reached, eaten well). */
(function () {
  const A = window.App, C = window.Cloud, S = window.Store, M = S.meta;
  if (!A || !C || !C.clubs || !C.clubs.food) return;
  const { $, esc, ACT } = A;
  const toast = m => window.toast(m);
  const undoToast = (m, undo) => (window.Motion && window.Motion.undoToast ? window.Motion.undoToast(m, undo) : toast(m));
  const Cal = () => window.Calories, F = () => window.Food, CU = () => window.CloudUI || {};
  const NW = () => window.__calm !== false;
  const num = v => { const n = +v; return isFinite(n) ? n : 0; };
  const n0 = v => Math.round(num(v)).toLocaleString('en-US');
  // 1.62 (A9): a club mate's numbers are only ever copied into your day as sane numbers: never below 0, calories at most 99,999 and each of
  // protein, carbs, fat and fibre at most 9,999 (a made-up post cannot put a huge or odd number into your totals)
  const cap = (v, hi) => { const n = typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? +v : 0; return isFinite(n) && n > 0 ? Math.min(hi, n) : 0; };
  const sane = x => ({ k: cap(x && x.k, 99999), p: cap(x && x.p, 9999), c: cap(x && x.c, 9999), f: cap(x && x.f, 9999), fib: cap(x && x.fib, 9999) });
  const g1 = v => { v = num(v); return v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10); };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const arr = v => (Array.isArray(v) ? v : []);
  const clean = s => (window.Safety ? window.Safety.clean(String(s == null ? '' : s)) : String(s == null ? '' : s));
  const soft = () => (CU().soft ? CU().soft() : A.rerender());
  const face = (id, name, at, cls) => (CU().face ? CU().face(id, name, at, cls) : '');
  const KINDS = () => CU().KINDS || [['clap', '👏'], ['fire', '🔥'], ['strong', '💪'], ['wow', '😮'], ['heart', '❤️']];
  const onClub = id => { const t = A.top(); return t.name === 'club' && (id == null || (t.params || {}).id === id); };
  const setBusy = (id, on, label) => { const b = $('#' + id); if (!b) return; if (on) { b.dataset.label = b.textContent; b.textContent = label; b.disabled = true; } else { if (b.dataset.label) b.textContent = b.dataset.label; b.disabled = false; } };
  const showErr = msg => { const e = $('#sheet .auth-err'); if (e) { e.textContent = msg; e.classList.remove('hidden'); try { e.scrollIntoView({ block: 'nearest' }); } catch (x) { /* old WebView */ } } else toast(msg); };
  const missing = e => !!(e && (e.code === 'PGRST202' || /Could not find the function|isn't set up yet/i.test(e.message || '')));
  const NO_SERVER = "Food in clubs isn't switched on yet: the GymDay server needs its update first.";
  const say = e => { if (missing(e)) { C.noFood = true; return NO_SERVER; } return (e && e.message) || 'Something went wrong'; };
  // 1.62: a tap that painted first and was refused: said in plain words, with Try again when trying again can help
  const fail = (e, retry) => { const m = say(e); if (A.failToast) A.failToast(Object.assign(new Error(m), { offline: e && e.offline, status: e && e.status }), retry); else toast(m); };

  // ---------------- days
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const today0 = () => (Cal() && Cal().foodToday ? Cal().foodToday() : midnight(Date.now()));     // before 4 am it is still yesterday's food day
  const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  const dk = t => C.dayKey(t);
  const keyT = k => { const p = String(k || '').slice(0, 10).split('-').map(Number); return new Date(p[0] || 2000, (p[1] || 1) - 1, p[2] || 1).getTime(); };
  const shortDate = t => { const d = new Date(t); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
  const dayName = t => { const t0 = today0(); return t === t0 ? 'Today' : t === addDays(t0, -1) ? 'Yesterday' : t === addDays(t0, 1) ? 'Tomorrow' : shortDate(t); };

  // ---------------- what is loaded: by club, day and week
  const TABS = [['meals', 'Meals'], ['challenges', 'Challenges'], ['board', 'Board']];
  let tab = 'meals', dayT = null, weekOff = 0, boardBy = 'days';
  const data = {}, tried = {}, errs = {};
  // 1.64 (server v1.20): who ate this too on a shared day's meals, by club|day: { 'owner|meal': { too, too_n, too_me } }; null = not known
  const ateMarks = {}; let ateOld = false;
  const ateKey = id => `${id}|${dk(theDay())}`;
  function loadAte(id) {
    if (ateOld || window.__v164 === false || !C.clubs.mealAteDay) return;
    const k = ateKey(id), who = () => (CU().ccUid ? CU().ccUid() : ''), u0 = who();
    C.clubs.mealAteDay(id, dk(theDay())).then(l => {
      if (who() !== u0) return; const m = {};
      for (const x of arr(l)) if (x && x.owner_id && x.meal) m[x.owner_id + '|' + x.meal] = x;
      ateMarks[k] = m; if (onClub(id)) soft();
    }).catch(e => { if (e && (e.code === 'PGRST202' || e.status === 404)) ateOld = true; });          // a server before v1.20: no faces
  }
  const ateOf = (id, owner, meal) => { const m = ateMarks[ateKey(id)]; return m ? m[owner + '|' + meal] || null : null; };
  // a day's meal as the server keeps it (trimmed, at most 20 letters), so the marks it sends back match
  const mealKey = m => Array.from(String((m && (m.m || m.t)) || '').trim()).slice(0, 20).join('');
  const theDay = () => (dayT == null ? today0() : dayT);
  const weekStart = off => { const d = new Date(today0()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 * (off || 0)); return d.getTime(); };
  const key = id => `${id}|${dk(theDay())}|${weekOff}`;
  function tidy(d) {
    d = d || {}; d.me = d.me || { food: 'none' };
    d.people = arr(d.people); d.board = arr(d.board); d.challenges = arr(d.challenges); d.posts = arr(d.posts);
    return d;
  }
  // 1.62: today's Food part of a club is kept on the phone (CloudUI.ccPut), so it shows at once next time; only for today and this week
  const keepNow = () => dayT == null && weekOff === 0;
  function dataNow(id) {
    const k = key(id);
    if (!data[k] && keepNow() && CU().ccGet) { const c = CU().ccGet('food', id, dk(today0())); if (c) data[k] = tidy(c); }
    return data[k];
  }
  function load(id, force) {
    const k = key(id); if (!force && Date.now() - (tried[k] || 0) < 12000) return;
    tried[k] = Date.now();
    const keep = keepNow(), day = dk(today0()), who = () => (CU().ccUid ? CU().ccUid() : ''), u0 = who();
    C.clubs.food(id, dk(theDay()), dk(weekStart(weekOff)), dk(today0()))
      .then(d => { if (who() !== u0) return; data[k] = tidy(d); errs[k] = ''; C.noFood = false; if (keep && CU().ccPut) CU().ccPut('food', id, data[k], day); if (onClub(id)) soft(); loadAte(id); })
      .catch(e => { if (who() !== u0) return; errs[k] = say(e); if (onClub(id)) soft(); });
  }
  const forget = () => { [data, tried, errs, ateMarks].forEach(o => Object.keys(o).forEach(k => delete o[k])); };      // 1.62: signed out, or someone else signed in
  const reload = id => { if (!id) return; Object.keys(tried).forEach(k => { if (k.indexOf(id + '|') === 0) tried[k] = 0; }); load(id, true); };
  const curId = () => { const t = A.top(); return t.name === 'club' ? (t.params || {}).id : null; };
  const cur = () => { const id = curId(); return id ? data[key(id)] || null : null; };
  const sharing = () => !!(C.foodOn && C.foodOn());

  // ---------------- photos of posted meals: fetched once, a few kept on the phone
  const PIC_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const picMem = {}, picGone = {}; let picWant = {}, picT = null;
  function picPrune() {
    const P = M.mealPics || {}, ids = Object.keys(P); if (ids.length <= 30) return;
    ids.sort((a, b) => P[a] - P[b]).slice(0, ids.length - 30).forEach(id => { S.deletePhoto('mp_' + id); delete P[id]; delete picMem[id]; });
  }
  function picGet(id, stamp) {
    if (!id || !stamp) return '';
    const P = M.mealPics || (M.mealPics = {});
    if (+P[id] === +stamp) { if (picMem[id] === undefined) picMem[id] = S.loadPhoto('mp_' + id) || ''; if (picMem[id] && PIC_OK.test(picMem[id])) return picMem[id]; }
    if (picGone[id] || !C.signedIn()) return '';
    picWant[id] = +stamp; clearTimeout(picT); picT = setTimeout(picFetch, 80);
    return '';
  }
  async function picFetch() {
    const w = picWant; picWant = {}; const ids = Object.keys(w); if (!ids.length || !C.signedIn()) return;
    const P = M.mealPics || (M.mealPics = {}); let got = false;
    for (let i = 0; i < ids.length; i += 6) {
      const part = ids.slice(i, i + 6); let r = null;
      try { r = await C.clubs.mealPhotos(part); } catch (e) { part.forEach(id => { picGone[id] = 1; }); continue; }
      part.forEach(id => { const d = r && r[id]; if (typeof d === 'string' && PIC_OK.test(d)) { S.savePhoto('mp_' + id, d); picMem[id] = d; P[id] = w[id]; got = true; } else picGone[id] = 1; });
    }
    if (got) { picPrune(); S.saveMeta(); soft(); }
  }

  // ---------------- the question, asked once: share my food with my clubs?
  const ICO = {
    ok: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    no: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6.5 6.5l11 11"/></svg>',
    lock: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
    share: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="M8 7.5L12 3.5l4 4"/><path d="M6 11.5v6.5a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6.5"/></svg>',
    cam: '<svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5a2 2 0 0 1 2-2h1.6l1.2-2h6.4l1.2 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.6" r="3.4"/></svg>',
    pic: '<svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.2"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l4.8-4.6 3.4 3.2 2.6-2.4 4.2 3.8"/></svg>',
  };
  let askAfter = null;
  function ask(after) {
    if (!C.signedIn() || !C.profile()) { toast('Choose your club name first (Clubs)'); return; }
    askAfter = after || null; M.foodAsked = 1; S.saveMeta();
    A.openSheet(`<h2>Share your food with your clubs?</h2>
      <p class="small muted">Club mates will see the meals you log, starting with today's: each food with its calories, protein, carbs and fat.</p>
      <div class="cf-yn mt12">
        <div class="cf-li ok">${ICO.ok}<div>You're in your clubs' <b>food challenges</b> and on the food board.</div></div>
        <div class="cf-li no">${ICO.no}<div>If you don't share, you <b>won't be included in the food challenges</b> of your clubs. You can still look at what others share.</div></div>
        <div class="cf-li">${ICO.lock}<div>Your weight, measurements and targets are never shared.</div></div>
      </div>
      <p class="xs dim mt12">You can change this any time in Settings → Account.</p>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="cfAskNo">Not now</button><button class="btn primary grow" id="cfAskYes" data-act="cfAskYes"${A.tok}>Share my food</button></div>`,
      null, () => { askAfter = null; if (A.top().name === 'setPage') setTimeout(() => { if ($('#sheet').classList.contains('hidden')) A.rerender(); }, 0); });
  }
  ACT.cfAsk = () => ask();
  ACT.cfAskNo = () => { askAfter = null; A.closeSheet(); toast("Not shared. You're not in food challenges; change it in Settings → Account."); if (onClub() || A.top().name === 'setPage') A.rerender(); };
  ACT.cfAskYes = async () => {
    const after = askAfter; setBusy('cfAskYes', true, 'Switching on…');
    try { await C.setFoodShare(true); }
    catch (e) { setBusy('cfAskYes', false); showErr(say(e)); return; }
    askAfter = null; A.closeSheet(); toast('Your food is shared with your clubs');
    const id = curId(); if (id) reload(id);
    A.rerender();
    if (after) setTimeout(after, 60);
  };
  // stopping: asked, because it takes everything out of the clubs at once
  ACT.cfStop = () => {
    A.openSheet(`<h2>Stop sharing your food?</h2><p class="small muted">Your meals, the meals you put up with a photo and your challenge days leave your clubs at once. You won't be included in their food challenges until you share again.</p>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="cfStopNo">Keep sharing</button><button class="btn danger grow" id="cfStopYes" data-act="cfStopYes"${A.tok}>Stop sharing</button></div>`, null, () => { if (A.top().name === 'setPage') A.rerender(); });
  };
  ACT.cfStopNo = () => { A.closeSheet(); A.rerender(); };
  ACT.cfStopYes = async () => {
    setBusy('cfStopYes', true, 'Stopping…');
    try { await C.setFoodShare(false); } catch (e) { setBusy('cfStopYes', false); showErr(say(e)); return; }
    A.closeSheet(); toast('Club mates no longer see your food'); const id = curId(); if (id) reload(id); A.rerender();
  };
  // Settings → Account: the row under "What club mates see of my workouts"
  const HINT = { all: "The meals you log, each food with its calories, protein, carbs and fat. Not your weight, measurements or targets.", none: "Nothing. You're not in your clubs' food challenges while this is off." };
  function accountRow(K) {
    const p = C.profile(), v = p && p.food === 'all' ? 'all' : 'none';
    if (C.noFood) return '';
    return `<div class="row" id="cfAcct">${K.tile('food')}<div class="grow">What club mates see of my food<div class="xs dim" id="cfHint">${p ? HINT[v] : 'Choose your name first.'}</div></div>${K.seg('foodShare', p ? v : '', [['none', 'Nothing'], ['all', 'My meals']], 'What club mates see of my food', { wide: true, off: !p })}</div>`;
  }
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'foodShare') return;
    if (t.value === 'all') { if (sharing()) return; ask(); } else { if (!sharing()) return; ACT.cfStop(); }
  });

  // ---------------- the club's Food part
  const SKEL = `<div class="skel" aria-label="Loading"><div class="sk card"><i class="w60"></i><i class="w90"></i><i class="w40"></i></div><div class="sk card"><i class="w50"></i><i class="w80"></i></div></div>`;
  const offCard = () => `<div class="card cf-off" id="cfOff"><div class="row"><div class="grow"><b>You're not sharing your food</b><div class="xs muted mt4">You can look, but you're not in the food challenges or on the board.</div></div><button class="btn sm primary" data-act="cfAsk">Share mine</button></div></div>`;
  let members = 0;
  function html(id, n) {
    const k = key(id), d = dataNow(id), err = errs[k]; members = +n || 0;
    let h = `<div class="chips club-sub" role="tablist" aria-label="Food in this club">${TABS.map(x => `<button class="chip ${tab === x[0] ? 'on' : ''}" role="tab" aria-selected="${tab === x[0]}" data-act="cfTab" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    if (!d) return h + (err ? `<div class="card"><p class="small muted">${esc(err)}</p><button class="btn block mt12" data-act="cfRetry">Try again</button></div>` : SKEL);
    if (d.me.food !== 'all') h += offCard();
    h += tab === 'challenges' ? challengesHtml(id, d) : tab === 'board' ? boardHtml(id, d) : mealsHtml(id, d);
    if (err) h += `<p class="xs dim">Showing what was loaded last. ${esc(err)}</p>`;
    return h;
  }
  function mount(id) {
    load(id);
    A.later(() => { if (!document.hidden && onClub(id)) load(id); }, 45000, true);
    // asked once, the first time someone who doesn't share opens a club's food (and only when the server knows about food)
    const d = dataNow(id);
    if (d && d.me.food !== 'all' && !M.foodAsked && NW() && window.__tips !== false && $('#sheet').classList.contains('hidden')) setTimeout(() => { if (onClub(id) && !M.foodAsked && $('#sheet').classList.contains('hidden')) ask(); }, 350);
  }
  const leave = () => { tab = 'meals'; dayT = null; weekOff = 0; boardBy = 'days'; };
  ACT.cfTab = el => { tab = el.dataset.v; window.scrollTo(0, 0); A.rerender(); };
  ACT.cfRetry = () => { const id = curId(); if (!id) return; errs[key(id)] = ''; load(id, true); A.rerender(); };
  ACT.cfDay = el => {
    const t0 = today0(), t = Math.max(addDays(t0, -60), Math.min(t0, addDays(theDay(), +el.dataset.d || 0)));
    dayT = t === t0 ? null : t; const id = curId(); if (id) tried[key(id)] = 0; A.rerender();
  };
  ACT.cfWeek = el => { weekOff = Math.max(-8, Math.min(0, weekOff + (+el.dataset.d || 0))); const id = curId(); if (id) tried[key(id)] = 0; A.rerender(); };

  // ---- Meals: who ate what on a day
  const macLine = o => `P ${g1(o.p != null ? o.p : o.protein)} g · C ${g1(o.c != null ? o.c : o.carbs)} g · F ${g1(o.f != null ? o.f : o.fat)} g`;
  function dayNav() {
    const t = theDay(), t0 = today0();
    return `<div class="row cf-nav"><button class="btn icon" data-act="cfDay" data-d="-1" aria-label="The day before" ${t <= addDays(t0, -60) ? 'disabled' : ''}>‹</button>
      <div class="grow cf-nav-t" aria-live="polite"><b>${dayName(t)}</b>${t >= addDays(t0, -1) ? ` <span class="xs muted">· ${shortDate(t)}</span>` : ''}</div>
      <button class="btn icon" data-act="cfDay" data-d="1" aria-label="The day after" ${t >= t0 ? 'disabled' : ''}>›</button></div>`;
  }
  function personRow(p, i) {
    const has = +p.n > 0 && arr(p.meals).length > 0;
    return `<div class="cf-row${has ? ' tap' : ''}"${has ? ` data-act="cfPerson" data-i="${i}" role="button" tabindex="0" aria-label="${esc(p.name)}: ${n0(p.kcal)} kcal, ${plural(arr(p.meals).length, 'meal')}. Open"` : ''}>${face(p.user_id, p.name, p.avatar_at)}
      <div class="grow" style="min-width:0"><div class="small ellipsis"><b>${esc(p.name)}</b>${p.me ? ' <span class="dim">(you)</span>' : ''}</div>
        <div class="xs muted">${has ? `${plural(arr(p.meals).length, 'meal')} · ${macLine(p)}` : 'Nothing logged yet'}</div></div>
      ${has ? `<div class="cf-kcal"><b>${n0(p.kcal)}</b><span>kcal</span></div><span class="chev">›</span>` : ''}</div>`;
  }
  function mealsHtml(id, d) {
    const ppl = d.people, any = ppl.some(p => +p.n > 0);
    let h = dayNav();
    h += `<div class="card cf-people" id="cfPeople">${ppl.length ? ppl.map(personRow).join('') + (any ? '' : `<p class="xs dim mt8">Nobody has logged food for ${dayName(theDay()).toLowerCase()} yet.</p>`)
      : `<p class="small muted">Nobody in this club shares their food yet.${d.me.food === 'all' ? '' : ' Be the first.'}</p>`}</div>`;
    if (ppl.length && members > ppl.length) h += `<p class="xs dim cf-who">${ppl.length} of ${members} club mates share their food.</p>`;
    h += `<h3 class="mt16 mb8">Shared with the club</h3>` + postsHtml(d);
    return h;
  }
  const itemRow = x => `<div class="cf-item"><div class="grow" style="min-width:0"><div class="small">${esc(x.n || 'Food')}</div>${x.a ? `<div class="xs dim">${esc(x.a)}</div>` : ''}</div>
    <div class="cf-item-n"><b>${n0(x.k)} kcal</b><span>${macLine(x)}</span></div></div>`;
  const totals = o => `<div class="cf-tot"><div><b>${n0(o.kcal)}</b><span>kcal</span></div><div><b>${g1(o.protein)} g</b><span>Protein</span></div><div><b>${g1(o.carbs)} g</b><span>Carbs</span></div><div><b>${g1(o.fat)} g</b><span>Fat</span></div></div>`;
  ACT.cfPerson = el => {
    const d = cur(), i = +el.dataset.i, p = d && d.people[i]; if (!p) return;
    const meals = arr(p.meals);
    A.openSheet(`<div class="row cf-ph">${face(p.user_id, p.name, p.avatar_at)}<div class="grow" style="min-width:0"><h2 class="ellipsis" style="margin:0">${esc(p.name)}${p.me ? ' <span class="dim small">(you)</span>' : ''}</h2><div class="xs muted">${dayName(theDay())} · ${shortDate(theDay())}</div></div></div>
      ${totals(p)}
      ${meals.map((m, j) => { const mk = ateOf(curId(), p.user_id, mealKey(m)); return `<div class="card cf-meal"><div class="row"><div class="grow"><b>${esc(m.t || 'Meal')}</b> <span class="xs muted">· ${n0(m.k)} kcal</span><div class="xs muted">${macLine(m)}</div></div>
        ${p.me ? '' : `<button class="btn sm" data-act="cfAte" data-src="day" data-i="${i}" data-j="${j}">I ate this too</button>`}</div>${mk ? `<div class="cf-too">${whoLine(mk.too, mk.too_n, 'cfWho', `data-k="day" data-i="${i}" data-j="${j}"`, 'Ate this too')}</div>` : ''}${arr(m.i).map(itemRow).join('')}</div>`; }).join('')}
      <button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };

  // ---- meals put up for the club
  const postWhen = p => { const t = new Date(p.at).getTime(); return isFinite(t) ? `${A.fmtDate(t)}, ${A.fmtClock(t)}` : ''; };
  // a meal put up for an earlier day says which day it was eaten
  const postDay = p => { if (!p.day || String(p.day).slice(0, 10) === dk(today0())) return ''; const t = keyT(p.day); return t === addDays(today0(), -1) ? ', yesterday' : `, ${shortDate(t)}`; };
  // the four numbers of a meal as small chips (P, C and F as on the Food tab; said in full for a screen reader)
  const macChips = (k, p, c, f) => `<div class="cf-mac" role="img" aria-label="${n0(k)} kcal, protein ${g1(p)} grams, carbs ${g1(c)} grams, fat ${g1(f)} grams"><span><b>${n0(k)}</b> kcal</span><span>P <b>${g1(p)} g</b></span><span>C <b>${g1(c)} g</b></span><span>F <b>${g1(f)} g</b></span></div>`;
  const postMacros = p => macChips(p.kcal, p.protein, p.carbs, p.fat);
  const rxTotal = p => { const rs = p.reactions || {}; return KINDS().reduce((a, k) => a + (+rs[k[0]] || 0), 0); };
  const whoLine = (...a) => (CU().whoLine ? CU().whoLine(...a) : '');
  const tooHtml = (p, i) => whoLine(p.too, p.too_n, 'cfWho', `data-k="too" data-i="${i}"`, 'Ate this too');
  function rxHtml(p, i) {
    const rs = p.reactions || {};
    const counts = KINDS().filter(k => +rs[k[0]] > 0).map(k => `<span class="rxc ${p.mine === k[0] ? 'on' : ''}">${k[1]} ${+rs[k[0]]}</span>`).join('');
    return `${whoLine(p.who, rxTotal(p), 'cfWho', `data-k="rx" data-i="${i}"`, 'Reacted')}${counts}${p.me ? '' : `<button class="rxb ${p.mine ? 'on' : ''}" data-act="cfReact" data-i="${i}">${p.mine ? 'Change' : '＋ React'}</button>`}<button class="rxb" data-act="cfComments" data-i="${i}">💬${+p.comments ? ' ' + (+p.comments) : ' Comment'}</button>${p.me ? '' : `<button class="rxb cf-ate" data-act="cfAte" data-src="post" data-i="${i}">I ate this too</button>`}`;
  }
  function postHtml(p, i) {
    if (window.Safety && window.Safety.away && window.Safety.away(p.id)) return '';          // 1.79: reported
    const pic = +p.photo_at ? picGet(p.id, +p.photo_at) : '', meal = String(p.meal || 'Meal');
    return `<div class="card cf-post" data-post="${esc(p.id)}">
      <div class="row">${face(p.owner_id, p.name, p.avatar_at)}<div class="grow" style="min-width:0"><div class="small ellipsis"><b>${esc(p.name)}</b>${p.me ? ' <span class="dim">(you)</span>' : ''} · ${esc(meal)}${esc(postDay(p))}</div><div class="xs muted">${postWhen(p)}</div></div>
        <button class="btn icon ghost" data-act="cfPostMenu" data-i="${i}" aria-label="More for this meal">⋯</button></div>
      ${+p.photo_at ? `<div class="cf-pic${pic ? '' : ' wait'}"${pic ? ` data-act="cfPicOpen" data-i="${i}" role="button" aria-label="Open the photo"` : ' role="img" aria-label="Loading the photo"'}>${pic ? `<img src="${esc(pic)}" alt="Photo of ${esc(p.name)}'s ${esc(meal.toLowerCase())}">` : ''}</div>` : ''}
      ${p.note ? `<p class="small cf-note">${esc(clean(p.note))}</p>` : ''}
      <div class="small cf-items" data-act="cfPostOpen" data-i="${i}" role="button" tabindex="0" aria-label="See each food">${arr(p.items).map(x => esc(x.n || 'Food')).join(' · ')}</div>
      ${postMacros(p)}
      <div class="rx" id="cfrx${i}">${rxHtml(p, i)}</div><div class="cf-too" id="cftoo${i}">${tooHtml(p, i)}</div></div>`;
  }
  const postsHtml = d => (d.posts.length ? d.posts.map(postHtml).join('')
    : `<div class="card cf-none"><p class="small muted">No meal has been put up yet. On the Food tab, tap ${ICO.share} on a meal to share it here, with a photo if you like.</p></div>`);
  ACT.cfPostOpen = el => {
    const d = cur(), i = +el.dataset.i, p = d && d.posts[i]; if (!p) return;
    A.openSheet(`<h2>${esc(p.name)} · ${esc(p.meal || 'Meal')}</h2><div class="xs muted">${postWhen(p)}</div>${totals(p)}
      <div class="card cf-meal">${arr(p.items).map(itemRow).join('')}</div>
      ${p.me ? '' : `<button class="btn primary block mt12" data-act="cfAte" data-src="post" data-i="${i}">I ate this too</button>`}<button class="btn block mt8" data-act="closeSheet">Close</button>`);
  };
  ACT.cfPicOpen = el => {
    const d = cur(), p = d && d.posts[+el.dataset.i], pic = p && picGet(p.id, +p.photo_at); if (!pic) return;
    A.openSheet(`<h2>${esc(p.name)} · ${esc(p.meal || 'Meal')}</h2><img class="cf-big" src="${esc(pic)}" alt="Photo of ${esc(p.name)}'s ${esc(String(p.meal || 'meal').toLowerCase())}">${p.note ? `<p class="small mt8">${esc(clean(p.note))}</p>` : ''}<button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  ACT.cfPostMenu = el => {
    const d = cur(), i = +el.dataset.i, p = d && d.posts[i], id = curId(); if (!p) return;
    const sum = `${p.meal || 'Meal'}: ${arr(p.items).map(x => x.n).join(', ')}`.slice(0, 280);
    A.openSheet(`<h2>${esc(p.name)} · ${esc(p.meal || 'Meal')}</h2><div class="menu">
      ${p.me ? `<button class="btn block danger" id="cfDownBtn" data-act="cfUnpost" data-i="${i}">Take it down</button>`
        : `<button class="btn block" data-act="ugcReport" data-k="meal" data-m="${esc(p.id)}" data-id="${esc(id || '')}" data-u="${esc(p.owner_id)}" data-n="${esc(p.name)}" data-b="${esc(sum)}">⚑&nbsp; Report this meal</button>`}
      <button class="btn block" data-act="closeSheet">Cancel</button></div>`);
  };
  ACT.cfUnpost = async el => {
    const d = cur(), p = d && d.posts[+el.dataset.i]; if (!p) return;
    setBusy('cfDownBtn', true, 'Taking it down…');
    try { await C.clubs.mealUnpost(p.id); } catch (e) { setBusy('cfDownBtn', false); toast(say(e)); return; }
    d.posts = d.posts.filter(x => x !== p); A.closeSheet(); toast('Taken down'); A.rerender(); reload(curId());
  };
  ACT.cfReact = el => {
    const d = cur(), p = d && d.posts[+el.dataset.i]; if (!p || p.me) return;
    A.openSheet(`<h2>React to ${esc(p.name)}'s ${esc(String(p.meal || 'meal').toLowerCase())}</h2><div class="rxpick">${KINDS().map(k => `<button class="${p.mine === k[0] ? 'on' : ''}" data-act="cfReactSet" data-i="${el.dataset.i}" data-k="${k[0]}" aria-label="${k[0]}">${k[1]}</button>`).join('')}</div>
      ${p.mine ? `<button class="btn block mt12" data-act="cfReactSet" data-i="${el.dataset.i}" data-k="">Take my reaction away</button>` : ''}<button class="btn block mt8" data-act="closeSheet">Cancel</button>`);
  };
  ACT.cfReactSet = async el => {
    const d = cur(), i = +el.dataset.i, p = d && d.posts[i]; if (!p || p.busy) return;
    const k = el.dataset.k || null; A.closeSheet(); p.busy = true;
    // 1.62: paint first. The new reaction shows at once; the server's answer replaces it, and a refusal puts the old one back
    const was = { r: Object.assign({}, p.reactions || {}), m: p.mine || null };
    const next = Object.assign({}, was.r);
    if (was.m && +next[was.m] > 0) next[was.m] = +next[was.m] - 1;
    if (k) next[k] = (+next[k] || 0) + 1;
    p.reactions = next; p.mine = k;
    const paint = () => { const box = $('#cfrx' + i); if (box && cur() === d) box.innerHTML = rxHtml(p, i); };
    paint();
    try { const r = await C.clubs.mealReact(p.id, k); p.reactions = (r && r.reactions) || {}; p.mine = (r && r.mine) || null; if (r && Array.isArray(r.who)) p.who = r.who; if (r && Array.isArray(r.too)) { p.too = r.too; p.too_n = +r.too_n || 0; p.too_me = !!r.too_me; } }
    catch (e) { p.reactions = was.r; p.mine = was.m; fail(e, () => ACT.cfReactSet(el)); }
    p.busy = false; paint();
  };
  // comments under a posted meal
  let cmt = null;
  const cmGone = new Set();             // 1.62 (12): your own comments hidden while their Undo is on (the server is told when it ends)
  function cmBody() {
    if (!cmt) return '';
    if (cmt.err) return `<p class="small muted">${esc(cmt.err)}</p>`;
    const pend = cmt.pend || [];                                                  // 1.62: sent, not confirmed yet: shown at the end, dimmed
    if (!cmt.list && !pend.length) return A.skel ? A.skel(2) : `<p class="small muted">Loading…</p>`;
    if (!(cmt.list || []).length && !pend.length) return `<p class="small muted">No comments yet.</p>`;
    const sf = window.Safety, shown = (cmt.list || []).concat(pend).filter(c => !(sf && (sf.isBlocked(c.user_id) || (sf.away && sf.away(c.id)))) && !cmGone.has(c.id));
    if (!shown.length) return `<p class="small muted">No comments yet.</p>`;
    return shown.map(c => { const t = new Date(c.at).getTime();
      return `<div class="cm${c.pending ? ' pending' : ''}">${face(c.user_id, c.name, c.avatar_at)}<div class="grow" style="min-width:0"><div class="xs muted"><b>${esc(c.name)}</b>${c.me ? ' (you)' : ''} · ${c.pending ? 'sending…' : `${A.fmtDate(t)}, ${A.fmtClock(t)}`}</div><div class="small cm-b">${esc(clean(c.body))}</div></div>${!c.me && sf ? `<button class="btn icon ghost" data-act="ugcReport" data-k="comment" data-m="${esc(c.id)}" data-u="${esc(c.user_id)}" data-n="${esc(c.name)}" data-b="${esc(String(c.body || '').slice(0, 300))}" aria-label="Report this comment">⚑</button>` : ''}${c.can_delete ? `<button class="btn icon ghost" data-act="cfCmDel" data-c="${esc(c.id)}" aria-label="Delete this comment">✕</button>` : ''}</div>`; }).join('');
  }
  const cmPaint = () => { const b = $('#cfCmList'); if (b) { b.innerHTML = cmBody(); b.scrollTop = b.scrollHeight; } };
  function cmSet(p, l) { if (!cmt || cmt.p !== p) return; cmt.list = arr(l); cmt.err = ''; p.comments = cmt.list.length; cmPaint(); }
  ACT.cfComments = el => {
    const d = cur(), p = d && d.posts[+el.dataset.i]; if (!p) return;
    cmt = { p, list: null, err: '' };
    A.openSheet(`<h2>${esc(p.name)} · ${esc(p.meal || 'Meal')}</h2><div id="cfCmList" class="cm-list">${cmBody()}</div>
      <div class="row mt12"><input class="input grow" id="cfCmIn" maxlength="300" placeholder="Write a comment" aria-label="Write a comment" enterkeyhint="send" autocomplete="off"><button class="btn primary" id="cfCmBtn" data-act="cfCmSend">Send</button></div>
      <div class="auth-err hidden" id="authErr"></div><button class="btn block mt12" data-act="closeSheet">Close</button>`,
      () => { $('#cfCmIn').addEventListener('keydown', e => { if (e.key === 'Enter') ACT.cfCmSend(); }); },
      () => { cmt = null; if (onClub()) A.rerender(); });
    C.clubs.mealComments(p.id).then(l => cmSet(p, l)).catch(e => { if (cmt && cmt.p === p) { cmt.err = say(e); cmPaint(); } });
  };
  let cmSeq = 0;
  ACT.cfCmSend = async () => {
    if (!cmt) return; const p = cmt.p, inp = $('#cfCmIn'), body = ((inp || {}).value || '').trim();
    if (!body) { if (!(cmt.pend || []).length) showErr('Write something first.'); return; }
    // 1.62: paint first: the comment is in the list at once; the server's list replaces it; a refusal puts the words back
    const me = C.user() || {}, prof = C.profile() || {};
    const tmp = { id: 'tmp' + (++cmSeq), me: true, pending: true, user_id: me.id, name: prof.name || 'You', body, at: new Date().toISOString() };
    (cmt.pend || (cmt.pend = [])).push(tmp); inp.value = ''; const eb = $('#authErr'); if (eb) eb.classList.add('hidden'); cmPaint();
    try { const l = await C.clubs.mealComment(p.id, body); if (cmt && cmt.p === p) { cmt.pend = (cmt.pend || []).filter(x => x !== tmp); cmSet(p, l); } }
    catch (e) {
      if (cmt && cmt.p === p) { cmt.pend = (cmt.pend || []).filter(x => x !== tmp); cmPaint(); const back = $('#cfCmIn'); if (back && !back.value) back.value = body; }
      showErr(say(e));
    }
  };
  ACT.cfCmDel = el => {
    if (!cmt) return; const p = cmt.p, cid = el.dataset.c;
    window.Motion.later('Comment removed', () => { cmGone.add(cid); cmPaint(); }, () => { cmGone.delete(cid); cmPaint(); },
      async () => { try { const l = await C.clubs.mealCommentDelete(cid); cmGone.delete(cid); cmSet(p, l); } catch (e) { cmGone.delete(cid); cmPaint(); throw new Error(say(e)); } });
  };

  // ---- 1.64: who reacted to a shared meal, and who ate it too
  ACT.cfWho = el => {
    const d = cur(), k = el.dataset.k, i = +el.dataset.i; if (!d || !CU().whoList) return;
    if (k === 'day') {
      const p = d.people[i], m = p && arr(p.meals)[+el.dataset.j]; if (!m) return;
      const mk = ateOf(curId(), p.user_id, mealKey(m)); if (!mk) return;
      A.openSheet(`<h2>Ate ${esc(p.name)}’s ${esc(String(m.t || 'meal').toLowerCase())} too</h2>${CU().whoList(mk.too, mk.too_n, false)}<button class="btn block mt12" data-act="closeSheet">Close</button>`);
      return;
    }
    const p = d.posts[i]; if (!p) return;
    const what = `${p.me ? 'your' : esc(p.name) + '’s'} ${esc(String(p.meal || 'meal').toLowerCase())}`;
    if (k === 'too') A.openSheet(`<h2>Ate ${what} too</h2>${CU().whoList(p.too, p.too_n, false)}<button class="btn block mt12" data-act="closeSheet">Close</button>`);
    else A.openSheet(`<h2>Reacted to ${what}</h2>${CU().whoList(p.who, rxTotal(p), true)}<button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  // ---- "I ate this too": a club mate's meal into my own day
  let ate = null;
  function ateSheet() {
    const MEALS = F() ? F().MEALS : [], T = ate.items.reduce((a, x) => { const q = sane(x); a.k += q.k; a.p += q.p; a.c += q.c; a.f += q.f; return a; }, { k: 0, p: 0, c: 0, f: 0 }), keep = ate;      // (drawn again after a choice: the sheet before it closes first and would forget this)
    A.openSheet(`<h2>I ate this too</h2><p class="small muted">${esc(ate.items.map(x => String(x.n == null ? '' : x.n)).join(', ').slice(0, 160))} · ${n0(T.k)} kcal · protein ${n0(T.p)} g · carbs ${n0(T.c)} g · fat ${n0(T.f)} g. It goes into today, with ${esc(ate.who)}'s numbers; change the amounts after if yours were different.</p>
      <label class="lbl mt12" id="cfAteL">Which meal?</label><div class="chips" role="radiogroup" aria-labelledby="cfAteL" style="flex-wrap:wrap;overflow:visible;margin:0;padding:0">${MEALS.map(m => `<button class="chip ${ate.meal === m[0] ? 'on' : ''}" role="radio" aria-checked="${ate.meal === m[0]}" data-act="cfAteMeal" data-v="${m[0]}">${esc(m[1])}</button>`).join('')}</div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="cfAteGo">Add to my day</button></div>`, null, () => { ate = null; });
    ate = keep;
  }
  ACT.cfAte = el => {
    const d = cur(); if (!d || !Cal() || !F()) return;
    let items = [], who = '', meal = '', mark = null;
    if (el.dataset.src === 'post') { const p = d.posts[+el.dataset.i]; if (!p) return; items = arr(p.items); who = p.name; meal = String(p.meal || ''); mark = { post: p.id }; }
    else { const p = d.people[+el.dataset.i], m = p && arr(p.meals)[+el.dataset.j]; if (!m) return; items = arr(m.i); who = p.name; meal = String(m.m || m.t || ''); mark = { owner: p.user_id, day: dk(theDay()), meal: mealKey(m), club: curId() }; }
    items = items.filter(x => x && (x.n || num(x.k) > 0)); if (!items.length) { toast('There is nothing in that meal'); return; }
    if (window.Use && !window.Use.food()) { toast('Food is hidden on this phone. Settings → I use GymDay for'); return; }
    const MEALS = F().MEALS, byKey = MEALS.find(m => m[0] === meal), byName = MEALS.find(m => m[1].toLowerCase() === meal.toLowerCase());
    ate = { items, who: who || 'their', meal: (byKey || byName || [F().mealAt ? F().mealAt(Date.now()) : 'l'])[0], mark };
    ateSheet();
  };
  ACT.cfAteMeal = el => { if (!ate) return; ate.meal = el.dataset.v; ateSheet(); };
  ACT.cfAteGo = () => {
    if (!ate) return; const a = ate, t0 = today0(), t = F().stampMeal ? F().stampMeal(a.meal, t0) : Date.now(), made = [];
    a.items.forEach((x, i) => { const q = sane(x); made.push(Cal().addFood({ name: String(x.n || 'Food').slice(0, 80), kcal: q.k, p: q.p, c: q.c, f: q.f, fib: q.fib, per: x.a ? String(x.a).slice(0, 40) : '', meal: a.meal, src: 'club', t: t + i })); });
    const kcal = made.reduce((s, e) => s + num(e.kcal), 0), nm = (F().MEALS.find(m => m[0] === a.meal) || ['', 'your day'])[1].toLowerCase();
    ate = null; A.closeSheet();
    markAte(a.mark, true);          // 1.64 (server v1.20): club mates see who ate it too
    undoToast(`Added to ${nm}: ${n0(kcal)} kcal`, () => { const D = S.data; made.forEach(e => { const i = D.food.indexOf(e); if (i >= 0) D.food.splice(i, 1); }); S.save(true); markAte(a.mark, false); A.rerender(); });
  };
  // 1.64: keep "I ate this too" on the server (and take it back with Undo); the answer brings the faces. A server before v1.20, or a
  // meal no longer shared: the food is in the day all the same, and nothing else is said
  function markAte(mark, on) {
    if (!mark || ateOld || window.__v164 === false || !C.clubs.mealAte || !C.signedIn()) return;
    C.clubs.mealAte(mark.post, mark.owner, mark.day, mark.meal, on).then(r => {
      if (!r || typeof r !== 'object') return;
      if (mark.post) {
        const d = cur(), i = d ? d.posts.findIndex(x => x.id === mark.post) : -1; if (i < 0) return; const p = d.posts[i];
        if (Array.isArray(r.too)) { p.too = r.too; p.too_n = +r.too_n || 0; p.too_me = !!r.too_me; }
        if (Array.isArray(r.who)) p.who = r.who;
        const box = $('#cftoo' + i); if (box) box.innerHTML = tooHtml(p, i);
      } else if (mark.club) {
        const k = `${mark.club}|${mark.day}`; ateMarks[k] = ateMarks[k] || {}; ateMarks[k][mark.owner + '|' + mark.meal] = r;
        if (onClub(mark.club)) soft();
      }
    }).catch(e => { if (e && (e.code === 'PGRST202' || e.status === 404)) ateOld = true; });
  }

  // ---- Challenges
  const RULES = {
    log: ['Log every day', 'Counts by itself on each day you log your food', 'days logged'],
    protein: ['Hit your protein', 'Counts by itself on each day you reach your own protein target', 'protein days'],
    healthy: ['Eat healthy', "Counts by itself when little of the day's food is food to limit (the Healthy check)", 'healthy days'],
    nored: ['No junk food', 'Counts by itself when nothing that day is a food to limit (the Healthy check)', 'clean days'],
    own: ['Your own', 'You name it; everyone ticks their own days', 'days'],
  };
  const BAD_TITLE = /(\bfast(s|ing|ed)?\b(?! ?-?food)|starv|\bskip(s|ping|ped)? (a |the |my |your )?(meals?|breakfast|lunch|dinner|food|eating)|water only|only water|\bpurg|detox|cleanse|\blos(e|ing)\b|weight ?loss|eat(ing)? (less|nothing)|one meal a day|\bomad\b|\bno (food|meals?|dinner|lunch|breakfast)\b|kcal|calorie|\d ?kgs?\b|\d ?lbs?\b)/i;
  const bar = (v, max, me) => `<div class="cf-bar${me ? ' me' : ''}"><div style="width:${Math.max(0, Math.min(100, max > 0 ? 100 * v / max : 0)).toFixed(0)}%"></div></div>`;
  function challengeCard(ch, i, d) {
    const t0 = today0(), st = keyT(ch.start), en = keyT(ch.end), days = Math.max(1, +ch.days || 1), rule = RULES[ch.rule] || RULES.own;
    const soon = st > t0, over = en < t0, dayNo = Math.min(days, Math.round((t0 - st) / 864e5) + 1);
    const state = soon ? `Starts ${dayName(st).toLowerCase()}` : over ? `Finished ${dayName(en).toLowerCase()}` : `Day ${dayNo} of ${days}`;
    const ppl = arr(ch.people), me = ppl.find(x => x.me), mine = me ? +me.value || 0 : 0, own = ch.rule === 'own';
    const tk = dk(t0), ticked = arr(ch.ticked).indexOf(tk) >= 0, canTick = own && !soon && !over && d.me.food === 'all';
    const rows = ppl.slice(0, 6).map(x => `<div class="cf-cp${x.me ? ' me' : ''}"><div class="grow" style="min-width:0"><div class="row" style="gap:6px"><span class="small ellipsis grow">${esc(x.name)}${x.me ? ' <span class="dim">(you)</span>' : ''}</span><span class="xs muted">${+x.value || 0} of ${days}</span></div>${bar(+x.value || 0, days, x.me)}</div></div>`).join('');
    return `<div class="card cf-ch" data-ch="${esc(ch.id)}"><div class="row"><div class="grow" style="min-width:0"><div class="title ellipsis">${esc(clean(ch.title))}</div><div class="xs muted mt4">${state} · started by ${esc(ch.by || 'someone')}</div></div>
        ${ch.can_end ? `<button class="btn icon ghost" data-act="cfChMenu" data-i="${i}" aria-label="More for this challenge">⋯</button>` : ''}</div>
      <div class="xs dim mt4">${esc(own ? 'Everyone ticks their own days' : rule[1])}</div>
      ${canTick ? `<button class="btn ${ticked ? '' : 'primary'} block mt12 cf-tick" data-act="cfTick" data-i="${i}" aria-pressed="${ticked}">${ticked ? `${ICO.ok} Done today · undo` : 'I did it today'}</button>` : ''}
      <div class="mt12">${rows || `<p class="xs dim">${soon ? 'Nobody has a day yet: it has not started.' : 'Nobody who shares their food is in it yet.'}</p>`}</div>
      ${ppl.length > 6 ? `<div class="xs dim mt4">and ${ppl.length - 6} more</div>` : ''}
      ${d.me.food !== 'all' ? `<p class="xs dim mt8">You're not in this challenge: you don't share your food.</p>` : !own && !soon && !over && ch.rule === 'protein' && !mine ? `<p class="xs dim mt8">Your protein target comes from your food target (Food tab), or from your weight.</p>` : ''}</div>`;
  }
  // 1.63 (spec 5): while no food challenge is running, "This week's idea": one of three ready-made ones, a different one each week.
  // "Use it" opens the new-challenge sheet with that kind picked; nothing starts until Start challenge. Nothing here is about eating less.
  const IDEAS = [
    ['protein', 'Reach your protein on 4 days', 'Counts by itself on each day you reach your own protein target.'],
    ['log', 'Log your food every day', 'Counts by itself on each day you log your food.'],
    ['healthy', 'Eat well on 4 days', 'Counts by itself on each day your food passes the Healthy check.'],
  ];
  const ideaNo = () => Math.floor(weekStart(0) / 604800000) % 3;
  function ideaCard(running) {
    if (window.__v163 === false || running > 0) return '';
    const it = IDEAS[ideaNo()];
    return `<div class="card idea163 mt12" data-idea="${it[0]}"><div class="k2">This week's idea</div><div class="title mt4">${esc(it[1])}</div>
      <div class="small muted mt4">${esc(it[2])} It runs for a week.</div>
      <button class="btn primary block mt12" data-act="cfChIdea" data-v="${it[0]}" aria-label="Use it, this week's idea">Use it</button></div>`;
  }
  function challengesHtml(id, d) {
    const list = d.challenges, running = list.filter(ch => keyT(ch.end) >= today0()).length;
    let h = list.length ? list.map((ch, i) => challengeCard(ch, i, d)).join('')
      : `<div class="empty cf-empty"><div class="big">🥗</div><h2>No food challenge yet</h2><p>Start one with your club: log your food every day for a week, hit your protein, or make up your own.</p></div>`;
    h += ideaCard(running);
    h += `<button class="btn ${list.length ? '' : 'primary '}block mt12" data-act="cfChNew" ${running >= 3 ? 'disabled' : ''}>+ New food challenge</button>`;
    if (running >= 3) h += `<p class="xs dim mt8">A club runs 3 food challenges at most. End one to start another.</p>`;
    h += `<p class="xs dim mt12">Challenges count days, never how little anyone ate.</p>`;
    return h;
  }
  let nc = null;
  // 1.64 (1.62's 8 on this form): two steps joined by a line, what the challenge is and then when it runs; window.__v164 === false keeps
  // the one sheet. nc.step: 0 or 1.
  const NCSTEP = ['What', 'When'];
  function ncSheet() {
    if (window.__v164 !== false) { ncSteps(); return; }
    const keep = nc;
    const opt = (v, r) => `<div class="opt ${nc.rule === v ? 'on' : ''}" data-act="cfChRule" data-v="${v}" role="radio" aria-checked="${nc.rule === v}" tabindex="0"><div class="rd"></div><div class="grow"><div class="title">${r[0]}</div><div class="small muted mt4">${esc(r[1])}</div></div></div>`;
    const chip = (act, v, t, on) => `<button class="chip ${on ? 'on' : ''}" role="radio" aria-checked="${!!on}" data-act="${act}" data-v="${v}">${t}</button>`;
    A.openSheet(`<h2>New food challenge</h2><div role="radiogroup" aria-label="Kind of challenge">${Object.keys(RULES).map(k => opt(k, RULES[k])).join('')}</div>
      ${nc.rule === 'own' ? `<div class="mt12">${A.fl({ id: 'cfChTitle', label: 'Name it', value: nc.title, ph: 'e.g. Fruit every day', attrs: 'maxlength="60" enterkeyhint="done" autocomplete="off"' })}</div>` : ''}
      <label class="lbl mt12" id="cfChLenL">How long?</label><div class="chips cf-chips" role="radiogroup" aria-labelledby="cfChLenL">${[3, 7, 14, 30].map(n => chip('cfChLen', n, n === 7 ? 'A week' : n + ' days', nc.days === n)).join('')}</div>
      <label class="lbl mt8" id="cfChStL">Starts</label><div class="chips cf-chips" role="radiogroup" aria-labelledby="cfChStL">${chip('cfChStart', 0, 'Today', nc.start === 0)}${chip('cfChStart', 1, 'Tomorrow', nc.start === 1)}</div>
      <p class="xs dim mt8">Only club mates who share their food are counted.</p>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="cfChGo" data-act="cfChGo">Start challenge</button></div>`,
      null, () => { nc = null; });
    nc = keep;
  }
  function ncSteps() {
    const keep = nc, st = nc.step === 1 ? 1 : 0;
    const opt = (v, r) => `<div class="opt ${nc.rule === v ? 'on' : ''}" data-act="cfChRule" data-v="${v}" role="radio" aria-checked="${nc.rule === v}" tabindex="0"><div class="rd"></div><div class="grow"><div class="title">${r[0]}</div><div class="small muted mt4">${esc(r[1])}</div></div></div>`;
    const chip = (act, v, t, on) => `<button class="chip ${on ? 'on' : ''}" role="radio" aria-checked="${!!on}" data-act="${act}" data-v="${v}">${t}</button>`;
    const head = `<h2>New food challenge</h2>${A.steps162 ? A.steps162('foodch', st, 2, NCSTEP) : ''}`;
    if (st === 0) {
      A.openSheet(`${head}<div role="radiogroup" aria-label="Kind of challenge">${Object.keys(RULES).map(k => opt(k, RULES[k])).join('')}</div>
        ${nc.rule === 'own' ? `<div class="mt12">${A.fl({ id: 'cfChTitle', label: 'Name it', value: nc.title, ph: 'e.g. Fruit every day', attrs: 'maxlength="60" enterkeyhint="done" autocomplete="off"' })}</div>` : ''}
        <div class="auth-err hidden" id="authErr"></div>
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="cfChNext" data-act="cfChNext">Next</button></div>`,
        null, () => { nc = null; });
    } else {
      const title = nc.rule === 'own' ? clean(String(nc.title || '').replace(/\s+/g, ' ').trim()) : RULES[nc.rule][0];
      A.openSheet(`${head}<div class="ch164-sum"><div class="small"><b>${esc(title)}</b></div><div class="xs muted">${esc(RULES[nc.rule][1])}</div></div>
        <label class="lbl mt12" id="cfChLenL">How long?</label><div class="chips cf-chips" role="radiogroup" aria-labelledby="cfChLenL">${[3, 7, 14, 30].map(n => chip('cfChLen', n, n === 7 ? 'A week' : n + ' days', nc.days === n)).join('')}</div>
        <label class="lbl mt8" id="cfChStL">Starts</label><div class="chips cf-chips" role="radiogroup" aria-labelledby="cfChStL">${chip('cfChStart', 0, 'Today', nc.start === 0)}${chip('cfChStart', 1, 'Tomorrow', nc.start === 1)}</div>
        <p class="xs dim mt8">Only club mates who share their food are counted.</p>
        <div class="auth-err hidden" id="authErr"></div>
        <div class="row mt16"><button class="btn grow" data-act="cfChBack">Back</button><button class="btn primary grow" id="cfChGo" data-act="cfChGo">Start challenge</button></div>`,
        null, () => { nc = null; });
    }
    nc = keep;
  }
  // the name of your own challenge is checked before the second step
  function ncTitleBad() {
    if (nc.rule !== 'own') return '';
    const title = clean(String(nc.title || '').replace(/\s+/g, ' ').trim());
    if (!title) return 'Give the challenge a name.';
    if (BAD_TITLE.test(title)) return 'Food challenges are about eating well, not eating less. Word it another way, or pick a ready-made one.';
    return '';
  }
  ACT.cfChNext = () => { if (!nc) return; ncKeep(); const bad = ncTitleBad(); if (bad) { A.fieldErr('cfChTitle', bad); return; } nc.step = 1; ncSheet(); };
  ACT.cfChBack = () => { if (!nc) return; nc.step = 0; ncSheet(); if (nc && nc.rule === 'own') { const t = $('#cfChTitle'); if (t) t.focus(); } };
  const ncKeep = () => { const t = $('#cfChTitle'); if (t && nc) nc.title = t.value; };
  ACT.cfChNew = () => {
    if (!sharing()) { ask(() => ACT.cfChNew()); return; }
    nc = { rule: 'log', title: '', days: 7, start: 0, step: 0 }; if (A.stepsEnd162) A.stepsEnd162('foodch'); ncSheet();
  };
  ACT.cfChIdea = el => {
    const k = el && el.dataset ? el.dataset.v : ''; if (!RULES[k] || k === 'own') return;
    if (!sharing()) { ask(() => ACT.cfChIdea({ dataset: { v: k } })); return; }
    nc = { rule: k, title: '', days: 7, start: 0, step: 0 }; if (A.stepsEnd162) A.stepsEnd162('foodch'); ncSheet();
  };
  ACT.cfChRule = el => { if (!nc) return; ncKeep(); nc.rule = el.dataset.v; ncSheet(); if (nc.rule === 'own') { const t = $('#cfChTitle'); if (t) t.focus(); } };
  ACT.cfChLen = el => { if (!nc) return; ncKeep(); nc.days = +el.dataset.v || 7; ncSheet(); };
  ACT.cfChStart = el => { if (!nc) return; ncKeep(); nc.start = +el.dataset.v || 0; ncSheet(); };
  ACT.cfChGo = async () => {
    if (!nc) return; ncKeep(); const id = curId(); if (!id) return;
    const title = nc.rule === 'own' ? clean(nc.title.replace(/\s+/g, ' ').trim()) : RULES[nc.rule][0];
    if (!title) { A.fieldErr('cfChTitle', 'Give the challenge a name.'); return; }
    if (BAD_TITLE.test(title)) { A.fieldErr('cfChTitle', 'Food challenges are about eating well, not eating less. Word it another way, or pick a ready-made one.'); return; }
    setBusy('cfChGo', true, 'Starting…');
    try { await C.clubs.foodChallengeNew(id, title, nc.rule, nc.days, dk(addDays(today0(), nc.start))); }
    catch (e) { setBusy('cfChGo', false); showErr(say(e)); return; }
    nc = null; A.closeSheet(); toast('Challenge started'); tab = 'challenges'; reload(id); A.rerender();
  };
  ACT.cfChMenu = el => {
    const d = cur(), ch = d && d.challenges[+el.dataset.i]; if (!ch) return;
    A.openSheet(`<h2>${esc(clean(ch.title))}</h2><p class="small muted">Ending it takes it away for everyone in the club.</p><div class="row mt16"><button class="btn grow" data-act="closeSheet">Keep it</button><button class="btn danger grow" id="cfChEnd" data-act="cfChEnd" data-i="${el.dataset.i}">End challenge</button></div>`);
  };
  ACT.cfChEnd = async el => {
    const d = cur(), ch = d && d.challenges[+el.dataset.i]; if (!ch) return;
    setBusy('cfChEnd', true, 'Ending…');
    try { await C.clubs.foodChallengeEnd(ch.id); } catch (e) { setBusy('cfChEnd', false); toast(say(e)); return; }
    d.challenges = d.challenges.filter(x => x !== ch); A.closeSheet(); toast('Challenge ended'); A.rerender(); reload(curId());
  };
  ACT.cfTick = async el => {
    const d = cur(), ch = d && d.challenges[+el.dataset.i]; if (!ch || ch.busy) return;
    const k = dk(today0()), was = arr(ch.ticked).indexOf(k) >= 0; ch.busy = true;
    // 1.62: paint first: the tick (and my count) change at once; a refusal puts them back
    const mine = () => arr(ch.people).find(x => x.me), wasT = arr(ch.ticked).slice(), wasV = mine() ? +mine().value || 0 : 0;
    ch.ticked = was ? wasT.filter(x => x !== k) : wasT.concat([k]);
    if (mine()) mine().value = Math.max(0, wasV + (was ? -1 : 1));
    A.rerender();
    try { await C.clubs.foodTick(ch.id, k, !was); toast(was ? 'Taken off' : 'Ticked for today'); }
    catch (e) { ch.ticked = wasT; if (mine()) mine().value = wasV; fail(e, () => ACT.cfTick(el)); }
    ch.busy = false; if (cur() === d) A.rerender(); reload(curId());
  };

  // ---- Board: the week, counted in days
  const BY = [['days', 'Days logged', 'days'], ['protein_days', 'Protein days', 'protein_days'], ['healthy_days', 'Healthy days', 'healthy_days']];
  function boardHtml(id, d) {
    const ws = weekStart(weekOff), we = addDays(ws, 6), f = BY.find(x => x[0] === boardBy) || BY[0];
    const rows = d.board.slice().sort((a, b) => (+b[f[2]] || 0) - (+a[f[2]] || 0) || String(a.name).localeCompare(String(b.name)));
    const wk = weekOff === 0 ? 'This week' : weekOff === -1 ? 'Last week' : `${new Date(ws).getDate()} ${MON[new Date(ws).getMonth()]} – ${new Date(we).getDate()} ${MON[new Date(we).getMonth()]}`;
    let h = `<div class="row cf-nav"><button class="btn icon" data-act="cfWeek" data-d="-1" aria-label="The week before" ${weekOff <= -8 ? 'disabled' : ''}>‹</button>
      <div class="grow cf-nav-t" aria-live="polite"><b>${wk}</b>${weekOff >= -1 ? ` <span class="xs muted">· ${new Date(ws).getDate()} ${MON[new Date(ws).getMonth()]} – ${new Date(we).getDate()} ${MON[new Date(we).getMonth()]}</span>` : ''}</div>
      <button class="btn icon" data-act="cfWeek" data-d="1" aria-label="The week after" ${weekOff >= 0 ? 'disabled' : ''}>›</button></div>`;
    h += `<div class="card"><div class="chips cf-chips" role="radiogroup" aria-label="Count">${BY.map(x => `<button class="chip ${boardBy === x[0] ? 'on' : ''}" role="radio" aria-checked="${boardBy === x[0]}" data-act="cfBoardBy" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    if (!rows.length) h += `<p class="small muted mt8">Nobody in this club shares their food yet.</p>`;
    else {
      let rk = 0, last = null;
      h += `<div class="mt8">` + rows.map((r, i) => { const v = +r[f[2]] || 0; if (v !== last) { rk = i + 1; last = v; }
        return `<div class="board-row${r.me ? ' me' : ''}"><div class="rk">${v > 0 ? rk : '–'}</div>${face(r.user_id, r.name, r.avatar_at)}<div class="grow" style="min-width:0"><div class="row" style="gap:6px"><span class="nm ellipsis grow">${esc(r.name)}${r.me ? ' <span class="dim">(you)</span>' : ''}</span><span class="small muted">${plural(v, 'day')}</span></div><div class="bar"><div style="width:${Math.min(100, 100 * v / 7).toFixed(0)}%"></div></div></div></div>`; }).join('') + `</div>`;
    }
    h += `<p class="xs dim mt12">${boardBy === 'protein_days' ? "Days each person reached their own protein target." : boardBy === 'healthy_days' ? "Days when little of the food was food to limit (the Healthy check)." : 'Days with food logged.'} Nobody is ranked by calories.</p></div>`;
    return h;
  }
  ACT.cfBoardBy = el => { boardBy = el.dataset.v; A.rerender(); };

  // ---------------- sharing one meal from the Food tab, with a photo if they like
  let sh = null;
  const shrinkTo = (src, max) => new Promise(res => {
    const img = new Image();
    img.onload = () => {
      try {
        let side = 720, q = 0.72, out = '';
        for (let i = 0; i < 7; i++) {
          const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q);
          if (out.length <= max) break;
          side = Math.round(side * 0.82); q = Math.max(0.45, q - 0.06);
        }
        res(out.length <= max && PIC_OK.test(out) ? out : '');
      } catch (e) { res(''); }
    };
    img.onerror = () => res(''); img.src = src;
  });
  const mealEntries = (meal, t0) => { const D = S.data, t1 = addDays(t0, 1); return (D.food || []).filter(e => e && e.t >= t0 && e.t < t1 && e.src !== 'left' && F().mealOf(e) === meal).sort((a, b) => a.t - b.t); };
  function shSheet() {
    const keep = sh;
    const tot = sh.items.reduce((a, x) => ({ k: a.k + num(x.k), p: a.p + num(x.p), c: a.c + num(x.c), f: a.f + num(x.f) }), { k: 0, p: 0, c: 0, f: 0 });
    A.openSheet(`<h2>Share ${esc(sh.name.toLowerCase())} with your clubs</h2>
      <div class="cf-shot" id="cfShot">${sh.photo ? `<img src="${esc(sh.photo)}" alt="The photo you chose"><button class="btn sm cf-shot-x" data-act="cfShPicNo">Remove photo</button>`
        : `<div class="xs muted">A photo, if you like</div><div class="row mt8" style="gap:8px"><button class="btn grow" data-act="cfShPic" data-cam="1">${ICO.cam}<span>Take a photo</span></button><button class="btn grow" data-act="cfShPic">${ICO.pic}<span>Choose one</span></button></div>`}</div>
      <div class="card cf-meal mt12">${sh.items.map(itemRow).join('')}${macChips(tot.k, tot.p, tot.c, tot.f)}</div>
      <div class="mt12">${A.fl({ id: 'cfShNote', label: 'Say something (optional)', value: sh.note, ph: 'e.g. Home food after the gym', attrs: 'maxlength="140" enterkeyhint="done" autocomplete="off"' })}</div>
      <p class="xs dim">Everyone in your clubs sees this meal with its numbers${sh.photo ? ', the photo' : ''} and what you write. You can take it down.</p>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="cfShGo" data-act="cfShGo"${A.tok}>Share</button></div>`,
      null, () => { sh = null; });
    sh = keep;
  }
  const shKeep = () => { const n = $('#cfShNote'); if (n && sh) sh.note = n.value; };
  function share(meal) {
    if (!F() || !Cal()) return;
    if (!C.configured || !C.signedIn()) { A.openSheet(`<h2>Share a meal with friends</h2><p class="small muted">Clubs are where you share: start one with your friends, or join theirs. They need an account.</p><div class="row mt16"><button class="btn grow" data-act="closeSheet">Not now</button><button class="btn primary grow" data-act="cfGoClubs">Open Clubs</button></div>`); return; }
    if (!C.profile()) { A.openSheet(`<h2>One thing first</h2><p class="small muted">Choose the name your club mates will see. It is on the Clubs tab.</p><div class="row mt16"><button class="btn grow" data-act="closeSheet">Not now</button><button class="btn primary grow" data-act="cfGoClubs">Open Clubs</button></div>`); return; }
    const t0 = Cal().day(), es = mealEntries(meal, t0), name = (F().MEALS.find(m => m[0] === meal) || ['', 'Meal'])[1];
    if (!es.length) { toast(`Nothing in ${name.toLowerCase()} to share yet`); return; }
    if (t0 > addDays(midnight(Date.now()), 1) || t0 < addDays(midnight(Date.now()), -60)) { toast("That day is too long ago to share"); return; }
    if (!sharing()) { ask(() => share(meal)); return; }
    const cl = CU().clubs ? CU().clubs() : null;
    if (cl && !cl.length) { A.openSheet(`<h2>You're not in a club yet</h2><p class="small muted">A shared meal goes to your clubs. Start one and send the code to your friends, or join theirs.</p><div class="row mt16"><button class="btn grow" data-act="closeSheet">Not now</button><button class="btn primary grow" data-act="cfGoClubs">Open Clubs</button></div>`); return; }
    sh = { meal, name, day: dk(t0), items: es.slice(0, 40).map(e => Object.assign(C.foodItem(e), { fib: Math.round(num(e.fib) * 10) / 10 })), photo: '', note: '' };
    shSheet();
  }
  ACT.cfShare = el => share(el.dataset.meal);
  ACT.cfGoClubs = () => { A.closeSheet(); A.reset ? A.reset('clubs') : A.go('clubs'); };
  ACT.cfShPic = async el => {
    if (!sh) return; shKeep(); const mine = sh;
    let got = []; try { got = await F().pickPhotos({ noAi: true, side: 720, q: 0.72, camera: !!el.dataset.cam }); } catch (e) { got = []; }
    if (sh !== mine || !got || !got.length) return;
    const small = await shrinkTo(got[0].big, 135000);
    if (sh !== mine) return;
    if (!small) { toast("That picture couldn't be made small enough. Try another."); return; }
    const K9 = window.Photo179; if (K9 && !(await K9.fine(small))) { if (sh === mine) showErr(K9.WORDS); return; } if (sh !== mine) return;          // 1.79 (28): looked at on the phone first
    sh.photo = small; shSheet();
  };
  ACT.cfShPicNo = () => { if (!sh) return; shKeep(); sh.photo = ''; shSheet(); };
  ACT.cfShGo = async () => {
    if (!sh) return; shKeep(); const s = sh;
    setBusy('cfShGo', true, 'Sharing…');
    let r = null;
    try { r = await C.clubs.mealPost(s.day, s.name, s.items, clean(s.note.trim()).slice(0, 140), s.photo || null); }
    catch (e) { setBusy('cfShGo', false); showErr(say(e)); return; }
    sh = null; A.closeSheet(); Object.keys(tried).forEach(k => { tried[k] = 0; });
    const id = r && r.id;
    if (id) undoToast('Shared with your clubs', () => { C.clubs.mealUnpost(id).then(() => toast('Taken down')).catch(e => toast(say(e))); });
    else toast('Shared with your clubs');
  };
  // the Food tab's pieces: the button on a meal that has food in it, and the row in the meal's ⋯ sheet
  const canShare = () => NW() && C.configured && C.signedIn() && !!C.profile() && !C.noFood && (!window.Use || window.Use.food());
  const shareBtn = (meal, name, n) => (n > 0 && canShare() ? `<button class="ib kc-share" data-act="cfShare" data-meal="${esc(meal)}" aria-label="Share ${esc(String(name).toLowerCase())} with my clubs">${ICO.share}</button>` : '');
  const menuRow = (meal, n) => (n > 0 && canShare() ? `<div class="list-item tap" data-act="cfShare" data-meal="${esc(meal)}"><div class="grow"><div class="small" style="font-weight:600">Share with my clubs</div><div class="xs muted">club mates see this meal; add a photo if you like</div></div><div class="accent">›</div></div>` : '');

  window.ClubFood = { html, mount, leave, reload, forget, ask, accountRow, shareBtn, menuRow, on: sharing, tab: () => tab };
})();
