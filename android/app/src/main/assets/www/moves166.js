/* GymDay 1.66 · an exercise's animation, drawn by the phone (moves166.js; the figure and the drawing are live3d.js, the list is
   movesix166.js, the movements are 3d/moves/, the pictures media/m/). One finger turns the view all the way round, from the floor to
   straight above; two fingers zoom; a double tap or the round button goes back to the first view. The page asks media.js for a picture
   and a player as before: for an exercise in the list it gets these. Until the 3D view is ready, and on a phone that can't draw it or
   is too slow for it, the exercise's picture stands there. window.__new166 = false: the clips from before. */
/* Words that did not fit the exercise (or were missing): what to do, step by step, as the animation shows it. */
(function () {
  const FIX = {
    'cable-lateral-raise': { steps: ['Set a pulley at the bottom and stand side-on to it. Take the handle in the far hand, so the cable runs across the front of your legs.', 'Stand tall with the other hand on your hip and keep a small bend in your elbow.', 'Lift the arm out to the side, elbow first, until your hand is at shoulder height. Breathe out.', 'Hold for a moment and lower slowly. Do all your reps, then change sides.'] },
    'single-arm-pushdown': { tip: 'One handle; fixes left/right imbalance. Keep your upper arm still at your side.', steps: ['Set the pulley high and stand facing it. Hold one handle with your palm down.', 'Keep your upper arm against your side with the elbow bent, and rest the other hand on your hip.', 'Push the handle down until your arm is straight. Only the forearm moves. Breathe out.', 'Squeeze for a second, let it come up slowly, and do the other arm after the set.'] },
    'cable-fly-mid': { steps: ['Set both pulleys at shoulder height and take a handle in each hand. Step forward, one foot in front of the other.', 'Start with your arms out to the sides and a small bend in your elbows.', 'Bring both hands together straight in front of your chest, as if you were hugging a big tree. Breathe out.', 'Squeeze your chest for a second, then open your arms slowly until you feel a stretch.'] },
    'preacher-curl': { steps: ['Set the seat so your upper arms lie flat on the pad, with your armpits at its top edge.', 'Hold the handles with your palms up and your arms almost straight.', 'Curl the handles up toward your shoulders. Your upper arms stay on the pad. Breathe out.', 'Squeeze, then lower slowly until your arms are almost straight again.'] },
    'goblet-squat': { steps: ['Stand with your feet a little wider than your shoulders. Hold one end of a dumbbell against your chest with both hands.', 'Sit down between your knees with your chest up, your back straight and your heels on the floor.', 'Go down until your elbows are just inside your knees, and pause.', 'Push the floor away and stand up. Breathe out on the way up.'] },
    'seated-cable-row-wide': { steps: ['Sit with your feet on the plates and your knees a little bent. Take a wide bar with your palms down.', 'Sit tall with your arms straight and your shoulders forward.', 'Pull the bar to your lower chest with your elbows high and out to the sides. Squeeze your shoulder blades together. Breathe out.', 'Let your arms straighten slowly. Keep your back flat.'] },
    'bayesian-curl': { steps: ['Set a pulley at the bottom and stand with your back to it. Hold the handle in one hand, with that arm behind your body.', 'Take a small step forward so the cable is tight. Keep your elbow behind you.', 'Curl the handle up toward your shoulder. Only the forearm moves. Breathe out.', 'Squeeze, lower slowly until your arm is straight, and do the other arm after the set.'] },
    'spider-curl': { steps: ['Set a bench to about 45 degrees and lie on it chest down, with your feet on the floor behind you.', 'Let your arms hang straight down with a dumbbell in each hand, palms forward.', 'Curl both dumbbells up without moving your upper arms. Breathe out.', 'Squeeze at the top, then lower slowly until your arms are straight.'] },
    'single-leg-rdl': { steps: ['Stand on one leg with a soft knee. Hold a dumbbell in the opposite hand.', 'Push your hips back and lean forward with a flat back, while the free leg goes straight out behind you.', 'Go down until your back is about level with the floor. Keep your hips square.', 'Push your hips forward to stand up. Do all your reps, then change legs.'] },
    'standing-leg-curl': { steps: ['Stand at the machine with the front of your thighs against the pad and the roller just above one heel.', 'Hold the handles and keep your hips still.', 'Bend that knee and bring your heel up toward your seat. Breathe out.', 'Squeeze, lower slowly, and do the other leg after the set.'] },
    'v-sit': { tip: 'Straight arms press the floor down; lean back and lift the legs into a V.' }
  };
  for (const e of window.EXERCISES || []) { const f = FIX[e.id]; if (f) Object.assign(e, f); }
})();
(function () {
  'use strict';
  const G = window.GDMedia, IX = window.MOVES166; if (!G || !IX || window.__new166 === false) return;
  const L = () => window.Live3D, has = id => !!IX.at[id], packs = new Map(), old = { list: G.list, video: G.video, hold: G.hold, player: G.player, once: G.once, has: G.has };
  const picture = id => 'media/m/' + id + '.webp';
  const load = id => { const p = IX.packs[IX.at[id][0]]; if (!packs.has(p)) { const q = fetch('3d/moves/' + p + '.json').then(r => { if (!r.ok && r.status) throw new Error('the movement could not be read (' + r.status + ')'); return r.json(); }); packs.set(p, q); q.catch(() => packs.delete(p)); while (packs.size > 4) packs.delete(packs.keys().next().value); } return packs.get(p).then(P => P[id]); };
  const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), meta = () => (window.Store && window.Store.meta) || {};
  const svg = (d, n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC_HOME = svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>', 22), IC_TURN = svg('<path d="M20 12a8 8 0 0 1-13.7 5.7"/><path d="M4 12a8 8 0 0 1 13.7-5.7"/><path d="M18 3v4h-4"/><path d="M6 21v-4h4"/>', 16);
  let off = '', slow = 0;          // why the 3D view was given up on this visit ('' = it was not)
  let last = '';
  function player(id) {
    const el = document.createElement('div'); el.className = 'gd-vid mv-view'; let view = null, host = null, chip = null, home = null, post = null, state = 'idle', user = reduce(), dead = false, hl = null, seq = 0, label0 = null, t0 = 0;
    for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) el.addEventListener(k, e => e.stopPropagation(), { passive: true });          // turning it is not a swipe of the page
    const drop = () => { seq++; clearTimeout(t0); if (view) { try { view.destroy(); } catch (e) { } view = null; } for (const x of [host, chip, home]) if (x) x.remove(); host = chip = home = null; };
    const still = () => { if (!post) { post = document.createElement('img'); post.className = 'mv-pic'; post.alt = ''; post.src = picture(id); el.appendChild(post); } };
    const say = live => { const box = el.parentNode; if (!box || !box.getAttribute) return; if (label0 === null) label0 = box.getAttribute('aria-label') || ''; const name = label0.split(':')[0]; if (name) box.setAttribute('aria-label', name + (live ? ': the movement in 3D, on repeat. Drag to turn it, pinch to zoom, double tap to go back to the first view.' : ': a picture of the movement.')); };
    const phase = t => { for (const c of document.querySelectorAll('.mv-tempo i[data-a]')) { const a = +c.dataset.a, b = +c.dataset.b; c.style.transform = `scaleX(${t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a)})`; } };
    function giveUp(why, all = true) { if (dead) return; last = why; if (all) off = why; drop(); still(); state = 'picture'; say(false); try { if (window.Diag168) window.Diag168.note('The 3D view gave way to a picture: ' + String(why).replace(/\b\d+\b/g, 'N')); } catch (e) { /* 1.68: noted for Check this phone, once for each reason (the count goes up) */ } if (me.onbad) me.onbad(); }
    async function start() {
      drop(); const my = seq; state = 'loading'; still();
      try {
        if (!L() || !L().supported()) throw new Error('this phone can\'t draw 3D');
        const [data] = await Promise.all([load(id), L().preload(), new Promise(r => { t0 = setTimeout(r, 240); })]); if (dead || my !== seq) return;          // after the page has come in
        const h = host = document.createElement('div'); h.className = 'mv-host'; el.insertBefore(h, post); const ex = window.Store && window.Store.getEx ? window.Store.getEx(id) : null;
        const v = await L().mount(h, { data: Object.assign({}, data, { primary: (ex && ex.primary) || [], secondary: (ex && ex.secondary) || [] }), primary: hl ? hl[0] : undefined, secondary: hl ? hl[1] : undefined, glow: true, adapt: window.__mvAdapt !== false, from: IX.at[id][1], stage: [[0, K178('#1A2F55')], [0.55, K178('#0E1A30')], [1, K178('#0A111F')]],
          onTurn: () => { const M = meta(); if (!M.turned) { M.turned = 1; try { window.Store.saveMeta(); } catch (e) { } } const c = chip; if (c) { c.classList.add('gone'); setTimeout(() => { c.remove(); if (chip === c) chip = null; }, 450); } },
          onHome: at => { if (home) home.hidden = at; }, onPhase: phase, onSlow: ms => giveUp('too slow: ' + ms + ' ms a picture', ++slow > 1), onLost: () => giveUp('the 3D view was lost', false) });          // slow twice: this phone gets the pictures from then on
        if (dead || my !== seq) { try { v.destroy(); } catch (e) { } h.remove(); return; }
        view = v; state = 'live'; if (hl) v.setHighlight(hl[0], hl[1]); if (user) v.pause(); say(true); const p0 = post; post = null; if (p0) { p0.classList.add('gone'); setTimeout(() => p0.remove(), 300); }
        if (!meta().turned) { chip = document.createElement('div'); chip.className = 'mv-chip'; chip.innerHTML = IC_TURN + '<span>Drag to turn</span>'; el.appendChild(chip); }
        home = document.createElement('button'); home.type = 'button'; home.className = 'mv-home'; home.setAttribute('aria-label', 'Back to the first view'); home.innerHTML = IC_HOME; home.hidden = true; home.onclick = e => { e.preventDefault(); e.stopPropagation(); if (view) view.resetView(true); }; el.appendChild(home); if (me.onready) me.onready();
      } catch (e) { if (!dead && my === seq) giveUp(String((e && e.message) || e)); }
    }
    const me = {
      el, video: true, id, once: false, get paused() { return user; }, get over() { return false; }, get bad() { return state === 'picture'; }, get state() { return state; }, get view() { return view; }, get why() { return off || last; },
      attach(box, before) { box.insertBefore(el, before || null); label0 = null; if (off) { still(); state = 'picture'; say(false); setTimeout(() => { if (!dead && me.onbad) me.onbad(); }, 0); } else if (state === 'idle') start(); if (view) say(true); },
      play() { user = false; if (view) view.play(); }, pause() { user = true; if (view) view.pause(); }, sync() { }, setHighlight(p, s) { hl = [p, s]; if (view) view.setHighlight(p, s); },
      destroy() { if (dead) return; dead = true; drop(); el.remove(); }
    };
    el.__mv = me; return me;
  }
  G.list = id => (has(id) ? picture(id) : old.list(id)); G.video = id => (has(id) ? '3d/moves/' + id : old.video(id)); G.hold = id => (has(id) ? '' : old.hold(id));
  G.player = id => (has(id) ? player(id) : old.player(id)); G.once = id => (has(id) ? false : old.once(id)); G.has = id => has(id) || old.has(id);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // the parts of a rep with their seconds, filling as the figure moves, and when to breathe
  function tempo(id) { const e = IX.at[id], t = e && e[2]; if (!t || (!t.length && e[3] == null)) return ''; const sec = d => (d < 1 ? String(d.toFixed(1)) : String(+d.toFixed(1))); return `<div class="card mv-tempo" role="group" aria-label="The pace${t.length ? ': ' + esc(t.map(q => IX.words[q[0]] + (q[3] ? ' ' + sec(q[3]) + ' seconds' : ' for the time you set')).join(', ')) : ''}">${t.length ? `<div class="mv-t">${t.map(q => `<div style="flex-grow:${Math.max(0.55, q[3]).toFixed(2)}"><b>${esc(IX.words[q[0]])}</b><span class="mv-b"><i data-a="${q[1]}" data-b="${q[2]}"></i></span><small>${q[3] ? sec(q[3]) + ' s' : 'for the time you set'}</small></div>`).join('')}</div>` : ''}${e[3] != null ? `<p>${esc(IX.breath[e[3]])}</p>` : ''}</div>`; }
  window.Moves166 = { has, picture, tempo, load, why: () => off || last, ids: () => Object.keys(IX.at) };
})();
