/* GymDay 1.30 – what the app stores ask of an app where people post things (club chat, comments, names, pictures, club names):
   anything can be reported, a person can be blocked, the club rules are agreed to before joining, and words others may find
   offensive are masked. An AI answer can be reported too (Google Play asks that of apps that use AI). Reports go to the person
   who looks after GymDay, who sees them in Settings → Account → Reports and can take a message down or take someone out of a club.
   Blocking hides that person's messages, comments and workouts from you; they are not told. Needs server v1.8; until the
   server has it, a report waits on this phone and blocking works on this phone only. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, C = window.Cloud;
  if (!A || !S) return;
  const { esc, ACT, VIEWS, $ } = A, M = S.meta, toast = m => window.toast(m);
  const signedIn = () => !!(C && C.configured && C.signedIn && C.signedIn());

  // ---------------- words masked in what people write (chat and comments), both ways
  const BAD = ['fuck', 'fucking', 'fucker', 'fucked', 'motherfucker', 'shit', 'bullshit', 'bitch', 'bastard', 'asshole', 'arsehole', 'dickhead',
    'cunt', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'fag', 'retard', 'chutiya', 'chutiye', 'madarchod', 'behenchod', 'bhenchod', 'bhosdike',
    'bhosdi', 'randi', 'gandu', 'gaandu', 'lauda', 'lavda', 'lund', 'harami', 'kamina', 'kutiya'];
  const RE = new RegExp('\\b(' + BAD.join('|') + ')\\b', 'gi');
  const clean = t => String(t == null ? '' : t).replace(RE, w => w[0] + '*'.repeat(Math.max(2, w.length - 1)));

  // ---------------- people blocked: { id: name }, on this phone and (server v1.8) in the account
  const blocked = () => (M.blocked && typeof M.blocked === 'object' ? M.blocked : (M.blocked = {}));
  const isBlocked = id => !!(id && blocked()[id]);
  const uid = () => { const u = C && C.user && C.user(); return u ? u.id : ''; };
  // 1.62 (A8): a block or an unblock that the account has not taken yet waits in M.blockQ ({ id, name, on, acct }); the list from the
  // account is merged with what waits instead of replacing it
  const blockQ = () => (Array.isArray(M.blockQ) ? M.blockQ : (M.blockQ = []));
  function setBlocked(list) {
    if (!Array.isArray(list)) return;
    const o = {}; list.forEach(b => { if (b && b.user_id) o[b.user_id] = String(b.name || 'Someone'); });
    const me = uid(); blockQ().forEach(q => { if (!q || !q.id || (q.acct && q.acct !== me)) return; if (q.on) o[q.id] = String(q.name || o[q.id] || 'Someone'); else delete o[q.id]; });
    M.blocked = o; S.saveMeta();
  }
  const missing = e => !!(e && (e.code === 'PGRST202' || /Could not find the function/i.test(e.message || '')));
  // 1.79 (28): what someone reported is out of their own sight at once (M.hid9: { id: { t, u, b } }). What two different people reported, or one person as something
  // sexual or violent or as a photo someone did not agree to, is out of everyone's sight but its writer's until it is looked at (server v1.29, gd_hidden: a list of ids)
  const hidOn = () => window.__hid179 !== false, hidMine = () => (M.hid9 && typeof M.hid9 === 'object' ? M.hid9 : (M.hid9 = {}));
  let hidAll = new Set((Array.isArray(M.hid9a) ? M.hid9a : []).map(String)), hidAt = 0, hidRun = null, waiting = 0;
  const away = id => !!(id && hidOn() && (hidMine()[id] || hidAll.has(String(id))));
  const awayLast = l => !!(l && hidOn() && Object.values(hidMine()).some(x => x && x.u && x.u === l.user_id && x.b && x.b === String(l.body || '').slice(0, 80)));          // the last comment under a post comes without its id
  function hide(r) { if (!hidOn() || !r.item) return; const o = hidMine(); o[r.item] = { t: Date.now(), u: r.user || '', b: r.k === 'comment' ? String(r.body || '').slice(0, 80) : '' }; const k = Object.keys(o); if (k.length > 300) k.sort((a, b) => (o[a].t || 0) - (o[b].t || 0)).slice(0, k.length - 300).forEach(x => { delete o[x]; }); S.saveMeta(); }
  /** the account's list of what is out of sight, at most every three minutes; and for the person who looks after GymDay how many reports wait */
  function hidNow(force) {
    if (!hidOn() || !signedIn() || !C.clubs || !C.clubs.hidden) return Promise.resolve(); if (hidRun) return hidRun; if (!force && Date.now() - hidAt < 180000) return Promise.resolve();
    const me = uid(); hidRun = Promise.all([C.clubs.hidden(), isAdmin() && C.clubs.reportsN ? C.clubs.reportsN() : 0]).then(([l, n]) => {
      hidAt = Date.now(); if (uid() !== me) return; const was = JSON.stringify([...hidAll]), w0 = waiting; hidAll = new Set((Array.isArray(l) ? l : []).map(String)); waiting = +n || 0; const now = [...hidAll];
      if (JSON.stringify(now) !== was) { M.hid9a = now.slice(0, 500); S.saveMeta(); } if (JSON.stringify(now) !== was || waiting !== w0) { const c = window.CloudUI; if (c && c.soft) c.soft(); else A.rerender(); }
    }).catch(() => { hidAt = Date.now() - 120000; }).then(() => { hidRun = null; }); return hidRun;
  }

  // What comes from the account is filtered on the way in (a blocked person's messages, comments, news and workouts), and what
  // this phone writes is masked on the way out.
  if (C && C.clubs) {
    const K = C.clubs;
    const msgs = r => { if (r && Array.isArray(r.messages)) r.messages = r.messages.filter(m => !isBlocked(m.user_id)).map(m => Object.assign(m, { body: clean(m.body) })); return r; };
    const list = l => (Array.isArray(l) ? l.filter(c => !isBlocked(c.user_id)).map(c => Object.assign(c, { body: clean(c.body) })) : l);
    const news = l => (Array.isArray(l) ? l.filter(n => !isBlocked(n.user_id)).map(n => (n.body ? Object.assign(n, { body: clean(n.body) }) : n)) : l);
    // 1.62 (A6): a blocked person's plans ("Going to the gym", and who is coming along) are left out too, and a plan's note is masked like any words
    const club = d => {
      if (d && Array.isArray(d.feed)) d.feed = d.feed.filter(f => !isBlocked(f.owner_id));
      if (d && Array.isArray(d.plans)) d.plans = d.plans.filter(p => !isBlocked(p.user_id)).map(p => { if (p.note) p.note = clean(p.note); if (Array.isArray(p.going)) p.going = p.going.filter(g => !isBlocked(g.user_id)); return p; });
      return d;
    };
    const wrap = (name, after, before) => {
      const f = K[name]; if (typeof f !== 'function') return;
      K[name] = (...a) => { if (before) a = before(a); return Promise.resolve(f(...a)).then(after); };
    };
    wrap('chat', msgs); wrap('chatSend', msgs, a => [a[0], clean(a[1])]); wrap('chatDelete', msgs);
    wrap('comments', list); wrap('comment', list, a => [a[0], a[1], clean(a[2])]); wrap('deleteComment', list);
    wrap('news', news); wrap('get', club);
    // 1.48: food in clubs. A blocked person's meals, days and challenge rows are left out; what this phone writes is masked.
    const food = d => {
      if (!d) return d;
      for (const k of ['people', 'board']) if (Array.isArray(d[k])) d[k] = d[k].filter(x => !isBlocked(x.user_id));
      if (Array.isArray(d.posts)) d.posts = d.posts.filter(x => !isBlocked(x.owner_id)).map(x => (x.note ? Object.assign(x, { note: clean(x.note) }) : x));
      if (Array.isArray(d.challenges)) d.challenges.forEach(ch => { if (Array.isArray(ch.people)) ch.people = ch.people.filter(x => !isBlocked(x.user_id)); if (ch.title) ch.title = clean(ch.title); });
      return d;
    };
    // 1.71: posts. A blocked person's workouts, and their word under someone else's, are left out; the words of a post are masked both ways
    const item = f => { if (f && f.last && (isBlocked(f.last.user_id) || awayLast(f.last))) f.last = null; if (f && f.last) f.last.body = clean(f.last.body); if (f && f.post && f.post.words) f.post.words = clean(f.post.words); return f; };
    wrap('posts', r => { if (r && Array.isArray(r.items)) r.items = r.items.filter(f => f && !isBlocked(f.owner_id)).map(item); hidNow(); return r; }); wrap('postGet', f => (f && (isBlocked(f.owner_id) || (f.post && away(f.post.id))) ? null : item(f))); wrap('postSave', item, a => [a[0], clean(a[1]), a[2], a[3]]);
    wrap('food', food); wrap('mealComments', list); wrap('mealComment', list, a => [a[0], clean(a[1])]); wrap('mealCommentDelete', list);
    wrap('mealPost', undefined, a => [a[0], a[1], a[2], clean(a[3] || ''), a[4]]); wrap('foodChallengeNew', undefined, a => [a[0], clean(a[1] || ''), a[2], a[3], a[4]]);
  }

  // 1.62 (A6): days someone sent to you, and the "training now" line, leave out a blocked person as well
  if (C && C.days && typeof C.days.inbox === 'function') { const f = C.days.inbox; C.days.inbox = (...a) => Promise.resolve(f(...a)).then(l => (Array.isArray(l) ? l.filter(x => !isBlocked(x && x.from)) : l)); }
  if (C && typeof C.liveNow === 'function') { const f = C.liveNow; C.liveNow = (...a) => Promise.resolve(f(...a)).then(l => (Array.isArray(l) ? l.filter(x => !isBlocked(x && x.user_id)) : l)); }

  // ---------------- reporting
  const REASONS = {
    message: ['Bullying or harassment', 'Hate or offensive words', 'Sexual or violent', 'Spam', 'Something else'],
    comment: ['Bullying or harassment', 'Hate or offensive words', 'Sexual or violent', 'Spam', 'Something else'],
    meal: ['Offensive photo or words', 'Sexual or violent', 'Harmful about food or bodies', 'Spam', 'Something else'],
    post: ['Offensive photo or words', 'Sexual or violent', 'Someone in it did not agree', 'Spam', 'Something else'],          // 1.71
    user: ['Bullying or harassment', 'Offensive name or picture', 'Pretending to be someone', 'Spam', 'Something else'],
    club: ['Offensive name, logo or description', 'Spam', 'Something else'],
    ai: ['Wrong or made up', 'Offensive or harmful', 'Something else'],
  };
  let rep = null;
  function repSheet() {
    const k = rep.k, opts = REASONS[k] || REASONS.user;
    const title = k === 'ai' ? 'Report this AI answer' : k === 'club' ? 'Report this club' : k === 'user' ? `Report ${esc(rep.name || 'this person')}` : k === 'comment' ? 'Report this comment' : k === 'meal' ? 'Report this meal' : k === 'post' ? 'Report this post' : 'Report this message';
    const canBlock = (k === 'message' || k === 'comment' || k === 'user' || k === 'meal' || k === 'post') && rep.user && !isBlocked(rep.user);
    A.openSheet(`<h2>${title}</h2>${rep.body && k !== 'ai' ? `<div class="card small muted" style="margin:8px 0 4px">“${esc(rep.body.slice(0, 200))}”</div>` : ''}
      <p class="small muted">${k === 'ai' ? 'What is wrong with what the AI said?' : 'What is wrong?'}</p>
      ${opts.map(o => `<div class="opt ${rep.pick === o ? 'on' : ''}" data-act="ugcPick" data-v="${esc(o)}" role="radio" aria-checked="${rep.pick === o}"><div class="rd"></div><div class="grow title">${esc(o)}</div></div>`).join('')}
      <div class="mt12">${A.fl({ id: 'ugcNote', label: 'More detail (optional)', kind: 'area', value: rep.note || '', attrs: 'maxlength="500" rows="2"' })}</div>
      ${canBlock ? `<label class="row tap mt8" style="gap:10px"><input type="checkbox" id="ugcAlsoBlock" ${rep.also ? 'checked' : ''}><span class="small">Also block ${esc(rep.name || 'them')}</span></label>` : ''}
      <p class="xs dim mt8">${k === 'ai' ? 'It goes to the person who looks after GymDay, with what the AI said, to make the AI better.' : k === 'post' ? 'It goes to the person who looks after GymDay, who can see the post and take it down, and remove people who break the club rules. Nobody else is told who reported.' : 'It goes to the person who looks after GymDay, who can take it down and remove people who break the club rules. Nobody else is told who reported.'}</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="ugcSend" data-act="ugcSend" ${rep.pick ? '' : 'disabled'}>Send report</button></div>`);
  }
  ACT.ugcReport = el => {
    const d = el.dataset || {};
    if (!signedIn()) { toast('Sign in to send a report'); return; }
    rep = { k: d.k || 'user', club: d.id || '', user: d.u || '', item: d.m || '', name: d.n || '', body: d.b || '', pick: '', note: '', also: true };
    repSheet();
  };
  ACT.ugcPick = el => { if (!rep) return; const n = $('#ugcNote'), b = $('#ugcAlsoBlock'); rep.note = n ? n.value : rep.note; rep.also = b ? b.checked : rep.also; rep.pick = el.dataset.v; repSheet(); };
  async function sendOne(r) {
    await C.clubs.report(r.k, r.club || null, r.user || null, r.item || null, r.pick, r.note || '', r.body || ''); if (hidOn() && C.clubs.tell) C.clubs.tell().catch(() => { /* the report is there all the same */ });
  }
  ACT.ugcSend = async () => {
    if (!rep || !rep.pick) return;
    const n = $('#ugcNote'), b = $('#ugcAlsoBlock'), btn = $('#ugcSend');
    rep.note = n ? n.value.trim().slice(0, 500) : ''; const also = !!(b && b.checked);
    const r = rep; if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
    let queued = false;
    try { await sendOne(r); }
    catch (e) {
      if (missing(e) || e.offline || /fetch|network|offline/i.test(e.message || '')) { queued = true; M.reportQ = (Array.isArray(M.reportQ) ? M.reportQ : []).concat([Object.assign({}, r, { acct: uid() })]).slice(-30); S.saveMeta(); }
      else { if (btn) { btn.disabled = false; btn.textContent = 'Send report'; } toast(e.message || 'Could not send the report'); return; }
    }
    rep = null; A.closeSheet(); hide(r);
    if (also && r.user) await block(r.user, r.name); else if (r.item) A.rerender();
    const gone = hidOn() && r.item ? ' You won’t see it any more.' : ''; toast(queued ? `Thanks. Your report is kept and goes as soon as it can.${gone}` : `Thanks for telling us. It will be looked at.${gone}`);
  };
  async function flushReports() {
    const q = Array.isArray(M.reportQ) ? M.reportQ.slice() : []; if (!q.length || !signedIn()) return;
    const left = [], me = uid();          // 1.62 (A7): a report waiting from another account is not sent as this one (it is dropped)
    for (const r of q) { if (!r || r.acct !== me) continue; try { await sendOne(r); } catch (e) { left.push(r); } }
    M.reportQ = left; S.saveMeta();
  }

  // ---------------- blocking
  // the person is hidden from you at once; the words "Blocked" come only once the account has it ('ok'); 'queued' = the call could not be
  // made now and will be, 'local' = the server has no blocking yet (before v1.8): it works on this phone only
  async function setBlock(id, name, on) {
    if (on) blocked()[id] = String(name || 'Someone'); else delete blocked()[id];
    const q = blockQ(); for (let i = q.length - 1; i >= 0; i--) if (q[i] && q[i].id === id) q.splice(i, 1);
    S.saveMeta();
    let res = 'ok';
    try { setBlocked(await C.clubs.block(id, on)); }
    catch (e) { if (missing(e) || !signedIn()) res = 'local'; else { blockQ().push({ id, name: String(name || ''), on, acct: uid() }); M.blockQ = blockQ().slice(-60); S.saveMeta(); res = 'queued'; } }
    A.rerender(); return res;
  }
  const block = (id, name) => setBlock(id, name, true);
  async function flushBlocks() {
    const q = blockQ().slice(); if (!q.length || !signedIn()) return null;
    const me = uid(), left = []; let fresh = null;
    for (const x of q) { if (!x || !x.id || (x.acct && x.acct !== me)) continue; try { const r = await C.clubs.block(x.id, !!x.on); if (Array.isArray(r)) fresh = r; } catch (e) { if (!missing(e)) left.push(x); } }
    M.blockQ = left; S.saveMeta();
    return fresh;          // 1.62: the account's list as the last of them left it (newer than anything the opening call brought)
  }
  ACT.ugcBlock = el => {
    const d = el.dataset;
    A.openSheet(`<h2>Block ${esc(d.n || 'this person')}?</h2><p class="muted">You won't see their messages, comments or workouts in your clubs. They are not told. You can unblock them in Settings → Account.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" data-act="ugcBlockYes"${A.tok} data-u="${esc(d.u)}" data-n="${esc(d.n || '')}">Block</button></div>`);
  };
  ACT.ugcBlockYes = async el => { A.closeSheet(); const r = await block(el.dataset.u, el.dataset.n); toast(r === 'queued' ? 'Hidden on this phone. It goes to your account when you are back online.' : 'Blocked'); };
  ACT.ugcUnblock = async el => {
    const id = el.dataset.u, r = await setBlock(id, '', false);
    toast(r === 'queued' ? 'Unblocked on this phone. Your account is told when you are back online.' : 'Unblocked. Their messages show again the next time the club loads.');
    if (!$('#sheet').classList.contains('hidden') && $('#ugcBlocked')) ACT.ugcBlockedList(); else A.rerender();
  };
  ACT.ugcBlockedList = () => {
    const b = blocked(), ids = Object.keys(b);
    A.openSheet(`<h2>Blocked people</h2><div id="ugcBlocked">${ids.length ? ids.map(id => `<div class="list-item"><div class="grow small" style="font-weight:600">${esc(b[id])}</div><button class="btn sm" data-act="ugcUnblock" data-u="${esc(id)}">Unblock</button></div>`).join('') : '<p class="small muted">Nobody.</p>'}</div>
      <button class="btn block mt16" data-act="closeSheet">Done</button>`);
  };

  // ---------------- the club rules, agreed to once before joining, starting or opening a club
  const RULES = `<ol class="small" style="padding-left:20px;line-height:1.55;margin:10px 0">
      <li>Be kind. No bullying, threats or hate.</li><li>No sexual or violent content, and nothing illegal.</li>
      <li>Use your own name, and pictures of yourself or your gym.</li><li>Report anything that breaks these rules: “report” on a message, ⚑ on a comment, ⋯ on a post, or Report on a person's page.</li></ol>
    <p class="xs dim">Reports go to the person who looks after GymDay, who can take things down and take people out of clubs. Anyone who keeps breaking these rules can lose their account.</p>`;
  // 1.62: the rules are part of the Terms of service now, so everyone is asked once more: M.rulesVer says which rules were agreed to
  const RULES_VER = 2;
  const termsLine = act => `<p class="xs dim mt8">These rules are part of GymDay’s <span class="accent" role="button" tabindex="0" data-act="${act}">Terms of service</span>.</p>`;
  let after = null;
  const rulesOk = () => !!M.rulesOk && M.rulesVer === RULES_VER;
  function rules(then) {
    after = then;
    A.openSheet(`<h2>Club rules</h2><p class="muted">Clubs are for training together. To use them, agree to these:</p>${RULES}${termsLine('termsWeb')}
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Not now</button><button class="btn primary grow" data-act="ugcRulesOk"${A.tok}>I agree</button></div>`);
  }
  ACT.ugcRulesOk = () => { M.rulesOk = Date.now(); M.rulesVer = RULES_VER; S.saveMeta(); A.closeSheet(); const t = after; after = null; if (t) setTimeout(t, 60); };
  ACT.ugcRules = () => A.openSheet(`<h2>Club rules</h2>${RULES}${termsLine('termsOpen')}<p class="xs dim mt8"><span class="accent" role="button" tabindex="0" data-act="privacyOpen">Privacy policy</span></p><button class="btn block mt16" data-act="closeSheet">Done</button>`);
  ['clubNew', 'clubJoin', 'joinLinkGo', 'clubOpen'].forEach(k => {
    const f = ACT[k]; if (typeof f !== 'function') return;
    ACT[k] = el => (rulesOk() || !signedIn() ? f(el) : rules(() => f(el)));         // signed out, the button goes to sign-in first, as before
  });

  // ---------------- the person who looks after GymDay: the open reports
  let reps = null, repsErr = '', repsAt = 0, repsBusy = false, repsNew = false, repsMore = false;      // repsNew: the server has v1.16 (oldest first, in pages, "Remove picture")
  const isAdmin = () => { try { const p = C && C.profile && C.profile(); return !!(p && p.admin); } catch (e) { return false; } };
  function loadReps(more) {
    if (repsBusy) return; repsBusy = true; repsAt = Date.now();
    const done = () => { repsBusy = false; if (A.top && A.top().name === 'reports') A.rerender(); };
    const after = more && repsNew && reps && reps.length ? reps[reps.length - 1].at : null;
    C.clubs.reportsPage(after).then(r => {
      if (r === null) return C.clubs.reports().then(l => { reps = Array.isArray(l) ? l : []; repsNew = false; repsMore = false; repsErr = ''; });      // a server before v1.16
      const items = Array.isArray(r && r.items) ? r.items : [];
      reps = more && reps ? reps.concat(items) : items; repsNew = true; repsMore = !!(r && r.more); repsErr = '';
    }).catch(e => { repsErr = missing(e) ? 'The GymDay server needs its v1.8 update first (gymday-update-v1.8.sql).' : e.message; }).then(done);
  }
  const KIND = { message: 'Chat message', comment: 'Comment', user: 'Person', club: 'Club', ai: 'AI answer', meal: 'Shared meal', post: 'Workout post' };
  VIEWS.reports = {
    refresh() { loadReps(); },
    html() {
      let h = `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1>Reports</h1><div class="sub">${repsNew ? 'What people reported, oldest first' : 'What people reported, oldest at the bottom'}</div></div></div>`;
      if (repsErr) return h + `<div class="card"><p class="small muted">${esc(repsErr)}</p><button class="btn sm mt12" data-act="repAgain">Try again</button></div>`;
      if (!reps) return h + `<div class="card">${A.skel(3)}</div>`;
      if (!reps.length) return h + `<div class="card"><p class="small muted">Nothing to look at. 🎉</p></div>`;
      return h + reps.map(r => {
        const t = new Date(r.at), i = `data-r="${esc(r.id)}"`;
        const canDel = (r.kind === 'message' || r.kind === 'comment' || r.kind === 'meal' || r.kind === 'post') && r.item_id && !r.gone, canRemove = !!(r.club_id && r.user_id), canPic = repsNew && (r.kind === 'user' || r.kind === 'club') && !r.gone;
        return `<div class="card"><div class="xs muted">${esc(KIND[r.kind] || r.kind)} · ${A.fmtDate(t.getTime())}, ${A.fmtClock(t.getTime())} · from ${esc(r.by || 'someone')}</div>
          <div class="title mt4">${esc(r.reason)}</div>
          ${r.user ? `<div class="small">About: <b>${esc(r.user)}</b>${r.club ? ` in ${esc(r.club)}` : ''}</div>` : r.club ? `<div class="small">Club: <b>${esc(r.club)}</b></div>` : ''}
          ${r.body ? `<div class="small muted mt8" style="white-space:pre-wrap">“${esc(r.body)}”${r.gone ? ' <span class="xs dim">(already taken down)</span>' : ''}</div>` : ''}
          ${r.kind === 'post' && Array.isArray(r.photos) && r.photos.length ? `<div class="po-rep">${r.photos.slice(0, 3).map((x, n) => (/^[0-9a-f-]{36}$/i.test(String(x && x.id)) ? `<div class="po-p"><img data-p="${x.id}" alt="Reported photo ${n + 1}"></div>` : '')).join('')}</div>` : ''}
          ${r.note ? `<div class="xs mt8">Their note: ${esc(r.note)}</div>` : ''}
          <div class="row mt12" style="flex-wrap:wrap;gap:8px">${canDel ? `<button class="btn sm" data-act="repDo"${A.tok} data-a="delete" ${i}>Take it down</button>` : ''}${canRemove ? `<button class="btn sm" data-act="repDo"${A.tok} data-a="remove" ${i}>Remove from club</button>` : ''}${canDel && canRemove ? `<button class="btn sm danger" data-act="repDo"${A.tok} data-a="both" ${i}>Both</button>` : ''}${canPic ? `<button class="btn sm" data-act="repPic" ${i}>Remove picture</button>` : ''}<button class="btn sm ghost" data-act="repDo"${A.tok} data-a="none" ${i}>Nothing wrong</button></div></div>`;
      }).join('') + (repsMore ? `<button class="btn block mt8" id="repMoreBtn" data-act="repMore">Show more</button>` : '');
    },
    mount() { if (window.Posts171) window.Posts171.watch(); if ((!reps && !repsErr) || (Date.now() - repsAt > 60000 && !(repsNew && reps && reps.length > 20))) loadReps(); }        // each draw mounts again: load at most once a minute (1.35.2: a failed load waits for Try again, it no longer loops)
  };
  ACT.repDo = async el => {
    el.disabled = true;
    try { const l = await C.clubs.reportDone(el.dataset.r, el.dataset.a); hidNow(true); if (repsNew) { reps = null; repsAt = 0; repsMore = false; } else reps = l; toast('Done'); A.rerender(); }      // with v1.16 the list comes again, a page at a time
    catch (e) { el.disabled = false; toast(e.message); }
  };
  ACT.repMore = () => loadReps(true);
  // 1.62 (A11, server v1.16): take down the picture of a reported person, or the logo of a reported club
  ACT.repPic = el => {
    const r = (reps || []).find(x => String(x.id) === el.dataset.r); if (!r) return;
    const who = r.kind === 'club' ? (r.club || 'this club') : (r.user || 'this person');
    A.openSheet(`<h2>Remove the ${r.kind === 'club' ? 'logo' : 'picture'} of ${esc(who)}?</h2><p class="muted">The picture goes at once, for everyone. ${r.kind === 'club' ? 'The club' : 'They'} can choose a new one. This report is closed.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" data-act="repPicYes"${A.tok} data-r="${esc(r.id)}">Remove</button></div>`);
  };
  ACT.repPicYes = async el => {
    el.disabled = true;
    try { await C.clubs.reportPicture(el.dataset.r); A.closeSheet(); reps = null; repsAt = 0; repsMore = false; toast('Picture removed'); A.rerender(); }
    catch (e) { el.disabled = false; toast(e.message || "Couldn't do that. Try again."); }
  };
  ACT.repOpen = () => A.go('reports');
  ACT.repAgain = () => { repsErr = ''; reps = null; repsAt = 0; A.rerender(); };

  // ---------------- pieces the other screens put in
  window.Safety = {
    clean, isBlocked, blocked, rulesOk, rules, away, awayLast, hidNow,          // away: reported, so out of sight (1.79)
    /** 1.79 (29): on Today of the person who looks after GymDay: reports that wait */
    waitCard: () => (isAdmin() && waiting > 0 && hidOn() ? `<section class="card fw5 kc9-td" id="repWait9" aria-label="Reports"><h2>${waiting === 1 ? 'A report is waiting' : `${waiting} reports are waiting`}</h2><p class="small muted mt8">${waiting === 1 ? 'Someone reported something' : 'People reported things'} in GymDay. Have a look today.</p><div class="row mt12"><button type="button" class="btn sm primary" data-act="repOpen">See ${waiting === 1 ? 'it' : 'them'}</button></div></section>` : ''),
    /** ⚑ on a chat message or comment that is not your own */
    msgLink: (kind, m, clubId) => `<span class="ugc-rep" role="button" data-act="ugcReport" data-k="${kind}" data-m="${esc(m.id)}" data-id="${esc(clubId || '')}" data-u="${esc(m.user_id)}" data-n="${esc(m.name || '')}" data-b="${esc(String(m.body || '').slice(0, 300))}">report</span>`,
    /** Report and Block on a club mate's page */
    memberCard: (u, name, me) => (me || !u ? '' : `<div class="card"><h3>Safety</h3><div class="row mt8" style="gap:8px"><button class="btn grow" data-act="ugcReport" data-k="user" data-u="${esc(u)}" data-n="${esc(name)}">⚑ Report</button>${isBlocked(u)
      ? `<button class="btn grow" data-act="ugcUnblock" data-u="${esc(u)}">Unblock</button>` : `<button class="btn danger grow" data-act="ugcBlock" data-u="${esc(u)}" data-n="${esc(name)}">Block</button>`}</div>
      <p class="xs dim mt8">Blocking hides their messages, comments and workouts from you. They are not told. <span class="accent" role="button" data-act="ugcRules">Club rules</span></p></div>`),
    /** Report this club (in the club's ⋯ menu, for people who don't run it) */
    clubButton: id => `<button class="btn block" data-act="ugcReport" data-k="club" data-id="${esc(id)}">⚑&nbsp; Report this club</button>`,
    /** the rows on the Account page: blocked people, and Reports for the person who looks after GymDay */
    accountRows: K => {
      const n = Object.keys(blocked()).length, rows = [];
      rows.push(`<div class="row tap" data-act="ugcBlockedList">${K ? K.tile('user') : ''}<div class="grow">Blocked people<div class="xs dim">${n ? n + (n === 1 ? ' person' : ' people') : 'Nobody'}</div></div><span class="chev">›</span></div>`);
      rows.push(`<div class="row tap" data-act="ugcRules">${K ? K.tile('info') : ''}<div class="grow">Club rules</div><span class="chev">›</span></div>`);
      if (isAdmin()) rows.push(`<div class="row tap" data-act="repOpen">${K ? K.tile('warn') : ''}<div class="grow">Reports<div class="xs dim">What people reported in clubs and about AI answers</div></div><span class="chev">›</span></div>`);
      if (isAdmin() && window.First175) rows.push(`<div class="row tap" data-act="fbOpen">${K ? K.tile('heart') : ''}<div class="grow">Feedback<div class="xs dim">What people answered to “How is GymDay so far?”</div></div><span class="chev">›</span></div>`);          // 1.75
      if (isAdmin() && window.Better178) rows.push(window.Better178.rows(K));          // 1.78
      if (isAdmin()) rows.push(`<div class="row tap" data-act="noticeAdminOpen">${K ? K.tile('bell') : ''}<div class="grow">Notice to everyone<div class="xs dim">A message at the top of everyone's Today, for example if something goes wrong</div></div><span class="chev">›</span></div>`);
      return `<div class="card set-card"><h3>Safety</h3>${rows.join('')}</div>`;
    },
    /** "Report this AI answer" under an AI result; body = what the AI said, in short */
    aiLink: (what, body) => `<p class="xs dim mt8"><span class="accent" role="button" data-act="ugcReport" data-k="ai" data-n="${esc(what)}" data-b="${esc((what + ': ' + String(body || '')).slice(0, 500))}">⚑ Report this AI answer</span></p>`,
  };

  // once signed in: the blocked list from the account, and any report still waiting
  async function sync() { if (!signedIn()) return; let fresh = null; try { fresh = await flushBlocks(); } catch (e) { } if (fresh) setBlocked(fresh); else C.clubs.blocks().then(setBlocked).catch(() => { }); flushReports(); }
  setTimeout(() => { sync(); hidNow(); }, 5000);
  if (C && C.on) C.on(ev => { if (ev === 'auth') { hidAll = new Set(); hidAt = 0; waiting = 0; setTimeout(() => { sync(); hidNow(true); }, 800); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => hidNow(), 1500); });
})();
