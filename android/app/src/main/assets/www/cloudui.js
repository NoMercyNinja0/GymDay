/* GymDay – account screens (sign in by emailed code, name, what to share) and clubs. */
(function () {
  const A = window.App, C = window.Cloud, S = window.Store, M = S.meta, D = S.data;
  const { $, $$, esc, VIEWS, ACT } = A;
  const toast = m => window.toast(m);
  C.describe = (sets, ex) => A.setsSummary(sets, ex);

  // Redraw the current screen after something arrived from the account, but never under someone's fingers:
  // wait while a text box has the keyboard or a panel is open.
  let pendingRender = false;
  function soft() {
    const a = document.activeElement, typing = !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if (typing || !$('#sheet').classList.contains('hidden') || document.body.classList.contains('kc-dragging')) { pendingRender = true; return; }      // 1.21: not under a food being dragged either
    pendingRender = false; A.rerender();
  }
  setInterval(() => { if (pendingRender) soft(); }, 1200);

  const initial = n => esc((String(n || '?').trim()[0] || '?').toUpperCase());
  const COLORS = ['#B45309', '#0F7C8C', '#7048C8', '#B3261E', '#2F7D32', '#1D5FBF', '#A21C6B'];
  const colorOf = n => { let h = 7; for (const ch of String(n || '')) h = (h * 31 + ch.charCodeAt(0)) % 9973; return COLORS[h % COLORS.length]; };
  const av = (n, cls) => `<span class="av ${cls || ''}" style="background:${colorOf(n)}">${initial(n)}</span>`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function showErr(msg) {
    // 1.44.1: into the sheet that is open (it went to the page behind it: a failed sign-in looked like nothing happened)
    const sh = $('#sheet'), inSheet = window.__calm !== false && sh && !sh.classList.contains('hidden') ? sh.querySelector('.auth-err') : null;
    const e = inSheet || $('#authErr');
    if (e) { e.textContent = msg; e.classList.remove('hidden'); if (inSheet && e.scrollIntoView) try { e.scrollIntoView({ block: 'nearest' }); } catch (x) { } } else toast(msg);
  }
  function setBusy(id, on, label) {
    const b = $('#' + id); if (!b) return;
    if (on) { b.dataset.label = b.textContent; b.textContent = label; b.disabled = true; }
    else { if (b.dataset.label) b.textContent = b.dataset.label; b.disabled = false; }
  }
  const brand = `<div class="brand">Gym<span>Day</span></div>`;

  // =====================================================================================================
  // Sign in (1.62): one start screen, then the code, then (for a new account) the name   (the same steps as Run maxx)
  // The look is auth162.css; the artwork, the tiles and the sheets were drawn first in design162/proto.html.
  // =====================================================================================================
  const auth = { email: '', from: 'days', first: false, sentAt: 0, busy: false, code: '', state: 'idle', shown: null };
  const ic = (n, s) => (window.SetKit && window.SetKit.ic ? window.SetKit.ic(n, s) : '');
  const buzz = ms => { try { if (S.isAndroid && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const emailOk = v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  const LAST = '<span class="pill-last">Last used</span>';
  /** The last email that signed in and the way it did, kept on this phone only (never synced, never sent). A plain sign-out keeps them. */
  function forgetLast() { delete M.lastEmail; delete M.lastWay; auth.email = ''; S.saveMeta(); }

  // 52 · the artwork: GymDay's own body figure inside a day ring (decoration only; aria-hidden, no taps)
  function heroHtml() {
    const LIT = { upperChest: 3, midChest: 3, lowerChest: 2, frontDelt: 3, sideDelt: 2, bicepsLong: 2, bicepsShort: 2, absUpper: 1, absLower: 1, obliques: 1, rectusFem: 2, vastusLat: 2, vastusMed: 1 };
    const cx = 200, cy = 188; let ticks = '';
    for (let i = 0; i < 72; i++) {
      const a = (i * 5 - 90) * Math.PI / 180, big = i % 6 === 0, r1 = 158, r2 = big ? 167 : 163;
      ticks += `<line class="tick${big ? ' big' : ''}" x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cy + r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy + r2 * Math.sin(a)).toFixed(1)}"/>`;
    }
    const end = (0.72 * 360 - 90) * Math.PI / 180, ex = (cx + 138 * Math.cos(end)).toFixed(1), ey = (cy + 138 * Math.sin(end)).toFixed(1);
    const light = document.documentElement.dataset.theme === 'light';
    const fig = window.BodyFig && window.BodyFig.svg ? window.BodyFig.svg(id => LIT[id] || 0, false, {}) : '';
    return `<div class="a2-hero" aria-hidden="true"><div class="a2-art">
      <svg class="a2-ring" viewBox="0 0 400 370"><defs><linearGradient id="heroGrad" x1="60" y1="60" x2="340" y2="320" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="${light ? K178('#1565E0') : K178('#3D8BFF')}"/><stop offset="1" stop-color="${light ? K178('#0B84BC') : K178('#22E3FF')}"/></linearGradient></defs>
        ${ticks}<circle class="inner" cx="${cx}" cy="${cy}" r="116"/><circle class="track" cx="${cx}" cy="${cy}" r="138"/>
        <circle class="arc glow" cx="${cx}" cy="${cy}" r="138" pathLength="100" transform="rotate(-90 ${cx} ${cy})"/>
        <circle class="arc" cx="${cx}" cy="${cy}" r="138" pathLength="100" transform="rotate(-90 ${cx} ${cy})"/>
        <circle class="dot" cx="${ex}" cy="${ey}" r="4.5"/></svg>
      <div class="a2-fig">${fig}</div>
      <div class="a2-chip c1">${ic('dumbbell', 16)}<span>Push day · <b>52 min</b></span></div>
      <div class="a2-chip c2">${ic('food', 16)}<span><b>1,840</b> kcal</span></div>
      <div class="a2-chip c3">${ic('moon', 16)}<span><b>7 h 40</b> sleep</span></div>
    </div></div>`;
  }

  // 51 + 25 + 54 · sign in: the artwork, the logo, one box, one button, one quiet link, the legal line
  function startHtml() {
    const email = auth.email || M.lastEmail || '', pwLast = M.lastWay === 'password' && !!M.lastEmail;
    const codeLast = !!email && email === M.lastEmail && M.lastWay === 'code';
    return `<div class="auth2">${A.depth() > 1 ? `<button class="back" data-act="back" aria-label="Back">‹</button>` : ''}${heroHtml()}<div class="auth2-body">${brand}<p class="a2-tag">Your workouts, food and recovery.</p>
      <div class="fl"><input class="input" id="authEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="you@example.com" enterkeyhint="send" value="${esc(email)}"><label for="authEmail">Email</label>${codeLast ? '<span class="fl-badge" id="authLast">Last used</span>' : ''}</div>
      <p class="fl-msg" id="authEmailMsg" role="alert" hidden></p>
      <button class="btn primary block lg" id="authBtn" data-act="authSend">Email me a code</button>
      ${pwLast ? `<button class="qlink" data-act="authPwOpen">Sign in with a password ${LAST}</button>` : ''}
      <button class="qlink" data-act="authMore">More options</button>
      <p class="legal">By continuing you agree to the <span role="link" tabindex="0" data-act="termsOpen">Terms of service</span> and <span role="link" tabindex="0" data-act="privacyOpen">Privacy policy</span>.</p>
    </div></div>`;
  }
  function startMount() {
    const i = $('#authEmail'); if (!i) return;
    i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.authSend(); } });
    i.addEventListener('input', () => {          // no error while typing; the "Last used" pill goes as soon as the words differ
      auth.email = i.value;
      const b = $('#authLast'); if (b && i.value.trim().toLowerCase() !== M.lastEmail) b.remove();
    });
    i.addEventListener('blur', () => {           // leaving the box with something typed that is not an email: say so, without taking the cursor back
      setTimeout(() => {                         // a moment later: a tap on the button is not lost to a message that moves it, and the button says it itself
        const v = i.value.trim().toLowerCase();
        if (v && !emailOk(v) && document.body.contains(i) && document.activeElement !== i && i.getAttribute('aria-invalid') !== 'true') A.fieldErr(i, "That doesn't look like an email address.", { focus: false });
      }, 250);
    });
  }
  VIEWS.signin = { noNav: true, html: startHtml, mount: startMount };
  // the first start draws the same screen; it is also where "Use this phone only" is offered
  VIEWS.welcome = { noNav: true, html() { auth.first = true; auth.from = 'days'; return startHtml(); }, mount: startMount };
  ACT.authSkip = () => {
    A.closeSheet(); const go = () => { M.welcomed = true; S.saveMeta(); if (window.Setup178 && window.Setup178.begin()) return; A.reset('days'); toast('Saving on this phone only'); };
    if (window.Setup178 && !M.born && !S.hasData()) ageAsk(go, true); else go();          // 1.78 (55): the birth month is asked here too, for the age: on this phone only, whatever the age
  };

  // 51 · "More options": what used to be two extra buttons and three lines of small print
  ACT.authMore = () => {
    const pwLast = M.lastWay === 'password' && !!M.lastEmail;
    A.openSheet(`<h2>More options</h2>
      <button class="optrow" data-act="authPwOpen"><span class="set-ic">${ic('login')}</span><span class="grow"><b>Sign in with a password ${pwLast ? LAST : ''}</b><span class="xs dim">For an account that already has one</span></span><span class="chev">›</span></button>
      ${auth.first ? `<button class="optrow" data-act="authSkip"><span class="set-ic">${ic('phone')}</span><span class="grow"><b>Use this phone only</b><span class="xs dim">No account. Nothing leaves this phone. You can sign in later in Settings.</span></span><span class="chev">›</span></button>` : ''}
      <button class="btn block mt16" data-act="closeSheet">Cancel</button>`);
  };

  // 1.61: accounts are for people 13 and older (the rules for children's data; GymDay's privacy policy). Before the first sign-in
  // code is sent (a code makes the account), GymDay asks once on this phone when you were born, month and year, saying nothing of
  // the age that counts. It keeps only the outcome: M.age13 = 1, or M.ageNo = when (for a day, so another year can't just be
  // tried at once). A password sign-in is only for an account that already exists: not asked.
  // 1.78 (50): the month and year are kept too, on this phone only (M.born; calories.js ageNow): the age for the food numbers is worked out from them. Someone who
  // uses this phone only is asked the same (55), and every age is fine there.
  // 1.62 (26): the sheet says the age back ("You're 25. Is that right?") and only "Yes, continue" counts.
  const AGE_MIN = 13, AGE_WAIT = 86400000;
  const ageNoNow = () => !!M.ageNo && Date.now() - M.ageNo < AGE_WAIT;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /** The lowest the age can be (whole years): in the birth month itself, as if the birthday were still to come. */
  const ageFrom = (y, m, now) => { const d = new Date(now); let a = d.getFullYear() - y; if (d.getMonth() <= m) a--; return a; };
  /** What the sheet says back. The app can't know the day, so in the birth month itself it says what the person turns. */
  function ageSay(y, m, now) {
    const lo = ageFrom(y, m, now), d = new Date(now), inMonth = d.getMonth() === m && d.getFullYear() >= y;
    if (inMonth) { const n = lo + 1; return n >= 1 ? `You turn ${n} this month.` : 'That makes you under 1.'; }
    return lo >= 1 ? `You’re ${lo}.` : 'That makes you under 1.';
  }
  function ageNoSheet() {
    A.openSheet(`<h2>GymDay on this phone</h2><p class="muted">GymDay accounts aren’t available for your age. You can keep using GymDay on this phone: your workouts and food stay here, and nothing leaves it.</p>
      <button class="btn primary block mt16" data-act="ageLocal">Use this phone only</button>
      <button class="btn ghost block mt8" data-act="closeSheet">Close</button>`);
  }
  let ageThen = null, ageSure = false, ageHere = false;          // ageHere: for this phone only, no account
  const bornNow = () => (M.born ? ageFrom(M.born.y, M.born.m, Date.now()) : -1);
  const ageBoth = () => { const m = ($('#ageM') || {}).value, y = ($('#ageY') || {}).value; return m !== '' && y !== '' && m != null && y != null ? [+y, +m] : null; };
  function agePaint() {
    const line = $('#ageLine'), btns = $('#ageBtns'); if (!line || !btns) return;
    line.hidden = !ageSure;
    if (ageSure) { const b = ageBoth(); line.innerHTML = b ? `<b>${esc(ageSay(b[0], b[1], Date.now()))}</b> <span class="muted">Is that right?</span>` : ''; }
    btns.innerHTML = ageSure ? `<button class="btn grow" data-act="ageEdit">Change</button><button class="btn primary grow" data-act="ageGo">Yes, continue</button>`
      : `<button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="ageGo">Continue</button>`;
  }
  function ageAsk(then, here) {
    if (!here) {
      if (M.age13) { then(); return; }
      if (bornNow() >= AGE_MIN) { M.age13 = 1; delete M.ageNo; S.saveMeta(); then(); return; }          // 1.78: known already, from the first questions on this phone
      if (ageNoNow()) { ageNoSheet(); return; }
      if (M.born && !M.ageNo) { M.ageNo = Date.now(); S.saveMeta(); ageNoSheet(); return; }
    }
    ageThen = then; ageSure = false; ageHere = !!here;
    const y0 = new Date().getFullYear();
    const years = Array.from({ length: 100 }, (_, i) => y0 - i);
    A.openSheet(`<h2>When were you born?</h2><p class="small muted">${window.Setup178 ? `${here ? 'For your age: your food numbers depend on it.' : 'GymDay asks this once on this phone before it makes an account, and works out your age from it for your food numbers.'} The month and year stay on this phone and are never sent.` : 'GymDay asks this once on this phone before it makes an account. Only whether you can have one is kept, never the date.'}</p>
      <div class="row mt12" style="gap:8px;align-items:flex-start">
        <div class="grow"><div class="fl"><select class="input" id="ageM"><option value="">Choose</option>${MONTHS.map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select><label for="ageM">Month</label></div><p class="fl-msg" id="ageMMsg" role="alert" hidden></p></div>
        <div class="grow"><div class="fl"><select class="input" id="ageY"><option value="">Choose</option>${years.map(y => `<option value="${y}">${y}</option>`).join('')}</select><label for="ageY">Year</label></div><p class="fl-msg" id="ageYMsg" role="alert" hidden></p></div>
      </div>
      <p class="small" id="ageLine" aria-live="polite" hidden></p>
      <div class="row mt16" id="ageBtns"></div>`, s => {
      agePaint();
      s.querySelectorAll('#ageM, #ageY').forEach(x => x.addEventListener('change', () => { ageSure = !!ageBoth(); agePaint(); }));          // both picked: the age is said back, and only then can it count
    });
  }
  ACT.ageGo = () => {
    const b = ageBoth();
    if (!b) { A.fieldErrs([['ageM', ($('#ageM') || {}).value ? '' : 'Pick the month.'], ['ageY', ($('#ageY') || {}).value ? '' : 'Pick the year.']].filter(x => x[1])); return; }
    if (!ageSure) { ageSure = true; agePaint(); return; }          // the age comes first: only "Yes, continue" counts
    const then = ageThen, here = ageHere, old = ageFrom(b[0], b[1], Date.now()); ageThen = null; ageSure = false; ageHere = false;
    if (window.Setup178 && old >= 1 && old <= 100) { M.born = { y: b[0], m: b[1] }; S.saveMeta(); }          // (the log isn't touched here: what the account holds comes first, calories.js bornAuto)
    if (here) { if (old >= AGE_MIN) { M.age13 = 1; S.saveMeta(); } A.closeSheet(); if (then) setTimeout(then, 60); return; }
    if (old >= AGE_MIN) { M.age13 = 1; delete M.ageNo; S.saveMeta(); A.closeSheet(); if (then) setTimeout(then, 60); return; }
    M.ageNo = Date.now(); S.saveMeta(); ageNoSheet();
  };
  ACT.ageEdit = () => { ageSure = false; agePaint(); const m = $('#ageM'); if (m) try { m.focus(); } catch (e) { } };
  ACT.ageLocal = () => { A.closeSheet(); ACT.authSkip(); };
  window.AgeGate = { ageFrom, ageSay, AGE_MIN };          // for the tests

  // 1.62: the bot check (cloud.js botSite). When the server names a check, GymDay's own check page shows Cloudflare Turnstile and
  // hands back only a token. In the Android app it opens in a WebView of its own, without the bridge (BotCheck.java; a
  // page from the internet never goes inside GymDay's WebView, not even in a frame, and index.html says frame-src 'none').
  // The website copy shows the page in a frame (its own address). The iPhone app gets it with its own update. No check named: as before.
  const BOT_SAY = "The check that you're a person didn't finish. Try again.";
  const botNative = () => { try { const a = window.__botNative || window.Android; return a && typeof a.botCheck === 'function' ? a : null; } catch (e) { return null; } };
  function botToken() {
    if (window.GYMDAY_IOS || !C.botSite) return Promise.resolve('');
    return C.botSite().then(key => {
      if (!key) return '';
      const nb = botNative();
      if (nb) return nativeBot(nb, key);
      if (window.Android) return Promise.reject(new Error(BOT_SAY));          // an app shell without its own check never frames the page
      return framedBot(key);
    });
  }
  const tokOk = t => typeof t === 'string' && t.length >= 10 && t.length <= 4096;
  function nativeBot(nb, key) {
    return new Promise((res, rej) => {
      let done = false, t = 0;
      const end = (fn, v) => { if (done) return; done = true; if (window.onBotCheck === on) window.onBotCheck = null; clearTimeout(t); fn(v); };
      const on = r => {
        r = r && typeof r === 'object' ? r : {};
        if (tokOk(r.token)) end(res, r.token);
        else if (r.cancelled) end(rej, Object.assign(new Error('Cancelled'), { cancelled: true }));
        else end(rej, new Error(BOT_SAY));
      };
      window.onBotCheck = on;
      t = setTimeout(() => { end(rej, new Error(BOT_SAY)); try { nb.botCheckClose(); } catch (e) { } }, 90000);
      let opened = false;
      try { opened = nb.botCheck(String(key)) === true; } catch (e) { opened = false; }
      if (!opened) end(rej, new Error(BOT_SAY));
    });
  }
  function framedBot(key) {
    return new Promise((res, rej) => {
      const url = String(window.__botPage || C.BOT_PAGE) + '#k=' + encodeURIComponent(key), origin = new URL(url).origin;
      let done = false, t = 0;
      const end = (fn, v) => { if (done) return; done = true; window.removeEventListener('message', on); clearTimeout(t); fn(v); if ($('#sheet .bot162')) A.closeSheet(); };
      const on = e => {
        if (e.origin !== origin || !e.data || typeof e.data !== 'object') return;
        const tok = e.data.gymdayBot;
        if (tokOk(tok)) end(res, tok);
        else if (e.data.gymdayBotError) end(rej, new Error(BOT_SAY));
      };
      window.addEventListener('message', on);
      t = setTimeout(() => end(rej, new Error(BOT_SAY)), 90000);
      A.openSheet(`<h2>Checking you're a person</h2><p class="small muted">A quick check that stops robots making accounts. It usually takes a second.</p>
        <iframe class="bot162" src="${esc(url)}" title="Check that you're a person" referrerpolicy="no-referrer"></iframe>
        <button class="btn block mt12" data-act="closeSheet">Cancel</button>`, null, () => end(rej, Object.assign(new Error('Cancelled'), { cancelled: true })));
    });
  }
  ACT.authSend = async () => {
    const inp = $('#authEmail'), email = (inp ? inp.value : auth.email).trim().toLowerCase();
    if (!emailOk(email)) { A.fieldErr('authEmail', "That doesn't look like an email address."); return; }
    A.fieldOk('authEmail'); auth.email = email;
    if (!M.age13) { ageAsk(() => ACT.authSend()); return; }          // 1.61: once on this phone, before a code makes the account
    if (auth.busy) return; auth.busy = true; setBusy('authBtn', true, 'Sending…');
    try { await C.sendCode(email, await botToken()); }
    catch (e) { auth.busy = false; setBusy('authBtn', false); if (!e.cancelled) A.fieldErr('authEmail', e.message); return; }
    auth.busy = false; auth.sentAt = Date.now(); auth.code = ''; auth.state = 'idle'; auth.shown = null;
    A.go('code');          // the screen is drawn again: nothing to put back on the old button
  };

  // 29 · the code: one real input lies invisible over the tiles (autofill, paste, the keyboard and screen readers use it); the tiles only show it
  const codeLen = () => { const n = +window.GYMDAY_CODE_LEN; return n >= 6 && n <= 10 ? Math.floor(n) : 8; };
  const resendLeft = () => Math.max(0, 60 - Math.floor((Date.now() - auth.sentAt) / 1000));
  const canPaste = () => { try { return !!(window.Android && typeof window.Android.clipCode === 'function'); } catch (e) { return false; } };
  function tilesHtml(v, len, pop) {
    let h = '';
    for (let i = 0; i < len; i++) { if (i === len / 2) h += '<i class="sep"></i>'; h += `<i class="${i < v.length ? 'on' : i === v.length ? 'cur' : ''}${pop && i === v.length - 1 ? ' pop' : ''}">${esc(v[i] || '')}</i>`; }
    return h;
  }
  const leftText = left => `New code in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  VIEWS.code = {
    noNav: true,
    html() {
      const len = codeLen(), v = auth.code || '', st = auth.state || 'idle', left = resendLeft(), light = document.documentElement.dataset.theme === 'light';
      return `<div class="auth2 code"><button class="back" data-act="back" aria-label="Back">‹</button>
        <div class="otp-top"><div class="otp-ring" data-state="${st}"><svg viewBox="0 0 80 80"><defs><linearGradient id="otpGrad" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${light ? K178('#1565E0') : K178('#3D8BFF')}"/><stop offset="1" stop-color="${light ? K178('#0B84BC') : K178('#22E3FF')}"/></linearGradient></defs>
          <circle class="t" cx="40" cy="40" r="34"/><circle class="p" cx="40" cy="40" r="34" pathLength="100"/><path class="tick" d="M27 41.5l9 9 17.5-19"/></svg><span class="otp-ic">${ic('mail', 26)}</span></div>
          <h1>${st === 'ok' ? 'You’re in' : 'Enter the code'}</h1>
          <p class="muted">${st === 'ok' ? `Signed in as <b>${esc(auth.email)}</b>` : `Sent to <b>${esc(auth.email)}</b> · <span class="accent" role="button" tabindex="0" data-act="authOther">Change</span>`}</p>${auth.thenPw && st !== 'ok' ? `<p class="small dim mt4" id="otpThenPw">Then you choose a new password.</p>` : ''}</div>
        <div class="otp ${st === 'idle' ? '' : st === 'checking' ? 'busy' : st}" id="otp"><input class="otp-in" id="authCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="24" enterkeyhint="done" aria-label="Sign-in code, ${len} digits" aria-describedby="otpMsg" value="${esc(v)}"${st === 'checking' || st === 'ok' ? ' readonly' : ''}>
          <div class="otp-tiles" aria-hidden="true">${tilesHtml(auth.shown != null ? auth.shown : v, len)}</div></div>
        <p class="otp-msg" id="otpMsg" role="alert">${st === 'bad' ? 'That code isn’t right. Use the newest email.' : ''}</p>
        <button class="btn primary block lg" id="authBtn" data-act="authVerify"${st === 'ok' ? ' style="visibility:hidden"' : ''}${v.length >= 6 && st === 'idle' ? '' : ' disabled'}>${st === 'checking' ? 'Checking…' : st === 'ok' ? 'Signed in' : 'Sign in'}</button>
        <div class="otp-links"${st === 'ok' ? ' style="visibility:hidden"' : ''}>${canPaste() ? `<button class="qlink" data-act="authPaste">Paste code</button><span aria-hidden="true">·</span>` : ''}<button class="qlink" id="authResend" data-act="authResend"${left ? ' disabled' : ''}>${left ? leftText(left) : 'Send a new code'}</button></div>
        <p class="legal" id="otpSpam"${left ? ' hidden' : ''}${st === 'ok' ? ' style="visibility:hidden"' : ''}>Nothing yet? Look in your spam folder.</p>
      </div>`;
    },
    mount() {
      const i = $('#authCode'); if (!i) return;
      const end = () => { const n = i.value.length; try { i.setSelectionRange(n, n); } catch (e) { } };          // the caret stays at the end, whatever is tapped
      i.addEventListener('input', () => otpInput(i.value, true));
      i.addEventListener('paste', e => { const cd = e.clipboardData; if (!cd) return; e.preventDefault(); otpInput(cd.getData('text'), false); });          // a whole code replaces what is there; spaces and dashes are dropped
      i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.authVerify(); } });
      ['focus', 'click', 'select', 'keyup'].forEach(ev => i.addEventListener(ev, end));
      A.later(otpTick, 1000, true);
      A.later(() => { const x = $('#authCode'); if (x && auth.state === 'idle') { try { x.focus(); } catch (e) { } end(); } }, 80);
    },
    leave() { clearTimeout(otpVt); otpVt = 0; auth.code = ''; auth.state = 'idle'; auth.shown = null; }
  };
  let otpVt = 0;
  function otpMsg(text, note) { const m = $('#otpMsg'); if (!m) return; m.textContent = text || ''; m.classList.toggle('note', !!note && !!text); }
  /** One place decides what the screen shows for the state: the ring, the tiles, the button, the links. */
  function otpState(st) {
    auth.state = st;
    const ring = $('.otp-ring'), box = $('#otp'), btn = $('#authBtn'), inp = $('#authCode'); if (!ring || !box || !btn || !inp) return;
    ring.dataset.state = st;
    box.classList.remove('busy', 'ok', 'bad'); if (st === 'checking') box.classList.add('busy'); else if (st !== 'idle') box.classList.add(st);
    inp.readOnly = st === 'checking' || st === 'ok';
    btn.textContent = st === 'checking' ? 'Checking…' : st === 'ok' ? 'Signed in' : 'Sign in';
    btn.disabled = !(st === 'idle' && (auth.code || '').length >= 6);
    const hide = st === 'ok' ? 'hidden' : '';
    btn.style.visibility = hide; const l = $('.otp-links'); if (l) l.style.visibility = hide; const sp = $('#otpSpam'); if (sp) sp.style.visibility = hide;
    if (st === 'ok') { const h = $('.otp-top h1'), p = $('.otp-top p'); if (h) h.textContent = 'You’re in'; if (p) p.innerHTML = `Signed in as <b>${esc(auth.email)}</b>`; }
  }
  function otpTiles(pop) { const t = $('.otp-tiles'); if (t) t.innerHTML = tilesHtml(auth.shown != null ? auth.shown : auth.code, codeLen(), pop && !calm()); }
  /** Whatever arrives (typed, autofilled, pasted): only digits count, no more than the code has, and a complete code goes by itself. */
  function otpInput(raw, typed) {
    if (auth.state === 'checking' || auth.state === 'ok') return;
    const len = codeLen(), v = String(raw == null ? '' : raw).replace(/\D/g, '').slice(0, len), i = $('#authCode');
    if (auth.state === 'bad' || auth.shown != null) { auth.shown = null; otpMsg(''); otpState('idle'); }          // the first new digit clears the red
    else if ($('#otpMsg') && $('#otpMsg').textContent) otpMsg('');
    const grew = v.length > (auth.code || '').length;
    auth.code = v; if (i && i.value !== v) { i.value = v; try { i.setSelectionRange(v.length, v.length); } catch (e) { } }
    otpTiles(typed && grew);
    const btn = $('#authBtn'); if (btn) btn.disabled = v.length < 6;
    clearTimeout(otpVt); otpVt = 0;
    if (v.length === len) otpVt = setTimeout(() => { otpVt = 0; if (auth.code === v && auth.state === 'idle' && $('#authCode')) ACT.authVerify(); }, 120);
  }
  function otpTick() {
    const b = $('#authResend'); if (!b || b.dataset.busy) return;
    const left = resendLeft();
    b.disabled = left > 0; b.textContent = left ? leftText(left) : 'Send a new code';
    const sp = $('#otpSpam'); if (sp) sp.hidden = left > 0;
  }
  ACT.authOther = () => { clearTimeout(otpVt); otpVt = 0; auth.code = ''; auth.state = 'idle'; auth.shown = null; auth.thenPw = false; A.back(); };
  ACT.authPaste = () => {
    let d = ''; try { d = String(window.Android.clipCode() || '').replace(/\D/g, ''); } catch (e) { }
    if (!d) { toast('No code on the clipboard'); return; }
    otpInput(d, false);
  };
  ACT.authResend = async () => {
    if (auth.busy || resendLeft()) return; auth.busy = true;
    const b = $('#authResend'); if (b) { b.dataset.busy = '1'; b.disabled = true; b.textContent = 'Sending…'; }
    try { await C.sendCode(auth.email, await botToken()); auth.sentAt = Date.now(); otpMsg('New code sent.', true); }
    catch (e) { otpMsg(e.message); }
    finally { auth.busy = false; const x = $('#authResend'); if (x) delete x.dataset.busy; otpTick(); }
  };
  ACT.authVerify = async () => {
    if (auth.state !== 'idle') return;
    const code = String(auth.code || (($('#authCode') || {}).value || '')).replace(/\D/g, '');
    if (code.length < 6) { otpMsg('Type the code from the email.'); return; }
    if (auth.busy) return; auth.busy = true; clearTimeout(otpVt); otpVt = 0; otpMsg(''); otpState('checking');
    try { await C.verifyCode(auth.email, code); }
    catch (e) {
      auth.busy = false;
      if (!$('#authCode')) return;
      if (e.offline) { otpState('idle'); otpMsg('No internet. Try again.'); return; }          // the digits stay
      if (![400, 401, 403, 404, 422].includes(e.status)) { otpState('idle'); otpMsg(e.message); return; }          // too many tries, a server problem, an answer without a sign-in: the words say it, the digits stay
      // a wrong code: red tiles, one shake, a buzz, the words under the tiles; then the digits go and the box is ready again
      auth.shown = code; auth.code = ''; const i = $('#authCode'); if (i) i.value = '';
      otpState('bad'); otpMsg('That code isn’t right. Use the newest email.'); buzz(40);
      setTimeout(() => { if (auth.state === 'bad' && auth.shown != null) { auth.shown = null; otpTiles(false); otpState('idle'); const x = $('#authCode'); if (x) try { x.focus(); } catch (er) { } } }, calm() ? 150 : 520);
      return;
    }
    // right: the tiles turn green one after another, the ring closes and a tick draws itself; then on
    otpState('ok');
    if (!calm()) $$('.otp-tiles i:not(.sep)').forEach((t, n) => { t.style.transitionDelay = n * 30 + 'ms'; });
    await new Promise(r => setTimeout(r, calm() ? 250 : 650));
    try { await afterSignIn('code'); }
    catch (e) { auth.busy = false; if ($('#authCode')) { otpState('idle'); otpMsg(e.message); } return; }
    auth.busy = false;
  };

  // 1.30: a password, only for an account given one (the app stores' reviewers cannot read the emailed code)
  ACT.authPwOpen = () => {
    const em = (($('#authEmail') || {}).value || auth.email || M.lastEmail || '').trim();
    A.openSheet(`<h2>Sign in with a password</h2><p class="small muted">Only for an account that was given a password. Everyone else signs in with the emailed code.</p>
      <div class="fl mt12"><input class="input" id="pwEmail" type="email" inputmode="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder=" " value="${esc(em)}"><label for="pwEmail">Email</label></div>
      <p class="fl-msg" id="pwEmailMsg" role="alert" hidden></p>
      <div class="fl"><input class="input" id="pwPass" type="password" autocomplete="current-password" placeholder=" "><label for="pwPass">Password</label></div>
      <p class="fl-msg" id="pwPassMsg" role="alert" hidden></p>
      ${window.__v165 !== false ? `<button class="qlink" id="pwForgot" data-act="authPwForgot">Forgot your password?</button>` : ''}
      <div class="auth-err hidden" id="authErr" role="alert"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="pwBtn" data-act="authPwGo">Sign in</button></div>`, s => { const i = s.querySelector('#pwPass'); if (i) { i.setAttribute('enterkeyhint', 'go'); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.authPwGo(); } }); } });
  };
  // 1.65: forgot the password: the emailed code to the address typed, as on the start screen; after it, "Set a new password" (a sign-in
  // made with the code needs no current password)
  ACT.authPwForgot = async () => {
    const email = (($('#pwEmail') || {}).value || '').trim().toLowerCase();
    if (!emailOk(email)) { A.fieldErr('pwEmail', email ? "That doesn't look like an email address." : 'Type your email first.'); return; }
    A.closeSheet(); auth.email = email; auth.thenPw = true;
    const inp = $('#authEmail'); if (inp) inp.value = email;
    await ACT.authSend();          // (no code yet: the start screen says why; "Change" or another sign-in clears the plan)
  };
  ACT.authPwGo = async () => {
    const email = (($('#pwEmail') || {}).value || '').trim(), pw = ($('#pwPass') || {}).value || '';
    const bad = [];
    if (!emailOk(email)) bad.push(['pwEmail', email ? "That doesn't look like an email address." : 'Type your email.']);
    if (!pw) bad.push(['pwPass', 'Type the password.']);
    if (bad.length) { A.fieldErrs(bad); return; }
    if (auth.pwBusy) return; auth.pwBusy = true; setBusy('pwBtn', true, 'Signing in…');
    try { auth.email = email; const bt = await botToken(); if (bt) ACT.authPwOpen(); await C.signInPassword(email, pw, bt); A.closeSheet(); await afterSignIn('password'); }
    catch (e) { if (e.cancelled) return; if (e.offline || e.status >= 500 || e.status === 429) showErr(e.message); else A.fieldErr('pwPass', e.code === 'invalid_credentials' ? "That email and password don't match." : e.message); setBusy('pwBtn', false); }
    finally { auth.pwBusy = false; }
  };
  let otherChoice = null;
  function askOtherAccount(email) {
    return new Promise(res => {
      let done = false;
      otherChoice = v => { if (done) return; done = true; res(v); A.closeSheet(); };
      A.openSheet(`<h2>This phone has workouts from another account</h2><p class="muted">They were saved from <b>${esc(email || 'a different account')}</b>. What should happen to them?</p>
        <button class="btn primary block mt16" data-act="otherPick" data-v="clean">Start clean with this account</button>
        <button class="btn block mt8" data-act="otherPick" data-v="add">Add them to this account</button>
        <button class="btn ghost block mt8" data-act="otherPick" data-v="cancel">Cancel sign-in</button>`, null, () => { if (!done) { done = true; res('cancel'); } });
    });
  }
  ACT.otherPick = el => { if (otherChoice) otherChoice(el.dataset.v); };
  // 1.62 (B1): the app was closed while it asked: it asks again when it opens, before anything goes to the new account
  function askAgain() {
    if (!C.pending || !C.pending() || otherChoice && $('#sheet:not(.hidden) [data-act="otherPick"]')) return;
    const r = (A.rootName && A.rootName()) || 'days';
    auth.from = ['days', 'calories', 'library', 'clubs', 'history', 'settings'].includes(r) ? r : 'days';
    afterSignIn(M.lastWay === 'password' ? 'password' : 'code').catch(e => toast(e.message));
  }
  setTimeout(askAgain, 900);
  async function afterSignIn(way) {
    const thenPw = !!auth.thenPw && way === 'code' && window.__v165 !== false; auth.thenPw = false;          // 1.65: came from "Forgot your password?"
    // 1.62 (B1): this phone has another account's workouts. The new sign-in waits (cloud.js: nothing is saved to it, uploaded or
    // read) until the answer; "start clean" empties this phone first, "cancel" ends the waiting sign-in on the server too.
    if (C.pending()) {
      const pick = await askOtherAccount((M.owner || {}).email);
      if (!(await C.settle(pick))) { A.reset(auth.from || 'days'); toast('Sign-in cancelled'); return; }
    }
    let prof = null;
    try { prof = await C.loadProfile(); } catch (e) { if (e.signedOut) throw e; }   // offline right now: the name is asked for later
    const u = C.user();
    M.welcomed = true; M.owner = { id: u.id, email: u.email };
    M.lastEmail = String(u.email || auth.email || '').trim().toLowerCase(); M.lastWay = way === 'password' ? 'password' : 'code'; S.saveMeta();          // 1.62: the start screen fills the box next time
    clubList = null; clubData = {};
    C.sync(true);
    if (!prof) A.reset(auth.from || 'days', 'name');
    else { A.reset(auth.from || 'days'); toast('Signed in as ' + prof.name); }
    // (not A.later: the screen is drawn again when the first sync lands, and that clears a view's timers)
    if (thenPw && prof) setTimeout(() => { if (C.signedIn && C.signedIn() && !document.getElementById('authName')) { pwF = null; pwSheet({ fresh: true }); } }, 600);
  }
  VIEWS.name = {
    noNav: true,
    html() {
      return `<div class="auth">${brand}<h1>What should we call you?</h1>
        <p class="muted mt8">This is the name your club mates see. You can change it later in Settings.</p>
        <div class="fl mt16"><input class="input" id="authName" maxlength="40" autocomplete="given-name" autocapitalize="words" placeholder="e.g. Max" enterkeyhint="done"><label for="authName">Your name</label></div>
        <p class="fl-msg" id="authNameMsg" role="alert" hidden></p>
        <button class="btn primary block" id="authBtn" data-act="authName">Continue</button></div>`;
    },
    mount() { const i = $('#authName'); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.authName(); }); }
  };
  ACT.authName = async () => {
    const name = (($('#authName') || {}).value || '').trim();
    if (!name) { A.fieldErr('authName', 'Type a name first.'); return; }
    if (auth.busy) return; auth.busy = true; setBusy('authBtn', true, 'Saving…');
    try { await C.setProfile(name, null); if (window.Setup178 && window.Setup178.begin()) toast('Welcome, ' + name); else { A.reset(auth.from || 'days'); toast('Welcome, ' + name); } }          // 1.78 (51): the first questions, for someone new
    catch (e) { A.fieldErr('authName', e.message); setBusy('authBtn', false); }
    finally { auth.busy = false; }
  };

  // =====================================================================================================
  // Settings: the Account card
  // =====================================================================================================
  function ago(ts) {
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return A.fmtDate(ts);
  }
  function syncLine() {
    const st = C.state;
    if (st.status === 'syncing') return `<span class="muted">Saving to your account…</span>`;
    if (st.status === 'offline') return `<span class="accent">Offline.</span> <span class="muted">Your changes are safe on this phone and go to your account when you're back online.</span>`;
    if (st.status === 'error') return `<span class="red">Couldn't save to your account:</span> <span class="muted">${esc(st.error)}</span>`;
    if (st.status === 'signedout') return `<span class="red">Signed out.</span> <span class="muted">Sign in again to keep saving to your account.</span>`;
    if (st.lastSync) return `<span class="green">✓ Saved to your account</span> <span class="muted">· ${ago(st.lastSync)}</span>`;
    return `<span class="muted">Not saved to your account yet</span>`;
  }
  const SHARE = [['summary', 'A summary'], ['all', 'Everything'], ['none', 'Nothing']];
  const SHARE_HINT = { summary: 'They see the day name, your gym time, how many exercises and sets, the total weight you lifted and how many records you set — not the weight on each exercise.', get all() { return window.Share172 ? 'They also see every exercise with its sets, reps and weights, what your new records are, and your best lifts, which count on the club records board.' : 'They also see each exercise with its weights and reps, and your best lifts count on the club records board.'; }, none: "They see none of your workouts, and you don't count on club boards or challenges." };
  // v1.26: the top card of Settings. Signed in: your picture, name and e-mail with the saving line, and a tap opens the
  // Account page (accountPage below), where the name, the picture, what club mates see, Sync now, Sign out and Delete my
  // account now live. Not signed in: where things are saved, and the way in.
  const kit = () => window.SetKit || { ic: () => '', tile: () => '<span class="set-ic"></span>', seg: () => '', val: () => '' };
  function settingsCard() {
    const K = kit();
    if (!C.configured) return `<div class="card set-hero" id="acctCard"><div class="set-hero-in">${K.tile('cloudoff')}<div class="hero-main"><div class="set-name">On this phone</div><p class="xs muted mt4">Saving to: <b>this phone only</b>. Accounts and clubs need the GymDay server, which this copy of the app isn't connected to yet.</p></div></div>
      <button class="btn block mt12" data-act="srvOpen">Connect the GymDay server</button></div>`;
    if (!C.signedIn()) {
      return `<div class="card set-hero" id="acctCard"><div class="set-hero-in">${K.tile('cloudoff')}<div class="hero-main"><div class="set-name">Not signed in</div><p class="xs muted mt4">Saving to: <b>this phone only</b>.</p></div></div>
        <button class="btn primary block mt12" data-act="acctSignIn">Sign in to save to your account</button>
        <p class="xs dim mt8">An account brings your workouts back on a new phone, keeps two devices in step, and lets you join clubs.</p>
        <button class="btn ghost block mt8" data-act="root" data-nav="clubs">👥 Clubs: train with friends</button>
        ${C.manual ? `<button class="btn ghost block mt8" data-act="srvOpen">Server: ${esc(C.host)} · change</button>` : ''}</div>`;          // 1.33 (14): Clubs is here while its tab is hidden
    }
    const u = C.user(), p = C.profile();
    return `<div class="card set-hero tap" id="acctCard" data-act="${p ? 'setGo' : 'acctName'}" data-p="account" role="button" aria-label="Account"><div class="set-hero-in">${face(u.id, p ? p.name : u.email, p ? p.avatar_at : 0, 'xl')}
      <div class="hero-main"><div class="set-name ellipsis">${p ? esc(p.name) : '<span class="accent">Choose your name</span>'}</div><div class="xs muted ellipsis">${esc(u.email)}</div>
      <div class="sync-ln" id="syncLine">${syncLine()}</div></div><span class="chev">›</span></div></div>`;
  }
  function accountPage() {
    if (!C.configured || !C.signedIn()) return settingsCard();
    const K = kit(), u = C.user(), p = C.profile();
    return `<div class="card set-hero" id="acctCard"><div class="set-hero-in col">${face(u.id, p ? p.name : u.email, p ? p.avatar_at : 0, 'xl')}
        <div class="set-name">${p ? esc(p.name) : '<span class="accent">Choose your name</span>'}</div><div class="xs muted">${esc(u.email)}</div></div></div>
      <div class="card set-card"><h3>Profile</h3>
        <div class="row tap" data-act="acctName">${K.tile('pencil')}<div class="grow">Name<div class="xs dim">What your club mates see</div></div>${K.val(p ? p.name : 'Choose')}<span class="chev">›</span></div>
        ${p && !C.old ? `<div class="row tap" data-act="acctPic">${K.tile('camera')}<div class="grow">${+p.avatar_at ? 'Change my profile picture' : 'Add a profile picture'}</div><span class="chev">›</span></div>` : ''}
        <div class="row">${K.tile('eye')}<div class="grow">What club mates see of my workouts<div class="xs dim" id="shareHint">${p ? SHARE_HINT[p.share] || '' : 'Choose your name first.'}</div></div>${K.seg('share', p ? p.share : '', SHARE.map(o => [o[0], o[1].replace(/^A s/, 'S')]), 'What club mates see of my workouts', { wide: true, off: !p })}</div>
        ${window.__calm !== false && window.ClubFood ? window.ClubFood.accountRow(K) : ''}
      </div>
      ${window.__calm !== false && C.setPassword ? `<div class="card set-card"><h3>Signing in</h3>
        <div class="row tap" data-act="acctPw">${K.tile('login')}<div class="grow">Password<div class="xs dim">Optional: sign in with it instead of the emailed code, on any phone</div></div><span class="chev">›</span></div>
      </div>` : ''}
      <div class="card set-card"><h3>Saving</h3>
        <div class="row">${K.tile('cloud')}<div class="grow">Saving to your account<div class="xs dim">With a copy on this phone.</div><div class="xs sync-ln" id="syncLine">${syncLine()}</div></div><button class="btn sm" data-act="acctSync">Sync now</button></div>
      </div>
      ${window.Safety ? window.Safety.accountRows(K) : ''}
      <div class="card set-card">
        <div class="row tap" data-act="acctSignOut">${K.tile('logout')}<div class="grow">Sign out</div><span class="chev">›</span></div>
        <div class="row tap" data-act="acctSignOutAll">${K.tile('logout')}<div class="grow">Sign out on all devices<div class="xs dim">If you lost a phone, or signed in somewhere you shouldn't have</div></div><span class="chev">›</span></div>
        <div class="row tap danger" data-act="acctDelete">${K.tile('trash', 'red')}<div class="grow">Delete my account<div class="xs dim">Removes your account and what is saved in it. The workouts on this phone stay.</div></div><span class="chev">›</span></div>
      </div>`;
  }
  // 1.44.1: a password for this account, set while signed in with the emailed code
  // 1.64: "Current password" when GymDay knows the account has one (it signed in with it, or a password was set on this phone), or when
  // the server asks for it; window.__v164 === false: never
  const pwKnown = () => { const u = C.user && C.user(); const id = u && u.id; return M.lastWay === 'password' || !!(id && M.pwSetFor && M.pwSetFor[id]); };
  let pwAsk = false;
  // 1.65: the current password only when this sign-in needs it: one made with a password (the server spares one made with the emailed
  // code), or when the server asks. Under its box, "Forgot it?": the emailed code, here; with it no current password is needed. When the
  // kind of sign-in can't be told, as 1.64 (the box once GymDay knows the account has a password). window.__v165 === false: as 1.64
  let pwF = null, pwFt = 0;                                  // "Forgot it?" open in the sheet: { sent: when the last code went }
  const pwNeedsCur = () => {
    if (window.__v164 === false) return false;
    if (pwAsk) return true;
    if (window.__v165 === false) return pwKnown();
    const way = C.signInWay ? C.signInWay() : '';
    return way ? way === 'password' : pwKnown();
  };
  const pwLeft = () => (pwF && pwF.sent ? Math.max(0, 60 - Math.floor((Date.now() - pwF.sent) / 1000)) : 0);
  function pwSheet(o) {
    o = o || {};
    const v165 = window.__v165 !== false, cur = pwNeedsCur(), fresh = !!o.fresh && v165, forgot = v165 && cur && !!pwF;
    const u = C.user && C.user(), email = String((u && u.email) || M.lastEmail || '').trim().toLowerCase();
    const codeNote = v165 && !cur && pwKnown() && !!C.signInWay && C.signInWay() === 'code' && !fresh;
    const left = pwLeft(), keep = o.keep || {};
    const curHtml = !cur ? '' : forgot ? `<div class="pwf165 mt12" id="pwF">
        <p class="small">${pwF.sent ? `A code went to <b>${esc(email)}</b>. Type it here: with it, no current password is needed.` : `GymDay emails a code to <b>${esc(email)}</b>. With it, no current password is needed.`}</p>
        ${pwF.sent ? `<div class="mt8">${A.fl({ id: 'npwCode', label: 'Code from the email', attrs: 'inputmode="numeric" autocomplete="one-time-code" maxlength="24" autocapitalize="off" autocorrect="off" spellcheck="false"', value: keep.code || '' })}</div>
        <button class="qlink" id="npwSend" data-act="acctPwSend"${left ? ' disabled' : ''}>${left ? `New code in ${left} s` : 'Send a new code'}</button>`
        : `<button class="btn primary block mt8" id="npwSend" data-act="acctPwSend">Email me a code</button>`}
      </div>`
      : `<div class="mt12">${A.fl({ id: 'npw0', label: 'Current password', type: 'password', attrs: 'autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false"' })}</div>${v165 ? `<button class="qlink" id="npwForgot" data-act="acctPwForgot">Forgot it?</button>` : ''}`;
    A.openSheet(`<h2>${fresh ? 'Set a new password' : 'Password'}</h2><p class="small muted">${fresh ? 'Signed in with the emailed code. Choose a new password for this account: it takes the place of the old one.' : "Optional. With a password, this account can also sign in with Sign in → More options → Sign in with a password: for example on a phone where you can't open your email. GymDay doesn't keep it on this phone."}</p>
      ${curHtml}${codeNote ? `<p class="xs dim mt8" id="npwNote">Signed in with the emailed code: your current password isn't needed.</p>` : ''}
      <div class="mt12">${A.fl({ id: 'npw1', label: 'New password', type: 'password', attrs: 'autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false"' })}</div>
      ${A.fl({ id: 'npw2', label: 'The same again', type: 'password', attrs: 'autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false"' })}
      <p class="xs dim">At least 8 characters.</p>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="npwBtn" data-act="acctPwGo">Set password</button></div>`, s => {
      const i = s.querySelector('#npw2'); if (i) { i.setAttribute('enterkeyhint', 'done'); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.acctPwGo(); } }); }
      const n1 = s.querySelector('#npw1'), n2 = s.querySelector('#npw2'); if (n1 && keep.a) n1.value = keep.a; if (n2 && keep.b) n2.value = keep.b;
      clearInterval(pwFt); pwFt = 0;
      if (forgot && pwF.sent) pwFt = setInterval(() => {          // "New code in 42 s", then "Send a new code"
        const b = document.getElementById('npwSend'); if (!b) { clearInterval(pwFt); pwFt = 0; return; }
        if (b.dataset.busy) return; const l = pwLeft(); b.disabled = l > 0; b.textContent = l ? `New code in ${l} s` : 'Send a new code'; if (!l) { clearInterval(pwFt); pwFt = 0; }
      }, 1000);
      if (o.focus) { const f = s.querySelector('#' + o.focus); if (f) A.later(() => { try { f.focus(); } catch (e) { } }, 60); }
    });
  }
  const pwTyped = () => ({ a: ($('#npw1') || {}).value || '', b: ($('#npw2') || {}).value || '', code: ($('#npwCode') || {}).value || '' });
  ACT.acctPw = () => { pwF = null; pwSheet({}); };
  ACT.acctPwForgot = () => { pwF = { sent: 0 }; pwSheet({ keep: pwTyped() }); };
  ACT.acctPwSend = async () => {
    if (!pwF || auth.pwSending || pwLeft()) return;
    const u = C.user && C.user(), email = String((u && u.email) || '').trim().toLowerCase(), kept = pwTyped();
    if (!email) { showErr('Sign in first.'); return; }
    auth.pwSending = true; const b = $('#npwSend'); if (b) { b.dataset.busy = '1'; b.disabled = true; b.textContent = 'Sending…'; }
    try {
      const bt = await botToken();
      await C.sendCode(email, bt); pwF.sent = Date.now();
      pwSheet({ keep: kept, focus: 'npwCode' });
    } catch (e) {
      if (e.cancelled) { pwSheet({ keep: kept }); return; }
      pwSheet({ keep: kept }); showErr(e.message);
    } finally { auth.pwSending = false; }
  };
  ACT.acctPwGo = async () => {
    const a = ($('#npw1') || {}).value || '', b = ($('#npw2') || {}).value || '';
    if (a.length < 8) { A.fieldErr('npw1', 'Use at least 8 characters.'); return; }
    if (a !== b) { A.fieldErr('npw2', "The two don't match. Type the same password twice."); return; }
    const box0 = $('#npw0'), c0 = box0 ? box0.value || '' : '';
    if (box0 && !c0) { A.fieldErr('npw0', 'Type your current password.'); return; }
    let checked = false;
    if (pwF && window.__v165 !== false && $('#pwF')) {          // 1.65 "Forgot it?": the emailed code first, then no current password
      if (!pwF.sent) { showErr('First tap "Email me a code", then type the code from the email.'); return; }
      const code = String(($('#npwCode') || {}).value || '').replace(/\D/g, '');
      if (code.length < 6) { A.fieldErr('npwCode', 'Type the code from the email.'); return; }
      if (auth.pwSetting) return; auth.pwSetting = true; setBusy('npwBtn', true, 'Checking…');
      const u = C.user && C.user();
      try { await C.reverify(String((u && u.email) || '').trim().toLowerCase(), code); checked = true; }
      catch (e) {
        auth.pwSetting = false; setBusy('npwBtn', false);
        if (e.offline || e.status >= 500 || e.status === 429 || e.signedOut) { showErr(e.message); return; }
        A.fieldErr('npwCode', e.code === 'other_account' ? e.message : 'That code isn’t right. Use the newest email.'); return;
      }
      pwF = null; pwAsk = false; auth.pwSetting = false;
    }
    if (auth.pwSetting) return; auth.pwSetting = true; setBusy('npwBtn', true, 'Setting…');
    try {
      await C.setPassword(a, checked ? undefined : c0 || undefined); A.closeSheet(); pwAsk = false;
      const u = C.user && C.user(); if (u && u.id) { M.pwSetFor = Object.assign({}, M.pwSetFor || {}, { [u.id]: 1 }); S.saveMeta(); }
      toast('Password set. Sign in with it on any phone: Sign in → Sign in with a password.');
    }
    catch (e) {
      setBusy('npwBtn', false);
      if (e && e.code === 'current_password_required' && window.__v164 !== false && !box0) {          // the sheet again, with the box and what was typed
        pwAsk = true; auth.pwSetting = false; ACT.acctPw();
        const n1 = $('#npw1'), n2 = $('#npw2'); if (n1) n1.value = a; if (n2) n2.value = b;
        if ($('#npw0')) A.fieldErr('npw0', 'This account has a password: type it first.'); return;
      }
      if (e && e.code === 'current_password_mismatch' && box0) { A.fieldErr('npw0', e.message); return; }
      if (checked) { auth.pwSetting = false; pwSheet({ keep: { a, b } }); }          // signed in with the code now: the sheet again without the box
      showErr(e.message);
    }
    finally { auth.pwSetting = false; }
  };
  // Only for a copy of the app built without a server inside it: point it at one by hand.
  ACT.srvOpen = () => {
    const cur = M.server || {};
    A.openSheet(`<h2>Connect the GymDay server</h2><p class="muted mb12">From your GymDay project in Supabase: the Project URL and the <b>publishable</b> key (never the secret key).</p>
      <div class="field"><label class="lbl">Project URL</label><input class="input" id="srvUrl" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://xxxx.supabase.co" value="${esc(cur.url || '')}"></div>
      <div class="field"><label class="lbl">Publishable key</label><input class="input" id="srvKey" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="sb_publishable_…" value="${esc(cur.key || '')}"></div>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row"><button class="btn grow" data-act="${cur.url ? 'srvClear' : 'closeSheet'}">${cur.url ? 'Disconnect' : 'Cancel'}</button><button class="btn primary grow" id="srvBtn" data-act="srvSave">Connect</button></div>`);
  };
  ACT.srvSave = async () => {
    let url = ($('#srvUrl').value || '').trim().replace(/\/+$/, ''); const key = ($('#srvKey').value || '').trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    if (!/^https?:\/\/[^\s/]+\.[^\s/]+$/i.test(url)) { showErr('That Project URL does not look right. It looks like https://xxxx.supabase.co'); return; }
    let role = ''; try { role = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role || ''; } catch (e) { }
    if (/^sb_secret_/.test(key) || role === 'service_role') { showErr('That is the secret key. Use the publishable key instead; the secret one must never go into an app.'); return; }
    if (key.length < 20) { showErr('Paste the publishable key (it starts with sb_publishable_).'); return; }
    setBusy('srvBtn', true, 'Checking…');
    try {
      const r = await fetch(url + '/auth/v1/settings', { headers: { apikey: key } });
      if (!r.ok) { setBusy('srvBtn', false); showErr(r.status === 401 || r.status === 403 ? "The server didn't accept that key. Check you copied the whole publishable key." : 'That server answered with an error (' + r.status + ').'); return; }
    } catch (e) { setBusy('srvBtn', false); showErr("Can't reach that server. Check the URL and your internet connection."); return; }
    if (C.signedIn()) await C.signOut();
    M.server = { url, key }; S.saveMeta(); S.save(true); location.reload();
  };
  ACT.srvClear = async () => { if (C.signedIn()) await C.signOut(); delete M.server; S.saveMeta(); S.save(true); location.reload(); };
  // 1.35.2: before the camera or the file picker opens for something only GymDay's server can read: an account first
  // (said before the photo is taken, with a Sign in button), then the one-time question about AI reading (cloud.js).
  C.aiReady = what => {
    if (!C.configured) { toast("Reading by AI isn't set up in this copy of GymDay. Type it instead."); return Promise.resolve(false); }
    if (!C.signedIn()) {
      A.openSheet(`<h2>This needs an account</h2><p class="small mt8">${esc(what || 'Photos and screenshots')} are read on GymDay's server, so this works once you're signed in. It's free, and your workouts are kept in your account too.</p><p class="small muted mt8">For now, you can type it yourself.</p>
        <button class="btn primary block mt16" data-act="aiSignIn">Sign in</button><button class="btn block mt8" data-act="closeSheet">Not now</button>`);
      return Promise.resolve(false);
    }
    return C.aiAsk();
  };
  ACT.aiSignIn = () => { A.closeSheet(); const r = (A.rootName && A.rootName()) || 'days'; auth.first = false; auth.from = ['days', 'calories', 'library', 'clubs', 'history', 'settings'].includes(r) ? r : 'days'; A.go('signin'); };
  ACT.acctSignIn = () => { auth.first = false; auth.from = A.top().name === 'clubs' ? 'clubs' : 'settings'; A.go('signin'); };
  ACT.acctName = () => {
    const p = C.profile();
    A.openSheet(`<h2>Your name</h2><p class="muted mb12">This is what your club mates see.</p>${A.fl({ id: 'acctNameIn', label: 'Your name', value: p ? p.name : '', ph: 'e.g. Max', attrs: 'maxlength="40" enterkeyhint="done" autocomplete="given-name" autocapitalize="words"', cls: 'mb0' })}
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="acctNameBtn" data-act="acctNameSave">Save</button></div>`,
      () => { const i = $('#acctNameIn'); i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.acctNameSave(); }); });
  };
  ACT.acctNameSave = async () => {
    const name = (($('#acctNameIn') || {}).value || '').trim(); if (!name) { A.fieldErr('acctNameIn', 'Type a name first.'); return; }
    setBusy('acctNameBtn', true, 'Saving…');
    try { await C.setProfile(name, null); A.closeSheet(); A.rerender(); toast('Name saved'); }
    catch (e) { setBusy('acctNameBtn', false); (A.failToast ? A.failToast(e, () => ACT.acctNameSave()) : toast(e.message)); }
  };
  ACT.acctSync = async () => {
    if (C.state.status === 'syncing') return;
    const ok = await C.sync(true);
    toast(ok ? 'Saved to your account' : (C.state.status === 'offline' ? "Can't reach the server right now" : "Couldn't save to your account"));
  };
  ACT.acctSignOut = () => {
    A.openSheet(`<h2>Sign out?</h2><p class="muted">GymDay stops saving to your account from this phone. Your account and your clubs stay as they are.</p>
      ${D.active ? `<p class="small accent mt8">Removing workouts from this phone also discards the workout in progress.</p>` : ''}
      <button class="btn primary block mt16" data-act="signOutKeep"${A.tok}>Sign out, keep my workouts on this phone</button>
      <button class="btn danger block mt8" data-act="signOutWipe"${A.tok}>Sign out and remove them from this phone</button>
      <button class="btn ghost block mt8" data-act="closeSheet">Cancel</button>`);
  };
  async function settle() { for (let i = 0; i < 40 && C.state.status === 'syncing'; i++) await new Promise(r => setTimeout(r, 250)); return C.sync(true); }
  ACT.signOutKeep = async () => {
    settleUndo(); A.closeSheet(); toast('Signing out…');
    await settle();                                   // one last save if we can; the workouts stay here either way
    try { await C.fetchAllPhotos(true); } catch (e) { toast("Couldn't fetch your full-size setup photos; the small copies stay"); }
    await C.signOut(); clubList = null; clubData = {};
    A.rerender(); toast('Signed out. Saving on this phone only.');
  };
  // 1.62 (B5): end every sign-in of this account, everywhere, this phone too (the workouts on each phone stay there)
  ACT.acctSignOutAll = () => {
    A.openSheet(`<h2>Sign out on all devices?</h2><p class="muted">GymDay signs this account out on every phone and computer where it is signed in, this one too. Other devices stop saving to it within an hour. Use it if you lost a phone, or signed in somewhere you shouldn't have.</p>
      <p class="small muted mt8">The workouts on each phone stay on that phone. Sign in again on the ones you keep.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" id="soAllBtn" data-act="signOutAllYes"${A.tok}>Sign out everywhere</button></div>`);
  };
  ACT.signOutAllYes = async () => {
    settleUndo(); setBusy('soAllBtn', true, 'Signing out…');
    await settle();                                   // one last save if we can
    try { await C.fetchAllPhotos(true); } catch (e) { }
    try { await C.signOutAll(); }
    catch (e) { setBusy('soAllBtn', false); toast(e.offline ? "Can't reach the server, so nothing changed. Try again when you're online." : e.message); return; }
    clubList = null; clubData = {}; A.closeSheet(); A.reset('settings'); toast('Signed out on all devices. Saving on this phone only.');
  };
  ACT.signOutWipe = async () => {
    settleUndo(); A.closeSheet(); toast('Saving one last time…');
    if (!(await settle())) { toast("Couldn't reach your account, so nothing was removed. Try again when you're online."); return; }
    await C.signOut(); S.wipeLocal(); M.owner = null; S.saveMeta(); clubList = null; clubData = {};
    forgetLast();          // 1.62: "remove them from this phone" takes the remembered email too (a plain sign-out keeps it)
    A.reset('settings'); toast('Signed out. This phone is empty now.');
  };
  ACT.acctDelete = () => {
    A.openSheet(`<h2>Delete your account?</h2><p class="muted">This removes your account, the workouts and setup photos saved in it, and takes you out of your clubs. A club you run passes to its longest-standing member. It can't be undone.</p>
      <p class="small muted mt8">The workouts on this phone stay here.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" id="acctDelBtn" data-act="acctDeleteYes"${A.tok}>Delete account</button></div>`);
  };
  const settleUndo = () => { try { if (window.Motion && window.Motion.pageHidden) window.Motion.pageHidden(); } catch (e) { } };      // 1.62: deletes waiting on their Undo are sent before the account changes
  ACT.acctDeleteYes = async () => {
    settleUndo(); setBusy('acctDelBtn', true, 'Deleting…');
    try { await C.deleteAccount(); forgetLast(); clubList = null; clubData = {}; A.closeSheet(); A.rerender(); toast('Account deleted. Your workouts are still on this phone.'); }
    catch (e) { if (C.signedIn()) setBusy('acctDelBtn', false); else { forgetLast(); A.closeSheet(); A.rerender(); } toast(e.message); }
  };
  document.addEventListener('change', async e => {
    const t = e.target; if (t.dataset.bind !== 'share') return;
    const hint = $('#shareHint'); if (hint) hint.textContent = SHARE_HINT[t.value] || '';
    try { await C.setProfile(null, t.value); toast(t.value === 'none' ? 'Club mates no longer see your workouts' : 'Saved'); }
    catch (err) { toast(err.message); A.rerender(); }
  });

  // =====================================================================================================
  // Clubs
  // =====================================================================================================
  let clubList = null, clubListAt = 0, clubListTry = 0, clubListErr = '', clubListKept = false, profTry = 0;
  let clubData = {}, clubTry = {}, clubErr = {};       // by "id|week"
  let weekOff = 0;
  const onView = (name, id) => { const t = A.top(); return t.name === name && (id == null || (t.params || {}).id === id); };
  const onCards = () => onView('days') && !!(window.Reel179 && window.Reel179.on('t'));          // 1.79: Today as cards has one about the clubs

  // ---- 1.62: the last club pages, kept on the phone (in the device-only settings, for the account that is signed in).
  // The Clubs tab, a club, its chat and its Food part show what was there last time at once and refresh behind it; the grey
  // placeholders are only for the very first time. Cleared with the sign-in (cloud.js forget()). Nothing older than 3 days is shown.
  const CC_AGE = 3 * 86400000, CC_CLUBS = 4, CC_CAP = { list: 24000, news: 24000, posts: 90000, club: 120000, lift: 12000, chat: 40000, food: 80000 };
  const ccUid = () => { const u = C.user(); return u ? u.id : ''; };
  const ccStr = v => { try { return JSON.stringify(v, (k, x) => (k === 'busy' || k === 'pending' ? undefined : x)); } catch (e) { return ''; } };
  const ccTop = k => k === 'list' || k === 'news' || k === 'posts';          // 1.71: posts, the first page
  const ccSlot = (b, kind, id) => (ccTop(kind) ? b[kind] : (b.club[id] || {})[kind]);
  function ccGet(kind, id, tag) {
    const b = M.cc, u = ccUid(); if (!b || !u || b.u !== u || !b.club) return null;
    const e = ccSlot(b, kind, id);
    if (!e || !e.v || Date.now() - (e.at || 0) > CC_AGE || (tag != null && e.tag !== tag)) return null;
    return e.v;
  }
  let ccT = null;
  function ccPut(kind, id, v, tag) {
    const u = ccUid(); if (!u || v == null) return;
    const s = ccStr(v); if (!s || s.length > (CC_CAP[kind] || 20000)) return;
    if (!M.cc || M.cc.u !== u || !M.cc.club) M.cc = { u, club: {} };
    const b = M.cc, e = ccSlot(b, kind, id);
    if (e && e.tag === tag && ccStr(e.v) === s) { e.at = Date.now(); return; }                 // the same as what is kept: nothing to write
    const ent = { at: Date.now(), tag, v: JSON.parse(s) };
    if (ccTop(kind)) b[kind] = ent; else { (b.club[id] || (b.club[id] = {}))[kind] = ent; ccTrim(b); }
    clearTimeout(ccT); ccT = setTimeout(() => S.saveMeta(), 1500);
  }
  function ccTrim(b) {
    const ids = Object.keys(b.club); if (ids.length <= CC_CLUBS) return;
    const last = i => Math.max(0, ...Object.keys(b.club[i]).map(k => (b.club[i][k] || {}).at || 0));
    ids.sort((x, y) => last(x) - last(y)).slice(0, ids.length - CC_CLUBS).forEach(i => delete b.club[i]);
  }
  function ccDrop(id) { if (M.cc && M.cc.club && M.cc.club[id]) { delete M.cc.club[id]; S.saveMeta(); } }
  const ccKeep = list => { if (!M.cc || !M.cc.club || !Array.isArray(list)) return; const ids = list.map(c => c.id); Object.keys(M.cc.club).forEach(i => { if (!ids.includes(i)) delete M.cc.club[i]; }); };
  const wkTag = () => { const w = weekStart(0); return w.getFullYear() + '-' + (w.getMonth() + 1) + '-' + w.getDate(); };
  // what the Clubs tab shows: the list from this visit, else the one kept on the phone (only the first time, so a list that was dropped on purpose stays dropped)
  function clubListNow() {
    if (!clubList && !clubListKept) { clubListKept = true; const l = ccGet('list'); if (Array.isArray(l)) clubList = l; }
    return clubList;
  }
  // 1.62: nothing of an account's club pages, errors or timers is left in memory for the next one (what is kept on the phone goes in cloud.js forget())
  let authUid = ccUid();
  function forgetClubs() {
    clubList = null; clubListAt = 0; clubListTry = 0; profTry = 0; clubListErr = ''; clubListKept = false; clubData = {}; clubTry = {}; clubErr = {}; liftData = {}; liftTry = {};
    memData = {}; memErr = {}; memAt = {}; chatData = {}; chatDraft = {}; chatPend = {}; news = null; newsAt = 0;
    ideaPrev = {}; ideaTry = {}; ideaStep = {};                                                  // 1.63: club challenge ideas
    if (window.ClubFood && window.ClubFood.forget) window.ClubFood.forget();
  }
  function loadClubs(force) {
    if (!force && Date.now() - clubListTry < 12000) return;
    clubListTry = Date.now();
    const u0 = ccUid();                                                    // an answer for an account that is no longer signed in is dropped
    return C.clubs.list().then(l => { if (ccUid() !== u0) return; clubList = l || []; clubListAt = Date.now(); clubListErr = ''; ccPut('list', null, clubList); ccKeep(clubList); if (onView('clubs') || onCards()) soft(); })
      .catch(e => { if (ccUid() !== u0) return; clubListErr = e.message; if (onView('clubs')) soft(); });
  }
  function weekStart(off) {
    const n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 * (off || 0));
    return d;
  }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dm = d => `${d.getDate()} ${MON[d.getMonth()]}`;
  const ckey = id => id + '|' + weekOff;
  const monthStart = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); };
  let liftData = {}, liftTry = {};
  function loadLifted(id, force) {
    if (!id || !C.clubs.lifted || (!force && Date.now() - (liftTry[id] || 0) < 12000)) return;
    liftTry[id] = Date.now();
    const u0 = ccUid();
    C.clubs.lifted(id, weekStart(0).toISOString(), monthStart().toISOString()).then(d => { if (ccUid() !== u0) return; liftData[id] = d || { none: true }; if (d) ccPut('lift', id, d, wkTag()); if (onView('club', id) || onView('member')) soft(); })
      .catch(() => { });
  }
  // ---- 1.63 (spec 5): "This week's idea" for the person who runs a club that has no challenge on: a ready-made one worked out from
  // last week's board (one extra call per club per week, kept on the phone with the rest of the club). Nothing is saved until
  // the owner taps Save on the usual Club challenge sheet. No server change, no AI.
  let ideaPrev = {}, ideaTry = {}, ideaStep = {};
  const v163 = () => window.__v163 !== false;
  const weekNo = () => Math.floor(weekStart(0).getTime() / 604800000);                  // the same number all week, one more each Monday
  const runningCh = d => !!(d && d.challenge && new Date(d.challenge.end).getTime() > Date.now());
  const wantIdea = d => v163() && !!d && !!d.club && !!d.club.is_owner && !runningCh(d);
  function loadIdeaPrev(id) {
    const tag = wkTag(), have = ideaPrev[id];
    if (have && have.tag === tag && !have.err) return;                                    // known for this week
    if (!have || have.tag !== tag) { const k = ccGet('prev', id, tag); if (k) { ideaPrev[id] = Object.assign({ tag }, k); return; } }
    if (Date.now() - (ideaTry[id] || 0) < (have && have.err && have.tag === tag ? 300000 : 12000)) return;
    ideaTry[id] = Date.now();
    const u0 = ccUid();
    C.clubs.get(id, weekStart(-1).toISOString(), weekStart(0).toISOString()).then(p => {
      if (ccUid() !== u0) return;
      const rows = Array.isArray(p && p.board) ? p.board : [], s = { w: 0, ms: 0 };
      rows.forEach(b => { s.w += Math.max(0, +b.workouts || 0); s.ms += Math.max(0, +b.ms || 0); });
      ideaPrev[id] = Object.assign({ tag }, s); ccPut('prev', id, s, tag);
      if (onView('club', id)) soft();
    }).catch(() => { if (ccUid() !== u0) return; ideaPrev[id] = { tag, err: true }; if (onView('club', id)) soft(); });
  }
  const hoursWords = min => `${Math.floor(min / 60)}${min % 60 >= 30 ? '\u00bd' : ''} hours`;       // 150 -> "2½ hours"
  // the three ideas for this club, with what last week was (when it could be read)
  function ideaList(d, id) {
    const P = ideaPrev[id], ok = !!P && !P.err && P.tag === wkTag(), m = Math.max(1, (d.members || []).length);
    const w = ok ? Math.max(0, Math.round(+P.w || 0)) : 0, min = ok ? Math.max(0, Math.round((+P.ms || 0) / 60000)) : 0;
    const nA = Math.max(3, Math.ceil((w * 11) / 10), m * 2);                                  // a tenth more than last week, never fewer than two each
    const mB = Math.max(120, Math.ceil((min * 11) / 300) * 30);                               // a tenth more minutes, to the next half hour, never under 2 hours
    const nC = m * 2;
    return [
      { k: 'a', head: `${nA} workouts together`, last: ok && w > 0 ? `Last week the club did ${w}.` : '', title: `${nA} workouts this week`, metric: 'workouts', target: nA },
      { k: 'b', head: `${hoursWords(mB)} in the gym together`, last: ok && min > 0 ? `Last week the club trained ${A.fmtDur(min * 60000).replace(/ /g, '\u00a0')}.` : '', title: `${hoursWords(mB)} in the gym this week`, metric: 'minutes', target: mB },
      { k: 'c', head: 'Everyone trains twice', last: `That is ${nC} workouts for ${plural(m, 'member')}.`, title: 'Everyone trains twice this week', metric: 'workouts', target: nC },
    ];
  }
  const ideaIx = id => { const s = ideaStep[id], w = weekNo(); return (w + (s && s.w === w ? s.n : 0)) % 3; };           // "Another" counts for this week only
  function ideaHtml(d) {
    if (!wantIdea(d) || weekOff !== 0) return '';
    const id = d.club.id, tag = wkTag();
    if (!ideaPrev[id] || ideaPrev[id].tag !== tag) { const k = ccGet('prev', id, tag); if (k) ideaPrev[id] = Object.assign({ tag }, k); }
    const P = ideaPrev[id]; if (!P || P.tag !== tag) return '';                                // while last week is on its way, nothing yet
    const it = ideaList(d, id)[ideaIx(id)];
    return `<div class="card idea163" data-idea="${it.k}"><div class="k2">This week's idea</div><div class="title mt4">${esc(it.head)}</div>${it.last ? `<div class="small muted mt4">${esc(it.last)}</div>` : ''}
      <div class="row mt12"><button class="btn primary grow" data-act="ideaUse" data-id="${esc(id)}" aria-label="Use it, this week's idea">Use it</button><button class="btn grow" data-act="ideaNext" data-id="${esc(id)}" aria-label="Another idea">Another</button></div></div>`;
  }
  function loadClub(id, force) {
    const k = ckey(id), thisWeek = weekOff === 0;
    loadLifted(id, force);
    if (!force && Date.now() - (clubTry[k] || 0) < 12000) return;
    clubTry[k] = Date.now();
    const u0 = ccUid();
    C.clubs.get(id, weekStart(weekOff).toISOString(), weekStart(0).toISOString()).then(d => { if (ccUid() !== u0) return; clubData[k] = d; clubErr[k] = ''; if (thisWeek) { ccPut('club', id, d, wkTag()); if (wantIdea(d)) loadIdeaPrev(id); } if (onView('club', id)) soft(); })
      .catch(e => {
        if (ccUid() !== u0) return;
        if (/You are not in this club/i.test(e.message || '')) { delete clubData[k]; ccDrop(id); }       // 1.62: no longer a member: the page kept on the phone goes
        clubErr[k] = e.message; if (onView('club', id)) soft();
      });
  }
  // a club's data for the screen: what was loaded (this visit, or last time: kept on the phone) for the week that is showing
  function clubNow(id) {
    const k = ckey(id);
    if (!clubData[k] && weekOff === 0) { const c = ccGet('club', id, wkTag()); if (c) clubData[k] = c; }
    if (!liftData[id]) { const l = ccGet('lift', id, wkTag()); if (l) liftData[id] = l; }
    return clubData[k];
  }
  const refreshClub = id => { loadClub(id, true); clubListTry = 0; clubListAt = 0; };

  // what a club screen shows while its data is on the way: grey shapes of what is coming, instead of a word
  const SKEL = `<div class="skel" aria-label="Loading"><div class="sk card"><i class="w60"></i><i class="w90"></i><i class="w40"></i></div><div class="sk card"><i class="w50"></i><i class="w80"></i></div><div class="sk card"><i class="w70"></i><i class="w30"></i><i class="w90"></i></div></div>`;
  VIEWS.clubs = {
    refresh() { if (window.Posts171 && window.Posts171.on() && window.Posts171.tab() === 'posts') { window.Posts171.refresh(); loadLive(true); loadNews(true); return; } ACT.clubsRetry(); loadLive(true); },
    html() {
      const U = window.__calm !== false ? window.Use : null, gymU = !U || U.gym(), foodU = !!U && U.food() && !!window.ClubFood;
      let h = `<div class="top"><div class="grow"><h1>Clubs</h1><div class="sub">${gymU && foodU ? 'Train and eat well with friends' : foodU ? 'Eat well with friends' : 'Train with friends'}</div></div></div>`;
      if (!C.configured) return h + `<div class="empty"><div class="big">👥</div><h2>Not switched on yet</h2><p>Clubs need the GymDay server, which isn't connected in this version.</p></div>`;
      if (!C.signedIn()) return h + `<div class="empty"><div class="big">👥</div><h2>Train with friends</h2><p>Start a club, share its code, and see who trained this week. Clubs need an account.</p>
        <div class="mt16"><button class="btn primary" data-act="acctSignIn">Sign in</button></div></div>`;
      if (!C.profile()) return h + `<div class="card"><div class="title">One thing first</div><p class="small muted mt4">Choose the name your club mates will see.</p><button class="btn primary block mt12" data-act="clubNeedName">Choose a name</button></div>`;
      const tidyList = window.__calm !== false && !!clubList && clubList.length > 0;          // 1.48: with clubs, the clubs come first and the two buttons sit under them
      const startJoin = `<div class="row ${tidyList ? 'mt12 clubs-more' : 'mb12'}"><button class="btn ${tidyList ? '' : 'primary '}grow" data-act="clubNew">+ Start a club</button><button class="btn grow" data-act="clubJoin">Join with a code</button></div>`;
      if (!tidyList) h += startJoin;
      if (!clubListNow()) return h + (clubListErr ? `<div class="card"><p class="small muted">${esc(clubListErr)}</p><button class="btn block mt12" data-act="clubsRetry">Try again</button></div>` : SKEL);
      if (!clubList.length) return h + `<div class="empty"><div class="big">👥</div><h2>No clubs yet</h2><p>Start one and send the code to your friends, or join theirs with a code.</p></div>`;
      // 1.71: with posts, the tab has two parts: Posts, and My clubs (what the tab was before). What's new is behind the bell at the top
      const ps = window.Posts171 && window.Posts171.on() ? window.Posts171 : null;
      if (ps) { h = h.replace(/<\/div><\/div>$/, '</div>' + (window.New166 ? window.New166.tools(true).replace('<span class="top-tools">', '<span class="top-tools">' + ps.bell()) : '') + '</div>').replace(/<div class="sub">[^<]*<\/div>/, '') + ps.seg(); if (ps.tab() === 'posts') return h + ps.html(); }
      else h += newsCard();
      for (const c of clubList) {
        h += `<div class="card tap" data-act="clubOpen" data-id="${esc(c.id)}"><div class="row">${crest(c.id, c.name, c.logo_at, 'lg')}<div class="grow" style="min-width:0"><div class="title ellipsis">${esc(c.name)}</div>
          <div class="small muted mt4">${plural(c.members, 'member')}${c.is_owner ? ' · you run this club' : ''}</div>
          ${c.descr ? `<div class="xs dim ellipsis mt4">${esc(c.descr)}</div>` : ''}
          ${c.challenge ? `<div class="mt8"><span class="pill accent">⚑ ${esc(c.challenge)}</span></div>` : ''}${liveLine(c.id)}</div><span class="chev">›</span></div></div>`;
      }
      if (tidyList) h += startJoin;
      if (clubListErr) h += `<p class="xs dim">Showing what was loaded last. ${esc(clubListErr)}</p>`;
      return h;
    },
    mount() {
      if (!C.signedIn()) return;
      if (!C.profile()) { if (Date.now() - profTry > 12000) { profTry = Date.now(); C.loadProfile().then(p => { if (p && onView('clubs')) soft(); }).catch(() => { }); } return; }
      if (!clubList || Date.now() - clubListAt > 15000) loadClubs();
      loadLive(); loadNews(); if (news && unread()) A.later(newsSeen, 1500);
      if (window.Posts171 && window.Posts171.on() && clubList && clubList.length && window.Posts171.tab() === 'posts') window.Posts171.mount();          // 1.71
    }
  };
  ACT.clubsRetry = () => { clubListErr = ''; loadClubs(true); loadNews(true); A.rerender(); };
  ACT.clubNeedName = () => { auth.from = 'clubs'; A.go('name'); };
  // opening a club always fetches it fresh (what was loaded before is shown meanwhile, unless told to drop it)
  function openClub(id, drop) { weekOff = 0; clubTry[ckey(id)] = 0; if (drop) delete clubData[ckey(id)]; A.go('club', { id }); }
  ACT.clubOpen = el => openClub(el.dataset.id);
  ACT.clubNew = () => {
    A.openSheet(`<h2>Start a club</h2><p class="muted mb12">You get a code to send to your friends.</p>${A.fl({ id: 'clubNameIn', label: 'Club name', ph: 'e.g. 6am crew', attrs: 'maxlength="40" enterkeyhint="done" autocomplete="off"', cls: 'mb0' })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="clubNewBtn" data-act="clubNewSave">Start club</button></div>`,
      () => { const i = $('#clubNameIn'); i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.clubNewSave(); }); });
  };
  ACT.clubNewSave = async () => {
    const name = (($('#clubNameIn') || {}).value || '').trim(); if (!name) { A.fieldErr('clubNameIn', 'Give the club a name.'); return; }
    setBusy('clubNewBtn', true, 'Starting…');
    try {
      const c = await C.clubs.create(name);
      clubList = null; clubListTry = 0; A.closeSheet(); openClub(c.id, true);
      inviteSheet(c.name, c.code, true);
    } catch (e) { setBusy('clubNewBtn', false); showErr(e.message); }
  };
  ACT.clubJoin = () => {
    A.openSheet(`<h2>Join a club</h2><p class="muted mb12">Type the 6-character code your friend sent you.</p>${A.fl({ id: 'clubCodeIn', label: 'Club code', inCls: 'code', ph: 'ABC123', attrs: 'maxlength="12" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"', cls: 'mb0' })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="clubJoinBtn" data-act="clubJoinGo"${A.tok}>Join</button></div>`,
      () => { const i = $('#clubCodeIn'); i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.clubJoinGo(); }); });
  };
  ACT.clubJoinGo = async () => {
    const code = (($('#clubCodeIn') || {}).value || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (code.length < 4) { A.fieldErr('clubCodeIn', 'Type the code first.'); return; }
    setBusy('clubJoinBtn', true, 'Joining…');
    try {
      const r = await C.clubs.join(code);
      if (!r || !r.ok) { setBusy('clubJoinBtn', false); A.fieldErr('clubCodeIn', (r && r.error) || 'No club has that code.'); return; }
      clubList = null; clubListTry = 0; A.closeSheet(); openClub(r.id, true); toast('You joined ' + r.name);
    } catch (e) { setBusy('clubJoinBtn', false); showErr(e.message); }
  };
  function inviteSheet(name, code, fresh) {
    A.openSheet(`<h2>${fresh ? 'Club started 🎉' : 'Invite friends'}</h2>
      <p class="muted">${C.old ? 'Friends open GymDay, tap <b>Clubs → Join with a code</b>, and type:' : 'Send the invite link: tapping it opens GymDay and joins the club. The code works too, under <b>Clubs → Join with a code</b>:'}</p>
      <div class="codebox" id="clubCodeBox">${esc(code)}</div>
      <button class="btn primary block" data-act="clubShare" data-name="${esc(name)}" data-code="${esc(code)}">${C.old ? 'Share the code' : 'Share the invite link'}</button>
      <button class="btn block mt8" data-act="closeSheet">Done</button>`);
  }
  ACT.clubInvite = el => { const d = clubData[ckey(el.dataset.id)]; if (d) inviteSheet(d.club.name, d.club.code, false); };
  ACT.clubShare = async el => {
    const how = `In GymDay tap Clubs → Join with a code and type: ${el.dataset.code}`;
    const text = C.old ? `Join my GymDay club "${el.dataset.name}". ${how}`
      : `Join my GymDay club "${el.dataset.name}":\n${C.inviteLink(el.dataset.code)}\n\nIf the link doesn't open the app: ${how}`;
    try {
      if (S.isAndroid && window.Android.share) { window.Android.share(text); return; }
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); toast('Copied. Paste it to your friends.');
    } catch (e) { toast('Code: ' + el.dataset.code); }
  };
  // An invite link was tapped (gymday://join/CODE): ask, then join. Not signed in yet → remember it until they are.
  const cleanCode = c => String(c || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12);
  function joinAsk(code) {
    A.openSheet(`<h2>Join this club?</h2><p class="muted">You opened an invite with the code <b>${esc(code)}</b>.</p><div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="joinLinkNo">Not now</button><button class="btn primary grow" id="joinLinkBtn" data-act="joinLinkGo"${A.tok} data-code="${esc(code)}">Join</button></div>`);
  }
  window.onJoinLink = raw => {
    const code = cleanCode(raw); if (code.length < 4) return;
    if (!C.configured) { toast("This copy of GymDay isn't connected to the GymDay server."); return; }
    M.pendingJoin = code; S.saveMeta();
    if (C.signedIn() && C.profile()) { joinShown = code; joinAsk(code); }
    else toast('Sign in first. Then GymDay asks you to join the club.');
  };
  ACT.joinLinkNo = () => { delete M.pendingJoin; S.saveMeta(); A.closeSheet(); };
  ACT.joinLinkGo = async el => {
    setBusy('joinLinkBtn', true, 'Joining…');
    try {
      const r = await C.clubs.join(el.dataset.code);
      if (!r || !r.ok) { setBusy('joinLinkBtn', false); showErr((r && r.error) || 'No club has that code.'); return; }
      delete M.pendingJoin; S.saveMeta(); clubList = null; clubListTry = 0; A.closeSheet(); A.reset('clubs'); openClub(r.id, true); toast('You joined ' + r.name);
    } catch (e) { setBusy('joinLinkBtn', false); showErr(e.message); }
  };

  function challengeHtml(d) {
    const ch = d.challenge, idea = ideaHtml(d);
    if (!ch) return (d.club.is_owner ? `<div class="card"><div class="row"><div class="grow"><div class="title">No club challenge yet</div><div class="small muted mt4">Set a shared goal, like 30 workouts in 30 days.</div></div><button class="btn sm" data-act="clubChallenge" data-id="${esc(d.club.id)}">Set one</button></div></div>` : '') + idea;
    const now = Date.now(), st = new Date(ch.start).getTime(), en = new Date(ch.end).getTime(), day = 86400000;
    const total = +ch.total || 0, pct = Math.max(0, Math.min(100, (total / ch.target) * 100)), unit = ch.metric === 'minutes' ? 'minutes in the gym' : 'workouts';
    const left = now < st ? `starts in ${plural(Math.ceil((st - now) / day), 'day')}` : now >= en ? 'finished' : (en - now < day ? 'ends today' : `${plural(Math.ceil((en - now) / day), 'day')} left`);
    const tops = (ch.by || []).filter(x => +x.value > 0).slice(0, 3);
    return `<div class="card ch"><div class="row"><div class="grow" style="min-width:0"><div class="k2">Club challenge</div><div class="title ch-title">${esc(ch.title)}</div></div><span class="pill ${total >= ch.target ? 'green' : 'accent'}" style="margin:0">${total >= ch.target ? '🏆 done' : left}</span></div>
      <div class="meter"><div style="width:${pct}%"></div></div>
      <div class="row small"><span class="grow"><b>${total}</b> of ${ch.target} ${unit}</span><span class="muted xs">${dm(new Date(st))} – ${dm(new Date(en - 1))}</span></div>
      ${tops.length ? `<div class="xs muted mt8">${tops.map(x => `${esc(x.name)}${x.me ? ' (you)' : ''} ${x.value}`).join(' · ')}</div>` : `<div class="xs dim mt8">Nobody has added to it yet.</div>`}</div>` + idea;
  }
  const KINDS = [['clap', '👏'], ['fire', '🔥'], ['strong', '💪'], ['wow', '😮'], ['heart', '❤️']];
  // 1.64 (server v1.20): who reacted, who ate this too. The server sends up to 5 faces (`who`, `too`), only of people this person shares
  // a club with, newest first; the count can be more. A server before v1.20 sends none: nothing is drawn and the counts stay as before.
  const kindIcon = k => (KINDS.find(x => x[0] === k) || [k, ''])[1];
  function whoWords(list, total) {
    const names = list.map(x => (x.me ? 'You' : String(x.name || 'Someone'))), more = Math.max(0, total - names.length);
    if (names.length === 1 && !more) return names[0];
    if (names.length === 2 && !more) return `${names[0]} and ${names[1]}`;
    const head = names.slice(0, 2).join(', ');
    return `${head} and ${Math.max(1, total - Math.min(2, names.length))} more`;
  }
  // overlapping faces and the names; a tap anywhere on it opens the list (`act`/`data`). The names are the button (its spoken name
  // holds the words shown, as a11y.js wants); the faces' letters are not read out
  function whoLine(list, total, act, data, label) {
    const L = (Array.isArray(list) ? list : []).filter(x => x && x.user_id).slice(0, 5);
    if (!L.length || window.__v164 === false) return '';
    const n = Math.max(+total || 0, L.length), shown = L.slice(0, 4);
    const faces = shown.map(x => face(x.user_id, x.me ? 'You' : x.name, x.avatar_at)).join('') + (n > 4 ? `<span class="av more">+${n - 4}</span>` : '');
    const words = whoWords(L, n);
    return `<div class="who164" data-act="${act}" ${data}><span class="fstack162" aria-hidden="true">${faces}</span><button class="who164-t" data-act="${act}" ${data} aria-label="${esc(label + ': ' + words + '. Show who')}">${esc(words)}</button></div>`;
  }
  // the list in a sheet: each face, name and (for reactions) the reaction
  function whoList(list, total, kinds) {
    const L = (Array.isArray(list) ? list : []).filter(x => x && x.user_id).slice(0, 5), more = Math.max(0, (+total || 0) - L.length);
    return `<div class="who164-list">${L.map(x => `<div class="list-item">${face(x.user_id, x.me ? 'You' : x.name, x.avatar_at)}<div class="grow ellipsis">${esc(x.me ? 'You' : x.name || 'Someone')}</div>${kinds && x.kind ? `<span class="who164-k" aria-label="${esc(x.kind)}">${kindIcon(x.kind)}</span>` : ''}</div>`).join('')}</div>`
      + (more ? `<p class="xs muted mt8">and ${more} more${L.length < 5 ? ' you are not in a club with' : ''}</p>` : '');
  }
  const emo = k => (KINDS.find(x => x[0] === k) || KINDS[0])[1];
  const perKg = () => (D.settings.unit === 'lb' ? 0.45359237 : 1);                              // the server keeps kg; show this person's unit
  const big = kg => `${A.fmtBig((+kg || 0) / perKg())} ${A.unit()}`;                             // a total
  const wt = kg => `${A.fmtW(Math.round(((+kg || 0) / perKg()) * 10) / 10)} ${A.unit()}`;        // one lift
  // 1.48.1: "lifted" = the weight of every ticked set added up, reps never counted (server v1.10). An older server has only
  // volume (weight x reps), which is shown as before.
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const liftKg = (o, k, old) => (has(o, k) ? +o[k] || 0 : +(o && o[old]) || 0);
  const bigN = kg => A.fmtBig((+kg || 0) / perKg());                                              // a total, without the unit
  // a duration on a tile: breaks only between "1 h" and "4 min", never inside them
  const durV = ms => A.fmtDur(ms).replace(/(\d+ h)( )?/, '<span class="nw">$1</span>$2').replace(/(\d+ min)/, '<span class="nw">$1</span>');
  const isNew = d => !!d && d.winners !== undefined;                                             // the server has had the v1.5 setup
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const dayWord = t => { const n = Math.round((day0(t) - day0(Date.now())) / 86400000); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 && n < 7 ? 'on ' + DAYS[new Date(t).getDay()] : A.fmtDate(t); };
  const agoShort = at => { const m = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 60000)); return m < 1 ? 'now' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };
  let clubTab = 'home', boardBy = 'workouts';

  const BOARDS = [['workouts', 'Workouts'], ['volume', 'Weight lifted'], ['prs', 'Records'], ['streak', 'Streak'], ['improved', 'Most improved']];
  // 1.63 (spec 13): Most improved = this week's weight lifted against the person's own usual (server v1.17 gives every row base_lifted:
  // the average weight lifted in a week over the weeks with a workout among the 4 before, and base_weeks: how many those were, 0 to 4).
  // Ranked: 2 or more such weeks, a usual above 0 and something lifted this week. Shown values stop at +200%. The rest sit under them.
  const hasBase = d => !!d && Array.isArray(d.board) && d.board.some(b => has(b, 'base_lifted'));
  function improvedRows(d, id) {
    const rs = d.board.map(b => {
      const lifted = liftKg(b, 'lifted', 'volume'), base = +b.base_lifted || 0, bw = +b.base_weeks || 0, ok = bw >= 2 && base > 0 && lifted > 0;
      const pct = ok ? (lifted / base - 1) * 100 : 0;
      return { b, ok, pct, shown: ok ? Math.min(200, Math.round(pct)) : 0, why: ok ? '' : bw >= 2 && base > 0 ? 'none yet' : 'needs 2 weeks of lifting first' };
    });
    const byName = (x, y) => String(x.b.name).localeCompare(String(y.b.name));
    const top = rs.filter(r => r.ok).sort((x, y) => y.pct - x.pct || byName(x, y)), rest = rs.filter(r => !r.ok).sort(byName);
    const max = Math.max(1, ...top.map(r => r.shown));
    const row = (r, rk, val, width) => `<div class="board-row ${r.b.me ? 'me' : ''}" data-act="memberOpen" data-u="${esc(r.b.user_id)}" data-id="${esc(id)}"><div class="rk">${rk}</div>${face(r.b.user_id, r.b.name, r.b.avatar_at)}<div class="grow" style="min-width:0"><div class="row br-top"><span class="nm grow ellipsis">${esc(r.b.name)}${r.b.me ? ' <span class="dim">(you)</span>' : ''}</span><span class="xs muted br-val">${esc(val)}</span></div>
        <div class="bar"><div style="width:${width}%"></div></div></div></div>`;
    let rank = 0, prev = null, n = 0;
    return top.map(r => {
      n++; if (r.shown !== prev) { rank = n; prev = r.shown; }
      const v = r.shown;
      return row(r, rank, `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v)}% on ${r.b.me ? 'your' : 'their'} usual`, v > 0 ? (v / max) * 100 : 0);
    }).join('') + rest.map(r => row(r, '\u2013', r.why, 0)).join('');
  }
  function boardHtml(d, id) {
    const ws = weekStart(weekOff), we = new Date(ws); we.setDate(we.getDate() + 6);
    const imp = v163() && isNew(d) && hasBase(d), by = isNew(d) ? (boardBy === 'improved' && !imp ? 'workouts' : boardBy) : 'workouts';
    const val = b => +(by === 'workouts' ? b.workouts : by === 'volume' ? liftKg(b, 'lifted', 'volume') : by === 'prs' ? b.prs : b.streak) || 0;
    const label = b => {
      const n = val(b); if (!n) return by === 'workouts' ? 'none yet' : '';
      return by === 'workouts' ? `${plural(n, 'workout')} · ${A.fmtDur(+b.ms || 0)}` : by === 'volume' ? big(n) : by === 'prs' ? `🏆 ${plural(n, 'record')}` : `🔥 ${plural(n, 'week')} in a row`;
    };
    const list = by === 'workouts' ? d.board : d.board.slice().sort((a, b) => val(b) - val(a) || String(a.name).localeCompare(String(b.name)));
    const max = Math.max(1, ...list.map(val));
    let rank = 0, prev = null, shown = 0;
    const rows = by === 'improved' ? improvedRows(d, id) : list.map(b => {
      const n = val(b); shown++;
      if (n !== prev) { rank = shown; prev = n; }
      return `<div class="board-row ${b.me ? 'me' : ''}" ${isNew(d) ? `data-act="memberOpen" data-u="${esc(b.user_id)}" data-id="${esc(id)}"` : ''}><div class="rk">${n ? rank : '–'}</div>${face(b.user_id, b.name, b.avatar_at)}<div class="grow" style="min-width:0"><div class="row br-top"><span class="nm grow ellipsis">${esc(b.name)}${b.me ? ' <span class="dim">(you)</span>' : ''}</span><span class="xs muted br-val">${label(b)}</span></div>
        <div class="bar"><div style="width:${(n / max) * 100}%"></div></div></div></div>`;
    }).join('');
    const chips = isNew(d) ? `<div class="chips board-chips mt8" style="margin-bottom:0">${BOARDS.filter(x => x[0] !== 'improved' || imp).map(x => `<button class="chip ${by === x[0] ? 'on' : ''}" data-act="boardBy" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>` : '';
    const note = by === 'improved' ? `<div class="xs dim mt8">${weekOff === 0 ? "This week's" : "That week's"} weight lifted against each person's own average of the 4 weeks before. Everyone can win this one.</div>` : by === 'streak' ? `<div class="xs dim mt8">Weeks in a row with at least one workout, up to today.</div>` : by === 'workouts' ? '' : `<div class="xs dim mt8">${by === 'volume' ? (has(d.board[0], 'lifted') ? "The weight of every set, added up. Reps aren't counted." : 'Weight × reps of every set, added up.') : 'New personal records set in the week.'}</div>`;
    return `<div class="card"><div class="row"><div class="grow"><h3>${weekOff === 0 ? 'This week' : weekOff === -1 ? 'Last week' : 'Week of ' + dm(ws)}</h3><div class="xs dim">${dm(ws)} – ${dm(we)}</div></div>
      <button class="btn icon" data-act="clubWeek" data-id="${esc(id)}" data-d="-1" aria-label="Earlier week">‹</button><button class="btn icon" data-act="clubWeek" data-id="${esc(id)}" data-d="1" aria-label="Later week" ${weekOff >= 0 ? 'disabled' : ''}>›</button></div>
      ${chips}<div class="mt8">${rows}</div>${note}</div>`;
  }
  ACT.boardBy = el => { boardBy = el.dataset.v; A.rerender(); };
  // 1.48.1: what the club lifted together this week, this month and in all, and the person's own part of it
  function liftHtml(d, id) {
    const L = liftData[id]; if (!L || L.none || !L.total) return '';
    const t = L.total, me = (L.members || []).find(m => m.me), u = A.unit();
    const tile = (v, k) => `<div class="stat why" data-act="why" data-why="lift"><div class="v">${bigN(v)}</div><div class="k">${u} ${k}</div></div>`;
    const pc = (a, b) => (+b > 0 && +a > 0 ? ` (${Math.max(1, Math.round((+a / +b) * 100))}%)` : '');
    const mine = me ? `<div class="xs muted mt8">You: <b>${big(me.week)}</b> this week${pc(me.week, t.week)} · <b>${big(me.month)}</b> this month${pc(me.month, t.month)}</div>` : '';
    const old = +t.old > 0 ? `<div class="xs dim mt4">Workouts shared by an older GymDay count once that phone has the new one.</div>` : '';
    // 1.71: one small i for the three totals (one in each corner sat on the numbers); how many are in the club is at the top of the page
    const N6 = window.N166 && window.N166.on() ? window.N166 : null, hd = N6 ? `<button type="button" class="n-ib lift-i" data-act="why" data-why="lift" aria-label="How this is counted">${N6.ic('info', 20, 2)}</button>` : `<span class="xs dim">${plural(+t.people || d.members.length, 'member')}</span>`;
    return `<div class="card lift-card"><div class="row"><h3 class="grow">Lifted together</h3>${hd}</div>
      <div class="mstats mt8">${tile(t.week, 'this week')}${tile(t.month, 'this month')}${tile(t.all, 'in all')}</div>${window.Lifted171 ? window.Lifted171.club(+t.week || 0, +t.all || 0) : ''}${mine}${old}</div>`;
  }

  function reactHtml(f, i) {
    const rs = f.reactions || {};
    const counts = KINDS.filter(k => +rs[k[0]] > 0).map(k => `<span class="rxc ${f.mine === k[0] ? 'on' : ''}">${k[1]} ${+rs[k[0]]}</span>`).join('');
    const total = KINDS.reduce((a, k) => a + (+rs[k[0]] || 0), 0);
    return `${whoLine(f.who, total, 'whoOpen', `data-i="${i}"`, 'Reacted')}${counts}${f.me ? '' : `<button class="rxb ${f.mine ? 'on' : ''}" data-act="reactOpen" data-i="${i}">${f.mine ? 'Change' : '＋ React'}</button>`}<button class="rxb" data-act="commentsOpen" data-i="${i}">💬${+f.comments ? ' ' + (+f.comments) : ' Comment'}</button>`;
  }
  function feedHtml(d) {
    if (!d.feed.length) return `<div class="card"><p class="small muted">Nothing here yet. Finished workouts show up here, unless someone chose to share nothing.</p></div>`;
    const nw = isNew(d);
    return `<div class="card">` + d.feed.map((f, i) => {
      const t = new Date(f.started_at).getTime();
      const fl = liftKg(f, 'lifted', 'volume'), more = nw ? [(fl ? big(fl) + (has(f, 'lifted') ? ' lifted' : '') : ''), (+f.prs ? `🏆 ${plural(+f.prs, 'record')}` : '')].filter(Boolean).join(' · ') : '';
      const body = `<div data-act="feedOpen" data-i="${i}"><div class="small ellipsis"><b>${esc(f.name)}</b>${f.me ? ' <span class="dim">(you)</span>' : ''} · ${esc(f.day_name || 'Workout')}</div>
        <div class="xs muted">${A.fmtDate(t)} · ${A.fmtClock(t)}${+f.gym_ms > 0 || window.__v1651 === false ? ` · gym time ${A.fmtDur(+f.gym_ms || 0)}` : ''}</div>
        <div class="xs dim">${+f.set_count > 0 ? `${plural(f.ex_count, 'exercise')} · ${plural(f.set_count, 'set')}` : (it => (it ? esc(it.text) : plural(f.ex_count, 'exercise')))(f.detail && (f.detail.items || []).length === 1 ? f.detail.items[0] : null)}${more ? ' · ' + more : ''}${f.detail && +f.set_count > 0 ? ' · tap for the sets' : ''}</div></div>`;
      if (!nw) return `<div class="feed-item">${av(f.name)}<div class="grow" style="min-width:0">${body}</div>
        <button class="cheer ${f.cheered ? 'on' : ''}" data-act="cheer" data-i="${i}" aria-label="Cheer" ${f.me ? 'disabled' : ''}>👏${+f.cheers ? `<span>${f.cheers}</span>` : ''}</button></div>`;
      return `<div class="feed-item v2"><span data-act="memberOpen" data-u="${esc(f.owner_id)}" data-id="${esc(d.club.id)}">${face(f.owner_id, f.name, f.avatar_at)}</span><div class="grow" style="min-width:0">${body}<div class="rx" id="rx${i}">${reactHtml(f, i)}</div></div></div>`;
    }).join('') + `</div>`;
  }
  function plansHtml(d, id) {
    const rows = (d.plans || []).filter(p => !gone162.has(p.id)).map(p => {
      const t = new Date(p.at).getTime(), others = (p.going || []).filter(g => g.user_id !== p.user_id);
      return `<div class="plan">${face(p.user_id, p.name, p.avatar_at)}<div class="grow" style="min-width:0"><div class="small"><b>${esc(p.name)}</b>${p.me ? ' <span class="dim">(you)</span>' : ''} · ${dayWord(t)}, ${A.fmtClock(t)}</div>
        ${p.note ? `<div class="xs muted ellipsis">${esc(p.note)}</div>` : ''}<div class="xs dim">${others.length ? 'Coming too: ' + others.map(g => esc(g.name) + (g.me ? ' (you)' : '')).join(', ') : 'Nobody else yet'}</div></div>
        ${p.me ? `<button class="btn sm ghost" data-act="planDel" data-p="${esc(p.id)}" data-id="${esc(id)}">Take down</button>`
          : `<button class="btn sm ${p.in ? '' : 'primary'}" data-act="planJoin" data-p="${esc(p.id)}" data-id="${esc(id)}" data-on="${p.in ? 0 : 1}">${p.in ? "I'm out" : "I'm in"}</button>`}</div>`;
    }).join('');
    return `<div class="card"><div class="row"><div class="grow"><h3>Going to the gym</h3>${rows ? '' : `<div class="xs dim mt4">Say when you're going, so a club mate can come along.</div>`}</div><button class="btn sm" data-act="planNew" data-id="${esc(id)}">I'm going</button></div>${rows ? `<div class="mt8">${rows}</div>` : ''}</div>`;
  }
  function winnerHtml(d) {
    const w = (d.winners || [])[0]; if (!w || weekOff !== 0 || Math.abs(new Date(w.week).getTime() - weekStart(-1).getTime()) > 7200000) return '';
    return `<div class="card win" data-act="clubTab" data-v="trophies"><span class="big">🏆</span><div class="grow"><div class="k2">Last week's winner</div><div class="title ellipsis">${esc(w.name)}${w.me ? ' (you)' : ''}</div><div class="xs muted">${plural(+w.workouts, 'workout')} · ${A.fmtDur(+w.ms || 0)} in the gym</div></div><span class="chev">›</span></div>`;
  }
  function recordsHtml(d) {
    const rs = d.records || [];
    if (!rs.length) return `<div class="empty"><div class="big">🏅</div><h2>No club records yet</h2><p>The heaviest lift on each exercise shows here, for members who share <b>Everything</b> (Settings → Account → What club mates see).</p></div>`;
    const medal = ['🥇', '🥈', '🥉'];
    return rs.map(r => {
      const ex = S.getEx(r.ex), name = ex ? ex.name : (r.name || 'Exercise');
      return `<div class="card"><div class="title ellipsis">${esc(name)}</div>${r.top.slice(0, 5).map((t, i) => `<div class="rec-row ${t.me ? 'me' : ''}"><span class="md">${medal[i] || (i + 1)}</span><span class="grow ellipsis">${esc(t.name)}${t.me ? ' <span class="dim">(you)</span>' : ''}</span><b>${wt(t.w)}</b>${+t.reps ? `<span class="xs muted">× ${+t.reps}</span>` : ''}</div>`).join('')}</div>`;
    }).join('') + `<p class="xs dim">Only members who share Everything are listed.</p>`;
  }
  function daysHtml(d, id) {
    let h = `<button class="btn primary block mb12" data-act="dayShare" data-id="${esc(id)}">Share one of my days</button>`;
    if (!(d.days || []).length) return h + `<div class="empty"><div class="big">📋</div><h2>No shared days yet</h2><p>Put one of your days here and club mates can copy it into their own list.</p></div>`;
    return h + d.days.map((x, i) => `<div class="card"><div class="row" data-act="dayPeek" data-i="${i}"><div class="grow" style="min-width:0"><div class="title ellipsis">${esc(x.name)}</div><div class="small muted mt4">${plural((x.items || []).length, 'exercise')} · from ${esc(x.by)}${x.me ? ' (you)' : ''}</div></div><span class="chev">›</span></div>
      <div class="row mt12">${x.me || d.club.is_owner ? `<button class="btn grow" data-act="dayDown" data-d="${esc(x.id)}" data-id="${esc(id)}">Take down</button>` : ''}${x.me ? '' : `<button class="btn primary grow" data-act="dayCopy" data-i="${i}">Copy to my days</button>`}</div></div>`).join('');
  }
  function trophiesHtml(d) {
    const ws = d.winners || [];
    if (!ws.length) return `<div class="empty"><div class="big">🏆</div><h2>No trophies yet</h2><p>Whoever trains the most in a week wins it: most workouts, then most time in the gym. The first trophy is handed out when this week ends.</p></div>`;
    const shelf = d.members.filter(m => +m.wins > 0).sort((a, b) => b.wins - a.wins || String(a.name).localeCompare(String(b.name)));
    return `<div class="card"><h3>Trophy shelf</h3><div class="xs dim">The last 12 weeks</div><div class="mt8">${shelf.map(m => `<div class="list-item" data-act="memberOpen" data-u="${esc(m.user_id)}" data-id="${esc(d.club.id)}">${face(m.user_id, m.name, m.avatar_at)}<div class="grow ellipsis small" style="font-weight:600">${esc(m.name)}${m.me ? ' <span class="dim">(you)</span>' : ''}</div><div>${'🏆'.repeat(Math.min(+m.wins, 6))}${+m.wins > 6 ? ' ×' + m.wins : ''}</div></div>`).join('')}</div></div>
      <div class="card"><h3>Week by week</h3><div class="mt8">${ws.map(w => { const s = new Date(w.week), e = new Date(s); e.setDate(e.getDate() + 6);
        return `<div class="list-item"><div class="grow"><div class="small" style="font-weight:600">🏆 ${esc(w.name)}${w.me ? ' <span class="dim">(you)</span>' : ''}</div><div class="xs muted">${dm(s)} – ${dm(e)}</div></div><div class="xs muted">${plural(+w.workouts, 'workout')}</div></div>`; }).join('')}</div></div>
      <p class="xs dim">Most workouts in the week wins; a tie goes to whoever spent longer in the gym.</p>`;
  }
  // ---- club chat: a simple message board. Only the list is repainted when messages arrive, so typing is never interrupted.
  let chatData = {}, chatDraft = {};
  // the chat of a club: what was loaded (this visit, or last time: the last 30 messages kept on the phone)
  function chatNow(id) {
    if (!chatData[id]) { const c = ccGet('chat', id); if (c && Array.isArray(c.list)) chatData[id] = { list: c.list, more: !!c.more, err: '' }; }
    return chatData[id];
  }
  // 1.62: a message that was sent and has not been confirmed yet is shown at the end at once (dimmed), and goes when the server's list has it
  let chatPend = {}, chatSeq = 0;
  const gone162 = new Set();             // 1.62: your own messages and comments that are hidden while their Undo is on (the server is told when it ends)
  const stk = b => (window.FunClub178 ? window.FunClub178.sticker(b) : '');          // 1.78 (74): one emoji of the set, in Fun mode
  function chatRows(id) {
    const c = chatNow(id);
    if (!c && !(chatPend[id] || []).length) return A.skel ? A.skel(3) : `<p class="small muted">Loading…</p>`;          // 1.33 (31): placeholders, not a blank
    if (c && c.none) return `<p class="small muted">Chat arrives with the next update of the GymDay server.</p>`;
    const sf = window.Safety, base = c ? c.list.filter(m => !gone162.has(m.id)) : [];
    // a pending message the server's list already has (a refresh came in before the answer to the send) is not shown twice
    const have = t => base.filter(m => m.me && m.body === t.body).length > (t.had || 0);
    const pend = (chatPend[id] || []).filter(t => !have(t));
    if (c && c.err && !c.list.length && !pend.length) return `<p class="small muted">${esc(c.err)}</p>`;
    if (!base.length && !pend.length) return `<p class="small muted">No messages yet. Say hello to the club.</p>`;
    let day = '';
    const shown = (sf ? base.filter(m => !sf.isBlocked(m.user_id) && !(sf.away && sf.away(m.id))) : base).concat(pend);      // 1.30: blocked people's messages are not shown
    return (c && c.more ? `<button class="btn sm ghost block" data-act="chatEarlier" data-id="${esc(id)}">Earlier messages</button>` : '') + shown.map(m => {
      const t = new Date(m.at).getTime(), d = A.fmtDate(t), head = d !== day ? `<div class="msg-day">${d}</div>` : ''; day = d;
      return `${head}<div class="msg ${m.me ? 'me' : ''}${m.pending ? ' pending' : ''}">${m.me ? '' : face(m.user_id, m.name, m.avatar_at)}<div class="bub${stk(m.body) ? ' stk8-m' : ''}">${m.me ? '' : `<div class="who">${esc(m.name)}</div>`}<div class="txt">${stk(m.body) || esc(sf ? sf.clean(m.body) : m.body)}</div><div class="when">${m.pending ? 'sending…' : A.fmtClock(t)}${m.can_delete ? ` · <span data-act="chatDel" data-m="${esc(m.id)}" data-id="${esc(id)}">delete</span>` : ''}${!m.me && sf ? ' · ' + sf.msgLink('message', m, id) : ''}</div></div></div>`;
    }).join('');
  }
  function paintChat(id, toEnd) {
    const b = $('#chatList'); if (!b || b.dataset.id !== id) return;
    const atEnd = b.scrollHeight - b.scrollTop - b.clientHeight < 60;
    b.innerHTML = chatRows(id); if (toEnd || atEnd) b.scrollTop = b.scrollHeight;
  }
  function setChat(id, r, keepOlder) {
    const old = chatData[id], fresh = (r && r.messages) || [];
    if (keepOlder && old && old.list.length && fresh.length) {             // keep earlier pages that were already loaded
      const first = fresh[0].at, older = old.list.filter(m => m.at < first);
      chatData[id] = { list: older.concat(fresh), more: older.length ? old.more : !!r.more, err: '' };
    } else chatData[id] = { list: fresh, more: !!(r && r.more), err: '' };
    const c = chatData[id]; if (c.list.length) ccPut('chat', id, { list: c.list.slice(-30), more: !!c.more || c.list.length > 30 });
  }
  function loadChat(id, toEnd) {
    const u0 = ccUid();
    C.clubs.chat(id).then(r => { if (ccUid() !== u0) return; const had = !!chatNow(id); setChat(id, r, true); paintChat(id, toEnd || !had); })
      .catch(e => { if (ccUid() !== u0) return; if (e.code === 'PGRST202') chatData[id] = { list: [], none: true }; else if (chatData[id]) chatData[id].err = e.message; else chatData[id] = { list: [], more: false, err: e.message }; paintChat(id); });
  }
  function chatHtml(id) {
    return `<div class="card chat"><div id="chatList" class="chat-list" data-id="${esc(id)}">${chatRows(id)}</div>
      <div class="row mt12">${window.FunClub178 ? window.FunClub178.button(id) : ''}<input class="input grow" id="chatIn" maxlength="500" placeholder="${window.FunClub178 && window.Fun178.on() ? 'Message' : 'Message the club'}" enterkeyhint="send" autocomplete="off" value="${esc(chatDraft[id] || '')}" data-id="${esc(id)}"><button class="btn primary" id="chatBtn" data-act="chatSend" data-id="${esc(id)}">Send</button></div>
      <div class="auth-err hidden mt8" id="authErr"></div></div>`;
  }
  document.addEventListener('input', e => { const t = e.target; if (t && t.id === 'chatIn') chatDraft[t.dataset.id] = t.value; });
  document.addEventListener('keydown', e => { const t = e.target; if (t && t.id === 'chatIn' && e.key === 'Enter') ACT.chatSend({ dataset: { id: t.dataset.id } }); });
  ACT.chatSend = async el => {
    const id = el.dataset.id, inp = $('#chatIn'), body = ((inp || {}).value || '').trim();
    if (!body) { if (!(chatPend[id] || []).length) showErr('Write something first.'); return; }
    // 1.62: paint first. The message is in the chat at once and the box is empty again; the server's answer replaces it, and if the
    // server refuses, the words go back into the box with the reason
    const me = C.user() || {}, c0 = chatNow(id), prof = C.profile() || {};
    const tmp = { id: 'tmp' + (++chatSeq), me: true, pending: true, user_id: me.id, name: prof.name || 'You', body, at: new Date().toISOString(), had: c0 ? c0.list.filter(m => m.me && m.body === body).length : 0 };
    (chatPend[id] || (chatPend[id] = [])).push(tmp);
    chatDraft[id] = ''; if (inp) inp.value = ''; const eb = $('#authErr'); if (eb) eb.classList.add('hidden');
    paintChat(id, true);
    try { const r = await C.clubs.chatSend(id, body); chatPend[id] = (chatPend[id] || []).filter(x => x !== tmp); setChat(id, r, true); paintChat(id, true); }
    catch (e) {
      chatPend[id] = (chatPend[id] || []).filter(x => x !== tmp); paintChat(id);
      const back = $('#chatIn'); if (back && back.dataset.id === id && !back.value) { back.value = body; chatDraft[id] = body; }
      showErr(e.message);
    }
  };
  // 1.62 (12): your own message goes at once with an Undo; the server is told when the Undo is over
  ACT.chatDel = el => {
    const cid = el.dataset.id, mid = el.dataset.m;
    window.Motion.later('Message removed', () => { gone162.add(mid); paintChat(cid); }, () => { gone162.delete(mid); paintChat(cid); },
      async () => { try { setChat(cid, await C.clubs.chatDelete(mid), true); const c = chatData[cid]; if (c) c.list = c.list.filter(m => m.id !== mid); gone162.delete(mid); paintChat(cid); } catch (e) { gone162.delete(mid); paintChat(cid); throw e; } });
  };
  ACT.chatRefresh = el => loadChat(el.dataset.id);
  ACT.chatEarlier = async el => {
    const id = el.dataset.id, c = chatData[id]; if (!c || !c.list.length) return; el.disabled = true;
    try { const r = await C.clubs.chat(id, c.list[0].at), b = $('#chatList'), h0 = b ? b.scrollHeight : 0; c.list = (r.messages || []).concat(c.list); c.more = !!r.more; paintChat(id); if (b) b.scrollTop = b.scrollHeight - h0; }
    catch (e) { el.disabled = false; (A.failToast ? A.failToast(e, () => ACT.chatEarlier(el)) : toast(e.message)); }
  };
  const TABS = [['home', 'Club'], ['chat', 'Chat'], ['records', 'Records'], ['days', 'Days'], ['trophies', 'Trophies']];
  // 1.48: the club page has two main parts, Workouts and Food, and the chat. What was a row of five chips is now inside Workouts.
  const GYM_TABS = [['home', 'This week'], ['records', 'Records'], ['days', 'Days'], ['trophies', 'Trophies']];
  const MAIN_IC = {
    gym: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
    food: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5v7a2.5 2.5 0 0 0 5 0v-7M9.5 3.5V20.5M17 20.5v-17c-2 1-3.2 3.4-3.2 6.4 0 2 1.2 3.1 3.2 3.1"/></svg>',
    chat: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.4A7.5 7.5 0 1 1 20 11.5z"/></svg>',
  };
  const twoParts = () => window.__calm !== false && !!window.ClubFood;
  const useGym = () => !window.Use || window.Use.gym(), useFood = () => !window.Use || window.Use.food();
  // which part is showing: food only opens on Food; a part that is switched off is never shown
  function partOf(tab) {
    if (tab === 'chat') return 'chat';
    if (tab === 'food') return useFood() ? 'food' : 'gym';
    return useGym() ? 'gym' : useFood() ? 'food' : 'gym';
  }
  VIEWS.club = {
    refresh(p) { ACT.clubRetry({ dataset: { id: p.id } }); loadLive(true); if (clubTab === 'chat') loadChat(p.id); if (window.ClubFood && twoParts() && partOf(clubTab) === 'food') window.ClubFood.reload(p.id); },
    html({ id }) {
      const d = clubNow(id), known = (clubList || []).find(c => c.id === id), err = clubErr[ckey(id)];
      const name = d ? d.club.name : known ? known.name : 'Club';
      let h = `<div class="top"><button class="back" data-act="back">‹</button>${d && +d.club.logo_at ? crest(id, name, d.club.logo_at) : ''}<div class="grow" style="min-width:0"><h1 class="ellipsis" style="font-size:22px">${esc(name)}</h1>
        <div class="sub">${d ? plural(d.members.length, 'member') + (d.club.is_owner ? ' · you run it' : '') : err ? '&nbsp;' : '<span class="skel-sub" role="img" aria-label="Loading"></span>'}</div></div>
        ${d ? `<button class="btn sm primary" data-act="clubInvite" data-id="${esc(id)}">Invite</button><button class="btn icon" data-act="clubMenu" data-id="${esc(id)}" aria-label="More">⋯</button>` : ''}</div>`;
      if (!d) return h + (err ? `<div class="card"><p class="small muted">${esc(err)}</p><button class="btn block mt12" data-act="clubRetry" data-id="${esc(id)}">Try again</button></div>` : SKEL);
      const nw = isNew(d), two = nw && twoParts(), part = two ? partOf(clubTab) : '';
      const tab = !nw ? 'home' : !two ? clubTab : part === 'food' ? 'food' : part === 'chat' ? 'chat' : clubTab === 'food' ? 'home' : clubTab;
      if (two) {
        const segs = [useGym() ? ['home', 'gym', 'Workouts'] : null, useFood() ? ['food', 'food', 'Food'] : null, ['chat', 'chat', 'Chat']].filter(Boolean);
        h += `<div class="club-main" role="tablist" aria-label="Parts of this club">${segs.map(x => `<button class="cm-seg ${part === x[1] ? 'on' : ''}" role="tab" aria-selected="${part === x[1]}" data-act="clubTab" data-v="${x[0]}">${MAIN_IC[x[1]]}<span>${x[2]}</span></button>`).join('')}</div>`;
        if (part === 'gym') h += `<div class="chips club-sub" role="tablist" aria-label="Workouts in this club">${GYM_TABS.map(x => `<button class="chip ${tab === x[0] ? 'on' : ''}" role="tab" aria-selected="${tab === x[0]}" data-act="clubTab" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
      }
      else if (nw) h += `<div class="chips">${TABS.map(x => `<button class="chip ${tab === x[0] ? 'on' : ''}" data-act="clubTab" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
      if (tab === 'food') h += window.ClubFood.html(id, d.members.length);
      else if (tab === 'chat') h += chatHtml(id);
      else if (tab === 'records') h += recordsHtml(d);
      else if (tab === 'days') h += daysHtml(d, id);
      else if (tab === 'trophies') h += trophiesHtml(d);
      else {
        if (d.club.descr) h += `<p class="small muted mb12" style="white-space:pre-wrap">${esc(d.club.descr)}</p>`;
        const p = C.profile();
        if (p && p.share === 'none') h += `<div class="card"><p class="small muted">You're sharing nothing with clubs, so your workouts don't count here. Change it in Settings → Account.</p></div>`;
        h += liveStrip(id) + (nw && window.Posts171 && window.Posts171.on() ? window.Posts171.clubLink(d) : '') + (nw ? plansHtml(d, id) : '') + challengeHtml(d) + (nw ? winnerHtml(d) : '') + (nw ? liftHtml(d, id) : '') + boardHtml(d, id) + (window.Posts171 && window.Posts171.on() ? '' : `<h3 class="mt16 mb8">Latest from the club</h3>` + feedHtml(d));
      }
      if (err) h += `<p class="xs dim">Showing what was loaded last. ${esc(err)}</p>`;
      return h;
    },
    mount({ id }) {
      loadClub(id); A.later(() => { if (!document.hidden) loadClub(id); }, 45000, true);       // stays fresh while it is open
      loadLive(); A.later(() => { if (!document.hidden) loadLive(true); }, 60000, true);
      if (clubTab === 'chat') { const b = $('#chatList'); if (b) b.scrollTop = b.scrollHeight; loadChat(id); A.later(() => { if (!document.hidden && clubTab === 'chat') loadChat(id); }, 12000, true); }
      if (twoParts() && partOf(clubTab) === 'food' && clubData[ckey(id)] && isNew(clubData[ckey(id)])) window.ClubFood.mount(id);
    },
    leave() { weekOff = 0; clubTab = 'home'; boardBy = 'workouts'; if (window.ClubFood) window.ClubFood.leave(); }
  };
  ACT.clubTab = el => { clubTab = el.dataset.v; window.scrollTo(0, 0); A.rerender(); };
  ACT.clubRetry = el => { clubErr[ckey(el.dataset.id)] = ''; loadClub(el.dataset.id, true); A.rerender(); };
  ACT.clubWeek = el => { weekOff = Math.min(0, weekOff + (+el.dataset.d)); clubTab = 'home'; clubTry[ckey(el.dataset.id)] = 0; A.rerender(); };
  const curClub = () => { const t = A.top(); return t.name === 'club' ? clubData[ckey(t.params.id)] : null; };
  ACT.feedOpen = el => {
    const d = curClub(), f = d && d.feed[+el.dataset.i]; if (!f || !f.detail || !(f.detail.items || []).length) return;
    A.openSheet(`<h2>${esc(f.name)} · ${esc(f.day_name || 'Workout')}</h2><div class="card" style="background:var(--bg3)">${f.detail.items.map(x => `<div class="list-item"><div class="grow small" style="font-weight:600">${esc(x.name)}</div><div class="small muted" style="text-align:right">${esc(x.text)}</div></div>`).join('')}</div>
      ${ACT.copyWorkout ? `<button class="btn primary block mb8" data-act="copyWorkout" data-i="${esc(el.dataset.i)}">Do this workout</button>` : ''}<button class="btn block" data-act="closeSheet">Close</button>`);
  };
  ACT.cheer = async el => {                    // only on a server that has not had the v1.5 setup
    const d = curClub(), f = d && d.feed[+el.dataset.i]; if (!f || f.me || f.busy) return;
    const was = { c: f.cheered, n: +f.cheers || 0 };
    const paint = () => { el.classList.toggle('on', !!f.cheered); el.innerHTML = '👏' + (+f.cheers ? `<span>${f.cheers}</span>` : ''); };
    f.busy = true; f.cheered = !was.c; f.cheers = Math.max(0, was.n + (f.cheered ? 1 : -1)); paint();
    try { const r = await C.clubs.cheer(f.owner_id, f.id, f.cheered); f.cheers = +r.cheers || 0; f.cheered = !!r.cheered; }
    catch (e) { f.cheered = was.c; f.cheers = was.n; toast(e.message); }
    f.busy = false; if (document.body.contains(el)) paint();
  };
  // ---- 1.64: who reacted to a workout
  ACT.whoOpen = el => {
    const d = curClub(), f = d && d.feed[+el.dataset.i]; if (!f) return;
    const rs = f.reactions || {}, total = KINDS.reduce((a, k) => a + (+rs[k[0]] || 0), 0);
    A.openSheet(`<h2>Reacted to ${f.me ? 'your' : esc(f.name) + '’s'} workout</h2>${whoList(f.who, total, true)}<button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  // ---- reactions: one per person per workout
  ACT.reactOpen = el => {
    const d = curClub(), f = d && d.feed[+el.dataset.i]; if (!f || f.me) return;
    A.openSheet(`<h2>React to ${esc(f.name)}'s workout</h2><div class="rxpick">${KINDS.map(k => `<button class="${f.mine === k[0] ? 'on' : ''}" data-act="reactSet" data-i="${el.dataset.i}" data-k="${k[0]}" aria-label="${k[0]}">${k[1]}</button>`).join('')}</div>
      ${f.mine ? `<button class="btn block mt12" data-act="reactSet" data-i="${el.dataset.i}" data-k="">Take my reaction away</button>` : ''}<button class="btn block mt8" data-act="closeSheet">Cancel</button>`);
  };
  ACT.reactSet = async el => {
    const d = curClub(), i = +el.dataset.i, f = d && d.feed[i]; if (!f || f.busy) return;
    const k = el.dataset.k || null; A.closeSheet(); f.busy = true;
    // 1.62: paint first. The new reaction shows at once; the server's answer replaces it, and a refusal puts the old one back
    const was = { r: Object.assign({}, f.reactions || {}), m: f.mine || null, n: f.cheers, c: f.cheered };
    const next = Object.assign({}, was.r);
    if (was.m && +next[was.m] > 0) next[was.m] = +next[was.m] - 1;
    if (k) next[k] = (+next[k] || 0) + 1;
    f.reactions = next; f.mine = k;
    const paint = () => { const box = $('#rx' + i); if (box && curClub() === d) box.innerHTML = reactHtml(f, i); };
    paint();
    try { const r = await C.clubs.react(f.owner_id, f.id, k); f.reactions = r.reactions || {}; f.mine = r.mine || null; f.cheers = +r.cheers || 0; f.cheered = !!r.cheered; if (Array.isArray(r.who)) f.who = r.who; }
    catch (e) { f.reactions = was.r; f.mine = was.m; f.cheers = was.n; f.cheered = was.c; (A.failToast ? A.failToast(e, () => ACT.reactSet(el)) : toast(e.message)); }
    f.busy = false; paint();
  };
  // ---- comments
  let cmt = null;      // the workout whose comments are open: { f, list, err }
  function commentsBody() {
    if (!cmt) return '';
    if (cmt.err) return `<p class="small muted">${esc(cmt.err)}</p>`;
    const pend = cmt.pend || [];                                                  // 1.62: sent, not confirmed yet: shown at the end, dimmed
    if (!cmt.list && !pend.length) return A.skel ? A.skel(2) : `<p class="small muted">Loading…</p>`;
    if (!(cmt.list || []).length && !pend.length) return `<p class="small muted">No comments yet.</p>`;
    const sf = window.Safety;
    const shown = (cmt.list || []).concat(pend).filter(c => !(sf && (sf.isBlocked(c.user_id) || (sf.away && sf.away(c.id)))) && !gone162.has(c.id));
    if (!shown.length) return `<p class="small muted">No comments yet.</p>`;
    return shown.map(c => { const t = new Date(c.at).getTime();
      return `<div class="cm${c.pending ? ' pending' : ''}">${face(c.user_id, c.name, c.avatar_at)}<div class="grow" style="min-width:0"><div class="xs muted"><b>${esc(c.name)}</b>${c.me ? ' (you)' : ''} · ${c.pending ? 'sending…' : `${A.fmtDate(t)}, ${A.fmtClock(t)}`}</div><div class="small cm-b">${esc(sf ? sf.clean(c.body) : c.body)}</div></div>${!c.me && sf ? `<button class="btn icon ghost" data-act="ugcReport" data-k="comment" data-m="${esc(c.id)}" data-u="${esc(c.user_id)}" data-n="${esc(c.name)}" data-b="${esc(String(c.body || '').slice(0, 300))}" aria-label="Report this comment">⚑</button>` : ''}${c.can_delete ? `<button class="btn icon ghost" data-act="commentDel" data-c="${esc(c.id)}" aria-label="Delete this comment">✕</button>` : ''}</div>`; }).join('');
  }
  const paintComments = () => { const b = $('#cmList'); if (b) { b.innerHTML = commentsBody(); b.scrollTop = b.scrollHeight; } };
  function setComments(f, l) { if (!cmt || cmt.f !== f) return; cmt.list = l || []; cmt.got = true; cmt.err = ''; f.comments = cmt.list.length; paintComments(); }
  ACT.commentsOpen = el => { const d = curClub(), f = d && d.feed[+el.dataset.i]; if (f) openComments(f, () => { if (onView('club')) A.rerender(); }); };
  // 1.71: the same sheet for a post (posts171.js); done gets the comments as they are when it closes
  function openComments(f, done) {
    cmt = { f, list: null, err: '' };
    A.openSheet(`<h2>${esc(f.name)} · ${esc(f.day_name || 'Workout')}</h2><div id="cmList" class="cm-list">${commentsBody()}</div>
      <div class="row mt12"><input class="input grow" id="cmIn" maxlength="300" placeholder="Write a comment" enterkeyhint="send" autocomplete="off"><button class="btn primary" id="cmBtn" data-act="commentSend">Send</button></div>
      <div class="auth-err hidden" id="authErr"></div><button class="btn block mt12" data-act="closeSheet">Close</button>`,
      () => { $('#cmIn').addEventListener('keydown', e => { if (e.key === 'Enter') ACT.commentSend(); }); },
      () => { const l = cmt && cmt.f === f && cmt.got ? cmt.list : null; cmt = null; if (done) done(l); });
    C.clubs.comments(f.owner_id, f.id).then(l => setComments(f, l)).catch(e => { if (cmt && cmt.f === f) { cmt.err = e.message; paintComments(); } });
  };
  ACT.commentSend = async () => {
    if (!cmt) return; const f = cmt.f, inp = $('#cmIn'), body = ((inp || {}).value || '').trim();
    if (!body) { if (!(cmt.pend || []).length) showErr('Write something first.'); return; }
    // 1.62: paint first, as for the chat: the comment is in the list at once; the server's list replaces it; a refusal puts the words back
    const me = C.user() || {}, prof = C.profile() || {};
    const tmp = { id: 'tmp' + (++chatSeq), me: true, pending: true, user_id: me.id, name: prof.name || 'You', body, at: new Date().toISOString() };
    (cmt.pend || (cmt.pend = [])).push(tmp); inp.value = ''; const eb = $('#authErr'); if (eb) eb.classList.add('hidden'); paintComments();
    try { const l = await C.clubs.comment(f.owner_id, f.id, body); if (cmt && cmt.f === f) { cmt.pend = (cmt.pend || []).filter(x => x !== tmp); setComments(f, l); } }
    catch (e) {
      if (cmt && cmt.f === f) { cmt.pend = (cmt.pend || []).filter(x => x !== tmp); paintComments(); const back = $('#cmIn'); if (back && !back.value) back.value = body; }
      showErr(e.message);
    }
  };
  ACT.commentDel = el => {
    if (!cmt) return; const f = cmt.f, cid = el.dataset.c;
    window.Motion.later('Comment removed', () => { gone162.add(cid); paintComments(); }, () => { gone162.delete(cid); paintComments(); },
      async () => { try { const l = await C.clubs.deleteComment(cid); gone162.delete(cid); setComments(f, l); } catch (e) { gone162.delete(cid); paintComments(); throw e; } });
  };
  // ---- "going to the gym" posts
  ACT.planNew = el => {
    const now = new Date(), def = new Date(now.getTime() + 3600000); def.setMinutes(def.getMinutes() < 30 ? 30 : 60, 0, 0);
    const first = day0(def) > day0(now) ? 1 : 0, p2 = n => String(n).padStart(2, '0');
    const opts = [0, 1, 2, 3, 4, 5, 6].map(n => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n); return `<option value="${n}" ${n === first ? 'selected' : ''}>${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : DAYS[x.getDay()] + ', ' + dm(x)}</option>`; }).join('');
    A.openSheet(`<h2>I'm going to the gym</h2><p class="muted mb12">Your club mates see this and can say they're coming too.</p>
      <div class="row fl-row"><div class="grow">${A.fl({ id: 'plDay', label: 'Day', kind: 'select', options: opts })}</div><div class="grow">${A.fl({ id: 'plTime', label: 'Time', kind: 'time', value: `${p2(def.getHours())}:${p2(def.getMinutes())}` })}</div></div>
      ${A.fl({ id: 'plNote', label: 'Note (optional)', ph: 'e.g. Legs', attrs: 'maxlength="120" autocomplete="off"' })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="plBtn" data-act="planSave" data-id="${esc(el.dataset.id)}">Post</button></div>`);
  };
  ACT.planSave = el => {
    const id = el.dataset.id, n = +$('#plDay').value || 0, tm = String($('#plTime').value || '').split(':').map(Number), now = new Date();
    if (tm.length < 2 || isNaN(tm[0]) || isNaN(tm[1])) { A.fieldErr('plTime', 'Pick a time.'); return; }
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, tm[0], tm[1]);
    if (at.getTime() < now.getTime() - 30 * 60000) { A.fieldErr('plTime', 'That time has already passed.'); return; }
    clubDo('plBtn', 'Posting…', () => C.clubs.postPlan(id, at.toISOString(), $('#plNote').value.trim()), () => { refreshClub(id); toast('Posted to the club'); });
  };
  ACT.planJoin = async el => {
    const on = el.dataset.on === '1', id = el.dataset.id, d = curClub(), p = d && (d.plans || []).find(x => x.id === el.dataset.p);
    if (p && p.busy) return;
    // 1.62: paint first: "I'm in" / "I'm out" and the list of who is coming change at once; a refusal puts them back
    const was = p ? { on: p.in, going: (p.going || []).slice() } : null;
    if (p) {
      const me = C.user() || {}, prof = C.profile() || {};
      p.busy = true; p.in = on; p.going = (p.going || []).filter(g => !g.me);
      if (on) p.going.push({ user_id: me.id, name: prof.name || 'You', me: true });
      if (onView('club', id)) A.rerender();
    } else el.disabled = true;
    try { await C.clubs.joinPlan(el.dataset.p, on); toast(on ? "You're in" : "You're out"); }
    catch (e) { if (p) { p.in = was.on; p.going = was.going; } (A.failToast ? A.failToast(e, () => ACT.planJoin(el)) : toast(e.message)); }
    if (p) { p.busy = false; if (onView('club', id)) A.rerender(); }
    refreshClub(id);
  };
  ACT.planDel = el => {
    const pid = el.dataset.p, cid = el.dataset.id, show = () => { gone162.delete(pid); if (onView('club')) A.rerender(); };
    window.Motion.later('Plan taken down', () => { gone162.add(pid); if (onView('club')) A.rerender(); }, show,
      async () => { try { await C.clubs.deletePlan(pid); gone162.delete(pid); } catch (e) { gone162.delete(pid); throw e; } finally { refreshClub(cid); } });
  };
  // ---- days to copy
  const dayLines = items => (items || []).map(it => { const ex = S.getEx(it.ex); return `<div class="list-item"><div class="grow small" style="font-weight:600">${esc(ex ? ex.name : (it.name || 'Exercise'))}${ex ? '' : ' <span class="dim xs">(not in your library)</span>'}</div><div class="small muted">${+it.sets || 3} × ${+it.reps || 10}</div></div>`; }).join('');
  ACT.dayPeek = el => {
    const d = curClub(), x = d && (d.days || [])[+el.dataset.i]; if (!x) return;
    A.openSheet(`<h2>${esc(x.name)}</h2><p class="muted">From ${esc(x.by)}</p><div class="card mt12" style="background:var(--bg3)">${dayLines(x.items)}</div>
      <div class="row">${x.me ? '' : `<button class="btn primary grow" data-act="dayCopy" data-i="${el.dataset.i}">Copy to my days</button>`}<button class="btn grow" data-act="closeSheet">Close</button></div>`);
  };
  ACT.dayCopy = el => {
    const d = curClub(), x = d && (d.days || [])[+el.dataset.i]; if (!x) return;
    const items = (x.items || []).filter(it => S.getEx(it.ex)).map(it => ({ ex: it.ex, sets: Math.max(1, Math.min(20, Math.round(+it.sets) || 3)), reps: Math.max(1, Math.min(100, +it.reps || 10)) }));
    const missed = (x.items || []).length - items.length;
    if (!items.length) { toast("None of those exercises are in your library"); return; }
    S.addDay(String(x.name).slice(0, 40), items); S.save(true); A.closeSheet();
    toast(missed ? `Copied to your days. ${plural(missed, 'exercise')} not in your library ${missed === 1 ? 'was' : 'were'} left out.` : 'Copied to your days');
  };
  ACT.dayShare = el => {
    const id = el.dataset.id;
    if (!D.days.length) { toast('You have no days yet'); return; }
    A.openSheet(`<h2>Share one of my days</h2><p class="muted mb12">Club mates see its exercises with sets × reps (no weights) and can copy it.</p><div class="menu">${D.days.map(x => `<button class="btn block" data-act="dayShareGo"${A.tok} data-id="${esc(id)}" data-d="${esc(x.id)}" ${x.items.length ? '' : 'disabled'}>${esc(x.name)} <span class="dim">· ${plural(x.items.length, 'exercise')}</span></button>`).join('')}</div>
      <div class="auth-err hidden" id="authErr"></div><button class="btn block" data-act="closeSheet">Cancel</button>`);
  };
  ACT.dayShareGo = async el => {
    const id = el.dataset.id, x = S.getDay(el.dataset.d); if (!x) return;
    const items = x.items.map(it => { const ex = S.getEx(it.ex); return ex ? { ex: it.ex, name: String(ex.name).slice(0, 60), sets: +it.sets || 3, reps: +it.reps || 10 } : null; }).filter(Boolean).slice(0, 40);
    el.disabled = true;
    try { await C.clubs.shareDay(id, String(x.name).slice(0, 40), items); A.closeSheet(); clubTab = 'days'; refreshClub(id); toast('Shared with the club'); }
    catch (e) { el.disabled = false; showErr(e.message); }
  };
  ACT.dayDown = async el => { el.disabled = true; try { await C.clubs.unshareDay(el.dataset.d); toast('Taken down'); } catch (e) { toast(e.message); } refreshClub(el.dataset.id); };

  ACT.clubMenu = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d) return; const own = d.club.is_owner, i = `data-id="${esc(id)}"`;
    A.openSheet(`<h2>${esc(d.club.name)}</h2><div class="menu">
      <button class="btn block" data-act="clubMembers" ${i}>👥&nbsp; Members (${d.members.length})</button>
      ${own ? `${isNew(d) ? `<button class="btn block" data-act="clubInfo" ${i}>🖼&nbsp; Logo and description</button>` : ''}
        <button class="btn block" data-act="clubChallenge" ${i}>⚑&nbsp; ${d.challenge ? 'Change the challenge' : 'Set a challenge'}</button>
        ${d.challenge ? `<button class="btn block" data-act="clubChallengeEnd" ${i}>✕&nbsp; End the challenge</button>` : ''}
        <button class="btn block" data-act="clubRename" ${i}>✎&nbsp; Rename the club</button>
        <button class="btn block" data-act="clubNewCode" ${i}>🔑&nbsp; New invite code</button>` : ''}
      ${window.N166 && window.N166.on() ? `<button class="btn block" data-act="helpHere">${window.N166.ic('info', 20)}&nbsp; About this page</button>` : ''}
      ${!own && window.Safety ? window.Safety.clubButton(id) : ''}
      <button class="btn block" data-act="clubLeave" ${i}>↩&nbsp; Leave the club</button>
      ${own ? `<button class="btn danger block" data-act="clubDelete" ${i}>🗑&nbsp; Delete the club</button>` : ''}</div>`);
  };
  // ---- club logo and description (the person who runs the club)
  let infoLogo;        // undefined = leave as it is, '' = remove, 'data:…' = new picture
  const infoLogoHtml = (id, d) => { const cur = infoLogo === undefined ? picGet('c', id, +d.club.logo_at || 0) : infoLogo; return cur ? `<span class="av sq xl img"><img src="${esc(cur)}" alt=""></span>` : `<span class="av sq xl" style="background:${colorOf(d.club.name)}">${initial(d.club.name)}</span>`; };
  ACT.clubInfo = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d) return; infoLogo = undefined;
    A.openSheet(`<h2>Logo and description</h2>
      <div class="row mb12"><span id="infoLogo">${infoLogoHtml(id, d)}</span><div class="grow"><button class="btn sm block" data-act="clubLogoPick" data-id="${esc(id)}">Choose a picture</button><button class="btn sm ghost block mt8" data-act="clubLogoNone" data-id="${esc(id)}">No logo</button></div></div>
      ${A.fl({ id: 'clubDescr', label: 'Description', kind: 'area', value: d.club.descr || '', ph: 'What this club is about, where and when you train', attrs: 'maxlength="200" rows="3"' })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="clubInfoBtn" data-act="clubInfoSave" data-id="${esc(id)}">Save</button></div>`);
  };
  const paintInfoLogo = id => { const b = $('#infoLogo'), d = clubData[ckey(id)]; if (b && d) b.innerHTML = infoLogoHtml(id, d); };
  ACT.clubLogoPick = async el => { const pic = await pickSquare(); if (pic) { infoLogo = pic; paintInfoLogo(el.dataset.id); } };
  ACT.clubLogoNone = el => { infoLogo = ''; paintInfoLogo(el.dataset.id); };
  ACT.clubInfoSave = el => {
    const id = el.dataset.id, descr = ($('#clubDescr').value || '').trim(), logo = infoLogo;
    clubDo('clubInfoBtn', 'Saving…', () => C.clubs.setInfo(id, descr, logo || null, logo !== undefined), () => { clubList = null; refreshClub(id); toast('Saved'); });
  };

  ACT.clubMembers = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d) return; const nw = isNew(d);
    A.openSheet(`<h2>Members</h2><div class="card" style="background:var(--bg3)">${d.members.map(m => `<div class="list-item"><span class="row grow" style="min-width:0" ${nw ? `data-act="memberOpen" data-u="${esc(m.user_id)}" data-id="${esc(id)}"` : ''}>${face(m.user_id, m.name, m.avatar_at)}<div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(m.name)}${m.me ? ' <span class="dim">(you)</span>' : ''}</div><div class="xs muted ellipsis">${nw ? esc(titleOf(m)) + ' ' + badgesOf(m).map(b => b[0]).join('') : ''}${m.is_owner ? (nw ? ' · ' : '') + 'runs the club' : ''}</div></div></span>
      ${d.club.is_owner && !m.me ? `<button class="btn sm ghost red" data-act="clubKick" data-id="${esc(id)}" data-u="${esc(m.user_id)}" data-name="${esc(m.name)}">Remove</button>` : ''}</div>`).join('')}</div>
      ${d.club.is_owner ? '<div id="clubBanned"></div>' : ''}
      <button class="btn block" data-act="closeSheet">Close</button>`);
    if (d.club.is_owner) loadBanned(id);
  };
  // 1.62 (A10): "Removed people" with "Let back in", for the person who runs the club. It needs server v1.16: before that the list call
  // answers null and nothing is drawn.
  function loadBanned(id) {
    const u0 = ccUid();
    C.clubs.banned(id).then(list => {
      if (ccUid() !== u0 || !Array.isArray(list) || !list.length) return;
      const box = $('#clubBanned'); if (!box || !$('#sheet') || $('#sheet').classList.contains('hidden')) return;
      box.innerHTML = `<h3 class="mt16">Removed people</h3><p class="xs dim">They can't join with the code until you let them back in.</p><div class="card" style="background:var(--bg3)">${list.slice(0, 50).map(b => `<div class="list-item"><div class="grow small ellipsis" style="font-weight:600">${esc(String((b && b.name) || 'Someone'))}</div><button class="btn sm" data-act="clubUnban"${A.tok} data-id="${esc(id)}" data-u="${esc(String((b && b.user_id) || ''))}">Let back in</button></div>`).join('')}</div>`;
    }).catch(() => { });
  }
  ACT.clubUnban = async el => {
    const id = el.dataset.id, u = el.dataset.u; el.disabled = true;
    try { await C.clubs.unban(id, u); const row = el.closest('.list-item'); if (row) row.remove(); toast('They can join again with the code'); }
    catch (e) { el.disabled = false; toast(e.message || "Couldn't do that. Try again."); }
  };
  // 1.62 (A10): a new invite code (the person who runs the club): the old code and link stop working, people in the club stay
  ACT.clubNewCode = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d || !d.club.is_owner) return;
    A.openSheet(`<h2>Make a new invite code?</h2><p class="muted">The old code and the old invite link stop working at once. People already in the club stay. Send the new one to anyone you still want to invite.</p>
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="clubNewCodeBtn" data-act="clubNewCodeYes"${A.tok} data-id="${esc(id)}">Make a new code</button></div>`);
  };
  ACT.clubNewCodeYes = async el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d || !d.club.is_owner) return; let code = '';
    await clubDo('clubNewCodeBtn', 'Making…', async () => { const r = await C.clubs.newCode(id); code = String((r && r.code) || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(); if (!code) throw new Error("The server didn't give a new code. Try again."); d.club.code = code; }, () => { refreshClub(id); inviteSheet(d.club.name, code, false); toast('New code made. The old one no longer works'); });
  };
  ACT.clubKick = el => {
    A.openSheet(`<h2>Remove ${esc(el.dataset.name)}?</h2><p class="muted">They leave the club's board and feed. They can join again with the code.</p>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" id="clubKickBtn" data-act="clubKickYes"${A.tok} data-id="${esc(el.dataset.id)}" data-u="${esc(el.dataset.u)}">Remove</button></div>`);
  };
  async function clubDo(btn, label, fn, done) {
    setBusy(btn, true, label);
    try { await fn(); A.closeSheet(); done(); } catch (e) { setBusy(btn, false); showErr(e.message); }
  }
  ACT.clubKickYes = el => clubDo('clubKickBtn', 'Removing…', () => C.clubs.removeMember(el.dataset.id, el.dataset.u), () => { refreshClub(el.dataset.id); toast('Removed'); });
  ACT.clubRename = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d) return;
    A.openSheet(`<h2>Rename the club</h2>${A.fl({ id: 'clubNameIn', label: 'Club name', value: d.club.name, attrs: 'maxlength="40" enterkeyhint="done" autocomplete="off"', cls: 'mb0' })}<div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="clubRenBtn" data-act="clubRenameSave" data-id="${esc(id)}">Save</button></div>`, () => { const i = $('#clubNameIn'); i.focus(); i.select(); });
  };
  ACT.clubRenameSave = el => {
    const name = (($('#clubNameIn') || {}).value || '').trim(); if (!name) { A.fieldErr('clubNameIn', 'Give the club a name.'); return; }
    clubDo('clubRenBtn', 'Saving…', () => C.clubs.rename(el.dataset.id, name), () => { clubList = null; refreshClub(el.dataset.id); toast('Renamed'); });
  };
  ACT.clubLeave = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d) return;
    const last = d.members.length === 1;
    A.openSheet(`<h2>Leave ${esc(d.club.name)}?</h2><p class="muted">${last ? 'You are the only member, so the club is deleted.' : d.club.is_owner ? 'The club passes to the member who joined first after you.' : 'You can join again with the code.'}</p><div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" id="clubLeaveBtn" data-act="clubLeaveYes"${A.tok} data-id="${esc(id)}">Leave</button></div>`);
  };
  const outOfClub = (msg, id) => { clubList = null; clubListTry = 0; clubData = {}; if (id) ccDrop(id); A.reset('clubs'); toast(msg); };
  ACT.clubLeaveYes = el => clubDo('clubLeaveBtn', 'Leaving…', () => C.clubs.leave(el.dataset.id), () => outOfClub('You left the club', el.dataset.id));
  ACT.clubDelete = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d) return;
    A.openSheet(`<h2>Delete ${esc(d.club.name)}?</h2><p class="muted">The club, its board and its feed are removed for all ${plural(d.members.length, 'member')}. Everyone keeps their own workouts.</p><div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" id="clubDelBtn" data-act="clubDeleteYes"${A.tok} data-id="${esc(id)}">Delete club</button></div>`);
  };
  ACT.clubDeleteYes = el => clubDo('clubDelBtn', 'Deleting…', () => C.clubs.remove(el.dataset.id), () => outOfClub('Club deleted', el.dataset.id));
  // pre (1.63): an idea picked with "Use it": the sheet comes filled in as a new challenge for a week; the owner still taps Save
  // 1.64 (1.62's 8 on this form): two steps joined by a line, the goal and then the dates; the second shows what the first said.
  // window.__v164 === false keeps the one sheet.
  let chDraft = null;
  const CHSTEP = ['Goal', 'Dates'];
  function chStep1() {
    const c = chDraft; if (!c) return;
    A.openSheet(`<h2>Club challenge</h2>${A.steps162 ? A.steps162('clubch', 0, 2, CHSTEP) : ''}
      ${A.fl({ id: 'chTitle', label: 'Name', value: c.title, ph: 'e.g. 30 workouts in November', attrs: 'maxlength="60" autocomplete="off"' })}
      ${A.fl({ id: 'chMetric', label: 'Count', kind: 'select', options: `<option value="workouts" ${c.metric === 'minutes' ? '' : 'selected'}>Workouts</option><option value="minutes" ${c.metric === 'minutes' ? 'selected' : ''}>Minutes in the gym</option>` })}
      ${A.fl({ id: 'chTarget', label: 'Club target', kind: 'num', mode: 'numeric', value: c.target, ph: 'e.g. 30' })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="chBtn" data-act="clubChallengeNext" data-id="${esc(c.id)}">Next</button></div>`, null, () => { chDraft = null; });
    chDraft = c;
  }
  function chStep2() {
    const c = chDraft; if (!c) return;
    const what = `${c.target} ${c.metric === 'minutes' ? (+c.target === 1 ? 'minute' : 'minutes') + ' in the gym' : +c.target === 1 ? 'workout' : 'workouts'} together`;
    A.openSheet(`<h2>Club challenge</h2>${A.steps162 ? A.steps162('clubch', 1, 2, CHSTEP) : ''}
      <div class="ch164-sum"><div class="small"><b>${esc(c.title)}</b></div><div class="xs muted">${esc(what)}</div></div>
      ${A.fl({ id: 'chLen', label: 'Runs for', kind: 'select', options: `${c.edit ? `<option value="keep" ${c.len === 'keep' ? 'selected' : ''}>Keep the same dates</option>` : ''}<option value="7" ${c.len === '7' ? 'selected' : ''}>1 week from today</option><option value="14" ${c.len === '14' ? 'selected' : ''}>2 weeks from today</option><option value="30" ${c.len === '30' ? 'selected' : ''}>30 days from today</option>` })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row"><button class="btn grow" data-act="clubChallengeBack">Back</button><button class="btn primary grow" id="chBtn" data-act="clubChallengeSave" data-id="${esc(c.id)}">Save</button></div>`, null, () => { chDraft = null; });
    chDraft = c;
  }
  ACT.clubChallengeNext = () => {
    const c = chDraft; if (!c) return;
    c.title = $('#chTitle').value.trim(); c.metric = $('#chMetric').value === 'minutes' ? 'minutes' : 'workouts';
    const t = Math.round(parseFloat($('#chTarget').value)); c.target = t >= 1 ? t : $('#chTarget').value;
    const bad = [];
    if (!c.title) bad.push(['chTitle', 'Give the challenge a name.']);
    if (!(t >= 1)) bad.push(['chTarget', 'Type a target, like 30.']);
    if (bad.length) { A.fieldErrs(bad); return; }
    chStep2();
  };
  ACT.clubChallengeBack = () => { const c = chDraft; if (!c) return; const l = $('#chLen'); if (l) c.len = l.value; chStep1(); };
  function challengeSheet(id, pre) {
    const d = clubData[ckey(id)]; if (!d) return; const ch = pre ? null : d.challenge, mt = pre ? pre.metric : ch && ch.metric;
    if (window.__v164 !== false) {
      chDraft = { id, title: pre ? pre.title : ch ? ch.title : '', metric: mt === 'minutes' ? 'minutes' : 'workouts', target: pre ? pre.target : ch ? ch.target : '', len: ch ? 'keep' : pre ? '7' : '30', edit: !!ch };
      if (A.stepsEnd162) A.stepsEnd162('clubch');
      chStep1(); return;
    }
    A.openSheet(`<h2>Club challenge</h2>
      ${A.fl({ id: 'chTitle', label: 'Name', value: pre ? pre.title : ch ? ch.title : '', ph: 'e.g. 30 workouts in November', attrs: 'maxlength="60" autocomplete="off"' })}
      ${A.fl({ id: 'chMetric', label: 'Count', kind: 'select', options: `<option value="workouts" ${mt === 'minutes' ? '' : 'selected'}>Workouts</option><option value="minutes" ${mt === 'minutes' ? 'selected' : ''}>Minutes in the gym</option>` })}
      ${A.fl({ id: 'chTarget', label: 'Club target', kind: 'num', mode: 'numeric', value: pre ? pre.target : ch ? ch.target : '', ph: 'e.g. 30' })}
      ${A.fl({ id: 'chLen', label: 'Runs for', kind: 'select', options: `${ch ? `<option value="keep" selected>Keep the same dates</option>` : ''}<option value="7" ${pre ? 'selected' : ''}>1 week from today</option><option value="14">2 weeks from today</option><option value="30" ${ch || pre ? '' : 'selected'}>30 days from today</option>` })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="chBtn" data-act="clubChallengeSave" data-id="${esc(id)}">Save</button></div>`);
  }
  ACT.clubChallenge = el => challengeSheet(el.dataset.id);
  ACT.ideaUse = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d || !wantIdea(d) || d.club.id !== id) return;
    challengeSheet(id, ideaList(d, id)[ideaIx(id)]);
  };
  ACT.ideaNext = el => {
    const id = el.dataset.id, w = weekNo(), s = ideaStep[id]; ideaStep[id] = { w, n: ((s && s.w === w ? s.n : 0) + 1) % 3 }; A.rerender();
    const b = document.querySelector('.idea163 [data-act="ideaNext"]'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* old WebView */ } }
  };
  ACT.clubChallengeSave = el => {
    const id = el.dataset.id, d = clubData[ckey(id)]; if (!d) return;
    const c = chDraft && chDraft.id === id && !$('#chTitle') ? chDraft : null;          // 1.64: the second step (the goal was checked on the first)
    const title = c ? c.title : $('#chTitle').value.trim(), target = c ? Math.round(+c.target) : Math.round(parseFloat($('#chTarget').value)), len = $('#chLen').value;
    const bad = [];
    if (!title) bad.push(['chTitle', 'Give the challenge a name.']);
    if (!(target >= 1)) bad.push(['chTarget', 'Type a target, like 30.']);
    if (bad.length) { A.fieldErrs(bad); return; }
    let start, end;
    if (len === 'keep' && d.challenge) { start = d.challenge.start; end = d.challenge.end; }
    else { const n = new Date(), s = new Date(n.getFullYear(), n.getMonth(), n.getDate()), e = new Date(s); e.setDate(e.getDate() + (+len || 30)); start = s.toISOString(); end = e.toISOString(); }
    const metric = c ? c.metric : $('#chMetric').value;
    clubDo('chBtn', 'Saving…', () => C.clubs.setChallenge(id, { title, metric, target, start, end }), () => { chDraft = null; refreshClub(id); toast('Challenge saved'); });
  };
  ACT.clubChallengeEnd = el => {
    A.openSheet(`<h2>End the challenge?</h2><p class="muted">It disappears from the club. Nobody's workouts change.</p><div class="auth-err hidden" id="authErr"></div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" id="chEndBtn" data-act="clubChallengeEndYes"${A.tok} data-id="${esc(el.dataset.id)}">End it</button></div>`);
  };
  ACT.clubChallengeEndYes = el => clubDo('chEndBtn', 'Ending…', () => C.clubs.setChallenge(el.dataset.id, null), () => { refreshClub(el.dataset.id); toast('Challenge ended'); });

  document.addEventListener('input', e => { if (e.target.matches && e.target.matches('input, select')) { const x = $('#authErr'); if (x) x.classList.add('hidden'); } });

  // =====================================================================================================
  // Pictures: profile pictures and club logos. Fetched once, then kept on the phone until they change.
  // =====================================================================================================
  const picMem = {}, picBad = {}; let picWant = { u: {}, c: {} }, picTimer = null;
  // 1.62 (A1): a picture that comes from the server is used only when it really is a small picture (a jpeg, png or webp as a data
  // address, under 400,000 letters), never as free text; the same test as the food pictures in clubfood.js
  const PIC_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, PIC_MAX = 400000;
  const picOk = d => typeof d === 'string' && d.length > 0 && d.length <= PIC_MAX && PIC_OK.test(d);
  function picGet(kind, id, stamp) {
    if (!stamp || !id) return '';
    const P = M.pics || (M.pics = { u: {}, c: {} }), key = (kind === 'u' ? 'av_' : 'lg_') + id;
    if (+P[kind][id] === +stamp) { if (picMem[key] === undefined) picMem[key] = S.loadPhoto(key) || ''; if (picMem[key] && picOk(picMem[key])) return picMem[key]; }
    if (picBad[key] === +stamp) return '';                      // refused once for this version of the picture: not asked for again on every redraw
    if (C.signedIn() && !C.old) { picWant[kind][id] = +stamp; clearTimeout(picTimer); picTimer = setTimeout(picFetch, 80); }
    return '';
  }
  async function picFetch() {
    const w = picWant; picWant = { u: {}, c: {} };
    const us = Object.keys(w.u).slice(0, 80), cs = Object.keys(w.c).slice(0, 80);
    if ((!us.length && !cs.length) || !C.signedIn()) return;
    try {
      const r = await C.clubs.pics(us, cs), P = M.pics || (M.pics = { u: {}, c: {} }); let got = false;
      us.forEach(id => { const d = r && r.users && r.users[id]; if (d && picOk(d)) { S.savePhoto('av_' + id, d); picMem['av_' + id] = d; P.u[id] = w.u[id]; got = true; } else if (d) picBad['av_' + id] = +w.u[id]; });
      cs.forEach(id => { const d = r && r.clubs && r.clubs[id]; if (d && picOk(d)) { S.savePhoto('lg_' + id, d); picMem['lg_' + id] = d; P.c[id] = w.c[id]; got = true; } else if (d) picBad['lg_' + id] = +w.c[id]; });
      if (got) { S.saveMeta(); soft(); }
    } catch (e) { if (e.code === 'PGRST202') C.old = true; }
  }
  function face(id, name, stamp, cls) { const d = picGet('u', id, +stamp || 0); return d ? `<span class="av img ${cls || ''}"><img src="${esc(d)}" alt=""></span>` : av(name, cls); }
  function crest(id, name, stamp, cls) { const d = picGet('c', id, +stamp || 0); return d ? `<span class="av sq img ${cls || ''}"><img src="${esc(d)}" alt=""></span>` : av(name, 'sq ' + (cls || '')); }
  // Ask for a photo and hand back a small square JPEG (the middle of the picture).
  // 1.79 (28): a profile picture and a club's logo are looked at on the phone first (photocheck179.js)
  async function pickSquare(size) { const pic = await pickSq(size), K9 = window.Photo179; if (!pic || !K9 || await K9.fine(typeof pic === 'string' ? pic : pic.data || '')) return pic; A.openSheet(`<h2>Not this photo</h2><p class="muted">${esc(K9.WORDS)}</p><button class="btn primary block mt16" data-act="closeSheet">OK</button>`); return null; }
  function pickSq(size) {
    size = size || 128;
    if (window.__pickImage) return Promise.resolve(window.__pickImage());            // tests
    return new Promise(resolve => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none'; document.body.appendChild(inp);
      inp.addEventListener('cancel', () => { inp.remove(); resolve(null); });      // 1.46.1: closed without a photo
      inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0]; inp.remove(); if (!f) { resolve(null); return; }
        const url = URL.createObjectURL(f), img = new Image();
        img.onload = () => {
          const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = size;
          c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
          URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = () => { URL.revokeObjectURL(url); toast("That picture couldn't be opened"); resolve(null); };
        img.src = url;
      });
      inp.click();
    });
  }
  // ---- my own profile picture (Settings → Account)
  ACT.acctPic = () => {
    const p = C.profile(); if (!p) { toast('Choose your name first'); return; }
    A.openSheet(`<h2>Profile picture</h2><p class="muted mb12">Your club mates see it next to your name.</p>
      <div class="menu"><button class="btn block" data-act="acctPicPick">🖼&nbsp; Choose a photo</button>${window.FunClub178 && window.Fun178.on() ? '<button class="btn block" data-act="avOpen">✨&nbsp; Make a face from parts</button>' : ''}${+p.avatar_at ? `<button class="btn block" data-act="acctPicNone">✕&nbsp; Remove my picture</button>` : ''}</div>
      <div class="auth-err hidden" id="authErr"></div><button class="btn block" data-act="closeSheet">Cancel</button>`);
  };
  async function saveAvatar(pic) {
    try {
      const p = await C.setAvatar(pic), uid = C.user().id, P = M.pics || (M.pics = { u: {}, c: {} });
      if (pic) { S.savePhoto('av_' + uid, pic); picMem['av_' + uid] = pic; P.u[uid] = +p.avatar_at; } else { S.deletePhoto('av_' + uid); delete picMem['av_' + uid]; delete P.u[uid]; }
      S.saveMeta(); clubData = {}; A.closeSheet(); A.rerender(); toast(pic ? 'Picture saved' : 'Picture removed'); return true;
    } catch (e) { showErr(e.code === 'PGRST202' ? "The server needs its update first." : e.message); return false; }
  }
  ACT.acctPicPick = async () => { const pic = await pickSquare(); if (pic) saveAvatar(pic); };
  ACT.acctPicNone = () => saveAvatar(null);

  // =====================================================================================================
  // Titles and badges, worked out from what the club already knows about a member
  // =====================================================================================================
  const TITLES = [[0, 'Newcomer'], [5, 'Regular'], [15, 'Committed'], [30, 'Iron regular'], [60, 'Machine'], [120, 'Legend']];
  const titleOf = m => { let t = TITLES[0][1]; for (const x of TITLES) if ((+m.total || 0) >= x[0]) t = x[1]; return t; };
  function badgesOf(m) {
    const b = [], vol = liftKg(m, 'lifted_all', 'volume_all');
    if (+m.wins > 0) b.push(['🏆', `Weekly winner${+m.wins > 1 ? ' ×' + m.wins : ''}`]);
    if (+m.streak >= 2) b.push(['🔥', `${m.streak} weeks in a row`]);
    if (+m.prs_all >= 10) b.push(['🎯', `${m.prs_all} records`]);
    if (vol >= 100000) b.push(['🏋️', '100-tonne club']); else if (vol >= 25000) b.push(['🏋️', '25-tonne club']); else if (vol >= 5000) b.push(['🏋️', '5-tonne club']);
    if (m.is_owner) b.push(['⭐', 'Runs the club']);
    return b;
  }

  // =====================================================================================================
  // A club mate's page, with "you and them" side by side
  // =====================================================================================================
  let memData = {}, memErr = {}, memAt = {};
  function loadMember(u, id) {
    memAt[u] = Date.now();
    loadLifted(id || (A.top().params || {}).id, true);
    C.clubs.member(u, weekStart(0).toISOString()).then(d => { memData[u] = d; memErr[u] = ''; if (onView('member')) soft(); })
      .catch(e => { memErr[u] = e.message; if (onView('member')) soft(); });
  }
  // 1.48.1: lifted the way clubs count it: each ticked set's weight once
  function sessLift(s) { let v = 0; for (const it of (s.items || [])) { if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex || ex.track === 'time') continue; for (const x of (it.sets || [])) if (x.done) v += S.loadOf(ex, x, s.start); } return v; }
  function sessVol(s) { let v = 0; for (const it of (s.items || [])) { if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex || ex.track === 'time') continue; for (const x of (it.sets || [])) if (x.done) v += S.volOf(ex, x, s.start); } return v; }
  function myStats() {
    const ws = weekStart(0).getTime(), w4 = ws - 21 * 86400000, wk = 7 * 86400000; let week = 0, four = 0, vol4 = 0, lift4 = 0; const weeks = new Set();
    for (const s of D.sessions) {
      if (s.start >= ws) week++;
      if (s.start >= w4) { four++; vol4 += sessVol(s); lift4 += sessLift(s); }
      if (s.start < ws + wk) weeks.add(-Math.floor((s.start - ws) / wk));
    }
    let streak = 0, i = weeks.has(0) ? 0 : 1; while (weeks.has(i)) { streak++; i++; }
    return { week, four, vol4: vol4 * perKg(), lift4: lift4 * perKg(), streak };
  }
  function compareCard(d) {
    const me = myStats(), rows = [];
    const row = (k, a, b, fa, fb) => rows.push(`<div class="vs-row"><span class="${a > b ? 'hi' : ''}">${fa === undefined ? a : fa}</span><span class="k">${k}</span><span class="${b > a ? 'hi' : ''}">${fb === undefined ? b : fb}</span></div>`);
    row('Workouts this week', me.week, +d.week.workouts || 0);
    row('Workouts, last 4 weeks', me.four, +d.four.workouts || 0);
    if (has(d.four, 'lifted')) row('Weight lifted, last 4 weeks', Math.round(me.lift4), Math.round(+d.four.lifted || 0), big(me.lift4), big(d.four.lifted));
    else row('Weight lifted, last 4 weeks', Math.round(me.vol4), Math.round(+d.four.volume || 0), big(me.vol4), big(d.four.volume));
    row('Weeks in a row', me.streak, +d.streak || 0);
    const lifts = (d.bests || []).map(b => { const ex = S.getEx(b.ex), r = ex ? A.recordsFor(b.ex).w : null; return ex && r ? { name: ex.name, mine: r.v * perKg(), theirs: +b.w } : null; }).filter(Boolean)
      .sort((a, b) => Math.max(b.mine, b.theirs) - Math.max(a.mine, a.theirs)).slice(0, 12);
    lifts.forEach(l => row(esc(l.name), Math.round(l.mine * 10), Math.round(l.theirs * 10), wt(l.mine), wt(l.theirs)));
    return `<div class="card"><h3>You and ${esc(d.name)}</h3><div class="vs-row head"><span>You</span><span class="k"></span><span>${esc(d.name)}</span></div>${rows.join('')}
      <div class="xs dim mt8">${d.share === 'all' ? (lifts.length ? 'Lifts: the heaviest weight each of you has logged, for exercises you both do.' : 'You have no exercises in common yet.') : `${esc(d.name)} doesn't share weights, so single lifts can't be compared.`} Your side uses everything on this phone.</div></div>`;
  }
  // 1.48.1: what this person lifted and what the club lifted together: this week, this month, in all
  function memberLift(d, id) {
    const L = id ? liftData[id] : null, t = L && !L.none ? L.total : null, m = t ? (L.members || []).find(x => x.user_id === d.user_id) : null;
    const who = d.me ? 'You' : esc(String(d.name || '').split(' ')[0] || 'Them');
    const rows = [['This week', m ? m.week : d.week.lifted, t && t.week], ['This month', m ? m.month : null, t && t.month], ['In all', m ? m.all : d.all.lifted, t && t.all]].filter(r => r[1] != null);
    const pc = (a, b) => (+b > 0 ? Math.round((+a / +b) * 100) : 0);
    return `<div class="card"><h3>Weight lifted</h3><div class="lift-tb mt8"><div class="lt-h"><span></span><span>${who}</span>${t ? '<span>Club together</span>' : ''}</div>
      ${rows.map(r => `<div class="lt-r"><span class="k">${r[0]}</span><b>${big(r[1])}</b>${t ? `<span>${big(r[2])}${+r[2] > 0 ? ` <i class="dim">${pc(r[1], r[2])}%</i>` : ''}</span>` : ''}</div>`).join('')}</div>
      <div class="xs dim mt8" data-act="why" data-why="lift">The weight of every set, added up. Reps aren't counted, so everyone is counted the same way. <span class="accent">How it's counted</span></div></div>`;
  }
  VIEWS.member = {
    refresh(p) { ACT.memberRetry({ dataset: { u: p.u } }); },
    html({ u, id }) {
      const d = memData[u], cd = id ? (clubData[ckey(id)] || clubData[id + '|0']) : null, cm = cd ? cd.members.find(m => m.user_id === u) : null;
      const name = d ? d.name : cm ? cm.name : 'Club mate';
      let h = `<div class="top"><button class="back" data-act="back">‹</button><div class="grow" style="min-width:0"><h1 class="ellipsis" style="font-size:22px">${esc(name)}</h1><div class="sub">${(d && d.me) || (cm && cm.me) ? 'You' : 'Club mate'}</div></div></div>`;
      if (!d) return h + (memErr[u] ? `<div class="card"><p class="small muted">${esc(memErr[u])}</p><button class="btn block mt12" data-act="memberRetry" data-u="${esc(u)}">Try again</button></div>` : SKEL);
      const st = { total: +d.all.workouts || 0, volume_all: liftKg(d.all, 'lifted', 'volume'), prs_all: +d.all.prs || 0, streak: +d.streak || 0, wins: cm ? +cm.wins || 0 : 0, is_owner: !!(cm && cm.is_owner) };
      const badges = badgesOf(st), since = new Date(d.since);
      h += `<div class="card"><div class="row">${face(u, d.name, d.avatar_at, 'xl')}<div class="grow" style="min-width:0"><div class="title ellipsis">${esc(d.name)}${d.me ? ' <span class="dim">(you)</span>' : ''}</div>
        <div class="small muted">${esc(titleOf(st))} · on GymDay since ${MON[since.getMonth()]} ${since.getFullYear()}</div></div></div>
        ${badges.length ? `<div class="badges">${badges.map(b => `<span class="pill">${b[0]} ${esc(b[1])}</span>`).join('')}</div>` : ''}</div>`;
      if (d.share === 'none') return h + `<div class="card"><p class="small muted">${d.me ? "You're" : esc(d.name) + ' is'} sharing nothing with clubs, so there is nothing more to show here.</p></div>`;
      const SH = window.Share172, long = v => { const n = String(v).replace(/<[^>]*>/g, '').length; return n > 8 ? ' l9' : n > 6 ? ' l7' : ''; }, cell = (v, k) => `<div class="stat"><div class="v${long(v)}">${v}</div><div class="k">${k}</div></div>`;
      const nl = has(d.week, 'lifted'), liftCell = kg => nl ? `<div class="stat why" data-act="why" data-why="lift"><div class="v${long(bigN(kg))}">${bigN(kg)}</div><div class="k">${A.unit()} lifted</div></div>` : cell(bigN(kg), `${A.unit()} lifted`);
      h += `<div class="card"><h3>This week</h3><div class="mstats mt8">${cell(+d.week.workouts || 0, plural(+d.week.workouts || 0, 'workout').replace(/^\d+ /, ''))}${cell(durV(+d.week.ms || 0), 'gym time')}${liftCell(liftKg(d.week, 'lifted', 'volume'))}</div>
        <h3 class="mt12">All shared workouts</h3><div class="mstats mt8">${cell(st.total, plural(st.total, 'workout').replace(/^\d+ /, ''))}${liftCell(st.volume_all)}${SH && st.prs_all ? `<div class="stat sh7-go" data-act="shRecs"><div class="v">${st.prs_all}</div><div class="k">${plural(st.prs_all, 'record').replace(/^\d+ /, '')}</div></div>` : cell(st.prs_all, plural(st.prs_all, 'record').replace(/^\d+ /, ''))}</div></div>`;
      if (SH) h += SH.member(d, u);          // 1.72: all their workouts and records, right here
      if (nl) h += memberLift(d, id);
      if (!d.me) h += compareCard(d);
      if (!SH && (d.bests || []).length) h += `<div class="card"><h3>Best lifts</h3><div class="mt8">${d.bests.slice(0, 30).map(b => { const ex = S.getEx(b.ex); return `<div class="list-item"><div class="grow small ellipsis" style="font-weight:600">${esc(ex ? ex.name : (b.name || 'Exercise'))}</div><div class="small"><b>${wt(b.w)}</b>${+b.reps ? ` <span class="muted">× ${+b.reps}</span>` : ''}</div></div>`; }).join('')}</div></div>`;
      if (!SH) h += `<div class="card"><h3>Latest workouts</h3><div class="mt8">${(d.recent || []).length ? d.recent.map((w, i) => { const t = new Date(w.started_at).getTime();
        return `<div class="list-item" data-act="memberWorkout" data-u="${esc(u)}" data-i="${i}"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(w.day_name || 'Workout')}${+w.prs ? ' 🏆' : ''}</div><div class="xs muted">${A.fmtDate(t)} · ${A.fmtDur(+w.gym_ms || 0)}${+w.set_count > 0 ? ` · ${plural(w.set_count, 'set')}` : ''}${liftKg(w, 'lifted', 'volume') ? ' · ' + big(liftKg(w, 'lifted', 'volume')) + (has(w, 'lifted') ? ' lifted' : '') : ''}</div></div>${w.detail ? '<span class="chev">›</span>' : ''}</div>`; }).join('') : `<p class="small muted">None shared yet.</p>`}</div></div>`;
      if (window.Safety) h += window.Safety.memberCard(u, d.name, d.me);          // 1.30: report and block (the app stores ask for these)
      return h;
    },
    // 1.72: one that has just failed waits for "Try again" or half a minute (without a signal it asked again at once, over and over), and one on its way is not asked for twice
    mount({ u, id }) { const age = Date.now() - (memAt[u] || 0); if (age > (memData[u] || memErr[u] ? 30000 : 15000)) loadMember(u, id); else loadLifted(id); }
  };
  ACT.memberOpen = el => { const u = el.dataset.u; if (!u) return; if (!$('#sheet').classList.contains('hidden')) A.closeSheet(); A.go('member', { u, id: el.dataset.id || '' }); loadLifted(el.dataset.id || '', false); };
  ACT.memberRetry = el => { memErr[el.dataset.u] = ''; loadMember(el.dataset.u); A.rerender(); };
  ACT.memberWorkout = el => {
    const d = memData[el.dataset.u], w = d && d.recent[+el.dataset.i]; if (!w || !w.detail || !(w.detail.items || []).length) return;
    A.openSheet(`<h2>${esc(d.name)} · ${esc(w.day_name || 'Workout')}</h2><div class="card" style="background:var(--bg3)">${w.detail.items.map(x => `<div class="list-item"><div class="grow small" style="font-weight:600">${esc(x.name)}</div><div class="small muted" style="text-align:right">${esc(x.text)}</div></div>`).join('')}</div>
      <button class="btn block" data-act="closeSheet">Close</button>`);
  };

  // =====================================================================================================
  // What's new in my clubs (shown on the Clubs tab, with a dot on the tab while something is unread)
  // =====================================================================================================
  let news = ccGet('news'), newsAt = 0, newsAll = false;                    // 1.62: the last "What's new" is kept on the phone, so the dot and the card are there at once
  if (!Array.isArray(news)) news = null;
  const newsT = n => new Date(n.at).getTime();
  const unread = () => (news || []).filter(n => newsT(n) > (M.newsSeen || 0)).length;
  function paintDot() {
    let d = $('#clubDot');
    if (!d) { const nb = $('.nav-btn[data-nav="clubs"]'); if (!nb) return; nb.insertAdjacentHTML('beforeend', '<i class="ndot hidden" id="clubDot"></i>'); d = $('#clubDot'); }
    d.classList.toggle('hidden', !unread());
  }
  function loadNews(force) {
    if (!C.signedIn() || !C.profile() || C.old) return;
    if (!force && Date.now() - newsAt < 60000) return;
    newsAt = Date.now();
    const u0 = ccUid();
    return C.clubs.news(new Date(Date.now() - 7 * 86400000).toISOString()).then(l => { if (ccUid() !== u0) return; news = l || []; ccPut('news', null, news); paintDot(); if (onView('clubs') || onCards()) soft(); })
      .catch(e => { if (e.code === 'PGRST202') C.old = true; });
  }
  function newsLine(n) {
    const who = `<b>${esc(n.name)}</b>`, w = n.when ? new Date(n.when).getTime() : 0;
    switch (n.type) {
      case 'react': return `${emo(n.kind)} ${who} reacted to your ${esc(n.day_name || 'workout')}`;
      case 'comment': return `💬 ${who} on your ${esc(n.day_name || 'workout')}: “${esc(n.body)}”`;
      case 'workout': if (n.posted) return +n.photos ? `📷 ${who} posted ${+n.photos === 1 ? 'a photo' : `${+n.photos} photos`} of ${esc(n.day_name || 'a workout')}` : `📝 ${who} wrote about ${esc(n.day_name || 'a workout')}${n.words ? `: “${esc(n.words)}”` : ''}`;          // 1.71
        return `✅ ${who} finished ${esc(n.day_name || 'a workout')}${+n.prs ? ` · 🏆 ${plural(+n.prs, 'record')}` : ''}`;
      case 'plan': return `🏋️ ${who} is going to the gym ${dayWord(w)}, ${A.fmtClock(w)}${n.note ? ' · ' + esc(n.note) : ''} <span class="dim">(${esc(n.club)})</span>`;
      case 'join': return `🤝 ${who} is coming with you ${dayWord(w)}, ${A.fmtClock(w)}`;
      case 'member': return `👋 ${who} joined ${esc(n.club)}`;
      case 'chat': return `💬 ${who} in ${esc(n.club)}: “${esc(n.body)}”`;
      default: return who;
    }
  }
  function newsCard() {
    if (!news || !news.length) return '';
    const seen = M.newsSeen || 0;
    return `<div class="card"><div class="row"><h3 class="grow">What's new</h3>${news.length > 4 ? `<button class="btn sm ghost" data-act="newsAll">${newsAll ? 'Show less' : 'Show all ' + news.length}</button>` : ''}</div>
      <div class="mt8">${news.slice(0, newsAll ? 60 : 4).map(n => `<div class="news ${newsT(n) > seen ? 'new' : ''}"><div class="grow small">${newsLine(n)}</div><span class="xs dim">${agoShort(n.at)}</span></div>`).join('')}</div></div>`;
  }
  ACT.newsAll = () => { newsAll = !newsAll; A.rerender(); };
  function newsSeen() { if (!news || !unread()) return; M.newsSeen = Math.max(M.newsSeen || 0, ...news.map(newsT)); S.saveMeta(); paintDot(); }
  if (C.beat && !C.beat.off()) C.beat.add('news', { want: () => C.signedIn() && !!C.profile() && !C.old, last: () => newsAt, every: () => 180000, go: () => loadNews(true) });          // 1.78 (32)
  else setInterval(() => { if (!document.hidden) loadNews(); }, 180000);

  // =====================================================================================================
  // "A new version is out" banner, and (for the person who looks after GymDay) telling friends about one
  // =====================================================================================================
  const APP = window.GYMDAY_APP || { code: 0, name: '' };
  function checkLatest(force) {
    if (!C.signedIn() || (!force && Date.now() - (M.latestAt || 0) < 6 * 3600000)) return;      // phone-only mode never talks to the server
    C.latest().then(v => { if (v === undefined) return;          // 1.62: couldn't ask (offline): keep what was known, ask again next time
      M.latestAt = Date.now(); M.latest = v && v.code ? { code: +v.code, name: String(v.name || ''), url: String(v.url || ''), notes: String(v.notes || '') } : null; S.saveMeta(); if (onView('days')) soft(); });
  }
  // 1.30: a copy installed from Google Play is updated by Google Play, and an iPhone by the App Store: no banner, no announcing
  const storeCopy = () => { if (window.GYMDAY_IOS || window.GYMDAY_WEB) return true; try { return !!(S.isAndroid && window.Android.installer && /^com\.(android\.vending|google\.android\.feedback)$/.test(window.Android.installer() || '')); } catch (e) { return false; } };          // 1.48: GYMDAY_WEB = the browser copy (GitHub Pages), which updates with the site, never by an .apk
  function banner() {
    const v = M.latest; if (storeCopy() || !v || !(v.code > APP.code) || !/^https:\/\//i.test(v.url)) return '';
    if (M.latestHide && M.latestHide.code === v.code && Date.now() - M.latestHide.at < 3 * 86400000) return '';
    return `<div class="card upd"><div class="title">GymDay ${esc(v.name)} is out</div><p class="small muted mt4">${v.notes ? esc(v.notes.replace(/[.!\s]+$/, '')) + '.' : 'A newer version than the one on this phone.'} Your workouts stay as they are when you install it.</p>
      <div class="row mt12"><button class="btn grow" data-act="updLater">Later</button><button class="btn primary grow" data-act="updGet">Get it</button></div></div>`;
  }
  // 1.61: a notice from the person who looks after GymDay (for example if something ever goes wrong with people's data).
  // Asked for when signed in, at most every 30 minutes; shown at the top of Today until closed; a new or changed notice shows again.
  function checkNotice(force) {
    if (!C.signedIn() || !C.notice || (!force && Date.now() - (M.noticeAt || 0) < 30 * 60000)) return;
    C.notice().then(v => {
      if (v === undefined) return;            // 1.62: couldn't ask (offline): a notice already shown stays, and it is asked again next time
      const was = JSON.stringify(M.notice || null);
      M.noticeAt = Date.now();
      M.notice = v ? { level: ['info', 'warn', 'urgent'].includes(v.level) ? v.level : 'info', title: String(v.title || '').slice(0, 80), body: String(v.body || '').slice(0, 600),
        url: /^https:\/\/\S+$/i.test(String(v.url || '')) ? String(v.url) : '', at: String(v.at || '') } : null;
      S.saveMeta(); if (was !== JSON.stringify(M.notice) && onView('days')) soft();
    });
  }
  function noticeCard() {
    const v = M.notice; if (!v || !v.title || M.noticeHide === v.at) return '';
    const ic = v.level === 'urgent' ? '⚠' : v.level === 'warn' ? '!' : 'i';
    return `<div class="card ntc161 ${v.level}" role="${v.level === 'info' ? 'status' : 'alert'}"><div class="row" style="align-items:flex-start;gap:10px"><span class="ntc161-ic" aria-hidden="true">${ic}</span><div class="grow">
      <div class="xs dim">A notice from GymDay</div><div class="title">${esc(v.title)}</div>${v.body ? `<p class="small mt4 ntc161-b">${esc(v.body)}</p>` : ''}</div></div>
      <div class="row mt12">${v.url ? `<button class="btn grow" data-act="noticeClose">Close</button><button class="btn primary grow" data-act="noticeOpen">Read more</button>` : `<button class="btn grow" data-act="noticeClose">Close</button>`}</div></div>`;
  }
  ACT.noticeClose = () => { if (M.notice) { M.noticeHide = M.notice.at; S.saveMeta(); } A.rerender(); };
  ACT.noticeOpen = () => { const u = M.notice && M.notice.url; if (!u || !/^https:\/\//i.test(u)) return; if (S.isAndroid && window.Android.openUrl) window.Android.openUrl(u); else window.open(u, '_blank', 'noopener'); };
  // the switch (Settings -> Account -> Notice to everyone), for the person who looks after GymDay
  ACT.noticeAdminOpen = async () => {
    let n = null;
    try { n = await C.noticeAdmin(); } catch (e) { if (/gd_notice_admin|Could not find the function/i.test(e.message || '')) { toast('The server needs update v1.14 first'); return; } toast(e.message || 'Could not load the notice'); return; }
    n = n || { on: false, level: 'warn', title: '', body: '', url: '' };
    const opt = (v, t) => `<option value="${v}"${n.level === v ? ' selected' : ''}>${t}</option>`;
    A.openSheet(`<h2>Notice to everyone</h2><p class="muted mb12">Shows at the top of Today on every signed-in GymDay (1.61 and newer) until each person closes it. ${n.on ? '<b>It is on now.</b>' : 'It is off now.'}</p>
      ${A.fl({ id: 'ntcLevel', label: 'Kind', kind: 'select', options: `${opt('info', 'Information')}${opt('warn', 'Warning')}${opt('urgent', 'Urgent')}` })}
      ${A.fl({ id: 'ntcTitle', label: 'Title', value: n.title || '', ph: 'e.g. Please check your account', attrs: 'maxlength="80"' })}
      ${A.fl({ id: 'ntcBody', label: 'What to say', kind: 'area', value: n.body || '', ph: 'What happened, what it means for people, and what they should do', attrs: 'maxlength="600" rows="5"' })}
      ${A.fl({ id: 'ntcUrl', label: 'Link (optional)', value: n.url || '', ph: 'https://… opens from “Read more”', attrs: 'inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="300"' })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row">${n.on ? '<button class="btn grow" id="ntcOff" data-act="noticeAdminOff">Turn off</button>' : '<button class="btn grow" data-act="closeSheet">Cancel</button>'}<button class="btn primary grow" id="ntcOn" data-act="noticeAdminOn">${n.on ? 'Update' : 'Show to everyone'}</button></div>`);
  };
  const ntcForm = () => ({ level: ($('#ntcLevel') || {}).value || 'info', title: (($('#ntcTitle') || {}).value || '').trim(), body: (($('#ntcBody') || {}).value || '').trim(), url: (($('#ntcUrl') || {}).value || '').trim() });
  ACT.noticeAdminOn = () => {
    const f = ntcForm();
    if (!f.title) { A.fieldErr('ntcTitle', 'Give the notice a title.'); return; }
    if (f.url && !/^https:\/\/\S+$/i.test(f.url)) { A.fieldErr('ntcUrl', 'The link has to start with https://.'); return; }
    clubDo('ntcOn', 'Saving…', () => C.noticeSet(true, f.title, f.body, f.level, f.url), () => { checkNotice(true); toast('The notice is on'); });
  };
  ACT.noticeAdminOff = () => {
    const f = ntcForm();
    clubDo('ntcOff', 'Saving…', () => C.noticeSet(false, f.title, f.body, f.level, f.url), () => { M.notice = null; S.saveMeta(); checkNotice(true); toast('The notice is off'); });
  };
  ACT.updLater = () => { M.latestHide = { code: M.latest.code, at: Date.now() }; S.saveMeta(); A.rerender(); };
  ACT.updGet = () => { const u = M.latest && M.latest.url; if (!u) return; if (S.isAndroid && window.Android.openUrl) window.Android.openUrl(u); else window.open(u, '_blank'); };
  function aboutRow() {
    const p = C.profile(); if (storeCopy() || !C.signedIn() || !p || !p.admin || !APP.code) return '';
    return `<button class="btn block mt12" data-act="announceOpen">Tell friends about a new version</button>`;
  }
  ACT.announceOpen = () => {
    A.openSheet(`<h2>Tell friends about this version</h2><p class="muted mb12">Everyone on an older GymDay gets a banner with a button that opens your link. This phone has <b>${esc(APP.name)}</b>, so that is the version announced.</p>
      ${A.fl({ id: 'annUrl', label: 'Link to the .apk', value: (M.latest && M.latest.code === APP.code && M.latest.url) || '', ph: 'https://…', attrs: 'inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false"' })}
      ${A.fl({ id: 'annNotes', label: 'What is new, in a line', ph: 'e.g. Club records and comments', attrs: 'maxlength="200"' })}
      <div class="auth-err hidden" id="authErr"></div>
      <div class="row"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="annBtn" data-act="announceSave">Announce</button></div>`);
  };
  ACT.announceSave = () => {
    const url = ($('#annUrl').value || '').trim(), notes = ($('#annNotes').value || '').trim();
    if (!/^https:\/\/\S+$/i.test(url)) { A.fieldErr('annUrl', 'Paste a link that starts with https://.'); return; }
    clubDo('annBtn', 'Saving…', () => C.setLatest(APP.code, APP.name, url, notes), () => { M.latestAt = 0; checkLatest(true); toast('Announced'); });
  };

  // =====================================================================================================
  // Keep the screens in step with the account
  // =====================================================================================================
  C.on(ev => {
    if (ev === 'status') { const l = $('#syncLine'); if (l) l.innerHTML = syncLine(); }
    else if (ev === 'data' || ev === 'photos') soft();
    else if (ev === 'auth') {
      const uid = ccUid();
      if (uid !== authUid) { authUid = uid; if (uid) forgetClubs(); }              // someone else signed in (or the same one after another): nothing of the last account's pages is left
      if (!C.signedIn()) { forgetClubs(); paintDot(); }
      else if (C.profile()) loadNews();
      if (['settings', 'setPage', 'clubs'].includes(A.top().name)) soft();
    }
  });
  setInterval(() => { const l = $('#syncLine'); if (l && C.state.status === 'ok') l.innerHTML = syncLine(); }, 30000);

  // 1.66: the round button at the top of every tab: your picture, when you have one
  const mePic = () => { try { const C = window.Cloud, u = C && C.signedIn && C.signedIn() ? C.user() : null, p = u ? C.profile() : null; return p && +p.avatar_at ? picGet('u', u.id, +p.avatar_at) || '' : ''; } catch (e) { return ''; } };
  window.CloudUI = { quiet: () => { if (!C.signedIn()) return; if (!clubList) loadClubs(); loadNews(); loadLive(); }, mePic, ccGet, ccPut, ccUid, forgetLast, settingsCard, accountPage, banner, noticeCard, checkNotice, aboutRow, feedAt: i => { if (String(i).includes('|')) return window.Posts171 ? window.Posts171.find(String(i)) : null; const d = curClub(); return d && d.feed ? d.feed[+i] || null : null; },
    loadClubs: () => Promise.resolve(loadClubs(true)), openComments, news: () => news, newsNow: () => Promise.resolve(loadNews(true)), chatLook: id => { if (clubTab === 'chat' && onView('club', id)) loadChat(id); },          // 1.78 (18): something came while GymDay is open
     newsLine, agoShort, live: () => liveList, openClub: (id, part) => { openClub(id); if (part) { clubTab = part; A.rerender(); } },          // 1.71: for posts
    soft, face, KINDS, whoLine, whoList, clubs: () => clubList, clubsKept: clubListNow, saveAvatar, daysTab: id => { clubTab = 'days'; refreshClub(id); } };          // 1.57: daysTab for sharing days (sharedays.js)                                          // 1.48: for food in clubs (clubfood.js)      // v1.28: feedAt for "Do this workout"
  // 1.55: the first screen is drawn once every script has loaded (DOMContentLoaded), not halfway through: what the scripts after
  // this one add to a screen (the Ask bar on Today, "I use GymDay for", the last touches) is there from the first look, not only
  // after the screen is drawn again. Before, Today opened without its Ask bar.
  const boot = () => A.boot(C.configured && !M.welcomed && !C.signedIn() ? 'welcome' : null);
  if (window.__v155 !== false && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else if (window.__v155 !== false) setTimeout(boot, 0); else boot();          // (loaded late: still after the rest of this file)
  C.start();
  paintDot(); setTimeout(() => { loadNews(); checkLatest(); checkNotice(); }, 1500);
  const resume1 = window.appResume; window.appResume = () => { if (resume1) resume1(); loadNews(); checkLatest(); checkNotice(); };
  // opened by an invite link while the app was closed
  try { const c = S.isAndroid && window.Android.pendingJoin ? window.Android.pendingJoin() : ''; if (c) setTimeout(() => window.onJoinLink(c), 600); } catch (e) { }
  // ============================================================== training now (v1.7)
  // While a workout is running the app tells the server every few minutes; club mates see "training now" next to the name.
  // The server forgets it 20 minutes after the last word, so a phone that dies mid-workout does not stay "training" for ever.
  // Off with one switch in Settings, and never sent by someone who shares nothing with clubs.
  let liveList = null, liveAt = 0, liveOld = false, liveBusy = false;
  const liveOn = () => D.settings.live !== false;
  function loadLive(force) {
    if (liveOld || liveBusy || !C.signedIn() || !C.profile()) return;
    if (!force && liveList && Date.now() - liveAt < 30000) return;
    liveBusy = true;
    C.liveNow().then(l => { const was = JSON.stringify(liveList); liveList = Array.isArray(l) ? l : []; liveAt = Date.now(); if (JSON.stringify(liveList) !== was && (onView('clubs') || onView('club') || onCards())) soft(); })
      .catch(e => { if (e && e.code === 'PGRST202') liveOld = true; })                 // a server that has not had its v1.7 update: the feature just stays hidden
      .then(() => { liveBusy = false; });
  }
  const liveIn = id => (liveList || []).filter(x => x.club_id === id);
  const sinceMin = t => Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60000));
  function liveLine(id) {
    const l = liveIn(id); if (!l.length) return '';
    const who = l.map(x => (x.me ? 'You' : x.name));
    // 1.62 (19): overlapping faces first; a tap fans them out for a moment (anim162.js)
    const faces = l.slice(0, 4).map(x => face(x.user_id, x.me ? 'You' : x.name, x.avatar_at)).join('') + (l.length > 4 ? `<span class="av more">+${l.length - 4}</span>` : '');
    return `<div class="live-line mt8"><span class="fstack162" data-act="faces162" role="button" tabindex="0" aria-label="Show the faces">${faces}</span><span class="lt162"><i class="live-dot"></i>${esc(who.length > 2 ? `${who[0]}, ${who[1]} and ${who.length - 2} more` : who.join(' and '))} ${l.length === 1 && !l[0].me ? 'is' : 'are'} training now</span></div>`;
  }
  function liveStrip(id) {
    const l = liveIn(id); if (!l.length) return '';
    return `<div class="card" id="liveCard"><div class="k2"><i class="live-dot"></i>Training now</div>${l.map(x => `<div class="list-item ${x.me ? '' : 'tap'}" ${x.me ? '' : `data-act="memberOpen" data-u="${esc(x.user_id)}" data-id="${esc(id)}"`}>${av(x.name)}<div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${x.me ? 'You' : esc(x.name)}</div>
      <div class="xs muted ellipsis">${x.day ? esc(x.day) + ' · ' : ''}${sinceMin(x.since) < 1 ? 'just started' : sinceMin(x.since) + ' min in'}</div></div></div>`).join('')}</div>`;
  }
  let beatState = null, beatAt = 0;
  function liveBeat() {
    if (liveOld || !C.configured || !C.signedIn() || !C.profile()) return;
    const want = !!D.active && liveOn() && C.profile().share !== 'none', now = Date.now();
    if (beatState === null && !want) { beatState = false; return; }             // nothing running when the app opened: nothing to say
    if (want === beatState && (!want || now - beatAt < 240000)) return;
    beatState = want; beatAt = now;
    C.live(want, want ? (D.active.dayName || '') : '').then(() => { if (liveList) loadLive(true); })
      .catch(e => { if (e && e.code === 'PGRST202') liveOld = true; else beatState = null; });       // try again at the next chance
  }
  setInterval(liveBeat, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) liveBeat(); });
  const after0 = A.afterRender;
  A.afterRender = name => { if (after0) after0(name); liveBeat(); };
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (C.configured && C.signedIn() ? `<div class="row" style="padding:6px 0"><div class="grow">Show my clubs when I'm training<div class="xs dim">A “training now” mark next to your name while a workout is running</div></div><input type="checkbox" data-bind="optLive" ${liveOn() ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'optLive') { D.settings.live = t.checked; S.save(); liveBeat(); } });
  // 1.35.2: reading by AI, said plainly and switched off here (then GymDay asks again before reading anything)
  window.SettingsRows.push(() => (C.configured && C.aiOk ? `<div class="row" style="padding:6px 0"><div class="grow">Let AI read photos<div class="xs dim">The photos, screenshots and food names you choose are read on GymDay's server by Claude, an AI made by Anthropic. Off: GymDay asks first.</div></div><input type="checkbox" data-bind="optAi" ${C.aiOk() ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'optAi') { C.aiSet(t.checked); toast(t.checked ? 'AI reading is on' : 'AI reading is off: GymDay asks before reading anything'); } });

  // an invite link that is still waiting (tapped before signing in, or before the app had started): ask once the person is in
  let joinShown = '';
  const after1 = A.afterRender;
  A.afterRender = name => {
    if (after1) after1(name);
    const code = M.pendingJoin;
    if (code && code !== joinShown && C.signedIn() && C.profile() && !(VIEWS[name] || {}).noNav && $('#sheet').classList.contains('hidden')) { joinShown = code; joinAsk(code); }
  };
  if (M.pendingJoin) setTimeout(() => A.afterRender(A.top().name), 1200);
})();
