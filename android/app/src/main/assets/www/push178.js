/* GymDay 1.78 · notifications from clubs (push178.js; its styles are in dayline178.css).
   The server's part is gymday-update-v1.27.sql and the function gd-push. It is switched off there until the keys for it exist, so the app asks once a day whether
   it is on and shows nothing of it until then; no new version of the app is needed when it is switched on. Then:
   · the phone gets its address for notifications from Google or Apple (Push.java, Push.swift) and hands it to the account, with what this person wants to be told
     and which clubs stay silent; signing out takes it away again, on the server and on the phone;
   · Settings → Notifications has "From your clubs";
   · after writing something (a message, a comment, a plan, days, an asking to work in) the app asks gd-push to send what is due;
   · what comes while GymDay is open shows no notification: the app looks for what is new at once instead of at its next look.
   window.__push178 = false, before the page loads: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, C = window.Cloud; if (!A || !S || !C || !C.push || !C.configured || window.__push178 === false) return;
  const { ACT, esc } = A, M = S.meta, D = () => S.data.settings, B = S.isAndroid ? window.Android : (window.__native || null), has = f => !!B && typeof B[f] === 'function', call = (f, ...a) => { try { return B[f](...a); } catch (e) { return undefined; } };
  const DAY = 864e5, keep = () => { try { S.saveMeta(); } catch (e) { /* the next one */ } }, uid = () => { const u = C.signedIn() && C.user(); return (u && u.id) || ''; };
  const on = () => !!(M.push && M.push.on), phone = () => has('pushOn'), clubs = () => (window.CloudUI && window.CloudUI.clubsKept && window.CloudUI.clubsKept()) || null, P = () => D().push || {};
  const KINDS = [['workin', 'Someone wants to work in with you'], ['comment', 'Comments on your workouts'], ['chat', 'Messages in the chat'], ['plan', 'Someone plans a workout'], ['days', 'Workout days sent to you']];
  const wants = () => on() && phone() && !!uid() && !P().no, may = () => !has('notifAllowed') || !!call('notifAllowed');
  // what the server is to know: the kinds that are off, the silent clubs
  function prefs() { const p = P(), o = {}; KINDS.forEach(([k]) => { if (p.off && p.off[k]) o[k] = false; }); if (p.mute && p.mute.length) o.mute = p.mute.slice(0, 60); return o; }
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

  // ---------------- is it switched on? ----------------
  let busy = false, tryAt = 0;
  async function look(force) {
    if (!uid() || busy || document.hidden || Date.now() < tryAt) return; const c = M.push; if (!force && c && Date.now() - c.at < 20 * 36e5 && Date.now() >= c.at) { arm(); return; }
    busy = true; const was = on();
    try { const d = await C.push.config(), y = !!(d && d.on === true); M.push = y ? { on: true, at: Date.now(), cfg: { android: d.android || null, ios: !!d.ios } } : { on: false, at: Date.now() }; keep(); }
    catch (e) { if (e && (e.status === 404 || /^(PGRST202|42883)$/.test(String(e.code || '')))) { M.push = { on: false, at: Date.now() }; keep(); } else tryAt = Date.now() + 6e5; }          // (a server without it: asked again tomorrow; no internet: in ten minutes)
    busy = false; if (was && !on()) drop(); arm(); if (was !== on() && A.inSettings && A.inSettings()) A.rerender();
  }
  // ---------------- this phone's address ----------------
  let told = '', regT = 0;
  function arm() { if (wants() && may()) { told = ''; call('pushOn', JSON.stringify(M.push.cfg || {})); } else if (M.pushTok && uid()) quiet(); }
  window.__push = o => { if (!o || typeof o !== 'object') return; if (o.t) { told = String(o.t); reg(told, o.k === 'ios' ? 'ios' : 'android'); } };
  async function reg(t, k) {
    if (!/^[A-Za-z0-9_:.-]{20,600}$/.test(t) || !wants()) return; const u = uid(), tz = -new Date().getTimezoneOffset(), p = prefs(), h = hash([t, u, k, tz, JSON.stringify(p)].join('|')), old = M.pushTok; if (old && old.h === h && Date.now() - old.at < 7 * DAY && Date.now() >= old.at) return;
    let r; try { r = await C.push.register(t, k, tz, p); } catch (e) { return; }          // (at the next opening again)
    if (uid() !== u) return; if (r === true) { if (old && old.t && old.t !== t) C.push.unregister(old.t).catch(() => { }); M.pushTok = { t, k, u, h, at: Date.now() }; keep(); } else if (r === false) { M.push = { on: false, at: Date.now() }; keep(); drop(); }
  }
  const later = () => { clearTimeout(regT); regT = setTimeout(() => { const k = M.pushTok; if (!wants()) { if (k) quiet(); } else if (k) reg(k.t, k.k); else arm(); }, 900); };
  const within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => { }), new Promise(r => setTimeout(r, ms))]);
  function drop() { if (M.pushTok) { delete M.pushTok; keep(); } if (has('pushOff')) call('pushOff'); }          // the phone itself: its address is given back, so whatever is still sent to it is lost
  async function quiet(all) { const k = M.pushTok; if (!k && !all) return; const t = k && k.t; drop(); await within(C.push.unregister(all ? null : t), 4000); }
  // signing out (cloud.js): this phone, or every phone of the account; a new password: every phone, then this one again
  const leave = async all => { if (!on() && !M.pushTok) return; await quiet(all); };
  const only = () => { if (!on() || !uid()) return; const k = M.pushTok; if (M.pushTok) { delete M.pushTok; keep(); } within(C.push.unregister(null), 8000).then(() => { if (k && wants()) reg(k.t, k.k); }); };

  // ---------------- sending what is due, and what comes in while GymDay is open ----------------
  let pokeT = 0; const poke = () => { if (!on() || pokeT) return; pokeT = setTimeout(() => { pokeT = 0; if (uid()) C.push.go().catch(() => { }); }, 500); };
  window.__pushNews = (kind, go) => { const m = /^chat:([0-9a-f-]{36})$/.exec(String(go || '')); if (C.beat && C.beat.now) C.beat.now(); if (m && window.CloudUI && window.CloudUI.chatLook) window.CloudUI.chatLook(m[1]); if (kind === 'days' && window.ShareDays) window.ShareDays.check(true); };

  // ---------------- where a tap leads (native.js onShortcut) ----------------
  const go0 = window.onShortcut; window.onShortcut = to => {
    to = String(to || ''); const m = /^(chat|club):([0-9a-f-]{36})$/.exec(to), CU = window.CloudUI;
    if (!m && !['bell', 'days', 'workin'].includes(to)) { if (go0) go0(to); return; }
    if (to === 'workin') { A.closeSheet(); if (window.onWorkinLink) window.onWorkinLink(); return; }
    A.closeSheet(); if (to === 'days') { A.reset('days'); if (uid() && window.ShareDays) window.ShareDays.check(true); return; }
    A.reset('clubs'); if (!uid() || !CU) return;
    if (m) { CU.openClub(m[2], m[1] === 'chat' ? 'chat' : ''); return; }
    if (ACT.poBell) within(CU.newsNow ? CU.newsNow() : null, 3500).then(() => { const s = document.getElementById('sheet'); if (A.rootName() === 'clubs' && A.depth() === 1 && (!s || s.classList.contains('hidden'))) ACT.poBell(); });
  };

  // ---------------- Settings → Notifications: From your clubs ----------------
  // (the list of clubs is asked for when the page needs it and this phone doesn't know it yet)
  let askedAt = 0; const shows = () => {
    if (!on() || !phone() || !uid()) return false; const l = clubs(); if (l) return l.length > 0;
    if (window.CloudUI && window.CloudUI.loadClubs && Date.now() - askedAt > 30000) { askedAt = Date.now(); window.CloudUI.loadClubs().then(() => { const t = A.top(); if ((clubs() || []).length && t.name === 'setPage' && (t.params || {}).p === 'notifs') A.rerender(); }).catch(() => { }); } return false;
  };
  function card() {
    if (!shows()) return ''; const p = P(), y = !p.no, L = clubs(), row = (b, t, c) => `<label class="row nt-more"><span class="grow">${t}</span><input type="checkbox" data-bind="${b}" ${c ? 'checked' : ''}></label>`;
    return `<div class="card nt-card${y ? '' : ' nt-off'}" id="puCard"><div class="row"><span class="nt-ic" aria-hidden="true">👥</span><div class="grow nt-t">From your clubs</div><input type="checkbox" data-bind="puAll" aria-label="From your clubs" ${y ? 'checked' : ''}></div>
      <div class="small muted nt-s">As soon as it happens: who and where, never the words. Nothing between 10 pm and 7 am, except when someone wants to work in with you.</div>
      ${y ? `${KINDS.map(([k, t]) => row('pu_' + k, t, !(p.off && p.off[k]))).join('')}<div class="pu-h">${L.length > 1 ? 'Which clubs' : 'Which club'}</div>${L.map(c => row('puc_' + esc(c.id), esc(c.name || 'Club'), !(p.mute || []).includes(c.id))).join('')}` : ''}</div>`;
  }
  document.addEventListener('change', e => {
    const t = e.target, b = t && t.dataset ? t.dataset.bind || '' : ''; if (!/^(puAll$|pu_|puc_)/.test(b)) return; const s = D(), p = s.push = Object.assign({}, s.push);
    if (b === 'puAll') { if (t.checked) delete p.no; else p.no = true; if (t.checked && !may()) { if (!M.notifAsked && has('notifAsk')) { M.notifAsked = true; keep(); call('notifAsk'); } } }
    else if (b.startsWith('puc_')) { const id = b.slice(4), m = (p.mute || []).filter(x => x !== id); if (!t.checked) m.push(id); if (m.length) p.mute = m; else delete p.mute; }
    else { const k = b.slice(3), o = Object.assign({}, p.off); if (t.checked) delete o[k]; else o[k] = 1; if (Object.keys(o).length) p.off = o; else delete p.off; }
    if (!Object.keys(p).length) delete s.push; S.save(); later(); if (b === 'puAll') A.rerender();
  });
  const perm0 = window.onNotifPerm; window.onNotifPerm = (ok, how) => { if (perm0) perm0(ok, how); if (ok) arm(); };          // (how: which way the phone answered; remind173.js goes by it)

  // ---------------- when it looks ----------------
  C.on(ev => { if (ev && ev !== 'auth') return; if (!uid()) { if (M.pushTok) drop(); } else setTimeout(look, 1500); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(look, 2500); });
  setTimeout(look, 6000);
  window.Push178 = { on, wants, card, poke, leave, only, look, prefs, state: () => ({ push: M.push, tok: M.pushTok ? { k: M.pushTok.k, at: M.pushTok.at } : null, told: !!told }) };
})();
