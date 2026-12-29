/* GymDay 1.62 · Motion and small touches (anim162.js). Part by part, each in its own try, so one
   that cannot start never stops the others. Everything that moves is off when the phone's Reduce motion is on (nothing is lost:
   the state just changes at once). Nothing here changes what a tap does.
    7 the theme change spreads out from where you tapped (a circle of the new colours)
    8 steps are joined by a line that fills as you go (the tour, sharing days, importing a program)
    9 a counter near the end of a box's room ("12 left", "Limit reached"), and a drawn tick when an email looks right
   10 the end of a list stretches a little and springs back
   12 more buttons need a hold to confirm (club delete, removing a member, ending a food challenge, discarding a workout)
   13 select the words of a comment, an Ask answer or a challenge note: a small Copy / Share bar appears
   14 a small burst for the last set of an exercise, today's protein goal and a challenge day
   17 a number that changes rolls to its new digits
   18 a new record, a badge and the year in review: the letters settle into place
   19 the people training now are overlapping faces that fan out when tapped
   21 a tick is drawn when you tick a set, a supplement, a challenge day
   22 a row you slide sideways lifts the card in the middle and calms the ones at the edge
   23 a deleted row folds away
   30 an inner corner follows its outer one (a pill inside a rounded box)
   (20, the stack of messages, is in motion.js; 24, the glide's "lens", is in motion.js too.) */
(function () {
  const A = window.App, S = window.Store;
  if (!A) return;
  const ACT = A.ACT;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const buzz = ms => { try { if (S.isAndroid && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const esc = A.esc || (s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const root = document.documentElement;
  const errs = window.__anim162Err = [];
  const feat = (name, fn) => { try { fn(); } catch (e) { errs.push(name + ': ' + (e && e.message)); } };
  const wrap = (name, fn) => { const f0 = ACT[name]; if (f0) ACT[name] = function (el) { const r = f0.apply(this, arguments); try { fn(el, r); } catch (e) { errs.push('wrap ' + name + ': ' + (e && e.message)); } return r; }; };
  let lastTap = null;          // where the finger last went down, and on what
  document.addEventListener('pointerdown', e => { lastTap = { x: e.clientX, y: e.clientY, el: e.target, t: Date.now() }; }, true);
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

  // ---------------- the drawn tick (21): one picture, drawn once, right after you tick ----------------
  const TICK = A.tick162 || '<svg class="tick162" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path pathLength="20" d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  A.tick162 = TICK;
  const draw = el => {
    const s = el && (el.matches && el.matches('svg') ? el : el.querySelector('svg')); if (!s || calm()) return;
    const p = s.querySelector('path'); if (p && !p.hasAttribute('pathLength')) p.setAttribute('pathLength', '20');
    s.classList.remove('draw162'); void s.getBoundingClientRect(); s.classList.add('draw162');
  };
  A.drawTick = draw;

  // ---------------- 7: the theme spreads out from where you tapped ----------------
  feat('reveal', () => {
    function ink(go, x, y, rad, light) {
      const d = document.createElement('div'); d.className = 'ink162'; d.setAttribute('aria-hidden', 'true');
      d.style.cssText = `left:${x - rad}px;top:${y - rad}px;width:${rad * 2}px;height:${rad * 2}px;background:${light ? K178('#F2F6FC') : window.Look && window.Look.canBlack && window.Look.canBlack() && S.meta.black !== false ? '#000' : K178('#05080F')}`;
      document.body.appendChild(d);
      const a = d.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.22,.7,.2,1)', fill: 'forwards' });
      let done = false; const next = () => { if (done) return; done = true; go(); d.style.transition = 'opacity .24s'; d.style.opacity = '0'; setTimeout(() => d.remove(), 300); };
      a.onfinish = next; setTimeout(next, 900);
    }
    window.Reveal162 = {
      // go: what changes the theme (it runs once, now or in the middle of the move); fromEl: the control that was used
      run(go, fromEl, willLight) {
        if (calm() || !root.animate) { go(); return; }
        let x = innerWidth / 2, y = innerHeight / 2;
        const r = fromEl && fromEl.getBoundingClientRect && fromEl.getBoundingClientRect();
        if (lastTap && Date.now() - lastTap.t < 1500) { x = lastTap.x; y = lastTap.y; } else if (r && r.width) { x = r.left + r.width / 2; y = r.top + r.height / 2; }
        const rad = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
        if (document.startViewTransition) {
          let ran = false; const once = () => { if (!ran) { ran = true; go(); } };
          const fin = () => root.classList.remove('reveal162');
          root.classList.add('reveal162');
          try {
            const vt = document.startViewTransition(once);
            if (vt.ready) vt.ready.then(() => { root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] }, { duration: 520, easing: 'cubic-bezier(.22,.7,.2,1)', pseudoElement: '::view-transition-new(root)' }); }).catch(() => { });
            if (vt.finished) vt.finished.then(fin, fin);
            setTimeout(() => { once(); }, 1500);      // the choice is never left undone
          } catch (e) { fin(); once(); }
          return;
        }
        ink(go, x, y, rad, !!willLight);
      }
    };
  });

  // ---------------- 8: steps joined by a line that fills ----------------
  feat('steps', () => {
    const last = {};
    const paint = (el, k) => {
      el.querySelectorAll('.stn162').forEach((n, i) => { n.classList.toggle('done', i < k); n.classList.toggle('on', i === k); });
      el.querySelectorAll('.stl162').forEach((l, i) => l.classList.toggle('fill', i + 1 <= k));
    };
    // flow: a name for the steps (it remembers the step you came from, so the line can fill from there); i: this step (0 first)
    A.steps162 = (flow, i, n, labels) => {
      const was = last[flow]; last[flow] = i;
      const from = (!calm() && i > 0 && was != null && was !== i && was >= 0 && was < n) ? was : i;
      let h = `<div class="stp162" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}" aria-label="Step ${i + 1} of ${n}${labels && labels[i] ? ': ' + esc(labels[i]) : ''}" data-flow="${esc(flow)}" data-to="${i}"${from !== i ? ` data-from="${from}"` : ''}>`;
      for (let k = 0; k < n; k++) {
        if (k) h += `<i class="stl162${k <= from ? ' fill' : ''}"></i>`;
        h += `<b class="stn162${k < from ? ' done' : k === from ? ' on' : ''}"></b>`;
      }
      return h + '</div>';
    };
    A.stepsEnd162 = flow => { delete last[flow]; };
    const promote = () => $$('.stp162[data-from]').forEach(el => {
      const to = +el.dataset.to; el.removeAttribute('data-from'); void el.offsetWidth; paint(el, to);
    });
    ['#sheet', '#view'].forEach(sel => { const t = $(sel); if (t) new MutationObserver(() => { if (t.querySelector('.stp162[data-from]')) promote(); }).observe(t, { childList: true, subtree: true }); });
    // a flow that ends (its sheet closes) starts again from its first step next time
    const sh = $('#sheet'); if (sh) new MutationObserver(() => { if (sh.classList.contains('hidden')) Object.keys(last).forEach(k => delete last[k]); }).observe(sh, { attributes: true, attributeFilter: ['class'] });
  });

  // ---------------- 9: typing feedback ----------------
  feat('typing', () => {
    let pill = null, live = null, cur = null, said = -1, raf = 0;
    const EXCL = 'input[type=search], input[type=number], input[type=password], input[type=tel], input[type=date], input[type=time], input[autocomplete="one-time-code"], input[inputmode=numeric]';
    const eligible = el => !!(el && el.matches && el.matches('input[maxlength], textarea[maxlength]') && !el.matches(EXCL) && el.maxLength >= 20 && el.maxLength <= 1000);
    const thr = max => Math.max(10, Math.min(40, Math.round(max * 0.15)));
    const make = () => {
      if (pill) return;
      pill = document.createElement('div'); pill.id = 'cnt162'; pill.setAttribute('aria-hidden', 'true'); pill.hidden = true; document.body.appendChild(pill);
      live = document.createElement('div'); live.id = 'cnt162live'; live.className = 'sr162'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.appendChild(live);
    };
    const hide = () => { if (pill) pill.hidden = true; };
    function place() {
      raf = 0; if (!cur || pill.hidden) return;
      const r = cur.getBoundingClientRect(), vv = window.visualViewport, vh = vv ? vv.height : innerHeight;
      if (r.bottom < 0 || r.top > vh || !r.width) { pill.style.visibility = 'hidden'; return; }
      pill.style.visibility = '';
      const w = pill.offsetWidth;
      pill.style.left = Math.max(4, Math.min(innerWidth - w - 4, r.right - w - 8)) + 'px';
      pill.style.top = Math.max(2, r.top - 9) + 'px';
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(place); };
    function refresh(say) {
      make(); const el = cur;
      if (!el || !el.isConnected) { cur = null; hide(); return; }
      const max = el.maxLength, rem = max - el.value.length;
      if (rem > thr(max)) { hide(); said = -1; return; }
      pill.textContent = rem <= 0 ? 'Limit reached' : rem + ' left';
      pill.classList.toggle('full', rem <= 0); pill.classList.toggle('low', rem > 0 && rem <= 5);
      pill.hidden = false; place();
      if (say) { const key = rem <= 0 ? 0 : rem <= 5 ? 5 : rem <= 10 ? 10 : -1; if (key >= 0 && key !== said) { said = key; live.textContent = rem <= 0 ? 'Limit reached' : rem + ' characters left'; } }
    }
    document.addEventListener('focusin', e => { if (eligible(e.target)) { cur = e.target; said = -1; refresh(false); } else if (cur) { cur = null; hide(); } });
    document.addEventListener('focusout', e => { if (e.target === cur) { cur = null; hide(); } });
    document.addEventListener('input', e => { if (e.target === cur) refresh(true); }, true);
    document.addEventListener('beforeinput', e => {          // typing more when there is no room: the pill nudges
      if (e.target !== cur || !/^insert/.test(e.inputType || '') || calm()) return;
      const el = cur; if (el.selectionStart !== el.selectionEnd) return;
      if (el.value.length >= el.maxLength && pill && !pill.hidden) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); buzz(12); }
    }, true);
    window.addEventListener('scroll', later, true); window.addEventListener('resize', later);
    if (window.visualViewport) { visualViewport.addEventListener('resize', later); visualViewport.addEventListener('scroll', later); }
    // an email that looks right gets a drawn tick (the "does not look like an email" words are cloudui.js's own)
    const mailOk = v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
    const timers = new WeakMap();
    document.addEventListener('input', e => {
      const i = e.target; if (!i || !i.matches || !i.matches('#authEmail, #pwEmail')) return;
      clearTimeout(timers.get(i));
      timers.set(i, setTimeout(() => {
        const box = i.closest('.fl'); if (!box || !i.isConnected) return;
        const ok = mailOk(i.value.trim()), has = box.querySelector('.okt162');
        if (ok && !has) { const s = document.createElement('span'); s.className = 'okt162'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = TICK; box.appendChild(s); box.classList.add('ok162'); draw(s); }
        else if (!ok && has) { has.remove(); box.classList.remove('ok162'); }
      }, 220));
    });
  });

  // ---------------- 12: more buttons that need a hold ----------------
  feat('hold', () => { const H = window.Anim161 && window.Anim161.HOLD; if (H) ['clubDeleteYes', 'clubKickYes', 'cfStopYes', 'discardYes', 'clubNewCodeYes'].forEach(n => H.add(n)); });

  // ---------------- 21: a tick is drawn when you tick ----------------
  feat('ticks', () => {
    wrap('setDone', el => {
      const b = $(`.set-row .ok[data-si="${el.dataset.si}"][data-ri="${el.dataset.ri}"]`);
      if (b && b.closest('.set-row').classList.contains('done')) draw(b);
    });
    wrap('spToggle', el => {
      $$(`[data-act="spToggle"][data-id="${CSS.escape(el.dataset.id || '')}"][data-day="${CSS.escape(el.dataset.day || '')}"]`).forEach(b => { if (b.getAttribute('aria-pressed') === 'true') draw(b); });
    });
    wrap('cfTick', el => {
      const b = $(`.cf-tick[data-i="${CSS.escape(el.dataset.i || '')}"]`);
      if (b && b.getAttribute('aria-pressed') === 'true') { const s = b.querySelector('svg'); if (s) draw(s); }
    });
  });

  // ---------------- 14: a small burst ----------------
  function burst(x, y, n, spread) {
    if (calm()) return;
    const box = document.createElement('div'); box.className = 'burst162'; box.setAttribute('aria-hidden', 'true'); box.style.left = x + 'px'; box.style.top = y + 'px'; document.body.appendChild(box);
    const cols = ['var(--accent2)', 'var(--accent)', 'var(--green)', '#FFFFFF'];
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.style.background = cols[i % cols.length]; box.appendChild(p);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = spread * (0.55 + Math.random() * 0.45);
      try { p.animate([{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px, ${(Math.sin(a) * d).toFixed(1)}px) scale(.2)`, opacity: 0 }], { duration: 480 + Math.random() * 160, easing: 'cubic-bezier(.15, .75, .3, 1)', fill: 'forwards' }); } catch (e) { }
    }
    setTimeout(() => box.remove(), 900);
  }
  const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  feat('burst', () => {
    // the last set of an exercise
    wrap('setDone', el => {
      const b = $(`.set-row .ok[data-si="${el.dataset.si}"][data-ri="${el.dataset.ri}"]`); if (!b) return;
      const row = b.closest('.set-row'), card = b.closest('.sx'); if (!row || !card || !row.classList.contains('done')) return;
      const rows = card.querySelectorAll('.set-row'); if (!rows.length || ![...rows].every(r => r.classList.contains('done'))) return;
      const c = centre(b); burst(c[0], c[1], 12, 46); buzz(12);
    });
    // a day of a food challenge
    wrap('cfTick', el => {
      const b = $(`.cf-tick[data-i="${CSS.escape(el.dataset.i || '')}"]`);
      if (b && b.getAttribute('aria-pressed') === 'true') { const c = centre(b); burst(c[0], c[1], 14, 60); buzz(12); }
    });
    // today's protein goal, the moment it is reached (not when the page opens already reached; once a day)
    let day = '', was = null, fired = '', checked = 0;
    const reached = () => {
      try {
        const F = window.Food, C = window.Calories; if (!F || !F.targets || !C || !C.dayOf) return null;
        const d0 = new Date(); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime(), tg = F.targets(t0); if (!tg || !(tg.p > 0)) return null;
        const d = C.dayOf(t0); return !!d.food.length && d.protein >= tg.p * 0.95;
      } catch (e) { return null; }
    };
    const af = A.afterRender;
    A.afterRender = name => {
      if (af) af(name);
      if (calm() || Date.now() - checked < 250) return; checked = Date.now();
      const k = new Date().toDateString(), r = reached(); if (r == null) return;
      if (k !== day) { day = k; was = r; return; }
      if (r && was === false && fired !== k) { fired = k; burst(innerWidth / 2, Math.min(innerHeight * 0.3, 260), 18, 90); buzz(16); }
      was = r;
    };
  });

  // ---------------- 17: a number that changes rolls to its new digits ----------------
  feat('roll', () => {
    const SEL = '#view .stat .v, #view .mrow .n, #view .countup, #view [data-roll]';
    let prev = {}, view = '';
    const labelOf = el => { const c = el.closest('.stat, .mrow'), l = c && c.querySelector('.k, .k2, .nm'); return ((l && l.textContent) || el.getAttribute('data-roll') || '').trim().slice(0, 40); };
    const dig = c => c >= '0' && c <= '9';
    function roll(el, from, to) {
      const n = to.length, up = (parseFloat(to.replace(/[^\d.\-]/g, '')) || 0) >= (parseFloat(from.replace(/[^\d.\-]/g, '')) || 0);
      let h = '', idx = 0, any = false;
      for (let i = 0; i < n; i++) {
        const c = to[i], fi = from.length - n + i, f = fi >= 0 ? from[fi] : '';
        if (dig(c) && dig(f) && c !== f) {
          const a = +f, b = +c, k = up ? (b - a + 10) % 10 : (a - b + 10) % 10, col = [];
          for (let j = 0; j <= k; j++) col.push(up ? (a + j) % 10 : (b + j) % 10);          // up: the walk from the old digit to the new one, top to bottom; down: the new digit on top, the old one at the bottom
          h += `<span class="rl162 ${up ? 'up' : 'dn'}" style="--k:${k};--i:${idx++}"><span class="rs162">${c}</span><span class="rc162" aria-hidden="true">${col.map(d => `<b>${d}</b>`).join('')}</span></span>`; any = true;
        } else h += esc(c);
      }
      if (!any) return false;
      el.innerHTML = h;
      const w = el.querySelector('.rl162'); if (w) { const lh = w.offsetHeight; el.style.setProperty('--lh', lh + 'px'); }
      setTimeout(() => { if (el.isConnected && el.querySelector('.rl162')) { el.textContent = to; el.style.removeProperty('--lh'); } }, 560 + idx * 40);
      return true;
    }
    const af = A.afterRender;
    A.afterRender = name => {
      if (af) af(name);
      if (name !== view) { view = name; prev = {}; }
      const seen = {}, now = Date.now(), cur = {};
      $$(SEL).forEach(el => {
        if (el.children.length) return;
        const lab = labelOf(el), base = lab + '|' + (el.className || ''), nth = seen[base] = (seen[base] || 0) + 1, key = base + '#' + nth, text = el.textContent.trim();
        cur[key] = { text, t: (prev[key] && prev[key].t) || 0 };
        const p = prev[key];
        if (!p || p.text === text || calm() || text.length > 10 || /:/.test(text) || now - p.t < 1500) return;
        if (p.text.replace(/\d/g, '') !== text.replace(/\d/g, '') || !/\d/.test(text)) return;       // only the digits change; the words stay
        if (roll(el, p.text, text)) cur[key].t = now;
      });
      prev = cur;
    };
  });

  // ---------------- 18: the letters settle into place ----------------
  feat('decode', () => {
    const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghkmnpqrstuvwxyz23456789', seen = {};
    function decode(el) {
      if (calm() || !el || !el.isConnected || el.dataset.dc162 || el.children.length) return;
      const t = el.textContent; if (!t.trim() || t.length > 90) return;
      const now = Date.now(); if (seen[t] && now - seen[t] < 15000) return; seen[t] = now;
      el.dataset.dc162 = '1';
      el.innerHTML = `<span class="sr162">${esc(t)}</span><span aria-hidden="true"></span>`;
      const vis = el.lastChild, n = t.length, dur = Math.min(900, 360 + n * 14), t0 = performance.now();
      const pick = c => (/[A-Za-z0-9]/.test(c) ? CH[Math.floor(Math.random() * CH.length)] : c);
      const step = () => {
        if (!el.isConnected) return;
        const k = Math.min(1, (performance.now() - t0) / dur), cut = Math.floor(k * n);
        let o = ''; for (let i = 0; i < n; i++) o += i < cut ? t[i] : pick(t[i]);
        vis.textContent = o;
        if (k < 1) setTimeout(step, 36); else el.textContent = t;
      };
      step();
    }
    window.Decode162 = decode;
    const sh = $('#sheet');
    const sweep = () => { if (!sh || sh.classList.contains('hidden')) return; sh.querySelectorAll('.pr, h3').forEach(e => { if (e.tagName === 'H3' ? /^New records?$/.test(e.textContent.trim()) : /^(🏆|🎖)/.test(e.textContent.trim())) decode(e); }); };
    if (sh) new MutationObserver(sweep).observe(sh, { childList: true, subtree: true });
    let view = '';
    const af = A.afterRender;
    A.afterRender = name => { if (af) af(name); const opened = name !== view; view = name; if (opened && name === 'year') decode($('#view .top h1')); };
  });

  // ---------------- 19: the people training now are faces that fan out ----------------
  feat('faces', () => {
    ACT.faces162 = el => {
      const f = el && el.closest ? el.closest('.fstack162') || el : el; if (!f) return;
      f.classList.toggle('open', !f.classList.contains('open')); clearTimeout(f._ft);
      if (f.classList.contains('open')) f._ft = setTimeout(() => f.classList.remove('open'), 3200);
    };
  });

  // ---------------- 22: a row you slide sideways: the card cut by its edge shrinks and calms ----------------
  feat('depth', () => {
    const SEL = '.di-dcs, .kc-pins, .kc-strip, .kc-favrow';
    function apply(row) {
      const r = row.getBoundingClientRect(); if (!r.width) return;
      [...row.children].forEach(c => {
        if (calm()) { if (c._d162) { c.style.transform = ''; c.style.opacity = ''; c._d162 = 0; } return; }
        const cr = c.getBoundingClientRect(), w = cr.width || 1;
        const vis = Math.max(0, Math.min(cr.right, r.right) - Math.max(cr.left, r.left)) / w;
        if (vis >= 0.995 || vis <= 0) { if (c._d162) { c.style.transform = ''; c.style.opacity = ''; c._d162 = 0; } return; }
        c.style.transformOrigin = cr.left < r.left ? 'right center' : 'left center';
        c.style.transform = `scale(${(0.93 + 0.07 * vis).toFixed(3)})`; c.style.opacity = (0.6 + 0.4 * vis).toFixed(2); c._d162 = 1;
      });
    }
    const pending = new Set(); let raf = 0;
    const flush = () => { raf = 0; pending.forEach(apply); pending.clear(); };
    const queue = row => { pending.add(row); if (!raf) raf = requestAnimationFrame(flush); };
    document.addEventListener('scroll', e => { const t = e.target; if (t && t.matches && t.matches(SEL)) queue(t); }, true);
    const af = A.afterRender; A.afterRender = name => { if (af) af(name); $$(SEL).forEach(queue); };
    window.addEventListener('resize', () => $$(SEL).forEach(queue));
  });

  // ---------------- 23: a deleted row folds away ----------------
  feat('fold', () => {
    const pathOf = el => { const v = $('#view'), p = []; let n = el; while (n && n !== v && n.parentNode) { p.unshift(Array.prototype.indexOf.call(n.parentNode.children, n)); n = n.parentNode; } return n === v ? p : null; };
    const at = path => { let n = $('#view'); for (const i of path) n = n && n.children[i]; return n || null; };
    // rows: the elements (in the page) that run() is about to remove; run does the removing and the redraw. A picture of each row is
    // put back where it was and folds shut, so the rows below close up instead of jumping.
    window.Motion.fold = (rows, run) => {
      rows = (rows || []).filter(r => r && r.isConnected);
      if (calm() || !rows.length || !$('#view')) return run();
      const info = [];
      rows.forEach(r => {
        const p = pathOf(r); if (!p || !p.length || !r.parentNode) return;
        const g = r.cloneNode(true); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); g.querySelectorAll('[data-act]').forEach(n => n.removeAttribute('data-act'));
        g.setAttribute('aria-hidden', 'true'); g.setAttribute('inert', ''); g.classList.add('fold162');
        info.push({ path: p, pcls: r.parentNode.className, g, h: r.offsetHeight });
      });
      const res = run();
      info.sort((a, b) => { for (let i = 0; i < Math.min(a.path.length, b.path.length); i++) if (a.path[i] !== b.path[i]) return a.path[i] - b.path[i]; return a.path.length - b.path.length; });
      info.forEach(x => {
        try {
          const par = at(x.path.slice(0, -1)); if (!par || par.className !== x.pcls) return;
          x.g.style.height = x.h + 'px'; par.insertBefore(x.g, par.children[x.path[x.path.length - 1]] || null);
          void x.g.offsetHeight; x.g.classList.add('go'); setTimeout(() => x.g.remove(), 340);
        } catch (e) { }
      });
      return res;
    };
    const pre = (name, rowsOf) => { const f0 = ACT[name]; if (f0) ACT[name] = function (el) { let rows = []; try { rows = rowsOf(el) || []; } catch (e) { } const a = arguments, me = this; return window.Motion.fold(rows, () => f0.apply(me, a)); }; };
    pre('dayRemove', el => [el.closest('.day-row')]);
    pre('sxRemoveYes', el => [$(`#view .sx[data-i="${CSS.escape(el.dataset.i || '')}"]`)]);
    pre('kcSelDel', () => $$('#kcFood .list-item.kc-selrow.on'));
  });

  // ---------------- 13: select words: a small Copy / Share bar ----------------
  feat('selbar', () => {
    const ZONES = '.cm-b, .ask-a, .ask-q, .cf-note, .msg .txt, [data-sel]';
    let bar = null, timer = 0;
    const zoneOf = n => { const el = n && (n.nodeType === 1 ? n : n.parentElement); return el && el.closest ? el.closest(ZONES) : null; };
    const hide = () => { if (bar) bar.hidden = true; };
    const text = () => { const sel = window.getSelection && window.getSelection(); return sel && !sel.isCollapsed ? sel.toString().trim() : ''; };
    function make() {
      if (bar) return;
      bar = document.createElement('div'); bar.id = 'selbar162'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Selected text'); bar.hidden = true;
      bar.innerHTML = '<button type="button" data-a="copy">Copy</button><button type="button" data-a="share">Share</button>';
      bar.addEventListener('pointerdown', e => e.preventDefault());          // a tap on the bar keeps the selection
      bar.addEventListener('mousedown', e => e.preventDefault());
      bar.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button[data-a]'); if (b) act(b.dataset.a); });
      document.body.appendChild(bar);
    }
    async function copy(t) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) { }
      try { return !!document.execCommand('copy'); } catch (e) { return false; }
    }
    async function act(a) {
      const t = text(); if (!t) { hide(); return; }
      if (a === 'copy') { const ok = await copy(t); window.toast(ok ? 'Copied' : 'This phone would not copy it'); }
      else {
        try { if (S.isAndroid && window.Android && window.Android.share) { window.Android.share(t); } else if (navigator.share) { await navigator.share({ text: t }); } else { const ok = await copy(t); window.toast(ok ? 'Copied: this phone cannot share from here' : 'This phone cannot share from here'); } } catch (e) { /* cancelled */ }
      }
      try { window.getSelection().removeAllRanges(); } catch (e) { }
      hide();
    }
    function show() {
      const t = text(), sel = window.getSelection();
      if (!t || !sel.rangeCount) { hide(); return; }
      const z = zoneOf(sel.anchorNode); if (!z || !z.contains(sel.focusNode)) { hide(); return; }
      make();
      const r = sel.getRangeAt(0).getBoundingClientRect(); if (!r.width && !r.height) { hide(); return; }
      bar.hidden = false;
      const w = bar.offsetWidth, h = bar.offsetHeight, vv = window.visualViewport, vh = vv ? vv.height : innerHeight;
      const below = r.bottom + 12 + h <= vh - 8, top = below ? r.bottom + 12 : Math.max(8, r.top - 12 - h);
      bar.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; bar.style.top = Math.max(8, Math.min(vh - h - 8, top)) + 'px';
    }
    document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(show, 140); });
    window.addEventListener('scroll', () => { if (bar && !bar.hidden) hide(); }, true);
    window.__sel162 = { show, text };
  });

  // ---------------- 10: the end of a list stretches a little and springs back ----------------
  feat('elastic', () => {
    const NO = '#nav, input, textarea, select, .bz, .chat-list, .cm-list, #diDay, .di-dcs, .kc-pins, .kc-strip, .kc-favrow, [data-nodrag], canvas, svg[data-pts], .sx-grip, .ar-grip, .grip, #ptr, .kc-selbar';
    const rub = d => 90 * (1 - Math.exp(-d / 144));
    let g = null, spring = [];
    const sheetPanel = () => { const s = $('#sheet'); return s && !s.classList.contains('hidden') ? s.querySelector('.panel') : null; };
    const canRefresh = () => { try { const v = A.VIEWS[A.top().name]; return !!(v && typeof v.refresh === 'function'); } catch (e) { return false; } };
    function targets(panel) {
      const par = panel || $('#view'); if (!par) return [];
      return [...par.children].filter(c => { if (panel && (c.classList.contains('handle') || c.classList.contains('stick133'))) return false; const p = getComputedStyle(c).position; return p !== 'fixed' && p !== 'absolute'; });
    }
    function band(px) {
      if (!g) return;
      if (!g.t) g.t = targets(g.panel);
      g.t.forEach(c => { c.style.transition = 'none'; c.style.transform = px ? `translate3d(0, ${px.toFixed(1)}px, 0)` : ''; });
      g.px = px;
    }
    function back(list) {
      if (!list || !list.length) return;
      spring = list;
      list.forEach(c => { c.style.transition = 'transform .46s cubic-bezier(.34, 1.56, .64, 1)'; c.style.transform = ''; });
      setTimeout(() => { list.forEach(c => { if (spring === list) { c.style.transition = ''; c.style.transform = ''; } }); if (spring === list) spring = []; }, 560);
    }
    // 1.78 (115): something on the page is being carried (a day of the week, an exercise, a card, a favourite): the page itself holds still
    const carried = () => document.body.classList.contains('kc-dragging') || document.body.classList.contains('sx-dragging') || !!document.body.dataset.hold || !!document.querySelector('.ws-dragging, .day-row.dragging, .ar-lift, .fv-lift');
    let gEl = null; const unhear = () => { if (gEl) { gEl.removeEventListener('touchend', end); gEl.removeEventListener('touchcancel', end); gEl = null; } };          // (the end of a touch whose element was drawn away meanwhile only reaches that element: the page stayed shifted)
    function reset() { spring.forEach(c => { c.style.transition = ''; c.style.transform = ''; }); spring = []; }
    document.addEventListener('touchstart', e => {
      if (g && g.px) back(g.t); g = null; unhear();
      if (calm() || e.touches.length !== 1) return;
      const t = e.target; if (!t.closest || t.closest(NO)) return;
      if (carried()) return;
      const panel = sheetPanel(); if (panel && !panel.contains(t)) return;
      reset(); g = { panel, y0: e.touches[0].clientY, x0: e.touches[0].clientX, ref: e.touches[0].clientY, mode: 0, px: 0, t: null, dead: false }; gEl = t; gEl.addEventListener('touchend', end); gEl.addEventListener('touchcancel', end);
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (!g || g.dead) return;
      if (window.Motion && window.Motion.dragging && window.Motion.dragging()) { g.dead = true; return; }          // 1.71.2: the finger is moving a menu: nothing to measure or stretch
      if (e.touches.length !== 1 || carried()) { if (g.px) back(g.t); g.px = 0; g.dead = true; return; }
      const y = e.touches[0].clientY, dy = y - g.y0, dx = e.touches[0].clientX - g.x0;
      if (!g.mode) { if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return; if (Math.abs(dx) > Math.abs(dy)) { g.dead = true; return; } g.mode = 1; }
      const sc = g.panel ? { pos: g.panel.scrollTop, max: g.panel.scrollHeight - g.panel.clientHeight } : { pos: window.scrollY, max: document.documentElement.scrollHeight - innerHeight };
      if (!g.panel && (window.scrollY < -1 || window.scrollY > sc.max + 1)) { if (g.px) band(0); g.dead = true; return; }          // the phone's own bounce is moving the page
      if (sc.max <= 2) { g.ref = y; return; }
      const atBottom = sc.pos >= sc.max - 1, atTop = sc.pos <= 0;
      if (!atBottom && !atTop) { g.ref = y; if (g.px) band(0); return; }
      const over = atBottom ? g.ref - y : y - g.ref;
      if (over <= 0) { if (g.px) band(0); if (!(atBottom && over < 0) && !(atTop && over < 0)) g.ref = y; return; }
      if (atTop && (g.panel || canRefresh())) { return; }          // a pull down at the top refreshes a page, and drags a sheet closed
      band((atBottom ? -1 : 1) * rub(over));
    }, { passive: true });
    function end() { unhear(); const k = g; g = null; if (k && k.px) back(k.t); }
    document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
  });

  // ---------------- 16: an empty state arrives softly, once ----------------
  feat('empty', () => {
    let view = '', seen = new Set();
    const af = A.afterRender;
    A.afterRender = name => {
      if (af) af(name);
      if (name !== view) { view = name; seen = new Set(); }
      const now = new Set();
      $$('#view .empty, #view .ask-empty, #view .sp-empty, #view .kc-empty').forEach(e => { const k = (e.className + '|' + e.textContent).replace(/\s+/g, ' ').slice(0, 90); now.add(k); if (seen.has(k)) e.classList.add('still162'); });
      seen = now;
    };
  });

  window.Anim162 = { calm, draw, burst, errs };
})();
