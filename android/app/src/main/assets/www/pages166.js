/* GymDay 1.66 · the smaller pages in the new look (pages166.js; styles in pages166.css, shared pieces in nav166.js and new166.js).
   Same parts, same features, one main button a page: a day, programs, records, body weight, badges, settings, help and the rest.
   window.__new166 = false: the pages from before. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store, W = window.New166;
  if (!N || !N.on() || !A || !W) return;
  const { VIEWS, ACT, esc } = A, D = S.data, M = S.meta, K = A.sxKit, { ic, row, seg } = N, { plural, link } = W, $ = s => document.querySelector(s);
  const nm = x => esc(String(x == null ? '' : x));

  // ---------------- a page's top with one menu, and the menu itself ----------------
  const moreBtn = (act, label, data) => `<span class="top-tools"><button type="button" class="n-ib" data-act="${act}"${data || ''} aria-label="${esc(label)}">${ic('more', 24)}</button></span>`;
  // a sheet of things to do with one item; what removes something stands last, in red
  const menu = (title, sub, rows) => A.openSheet(`<h2 class="pg-mh">${title}</h2>${sub ? `<p class="small muted pg-ms">${sub}</p>` : ''}<div class="n-rowsbox pg-menu">${rows.filter(Boolean).join('')}</div><button class="btn block mt16" data-act="closeSheet">Close</button>`);
  const mrow = (act, icon, t, sub, o) => { o = o || {}; const r = row(act, icon, t, sub, { data: o.data || '', end: o.end == null ? '' : o.end }); return o.bad ? r.replace('class="n-row"', 'class="n-row n-bad"') : r; };

  // ---------------- a day ----------------
  // its name and what is in it, Start as the one big button, the exercises as rows; everything else about an exercise is in its menu
  VIEWS.day.html = function ({ id }) {
    const d = S.getDay(id); if (!d) return '<div class="empty">Day not found</div>';
    const st = S.dayStats(id), mins = W.aboutMin(d), P = window.Pick, picking = !!(P && P.on && P.on('day', id)), did = ` data-id="${esc(id)}"`;
    const facts = [plural(d.items.length, 'exercise'), mins && d.items.length ? `about ${mins}\u00a0min` : '', st.count ? `done\u00a0${st.count}\u00a0${st.count === 1 ? 'time' : 'times'}` : 'not\u00a0done\u00a0yet'].filter(Boolean).join(' · ');
    let h = `<div class="top pg-top"><button class="back" data-act="back">‹</button><div class="grow"><h1>${window.Fun178 ? window.Fun178.dot(d, 'sp') : ''}${nm(d.name)}</h1><div class="sub">${facts}</div></div>${moreBtn('pgDayMenu', 'More for this day', did)}</div>`;
    if (!d.items.length) return h + `<div class="card n-hero"><h2 class="n-h">Nothing in it yet</h2><div class="n-p">Pick the exercises you do on this day. You can change them at any time.</div><button type="button" class="btn primary n-main" data-act="pickFor"${did}>${ic('plus', 22, 2.2)}<span>Add exercises</span></button></div>`;
    if (!picking) h += `<button type="button" class="btn primary n-main pg-go" data-act="startDay"${did}>${ic('play', 22, 1.6)}<span>Start workout</span></button>
      <div class="n-btns"><button type="button" class="btn grow" data-act="pickFor"${did}>${ic('plus', 20, 2.2)}<span>Add exercises</span></button>${d.items.length > 1 && P ? `<button type="button" class="btn grow" data-act="pkStart" data-l="day"${did} aria-label="Select exercises to move, copy or remove together">${ic('check', 20, 2.2)}<span>Select</span></button>` : ''}</div>`;
    else h += P.header('day', id, d.items.length);
    h += '<div class="card pg-list" id="dayList">'; let n = 0;
    d.items.forEach((it, i) => {
      const ex = S.getEx(it.ex); if (!ex) return;
      const xd = D.ex[ex.id] || {}, pk = P && P.rowAttrs('day', ex.id), op = pk ? '' : ` data-act="openEx" data-id="${esc(ex.id)}"`, best = K.bestWord(ex, xd);
      h += `<div class="day-row${pk ? pk.cls : ''}"${pk ? pk.attrs : ''} data-i="${i}">${pk ? pk.tick : ''}<div class="grip" aria-hidden="true">${ic('grip', 22)}</div>
        <div class="th"${op}>${A.thumb(ex)}<span class="no">${++n}</span></div>
        <div class="grow"${op}><div class="nm">${nm(ex.name)}</div><div class="n-m">${esc(ex.primary.join(', '))}${best ? ` · <span class="pg-best">${esc(best)}</span>` : ''}</div><div class="n-m pg-last">${esc(K.planLine(it, ex))}</div></div>
        <button type="button" class="n-ib pg-dots" data-act="pgExMenu"${did} data-i="${i}" aria-label="More for ${nm(ex.name)}">${ic('more', 24)}</button></div>`;
    });
    h += '</div>';
    if (!picking) h += `<p class="n-m pg-note">Hold ${ic('grip', 16, 2, 'ei')} and drag to change the order.</p><div class="n-links pg-end">${ACT.daysShare ? link('daysShare', 'Share this day', { data: ` data-d="${esc(id)}"` }) : ''}${link('deleteDay', 'Delete this day', { data: `${A.tok || ''}${did}` })}</div>`;
    return h + (P ? P.bar('day', id) : '');
  };
  ACT.pgDayMenu = el => {
    const id = el.dataset.id, d = S.getDay(id); if (!d) return; const did = ` data-id="${esc(id)}"`, some = d.items.some(it => S.getEx(it.ex));
    menu(nm(d.name), plural(d.items.length, 'exercise'), [
      mrow('renameDay', 'edit', 'Rename', '', { data: did }),
      mrow('pgThen', 'plus', 'Add exercises', '', { data: ` data-to="pickFor"${did}` }),
      d.items.length > 1 ? mrow('pgThen', 'check', 'Select several', 'Move, copy or remove them together', { data: ` data-to="pkStart" data-l="day"${did}` }) : '',
      ACT.daysShare && some ? mrow('pgThen', 'share', 'Share this day', 'As a link or a code', { data: ` data-to="daysShare" data-d="${esc(id)}"` }) : '',
      mrow('pgThen', 'info', 'About this page', '', { data: ' data-to="helpHere"' }),
      mrow('pgThen', 'trash', 'Delete this day', '', { data: ` data-to="deleteDay"${A.tok || ''}${did}`, bad: 1 })]);
  };
  // a menu row that closes the menu first, then does its action
  ACT.pgThen = el => { const to = el.dataset.to; A.closeSheet(); setTimeout(() => { if (ACT[to]) ACT[to](el); }, 30); };
  ACT.pgExMenu = el => {
    const id = el.dataset.id, i = +el.dataset.i, d = S.getDay(id), it = d && d.items[i], ex = it && S.getEx(it.ex); if (!ex) return; const data = ` data-id="${esc(id)}" data-i="${i}"`;
    menu(nm(ex.name), esc(ex.primary.join(', ')), [
      mrow('planOpen', window.Cardio178 && window.Cardio178.is(ex) ? 'timer' : 'list', window.Cardio178 && window.Cardio178.is(ex) ? 'How long' : 'Sets and reps', esc(K.planLine(it, ex)), { data }),
      mrow('pgThen', 'play', 'See how it is done', 'The animation, the steps, your numbers', { data: ` data-to="openEx" data-id="${esc(ex.id)}"` }),
      i > 0 ? mrow('pgMove', 'up', 'Move up', '', { data: data + ' data-by="-1"' }) : '',
      i < d.items.length - 1 ? mrow('pgMove', 'dn', 'Move down', '', { data: data + ' data-by="1"' }) : '',
      mrow('pgThen', 'trash', 'Remove from this day', '', { data: ` data-to="dayRemove"${data}`, bad: 1 })]);
  };
  // the order without dragging (also the way with TalkBack)
  ACT.pgMove = el => {
    const d = S.getDay(el.dataset.id), i = +el.dataset.i, j = i + +el.dataset.by; if (!d || !d.items[i] || !d.items[j]) return;
    const [x] = d.items.splice(i, 1); d.items.splice(j, 0, x); S.save(true); A.closeSheet(); A.rerender(); const ex = S.getEx(x.ex); if (window.toast && ex) window.toast(`${ex.name} is now number ${j + 1}`);
  };

  // ---------------- records: the best weight at the right, what is behind it under the name ----------------
  let recAll = false;
  VIEWS.records.html = function () {
    const ids = [...new Set(D.sessions.flatMap(s => s.items.filter(it => !it.skipped && it.sets.some(x => x.done)).map(it => it.ex)))], reps = A.repsOn(), u = A.unit();
    const rows = ids.map(id => ({ ex: S.getEx(id), r: A.recordsFor(id) })).filter(x => x.ex && x.ex.track !== 'time' && x.r.w).sort((a, b) => a.ex.name.localeCompare(b.ex.name));
    let h = `<div class="top pg-top"><button class="back" data-act="back">‹</button><div class="grow"><h1>Records</h1><div class="sub">${rows.length ? `Your best on ${plural(rows.length, 'exercise')}` : 'Your best lifts'}</div></div></div>`;
    if (!rows.length) return h + `<div class="card n-hero"><h2 class="n-h">No records yet</h2><div class="n-p">Log a workout with weights and your best lifts are kept here.</div><button type="button" class="btn primary n-main" data-act="root" data-nav="workouts">${ic('dumbbell', 22)}<span>Go to Workouts</span></button></div>`;
    if (window.MilesCard) h += window.MilesCard();
    const show = recAll || rows.length <= 12 ? rows : rows.slice(0, 10);
    h += `<div class="sec-h"><span>Your best lifts</span></div><div class="card n-rowsbox pg-recs">${show.map(({ ex, r }) => {
      const one = reps && r.e ? `Best set ${A.fmtW(r.e.w)} × ${r.e.r} (1 rep ≈ ${A.fmtW(Math.round(r.e.v * 2) / 2)} ${u})` : '', most = reps && r.vol ? `Most in one workout ${A.fmtBig(r.vol.v)} ${u}` : '';
      return `<button type="button" class="n-row" data-act="openEx" data-id="${esc(ex.id)}">${A.thumb(ex)}<span class="n-rowt"><span class="n-rown">${nm(ex.name)}</span><span class="n-rows">${esc(A.fmtDate(r.w.date))}</span>${one ? `<span class="n-rows">${one}</span>` : ''}${most ? `<span class="n-rows">${most}</span>` : ''}</span><span class="pg-num"><b>${A.fmtW(r.w.v)}</b> ${u}</span></button>`; }).join('')}</div>`;
    if (show.length < rows.length) h += `<button type="button" class="btn block mb12" data-act="pgRecAll">Show all ${rows.length}</button>`;
    return h + (reps ? `<div class="src-page">${srcLine('orm')}</div>` : '');
  };
  VIEWS.records.leave = () => { recAll = false; };
  ACT.pgRecAll = () => { recAll = true; A.rerender(); };

  // ---------------- body weight: the box, the goal, the line, then the latest weigh-ins ----------------
  let bodyAll = false;
  { const b0 = VIEWS.body.html, leave0 = VIEWS.body.leave;
    VIEWS.body.html = function (p) {
      const h = b0.call(this, p), n = (h.match(/class="list-item wi162"/g) || []).length; if (bodyAll || n <= 9) return h;
      let k = 0, cut = 0; const re = /<div class="list-item wi162">/g; let m; while ((m = re.exec(h))) { if (++k === 8) { cut = m.index; break; } }
      const end = h.indexOf('</div></button>', cut); void end; const last = h.lastIndexOf('</button></div></div>'); return cut && last > cut ? h.slice(0, cut) + `<button type="button" class="n-link pg-all" data-act="pgBodyAll">Show all ${n} weigh-ins</button>` + h.slice(last + '</button></div>'.length) : h;
    };
    VIEWS.body.leave = function (p) { bodyAll = false; if (leave0) leave0.call(this, p); }; }
  ACT.pgBodyAll = () => { bodyAll = true; A.rerender(); };

  // ---------------- help: a search box and the topics as rows; a topic opens on its own page ----------------
  const HIC = { start: 'spark', workout: 'dumbbell', days: 'list', library: 'book', progress: 'chart', food: 'food', clubs: 'users', watch: 'watch', data: 'down', trouble: 'help' };
  const H = window.Help;
  if (H && VIEWS.help) {
    const strip = t => String(t).replace(/\s*\((?:v|since |new in )?1\.\d+(?:\.\d+)?(?:,\s*([^)]*))?\)/g, (m, g) => (g ? ` (${g})` : '')).replace(/\s{2,}/g, ' ').trim();
    const NEWS_ONLY = ['The new look on other pages', 'The new Settings', 'GymDay’s own dropdowns'];
    const items = id => { const s = H.HELP.find(x => x[0] === id); return s ? s[3].map((x, i) => ({ q: strip(x[0]), a: strip(x[1]), i })).filter(x => H.shown(id, x.i) && !NEWS_ONLY.includes(x.q)) : []; };
    const one = (x, open) => `<details class="help-q"${open ? ' open id="help-at"' : ''}><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`;
    let hq = '';
    const found = q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean), L = []; H.HELP.forEach(([id]) => items(id).forEach(x => { const t = x.q.toLowerCase(), all = t + ' ' + x.a.toLowerCase(); if (w.every(k => all.includes(k))) L.push([w.every(k => t.includes(k)) ? 0 : 1, x]); })); return L.sort((a, b) => a[0] - b[0]).slice(0, 30).map(x => x[1]); };
    const body = () => {
      if (hq.trim().length > 1) { const L = found(hq); return L.length ? `<div class="card help-s">${L.map(x => one(x)).join('')}</div>` : `<div class="empty"><p>Nothing about “${esc(hq.trim())}”. Try another word, or ask GymDay.</p>${window.Ask && window.Ask.ON && window.Ask.ON() ? '<div class="mt12"><button class="btn" data-act="askOpen">Ask GymDay</button></div>' : ''}</div>`; }
      return `<div class="card n-rowsbox">${H.HELP.map(([id, , title]) => { const n = items(id).length; return n ? row('pgHelpTopic', HIC[id] || 'info', esc(title), plural(n, 'answer'), { data: ` data-s="${id}"` }) : ''; }).join('')}</div>
        <div class="card n-rowsbox">${window.Src170 && window.Src170.on() ? row('srcAll', 'heart', 'Health sources', 'Where the health numbers come from, with links') : ''}${window.Uses179 ? row('usesOpen', 'spark', 'Everything GymDay can do', 'What you use, and what you haven’t tried') : ''}${row('tipsAgain', 'info', 'Show the tips again', 'The short tip at the top of each page')}${ACT.tourOpen ? row('tourOpen', 'play', 'See the short tour', '') : ''}${ACT.feedback ? row('feedback', 'mail', 'Write to GymDay', 'An idea or something wrong') : ''}</div><p class="n-m pg-c">GymDay ${esc((window.GYMDAY_APP || {}).name || '')}</p>`;
    };
    VIEWS.help.html = function ({ s, i } = {}) {
      const sec = s && H.HELP.find(x => x[0] === s);
      if (sec) return `<div class="top pg-top"><button class="back" data-act="back">‹</button><div class="grow"><h1>${esc(sec[2])}</h1><div class="sub">Tap a question to read its answer</div></div></div><div class="card help-s" id="help-${s}">${items(s).map(x => one(x, i != null && x.i === +i)).join('')}</div><div class="n-end">${link('pgHelpAll', 'All help topics')}</div>`;
      return `<div class="top pg-top"><button class="back" data-act="back">‹</button><div class="grow"><h1>Help and tips</h1><div class="sub">How GymDay works, in plain words</div></div></div>
        <div class="search pg-hs"><span class="ic" aria-hidden="true">⌕</span><input class="input" id="helpQ" type="search" placeholder="Search help" aria-label="Search help" autocomplete="off" enterkeyhint="search" value="${esc(hq)}"></div><div id="helpBody">${body()}</div>`;
    };
    VIEWS.help.mount = function ({ s, i } = {}) {
      const q = $('#helpQ'); if (q) q.addEventListener('input', () => { hq = q.value; $('#helpBody').innerHTML = body(); });
      if (s && i > 0) setTimeout(() => { const el = $('#help-at'); if (el) el.scrollIntoView({ block: 'center' }); }, 30);
    };
    VIEWS.help.leave = ({ s } = {}) => { if (!s) hq = hq; };
    ACT.pgHelpTopic = el => A.go('help', { s: el.dataset.s });
    ACT.pgHelpAll = () => { hq = ''; if (A.depth() > 2) { A.go('help'); } else A.go('help'); };
  }

  // ---------------- settings: a choice of two or three opens as a list, its row shows what it is set to ----------------
  const SK = window.SetKit;
  if (SK) {
    const seg0 = SK.seg, inSheet = () => { const s = $('#sheet'); return !!(s && !s.classList.contains('hidden')); };
    SK.seg = function (bind, cur, opts, label, o) {
      if (!o || !o.wide || inSheet() || !A.inSettings || !A.inSettings()) return seg0(bind, cur, opts, label, o);
      const at = opts.find(x => String(x[0]) === String(cur)) || opts[0];
      return `<button type="button" class="pg-val" data-act="pgSeg" data-bind0="${esc(bind)}" data-cur="${esc(cur)}" data-label="${esc(label || '')}" data-opts="${esc(JSON.stringify(opts))}"${o.off ? ' disabled' : ''} aria-label="${esc((label || bind) + ': ' + (at[2] || at[1]) + '. Change it')}"><span>${esc(at[1])}</span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
    };
    ACT.pgSeg = el => {
      let opts = []; try { opts = JSON.parse(el.dataset.opts); } catch (e) { return; } const b = el.dataset.bind0, cur = el.dataset.cur, rowEl = el.closest('.row'), d = rowEl && rowEl.querySelector('.xs.dim');
      A.openSheet(`<h2 class="pg-mh">${esc(el.dataset.label)}</h2>${d ? `<p class="small muted pg-ms">${esc(d.textContent)}</p>` : ''}<div class="n-rowsbox pg-menu" role="radiogroup" aria-label="${esc(el.dataset.label)}">${opts.map(([v, t, full]) => `<label class="n-row pg-opt"><input type="radio" name="pg-${esc(b)}" data-bind="${esc(b)}" value="${esc(v)}"${String(v) === cur ? ' checked' : ''}><span class="n-rowt"><span class="n-rown">${esc(t)}</span>${full && full !== t ? `<span class="n-rows">${esc(full)}</span>` : ''}</span><span class="pg-rad" aria-hidden="true">${ic('check', 18, 2.8)}</span></label>`).join('')}</div><button class="btn block mt16" data-act="closeSheet">Close</button>`,
        sh => { sh.querySelectorAll('.pg-opt input').forEach(i => i.addEventListener('change', () => setTimeout(() => { A.closeSheet(); if (A.inSettings()) A.rerender(); }, 140))); sh.querySelectorAll('.pg-opt input:checked').forEach(i => i.addEventListener('click', () => A.closeSheet())); });
    };
  }

  // ---------------- settings: Food in four groups; the credits folded; everything that was there is there ----------------
  const FG = [['Targets and burn', /^(Smart calorie|Calories burnt|Activities you add|About me|Watch check|Steps in the|Over my target|Protein|Meal reminder|Leave out)/], ['Adding food', /^(Usual meals|Meal times|My bowl|Favourite|Count how|Healthy marks|Quick snap|What GymDay remembers)/], ['AI, photos and voice', /^(Let AI|AI reads|Meal photos|Photo check|Tell the photo|Check what)/]];
  { const p0 = VIEWS.setPage.html;
    VIEWS.setPage.html = function (p) {
      const h = p0.call(this, p), k = p && p.p;
      if (k === 'about') return h.replace(/<div class="card"><h3>(?:<svg[\s\S]*?<\/svg>)?Credits<\/h3><p class="credit mt8">([\s\S]*?)<\/p><\/div>/, (x, c) => `<div class="card help-s"><details class="help-q"><summary>Credits and sources</summary><p class="credit">${c}</p></details></div>`);
      if (k !== 'food') return h;
      const t = document.createElement('template'); t.innerHTML = h; const card = t.content.querySelector('.card.xgrp[data-g="food"]'); if (!card) return h;
      const G = FG.map(([n]) => ({ n, els: [] })), rest = []; let cur = rest;
      [...card.children].forEach(el => { const g = el.querySelector('.grow') || el, w = (g.firstChild && g.firstChild.nodeType === 3 ? g.firstChild.nodeValue : g.firstElementChild ? g.firstElementChild.textContent : g.textContent).trim(), i = FG.findIndex(x => x[1].test(w)); if (i >= 0) cur = G[i].els; else if (el.classList.contains('row') && w) cur = rest; cur.push(el); });
      const box = (title, els) => { if (!els.length) return null; const c = card.cloneNode(false); if (title) { const x = document.createElement('h3'); x.className = 'mb8'; x.textContent = title; c.appendChild(x); } els.forEach(e => c.appendChild(e)); return c; };
      const all = G.map(x => box(x.n, x.els)).concat(box('Other', rest)).filter(Boolean); card.replaceWith(...all); return t.innerHTML;
    }; }

  // ---------------- a finished workout: its numbers at the top ----------------
  { const d0 = VIEWS.sessionDetail.html;
    VIEWS.sessionDetail.html = function (p) {
      const h = d0.call(this, p), s = D.sessions.find(x => x.id === (p && p.id)); if (!s) return h; const st = K.sessStatOf(s), u = A.unit(), run = window.Cardio178 ? window.Cardio178.cells(s) : null; if (!st.sets && !run) return h;
      const v = st.vol ? A.fmtBig(Math.round(st.vol)) : '', cells = run || [[esc(A.fmtDur(st.ms)), 'Gym time'], [st.sets, st.sets === 1 ? 'Set' : 'Sets'], v ? [`${v}<small> ${u}</small>`, 'Lifted'] : [(s.items || []).filter(i => !i.skipped).length, 'Exercises']];
      const strip = `<div class="card n-stats pg-sum">${cells.map(([a, b]) => `<div class="n-stat"><span class="n-stn">${a}</span><span class="n-stl">${b}</span></div>`).join('')}</div>`, e = h.indexOf('data-act="editSession"'), i = e >= 0 ? h.indexOf('</div>', e) : -1;
      return i < 0 ? h : h.slice(0, i + 6).replace(/ · gym time [^<]*/, '') + strip + h.slice(i + 6);
    }; }

  // ---------------- badges: a medal with what it is for on it, instead of an emoji ----------------
  // a hexagon with soft corners; its colour says what kind it is (workouts, weeks, weight, records, time, others)
  const hex = (() => { const P = [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 3 * k - Math.PI / 2; return [60 + 54 * Math.cos(a), 60 + 54 * Math.sin(a)]; }), k = 0.24; let d = ''; P.forEach((p, i) => { const a = P[(i + 5) % 6], b = P[(i + 1) % 6], f = q => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k].map(v => v.toFixed(1)).join(' '); d += `${i ? 'L' : 'M'}${f(a)}Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${f(b)}`; }); return d + 'Z'; })();
  const MEDAL = { first: ['w', 'dumbbell', ''], w10: ['w', 'dumbbell', '10'], w25: ['w', 'dumbbell', '25'], w50: ['w', 'dumbbell', '50'], w100: ['w', 'dumbbell', '100'], w250: ['w', 'crown', '250'], s4: ['s', 'flame', '4'], s8: ['s', 'flame', '8'], s12: ['s', 'flame', '12'], week5: ['s', 'bolt', '5'],
    v1k: ['v', 'weight', '1,000'], v5k: ['v', 'weight', '5,000'], v10k: ['v', 'weight', '10,000'], t100: ['v', 'truck', '100 t'], pr1: ['p', 'trophy', ''], pr10: ['p', 'trophy', '10'], pr50: ['p', 'trophy', '50'], h24: ['h', 'timer', '24 h'], h100: ['h', 'hourglass', '100 h'], early: ['x', 'sunrise', ''], var20: ['x', 'compass', '20'] };
  let mid = 0;
  window.Medal = (id, on) => {
    const [k, icon, n] = MEDAL[id] || ['x', 'medal', ''], g = 'pgm' + (++mid), I = N.icons[icon] || N.icons.medal, big = !n, s = big ? 2 : n.length > 5 ? 1.2 : 1.32;
    return `<div class="em pg-medal pgm-${k}${on ? ' on' : ''}" aria-hidden="true"><svg viewBox="0 0 120 120" width="112" height="112"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="m1"/><stop offset="1" class="m2"/></linearGradient></defs>
      <path d="${hex}" class="mb"${on ? ` style="fill:url(#${g})"` : ''}/><path d="${hex}" class="mi" transform="translate(60 60) scale(.86) translate(-60 -60)"/>${on ? `<path d="M22 44 60 20l38 24c-12 10-24 14-38 14S34 54 22 44z" class="mg"/>` : ''}
      <g class="mk" transform="translate(60 ${big ? 60 : 47}) scale(${s}) translate(-12 -12)" fill="none" stroke-width="${big ? 1.7 : 1.9}" stroke-linecap="round" stroke-linejoin="round">${I}</g>${n ? `<text x="60" y="${n.length > 5 ? 84 : 87}" text-anchor="middle" class="mt" font-size="${n.length > 5 ? 19 : n.length > 3 ? 21 : 26}">${n}</text>` : ''}</svg></div>`;
  };

  // ---------------- muscles: the body first, then what would even the week out, then every part ----------------
  { const m0 = VIEWS.muscles.html;
    VIEWS.muscles.html = function (p) {
      const h = m0.call(this, p), t = document.createElement('template'); t.innerHTML = h; const kids = [...t.content.children], bal = kids.find(e => e.matches('.card') && /Balance my week/.test((e.querySelector('h3, .title, .k2') || e).textContent)), fig = kids.find(e => e.matches('.card') && e.querySelector('svg.bodyfig, .bz, .bodyfig'));
      if (!bal || !fig) return h; const next = fig.nextElementSibling, after = next && next.matches('.card') && next.textContent.trim().length < 260 && !next.querySelector('.bar, .meter') ? next : fig; after.after(bal); return t.innerHTML;
    }; }

  // ---------------- the short tour's pictures ----------------
  window.TourArt = {
    gym: () => { const F = window.BodyFig, lv = { upperChest: 3, midChest: 3, lowerChest: 3, frontDelt: 2, tricepsLong: 2, tricepsLat: 2, tricepsMed: 2, sideDelt: 2 }, f = id => lv[id] || 0; return F && F.svg ? `<div class="n-figs pg-tfig">${F.svg(f, false, {})}${F.svg(f, true, {})}</div>` : ic('dumbbell', 72, 1.6); },
    food: () => N.ring(.68, 132, 13, 'live', ic('food', 46, 1.8)),
    prog: () => `<svg viewBox="0 0 160 110" width="176" height="121" aria-hidden="true" class="pg-tbars">${[34, 52, 44, 66, 60, 88].map((h, i) => `<rect x="${8 + i * 25}" y="${102 - h}" width="15" height="${h}" rx="7.5" class="${i === 5 ? 'hi' : ''}"/>`).join('')}</svg>`,
    more: () => `<div class="pg-tbox"><span>${ic('search', 22)}Ask GymDay or search</span><b>${ic('plus', 26, 2.2)}</b></div>`,
  };

  window.Pages166 = { moreBtn, menu, mrow };
})();
