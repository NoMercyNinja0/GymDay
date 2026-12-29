/* GymDay 1.49 · the Library's muscle menu, search by muscle, similar exercises and club bests on an exercise page.
   Muscle menu: 15 muscles, each with its picture (ChatGPT's sheets, anatomy/art; 1.52: a part's own picture, media/p), how many
   exercises it is the main muscle of, and how many sets it got this week (the heat). A set counts fully for the muscle an
   exercise is mainly for and half or a quarter for one it works well or helps, as on the Muscles page; a muscle made of several
   parts (the chest's upper, mid and lower) counts its busiest part, so a bench press set is one chest set, not three.
   Search by muscle: a search that names a muscle ("traps", "rear delts", "six pack") shows the exercises it is the main muscle
   of, then the ones that also work it, then the exercises whose names match.
   Similar exercises: the closest by the muscle parts they work (exparts.js), other equipment first, for quick swaps.
   Club bests: club mates' heaviest set of the exercise, from the clubs' records (only people who share Everything). */
(function () {
  const A = window.App, S = window.Store, F = window.BodyFig;
  if (!A || !S || !F) return;
  const { esc } = A, D = S.data;
  // [key, name, anatomy, plain words, parts]
  const MUS = [
    ['chest', 'Chest', 'Pectoralis major', 'the front of the chest', ['upperChest', 'midChest', 'lowerChest']],
    ['shoulders', 'Shoulders', 'Deltoids', 'the round of the shoulder: front, side and rear', ['frontDelt', 'sideDelt', 'rearDelt']],
    ['biceps', 'Biceps', 'Biceps and brachialis', 'the front of the upper arm', ['bicepsLong', 'bicepsShort', 'brachialis']],
    ['triceps', 'Triceps', 'Triceps brachii', 'the back of the upper arm', ['tricepsLong', 'tricepsLat', 'tricepsMed']],
    ['back', 'Back', 'Lats, rhomboids, mid and lower traps', 'the width and thickness of the back', ['latsUpper', 'latsLower', 'rhomboids', 'midTraps', 'lowerTraps', 'teres']],
    ['traps', 'Upper traps', 'Trapezius, upper part', 'the top of the shoulders, up to the neck', ['upperTraps']],
    ['abs', 'Abs', 'Rectus abdominis', 'the six-pack, upper and lower', ['absUpper', 'absLower']],
    ['obliques', 'Obliques', 'External and internal obliques', 'the sides of the waist', ['obliques']],
    ['forearms', 'Forearms', 'Forearm flexors, extensors, brachioradialis', 'grip and the forearm', ['brachiorad', 'foreFlex', 'foreExt']],
    ['quads', 'Quads', 'Quadriceps', 'the front of the thigh', ['rectusFem', 'vastusLat', 'vastusMed']],
    ['hamstrings', 'Hamstrings', 'Biceps femoris and the inner hamstrings', 'the back of the thigh', ['hamsOuter', 'hamsInner']],
    ['glutes', 'Glutes', 'Gluteus maximus and medius', 'the hips and the seat', ['gluteMain', 'gluteSide']],
    ['calves', 'Calves', 'Gastrocnemius and soleus', 'the back of the lower leg', ['gastroMed', 'gastroLat', 'soleus']],
    ['lowerback', 'Lower back', 'Erector spinae', 'along the spine, above the hips', ['lowerBack']],
    ['adductors', 'Adductors', 'Adductor group', 'the inner thigh', ['adductors']],
  ];
  const BYKEY = {}; MUS.forEach(m => { BYKEY[m[0]] = m; });
  // words a search may use for a muscle (and the menu muscle it opens), then for one part of a muscle
  const SAY = {
    chest: 'chest, pec, pecs, pectoral, pectorals, pectoralis, pectoralis major', shoulders: 'shoulder, shoulders, delt, delts, deltoid, deltoids',
    biceps: 'bicep, biceps, biceps brachii', triceps: 'tricep, triceps, triceps brachii', back: 'back, lats, lat, latissimus, latissimus dorsi, wings, upper back, mid back',
    traps: 'trap, traps, trapezius, upper traps, upper trap', abs: 'abs, ab, abdominal, abdominals, six pack, sixpack, rectus abdominis, stomach, belly',
    obliques: 'oblique, obliques, side abs, waist', forearms: 'forearm, forearms, grip, wrist, wrists', quads: 'quad, quads, quadricep, quadriceps, front of thigh, thigh, thighs',
    hamstrings: 'hamstring, hamstrings, hams, back of thigh', glutes: 'glute, glutes, butt, bum, gluteus, gluteus maximus, hips',
    calves: 'calf, calves', lowerback: 'lower back, erector, erectors, erector spinae, spinal erectors', adductors: 'adductor, adductors, inner thigh, inner thighs, groin',
  };
  const PART_SAY = {
    rearDelt: 'rear delt, rear delts, rear deltoid, rear deltoids, posterior delt', sideDelt: 'side delt, side delts, lateral delt, lateral delts, middle delt',
    frontDelt: 'front delt, front delts, anterior delt, front deltoid', upperChest: 'upper chest, upper pec, upper pecs, clavicular', lowerChest: 'lower chest, lower pec, lower pecs',
    midChest: 'mid chest, middle chest', serratus: 'serratus, serratus anterior', rotatorCuff: 'rotator cuff, cuff, infraspinatus, supraspinatus',
    hipFlexors: 'hip flexor, hip flexors, psoas, iliopsoas', neck: 'neck', tibialis: 'shin, shins, tibialis, tibialis anterior', rhomboids: 'rhomboid, rhomboids',
    teres: 'teres, teres major', midTraps: 'mid traps, middle traps, mid trap', lowerTraps: 'lower traps, lower trap', absLower: 'lower abs, lower ab', absUpper: 'upper abs, upper ab',
    gluteSide: 'side glutes, side glute, glute medius, gluteus medius', brachialis: 'brachialis', brachiorad: 'brachioradialis', soleus: 'soleus',
    abductors: 'abductor, abductors, outer hip, outer thigh', latsLower: 'lower lats, lower lat',
  };
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const sing = s => s.split(' ').map(w => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w)).join(' ');
  const TERMS = window.Fast.lazy(() => { const TERMS = new Map();          // 1.78 (23): made at the first search, not when the app opens
  for (const [k, words] of Object.entries(SAY)) for (const w of words.split(',')) TERMS.set(sing(norm(w)), { key: k });
  for (const [id, words] of Object.entries(PART_SAY)) for (const w of words.split(',')) if (!TERMS.has(sing(norm(w)))) TERMS.set(sing(norm(w)), { part: id });
  for(const [key,[title]] of Object.entries(GDAnatomy.rows)){
    const alias=title.split(' · ');
    for(const label of [title,alias.length===2?alias[1]+' '+alias[0]:'',F.name(key)]){
      const t=sing(norm(label)); if(t&&!TERMS.has(t))TERMS.set(t,{part:key});
    }
  }
  return TERMS; }, true);
  // a search that names a muscle: { key?, part?, name, sub, parts }
  function match(q) {
    const t = sing(norm(q)); if (t.length < 2) return null;
    const m = TERMS().get(t); if (!m) return null;
    if (m.key) { const M = BYKEY[m.key]; return { key: M[0], name: M[1], sub: `${M[2]} · ${M[3]}`, parts: M[4] }; }
    if (m.part && F.name(m.part)) return { part: m.part, name: F.name(m.part), sub: `Part of the ${F.group(m.part).toLowerCase()}`, parts: [m.part] };
    return null;
  }
  // ---------------- how an exercise uses a muscle ----------------
  const lvCache = new Map();
  function levels(ex) { let l = lvCache.get(ex.id); if (!l) { l = F.levels(ex) || {}; lvCache.set(ex.id, l); } return l; }
  // 2 = the muscle is what it is for (its busiest parts), 1 = it also works it, 0 = no
  function role(ex, parts) {
    const lv = levels(ex), vals = Object.values(lv); if (!vals.length) return 0;
    const top = Math.max(...vals), mine = Math.max(0, ...parts.map(p => lv[p] | 0));
    return mine === 0 ? 0 : mine === top ? 2 : 1;
  }
  const visible = ex => !(D.ex[ex.id] || {}).hide && !(window.Trainer && window.Trainer.on && window.Trainer.on() && !window.Trainer.has(ex));
  function listsFor(parts) {
    const main = [], also = [];
    for (const ex of S.allExercises()) {
      if (!visible(ex)) continue;
      const r = role(ex, parts); if (r === 2) main.push(ex); else if (r === 1) also.push(ex);
    }
    const lvOf = ex => Math.max(0, ...parts.map(p => levels(ex)[p] | 0)), fav = ex => ((D.ex[ex.id] || {}).fav ? 0 : 1);
    const used = useCounts(), size = ex => Object.values(levels(ex)).reduce((t, l) => t + l, 0);
    // yours first (favourites, then what you do most), then the gym's popular ones, the big lifts before the small ones
    main.sort((a, b) => fav(a) - fav(b) || (used[b.id] || 0) - (used[a.id] || 0) || (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || size(b) - size(a) || a.name.localeCompare(b.name));
    also.sort((a, b) => lvOf(b) - lvOf(a) || fav(a) - fav(b) || a.name.localeCompare(b.name));
    return { main, also };
  }
  // 1.78 (30): how many each muscle's list would show, for the tiles: counted in one go, without putting eleven lists in order that nobody sees
  function mainCounts() { const n = MUS.map(() => 0); for (const ex of S.allExercises()) if (visible(ex)) MUS.forEach((m, i) => { if (role(ex, m[4]) === 2) n[i]++; }); return n; }
  // how often each exercise was done in the last 90 days
  let useKey = '', useMap = {};
  function useCounts() {
    const key = D.sessions.length + ':' + (D.sessions[0] ? D.sessions[0].id : ''); if (key === useKey) return useMap;
    const m = {}, from = Date.now() - 90 * 86400000;
    for (const s of D.sessions) if (s.start >= from) for (const it of s.items || []) if ((it.sets || []).some(x => x.done)) m[it.ex] = (m[it.ex] || 0) + 1;
    useKey = key; useMap = m; return m;
  }
  // ---------------- this week's sets per muscle (the heat) ----------------
  const W = [0, 0.25, 0.5, 1];
  let weekKey = '', weekParts = {};
  function partSets() {
    const from = A.weekStartOf(Date.now()), key = from + ':' + D.sessions.length + ':' + (D.sessions[0] ? D.sessions[0].id + D.sessions[0].end : '');
    if (key === weekKey) return weekParts;
    const sets = {};
    for (const s of D.sessions) {
      if (s.start < from) continue;
      for (const it of s.items || []) {
        if (it.skipped) continue; const ex = S.getEx(it.ex); if (!ex) continue;
        const n = (it.sets || []).filter(S.work).length; if (!n) continue;
        const lv = levels(ex), top = Math.max(0, ...Object.values(lv));
        for (const [p, l] of Object.entries(lv)) sets[p] = (sets[p] || 0) + n * (l === top ? 1 : W[l] || 0);
      }
    }
    weekKey = key; weekParts = sets; return sets;
  }
  const musSets = parts => { const ps = partSets(); return Math.max(0, ...parts.map(p => ps[p] || 0)); };
  const heat = v => (v >= 10 ? 3 : v >= 5 ? 2 : v > 0 ? 1 : 0);
  const setsWords = v => (v <= 0 ? 'not trained this week' : `${v < 1 ? '<1' : Math.round(v)} set${Math.round(v) === 1 || v < 1 ? '' : 's'} this week`);
  const heatHtml = v => `<span class="mm-h h${heat(v)}">${setsWords(v)}</span>`;
  // ---------------- the menu, a muscle's list, a search by muscle ----------------
  function gridHtml() {
    // 1.65.1 (cleanup): the link to the Muscles page was a second "Body map" next to the Library's own Body map button (which
    // opens By body part): it is called Muscles, as on History. With no set this week, no card says "not trained this week"
    const v1651 = window.__v1651 !== false, any = !v1651 || MUS.some(m => musSets(m[4]) > 0), COUNT = mainCounts();
    return `<div class="mm-intro"><span class="grow xs muted">${any ? "Tap a muscle for its exercises. The colour shows this week's sets." : 'Tap a muscle for its exercises.'}</span><button class="btn sm ghost" data-act="openMuscles">${window.N166 && window.N166.on() ? 'My muscles ›' : v1651 ? '💪 Muscles ›' : 'Body map ›'}</button></div>
      <div class="mm-grid">${MUS.map(([k, name, , , parts], i) => {
        const n = COUNT[i], v = musSets(parts);
        return `<button class="mm" data-act="libMus" data-m="${k}" aria-label="${esc(name)}: ${n} exercises, ${setsWords(v)}"><img src="img/body/m_${k}.webp" alt="" loading="lazy" decoding="async"><span class="mm-b"><span class="mm-n">${esc(name)}</span><span class="mm-c">${n} exercise${n === 1 ? '' : 's'}</span>${any ? heatHtml(v) : ''}</span></button>`;
      }).join('')}</div>
      ${any ? `<div class="mm-leg" aria-hidden="true"><span><i class="h1"></i>1–4 sets</span><span><i class="h2"></i>5–9</span><span><i class="h3"></i>10+</span></div>` : ''}`;
  }
  // a muscle (menu key) or a searched muscle: its card, then Main muscle and Also works it, as exercise cards
  function listHtml(m, card, pickMode, cap) {
    const { main, also } = listsFor(m.parts), v = musSets(m.parts);
    const pk = m.part || (!m.key && m.parts && m.parts.length === 1 ? m.parts[0] : ''), pimg = pk && window.GDMedia ? window.GDMedia.part(pk) : '';          // 1.52: one part: its own picture
    const img = pimg ? `<img class="mm-part" src="${pimg}" alt="" decoding="async">` : m.key ? `<img src="img/body/m_${m.key}.webp" alt="" loading="lazy">` : '';
    let h = `<div class="card mm-head">${img}<div class="grow"><div class="mm-k">${m.key ? 'Muscle' : 'Muscle part'}</div><h2>${esc(m.name)}</h2><div class="xs muted">${esc(m.sub)}</div>${heatHtml(v)}</div>${m.key && !card ? `<button class="btn icon" data-act="libMus" data-m="" aria-label="Back to all muscles">✕</button>` : ''}</div>`;
    if(m.key&&!card&&BYKEY[m.key][4].length>1){
      const choices=['',...BYKEY[m.key][4]];
      h += '<div class="chips gd-pick" role="group" aria-label="Part of this muscle">' + choices.map(k => `<button class="chip ${(m.part || '') === k ? 'on' : ''}" data-act="libMus" data-m="${esc(m.key + (k ? '~' + k : ''))}" aria-pressed="${(m.part || '') === k}">${k ? esc(F.name(k)) : 'All'}</button>`).join('') + '</div>';          // 1.50: one part of the muscle
    }
    const sec = (t, l) => (l.length ? `<h3 class="mm-sec">${t} <span class="dim">(${l.length})</span></h3><div class="grid">${l.slice(0, cap || 999).map(e => A.exCard(e, pickMode)).join('')}</div>` : '');
    h += sec('Main muscle', main) + sec('Also works it', also);
    if (!main.length && !also.length) h += `<div class="empty"><p>No exercise in the library works it yet.</p></div>`;
    return { html: h, ids: new Set(main.concat(also).map(e => e.id)) };
  }
  // 1.52: for an exercise with no picture (one of your own): the picture of the part it mostly works (ChatGPT's, media/p)
  function tileFor(ex) {
    const lv = levels(ex), ks = Object.keys(lv); if (!ks.length || !window.GDMedia) return '';
    const top = Math.max(...ks.map(k => lv[k])), k = ks.find(p => lv[p] === top && window.GDMedia.part(p));
    return k ? window.GDMedia.part(k) : '';
  }
  const listFor = key => {
    const [base,part]=key.split('~'), M=BYKEY[base];
    if (M && M[4].includes(part) && GDAnatomy.rows[part]) return { key: M[0], name: F.name(part), sub: `${M[1]} · ${GDAnatomy.rows[part][0]}`, part, parts: [part] };
    return M ? { key: M[0], name: M[1], sub: `${M[2]} · ${M[3]}`, parts: M[4] } : null; };

  // ---------------- similar exercises (exercise page) ----------------
  function similar(ex, n) {
    const a = levels(ex), ka = Object.keys(a); if (!ka.length) return [];
    const na = Math.sqrt(ka.reduce((t, k) => t + a[k] * a[k], 0)), topA = Math.max(...Object.values(a)), mainA = ka.filter(k => a[k] === topA);
    const out = [];
    for (const e of S.allExercises()) {
      if (e.id === ex.id || !visible(e) || e.group === 'Cardio' && ex.group !== 'Cardio') continue;
      const b = levels(e), kb = Object.keys(b); if (!kb.length) continue;
      const topB = Math.max(...Object.values(b)); if (!mainA.some(k => b[k] === topB)) continue;          // the same main muscle
      let dot = 0; for (const k of ka) if (b[k]) dot += a[k] * b[k];
      const cos = dot / (na * Math.sqrt(kb.reduce((t, k) => t + b[k] * b[k], 0)));
      const alt = (ex.sim || []).includes(e.id) || (ex.alt || []).includes(e.id) ? 0.15 : 0, other = e.equip !== ex.equip ? 0.05 : 0;
      out.push({ e, s: cos + alt + other });
    }
    out.sort((p, q) => q.s - p.s || p.e.name.localeCompare(q.e.name));
    // a spread of equipment: at most two of any one kind
    const seen = {}, pick = [];
    for (const x of out) { if ((seen[x.e.equip] || 0) >= 2) continue; seen[x.e.equip] = (seen[x.e.equip] || 0) + 1; pick.push(x.e); if (pick.length >= (n || 4)) break; }
    return pick;
  }
  function similarHtml(ex) {
    const l = similar(ex, 4); if (!l.length) return '';
    return `<div class="card"><h3>Similar exercises</h3><p class="xs dim">The same main muscle, other ways to train it: handy when a machine is busy.</p>
      <div class="sim-list">${l.map(e => `<button class="sim" data-act="openEx" data-id="${esc(e.id)}">${A.thumb(e)}<span class="grow"><span class="sim-n">${esc(e.name)}</span><span class="sim-e">${esc(e.equip)} · ${esc((e.primary || []).slice(0, 2).join(', '))}</span></span><span class="chev">›</span></button>`).join('')}</div></div>`;
  }

  // ---------------- club mates' best on one exercise (from each club's records) ----------------
  const C = () => window.Cloud;
  let clubBest = {}, clubTry = {};
  function loadClubBests(exId, force) {
    const c = C(); if (!c || !c.configured || !c.signedIn || !c.signedIn() || !c.clubs) return;
    if (!force && Date.now() - (clubTry[exId] || 0) < 30000) return;
    clubTry[exId] = Date.now();
    c.clubs.list().then(async list => {
      const clubs = (list || []).slice(0, 6), rows = {}, now = new Date(), wk = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
      for (const cl of clubs) {
        let d = null; try { d = await c.clubs.get(cl.id, wk.toISOString(), wk.toISOString()); } catch (e) { continue; }
        const r = (d && d.records || []).find(x => x.ex === exId); if (!r) continue;
        for (const t of r.top || []) { const k = t.user_id || t.name, o = rows[k]; if (!o || +t.w > +o.w || (+t.w === +o.w && +t.reps > +o.reps)) rows[k] = Object.assign({}, t, { club: cl.name }); }
      }
      clubBest[exId] = { at: Date.now(), clubs: clubs.length, rows: Object.values(rows).sort((p, q) => +q.w - +p.w || +q.reps - +p.reps) };
      const top = A.top(); if (top.name === 'exercise' && (top.params || {}).id === exId) A.rerender();
    }).catch(e => { clubBest[exId] = { at: Date.now(), err: String(e && e.message || e) }; const top = A.top(); if (top.name === 'exercise') A.rerender(); });
  }
  function clubHtml(ex) {
    if (ex && ex.assist) return `<div class="empty"><div class="big">👥</div><h2>Not ranked</h2><p>The weight on ${esc(ex.name)} is the machine's help, so club bests leave it out.</p></div>`;          // 1.49 (b)
    const c = C();
    if (!c || !c.configured) return `<div class="empty"><div class="big">👥</div><h2>Clubs are not switched on</h2><p>Club bests need the GymDay server.</p></div>`;
    if (!c.signedIn || !c.signedIn()) return `<div class="empty"><div class="big">👥</div><h2>See who lifts the most</h2><p>Sign in and join a club to see your club mates' best on ${esc(ex.name)}.</p><div class="mt12"><button class="btn primary" data-act="root" data-nav="clubs">Open Clubs</button></div></div>`;
    loadClubBests(ex.id);
    const d = clubBest[ex.id];
    if (!d) return `<div class="skel" aria-label="Loading"><div class="sk card"><i class="w60"></i><i class="w90"></i><i class="w40"></i></div></div>`;
    if (d.err) return `<div class="empty"><p>Could not load your clubs: ${esc(d.err)}</p><div class="mt12"><button class="btn" data-act="exClubRetry" data-id="${esc(ex.id)}">Try again</button></div></div>`;
    if (!d.clubs) return `<div class="empty"><div class="big">👥</div><h2>No club yet</h2><p>Join or start a club to see who lifts the most on ${esc(ex.name)}.</p><div class="mt12"><button class="btn primary" data-act="root" data-nav="clubs">Open Clubs</button></div></div>`;
    if (!d.rows.length) return `<div class="empty"><div class="big">🏅</div><h2>No bests here yet</h2><p>Nobody in your clubs has shared a best on ${esc(ex.name)}. Bests show for members who share <b>Everything</b> (Settings → Account → What club mates see).</p></div>`;
    const medal = ['🥇', '🥈', '🥉'], u = A.unit(), per = A.unit() === 'lb' ? 2.20462 : 1;
    return `<div class="card"><h3>Heaviest in your clubs</h3>${d.rows.slice(0, 20).map((t, i) => `<div class="rec-row ${t.me ? 'me' : ''}"><span class="md">${medal[i] || i + 1}</span><span class="grow ellipsis">${esc(t.name || 'Someone')}${t.me ? ' <span class="dim">(you)</span>' : ''}<span class="xs dim"> · ${esc(t.club || '')}</span></span><b>${A.fmtW(Math.round(+t.w * per * 10) / 10)} ${u}${+t.reps ? ` × ${A.fmtW(+t.reps)}` : ''}</b></div>`).join('')}
      <p class="xs dim mt8">Only club mates who share Everything are listed. Their heaviest set, from their own logs.</p></div>`;
  }
  A.ACT.exClubRetry = el => { loadClubBests(el.dataset.id, true); A.rerender(); };

  // ---------------- the target muscles, named (the exercise page's figure lists them under it) ----------------
  const WORDS = {
    'Chest': 'pectoralis major', 'Mid chest': 'pectoralis major, middle', 'Upper chest': 'pectoralis major, upper (clavicular) part', 'Lower chest': 'pectoralis major, lower part',
    'Front delts': 'front of the shoulder', 'Side delts': 'side of the shoulder', 'Rear delts': 'back of the shoulder', 'Shoulders': 'deltoids', 'Rotator cuff': 'small muscles around the shoulder joint',
    'Triceps': 'back of the upper arm', 'Triceps (long head)': 'the long head, back of the upper arm', 'Biceps': 'front of the upper arm', 'Biceps (long head)': 'the outer head', 'Biceps (short head)': 'the inner head',
    'Brachialis': 'under the biceps', 'Forearms': 'grip and the forearm', 'Forearms (brachioradialis)': 'top of the forearm', 'Forearm flexors': 'inside of the forearm', 'Forearm extensors': 'outside of the forearm', 'Grip': 'forearm flexors',
    'Lats': 'latissimus dorsi, the width of the back', 'Lats (lower)': 'lower latissimus dorsi', 'Upper back': 'rhomboids, mid traps and teres', 'Mid back': 'rhomboids and mid traps', 'Back': 'lats, traps and rhomboids',
    'Upper traps': 'trapezius, upper part', 'Mid traps': 'trapezius, middle part', 'Lower back': 'erector spinae', 'Teres major': 'below the shoulder blade', 'Serratus': 'serratus anterior, along the ribs',
    'Abs': 'rectus abdominis', 'Upper abs': 'rectus abdominis, upper part', 'Lower abs': 'rectus abdominis, lower part', 'Abs (lower)': 'rectus abdominis, lower part', 'Core': 'abs, obliques and deep trunk muscles', 'Obliques': 'sides of the waist',
    'Glutes': 'gluteus maximus', 'Glutes (side)': 'gluteus medius', 'Abductors': 'outer hip', 'Quads': 'front of the thigh', 'Hamstrings': 'back of the thigh', 'Adductors': 'inner thigh', 'Adductors (inner thigh)': 'inner thigh',
    'Hip flexors': 'iliopsoas, front of the hip', 'Calves': 'gastrocnemius and soleus', 'Calves (gastrocnemius)': 'the upper calf', 'Calves (soleus)': 'the lower calf, under the gastrocnemius',
    'Legs': 'quads, hamstrings, glutes and calves', 'Arms': 'biceps and triceps', 'Heart & lungs': 'your fitness', 'Balance': 'steadiness',
  };
  const named = labels => (labels || []).map(l => `<span class="tm-m"><b>${esc(l)}</b>${WORDS[l] ? ` <span class="muted">· ${esc(WORDS[l])}</span>` : ''}</span>`).join('');
  function targetNamesHtml(ex) {
    return `<div class="tm-names"><div class="tm-row"><i class="tm-dot red" aria-hidden="true"></i><div><div class="tm-k">Main muscles</div>${named(ex.primary)}</div></div>
      ${(ex.secondary || []).length ? `<div class="tm-row"><i class="tm-dot blue" aria-hidden="true"></i><div><div class="tm-k">Also works</div>${named(ex.secondary)}</div></div>` : ''}</div>`;
  }

  window.MuscleMenu = { MUS, tileFor, match, gridHtml, listHtml, listFor, listsFor, role, similar, similarHtml, clubHtml, musSets, targetNamesHtml, WORDS, useCounts };
})();
