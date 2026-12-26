/* GymDay 1.57 · Sharing days (sharedays.js), asked for on 16 Dec 2026.
   Share days: tick the days, then send them to club mates you pick (they get a card the next time they open GymDay),
   share a link with anyone (it opens GymDay on those days), or post them to a club's Days tab (as before, now several at
   once). What goes: each day's name and its exercises with sets and reps, never weights (the server keeps only those
   fields too), plus the definition of an exercise the person made themselves, so the other phone can add it.
   Receiving: the link (gymday://days/CODE, through the server's gd_days_go), Add shared days with a pasted link or code,
   and the inbox (gd_days_inbox), checked on Today and on coming back to the app. Adding asks which of the days to take.
   Needs server v1.12; an older server answers PGRST202 and only the club Days tab is offered. window.__v157 = false: as 1.56. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, C = window.Cloud;
  if (!A || !S || !A.VIEWS || window.__v157 === false) return;
  const { ACT, esc } = A, D = S.data, M = S.meta;
  const $ = s => document.querySelector(s);
  const toast = m => window.toast(m);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const people_ = n => (n === 1 ? '1 person' : n + ' people');
  // at most n characters, never cutting an emoji in half (half an emoji can't be saved on the server)
  const cut = (s, n) => Array.from(String(s == null ? '' : s)).slice(0, n).join('');
  const first = n => cut(String(n || '').trim().split(/\s+/)[0] || 'Someone', 20);
  const listNames = l => (l.length <= 1 ? l.join('') : l.length === 2 ? `${l[0]} and ${l[1]}` : l.length === 3 ? `${l[0]}, ${l[1]} and ${l[2]}` : `${l[0]}, ${l[1]} and ${l.length - 2} others`);
  const clean = c => String(c || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12);
  const oldServer = e => !!e && (e.code === 'PGRST202' || e.code === '42883' || /Could not find the function/i.test(e.message || ''));
  const signed = () => !!(C && C.configured && C.signedIn());
  const COLORS = ['#B45309', '#0F7C8C', '#7048C8', '#B3261E', '#2F7D32', '#1D5FBF', '#A21C6B'];
  const colorOf = n => { let h = 7; for (const ch of String(n || '')) h = (h * 31 + ch.charCodeAt(0)) % 9973; return COLORS[h % COLORS.length]; };
  const av = n => `<span class="av" style="background:${colorOf(n)}">${esc((String(n || '?').trim()[0] || '?').toUpperCase())}</span>`;
  const sheetOpen = () => !!document.querySelector('#sheet:not(.hidden)');
  // a menu button with a line under its name (in a menu the button is a row: the two lines are kept together in one block)
  const two = (icon, title, sub) => `<span style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;text-align:left"><span>${icon}&nbsp; ${title}</span><span class="xs dim" style="font-weight:400">${sub}</span></span>`;
  function showErr(msg) {
    const e = $('#sheet .auth-err');
    if (e) { e.textContent = msg; e.classList.remove('hidden'); } else toast(msg);
  }
  // a tick row changes where it is (drawing the sheet again would scroll it back up and slide it in again)
  function tickRow(el, on) {
    el.classList.toggle('on', on); el.setAttribute('aria-checked', String(on));
    const ck = el.querySelector('.ck'); if (ck) ck.textContent = on ? '✓' : '';
  }
  const tickHtml = (act, key, val, on, inner) => `<div class="list-item pick-row ${on ? 'on' : ''}" data-act="${act}" data-${key}="${esc(val)}" role="checkbox" tabindex="0" aria-checked="${on}">${inner}<span class="ck">${on ? '✓' : ''}</span></div>`;

  // ------------------------------------------------------------------ what is sent
  const isCustom = id => (D.customEx || []).some(c => c.id === id);
  function payloadOf(ids) {
    const want = new Set(ids);
    return D.days.filter(d => want.has(d.id)).map(d => ({          // in the order of your days, whatever order they were ticked in
      name: cut(String(d.name || '').trim(), 40).trim() || 'Day',
      items: (d.items || []).filter(it => S.getEx(it.ex)).slice(0, 40).map(it => {
        const ex = S.getEx(it.ex);
        const o = { ex: it.ex, name: cut(ex.name, 60), sets: Math.max(1, Math.min(20, Math.round(+it.sets) || 3)), reps: Math.max(1, Math.min(100, Math.round(+it.reps) || 10)) };
        if (+it.secs > 0) o.secs = Math.min(3600, Math.round(+it.secs));
        if (isCustom(it.ex)) o.cx = { name: cut(ex.name, 60), group: ex.group, equip: ex.equip, track: ex.track, primary: (ex.primary || []).slice(0, 8).map(x => cut(x, 30)), secondary: (ex.secondary || []).slice(0, 8).map(x => cut(x, 30)) };
        return o;
      })
    })).filter(d => d.items.length);
  }
  const shareable = () => D.days.filter(d => (d.items || []).some(it => S.getEx(it.ex)));
  const pickedNames = () => shareable().filter(d => pick.has(d.id)).map(d => d.name);

  // ------------------------------------------------------------------ 1. which days
  let pick = new Set(), ctx = { club: null };
  const SDSTEP = ['Pick days', 'How to share', 'Who gets them'];          // 1.62 (8): the steps joined by a line
  function pickHtml() {
    const all = shareable(), n = pick.size;
    return `<h2>Share days</h2>${A.steps162 ? A.steps162('sd', 0, 3, SDSTEP) : ''}<p class="muted mb12">Pick the days to share. They go with their exercises, sets and reps, never your weights.</p>
      <div class="row mb8"><span class="grow small muted" id="sdCount">${n} of ${all.length} picked</span><button class="btn sm" data-act="sdAll" id="sdAllBtn">${n === all.length ? 'None' : 'All'}</button></div>
      <div>${all.map(d => tickHtml('sdTick', 'id', d.id, pick.has(d.id), `<div class="grow" style="min-width:0"><div style="font-weight:600" class="ellipsis">${esc(d.name)}</div><div class="xs muted">${plural(d.items.length, 'exercise')}</div></div>`)).join('')}</div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="sdNext" id="sdNextBtn" ${n ? '' : 'disabled'}>Next</button></div>
      ${signed() ? `<button class="linkish xs mt8" data-act="sdMine">Links you’ve shared</button>` : ''}`;
  }
  function pickFoot() {
    const all = shareable().length, n = pick.size, c = $('#sdCount'), b = $('#sdAllBtn'), nx = $('#sdNextBtn');
    if (c) c.textContent = `${n} of ${all} picked`;
    if (b) b.textContent = n === all ? 'None' : 'All';
    if (nx) nx.disabled = !n;
  }
  ACT.daysShare = el => {
    const ds = (el && el.dataset) || {};
    ctx = { club: ds.id || null };
    if (!shareable().length) { toast('You have no days with exercises to share yet'); return; }
    pick = new Set(ds.d && S.getDay(ds.d) ? [ds.d] : []);
    A.openSheet(pickHtml());
    loadMyClubs();
  };
  ACT.sdTick = el => { const id = el.dataset.id, on = !pick.has(id); if (on) pick.add(id); else pick.delete(id); tickRow(el, on); pickFoot(); };
  ACT.sdAll = () => {
    const all = shareable(); pick = pick.size === all.length ? new Set() : new Set(all.map(d => d.id));
    document.querySelectorAll('#sheet [data-act="sdTick"]').forEach(r => tickRow(r, pick.has(r.dataset.id))); pickFoot();
  };
  ACT.sdBack = () => A.openSheet(pickHtml());

  // ------------------------------------------------------------------ 2. who gets them
  // the clubs: the Clubs page's list when it has been opened, otherwise fetched here when Share days opens
  let myClubs = null;
  const clubsNow = () => { const l = window.CloudUI && window.CloudUI.clubs ? window.CloudUI.clubs() : null; return Array.isArray(l) ? l : Array.isArray(myClubs) ? myClubs : []; };
  function loadMyClubs() {
    if (!signed() || !C.clubs) return;
    C.clubs.list().then(l => {
      myClubs = Array.isArray(l) ? l : [];
      const menu = $('#sheet .sd-how');          // the second step is already open: its club button joins it there
      if (menu && !menu.querySelector('[data-act="sdClub"], [data-act="sdClubPick"]')) menu.insertAdjacentHTML('beforeend', clubBtn());
    }).catch(() => { });
  }
  function clubBtn() {
    const cl = clubsNow(), here = ctx.club ? cl.find(c => c.id === ctx.club) : null, it = pick.size === 1 ? 'it' : 'them';
    return here ? `<button class="btn block" data-act="sdClub" data-id="${esc(here.id)}">${two('📋', `Post to ${esc(here.name)}’s Days tab`, `Everyone in the club sees ${it} there`)}</button>`
      : cl.length ? `<button class="btn block" data-act="sdClubPick">${two('📋', 'Post to a club’s Days tab', `Everyone in the club sees ${it} there`)}</button>` : '';
  }
  function howHtml() {
    const n = pick.size, on = signed(), it = n === 1 ? 'it' : 'them';
    return `<h2>Share ${plural(n, 'day')}</h2>${A.steps162 ? A.steps162('sd', 1, 3, SDSTEP) : ''}<p class="small muted mb12 clamp2">${esc(pickedNames().join(', '))}</p>
      ${on ? '' : `<p class="small mb12">To share, sign in first: Settings → Account.</p>`}
      <div class="menu sd-how">
        <button class="btn block" data-act="sdPeople" ${on ? '' : 'disabled'}>${two('👥', 'Send to club mates', `They get ${it} the next time they open GymDay`)}</button>
        <button class="btn block" data-act="sdLink" ${on ? '' : 'disabled'}>${two('🔗', 'Share a link', 'For anyone, in a club or not')}</button>
        ${on ? clubBtn() : ''}
      </div>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt12"><button class="btn grow" data-act="sdBack">Back</button></div>`;
  }
  ACT.sdNext = () => { if (!pick.size) return; A.openSheet(howHtml()); };
  function oldSheet() {
    A.openSheet(`<h2>Not switched on yet</h2><p class="muted">Sharing days with a link or to chosen club mates isn’t switched on on the GymDay server yet. You can still post days to a club’s Days tab.</p>
      <div class="row mt16"><button class="btn grow" data-act="sdNext">Back</button></div>`);
  }

  // --- to chosen club mates
  let people = [], sel = new Set();
  const sendLabel = n => (n ? 'Send to ' + people_(n) : 'Send');
  function peopleHtml() {
    const n = sel.size;
    return `<h2>Send to club mates</h2>${A.steps162 ? A.steps162('sd', 2, 3, SDSTEP) : ''}<p class="small muted mb12">Pick who gets ${plural(pick.size, 'day')}. ${pick.size === 1 ? 'It shows' : 'They show'} up for them the next time they open GymDay.</p>
      <div>${people.map(p => tickHtml('sdPerson', 'id', p.id, sel.has(p.id), `${av(p.name)}<div class="grow" style="min-width:0"><div style="font-weight:600" class="ellipsis">${esc(p.name)}</div><div class="xs muted ellipsis">${esc((p.clubs || []).join(' · '))}</div></div>`)).join('')}</div>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="sdNext">Back</button><button class="btn primary grow" data-act="sdSend" id="sdSendBtn" ${n ? '' : 'disabled'}>${sendLabel(n)}</button></div>`;
  }
  ACT.sdPeople = async () => {
    A.openSheet(`<h2>Send to club mates</h2>${A.skel(3)}`);
    try { people = (await C.days.people()) || []; }
    catch (e) {
      if (oldServer(e)) return oldSheet();
      A.openSheet(`<h2>Send to club mates</h2><p class="muted">${esc(e.message)}</p><div class="row mt16"><button class="btn grow" data-act="sdNext">Back</button><button class="btn primary grow" data-act="sdPeople">Try again</button></div>`); return;
    }
    if (!people.length) {
      A.openSheet(`<h2>No club mates yet</h2><p class="muted">Start or join a club to send days to the people in it, or share a link instead.</p>
        <div class="row mt16"><button class="btn grow" data-act="sdNext">Back</button><button class="btn primary grow" data-act="sdLink">Share a link</button></div>`); return;
    }
    sel = new Set(); A.openSheet(peopleHtml());
  };
  ACT.sdPerson = el => {
    const id = el.dataset.id, on = !sel.has(id);
    if (on && sel.size >= 50) { toast('At most 50 people at once'); return; }
    if (on) sel.add(id); else sel.delete(id);
    tickRow(el, on);
    const b = $('#sdSendBtn'); if (b) { b.textContent = sendLabel(sel.size); b.disabled = !sel.size; }
  };
  ACT.sdSend = async el => {
    const list = payloadOf([...pick]); if (!list.length) { toast('Those days have no exercises'); return; }
    el.disabled = true;
    try {
      await C.days.share(list, [...sel]);
      const names = people.filter(p => sel.has(p.id)).map(p => first(p.name));
      A.closeSheet(); toast(`Sent ${plural(list.length, 'day')} to ${listNames(names)}`);
    } catch (e) { el.disabled = false; if (oldServer(e)) return oldSheet(); showErr(e.message); }
  };

  // --- a link for anyone
  let lastLink = null;
  const showCode = c => (c.length === 10 ? c.slice(0, 5) + ' ' + c.slice(5) : c);
  async function shareText(text) {
    try {
      if (S.isAndroid && window.Android && window.Android.share) { window.Android.share(text); return; }
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); toast('Copied. Paste it to send it.');
    } catch (e) { if (e && e.name === 'AbortError') return; toast('Code: ' + (lastLink ? showCode(lastLink.code) : '')); }
  }
  function linkHtml() {
    const l = lastLink;
    return `<h2>Link ready</h2>${A.steps162 ? A.steps162('sd', 2, 3, SDSTEP) : ''}<p class="muted">Anyone with the link can add ${l.n === 1 ? 'the day' : 'the ' + l.n + ' days'} to their GymDay. The code works too, under <b>Add shared days</b> below your days:</p>
      <div class="codebox" id="sdCodeBox" style="font-size:calc(26px * var(--fsl));letter-spacing:3px;overflow-wrap:anywhere">${esc(showCode(l.code))}</div>
      <button class="btn primary block" data-act="sdLinkShare">Share the link</button>
      <button class="btn block mt8" data-act="sdLinkCopy">Copy the link</button>
      <button class="btn block mt8" data-act="closeSheet">Done</button>
      <p class="xs dim mt8">To stop it later: Share days → Links you’ve shared.</p>`;
  }
  ACT.sdLink = async el => {
    const list = payloadOf([...pick]); if (!list.length) { toast('Those days have no exercises'); return; }
    if (el) el.disabled = true;
    try {
      const r = await C.days.share(list, []);
      const link = C.daysLink(r.code), names = list.map(d => d.name).join(', ');
      lastLink = { code: r.code, n: r.n, link, text: `${r.n === 1 ? 'A workout day' : r.n + ' workout days'} for you on GymDay (${names}):\n${link}\n\nIf the link doesn’t open the app: in GymDay, tap Add shared days below your days and type ${r.code}` };
      A.openSheet(linkHtml());
      shareText(lastLink.text);
    } catch (e) { if (el) el.disabled = false; if (oldServer(e)) return oldSheet(); showErr(e.message); }
  };
  ACT.sdLinkShare = () => { if (lastLink) shareText(lastLink.text); };
  ACT.sdLinkCopy = async () => {
    if (!lastLink) return;
    try { await navigator.clipboard.writeText(lastLink.text); toast('Link copied'); }
    catch (e) { toast('Code: ' + showCode(lastLink.code)); }
  };

  // --- a club's Days tab (the older way, now several days at once)
  ACT.sdClubPick = () => {
    const cl = clubsNow();
    A.openSheet(`<h2>Post to a club</h2>${A.steps162 ? A.steps162('sd', 2, 3, SDSTEP) : ''}<p class="small muted mb12">Everyone in the club sees ${pick.size === 1 ? 'the day' : 'the days'} on its Days tab and can copy ${pick.size === 1 ? 'it' : 'them'}.</p>
      <div class="menu">${cl.map(c => `<button class="btn block" data-act="sdClub" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>
      <div class="auth-err hidden" id="authErr"></div><div class="row mt12"><button class="btn grow" data-act="sdNext">Back</button></div>`);
  };
  ACT.sdClub = async el => {
    const id = el.dataset.id, list = payloadOf([...pick]), cl = clubsNow().find(c => c.id === id);
    if (!list.length) { toast('Those days have no exercises'); return; }
    el.disabled = true; let n = 0;
    try {
      for (const d of list) { await C.clubs.shareDay(id, d.name, d.items.map(it => ({ ex: it.ex, name: it.name, sets: it.sets, reps: it.reps }))); n++; }
      A.closeSheet(); toast(`Posted ${plural(n, 'day')} to ${cl ? cl.name : 'the club'}`);
      if (window.CloudUI && window.CloudUI.daysTab && A.top().name === 'club') window.CloudUI.daysTab(id);
    } catch (e) { el.disabled = false; showErr(n ? `Posted ${n} of ${list.length}. ${e.message}` : e.message); }
  };

  // --- links I made
  const when = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  ACT.sdMine = async () => {
    A.openSheet(`<h2>Links you’ve shared</h2>${A.skel(3)}`);
    let l;
    try { l = (await C.days.mine()) || []; }
    catch (e) { if (oldServer(e)) return oldSheet(); A.openSheet(`<h2>Links you’ve shared</h2><p class="muted">${esc(e.message)}</p><div class="row mt16"><button class="btn grow" data-act="sdBack">Back</button></div>`); return; }
    A.openSheet(`<h2>Links you’ve shared</h2>${l.length ? `<p class="small muted mb8">A stopped link no longer opens, and people who haven’t added the days yet no longer see them.</p>` : `<p class="muted">None yet.</p>`}
      ${l.map(x => `<div class="list-item sl162"><div class="grow" style="min-width:0"><div style="font-weight:600" class="ellipsis">${esc((x.names || []).join(', '))}</div>
        <div class="xs muted">${when(x.at)} · ${x.to ? `sent to ${people_(x.to)} · added by ${x.added}` : 'a link'}${x.stopped ? ' · stopped' : ''}</div></div>
        ${x.stopped ? '' : `<button class="btn sm" data-act="sdStop" data-code="${esc(x.code)}">Stop</button>`}</div>`).join('')}
      <div class="row mt16"><button class="btn grow" data-act="sdBack">Back</button></div>`);
  };
  // 1.62 (12): stopping a link: the row goes at once with an Undo; the server is told when the Undo is over, and the link stops then
  ACT.sdStop = el => {
    const code = el.dataset.code, row = el.closest('.list-item'), sheetHas = () => !!document.querySelector('#sheet [data-act="sdStop"]');
    window.Motion.later('Link stopped', () => { if (row) row.style.display = 'none'; }, () => { if (row) row.style.display = ''; },
      async () => { try { await C.days.stop(code); } catch (e) { if (row) row.style.display = ''; throw e; } if (sheetHas()) ACT.sdMine(); });
  };

  // ------------------------------------------------------------------ receiving
  let recv = null, recvPick = new Set();
  const localEx = it => S.getEx(it.ex);
  const exName = it => (localEx(it) || {}).name || it.name || (it.cx && it.cx.name) || it.ex;
  const planOf = it => { const t = (localEx(it) || it.cx || {}).track; return t === 'time' ? plural(+it.sets || 1, 'set') : `${it.sets}×${it.reps}`; };
  const addLabel = n => (n ? 'Add ' + plural(n, 'day') : 'Add');
  function addHtml() {
    const s = recv, n = recvPick.size;
    return `<h2>Days from ${esc(s.mine ? 'you' : first(s.by))}</h2>
      <p class="small muted mb12">${s.mine ? 'This is your own link. ' : ''}${plural(s.days.length, 'workout day')} with exercises, sets and reps (no weights). Untick any you don’t want.</p>
      <div>${s.days.map((d, i) => tickHtml('sdRecvTick', 'i', i, recvPick.has(i), `<div class="grow" style="min-width:0"><div style="font-weight:600" class="ellipsis">${esc(d.name)}</div><div class="xs muted clamp2">${esc((d.items || []).map(it => `${exName(it)} ${planOf(it)}`).join(' · '))}</div></div>`)).join('')}</div>
      <div class="row mt16"><button class="btn grow" data-act="sdRecvLater">${s.inboxId ? 'Not now' : 'Close'}</button><button class="btn primary grow" data-act="sdRecvAdd" id="sdAddBtn" ${n ? '' : 'disabled'}>${addLabel(n)}</button></div>
      ${s.inboxId ? `<button class="linkish xs mt8" data-act="sdRecvNo">I don’t want these</button>` : ''}`;
  }
  function addSheet(src) {
    recv = { by: src.by, days: Array.isArray(src.days) ? src.days : [], code: src.code, inboxId: src.inboxId || null, mine: !!src.mine };
    recvPick = new Set(recv.days.map((_, i) => i));
    A.openSheet(addHtml());
  }
  ACT.sdRecvTick = el => {
    const i = +el.dataset.i, on = !recvPick.has(i); if (on) recvPick.add(i); else recvPick.delete(i);
    tickRow(el, on);
    const b = $('#sdAddBtn'); if (b) { b.textContent = addLabel(recvPick.size); b.disabled = !recvPick.size; }
  };
  ACT.sdRecvLater = () => A.closeSheet();
  ACT.sdRecvNo = () => {
    const id = recv && recv.inboxId; if (!id) { A.closeSheet(); return; }
    inbox = inbox.filter(x => x.id !== id); C.days.done(id, false).catch(() => { });
    A.closeSheet(); repaint(true); toast('Put aside');
  };
  // an exercise the phone has, one with the same name in its library, or a new one of your own made from what was sent
  function resolveEx(it, made) {
    if (S.getEx(it.ex)) return it.ex;
    const nm = String((it.cx && it.cx.name) || it.name || '').trim().toLowerCase();
    if (nm) { const hit = S.allExercises().find(e => String(e.name || '').trim().toLowerCase() === nm); if (hit) return hit.id; }
    const cx = it.cx; if (!cx || !cx.name) return null;
    const g = (S.GROUPS || []).includes(cx.group) ? cx.group : 'Core';
    // 1.62 (A4): only muscle names GymDay knows (what was sent is someone else's text)
    const known = m => typeof m === 'string' && m.length <= 40 && !!(window.BodyFig && window.BodyFig.areasOf(m).length), mus = a => (Array.isArray(a) ? a : []).filter(known).slice(0, 8);
    const prim = mus(cx.primary);
    const ex = { id: 'c-' + S.uid(), name: cut(String(cx.name).trim(), 60), group: g, primary: prim.length ? prim : [g],
      secondary: mus(cx.secondary), equip: (S.EQUIP || []).includes(cx.equip) ? cx.equip : 'Other', tip: '', mine: true,
      track: ['weight', 'bw', 'time'].includes(cx.track) ? cx.track : 'weight', alt: [], img: [], steps: [] };
    D.customEx.push(ex); made.push(ex.id); return ex.id;
  }
  // a day with the same name already there: "Push day (Asha)", then "Push day (Asha 2)"
  function freeName(name, by) {
    const has = n => D.days.some(d => String(d.name).trim().toLowerCase() === n.trim().toLowerCase());
    const base = cut(String(name || 'Day').trim(), 40) || 'Day';
    if (!has(base)) return base;
    const who = first(by).slice(0, 14);
    for (let k = 1; k < 50; k++) {
      const tag = ` (${who}${k > 1 ? ' ' + k : ''})`;
      const n = cut(base, Math.max(1, 40 - Array.from(tag).length)).trim() + tag;
      if (!has(n)) return n;
    }
    return base;
  }
  ACT.sdRecvAdd = () => {
    const s = recv; if (!s) return;
    const chosen = s.days.filter((_, i) => recvPick.has(i)), added = [], made = []; let missing = 0;
    for (const d of chosen) {
      const items = [];
      for (const it of d.items || []) {
        const id = resolveEx(it, made); if (!id) { missing++; continue; }
        items.push({ ex: id, sets: Math.max(1, Math.min(20, Math.round(+it.sets) || 3)), reps: Math.max(1, Math.min(100, Math.round(+it.reps) || 10)) });
      }
      if (items.length) added.push(S.addDay(freeName(d.name, s.by), items).id);
    }
    S.save(true);
    if (s.inboxId && added.length) { inbox = inbox.filter(x => x.id !== s.inboxId); C.days.done(s.inboxId, true).catch(() => { }); }
    A.closeSheet();
    if (onDays()) A.rerender();
    if (!added.length) { toast('None of those exercises could be added'); return; }
    const msg = `Added ${plural(added.length, 'day')}` + (made.length ? `, with ${plural(made.length, 'new exercise')} of your own` : '') + (missing ? `. ${plural(missing, 'exercise')} couldn’t be added.` : '');
    const back = () => {
      added.forEach(id => S.deleteDay(id));
      D.customEx = D.customEx.filter(c => !made.includes(c.id));
      S.save(true); if (onDays()) A.rerender();
    };
    if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(msg, back); else toast(msg);
  };

  // --- by link or code
  function parseCode(v) {
    const s = String(v || '').trim();
    const m = s.match(/[?&]c=([A-Za-z0-9-]+)/) || s.match(/days\/([A-Za-z0-9-]+)/i);
    if (m) return clean(m[1]);
    const bare = s.replace(/[\s-]/g, '');
    if (/^[A-HJ-NP-Z2-9]{10}$/i.test(bare)) return bare.toUpperCase();          // a code typed by itself, in small letters or with a space
    const t = s.match(/\b[A-HJ-NP-Z2-9]{5}[\s-]?[A-HJ-NP-Z2-9]{5}\b/);
    return t ? clean(t[0]) : '';
  }
  async function openCode(code) {
    A.openSheet(`<h2>Shared days</h2><p class="muted">Opening ${esc(showCode(code))}…</p>`);
    try {
      const r = await C.days.get(code);
      addSheet({ by: r.by, days: r.days, code: r.code, mine: r.mine });
    } catch (e) {
      const msg = oldServer(e) ? 'Sharing days isn’t switched on on the GymDay server yet.' : e.message;
      A.openSheet(`<h2>Couldn’t open it</h2><p class="muted">${esc(msg)}</p>
        <div class="row mt16"><button class="btn grow" data-act="closeSheet">Close</button>${e && e.offline ? `<button class="btn primary grow" data-act="sdCodeRetry" data-code="${esc(code)}">Try again</button>` : ''}</div>`);
    }
  }
  ACT.sdCodeRetry = el => openCode(el.dataset.code);
  ACT.daysAddCode = () => {
    if (!C || !C.configured) { toast('This copy of GymDay isn’t connected to the GymDay server.'); return; }
    A.openSheet(`<h2>Add shared days</h2><p class="muted mb12">Paste the link someone sent you, or type its code.</p>
      <input class="input" id="sdCode" placeholder="Link or code" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-label="Link or code">
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="sdCodeGo">Open</button></div>`,
      s => { const i = s.querySelector('#sdCode'); if (!i) return; i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.sdCodeGo(); }); });
  };
  ACT.sdCodeGo = () => {
    const code = parseCode(($('#sdCode') || {}).value);
    if (code.length < 6) { showErr('That doesn’t look like a GymDay link or code.'); return; }
    openCode(code);
  };
  window.onDaysLink = raw => {
    const code = clean(raw); if (code.length < 6) return;
    if (!C || !C.configured) { toast('This copy of GymDay isn’t connected to the GymDay server.'); return; }
    openCode(code);
  };

  // --- the inbox: checked on Today, on coming back to the app and when the page shows again (at most once a minute)
  let inbox = [], inboxAt = 0, noServer = false, painted = '';
  async function checkInbox(force) {
    if (!signed() || noServer || !C.days) return;
    if (!force && Date.now() - inboxAt < 60000) return;
    inboxAt = Date.now();
    try { const l = await C.days.inbox(); inbox = Array.isArray(l) ? l : []; }
    catch (e) { if (oldServer(e)) { noServer = true; inbox = []; repaint(); } return; }
    repaint(); pop();
  }
  const onDays = () => ['days', 'workouts'].includes(A.top().name);          // 1.66: the days are on the Workouts page
  function repaint(force) {
    const key = inbox.map(x => x.id).join(',');
    if (!force && key === painted) return;
    painted = key;
    if (onDays() && !sheetOpen()) A.rerender();
  }
  // a new delivery opens by itself once: on Today, with nothing else open, no workout running and nothing being typed
  function pop() {
    const seen = Array.isArray(M.daysSeen) ? M.daysSeen : (M.daysSeen = []);
    const fresh = inbox.find(x => !seen.includes(x.id));
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (!fresh || A.top().name !== 'days' || sheetOpen() || D.active || document.hidden || typing) return;
    seen.push(fresh.id); if (seen.length > 80) seen.splice(0, seen.length - 80); S.saveMeta();
    addSheet({ by: fresh.by, days: fresh.days, code: fresh.code, inboxId: fresh.id });
  }
  function card() {
    if (!inbox.length || !signed()) return '';
    const x = inbox[inbox.length - 1], more = inbox.length - 1, n = x.n || (x.days || []).length;
    return `<div class="card tap sd-card" data-act="sdInbox"><div class="row"><div class="grow" style="min-width:0"><div class="title">📥&nbsp; ${esc(first(x.by))} sent you ${n === 1 ? 'a day' : n + ' days'}</div>
      <div class="small muted clamp2">${esc((x.days || []).map(d => d.name).join(', '))}${more ? ` · and ${more} more from your clubs` : ''}</div></div><span class="btn sm primary">See</span></div></div>`;
  }
  ACT.sdInbox = () => { const x = inbox[inbox.length - 1]; if (x) addSheet({ by: x.by, days: x.days, code: x.code, inboxId: x.id }); };

  // the club Days tab's "Share one of my days" opens this, with that club ready
  if (ACT.dayShare) ACT.dayShare = el => ACT.daysShare({ dataset: { id: el && el.dataset ? el.dataset.id : null } });

  const after0 = A.afterRender;
  A.afterRender = name => { if (after0) after0(name); if (name === 'days' || name === 'workouts') { checkInbox(); setTimeout(pop, 400); } };
  const resume0 = window.appResume;
  window.appResume = () => { if (resume0) resume0(); checkInbox(true); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkInbox(); });
  if (C && C.on) C.on(ev => { if (ev === 'auth') { inbox = []; inboxAt = 0; noServer = false; if (signed()) checkInbox(true); else repaint(); } });
  setTimeout(() => checkInbox(), 1500);
  // a link that opened the app before this page was ready
  try { const c = S.isAndroid && window.Android && window.Android.pendingDays ? window.Android.pendingDays() : ''; if (c) setTimeout(() => window.onDaysLink(c), 700); } catch (e) { }

  window.ShareDays = { card, open: ACT.daysShare, check: checkInbox, parseCode, payloadOf, freeName, _inbox: () => inbox };
})();
