/* GymDay 1.69 · the pages around a workout, slimmer (near169.js; its styles are in near169.css). On a phone 354 px wide these pages needed four lines for an exercise.
   - picking today's exercises: a name and last time, two lines; the words that tick them all are plain;
   - a day's page: the same rows; hold an exercise to move it, as in a workout (the dotted handles are gone, app.js dayDragMount);
   - adding an exercise: muscle, equipment and favourites on one line, and the same rows in place of large picture cards (the Library keeps its
     cards and gets the one line too);
   - Add food: the box to type in is one line until it is used, so the foods had before start near the top.
   Only how the pages are drawn changes. window.__slim169 = false (or __near169 = false), before the page loads: the pages of 1.66 to 1.68. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store, W = window.New166;
  if (!N || !N.on() || !A || !A.sxKit || !W || window.__slim169 === false || window.__near169 === false) return;
  document.documentElement.classList.add('r169');
  const { VIEWS, ACT, esc } = A, D = S.data, K = A.sxKit, { ic } = N, { plural, link } = W;
  const word = (act, icon, t, o) => `<button type="button" class="n-link r9-w${o && o.on ? ' on' : ''}" data-act="${act}"${(o && o.data) || ''}${o && o.label ? ` aria-label="${esc(o.label)}"` : ''}>${icon ? ic(icon, 18, 2.2) : ''}<span>${t}</span></button>`;
  const day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

  // ---------------- picking today's exercises ----------------
  function choose(d, rows, ch, n, prev) {
    const busy = !!(window.Plus && window.Plus.busyNow && window.Plus.busyNow()), when = prev ? A.fmtDate(prev.start) : '', all = rows.length;
    const sub = !n ? 'Tick what you’re doing today' : `${n} of ${all} ticked${ch.pre === 'last' && when ? `, as on ${when}` : ''}`;
    let h = `<div class="top r9-top"><button class="back" data-act="back">‹</button><div class="grow"><h1>${window.Fun178 ? window.Fun178.dot(d, 'sp') : ''}${esc(d.name)}</h1><div class="sub">${esc(sub)}</div></div></div>
      <div class="r9-words" role="group" aria-label="Tick several at once">${word('chooseAll', '', 'Tick all')}${word('chooseNone', '', 'Clear')}${prev ? word('chooseLast', '', 'Last time', { label: 'Tick what you did last time' }) : ''}${window.Plus && window.Plus.chooseChip ? `<button type="button" class="n-link r9-w${busy ? ' on' : ''}" data-act="busyToggle" aria-pressed="${busy}">${ic('bolt', 18, 2)}<span>Busy week</span></button>` : ''}</div>${window.Plus ? window.Plus.chooseNote(d, ch) : ''}
      <div class="card r9-list">`;
    for (const r of rows) {
      const on = ch.ids.has(r.ex.id), l = S.lastFor(r.ex.id), other = l && !(prev && day0(l.session.start) === day0(prev.start));          // the date only when it is not the day named at the top
      const line = l ? `Last: ${K.setWords ? lastOf(r.ex, l) : ''}${other ? ` · ${A.fmtDate(l.session.start)}` : ''}` : `Not done yet · ${r.ex.primary.join(', ')}`;
      h += `<div class="list-item pick-row r9-row${on ? ' on' : ''}" data-act="chooseToggle" data-id="${esc(r.ex.id)}" role="checkbox" tabindex="0" aria-checked="${on}">${A.thumb(r.ex)}<div class="grow"><div class="nm">${esc(r.ex.name)}</div><div class="n-m">${r.extra ? '<span class="r9-x">Today only</span> · ' : ''}${esc(line)}</div>${window.Sore && window.Sore.exLine ? window.Sore.exLine(r.ex) : ''}</div><div class="ck" aria-hidden="true">${on ? '✓' : ''}</div></div>`;
    }
    return h + `</div><div class="r9-end">${word('chooseAdd', 'plus', 'Add an exercise')}</div>
      <div class="bottom-bar r9-bar"><button class="btn primary block" data-act="chooseStart" ${n ? '' : 'disabled'}>${n ? `${ic('play', 20, 1.6)}<span>Start workout · ${plural(n, 'exercise')}</span>` : 'Tick at least one exercise'}</button></div>`;
  }
  // "30×11, 32.5×9, 32.5×7": the same words as everywhere else (K.itemMeta starts with them)
  const lastOf = ex => { const m = /^Last: ([^·]*?)(?: · |$)/.exec(K.itemMeta({ ex: ex.id, sets: [] }, ex, false)); return m ? m[1].trim() : ''; };

  // ---------------- a day's page ----------------
  const day0Html = VIEWS.day.html;
  VIEWS.day.html = function (prm) {
    const id = prm.id, d = S.getDay(id), P = window.Pick; if (!d || !d.items.length) return day0Html.call(this, prm);
    const mins = W.aboutMin(d), picking = !!(P && P.on && P.on('day', id)), did = ` data-id="${esc(id)}"`;
    let h = `<div class="top pg-top r9-top"><button class="back" data-act="back">‹</button><div class="grow"><h1>${window.Fun178 ? window.Fun178.dot(d, 'sp') : ''}${esc(d.name)}</h1><div class="sub">${plural(d.items.length, 'exercise')}${mins ? ` · about ${mins}\u00a0min` : ''}</div></div><span class="top-tools"><button type="button" class="n-ib" data-act="pgDayMenu"${did} aria-label="More for this day">${ic('more', 24)}</button></span></div>`;
    if (!picking) h += `<button type="button" class="btn primary n-main pg-go r9-go" data-act="${window.Trainer171 && window.Trainer171.hired() && d.prog === 'me' ? 'trStart' : 'startDay'}"${did}>${ic('play', 20, 1.6)}<span>Start workout</span></button>
      <div class="r9-words r9-two">${word('pickFor', 'plus', 'Add exercises', { data: did })}${d.items.length > 1 && P ? word('pkStart', '', 'Select', { data: ` data-l="day"${did}`, label: 'Select exercises to move, copy or remove together' }) : ''}</div>`;
    else h += P.header('day', id, d.items.length);
    h += '<div class="card pg-list r9-list" id="dayList">'; let n = 0;
    d.items.forEach((it, i) => {
      const ex = S.getEx(it.ex); if (!ex) return;
      const pk = P && P.rowAttrs('day', ex.id), op = pk ? '' : ` data-act="openEx" data-id="${esc(ex.id)}"`; n++;
      h += `<div class="day-row r9-row${pk ? pk.cls : ''}"${pk ? pk.attrs : ''} data-i="${i}">${pk ? pk.tick : ''}<div class="th"${op}>${A.thumb(ex)}<span class="no" aria-hidden="true">${n}</span></div>
        <div class="grow"${op}><div class="nm">${esc(ex.name)}</div><div class="n-m">${esc(K.planLine(it, ex))}</div></div>
        <button type="button" class="n-ib pg-dots" data-act="pgExMenu"${did} data-i="${i}" aria-label="More for ${esc(ex.name)}">${ic('more', 24)}</button></div>`;
    });
    h += '</div>';
    if (!picking) h += `${d.items.length > 1 ? '<p class="n-m pg-note r9-note">Press and hold an exercise to move it.</p>' : ''}<div class="n-links pg-end">${ACT.daysShare ? link('daysShare', 'Share this day', { data: ` data-d="${esc(id)}"` }) : ''}${link('deleteDay', 'Delete this day', { data: `${A.tok || ''}${did}` })}</div>`;
    return h + (P ? P.bar('day', id) : '');
  };
  // what left the page is in the two menus: how often the day was done, and an exercise's heaviest
  const dm0 = ACT.pgDayMenu; ACT.pgDayMenu = function (el) { const r = dm0.apply(this, arguments), id = el.dataset.id, d = S.getDay(id), st = d && S.dayStats(id), p = document.querySelector('#sheet .pg-ms'); if (p && st) p.textContent = `${plural(d.items.length, 'exercise')} · ${st.count ? `done ${plural(st.count, 'time')}` : 'not done yet'}`; return r; };
  const em0 = ACT.pgExMenu; ACT.pgExMenu = function (el) { const r = em0.apply(this, arguments), d = S.getDay(el.dataset.id), it = d && d.items[+el.dataset.i], ex = it && S.getEx(it.ex), b = ex && K.bestWord(ex, D.ex[ex.id] || {}), p = document.querySelector('#sheet .pg-ms'); if (p && b) p.textContent = `${ex.primary.join(', ')} · ${b}`; return r; };

  // ---------------- the list of exercises: one line of filters, and rows while picking ----------------
  const NAME = { Mine: 'Popular', Cal: 'Calisthenics', Plyo: 'Plyometrics', Fav: 'Favourites', Hidden: 'Hidden' };
  const drop = (act, t, on, label) => `<button type="button" class="chip r9-f${on ? ' on' : ''}" data-act="${act}" aria-haspopup="dialog" aria-label="${esc(label)}"><span>${esc(t)}</span>${ic('chevD', 16, 2.4)}</button>`;
  let last = { lib: { group: 'All', equip: 'All' }, hidden: false };
  const gl = e => (window.Gear179 ? window.Gear179.label(e) : e);          // 1.79 (25): one piece too, not only one of the eight kinds
  function libLine(o) {
    last = o; const g = o.lib.group, e = o.lib.equip, fav = g === 'Fav', name = g === 'All' || fav ? '' : NAME[g] || g;
    if (o.view === 'mus') return o.picking ? `<div class="r9-words r9-back">${word('libView', 'chevL', 'All exercises', { data: ' data-v="all"' })}</div>` : o.seg();
    return (o.picking ? '' : o.seg()) + `<div class="chips r9-fl" role="group" aria-label="Show only">${drop('r9Group', name || 'Muscle', !!name, name ? `Muscle: ${name}. Change it` : 'Choose a muscle')}${drop('r9Equip', e === 'All' ? 'Equipment' : gl(e), e !== 'All', e === 'All' ? 'Choose the equipment' : `Equipment: ${gl(e)}. Change it`)}${o.picking ? `<button type="button" class="chip r9-f${fav ? ' on' : ''}" data-act="libView" data-v="${fav ? 'all' : 'fav'}" aria-pressed="${fav}">${ic('heart', 17, 2.2)}<span>Favourites</span></button>` : `<button type="button" class="chip r9-f${g === 'Mine' ? ' on' : ''}" data-act="libGroup" data-g="${g === 'Mine' ? 'All' : 'Mine'}" aria-pressed="${g === 'Mine'}">${ic('star', 17, 2.2)}<span>Popular</span></button>`}</div>`;
  }
  const opts = (act, list, cur, lbl) => `<div class="r9-opts" role="group">${list.map(x => `<button type="button" class="chip${x === cur ? ' on' : ''}" data-act="r9Pick" data-to="${act}" data-g="${esc(x)}" aria-pressed="${x === cur}">${esc((lbl && lbl[x]) || x)}</button>`).join('')}</div>`;
  ACT.r9Group = () => { const g = last.lib.group; A.openSheet(`<h2>Which muscle?</h2>${opts('libGroup', ['All'].concat(S.GROUPS), g, { All: 'All muscles' })}<h3 class="r9-oh">Or only these</h3>${opts('libGroup', ['Mine', 'Cal', 'Plyo'].concat(last.hidden ? ['Hidden'] : []), g, NAME)}${window.MuscleMenu ? `<div class="n-rowsbox mt12">${N.row('r9Pick', 'body', 'Choose on the muscle pictures', 'Every muscle, and each part of it', { data: ' data-to="libView" data-v="mus"' })}</div>` : ''}<button class="btn block mt12" data-act="closeSheet">Close</button>`); };
  ACT.r9Equip = () => window.Gear179 ? window.Gear179.sheet(last.lib.equip) : A.openSheet(`<h2>Which equipment?</h2>${opts('libEquip', ['All'].concat(S.EQUIP), last.lib.equip, { All: 'Any equipment', Smith: 'Smith machine', Cardio: 'Cardio machine' })}<button class="btn block mt16" data-act="closeSheet">Close</button>`);
  ACT.r9Pick = el => { const to = el.dataset.to; A.closeSheet(); if (ACT[to]) ACT[to](el); window.scrollTo(0, 0); };
  function exRow(e, xd, picked, have, name) {
    const best = xd.max ? (A.isHold && A.isHold(e) ? `longest ${A.holdText(xd.max)}` : `${e.track === 'time' ? 'longest' : 'heaviest'} ${K.fmtW(xd.max)} ${e.track === 'time' ? 'min' : A.unit()}`) : '';
    return `<div class="list-item pick-row r9-row r9-er${picked ? ' on picked' : ''}${have ? ' have' : ''}" data-act="${have ? 'pickHave' : 'pickToggle'}" data-id="${esc(e.id)}"${have ? '' : ` role="checkbox" tabindex="0" aria-checked="${!!picked}"`}>${A.thumb(e)}<div class="grow"><div class="nm">${name}${xd.fav ? ` <span class="r9-fav" role="img" aria-label="favourite">${ic('heart', 14, 2.4)}</span>` : ''}</div><div class="n-m">${esc((best ? [...new Set(e.primary.map(m => m.replace(/ \([^)]*\)$/, '')))] : e.primary).join(', '))}${best ? ` · <span class="r9-nw">${esc(best)}</span>` : ''}</div></div>${have ? '<span class="r9-had">Added</span>' : `<div class="ck" aria-hidden="true">${picked ? '✓' : ''}</div>`}</div>`;
  }
  // swapping one exercise for another: its button is at the bottom too (it was only at the top, out of sight as soon as the list was scrolled)
  const swapBar = ex => `<div class="bottom-bar pickbar"><button type="button" class="btn primary block" data-act="pickDone"${ex ? '' : ' disabled'}><span class="r9-sw">${ex ? `Swap for ${esc(ex.name)}` : 'Tick the exercise you want'}</span></button></div>`;
  // a tick in that list: only the rows that changed are touched
  function ticked(ids) {
    const l = document.querySelectorAll('#libResults .r9-er[data-act="pickToggle"]'); if (!l.length) return false;
    l.forEach(r => { const on = ids.has(r.dataset.id); if (r.classList.contains('picked') === on) return; r.classList.toggle('picked', on); r.classList.toggle('on', on); if (r.hasAttribute('aria-checked')) r.setAttribute('aria-checked', String(on)); const c = r.querySelector('.ck'); if (c) c.textContent = on ? '✓' : ''; });
    return true;
  }

  // ---------------- Add food: the box to type in is one line until it is used ----------------
  // At rest: the meal, the box, Photo / Barcode / More as words, and then the foods had before. Tapped, or with words in it, the box opens: what to
  // write, where the words go, and Find these foods. It closes again a moment after it is left empty, never under a finger that is tapping a food.
  function food(sheet) {
    const box = sheet.querySelector('.kc-ta2'), i = box && box.querySelector('#kcTypeIn'); if (!i) return; const ph = i.placeholder; let t = 0;
    const set = on => { clearTimeout(t); if (box.classList.contains('r9-typing') === on && box.classList.contains('r9-food')) return; box.classList.add('r9-food'); box.classList.toggle('r9-typing', on); i.rows = on ? 2 : 1; i.placeholder = on ? ph : document.documentElement.dataset.fs === 'big' || window.innerWidth < 345 ? 'What did you eat?' : 'Type or say what you ate'; };
    set(!!i.value.trim());
    i.addEventListener('focus', () => set(true)); i.addEventListener('input', () => { if (i.value.trim()) set(true); });
    i.addEventListener('blur', () => { clearTimeout(t); t = setTimeout(() => { if (document.activeElement !== i && !i.value.trim()) set(false); }, 400); });
    const lbl = { kcPhoto: 'Photo', kcScan: 'Barcode' }; box.querySelectorAll('.kc-ways2 .kc-way').forEach(b => { if (!lbl[b.dataset.act] && !b.querySelector('.r9-mw')) b.insertAdjacentHTML('beforeend', `<span class="r9-mw">${b.dataset.act === 'kcWaysLess' ? 'Less' : 'More'}</span>`); });
  }

  window.Near169 = { on: true, choose, libLine, exRow, swapBar, ticked, food };
})();
