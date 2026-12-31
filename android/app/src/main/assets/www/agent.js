/* GymDay 1.65 · Do it for me (agent.js).
   One switch
   at the top of Ask (Ask / Do it for me); it listens and speaks; deleting the account, passwords and signing out stay manual.
   How it works: the command, Ask's summary of the log and a description of the screen (its words and its controls, each with
   an id) go to GymDay's server (kind 'do'), which asks Claude. Claude answers with tool calls that this file carries out: open
   a screen, work its controls (tap, type, choose), go back, ask the person a question, or one of the quick jobs (body weight,
   food, start a workout, log a set, finish). Every change is asked first in the bar at the top ("Shall I set today's weight to
   72 kg?" No / Yes), spoken aloud and answered by voice when speaking is on. What came of each call and the new screen go back
   to Claude, until it says what was done (at most 12 calls a command). A control GymDay doesn't know as only opening or
   closing something is treated as a change (asked first); one it does know is tried, and if it changed the log after all, the
   change is undone at once and Claude is told to ask. Never used: deleting the account or all data, passwords, signing in or
   out, importing a backup, the app lock and the AI permissions (the person answers those). The first call of a command is
   one of Ask's 30 questions a day; each later step is counted with the lookups. Tests: window.__doAi stands in for the
   server, window.__say for the voice.
   1.79:
   - a change that can be taken back is made at once. At the end a short numbered list says what was done, with one Undo for all of it
     (undo179.js notes the log before and after each step), and the panel goes away by itself;
   - asked first, saying why: what can't be undone (GONE), what other people see (SEEN) and what goes to the health app (HEALTH). A control
     this file doesn't know can't slip through: a call to the server that others would see is held back until there is a yes (hold);
   - direct tools for the big jobs (dotools179.js), sliders, any screen by its name, up to 24 calls a command, and after each step the AI
     is told what changed in the log;
   - an answer the AI recommends is marked; an answer said aloud is taken when the person taps Send, never cut off by a pause.
   Settings → More features → "Ask before every change" (settings.doAsk) brings the old way back; window.__do179 = false too. */
(function () {
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const { $, esc, ACT } = A, D = S.data, M = S.meta, toast = m => window.toast(m);
  const V165 = () => window.__v165 !== false;
  const ON = () => V165() && !!window.Ask && window.Ask.ON();
  const V179 = () => window.__do179 !== false, ALLASK = () => !V179() || D.settings.doAsk === true, U = () => window.Undo179;
  const MAX = 12, MAX2 = 24;          // (24 with a server that knows the new way of working: it says v: 2)
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const clip = (s, n) => { s = clean(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const today = () => new Date().toISOString().slice(0, 10);
  const online = () => navigator.onLine !== false;
  const signed = () => !!window.__doAi || !!(window.Cloud && window.Cloud.configured && window.Cloud.signedIn && window.Cloud.signedIn());
  const agreed = () => !!D.settings.doOk || (!!window.__doAi && window.__doFirst !== true);          // (tests: __doFirst shows "Before Do it for me")
  const call = body => (window.__doAi ? Promise.resolve().then(() => window.__doAi(body)) : window.Cloud.doIt(body));
  const quiet = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4 4 10-10"/><path d="M4 4.5h9M4 8.5h5"/></svg>';
  const SPK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
  const MUTE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
  const STOP = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>';

  // ================================================================ reading the screen
  // What Claude sees: the screen's name, a sheet open over it (then only the sheet's controls), its words, and its controls,
  // each with an id (e1, e2 ...), what it is, its label, the text beside it, its state and [changes] when GymDay knows it
  // changes something. Never listed: this bar, the voice panel, the Ask button, a password, e-mail or code box, a file picker.
  const KEEP_OUT = '#agBar, #vxPanel, #vxDock, #askFab, #toast, .ag-skip';
  const OFF_ACT = /^(acctDelete|acctDeleteYes|acctPw|acctPwForgot|acctPwGo|acctPwSend|acctSignIn|acctSignOut|acctSignOutAll|signOutAllYes|signOutKeep|signOutWipe|reset|resetYes|import|importBackup|lockOpen|askYes|askLookYes|askLookNo|kcMeYes|kcMeNo|rdMe|rdMeTog|vxAiYes|vxAiNo|cfAskYes|ugcRulesOk|auth[A-Z]\w*)$/;
  const OFF_BIND = /^(optAi|optAiMe|optVxAi|optHcAuto|optHcWrite)$/;
  // 1.79: asked first, and why. GONE: can't be undone. SEEN: other people see it, or stop seeing it. HEALTH: goes to the phone's health app
  const GONE = new Set(['binEmpty']), HEALTH = /^(hcOn|hcOff|hcWeight|hcAuto[A-Z]\w*|hcRefresh|optHcAuto|optHcWrite)$/;
  const SEEN = new Set(('clubNewSave clubJoinGo joinLinkGo clubInfoSave clubNewCodeYes clubKickYes clubUnban clubRenameSave clubLeaveYes clubDeleteYes clubChallengeSave clubChallengeEndYes chatSend chatDel commentSend commentDel reactSet stkSend '
    + 'cfUnpost cfReactSet cfCmSend cfCmDel cfStopYes cfChGo cfChEnd cfTick cfShGo sdSend sdLink sdClub sdStop sdRecvNo poLike poKind poKind2 poDownYes poSend wiPick wiYes wiNo wiTell wiInvite wiTellUp wiHide ugcSend ugcBlockYes ugcUnblock fbSend '
    + 'noticeAdminOn noticeAdminOff announceSave acctNameSave acctPicPick acctPicNone authName').split(' '));
  // the calls to GymDay's server that other people would see: none goes out while a step is being done that the person didn't say yes to
  const OUT = new Set(('gd_chat_send gd_chat_delete gd_comment gd_delete_comment gd_cheer gd_react gd_post_save gd_post_remove gd_post_plan gd_delete_plan gd_join_plan gd_days_share gd_days_stop gd_workin_ask gd_workin_answer gd_workin_after gd_workin_add gd_workin_nudge gd_workin_set '
    + 'gd_meal_post gd_meal_unpost gd_meal_comment gd_meal_comment_delete gd_meal_react gd_food_challenge_new gd_food_challenge_end gd_food_tick gd_set_challenge gd_create_club gd_join_club gd_leave_club gd_delete_club gd_rename_club gd_set_club_info gd_club_new_code gd_remove_member gd_club_unban '
    + 'gd_report gd_block gd_feedback_send gd_notice_set gd_set_latest gd_set_profile gd_set_food_share gd_set_avatar gd_share_day gd_unshare_day gd_barcode_put gd_barcode_report gd_problem gd_read_fix gd_delete_account gd_post_photo_put').split(' '));
  const WHY = { look: 'Only what it finds goes to the AI: totals, dates, names and up to 20 entries. You can change this in Settings → More features.', gone: 'This can’t be undone.', seen: 'Other people can see this.', health: 'This goes to your phone’s health app.', all: '' };
  // only opening, closing, going back and moving between pages (anything else is a change: asked first)
  const NAV_ACT = /^(back|root|setGo|whatsNew|helpHere|why|closeSheet|tourOpen|privacyOpen|termsOpen)$|^(open|close|show|view|help|see|peek)[A-Z]|(Open|Close|Cancel|Back|Tab|More|Less|Why|Info|Help|Peek|Next|Prev|Menu|View|Page)$/;
  // and these, looked at one by one: they only open a sheet or a page, or pick something in a form before its Save
  const NAV_OK = new Set(['srcOpen', 'srcAll', 'quickAdd', 'kcAdd', 'kcType', 'mvAdd', 'mvGroup', 'kcMealPick', 'kcDay', 'chooseToggle', 'chooseAdd', 'startDay', 'startNext', 'kcWeigh', 'kcDrinks', 'kcSetupOpen',
    'kcWhatNow', 'kcProteinMeals', 'kcAddHome', 'kcWaysAll', 'kcWaysLess', 'findEx', 'findDay', 'findHelp', 'fxGo', 'fxTo', 'epFood', 'kcOpenS', 'binOpen', 'diZones',
    'spAdd', 'spDayGo', 'spMicro', 'goalKgSet', 'measSite', 'newDay', 'goalEdit', 'todaySleep', 'kcMe', 'homeArrange', 'daysShare',
    'r9Group', 'r9Equip', 'r9Pick', 's9Det', 'rnStep', 'rnKind', 'rnSpan', 'rnDay', 'rnWeek', 'rcOpenIns']);          // the last line: 1.69 (filters of the exercise list, Your nights)
  const NAV_NOT = new Set(['binBack', 'spMore', 'spLess']);          // named like moving about, but they change something (binBack puts a deleted item back; the supplement steppers)
  const CTRL = 'button, [data-act], [data-nav], a[href], input, select, textarea, [role="button"], [role="switch"], [role="tab"], [role="checkbox"], [role="radio"]';
  const hiddenBox = el => el.matches('input') && (el.type === 'password' || el.type === 'email' || el.type === 'file' || el.type === 'hidden' || /one-time-code|password|email/.test(el.autocomplete || '') || /^(npw|pw[A-Z]|auth|otp)/.test(el.id || ''));
  const shown = el => { if (!el.getClientRects().length) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const sheetOpen = () => { const s = document.getElementById('sheet'); return s && !s.classList.contains('hidden') && s.querySelector('.panel') ? s.querySelector('.panel') : null; };
  const SYM = { '‹': 'back', '✕': 'close', '×': 'close', '▶': 'start', '➤': 'send', '+': 'add', '−': 'less', '-': 'less' };
  function textOf(el) { const t = clean(el.innerText || el.textContent || ''); return SYM[t] || t; }          // a control that is only a sign says what it does
  function labelOf(el) {
    const aria = el.getAttribute('aria-label') || '';
    if (el.matches('input, select, textarea')) {
      let lab = el.id ? document.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(el.id) : el.id) + '"]') : null;
      if (!lab) lab = el.closest('label');
      let t = aria || (lab ? textOf(lab) : '') || el.placeholder || el.title || '';
      if (!t) { const row = el.closest('.row, .list-item'); if (row) t = textOf(row); }
      return clip(t, 70);
    }
    return clip(aria || textOf(el) || el.title || '', 70);
  }
  function kindOf(el) {
    if (el.tagName === 'SUMMARY') return 'fold';
    if (el.matches('select')) return 'list';
    if (el.matches('textarea')) return 'box';
    if (el.matches('input')) { const t = el.type; return t === 'checkbox' ? 'switch' : t === 'radio' ? 'radio' : t === 'range' ? 'slider' : t === 'time' ? 'time' : t === 'date' ? 'date' : 'box'; }
    if (el.dataset.nav || el.getAttribute('role') === 'tab') return 'tab';
    if (el.classList.contains('chip')) return 'chip';
    if (el.matches('a[href]')) return 'link';
    if (el.classList.contains('list-item') || el.tagName === 'LI') return 'row';
    return 'button';
  }
  // 'off' (never), 'nav' (only opens, closes or moves) or 'change' (asked first)
  function classOf(el, kind) {
    if (el.closest('[data-ai]') || el.dataset.ai) return 'off';
    const act = el.dataset.act || '', bind = el.dataset.bind || '';
    if (act && OFF_ACT.test(act)) return 'off';
    if (V179()) { if (/^(optAi|optAiMe|optVxAi|optDoAsk|btProb|btFix|optLock)$/.test(bind) || /^(btProbYes|btFixYes|srvSave|srvClear)$/.test(act)) return 'off'; if (GONE.has(act) || SEEN.has(act) || HEALTH.test(act) || HEALTH.test(bind)) return 'ask'; }
    else if (bind && OFF_BIND.test(bind)) return 'off';
    if (kind === 'box' || kind === 'time' || kind === 'date') return bind ? 'change' : 'type';
    if (kind === 'switch' || kind === 'radio' || kind === 'list' || kind === 'slider') return 'change';
    if (el.dataset.nav || kind === 'fold' && !act) return 'nav';
    if (act) return (NAV_ACT.test(act) || NAV_OK.has(act)) && !NAV_NOT.has(act) ? 'nav' : 'change';
    if (el.matches('a[href]')) return 'nav';
    const l = (el.getAttribute('aria-label') || textOf(el)).toLowerCase();
    if (/^(close|back|cancel)$/.test(l)) return 'nav';
    return 'change';
  }
  const stateOf = (el, kind) => {
    if (kind === 'switch' || kind === 'radio') return el.checked ? 'on' : 'off';
    if (kind === 'box' || kind === 'time' || kind === 'date') return '"' + clip(el.value || '', 40) + '"';
    if (kind === 'list') { const o = el.options && el.options[el.selectedIndex]; return '"' + clip(o ? o.text : el.value, 40) + '"'; }
    if (kind === 'slider') return el.value;
    if (kind === 'fold') return el.parentElement && el.parentElement.open ? 'open' : 'closed';
    const p = el.getAttribute('aria-pressed') || el.getAttribute('aria-checked') || el.getAttribute('aria-selected');
    if (p === 'true' || p === 'false') return p === 'true' ? 'on' : 'off';
    if (kind === 'chip' || kind === 'tab') return el.classList.contains('on') || el.classList.contains('active') ? 'on' : '';
    return '';
  };
  // the text next to a control whose own label says little ("Remove", "+", "close"), and the card it is in
  function rowOf(el, label) {
    const row = el.parentElement && el.parentElement.closest('.list-item, .row, li, .kc-row, .ex-row, .set-row, .card');
    if (!row) return '';
    let t = textOf(row); if (label) t = clean(t.replace(label, ' '));
    return clip(t, 60);
  }
  const cardOf = el => { const c = el.closest('.card, .set-card, section'); const h = c && c.querySelector('h2, h3'); return h && !h.contains(el) ? clip(textOf(h), 30) : ''; };
  // a control is found again by what it is (its action, data and id), even after the screen was drawn again
  // (the label only for a control with nothing else to know it by: a label can change once the screen's helpers have run)
  const sigOf = el => { const data = Object.keys(el.dataset).filter(k => k !== 'tok' && !/^a11y/.test(k)).sort().map(k => k + '=' + el.dataset[k]).join('&'); return [el.tagName, el.type || '', el.id || '', data, data || el.id || el.name ? '' : labelOf(el)].join('|'); };
  let ids = [];          // [{ el, sig, nth, label, kind, cls }] from the last look
  function region() {
    const sh = sheetOpen();
    if (document.getElementById('aiAsk')) return { el: document.getElementById('aiAsk'), sheet: true, ask: true };
    return sh ? { el: sh, sheet: true } : { el: document.getElementById('view'), sheet: false };
  }
  const NEW9 = () => V179() && !ALLASK();          // the new way of working (a server that knows it is told so with v: 2)
  function controls(root) {
    const out = [], n9 = NEW9(), part = new Set();
    const nav = document.getElementById('nav');
    const pool = [...root.querySelectorAll(n9 ? CTRL + ', summary' : CTRL)];
    if (root.id === 'view' && nav && shown(nav)) pool.push(...nav.querySelectorAll('[data-nav]'));
    const fab = document.getElementById('fab'); if (root.id === 'view' && fab && shown(fab)) pool.push(fab);          // the round + (outside the page)
    for (const el of pool) {
      if (el.closest(KEEP_OUT) || (el.disabled && !n9) || el.closest('[hidden], [aria-hidden="true"]')) continue;
      if (hiddenBox(el)) continue;
      if (n9 && el.dataset.part && el.classList.contains('bm')) { if (part.has(el.dataset.part)) continue; part.add(el.dataset.part); }          // the left and the right one do the same
      let vis = shown(el);
      if (!vis && el.matches('input[type="checkbox"], input[type="radio"]')) { const lab = el.closest('label') || (el.id && document.querySelector('label[for="' + el.id + '"]')); vis = !!lab && shown(lab); }
      if (!vis) continue;
      // a row that only holds one control of its own: the control is listed, not the row as well
      if (!el.dataset.act && !el.dataset.nav && !el.matches('input, select, textarea, button, a[href], summary') && !el.getAttribute('role')) continue;
      out.push(el);
    }
    return out;
  }
  const look = () => (NEW9() ? look9() : look0());
  // 1.79: the same, told better: the words that belong to no control first, then the controls under the heading of their card, each once, chips of one row on one line, and
  // two that read the same are told apart by what is around them. Nothing is cut in the middle: when it is too much, it says how many are left out
  const MOST = 160, ROOM = 10800;
  function look9() {
    const R = region(), top = A.top ? A.top() : { name: '' }, h1 = document.querySelector('#view h1'), lines = [], q = s => String(s).replace(/"/g, "'");
    lines.push(`Screen: ${clip(h1 ? textOf(h1) : top.name, 50)} (${top.name})`);
    if (R.ask) { ids = []; lines.push(`GymDay is asking the person a question of its own: "${clip(textOf(R.el.querySelector('h2') || R.el), 80)}". Only the person can answer it: wait, or say so.`); return { text: lines.join('\n'), n: 0 }; }
    if (R.sheet) lines.push(`Sheet open over it: "${clip(textOf(R.el.querySelector('h2, h3') || R.el), 60)}". Only its controls can be used now (back closes it).`);
    if (D.active) lines.push(`A workout is going on: ${clip(D.active.dayName, 40)}.`);
    const els = controls(R.el), seen = new Map(), L = []; ids = [];
    for (const el of els) {
      const kind = kindOf(el), cls = classOf(el, kind), big = kind === 'row' || kind === 'button' && el.tagName !== 'BUTTON', label = q(big ? clip(el.getAttribute('aria-label') || textOf(el), 110) : labelOf(el)) || (el.dataset.act ? '(' + el.dataset.act + ')' : '');
      const sig = sigOf(el), nth = seen.get(sig) || 0; seen.set(sig, nth + 1);
      ids.push({ el, sig, nth, label, kind, cls }); if (ids.length > MOST) continue;
      const x = []; if (!big && kind !== 'fold' && (label.length <= 14 || /^(remove|delete|edit|add|change|open|start|done|save|use|more|close|back)\b/i.test(label))) { const rw = rowOf(el, label); if (rw && rw !== label && kind !== 'chip' && kind !== 'tab') x.push('beside "' + q(rw) + '"'); }
      if (kind === 'box' && el.dataset.unit) x.push(el.dataset.unit); if (kind === 'time') x.push('as 24-hour HH:MM'); if (kind === 'date') x.push('as YYYY-MM-DD'); if (kind === 'box' && el.type === 'number') x.push('a number'); if (kind === 'slider') x.push(`a number from ${el.min || 0} to ${el.max || 100}`);
      if (kind === 'list') { const o = [...el.options]; x.push('one of: ' + o.slice(0, 30).map(y => clip(q(y.text), 24)).join(' | ') + (o.length > 30 ? ` … ${o.length - 30} more` : '')); }
      const c = { id: 'e' + ids.length, el, kind, label, x, card: el.dataset.nav ? 'tabs at the bottom' : cardOf(el), s: kind === 'box' && el.value.length > 40 ? '"' + clip(q(el.value), 160) + '"' : stateOf(el, kind), m: (cls === 'ask' ? ' [asks first]' : cls === 'off' ? ' [off: only the person]' : '') + (el.disabled ? ' [not yet]' : ''), part: el.classList.contains('bm') };
      c.key = c.card + '|' + kind + '|' + label + '|' + x.join(); L.push(c);
    }
    const sets = new Map(); L.forEach(c => { if (c.kind !== 'chip' && c.kind !== 'tab' && c.kind !== 'radio') return; const at = c.kind === 'radio' && c.el.name ? 'r:' + c.el.name : c.el.parentElement, g = sets.get(at); if (g && g[0].kind === c.kind) g.push(c); else if (!g) sets.set(at, [c]); });
    for (const g of sets.values()) if (g.length > 1) {          // (the words in front of the first one say what they choose)
      let p = g[0].el.parentElement; while (p && !g.every(c => p.contains(c.el))) p = p.parentElement; const all = p; let h = '';
      for (let i = 0; p && i < 4 && !h && !g[0].el.dataset.nav; i++, p = p.parentElement) { if (p === R.el || p === document.body) break; if (p !== all && L.some(c => !g.includes(c) && (c.kind === g[0].kind) && p.contains(c.el))) break; const t = textOf(p), k = t.indexOf(clean(textOf(g[0].el)) || g[0].label); h = k > 0 ? clean(t.slice(0, k)) : ''; if (p.matches('.card, section, .panel')) break; }
      h = clip(q(h), 56); g.forEach(c => { c.set = g; c.x = []; }); g.head = h && h !== g[0].card ? h : '';
    }
    const same = new Map(); L.forEach(c => { if (c.set && c.set.head) return; const g = same.get(c.key); if (g) g.push(c); else same.set(c.key, [c]); });
    for (const g of same.values()) if (g.length > 1) {
      const w = g.map(c => { let p = c.el; while (p.parentElement && p.parentElement !== R.el && p.parentElement !== document.body && !g.some(o => o !== c && p.parentElement.contains(o.el))) p = p.parentElement; return p === c.el ? '' : clip(q(clean(textOf(p).replace(c.label, ' '))), 60); });
      g.forEach((c, i) => { const own = w[i] && w.filter(y => y === w[i]).length === 1; if (own) c.x = c.x.filter(y => !y.startsWith('beside "')); c.x.push(own ? 'the one with "' + w[i] + '"' : `number ${i + 1} of ${g.length}`); });
    }
    const own = new Set(els), words = [], box = new Map(); let n = 0;          // the words that are not a control's own
    const walk = document.createTreeWalker(R.el, 4); for (let t = walk.nextNode(); t && n < 1100; t = walk.nextNode()) {
      const s = clean(t.nodeValue); if (!s || s.length < 2 && !/\d/.test(s)) continue; const p = t.parentElement; if (!p) continue;
      let ok = box.get(p); if (ok == null) { ok = !p.closest(KEEP_OUT + ', script, style, [hidden], [aria-hidden="true"], svg') && shown(p); for (let k = p; ok && k && k !== R.el; k = k.parentElement) if (own.has(k) || k.tagName === 'LABEL' && k.querySelector('input')) ok = false; box.set(p, ok); }
      if (ok) { words.push(s); n += s.length + 3; }
    }
    if (words.length) lines.push('Text: ' + clip(words.join(' · '), 1100));
    const out = []; let card = null, k = 0;
    while (k < L.length) {
      const c = L[k]; let j = k + 1; if (c.card !== card) { card = c.card; out.push('# ' + (card || 'on the page')); }
      if (c.part) { while (j < L.length && L[j].part) j++; out.push('parts of the body to tap: ' + L.slice(k, j).map(y => `${y.id} ${y.label}${y.s === 'on' ? ' = on' : ''}${y.m}`).join(', ')); k = j; continue; }
      if (c.set && !c.x.length) { while (j < L.length && L[j].set === c.set && !L[j].x.length) j++; if (j > k + 1) { out.push(`${c.kind === 'tab' ? 'tabs' : 'choices'}${c.set.head ? ' "' + c.set.head + '"' : ''}: ` + L.slice(k, j).map(y => `${y.id} "${y.label}"${y.s && y.s !== 'off' ? ' = ' + y.s : ''}${y.m}`).join(', ')); k = j; continue; } }
      out.push(`${c.id} ${c.kind} "${c.label}"${c.x.length ? ' (' + c.x.join('; ') + ')' : ''}${c.s ? ' = ' + c.s : ''}${c.m}`); k = j;
    }
    let left = ids.length - L.length; if (out.length) lines.push('Controls:'); else lines.push('No controls.');
    let len = lines.join('\n').length; for (let i = 0; i < out.length; i++) { if (len + out[i].length + 1 > ROOM) { left += L.filter(c => out.slice(i).some(o => new RegExp('(^|[ ,])' + c.id + ' ').test(o))).length; break; } lines.push(out[i]); len += out[i].length + 1; }
    if (left > 0) lines.push(`… ${left} more controls not listed: use the screen's search box, or open a more exact screen.`);
    return { text: lines.join('\n').replace(/[^\s@"·,;()]+@[^\s@"·,;()]+\.[a-z]{2,}/gi, '(an e-mail address)'), n: ids.length };
  }
  function look0() {
    const R = region(), top = A.top ? A.top() : { name: '' }, h1 = document.querySelector('#view h1'), lines = [], list = [];
    lines.push(`Screen: ${clip(h1 ? textOf(h1) : top.name, 50)} (${top.name})`);
    if (R.ask) lines.push(`GymDay is asking the person a question of its own: "${clip(textOf(R.el.querySelector('h2') || R.el), 80)}". Only the person can answer it: wait, or say so.`);
    else if (R.sheet) lines.push(`Sheet open over it: "${clip(textOf(R.el.querySelector('h2, h3') || R.el), 60)}". Only its controls can be used now (back closes it).`);
    if (D.active) lines.push(`A workout is going on: ${clip(D.active.dayName, 40)}.`);
    const txt = clip(String(R.el.innerText || '').split('\n').map(clean).filter(Boolean).join(' · '), 900);
    if (txt) lines.push('Text: ' + txt);
    if (R.ask) { ids = []; return { text: lines.join('\n'), n: 0 }; }
    const els = controls(R.el), seen = new Map();
    ids = [];
    for (const el of els) {
      const kind = kindOf(el), cls = classOf(el, kind), label = labelOf(el) || (el.dataset.act ? '(' + el.dataset.act + ')' : '');
      const sig = sigOf(el), nth = seen.get(sig) || 0; seen.set(sig, nth + 1);
      ids.push({ el, sig, nth, label, kind, cls });
      if (ids.length > 120) continue;
      const id = 'e' + ids.length, extra = [];
      if (el.dataset.act) extra.push('act ' + el.dataset.act);
      if (el.dataset.nav) extra.push('tab ' + el.dataset.nav);
      if (label.length <= 14 || /^(remove|delete|edit|add|change|open|start|done|save|use|more|close|back)\b/i.test(label)) { const rw = rowOf(el, label); if (rw && rw !== label) extra.push('row "' + rw + '"'); }
      const cd = cardOf(el); if (cd && cd !== label) extra.push('in "' + cd + '"');
      if (kind === 'box' && el.dataset.unit) extra.push(el.dataset.unit);
      if (kind === 'time') extra.push('type it as 24-hour HH:MM, like 13:00');
      if (kind === 'date') extra.push('type it as YYYY-MM-DD');
      if (kind === 'box' && el.type === 'number') extra.push('a number');
      if (kind === 'slider' && V179()) extra.push(`type a number from ${el.min || 0} to ${el.max || 100}`);
      if (kind === 'list') extra.push('options: ' + [...el.options].slice(0, 10).map(o => clip(o.text, 20)).join(' | '));
      const s = stateOf(el, kind);
      list.push(`${id} ${kind} "${label.replace(/"/g, "'")}"${extra.length ? ' (' + extra.join('; ') + ')' : ''}${s ? ' = ' + s : ''}${cls === 'change' ? ' [changes]' : cls === 'ask' ? ' [asks first]' : cls === 'off' ? ' [off: the person does this]' : ''}`);
    }
    if (ids.length > 120) list.push(`… ${ids.length - 120} more controls not listed: use the screen's search box, or open a more exact screen.`);
    lines.push(list.length ? 'Controls:\n' + list.join('\n') : 'No controls.');
    return { text: lines.join('\n').slice(0, 9000), n: ids.length };
  }
  // the control behind an id, found again if the screen was drawn since
  function find(id) {
    const m = /^e(\d+)$/.exec(String(id || '').trim()); if (!m) return null;
    const c = ids[+m[1] - 1]; if (!c) return null;
    if (c.el.isConnected && (c.el.closest('#sheet') ? !!sheetOpen() : true)) return c;          // the same control, still there
    const R = region(); let k = 0;
    for (const el of controls(R.el)) if (sigOf(el) === c.sig) { if (k === c.nth) { c.el = el; return c; } k++; }
    return null;
  }

  // ================================================================ doing things on the screen
  const hl = el => { try { el.classList.add('ag-hl'); setTimeout(() => el.classList.remove('ag-hl'), 900); } catch (e) { /* gone */ } };
  async function showFirst(el) {
    try { el.scrollIntoView({ block: 'center', behavior: quiet() ? 'auto' : 'smooth' }); } catch (e) { /* older WebView */ }
    hl(el); await wait(quiet() ? 120 : 420);
  }
  async function settle(ms) {
    await wait(ms || 260);
    for (let i = 0; i < 12; i++) { const busy = document.querySelector('#view .kc-spin, #sheet:not(.hidden) .kc-spin, [aria-busy="true"]'); if (!busy || busy.closest(KEEP_OUT)) break; await wait(200); }
  }
  // 1.79: something that takes a while (a food read, a plan being made) is waited for before the AI looks again; one that never ends only once
  const busy9 = () => [...document.querySelectorAll('#view .kc-spin, #sheet:not(.hidden) .kc-spin, #view [aria-busy="true"], #sheet:not(.hidden) [aria-busy="true"]')].some(x => !x.closest(KEEP_OUT) && x.getClientRects().length);
  async function waitDone(r) {
    if (r.slow || !busy9()) return ''; const t0 = Date.now(); status(r, 'Waiting for it to finish…');
    while (Date.now() - t0 < 60000) { await wait(300); if (run !== r || r.stopped) return ''; if (!busy9()) { await wait(250); return ''; } }
    r.slow = true; return ' It is still loading.';
  }
  // what GymDay itself said while a step was done ("Added", "Tap Fix first"): its little messages, counted as they come
  let toastN = 0, toastM = '';
  setTimeout(() => { const tf = window.toast; if (typeof tf === 'function' && !tf.__ag) { const w = m => { toastN++; toastM = String(m); return tf(m); }; w.__ag = true; window.toast = w; } }, 0);
  const snap = () => { try { return JSON.stringify(D); } catch (e) { return null; } };
  function restore(json) {
    let o; try { o = JSON.parse(json); } catch (e) { return; }
    for (const k of Object.keys(D)) if (!(k in o)) delete D[k];
    Object.assign(D, o); S.save(true);
  }
  // one step: tap / type / choose. guard = not asked first: if the log changed after all, it is put back
  // 1.79: the same control again, when the page was drawn anew while it was being brought into view (a setting came back "couldn't be changed")
  const twin = el => {
    const at = x => { const D = Object.keys(x.dataset).sort().map(k => `${k}=${x.dataset[k]}`); return [x.tagName, x.type || '', x.tagName === 'BUTTON' ? x.textContent.trim().slice(0, 80) : ''].concat(D.length ? D : x.getAttribute('aria-label') || '').join('|'); },          /* (its spoken name is added a moment after the page is drawn, so it is used only when there is nothing else) */ k = at(el), all = () => [...document.getElementsByTagName(el.tagName)].filter(x => at(x) === k), n = all().indexOf(el), many = all().length;
    return () => { const L = all(); return L.length === 1 ? L[0] : n >= 0 && L.length === many ? L[n] : null; };          // never a guess between two
  };
  async function stepDo(st, guard) {
    const r = run; if (r) r.busy = (r.busy || 0) + 1; try { return await stepDo1(st, guard); } finally { if (r) setTimeout(() => { r.busy = Math.max(0, r.busy - 1); }, 900); }
  }
  async function stepDo1(st, guard) {
    const c = st.c, el = c.el, same = V179() ? twin(el) : () => null;
    await showFirst(el);
    const el2 = el.isConnected ? el : (find(st.id) || {}).el || same(); if (!el2) return 'gone'; if (V179() && el2.disabled) return 'wait';
    const before = guard ? snap() : null;
    if (st.kind === 'tap') {
      if (el2.matches('input[type="checkbox"], input[type="radio"]') || el2.matches('[data-act], [data-nav], button, a[href], [role]')) el2.click();
      else el2.click();
    } else if (st.kind === 'type') {
      let v = String(st.text == null ? '' : st.text).slice(0, V179() ? 2000 : 300);
      if (el2.type === 'time') v = v.trim().replace(/^(\d):/, '0$1:');          // a time box needs 09:00, not 9:00
      if (el2.type === 'range') { const n = parseFloat(v); if (!isFinite(n)) return 'nooption'; v = String(Math.min(+(el2.max || 100), Math.max(+(el2.min || 0), n))); }          // 1.79: a slider takes a number
      el2.value = v; el2.dispatchEvent(new Event('input', { bubbles: true }));
      if (!guard) el2.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (st.kind === 'choose') {
      const want = fold(st.value), opts = el2.options ? [...el2.options] : [];
      const o = opts.find(x => fold(x.text) === want || fold(x.value) === want) || opts.find(x => fold(x.text).includes(want) && want);
      if (!o) return 'nooption';
      el2.value = o.value; el2.dispatchEvent(new Event('input', { bubbles: true })); el2.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (guard && before != null) { const after = snap(); if (after != null && after !== before) { restore(before); A.rerender(); return 'undone'; } }
    return 'ok';
  }
  const said = st => st.kind === 'tap' ? `tap “${st.c.label}”` : st.kind === 'type' ? `type “${clip(st.text, 30)}” in “${st.c.label}”` : `choose “${clip(st.value, 30)}” in “${st.c.label}”`;

  // ================================================================ the person: asked in the bar, spoken and heard
  let run = null;          // the command being done: { q, steps, state, status, ask, final, err, talk, pending, listening, ... }
  const hist = [];         // this time GymDay is open: [{ q, a }]
  const talkOn = () => D.settings.doTalk !== false;
  // speaking: the phone's own voice (Android, iPhone), or the browser's; window.__say in tests
  const N = S.isAndroid ? window.Android : (window.__native || null);
  const ttsN = () => !!N && typeof N.speak === 'function' && (typeof N.ttsOk !== 'function' || N.ttsOk());
  const talkCan = () => !!(window.__say || ttsN() || window.speechSynthesis);
  let spoke = null, spokeT = 0, spokeId = '';
  function speak(text) {
    text = clean(text).slice(0, 400);
    return new Promise(res => {
      const end = ok => { clearTimeout(spokeT); if (spoke === end) { spoke = null; spokeId = ''; } res(ok); };
      if (spoke) spoke(false);
      spoke = end; spokeId = ''; spokeT = setTimeout(() => { if (spoke === end) { hush(); end(false); } }, 4000 + text.length * 110);
      try {
        if (window.__say) { Promise.resolve(window.__say(text)).then(() => end(true), () => end(false)); return; }
        if (ttsN()) { const id = N.speak(text, 'en-IN'); if (spoke === end) spokeId = id ? String(id) : ''; return; }          // (Android and iPhone answer with onSpeak and this id)
        if (window.speechSynthesis && window.SpeechSynthesisUtterance) { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; u.onend = () => end(true); u.onerror = () => end(false); speechSynthesis.cancel(); speechSynthesis.speak(u); return; }
      } catch (e) { /* no voice */ }
      end(false);
    });
  }
  window.onSpeak = (kind, id) => { if (spoke && (!id || !spokeId || String(id) === spokeId)) spoke(kind === 'done'); };
  function hush() { try { if (window.__sayStop) window.__sayStop(); else if (ttsN() && typeof N.speakStop === 'function') N.speakStop(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* nothing to stop */ } if (spoke) spoke(false); }
  // hearing the answer: GymDay's listener, one stretch (speech.js, mode 'answer')
  const SP = () => (window.Speech && window.Speech.can && window.Speech.can() ? window.Speech : null);
  const YES = /^(yes|yeah|yea|yep|yup|ya|yah|haan|han|haa|ha|ok|okay|okey|k|sure|correct|right|confirm|confirmed|fine|alright|all right|absolutely|of course|go ahead|go for it|do it|please do|yes please|sounds good|perfect|great|done)\b/;
  const NO = /^(no|nope|nah|nahi|nahin|na|don't|dont|do not|not now|never mind|nevermind|leave it|skip|cancel|wait)\b/;
  const STOPW = /^(stop|stop it|quit|exit|cancel everything|forget it)\b/;
  function heard(text, choices) {
    const t = fold(text).replace(/^(uh|um|er|hmm|well|so|oh)\s+/, ''), n = t.split(' ').filter(Boolean).length;
    if (!t) return null;
    if (STOPW.test(t) && n <= 3) return 'stop';
    if (choices) {
      const k = choices.findIndex(c => fold(c) === t) >= 0 ? choices.findIndex(c => fold(c) === t) : choices.findIndex(c => fold(c) && (t.includes(fold(c)) || fold(c).includes(t)));
      return k >= 0 ? { pick: k } : { said: clean(text) };
    }
    if (YES.test(t) && n <= 4 && !/\b(but|no|not|don't|dont|change|instead|make it)\b/.test(t)) return 'yes';
    if (NO.test(t) && n <= 3) return 'no';
    return { said: clean(text) };
  }
  function listen(r) {
    const sp = SP(); if (!sp || !r.talk || !r.pending) return;
    r.listening = true; r.heardNot = false; r.saying = ''; paint();
    const mine = r.pending, yn = () => (run === r && r.pending === mine);
    try {
      sp.listen(null, { mode: 'answer', ctx: 'answer', onState: s => { if (run !== r) return; if (s === 'kept') { r.listening = false; paint(); return; } if (s === 'error' || s === 'none') { r.listening = false; r.heardNot = true; paint(); } },
        onLive: t => { if (!yn()) return; r.saying = clean(t); live(r); },
        onText: list => {
          if (run !== r || r.pending !== mine) return;
          r.listening = false;
          const t = list && list.length ? String(list[0]) : '', h = t ? heard(t, r.state === 'choose' ? r.ask.choices : null) : null; r.saying = '';
          if (!h) { r.heardNot = true; paint(); return; }
          r.lastHeard = t;
          if (h === 'stop') { ACT.agStop(); return; }
          if (r.state === 'choose') { answer(h.pick != null ? { said: r.ask.choices[h.pick] } : h); return; }
          answer(h);
        } });
    } catch (e) { r.listening = false; paint(); }
  }
  // 1.79: only the words are drawn again as they come, never the whole bar
  function live(r) { const l = document.getElementById('agLive'), b = document.querySelector('#agBar [data-act="agSaid"]'); if (l) { l.textContent = r.saying || (r.state === 'choose' ? 'Listening… say your answer' : 'Listening… say yes or no'); l.classList.toggle('on', !!r.saying); l.scrollTop = 1e6; } if (b) b.disabled = !r.saying; }
  // Send: the last words are waited for; words kept from before (the screen went dark in the middle) go as they are
  ACT.agSaid = () => {
    const r = run; if (!r || !r.pending) return; const sp = SP(); if (r.listening && sp && sp.sendAnswer && sp.sendAnswer()) { status9(r, 'Getting the last words…'); return; }
    const t = r.saying, h = t ? heard(t, r.state === 'choose' ? r.ask.choices : null) : null; r.saying = ''; if (!h) { r.heardNot = true; paint(); return; } if (h === 'stop') { ACT.agStop(); return; } answer(h.pick != null ? { said: r.ask.choices[h.pick] } : h);
  };
  const status9 = (r, s) => { const l = document.getElementById('agLive'), b = document.querySelector('#agBar [data-act="agSaid"]'); if (l) l.textContent = s; if (b) b.disabled = true; };
  function stopListen(r) { if (r && r.listening) { r.listening = false; try { if (window.Speech && window.Speech.stopAnswer) window.Speech.stopAnswer(); } catch (e) { /* nothing */ } } }
  function answer(v) {
    const r = run; if (!r || !r.pending) return;
    const p = r.pending; r.pending = null; stopListen(r); hush(); p(v);
  }
  // a yes/no question in the bar (and aloud), resolved with 'yes', 'no', 'stop' or { said }
  function confirm(r, q, detail, why) {
    return new Promise(res => {
      r.state = 'ask'; r.ask = { q: clip(q, 220), detail: clip(detail || '', 160), why: V179() ? WHY[why] || '' : '' }; r.pending = res; r.heardNot = false; paint();
      if (r.talk) speak(r.ask.q + (r.ask.why ? ' ' + r.ask.why : '')).then(() => { if (run === r && r.pending === res) listen(r); });
    });
  }
  // 1.79: a change that can be taken back needs no yes (null = go ahead); the others do, with the reason
  const gate = async (r, why, q, detail) => (why || ALLASK() ? asked(await confirm(r, q, detail, why)) : null);
  // best: the answer the AI recommends (from 1), shown first and marked (1.79: "if questions are asked by the AI, you should give what is recommended by the AI")
  function choose(r, q, choices, best) {
    return new Promise(res => {
      const L = (choices || []).map(c => clip(c, V179() ? 60 : 40)).filter(Boolean).slice(0, 4), b = V179() && L.length > 1 && Number.isInteger(+best) && +best >= 1 && +best <= L.length ? +best - 1 : -1; if (b > 0) L.unshift(...L.splice(b, 1));
      r.state = 'choose'; r.ask = { q: clip(q, 220), choices: L, best: b >= 0 }; r.pending = res; r.heardNot = false; paint();
      if (r.talk) speak(r.ask.q + (L.length ? ' ' + L.join(', or ') + '?' : '') + (b >= 0 ? ` I recommend ${L[0]}.` : '')).then(() => { if (run === r && r.pending === res) listen(r); });
    });
  }
  const status = (r, s) => { r.state = 'think'; r.status = s; paint(); };
  // the answer to a question, as the result Claude gets back
  const asked = a => a === 'yes' ? null : a === 'stop' ? { ok: false, stop: true, text: 'The person stopped it. Nothing was changed.' }
    : a && a.said ? { ok: false, said: true, text: `The person didn't say yes; they said: "${clip(a.said, 200)}". Nothing was changed.` }
      : { ok: false, no: true, text: 'The person said no. Nothing was changed.' };

  // ================================================================ the bar at the top
  // 1.65.1: the bar redrawn: a solid card (the Glass look's see-through cards let the screen under it show through the words), the
  // command under the title, the step in its own panel, a thinking line that moves, sound bars while listening, icons on the buttons.
  // The words, ids and data-act names are as in 1.65.0; window.__v1651 = false draws 1.65.0's bar.
  const WAND = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 19.5l9.5-9.5"/><path d="M15.5 3.5v3M14 5h3M19.5 8v2.5M18.25 9.25h2.5M10 3.5v2M9 4.5h2"/><path d="M13 8.5l2.5 2.5"/></svg>';
  const OK_I = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const NO_I = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  const WARN_I = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v5"/><path d="M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg>';
  const SEND_I = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
  const UNDO_I = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>';
  // 1.79: what was done, step by step (one thing is said by the sentence above it)
  const didHtml = (r, all) => (V179() && r.did && r.did.length > (all ? 0 : 1) ? `<ol class="ag-did">${r.did.slice(0, 12).map((x, i) => `<li><span>${i + 1}</span><div>${esc(x.t)}</div></li>`).join('')}${r.did.length > 12 ? `<li class="more"><span></span><div>and ${r.did.length - 12} more</div></li>` : ''}</ol>` : '');
  const V1651 = () => window.__v1651 !== false;
  function barHtml() {
    const r = run; if (!r) return '';
    if (!V1651()) return barHtml0(r);
    const live = r.state !== 'done' && r.state !== 'error';
    let h = `<div class="ag-top"><span class="ag-logo">${WAND}</span><div class="ag-head"><div class="ag-k">Do it for me</div><div class="ag-cmd">“${esc(clip(r.q, 90))}”</div></div>`
      + (talkCan() ? `<button class="ib ag-talk" data-act="agTalk" aria-pressed="${r.talk}" aria-label="${r.talk ? 'Speaking is on: turn off' : 'Speaking is off: turn on'}">${r.talk ? SPK : MUTE}</button>` : '')
      + (live ? `<button class="ib ag-stop" data-act="agStop" aria-label="Stop">${STOP}</button>` : `<button class="ib" data-act="agClose" aria-label="Close">${NO_I}</button>`) + '</div>';
    const eq = '<span class="ag-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
    const ear = V179() && (r.listening || r.saying) ? `<div class="ag-lis ag-l9" role="status">${r.listening ? eq : ''}<span id="agLive" class="${r.saying ? 'on' : ''}">${r.saying ? esc(r.saying) : r.state === 'choose' ? 'Listening… say your answer' : 'Listening… say yes or no'}</span><button class="btn sm primary" data-act="agSaid"${r.saying ? '' : ' disabled'}>Send</button></div>`
      : r.listening ? `<div class="ag-lis" role="status">${eq}<span>Listening… ${r.state === 'choose' ? 'say your answer' : 'say yes or no'}</span></div>`
      : r.talk && SP() && r.pending ? `<button class="chip sm ag-ear" data-act="agListen">${window.Speech && window.Speech.ICON ? window.Speech.ICON('vx-ico') : ''}<span>${r.heardNot ? 'Didn’t catch that: tap to say it again' : 'Answer by voice'}</span></button>` : '';
    const dots = '<span class="ag-dots" aria-hidden="true"><i></i><i></i><i></i></span>';
    let body = '';
    if (r.state === 'think' || r.state === 'wait') body = `<div class="ag-st" role="status">${dots}<span>${esc(r.status || 'Working…')}</span></div>`;
    else if (r.state === 'ask') body = `<div class="ag-panel"><div class="ag-q" id="agQ">${esc(r.ask.q)}</div>${r.ask.why ? `<div class="ag-why">${WARN_I}<span>${esc(r.ask.why)}</span></div>` : ''}${r.ask.detail && !V179() ? `<div class="ag-d xs">${esc(r.ask.detail)}</div>` : ''}${ear}</div><div class="row ag-btns"><button class="btn grow ag-no" data-act="agNo">${NO_I}<span>No</span></button><button class="btn primary grow ag-yes" data-act="agYes">${OK_I}<span>Yes</span></button></div>`;
    else if (r.state === 'choose') body = `<div class="ag-panel"><div class="ag-q" id="agQ">${esc(r.ask.q)}</div>${ear}${r.ask.choices.length ? `<div class="ag-ch${r.ask.best ? ' ag-best' : ''}" role="group" aria-label="Answers">${r.ask.choices.map((c, i) => `<button class="chip${r.ask.best && i === 0 ? ' best' : ''}" data-act="agPick" data-i="${i}"${r.ask.best && i === 0 ? ` aria-label="${esc(c)}, recommended"` : ''}><span>${esc(c)}</span>${r.ask.best && i === 0 ? '<em>Recommended</em>' : ''}</button>`).join('')}</div>` : ''}</div>
      <div class="ag-box"><input class="input grow" id="agIn" maxlength="200" placeholder="${r.ask.choices.length ? 'Or type an answer' : 'Type your answer'}" aria-label="Your answer" autocomplete="off" enterkeyhint="send"><button class="ag-send" data-act="agSend" aria-label="Send">${SEND_I}</button></div>`;
    else if (r.state === 'done') body = `<div class="ag-res"><span class="ag-res-i">${OK_I}</span><div class="ag-a" id="agA">${esc(r.final)}</div></div>${didHtml(r)}${r.news ? '<div class="ag-nw" id="agNews"><span>New: it does what you ask at once.</span><button type="button" class="n-link" data-act="agAskAll">Ask me first</button></div>' : ''}${V179() && canUndo(r) ? `<div class="row ag-btns ag-b2"><button class="btn grow" data-act="agUndo">${UNDO_I}<span>Undo${r.did.length > 1 ? ' all' : ''}</span></button><button class="btn primary grow" data-act="agMore">Do something else</button></div>` : `<div class="row ag-btns ag-b2"><button class="btn grow" data-act="agClose">Done</button><button class="btn primary grow" data-act="agMore">Do something else</button></div>`}`;
    else if (r.state === 'error') body = `<div class="ag-res ag-bad"><span class="ag-res-i">${WARN_I}</span><div class="ag-a ag-err" id="agA" role="alert"><b>${esc(r.err.t)}</b> ${esc(r.err.m)}</div></div>${r.did.length ? '<div class="ag-d xs">Done before that:</div>' : ''}${didHtml(r, true)}<div class="row ag-btns"><button class="btn grow" data-act="agClose">Close</button>${r.err.retry ? '<button class="btn primary grow" data-act="agRetry">Try again</button>' : ''}${r.err.go ? '<button class="btn primary grow" data-act="agAccount">Open Account</button>' : ''}</div>`;
    return h + body;
  }
  function barHtml0(r) {
    const live = r.state !== 'done' && r.state !== 'error';
    let h = `<div class="ag-top"><span class="ag-logo">${ICON}</span><div class="ag-k grow">Do it for me</div>`
      + (talkCan() ? `<button class="ib ag-talk" data-act="agTalk" aria-pressed="${r.talk}" aria-label="${r.talk ? 'Speaking is on: turn off' : 'Speaking is off: turn on'}">${r.talk ? SPK : MUTE}</button>` : '')
      + (live ? `<button class="ib ag-stop" data-act="agStop" aria-label="Stop">${STOP}</button>` : `<button class="ib" data-act="agClose" aria-label="Close">✕</button>`) + '</div>';
    h += `<div class="ag-cmd xs dim">“${esc(clip(r.q, 90))}”</div>`;
    const ear = r.listening ? `<div class="ag-lis" role="status">${window.Speech && window.Speech.ICON ? window.Speech.ICON('vx-ico vx-on') : ''}<span>Listening… ${r.state === 'choose' ? 'say your answer' : 'say yes or no'}</span></div>`
      : r.talk && SP() && r.pending ? `<button class="chip sm ag-ear" data-act="agListen">${r.heardNot ? 'Didn’t catch that: tap to say it again' : 'Answer by voice'}</button>` : '';
    if (r.state === 'think') h += `<div class="ag-st" role="status"><span class="kc-spin"></span><span>${esc(r.status || 'Working…')}</span></div>`;
    else if (r.state === 'ask') h += `<div class="ag-q" id="agQ">${esc(r.ask.q)}</div>${r.ask.detail ? `<div class="ag-d xs">${esc(r.ask.detail)}</div>` : ''}${ear}<div class="row ag-btns"><button class="btn grow" data-act="agNo">No</button><button class="btn primary grow" data-act="agYes">Yes</button></div>`;
    else if (r.state === 'choose') h += `<div class="ag-q" id="agQ">${esc(r.ask.q)}</div>${ear}${r.ask.choices.length ? `<div class="ag-ch" role="group" aria-label="Answers">${r.ask.choices.map((c, i) => `<button class="chip" data-act="agPick" data-i="${i}">${esc(c)}</button>`).join('')}</div>` : ''}
      <div class="ag-box"><input class="input grow" id="agIn" maxlength="200" placeholder="${r.ask.choices.length ? 'Or type an answer' : 'Type your answer'}" aria-label="Your answer" autocomplete="off" enterkeyhint="send"><button class="btn sm primary" data-act="agSend">Send</button></div>`;
    else if (r.state === 'wait') h += `<div class="ag-st" role="status"><span class="kc-spin"></span><span>${esc(r.status)}</span></div>`;
    else if (r.state === 'done') h += `<div class="ag-a" id="agA">${esc(r.final)}</div><div class="row ag-btns"><button class="btn grow" data-act="agClose">Done</button><button class="btn primary grow" data-act="agMore">Do something else</button></div>`;
    else if (r.state === 'error') h += `<div class="ag-a ag-err" id="agA" role="alert"><b>${esc(r.err.t)}</b> ${esc(r.err.m)}</div><div class="row ag-btns"><button class="btn grow" data-act="agClose">Close</button>${r.err.retry ? '<button class="btn primary grow" data-act="agRetry">Try again</button>' : ''}${r.err.go ? '<button class="btn primary grow" data-act="agAccount">Open Account</button>' : ''}</div>`;
    return h;
  }
  function paint() {
    let b = document.getElementById('agBar');
    if (!run) { if (b) b.remove(); document.body.classList.remove('ag-on'); return; }
    if (!b) { b = document.createElement('div'); b.id = 'agBar'; b.className = 'ag-bar'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Do it for me'); document.body.appendChild(b); }
    const typed = document.getElementById('agIn'), keep = typed && document.activeElement === typed ? typed.value : null;
    b.innerHTML = barHtml(); b.dataset.state = run.state; b.classList.toggle('ag2', V1651()); document.body.classList.add('ag-on');
    if (V1651()) { try { document.documentElement.style.setProperty('--agH', Math.round(b.getBoundingClientRect().height) + 'px'); } catch (e) { /* no layout */ } }          // 1.65.1: so a ringed control scrolls clear of the bar
    const i = document.getElementById('agIn');
    if (i) { if (keep != null) { i.value = keep; i.focus(); } i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.agSend(); } }); }
  }

  // ================================================================ the tools
  const MEALS = { breakfast: 'b', 'morning snack': 'ms', lunch: 'l', 'evening snack': 'es', dinner: 'd' };
  const MEAL_NAME = { b: 'breakfast', ms: 'morning snack', l: 'lunch', es: 'evening snack', d: 'dinner' };
  const SCREENS = { today: ['root', 'days'], food: ['root', 'calories'], exercises: ['root', 'library'], clubs: ['root', 'clubs'], history: ['root', 'history'], settings: ['root', 'settings'],
    body_weight: ['go', 'body'], measurements: ['go', 'measure'], supplements: ['go', 'supps'], insights: ['go', 'insights'], reports: ['go', 'reports'], records: ['go', 'records'], recovery: ['go', 'recovery'],
    badges: ['go', 'badges'], programs: ['go', 'programs'], year: ['go', 'year'], muscles: ['go', 'muscles'], strength: ['go', 'strength'], nutrients: ['go', 'micros'], balance: ['go', 'balance'], help: ['go', 'help'], week_recap: ['go', 'weekrecap'] };
  const SETP = { settings_account: 'account', settings_more_features: 'extras', settings_food: 'food', settings_notifications: 'notifs', settings_health: 'health', settings_backup: 'data', settings_about: 'about' };
  // the best match for a name among things with names: the same words, then one inside the other, then the most words shared
  function best(list, name, key) {
    const w = fold(name); if (!w) return null;
    const nm = x => fold(key(x));
    let m = list.find(x => nm(x) === w) || list.find(x => nm(x).replace(/ day$/, '') === w.replace(/ day$/, ''));
    if (m) return m;
    m = list.filter(x => nm(x).includes(w) || w.includes(nm(x)) && nm(x).length >= 3); if (m.length === 1) return m[0]; if (m.length > 1) return m.sort((a, b) => Math.abs(nm(a).length - w.length) - Math.abs(nm(b).length - w.length))[0];
    const tw = new Set(w.split(' ').filter(t => t.length >= 3 && !/^(day|the|my|workout)$/.test(t)));
    let top = null, ts = 0; for (const x of list) { const s = nm(x).split(' ').filter(t => tw.has(t)).length; if (s > ts) { ts = s; top = x; } }
    return ts ? top : null;
  }
  const exName = id => { const x = S.getEx(id); return x ? x.name : 'that exercise'; };
  function screenTitle() { const h1 = document.querySelector('#view h1'); return h1 ? clip(textOf(h1), 40) : (A.top() || {}).name; }
  function openScreen(i) {
    const s = String(i.screen || ''); A.closeSheet();
    if (SCREENS[s]) { const [how, v] = SCREENS[s]; if (how === 'root') A.setRoot(v); else A.go(v); return { ok: true, text: 'Opened ' + screenTitle() + '.' }; }
    if (SETP[s]) { A.setRoot('settings'); A.go('setPage', { p: SETP[s] }); return { ok: true, text: 'Opened Settings, ' + screenTitle() + '.' }; }
    if (s === 'workout') { if (!D.active) return { ok: false, text: 'No workout is going on.' }; A.setRoot('days'); A.go('session'); return { ok: true, text: 'Opened the workout going on.' }; }
    if (s === 'day') {
      const d = best(D.days || [], i.name, x => x.name); if (!d) return { ok: false, text: `No day called "${clip(i.name, 40)}". The days are: ${(D.days || []).map(x => x.name).join(', ') || 'none yet'}.` };
      A.setRoot(A.daysRoot()); A.go('day', { id: d.id }); return { ok: true, text: 'Opened the day ' + d.name + '.' };
    }
    if (s === 'exercise') {
      const all = S.allExercises ? S.allExercises() : []; const x = best(all, i.name, e => e.name);
      if (!x) return { ok: false, text: `No exercise called "${clip(i.name, 40)}" in GymDay.` };
      A.setRoot('library'); A.go('exercise', { id: x.id }); return { ok: true, text: 'Opened the exercise ' + x.name + '.' };
    }
    if (V179() && window.DoTools) return window.DoTools.open(s || i.name);          // 1.79: any part of the app by its name
    return { ok: false, text: `GymDay has no screen called "${clip(s, 30)}".` };
  }
  // 1.79: a tab or a part of the screen just opened ("Progress" of an exercise, "My clubs"): only what opens or shows, never what changes the log
  async function openTab(r, x, name) {
    const R = region(), w = fold(name), L = controls(R.el).map(el => ({ el, kind: kindOf(el), label: labelOf(el) })).filter(c => !c.el.disabled && !c.el.dataset.nav && (c.kind === 'tab' || c.kind === 'fold' || classOf(c.el, c.kind) === 'nav' || (c.kind === 'chip' || c.el.hasAttribute('aria-pressed')) && c.el.dataset.act && classOf(c.el, c.kind) !== 'ask' && c.el.parentElement.querySelectorAll('[data-act="' + c.el.dataset.act + '"]').length > 1)), c = L.find(q => fold(q.label) === w) || L.find(q => w.length > 2 && fold(q.label).startsWith(w)); if (!c) return Object.assign(x, { text: x.text + ` It has no part called "${clip(name, 30)}": see SCREEN NOW.` });
    if (stateOf(c.el, c.kind) === 'on') return x; const u = U(), a = u ? u.shot() : null; c.el.click(); await settle(300); await waitDone(r); if (u) keepLog(r, u.diff(a, u.shot())); return Object.assign(x, { text: x.text.replace(/\.$/, '') + `, ${c.label}.` });
  }
  function goBack() {
    if (document.getElementById('aiAsk')) return { ok: false, text: 'GymDay is asking the person a question of its own: only they can close it.' };
    if (sheetOpen()) { A.closeSheet(); return { ok: true, text: 'Closed the sheet.' }; }
    if (A.depth && A.depth() > 1) { A.back(); return { ok: true, text: 'Went back to ' + screenTitle() + '.' }; }
    return { ok: false, text: 'Already on a main screen: open another screen instead.' };
  }
  async function doSteps(r, i) {
    const raw = (Array.isArray(i.steps) ? i.steps : []).slice(0, V179() ? 12 : 8), list = [];
    if (!raw.length) return { ok: false, text: 'No steps were given.' };
    for (const s of raw) {
      const id = s && (s.tap || s.type || s.choose), kind = s && s.tap ? 'tap' : s && s.type ? 'type' : s && s.choose ? 'choose' : '';
      const c = kind ? find(id) : null;
      if (!c) return { ok: false, text: `${clip(id || 'A step', 20)} isn't on the screen now, so nothing was done. Look at SCREEN NOW again.` };
      if (c.cls === 'off') return { ok: false, text: `“${c.label}” is off limits: the person does that themselves. Nothing was done.` };
      if (V179() && c.el.disabled && list.length === 0) return { ok: false, text: `“${c.label}” can't be used yet: something has to be filled in or chosen first. Nothing was done.` };
      if (kind === 'type' && !/^(box|time|date)$/.test(c.kind) && !(c.kind === 'slider' && V179())) return { ok: false, text: `${id} is not a box to type into.` };
      if (kind === 'type' && c.kind === 'time' && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(String(s.text || '').trim())) return { ok: false, text: `“${c.label}” takes a 24-hour time like 13:00, so nothing was done.` };
      if (kind === 'choose' && c.kind !== 'list') return { ok: false, text: `${id} is not a list to choose in.` };
      list.push({ id, kind, c, text: s.text, value: s.value });
    }
    if (V179()) return steps9(r, i, list);
    const change = list.some(st => st.c.cls === 'change');
    if (change) {
      const tgt = list.find(st => st.c.cls === 'change');
      try { tgt.c.el.scrollIntoView({ block: 'center', behavior: quiet() ? 'auto' : 'smooth' }); } catch (e) { /* older WebView */ }
      hl(tgt.c.el);
      const a = await confirm(r, i.ask || `Shall I ${said(tgt)}?`, `${screenTitle()} · ${list.map(said).join(', then ')}`), no = asked(a); if (no) return no;
      status(r, 'Doing it…');
    } else status(r, list.length === 1 ? (list[0].kind === 'tap' ? `Tapping “${list[0].c.label}”…` : 'Typing…') : 'Working the screen…');
    const done = [], n0 = toastN;
    for (const st of list) {
      if (run !== r || r.stopped) return { ok: false, stop: true, text: 'Stopped.' };
      const res = await stepDo(st, !change);
      if (res === 'gone') return { ok: false, text: `After ${done.length ? done.join(', ') : 'nothing'}, ${st.id} wasn't on the screen any more, so the rest wasn't done.` };
      if (res === 'nooption') return { ok: false, text: `“${clip(st.value, 30)}” isn't one of the choices in “${st.c.label}”.` };
      if (res === 'undone') return { ok: false, text: `${said(st)} changed something without the person's yes, so GymDay undid it at once. Do it again with ask.` };
      done.push(said(st));
      await settle();
    }
    const t = toastN > n0 ? toastM : '';
    return { ok: true, text: `Done: ${done.join(', then ')}.${t ? ' GymDay showed: "' + clip(t, 80) + '".' : ''}` };
  }
  // 1.79: done at once; asked first only when one of them can't be undone or others would see it. What came of it is read off the log itself
  const doneAs = (i, list) => { const t = clean(i.did) || clean(i.ask).replace(/^(shall|should|can|may|do you want me to|want me to) (i )?/i, '').replace(/\?+$/, ''); if (t) return clip(t.charAt(0).toUpperCase() + t.slice(1), 120).replace(/[.!]+$/, ''); const st = list.filter(x => x.c.cls !== 'nav').pop() || list[list.length - 1], l = st.c.label; return clip(st.c.kind === 'switch' ? `${l}: ${st.c.el.checked ? 'on' : 'off'}` : st.kind === 'type' ? `${l}: ${st.text}` : st.kind === 'choose' ? `${l}: ${st.value}` : `Tapped “${l}”`, 120); };
  const note = (r, t, fixed) => { t = clean(t); if (!t || r.did.some(x => fold(x.t) === fold(t))) return; r.did.push({ t, fixed: !!fixed }); };
  async function steps9(r, i, list) {
    const risk = list.find(st => st.c.cls === 'ask'), any = risk || list.find(st => st.c.cls === 'change'), why = risk ? (GONE.has(risk.c.el.dataset.act) ? 'gone' : HEALTH.test(risk.c.el.dataset.act || '') || HEALTH.test(risk.c.el.dataset.bind || '') ? 'health' : 'seen') : ALLASK() ? 'all' : '', detail = `${screenTitle()} · ${list.map(said).join(', then ')}`;
    r.yes = false;
    if (any && why) {
      const tgt = risk || any; try { tgt.c.el.scrollIntoView({ block: 'center', behavior: quiet() ? 'auto' : 'smooth' }); } catch (e) { /* older WebView */ } hl(tgt.c.el);
      const no = asked(await confirm(r, i.ask || `Shall I ${said(tgt)}?`, detail, why)); if (no) return no; r.yes = true;
    }
    status(r, clean(i.now) || (list.length === 1 ? (list[0].kind === 'tap' ? `Tapping “${list[0].c.label}”…` : 'Typing…') : 'Working the screen…'));
    const done = [], n0 = toastN, u = U(), a = u ? u.shot() : null, state = list.map(st => stateOf(st.c.el, st.c.kind)); let bad = '';
    for (const st of list) {
      if (run !== r || r.stopped) { bad = 'stop'; break; }
      r.held = ''; let res = await stepDo(st, false); await settle();
      if (r.held && !r.yes) {          // a control GymDay didn't know would have told other people: held back, and asked now
        const no = asked(await confirm(r, i.ask || `Shall I ${said(st)}?`, detail, 'seen')); if (no) { r.held = ''; if (sheetOpen()) A.closeSheet(); return no; }
        r.yes = true; status(r, 'Doing it…'); const c = st.c.el.isConnected ? st.c : find(st.id); if (!c) return { ok: false, text: `The person said yes, but “${st.c.label}” isn't on the screen any more: look at SCREEN NOW.` }; st.c = c; r.held = ''; res = await stepDo(st, false); await settle();
      }
      if (res === 'gone') { bad = `After ${done.length ? done.join(', ') : 'nothing'}, ${st.id} wasn't on the screen any more, so the rest wasn't done.`; break; }
      if (res === 'wait') { bad = `${done.length ? 'Done: ' + done.join(', then ') + '. But ' : ''}“${st.c.label}” can't be used yet: something has to be filled in or chosen first.`; break; }
      if (res === 'nooption') { bad = st.c.kind === 'slider' ? `“${st.c.label}” takes a number.` : `“${clip(st.value, 30)}” isn't one of the choices in “${st.c.label}”.`; break; }
      done.push(said(st));
    }
    const slow = bad ? '' : await waitDone(r); if (run !== r) return { ok: false, stop: true, text: 'Stopped.' };
    const d = u ? u.diff(a, u.shot()) : new Map(), moved = list.some((st, k) => st.c.cls === 'change' && done.length > k && st.c.el.isConnected && stateOf(st.c.el, st.c.kind) !== state[k] && st.kind !== 'type'); keepLog(r, d);
    const n = u ? u.real(d) : 0; if (n || (r.yes && done.length) || ((moved || d.size) && clean(i.did))) note(r, doneAs(i, list), r.yes && !n); const t = toastN > n0 ? toastM : '', said2 = `${t ? ` GymDay showed: "${clip(t, 80)}".` : ''} ${n ? 'Changed in the log: ' + u.words(d) + '.' : d.has('k/active') ? 'Only the clock of the workout, or which exercise is open, changed.' : 'Nothing in the log changed.'}${slow}`; r.yes = false;
    if (bad === 'stop') return { ok: false, stop: true, text: 'Stopped.' }; if (bad) return { ok: false, text: bad + said2 };
    return { ok: true, text: `Done: ${done.join(', then ')}.${said2}` };
  }
  const keepLog = (r, d) => { if (!d || !d.size || !U()) return; if (!r.log) { r.log = new Map(); U().hold(true); } U().add(r.log, d); };
  // a direct tool: what it changed is noted the same way. f does it and answers { ok, text, did }
  async function direct(r, f) {
    const u = V179() ? U() : null, a = u ? u.shot() : null, n0 = r.did ? r.did.length : 0, x = await f(); if (!u) return x;
    const d = u.diff(a, u.shot()); keepLog(r, d); if (x.did) [].concat(x.did).forEach(t => note(r, t, x.fixed)); else if (x.did == null && x.ok && u.real(d) && r.did.length === n0) note(r, x.text.replace(/[.]\s.*$/, '').replace(/\.$/, ''));
    if (x.ok && x.did && !x.fixed) x.text += d.size ? ' It is in the log.' : ' But nothing in the log changed.'; return x;          // (said in full by the tool itself: this only checks that it really happened)
  }
  async function askPerson(r, i) {
    const a = await choose(r, i.question || 'What would you like?', Array.isArray(i.choices) ? i.choices : [], i.best);
    if (a === 'stop') return { ok: false, stop: true, text: 'The person stopped it.' };
    return { ok: true, text: `The person answered: "${clip(a && a.said || '', 200)}".` };
  }
  function dayOf(iso) {
    if (!iso) return null; const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso)); if (!m) return 'bad';
    const t = new Date(+m[1], +m[2] - 1, +m[3]).getTime(); if (!isFinite(t)) return 'bad';
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    if (t > d0.getTime()) return 'future'; if (t === d0.getTime()) return null;
    return t;
  }
  const dayText = t => (t == null ? 'today' : new Date(t).toDateString() === new Date(Date.now() - 864e5).toDateString() ? 'yesterday' : A.fmtDate ? A.fmtDate(t) : new Date(t).toDateString());
  async function setWeight(r, i) {
    const u = A.unit(); let v = Number(i.value);
    if (!(v > 0)) return { ok: false, text: 'That is not a weight.' };
    if (i.unit && (i.unit === 'kg' || i.unit === 'lb') && i.unit !== u) v = i.unit === 'kg' ? v * 2.20462 : v / 2.20462;
    v = Math.round(v * 10) / 10;
    if (v > (u === 'lb' ? 1100 : 500) || v < (u === 'lb' ? 22 : 10)) return { ok: false, text: `${v} ${u} doesn't look like a body weight, so nothing was done.` };
    const d = dayOf(i.date); if (d === 'bad' || d === 'future') return { ok: false, text: d === 'future' ? 'That day is still to come: a weight is for today or a day before.' : 'The date should look like 2026-12-21.' };
    A.closeSheet(); if (A.top().name !== 'body') A.go('body');
    const when = dayText(d);
    const no = await gate(r, '', i.ask || `Shall I add ${v} ${u} as your weight for ${when}?`, `Body weight · ${v} ${u} · ${when}`); if (no) return no;
    let t = Date.now(); if (d != null) { const x = new Date(d); x.setHours(8, 0, 0, 0); t = x.getTime(); }
    if (!window.Insights || !window.Insights.addWeight) return { ok: false, text: 'Body weight isn’t available here.' };
    const I = window.Insights, b0 = I.targetsNow ? I.targetsNow() : null;
    I.addWeight(v, t); A.rerender();
    const note = I.weighNote ? I.weighNote(b0) : 'Added'; toast(note);
    const tg = /today’s target|Your target:/.test(note) && I.targetsNow ? I.targetsNow() : null;          // 1.65.1: what the new weight changed
    return { ok: true, did: `Weight for ${when}: ${v} ${u}`, text: `Added ${v} ${u} as the weight for ${when}.${tg ? ` Today's targets are now ${Math.round(tg.kcal)} kcal and ${Math.round(tg.p)} g protein.` : ''}` };
  }
  async function logFood(r, i) {
    const text = clean(i.text).slice(0, V179() ? 2000 : 300); if (text.length < 2) return { ok: false, text: 'Nothing to read.' };
    const C = window.Calories, F = window.Food, meal = MEALS[String(i.meal || '').toLowerCase()] || (F && F.mealFor ? F.mealFor() : 'l');
    const d = dayOf(i.date); if (d === 'bad' || d === 'future') return { ok: false, text: d === 'future' ? 'That day is still to come: food is logged for today or a day before.' + (V179() ? ' Tomorrow can only be planned from GymDay’s own list of meals: open_screen food, then “Plan tomorrow’s meals” (each meal can be swapped for another, not typed). If that is not what they want, say so.' : '') : 'The date should look like 2026-12-21.' };
    A.closeSheet(); A.setRoot('calories');
    if (C) { if (d == null) { if (C.toToday) C.toToday(); } else if (C.setDay) C.setDay(d); A.rerender(); }
    const where = `${MEAL_NAME[meal] || 'a meal'}${d == null ? '' : ' on ' + dayText(d)}`;
    const R = window.Read;
    if (!(R && R.can && R.can())) {
      if (window.Meals && window.Meals.typed) { window.Meals.typed(text, meal); await settle(900); return { ok: true, text: `AI reads are off or can't be used just now, so GymDay matched it to the food list in a sheet, for ${where}. Nothing is saved yet: its add button saves it (steps with ask).` }; }
      return { ok: false, text: 'GymDay can’t read food here just now.' };
    }
    status(r, 'Reading the food…');
    R.text(text, { meal });
    const mine = R.draft(), t0 = Date.now();
    while (Date.now() - t0 < 120000) {
      await wait(300);
      if (run !== r || r.stopped) return { ok: false, stop: true, text: 'Stopped.' };
      const cur = R.draft(); if (cur !== mine || !cur || !cur.busy) break;
      if (document.getElementById('aiAsk')) { if (r.state !== 'wait') { r.state = 'wait'; r.status = 'GymDay is asking whether AI may read your food: answer it on the screen.'; paint(); } }
      else if (r.state === 'wait') status(r, 'Reading the food…');
    }
    const cur = R.draft();
    if (!cur || cur !== mine) return { ok: false, text: 'The food read was closed before it finished. Nothing was saved.' };
    if (cur.busy) return { ok: false, text: 'The food read took too long. Nothing was saved.' };
    if (cur.err) return { ok: false, text: 'The food read didn’t work: ' + clip(cur.err, 160) };
    if (!cur.items.length) return { ok: false, text: 'Nothing in that was read as food.' };
    let tot = 0;
    const lines = cur.items.map(it => { const k = Math.round((R.vals(it) || {}).kcal || 0); tot += k; return `${it.name}, ${R.amount(it)}, ${k} kcal`; });
    const lab = o => clean(o && typeof o === 'object' ? o.label : o), qs = (cur.questions || []).map(q => `"${q.q}" (${(q.options || []).map(lab).filter(Boolean).join(' / ')})`);
    if (V179() && !ALLASK()) { const took = (cur.questions || []).map(q => ({ q: clean(q.q), a: lab((q.options || [])[0]) })).filter(q => q.a);
      return { ok: true, clear: true, took: took.map(q => q.a), text: `Read, not saved yet (the check sheet is open): ${lines.join('; ')}. Total ${tot} kcal, for ${where}.${took.length ? ' Not sure about: ' + took.map((q, k) => `${qs[k]}, so it is counted as the likeliest, "${q.a}"`).join('; ') + '.' : ''}` }; }
    return { ok: true, clear: !qs.length, text: `Read, not saved yet (the check sheet is open): ${lines.join('; ')}. Total ${tot} kcal, for ${where}.${qs.length ? ' The read also asks: ' + qs.join('; ') + '. Answering is up to the person.' : ''}` };
  }
  async function saveFood(r, i, took) {
    const R = window.Read, cur = R && R.draft();
    if (!cur || cur.busy || !cur.items.length || !document.getElementById('rdRows')) return { ok: false, text: 'No food read is waiting to be saved: use log_food first.' };
    let tot = 0; cur.items.forEach(it => { tot += Math.round((R.vals(it) || {}).kcal || 0); });
    const where = MEAL_NAME[cur.meal] || 'the meal';
    const names = `${cur.items.map(it => it.name).slice(0, 4).join(', ')}${cur.items.length > 4 ? '…' : ''}`, no = await gate(r, '', i.ask || `Shall I add this to ${where}, ${tot} kcal?`, `${names} · ${tot} kcal · ${where}`); if (no) return no;
    const n0 = toastN; ACT.rdSave(); await settle();
    if (R.draft() === cur) { const t = toastN > n0 ? toastM : ''; return { ok: false, text: 'It wasn’t saved' + (t ? ': GymDay says "' + clip(t, 80) + '".' : '.') }; }
    return { ok: true, did: `Added to ${where}: ${names}, ${tot} kcal${took && took.length ? ` (counted as: ${took.map(t => t.charAt(0).toLowerCase() + t.slice(1)).join(', ')})` : ''}`, text: `Saved to ${where}: ${cur.items.length} ${cur.items.length === 1 ? 'food' : 'foods'}, ${tot} kcal.` };
  }
  async function startWorkout(r, i) {
    if (D.active) return { ok: false, text: `A workout is already going on: ${D.active.dayName}, started ${Math.max(1, Math.round((Date.now() - D.active.start) / 60000))} min ago. Ask the person what to do with it first.` };
    let d = null;
    // 1.79: exercises they named, or a workout they did before, without a day of their own
    if (V179() && !i.day && (i.exercises || i.like) && window.DoTools) {
      let L = [], bad = [], nm = clip(i.name || '', 40), t = i.like ? dayOf(i.like) : undefined;
      if (i.like) { if (t === 'bad' || t === 'future') return { ok: false, text: 'like is the day of a saved workout, like 2026-12-21.' }; const a = t == null ? new Date().setHours(0, 0, 0, 0) : t, s = (D.sessions || []).find(x => x.start >= a && x.start < a + 864e5); if (!s) return { ok: false, text: `No workout is saved ${dayText(t)}. The latest: ${(D.sessions || []).slice(0, 5).map(x => `${x.dayName} on ${new Date(x.start).toDateString()}`).join('; ') || 'none'}.` }; L = s.items.filter(x => !x.skipped && S.getEx(x.ex)).map(x => ({ ex: x.ex, sets: x.sets.filter(q => q.kind !== 'w').length || 1, reps: '' })); nm = nm || s.dayName || 'My workout'; }
      else { const z = window.DoTools.itemsOf(i.exercises); L = z.out; bad = z.bad; nm = nm || (L.length === 1 ? exName(L[0].ex) : 'My workout'); }
      if (!L.length) return { ok: false, text: `None of those exercises is in GymDay: ${bad.join(', ')}.` }; const no = await gate(r, '', i.ask || `Shall I start ${nm}?`, nm); if (no) return no;
      A.closeSheet(); A.setRoot('days'); A.startNow({ id: '', name: nm, items: [] }, L.map(x => { const q = x.said || {}, p = { ex: x.ex, sets: q.sets ? x.sets : '', reps: q.reps ? x.reps : '' }; if (x.min) p.min = x.min; if (q.sets || q.reps) p.planAt = Date.now(); return p; }), true); await settle();
      return D.active ? { ok: true, did: `Started ${nm}${L.length > 1 || !i.exercises ? ': ' + L.map(x => exName(x.ex)).join(', ') : ''}`, text: `Started ${nm} with ${L.map(x => exName(x.ex)).join(', ')}.${bad.length ? ` Not in GymDay: ${bad.join(', ')}.` : ''}` } : { ok: false, text: 'It didn’t start: see SCREEN NOW.' };
    }
    if (i.day) { d = best(D.days || [], i.day, x => x.name); if (!d) return { ok: false, text: `No day called "${clip(i.day, 40)}". The days are: ${(D.days || []).map(x => x.name).join(', ') || 'none yet'}.` }; }
    A.closeSheet();
    if (d) { if (!(d.items || []).length) return { ok: false, text: `${d.name} has no exercises yet.` }; A.setRoot('days'); ACT.startDay({ dataset: { id: String(d.id) } }); }
    else ACT.quickGo({ dataset: { to: 'workout' } });
    await settle();
    const ch = A.chooseState ? A.chooseState() : null, day = ch && S.getDay(ch.dayId);
    if (!day || A.top().name !== 'choose') return { ok: false, text: 'GymDay couldn’t open a day to start: see SCREEN NOW.' };
    const n = ch.ids.size;
    const no = await gate(r, '', i.ask || `Shall I start ${day.name}?`, `${day.name} · ${n} ${n === 1 ? 'exercise' : 'exercises'} ticked`); if (no) return no;
    if (!n) return { ok: false, text: 'No exercise is ticked on that day, so it can’t start. See SCREEN NOW.' };
    ACT.chooseStart(); await settle();
    if (D.active) return { ok: true, did: `Started ${day.name}`, text: `Started ${day.name}.` };
    return { ok: false, text: V179() ? 'GymDay asks something first: see the sheet in SCREEN NOW and answer it with steps, or with ask_person when only they can know.' : 'GymDay asks something first: see the sheet in SCREEN NOW. Ask the person (steps with ask).' };
  }
  async function logSet(r, i) {
    const a0 = D.active; if (!a0) return { ok: false, text: 'No workout is going on.' };
    let it = null;
    if (i.exercise) { it = best(a0.items, i.exercise, x => exName(x.ex)); if (!it) return { ok: false, text: `${clip(i.exercise, 40)} isn't in this workout. Its exercises: ${a0.items.map(x => exName(x.ex)).join(', ')}.` }; }
    else { const q = A.quickState ? A.quickState() : null; it = (q && q.target) || a0.items.find(x => !x.skipped && x.sets.some(s => !s.done)); }
    if (!it) return { ok: false, text: 'Every set in this workout is ticked.' };
    const ex = S.getEx(it.ex); if (!ex) return { ok: false, text: 'That exercise isn’t in GymDay any more.' };
    const si = a0.items.indexOf(it); let ri = it.sets.findIndex(x => !x.done);
    if (ri < 0) return { ok: false, text: `All sets of ${ex.name} are ticked.` };
    const w = i.weight != null && isFinite(+i.weight) ? +i.weight : null, reps = i.reps != null && isFinite(+i.reps) ? Math.round(+i.reps) : null, mins = i.minutes != null && isFinite(+i.minutes) ? +i.minutes : null;
    if (w != null && it.sets[ri].kind === 'w') { const wk = it.sets.findIndex(x => !x.done && x.kind !== 'w'), ww = wk >= 0 ? parseFloat(it.sets[wk].w) || 0 : 0; if (wk >= 0 && ww > 0 && w >= ww * 0.95) ri = wk; }          // a working weight while warm-ups are left (as voice logging)
    const s = it.sets[ri], u = A.unit(), time = ex.track === 'time';
    const nw = time ? (mins != null ? mins : s.w) : (w != null ? w : s.w), nr = time ? s.r : (reps != null ? reps : s.r);
    const which = s.kind === 'w' ? 'warm-up' : 'set ' + it.sets.filter((x, k) => k <= ri && x.kind !== 'w').length;
    const hold = time && !!(A.isHold && A.isHold(ex)), what = hold && nw ? A.holdText(nw) : time ? `${nw || '?'} min` : `${nw !== '' && nw != null ? nw + ' ' + u : 'bodyweight'}${nr !== '' && nr != null ? ' × ' + nr : ''}`;
    A.closeSheet(); if (A.top().name !== 'session') { A.setRoot('days'); A.go('session'); }
    const no = await gate(r, '', i.ask || `Shall I log ${what} for ${ex.name}, ${which}?`, `${ex.name} · ${which} · ${what}`); if (no) return no;
    const a = D.active; if (!a || a.items[si] !== it) return { ok: false, text: 'The workout changed meanwhile, so nothing was logged.' };
    if (!it.run && ACT.sxStart) ACT.sxStart({ dataset: { i: String(si) } });
    if (time) { if (mins != null) s.w = String(hold ? Math.round(mins * 10000) / 10000 : mins); } else { if (w != null) s.w = String(w); if (reps != null) s.r = String(reps); }
    ACT.setDone({ dataset: { si: String(si), ri: String(ri) } }); await settle(200);
    return s.done ? { ok: true, did: `${ex.name}, ${which}: ${what}`, text: `Logged ${what} for ${ex.name}, ${which}, and ticked it.` } : { ok: false, text: 'The set wasn’t ticked: see SCREEN NOW.' };
  }
  async function finishWorkout(r, i) {
    const a = D.active; if (!a) return { ok: false, text: 'No workout is going on.' };
    A.closeSheet(); if (A.top().name !== 'session') { A.setRoot('days'); A.go('session'); }
    const n = a.items.reduce((t, it) => t + (it.skipped ? 0 : it.sets.filter(s => s.done).length), 0);
    if (!n) return { ok: false, text: 'Nothing is ticked in this workout yet, so there is nothing to save. (GymDay would offer to discard it: ask the person.)' };
    const no = await gate(r, '', i.ask || `Shall I finish and save ${a.dayName}?`, `${a.dayName} · ${n} ${n === 1 ? 'set' : 'sets'} done`); if (no) return no;
    if (D.active !== a) return { ok: false, text: 'The workout changed meanwhile, so nothing was done.' };
    ACT.saveSession(); await settle();
    return D.active ? { ok: false, text: 'It wasn’t saved: see SCREEN NOW.' } : { ok: true, did: `Finished and saved ${a.dayName}, ${n} ${n === 1 ? 'set' : 'sets'}`, text: `Saved ${a.dayName}: ${n} ${n === 1 ? 'set' : 'sets'}.` };
  }
  function act(r, c) {
    const i = c.input && typeof c.input === 'object' ? c.input : {};
    switch (c.name) {
      case 'open_screen': status(r, 'Opening ' + clip(String(i.screen || 'a screen').replace(/_/g, ' '), 30) + '…'); return Promise.resolve(openScreen(i)).then(async x => { if (V179()) { await settle(200); await waitDone(r); if (x.ok && i.tab) x = await openTab(r, x, i.tab); } return x; });
      case 'back': return Promise.resolve(goBack());
      case 'steps': return doSteps(r, i);
      case 'ask_person': return askPerson(r, i);
      case 'set_body_weight': return direct(r, () => setWeight(r, i));
      case 'log_food': return direct(r, async () => { const x = await logFood(r, i); if (!x.ok || !V179() || !(i.save === true || i.save === 1) || !x.clear) return x; const y = await saveFood(r, {}, x.took); return y.ok ? Object.assign(y, { text: y.text + ' It was read as: ' + x.text.replace(/^Read, not saved yet \(the check sheet is open\): /, '') }) : { ok: false, text: x.text + ' ' + y.text }; });
      case 'save_food': return direct(r, () => saveFood(r, i));
      case 'start_workout': return direct(r, () => startWorkout(r, i));
      case 'log_set': return direct(r, () => logSet(r, i));
      case 'finish_workout': return direct(r, () => finishWorkout(r, i));
      case 'undo': return Promise.resolve(undoLast(r));
    }
    const T = V179() && window.DoTools; if (T && T.has(c.name)) { status(r, T.now(c.name, i)); return direct(r, () => T.run(c.name, i, kit(r))); }
    return Promise.resolve({ ok: false, text: `GymDay has no tool called ${c.name}.` });
  }

  // ================================================================ a command, start to end
  function ctxFor(q) {
    let s = ''; try { s = window.Ask && window.Ask.summary ? window.Ask.summary(Date.now(), q) : ''; } catch (e) { s = ''; }
    const n = new Date(), hh = n.getHours(), mm = String(n.getMinutes()).padStart(2, '0');
    const more = [`Now: ${n.toDateString()}, ${A.is24 && A.is24() ? hh + ':' + mm : ((hh % 12) || 12) + ':' + mm + (hh < 12 ? ' am' : ' pm')}.`, `Units: ${A.unit()}.`,
      D.active ? `A workout is going on: ${D.active.dayName}, started ${Math.max(1, Math.round((Date.now() - D.active.start) / 60000))} min ago.` : 'No workout is going on.',
      `Their days: ${(D.days || []).map(d => d.name).slice(0, 14).join(', ') || 'none yet'}.`];
    // 1.79: what they said just before and what came of it, so "make it 75" or "the same for yesterday" is understood (kept only while GymDay is open)
    const before = V179() ? hist.filter(x => x.r && Date.now() - x.r.t0 < 18e5).slice(-3).map(x => `- ${Math.max(1, Math.round((Date.now() - x.r.t0) / 6e4))} min ago: "${clip(x.q, 160)}" → ${clip((x.did && x.did.length ? x.did.map(d => d.t).join('; ') + '. ' : '') + x.a, 260)}`) : [], tail = (before.length ? ['JUST BEFORE (their last commands and what was done):'].concat(before) : []).concat(more).join('\n');
    if (V179()) return String(s || '').slice(0, 6990 - tail.length) + '\n' + tail;
    return (String(s || '') + '\n' + more.join('\n')).slice(0, 7000);
  }
  const errOf = e => {
    if (!online() || (e && e.offline)) return { t: 'No internet.', m: 'Reconnect and try again.', retry: true };
    let j = {}; try { j = JSON.parse((e && e.raw) || '{}') || {}; } catch (x) { j = {}; }
    const st0 = e && e.status;
    if (st0 === 429 || j.reason === 'limit') return { t: 'That’s all for today.', m: clip(j.message || (e && e.message) || 'All 30 questions are used today.', 160) };
    if (st0 === 401 || j.reason === 'signed_out') return { t: 'Sign in again.', m: 'Your sign-in ran out: Settings, then Account.', go: true };
    return { t: 'That didn’t work just now.', m: clip((e && e.message) || 'Try again in a moment.', 160), retry: true };
  };
  function start(q, o) {
    q = clean(q).slice(0, V179() ? 4000 : 300); if (q.length < 2 || !ON()) return;
    if (run) stopRun('new');
    run = { q, steps: [], state: 'think', status: 'Working out what to do…', talk: talkOn() && talkCan(), voice: !!(o && o.voice), t0: Date.now(), n: 0, did: [], log: null, held: '', yes: false };
    clearTimeout(goT);
    A.closeSheet(); paint();
    loop(run);
  }
  async function loop(r) {
    while (run === r && !r.stopped) {
      if (r.steps.length >= (r.v2 ? MAX2 : MAX)) { finish(r, 'That took more steps than I can take in one go, so I stopped here. Check the screen, then tell me what’s left.'); return; }
      status(r, r.steps.length ? 'Working out the next step…' : 'Working out what to do…');
      const screen = look().text;
      let res;
      try { res = await call({ q: r.q, ctx: r.ctx || (r.ctx = ctxFor(r.q)), screen, steps: r.steps, voice: r.voice ? 1 : undefined, v: V179() && !ALLASK() ? 2 : undefined }); if (res && res.v === 2) r.v2 = true; }
      catch (e) { if (run !== r || r.stopped) return; r.state = 'error'; r.err = errOf(e); paint(); return; }
      if (run !== r || r.stopped) return;
      r.n++;
      if (r.steps.length === 0) {          // one of Ask's questions (as Ask counts it)
        if (res && res.left != null) M.askLeft = { d: today(), n: Math.max(0, +res.left || 0) };
        if (res && res.free === true && M.askLeft) M.askLeft.free = 1;
        S.saveMeta();
      }
      const out = (res && res.do) || {}, calls = (Array.isArray(out.calls) ? out.calls : []).filter(c => c && c.id && c.name).slice(0, r.v2 ? 8 : 4);
      if (!calls.length) { finish(r, clean(out.say) || 'Done.'); return; }
      const step = { say: clean(out.say).slice(0, 600), calls: calls.map(c => ({ id: String(c.id), name: String(c.name), input: c.input && typeof c.input === 'object' ? c.input : {} })), results: [] };
      let no = false, okAll = true, stop = false;
      for (const c of step.calls) {
        if (no || stop) { step.results.push({ id: c.id, text: 'Not done: the step before it was not done.' }); okAll = false; continue; }
        let x; try { x = await act(r, c); } catch (e) { x = { ok: false, text: 'That went wrong on the phone: ' + clip(e && e.message, 120) }; }
        if (run !== r) return;
        step.results.push({ id: c.id, text: V179() ? String(x.text || '').trim().slice(0, 2500) : clip(x.text, 1400) });
        if (!x.ok) okAll = false;
        if (x.stop || r.stopped) stop = true;
        if (x.no) no = true;
      }
      r.steps.push(step);
      if (stop || r.stopped) { if (run === r) finish(r, stopText(r)); return; }
      if (no && !step.results.some(x => /they said: "/.test(x.text))) { finish(r, r.did.length ? 'OK, I left that as it was. This much is done:' : 'OK, I left it as it was.'); return; }
      const last = step.calls[step.calls.length - 1], then = last.input && typeof last.input.then === 'string' ? clean(last.input.then) : '';
      if (okAll && then) { finish(r, then.slice(0, 300)); return; }
    }
  }
  const stopText = r => (!V179() ? 'Stopped. Nothing more was changed.' : r.did.length ? 'Stopped. This much is done:' : 'Stopped. Nothing was changed.');
  // 1.79: what the last command changed, so it can be taken back from the panel, from the Do it for me page, or by saying "undo that"
  let last = null, goT = 0; const canUndo = x => !!(x && x.log && x.log.size && U() && x.did.some(d => !d.fixed));          // (only when something was done for them: opening a page can change a little by itself)
  const letGo = () => { last = null; if (U() && !(run && run.log)) U().hold(false); };
  function finish(r, text) {
    if (run !== r) return;
    r.state = 'done'; r.final = clip(text, 400); r.pending = null; stopListen(r);
    if (V179() && !ALLASK() && !M.do9 && r.did.length) { r.news = true; M.do9 = 1; S.saveMeta(); }          // 1.79: said once, to someone who allowed it when it still asked before every change
    if (canUndo(r)) { last = r; clearTimeout(r.gone); r.gone = setTimeout(() => { if (last === r) letGo(); if (run === r) paint(); }, 600000); }          // (its pictures are kept for 10 minutes)
    paint();
    hist.push({ q: r.q, a: r.final, did: r.did.slice(), r }); if (hist.length > 12) hist.shift();
    if (r.talk) speak(r.final).then(() => goAway(r)); else goAway(r);
  }
  // the panel goes away by itself once there was time to read it; a touch on it keeps it
  function goAway(r) { if (!V179() || run !== r || r.state !== 'done' || r.keep) return; clearTimeout(goT); goT = setTimeout(() => { if (run === r && r.state === 'done' && !r.keep) ACT.agClose(); }, window.__agGo || Math.min(30000, 5000 + (r.news ? 6000 : 0) + r.final.length * 55 + (r.did.length > 1 ? r.did.reduce((n, x) => n + 600 + x.t.length * 45, 0) : 0))); }
  document.addEventListener('pointerdown', e => { const r = run; if (r && r.state === 'done' && e.target && e.target.closest && e.target.closest('#agBar')) { r.keep = true; clearTimeout(goT); } }, true);
  function takeBack(r) {
    if (!canUndo(r)) return null; const z = U().put(r.log), fixed = r.did.filter(x => x.fixed); r.log = null; r.did = fixed; if (last === r) letGo();
    return z.left ? `Undone. ${z.left === 1 ? 'One thing' : z.left + ' things'} changed since then, so ${z.left === 1 ? 'that stayed' : 'those stayed'} as ${z.left === 1 ? 'it is' : 'they are'}.` : fixed.length ? 'Undone, except what can’t be taken back:' : 'Undone. Everything is as it was.';
  }
  function undoLast(r) { const x = last && last !== r ? last : null; if (!x) return { ok: false, text: 'There is nothing to undo: nothing done for them in the last 10 minutes changed the log.' }; const what = x.did.map(d => d.t).join('; '), t = takeBack(x); return { ok: true, text: `${t} It was: ${what}.` }; }
  ACT.agUndo = el => { const i = el && el.dataset && el.dataset.h != null ? hist[+el.dataset.h] : null, r = i ? i.r : run, t = r && takeBack(r); if (!t) { toast('There is nothing to undo any more'); return; } if (i) { i.a = t; i.did = r.did.slice(); if (window.Ask && window.Ask.paint) window.Ask.paint(); toast(t); return; } r.final = t; r.keep = false; paint(); if (r.talk) { hush(); speak(t); } const h = hist.find(x => x.r === r); if (h) { h.a = t; h.did = r.did.slice(); } goAway(r); };
  /** cloud.js asks this before a call that other people would see: true = not now, Do it for me asks the person first. */
  function hold(fn) { const r = run; if (!V179() || !r || r.yes || r.state === 'done' || r.state === 'error' || r.state === 'ask' || r.state === 'choose' || !OUT.has(fn) || !r.busy) return false; r.held = fn; return true; }
  // what the direct tools of dotools179.js use
  const kit = r => ({ best, exName, dayOf, dayText, clip, clean, fold, settle, wait, find, look, status: s => status(r, s), gate: (why, q, d) => gate(r, why, q, d), screen: openScreen, stopped: () => run !== r || r.stopped, step: async (el, v) => { const kind = kindOf(el), c = { el, label: labelOf(el), kind, cls: classOf(el, kind) }; return c.cls === 'off' ? 'off' : stepDo({ id: '', kind: v == null ? 'tap' : kind === 'list' ? 'choose' : 'type', c, text: v, value: v }, false); }, cls: el => classOf(el, kindOf(el)), kind: kindOf, label: labelOf, state: el => stateOf(el, kindOf(el)), undo: () => undoLast(r), said: () => toastM });
  function stopRun(why) {
    const r = run; if (!r) return;
    r.stopped = true; const p = r.pending; r.pending = null; stopListen(r); hush();
    if (p) p('stop');
    if (why === 'new') { run = null; paint(); }
  }

  // ================================================================ the bar's buttons
  ACT.agYes = () => answer('yes');
  ACT.agNo = () => answer('no');
  ACT.agPick = el => { const r = run; if (!r || r.state !== 'choose') return; const c = r.ask.choices[+el.dataset.i]; if (c != null) answer({ said: c }); };
  ACT.agSend = () => { const r = run, i = document.getElementById('agIn'); if (!r || r.state !== 'choose' || !i) return; const v = clean(i.value); if (v.length < 1) { i.focus(); return; } answer({ said: v.slice(0, 200) }); };
  ACT.agListen = () => { const r = run; if (r && r.pending) { hush(); listen(r); } };
  ACT.agTalk = () => {
    const r = run; D.settings.doTalk = !talkOn(); S.save();
    if (r) { r.talk = talkOn() && talkCan(); if (!r.talk) { hush(); stopListen(r); } paint(); }
    toast(talkOn() ? 'Do it for me speaks and listens' : 'Do it for me stays quiet');
  };
  ACT.agStop = () => { const r = run; if (!r) return; if (r.state === 'done' || r.state === 'error') { ACT.agClose(); return; } stopRun(); if (run === r) finish(r, stopText(r)); };
  ACT.agClose = () => { const r = run; if (r && r.state !== 'done' && r.state !== 'error') { stopRun(); } hush(); run = null; paint(); };
  ACT.agMore = () => { ACT.agClose(); if (window.Ask) window.Ask.open(null, 'do'); };
  ACT.agRetry = () => { const r = run; if (!r || r.state !== 'error') return; r.state = 'think'; r.err = null; paint(); loop(r); };
  ACT.agAccount = () => { ACT.agClose(); if (ACT.setGo) ACT.setGo({ dataset: { p: 'account' } }); };
  // GymDay going to the background stops the voice (the command waits for its answer)
  window.appPause = (f => () => { if (run) { hush(); stopListen(run); if (run.pending) paint(); } if (f) f(); })(window.appPause);

  // ================================================================ in Ask: the switch's other side
  const STARTERS = ['Set today’s weight to 72 kg', 'Log 2 idli and sambar for breakfast', 'Start my next workout', 'Turn on the meal reminder'];
  function agreeHtml() {
    return `<div class="ask-agree" id="doAgree"><h3>Before Do it for me</h3><p class="small mt8">To work GymDay for you, it sends what you tell it, the same short summary of your log as Ask, and what is on your screen at each step (its words and buttons) to GymDay's server, which asks <b>Claude, an AI made by Anthropic</b>.</p>
      <ul class="small mt8 ai-ask-l"><li>On a club's screen, what is sent can include your club mates' names and posts. A password, e-mail or code box is never read.</li>${ALLASK() ? '<li>It asks you before every change, and never deletes your account or your data, touches passwords, or signs you out.</li>' : '<li>It makes the changes you ask for at once, lists them, and one tap undoes them all. It asks you first when something can’t be undone or other people would see it.</li><li>It never deletes your account or all your data, touches passwords, signs you out, or changes what the AI may see.</li>'}${V179() && window.AskLook && D.settings.askLook == null ? '<li>Some commands also send a lookup in your log: totals, dates, names and up to 20 entries, never the whole log.</li>' : ''}<li>It is used only to do what you asked. GymDay's server doesn't keep it.</li></ul>
      <p class="xs dim mt8">You can switch Ask (and this) off in Settings → More features. <span class="accent" role="button" tabindex="0" data-act="privacyOpen">Privacy policy</span></p>
      <div class="row mt16"><button class="btn grow" data-act="doNo">Not now</button><button class="btn primary grow" data-act="doYes"${A.tok}>Allow</button></div></div>`;
  }
  function bodyHtml(pend) {
    if (!signed()) return `<div class="ask-empty"><h3>Sign in to use Do it for me</h3><p class="small muted">It uses the AI service of your GymDay account. Sign in on Settings → Account.</p><button class="btn primary mt12" data-act="setGo" data-p="account">Open Account</button></div>`;
    if (pend && !agreed()) return agreeHtml();
    const h = hist.map((x, i) => `<div class="ask-q"><span>${esc(V179() ? clip(x.q, 280) : x.q)}</span></div><div class="ask-a"><p class="ask-t">${esc(x.a)}</p>${V179() ? didHtml({ did: x.did || [] }) : ''}${V179() && canUndo(x.r) && last === x.r ? `<button type="button" class="btn sm ag-hu" data-act="agUndo" data-h="${i}">${UNDO_I}<span>Undo${(x.did || []).length > 1 ? ' all' : ''}</span></button>` : ''}</div>`).join('');
    if (h) return h;
    const V = window.Voice, say = V && V.can && V.can() ? `<button class="btn primary block do-say" data-act="voiceInto" data-into="askIn">${window.Speech && window.Speech.ICON ? window.Speech.ICON('vx-ico') : ''}<span>Say what to do</span></button>` : '';
    if (!V1651()) return `<div class="ask-empty do-empty"><h3>What should GymDay do?</h3><p class="small muted">Say or type it. It goes to the right screen and asks you before every change.</p>${say}${STARTERS.map(q => `<button class="ask-s" data-act="doQ" data-q="${esc(q)}"><span class="grow">${esc(q)}</span><span class="ask-go" aria-hidden="true">↗</span></button>`).join('')}</div>`;
    // 1.65.1: the page, simpler: the wand, one line, Say what to do, one example
    const ex = STARTERS[1];
    return `<div class="ask-empty do-empty do2"><div class="do-hero"><span class="do-logo">${WAND}</span><h3>What should GymDay do?</h3><p class="small muted">${ALLASK() ? 'Say or type it. It asks you before every change.' : 'Say or type it, as much as you like. It does it at once, and one tap undoes it.'}</p></div>${say}<button class="ask-s do-ex" data-act="doQ" data-q="${esc(ex)}"><span class="do-ex-k">Try</span><span class="grow">“${esc(ex)}”</span><span class="ask-go" aria-hidden="true">↗</span></button></div>`;
  }
  ACT.doQ = el => { const i = document.getElementById('askIn'); if (i) { i.value = el.dataset.q; i.focus(); } };
  ACT.doYes = () => { S.setPerm('doOk', Date.now()); if (V179()) { M.do9 = 1; S.saveMeta(); } if (V179() && window.AskLook && D.settings.askLook == null) S.setPerm('askLook', Date.now()); S.save(true);          // (1.79: the lookups are named above, so Allow covers them)
    if (window.Ask && window.Ask.doPend) window.Ask.doPend(true); };
  ACT.doNo = () => { if (window.Ask && window.Ask.doPend) window.Ask.doPend(false); };
  ACT.agAskAll = () => { D.settings.doAsk = true; S.save(true); if (run) run.news = false; paint(); toast('It asks before every change from now on. Settings → More features'); };
  /** Settings → More features: the old way back. */
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (V179() && ON() && D.settings.doOk ? `<div class="row" style="padding:6px 0" id="doAskRow"><div class="grow">Ask before every change<div class="xs dim">Do it for me: off, it makes a change at once and one tap undoes it. It always asks for what can’t be undone or what others see</div></div><input type="checkbox" data-bind="optDoAsk" ${D.settings.doAsk === true ? 'checked' : ''} style="width:22px;height:22px" aria-label="Do it for me asks before every change"></div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'optDoAsk') return; if (t.checked) D.settings.doAsk = true; else delete D.settings.doAsk; S.save(true); toast(t.checked ? 'It asks before every change' : 'It does what you ask at once'); });
  window.Agent = { hold, last: () => last, canUndo, ON, start, look, find, bodyHtml, agreed, signed, heard, running: () => !!run, state: () => run, stop: () => ACT.agStop(), hist: () => hist.slice(), MAX };
})();
