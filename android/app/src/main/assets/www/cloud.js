/* GymDay – account, sync and clubs. Talks to the GymDay Supabase project with plain fetch (no library). */
(function () {
  const S = window.Store, M = S.meta;
  // The server is normally built into the app (config.js). A copy built without one can be pointed at a server by hand.
  const baked = window.GYMDAY_CLOUD && window.GYMDAY_CLOUD.url && window.GYMDAY_CLOUD.key ? window.GYMDAY_CLOUD : null;
  const cfg = baked || M.server || {};
  const base = String(cfg.url || '').replace(/\/+$/, '');
  const configured = /^https?:\/\//.test(base) && !!cfg.key;
  const BUCKET = 'gymday-photos';

  // ---------------- small event bus: 'status' | 'data' | 'auth' | 'photos' ----------------
  const listeners = [];
  const state = { status: 'idle', error: '', lastSync: M.lastSync || 0 };   // idle | syncing | ok | offline | error | signedout
  // 1.62: what the one call when the app opens (gd_start) brought back, and who it is for (see "one call when the app opens" below)
  const ST = { p: null, d: null, at: 0, asked: 0, off: false, since: '', uid: '', gen: 0, used: {} };
  function fire(ev) { listeners.forEach(fn => { try { fn(ev, state); } catch (e) { console.warn(e); } }); }
  function setStatus(s, err) { state.status = s; state.error = err || ''; fire('status'); }

  // ---------------- http ----------------
  function CloudError(msg, o) { const e = new Error(msg); Object.assign(e, o || {}); return e; }
  function friendly(status, j) {
    const code = j && (j.error_code || j.code || j.error), msg = (j && (j.msg || j.message || j.error_description)) || '';
    if (code === 'P0001' && msg) return msg;                       // our own messages from the server, written for people
    if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || status === 429) return 'Too many tries just now. Wait a minute, then try again.';
    if (code === 'otp_expired' || /expired or is invalid/i.test(msg)) return 'That code is wrong or has run out. Check it, or send a new one.';
    if (code === 'captcha_failed' || /captcha/i.test(msg)) return "The check that you're a person didn't pass. Try again.";          // 1.62: the bot check
    if (code === 'validation_failed' || code === 'email_address_invalid' || /validate email|invalid format/i.test(msg)) return "That doesn't look like an email address.";
    if (code === 'otp_disabled' || code === 'signup_disabled' || code === 'email_provider_disabled') return 'Signing in by email code is switched off on the server.';
    if (code === 'PGRST202' || code === '42883') return "The GymDay server isn't set up yet (its setup file hasn't been run).";
    if (status >= 500) return 'The server had a problem. Try again in a moment.';
    return msg || ('Something went wrong (' + status + ').');
  }
  async function http(path, opt) {
    opt = opt || {};
    const headers = Object.assign({ apikey: cfg.key }, opt.headers || {});
    if (opt.token) headers.Authorization = 'Bearer ' + opt.token;
    let body = opt.body;
    if (body != null && !(body instanceof Blob)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), opt.timeout || 25000);
    let res, text = '', blob = null;
    try {
      res = await fetch(base + path, { method: opt.method || 'POST', headers, body, signal: ctl.signal });
      if (opt.blob && res.ok) blob = await res.blob(); else text = await res.text();
    } catch (e) { throw CloudError("Can't reach the server. Check your internet connection.", { offline: true }); }
    finally { clearTimeout(timer); }
    if (blob) return blob;
    let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) { }
    if (!res.ok) throw CloudError(friendly(res.status, json), { status: res.status, code: json && (json.error_code || json.code || json.error), raw: text });
    return json;
  }

  // ---------------- sign-in by emailed code ----------------
  const signedIn = () => configured && !!(M.session && M.session.refresh_token);
  const sessOf = sess => ({ access_token: sess.access_token, refresh_token: sess.refresh_token,
    expires_at: sess.expires_at || Math.floor(Date.now() / 1000) + (sess.expires_in || 3600),
    user: { id: sess.user.id, email: sess.user.email } });
  function keep(sess) { M.session = sessOf(sess); S.saveMeta(); }
  // 1.62 (B1): signing in to another account than the one whose workouts are on this phone. Until the person answers "start
  // clean / add them / cancel" (cloudui.js), the new sign-in only waits (M.pending): signedIn() stays false, so nothing is saved
  // to it, nothing is uploaded and nothing is read from it. The app opened again asks again (start below).
  const otherOwner = uid => !!(M.owner && M.owner.id && M.owner.id !== uid && S.hasData());
  function hold(sess) {
    if (otherOwner(sess.user.id)) { M.pending = sessOf(sess); S.saveMeta(); }
    else { M.pending = null; keep(sess); }
  }
  const pending = () => (configured && M.pending && M.pending.refresh_token ? { email: M.pending.user.email, from: (M.owner || {}).email || '' } : null);
  // the answer: 'clean' (this phone is emptied, then the account's own data comes in), 'add' (this phone's workouts go into the
  // account) or 'cancel' (the waiting sign-in is ended on the server too)
  async function settle(pick) {
    const p = M.pending; if (!p) return false;
    M.pending = null;
    if (pick !== 'clean' && pick !== 'add') {
      S.saveMeta();
      try { await http('/auth/v1/logout?scope=local', { token: p.access_token, timeout: 6000 }); } catch (e) { }
      setStatus('idle'); fire('auth'); return false;
    }
    if (pick === 'clean') S.wipeLocal();
    M.session = p; M.rev = null; M.hash = null; M.sent = null; M.owner = { id: p.user.id, email: p.user.email }; S.saveMeta();
    setStatus('idle'); fire('auth');
    return true;
  }
  // belt and braces: sync and the uploads never run for an account other than the one this phone's workouts belong to
  const ownerOk = () => !(M.owner && M.owner.id && M.session && M.session.user && M.owner.id !== M.session.user.id);
  function forget() {
    ST.gen++; ST.p = null; ST.d = null; ST.used = {};                                     // 1.62: nothing the opening call brought belongs to the next account
    Object.keys((M.pics || {}).u || {}).forEach(k => S.deletePhoto('av_' + k)); Object.keys((M.pics || {}).c || {}).forEach(k => S.deletePhoto('lg_' + k));
    Object.keys(M.postPics || {}).forEach(k => S.deletePhoto('po_' + k)); M.postPics = null; M.bellAt = null;          // 1.71: photos of posts
    Object.keys(M.mealPics || {}).forEach(k => S.deletePhoto('mp_' + k));                  // 1.48: photos of meals club mates put up
    M.session = null; M.pending = null; M.rev = null; M.hash = null; M.sent = null; M.shared = {}; M.photos = {}; M.profile = null; M.pics = null; M.bestsHash = null; M.newsSeen = null; M.foodShared = {}; M.foodBase = null; M.foodAsked = 0; M.mealPics = null; M.cc = null; M.blocked = {}; M.reportQ = []; M.blockQ = []; S.saveMeta();     // 1.62: M.cc = the last club pages kept on the phone
  }
  // 1.62: the bot check. When the server asks for one (Supabase's CAPTCHA switch, with Cloudflare Turnstile), sending a code and
  // signing in with a password carry the token of the check. Which check (its site key) the server says (gd_bot, server v1.16): no
  // key, or a server without gd_bot, means no check, exactly as before. The check itself is GymDay's own page on the website, which
  // shows Turnstile. In the Android app it opens in a WebView of its own that has no bridge (BotCheck.java), never inside the app's
  // WebView (frame-src 'none'); the website copy frames it. That page hands back only the token (cloudui.js botToken).
  const BOT_PAGE = 'https://nomercyninja0.github.io/GymDay/check.html';
  let botKey;                                                     // undefined: not asked yet in this run of the app; '': no check
  async function botSite() {
    if (botKey !== undefined) return botKey;
    try { const v = await http('/rest/v1/rpc/gd_bot', { body: {}, timeout: 8000 }); botKey = typeof v === 'string' && /^[0-9A-Za-z_-]{10,80}$/.test(v) ? v : ''; }
    catch (e) { if (e.offline) throw e; botKey = ''; }           // an older server (no gd_bot): no check
    return botKey;
  }
  const withBot = (body, captcha) => (captcha ? Object.assign(body, { gotrue_meta_security: { captcha_token: String(captcha) } }) : body);
  async function sendCode(email, captcha) { await http('/auth/v1/otp', { body: withBot({ email, create_user: true }, captcha) }); }
  async function verifyCode(email, token) {
    const s = await http('/auth/v1/verify', { body: { type: 'email', email, token } });
    if (!s || !s.access_token || !s.user) throw CloudError('Could not sign in. Send a new code and try again.');
    forget(); hold(s); setStatus('idle'); fire('auth');
    return { id: s.user.id, email: s.user.email };
  }
  // 1.30: an account that was given a password in Supabase signs in with it. For app store reviewers, who cannot read the
  // emailed code: everyone else signs in by code as before (GymDay never asks anyone to make a password).
  async function signInPassword(email, password, captcha) {
    let s;
    try { s = await http('/auth/v1/token?grant_type=password', { body: withBot({ email, password }, captcha) }); }
    catch (e) {
      if (window.__calm !== false) {          // 1.44.1: the reason said
        if (e.code === 'email_not_confirmed') throw CloudError("This account's email isn't confirmed yet. Sign in with the emailed code once.", { status: e.status, code: e.code });
        if (e.status === 400 || e.status === 401) throw CloudError("That email and password don't match. If this account has no password yet: sign in with the emailed code, then set one in Settings → Account → Password.", { status: e.status, code: e.code });
      }
      if (e.status === 400 || e.status === 401) throw CloudError('That email and password did not work.', { status: e.status }); throw e;
    }
    if (!s || !s.access_token || !s.user) throw CloudError('Could not sign in. Try again.');
    forget(); hold(s); setStatus('idle'); fire('auth');
    return { id: s.user.id, email: s.user.email };
  }
  // 1.44.1: a password for the account that is signed in (with the emailed code): typed by the person, sent to the server, kept nowhere
  // 1.64: with the current password when the account has one (Supabase "Require current password when updating"); its two refusals
  // (the Auth server's codes: current_password_required, and current_password_invalid for a wrong one) say so in words and carry their
  // code for the sheet, which knows them as current_password_required and current_password_mismatch
  async function setPassword(password, current) {
    const body = current ? { password, current_password: current } : { password };
    try { await authed(t => http('/auth/v1/user', { method: 'PUT', body, token: t })); if (window.Push178) window.Push178.only(); }          // 1.78 (18): a new password signs out the other phones, so they are not told anything any more either
    catch (e) {
      if (e.code === 'current_password_required') throw CloudError('Type your current password too.', { status: e.status, code: e.code });
      if (e.code === 'current_password_invalid' || e.code === 'current_password_mismatch') throw CloudError("That isn't this account's current password.", { status: e.status, code: 'current_password_mismatch' });
      if (e.code === 'weak_password') throw CloudError('Too easy to guess. Use at least 8 characters, with letters and numbers.', { status: e.status });
      if (e.code === 'same_password') throw CloudError("That is this account's password already.", { status: e.status });
      if (e.code === 'reauthentication_needed' || e.code === 'reauth_nonce_missing') throw CloudError('For this, sign out and sign in again with the emailed code first.', { status: e.status });
      throw e;
    }
  }
  // 1.65: how this sign-in was made, from the access token's own record (its "amr"): 'code' for the emailed code (or a link, or a
  // password reset), 'password', or '' when it can't be told. The server wants the current password for a new one only after a
  // password sign-in: with "Require current password when updating" on, a sign-in made with the emailed code is spared (Supabase
  // treats it as a reset; the Auth server's Session.IsRecovery: otp, magiclink, recovery).
  function signInWay() {
    try {
      const t = M.session && M.session.access_token, part = typeof t === 'string' ? t.split('.')[1] : '';
      if (!part) return '';
      const b64 = part.replace(/-/g, '+').replace(/_/g, '/'), pad = b64 + '='.repeat((4 - b64.length % 4) % 4);
      const pl = JSON.parse(decodeURIComponent(Array.from(atob(pad), ch => '%' + ch.charCodeAt(0).toString(16).padStart(2, '0')).join('')));
      const ms = (pl && Array.isArray(pl.amr) ? pl.amr : []).map(x => String((x && typeof x === 'object' ? x.method : x) || '').toLowerCase());
      if (ms.some(m => m === 'otp' || m === 'magiclink' || m === 'recovery')) return 'code';
      if (ms.includes('password')) return 'password';
    } catch (e) { }
    return '';
  }
  // 1.65 "Forgot it?" (Settings → Account → Password): the emailed code again, for the account that is signed in. Its sign-in takes the
  // place of this one (the same account: nothing on the phone changes); made with the code, it may set a new password without the
  // current one. A code for another account is refused and its sign-in ended at once.
  async function reverify(email, token) {
    const u = M.session && M.session.user, old = M.session && M.session.access_token;
    if (!u) throw CloudError('Sign in first.', { signedOut: true });
    const s = await http('/auth/v1/verify', { body: { type: 'email', email: String(email || '').trim().toLowerCase(), token: String(token || '').replace(/\D/g, '') } });
    if (!s || !s.access_token || !s.user) throw CloudError('Could not check the code. Send a new one and try again.');
    if (s.user.id !== u.id) {
      try { await http('/auth/v1/logout?scope=local', { token: s.access_token, timeout: 6000 }); } catch (e) { }
      throw CloudError('That code was for another account.', { code: 'other_account' });
    }
    keep(s);
    if (old && old !== s.access_token) { try { await http('/auth/v1/logout?scope=local', { token: old, timeout: 6000 }); } catch (e) { } }          // the password sign-in it replaces
    return { id: s.user.id, email: s.user.email };
  }
  let refreshing = null;
  function refresh() {
    if (!refreshing) refreshing = (async () => {
      try { keep(await http('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: M.session.refresh_token } })); }
      catch (e) {
        if (!e.offline && e.status >= 400 && e.status < 500 && e.status !== 429) {   // the sign-in itself is no longer good
          M.session = null; M.rev = null; M.hash = null; M.sent = null; S.saveMeta(); setStatus('signedout'); fire('auth');
          throw CloudError('You were signed out. Sign in again to keep saving to your account.', { signedOut: true });
        }
        throw e;
      } finally { refreshing = null; }
    })();
    return refreshing;
  }
  async function authed(fn) {
    if (!signedIn()) throw CloudError('Sign in first.', { signedOut: true });
    if (M.session.expires_at - Date.now() / 1000 < 60) await refresh();
    try { return await fn(M.session.access_token); }
    catch (e) {
      if (!e.offline && (e.status === 401 || /jwt/i.test(e.raw || ''))) { await refresh(); return fn(M.session.access_token); }
      throw e;
    }
  }
  const call = (fn, args) => (window.Agent && window.Agent.hold && window.Agent.hold(fn) ? Promise.reject(Object.assign(new Error('Do it for me asks you first'), { held: true })) : authed(t => http('/rest/v1/rpc/' + fn, { body: args || {}, token: t })));          // 1.79: what others would see waits for the person's yes (agent.js)
  // ---------------- 1.62: one call when the app opens ----------------
  // Opening the app used to ask the server about seven things, one call each: the account's revision (sync), the profile, the newest
  // version, a notice, what's new in the clubs, shared days waiting, and blocked people. Server v1.15 answers all seven in one call,
  // gd_start. It is asked when the app opens (and when the app comes back after a few minutes away). Each piece is handed on once,
  // to the part of the app that was going to ask for it, if that asks within 30 seconds. Everything else, and everything on a server
  // that has no gd_start yet (404), is asked for on its own, exactly as before; so is any piece that did not arrive.
  const FROM_START = { gd_rev: 'rev', gd_profile: 'profile', gd_days_inbox: 'inbox', gd_blocks: 'blocks', gd_news: 'news' };
  const ST_TTL = 30000, ST_WAIT = 3000, ST_AGAIN = 180000;
  function within(p, ms) { return new Promise(res => { const t = setTimeout(res, ms); p.then(() => { clearTimeout(t); res(); }, () => { clearTimeout(t); res(); }); }); }
  function startAsk() {
    if (!signedIn() || ST.off) return;
    const gen = ++ST.gen;
    ST.d = null; ST.used = {}; ST.asked = ST.at = Date.now(); ST.uid = M.session.user.id; ST.since = new Date(Date.now() - 7 * 86400000).toISOString();
    ST.p = call('gd_start', { p_since: ST.since }).then(d => { if (gen === ST.gen && d && d.v === 1) { ST.d = d; ST.at = Date.now(); } })
      .catch(e => { if (e && ((e.status && e.status !== 401 && e.status !== 429) || /^(PGRST202|42883)$/.test(String(e.code || '')))) ST.off = true; });   // never fails: no answer means the separate calls. No gd_start (404) or a server error: not asked again until the app is opened again
  }
  // the piece called `key`, once, if the opening call has brought it and it is still fresh; else null
  async function took(key, args) {
    const p = ST.p; if (!p) return null;
    await within(p, ST_WAIT);
    const d = ST.d;
    if (Date.now() - ST.at > ST_TTL) { if (ST.p === p) ST.p = null; return null; }
    if (!d || ST.p !== p || !signedIn() || M.session.user.id !== ST.uid || ST.used[key] || !Object.prototype.hasOwnProperty.call(d, key)) return null;
    if (key === 'news') { const s = Date.parse(args && args.p_since); if (!(Math.abs(s - Date.parse(ST.since)) < 120000)) return null; }      // only the same "since"
    ST.used[key] = 1; return { v: d[key] };
  }
  const rpc = (fn, args) => {
    const b = fromBeat(fn, args); if (b) return Promise.resolve(b.v);          // 1.78 (32)
    const k = FROM_START[fn];
    if (!k || !ST.p) return TELLS[fn] ? call(fn, args).then(r => { if (window.Push178) window.Push178.poke(); return r; }) : call(fn, args);
    return took(k, args).then(r => (r ? r.v : call(fn, args)));
  };
  // 1.78 (18): what somebody else may be told about by a notification (push178.js); gd-push only sends what the server has noted down itself
  const TELLS = { gd_chat_send: 1, gd_comment: 1, gd_post_plan: 1, gd_days_share: 1, gd_workin_ask: 1, gd_workin_answer: 1, gd_workin_after: 1 };
  // 1.78 (105, 114): problem reports and corrections of meal reads, each only with a yes (better178.js; server v1.28), and the lists of the person who looks after GymDay
  const better = {
    problem: (list, os, osv) => rpc('gd_problem', { p_list: list, p_os: os || '', p_osv: osv || '' }), fix: (list, src) => rpc('gd_read_fix', { p_list: list, p_src: src || 'photo' }),
    problems: () => rpc('gd_problem_list'), problemDone: (msg, place) => rpc('gd_problem_done', { p_msg: msg, p_place: place || '' }), fixes: () => rpc('gd_read_fix_list', { p_limit: 100 })
  };
  const push = {
    config: () => rpc('gd_push_config'),
    register: (token, kind, tz, prefs) => rpc('gd_push_register', { p_token: token, p_kind: kind, p_tz: tz, p_prefs: prefs || {} }),
    unregister: token => rpc('gd_push_unregister', { p_token: token || null }),          // null: every phone of this account
    go: () => authed(t => http('/functions/v1/gd-push', { body: {}, token: t, timeout: 15000 }))
  };
  // ---------------- 1.78 (32): one "anything new?" while GymDay is open ----------------
  // Three parts of the app look for something new, each by its own clock: the account's revision (sync, about every 3 minutes), what's new in the
  // clubs (3 minutes) and the askings to work in (40 seconds, later 2 minutes). Every look was a call of its own, and a phone's radio stays awake
  // for some seconds after each. Now one clock looks: when a part is due, the others that will be due soon come along in the same call (gd_pulse,
  // server v1.26). Nothing is asked for later than before, some of it earlier. Each piece is handed on the way the opening call's pieces are: the
  // part asks for it as always and finds it here. A server without gd_pulse, or a piece that did not come: that part asks on its own, as before.
  // beat.add(piece, { want: may it be asked now, last: when it was asked, every: how often (ms), go: ask for it })
  const BEAT = new Map(), BEAT_FN = { gd_rev: 'rev', gd_news: 'news', gd_workin_feed: 'feed', gd_live_all: 'live' }, noPulse = window.__pulse178 === false; let PU = null, puOff = noPulse, puBusy = false;
  function fromBeat(fn, args) {
    const k = BEAT_FN[fn], P = PU; if (!k || !P || P.used[k] || Date.now() - P.at > 15000 || !signedIn() || M.session.user.id !== P.uid || !Object.prototype.hasOwnProperty.call(P.d, k)) return null;
    if (k === 'news' && !(Math.abs(Date.parse(args && args.p_since) - Date.parse(P.since)) < 120000)) return null;          // only the same "since"
    P.used[k] = 1; return { v: P.d[k] };
  }
  const beat = { add: (k, o) => { BEAT.set(k, o); }, off: () => noPulse, tick: () => pulse(), now: () => pulse(true), state: () => ({ off: puOff, at: PU && PU.at, parts: PU && Object.keys(PU.d) }) };
  async function pulse(all) {          // all: everything now, because a notification came while GymDay is open (push178.js)
    if (noPulse || puBusy || !signedIn() || document.hidden) return; const now = Date.now(), L = [];
    for (const [k, o] of BEAT) { try { if (o.want()) L.push({ k, o, left: o.last() + o.every() - now, every: o.every() }); } catch (e) { /* a part that is not ready yet */ } }
    const due = all ? L : L.filter(x => x.left <= 5000); if (!due.length) return; const take = puOff || all ? due : L.filter(x => x.left <= Math.min(95000, x.every * 0.6)); let got = null;          // (5 s: a part says when its answer came, a little after this clock's tick; without them every other tick would be missed)
    if (!puOff && take.length > 1) {
      puBusy = true; const uid = M.session.user.id, since = new Date(now - 7 * 86400000).toISOString();
      try { const d = await call('gd_pulse', { p_since: since, p_parts: take.map(x => x.k) }); if (d && d.v === 1) got = PU = { d, uid, since, at: Date.now(), used: {} }; }
      catch (e) { if (e && ((e.status && e.status !== 401 && e.status !== 429) || /^(PGRST202|42883)$/.test(String(e.code || '')))) puOff = true; }          // this server has none: not asked again until GymDay is opened again
      puBusy = false; if (!signedIn()) return;
    }
    for (const x of take) if (all || x.left <= 5000 || (got && Object.prototype.hasOwnProperty.call(got.d, x.k))) { try { x.o.go(); } catch (e) { setTimeout(() => { throw e; }, 0); } }
  }
  // coming back to the app after a few minutes: ask again, before the parts of the app that refresh themselves
  const startAgain = () => { if (signedIn() && !document.hidden && Date.now() - ST.asked > ST_AGAIN) startAsk(); };
  // training now (v1.7): say that a workout is running (again every few minutes), and ask who in my clubs is training
  const live = (on, day) => rpc('gd_live', { p_on: !!on, p_day: day || '' });
  const liveNow = () => rpc('gd_live_all');
  // ---------------- 1.35.2: a yes before anything is read by AI (Apple's guideline 5.1.2(i)) ----------------
  // Photos, screenshots and the words of a food, a place or a recipe go to GymDay's server, which asks Claude (an AI made by
  // Anthropic) to read them. The first time, GymDay says so and asks. The answer is kept in settings.aiOk; Settings → More
  // features can take it back (then it asks again). The test server (127.0.0.1) needs no answer unless a test wants the question.
  const aiOk = () => !!((S.data.settings || {}).aiOk);
  const aiTest = () => (window.__calm === false || /^https?:\/\/(127\.0\.0\.1|localhost)([:/]|$)/.test(base)) && !window.__aiAskTest;
  let aiWait = null, aiDone = null;
  function aiAsk() {
    if (aiOk() || aiTest()) return Promise.resolve(true);
    if (aiWait) return aiWait;
    aiWait = new Promise(res => {
      const d = document.createElement('div'); d.className = 'ai-ask'; d.id = 'aiAsk';
      d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'aiAskH');
      d.innerHTML = `<div class="panel"><h2 id="aiAskH">Let AI read it?</h2>
        <p class="small mt8">To read a photo, a screenshot, a recipe, or a meal you type or say, GymDay sends it to GymDay's server, which asks <b>Claude, an AI made by Anthropic</b>, what it shows.</p>
        <ul class="small mt8 ai-ask-l"><li>Only what you choose is sent, nothing else about you.</li><li>It is used only to answer you. GymDay's server doesn't keep it.</li><li>Without it, you can still type everything yourself.</li></ul>
        <p class="xs dim mt8">You can change this any time in Settings → Food. <span class="accent" role="button" tabindex="0" data-ai="pp">Privacy policy</span></p>
        <div class="row mt16"><button class="btn grow" data-ai="no">Not now</button><button class="btn primary grow" data-ai="yes">Allow</button></div></div>`;
      aiDone = ok => { d.remove(); aiWait = null; aiDone = null; if (ok) { S.setPerm('aiOk', Date.now()); S.save(); } res(!!ok); };          // 1.62 (B2): a choice with its own time
      d.addEventListener('click', e => {
        e.stopPropagation(); const b = e.target.closest('[data-ai]');
        if (!b) { if (e.target === d && aiDone) aiDone(false); return; }
        if (b.dataset.ai === 'pp') { const A = window.App; if (A && A.ACT && A.ACT.privacyOpen) A.ACT.privacyOpen(); return; }
        if (aiDone) aiDone(b.dataset.ai === 'yes');
      });
      document.body.appendChild(d);
      try { d.querySelector('[data-ai="yes"]').focus(); } catch (e) {}
    });
    return aiWait;
  }
  const aiDismiss = () => { if (!aiDone) return false; aiDone(false); return true; };          // the phone's Back button
  const aiSet = on => { S.setPerm('aiOk', on ? S.data.settings.aiOk || Date.now() : null); S.save(); };
  const NO_AI = 'Not sent: reading by AI is off. Type it instead, or turn it on in Settings → Food.';
  const aiCall = f => aiAsk().then(ok => (ok ? authed(f) : Promise.reject(CloudError(NO_AI, { aiNo: true }))));
  // a meal photo (base64 JPEG) read by the AI service set up on the server; answers { items: [{ name, kcal, protein }], note }
  // v1.8.1: `more` is { ask: 3 } (the AI may answer with questions first) or { answers: [{ q, a }] } (the second read)
  // v1.12: img can be a list of up to 4 photos of the same meal or packet, read together
  const imgs = img => (Array.isArray(img) ? (img.length > 1 ? { images: img.slice(0, 4) } : { image: img[0] }) : { image: img });
  const mealPhoto = (img, more) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: Object.assign(imgs(img), more || {}), token: t, timeout: 60000 }));
  // 1.47: one read for a meal: its photos (or none), what was typed or said, a correction in words. Answers { read: { items, questions, note } }
  const mealRead = (img, more) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: Object.assign(img ? imgs(img) : {}, more || {}, { kind: 'read' }), token: t, timeout: 60000 }));
  // v1.8: the label on a protein or creatine packet: brand, serving size and what one serving holds
  const labelPhoto = (img, more) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: Object.assign(imgs(img), { kind: 'label' }, more || {}), token: t, timeout: 60000 }));
  // v1.12: screenshots from a watch or fitness app after a workout (ctx: the workout in words, so the right one is read)
  // 1.35.2 (60): a watch's screenshots (a workout, a day, a night) go up to 10 at a time. The server takes about 6 MB of pictures in
  // all, so when they come to more, the biggest are made smaller first. A server from before 1.35.2 reads only the first 4 and
  // says nothing about it; this one answers how many it read (`read`), so the person is told when only 4 were read.
  const SHOTS_MAX = 10, SHOTS_ALL = 5600000;
  const smaller = b64 => new Promise(res => {
    const img = new Image();
    img.onload = () => { try { const w = Math.max(1, Math.round(img.naturalWidth * 0.8)), h = Math.max(1, Math.round(img.naturalHeight * 0.8)), c = document.createElement('canvas');
      c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); const out = c.toDataURL('image/jpeg', 0.72).replace(/^data:image\/\w+;base64,/, ''); res(out.length < b64.length ? out : b64); } catch (e) { res(b64); } };
    img.onerror = () => res(b64); img.src = 'data:image/jpeg;base64,' + b64;
  });
  async function fitShots(list) {
    let out = (list || []).slice(0, SHOTS_MAX);
    for (let pass = 0; pass < 3; pass++) {
      if (out.reduce((a, x) => a + x.length, 0) <= SHOTS_ALL) break;
      const each = SHOTS_ALL / out.length; out = await Promise.all(out.map(x => (x.length > each ? smaller(x) : x)));
    }
    return out;
  }
  const shots = (kind, list, ctx) => fitShots(list).then(images => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind, images, ctx: ctx || '' }, token: t, timeout: images.length > 4 ? 110000 : 60000 }))
    .then(r => { if (images.length > 4 && r && r.read == null && window.toast) window.toast('Only the first 4 screenshots were read: the server isn’t up to date yet'); return r; }));
  const workoutShots = (list, ctx) => shots('workout', list, ctx);
  // v1.13: screenshots of a whole day's activity summary (steps, the day's calories, heart rate, sleep)
  const dayShots = (list, ctx) => shots('day', list, ctx);
  // v1.13: what was left on the plate: the meal's photos first (before), then the plate after; lines = the meal's foods
  const leftShots = (list, lines, before) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'left', images: list.slice(0, 4), lines: (lines || []).slice(0, 12), before: before || 0 }, token: t, timeout: 60000 }));
  const sleepShots = (list, ctx) => shots('sleep', list, ctx);
  // v1.12: a dish from a restaurant, cafe or shop, looked up on the web by the same server (Google Search through its Gemini key)
  // 1.51: a question for the assistant, with the summary GymDay wrote and the chat so far. Answers { ask: { answer, points, next,
  // exercises, chips, off }, left }. It has its own "Before you ask" (ask.js), so it does not go through the photo-reading question.
  const ask = body => authed(t => http('/functions/v1/gd-meal-photo', { body: Object.assign({}, body, { kind: 'ask' }), token: t, timeout: 45000 }));
  // 1.63: what GymDay's listener heard in a food box, put right by the AI: only the words heard and GymDay's own attempt (never
  // sound, nothing else about the person). Answers { heard: { text, unsure: [{ heard, guesses }], kept? } }. Its own permission (speech.js).
  // 1.65: Do it for me (agent.js): the command, the summary, the screen and the steps so far; Claude answers with the next tool calls
  const doIt = body => authed(t => http('/functions/v1/gd-meal-photo', { body: Object.assign({}, body, { kind: 'do' }), token: t, timeout: 50000 }));
  const heard = (said, fixed) => authed(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'heard', box: 'food', said: String(said || '').slice(0, 300), fixed: String(fixed || '').slice(0, 300) }, token: t, timeout: 12000 }));
  // 1.60: barcodes. GymDay's shared labels (anyone may look; signed in to share or report); USDA's branded foods through
  // GymDay's server (signed in; no AI); the web searched by the AI for the number (asks first, like every AI read).
  async function barcodeGet(forms) {
    const body = { p_codes: (forms || []).slice(0, 6) };
    try { return (signedIn() ? await authed(t => http('/rest/v1/rpc/gd_barcode_get', { body, token: t, timeout: 8000 })) : await http('/rest/v1/rpc/gd_barcode_get', { body, timeout: 8000 })) || null; }
    catch (e) { return null; }          // offline, or a server from before v1.13: not found here
  }
  const barcodePut = item => rpc('gd_barcode_put', { p: item });
  const barcodeReport = code => rpc('gd_barcode_report', { p_code: String(code || '') });
  // 1.65.1: o (a 1.65.1 app): { hint, maker, image } for the stronger search (server v165c); names: 1 asks for a name-only answer too
  const barcodeLookup = (code, forms, web, o) => (web ? aiCall : authed)(t => http('/functions/v1/gd-meal-photo', { body: Object.assign({ kind: 'barcode', code, forms: (forms || []).slice(0, 6) }, web ? { web: 1 } : {}, web && o ? Object.assign({ names: 1 }, o.hint ? { hint: String(o.hint).slice(0, 120) } : {}, o.maker ? { maker: String(o.maker).slice(0, 120) } : {}, o.image ? { image: o.image } : {}) : {}), token: t, timeout: web ? (o ? 90000 : 60000) : 15000 }));
  const webLookup = (q, where) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'web', q, where: where || '' }, token: t, timeout: 60000 }));
  // v1.20: a photo of a gym machine, with the library's exercises as "id|name" lines to pick from
  // v1.25: a restaurant's menu and one item with its choices (from the web), a recipe from photos or pasted text, what is in the fridge
  const menuLookup = (place, where) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'menu', place, where: where || '' }, token: t, timeout: 120000 }));
  const orderLookup = (q, place) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'order', q, place: place || '' }, token: t, timeout: 60000 }));
  // v1.28: a recipe from a link too (the server opens the page)
  const recipeRead = o => aiCall(t => http('/functions/v1/gd-meal-photo', { body: Object.assign({ kind: 'recipe' }, o && o.url ? { url: String(o.url).slice(0, 500) } : o && o.text ? { text: String(o.text).slice(0, 6000) } : { images: ((o && o.images) || []).slice(0, 4) }), token: t, timeout: o && o.url ? 90000 : 60000 }));
  // v1.28: an order screenshot (with the restaurant's numbers from the web), a packet's table to compare, a workout program
  const orderShots = list => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'shot', images: list.slice(0, 4) }, token: t, timeout: 120000 }));
  // 1.74: what was ordered at one place, with that place's own numbers (the server tries for up to a minute)
  // 1.75 (server v1.23): how someone likes GymDay (3 good, 2 okay, 1 not good), and the answers for the person who looks after it
  const feedback = (face, say, app, os) => rpc('gd_feedback_send', { p_face: face, p_say: say || '', p_app: app || '', p_os: os || '' }), feedbackList = before => rpc('gd_feedback_list', { p_before: before || null, p_limit: 30 });
  const placeLookup = b => aiCall(t => http('/functions/v1/gd-meal-photo', { body: Object.assign({}, b, { kind: 'place' }), token: t, timeout: 75000 }));
  const packRead = list => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'pack', images: list.slice(0, 2) }, token: t, timeout: 60000 }));
  const programRead = o => aiCall(t => http('/functions/v1/gd-meal-photo', { body: Object.assign({ kind: 'program' }, o && o.text ? { text: String(o.text).slice(0, 6000) } : { images: ((o && o.images) || []).slice(0, 4) }), token: t, timeout: 60000 }));
  const fridgeRead = (list, ctx) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'fridge', images: list.slice(0, 4), ctx: ctx || '' }, token: t, timeout: 60000 }));
  const machinePhoto = (list, names) => aiCall(t => http('/functions/v1/gd-meal-photo', { body: { kind: 'machine', images: list.slice(0, 2), list: (names || []).slice(0, 250) }, token: t, timeout: 60000 }));
  async function signOut() {
    const t = M.session && M.session.access_token;
    clearTimeout(timer); clearTimeout(retryT);
    if (t && window.Push178) await window.Push178.leave();          // 1.78 (18): this phone is not told anything any more (4 seconds at most)
    if (t) { try { await http('/auth/v1/logout?scope=local', { token: t, timeout: 6000 }); } catch (e) { } }
    forget(); setStatus('idle'); fire('auth');
  }
  // 1.62 (B5): end every sign-in of this account, on every phone and computer (this one too). The server must hear it: if it
  // can't be reached, nothing changes here and the error says so. Other phones find out at their next check (within an hour).
  async function signOutAll() {
    clearTimeout(timer); clearTimeout(retryT);
    if (window.Push178) await window.Push178.leave(true);          // 1.78 (18): and none of the other phones
    await authed(t => http('/auth/v1/logout?scope=global', { token: t, timeout: 10000 }));
    forget(); setStatus('idle'); fire('auth');
  }

  // ---------------- profile ----------------
  async function loadProfile() { const p = await rpc('gd_profile'); M.profile = p || null; S.saveMeta(); return M.profile; }
  async function setProfile(name, share) {
    const before = M.profile && M.profile.share;
    const p = await rpc('gd_set_profile', { p_name: name == null ? null : name, p_share: share == null ? null : share });
    M.profile = p;
    if (!before || (share && share !== before)) M.shared = {};      // what club mates see changed: send it again in the new form
    S.saveMeta(); fire('auth');
    extras();
    return p;
  }

  // ---------------- sync ----------------
  let busy = false, queued = false, queuedPull = false, timer = null, retryT = null, backoff = 0, lastPull = 0;
  let leaving = false;                     // 1.62 (B3): the account is being deleted: no save and no upload starts meanwhile
  function touch() { if (!signedIn() || leaving) return; clearTimeout(timer); timer = setTimeout(() => sync(false), 2500); }
  // 1.78 (28): after a save the account has what this phone has: from then on only what changed is sent (store.js patch, the server's gd_save2). M.sent: that
  // moment, the order of the lists the person sorts, and when the two were last compared in full. A server without gd_save2: the whole log, as before.
  let noPatch = window.__patch178 === false; const canPatch = () => !noPatch && !!M.sent && M.sent.at > 0 && M.rev > 0 && Date.now() >= M.sent.at - 1000, PATCH_MAX = 300000, DEEP = 7 * 864e5;
  const sent = m => { if (m.era !== S.era()) { M.sent = null; return; } delete m.era; m.deep = (M.sent && M.sent.deep) || Date.now(); M.sent = m; };          // (m: taken when what went up was read, not when the answer came: a person goes on typing, or deletes everything)
  const cnt = k => { const c = M.sy = M.sy || {}; c[k] = (c[k] || 0) + 1; };          // (how often each way was used: Check this phone)
  // the two are not what was thought: read the account's log, put both together (nothing that only one side has is lost), and the whole log goes up after it
  async function afresh() { M.sent = null; M.hash = null; const r = await rpc('gd_load'); if (r && r.data) return mergeIn(r); M.rev = 0; return false; }
  // r = { rev, data } from the account. No awaits in here, so nothing typed meanwhile can be lost.
  function mergeIn(r) {
    const local = S.syncDoc(), merged = S.mergeDocs(local, r.data), sm = S.stable(merged);
    let changed = false;
    if (sm !== S.stable(local)) { S.applyDoc(merged); changed = true; }
    M.rev = r.rev;
    M.hash = sm === S.stable(r.data) ? S.hash(sm) : null; if (noPatch) M.sent = null; else sent(S.moment(M.hash ? null : r.data));          // (1.78: the same in both places now, or what the account still lacks)
    return changed;
  }
  async function sync(pull) {
    if (!signedIn() || leaving || !ownerOk()) return false;
    if (busy) { queued = true; queuedPull = queuedPull || !!pull; return false; }
    busy = true; clearTimeout(timer); clearTimeout(retryT); setStatus('syncing');
    let applied = false, ok = false;
    try {
      if (pull || M.rev == null) {
        const rev = await rpc('gd_rev');
        lastPull = Date.now();
        if (rev > 0 && rev !== M.rev) { const r = await rpc('gd_load'); if (r && r.data) applied = mergeIn(r) || applied; }
        else if (!rev) M.rev = 0;
      }
      for (let i = 0, order = false, full = false; i < 8; i++) {
        if (!full && canPatch()) {
          const m = S.moment(), q = S.patch(M.sent, order); if (!q.n && !q.odd) break; const text = JSON.stringify(q.p);
          if (q.n && text.length <= PATCH_MAX) {
            let res = null; try { res = await rpc('gd_save2', { p_base: M.rev, p_patch: q.p }); } catch (e) {
              if (/^(PGRST202|42883)$/.test(String(e && e.code || '')) || (e && e.status === 404)) { noPatch = true; continue; }          // this server has none
              if (!e || e.offline || e.signedOut || e.status === 401) throw e;
              M.sent = null; full = true; cnt('err'); if (e.status === 429 || e.status >= 500) throw e; continue;          // it could not take it: the whole log, now or at the next try. Never the same thing over and over
            }
            if (res && res.ok) { M.rev = res.rev; M.hash = null; cnt('part'); sent(m); break; }
            if ((!res || !res.data) && !order) { order = true; cnt('order'); continue; }          // it didn't add up: once more with the order of every list (one was sorted again)
            if (!res || !res.data) { cnt('check'); full = true; applied = await afresh() || applied; continue; }          // still not: see above
            cnt('merge'); applied = mergeIn(res) || applied; continue;          // another device saved first
          }
          if (q.odd) { cnt('odd'); applied = await afresh() || applied; continue; }          // (the log on this phone is another one than was sent, with no change to show for it: a copy put back, two windows of the website)
        }
        const m = S.moment(), doc = S.syncDoc(), h = S.hash(S.stable(doc));
        if (h === M.hash && M.rev) { if (!M.sent) sent(m); break; }
        const res = await rpc('gd_save', { p_data: doc, p_base: M.rev || 0 });
        if (res && res.ok) { M.rev = res.rev; M.hash = h; cnt('whole'); sent(m); break; }
        applied = mergeIn(res) || applied;                       // another device saved first: combine, then try again
      }
      // 1.78: once a week the two are compared in full (one download); a difference nobody noticed is put right with the whole log
      if (pull && canPatch() && !document.hidden && Date.now() - (M.sent.deep || 0) > DEEP) {
        const r = await rpc('gd_load'); if (r && r.data && r.rev === M.rev) { const same = S.stable(S.syncDoc()) === S.stable(r.data); M.sent.deep = Date.now(); cnt(same ? 'same' : 'differ'); if (!same && !S.patch(M.sent).n) { applied = mergeIn(r) || applied; queued = true; } }
      }
      M.lastSync = state.lastSync = Date.now();
      M.owner = { id: M.session.user.id, email: M.session.user.email };
      S.saveMeta(); backoff = 0; ok = true;
      setStatus('ok');
    } catch (e) {
      if (e.signedOut) setStatus('signedout', e.message);
      else {
        setStatus(e.offline ? 'offline' : 'error', e.message);
        backoff = Math.min(backoff ? backoff * 2 : 15000, 300000);
        retryT = setTimeout(() => sync(true), backoff);
      }
    } finally {
      busy = false;
      if (applied) fire('data');
      if (queued && signedIn()) { const p = queuedPull; queued = false; queuedPull = false; setTimeout(() => sync(p), 30); }
      else { queued = false; queuedPull = false; }
    }
    if (ok) extras();
    return ok;
  }

  // ---------------- after a sync: setup photos, and what club mates see ----------------
  let extraBusy = false, extraAgain = false;
  async function extras() {
    if (!signedIn() || leaving || !ownerOk()) return;
    if (extraBusy) { extraAgain = true; return; }
    extraBusy = true;
    try { await syncPhotos(); await shareWorkouts(); await shareBests(); await shareFood(); }
    catch (e) { if (!e.offline) console.warn('after-sync step failed: ' + e.message); }
    finally { extraBusy = false; if (extraAgain) { extraAgain = false; setTimeout(extras, 50); } }
  }
  // ---------------- food in clubs (1.48, server v1.9) ----------------
  // One switch on the account. Off (how everyone starts): nothing about food goes to club mates, and the person is in no food
  // challenge. On: the meals logged from the day it was switched on, each food with its calories, protein, carbs and fat, and
  // whether the day reached the person's own protein target (the target itself, weight and measurements never go).
  const FOOD_DAYS = 35;
  const fnum = v => { const n = +v; return isFinite(n) ? n : 0; }, r1 = v => Math.round(fnum(v) * 10) / 10;
  const dayKey = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const foodOn = () => !!(M.profile && M.profile.food === 'all');
  /** One shared food item: name, amount and the four numbers. */
  const foodItem = e => ({ n: String(e.name || 'Food').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Food', a: e.per && !/^same as/i.test(e.per) ? String(e.per).slice(0, 30) : '', k: Math.round(fnum(e.kcal)), p: r1(e.p), c: r1(e.c), f: r1(e.f) });
  /** What club mates get of one day (t0: its midnight), from what is in the food log. null when the food screens are not there. */
  function foodDay(t0, list) {
    const F = window.Food, H = window.Healthy; if (!F || !F.MEALS) return null;
    const day = dayKey(t0), es = list || [];
    const n = es.filter(e => e.src !== 'left').length;
    if (!n) return { day, n: 0 };
    const tot = { k: 0, p: 0, c: 0, f: 0, fib: 0 }, meals = [];
    for (const [m, name] of F.MEALS) {
      const part = es.filter(e => F.mealOf(e) === m); if (!part.length) continue;
      const o = { m, t: name, k: 0, p: 0, c: 0, f: 0, i: [] };
      for (const e of part) {
        o.k += fnum(e.kcal); o.p += fnum(e.p); o.c += fnum(e.c); o.f += fnum(e.f); tot.fib += fnum(e.fib);
        if (e.src === 'left') continue;                                   // what was left on the plate comes off the meal's numbers, it is not a food
        if (o.i.length < 30) o.i.push(foodItem(e));
      }
      tot.k += o.k; tot.p += o.p; tot.c += o.c; tot.f += o.f;
      o.k = Math.max(0, Math.round(o.k)); o.p = Math.max(0, r1(o.p)); o.c = Math.max(0, r1(o.c)); o.f = Math.max(0, r1(o.f));
      if (o.i.length) meals.push(o);
    }
    let h = { g: 0, a: 0, r: 0 }; try { if (H && H.sumDay) h = H.sumDay(t0); } catch (e) { /* the marks are an extra */ }
    let goal = 0; try { const tg = F.targets ? F.targets(t0) : null; goal = tg && tg.p > 0 ? tg.p : (F.protMin ? fnum(F.protMin(t0)) : 0); } catch (e) { goal = 0; }
    return { day, n, kcal: Math.max(0, Math.round(tot.k)), p: Math.max(0, r1(tot.p)), c: Math.max(0, r1(tot.c)), f: Math.max(0, r1(tot.f)), fib: Math.max(0, r1(tot.fib)),
      pg: goal > 0 && tot.p >= goal * 0.95, hg: Math.round(fnum(h.g)), ha: Math.round(fnum(h.a)), hr: Math.round(fnum(h.r)), meals };
  }
  /** The days to send: from the day sharing was switched on, five weeks back at most. { 'YYYY-MM-DD': { o: the day, b: what it was made from } }
      The last week is worked out every time (a target or a mark can change); an older day only when its foods changed. */
  const foodBase = es => (es.length ? S.hash(es.map(e => [e.id, e.t, e.kcal, e.p, e.c, e.f, e.fib, e.meal, e.name, e.per, e.src].join('|')).join('\n')) : '');
  function foodDays(sent, base) {
    const D = S.data, out = {}; if (!window.Food || !D) return out;
    sent = sent || {}; base = base || {};
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const since = M.profile && M.profile.food_since ? String(M.profile.food_since).slice(0, 10) : dayKey(t.getTime());
    const by = {}, from = t.getTime() - (FOOD_DAYS - 1) * 864e5 - 36e5;
    for (const e of (D.food || [])) { if (!e || !(e.t >= from)) continue; const k = dayKey(e.t); (by[k] = by[k] || []).push(e); }
    for (let i = 0; i < FOOD_DAYS; i++) {
      const d = new Date(t); d.setDate(d.getDate() - i); const k = dayKey(d.getTime());
      if (k < since) break;
      const es = by[k] || [], b = foodBase(es);
      if (i > 6 && base[k] === b && (b ? !!sent[k] : !sent[k])) continue;
      const o = foodDay(d.getTime(), es); if (o) out[k] = { o, b };
    }
    return out;
  }
  async function shareFood() {
    if (!M.profile || api.noFood || !window.Food) return;
    if (!foodOn()) { if ((M.foodShared && Object.keys(M.foodShared).length) || M.foodBase) { M.foodShared = {}; M.foodBase = null; S.saveMeta(); } return; }
    const sent = M.foodShared = M.foodShared || {}, base = M.foodBase = M.foodBase || {}, days = foodDays(sent, base), todo = [];
    for (const k of Object.keys(days)) {
      const o = days[k].o, h = o.n ? S.hash(S.stable(o)) : '';
      if (o.n ? sent[k] !== h : !!sent[k]) todo.push([o, h, days[k].b]); else base[k] = days[k].b;
    }
    for (let i = 0; i < todo.length; i += 8) {
      const part = todo.slice(i, i + 8);
      try { await rpc('gd_share_food', { p_days: part.map(x => x[0]) }); }
      catch (e) { if (e.code === 'PGRST202') { api.noFood = true; return; } throw e; }       // a server without food in clubs yet
      part.forEach(([o, h, b]) => { if (h) { sent[o.day] = h; base[o.day] = b; } else { delete sent[o.day]; delete base[o.day]; } });
      S.saveMeta();
    }
    const old = Object.keys(sent).sort().slice(0, -70); if (old.length) { old.forEach(k => { delete sent[k]; delete base[k]; }); S.saveMeta(); }
  }
  /** Share my food with my clubs, or stop (stopping takes it all out of the clubs at once). */
  async function setFoodShare(on) {
    const t = new Date(), late = t.getHours() < 4 && window.Calories && window.Calories.foodToday ? window.Calories.foodToday() : t.getTime();   // a meal after midnight still belongs to the day before
    const p = await rpc('gd_set_food_share', { p_on: !!on, p_since: on ? dayKey(late) : null });
    M.profile = p; M.foodShared = {}; M.foodBase = null; M.foodAsked = 1; S.saveMeta(); fire('auth');
    if (on) extras();
    return p;
  }
  /** What a club's Food screen shows; also keeps this phone's idea of the switch right (it may have been changed on another phone). */
  async function clubFood(id, day, week, today) {
    const d = await rpc('gd_club_food', { p_club: id, p_day: day, p_week: week, p_today: today });
    if (d && d.me && M.profile && (M.profile.food !== d.me.food || (M.profile.food_since || null) !== (d.me.since || null))) {
      const was = M.profile.food; M.profile.food = d.me.food; M.profile.food_since = d.me.since || null;
      if (was !== d.me.food) { M.foodShared = {}; M.foodBase = null; }
      S.saveMeta(); if (d.me.food === 'all') extras();
    }
    return d;
  }

  function dataUrlToBlob(d) {
    const i = d.indexOf(','), bin = atob(i >= 0 ? d.slice(i + 1) : d), u8 = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
    return new Blob([u8], { type: 'image/jpeg' });
  }
  const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^;,]*/, 'data:image/jpeg')); r.onerror = rej; r.readAsDataURL(b); });
  const missing = {};   // photos the account does not have (asked once per visit)
  let holdFull = false; // set while full photos are being brought back to stay (sign-out, account deletion)
  const photoPath = p => `/storage/v1/object/${BUCKET}/${M.session.user.id}/${encodeURIComponent(p)}.jpg`;
  const photoRefs = () => { const r = new Set(), D = S.data; for (const id in D.ex) for (const p of (D.ex[id].photos || [])) r.add(p); return r; };
  const download = async p => blobToDataUrl(await authed(t => http(photoPath(p), { method: 'GET', token: t, blob: true, timeout: 60000 })));
  function makeThumb(dataUrl) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight, 1)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => rej(new Error('bad image'));
      img.src = dataUrl;
    });
  }
  // The full photo for looking at (from the phone if it is still here, otherwise from the account, kept for this visit only).
  async function fullPhoto(p) {
    const local = S.loadPhoto(p); if (local) return local;
    const d = await download(p); S.memPhoto(p, d); return d;
  }
  // Bring every full photo back: stored on the phone (before signing out or deleting the account) or just held (for a backup file).
  async function fetchAllPhotos(store) {
    if (store) holdFull = true;
    for (const p of photoRefs()) {
      if (S.loadPhoto(p)) continue;
      let d; try { d = await download(p); } catch (e) { if (e.offline || e.signedOut) throw e; continue; }
      if (store) { if (!S.savePhoto(p, d)) S.memPhoto(p, d); } else S.memPhoto(p, d);
    }
  }
  // Signed in, full setup photos live in the account and only a small preview stays on the phone.
  async function syncPhotos() {
    const uid = M.session.user.id;
    if (!M.photos) M.photos = {};
    const refs = photoRefs();
    let got = 0;
    for (const p of refs) {
      if (!signedIn() || M.session.user.id !== uid || leaving) return;          // (1.62: and not while the account is being deleted)
      const local = S.loadPhoto(p);
      if (local) {
        if (!S.loadPhoto('t_' + p)) { try { S.savePhoto('t_' + p, await makeThumb(local)); } catch (e) { } }
        if (!M.photos[p]) {
          await authed(t => http(photoPath(p), { body: dataUrlToBlob(local), token: t, headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, timeout: 60000 }));
          M.photos[p] = 1; S.saveMeta();
        }
        if (!holdFull && S.loadPhoto('t_' + p)) S.dropFull(p);   // safely in the account: the phone keeps only the preview
      } else if (!S.loadPhoto('t_' + p) && !missing[p]) {
        try { const d = await download(p); S.savePhoto('t_' + p, await makeThumb(d)); M.photos[p] = 1; S.saveMeta(); got++; }
        catch (e) { if (e.offline || e.signedOut) throw e; missing[p] = 1; }
      } else if (!M.photos[p] && !missing[p]) { M.photos[p] = 1; S.saveMeta(); }
    }
    const dead = Object.keys(M.photos).filter(p => !refs.has(p));
    if (dead.length) {
      await authed(t => http(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: { prefixes: dead.map(p => uid + '/' + p + '.jpg') }, token: t }));
      dead.forEach(p => { delete M.photos[p]; S.deletePhoto(p); }); S.saveMeta();
    }
    if (got) fire('photos');
  }
  // Club boards compare people who may use different units, so what is sent is always in kg.
  const perKg = () => (S.data.settings.unit === 'lb' ? 0.45359237 : 1);
  const n0 = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
  function shareItem(s, full) {
    let exN = 0, setN = 0, vol = 0, lift = 0; const items = [];          // 1.48.1: lift = the weight of every ticked set, added up (reps never counted)
    for (const it of (s.items || [])) {
      if (it.skipped) continue;
      const done = (it.sets || []).filter(x => x.done); if (!done.length) continue;
      const ex = S.getEx(it.ex), run = !!(window.Cardio178 && window.Cardio178.isCd(it)); exN++; if (!run) setN += done.length;          // (1.78: a run is an exercise, not a set)
      if (ex && ex.track !== 'time') done.forEach(x => { vol += S.volOf ? S.volOf(ex, x, s.start) : n0(x.w) * n0(x.r); lift += S.loadOf ? S.loadOf(ex, x, s.start) : n0(x.w); });          // 1.46: Store.volOf
      // v1.28: the exercise's id and the sets and reps too, so a club mate can do the same workout ("Do this workout")
      if (full && ex) { const rs = window.Cardio178 && window.Cardio178.is(ex) ? [] : done.map(x => n0(x.r)).filter(r => r > 0).sort((p, q) => p - q); items.push({ name: ex.name, text: api.describe ? String(api.describe(done, ex)) : done.length + ' sets', ex: ex.id, n: done.length, r: rs.length ? rs[rs.length >> 1] : 0 }); if (window.Share172) items[items.length - 1].b = window.Share172.best(done, ex).slice(0, 40); }          // 1.72: its best set too
    }
    if (!exN || !s.start) return null; const recs = full && window.Share172 ? window.Share172.records(s) : [];          // 1.72: what the new records are, for those who share everything
    return { id: String(s.id), started_at: new Date(s.start).toISOString(), gym_ms: Math.max(0, Math.round(S.gymMs(s))),
      day_name: String(s.dayName || 'Workout').slice(0, 60), ex_count: exN, set_count: setN, detail: full ? Object.assign({ items: items.slice(0, 40) }, recs.length ? { prs: recs } : {}) : null,
      volume: Math.round(vol * perKg() * 10) / 10, prs: (s.prs || []).length, lifted: Math.round(lift * perKg() * 10) / 10 };
  }
  // Best lift per exercise, for the club records board. Only people who share "everything" send any.
  async function shareBests() {
    const prof = M.profile; if (!prof || api.old) return;
    let items = [];
    if (prof.share === 'all') {
      const best = {};
      for (const s of S.data.sessions) {
        if (s.keep === false) continue;
        for (const it of (s.items || [])) {
          if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex || ex.track === 'time') continue;
          for (const x of (it.sets || [])) {
            const w = n0(x.w), r = n0(x.r); if (!x.done || w <= 0) continue;
            const b = best[ex.id];
            if (!b || w > b.w || (w === b.w && r > b.reps)) best[ex.id] = { ex: ex.id, name: String(ex.name).slice(0, 60), w, reps: r, at: new Date(s.start).toISOString() };
          }
        }
      }
      items = Object.keys(best).sort().map(k => Object.assign(best[k], { w: Math.round(best[k].w * perKg() * 100) / 100 })).slice(0, 400);
    }
    const h = prof.share + '|' + S.hash(S.stable(items));
    if (M.bestsHash === h) return;
    try { await rpc('gd_share_bests', { p_items: items }); }
    catch (e) { if (e.code !== 'PGRST202') throw e; }               // a server that has not had the v1.5 setup yet
    M.bestsHash = h; S.saveMeta();
  }
  async function shareWorkouts() {
    const prof = M.profile; if (!prof) return;
    if (!M.shared) M.shared = {};
    if (prof.share === 'none') { if (Object.keys(M.shared).length) { M.shared = {}; S.saveMeta(); } return; }
    const items = S.data.sessions.map(s => shareItem(s, prof.share === 'all')).filter(Boolean);
    const ids = new Set(items.map(i => i.id));
    const todo = items.map(it => [it, S.hash(S.stable(it))]).filter(x => M.shared[x[0].id] !== x[1]);
    for (let i = 0; i < todo.length; i += 100) {
      const part = todo.slice(i, i + 100);
      await rpc('gd_share_workouts', { p_items: part.map(x => x[0]) });
      part.forEach(x => { M.shared[x[0].id] = x[1]; }); S.saveMeta();
    }
    const gone = Object.keys(M.shared).filter(id => !ids.has(id));
    if (gone.length) { await rpc('gd_unshare', { p_ids: gone }); gone.forEach(id => delete M.shared[id]); S.saveMeta(); }
  }

  // 1.71: one finished workout, sent to the clubs now (a post needs it there); again: also when this phone thinks it is there already
  async function shareOne(s, again) {
    const prof = M.profile || await loadProfile(); if (!prof || prof.share === 'none') throw CloudError('Choose what your club mates see first.');
    const it = shareItem(s, prof.share === 'all'); if (!it) throw CloudError('This workout has no finished sets to share.');
    const h = S.hash(S.stable(it)); if (!again && M.shared && M.shared[it.id] === h) return it;
    await rpc('gd_share_workouts', { p_items: [it] }); (M.shared || (M.shared = {}))[it.id] = h; S.saveMeta(); return it;
  }
  const slow = (fn, args) => authed(t => http('/rest/v1/rpc/' + fn, { body: args, token: t, timeout: 90000 }));

  // ---------------- clubs ----------------
  const clubs = {
    list: () => rpc('gd_my_clubs'),
    // p_now is new in v1.5; a server still on the older setup does not know it, so fall back and remember (api.old)
    get: async (id, week, now) => {
      if (!api.old) {
        try { return await rpc('gd_club', { p_club: id, p_week: week, p_now: now || week }); }
        catch (e) { if (e.code !== 'PGRST202') throw e; api.old = true; }
      }
      return rpc('gd_club', { p_club: id, p_week: week });
    },
    create: name => rpc('gd_create_club', { p_name: name }),
    join: code => rpc('gd_join_club', { p_code: code }),
    leave: id => rpc('gd_leave_club', { p_club: id }),
    remove: id => rpc('gd_delete_club', { p_club: id }),
    rename: (id, name) => rpc('gd_rename_club', { p_club: id, p_name: name }),
    removeMember: (id, user) => rpc('gd_remove_member', { p_club: id, p_user: user }),
    // 1.62: the person who runs a club can make a new invite code (server v1.15). "Removed people" and "Let back in" need server v1.16:
    // before it, banned() answers null and the app shows nothing for them
    newCode: id => rpc('gd_club_new_code', { p_club: id }),
    banned: id => rpc('gd_club_banned', { p_club: id }).catch(e => { if (e && /^(PGRST202|42883)$/.test(String(e.code || ''))) return null; throw e; }),
    unban: (id, user) => rpc('gd_club_unban', { p_club: id, p_user: user }),
    setChallenge: (id, c) => rpc('gd_set_challenge', { p_club: id, p_title: c ? c.title : null, p_metric: c ? c.metric : null, p_target: c ? c.target : null, p_start: c ? c.start : null, p_end: c ? c.end : null }),
    cheer: (owner, workout, on) => rpc('gd_cheer', { p_owner: owner, p_workout: workout, p_on: !!on }),
    react: (owner, workout, kind) => rpc('gd_react', { p_owner: owner, p_workout: workout, p_kind: kind || null }),
    comments: (owner, workout) => rpc('gd_comments', { p_owner: owner, p_workout: workout }),
    comment: (owner, workout, body) => rpc('gd_comment', { p_owner: owner, p_workout: workout, p_body: body }),
    deleteComment: id => rpc('gd_delete_comment', { p_id: id }),
    setInfo: (id, descr, logo, setLogo) => rpc('gd_set_club_info', { p_club: id, p_descr: descr || '', p_logo: logo || null, p_set_logo: !!setLogo }),
    shareDay: (id, name, items) => rpc('gd_share_day', { p_club: id, p_name: name, p_items: items }),
    unshareDay: dayId => rpc('gd_unshare_day', { p_id: dayId }),
    postPlan: (id, at, note) => rpc('gd_post_plan', { p_club: id, p_at: at, p_note: note || '' }),
    joinPlan: (plan, on) => rpc('gd_join_plan', { p_plan: plan, p_on: !!on }),
    deletePlan: plan => rpc('gd_delete_plan', { p_plan: plan }),
    member: (user, week) => rpc('gd_member', { p_user: user, p_week: week }),
    // 1.48.1: what each member and the whole club lifted this week, this month and in all (server v1.10; older: null)
    lifted: (id, week, month) => rpc('gd_club_lifted', { p_club: id, p_week: week, p_month: month }).catch(e => { if (e.code === 'PGRST202') return null; throw e; }),
    chat: (id, before) => rpc('gd_chat', { p_club: id, p_before: before || null }),
    chatSend: (id, body) => rpc('gd_chat_send', { p_club: id, p_body: body }),
    chatDelete: msgId => rpc('gd_chat_delete', { p_id: msgId }),
    news: since => rpc('gd_news', { p_since: since || null }),
    pics: (users, clubIds) => rpc('gd_pics', { p_users: users || [], p_clubs: clubIds || [] }),
    // 1.30 (server v1.8): report and block, which the app stores ask for; the person who looks after GymDay deals with reports
    report: (kind, club, user, item, reason, note, body) => rpc('gd_report', { p_kind: kind, p_club: club || null, p_user: user || null, p_item: item || null, p_reason: reason, p_note: note || '', p_body: body || '' }),
    block: (user, on) => rpc('gd_block', { p_user: user, p_on: !!on }).then(r => { ST.used.blocks = 1; return r; }),          // 1.62: the list the opening call brought is older than this change, so a later read of it asks the account
    blocks: () => rpc('gd_blocks'),
    reports: () => rpc('gd_reports_open'),
    // 1.79 (server v1.29): the ids of what is out of sight until it is looked at, and how many reports wait; an older server has neither
    hidden: () => rpc('gd_hidden').catch(e => { if (e && /^(PGRST202|42883)$/.test(String(e.code || ''))) return []; throw e; }), reportsN: () => rpc('gd_reports_n').catch(() => 0),
    // 1.79 (29): after a report: the server's own function gd-tell writes an email to GymDay (once each; without names). Nothing waits for it
    tell: () => authed(t => http('/functions/v1/gd-tell', { body: {}, token: t, timeout: 20000 })),
    // 1.62: server v1.16 gives the reports oldest first, a page at a time ({ items, more }), and lets the person who looks after GymDay take down a
    // reported person's picture or club's logo. Before v1.16 reportsPage() answers null and the app uses reports() as it always did.
    reportsPage: after => rpc('gd_reports_page', { p_after: after || null, p_limit: 20 }).catch(e => { if (e && /^(PGRST202|42883)$/.test(String(e.code || ''))) return null; throw e; }),
    reportPicture: id => rpc('gd_report_picture', { p_id: id }),
    reportDone: (id, action) => rpc('gd_report_done', { p_id: id, p_action: action || 'none' }),
    // 1.48 (server v1.9): food in clubs
    food: (id, day, week, today) => clubFood(id, day, week, today),
    mealPost: (day, meal, items, note, photo) => rpc('gd_meal_post', { p_day: day, p_meal: meal, p_items: items, p_note: note || '', p_photo: photo || null }),
    mealUnpost: id => rpc('gd_meal_unpost', { p_id: id }),
    mealPhotos: ids => rpc('gd_meal_photos', { p_ids: ids || [] }),
    mealReact: (post, kind) => rpc('gd_meal_react', { p_post: post, p_kind: kind || null }),
    // 1.64 (server v1.20): "I ate this too" is kept on the server, so club mates see who; and the marks on a day's shared days
    mealAte: (post, owner, day, meal, on) => rpc('gd_meal_ate', { p_post: post || null, p_owner: post ? null : owner || null, p_day: post ? null : day || null, p_meal: post ? null : meal || null, p_on: on !== false }),
    mealAteDay: (club, day) => rpc('gd_meal_ate_day', { p_club: club, p_day: day }),
    mealComments: post => rpc('gd_meal_comments', { p_post: post }),
    mealComment: (post, body) => rpc('gd_meal_comment', { p_post: post, p_body: body }),
    mealCommentDelete: id => rpc('gd_meal_comment_delete', { p_id: id }),
    foodChallengeNew: (id, title, rule, days, start) => rpc('gd_food_challenge_new', { p_club: id, p_title: title, p_rule: rule, p_days: days, p_start: start }),
    foodChallengeEnd: id => rpc('gd_food_challenge_end', { p_id: id }),
    foodTick: (id, day, on) => rpc('gd_food_tick', { p_id: id, p_day: day, p_on: on !== false }),
    // 1.71 (server v1.21): posts, a finished workout with up to 3 photos and a few words (posts171.js). An older server answers PGRST202.
    // Photos may take a while on a slow line, so those two calls wait longer.
    posts: (before, club, user, limit) => rpc('gd_posts', { p_before: before || null, p_limit: limit || 12, p_club: club || null, p_user: user || null }),
    postGet: (owner, workout) => rpc('gd_post_get', { p_owner: owner, p_workout: workout }),
    postPhotos: ids => slow('gd_post_photos', { p_ids: ids || [] }),
    postPhotoPut: (photo, w, h, tiny) => slow('gd_post_photo_put', { p_photo: photo, p_w: w, p_h: h, p_tiny: tiny || '' }),
    postSave: (workout, words, photos, club) => rpc('gd_post_save', { p_workout: workout, p_words: words || '', p_photos: photos || [], p_club: club || null }),
    postRemove: workout => rpc('gd_post_remove', { p_workout: workout }),
    postWorkout: (s, again) => shareOne(s, again),
  };
  async function setAvatar(dataUrl) { const p = await rpc('gd_set_avatar', { p_avatar: dataUrl || null }); M.profile = p; S.saveMeta(); fire('auth'); return p; }
  // The newest version friends should have (anyone may ask, signed in or not). null when the server does not say.
  // 1.62: gd_latest and gd_notice_now are public on the server, so they are asked without the sign-in token. Before, a token that
  // had run out (it lasts an hour, so on most app opens) made both fail: the update banner hid for hours and a notice could vanish.
  // The answer is the value, null when the server has none (or doesn't have the function yet), undefined when it couldn't be asked.
  async function pub(fn) {
    try { return await http('/rest/v1/rpc/' + fn, { body: {}, timeout: 12000 }); }
    catch (e) { return e && (e.status === 404 || /^(PGRST202|42883)$/.test(String(e.code || ''))) ? null : undefined; }
  }
  async function latest() {
    const t = signedIn() ? await took('latest') : null;                  // 1.62: with the opening call's answer, if there is one
    const v = t ? t.v : await pub('gd_latest'); return v === undefined ? undefined : v || null;
  }
  const setLatest = (code, name, url, notes) => rpc('gd_set_latest', { p_code: code, p_name: name, p_url: url, p_notes: notes || '' });
  // 1.61: a notice from the person who looks after GymDay (server v1.14). null when none is on, or the server does not have it.
  async function notice() {
    const t = signedIn() ? await took('notice') : null;
    const v = t ? t.v : await pub('gd_notice_now'); return v === undefined ? undefined : v && typeof v === 'object' && v.title ? v : null;
  }
  const noticeSet = (on, title, body, level, url) => rpc('gd_notice_set', { p_on: !!on, p_title: title || '', p_body: body || '', p_level: level || 'info', p_url: url || '' });
  const noticeAdmin = () => rpc('gd_notice_admin', {});
  const inviteLink = code => base + '/rest/v1/rpc/gd_go?c=' + encodeURIComponent(code) + '&apikey=' + encodeURIComponent(cfg.key);
  // 1.57: sharing days by link, or straight to chosen club mates (server v1.12). An older server answers PGRST202.
  // A link is opened by anyone: signed in or not, gd_days_get answers.
  const days = {
    share: (list, to) => rpc('gd_days_share', { p_days: list, p_to: to || [] }),
    get: code => signedIn() ? rpc('gd_days_get', { p_code: code }) : http('/rest/v1/rpc/gd_days_get', { body: { p_code: code }, token: null, timeout: 15000 }),
    inbox: () => rpc('gd_days_inbox'),
    done: (id, added) => rpc('gd_days_inbox_done', { p_id: id, p_added: !!added }),
    mine: () => rpc('gd_days_mine'),
    stop: code => rpc('gd_days_stop', { p_code: code }),
    people: () => rpc('gd_days_people'),
  };
  // 1.76 (server v1.24): working in. Asked of a club mate with a workout's name and its exercises (never weights); their answer;
  // and whether each one's name is on the other's workout. A server without it answers PGRST202, and the app shows none of it.
  const workin = {
    ask: (to, workout, day) => rpc('gd_workin_ask', { p_to: to, p_workout: workout, p_day: day }),
    inbox: () => rpc('gd_workin_inbox'),
    answer: (id, yes, workout) => rpc('gd_workin_answer', { p_id: id, p_yes: !!yes, p_workout: workout || null }),
    sent: () => rpc('gd_workin_sent'),
    drop: id => rpc('gd_workin_drop', { p_id: id }),
    set: (id, show, name) => rpc('gd_workin_set', { p_id: id, p_show: show == null ? null : !!show, p_name: name == null ? null : !!name }),
    // 1.77 (server v1.25): everything in one call; someone whose app is too old is told to update; an exercise added while training
    // together; a partner added afterwards; and the link that opens GymDay on the question
    feed: () => rpc('gd_workin_feed'),
    nudge: to => rpc('gd_workin_nudge', { p_to: to }),
    add: (id, item) => rpc('gd_workin_add', { p_id: id, p_item: item }),
    after: (to, workout, day, at) => rpc('gd_workin_after', { p_to: to, p_workout: workout, p_day: day, p_at: at }),
    link: () => (base && cfg.key ? base + '/rest/v1/rpc/gd_wk_go?apikey=' + encodeURIComponent(cfg.key) : ''),
  };
  const daysLink = code => base + '/rest/v1/rpc/gd_days_go?c=' + encodeURIComponent(code) + '&apikey=' + encodeURIComponent(cfg.key);

  // 1.62 (B3): deleting the account removes every setup photo in its folder, listed by the photo store itself (not only the ones
  // this phone knows about). Saves and uploads stop first. If the photos can't be removed for any reason but "no internet" or
  // "not there", the account is not deleted and the message says so. (The database can't remove them itself: the photo store
  // only takes deletes through its own interface.)
  const DEL_FAIL = "Couldn't remove your setup photos from your account, so it wasn't deleted. Try again in a moment.";
  const notThere = e => e.status === 404 || /not.?found/i.test(String(e.raw || ''));
  async function myPhotoNames(uid) {
    const out = [];
    for (let offset = 0, n = 0; n < 50; n++) {
      let page;
      try { page = await authed(t => http(`/storage/v1/object/list/${BUCKET}`, { body: { prefix: uid + '/', limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }, token: t })); }
      catch (e) { if (e.offline || e.signedOut) throw e; if (notThere(e)) return out; throw CloudError(DEL_FAIL, { status: e.status }); }
      const list = Array.isArray(page) ? page : [];
      list.forEach(o => { if (o && o.id && typeof o.name === 'string' && o.name && !o.name.includes('/')) out.push(uid + '/' + o.name); });
      if (list.length < 1000) break;
      offset += list.length;
    }
    return out;
  }
  async function deleteAccount() {
    const uid = M.session.user.id;
    leaving = true;
    try {
      clearTimeout(timer); clearTimeout(retryT);
      for (let i = 0; i < 80 && (busy || extraBusy); i++) await new Promise(r => setTimeout(r, 125));          // a save or an upload already on its way ends first (10 s at most)
      await fetchAllPhotos(true);                                  // the phone keeps its workouts, so give it its photos back first
      const names = [...new Set(Object.keys(M.photos || {}).map(p => uid + '/' + p + '.jpg').concat(await myPhotoNames(uid)))];
      for (let i = 0; i < names.length; i += 500) {
        try { await authed(t => http(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: { prefixes: names.slice(i, i + 500) }, token: t })); }
        catch (e) { if (e.offline || e.signedOut) throw e; if (!notThere(e)) throw CloudError(DEL_FAIL, { status: e.status }); }
      }
      await rpc('gd_delete_account');
      forget(); M.owner = null; S.saveMeta(); setStatus('idle'); fire('auth');
    } finally { leaving = false; }
  }

  // ---------------- keeping up to date ----------------
  function wake() { if (signedIn() && !document.hidden && Date.now() - lastPull > 20000) sync(true); }
  function start() {
    if (!configured) return;
    // 1.62 (B1): signed in to another account than the one whose workouts are on this phone, with no answer yet (the app was
    // closed while it asked, or an older version left it so): the sign-in waits again and the question comes back (cloudui.js)
    if (M.session && M.session.user && M.owner && M.owner.id && M.owner.id !== M.session.user.id) {
      if (S.hasData()) { M.pending = M.session; M.session = null; }
      else M.owner = { id: M.session.user.id, email: M.session.user.email };          // nothing here to mix up: it is this account's phone now
      S.saveMeta();
    }
    document.addEventListener('visibilitychange', startAgain);           // 1.62: before wake, so the one opening call is on its way first
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', () => { if (signedIn()) sync(true); });
    const resume0 = window.appResume; window.appResume = () => { startAgain(); if (resume0) resume0(); wake(); };
    if (noPulse) setInterval(() => { if (signedIn() && !document.hidden && Date.now() - lastPull > 170000) sync(true); }, 60000);
    else { beat.add('rev', { want: () => !busy && !leaving && ownerOk(), last: () => lastPull, every: () => 170000, go: () => sync(true) }); setInterval(pulse, 20000); }
    if (signedIn()) { startAsk(); sync(true); if (!M.profile) loadProfile().then(() => { fire('auth'); extras(); }).catch(() => { }); }
  }

  const api = window.Cloud = {
    configured, manual: configured && !baked, host: base.replace(/^https?:\/\//, ''), signedIn, state, on: fn => listeners.push(fn),
    user: () => (M.session ? M.session.user : M.pending ? M.pending.user : null), profile: () => M.profile || null,
    pending, settle, signOutAll, botSite, BOT_PAGE,
    sendCode, verifyCode, signInPassword, setPassword, signInWay, reverify, signOut, loadProfile, setProfile, setAvatar, deleteAccount, latest, setLatest, notice, noticeSet, noticeAdmin, inviteLink, days, daysLink, workin,
    foodOn, setFoodShare, shareFood, foodDay, foodItem, dayKey, noFood: false,
    preview: s => shareItem(s, true),          // 1.72: a workout the way clubs would see it
    beat, push, better, sync, touch, clubs, start, fullPhoto, fetchAllPhotos, ask, doIt, heard, mealPhoto, mealRead, labelPhoto, workoutShots, dayShots, sleepShots, fitShots, menuLookup, orderLookup, recipeRead, fridgeRead, orderShots, placeLookup, feedback, feedbackList, packRead, programRead, leftShots, webLookup, machinePhoto, barcodeGet, barcodePut, barcodeReport, barcodeLookup, live, liveNow, aiOk, aiAsk, aiDismiss, aiSet, describe: null, old: false
  };
})();
