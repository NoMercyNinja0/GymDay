/* GymDay 1.62 (15): pick several in History and in a day's exercises (the day's food has its own, in food.js).
   Getting in is a "Select" button in the list's header, never a press and hold (that is drag and quick actions). While ticking
   (body.sel-mode): every row shows a check box, a tap ticks it, the header shows All and None, the bottom bar is replaced by an
   action bar (Done, "N selected", the actions), the phone's Back or the page's ‹ leaves ticking first, and leaving the page ends it.
   History: Export (the spreadsheet of the ticked workouts) and Delete. A day's exercises: Move, Copy (to another day or a new one)
   and Remove. Every delete or move gives ONE Undo for the whole lot ("3 workouts deleted · Undo").
   The pages draw their own rows with Pick.rowAttrs(list, key) / Pick.header(list, ...) / Pick.bar(list). */
(function () {
  'use strict';
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const { $, esc, ACT } = A;
  const ST = { hist: null, day: null };          // each: { ids: Set of keys (a workout's id, an exercise's id), dayId, mode, keys }
  const any = () => !!(ST.hist || ST.day);
  const NOUN = { hist: ['workout', 'workouts'], day: ['exercise', 'exercises'] };
  const plural = (n, l) => `${n} ${NOUN[l][n === 1 ? 0 : 1]}`;
  const undoToast = (m, fn) => (window.Motion && window.Motion.undoToast ? window.Motion.undoToast(m, fn) : window.toast(m));
  const sheetOpen = () => { const s = document.getElementById('sheet'); return !!s && !s.classList.contains('hidden'); };

  function on(list, id) {
    const st = ST[list]; if (!st) return false;
    const t = A.top();
    if (list === 'hist') return t.name === 'history';
    return t.name === 'day' && (!id || (t.params && t.params.id === id) || st.dayId === id);
  }
  // for the templates: the extra bits of a row while ticking (null when not)
  function rowAttrs(list, key) {
    if (!on(list)) return null;
    const tk = ST[list].ids.has(String(key));
    return { cls: ' kc-selrow' + (tk ? ' on' : ''), attrs: ` data-act="pkTog" data-l="${list}" data-k="${esc(String(key))}" role="checkbox" aria-checked="${tk}" aria-selected="${tk}"`, tick: `<span class="kc-tick" aria-hidden="true">${tk ? '✓' : ''}</span>` };
  }
  // the header row: "Select" (when there is something to pick), or "Tap … to tick them" with All and None while ticking
  function header(list, id, count) {
    if (on(list, id)) return `<div class="kc-selh row"><span class="grow small" style="font-weight:600">Tap ${NOUN[list][1]} to tick them</span><button class="btn sm ghost" data-act="pkAll" data-l="${list}">All</button><button class="btn sm ghost" data-act="pkNone" data-l="${list}">None</button></div>`;
    if (count < 2) return '';
    return `<div class="kc-selh row"><span class="grow"></span><button class="btn sm ghost" data-act="pkStart" data-l="${list}" data-id="${esc(id || '')}" aria-label="Select ${NOUN[list][1]} to ${list === 'hist' ? 'export or delete' : 'move, copy or remove'} together">Select</button></div>`;
  }
  const ACTIONS = {
    hist: [['pkHistExport', 'Export', ''], ['pkHistDel', 'Delete', ' danger']],
    day: [['pkDayMove', 'Move', ''], ['pkDayCopy', 'Copy', ''], ['pkDayRemove', 'Remove', ' danger']],
  };
  function bar(list, id) {
    if (!on(list, id)) return '';
    const n = ST[list].ids.size;
    return `<div class="kc-selbar" data-l="${list}" role="toolbar" aria-label="${n} selected"><button class="btn sm primary" data-act="pkDone" data-l="${list}">Done</button><b class="grow" aria-live="polite">${n} selected</b>${ACTIONS[list].map(a => `<button class="btn sm${a[2]}" data-act="${a[0]}" data-need="1"${A.tok || ''} ${n ? '' : 'disabled'}>${a[1]}</button>`).join('')}</div>`;          // 1.62: the deletes are guarded actions (app.js GUARD)
  }

  // ---- what is ticked AND on the screen now (a search can hide ticked workouts: they are left alone)
  const rowSel = list => (list === 'hist' ? '#histList .hist-item.kc-selrow' : '#dayList .day-row.kc-selrow');
  const rows = list => Array.from(document.querySelectorAll(rowSel(list)));
  function picked(list) { const st = ST[list]; return st ? rows(list).map(r => r.dataset.k).filter(k => st.ids.has(k)) : []; }
  function sync(list) {
    const st = ST[list]; if (!st) return;
    const n = picked(list).length, b = document.querySelector(`.kc-selbar[data-l="${list}"]`); if (!b) return;
    b.setAttribute('aria-label', n + ' selected');
    const t = b.querySelector('b'); if (t) t.textContent = n + ' selected';
    b.querySelectorAll('[data-need]').forEach(x => { x.disabled = !n; });
  }
  function paint(row, tk) {
    row.classList.toggle('on', tk); row.setAttribute('aria-checked', String(tk)); row.setAttribute('aria-selected', String(tk));
    const t = row.querySelector('.kc-tick'); if (t) t.textContent = tk ? '✓' : '';
  }
  const end = list => { ST[list] = null; };

  ACT.pkStart = el => { const l = el.dataset.l; if (!NOUN[l]) return; ST[l] = { ids: new Set(), dayId: el.dataset.id || '' }; A.rerender(); };
  ACT.pkTog = el => {
    const l = el.dataset.l, st = ST[l], k = el.dataset.k; if (!st || !k) return;
    const tk = !st.ids.has(k); if (tk) st.ids.add(k); else st.ids.delete(k);
    paint(el, tk); sync(l);
  };
  ACT.pkAll = el => { const l = el.dataset.l, st = ST[l]; if (!st) return; rows(l).forEach(r => { st.ids.add(r.dataset.k); paint(r, true); }); sync(l); };
  ACT.pkNone = el => { const l = el.dataset.l, st = ST[l]; if (!st) return; rows(l).forEach(r => { st.ids.delete(r.dataset.k); paint(r, false); }); sync(l); };
  ACT.pkDone = el => { end(el.dataset.l); A.rerender(); };

  // ---- History: Export and Delete
  ACT.pkHistExport = () => {
    const ids = picked('hist'); if (!ids.length) return;
    if (ACT.sheetExportOnly) ACT.sheetExportOnly(ids); else ACT.sheetExport();
  };
  ACT.pkHistDel = () => {
    const ids = new Set(picked('hist')); if (!ids.size) return;
    const D = S.data, gone = D.sessions.filter(s => ids.has(s.id)); if (!gone.length) return;
    D.sessions = D.sessions.filter(s => !ids.has(s.id)); end('hist'); S.save(true); A.rerender();
    undoToast(`${plural(gone.length, 'hist')} deleted`, () => {
      const D2 = S.data, have = new Set(D2.sessions.map(s => s.id));
      gone.forEach(s => { if (!have.has(s.id)) D2.sessions.push(s); }); D2.sessions.sort((a, b) => a.start - b.start); S.save(true); A.rerender();
    });
  };

  // ---- a day's exercises: Remove, and Move or Copy to another day (or a new one)
  const exName = k => { const x = S.getEx(k); return x ? x.name : 'Exercise'; };
  ACT.pkDayRemove = () => {
    const st = ST.day, d = st && S.getDay(st.dayId), keys = picked('day'); if (!d || !keys.length) return;
    const idx = keys.map(k => d.items.findIndex(it => it.ex === k)).filter(i => i >= 0).sort((a, b) => a - b);
    const out = idx.map(i => [i, d.items[i]]); d.items = d.items.filter((_, i) => !idx.includes(i));
    end('day'); S.save(true); A.rerender();
    undoToast(`${plural(out.length, 'day')} removed`, () => {
      const d2 = S.getDay(d.id); if (!d2) return;
      out.forEach(([i, it]) => { if (!d2.items.some(x => x.ex === it.ex)) d2.items.splice(Math.min(i, d2.items.length), 0, it); });
      S.save(true); if (A.top().name === 'day') A.rerender();
    });
  };
  function chooseDay(mode) {
    const st = ST.day, keys = picked('day'); if (!st || !keys.length) return;
    st.mode = mode; st.keys = keys;
    const days = (S.data.days || []).filter(d => d.id !== st.dayId);
    A.openSheet(`<h2>${mode === 'move' ? 'Move' : 'Copy'} ${keys.length === 1 ? esc(exName(keys[0])) : plural(keys.length, 'day')}</h2><p class="small muted">Choose the day they go to.</p>
      ${days.length ? `<div class="card" style="background:var(--bg3)">${days.map(d => `<div class="list-item tap" data-act="pkDayTo" data-to="${esc(d.id)}"><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${esc(d.name)}</div><div class="xs muted">${d.items.length} exercise${d.items.length === 1 ? '' : 's'}</div></div><div class="accent">›</div></div>`).join('')}</div>` : '<p class="small muted">You have no other day yet. Make one below.</p>'}
      <div class="mt12">${A.fl({ id: 'pkNewName', label: 'Or a new day', ph: 'e.g. Push day', attrs: 'maxlength="40" enterkeyhint="done" autocomplete="off"' })}</div>
      <div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn primary grow" data-act="pkDayNew">Make it</button></div>`);
  }
  ACT.pkDayMove = () => chooseDay('move');
  ACT.pkDayCopy = () => chooseDay('copy');
  function doDay(toId, name) {
    const st = ST.day, src = st && S.getDay(st.dayId); if (!src) return;
    const mode = st.mode, keys = st.keys || [];
    let dst = toId ? S.getDay(toId) : null, made = null;
    if (toId && !dst) return;
    if (!dst) dst = made = S.addDay((name || '').trim().slice(0, 80) || 'New day', []);
    const idx = keys.map(k => src.items.findIndex(it => it.ex === k)).filter(i => i >= 0).sort((a, b) => a - b);
    const items = idx.map(i => src.items[i]), added = [];
    items.forEach(it => { if (!dst.items.some(x => x.ex === it.ex)) { const c = JSON.parse(JSON.stringify(it)); dst.items.push(c); added.push(c); } });
    const skipped = items.length - added.length, out = mode === 'move' ? idx.map(i => [i, src.items[i]]) : [];
    if (mode === 'move') src.items = src.items.filter((_, i) => !idx.includes(i));
    end('day'); A.closeSheet(); S.save(true); A.rerender();
    undoToast(`${mode === 'move' ? 'Moved' : 'Copied'} ${plural(items.length, 'day')} to ${dst.name}${skipped ? ` · ${skipped} already there` : ''}`, () => {
      const d2 = S.getDay(dst.id); if (d2) d2.items = d2.items.filter(x => !added.includes(x));
      if (made && d2 && !d2.items.length) S.deleteDay(d2.id);
      const s2 = S.getDay(src.id); if (s2) out.forEach(([i, it]) => { if (!s2.items.some(x => x.ex === it.ex)) s2.items.splice(Math.min(i, s2.items.length), 0, it); });
      S.save(true); if (['day', 'days'].includes(A.top().name)) A.rerender();
    });
  }
  ACT.pkDayTo = el => doDay(el.dataset.to, '');
  ACT.pkDayNew = () => { const i = $('#pkNewName'); doDay('', i ? i.value : ''); };

  // ---- leaving: Back (the phone's or the page's ‹) leaves ticking first; leaving the page or the day ends it
  const hook0 = A.backHook;
  A.backHook = () => { if (any() && !sheetOpen()) { ST.hist = null; ST.day = null; A.rerender(); return true; } return hook0 ? hook0() : false; };
  const after0 = A.afterRender;
  A.afterRender = name => {
    if (after0) after0(name);
    const t = A.top();
    if (ST.hist && (name !== 'history' || t.name !== 'history')) ST.hist = null;
    if (ST.day && (name !== 'day' || t.name !== 'day' || (t.params && t.params.id !== ST.day.dayId))) ST.day = null;
    document.body.classList.toggle('sel-mode', any() || !!(window.Food && window.Food.picking && window.Food.picking()));
    if (ST.hist) sync('hist'); if (ST.day) sync('day');
  };

  // History's List / Calendar switch: the calendar has nothing to tick
  { const hm0 = ACT.histMode; if (hm0) ACT.histMode = el => { ST.hist = null; return hm0(el); }; }

  window.Pick = { any, on, rowAttrs, header, bar, sync, picked };
})();
