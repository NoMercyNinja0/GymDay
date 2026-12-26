/* GymDay – the body figure. 1.35: an anatomy drawing, front and back, male or female, with 43 muscle parts: the heads of
   the biceps and triceps, the four quads, inner and outer hamstrings, upper, mid and lower traps, the rhomboids, the calves'
   two heads and the soleus, the shins, the neck … Each part has fibre lines and a soft shading; the shapes are drawn once by
   tools/body_build.py into bodydata.js (window.BODYDATA). Only the left half is drawn; the right half is its mirror image.

   BodyFig.svg(level, back, opt)   level(areaId) -> 0 (not used) … 3 (most)
                                   opt.tip(areaId) -> words shown when the area is tapped (default: its name)
                                   opt.act         -> data-act put on every area (makes them buttons)
                                   opt.sel         -> area id drawn as picked
                                   opt.cls(areaId) -> extra classes for an area (the soreness sheet marks what a workout hit)
                                   opt.sex         -> 'm' or 'f' (default: Settings → Body figure, else About me)
   BodyFig.areasOf(name)           the areas a muscle name from the library lights up
   BodyFig.levels(ex)              { areaId: 3 | 2 | 1 } for an exercise: its own parts (exparts.js), else from its muscle names
   BodyFig.AREAS / .PARTS / .name(id) / .group(id) / .GROUPS / .inGroup(g) / .sex() */
(function () {
  const DATA = window.BODYDATA;
  // ---- names and body parts: [id, name, body part] in the order lists show them ----
  const META = [
    ['upperChest', 'Upper chest', 'Chest'], ['midChest', 'Mid chest', 'Chest'], ['lowerChest', 'Lower chest', 'Chest'], ['serratus', 'Serratus', 'Chest'],
    ['frontDelt', 'Front delts', 'Shoulders'], ['sideDelt', 'Side delts', 'Shoulders'], ['rearDelt', 'Rear delts', 'Shoulders'], ['rotatorCuff', 'Rotator cuff', 'Shoulders'],
    ['bicepsLong', 'Biceps (long head)', 'Biceps'], ['bicepsShort', 'Biceps (short head)', 'Biceps'], ['brachialis', 'Brachialis', 'Biceps'],
    ['tricepsLong', 'Triceps (long head)', 'Triceps'], ['tricepsLat', 'Triceps (lateral head)', 'Triceps'], ['tricepsMed', 'Triceps (medial head)', 'Triceps'],
    ['brachiorad', 'Forearm (brachioradialis)', 'Forearms'], ['foreFlex', 'Forearm flexors', 'Forearms'], ['foreExt', 'Forearm extensors', 'Forearms'],
    ['upperTraps', 'Upper traps', 'Back'], ['midTraps', 'Mid traps', 'Back'], ['lowerTraps', 'Lower traps', 'Back'], ['rhomboids', 'Rhomboids', 'Back'],
    ['teres', 'Teres major', 'Back'], ['latsUpper', 'Lats', 'Back'], ['latsLower', 'Lower lats', 'Back'], ['lowerBack', 'Lower back (erector spinae)', 'Back'], ['neck', 'Neck', 'Back'],
    ['absUpper', 'Upper abs', 'Core'], ['absLower', 'Lower abs', 'Core'], ['obliques', 'Obliques', 'Core'], ['hipFlexors', 'Hip flexors', 'Core'],
    ['rectusFem', 'Quads (rectus femoris)', 'Quads'], ['vastusLat', 'Quads (outer, vastus lateralis)', 'Quads'], ['vastusMed', 'Quads (inner, vastus medialis)', 'Quads'], ['adductors', 'Adductors (inner thigh)', 'Quads'],
    ['hamsOuter', 'Hamstrings (outer, biceps femoris)', 'Hamstrings'], ['hamsInner', 'Hamstrings (inner)', 'Hamstrings'],
    ['gluteMain', 'Glutes (gluteus maximus)', 'Glutes'], ['gluteSide', 'Side glutes (gluteus medius)', 'Glutes'], ['abductors', 'Outer hip (abductors)', 'Glutes'],
    ['gastroMed', 'Calves (inner gastrocnemius)', 'Calves'], ['gastroLat', 'Calves (outer gastrocnemius)', 'Calves'], ['soleus', 'Calves (soleus)', 'Calves'], ['tibialis', 'Shins (tibialis)', 'Calves'],
  ];
  const inView = (v, id) => DATA.m[v].parts.some(p => p[0] === id);
  const AREAS = META.map(([id, name, group]) => ({ id, name, group, view: (inView('f', id) ? 'f' : '') + (inView('b', id) ? 'b' : '') }));
  const BY = {}; AREAS.forEach(a => { BY[a.id] = a; });
  const GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves'];
  const inGroup = g => AREAS.filter(a => a.group === g).map(a => a.id);
  const PARTS = AREAS.map(a => a.id);

  // ---- which areas a muscle name from the library (or someone's own exercise) lights up ----
  const delts = ['frontDelt', 'sideDelt', 'rearDelt'], chest = ['upperChest', 'midChest', 'lowerChest'], quads = ['rectusFem', 'vastusLat', 'vastusMed'];
  const hams = ['hamsOuter', 'hamsInner'], calves = ['gastroMed', 'gastroLat', 'soleus'], tri = ['tricepsLong', 'tricepsLat', 'tricepsMed'], abs = ['absUpper', 'absLower'];
  const NAMES = {
    'front delts': ['frontDelt'], 'side delts': ['sideDelt'], 'rear delts': ['rearDelt'], 'shoulders': delts, 'delts': delts, 'rotator cuff': ['rotatorCuff'],
    'upper chest': ['upperChest'], 'mid chest': ['midChest'], 'lower chest': ['lowerChest'], 'chest': chest, 'pecs': chest, 'serratus': ['serratus'],
    'biceps': ['bicepsLong', 'bicepsShort'], 'biceps (long head)': ['bicepsLong'], 'biceps (short head)': ['bicepsShort'], 'brachialis': ['brachialis'],
    'forearms': ['foreFlex', 'brachiorad', 'foreExt'], 'forearms (brachioradialis)': ['brachiorad'], 'brachioradialis': ['brachiorad'], 'forearm flexors': ['foreFlex'], 'forearm extensors': ['foreExt'], 'grip': ['foreFlex'],
    'triceps': tri, 'triceps (long head)': ['tricepsLong'], 'triceps (lateral head)': ['tricepsLat'], 'triceps (outer head)': ['tricepsLat'], 'triceps (medial head)': ['tricepsMed'],
    'abs': abs, 'abs (lower)': ['absLower'], 'lower abs': ['absLower'], 'upper abs': ['absUpper'], 'obliques': ['obliques'], 'core': ['absUpper', 'absLower', 'obliques'], 'hip flexors': ['hipFlexors'],
    'lats': ['latsUpper', 'latsLower'], 'lats (lower)': ['latsLower'], 'lower lats': ['latsLower'], 'upper back': ['rhomboids', 'midTraps', 'teres'], 'mid back': ['rhomboids', 'midTraps', 'lowerTraps'], 'lower back': ['lowerBack'],
    'mid traps': ['midTraps'], 'upper traps': ['upperTraps'], 'lower traps': ['lowerTraps'], 'traps': ['upperTraps', 'midTraps', 'lowerTraps'], 'teres major': ['teres'], 'rhomboids': ['rhomboids'], 'neck': ['neck'],
    'back': ['latsUpper', 'latsLower', 'rhomboids', 'midTraps', 'lowerTraps'],
    'glutes': ['gluteMain', 'gluteSide'], 'glutes (side)': ['gluteSide'], 'side glutes': ['gluteSide'], 'abductors': ['abductors', 'gluteSide'],
    'quads': quads, 'adductors': ['adductors'], 'adductors (inner thigh)': ['adductors'], 'hamstrings': hams,
    'calves': calves, 'calves (gastrocnemius)': ['gastroMed', 'gastroLat'], 'calves (soleus)': ['soleus'], 'shins': ['tibialis'], 'tibialis': ['tibialis'],
    'legs': quads.concat(hams, ['gluteMain'], calves), 'arms': ['bicepsLong', 'bicepsShort'].concat(tri),
  };
  // a name the list above does not know (someone's own exercise): go by the body part its words point at
  const GUESS = [[/forearm|brachiorad|grip|wrist/i, 'Forearms'], [/chest|pec/i, 'Chest'], [/delt|shoulder|rotator/i, 'Shoulders'], [/tricep/i, 'Triceps'], [/bicep|brachialis/i, 'Biceps'],
    [/\blats?\b|trap|rhomboid|back|erector|teres|neck/i, 'Back'], [/quad|thigh/i, 'Quads'], [/hamstring/i, 'Hamstrings'], [/glute|hip/i, 'Glutes'], [/calf|calves|soleus|shin/i, 'Calves'], [/\babs?\b|core|oblique/i, 'Core']];
  function areasOf(name) {
    const k = String(name || '').trim().toLowerCase(); if (!k) return [];
    if (Object.prototype.hasOwnProperty.call(NAMES, k)) return NAMES[k];          // 1.62 (A4): "constructor" is not a muscle
    for (const [re, g] of GUESS) if (re.test(k)) return inGroup(g);
    return [];
  }
  // An exercise's parts and how hard it works each: the library's own table (exparts.js), else its muscle names (the ones
  // it is for at 3, the ones that help at 2), else its whole body part.
  function levels(ex) {
    if (!ex) return {};
    if (ex.parts) return ex.parts;
    const out = {};
    (ex.secondary || []).forEach(m => areasOf(m).forEach(a => { out[a] = 2; }));
    (ex.primary || []).forEach(m => areasOf(m).forEach(a => { out[a] = 3; }));
    if (!Object.values(out).includes(3) && GROUPS.includes(ex.group)) inGroup(ex.group).forEach(a => { out[a] = 3; });
    return out;
  }

  // Settings → Body figure; when it was never set, About me (Food tab) decides
  function sex() {
    try { const st = (window.Store && window.Store.data && window.Store.data.settings) || {}; const f = st.figure || (st.me && st.me.sex === 'f' ? 'f' : 'm'); return f === 'f' ? 'f' : 'm'; }
    catch (e) { return 'm'; }
  }

  // 1.66: the new body. The shapes are flat, coloured by level with a soft light in the middle; one picture of light and shadow
  // (img/body, made from the same 3D model as the shapes) lies over all of them, so every colour looks like a real muscle.
  const PAIR = [['1', 'h1'], ['2', 'h2'], ['3', 'h3'], ['g', 'g'], ['y', 'y'], ['r', 'r'], ['b', 'b'], ['s1', 's1'], ['s2', 's2'], ['s3', 's3']];
  function defs() {
    if (document.getElementById('bf-defs')) return;
    const holder = document.createElement('div');
    holder.innerHTML = `<svg id="bf-defs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${PAIR.map(([id, v]) => `<radialGradient id="bf-${id}" cx=".46" cy=".38" r=".66"><stop offset="0" style="stop-color:var(--bg-${v}a)"/><stop offset="1" style="stop-color:var(--bg-${v}b)"/></radialGradient>`).join('')}
      <filter id="bf-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6.5"/></filter></defs></svg>`;
    (document.body || document.documentElement).appendChild(holder.firstChild);
  }
  const escA = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const MIRROR = 'transform="translate(200,0) scale(-1,1)"';
  const both = (d, a) => `<path d="${d}" ${a}/><path d="${d}" ${MIRROR} ${a}/>`;
  const allOf = V => V.parts.concat(V.also || []);          // also: a part seen from its other side (the outer thigh from behind)

  function svg(level, back, opt) {
    defs(); opt = opt || {};
    const sx = opt.sex === 'f' || opt.sex === 'm' ? opt.sex : sex(), v = back ? 'b' : 'f', V = DATA[sx][v], lv = {};
    const parts = allOf(V).map(([id, , d]) => {
      if (!BY[id]) return '';
      const l = lv[id] = Math.max(0, Math.min(3, level(id) | 0)), tip = opt.tip ? opt.tip(id) : BY[id].name, more = opt.cls ? opt.cls(id) : '';
      return `<g class="bm bm${l}${opt.sel === id ? ' sel' : ''}${more ? ' ' + more : ''}" data-part="${id}" data-tip="${escA(tip)}"${opt.act ? ` data-act="${opt.act}"` : ''}><title>${escA(BY[id].name)}</title><path class="bmf" d="${d}"/></g>`;
    }).join('');
    const glow = allOf(V).filter(([id]) => lv[id] >= 2).map(([id, , d]) => both(d, `class="bg${lv[id]}" data-part="${id}"`)).join('');
    const shade = t => `<image class="bf-sh${t}" href="img/body/${sx}${v}_${t}.webp" x="22" y="6" width="156" height="424" preserveAspectRatio="none"/>`;
    return `<svg viewBox="22 6 156 424" class="bodyfig anat" data-sex="${sx}" role="img" aria-label="${back ? 'Back' : 'Front'} of the body">${glow ? `<g class="bf-glow" filter="url(#bf-blur)">${glow}</g>` : ''}
      <g class="bf-base">${both(V.sil, 'class="bf-skin"')}${V.head ? both(V.head, 'class="bf-head"') : ''}${both(V.hair, 'class="bf-hair"')}</g>
      <g>${parts}</g><g ${MIRROR}>${parts}</g>${shade('d')}${shade('l')}<g class="bf-pick">${opt.sel ? ring(V, opt.sel) : ''}</g></svg>`;
  }
  const ring = (V, id) => allOf(V).filter(p => p[0] === id).map(([, , d]) => both(d, '')).join('');          // the line round a picked part, over the shading
  function pick(fig, id) { const g = fig.querySelector('.bf-pick'), V = DATA[fig.dataset.sex === 'f' ? 'f' : 'm'][/^Back/.test(fig.getAttribute('aria-label') || '') ? 'b' : 'f']; if (g) g.innerHTML = id ? ring(V, id) : ''; }

  // Tapping an area names it under the figure (in the nearest .bodies box, which holds a .bf-tip line), with a link to the
  // exercises that work it hardest (1.35). A figure whose parts are buttons of their own (opt.act) handles the tap itself.
  document.addEventListener('click', e => {
    const p = e.target && e.target.closest ? e.target.closest('.bodyfig [data-part]') : null; if (!p || p.dataset.act) return;
    const wrap = p.closest('.bodies'); if (!wrap) return;
    wrap.querySelectorAll('.bm.sel').forEach(x => x.classList.remove('sel'));
    wrap.querySelectorAll(`[data-part="${p.dataset.part}"]`).forEach(x => x.classList.add('sel'));
    wrap.querySelectorAll('.bodyfig').forEach(x => pick(x, p.dataset.part));
    const tip = wrap.parentNode.querySelector('.bf-tip'); if (!tip) return;
    tip.textContent = p.dataset.tip || ''; tip.classList.add('on');
    if (wrap.dataset.find !== 'no' && window.App && window.App.ACT && window.App.ACT.bodyFind) {
      const b = document.createElement('button'); b.className = 'bf-find'; b.dataset.act = 'bodyFind'; b.dataset.part = p.dataset.part; b.textContent = 'Best exercises ›';
      tip.appendChild(document.createTextNode(' ')); tip.appendChild(b);
    }
  });

  window.BodyFig = { svg, areasOf, levels, sex, AREAS, PARTS, GROUPS, META, name: id => (BY[id] ? BY[id].name : ''), group: id => (BY[id] ? BY[id].group : ''), inGroup };
})();
