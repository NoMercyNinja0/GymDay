/* GymDay 1.69 · the workout page, slimmer (work169.js; its styles are in work169.css, the page before it is work166.js).
   Only how the page is drawn changes; what a tap does is work166.js, app.js
   and the rest, as before:
   - one row at the top: back, the workout with "0 of 3 done", the gym time as the pause button, Finish; under it a thin line, one part for
     each exercise;
   - one bright button on the page; everything else is a plain icon or word, and each still has 44 px to tap;
   - an exercise's name first, its time and last time on the line under it; the set in hand is one slim card, every other set one line;
   - Setup note, Focus, what comes next and Finish this exercise are in the exercise's three dots. Holding an exercise moves it; its dotted handle is gone;
   - an exercise that is done folds when the next one starts, and the one that starts is brought into view.
   window.__slim169 = false, before the page loads: the page of 1.66 to 1.68. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store, W = window.Work166;
  if (!N || !N.on() || !A || !A.sxKit || !W || !W.foot || window.__slim169 === false) return;
  document.documentElement.classList.add('s169');
  const { ACT, esc } = A, D = S.data, K = A.sxKit, { ic } = N, { titleOf, valOf, EFF, segs } = W, $ = s => document.querySelector(s);
  const has = v => v != null && String(v) !== '', plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const F = () => window.Focus, focusOn = () => !!(F() && F().on && F().on());
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------------- the sets ----------------
  // a number box is as wide as its number, so "20 kg" stands in the middle between − and +
  const wide = v => { const t = String(has(v) ? v : 0); return (t.replace(/[.,]/g, '').length + (/[.,]/.test(t) ? 0.34 : 0) + 0.14).toFixed(2) + 'ch'; };
  const fit = inp => { inp.style.width = wide(inp.value); const b = inp.closest('.ns-box'); if (b) b.classList.toggle('s9-long', String(inp.value).length > 4); };
  function row(s, i, r, it, ex) {
    const t = titleOf(s, r, it.sets), v = valOf(s, ex), at = `data-si="${i}" data-ri="${r}"`, done = !!s.done;
    const more = !done && A.inEdit() ? 'not ticked' : done ? [s.ms ? K.fmtShort(s.ms) : '', s.eff != null && s.kind !== 'w' && EFF[s.eff] ? EFF[s.eff] : ''].filter(Boolean).join(' · ') : '';
    return `<div class="set-row nset s9-row ${done ? 'done' : 'later'}${s.kind ? ' k-' + s.kind : ''}"><button type="button" class="ok" data-act="setDone" ${at} aria-label="${done ? `${t} is ticked. Tap to untick it` : `Tick ${t.toLowerCase()}`}">${done ? A.tick162 : ''}</button>
      <button type="button" class="n" data-act="setOpen" ${at} aria-label="${t}: ${esc(v)}${done ? ', done' : ''}${more ? `, ${more}` : ''}. Change it, or hold it to move it"><span class="s9-l">${t}</span><span class="s9-v">${esc(v)}</span>${more ? `<span class="s9-x">${more}</span>` : ''}</button></div>`;
  }
  // the set in hand: its name, last time and the voice button on one line; the numbers and Done under it
  function panel(s, i, r, it, ex, o) {
    const cols = K.trackCols(ex.track, ex), time = ex.track === 'time', hold = time && !!(A.isHold && A.isHold(ex)), two = K.twoCols(ex.track) && !hold, bw = ex.track === 'bw', t = titleOf(s, r, it.sets), n = it.sets.filter(x => !x.kind).length, u = A.unit(), at = `data-si="${i}" data-ri="${r}"`;
    const pvL = o.edit ? null : K.prevSets(ex), pv = K.prevText(pvL && pvL[r], ex), each = / each$/.test(cols[0]), boxOf = f => (f === 'w' && hold ? (has(s.w) ? String(A.secOf(s.w)) : '') : has(s[f]) ? s[f] : '');
    const step = (f, name, act, unit, sign) => `<div class="s9-st${two || unit.length > 2 ? ' stk' : ''}" role="group" aria-label="${cap(name)}"><button type="button" class="stb" data-act="${act}" ${at} data-d="-1" aria-label="Less: ${name}">${ic('minus', 22, 2.2)}</button>
      <label class="ns-box${boxOf(f).length > 4 ? ' s9-long' : ''}">${sign ? `<span class="s9-sg" aria-hidden="true">${sign}</span>` : ''}<input class="input num" type="number" inputmode="${f === 'w' && hold ? 'numeric' : 'decimal'}" step="any" placeholder="0" value="${esc(boxOf(f))}" style="width:${wide(boxOf(f))}" ${at} data-f="${f}"${f === 'w' && hold ? ' data-sec="1"' : ''} aria-label="${cap(name)}${f === 'w' && !time ? ' in ' + u : ''}, ${t.toLowerCase()}"><span class="ns-u" aria-hidden="true">${unit}</span></label><button type="button" class="stb" data-act="${act}" ${at} data-d="1" aria-label="More: ${name}">${ic('plus', 22, 2.2)}</button></div>`;
    const w = step('w', hold ? 'seconds' : time ? 'minutes' : bw ? (ex.assist ? 'help' : 'added weight') : each ? 'weight in each hand' : 'weight', 'wStep', hold ? 'sec' : time ? 'min' : each ? u + ' each' : u, bw ? (ex.assist ? '−' : '+') : '');
    const mic = !o.edit && !s.done && window.Voice && window.Voice.micButton ? window.Voice.micButton() : '';
    const right = s.done ? `<button type="button" class="n-link ns-un" data-act="setDone" ${at}>Untick</button>`
      : (pv ? `<button type="button" class="pv" data-act="setPrev" ${at} aria-label="Last time ${esc(pv)}. Tap to use it">Last time ${esc(pv)}</button>` : '<span class="pv0"></span>') + mic;
    const go = s.done ? `<button type="button" class="btn ns-save" data-act="setClose" data-si="${i}">${ic('check', 20, 2.4)}<span>Save</span></button>`
      : o.start ? `<button type="button" class="btn primary ns-done s9-start" data-act="sxStart" data-i="${i}">${ic('play', 20, 1.6)}<span>${it.ms ? 'Carry on' : 'Start this exercise'}</span></button>`
        : `<button type="button" class="btn primary ok ns-done${o.quiet ? ' quiet' : ''}" data-act="setDone" ${at} aria-label="Done: tick ${t.toLowerCase()}">${ic('check', 20, 2.6)}<span>Done</span></button>`;
    return `<div class="set-row nset cur s9-cur${two ? ' two' : ''}${o.start && !s.done ? ' st' : ''}${mic ? ' mic' : ''}${s.done ? ' editing' : ''}${s.kind ? ' k-' + s.kind : ''}"><button type="button" class="n ns-t" data-act="setKind" ${at} aria-label="${t}: label, move or remove it"><span>${t}${s.kind ? '' : ' of ' + n}${s.done ? ' · done' : ''}</span>${ic('chevD', 16, 2.4)}</button>${right}
      <div class="s9-sts">${w}${two ? step('r', time ? 'km or level' : 'reps', 'rStep', time ? 'km or level' : 'reps', '') : ''}</div>${go}</div>`;
  }

  // ---------------- an exercise ----------------
  const lastOf = (it, ex) => { if (window.Cardio178 && window.Cardio178.is(ex)) { const l = S.lastFor(ex.id); return l ? `Last: ${K.sumSets(l.sets, ex)}` : (ex.primary || []).join(', '); } const p = K.itemMeta(it, ex, false).split(' · '); return /^Last:/.test(p[0]) ? p[0] : p.join(' · '); };          // (the heaviest and the one-rep max are in the three dots)
  const cardio = ex => (window.Cardio178 && window.Cardio178.is(ex) ? window.Cardio178 : null);          // 1.78: one line instead of sets (cardio178.js)
  function metaOf(it, ex, o) {
    const n = it.sets.filter(s => s.done).length, t = K.exMs(it), all = it.sets.length;
    if (it.skipped) return 'Skipped';
    if (cardio(ex)) return o.fin ? `<span class="ns-good">Done</span> · ${esc(K.sumSets(it.sets, ex))}` : o.running && !o.open ? `<span class="nrun"><i class="dot"></i><span class="sx-timer" data-i="${o.i}">${K.fmtTimer(t)}</span></span>` : t && !o.open ? `<span class="s9-pz">Paused at ${K.fmtShort(t)}</span>` : esc(lastOf(it, ex));
    if (o.fin) return `<span class="ns-good">Done</span> · ${n === all ? plural(n, 'set') : `${n} of ${plural(all, 'set')}`}${t ? ` · ${K.fmtShort(t)}` : ''}`;
    const line = esc(lastOf(it, ex));
    if (o.running) return `<span class="nrun"><i class="dot"></i><span class="sx-timer" data-i="${o.i}">${K.fmtTimer(t)}</span></span><span class="nrun-m">${line}</span>`;
    return t && !o.open ? `<span class="s9-pz">Paused at ${K.fmtShort(t)}</span> <span class="s9-pz">${line}</span>` : line;
  }
  function exHtml(it, i, ex) {
    const a = D.active, running = !!it.run, fin = !!it.fin, t = K.exMs(it), open = !it.skipped && K.isOpen(it, false), at = !!(F() && F().at(it)), doneN = it.sets.filter(s => s.done).length, nm = esc(ex.name);
    const lit = !a.items.some(x => x.run) && !a.pauseAt && !focusOn() && K.nextIdx(a, -1) === i;
    const right = it.skipped ? '' : open ? `<button type="button" class="n-ib nx-more" data-act="sxMenu" data-i="${i}" aria-label="More for ${nm}">${ic('more', 24)}</button>`
      : fin ? `<button type="button" class="n-ib nx-see" data-act="toggleSx" data-i="${i}" aria-label="Done. Show ${cardio(ex) ? 'what you did on' : 'the sets of'} ${nm}"><span class="s9-tk">${ic('check', 17, 3)}</span></button>`
        : cardio(ex) && !t ? `<button type="button" class="n-go${lit ? ' on' : ''}" data-act="toggleSx" data-i="${i}" aria-label="Open ${nm}: track it, or say it is done">${ic('play', 22, 1.6)}</button>`
        : `<button type="button" class="n-go${lit ? ' on' : ''}" data-act="sxStart" data-i="${i}" aria-label="${t ? 'Carry on with' : 'Start'} ${nm}">${ic('play', 22, 1.6)}</button>`;
    const xd = D.ex[ex.id] || {}, note = !!((xd.notes || '').trim() || (xd.photos || []).length);
    let h = `<div class="sx nx s9-ex${fin ? ' done' : ''}${running ? ' running' : ''}${open ? ' open' : ''}${it.skipped ? ' skipped' : ''}${at ? ' fx' : ''}" data-i="${i}"><div class="head"><div class="th" data-act="openExFromSession" data-id="${esc(ex.id)}" aria-label="How to do ${nm}">${A.thumb(ex)}<span class="no" aria-hidden="true">${i + 1}</span></div>
      <div class="grow" data-act="toggleSx" data-i="${i}"><div class="name">${nm}</div><div class="meta">${metaOf(it, ex, { fin, running, open, i })}</div>${!fin && !it.skipped && window.Sore && window.Sore.exLine ? window.Sore.exLine(ex) : ''}${!fin && !it.skipped && note ? K.setupLine(ex) : ''}</div>${right}</div>`;
    if (open && cardio(ex)) h += cardio(ex).body(it, i, ex, { fin, running, at });
    else if (open) {
      if (!fin && !running && !at && !a.pauseAt) h += `<div class="nx-line"><span class="grow">${t ? 'Paused at ' + K.fmtShort(t) : 'Not started'}</span><button type="button" class="btn sm primary" data-act="sxStart" data-i="${i}">${t ? 'Carry on' : 'Start'}</button></div>`;
      if (!fin && it.tgt) h += `<div class="tgt ntgt" data-act="tgtUse" data-i="${i}" aria-label="Try ${K.fmtW(it.tgt.w)} ${A.unit()} × ${K.fmtW(it.tgt.r)} ${esc(K.tgtWords(it.tgt).replace(/^· /, ''))}. Tap to use it">${ic('target', 18, 2)}<div class="grow"><b>Try ${K.fmtW(it.tgt.w)} ${A.unit()} × ${K.fmtW(it.tgt.r)}</b> <span class="muted">${it.tgt.up ? 'a little heavier' : 'on every set'}</span></div><span class="use">Use</span></div>`;
      if (window.Plus) h += window.Plus.itemLines(it, i, ex, fin);
      if (window.Max179) h += window.Max179.card(it, i, ex, fin);          // 1.79: its one-rep max: asked once, and when to try a new one
      const ci = W.curIdx(it), start = at && !running && !fin && !a.pauseAt && !doneN, o = { start, quiet: (!running && !at) || !!a.pauseAt };
      h += '<div class="sets ns">';
      it.sets.forEach((s, r) => {
        h += r === ci ? panel(s, i, r, it, ex, o) : row(s, i, r, it, ex);
        if (window.SetX) h += window.SetX.under(it, s, i, r, false);
        if (window.NextSet) h += window.NextSet.under(it, s, i, r, false);
        if (window.Max179) h += window.Max179.under(it, s, i, r);
      });
      const fa = K.fillFrom(it, i), hold7 = !!(A.isHold && A.isHold(ex)), two = K.twoCols(ex.track) && !hold7, ft = fa ? `${has(fa.w) ? (hold7 ? A.holdText(fa.w) : K.fmtW(+fa.w) + (ex.track === 'time' ? ' min' : ' ' + A.unit())) : ''}${two && has(fa.r) ? ' × ' + K.fmtW(+fa.r) : ''}`.trim() : '';
      h += `</div><div class="actions nact s9-act"><button type="button" class="n-link" data-act="addSet" data-i="${i}">${ic('plus', 18, 2.2)}<span>Add set</span></button>${window.Typed175 && !fa ? window.Typed175.link(i) : ''}${fa ? `<button type="button" class="n-link" data-act="setsAll" data-i="${i}" data-ri="${fa.ri}">${ic('copy', 18, 2)}<span>Copy ${esc(ft)} to the rest</span></button>` : ''}${fin ? `<button type="button" class="n-link" data-act="goBackTo" data-i="${i}"><span>Go back to it</span></button>` : ''}</div>`;
    } else if (it.skipped) h += `<div class="actions nact s9-act"><button type="button" class="n-link" data-act="unskipEx" data-i="${i}">Bring it back</button><span class="grow"></span><button type="button" class="n-link ndisc" data-act="sxRemoveYes"${A.tok} data-i="${i}">Remove</button></div>`;
    return h + '</div>';
  }

  // ---------------- a saved workout, opened to be changed ----------------
  // every exercise is folded to its numbers, so the whole workout is on the screen; a tap opens the one to change, with the same lines and the
  // same slim card as in a workout. Its name, date, times and note are one line that opens too.
  function editHtml(it, i, ex) {
    const doneN = it.sets.filter(s => s.done).length, all = it.sets.length, t = K.exMs(it), open = !it.skipped && K.isOpen(it, true), nm = esc(ex.name), left = all - doneN;
    const meta = it.skipped ? 'Skipped' : (open && cardio(ex) ? esc(K.sumSets(it.sets, ex)) || 'Nothing ticked' : open ? [plural(all, 'set'), t ? K.fmtShort(t) : ''].filter(Boolean).join(' · ') : doneN ? esc(K.sumSets(it.sets, ex)) : 'Nothing ticked') + (left && doneN ? ` · <span class="s9-wn">${left} not ticked</span>` : '');
    const right = it.skipped ? '' : open ? `<button type="button" class="n-ib nx-more" data-act="sxMenu" data-i="${i}" aria-label="More for ${nm}">${ic('more', 24)}</button>` : `<button type="button" class="n-ib nx-see" data-act="toggleSx" data-i="${i}" aria-label="Change the sets of ${nm}">${ic('chevD', 22, 2.2)}</button>`;
    let h = `<div class="sx nx s9-ex s9-ed${open ? ' open' : ''}${it.skipped ? ' skipped' : ''}" data-i="${i}"><div class="head"><div class="th" data-act="openExFromSession" data-id="${esc(ex.id)}" aria-label="How to do ${nm}">${A.thumb(ex)}<span class="no" aria-hidden="true">${i + 1}</span></div>
      <div class="grow" data-act="toggleSx" data-i="${i}"><div class="name">${nm}</div><div class="meta">${meta}</div></div>${right}</div>`;
    if (open && cardio(ex)) h += cardio(ex).body(it, i, ex, { edit: true });
    else if (open) {
      const ci = W.manIdx(it), o = { edit: true }; h += '<div class="sets ns">';
      it.sets.forEach((s, r) => { h += r === ci ? panel(s, i, r, it, ex, o) : row(s, i, r, it, ex); if (window.SetX) h += window.SetX.under(it, s, i, r, true); });
      const fa = K.fillFrom(it, i), hold7 = !!(A.isHold && A.isHold(ex)), two = K.twoCols(ex.track) && !hold7, ft = fa ? `${has(fa.w) ? (hold7 ? A.holdText(fa.w) : K.fmtW(+fa.w) + (ex.track === 'time' ? ' min' : ' ' + A.unit())) : ''}${two && has(fa.r) ? ' × ' + K.fmtW(+fa.r) : ''}`.trim() : '';
      h += `</div><div class="actions nact s9-act"><button type="button" class="n-link" data-act="addSet" data-i="${i}">${ic('plus', 18, 2.2)}<span>Add set</span></button>${window.Typed175 && !fa ? window.Typed175.link(i) : ''}${fa ? `<button type="button" class="n-link" data-act="setsAll" data-i="${i}" data-ri="${fa.ri}">${ic('copy', 18, 2)}<span>Copy ${esc(ft)} to the rest</span></button>` : ''}${window.Own180 ? window.Own180.timeLink(it, i, ex) : ''}<span class="grow"></span><button type="button" class="n-link" data-act="toggleSx" data-i="${i}" aria-label="Fold ${nm}">Fold</button></div>`;
    } else if (it.skipped) h += `<div class="actions nact s9-act"><button type="button" class="n-link" data-act="unskipEx" data-i="${i}">Bring it back</button><span class="grow"></span><button type="button" class="n-link ndisc" data-act="sxRemoveYes"${A.tok} data-i="${i}">Remove</button></div>`;
    return h + '</div>';
  }
  const ed = A.VIEWS && A.VIEWS.sessionEdit, ed0 = ed && ed.html; let det = null;          // the workout whose name, date, times and note are open
  if (ed) ed.html = function (prm) {
    const s = D.sessions.find(x => x.id === prm.id); if (!s) return ed0.call(this, prm);
    const d = new Date(s.start), now = new Date(), p2 = n => String(n).padStart(2, '0'), ymd = x => `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`, mins = Math.round(S.gymMs(s) / 60000), open = det === s.id, note = (s.note || '').trim().replace(/\s+/g, ' ');
    if (s.items.length === 1 && s.items[0].open == null && !s.items[0].skipped) s.items[0].open = true;
    const when = `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' }).replace(',', '')}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`;
    let h = `<div class="top s9-etop"><button class="back" data-act="back">‹</button><div class="grow"><h1>Edit workout</h1><div class="sub">Saves as you go</div></div><button type="button" class="n-link s9-edone" data-act="back">Done</button></div>
      <div class="card s9-det${open ? ' open' : ''}"><button type="button" class="n-row s9-sum" data-act="s9Det" data-id="${esc(s.id)}" aria-expanded="${open}"><span class="n-rowt"><span class="n-rown">${esc(s.dayName)}</span><span class="n-rows">${esc(when)} · ${window.After175 ? esc(A.fmtDur(mins * 60000)) : mins + ' min'}${note && !open ? ` · ${esc(note.length > 60 ? note.slice(0, 58) + '…' : note)}` : ''}${s.keep === false && !open ? ' · not used for next time' : ''}</span></span><span class="s9-pen">${ic(open ? 'chevD' : 'edit', open ? 22 : 20, 2)}</span></button>`;
    if (open) h += `<div class="s9-flds">${A.fl({ id: 'sessName', label: 'Name', bind: 'sessName', value: s.dayName })}
      <div class="row"><div class="grow">${A.fl({ id: 'sessDate', label: window.After175 && window.After175.dayWord && window.__more177 !== false ? window.After175.dayWord(ymd(d)) : 'Date', kind: 'date', bind: 'sessDate', value: ymd(d), attrs: `min="2000-01-01" max="${ymd(now)}"${window.After175 && window.After175.dayWord && window.__more177 !== false ? ` data-afw="1" aria-label="Day: ${esc(window.After175.dayWord(ymd(d)))}"` : ''}` })}</div><div class="grow">${A.fl({ id: 'sessTime', label: 'Start time', kind: 'time', bind: 'sessTime', value: `${p2(d.getHours())}:${p2(d.getMinutes())}` })}</div></div>
      ${window.After175 && window.After175.durHtml ? window.After175.durHtml(mins) : A.fl({ id: 'sessDur', label: 'Gym time', suffix: 'min', kind: 'num', mode: 'numeric', bind: 'sessDur', value: mins })}
      ${A.fl({ id: 'sessNote', label: 'Note', kind: 'area', bind: 'sessNote', value: s.note || '', ph: 'Anything you want to remember about this workout', cls: 'mb0' })}
      <div class="row mt12"><div class="grow small">Use these numbers as my starting point next time</div><input type="checkbox" data-bind="sessKeep" ${s.keep !== false ? 'checked' : ''} aria-label="Use these numbers as my starting point next time" style="width:22px;height:22px"></div></div>`;
    h += '</div>';
    if (!s.items.length) h += '<div class="empty"><p>No exercises in this workout.</p></div>';
    else if (!s.items.some(x => x.open)) h += '<p class="n-m s9-hint">Tap an exercise to change its sets.</p>';
    s.items.forEach((it, i) => { h += K.exOf(it, i); });
    return h + `<div class="s9-end"><button type="button" class="n-link nadd" data-act="sxAdd">${ic('plus', 20, 2.2)}<span>Add exercise</span></button><button type="button" class="n-link ndisc" data-act="deleteSession"${A.tok} data-id="${esc(s.id)}">Delete this workout</button></div>`;
  };
  ACT.s9Det = el => { det = det === el.dataset.id ? null : el.dataset.id; A.rerender(); };
  if (ed) { const lv0 = ed.leave; ed.leave = function () { det = null; return lv0 ? lv0.apply(this, arguments) : undefined; }; }

  // ---------------- the page ----------------
  let ran = null, bring = -1;          // the exercise in hand when the page was last drawn; the one to bring into view after this drawing
  function html(a) {
    const n = a.items.length, finN = a.items.filter(x => x.fin).length, left = a.items.some(x => !x.fin && !x.skipped && S.getEx(x.ex)), fo = focusOn(), fi = fo ? F().current() : -1, run = a.items.find(x => x.run) || null, off = !!a.pauseAt;
    if (run && run !== ran) { a.items.forEach(x => { if (x !== run && x.fin && x.open) x.open = false; }); bring = a.items.indexOf(run); } ran = run;
    let h = `<div class="session-top nst s9-top"><div class="session-bar"><button type="button" class="back" data-act="back" aria-label="Back. The workout keeps running">‹</button><div class="grow"><div class="sb-name${String(a.dayName || '').length > (window.Voice && window.Voice.can && window.Voice.can() ? 12 : 18) ? ' s9-ln' : ''}">${window.Fun178 ? window.Fun178.dot(a.dayId, 'sp') : ''}${esc(a.dayName)}</div><div class="s9-sub">${off ? '<span class="s9-off">Paused</span>' : `<span class="sr-only">${finN} of ${plural(n, 'exercise')} done</span><span aria-hidden="true">${finN} of ${n}<span class="s9-dw"> done</span></span>`}</div></div>
      ${!run && !fo && window.Voice && window.Voice.micButton ? window.Voice.micButton() : ''}<button type="button" class="pausebtn s9-time${off ? ' off' : ''}" data-act="pauseToggle" aria-label="${off ? 'Resume workout' : 'Pause workout'}" aria-describedby="elapsed"><span class="s9-pill">${ic(off ? 'play' : 'pause', 17, 2.4)}<span id="elapsed">${K.fmtTimer(S.liveMs(a))}</span></span></button><button type="button" class="n-link nfinish" data-act="finish">Finish</button></div>`;
    h += fo && fi >= 0 ? `<div class="session-strip nstrip"><button type="button" class="n-ib" data-act="fxGo" data-d="-1" aria-label="Previous exercise"${fi <= 0 ? ' disabled' : ''}>${ic('chevL', 22)}</button><button type="button" class="grow nst-mid" data-act="fxList" aria-label="Exercise ${fi + 1} of ${n}. Tap to go to another one"><span class="nst-t">Exercise ${fi + 1} of ${n}</span>${segs(a, fi)}</button><button type="button" class="n-ib" data-act="fxGo" data-d="1" aria-label="Next exercise"${fi >= n - 1 ? ' disabled' : ''}>${ic('chevR', 22)}</button><button type="button" class="n-ib" data-act="focusToggle" aria-label="Show the whole list" aria-pressed="true">${ic('list', 24)}</button></div>`
      : n ? `<div class="s9-line">${segs(a, -1)}</div>` : '';
    h += '</div>';
    h += window.WorkIn176 ? window.WorkIn176.bar(a) : '';          // 1.76
    if (off) h += `<div class="card npause"><div class="grow"><div class="n-rown">Workout paused</div><div class="n-rows">Gym time is not counting. Ticking a set also carries on.</div></div><button type="button" class="btn primary" data-act="pauseToggle">${ic('play', 20, 1.6)}<span>Resume</span></button></div>`;
    if (!n) h += '<div class="empty"><p>No exercises in this workout yet.</p></div>';
    if (a.keep === false) h += '<p class="n-m s9-keep">These numbers are not saved for next time.</p>';
    if (window.ExOrder && !fo) h += window.ExOrder.tip(a).replace(/Drag .{1,60}? to move an exercise \(or press and hold it\)\./, 'Press and hold an exercise to move it.');
    a.items.forEach((it, i) => { h += K.exOf(it, i); });
    if (fo && fi >= 0) h += W.foot(a, fi);
    else if (n && !left && !off) h += `<button type="button" class="btn primary block n-main nfin" data-act="finish">${ic('check', 20, 2.6)}<span>Finish workout</span></button>`;
    h += `<div class="s9-end"><button type="button" class="n-link nadd" data-act="sxAdd">${ic('plus', 20, 2.2)}<span>Add exercise</span></button>${window.Typed175 ? window.Typed175.end() : ''}${window.WorkIn176 ? window.WorkIn176.end(a) : ''}${window.Stretch ? window.Stretch.sessionButton() : ''}<button type="button" class="n-link ndisc" data-act="discard">Discard workout</button></div>`;
    return h;
  }
  W.html = html; W.exHtml = exHtml;
  // an exercise that has just begun is brought under the top bar when some of it is off the screen (the one before it has folded)
  const after0 = A.afterRender; A.afterRender = function (name) {
    const r = after0 ? after0.apply(this, arguments) : undefined;
    if (name !== 'session' && !(A.top() && A.top().name === 'session')) return r;
    const i = bring; bring = -1; if (i < 0 || focusOn()) return r;
    requestAnimationFrame(() => {
      const c = $(`#view .s9-ex[data-i="${i}"]`), t = $('#view .session-top'); if (!c || !t) return;
      const b = c.getBoundingClientRect(), top = t.getBoundingClientRect().bottom + 8; if (b.top >= top - 1 && b.bottom <= window.innerHeight - 8) return;
      const y = Math.max(0, window.scrollY + b.top - top); if (Math.abs(y - window.scrollY) > 3) window.scrollTo({ top: y, behavior: calm() ? 'auto' : 'smooth' });
    });
    return r;
  };

  // ---------------- a number changes: its box keeps its number's width ----------------
  document.addEventListener('input', e => { const t = e.target; if (t && t.matches && t.matches('.s9-cur input.num')) fit(t); });
  ['wStep', 'rStep'].forEach(k => { const f0 = ACT[k]; ACT[k] = function (el) { const r = f0.apply(this, arguments), p = $(`#view .s9-cur input[data-si="${el.dataset.si}"][data-ri="${el.dataset.ri}"][data-f="${k === 'wStep' ? 'w' : 'r'}"]`); if (p) fit(p); return r; }; });

  // ---------------- the exercise's three dots ----------------
  const menu0 = ACT.sxMenu;
  ACT.sxMenu = el => {
    const cs = A.curSession(), i = +el.dataset.i, it = cs && cs.items[i], ex = it && S.getEx(it.ex); if (!it || !ex || cs !== D.active || A.inEdit()) return menu0(el);
    const xd = D.ex[ex.id] || {}, note = (xd.notes || '').trim().replace(/\s+/g, ' '), ph = (xd.photos || []).length, info = K.itemMeta(it, ex, false), fo = focusOn();
    const nx = it.run && !fo && K.leftAfter(cs, i).length > 1 ? K.nextIdx(cs, i) : -1, nxe = nx >= 0 ? S.getEx(cs.items[nx].ex) : null;          // what comes after the exercise in hand: Pick the next exercise (1.49)
    const b = (act, icon, t, o) => N.row(act, icon, t, (o && o.sub) || '', { data: ` data-i="${i}" data-id="${esc(ex.id)}"${(o && o.data) || ''}${o && o.off ? ' disabled' : ''}`, end: '' });
    A.openSheet(`<h2>${esc(ex.name)}</h2>${/^(Last|Heaviest|Best|One-rep)/.test(info) ? `<p class="n-m s9-info">${esc(info)}</p>` : ''}<div class="n-rowsbox nmenu s9-menu">${window.Typed175 && window.Typed175.on() ? b('tySets', 'edit', window.Cardio178 && window.Cardio178.is(ex) ? 'Type it in words' : 'Type your sets', { sub: window.Cardio178 && window.Cardio178.is(ex) ? `Like ${window.Typed175.egOf(ex)}` : '60 x 8, 8, 6 is three sets' }) : ''}${b('s9Setup', 'note', note || ph ? 'Setup note and photos' : 'Add a setup note', { sub: note ? esc(note.length > 70 ? note.slice(0, 68) + '…' : note) : ph ? plural(ph, 'photo') : 'Seat height, pin, grip' })}${b('sxInfo', 'info', 'How to do it, history and records')}
      ${window.Cards181 && window.Cards181.on('w') ? '' : b('s9Focus', fo ? 'list' : 'target', fo ? 'Show the whole list' : 'Focus', { sub: fo ? '' : 'One exercise at a time' })}${nxe ? b('pickNext', 'chevR', 'Change what comes next', { sub: 'Up next: ' + esc(nxe.name) }) : ''}${!it.fin && !it.skipped ? b('sxDoneM', 'check', 'Finish this exercise') : ''}
      ${b('sxSwap', 'swap', 'Swap for another exercise')}<button type="button" class="n-row nred" data-act="sxRemove"${A.tok} data-i="${i}"><span class="n-rowic">${ic('trash', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">Remove from this workout</span></span></button></div>
      ${cs.items.length > 1 ? `<div class="n-btns sx-mv mt12"><button type="button" class="btn grow" data-act="sxMove" data-i="${i}" data-dir="-1"${i === 0 ? ' disabled' : ''}>${ic('up', 20, 2.2)}<span>Move up</span></button><button type="button" class="btn grow" data-act="sxMove" data-i="${i}" data-dir="1"${i === cs.items.length - 1 ? ' disabled' : ''}>${ic('dn', 20, 2.2)}<span>Move down</span></button></div>` : ''}<button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  ACT.s9Setup = el => ACT.sxSetup(el);
  ACT.s9Focus = el => { const i = el.dataset.i, was = focusOn(); A.closeSheet(); ACT.focusToggle(); if (!was) ACT.fxTo({ dataset: { i } }); };
  window.Slim169 = { on: true, wide, editHtml };
})();
