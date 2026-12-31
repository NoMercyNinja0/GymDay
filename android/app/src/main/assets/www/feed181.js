/* GymDay 1.81 · Exercises as a feed (feed181.js, feed181.css): a tap on an exercise in the Library opens it as high as the screen, moving; a swipe up shows the next one
   of the same list (a muscle's, the favourites, what was searched for), a swipe down the one before. At the right: a heart, Add to a day, How to do it (its page with the
   steps, history and records). At the bottom: Start now. settings.cards.x = 1 (cards181.js); without it the tap opens the page, as before. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, C = window.Cards181; if (!A || !S || !N || !C) return;
  const { ACT, VIEWS, esc } = A, D = S.data, { ic } = N, $ = q => document.querySelector(q), G = () => window.GDMedia;
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let ids = [], at = 0, title = '', pl = null, plOf = '', tm = 0, fast = 0, back = '';
  const NEAR = 2, box = () => $('#fd'), H = () => { const b = box(); return b ? b.clientHeight : 0; };
  const pic = ex => (window.Moves166 && window.Moves166.has(ex.id) ? window.Moves166.picture(ex.id) : ex.img && ex.img[0] ? String(ex.img[0]) : ''), cardio = ex => !!(window.Cardio178 && window.Cardio178.is(ex));
  const low = t => t.charAt(0).toUpperCase() + t.slice(1), lastOf = ex => { const l = S.lastFor ? S.lastFor(ex.id) : null, K = A.sxKit; return l && K && K.sumSets ? `Last time ${K.sumSets(l.sets, ex)}` : ''; };

  const act = (a, icon, t, id, on, l) => `<button type="button" class="fd-a${on ? ' on' : ''}" data-act="${a}" data-id="${esc(id)}" aria-label="${l || t}"${on == null ? '' : ` aria-pressed="${!!on}"`}><span class="fd-ai">${ic(icon, 25, 2)}</span><span>${t}</span></button>`;
  function inner(id) {
    const ex = S.getEx(id); if (!ex) return ''; const p = pic(ex), xd = D.ex[id] || {}, l = lastOf(ex), also = (ex.secondary || []).slice(0, 3).join(', '), inIt = D.active && D.active.items.some(it => it.ex === id && !it.skipped);
    return `<div class="fd-w"><button type="button" class="fd-fig hero3d gd-vidbox" data-act="fdPage" data-id="${esc(id)}" data-ex="${esc(id)}" aria-label="How to do ${esc(ex.name)}">${p ? `<img class="fd-pic" src="${esc(p)}" alt="" decoding="async">` : `<span class="fd-no">${esc(ex.name[0])}</span>`}</button>
      <div class="fd-as">${act('fdFav', 'heart', xd.fav ? 'Saved' : 'Save', id, !!xd.fav, 'Favourite')}${act('addToDay', 'plus', 'Add', id, null, 'Add to a day')}${act('fdPage', 'info', 'How to', id, null, 'How to do it')}</div></div>
      <div class="fd-b"><div class="fd-t"><h2>${esc(ex.name)}</h2><p>${esc(low(ex.primary.join(', ')))}${ex.equip ? ` · ${esc(ex.equip)}` : ''}</p>${l ? `<p class="fd-l">${esc(l)}</p>` : also ? `<p class="fd-l">Also ${esc(also)}</p>` : ''}</div>
      <button type="button" class="btn primary fd-go" data-act="exStartNow" data-id="${esc(id)}">${ic(D.active ? 'plus' : 'play', 24, D.active ? 2.4 : 1.6)}<span>${D.active ? (inIt ? 'Go to it in this workout' : 'Add to this workout') : cardio(ex) ? 'Track it now' : 'Start now'}</span></button></div>`;
  }
  VIEWS.feed = { noNav: true, html: () => `<div class="fd-x" id="fdX"><div class="fd-h"><button type="button" class="back" data-act="back" aria-label="Back to the list">‹</button><div class="grow"><b>${esc(title)}</b><span id="fdN">${at + 1} of ${ids.length}</span></div></div><div class="fd" id="fd" tabindex="-1" role="region" aria-label="${esc(title)}, one exercise on each screen">${ids.map((id, i) => `<section class="fd-p" data-k="${i}">${Math.abs(i - at) <= NEAR ? inner(id) : ''}</section>`).join('')}</div></div>` };

  const drop = () => { if (pl) { try { pl.destroy(); } catch (e) { /* gone already */ } } pl = null; plOf = ''; document.querySelectorAll('.fd-fig.mov').forEach(e => e.classList.remove('mov')); };
  function figure() {
    const p = box() && box().children[at], b = p && p.querySelector('.fd-fig'), id = ids[at], g = G(); if (!b || !g || !g.video(id)) { drop(); return; }
    if (pl && plOf === id && b.contains(pl.el)) return; drop(); pl = g.player(id); plOf = id; pl.attach(b, null); b.classList.add('mov');          // (the still picture goes: at the faded edges it shone through, a second pair of hands)
  }
  // the screens around the one in view are filled, the far ones emptied
  function fill() { const b = box(); if (!b) return; for (let i = 0; i < b.children.length; i++) { const p = b.children[i], near = Math.abs(i - at) <= NEAR; if (near && !p.firstChild) p.innerHTML = inner(ids[i]); else if (!near && p.firstChild) p.innerHTML = ''; } }
  function settled() { const b = box(); if (!b) return; const k = Math.max(0, Math.min(ids.length - 1, Math.round(b.scrollTop / Math.max(1, H())))); if (k !== at) { at = k; const n = $('#fdN'); if (n) n.textContent = `${at + 1} of ${ids.length}`; fill(); } back = ids[at] || ''; figure(); }
  document.addEventListener('scroll', e => {
    if (!e.target || e.target.id !== 'fd') return; const w = pl && pl.view; if (w && !pl.paused) w.pause();          // (the phone has that time for the sliding)
    clearTimeout(tm); tm = setTimeout(() => { if (pl && pl.view && !pl.paused) pl.view.play(); settled(); }, 110); const n = performance.now(); if (n - fast > 90) { fast = n; const k = Math.round(e.target.scrollTop / Math.max(1, H())); if (Math.abs(k - at) >= 1) { at = Math.max(0, Math.min(ids.length - 1, k)); fill(); const c = $('#fdN'); if (c) c.textContent = `${at + 1} of ${ids.length}`; } }
  }, true);
  function mount(name) {
    const on = name === 'feed' && !!$('#fdX'); document.body.classList.toggle('fd-on', on);
    if (!on) { drop(); if (name === 'library' && back) { const id = back; back = ''; const c = [...document.querySelectorAll('#libResults .ex-card')].find(e => e.dataset.id === id); if (c) requestAnimationFrame(() => { const q = c.getBoundingClientRect(); if (q.top < 80 || q.bottom > innerHeight - 120) c.scrollIntoView({ block: 'center' }); }); } else if (name !== 'exercise') back = ''; return; }          // back in the list: at the exercise that was on the screen last
    back = ids[at] || '';
    const b = box(); b.classList.add('jump'); b.scrollTop = at * H(); requestAnimationFrame(() => b.classList.remove('jump')); figure();
  }
  const after0 = A.afterRender; A.afterRender = function () { const r = after0 ? after0.apply(this, arguments) : undefined; try { mount(A.top().name); } catch (e) { document.body.classList.remove('fd-on'); if (window.Diag168) window.Diag168.note('Exercises as cards: ' + e.message); } return r; };
  window.addEventListener('resize', () => { if (A.top().name === 'feed') mount('feed'); });

  // what the list is called: the muscle, the favourites, the words that were searched for
  function nameOf() { const L = A.libState ? A.libState() : {}, q = String(L.q || '').trim(); if (q) return `“${q}”`; const m = L.mus && (L.view || 'mus') === 'mus' && window.MuscleMenu ? window.MuscleMenu.listFor(L.mus) : null; if (m && (m.name || m.n)) return m.name || m.n; return L.group === 'Fav' ? 'Favourites' : L.group && !['All', 'Mine'].includes(L.group) ? L.group : 'Exercises'; }
  const open0 = ACT.openEx; ACT.openEx = function (el) {
    const r = el && el.closest ? el.closest('#libResults') : null; if (!r || !C.on('x') || A.top().name !== 'library') return open0.apply(this, arguments);
    const L = [...new Set([...r.querySelectorAll('.ex-card[data-act="openEx"][data-id]')].map(e => e.dataset.id))].filter(id => S.getEx(id)), i = L.indexOf(el.dataset.id); if (i < 0 || L.length < 2) return open0.apply(this, arguments);
    ids = L; at = i; title = nameOf(); A.go('feed'); return undefined;
  };
  ACT.fdPage = el => { A.go('exercise', { id: el.dataset.id }); };
  ACT.fdFav = el => { const xd = S.exData(el.dataset.id), b = el.closest('.fd-a'); if (xd.fav) delete xd.fav; else xd.fav = true; S.save(); if (b) { b.classList.toggle('on', !!xd.fav); b.setAttribute('aria-pressed', String(!!xd.fav)); b.lastElementChild.textContent = xd.fav ? 'Saved' : 'Save'; if (xd.fav && !calm() && b.animate) b.firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); } };
  window.Feed181 = { at: () => at, ids: () => ids, to: k => { const b = box(); if (b) { b.scrollTop = k * H(); settled(); } } };
})();
