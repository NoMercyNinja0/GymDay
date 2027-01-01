/* GymDay 1.81 · Cards: one thing on each screen, a swipe to the next (cards181.js, cards181.css).
   Four places: the workout, Today, the page after a workout (after181.js) and the exercises as a feed (feed181.js). Who sees them: look181.js asks once.
   · The workout: one set fills the screen: the moving figure on top (it stays while the sets of one exercise change), the numbers
     large, one big Done. Done slides on to the next set by itself. Swipe up to look ahead, down to put a set right.
   · Beside it, one swipe away: to the right the workout (Pause, Finish, Add exercise, every exercise), to the left the exercise (how to
     do it, swap, seat and pin, type the sets). The bars at the top and the three dots on the figure open the same two pages.
   · What the list says beside an exercise stands on the figure, one line at a time: how hard the last set was, what to try today, the
     trainer's word. The one-rep max question has a screen of its own before the first set.
   · Today: a few full screens, each with one number and one button; what is next stands first; what waits for the person is one screen.
   The log, the timers, the number pad, records and every question are the ones of the list: only the drawing is another one.
   settings.cards = { w: 1, t: 1, a: 1, x: 1 }: which pages are cards (a choice of the account); without it, the list. window.__cards181 = false: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, W = window.Work166, K = A && A.sxKit, Nw = window.New166;
  if (!A || !S || !N || !N.on() || !W || !W.exHtml || !K || !Nw || window.__cards181 === false) return;
  const { ACT, esc, VIEWS } = A, D = S.data, M = S.meta, { ic, ring } = N, $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], st = () => D.settings;
  const has = v => v != null && String(v) !== '', plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const on = k => window.__cards181 !== false && !!(st().cards && st().cards[k]), live = () => on('w') && !!D.active && !A.inEdit() && A.top().name === 'session';
  const cardio = ex => (window.Cardio178 && window.Cardio178.is(ex) ? window.Cardio178 : null);

  // =====================================================================================================
  // The scroller: every screen (.rl-p) is as high as it is, so the n-th begins at n times its height
  // =====================================================================================================
  const box = () => $('#rl'), H = () => { const b = box(); return b ? b.clientHeight : 0; }, all = () => $$('#rl .rl-p');
  // (on Today a screen with more on it than the phone is high is longer: one scrolls on in it, then to the next; so its place is measured there)
  const topOf = p => { const l = all(); return $('#rlDay') ? (l.includes(p) ? p.offsetTop - l[0].offsetTop : -1) : l.indexOf(p) * H(); };
  const cur = () => { const b = box(), h = H(), l = all(); if (!b || !h || !l.length) return null; if (!$('#rlDay')) return l[Math.max(0, Math.min(l.length - 1, Math.round(b.scrollTop / h)))]; const y = b.scrollTop + h * .5; let c = l[0]; for (const p of l) if (topOf(p) <= y) c = p; return c; };
  function to(p, smooth) {
    const b = box(); if (!b || !p) return; const y = topOf(p); if (y < 0) return;
    if (smooth && !calm()) { b.scrollTo({ top: y, behavior: 'smooth' }); return; }
    b.classList.add('rl-jump'); b.scrollTop = y; requestAnimationFrame(() => requestAnimationFrame(() => b.classList.remove('rl-jump')));
  }
  // the room there is: the figure takes what the numbers leave
  const high = (el, skip) => [...el.children].reduce((n, c) => { if (skip && c.matches(skip)) return n; const s = getComputedStyle(c); return s.display === 'none' || s.position === 'absolute' ? n : n + c.offsetHeight + (parseFloat(s.marginTop) || 0) + (parseFloat(s.marginBottom) || 0); }, 0);
  // Today: a ring takes what the words and buttons leave (a small phone, large text), at least 116 px; then the gaps get smaller
  function dayFit(h) {
    for (const p of $$('#rl .rl-d')) {
      p.classList.remove('tight'); p.style.minHeight = ''; const g = p.querySelector('.rl-rg'), r = g && g.querySelector('.n-ring'), full = r ? parseFloat(r.style.width) || 232 : 0; if (r) { r.style.removeProperty('--rs'); r.classList.remove('fit'); }
      const over = () => { const c = getComputedStyle(p), k = [...p.children].filter(e => { const s = getComputedStyle(e); return s.display !== 'none' && s.position !== 'absolute'; }); return high(p, '.rl-f:not(.rl-u9)') + parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + (parseFloat(c.rowGap) || 0) * (k.length - 1) - h; };
      const ring = () => { const o = over(); if (o <= 0 || !r) return; const now = r.offsetHeight, w = Math.max(116, Math.floor(now - o)); r.classList.add('fit'); r.style.setProperty('--rs', (w / full).toFixed(4)); r.style.setProperty('--rf', full + 'px'); };
      ring(); if (over() > 0) { p.classList.add('tight'); if (r) { r.classList.remove('fit'); r.style.removeProperty('--rs'); } ring(); } const F = p.querySelector('.rl-f:not(.rl-u9)'); if (F) { F.classList.remove('no'); F.classList.toggle('no', F.offsetHeight < 84); }          /* (a body a finger's width high says nothing) */ const y = p.getBoundingClientRect().height; if (y > h + .01) p.style.minHeight = Math.ceil(y - .001) + 'px';
    }
  }
  // Every look at a height after something was changed makes the phone lay out all the screens again, so all of it is read first and written once; and what was worked out
  // for this workout on this screen is kept: the page is drawn with it, and then nothing has to change (a workout opened in a third of the time).
  const put = (e, k, v) => { if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v); }, num = v => parseFloat(v) || 0;
  let kept = null; const keyOf = pad => { const a = D.active; return a ? [innerWidth, innerHeight, pad, M.textSize || '', a.start, a.items.map(it => it.ex + (it.skipped ? '-' : '')).join()].join('|') : ''; };
  const startOf = () => (kept && kept.key === keyOf('0px 0px') && !document.body.classList.contains('npad-open') ? kept : null);
  function size() {
    const b = box(), x = $('#rlX'), px = window.devicePixelRatio || 1; if (!b) return;
    const np = document.body.classList.contains('npad-open') ? $('#npad') : null, q = np && np.getBoundingClientRect(), beside = !!q && q.left > innerWidth * .4, pad = q && !beside ? np.offsetHeight : 0;          // (a phone on its side: the keys stand at the right)
    // wider than high: the figure and the name at the left, the numbers at the right
    const wide = !!x && !np && innerWidth > innerHeight * 1.15; b.classList.toggle('wide', wide); const padr = beside ? Math.round(innerWidth - q.left + 4) + 'px' : '0px'; if (x) { put(x, '--pad', pad + 'px'); put(x, '--padr', padr); }
    // where it begins, on a whole pixel of the screen; and a whole number high (the edge of the next screen would show)
    const t0 = x ? num(x.style.getPropertyValue('--tpx')) : 0, m0 = num(b.style.marginBottom), r = b.getBoundingClientRect(), y = r.top - t0, tpx = x ? num((Math.ceil(y * px - .01) / px - y).toFixed(3)) : 0, room = r.height + m0 + t0 - tpx, h = Math.floor(room + .001), top = y + tpx, end = () => { if (x) put(x, '--tpx', tpx.toFixed(3) + 'px'); put(b, 'margin-bottom', Math.max(0, room - h).toFixed(3) + 'px'); put(b, '--h', h + 'px'); };
    if (!x) { end(); dayFit(h); return; }
    const key = keyOf(`${pad}px ${padr}`), known = kept && kept.key === key && kept.tight && b.classList.contains('tight'); if (!known) b.classList.remove('tight');
    let text = 0, need = 0; const look = () => { text = Math.max(0, ...$$('#rl .rl-hd').map(e => high(e, '.rl-fw'))); need = Math.max(0, ...$$('#rl .rl-p.set-row').map(e => high(e))); }; look();
    if (!known && h - need - (wide ? 0 : text) < (wide ? 4 : 14)) { b.classList.add('tight'); look(); }
    let fh = np ? 0 : Math.round(wide ? h - text - 15 : Math.min(h * (innerWidth >= 700 ? .58 : .5), h - text - need - 17, Math.max(200, x.clientWidth - 24)));          /* never higher than wide: the moving picture is square, a dark bar stood above and below it */ if (fh < 90) fh = 0;
    b.classList.toggle('nofig', !fh); const o = wide || fh || np ? null : $('#rl .rl-hd .rl-ov:not([hidden])'), oh = o ? o.offsetHeight + 8 : 0; end(); put(b, '--fh', fh + 'px');
    // its lower edge on a whole pixel of the screen: a thin dark line stood there
    const hd = wide ? h + 'px' : (Math.ceil((top + 1 + text + fh + oh) * px) / px - top) + 'px'; put(b, '--hd', hd); kept = { key, tight: b.classList.contains('tight'), cls: `${wide ? ' wide' : ''}${b.classList.contains('tight') ? ' tight' : ''}${fh ? '' : ' nofig'}`, x: `--pad:${pad}px;--padr:${padr};--tpx:${tpx.toFixed(3)}px`, b: `--h:${h}px;--fh:${fh}px;--hd:${hd};margin-bottom:${Math.max(0, room - h).toFixed(3)}px` };
  }

  // =====================================================================================================
  // The workout
  // =====================================================================================================
  let at = null, arrive = -1, tm = 0, pageX = 1, wkOf = 0;          // (pageX: 0 the workout's buttons, 1 the sets, 2 this exercise)
           // the screen in view: { i, r }; the exercise reached by Done, to be started once it is there
  const picOf = ex => (window.Moves166 && window.Moves166.has(ex.id) ? window.Moves166.picture(ex.id) : ex.img && ex.img[0] ? String(ex.img[0]) : '');
  // (what was lifted last time stands with each set; only a run or a ride has it here)
  const lastOf = (it, ex) => { const p = K.itemMeta(it, ex, false).split(' · ')[0]; if (cardio(ex)) { const l = S.lastFor(ex.id); return l ? `Last: ${K.sumSets(l.sets, ex)}` : ''; } return /^Last:/.test(p) ? '' : (ex.primary || []).join(', '); };
  const nameOf = it => { const ex = it && S.getEx(it.ex); return ex ? ex.name : 'Exercise'; };

  // as wide as its number, and as large as the room between − and + allows (--n: how many figures; a point is a third of one)
  const lenOf = v => { const t = String(has(v) ? v : 0); return t.replace(/[.,]/g, '').length + (/[.,]/.test(t) ? .34 : 0) + .14; }, wideOf = v => `width:${lenOf(v).toFixed(2)}ch;--n:${lenOf(v).toFixed(2)}`;
  function numRow(s, i, r, it, ex, f, o) {
    const id = `data-si="${i}" data-ri="${r}"`, v = f === 'w' && o.hold ? (has(s.w) ? String(A.secOf(s.w)) : '') : has(s[f]) ? s[f] : '', act = f === 'w' ? 'wStep' : 'rStep';
    return `<div class="rl-n" role="group" aria-label="${o.name}"><button type="button" class="rl-b" data-act="${act}" ${id} data-d="-1" aria-label="Less: ${o.name}">${ic('minus', 28, 2.4)}</button><label class="rl-v"><span class="rl-vv">${o.sign ? `<span class="rl-sg" aria-hidden="true">${o.sign}</span>` : ''}<input class="input num" type="number" inputmode="${o.hold ? 'numeric' : 'decimal'}" step="any" placeholder="0" value="${esc(v)}" style="${wideOf(v)}" ${id} data-f="${f}"${f === 'w' && o.hold ? ' data-sec="1"' : ''} aria-label="${o.name}, set ${r + 1}"></span><span class="rl-u" aria-hidden="true">${o.unit.replace(/ each$/, ' <small>each</small>')}</span></label><button type="button" class="rl-b" data-act="${act}" ${id} data-d="1" aria-label="More: ${o.name}">${ic('plus', 28, 2.4)}</button></div>`;
  }
  function nextWords(it, i, r) {
    const a = D.active, ex = S.getEx(it.ex), k = it.sets.findIndex((s, q) => q > r && !s.done); if (k >= 0) return `Next: ${W.titleOf(it.sets[k], k, it.sets).toLowerCase()}, ${esc(W.valOf(it.sets[k], ex))}`;
    const j = K.nextIdx(a, i); return j >= 0 && j !== i ? `Next: ${esc(nameOf(a.items[j]))}` : 'The last one';
  }
  function setScreen(s, i, r, it, ex) {
    const cols = K.trackCols(ex.track, ex), time = ex.track === 'time', hold = time && !!(A.isHold && A.isHold(ex)), two = K.twoCols(ex.track) && !hold, bw = ex.track === 'bw', u = A.unit(), each = / each$/.test(cols[0]), id = `data-si="${i}" data-ri="${r}"`;
    const t = W.titleOf(s, r, it.sets), n = it.sets.filter(x => !x.kind).length, pvL = K.prevSets(ex), pv = K.prevText(pvL && pvL[r], ex), done = !!s.done, mic = !done && window.Voice && window.Voice.micButton ? window.Voice.micButton() : '', miss = window.Max179 ? window.Max179.under(it, s, i, r) : '';
    const w = numRow(s, i, r, it, ex, 'w', { hold, name: hold ? 'seconds' : time ? 'minutes' : bw ? (ex.assist ? 'help' : 'added weight') : each ? 'weight in each hand' : 'weight', unit: hold ? 'sec' : time ? 'min' : each ? u + ' each' : u, sign: bw ? (ex.assist ? '−' : '+') : '' });
    return `<div class="rl-p set-row nset cur${done ? ' done' : ''}${two ? ' two' : ''}" data-i="${i}" data-r="${r}"><div class="rl-s"><button type="button" class="rl-st" data-act="setKind" ${id} aria-label="${t}: label, move or remove it"><span>${t}${s.kind ? '' : ` <small>of ${n}</small>`}</span>${ic('chevD', 18, 2.4)}</button>${pv && !done ? `<button type="button" class="rl-pv" data-act="setPrev" ${id} aria-label="Last time ${esc(pv)}. Tap to use it"><small>Last time</small><span>${esc(pv)}</span></button>` : ''}</div>
      <div class="rl-ns">${w}${two ? numRow(s, i, r, it, ex, 'r', { name: time ? 'km or level' : 'reps', unit: time ? 'km or level' : 'reps' }) : ''}</div>${miss}
      <div class="rl-go">${done ? `<button type="button" class="btn ok rl-un" data-act="setDone" ${id} aria-label="${t} is done. Tap to undo it">${ic('check', 22, 3)}<span>Done</span></button>` : `<button type="button" class="btn primary ok rl-ok" data-act="setDone" ${id} aria-label="Done: tick ${t.toLowerCase()}">${ic('check', 24, 2.8)}<span>Done</span></button>`}${mic}</div>
      <p class="rl-nx">${ic('up', 16, 2.4)}<span>${nextWords(it, i, r)}</span></p><div class="rl-dots" aria-hidden="true">${it.sets.map((x, q) => `<i class="${x.done ? 'd' : ''}${q === r ? ' c' : ''}"></i>`).join('')}</div></div>`;
  }
  /** The question about a one-rep max, or the time to try a new one: a screen of its own before the first set. */
  function maxScreen(it, i, ex) {
    const h = window.Max179 && !cardio(ex) ? window.Max179.card(it, i, ex, !!it.fin, true) : ''; if (!h) return '';
    return `<div class="rl-p rl-mx" data-i="${i}" data-r="-1"><div class="rl-mxi">${h}</div><p class="rl-nx">${ic('up', 16, 2.4)}<span>Next: ${it.sets[0] ? W.titleOf(it.sets[0], 0, it.sets).toLowerCase() : 'the sets'}</span></p></div>`;
  }
  /** One exercise: its figure and name stay on top while its sets slide by. */
  function group(it, i, ex) {
    const nm = esc(ex.name), pic = picOf(ex), xd = D.ex[ex.id] || {}, note = (xd.notes || '').trim() || (xd.photos || []).length ? K.setupLine(ex) : '';
    let h = `<section class="sx rl-g" data-i="${i}" aria-label="${nm}"><div class="rl-hd"><div class="rl-fw"><button type="button" class="rl-fig hero3d gd-vidbox" data-act="openExFromSession" data-id="${esc(ex.id)}" data-ex="${esc(ex.id)}" aria-label="How to do ${nm}">${pic ? `<img class="rl-pic" src="${esc(pic)}" alt="" decoding="async">` : ''}</button><button type="button" class="rl-mo" data-act="rlSide" aria-label="More for ${nm}: swap, notes, type your sets">${ic('more', 24, 2.2)}</button><div class="rl-ov" hidden></div></div><h2 class="rl-nm">${nm}</h2>${lastOf(it, ex) ? `<div class="rl-mt">${esc(lastOf(it, ex))}</div>` : ''}${note ? `<div class="rl-sn">${note}</div>` : ''}</div>`;
    if (cardio(ex)) h += `<div class="rl-p rl-cd" data-i="${i}" data-r="0"><div class="rl-cdi">${cardio(ex).body(it, i, ex, { fin: !!it.fin, running: !!it.run, at: true })}</div></div>`;
    else h += maxScreen(it, i, ex) + it.sets.map((s, r) => setScreen(s, i, r, it, ex)).join('');
    return h + '</section>';
  }
  function endScreen(a) {
    const left = a.items.filter(x => !x.fin && !x.skipped && S.getEx(x.ex)), sets = a.items.reduce((n, x) => n + x.sets.filter(s => s.done).length, 0), none = !a.items.some(x => !x.skipped && S.getEx(x.ex));
    if (none) return `<div class="rl-p rl-end" data-i="-1" data-r="0"><div class="rl-big">${ic('plus', 56, 1.8)}</div><h2 class="rl-h">No exercises yet</h2><button type="button" class="btn primary rl-ok" data-act="sxAdd">${ic('plus', 24, 2.4)}<span>Add exercise</span></button><button type="button" class="n-link" data-act="finish"><span>Finish workout</span></button></div>`;
    return `<div class="rl-p rl-end" data-i="-1" data-r="0"><div class="rl-ov in" hidden></div><div class="rl-big">${ic(left.length ? 'list' : 'check', 56, 1.8)}</div><h2 class="rl-h">${left.length ? `${plural(left.length, 'exercise')} left` : 'All done'}</h2><p class="rl-m">${plural(sets, 'set')} in ${esc(A.fmtDur(S.liveMs(a)))}</p>
      ${left.length ? `<button type="button" class="btn primary rl-ok" data-act="rlLeft"><span>Go to what is left</span></button><button type="button" class="btn rl-ok" data-act="finish">${ic('check', 24, 2.6)}<span>Finish workout</span></button>` : `<button type="button" class="btn primary rl-ok" data-act="finish">${ic('check', 24, 2.6)}<span>Finish workout</span></button>`}<div class="rl-two"><button type="button" class="n-link" data-act="sxAdd">${ic('plus', 20, 2.2)}<span>Add exercise</span></button>${sets && window.Stretch ? `<button type="button" class="n-link" data-act="coolOpen">${ic('stretch', 20, 2)}<span>Stretch</span></button>` : ''}</div></div>`;
  }
  const big = (act, icon, t, cls, more) => `<button type="button" class="rl-cb${cls ? ' ' + cls : ''}" data-act="${act}"${more || ''}><span class="rl-ci">${ic(icon, 28, 2.2)}</span><span>${t}</span></button>`;
  // the workout's own page, to the right: its buttons, and every exercise in it (a tap goes there)
  function home(a) {
    const off = !!a.pauseAt, WI = window.WorkIn176;
    return `<div class="rl-cn">${esc(a.dayName)}</div><div class="rl-ct" id="rlT">${K.fmtTimer(S.liveMs(a))}</div><div class="rl-cg">${big('pauseToggle', off ? 'play' : 'pause', off ? 'Carry on' : 'Pause', 'w')}${big('finish', 'check', 'Finish', 'g')}${big('sxAdd', 'plus', 'Add exercise')}${big('rlList', 'list', 'Show the list')}</div>
      ${a.items.length ? `<div class="n-rowsbox rl-all" role="group" aria-label="Every exercise of this workout">${a.items.map((it, k) => { const ex = S.getEx(it.ex), d = it.sets.filter(s => s.done).length, here = !!at && at.i === k; if (!ex) return ''; return `<button type="button" class="n-row" data-act="${it.skipped ? 'unskipEx' : 'rlTo'}" data-i="${k}"${here ? ' aria-current="true"' : ''}><span class="rl-th">${A.thumb(ex)}</span><span class="n-rowt"><span class="n-rown">${esc(ex.name)}</span><span class="n-rows">${it.skipped ? 'Skipped. Tap to bring it back' : it.fin ? `Done · ${plural(d, 'set')}` : cardio(ex) ? esc(cardio(ex).sum ? cardio(ex).sum(it.sets.filter(s => s.done), ex) || 'Not done yet' : '') : `${d} of ${plural(it.sets.length, 'set')}`}</span></span>${it.fin ? `<span class="ns-good">${ic('check', 20, 2.6)}</span>` : here ? '<span class="n-tag">Here</span>' : ic('chevR', 20, 2, 'n-chev')}</button>`; }).join('')}</div>` : ''}
      ${a.keep === false ? '<p class="rl-hint">These numbers are not saved for next time.</p>' : ''}<div class="rl-two rl-l2">${WI && WI.end ? WI.end(a) : ''}<button type="button" class="n-link ndisc" data-act="discard"><span>Discard workout</span></button></div>`;
  }
  // under the bars at the top: someone who works in, or that it is paused
  const barOf = a => (a.pauseAt ? `<div class="rl-pz"><span class="grow"><b>Paused</b> Gym time is not counting</span><button type="button" class="btn sm primary" data-act="pauseToggle">${ic('play', 18, 1.6)}<span>Carry on</span></button></div>` : window.WorkIn176 && window.WorkIn176.bar ? window.WorkIn176.bar(a) : '');
  function html(a) {
    const off = !!a.pauseAt, bar = barOf(a), n = a.items.filter(x => !x.skipped).length;
    const k0 = startOf(); return `<div class="rl-x" id="rlX"${k0 ? ` style="${k0.x}"` : ''}><section class="rl-side rl-c" id="rlC" aria-label="The workout: pause, finish, add, every exercise">${home(a)}</section>
      <section class="rl-mid" aria-label="Your sets"><div class="rl-top"><button type="button" class="back" data-act="back" aria-label="Back. The workout keeps running">‹</button><button type="button" class="rl-sg2" id="rlSeg" data-act="rlHome" aria-label="${a.items.filter(x => x.fin).length} of ${plural(n, 'exercise')} done. Every exercise, Pause and Finish">${W.segs(a, at ? at.i : -1)}</button><button type="button" class="rl-tm${off ? ' off' : ''}" data-act="pauseToggle" aria-label="${off ? 'Resume workout' : 'Pause workout'}">${ic(off ? 'play' : 'pause', 16, 2.6)}<span id="elapsed">${K.fmtTimer(S.liveMs(a))}</span></button></div>${bar ? `<div class="rl-bar">${bar}</div>` : ''}
      <div class="rl${k0 ? k0.cls : ''}" id="rl" tabindex="-1"${k0 ? ` style="${k0.b}"` : ''}>${a.items.map((it, i) => { const ex = S.getEx(it.ex); return ex && !it.skipped ? group(it, i, ex) : ''; }).join('')}${endScreen(a)}</div></section>
      <section class="rl-side rl-e" id="rlE" aria-label="This exercise"></section></div>`;
  }
  // ---------------- one thing to say, on the figure ----------------
  const firstOf = h => { if (!h) return ''; const t = document.createElement('template'); t.innerHTML = h; const e = t.content.firstElementChild; return e ? e.outerHTML : ''; };
  // the set that was just ticked and not judged yet: the person rests, and the next set is on the screen by then
  function asked() { const a = D.active, s = window.SetX && window.SetX.asked ? window.SetX.asked() : null; if (!a || !s || !s.done) return null; for (let i = 0; i < a.items.length; i++) { const r = a.items[i].sets.indexOf(s); if (r >= 0) return { i, r, it: a.items[i], s }; } return null; }
  const EF = [[3, 'Easy'], [2, '2 more in me'], [1, '1 more'], [0, 'All out']];
  function say(i) {
    const a = D.active, q = asked(); if (!a || a.pauseAt) return '';
    if (q) { const nm = q.i === i ? W.titleOf(q.s, q.r, q.it.sets).toLowerCase() : 'the last set', of = q.i === i ? '' : ` of ${esc(nameOf(q.it))}`; return `<div class="rl-ask" role="group" aria-label="How hard was ${nm}${of}?"><b>How hard was ${nm}${of ? `<span>${of}</span>` : ''}?</b><div>${EF.map(([v, t]) => `<button type="button" class="${q.s.eff === v ? 'on' : ''}" aria-pressed="${q.s.eff === v}" data-act="effSet" data-si="${q.i}" data-ri="${q.r}" data-v="${v}">${t}</button>`).join('')}</div></div>`; }
    const it = a.items[i], ex = it && S.getEx(it.ex); if (!ex || it.fin || cardio(ex)) return ''; const last = it.sets.reduce((n, s, r) => (s.done ? r : n), -1), g = K.fmtW;
    if (it.tgt && last < 0) return `<button type="button" class="rl-try" data-act="tgtUse" data-i="${i}" aria-label="Try ${g(it.tgt.w)} ${A.unit()} for ${g(it.tgt.r)} reps ${esc(K.tgtWords(it.tgt).replace(/^· /, ''))}. Tap to use it">${ic('target', 22, 2)}<span class="grow"><b>Try ${g(it.tgt.w)} ${A.unit()} × ${g(it.tgt.r)}</b><small>${it.tgt.up ? 'a little heavier' : 'on every set'}</small></span><em>Use</em></button>`;
    const nx = last >= 0 && window.NextSet ? window.NextSet.under(it, it.sets[last], i, last, false) : ''; if (nx) return nx;          // Trainer mode: what to load for the next set
    return firstOf(window.Plus ? window.Plus.itemLines(it, i, ex, false) : '') || (window.Sore && window.Sore.exLine ? window.Sore.exLine(ex) : '');
  }
  // a line that is higher than the figure it stands on: the short words
  const snug = o => { if (!o || o.hidden) return; o.classList.remove('sm'); const f = o.closest('.rl-fw'), b = box(); if (f && b && !b.classList.contains('nofig') && o.offsetHeight + 12 > f.clientHeight) o.classList.add('sm'); };
  // only on the screen in view (so it is read once, and an answer on another exercise's figure is not left behind)
  function strip() {
    const p = cur(), g = p && (p.closest('.rl-g') || (p.classList.contains('rl-end') ? p : null)), o = g && g.querySelector('.rl-ov'); $$('#rl .rl-ov').forEach(x => { if (x !== o && !x.hidden) { x.hidden = true; x.innerHTML = ''; delete x.dataset.h; } });
    if (!o || !live()) return; const h = g === p ? (asked() ? say(-1) : '') : p.dataset.r === '-1' ? '' : say(+g.dataset.i); /* one question at a time */ if (o.dataset.h !== h) { o.dataset.h = h; o.innerHTML = h; } o.hidden = !h; snug(o); if (box() && box().classList.contains('nofig')) size();
  }
  // the exercise's own page, at the left
  function side(p, again) {
    const e = $('#rlE'), a = D.active, i = p ? +p.dataset.i : -1, it = a && a.items[i], ex = it && S.getEx(it.ex); if (!e) return; if (!ex) { e.innerHTML = '<p class="rl-hint">Swipe right to go back</p>'; delete e.dataset.i; return; }
    const fa = !cardio(ex) && K.fillFrom ? K.fillFrom(it, i) : null, key = [i, ex.id, it.fin ? 1 : 0, it.sets.length, fa ? `${fa.w}|${fa.r}` : '', (D.ex[ex.id] || {}).notes || ''].join('~'); if (!again && e.dataset.k === key) return;
    e.dataset.i = i; e.dataset.k = key; const xd = D.ex[ex.id] || {}, note = (xd.notes || '').trim().replace(/\s+/g, ' '), b = (act, icon, t, sub, more) => N.row(act, icon, t, sub || '', { data: ` data-i="${i}" data-id="${esc(ex.id)}"${more || ''}` }), more = K.leftAfter(a, i).length > 1, hold = !!(A.isHold && A.isHold(ex));
    const ft = fa ? `${has(fa.w) ? (hold ? A.holdText(fa.w) : K.fmtW(+fa.w) + (ex.track === 'time' ? ' min' : ' ' + A.unit())) : ''}${K.twoCols(ex.track) && !hold && has(fa.r) ? ' × ' + K.fmtW(+fa.r) : ''}`.trim() : '';
    e.innerHTML = `<div class="rl-cn">${esc(ex.name)}</div><div class="n-rowsbox rl-er">${b('sxInfo', 'info', 'How to do it', 'Steps, history and records')}${b('sxSwap', 'swap', 'Swap it', 'The machine is taken?')}${b('s9Setup', 'note', 'Seat, pin and grip', note ? esc(note.slice(0, 60)) : 'Add a note, it shows here each time')}${window.Typed175 && window.Typed175.on() ? b('tySets', 'edit', cardio(ex) ? 'Type it in words' : 'Type your sets', cardio(ex) ? `Like ${window.Typed175.egOf(ex)}` : '60 x 8, 8, 6 is three sets') : ''}${cardio(ex) ? '' : b('addSet', 'plus', 'Add a set')}${ft ? b('setsAll', 'copy', `Copy ${esc(ft)}`, 'To the other sets', ` data-ri="${fa.ri}"`) : ''}${more && !it.fin ? b('pickNext', 'chevR', 'Change what comes next', nextName(a, i)) : ''}${it.fin ? b('goBackTo', 'chevL', 'Go back to it') : b('sxDoneM', 'check', 'Finish this exercise')}${b('sxMenu', 'more', 'Move it or take it out')}</div><p class="rl-hint">Swipe right to go back to your set</p>`;
  }
  const nextName = (a, i) => { const j = K.nextIdx(a, i), x = j >= 0 && a.items[j]; return x ? 'Up next: ' + esc(nameOf(x)) : ''; };

  // ---------------- the moving figure: one, for the exercise in view ----------------
  let pl = null, plId = '', plBox = null;
  const dropFig = () => { if (pl) { try { pl.destroy(); } catch (e) { /* gone already */ } } pl = null; plId = ''; plBox = null; };
  function figFor(p) {
    const g = p && p.closest('.rl-g'), b = g && g.querySelector('.rl-fig'), id = b ? b.dataset.ex : '', G = window.GDMedia; if (!b || !G || !G.video(id)) { dropFig(); return; }
    if (pl && plId === id) { if (plBox !== b || !b.contains(pl.el)) { pl.attach(b, null); plBox = b; } return; }
    dropFig(); pl = G.player(id); plId = id; plBox = b; pl.attach(b, null);
  }
  // the screen that has come to rest
  function settled() {
    const p = cur(); if (!p) return; const a = D.active;
    if (live()) {
      at = { i: +p.dataset.i, r: +p.dataset.r }; figFor(p); side(p); const s = $('#rlSeg'); if (s) s.innerHTML = W.segs(a, at.i);
      if (arrive >= 0 && arrive === at.i) { const it = a.items[arrive]; arrive = -1; if (it && !it.run && !it.fin && !a.pauseAt) ACT.sxStart({ dataset: { i: String(at.i) } }); }          // Done brought the person here: its time runs, as when an exercise is opened in the list
      if (at.r === -1 && window.Max179) { const it = a.items[at.i], ex = it && S.getEx(it.ex); if (ex) window.Max179.card(it, at.i, ex, !!it.fin); }          // the question was seen
      strip(); const c = $('#rlC'); if (c && c.dataset.at !== String(at.i)) { c.dataset.at = at.i; c.innerHTML = home(a); } hint();
    } else { if (p.dataset.k !== dayAt && dayAt && all().indexOf(p) > 0) { const u = $('.rl-up'); if (u) { u.remove(); M.rlSw = (M.rlSw | 0) + 1; S.saveMeta(); } } dayAt = p.dataset.k; }
    all().forEach(x => x.classList.toggle('here', x === p));
  }
  const still = v => { const w = pl && pl.view; if (!w || pl.paused) return; if (v) w.pause(); else w.play(); };          // the figure stands still while the screens slide: the phone has that time for the sliding
  document.addEventListener('scroll', e => { const i = e.target && e.target.id; if (i !== 'rl' && i !== 'rlX') return; if (i === 'rlX') pageX = Math.round(e.target.scrollLeft / Math.max(1, e.target.clientWidth)); still(true); clearTimeout(tm); if (sc && sc.on) return;          /* (a finger on the bar at the top) */ tm = setTimeout(() => { still(false); settled(); }, 120); }, true);

  // (a picture that cannot be fetched, in a browser without a connection: the studio stays, without the browser's torn sheet)
  document.addEventListener('error', e => { const t = e.target; if (t && t.classList && (t.classList.contains('rl-pic') || t.classList.contains('fd-pic'))) t.style.opacity = 0; }, true);

  // ---------------- the first time: a hand shows the way, once ----------------
  const HAND = '<svg viewBox="0 0 48 60" width="46" height="58" aria-hidden="true"><path d="M17 56c-6-6-12-14-14-20-1-4 3-6 6-3l6 6V9a4.500 4.500 0 019 0v16a4.500 4.500 0 018.500 1.500A4.500 4.500 0 0141 28.500 4 4 0 0146 32c0 10-1 17-6 24z" fill="#F4F8FF" stroke="#0A1322" stroke-width="2.200" stroke-linejoin="round"/></svg>';
  const auto = () => !!navigator.webdriver && !window.__hand9;
  let touched = 0, moved = 0; document.addEventListener('pointerdown', () => { touched = Date.now(); }, true);
  function hint() {
    const k = M.know9 && typeof M.know9 === 'object' ? M.know9 : (M.know9 = {}); if (k.cards && !hint.t) { hintBar(k); return; } if (k.cards || auto() || hint.t) return;
    hint.t = setTimeout(() => {
      hint.t = 0; const sh = $('#sheet'), b = box(); if (k.cards || !live() || !b || document.hidden || (sh && !sh.classList.contains('hidden')) || $('.hd9, .mo166') || document.body.classList.contains('npad-open') || pageX !== 1 || Date.now() - touched < 700) return; k.cards = Date.now(); S.saveMeta();
      const el = document.createElement('div'); el.className = 'hd9 rl-h9'; el.setAttribute('role', 'status'); el.innerHTML = `<i class="hd9-h">${HAND}</i><div class="hd9-t"><b>Swipe up to see what comes next</b><span>Right: pause, finish, every exercise. Left: swap, notes and more.</span></div>`; document.body.appendChild(el);
      const h = el.querySelector('.hd9-h'), an = [], E = 'cubic-bezier(.4, 0, .2, 1)'; let over = 0; const end = () => { if (over) return; over = 1; touched = Math.max(touched, Date.now() - 1200); an.forEach(x => { try { x.cancel(); } catch (e) { /* over */ } }); el.classList.add('gone'); setTimeout(() => el.remove(), 260); document.removeEventListener('pointerdown', end, true); };
      if (!calm() && h.animate) { an.push(h.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .16 }, { transform: 'scale(.9)', offset: .24 }, { transform: 'translateY(-150px) scale(.9)', offset: .58 }, { transform: 'translateY(-150px)', opacity: 1, offset: .86 }, { transform: 'translateY(-150px)', opacity: 0 }], { duration: 2700, iterations: 2, easing: E })); an.push(b.animate([{ transform: 'none' }, { transform: 'none', offset: .26 }, { transform: 'translateY(-56px)', offset: .56 }, { transform: 'none', offset: .8 }, { transform: 'none' }], { duration: 2700, iterations: 2, easing: E })); }
      setTimeout(end, 5500); setTimeout(() => { if (!over) document.addEventListener('pointerdown', end, true); }, 400);
    }, 1100);
  }

  // ---------------- the bar at the top: a finger along it goes through the exercises ----------------
  // The page goes with the finger, as with the tabs, and shows only the exercise: its
  // figure and its name. Letting go stays there; a tap opens the workout's own page, as before.
  const buzz = ms => { try { if (S.isAndroid && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { /* no buzz here */ } };
  let sc = null, scEnd = 0;          // { x, id, on, k, from, demo }: the finger (or the hand that shows it), the exercise it is on
  const ways = () => { const s = $('#rlSeg .n-segs'); return s ? [...s.children].map((e, k) => ({ e, k })).filter(o => screen(o.k, 0) || screen(o.k, -1)) : []; }, midOf = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
  const under = x => ways().reduce((b, o) => { const d = Math.abs(midOf(o.e) - x); return !b || d < b.d ? { k: o.k, d } : b; }, null);
  function scrub(k) {
    if (!sc || sc.k === k) return; const first = sc.k == null; sc.k = k; ways().forEach(o => o.e.classList.toggle('aim', o.k === k)); const it = D.active && D.active.items[k]; if (!it) return;
    to(door(k, Math.max(0, it.sets.findIndex(s => !s.done))), false); if (!first && !sc.demo) buzz(6);
  }
  function scrubOn(o) { const x = $('#rlX'); if (!x || !live() || ways().length < 2) return false; if (window.SetX && window.SetX.hidePad) window.SetX.hidePad(); sc = Object.assign({ k: null, from: at ? { i: at.i, r: at.r } : null }, o, { on: true }); x.classList.add('scrub'); return true; }
  function scrubOff(back) {
    const d = sc; sc = null; if (!d || !d.on) return; scEnd = Date.now(); const x = $('#rlX'); if (x) x.classList.remove('scrub'); $$('#rlSeg .aim').forEach(e => e.classList.remove('aim'));
    if (back && d.from) { const p = screen(d.from.i, d.from.r) || (d.from.i < 0 ? $('#rl .rl-end') : null); if (p) to(p, false); } still(false); settled();
  }
  document.addEventListener('pointerdown', e => { if (e.button > 0 || !e.isPrimary) return; if (sc && sc.on && !sc.demo) scrubOff(false); /* (a finger that was lost, by a call) */ if (!e.target.closest || !e.target.closest('#rlSeg') || !live()) return; if (sc) scrubOff(true); sc = { x: e.clientX, id: e.pointerId, on: false, k: null }; }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && sc) scrubOff(!!sc.demo); });          // (the buttons are never left hidden)
  document.addEventListener('pointermove', e => {
    if (!sc || sc.demo || e.pointerId !== sc.id) return; if (!sc.on) { if (Math.abs(e.clientX - sc.x) < 8) return; if (!scrubOn({ x: sc.x, id: sc.id })) { sc = null; return; } const k9 = M.know9 && typeof M.know9 === 'object' ? M.know9 : (M.know9 = {}); if (!k9.bar) { k9.bar = Date.now(); S.saveMeta(); }          /* (who slides knows it) */
      const s = $('#rlSeg'); try { s.setPointerCapture(e.pointerId); } catch (err) { /* it goes on without */ } }
    const u = under(e.clientX); if (u) scrub(u.k);
  }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, e => { if (!sc || sc.demo || e.pointerId !== sc.id) return; if (sc.on) scrubOff(false); else sc = null; }));
  document.addEventListener('click', e => { if (((sc && sc.on) || Date.now() - scEnd < 350) && e.target.closest && e.target.closest('#rlX')) { e.stopPropagation(); e.preventDefault(); } }, true);          // (the slide is not a tap too; nor is the touch that ends the showing: what lies under it could not be seen)
  // the first time: a hand slides along the bar, and the page really goes with it; then it is back where it was
  function hintBar(k) {
    if (k.bar || auto() || hintBar.t || hintBar.w === D.active.start || ways().length < 2) return;
    // Only in a calm moment: the page rests on a set that is still to do, nothing was touched for a while, nothing is celebrated or asked. (In the first trial it came with the
    // first Done, over the record, and went back to the set that was done.) And only while somebody looks: a few seconds after a touch or a slide, not in the minute of the set, when the
    // phone lies there. Until then it looks again every second, as long as the workout is open. Not used after the first time: once more in the next workout.
    const quiet = () => { const p = cur(), b = box(), sh = $('#sheet'), n = Date.now(), g = p && p.closest('.rl-g'), since = n - Math.max(touched, moved), ask = !!(g && g.querySelector('.rl-ov:not([hidden]) .rl-ask')); return !!p && !!b && !!at && at.i >= 0 && at.r >= 0 && p === screen(at.i, at.r) && Math.abs(b.scrollTop - topOf(p)) <= 2 && pageX === 1 && !p.classList.contains('done') && since > (ask ? 5500 : 2400) && since < 9500 && !sc && !document.hidden && ways().length > 1 && !(sh && !sh.classList.contains('hidden')) && !$('.hd9, .mo166') && !document.body.classList.contains('npad-open'); };
    const look = () => { hintBar.t = 0; if (k.bar || !live() || !$('#rlX')) return; if (quiet()) show(); else hintBar.t = setTimeout(look, 1000); }; hintBar.t = setTimeout(look, 1200);
    const show = () => {
      const W9 = ways(); hintBar.w = D.active.start; k.barN = (k.barN | 0) + 1; if (k.barN > 1) k.bar = Date.now(); S.saveMeta();
      const s = $('#rlSeg').getBoundingClientRect(), xs = W9.map(o => midOf(o.e)), me = Math.max(0, W9.findIndex(o => o.k === at.i)), el = document.createElement('div'); el.className = 'hd9 rl-hb'; el.setAttribute('role', 'status'); el.innerHTML = `<i class="hd9-h" style="top:${Math.round(s.top + s.height / 2 + 2)}px;left:0">${HAND}</i><div class="hd9-t"><b>Slide along the bar</b><span>It shows each exercise. Let go, and you are there.</span></div>`; document.body.appendChild(el);
      // from this exercise to the last, back to the first, and home
      const h = el.querySelector('.hd9-h'), way = [me, W9.length - 1, 0, me].filter((v, i, a) => !i || v !== a[i - 1]).map(i => xs[i]), T = calm() ? 0 : 1500 + 1000 * (way.length - 1), t0 = performance.now(), place = x => { h.style.transform = `translateX(${(x - 17).toFixed(1)}px)`; }; let over = 0, raf = 0; const x0 = $('#rlX'), same = () => live() && $('#rlX') === x0; place(way[0]);
      const end = e => { if (over) return; over = 1; hintBar.end = null; cancelAnimationFrame(raf); if (sc && sc.demo) { scrubOff(same()); if (e && e.type) scEnd = Date.now() + 450; }          /* (the page was left or drawn again: nothing is moved in the new one) */
        el.classList.add('gone'); setTimeout(() => el.remove(), 260); document.removeEventListener('pointerdown', end, true); };
      const go = now => { if (over) return; if (!same()) { end(); return; } const p = Math.min(1, Math.max(0, now - t0 - 700) / (T - 700)) * (way.length - 1), i = Math.min(way.length - 2, Math.floor(p)), f = p - i, e = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f), x = way[i] + (way[i + 1] - way[i]) * e; place(x); if (now - t0 > 500) { if (!sc) scrubOn({ demo: true }); const u = under(x); if (u && sc) scrub(u.k); } if (now - t0 > T + 250) { if (sc && sc.demo) scrubOff(true); return; } raf = requestAnimationFrame(go); };
      if (T && way.length > 1) raf = requestAnimationFrame(go); const seen = setInterval(() => { if (over || !same()) { clearInterval(seen); end(); } }, 300); setTimeout(end, Math.max(5000, T + 1600)); setTimeout(() => { if (!over) document.addEventListener('pointerdown', end, true); }, 300); hintBar.end = end;
    };
  }

  // ---------------- Done: on to the next set, or the next exercise ----------------
  const screen = (i, r) => $(`#rl .rl-p[data-i="${i}"][data-r="${r}"]`);
  // the first screen of an exercise that nothing is done of: its question, when it has one
  const door = (i, r) => (r <= 0 && !D.active.items[i].sets.some(s => s.done) ? screen(i, -1) : null) || screen(i, Math.max(0, r));
  function onward(i) {
    const a = D.active; if (!a || !live()) return; const it = a.items[i]; if (!it) return; if (hintBar.end) hintBar.end(); moved = Date.now(); let j = i, r = it.fin ? -1 : it.sets.findIndex(s => !s.done);
    if (r < 0) { j = K.nextIdx(a, i); if (j === i) j = -1; if (j >= 0) { r = Math.max(0, a.items[j].sets.findIndex(s => !s.done)); arrive = j; } }
    const p = j >= 0 ? (j === i ? screen(j, r) : door(j, r)) : $('#rl .rl-end'); if (p) at = { i: +p.dataset.i, r: +p.dataset.r };          // (its goal: when the page is drawn again on the way, by a sync or the watch, it is there and not back at the set that is done)
    to(p, true);
  }
  let tick = { s: null, t: 0 };          // the set ticked last: a second tap right after the first one is not an undo
  const done0 = ACT.setDone; ACT.setDone = function (el) {
    const i = +el.dataset.si, it = live() ? D.active.items[i] : null, s = it && it.sets[+el.dataset.ri]; if (s && s.done && tick.s === s && Date.now() - tick.t < 900) return undefined;
    const r = done0.apply(this, arguments); if (!it || !live()) return r;
    if (s && s.done) { tick = { s, t: Date.now() }; if (window.SetX && window.SetX.hidePad) window.SetX.hidePad(); setTimeout(() => { strip(); onward(i); }, 420); } else strip(); return r;
  };
  // the answer about how hard it was: the line goes, whatever exercise it was about
  const eff0 = ACT.effSet; if (eff0) ACT.effSet = function (el) { const r = eff0.apply(this, arguments); if (live()) { const o = el.closest && el.closest('.rl-ov'); if (o) { [...o.querySelectorAll('.rl-ask button')].forEach(b => b.classList.toggle('on', b === el)); setTimeout(() => { if (window.SetX && window.SetX.asked) window.SetX.asked(null); strip(); }, 380); } } return r; };
  function goTo(j) { const a = D.active, it = a && a.items[j]; if (!it) return; const x = $('#rlX'); if (x) x.scrollTo({ left: x.clientWidth, behavior: calm() ? 'auto' : 'smooth' }); to(door(j, Math.max(0, it.sets.findIndex(s => !s.done))), false); }
  ACT.rlTo = el => goTo(+el.dataset.i);
  ACT.rlLeft = () => { const a = D.active, j = a ? K.nextIdx(a, -1) : -1; if (j >= 0) { arrive = j; to(door(j, a.items[j].sets.findIndex(s => !s.done)), true); } };
  const pageTo = k => { const x = $('#rlX'); if (x) x.scrollTo({ left: k * x.clientWidth, behavior: calm() ? 'auto' : 'smooth' }); };
  ACT.rlHome = () => { const c = $('#rlC'), a = D.active; if (c && a) { c.innerHTML = home(a); c.scrollTop = 0; } pageTo(0); }; ACT.rlSide = () => { side(cur(), true); const e = $('#rlE'); if (e) e.scrollTop = 0; pageTo(2); };
  // Focus (1.66) goes to one exercise in the list: here that is its card
  const fx0 = ACT.fxTo; if (fx0) ACT.fxTo = function (el) { if (live()) { goTo(+el.dataset.i); return; } return fx0.apply(this, arguments); };
  // cards or the list, for one place
  function choose(k, v) { const c = Object.assign({}, st().cards || {}); if (v) c[k] = 1; else delete c[k]; st().cards = c; S.save(true); dropFig(); at = null; pageX = 1; A.rerender(); window.scrollTo(0, 0); }
  ACT.rlList = () => { choose('w', 0); window.toast('The list. Cards: tap Cards at the end of this page'); };
  ACT.rlCards = () => choose('w', 1);
  ACT.rlDayList = () => { choose('t', 0); window.toast('The whole page. Cards: at the end of it'); };
  ACT.rlDayCards = () => choose('t', 1);

  // =====================================================================================================
  // Today
  // =====================================================================================================
  let dayAt = '';
  const scr = (k, cls, h) => ({ k, h: `<section class="rl-p rl-d ${cls}" data-k="${k}" data-i="-1" data-r="0">${h}</section>` });
  const go = (act, icon, t, o) => `<button type="button" class="btn primary rl-ok" data-act="${act}"${(o && o.data) || ''}>${icon ? ic(icon, 24, 2.2) : ''}<span>${t}</span></button>`;
  // a phone on its side is too low for a card with a ring in it: the page as it is (two columns, 1.78)
  const low = () => innerWidth > innerHeight && innerHeight < 500;
  const part = h => { const t = document.createElement('template'); t.innerHTML = h || ''; return t.content; };
  /** What is next, in the words of the list's own card (a plan, a rest day, a trainer's words, a workout that runs or is done), laid out for a whole screen. */
  function nextScreen() {
    const c = part(Nw.nextCard()).querySelector('.n-hero'); if (!c) return null; const q = s => c.querySelector(s), did = c.classList.contains('n-did'), main = q('.n-main'), li = [...c.querySelectorAll('.n-links .n-link')], fig = q('.n-figs');
    const lines = [...c.querySelectorAll('.n-heroh .n-p, .n-heroh .n-m')].map(e => e.innerHTML.trim()).filter(Boolean), says = [...c.children].filter(e => !e.matches('.n-heroh, .n-main, .n-links')).map(e => e.outerHTML).join('');
    if (main) main.className = 'btn primary rl-ok'; else if (li[0]) li[0].className = 'btn rl-ok';          // (nothing to start: the first link is the button)
    const rest = main ? li : li.slice(1);
    return scr('next', '', `<div class="rl-l${did && q('.n-k .n-ok') ? ' good' : ''}">${q('.n-k') ? q('.n-k').innerHTML : ''}</div><h2 class="rl-h">${q('.n-h') ? q('.n-h').innerHTML : ''}</h2>${lines.map((l, i) => `<p class="rl-m${i ? ' rl-m2' : ''}">${l}</p>`).join('')}${says ? `<div class="rl-says">${says}</div>` : ''}<div class="rl-f">${fig ? fig.outerHTML : ''}</div>${main ? main.outerHTML : li[0] ? li[0].outerHTML : ''}${rest.length ? `<div class="rl-two">${rest.map(e => e.outerHTML).join('')}</div>` : ''}`);
  }
  /** How the muscles feel after the last workouts: the question of the list's row, with the muscles it is about. */
  function soreScreen() {
    const c = part(Nw.soreRow()).querySelector('#soreCard'); if (!c || c.dataset.act !== 'nSore' || !window.Sore) return null; const a = window.Sore.asks(), t = c.querySelector('.n-rown'), s = c.querySelector('.n-rows'), F = window.BodyFig, gs = a ? a.list.map(x => x.g) : [];
    const lit = id => (F.group && gs.includes(F.group(id)) ? 3 : 0);
    return scr('sore', '', `<div class="rl-l">Your muscles</div><h2 class="rl-h">${t ? t.innerHTML : ''}</h2><p class="rl-m">${s ? s.innerHTML : ''}</p><div class="rl-f">${F && F.svg ? `<div class="n-figs" role="img" aria-label="${esc(gs.join(', '))}">${F.svg(lit, false, {})}${F.svg(lit, true, {})}</div>` : ''}</div>${go('nSore', 'body', 'Tell GymDay')}<button type="button" class="n-link" data-act="nSoreNo"><span>Not now</span></button>`);
  }
  function dayScreens() {
    const T = window.Today, C = window.Calories, F = window.Food, R = window.Ready, P = window.Progress, t0 = new Date().setHours(0, 0, 0, 0), hr = new Date().getHours(), L = {}, U = window.Use, gym = !U || U.gym(), food = !!(C && C.on && C.on()) && (!U || U.food()), hide = window.Home ? window.Home.home().hide : [], no = k => hide.includes(k);
    const done = D.sessions.filter(s => s.start >= t0)[0], wt = Nw.waits();
    // what waits: a target that changed is a screen of its own, and the first; the rest (news, a club mate's days, the week, a question) is one screen, "For you", with the list's own cards
    const W9 = wt.list.filter(x => x.k !== 'dayline' && x.k !== 'nodays'), ch = W9.find(x => x.k === 'changed'), more = W9.filter(x => x !== ch), wait = (k, icon, t, l) => scr(k, 'rl-wait', `<div class="rl-wi" aria-hidden="true">${ic(icon, 40, 1.9)}</div><h2 class="rl-h">${t}</h2><div class="rl-wt">${l.map(x => x.h).join('')}</div>`);
    const tp = window.Help && window.Help.tip ? window.Help.tip('days') : ''; if (tp) more.unshift({ k: 'tip', h: tp });          // (the first time: what Today is)
    if (ch) L.changed = wait('changed', 'target', 'Your numbers', [ch]); if (more.length) L.wait = wait('wait', 'spark', 'For you', more);
    if (gym && !no('next') && (D.days.length || D.active)) { const x = nextScreen(); if (x) L.next = x; }
    if (food && !no('hero')) {
      const d = C.dayOf(t0), tg = F && F.targets ? F.targets(t0) : null, goal = tg ? tg.kcal : C.goalKcal ? C.goalKcal() : 0, left = goal - d.eaten, p = Math.round(d.protein || 0), tone = !goal ? 'live' : N.rule() ? N.t6(N.tone.kcal(d.eaten, goal)) : 'live', odd = window.Odd ? window.Odd.today().length : 0;
      L.food = scr('food', '', `<div class="rl-l">Food</div><div class="rl-rg">${ring(goal ? d.eaten / goal : 0, 232, 18, tone, `<b class="rl-num">${n0(goal ? Math.abs(left) : d.eaten)}</b><span>${goal ? (left >= 0 ? 'kcal left' : 'kcal over') : 'kcal eaten'}</span>`)}</div>${goal ? `<p class="rl-m">${n0(d.eaten)} eaten · ${n0(d.burnt)} burnt</p>` : ''}<p class="rl-m rl-m1">${tg && tg.p ? `Protein ${p} of ${n0(tg.p)} g` : `Protein ${p} g`}</p>${go('kcAddHome', 'plus', 'Add food')}<div class="rl-two"><button type="button" class="n-link" data-act="kcPhoto">${ic('camera', 20, 2)}<span>Photo</span></button><button type="button" class="n-link" data-act="openCalories"><span>${odd ? (odd === 1 ? 'One food to check' : `${odd} foods to check`) : 'The whole day'}</span></button></div>`);
    }
    if (gym && !no('sore')) { const x = soreScreen(); if (x) L.sore = x; }
    const rd = gym && R && !no('tiles') ? R.readiness() : null, sl = P && P.sleepOf ? P.sleepOf(t0) : null, need = P && P.sleepNeed ? P.sleepNeed(C && C.ageNow ? C.ageNow() : 0) : 7;
    if (rd) L.body = scr('body', '', `<div class="rl-l">Ready?</div><div class="rl-rg">${ring(rd.score / 100, 232, 18, { good: 'good', ok: 'live', low: 'warn', rest: 'bad' }[rd.tone] || 'live', `<b class="rl-num">${rd.score}</b><span>${esc(rd.advice)}</span>`)}</div><p class="rl-m">${sl ? `You slept ${esc(Nw.hm(sl.min))}. You need ${need}\u00a0h` : 'Sleep of last night: not logged'}</p><button type="button" class="btn rl-ok" data-act="${sl ? 'readyOpen' : 'todaySleep'}"><span>${sl ? 'What it is made of' : 'Add last night’s sleep'}</span></button>`);
    const y = window.Dayline178 && window.Dayline178.of ? window.Dayline178.of(t0 - 432e5) : null, yt = y ? y.s : '';
    if (yt) L.yest = scr('yest', '', `<div class="rl-l">Yesterday</div><p class="rl-say">${esc(yt)}</p><button type="button" class="btn rl-ok" data-act="dlOpen"><span>Day by day</span></button>`);
    const CU = window.CloudUI, got = new Set(), li = ((CU && CU.live ? CU.live() : null) || []).filter(x => x && !x.me && !got.has(x.user_id) && got.add(x.user_id)), nw = ((CU && CU.news ? CU.news() : null) || []).slice(0, li.length ? 2 : 3);
    if (window.Posts171 && window.Posts171.on() && window.Posts171.inClub()) {
      const face = (u, n, a) => CU.face(u, n, a || ((M.pics || {}).u || {})[u]);
      L.club = scr('club', '', `<div class="rl-l">Your clubs</div>${li.length ? `<div class="rl-fc">${li.slice(0, 3).map(x => face(x.user_id, x.name, x.avatar_at)).join('')}</div><h2 class="rl-h">${esc(li[0].name)}${li.length > 1 ? ` and ${li.length === 2 ? esc(li[1].name) : li.length - 1 + ' more'} are` : ' is'} training now</h2>` : `<h2 class="rl-h">${nw.length ? 'What’s new' : 'Nothing new yet'}</h2>`}${nw.length ? `<div class="rl-nw">${nw.map(n => `<div>${face(n.user_id, n.name)}<span class="grow">${CU.newsLine(n)}</span><i>${CU.agoShort(n.at)}</i></div>`).join('')}</div>` : ''}<button type="button" class="btn rl-ok" data-act="rlClubs"><span>Open Clubs</span></button>`);
    }
    if (wt.u9 && window.Uses179 && window.Uses179.now()) L.tip = scr('tip', '', tipHtml());
    const w = gym && T && T.week ? T.week() : null; L.end = scr('end', '', `${w && w.g ? `<div class="rl-rg">${ring(w.n / w.g, 168, 14, w.n >= w.g ? 'good' : 'live', `<b class="rl-num s">${w.n} of ${w.g}</b><span>this week</span>`)}</div>` : ''}<h2 class="rl-h">That’s all for today</h2><p class="rl-m">Swipe down to look again</p><button type="button" class="n-link" data-act="rlDayList">${ic('list', 20, 2)}<span>Show the whole page</span></button>`);
    // a target that changed is said first; then what matters at this hour, what is next, what waits, and the rest
    const noFood = food && !C.dayOf(t0).food.length, first = D.active ? 'next' : hr > 3 && hr < 10 && rd && !done ? 'body' :          /* (in the morning; not in the night, and not when the workout is done) */
      done || (noFood && hr >= 12) ? 'food' : 'next', ord = ['changed', first, 'next', 'wait', 'food', 'sore', 'body', 'yest', 'club', 'tip', 'end'];
    return ord.filter((k, i) => L[k] && ord.indexOf(k) === i).map(k => L[k]);
  }
  // one thing this person has never used, with the taps that lead there
  // one thing never used (uses179.js): the small phone, large
  const tipHtml = () => { const U = window.Uses179, f = U.now(); return `<div class="rl-l">${U.knows(f) ? 'You’ve never used this' : 'Do you know this?'}</div><h2 class="rl-h">${esc(f.t)}</h2><p class="rl-m">${esc(f.s)}</p><div class="rl-f rl-u9"><button type="button" class="u9-ph" data-act="u9Play" aria-label="Show the way once more">${U.phone(f, true)}</button></div>${go('u9Show', 'spark', 'Show me').replace('data-act="u9Show"', `data-act="u9Show" data-k="${f.k}"`)}<button type="button" class="n-link" data-act="u9No" data-k="${f.k}"><span>Not for me</span></button>`; };
  ACT.rlClubs = () => A.setRoot('clubs');
  const day0 = VIEWS.days.html; VIEWS.days.html = function () {
    if (!on('t') || low() || (!D.days.length && !D.active)) { const h = day0.apply(this, arguments); return !on('t') && D.days.length ? h.replace(/(<div class="n-end">)/, `$1<button type="button" class="n-link" data-act="rlDayCards">Show as cards</button>`) : h; }
    const B = A.homeBits, L = dayScreens(); return `<div class="rl-day" id="rlDay"><div class="rl-dt"><div class="grow"><div class="rl-dd">${esc(B.todayLong())}</div><div class="rl-dg">${esc(B.greeting())}</div></div><button type="button" class="n-me" data-act="nMe" aria-label="Your profile, settings and help">${window.CloudUI && window.CloudUI.mePic && window.CloudUI.mePic() ? `<img src="${esc(window.CloudUI.mePic())}" alt="">` : ic('user', 22)}</button></div><div class="rl" id="rl" tabindex="-1">${L.map(x => x.h).join('')}</div><div class="rl-rail" aria-hidden="true">${L.map(() => '<i></i>').join('')}</div>${(M.rlSw | 0) < 3 ? `<div class="rl-up" aria-hidden="true">${ic('up', 22, 2.4)}</div>` : ''}</div>`;
  };

  let lowWas = low(); window.addEventListener('resize', () => { if (low() === lowWas) return; lowWas = low(); if (on('t') && A.top().name === 'days' && !A.inEdit()) A.rerender(); });          // (the phone was turned)

  // =====================================================================================================
  // Put in place of the page
  // =====================================================================================================
  const w0 = W.html, e0 = W.exHtml; W.html = a => (live() ? html(a) : w0(a) + (D.active === a && !on('w') ? `<div class="s9-end"><button type="button" class="n-link" data-act="rlCards">${ic('target', 20, 2)}<span>Cards: one set a screen</span></button></div>` : '')); W.exHtml = (it, i, ex) => (live() ? group(it, i, ex) : e0(it, i, ex));
  function mount(name) {
    const day = name === 'days' && !!$('#rlDay'), wk = name === 'session' && !!$('#rlX'); document.body.classList.toggle('rl-on', day || wk); document.body.classList.toggle('rl-wk', wk);
    if (!wk) pageX = 1; if (!day && !wk) { dropFig(); return; } size();          // (another page is open for a moment, like the choice of a swap: the workout comes back on the same screen)
    if (wk) {
      const x = $('#rlX'), a = D.active; if (wkOf !== a.start) { wkOf = a.start; pageX = 1; at = null; moved = Date.now(); } if (!x.dataset.go) { x.dataset.go = '1'; const px = pageX; x.scrollLeft = px * x.clientWidth; pageX = px; }
      if (!at || !screen(at.i, at.r)) { const old = at && at.i >= 0 ? a.items[at.i] : null, run = a.items.findIndex(q => q.run), i = old && !old.fin && !old.skipped ? at.i : run >= 0 ? run : K.nextIdx(a, -1), it = a.items[i]; at = it ? { i, r: Math.max(0, W.curIdx(it)) } : null; if (at && screen(at.i, -1) && !it.sets.some(s => s.done)) at.r = -1; }
      to(at ? screen(at.i, at.r) || door(at.i, 0) : $('#rl .rl-end'), false);
    } else { if (dayAt) { const c = $(`#rl .rl-p[data-k="${dayAt}"]`); to(c, false); const u = $('.rl-up'); if (u && c && all().indexOf(c) > 0) u.remove(); }          /* (back on a later card: the arrow of the first one is not needed) */ if (window.CloudUI && window.CloudUI.quiet) window.CloudUI.quiet(); }          // (the clubs' card: it comes in when they have answered)
    settled(); rail(); const b = box(); if (ro && b && !b.__ro) { b.__ro = 1; ro.disconnect(); ro.observe(b); }
    if (b && !b.__mo && wk) { b.__mo = new MutationObserver(l => { if (l.some(q => [...q.addedNodes].some(n => n.nodeType === 1 && n.classList.contains('rl-g')))) { if (at && at.i >= 0 && !screen(at.i, at.r)) setTimeout(settled, 30); const p = cur(); if (p) { figFor(p); all().forEach(x => x.classList.toggle('here', x === p)); } strip(); } }); b.__mo.observe(b, { childList: true }); }
  }
  const after0 = A.afterRender; A.afterRender = function (name) { const r = after0 ? after0.apply(this, arguments) : undefined; try { mount(A.top().name); } catch (e) { document.body.classList.remove('rl-on', 'rl-wk'); if (window.Diag168) window.Diag168.note('Cards: ' + e.message); } return r; };
  // the box got another height (the phone turned, the bars came or went, larger text): the screens follow, on the same one
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { const b = box(); if (!b || Math.abs((parseFloat(b.style.getPropertyValue('--h')) || 0) - b.clientHeight) < 1) return; const p = at && live() ? screen(at.i, at.r) : dayAt ? $(`#rl .rl-p[data-k="${dayAt}"]`) : cur(); size(); if (p) to(p, false); }) : null;
  // (Today's rings have letters that arrive after the page, right after the app was opened: measured once more. Not in a workout: it has none of them, and a record's
  // celebration brings them just when Done slides on)
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { const b = box(); if (!b || !$('#rlDay')) return; const p = cur(), rest = !!p && Math.abs(topOf(p) - b.scrollTop) < 3; size(); if (rest && Math.abs(topOf(p) - b.scrollTop) >= 1) to(p, false); });
  let padWas = false; new MutationObserver(() => { const o = document.body.classList.contains('npad-open'); if (o === padWas) return; padWas = o; if (!$('#rlX')) return; const p = at && screen(at.i, at.r); size(); if (p) to(p, false); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });          // the big keys came or went
  // the rail beside Today follows the finger
  const rail = () => { const b = box(), r = $('.rl-rail'); if (!b || !r) return; const k = all().indexOf(cur()); [...r.children].forEach((x, i) => x.classList.toggle('c', i === k)); };
  document.addEventListener('scroll', e => { if (e.target && e.target.id === 'rl') rail(); }, true);
  setInterval(() => { const t = $('#rlT'); if (t && D.active && !D.active.pauseAt && !document.hidden) t.textContent = K.fmtTimer(S.liveMs(D.active)); }, 1000);
  // a number that changes keeps its box as wide as itself
  const fit = i => { if (i) i.style.cssText = wideOf(i.value); };
  document.addEventListener('input', e => { if (e.target && e.target.matches && e.target.matches('.rl-n input.num')) fit(e.target); });
  ['wStep', 'rStep'].forEach(k => { const f = ACT[k]; ACT[k] = function (el) { const r = f.apply(this, arguments); if (live()) fit($(`#rl input[data-si="${el.dataset.si}"][data-ri="${el.dataset.ri}"][data-f="${k === 'wStep' ? 'w' : 'r'}"]`)); return r; }; });

  // for "Cards or lists?" (look181.js): the first screens of this person's Today, and the page as it is without cards
  const preview = () => { const L = dayScreens().filter(x => !['changed', 'wait', 'tip', 'end'].includes(x.k)); return L.slice(0, 4).map(x => x.h); }, listPreview = () => { const c = st().cards; st().cards = {}; try { return day0.call(VIEWS.days); } finally { st().cards = c; } };
  window.Cards181 = { on, choose, to, cur, all, at: () => at, onward, preview, listPreview };
})();
