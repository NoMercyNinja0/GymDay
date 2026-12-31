/* GymDay 1.66 · the new look, shared pieces (nav166.js). Loaded before the pages: it switches the new look on (html.n166), draws the
   bottom bar's five named tabs (Today, Workouts, Food, Progress, Clubs) and holds what the new pages are made of: one set of line
   icons, rings, bars, page tops, rows and segmented controls.
   window.__new166 = false gives the pages and the bar from before (the older test runs use it). */
(function () {
  'use strict';
  const on = window.__new166 !== false, html = document.documentElement;
  html.classList.toggle('n166', on);
  // 1.66.1 · one colour rule for every bar and ring: blue while getting there, green when reached,
  // amber or red only as a warning; parts of a whole (sleep stages, meals) keep colours of their own. html.mr switches the colours on
  // (charts1661.css: the same four colours as a chart's dots, checked pair by pair); TONE says which of them a number has, by the
  // lines GymDay already draws everywhere else. window.__ch1664 = false: every bar and ring coloured as before.
  const rule = () => on && window.__ch1664 !== false;
  html.classList.toggle('mr', rule());
  const TONE = {
    reach: (v, t) => (t > 0 && v >= t ? 'ok' : 'go'),                                              // a target to reach
    range: (v, lo, hi) => (v > hi ? 'warn' : v >= lo ? 'ok' : 'go'),                               // a range to keep within
    kcal: (v, t) => (!(t > 0) ? 'go' : v > t * 1.1 ? 'warn' : v >= t * 0.9 ? 'ok' : 'go'),          // calories: reached within a tenth of the target (the Eaten chart's safe zone)
    sleep: (min, needH) => { const short = needH * 60 - min; return short <= 15 ? 'ok' : short <= 120 ? 'warn' : 'bad'; },      // 15 minutes short still counts; over 2 hours short is the danger zone
    score: sc => (sc >= 60 ? 'ok' : sc >= 40 ? 'warn' : 'bad'),                                    // a score out of 100, by Readiness's lines
    ready: t => ({ good: 'ok', ok: 'go', low: 'warn', rest: 'bad' })[t] || 'go',
  };
  const N6T = { go: 'live', ok: 'good', warn: 'warn', bad: 'bad' };          // the rule's tone as a ring's or a bar's tone here
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // one set of line icons: a 24 px box, a 2 px line, round ends
  const I = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
    play: '<path d="M8.5 5.5v13l10-6.5z" fill="currentColor"/>',
    chevR: '<path d="M9 6l6 6-6 6"/>',
    chevL: '<path d="M15 6l-6 6 6 6"/>',
    chevD: '<path d="M6 9l6 6 6-6"/>',
    up: '<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/>',
    dn: '<path d="M12 5v14M6.5 13.5L12 19l5.5-5.5"/>',
    grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>',
    send: '<path d="M5 12h13M12.5 6l6 6-6 6"/>',
    chat: '<path d="M20 11.5a7.5 7.5 0 01-11.2 6.5L4 19.5l1.4-4.3A7.5 7.5 0 1120 11.5z"/>',
    camera: '<path d="M4 8.5A1.5 1.5 0 015.5 7h2l1.2-2h6.6l1.2 2h2A1.5 1.5 0 0120 8.5v9a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 17.5z"/><circle cx="12" cy="13" r="3.4"/>',
    barcode: '<path d="M5 6v12M8.5 6v12M12 6v12M15.5 6v12M19 6v12"/>',
    list: '<path d="M9 7h10M9 12h10M9 17h10M5 7h.01M5 12h.01M5 17h.01"/>',
    dumbbell: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
    food: '<path d="M7 3v7a2 2 0 002 2v9M5 3v6M9 3v6M16.5 3c-1.9 1.6-2.8 3.8-2.8 6.6V13h2.8v8"/>',
    chart: '<path d="M5 20v-8M12 20V5M19 20v-5"/>',
    users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M16 5.6a3.2 3.2 0 010 5.8M17.5 14.8c1.9.6 3.1 2.2 3.5 4.7"/>',
    today: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8.5 20h7"/>',
    pause: '<path d="M9 6v12M15 6v12"/>',
    more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    spark: '<path d="M12 4l1.8 4.7 4.7 1.8-4.7 1.8L12 17l-1.8-4.7-4.7-1.8 4.7-1.8z"/>',
    scale: '<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><path d="M9 9.8a4.2 4.2 0 016 0M12 9v2.6"/>',
    medal: '<circle cx="12" cy="14.5" r="5"/><path d="M9 4l3 5.5L15 4"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14zM5 19l7-7"/>',
    edit: '<path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
    walk: '<circle cx="13" cy="5" r="1.6"/><path d="M13 9l-3 2.5V15M13 9l3 2.5 2.5.5M13 9v5l-2.5 6M13 14l3 6"/>',
    body: '<circle cx="12" cy="5" r="2"/><path d="M6 9.5h12M12 9.5V15M12 15l-3 6M12 15l3 6"/>',
    stretch: '<circle cx="12" cy="5" r="2"/><path d="M12 8.5v5M6.5 11.5c2 .3 4-.8 5.5-3 1.5 2.2 3.5 3.3 5.5 3M4.5 19.5c2.5 0 5-1.8 7.5-6 2.5 4.2 5 6 7.5 6z"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    share: '<path d="M12 4v11M8 8l4-4 4 4M5 14v4.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V14"/>',
    copy: '<rect x="8" y="8" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A1.5 1.5 0 016.5 5H15"/>',
    note: '<path d="M6 4h9l3 3v13H6zM9 11h6M9 15h6"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.7-3.6 3.4-5.6 7-5.6s6.3 2 7 5.6"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 114 2c-.9.7-1.6 1.2-1.6 2.3M12 16.8h.01"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    news: '<path d="M5 5h11v14H6.5A1.5 1.5 0 015 17.5zM16 9h3v8.5a1.5 1.5 0 01-3 0zM8 9h5M8 12.5h5"/>',
    flame: '<path d="M12 3c.5 3.2 4.8 5 4.8 9.6a4.8 4.8 0 01-9.6 0c0-1.8.8-3 1.8-4 .2 1.4.9 2.2 1.8 2.5C10.5 8.5 10.8 5.5 12 3z"/>',
    down: '<path d="M12 4v11M8 11l4 4 4-4M5 19h14"/>',
    bag: '<path d="M4.5 9h15l-1 10h-13zM8.5 9a3.5 3.5 0 017 0"/>',
    run: '<circle cx="14.6" cy="4.6" r="2"/><path d="M8.4 9.6l3.8-2.2 3 2.2 1.4 3.2h3M12.2 7.400l-2.600 5.400 3.800 2.800.6 5M9.6 12.800L8.200 16.600 4.200 17"/>',          // 1.79
    archive: '<path d="M3.5 5h17v4h-17zM5.200 9v8.800A2.200 2.200 0 007.400 20h9.200a2.200 2.200 0 002.200-2.200V9M10 12.800h4"/>',          // 1.79
    house: '<path d="M4 11l8-6.5 8 6.5M6.5 9.5V19h11V9.5"/>',
    wand: '<path d="M5 19L15 9M14 4v3M18.5 8.5h-3M17.5 4.5l-2 2M9 5v2M6 8h2"/>',
    drop: '<path d="M12 4c3 3.6 5 6.2 5 9a5 5 0 01-10 0c0-2.8 2-5.4 5-9z"/>',
    pill: '<rect x="3.5" y="8.5" width="17" height="7" rx="3.5"/><path d="M12 8.5v7"/>',
    trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7"/>',
    sound: '<path d="M5 10v4M8.5 7v10M12 4v16M15.5 7v10M19 10v4"/>',
    bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0111 0v5.5l1.5 1.5h-14zM10 20.5h4"/>',
    ruler: '<path d="M4 15.5L15.5 4l4.5 4.5L8.5 20zM8 11.5l2 2M11 8.5l2 2M14 5.5l2 2"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l2.6-2.6a4 4 0 00-5.7-5.7L11.5 6.8M14 10a4 4 0 00-5.7 0l-2.6 2.6a4 4 0 005.7 5.7l1.1-1.1"/>',
    gift: '<path d="M5 11h14v9H5zM4 7.5h16V11H4zM12 7.5V20M12 7.5c-1.5-3.5-5-3.5-5-1.3 0 1.3 2.5 1.3 5 1.3zM12 7.5c1.5-3.5 5-3.5 5-1.3 0 1.3-2.5 1.3-5 1.3z"/>',
    watch: '<rect x="7" y="7" width="10" height="10" rx="3"/><path d="M9 7l.6-3.5h4.8L15 7M9 17l.6 3.5h4.8L15 17"/>',
    mail: '<rect x="4" y="6" width="16" height="12.5" rx="2.2"/><path d="M4.8 7.5L12 13l7.2-5.5"/>',
    star: '<path d="M12 4l2.4 5 5.5.7-4.1 3.8 1.1 5.4L12 16.2l-4.9 2.7 1.1-5.4L4.1 9.7 9.6 9z"/>',
    phone: '<rect x="6.5" y="3" width="11" height="18" rx="2.6"/><path d="M11 17.8h2"/>',
    globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.3 3.7 5 3.7 8S14.5 17.7 12 20c-2.5-2.3-3.7-5-3.7-8S9.5 6.3 12 4z"/>',
    book: '<path d="M12 6.5C10.3 5.3 8 5 5 5v13c3 0 5.3.3 7 1.5 1.7-1.2 4-1.5 7-1.5V5c-3 0-5.3.3-7 1.5zM12 6.5V19.5"/>',
  };
  const ic = (n, s, w, c) => `<svg class="n-ic${c ? ' ' + c : ''}" width="${s || 24}" height="${s || 24}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${I[n] || ''}</svg>`;
  // a ring: p = how much of it is filled (0 to 1); tone: live, good, warn, bad, blue
  function ring(p, size, w, tone, inner) {
    const r = (size - w) / 2, c = size / 2, C = 2 * Math.PI * r, k = Math.max(0, Math.min(1, +p || 0));
    return `<span class="n-ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false"><circle class="n-rt" cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="${w}"/>${k > 0 ? `<circle class="n-ra t-${tone || 'live'}" cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(C * k).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${c} ${c})" style="--c:${C.toFixed(1)};--k:${(C * k).toFixed(1)}"/>` : ''}</svg>${inner ? `<span class="n-ring-in">${inner}</span>` : ''}</span>`;
  }
  const bar = (p, tone) => `<span class="n-bar"><i class="t-${tone || 'live'}" style="width:${p > 0 ? Math.max(3, Math.min(100, Math.round(p * 100))) : 0}%"></i></span>`;
  // a segmented control: items = [[value, words]], act = what a tap does (data-v is the value)
  const seg = (items, cur, act, label) => `<div class="n-seg" role="group" aria-label="${esc(label)}">${items.map(([v, t]) => `<button type="button" class="n-segb${v === cur ? ' on' : ''}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(t)}</button>`).join('')}</div>`;
  // a row that opens something: icon, words, a line under them, what stands at the right
  const row = (act, icon, t, sub, o) => { o = o || {}; return `<button type="button" class="n-row" data-act="${act}"${o.data || ''}${o.id ? ` id="${o.id}"` : ''}>${icon ? `<span class="n-rowic">${ic(icon, 22, 1.9)}</span>` : ''}<span class="n-rowt"><span class="n-rown">${t}</span>${sub ? `<span class="n-rows">${sub}</span>` : ''}</span>${o.end == null ? ic('chevR', 20, 2, 'n-chev') : o.end}</button>`; };
  // ---------------- the bottom bar ----------------
  const TABS = [['days', 'today', 'Today'], ['workouts', 'dumbbell', 'Workouts'], ['calories', 'food', 'Food'], ['history', 'chart', 'Progress'], ['clubs', 'users', 'Clubs']];
  const nav = document.getElementById('nav');
  if (on && nav) { nav.setAttribute('aria-label', 'Main'); nav.innerHTML = TABS.map(([k, i, t]) => `<button class="nav-btn" data-nav="${k}"${k === 'calories' ? ' id="navFood"' : ''}><span class="nav-ic">${ic(i, 24, 2)}</span><span>${t}</span></button>`).join(''); }
  // the Library is the other half of Workouts; Settings opens over the tab it was opened from
  const tabOf = (root, from) => (!on ? root : root === 'library' ? 'workouts' : root === 'settings' ? (from === 'library' ? 'workouts' : from || 'days') : root);
  // 1.70: who a health number comes from (src170.js, loaded after the pages): rows for a sheet, one small line for a page
  window.srcRows = (...k) => (window.Src170 ? window.Src170.rows(...k) : ''); window.srcLine = (...k) => (window.Src170 ? window.Src170.line(...k) : '');
  window.N166 = { on: () => on, icons: I, esc, ic, ring, bar, seg, row, tabOf, TABS, rule, tone: TONE, t6: t => N6T[t] || 'live', mc: t => (rule() && t ? ' m-' + t : '') };
})();
