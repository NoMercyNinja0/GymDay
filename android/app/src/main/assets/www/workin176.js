/* GymDay 1.76 · working in (workin176.js; its styles are in usual175.css; the server part is v1.24):
   · A new workout asks once, as it opens: "Working in with someone?", with the people of your clubs. Whoever you trained with last
     is asked about first: "Working in with Ravi again?". Not asked: nobody shares a club with you, you are signed out, the sets are
     ticked already (a workout typed afterwards), or the switch is off (Settings → More features).
   · The person picked is asked on their phone: your workout's name and its exercises with sets and reps, never weights. They start
     the same workout with their own weights (their last ones, as for any workout) and change it as they like, or add its
     exercises to the workout they are in. Or they join with a workout of their own, or say no.
   · Two people who pick each other at the same time are both in, and nobody is asked anything.
   · When they say yes, both workouts say "With <name>": on the running workout, on its page, on its post and in the clubs' list,
     for people who share a club with the person named. Either of the two can take a name off, or take it all back.
   An older server has no working in (gd_workin_inbox is missing): nothing of this is shown. window.__workin176 = false: the same.
   1.77 (server v1.25; on a server without it everything is as in 1.76):
   · the list puts whoever is training now first, has a search box in a big club and "Not here? Invite them";
   · someone whose app is too old to be asked is greyed ("Needs the newer GymDay") and can be told to update: a message from you,
     and a notice in their own GymDay once an update is out for their kind of phone;
   · "Tell Ravi" on the running workout sends a message with a link that opens GymDay on the question;
   · a partner can be added to a saved workout afterwards ("Trained with someone?"); they say yes or no;
   · while two people train together, an exercise either of them adds is offered to the other ("Add it too?");
   · a page for each partner: "You and Ravi".
   window.__workin177 = false, before the page loads: as 1.76. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, C = window.Cloud; if (!A || !S || !N || !N.on() || !C || !C.workin || !C.days || window.__workin176 === false) return;
  const { VIEWS, ACT, esc } = A, D = S.data, M = S.meta, { ic } = N, $ = s => document.querySelector(s), toast = m => window.toast(m), CU = () => window.CloudUI || {};
  const MIN = 60000, HOUR = 3600000, cut = (s, n) => Array.from(String(s == null ? '' : s)).slice(0, n).join(''), first = n => cut(String(n || '').trim().split(/\s+/)[0] || 'Someone', 20), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const names = l => (l.length <= 1 ? l.join('') : l.length === 2 ? `${l[0]} and ${l[1]}` : `${l[0]}, ${l[1]} and ${l.length - 2} more`);
  const st = () => D.settings, uid = () => { const u = C.user(); return u ? u.id : ''; }, UID = /^[0-9a-f-]{36}$/i;
  const missing = e => !!e && (/^(PGRST202|42883)$/.test(String(e.code || '')) || /Could not find the function/i.test(e.message || ''));
  let none = false;          // this server has no working in (asked again the next time the app opens)
  const on = () => !none && !!C.configured && C.signedIn() && !!C.profile() && (!window.Use || window.Use.gym());
  const ready = () => on() && M.wkOk === uid();          // the server has answered once for this account
  const askOn = () => st().wkAsk !== false;
  const sheetOpen = () => { const s = $('#sheet'); return !!s && !s.classList.contains('hidden'); };
  const hands = () => /\b(npad-open|kc-dragging)\b/.test(document.body.className);          // the number pad is open, or a set is being moved
  const typing = () => { const a = document.activeElement; return hands() || (!!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  const helper = () => !!(window.Agent && window.Agent.running && window.Agent.running());          // "Do it for me" is at work: nothing opens over it
  const face = (id, name, stamp) => (CU().face ? CU().face(id, name, stamp || 0) : '');
  const buzz = () => { try { if (navigator.vibrate) navigator.vibrate(14); } catch (e) { /* no buzz */ } };
  let wait = 0; const soft = () => { if (hands()) { clearTimeout(wait); wait = setTimeout(soft, 1500); return; } if (CU().soft) CU().soft(); else if (!sheetOpen() && !typing()) A.rerender(); };          // never under someone's fingers
  const withOf = s => (s && Array.isArray(s.with) ? s.with : []), yesOf = s => withOf(s).filter(x => x.st === 'yes');
  const clean = v => (window.Safety && window.Safety.clean ? window.Safety.clean(String(v == null ? '' : v)) : String(v == null ? '' : v)), barred = id => !!(window.Safety && window.Safety.isBlocked && window.Safety.isBlocked(id));
  const tOf = v => new Date(v).getTime() || 0, nameOf = x => cut(clean((x.day && x.day.name) || '').trim() || 'Workout', 40);
  // 1.77
  const V7 = window.__workin177 !== false, fold = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  let noFeed = !V7, fed = false, up = {}, adds = [];          // noFeed: this server has no v1.25. fed: it answered once. up: where the update is, for the kinds of phone that have one. adds: what my partners added
  const feedOn = () => !noFeed && typeof C.workin.feed === 'function';
  const exIds = a => (a.items || []).filter(it => !it.skipped).map(it => String(it.ex));
  // words for someone else: the phone's own share sheet, else copied (window.__say: the tests' stand-in)
  async function say(text) { try { if (window.__say) { window.__say(text); return true; } if (S.isAndroid && window.Android && window.Android.share) { window.Android.share(text); return true; } if (navigator.share) { await navigator.share({ text }); return true; } await navigator.clipboard.writeText(text); toast('Copied. Paste it in a message.'); return true; } catch (e) { return false; } }

  // ---------------------------------------------------------------- the people of my clubs
  // kept on the phone for six hours (an empty list for five minutes), and asked for again when the list is opened or a club is joined or left
  let mBusy = null;
  const kept = () => { const k = M.wk; return k && k.u === uid() && Array.isArray(k.list) ? k : null; };
  const mates = () => { const k = kept(); return k ? k.list.filter(p => !barred(p.id)) : null; };
  function loadMates(force) {
    if (!on()) return Promise.resolve(null); const k = kept(); if (!force && k && Date.now() - k.at < (k.list.length ? 6 * HOUR : 5 * MIN)) return Promise.resolve(k.list); if (mBusy) return mBusy;
    const u0 = uid();
    mBusy = C.days.people().then(l => { mBusy = null; if (uid() !== u0) return null;
      const list = (Array.isArray(l) ? l : []).filter(p => p && UID.test(String(p.id || ''))).slice(0, 200).map(p => ({ id: String(p.id), name: cut(String(p.name || 'Club mate').trim() || 'Club mate', 40), clubs: (Array.isArray(p.clubs) ? p.clubs : []).slice(0, 4).map(c => cut(c, 40)), old: V7 && p.wk === false ? 1 : 0 }));
      M.wk = { u: u0, at: Date.now(), list }; S.saveMeta(); return list; })
      .catch(() => { mBusy = null; return k ? k.list : null; });
    return mBusy;
  }
  for (const f of ['join', 'create', 'leave', 'remove', 'removeMember', 'block']) { const f0 = C.clubs && C.clubs[f]; if (typeof f0 === 'function') C.clubs[f] = function () { return f0.apply(this, arguments).then(r => { if (M.wk) { M.wk.at = 0; S.saveMeta(); } return r; }); }; }
  // who I trained with before, the last one first (only those still in a club with me)
  const recent = () => { const l = mates() || []; return (Array.isArray(st().wkLast) ? st().wkLast : []).map(x => l.find(p => p.id === x.id)).filter(Boolean); };
  const remember = p => { st().wkLast = [{ id: p.id, name: p.name }].concat((Array.isArray(st().wkLast) ? st().wkLast : []).filter(x => x.id !== p.id)).slice(0, 5); };

  // ---------------------------------------------------------------- what goes: the name and the exercises with sets and reps, never weights
  const isCustom = id => (D.customEx || []).some(c => c.id === id);
  function dayOf(a) {
    const items = [];
    for (const it of a.items || []) {
      if (it.skipped || items.length >= 40) continue; const ex = S.getEx(it.ex); if (!ex || items.some(o => o.ex === String(it.ex))) continue;
      const rs = (it.sets || []).map(x => Math.round(+x.r)).filter(r => r > 0).sort((p, q) => p - q), o = { ex: String(it.ex), name: cut(ex.name, 60), sets: Math.max(1, Math.min(20, (it.sets || []).length || 3)), reps: Math.max(1, Math.min(100, rs.length ? rs[rs.length >> 1] : 10)) };
      if (isCustom(it.ex)) o.cx = { name: cut(ex.name, 60), group: ex.group, equip: ex.equip, track: ex.track, primary: (ex.primary || []).slice(0, 8).map(x => cut(x, 30)), secondary: (ex.secondary || []).slice(0, 8).map(x => cut(x, 30)) };
      items.push(o);
    }
    return { name: cut(String(a.dayName || 'Workout').trim(), 40).trim() || 'Workout', items };
  }
  const sig = a => (a.items || []).filter(it => !it.skipped).map(it => it.ex + ':' + (it.sets || []).length).join(',');
  function itemOf(it) {          // 1.77: one exercise, for "Add it too?"
    const ex = S.getEx(it.ex); if (!ex || it.skipped) return null;
    const rs = (it.sets || []).map(x => Math.round(+x.r)).filter(r => r > 0).sort((p, q) => p - q), o = { ex: String(it.ex), name: cut(ex.name, 60), sets: Math.max(1, Math.min(20, (it.sets || []).length || 3)), reps: Math.max(1, Math.min(100, rs.length ? rs[rs.length >> 1] : 10)) };
    if (isCustom(it.ex)) o.cx = { name: cut(ex.name, 60), group: ex.group, equip: ex.equip, track: ex.track, primary: (ex.primary || []).slice(0, 8).map(x => cut(x, 30)), secondary: (ex.secondary || []).slice(0, 8).map(x => cut(x, 30)) };
    return o;
  }

  // ---------------------------------------------------------------- the question, as a new workout opens
  const fresh = a => !!a && !a.wkAsk && !withOf(a).length && Date.now() - a.start < 5 * MIN && !(a.items || []).some(it => (it.sets || []).some(x => x.done));
  let loading = false;
  function maybeAsk() {
    const a = D.active; if (!ready() || !askOn() || !fresh(a) || loading || sheetOpen() || typing() || helper() || document.hidden || A.top().name !== 'session') return;
    const k = kept(), l = k && Date.now() - k.at < (k.list.length ? 7 * 24 * HOUR : 5 * MIN) ? k.list : null;          // an old list still does for the question (it is asked for again as the sheet opens)
    if (!l) { loading = true; loadMates(true).then(x => { loading = false; if (x && x.length && kept() && Date.now() - kept().at < MIN) setTimeout(maybeAsk, 60); }); return; }
    if (!l.length) return;
    a.wkAsk = 1; S.save(); const x = askingNow().find(y => near(y, a)); if (x) { sawIt(x); askedSheet(x); return; }          // someone asked me already: that is the question
    const r = recent()[0]; if (r && !r.old) { pk = { id: a.id, asked: true, after: false }; pq = ''; A.openSheet(againHtml(r)); loadLive(); } else openPick(a, true);          // asked once: closing it is "on my own"
    loadMates(true);
  }
  const SAYS = 'They get this workout on their phone, to do with their own weights.';
  const againHtml = r => `<div class="wi6-top">${face(r.id, r.name)}<h2>Working in with ${esc(first(r.name))} again?</h2></div><p class="small muted">${SAYS}</p>
      <button type="button" class="btn primary block mt12" data-act="wiPick" data-u="${esc(r.id)}">Yes, with ${esc(first(r.name))}</button>
      <button type="button" class="btn block mt8" data-act="wiOther">Someone else</button><button type="button" class="btn block mt8" data-act="closeSheet">No, on my own</button>`;
  // 1.77: who is training right now (the mark clubs already have). They come first: most likely the person next to you
  let live = { at: 0, by: {} };
  function loadLive() {
    if (!V7 || !on() || !C.liveNow || Date.now() - live.at < 60000) return Promise.resolve(false); live.at = Date.now();
    return C.liveNow().then(l => { const by = {}; (Array.isArray(l) ? l : []).forEach(x => { const t = x ? tOf(x.since) : 0; if (x && !x.me && x.user_id && t > Date.now() - 3 * HOUR) by[String(x.user_id)] = { day: cut(clean(x.day || ''), 30).trim(), t }; }); const ch = JSON.stringify(by) !== JSON.stringify(live.by); live.by = by; return ch; }).catch(() => false);
  }
  const liveOf = p => (!p.old && live.by[p.id]) || null, agoMin = t => { const m = Math.max(0, Math.round((Date.now() - t) / MIN)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`; };
  // the list: who trains now, who I trained with before, the rest; someone whose app is too old to be asked comes last
  let pk = null, pq = '';          // pk: the list that is open { id (the workout), asked, after }. pq: what is typed in its search box
  function listOf(a) {
    const have = new Set(withOf(a).map(x => x.id)), rc = recent().map(p => p.id), w = fold(pq), all = (mates() || []).filter(p => !have.has(p.id)), after = !!(pk && pk.after);
    const rank = p => (p.old ? 400 : 0) + (!after && liveOf(p) ? 0 : 100) + (rc.indexOf(p.id) < 0 ? 50 : rc.indexOf(p.id));
    const L = all.filter(p => !w || fold(p.name).includes(w) || (p.clubs || []).some(c => fold(c).includes(w))).map((p, i) => ({ p, i })).sort((x, y) => rank(x.p) - rank(y.p) || (liveOf(y.p) ? liveOf(y.p).t : 0) - (liveOf(x.p) ? liveOf(x.p).t : 0) || x.i - y.i).map(x => x.p);
    return { L, all: all.length, rc, after };
  }
  function listHtml(a) {
    const { L, all, rc, after } = listOf(a);
    const row = p => { const lv = after ? null : liveOf(p), sub = p.old ? 'Needs the newer GymDay' : lv ? `Training now${lv.day ? ` · ${lv.day}` : ''} · started ${agoMin(lv.t)}` : rc.includes(p.id) ? 'You trained together before' : (p.clubs || []).join(' · ');
      return `<button type="button" class="n-row wi6-p${p.old ? ' wi7-old' : lv ? ' wi7-live' : ''}" data-act="${p.old ? 'wiOld' : 'wiPick'}" data-u="${esc(p.id)}">${face(p.id, p.name)}<span class="n-rowt"><span class="n-rown">${esc(p.name)}</span><span class="n-rows">${esc(sub)}</span></span>${p.old ? '<span class="wi7-up">Update</span>' : ''}</button>`; };
    return `${L.length ? `<div class="n-rowsbox wi6-list mt12">${L.map(row).join('')}</div>` : `<p class="muted mt12">${all ? 'Nobody by that name in your clubs.' : 'Everyone in your clubs is with you already.'}</p>`}${V7 ? `<button type="button" class="n-link wi7-inv" data-act="wiInvite">${ic('plus', 20, 2.2)}<span>Not here? Invite them to a club</span></button>` : ''}`;
  }
  function pickHtml(a, asked, after) {
    const n = listOf(a).all;
    return `<h2>${after ? 'Who did you train with?' : asked ? 'Working in with someone?' : 'Work in with someone'}</h2><p class="small muted">${after ? 'They are asked to say yes. Then both workouts say who you trained with.' : `Pick who you’re training with. ${SAYS}`}</p>
      ${V7 && n > 8 ? `<div class="search mt12 wi7-q"><span class="ic">⌕</span><input class="input" id="wiQ" placeholder="Search your clubs" value="${esc(pq)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Search your clubs"></div>` : ''}
      <div id="wiList">${listHtml(a)}</div>
      ${n > 5 ? '<div class="row stick133 wi6-foot">' : ''}<button type="button" class="btn block${n > 5 ? '' : ' mt12'}" data-act="closeSheet">${asked ? 'No, on my own' : 'Close'}</button>${n > 5 ? '</div>' : ''}`;
  }
  const pkOf = () => (pk ? (D.active && D.active.id === pk.id ? D.active : D.sessions.find(s => s.id === pk.id)) || null : null);
  const relist = () => { const e = $('#wiList'), a = pkOf(); if (e && a && sheetOpen()) e.innerHTML = listHtml(a); };
  function openPick(a, asked, after) { pk = { id: a.id, asked: !!asked, after: !!after }; pq = ''; A.openSheet(pickHtml(a, asked, after)); if (!after) loadLive().then(ch => { if (ch) relist(); }); }
  document.addEventListener('input', e => { const t = e.target; if (t && t.id === 'wiQ') { pq = t.value; relist(); } });
  ACT.wiBack = () => { const a = pkOf(); if (a) A.openSheet(pickHtml(a, pk.asked, pk.after)); else A.closeSheet(); };
  ACT.wiOther = () => { const a = D.active; if (a) openPick(a, true); else A.closeSheet(); };
  ACT.wiAdd = () => { const a = D.active; if (!a || !ready()) return; const go = () => openPick(a, false); if (mates()) { go(); loadMates(true).then(() => { if (pk && pk.id === a.id && !pq) relist(); }); } else { A.openSheet(`<h2>Work in with someone</h2>${A.skel ? A.skel(3) : ''}`); loadMates(true).then(l => { if (!sheetOpen() || D.active !== a) return; if (l && l.length) go(); else A.openSheet('<h2>Nobody to work in with yet</h2><p class="muted">People in your clubs show up here. Invite someone to a club from the Clubs tab.</p><button type="button" class="btn block mt16" data-act="closeSheet">Close</button>'); }); } };
  ACT.wiPick = el => {
    const p = (mates() || []).find(x => x.id === el.dataset.u), s = pk && pk.after ? pkOf() : null; if (p && p.old) { ACT.wiOld(el); return; }
    if (s && s !== D.active) {          // 1.77: afterwards, for a saved workout: they are asked to say yes
      if (!p) { A.closeSheet(); return; } remember(p); const w = { id: p.id, name: p.name, st: 'asked', tell: 1, aft: 1, at: Date.now() }; s.with = withOf(s).filter(y => y.id !== p.id).concat([w]);
      S.save(true); A.closeSheet(); A.rerender(); (telling || Promise.resolve()).then(tell).then(() => { const y = stillOf(s, w); if (y) toast(y.tell ? `No internet right now. ${first(p.name)} is asked as soon as you’re back online.` : `${first(p.name)} is asked. They see it when they open GymDay.`); }); return;
    }
    const a = D.active; if (!a || !p) { A.closeSheet(); return; }
    a.wkAsk = 1; remember(p); const x = askingNow().find(y => String(y.from) === p.id && near(y, a)); if (x) { joined(x, a); A.closeSheet(); A.rerender(); toast(`You’re in with ${first(p.name)}`); return; }
    const w = { id: p.id, name: p.name, st: 'asked', tell: 1, at: Date.now() }; a.with = withOf(a).filter(y => y.id !== p.id).concat([w]);
    S.save(true); A.closeSheet(); A.rerender(); (telling || Promise.resolve()).then(tell).then(() => { const y = stillOf(a, w); if (y) toast(y.tell ? `No internet right now. ${first(p.name)} is asked as soon as you’re back online.` : `${first(p.name)} is asked. They see it when they open GymDay.`); });
  };

  // ---------------------------------------------------------------- asking, and hearing the answer
  let telling = null, polling = false, polledAt = 0;
  const nowOf = a => (D.active && D.active.id === a.id ? D.active : D.sessions.find(s => s.id === a.id)), stillOf = (a, x) => withOf(nowOf(a)).find(y => y.id === x.id && !y.me && y.st === 'asked') || null;
  // the running workout, and one that was finished in the last twelve hours before the asking could go (a gym without internet)
  function tell() {
    if (telling) return telling; if (!on()) return Promise.resolve();
    const L = [D.active].concat(D.sessions.slice(0, V7 ? 40 : 3)).filter(Boolean).flatMap(a => withOf(a).filter(x => x.tell && !x.me && Date.now() - (x.at || 0) < 12 * HOUR).map(x => [a, x])); if (!L.length) return Promise.resolve();
    telling = (async () => {
      for (const [a, x] of L) {
        const sg = sig(a);
        try { const r = x.aft ? await C.workin.after(x.id, String(a.id), dayOf(a), new Date(a.start).toISOString()) : await C.workin.ask(x.id, String(a.id), dayOf(a)), id = r && r.id ? String(r.id) : '', y = stillOf(a, x); if (!y) { if (id) C.workin.drop(id).catch(() => { /* it closes by itself in a few hours */ }); continue; } if (id) y.wi = id; delete y.tell; y.sig = sg; S.save(); if (V7) soft(); }
        catch (e) { if (missing(e) && x.aft) { const y0 = stillOf(a, x), s0 = nowOf(a); if (y0 && s0) { s0.with = withOf(s0).filter(z => z !== y0); S.save(true); soft(); } continue; } if (missing(e)) { none = true; break; } if (e && e.offline) break; const y = stillOf(a, x), s = nowOf(a); if (!y) continue; s.with = withOf(s).filter(z => z !== y); S.save(true); soft(); toast(e && e.message ? e.message : `${first(x.name)} couldn’t be asked`); }
      }
    })().then(() => { telling = null; }, () => { telling = null; });
    return telling;
  }
  // the workouts that still wait for an answer: the running one, and the last few that were finished within a day
  const waiting = () => [D.active].concat(D.sessions.slice(0, 4)).filter((s, i) => s && withOf(s).some(x => !x.me && x.wi && (x.st === 'asked' || (!i && x.st === 'yes')) && Date.now() - (x.at || 0) < 24 * HOUR));
  async function poll() {
    if (!on() || polling || document.hidden) return; const W = waiting(); if (!W.length || (Date.now() - polledAt < 2 * MIN && !W.some(s => withOf(s).some(x => !x.me && x.wi && x.st === 'asked')))) return; polling = true; polledAt = Date.now();          // everyone has answered: a look every two minutes will do
    try {
      if (feedOn()) { polling = false; await checkInbox(true); return; }          // 1.77: the feed has the answers too
      const r = await C.workin.sent(); let ch = false;
      if (Array.isArray(r)) for (const s of W) for (const x of withOf(s).slice()) {
        if (x.me || !x.wi) continue; const y = r.find(z => z && z.id === x.wi);
        if (x.st === 'yes') { if (!y && s === D.active && Date.now() - (x.at || 0) > 2 * MIN) { s.with = withOf(s).filter(z => z !== x); ch = true; toast(`${first(x.name)} is out`); } continue; }          // they took their yes back
        if (x.st !== 'asked' || !y) continue;
        if (y.yes === true) { x.st = 'yes'; x.base = exIds(s); ch = true; toast(`${first(x.name)} is in`); buzz(); }
        else if (y.yes === false) { s.with = withOf(s).filter(z => z !== x); ch = true; toast(`${first(x.name)} isn’t working in this time`); }
      }
      if (ch) { S.save(true); soft(); }
    } catch (e) { if (missing(e)) none = true; }
    polling = false;
  }
  function answers(out) {          // 1.77
    let ch = false; const act = D.active;
    for (const s of [act].concat(D.sessions.slice(0, 40))) {
      if (!s) continue;
      for (const x of withOf(s).slice()) {
        if (x.me || !x.wi || Date.now() - (x.at || 0) > (x.aft ? 8 * 24 : 24) * HOUR) continue; const y = out.find(z => z && z.id === x.wi);
        if (x.st === 'yes') { if (!y && s === act && !x.aft && Date.now() - (x.at || 0) > 2 * MIN) { s.with = withOf(s).filter(z => z !== x); ch = true; toast(`${first(x.name)} is out`); } continue; }          // they took their yes back
        if (x.st !== 'asked' || !y) continue;
        if (y.yes === true) { x.st = 'yes'; if (!x.aft) x.base = exIds(s); ch = true; toast(x.aft ? `${first(x.name)} said yes: you trained together` : `${first(x.name)} is in`); buzz(); }
        else if (y.yes === false) { s.with = withOf(s).filter(z => z !== x); ch = true; toast(x.aft ? `${first(x.name)} said no` : `${first(x.name)} isn’t working in this time`); }
      }
    }
    if (ch) { S.save(true); soft(); if (A.top().name === 'sessionDetail') A.rerender(); }
  }
  // 1.77: an exercise I added since we began is told to the other person, once; their phone offers it ("Add it too?")
  const adding = new Set();
  function tellAdds() {
    const a = D.active; if (!a || !fed || !feedOn() || !C.workin.add) return;
    for (const x of withOf(a)) {
      if (x.st !== 'yes' || !x.wi || x.aft) continue; if (!Array.isArray(x.base)) { x.base = exIds(a); continue; }          // (a yes from before 1.77, or one whose workout came later: from now on)
      const known = new Set(x.base.concat(x.sent || [], x.got || []));
      for (const it of a.items || []) {
        const id = String(it.ex), k = x.wi + ':' + id; if (it.skipped || known.has(id) || adding.has(k)) continue; const o = itemOf(it); if (!o) continue; adding.add(k);
        const keep = () => { x.sent = (x.sent || []).concat([id]).slice(-40); S.save(); };
        C.workin.add(x.wi, o).then(keep, e => { if (missing(e)) noFeed = true; else if (!(e && e.offline)) keep(); }).then(() => adding.delete(k));          // without internet: once more the next time
      }
    }
  }
  // the exercises changed before the answer came: what the other person sees is brought up to date
  function again() { const a = D.active; if (!a) return; let any = false; for (const x of withOf(a)) if (!x.me && x.wi && x.st === 'asked' && !x.tell && x.sig !== sig(a)) { x.tell = 1; any = true; } if (any) tell(); tellAdds(); }
  const rowsOf = x => (x ? [x.wi].concat(x.ws || []).filter(Boolean) : []);          // ws: earlier askings between the same two people for this workout of mine
  const drop = x => { if (on()) rowsOf(x).forEach(w => C.workin.drop(w).catch(() => { /* it is no longer shown on this phone either way */ })); };

  // ---------------------------------------------------------------- the running workout: who it is with
  function bar(a) {
    if (!a || !withOf(a).length) return ''; const L = withOf(a), wait = L.filter(x => x.st !== 'yes').length, T = V7 ? L.filter(x => x.st === 'asked' && x.wi && !x.me && !x.told) : [], t1 = T.length === 1 ? first(T[0].name) : '';
    const b = `<button type="button" class="wi6-bar" data-act="wiOpen">${ic('users', 18, 2)}<span class="grow">With ${esc(names(L.map(x => first(x.name))))}</span>${wait ? `<em>${wait === L.length ? 'asked' : `${wait} asked`}</em>` : `<em class="ok">${ic('check', 16, 2.6)}</em>`}${ic('chevR', 18, 2, 'n-chev')}</button>`;
    return (T.length ? `<div class="wi7-barw">${b}<button type="button" class="btn sm wi7-tell" data-act="wiTell">${t1 && Array.from(t1).length <= 10 ? `Tell ${esc(t1)}` : 'Tell them'}</button></div>` : b) + offer(a);
  }
  // 1.77: they see the question when they open GymDay. "Tell Ravi" sends them a message with a link that opens it there
  ACT.wiTell = async () => {
    const a = D.active; if (!a) return; const L = withOf(a).filter(x => x.st === 'asked' && x.wi && !x.me); if (!L.length) return; const link = fed && C.workin.link ? C.workin.link() : '';
    if (await say(`I’m working in with you on GymDay${a.dayName ? ` (${cut(a.dayName, 30)})` : ''}. Open GymDay to see the workout and join in${link ? `:\n${link}` : '.'}`)) { L.forEach(x => { x.told = 1; }); S.save(); if (A.top().name === 'session') A.rerender(); }
  };
  // what the other person added, offered once: the first that is still open, and how many more wait behind it
  const akey = o => `${o.wi}:${o.n}`, seenAdds = a => (Array.isArray(a.wkSeen) ? a.wkSeen : (a.wkSeen = []));
  function done1(a, x, o, id) { const l = seenAdds(a); l.push(akey(o)); if (l.length > 80) l.splice(0, l.length - 80); x.got = (x.got || []).concat([String(o.item.ex)], id ? [String(id)] : []).slice(-60); }
  function open1(a) {
    if (!V7 || !a || !adds.length) return null; const L = [];
    for (const o of adds) {
      const x = withOf(a).find(y => y.st === 'yes' && rowsOf(y).includes(String(o.wi))); if (!x || !o.item || seenAdds(a).includes(akey(o))) continue;
      const nm = String((o.item.cx && o.item.cx.name) || o.item.name || '').trim().toLowerCase(), have = (a.items || []).some(it => { if (it.skipped) return false; const ex = S.getEx(it.ex); return String(it.ex) === String(o.item.ex) || (!!ex && !!nm && String(ex.name || '').trim().toLowerCase() === nm); });
      if (have) { done1(a, x, o); continue; }          // I have it already: nothing to offer
      L.push([x, o]);
    }
    return L.length ? { x: L[0][0], o: L[0][1], more: L.length - 1 } : null;
  }
  function offer(a) {
    const f = open1(a); if (!f) return ''; const it = f.o.item, n = Math.max(1, Math.min(20, Math.round(+it.sets) || 3));
    return `<div class="wi7-offer" id="wiOffer"><span class="grow"><b>${esc(first(f.o.by || f.x.name))} added ${esc(cut(clean(it.name || 'an exercise'), 60))}</b><span>${plural(n, 'set')}${f.more ? `, and ${f.more} more to look at` : ''}. Add it to your workout too?</span></span><button type="button" class="btn sm primary" data-act="wiTake">Add</button><button type="button" class="n-ib" data-act="wiSkip" aria-label="Don’t add it">${ic('close', 20, 2.2)}</button></div>`;
  }
  ACT.wiTake = () => {
    const a = D.active, f = open1(a); if (!f) return; const made = [], id = resolveEx(f.o.item, made);
    if (!id) { done1(a, f.x, f.o); S.save(true); A.rerender(); toast('That exercise couldn’t be added'); return; }
    const ex = S.getEx(id), it = f.o.item; a.items.push(A.buildItem(id, { ex: id, sets: Math.max(1, Math.min(20, Math.round(+it.sets) || 3)), reps: ex && ex.track === 'time' ? '' : Math.max(1, Math.min(100, Math.round(+it.reps) || 10)) }));
    done1(a, f.x, f.o, id); S.save(true); A.rerender(); toast(`${ex ? ex.name : 'Exercise'} added`);
  };
  ACT.wiSkip = () => { const a = D.active, f = open1(a); if (!f) return; done1(a, f.x, f.o); S.save(true); A.rerender(); };
  // at the foot of the page, among its other links: for someone who comes later
  const end = a => (a && ready() && !withOf(a).length && (mates() || []).length ? `<button type="button" class="n-link wi6-end" data-act="wiAdd">${ic('users', 20, 2)}<span>Work in with someone</span></button>` : '');
  ACT.wiOpen = () => {
    const a = D.active; if (!a) return; const L = withOf(a);
    A.openSheet(`<h2>Working in</h2><div class="n-rowsbox mt12">${L.map((x, i) => `<div class="n-row wi6-w">${face(x.id, x.name)}<span class="n-rowt"><span class="n-rown">${esc(x.name)}</span><span class="n-rows">${x.st === 'yes' ? 'Is in' : x.tell && !x.wi ? 'Is asked as soon as you’re online' : 'Asked. They see it when they open GymDay.'}</span></span><button type="button" class="n-ib" data-act="wiOut" data-i="${i}" aria-label="Take ${esc(first(x.name))} out">${ic('close', 20, 2.2)}</button></div>`).join('')}</div>
      <div class="row mt16" style="gap:8px">${ready() ? '<button type="button" class="btn grow" data-act="wiAdd">Add someone</button>' : ''}<button type="button" class="btn primary grow" data-act="closeSheet">Done</button></div>`);
  };
  ACT.wiOut = el => { const a = D.active, x = a && withOf(a)[+el.dataset.i]; if (!x) return; a.with = withOf(a).filter(y => y !== x); S.save(true); drop(x); A.closeSheet(); A.rerender(); toast(`${first(x.name)} is out`); };
  // a workout that is thrown away takes its asking back (a finished one is in the log under the same id, and keeps it)
  let last = D.active ? { id: D.active.id, w: withOf(D.active).slice() } : null;
  function seen() { const a = D.active || null; if (last && (!a || a.id !== last.id) && !D.sessions.some(s => s.id === last.id)) last.w.forEach(drop); last = a ? { id: a.id, w: withOf(a).slice() } : null; }

  // ---------------------------------------------------------------- the other phone: "Asha is working in with you"
  let inbox = [], inAt = 0, inBusy = false, cur = null, woke = Date.now();
  // how often it looks: every 40 seconds while a workout is running or the app was opened in the last ten minutes, else every two minutes
  const every = () => (D.active || Date.now() - woke < 10 * MIN ? 40000 : 120000);
  const pages = () => ['days', 'workouts', 'session'].includes(A.top().name);
  const asking = () => inbox.filter(x => !barred(x.from)), askingNow = () => asking().filter(x => !x.about), sawIt = x => { const l = Array.isArray(M.wkSeen) ? M.wkSeen : (M.wkSeen = []); if (!l.includes(x.id)) { l.push(x.id); if (l.length > 60) l.splice(0, l.length - 60); S.saveMeta(); } };
  // asked for the same visit to the gym: not more than three hours before my workout began
  const near = (x, a) => tOf(x.at) >= a.start - 3 * HOUR;
  // a yes to what someone asked me, for a workout of mine. An asking of my own to the same person is taken back: one is enough
  function joined(x, s) {
    const me = { id: String(x.from), name: cut(x.by || 'Club mate', 40), wi: String(x.id), st: 'yes', me: 1, at: Date.now() };
    const had = withOf(s).filter(y => y.id === me.id); had.filter(y => !y.me && y.st === 'asked').forEach(drop); const ws = [...new Set(had.filter(y => y.st === 'yes').flatMap(rowsOf))].filter(w => w !== me.wi); if (ws.length) me.ws = ws.slice(0, 6);
    if (had.some(y => y.hide)) me.hide = 1; if (x.about) me.aft = 1; else me.base = exIds(s).concat(((x.day && x.day.items) || []).map(i => String(i.ex)));          // 1.77: what both have from the start is not told again
    s.with = withOf(s).filter(y => y.id !== me.id).concat([me]); s.wkAsk = 1;
    inbox = inbox.filter(y => y.id !== x.id); remember({ id: me.id, name: me.name }); S.save(true); answer(me, s); return me;
  }
  // both asked each other (two friends start at the same moment and each picks the other): both are in, and nobody is asked anything.
  // One of the two askings stays, the same one on both phones: that of the person whose id comes first
  function mutual() {
    const a = D.active; if (!a || !on()) return; let ch = false;
    for (const x of askingNow()) {
      const mine = withOf(a).find(y => y.id === String(x.from)); if (!mine || !near(x, a)) continue;
      if (mine.st === 'asked' && mine.wi && uid() < String(x.from)) { inbox = inbox.filter(y => y.id !== x.id); continue; }          // theirs gives way: their phone answers mine
      const was = mine.st; joined(x, a); ch = true; if (was !== 'yes') { toast(`${first(x.by)} is in`); buzz(); }          // in already, and they began another workout: a yes to that one too
    }
    if (ch) soft();
  }
  async function checkInbox(force) {
    if (!on() || inBusy || (!force && Date.now() - inAt < every())) return; inBusy = true; inAt = Date.now(); const u0 = uid(), was = inbox.map(x => x.id).join(',');
    try {
      let f = null, l = null;          // 1.77: one call for everything when the server has it (v1.25), else the list of 1.76
      if (feedOn()) { try { f = await C.workin.feed(); } catch (e) { if (!missing(e)) throw e; noFeed = true; } if (f && !(typeof f === 'object' && Array.isArray(f.in))) f = null; }
      if (!f) l = await C.workin.inbox();
      if (uid() === u0) {
        inbox = ((f ? f.in : l) || []).filter(x => x && x.id && x.from && x.day);
        if (f) { fed = true; up = f.up && typeof f.up === 'object' ? f.up : {}; const was7 = JSON.stringify(adds); adds = (Array.isArray(f.adds) ? f.adds : []).filter(o => o && o.wi && o.n && o.item && o.item.ex); answers(Array.isArray(f.out) ? f.out : []); if (JSON.stringify(adds) !== was7 && A.top().name === 'session') soft(); }
        if (M.wkOk !== u0) { M.wkOk = u0; S.saveMeta(); loadMates(); } mutual();
      }
    }
    catch (e) { if (missing(e)) { none = true; inbox = []; if (M.wkOk) { delete M.wkOk; S.saveMeta(); } } }
    inBusy = false; if (inbox.map(x => x.id).join(',') !== was && pages()) soft(); pop();
  }
  // a new one opens by itself once: on Today, Workouts or the running workout, with nothing else open and nothing being typed
  function pop() {
    const seenL = Array.isArray(M.wkSeen) ? M.wkSeen : [], x = asking().find(y => !seenL.includes(y.id));
    if (!x || !pages() || sheetOpen() || typing() || helper() || document.hidden) return;
    sawIt(x); askedSheet(x);
  }
  function card() {
    const l = on() ? asking() : []; if (!l.length) return ''; const x = l[l.length - 1], n = (x.day.items || []).length;
    return `<button type="button" class="card wi6-card" id="wiCard" data-act="wiSee">${face(x.from, x.by, x.avatar_at)}<span class="grow"><b>${esc(first(x.by))} ${x.about ? 'says you trained together' : 'is working in with you'}</b><span>${esc(nameOf(x))}${n ? ` · ${plural(n, 'exercise')}` : ''}</span></span><span class="btn sm primary">See</span></button>`;
  }
  ACT.wiSee = () => { const l = asking(), x = l[l.length - 1]; if (x) askedSheet(x); };
  function askedSheet(x) {
    if (x.about) { aboutSheet(x); return; }          // 1.77
    const its = (x.day.items || []), a = D.active, show = its.slice(0, its.length > 7 ? 6 : 7), fn = esc(first(x.by));
    A.openSheet(`<div class="wi6-top">${face(x.from, x.by, x.avatar_at)}<h2>${fn} is working in with you</h2></div>
      <p class="small muted">${its.length ? `${esc(nameOf(x))}, ${plural(its.length, 'exercise')}. ${a ? 'Add them to the workout you’re in, with your own weights. Or join with your workout as it is.' : 'Do the same workout with your own weights, and change anything you like. Or join with a workout of your own.'}` : `${fn} hasn’t added exercises yet. Say yes and your workout says who you trained with.`}</p>
      ${show.length ? `<div class="card wi6-its">${show.map(it => `<div class="list-item"><div class="grow small" style="font-weight:600">${esc(clean(it.name || 'Exercise'))}</div><div class="small muted">${plural(+it.sets || 3, 'set')}</div></div>`).join('')}${its.length > show.length ? `<div class="xs dim wi6-more">and ${its.length - show.length} more</div>` : ''}</div>` : ''}
      <div class="auth-err hidden" id="authErr"></div>
      <button type="button" class="btn primary block mt12" data-act="wiYes" id="wiYesBtn">${!its.length ? 'Yes, I’m in' : a ? 'Add them to my workout' : 'Start this workout'}</button>
      ${its.length ? '<div class="row mt8 wi6-two"><button type="button" class="btn grow" data-act="wiOwn">Join with my own</button><button type="button" class="btn grow" data-act="wiNo">No thanks</button></div>' : '<button type="button" class="btn block mt8" data-act="wiNo">No thanks</button>'}
      <div class="n-links mt8"><button type="button" class="n-link" data-act="ugcBlock" data-u="${esc(x.from)}" data-n="${esc(x.by)}">Block ${fn}</button></div>`, null, () => { cur = null; }); cur = x;
  }
  // an exercise this phone has, one with the same name in its library, or a new one of the person's own made from what was sent
  function resolveEx(it, made) {
    if (S.getEx(it.ex)) return it.ex;
    const nm = String((it.cx && it.cx.name) || it.name || '').trim().toLowerCase();
    if (nm) { const hit = S.allExercises().find(e => String(e.name || '').trim().toLowerCase() === nm); if (hit) return hit.id; }
    const cx = it.cx; if (!cx || !cx.name) return null;
    const g = (S.GROUPS || []).includes(cx.group) ? cx.group : 'Core', known = m => typeof m === 'string' && m.length <= 40 && !!(window.BodyFig && window.BodyFig.areasOf(m).length), mus = l => (Array.isArray(l) ? l : []).filter(known).slice(0, 8), prim = mus(cx.primary);
    const ex = { id: 'c-' + S.uid(), name: cut(String(cx.name).trim(), 60), group: g, primary: prim.length ? prim : [g], secondary: mus(cx.secondary), equip: (S.EQUIP || []).includes(cx.equip) ? cx.equip : 'Other', tip: '', mine: true, track: ['weight', 'bw', 'time'].includes(cx.track) ? cx.track : 'weight', alt: [], img: [], steps: [] };
    D.customEx.push(ex); made.push(ex.id); return ex.id;
  }
  ACT.wiOwn = () => {
    const x = cur; if (!x) { A.closeSheet(); return; } const s = D.active || D.sessions.slice(0, 5).find(y => y.end && !y.est && y.end > tOf(x.at) - 2 * HOUR && y.start < tOf(x.at) + 3 * HOUR && !withOf(y).some(z => z.id === String(x.from)));
    if (s) { joined(x, s); A.closeSheet(); A.rerender(); toast(s === D.active ? `You’re in with ${first(x.by)}` : `Your ${s.dayName ? `“${cut(s.dayName, 24)}”` : 'last workout'} says you trained with ${first(x.by)}`); return; }
    comeLater(x); A.closeSheet(); A.rerender();
  };
  // in, before any workout of mine is running: the next one started within three hours is the one
  function comeLater(x) { const me = { id: String(x.from), name: cut(x.by || 'Club mate', 40), wi: String(x.id), st: 'yes', me: 1, at: Date.now() }; M.wkWait = { u: uid(), at: Date.now(), w: me }; remember({ id: me.id, name: me.name }); inbox = inbox.filter(y => y.id !== x.id); S.save(true); S.saveMeta(); toast(`You’re in with ${first(x.by)}. Start your workout when you’re ready.`); answer(me, null); }
  ACT.wiYes = () => {
    const x = cur; if (!x) { A.closeSheet(); return; } const b = $('#wiYesBtn'); if (b) { if (b.disabled) return; b.disabled = true; }
    if (x.about) { yesAbout(x); return; }          // 1.77
    const made = [], items = []; let lost = 0;
    for (const it of x.day.items || []) { const id = resolveEx(it, made); if (!id) { lost++; continue; } if (items.some(o => o.ex === id)) continue; const ex = S.getEx(id); items.push({ ex: id, sets: Math.max(1, Math.min(20, Math.round(+it.sets) || 3)), reps: ex && ex.track === 'time' ? '' : Math.max(1, Math.min(100, Math.round(+it.reps) || 10)) }); }
    let a = D.active, added = 0; const began = !a && items.length > 0;
    if (began) { A.closeSheet(); A.startNow({ id: '', name: nameOf(x) }, items, true); a = D.active; }
    else if (a) { const have = new Set(a.items.map(i => i.ex)); for (const o of items) if (!have.has(o.ex)) { a.items.push(A.buildItem(o.ex, o)); added++; } }
    if (!a) { comeLater(x); A.closeSheet(); A.rerender(); return; }
    joined(x, a); if (!began) A.closeSheet(); A.rerender();
    toast(began ? `Started, with ${first(x.by)}${lost ? `. ${plural(lost, 'exercise')} couldn’t be added.` : ''}` : added ? `Added ${plural(added, 'exercise')}. You’re in with ${first(x.by)}.` : `You’re in with ${first(x.by)}`);
  };
  // my yes, with the workout I do it in; said again when it could not be sent, or when the workout came later
  async function answer(w, a) { if (!on()) return; try { await C.workin.answer(w.wi, true, a ? String(a.id) : null); if (a) { delete w.late; S.save(); } } catch (e) { if (missing(e)) { none = true; return; } if (e && e.offline) { w.late = 1; S.save(); return; } if (a) { a.with = withOf(a).filter(y => y !== w); S.save(true); soft(); } toast(e && e.message ? e.message : 'That is no longer open'); } }
  ACT.wiNo = () => { const x = cur; A.closeSheet(); if (!x) return; inbox = inbox.filter(y => y.id !== x.id); if (pages()) A.rerender(); if (on()) C.workin.answer(x.id, false, null).then(() => toast(`${first(x.by)} is told`), e => { if (e && e.offline) { inbox = inbox.concat([x]); if (pages()) soft(); toast('No internet right now. Try again in a moment.'); } }); };
  // said yes before any workout was running: the next workout started is the one
  function late() {
    const a = D.active, w = M.wkWait; if (w && (w.u !== uid() || Date.now() - w.at > 3 * HOUR)) { delete M.wkWait; S.saveMeta(); return; }
    if (a && w && w.w && !withOf(a).some(y => y.id === w.w.id)) { const me = Object.assign({}, w.w); a.with = withOf(a).concat([me]); a.wkAsk = 1; delete M.wkWait; S.save(true); S.saveMeta(); answer(me, a); soft(); }
    for (const s of [D.active].concat(D.sessions.slice(0, 2))) if (s) for (const x of withOf(s)) if (x.me && x.late) { delete x.late; answer(x, s); }
  }

  // ---------------------------------------------------------------- a saved workout's page; its post
  // 1.77: afterwards. A saved workout of the last two weeks can get a partner: they are asked to say yes
  const canAfter = s => V7 && fed && ready() && !!s && !!s.end && !s.est && Date.now() - s.start < 14 * 24 * HOUR && (mates() || []).some(p => !withOf(s).some(x => x.id === p.id));
  ACT.wiAfter = el => { const s = D.sessions.find(x => String(x.id) === String(el.dataset.id)); if (!s || !canAfter(s)) return; openPick(s, false, true); loadMates(true).then(() => { if (pk && pk.id === s.id && !pq) relist(); }); };
  ACT.wiAftBack = el => { const s = D.sessions.find(x => String(x.id) === String(el.dataset.id)), x = s && withOf(s).find(y => y.id === el.dataset.u && y.st === 'asked'); if (!x) return; s.with = withOf(s).filter(y => y !== x); S.save(true); drop(x); A.rerender(); toast(`${first(x.name)} is no longer asked`); };
  ACT.wiWho = el => {
    const s = D.sessions.find(x => String(x.id) === String(el.dataset.id)), L = s ? yesOf(s) : []; if (!L.length) return; if (L.length === 1) { A.go('wkWith', { u: L[0].id }); return; }
    A.openSheet(`<h2>You trained with</h2><div class="n-rowsbox wi6-list mt12">${L.map(x => `<button type="button" class="n-row wi6-p" data-act="wiWith" data-u="${esc(x.id)}">${face(x.id, x.name)}<span class="n-rowt"><span class="n-rown">${esc(x.name)}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`).join('')}</div><button type="button" class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  ACT.wiWith = el => { A.closeSheet(); A.go('wkWith', { u: el.dataset.u }); };
  if (VIEWS.sessionDetail) { const d0 = VIEWS.sessionDetail.html;
    VIEWS.sessionDetail.html = function (p) {
      let h = d0.call(this, p); const s = D.sessions.find(x => x.id === (p && p.id)); if (!s) return h; const L = yesOf(s), W = V7 ? withOf(s).filter(x => x.st === 'asked' && x.aft && !x.me) : [];
      if (L.length || W.length) {
        const k = h.indexOf('<div class="card n-stats pg-sum">'), z = k < 0 ? -1 : h.indexOf('</div></div>', k);
        if (z >= 0) h = h.slice(0, z + 12) + (L.length ? (V7 ? `<button type="button" class="wi6-line wi7-line" id="wiLine" data-act="wiWho" data-id="${esc(s.id)}">${ic('users', 18, 2)}<span>With ${esc(names(L.map(x => x.name)))}</span>${ic('chevR', 18, 2, 'n-chev')}</button>` : `<div class="wi6-line" id="wiLine">${ic('users', 18, 2)}<span>With ${esc(names(L.map(x => x.name)))}</span></div>`) : '')
          + W.map(x => `<div class="wi6-line wi7-wait">${ic('users', 18, 2)}<span class="grow">${esc(first(x.name))} is asked${x.tell && !x.wi ? ' as soon as you’re online' : ''}</span><button type="button" class="n-link wi7-tb" data-act="wiAftBack" data-id="${esc(s.id)}" data-u="${esc(x.id)}">Take back</button></div>`).join('') + h.slice(z + 12);
      }
      if (canAfter(s)) { const i = h.indexOf('<button class="btn block mb8" data-act="shareCard"'); if (i >= 0) h = h.slice(0, i) + `<button type="button" class="n-link wi7-aft" data-act="wiAfter" data-id="${esc(s.id)}">${ic('users', 20, 2)}<span>${L.length || W.length ? 'Trained with someone else too?' : 'Trained with someone?'}</span></button>` + h.slice(i); }
      return h;
    }; }
  // someone says we trained together (they added me to a workout of theirs afterwards): yes or no. Mine of that day gets their name
  const sameDay = (p, q) => new Date(p).toDateString() === new Date(q).toDateString();
  const mineAt = (t, from) => D.sessions.filter(s => s.end && !s.est && !withOf(s).some(z => z.id === String(from)) && (Math.abs(s.start - t) < 6 * HOUR || sameDay(s.start, t))).sort((p, q) => Math.abs(p.start - t) - Math.abs(q.start - t))[0] || null;
  function aboutSheet(x) {
    const t = tOf(x.about), s = mineAt(t, x.from), fn = esc(first(x.by));
    A.openSheet(`<div class="wi6-top">${face(x.from, x.by, x.avatar_at)}<h2>${fn} says you trained together</h2></div>
      <p class="small muted">${esc(nameOf(x))}, ${esc(A.fmtDate(t))}. Say yes and both workouts say who you trained with.</p>
      ${s ? `<div class="card wi7-mine"><span>Your workout that day</span><b>${esc(cut(s.dayName || 'Workout', 40))}</b><span>${esc(A.fmtDate(s.start))}${A.fmtClock ? ` · ${esc(A.fmtClock(s.start))}` : ''}</span></div>` : `<p class="small muted mt8">You have no workout on that day in GymDay. A yes still puts your name on ${fn}’s.</p>`}
      <div class="auth-err hidden" id="authErr"></div>
      <button type="button" class="btn primary block mt12" data-act="wiYes" id="wiYesBtn">Yes, we did</button><button type="button" class="btn block mt8" data-act="wiNo">No, we didn’t</button>
      <div class="n-links mt8"><button type="button" class="n-link" data-act="ugcBlock" data-u="${esc(x.from)}" data-n="${esc(x.by)}">Block ${fn}</button></div>`, null, () => { cur = null; }); cur = x;
  }
  function yesAbout(x) {
    const s = mineAt(tOf(x.about), x.from);
    if (s) { joined(x, s); A.closeSheet(); A.rerender(); toast(`Your ${s.dayName ? `“${cut(s.dayName, 24)}”` : 'workout'} says you trained with ${first(x.by)}`); return; }
    inbox = inbox.filter(y => y.id !== x.id); remember({ id: String(x.from), name: cut(x.by || 'Club mate', 40) }); S.save(); A.closeSheet(); if (pages()) A.rerender();
    if (on()) C.workin.answer(x.id, true, null).then(() => toast(`${first(x.by)} is told`), e => { if (e && e.offline) { inbox = inbox.concat([x]); if (pages()) soft(); toast('No internet right now. Try again in a moment.'); } else toast(e && e.message ? e.message : 'That is no longer open'); });
  }

  // ---------------------------------------------------------------- 1.77: someone whose app is too old to be asked
  ACT.wiOld = el => {
    const p = (mates() || []).find(x => x.id === el.dataset.u); if (!p) return; const fn = esc(first(p.name));
    A.openSheet(`<div class="wi6-top">${face(p.id, p.name)}<h2>${fn} has an older GymDay</h2></div>
      <p class="small muted">Working in is new, so ${fn} can’t be asked yet. Tell ${fn} to update: you send a message, and GymDay shows a notice in ${fn}’s app once an update is out for that phone.</p>
      <button type="button" class="btn primary block mt12" data-act="wiTellUp" data-u="${esc(p.id)}">Tell ${fn} to update</button><button type="button" class="btn block mt8" data-act="wiBack">Back</button>`);
  };
  ACT.wiTellUp = async el => {
    const p = (mates() || []).find(x => x.id === el.dataset.u); if (!p) { A.closeSheet(); return; } if (el.disabled) return; el.disabled = true;
    let here = false; try { const r = C.workin.nudge ? await C.workin.nudge(p.id) : null; here = !!(r && r.here); } catch (e) { if (e && e.offline) { el.disabled = false; toast('No internet right now. Try again in a moment.'); return; } }          // a server without it: the message alone
    if (here) { await loadMates(true); toast(`${first(p.name)} has the update now`); ACT.wiBack(); return; }
    const L = [up.android ? `Android: ${up.android}` : '', up.ios ? `iPhone: ${up.ios}` : ''].filter(Boolean);
    await say(`I want to work in with you on GymDay: you get my workout to do with your own weights. It needs GymDay 1.76 or newer.${L.length ? ` Update here:\n${L.join('\n')}` : ' Update it as soon as the new version reaches you.'}`);
    ACT.wiBack();
  };
  // someone who is in no club with me yet: the invite of one of my clubs (the Clubs tab's own)
  ACT.wiInvite = async () => {
    let L = CU().clubs ? CU().clubs() : null; if (!Array.isArray(L) && C.clubs && C.clubs.list) { try { L = await C.clubs.list(); } catch (e) { L = null; } }
    L = (Array.isArray(L) ? L : []).filter(c => c && c.code && c.name);
    if (!L.length || !ACT.clubShare) { A.closeSheet(); A.setRoot('clubs'); toast('Open a club, then Invite, to bring someone in'); return; }
    if (L.length === 1) { ACT.clubShare({ dataset: { name: L[0].name, code: L[0].code } }); return; }
    A.openSheet(`<h2>Invite to which club?</h2><p class="small muted">They get a link. Once they have joined, they are in your list.</p><div class="n-rowsbox mt12">${L.slice(0, 12).map(c => `<button type="button" class="n-row" data-act="clubShare" data-name="${esc(c.name)}" data-code="${esc(c.code)}"><span class="n-rowt"><span class="n-rown">${esc(c.name)}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`).join('')}</div><button type="button" class="btn block mt12" data-act="wiBack">Back</button>`);
  };

  // ---------------------------------------------------------------- 1.77: you and one partner
  const theirs = {};          // what the other person's own workouts with me came to, as their clubs see them: { at, n, kg } by person
  function loadTheirs(u) {
    const c = theirs[u]; if (!on() || !C.clubs || !C.clubs.posts || (c && (c.busy || Date.now() - c.at < 5 * MIN))) return; theirs[u] = Object.assign({ at: 0, n: 0, kg: 0 }, c, { busy: true });
    C.clubs.posts(null, null, u, 30).then(r => { const L = (r && Array.isArray(r.items) ? r.items : []).filter(x => x && x.owner_id === u && Array.isArray(x.with) && x.with.some(p => p && p.me)); theirs[u] = { at: Date.now(), n: L.length, kg: L.reduce((t, x) => t + (+x.volume || 0), 0) }; if (A.top().name === 'wkWith') A.rerender(); })
      .catch(() => { theirs[u] = { at: Date.now(), n: 0, kg: 0 }; });
  }
  VIEWS.wkWith = {
    html(p) {
      const u = String((p && p.u) || ''), L = D.sessions.filter(s => yesOf(s).some(x => x.id === u)), e0 = L[0] && yesOf(L[0]).find(x => x.id === u), nm = (e0 && e0.name) || ((mates() || []).find(m => m.id === u) || {}).name || 'Club mate', fn = esc(first(nm));
      const top = `<div class="top pg-top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>You and ${fn}</h1><div class="sub">${L.length ? `${plural(L.length, 'workout')} together` : 'Working in'}</div></div></div>`;
      if (!L.length) return top + `<div class="card n-hero"><h2 class="n-h">Nothing together yet</h2><div class="n-p">Start a workout and pick ${fn} when GymDay asks who you’re training with.</div></div>`;
      loadTheirs(u);
      const LF = window.Lifted171, kgOf = s => (LF ? LF.kgOf(LF.sum(s).v) : 0), mine = L.reduce((t, s) => t + kgOf(s), 0), th = theirs[u], tk = th && th.kg > 0 ? th.kg : 0, both = mine + tk, ms = L.reduce((t, s) => t + S.gymMs(s), 0);
      const own = kg => (A.unit() === 'lb' ? kg / 0.45359237 : kg), big = kg => (LF ? LF.num(own(kg)) : `${A.fmtBig(Math.round(own(kg)))} ${A.unit()}`), c = LF && LF.on() && both >= LF.LEAST ? LF.pick(both, '', 'wk' + u) : null;
      let h = top + `<div class="card wi7-pg">${face(u, nm)}<span class="grow"><b>${esc(nm)}</b><span>First on ${esc(A.fmtDate(L[L.length - 1].start))}${L.length > 1 ? ` · last on ${esc(A.fmtDate(L[0].start))}` : ''}</span></span></div>
        <div class="card n-stats pg-sum"><div class="n-stat"><span class="n-stn">${L.length}</span><span class="n-stl">${L.length === 1 ? 'Workout' : 'Workouts'}</span></div><div class="n-stat"><span class="n-stn">${esc(A.fmtDur ? A.fmtDur(ms) : Math.round(ms / MIN) + ' min')}</span><span class="n-stl">Gym time</span></div><div class="n-stat"><span class="n-stn">${esc(big(both))}</span><span class="n-stl">${tk ? 'Lifted together' : 'You lifted'}</span></div></div>`;
      if (c) h += `<div class="card ea6 wi7-th">${LF.pic(c.k)}<span class="grow"><b>${tk ? 'Together you lifted' : 'In these workouts you lifted'} ${c.short ? 'almost ' : ''}${esc(LF.things(c))}</b><span>${tk ? `${esc(big(both))}: you ${esc(big(mine))}, ${fn} ${esc(big(tk))}. ` : `${esc(big(both))}. `}${esc(LF.T[c.k][3](LF.wt(LF.T[c.k][0])))}</span></span></div>`;
      else if (tk) h += `<p class="small muted wi7-n">You ${esc(big(mine))}, ${fn} ${esc(big(tk))}.</p>`;
      if (!tk && th && !th.busy) h += `<p class="xs dim wi7-n">What ${fn} lifted shows here when ${fn} shares workouts with a club you are in.</p>`;
      h += `<div class="sec-h"><span>Your workouts with ${fn}</span></div><div class="card n-rowsbox">${L.slice(0, 60).map(s => `<button type="button" class="n-row" data-act="openSession" data-id="${esc(s.id)}"><span class="n-rowt"><span class="n-rown">${esc(s.dayName || 'Workout')}</span><span class="n-rows">${esc(A.fmtDate(s.start))} · ${esc(A.fmtDur ? A.fmtDur(S.gymMs(s)) : '')}${kgOf(s) > 0 ? ` · ${esc(big(kgOf(s)))}` : ''}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`).join('')}</div>`;
      return h;
    }
  };

  // a workout in the clubs' list: who it was with, as the server says it for this reader
  const fAll = f => (f && Array.isArray(f.with) ? f.with.filter(p => p && p.id) : []);
  const fWith = f => { const had = new Set(); return fAll(f).filter(p => !had.has(p.id) && had.add(p.id)); };          // someone named twice (each asked the other, and both said yes) is said once
  const chip = f => { const L = fWith(f); return L.length ? `<span class="po-c wi6-c">${ic('users', 17, 2)}With ${esc(names(L.map(p => (p.me ? 'you' : first(p.name)))))}</span>` : ''; };
  // the menu of a workout in the list: my name on someone's workout, the names on mine
  function more(f, L, R) {
    const W = fWith(f); if (!W.length || !on()) return; const k = ` data-o="${esc(f.owner_id)}" data-w="${esc(f.id)}"`;
    if (f.me) L.push(R('wiHide', 'users', W.length === 1 ? `Take ${esc(first(W[0].name))}’s name off` : 'Take the names off', 'Your workout no longer says who it was with', { data: k, end: '' }));
    else if (W.some(p => p.me)) L.push(R('wiMine', 'users', 'Take my name off', `${esc(first(f.name))}’s workout no longer says it was with you`, { data: k, end: '' }));
  }
  const refresh = () => { const P = window.Posts171; if (P && P.refresh) P.refresh(); };
  async function setAll(ids, show, name, done) { try { for (const id of ids) await C.workin.set(id, show, name); toast(done); refresh(); } catch (e) { toast(e && e.offline ? 'No internet right now. Try again in a moment.' : (e && e.message) || 'That didn’t work'); } }
  const fOf = el => { const P = window.Posts171; return P && P.find ? P.find(el.dataset.o + '|' + el.dataset.w) : null; };
  ACT.wiHide = el => { const f = fOf(el); A.closeSheet(); if (!f) return; const s = D.sessions.find(x => String(x.id) === String(f.id)); if (s) { withOf(s).forEach(x => { x.hide = 1; }); S.save(true); } setAll(fAll(f).map(p => p.wi).filter(Boolean), false, null, 'Taken off'); };
  ACT.wiMine = el => { const f = fOf(el); A.closeSheet(); if (!f) return; setAll(fAll(f).filter(p => p.me).map(p => p.wi).filter(Boolean), null, false, 'Your name is off'); };
  // the page where a post is written: one switch for each person the workout was with
  function postRow(s, busy) {
    const L = yesOf(s).filter(x => x.wi); if (!L.length || !on()) return '';
    return L.map((x, i) => `<label class="pn-see wi6-pn row">${ic('users', 22, 1.9)}<span class="grow"><b>With ${esc(first(x.name))}</b><span>${x.hide ? 'Their name is not on this workout' : 'Their name is on this workout, for your clubs'}</span></span><input type="checkbox" data-bind="wiShow" data-id="${esc(s.id)}" data-i="${i}" ${x.hide ? '' : 'checked'}${busy ? ' disabled' : ''}></label>`).join('');
  }
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.bind === 'wiShow') { const s = D.sessions.find(x => String(x.id) === String(t.dataset.id)), x = s && yesOf(s).filter(y => y.wi)[+t.dataset.i]; if (!x) return; const show = !!t.checked; if (show) delete x.hide; else x.hide = 1; S.save(true); const sub = t.parentElement && t.parentElement.querySelector('.grow > span'); if (sub) sub.textContent = show ? 'Their name is on this workout, for your clubs' : 'Their name is not on this workout';
      Promise.all(rowsOf(x).map(w => C.workin.set(w, show, null))).then(refresh).catch(err => { toast(err && err.offline ? 'No internet right now. Try again in a moment.' : (err && err.message) || 'That didn’t work'); }); }
    else if (t.dataset.bind === 'optWkAsk') { if (t.checked) delete st().wkAsk; else st().wkAsk = false; S.save(true); toast(t.checked ? 'GymDay asks before each workout' : 'GymDay no longer asks. “Work in with someone” is at the foot of a workout.'); }
  });
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (ready() ? `<div class="row" style="padding:6px 0"><div class="grow">Ask who I’m working in with<div class="xs dim">As a workout starts: someone from your clubs gets the same workout, with their own weights</div></div><input type="checkbox" data-bind="optWkAsk" ${askOn() ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''));

  // ---------------------------------------------------------------- when it looks
  // 1.78 (32): with the other parts that look for something new, in one call (cloud.js: beat); the list of 1.76, on a server without the feed, still by itself
  const beats = !!(C.beat && !C.beat.off()); if (beats) C.beat.add('feed', { want: () => on() && pages(), last: () => inAt, every, go: () => checkInbox(true) });
  const after0 = A.afterRender;
  A.afterRender = function (name) {
    const r = after0 ? after0.apply(this, arguments) : undefined; seen();
    if (name === 'session') { setTimeout(maybeAsk, 350); again(); late(); }
    if (pages()) { checkInbox(); setTimeout(pop, 500); }
    return r;
  };
  const resume0 = window.appResume; window.appResume = () => { if (resume0) resume0(); woke = Date.now(); checkInbox(true); poll(); tell(); late(); };
  window.onWorkinLink = () => { woke = Date.now(); if (V7 && !D.active && !sheetOpen() && !typing() && !pages()) A.setRoot('days'); checkInbox(true); };          // 1.77
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { woke = Date.now(); checkInbox(); poll(); } });
  setInterval(() => { if (document.hidden || !on()) return; seen(); tell(); again(); poll(); late(); if (pages()) { if (!beats) checkInbox(); pop(); } }, 20000);
  setTimeout(() => { if (C.signedIn()) checkInbox(true); }, 1800);
  if (C.on) C.on(() => { if (C.signedIn() && M.wkOk !== uid()) checkInbox(true); });          // signed in just now

  window.WorkIn176 = { on, ready, mates, loadMates, dayOf, bar, end, card, chip, more, postRow, check: checkInbox, poll, tell, maybeAsk, inbox: () => inbox, withOf, yesOf, names,
    fed: () => fed, up: () => up, adds: () => adds, tellAdds, loadLive, live: () => live.by, canAfter };          // 1.77
})();
