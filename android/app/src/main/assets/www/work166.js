/* GymDay 1.66 · a workout in the new look (work166.js; the shared pieces are in nav166.js, the styles in work166.css).
   The list of exercises comes first, as before. The open exercise shows its sets inside its card: the ones done as
   rows (a tap on one changes it), the one in hand large, with − and + for the weight and the reps and one big Done, the ones to come as
   rows. Focus (when it is chosen) shows one exercise at a time with the same sets. Everything underneath is unchanged: the timers, the
   number pad, voice, holding a set to move it, swiping a set, labels, "How hard was it?", the target, what comes next.
   There is no rest countdown. window.__new166 = false: the page from before. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store;
  if (!N || !N.on() || !A || !A.sxKit) return;
  const { ACT, esc } = A, D = S.data, K = A.sxKit, TOKA = A.tok, { ic } = N, $ = s => document.querySelector(s);
  const has = v => v != null && String(v) !== '';
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const F = () => window.Focus, focusOn = () => !!(F() && F().on && F().on());

  // ---------------- which set is in hand: the one opened by a tap, else the first that isn't ticked ----------------
  let man = null;          // { it, s } the set opened by hand
  function curIdx(it) {
    if (man && man.it === it) { const k = it.sets.indexOf(man.s); if (k >= 0) return k; man = null; }
    return it.fin ? -1 : it.sets.findIndex(s => !s.done);
  }
  const manIdx = it => (man && man.it === it ? it.sets.indexOf(man.s) : -1);          // 1.69: only the set opened by a tap (a saved workout has none in hand by itself)
  const KIND = { w: 'Warm-up', d: 'Drop set', f: 'To failure', m: 'Max attempt' }, EFF = { 3: 'easy', 2: '2 more in you', 1: '1 more in you', 0: 'all out' };
  const titleOf = (s, r, sets) => (s.kind ? KIND[s.kind] || 'Set ' + (r + 1) : `Set ${window.SetX ? window.SetX.mark(s, r, sets) : r + 1}`);
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const valOf = (s, ex) => cap(K.setWords(Object.assign({}, s, { kind: '' }), ex));

  function doneRow(s, i, r, it, ex) {
    const t = titleOf(s, r, it.sets), v = valOf(s, ex), more = (s.ms ? ` · ${K.fmtShort(s.ms)}` : '') + (s.eff != null && s.kind !== 'w' && EFF[s.eff] ? ` · ${EFF[s.eff]}` : '');
    return `<div class="set-row nset done${s.kind ? ' k-' + s.kind : ''}"><button type="button" class="ok" data-act="setDone" data-si="${i}" data-ri="${r}" aria-label="${t} is ticked. Tap to untick it">${A.tick162}</button>
      <button type="button" class="n" data-act="setOpen" data-si="${i}" data-ri="${r}" aria-label="${t}: ${esc(v)}, done. Change it, or hold it to move it"><span class="ns-b"><span class="ns-l">${t} · done${more}</span><span class="ns-v">${esc(v)}</span></span><span class="ns-e" aria-hidden="true">Edit</span></button></div>`;
  }
  function laterRow(s, i, r, it, ex) {
    const t = titleOf(s, r, it.sets), v = valOf(s, ex);
    return `<div class="set-row nset later${s.kind ? ' k-' + s.kind : ''}"><button type="button" class="ok" data-act="setDone" data-si="${i}" data-ri="${r}" aria-label="Tick ${t.toLowerCase()}"></button>
      <button type="button" class="n" data-act="setOpen" data-si="${i}" data-ri="${r}" aria-label="${t}: ${esc(v)}. Change it, or hold it to move it"><span class="ns-b"><span class="ns-l">${t}</span><span class="ns-v">${esc(v)}</span></span></button></div>`;
  }
  // the set in hand
  function panel(s, i, r, it, ex, o) {
    const cols = K.trackCols(ex.track, ex), two = K.twoCols(ex.track), time = ex.track === 'time', bw = ex.track === 'bw', t = titleOf(s, r, it.sets), n = it.sets.filter(x => !x.kind).length;
    const pvL = K.prevSets(ex), pv = K.prevText(pvL && pvL[r], ex), each = / each$/.test(cols[0]), u = A.unit();
    const names = time ? ['Minutes', 'km or level'] : [bw ? (ex.assist ? 'Help' : 'Added') : 'Weight', 'Reps'], sub = time ? ['', ''] : [each ? 'each hand' : bw && !ex.assist ? 'weight' : '', ''];
    const line = (f, k, act, unit) => `<div class="ns-st"><span class="ns-k">${names[k]}${sub[k] ? `<small>${sub[k]}</small>` : ''}</span><button type="button" class="stb" data-act="${act}" data-si="${i}" data-ri="${r}" data-d="-1" aria-label="Less: ${names[k].toLowerCase()}">${ic('minus', 24, 2.2)}</button>
      <label class="ns-box"><input class="input num" type="number" inputmode="decimal" step="any" placeholder="0" value="${has(s[f]) ? esc(s[f]) : ''}" data-si="${i}" data-ri="${r}" data-f="${f}" aria-label="${names[k]}${unit ? ' in ' + unit : ''}, ${t.toLowerCase()}">${unit ? `<span class="ns-u" aria-hidden="true">${bw ? (ex.assist ? '−' : '+') : ''}${unit}</span>` : ''}</label><button type="button" class="stb" data-act="${act}" data-si="${i}" data-ri="${r}" data-d="1" aria-label="More: ${names[k].toLowerCase()}">${ic('plus', 24, 2.2)}</button></div>`;
    const mic = !s.done && window.Voice && window.Voice.micButton ? window.Voice.micButton() : '';
    const go = s.done ? `<button type="button" class="btn ns-save" data-act="setClose" data-si="${i}">${ic('check', 22, 2.4)}<span>Save</span></button><button type="button" class="btn ns-un" data-act="setDone" data-si="${i}" data-ri="${r}">Untick</button>`
      : o.start ? `<button type="button" class="btn primary ns-done" data-act="sxStart" data-i="${i}">${ic('play', 22, 1.6)}<span>${it.ms ? 'Carry on' : 'Start this exercise'}</span></button>${mic}`
        : `<button type="button" class="btn primary ok ns-done${o.quiet ? ' quiet' : ''}" data-act="setDone" data-si="${i}" data-ri="${r}" aria-label="Done: tick ${t.toLowerCase()}">${ic('check', 22, 2.6)}<span>Done</span></button>${mic}`;
    return `<div class="set-row nset cur${s.done ? ' editing' : ''}${s.kind ? ' k-' + s.kind : ''}"><button type="button" class="n ns-t" data-act="setKind" data-si="${i}" data-ri="${r}" aria-label="${t}: label, move or remove it"><span>${t}${s.kind ? '' : ' of ' + n}${s.done ? ' · done' : ''}</span>${ic('chevD', 18, 2.2)}</button>
      ${pv && !s.done ? `<button type="button" class="pv" data-act="setPrev" data-si="${i}" data-ri="${r}" aria-label="Last time ${esc(pv)}. Tap to use it">Last time ${esc(pv)}</button>` : '<span class="pv0"></span>'}
      ${line('w', 0, 'wStep', time ? '' : u)}${two ? line('r', 1, 'rStep', '') : ''}<div class="ns-go">${go}</div></div>`;
  }

  // ---------------- an exercise ----------------
  function metaOf(it, ex, o) {
    const n = it.sets.filter(s => s.done).length, t = K.exMs(it);
    if (it.skipped) return 'Skipped';
    if (o.fin) return `<span class="ns-good">${ic('check', 16, 2.6)}Done</span>${t ? ` · ${K.fmtShort(t)}` : ''} · ${plural(n, 'set')}`;
    const full = K.itemMeta(it, ex, false), parts = full.split(' · '), last = parts[0];
    // a closed exercise says what was done last time; the open one also says how that stands against the best
    const line = o.open || !/^Last:/.test(last) ? full : last;
    return (o.running ? `<span class="nrun"><i class="dot"></i><span class="sx-timer" data-i="${o.i}">${K.fmtTimer(t)}</span></span>` : t && !o.open ? `Paused at ${K.fmtShort(t)} · ` : '') + (o.running ? `<span class="nrun-m">${esc(line)}</span>` : esc(line));
  }
  function exHtml(it, i, ex) {
    const a = D.active, running = !!it.run, fin = !!it.fin, t = K.exMs(it), open = !it.skipped && K.isOpen(it, false), at = !!(F() && F().at(it)), doneN = it.sets.filter(s => s.done).length;
    const grip = a.items.length > 1 && !focusOn(), idle = !a.items.some(x => x.run), lit = idle && !a.pauseAt && !focusOn() && K.nextIdx(a, -1) === i;
    const right = it.skipped ? '' : open ? `<button type="button" class="n-ib nx-more" data-act="sxMenu" data-i="${i}" aria-label="More for ${esc(ex.name)}">${ic('more', 24)}</button>`
      : fin ? `<button type="button" class="n-ib nx-see" data-act="toggleSx" data-i="${i}" aria-label="Show the sets of ${esc(ex.name)}">${ic('chevD', 22)}</button>`
        : `<button type="button" class="n-go${lit ? ' on' : ''}" data-act="sxStart" data-i="${i}" aria-label="${t ? 'Carry on with' : 'Start'} ${esc(ex.name)}">${ic('play', 24, 1.6)}</button>`;
    const xd = D.ex[ex.id] || {}, note = !!((xd.notes || '').trim() || (xd.photos || []).length);
    let h = `<div class="sx nx${fin ? ' done' : ''}${running ? ' running' : ''}${open ? ' open' : ''}${it.skipped ? ' skipped' : ''}${at ? ' fx' : ''}" data-i="${i}"><div class="head">${grip ? `<span class="sx-grip" aria-hidden="true" title="Drag to move">${ic('grip', 22)}</span>` : ''}<div class="th" data-act="openExFromSession" data-id="${esc(ex.id)}" aria-label="How to do ${esc(ex.name)}">${A.thumb(ex)}<span class="no">${fin ? '' : i + 1}</span></div>
      <div class="grow" data-act="toggleSx" data-i="${i}"><div class="name">${esc(ex.name)}</div><div class="meta">${metaOf(it, ex, { fin, running, open, i })}</div>${!fin && !it.skipped && window.Sore && window.Sore.exLine ? window.Sore.exLine(ex) : ''}${!fin && !it.skipped && (open || note) ? K.setupLine(ex) : ''}</div>${right}</div>`;
    if (open) {
      if (fin) h += `<div class="nx-line"><span class="grow">${doneN === it.sets.length ? 'Every set is done.' : `${doneN} of ${plural(it.sets.length, 'set')} done.`}</span><button type="button" class="n-link" data-act="goBackTo" data-i="${i}">Go back to it</button></div>`;
      else if (!running && !at && !a.pauseAt) h += `<div class="nx-line"><span class="grow">${t ? 'Paused at ' + K.fmtShort(t) : 'Not started'}</span><button type="button" class="btn sm primary" data-act="sxStart" data-i="${i}">${t ? 'Carry on' : 'Start'}</button></div>`;
      if (!fin && it.tgt) h += `<div class="tgt ntgt" data-act="tgtUse" data-i="${i}">${ic('target', 20, 2)}<div class="grow"><b>Try ${K.fmtW(it.tgt.w)} ${A.unit()} × ${K.fmtW(it.tgt.r)}</b> <span class="muted">${esc(K.tgtWords(it.tgt).replace(/^· /, ''))}</span></div><span class="use">Use</span></div>`;
      if (window.Plus) h += window.Plus.itemLines(it, i, ex, fin);
      if (window.Max179) h += window.Max179.card(it, i, ex, fin);          // 1.79: its one-rep max: asked once, and when to try a new one
      const ci = curIdx(it), start = at && !running && !fin && !a.pauseAt && !doneN, o = { start, quiet: !running && !at || !!a.pauseAt };
      h += '<div class="sets ns">';
      it.sets.forEach((s, r) => {
        h += r === ci ? panel(s, i, r, it, ex, o) : s.done ? doneRow(s, i, r, it, ex) : laterRow(s, i, r, it, ex);
        if (window.SetX) h += window.SetX.under(it, s, i, r, false);
        if (window.NextSet) h += window.NextSet.under(it, s, i, r, false);
        if (window.Max179) h += window.Max179.under(it, s, i, r);
      });
      const fa = K.fillFrom(it, i), two = K.twoCols(ex.track), ft = fa ? `${has(fa.w) ? K.fmtW(+fa.w) + (ex.track === 'time' ? ' min' : ' ' + A.unit()) : ''}${two && has(fa.r) ? ' × ' + K.fmtW(+fa.r) : ''}`.trim() : '';
      h += `</div><div class="actions nact"><button type="button" class="btn sm" data-act="addSet" data-i="${i}">${ic('plus', 20, 2.2)}<span>Add set</span></button>${window.Typed175 ? window.Typed175.btn(i) : ''}${fa ? `<button type="button" class="btn sm" data-act="setsAll" data-i="${i}" data-ri="${fa.ri}">${ic('copy', 20, 2)}<span>Copy ${esc(ft)} to the rest</span></button>` : ''}</div>`;
      if (!focusOn() && running) h += `${upNext(a, i)}<div class="nx-end"><button type="button" class="n-link" data-act="sxDone" data-i="${i}">Finish this exercise</button></div>`;
    } else if (it.skipped) h += `<div class="actions nact"><button type="button" class="btn sm" data-act="unskipEx" data-i="${i}">Bring it back</button><span class="grow"></span><button type="button" class="btn sm ghost red" data-act="sxRemoveYes"${TOKA} data-i="${i}">Remove</button></div>`;
    return h + '</div>';
  }
  function upNext(a, i) {
    const j = K.nextIdx(a, i), nx = j >= 0 ? a.items[j] : null, ex = nx && S.getEx(nx.ex); if (!ex) return '';
    return `<div class="upnx nup"><span class="grow"><span class="upnx-l">Up next</span><span class="upnx-n">${esc(ex.name)}</span></span>${K.leftAfter(a, i).length > 1 ? `<button type="button" class="n-link" data-act="pickNext" data-i="${i}" aria-label="Change the next exercise">Change</button>` : ''}</div>`;
  }

  // ---------------- the page ----------------
  const segs = (a, cur) => `<span class="n-segs" aria-hidden="true">${a.items.map((it, k) => `<i class="${it.fin ? 'd' : it.run ? 'r' : ''}${it.skipped ? ' s' : ''}${k === cur ? ' c' : ''}"></i>`).join('')}</span>`;
  function html(a) {
    const n = a.items.length, finN = a.items.filter(x => x.fin).length, left = a.items.some(x => !x.fin && !x.skipped && S.getEx(x.ex)), fo = focusOn(), fi = fo ? F().current() : -1, inHand = a.items.some(x => x.run);
    let h = `<div class="session-top nst"><div class="session-bar"><button type="button" class="back" data-act="back" aria-label="Back. The workout keeps running">‹</button><div class="grow"><div class="sb-name clamp2">${window.Fun178 ? window.Fun178.dot(a.dayId, 'sp') : ''}${esc(a.dayName)}</div><div class="timer${a.pauseAt ? ' paused' : ''}"><span class="lbl">${a.pauseAt ? 'Paused' : 'Gym time'}</span><span id="elapsed">${K.fmtTimer(S.liveMs(a))}</span></div></div>
      ${!inHand && !fo && window.Voice && window.Voice.micButton ? window.Voice.micButton() : ''}<button type="button" class="n-ib pausebtn" data-act="pauseToggle" aria-label="${a.pauseAt ? 'Resume workout' : 'Pause workout'}">${ic(a.pauseAt ? 'play' : 'pause', 22, 2.4)}</button><button type="button" class="btn nfinish" data-act="finish">Finish</button></div>`;
    h += fo && fi >= 0 ? `<div class="session-strip nstrip"><button type="button" class="n-ib" data-act="fxGo" data-d="-1" aria-label="Previous exercise"${fi <= 0 ? ' disabled' : ''}>${ic('chevL', 22)}</button><button type="button" class="grow nst-mid" data-act="fxList" aria-label="Exercise ${fi + 1} of ${n}. Tap to go to another one"><span class="nst-t">Exercise ${fi + 1} of ${n}</span>${segs(a, fi)}</button><button type="button" class="n-ib" data-act="fxGo" data-d="1" aria-label="Next exercise"${fi >= n - 1 ? ' disabled' : ''}>${ic('chevR', 22)}</button><button type="button" class="n-ib" data-act="focusToggle" aria-label="Show the whole list" aria-pressed="true">${ic('list', 24)}</button></div>`
      : `<div class="session-strip nstrip"><div class="grow"><div class="nst-t">${finN} of ${plural(n, 'exercise')} done${a.keep === false ? ' · numbers not saved for next time' : ''}</div>${segs(a, -1)}</div>${finN ? `<button type="button" class="n-link" data-act="goBack">Go back</button>` : ''}${n ? `<button type="button" class="btn sm nfocus" data-act="focusToggle" aria-pressed="false" aria-label="Focus: one exercise at a time">${ic('target', 20, 2)}<span>Focus</span></button>` : ''}</div>`;
    h += '</div>';
    if (a.pauseAt) h += `<div class="card npause"><div class="grow"><div class="n-rown">Workout paused</div><div class="n-rows">Gym time is not counting. Ticking a set also carries on.</div></div><button type="button" class="btn primary" data-act="pauseToggle">${ic('play', 20, 1.6)}<span>Resume</span></button></div>`;
    if (!n) h += '<div class="empty"><p>No exercises in this workout yet.</p></div>';
    if (window.ExOrder && !fo) h += window.ExOrder.tip(a);
    a.items.forEach((it, i) => { h += K.exOf(it, i); });
    if (fo && fi >= 0) h += foot(a, fi);
    else if (n && !left && !a.pauseAt) h += `<button type="button" class="btn primary block n-main nfin" data-act="finish">${ic('check', 22, 2.6)}<span>Finish workout</span></button>`;
    h += `<button type="button" class="btn block nadd" data-act="sxAdd">${ic('plus', 20, 2.2)}<span>Add exercise</span></button>${window.Typed175 ? window.Typed175.foot() : ''}${window.Stretch ? window.Stretch.sessionButton() : ''}<div class="n-end"><button type="button" class="n-link ndisc" data-act="discard">Discard workout</button></div>`;
    return h;
  }
  // under the exercise in Focus: what comes next, and the ways on
  function foot(a, i) {
    const it = a.items[i], nx = K.nextIdx(a, i), nex = nx >= 0 ? S.getEx(a.items[nx].ex) : null, over = it.skipped || !S.getEx(it.ex) || it.fin;
    let h = '';
    if (over) h = (nex ? `<button type="button" class="btn primary block n-main" data-act="fxTo" data-i="${nx}"><span>Next: ${esc(nex.name)}</span>${ic('chevR', 22, 2.2)}</button>` : `<button type="button" class="btn primary block n-main" data-act="finish">${ic('check', 22, 2.6)}<span>Finish workout</span></button>`)
      + (nex && K.leftAfter(a, i).length > 1 ? `<div class="n-end"><button type="button" class="n-link" data-act="pickNext" data-i="${i}">Pick another exercise</button></div>` : '');
    else h = `${upNext(a, i) ? `<div class="card nfx">${upNext(a, i)}</div>` : ''}<div class="n-end"><button type="button" class="n-link" data-act="fxDone" data-i="${i}">${it.run ? 'Finish this exercise' : 'Done without timing it'}</button></div>`;
    return `<div class="fx-foot nfoot" id="fxFoot">${h}<p class="n-m nhint">Swipe left or right to change exercise</p></div>`;
  }
  // called by focus.js: the page is drawn, or one exercise of it was drawn again (a set ticked, a weight changed)
  function chrome() {
    const a = D.active, v = $('#view'); if (!a || !v || A.top().name !== 'session') return;
    const fo = focusOn(), fi = fo ? F().current() : -1; v.classList.toggle('focus-mode', fo);
    if (!fo) return;
    const f = $('#fxFoot'), h = foot(a, fi); if (f && f.dataset.h !== h) { f.outerHTML = h; const g = $('#fxFoot'); if (g) g.dataset.h = h; }
    const sg = v.querySelector('.nst .n-segs'); if (sg) sg.outerHTML = segs(a, fi);
  }

  // in Focus: any exercise in one tap (the bars at the top open it)
  ACT.fxList = () => {
    const a = D.active; if (!a) return; const cur = F().current();
    A.openSheet(`<h2>Go to an exercise</h2><div class="n-rowsbox nmenu">${a.items.map((it, k) => { const ex = S.getEx(it.ex), d = it.sets.filter(s => s.done).length; return `<button type="button" class="n-row" data-act="fxToS" data-i="${k}"${k === cur ? ' aria-current="true"' : ''}><span class="nfl-th">${ex ? A.thumb(ex) : ''}</span><span class="n-rowt"><span class="n-rown">${k + 1}. ${esc(ex ? ex.name : 'Deleted exercise')}</span><span class="n-rows">${it.skipped ? 'Skipped' : it.fin ? 'Done' : it.run ? 'In hand' : d ? `${d} of ${plural(it.sets.length, 'set')} done` : plural(it.sets.length, 'set')}</span></span>${it.fin ? `<span class="ns-good">${ic('check', 20, 2.6)}</span>` : k === cur ? '<span class="n-tag">Here</span>' : ic('chevR', 20, 2, 'n-chev')}</button>`; }).join('')}</div><button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  ACT.fxToS = el => { A.closeSheet(); ACT.fxTo(el); };

  // ---------------- a set's own buttons ----------------
  const setAt = el => { const cs = A.curSession(), it = cs && cs.items[+el.dataset.si]; return { cs, it, s: it && it.sets[+el.dataset.ri] }; };
  ACT.setOpen = el => {          // a tap on a set: it becomes the one in hand
    const { it, s } = setAt(el); if (!s) return; if (window.SetX && window.SetX.hidePad) window.SetX.hidePad();
    man = { it, s }; A.refreshSx(+el.dataset.si); const p = $(`.sx[data-i="${+el.dataset.si}"] .nset.cur`); if (!p) return;
    const r = p.getBoundingClientRect(); if (r.bottom > window.innerHeight - 12 || r.top < 130) p.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  ACT.setClose = el => { man = null; if (window.SetX && window.SetX.hidePad) window.SetX.hidePad(); A.refreshSx(+el.dataset.si); };
  ACT.rStep = el => {
    const { it, s } = setAt(el); if (!s) return; const ex = S.getEx(it.ex), step = ex && ex.track === 'time' ? 0.5 : 1, v = Math.max(0, Math.round((A.num(s.r) + (+el.dataset.d) * step) * 100) / 100);
    s.r = v ? K.fmtW(v) : ''; S.save(); K.typed(+el.dataset.si, +el.dataset.ri); const inp = $(`input[data-si="${el.dataset.si}"][data-ri="${el.dataset.ri}"][data-f="r"]`); if (inp) inp.value = s.r;
  };
  const w0 = ACT.wStep; ACT.wStep = el => { w0(el); K.typed(+el.dataset.si, +el.dataset.ri); };          // "Copy … to the rest" offers the set just changed
  const d0 = ACT.setDone; ACT.setDone = function (el) { man = null; return d0.apply(this, arguments); };          // ticked or unticked: the next set comes up by itself
  // the sheet of a set: its label, moving it, and (new here, since "− Set" is gone) removing it
  const k0 = ACT.setKind; ACT.setKind = el => {
    const { it, s } = setAt(el); if (!s) return; if (A.inEdit() && !window.Slim169) return k0(el);
    const d = ` data-si="${el.dataset.si}" data-ri="${el.dataset.ri}"`, r = +el.dataset.ri, n = it.sets.length, now = s.kind || '';
    const pick = (k, name, sub) => N.row('setKindPick', '', name, sub, { data: `${d} data-k="${k}" role="radio" aria-checked="${now === k}"`, end: `<span class="n-pick${now === k ? ' on' : ''}">${now === k ? ic('check', 18, 3) : ''}</span>` });
    A.openSheet(`<h2>${titleOf(s, r, it.sets)}</h2><div class="n-rowsbox nmenu" role="radiogroup" aria-label="What kind of set it is">${pick('', 'Normal set', '')}${pick('w', 'Warm-up', 'Logged, but left out of records, targets and the sets counted for each muscle')}${pick('d', 'Drop set', 'Straight after another set, with less weight')}${pick('f', 'To failure', 'Not one more rep in you')}${window.Max179 && window.Max179.able(S.getEx(it.ex)) ? pick('m', 'Max attempt', 'One rep, as heavy as you can: a record, but not where next time starts') : ''}</div>
      ${n > 1 ? `<div class="n-btns sx-mv mt12"><button type="button" class="btn grow" data-act="setMove"${d} data-d="-1"${r === 0 ? ' disabled' : ''}>${ic('up', 20, 2.2)}<span>Move up</span></button><button type="button" class="btn grow" data-act="setMove"${d} data-d="1"${r === n - 1 ? ' disabled' : ''}>${ic('dn', 20, 2.2)}<span>Move down</span></button></div>
      <button type="button" class="btn danger block" data-act="setDelSheet"${TOKA}${d}>Remove this set</button><p class="n-m mt12">You can also hold a set and drag it up or down, or swipe it to copy or delete it.</p>` : ''}`);
  };
  ACT.setDelSheet = el => { A.closeSheet(); ACT.setDelAt({ dataset: { si: el.dataset.si, ri: el.dataset.ri } }); };
  // an exercise's menu, with line icons
  ACT.sxMenu = el => {
    const cs = A.curSession(), i = +el.dataset.i, it = cs && cs.items[i]; if (!it) return; const ex = S.getEx(it.ex), live = cs === D.active && !A.inEdit();
    const b = (act, icon, t, o) => N.row(act, icon, t, (o && o.sub) || '', { data: ` data-i="${i}"${(o && o.data) || ''}${o && o.off ? ' disabled' : ''}`, end: '' });
    A.openSheet(`<h2>${esc(ex ? ex.name : 'Exercise')}</h2><div class="n-rowsbox nmenu">${ex && window.Typed175 && window.Typed175.on() ? b('tySets', 'edit', window.Cardio178 && window.Cardio178.is(ex) ? 'Type it in words' : 'Type your sets', { sub: window.Cardio178 && window.Cardio178.is(ex) ? `Like ${window.Typed175.egOf(ex)}` : '60 x 8, 8, 6 is three sets' }) : ''}${ex ? b('sxInfo', 'info', 'Setup, photos and info', { data: ` data-id="${esc(ex.id)}"` }) : ''}${live && !it.fin && !it.skipped ? b('sxDoneM', 'check', 'Finish this exercise') : ''}
      ${b('sxSwap', 'swap', 'Swap for another exercise')}${b('sxMove', 'up', 'Move up', { data: ' data-dir="-1"', off: i === 0 })}${b('sxMove', 'dn', 'Move down', { data: ' data-dir="1"', off: i === cs.items.length - 1 })}
      <button type="button" class="n-row nred" data-act="sxRemove"${TOKA} data-i="${i}"><span class="n-rowic">${ic('trash', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">Remove from this workout</span></span></button></div><button class="btn block mt12" data-act="closeSheet">Close</button>`);
  };
  ACT.sxDoneM = el => { A.closeSheet(); ACT[focusOn() ? 'fxDone' : 'sxDone'](el); };

  window.Work166 = { html, exHtml, chrome, curIdx, foot, segs, titleOf, valOf, EFF, manIdx };          // (the last six are for work169.js, the slimmer page)
})();
