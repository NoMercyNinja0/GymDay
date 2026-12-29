/* GymDay 1.68 · Check this phone (check168.js): Settings → About → Check this phone.
   Every build so far was sent out untried on a real phone, and a fault on someone's phone left no trace. This page shows, on the phone:
   which GymDay and which phone, how long GymDay took to open (noted by diag168.js), how many pictures a second the moving figure of
   an exercise gets (a check of a few seconds, when asked), the size of the log, and the notes of what went wrong (diag168.js).
   Nothing leaves the phone by itself. "Send to GymDay by email" opens the person's own email app with the report as its text;
   "Share or copy" hands the same text to the phone's share sheet. The report is shown in full on the page first. GymDay puts no name, no
   email address and nothing that was logged in it: only counts, and the faults' own words with addresses and quoted text cut out.
   New look only. Off: window.__diag168 = false (the row in About and the notes go too). */
(function () {
  'use strict';
  const A = window.App, S = window.Store;
  if (!A || !A.VIEWS || !S) return;
  const { $, esc, ACT, VIEWS } = A, D = S.data, M = S.meta, DG = () => window.Diag168;
  const on = () => window.__diag168 !== false && !!DG() && !!(window.N166 && window.N166.on());
  const toast = m => { if (window.toast) window.toast(m); };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const stamp = t => { const d = new Date(t), h = d.getHours(); return `${d.getDate()} ${MON[d.getMonth()]}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  const secs = ms => (Math.max(0, ms) / 1000).toFixed(1) + ' s';
  const mb = n => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
  const count = (n, one, many) => `${Math.round(n).toLocaleString('en-US')} ${n === 1 ? one : many}`;
  const speedWord = f => (f >= 50 ? 'Smooth' : f >= 30 ? 'Fine' : 'Slow');
  function phone() {
    const ua = navigator.userAgent || '', am = /Android ([\d.]+); ([^;)]+?)(?: Build\/|\))/.exec(ua), im = /(iPhone|iPad)[^;]*; CPU (?:iPhone )?OS ([\d_]+)/.exec(ua), wv = /Chrome\/(\d+)/.exec(ua), sf = /AppleWebKit\/([\d.]+)/.exec(ua);
    return { name: am ? am[2].trim() : im ? im[1] : (S.isAndroid ? 'An Android phone' : 'A browser'), os: am ? 'Android ' + am[1] : im ? 'iOS ' + im[2].replace(/_/g, '.') : '', web: wv ? 'web view ' + wv[1] : sf ? 'WebKit ' + sf[1] : '' };
  }
  let run = null;          // the check of the moving figure, while it runs
  function facts() {
    const dg = DG(), app = window.GYMDAY_APP || {}; let size = 0; try { size = JSON.stringify(D).length; } catch (e) { /* too big to count: 0 */ }
    return { ph: phone(), app, opens: dg ? dg.opens() : [], probs: dg ? dg.list() : [], size, ses: (D.sessions || []).length, food: (D.food || []).length,
      fs: (document.documentElement.style.getPropertyValue('--fs') || '1').trim(), theme: document.documentElement.dataset.theme || 'dark', w: window.innerWidth, h: window.innerHeight, dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100, anim: M.check168 || null };
  }
  // 1.78: how the log is kept (one file and the changes after it) and how it went to the account (only what changed, or the whole log)
  const kept = () => { const l = S.log ? S.log() : null; return !l || !l.on || !l.gen ? '' : l.lines ? `One file, and ${count(l.lines, 'change', 'changes')} after it` : 'One file'; };
  const sentHow = () => { const c = M.sy, up = window.Cloud && window.Cloud.signedIn(); if (!c || !up || !((c.part || 0) + (c.whole || 0))) return ''; const t = n => count(n, 'time', 'times'); return `${t(c.part || 0)} only what changed, ${t(c.whole || 0)} the whole log`; };
  const sentRest = () => { const c = M.sy || {}; return [['order', 'with the order'], ['merge', 'put together with another phone'], ['check', 'did not add up'], ['odd', 'another log than was sent'], ['err', 'refused'], ['same', 'compared, the same'], ['differ', 'compared, not the same']].filter(([k]) => c[k]).map(([k, w]) => `${c[k]} ${w}`).join(', '); };
  // the report: everything Send and Share pass on, and nothing else
  function report() {
    const f = facts(), L = [], o = f.opens, a = f.anim;
    L.push(`GymDay check, ${stamp(Date.now())}`);
    L.push(`GymDay ${f.app.name || '?'} (${f.app.code || '?'}) · ${[f.ph.name, f.ph.os, f.ph.web].filter(Boolean).join(' · ')}`);
    L.push(`Screen ${f.w} × ${f.h} at ${f.dpr}× · text size ${f.fs} · ${f.theme}`);
    L.push(o.length ? `Opened in ${secs(o[o.length - 1][1])} (from the pages’ start${o.length > 1 ? `; before: ${o.slice(0, -1).reverse().map(x => secs(x[1])).join(', ')}` : ''})` : 'Opening time: not measured yet');
    L.push(a ? `Moving figure: ${a.fps ? `${a.fps} pictures a second, ready after ${secs(a.ready)}` : `a picture instead (${a.why || 'no reason given'})`}, checked ${stamp(a.t)}` : 'Moving figure: not checked');
    L.push(`Log: ${mb(f.size)} · ${count(f.ses, 'workout', 'workouts')} · ${count(f.food, 'food entry', 'food entries')}${kept() ? ' · ' + kept().toLowerCase() : ''}`);
    if (sentHow()) L.push(`Sent to the account: ${sentHow()}${sentRest() ? ' (' + sentRest() + ')' : ''}`);
    L.push(f.probs.length ? `Problems noted: ${f.probs.length}` : 'Problems noted: none');
    f.probs.slice(-8).reverse().forEach((p, i) => L.push(`${i + 1}. ${stamp(p.t)} · v${p.v || '?'} · ${p.p || 'no page'} · ${p.m}${p.w ? ' · ' + p.w : ''}${p.n > 1 ? ' · ' + p.n + ' times' : ''}${p.s ? '\n   ' + p.s : ''}`));
    return L.join('\n');
  }
  VIEWS.phoneCheck = {
    html() {
      const f = facts(), o = f.opens, a = f.anim, row = (k, v) => `<div class="pc-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
      const animWord = a ? (a.fps ? `${speedWord(a.fps)}: ${a.fps} pictures a second` : 'A picture instead') : 'Not checked yet';
      const prob = p => `<div class="pc-prob"><b>${esc(p.m)}</b><span>${esc([stamp(p.t), p.p ? 'on the page ' + p.p : '', p.n > 1 ? p.n + ' times' : '', 'build ' + (p.v || '?')].filter(Boolean).join(' · '))}</span></div>`;
      return `<div class="top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Check this phone</h1><div class="sub">Nothing leaves your phone unless you tap Send or Share</div></div></div>
        <div class="card pc-card"><h2 class="pc-h">This phone</h2><div class="pc-rows">${row('GymDay', `${f.app.name || '?'} (${f.app.code || '?'})`)}${row('Phone', [f.ph.name, f.ph.os].filter(Boolean).join(', '))}${f.ph.web ? row('Pages are drawn by', f.ph.web) : ''}${row('Screen', `${f.w} × ${f.h}`)}${row('Text size', f.fs === '1' ? 'Normal' : '× ' + f.fs)}</div></div>
        <div class="card pc-card"><h2 class="pc-h">Speed</h2><div class="pc-rows">${row('GymDay opened in', o.length ? secs(o[o.length - 1][1]) : 'Not measured yet')}${o.length > 1 ? row('The times before', o.slice(0, -1).reverse().map(x => secs(x[1])).join(', ')) : ''}${row('The moving figure', animWord)}${a && a.fps ? row('It was ready after', secs(a.ready)) : a ? row('Why', a.why || 'No reason given') : ''}${row('Your log', `${mb(f.size)}, ${count(f.ses, 'workout', 'workouts')}, ${count(f.food, 'food entry', 'food entries')}`)}${kept() ? row('Saved on your phone', kept()) : ''}${sentHow() ? row('Sent to your account', sentHow()) : ''}</div>
          <div class="pc-box" id="pcBox" hidden></div>
          <button type="button" class="btn block pc-btn" data-act="checkAnim" id="pcAnimBtn">${a ? 'Check the moving figure again' : 'Check the moving figure'}</button>
          <p class="pc-p">It plays one exercise for a few seconds and counts how many pictures your phone draws in a second. 50 or more is smooth. If your phone can’t keep up, GymDay shows a still picture instead.</p>
          <p class="pc-p">The opening time starts when GymDay’s pages begin to load. The phone’s own start of the app, just before that, is not in it.</p></div>
        <div class="card pc-card"><h2 class="pc-h">Problems noted</h2>${f.probs.length
          ? `<p class="pc-p">When something goes wrong in GymDay, a short note is kept here, on your phone. The newest is first.</p><div class="pc-probs">${f.probs.slice(-8).reverse().map(prob).join('')}</div><button type="button" class="btn block pc-btn" data-act="checkClear">Clear the notes</button>`
          : `<p class="pc-p">None. When something goes wrong in GymDay, a short note is kept here, on your phone: the time, the page and the fault’s own words. GymDay puts nothing else in it: not your name, not your email, not what you logged.</p>`}</div>
        <div class="card pc-card"><h2 class="pc-h">The report</h2><p class="pc-p">This is everything Send and Share pass on. Nothing else goes with it.</p><pre class="pc-rep" id="pcRep" tabindex="0" aria-label="The report">${esc(report())}</pre>
          <div class="pc-btns"><button type="button" class="btn primary block" data-act="checkSend">Send to GymDay by email</button><button type="button" class="btn block" data-act="checkShare">Share or copy</button></div></div>`;
    },
    leave() { stop(); }
  };
  function stop() { if (!run) return; run.dead = true; cancelAnimationFrame(run.raf); clearTimeout(run.t); try { if (run.v) run.v.destroy(); } catch (e) { /* already gone */ } run = null; }
  ACT.checkOpen = () => { if (on()) A.go('phoneCheck', {}); };
  ACT.checkClear = () => { if (DG()) DG().clear(); A.rerender(); toast('Notes cleared'); };
  // the moving figure: one exercise's 3D view for 3 seconds, counted in pictures a second (how often the phone gets round to a new picture)
  ACT.checkAnim = () => {
    if (run) return; const box = $('#pcBox'), G = window.GDMedia; if (!box) return;
    const done = res => { M.check168 = Object.assign({ t: Date.now() }, res); try { S.saveMeta(); } catch (e) { /* kept for this visit only */ } stop(); if (A.top && A.top().name === 'phoneCheck') A.rerender(); };
    const id = G && G.has && G.has('bench-press') ? 'bench-press' : ((window.EXERCISES || []).find(e => G && G.has && G.has(e.id)) || {}).id;
    const v = id && G.player ? G.player(id) : null; if (!v) { done({ fps: 0, why: 'no moving figure in this GymDay' }); return; }
    run = { v, t0: performance.now(), raf: 0, t: 0, dead: false }; const mine = run;
    box.hidden = false; const btn = $('#pcAnimBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    try { v.attach(box, null); } catch (e) { done({ fps: 0, why: 'the moving figure did not start' }); return; }
    const wait = () => {
      if (run !== mine || mine.dead) return; const st = v.state;
      if (st === 'live') {
        const ready = Math.round(performance.now() - mine.t0), s0 = performance.now(); let n = 0;
        const tick = () => { if (run !== mine || mine.dead) return; n++; const el = performance.now() - s0;
          if (v.state !== 'live') { done({ fps: 0, why: v.why || 'the 3D view stopped' }); return; }
          if (el >= 3000) { done({ fps: Math.max(1, Math.round(n / (el / 1000))), ready }); return; }
          mine.raf = requestAnimationFrame(tick); };
        mine.raf = requestAnimationFrame(tick); return;
      }
      if (st === 'picture') { done({ fps: 0, why: v.why || 'this phone shows pictures' }); return; }
      if (performance.now() - mine.t0 > 12000) { done({ fps: 0, why: 'the 3D view was not ready after 12 seconds' }); return; }
      mine.t = setTimeout(wait, 100);
    };
    wait();
  };
  const mailBody = () => report().slice(0, 1800);
  ACT.checkSend = () => {
    const app = window.GYMDAY_APP || {}, to = A.mailAddr || '', url = `mailto:${to}?subject=${encodeURIComponent('GymDay check (' + (app.name || '') + ')')}&body=${encodeURIComponent('\n\n---\n' + mailBody())}`;
    if (S.isAndroid && window.Android && window.Android.openUrl) { window.Android.openUrl(url); return; }
    A.openSheet(`<h2>Send to GymDay</h2><p class="small">Your email app opens with the report as its text. Add a line about what went wrong if you like.</p><a class="btn primary block mt16" href="${esc(url)}">Open my email app</a><button class="btn block mt8" data-act="closeSheet">Close</button>`);
  };
  ACT.checkShare = async () => {
    const text = report();
    try {
      if (S.isAndroid && window.Android && window.Android.share) { window.Android.share(text); return; }
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); toast('Copied. Paste it where you want to send it.');
    } catch (e) { if (e && e.name === 'AbortError') return; toast('Could not share it. Hold a finger on the report to copy it.'); }
  };
  // the row in Settings → About, above Contact
  if (VIEWS.setPage) { const h0 = VIEWS.setPage.html;
    VIEWS.setPage.html = function (p) {
      const h = h0.call(this, p); if (!on() || !p || p.p !== 'about') return h;
      const at = h.indexOf('<button class="btn set-go" data-act="feedback">'); if (at < 0) return h;
      const K = window.SetKit, row = `<button class="btn set-go" data-act="checkOpen">${K && K.tile ? K.tile('phone') : '<span class="set-ic"></span>'}<span class="grow">Check this phone<span class="xs dim">How GymDay runs here, and anything that went wrong</span></span><span class="chev">›</span></button>`;
      return h.slice(0, at) + row + h.slice(at);
    }; }
  // the round Ask button would lie over the report: not on this page
  { const a0 = A.afterRender; A.afterRender = name => { if (a0) a0(name); document.body.classList.toggle('pc168', name === 'phoneCheck'); }; }
  window.Check168 = { on, report, facts, stop };
})();
