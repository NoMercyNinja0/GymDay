/* GymDay 1.78 · Fun mode: the companion, the plant, levels, a quest for the day, livelier words (funplay178.js; styles in fun178.css). Ideas 70 to 73 and 78.
   · the companion is GymDay's own drawing, a kettlebell with a face. It waves on Today, cheers in a big moment and dozes on an empty page. It never scolds and
     never says a word about food; Settings → Fun mode has its switch;
   · the plant grows with every week whose goal was reached. A missed week only lets it rest: nothing it has grown is lost;
   · points are worked out from the log (1 a set, 10 a workout, 2 a logged meal, three meals a day at most), so two phones always agree and nothing is ranked;
   · the quest is one small thing a day that the log can see for itself. Never about eating less, never the same within a week;
   · nothing here says anything about body weight, what somebody ate or a missed day. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, F = window.Fun178; if (!A || !S || !F) return;
  const { ACT, VIEWS, esc } = A, N = window.N166, ic = N.ic, DAY = 864e5, st = () => S.data.settings, day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }, keyOf = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }, gym = () => st().use !== 'food', food = () => !!(window.Calories && window.Calories.on && window.Calories.on());

  // ---------------- the companion (70) ----------------
  let pid = 0; const palOn = () => F.on() && F.get().pal !== 0;
  /** wave, flex, doze or idle, as a drawing; '' when it is switched off. */
  function pal(how) {
    if (!palOn()) return ''; const g = 'p8g' + (++pid), hand = (x, y) => `<circle class="hn" cx="${x}" cy="${y}" r="8.5"/>`, arm = (c, d, x, y, more) => `<g class="${c}"><path class="am" d="${d}"/>${more || ''}${hand(x, y)}</g>`;
    const L = how === 'flex' ? arm('al', 'M29 88 C8 90 4 70 17 58', 17, 57, '<path class="am bi" d="M22 84 C10 82 10 72 18 68"/>') : how === 'doze' ? arm('al', 'M29 90 C18 98 18 110 24 118', 25, 119) : arm('al', 'M28 88 C15 94 11 104 15 114', 15, 115), R = how === 'flex' ? arm('ar', 'M111 88 C132 90 136 70 123 58', 123, 57, '<path class="am bi" d="M118 84 C130 82 130 72 122 68"/>') : how === 'wave' ? arm('ar', 'M112 86 C126 80 131 66 128 50', 128, 48) : how === 'doze' ? arm('ar', 'M111 90 C122 98 122 110 116 118', 115, 119) : arm('ar', 'M112 88 C125 94 129 104 125 114', 125, 115);
    const eyes = how === 'doze' ? '<path class="ln" d="M49 91 q7 6 14 0 M77 91 q7 6 14 0"/>' : how === 'flex' ? '<path class="ln" d="M49 92 q7 -9 14 0 M77 92 q7 -9 14 0"/>' : '<g class="ey"><ellipse cx="56" cy="89" rx="6.4" ry="8.6"/><ellipse cx="84" cy="89" rx="6.4" ry="8.6"/></g><circle class="sp" cx="58.6" cy="85.6" r="2.5"/><circle class="sp" cx="86.6" cy="85.6" r="2.5"/>';
    const mouth = how === 'doze' ? '<ellipse class="mo" cx="70" cy="108" rx="4" ry="3.2"/>' : how === 'flex' ? '<path class="mo" d="M57 103 Q70 106 83 103 Q81 118 70 118 Q59 118 57 103Z"/>' : '<path class="ln" d="M59 105 Q70 115 81 105"/>';
    return `<svg class="pal8 p8-${how}" viewBox="0 0 140 150" aria-hidden="true" focusable="false"><defs><linearGradient id="${g}" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" class="s1"/><stop offset="1" class="s2"/></linearGradient></defs><ellipse class="sh" cx="70" cy="144" rx="32" ry="4.5"/><path class="ft" d="M55 132 V141 M85 132 V141"/>${L}<g class="bd"><path class="hd" d="M46 62 C36 28 52 15 70 15 C88 15 104 28 94 62"/><path d="M70 48 C100 48 116 68 116 93 C116 117 98 137 70 137 C42 137 24 117 24 93 C24 68 40 48 70 48Z" fill="url(#${g})"/><ellipse class="hl" cx="48" cy="69" rx="12" ry="6.5" transform="rotate(-32 48 69)"/>${eyes}<ellipse class="ck" cx="45" cy="103" rx="6" ry="4"/><ellipse class="ck" cx="95" cy="103" rx="6" ry="4"/>${mouth}</g>${R}${how === 'doze' ? '<text class="zz" x="106" y="46">z</text><text class="zz b" x="118" y="30">z</text>' : ''}</svg>`;
  }

  // worked out once for each change of the log (a page asks several times)
  const goalW = () => (st().weekGoal == null ? 3 : +st().weekGoal || 0), kept = new Map(), once = (n, f) => { if (!S.rev) return f(); const k = `${S.rev()}|${keyOf(Date.now())}|${goalW()}|${S.data.sessions.length}`, m = kept.get(n); if (m && m.k === k) return m.v; const v = f(); kept.set(n, { k, v }); return v; };

  // ---------------- the plant (71) ----------------
  /** { n: weeks whose goal was reached, rest: last week was missed and this one is not reached yet } */
  const weeks = now => (now ? weeksAt(now) : once('weeks', () => weeksAt(Date.now())));
  function weeksAt(now) {
    const g = goalW(), D = S.data.sessions; if (!g || !D.length) return { n: 0, rest: false }; const first = Math.min(...D.map(s => s.start)); let n = 0, last = false, cur = false;
    for (let b = 0; b < 1040; b++) { const a = A.weekStartOf(now, b), z = b ? A.weekStartOf(now, b - 1) : Infinity; if (z <= first) break; const ok = A.doneIn(a, z) >= g; if (ok) n++; if (b === 0) cur = ok; if (b === 1) last = ok; } return { n, rest: n > 0 && !cur && !last };
  }
  const STAGE = [0, 1, 2, 4, 7, 12, 20, 32, 52], stageOf = n => { let k = 0; STAGE.forEach((x, i) => { if (n >= x) k = i; }); return k; };
  /** A pot with what has grown so far: stage 0 (a seed) to 8 (a small tree in flower); at rest it hangs its head a little. */
  function plant(n, rest) {
    const k = stageOf(n), h = [0, 16, 26, 38, 50, 62, 70, 76, 80][k], top = 104 - h, leaf = (x, y, r, s) => `<path class="lf" d="M0 0 C5 -9 17 -10 22 -4 C17 5 6 6 0 0Z" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`, flower = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<ellipse class="pt" cx="0" cy="-7" rx="4.6" ry="6.4" transform="rotate(${a})"/>`).join('')}<circle class="ct" r="4"/></g>`; let g = '';
    if (k === 0) g = '<ellipse class="seed" cx="60" cy="101" rx="6" ry="4"/>'; else { g = `<path class="stem" d="M60 104 C58 ${104 - h * .4} 63 ${104 - h * .7} 60 ${top}"/>`; const pairs = [0, 1, 1, 2, 3, 3, 4, 4, 5][k]; for (let i = 0; i < pairs; i++) { const y = 104 - h * ((i + 1) / (pairs + .35)), s = [.62, .8, .95, 1, 1.05, 1.1, 1.15, 1.2, 1.25][k] * (1 - i * .09); g += leaf(60, y, -28, s) + `<g transform="translate(120 0) scale(-1 1)">${leaf(60, y + 3, -22, s)}</g>`; }
      if (k === 5) g += `<path class="bud" d="M60 ${top - 11} C66 ${top - 7} 66 ${top + 1} 60 ${top + 3} C54 ${top + 1} 54 ${top - 7} 60 ${top - 11}Z"/>`; if (k === 6) g += flower(60, top - 4, 1.05); if (k === 7) g += flower(60, top - 5, 1.1) + flower(42, top + 20, .8) + flower(79, top + 16, .85); if (k === 8) g += flower(60, top - 5, 1.15) + flower(39, top + 14, .9) + flower(82, top + 11, .95) + flower(47, top + 36, .75) + flower(75, top + 38, .75); }
    return `<svg class="pl8${rest ? ' p8-nap' : ''}" viewBox="0 0 120 140" aria-hidden="true" focusable="false"><g class="gr">${g}</g><path class="soil" d="M36 104 H84 L83 109 H37Z"/><path class="pot" d="M34 106 H86 L81 134 Q80 137 77 137 H43 Q40 137 39 134Z"/><rect class="rim" x="31" y="102" width="58" height="9" rx="3.5"/></svg>`;
  }

  // ---------------- points and levels (72) ----------------
  const LEVELS = [[0, 'Rookie'], [100, 'Starter'], [400, 'Mover'], [1000, 'Lifter'], [2500, 'Strong'], [5000, 'Iron'], [10000, 'Champion'], [20000, 'Titan']];
  const ptsOf = s => { let n = 10; for (const it of s.items || []) { const e = S.getEx(it.ex), cd = !!(window.Cardio178 && window.Cardio178.is && e && window.Cardio178.is(e)); for (const x of it.sets || []) if (x.done) n += cd ? Math.min(12, Math.max(1, Math.round((+x.w || 5) / 5))) : 1; } return n; };
  const points = but => (but ? pointsBut(but) : once('points', () => pointsBut()));
  function pointsBut(but) {
    let n = 0; for (const s of S.data.sessions) if (s.id !== but) n += ptsOf(s); for (const x of S.data.sports || []) n += 10; const by = new Map(); for (const f of S.data.food || []) { if (!(f.kcal > 0) && !(f.items || []).length) continue; const d = day0(f.t); let q = by.get(d); if (!q) by.set(d, q = new Set()); q.add(f.meal || 's'); } for (const q of by.values()) n += 2 * Math.min(3, q.size); return n;
  }
  const levelOf = p => { let k = 0; LEVELS.forEach((l, i) => { if (p >= l[0]) k = i; }); return { k, name: LEVELS[k][1], from: LEVELS[k][0], next: LEVELS[k + 1] || null }; };
  const levelUp = s => { const a = levelOf(points(s.id)), b = levelOf(points()); return b.k > a.k ? { k: 'level', top: `Level ${b.k + 1}`, big: b.name, sub: b.next ? `${(b.next[0] - points()).toLocaleString('en-US')} points to ${b.next[1]}` : 'The highest there is' } : null; };
  const bar = (v, a, z) => `<span class="lv8-b"><i style="width:${Math.max(2, Math.min(100, Math.round((v - a) / Math.max(1, z - a) * 100)))}%"></i></span>`;
  function growCard() {          // Progress: the level and the plant, side by side
    if (!F.on()) return ''; const p = points(), l = levelOf(p), w = weeks(), g = goalW();
    return `<section class="card lv8" aria-label="Your level and your plant"><button type="button" class="lv8-l" data-act="l8Open"><span class="lv8-k">Level ${l.k + 1}</span><b>${l.name}</b>${l.next ? bar(p, l.from, l.next[0]) : ''}<span class="lv8-s">${p.toLocaleString('en-US')} points${l.next ? `, ${(l.next[0] - p).toLocaleString('en-US')} to ${l.next[1]}` : ''}</span></button>${g && gym() ? `<button type="button" class="lv8-p" data-act="l8Open" aria-label="Your plant: ${plural(w.n, 'goal week')}${w.rest ? ', resting' : ''}">${plant(w.n, w.rest)}<span class="lv8-s">${w.n ? plural(w.n, 'goal week') : 'Its first week is waiting'}</span></button>` : ''}</section>`;
  }
  VIEWS.level8 = { html() {
    const p = points(), l = levelOf(p), w = weeks(), g = goalW(), nx = STAGE.find(x => x > w.n);
    return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Level ${l.k + 1}: ${l.name}</h1></div></div><div class="card"><div class="lv8-big">${p.toLocaleString('en-US')}<small> points</small></div>${l.next ? bar(p, l.from, l.next[0]) : ''}<p class="small muted mt8">10 for a workout, 1 for each set, 2 for a logged meal, up to three meals a day. Worked out from your log, on your phone. Nobody else sees it.</p></div>
      <div class="card lv8-t">${LEVELS.map((x, i) => `<div class="${i === l.k ? 'on' : i < l.k ? 'ok' : ''}"><span>${i < l.k ? ic('check', 18, 2.6) : i + 1}</span><b>${x[1]}</b><em>${x[0].toLocaleString('en-US')}</em></div>`).join('')}</div>
      ${g && gym() ? `<div class="card lv8-w">${plant(w.n, w.rest)}<div class="grow"><b>${plural(w.n, 'goal week')}</b><p class="small muted">${w.rest ? 'It’s resting after a quiet week. It goes on from here with your next goal week.' : nx ? `It grows with every week you reach your goal. The next change comes at ${nx}.` : 'Fully grown.'}</p></div></div>` : ''}`; } };
  ACT.l8Open = () => A.go('level8', {});

  // ---------------- the quest of the day (73) ----------------
  const FRUIT = /\b(apples?|bananas?|mango(es)?|oranges?|grapes?|guavas?|papayas?|pineapples?|watermelons?|melons?|pears?|kiwis?|berries|strawberr\w+|blueberr\w+|pomegranates?|chikoo|sapota|plums?|peach(es)?|dates?|figs?|litchis?|lychees?|jackfruit|custard apple|fruit salad)\b/i, VEG = /\b(salads?|spinach|palak|carrots?|beans|broccoli|cauliflower|gobi|cabbage|poriyal|kootu|sabzi|bhindi|okra|beetroot|cucumbers?|tomato\w*|capsicum|peas|matar|vegetables?|veg|avial|thoran|methi|mushrooms?|brinjal|baingan|pumpkin|drumstick)\b/i;
  function facts(now) {
    const t0 = day0(now), D = S.data, sess = D.sessions.filter(s => s.start >= t0 && s.start < t0 + DAY), before = D.sessions.filter(s => s.start < t0), act = D.active && D.active.start >= t0 ? [D.active] : [], all = sess.concat(act), fd = (D.food || []).filter(f => f.t >= t0 && f.t < t0 + DAY), sets = all.reduce((n, s) => n + (s.items || []).reduce((q, i) => q + (i.sets || []).filter(x => x.done).length, 0), 0), exs = new Set(); all.forEach(s => (s.items || []).forEach(i => { if ((i.sets || []).some(x => x.done)) exs.add(i.ex); }));
    const last = new Map(); before.forEach(s => (s.items || []).forEach(i => { if ((i.sets || []).some(x => x.done) && !(last.get(i.ex) >= s.start)) last.set(i.ex, s.start); })); const wk = A.weekStartOf(now), grp = id => { const e = S.getEx(id); return e ? e.group : ''; }, weekG = new Set(); before.filter(s => s.start >= wk).forEach(s => (s.items || []).forEach(i => weekG.add(grp(i.ex))));
    return { t0, now, sess, before, all, fd, sets, exs, last, weekG, grp };
  }
  const topOf = i => (i.sets || []).filter(x => x.done).reduce((m, x) => Math.max(m, (+x.w || 0) * 1000 + (+x.r || 0)), 0);
  // [id, may it be asked today, the line, what it says below, how far: x => [have, want]]
  const QUESTS = [
    ['go', x => gym() && !x.sess.length && x.before.length > 0 && x.now - Math.max(...x.before.map(s => s.start)) > 20 * 36e5, 'Do a workout today', 'Any of your days counts', x => [x.sess.length, 1]],
    ['sets', x => gym() && x.before.length > 2, 'Tick 12 sets', 'In one workout or two', x => [x.sets, 12]],
    ['beat', x => gym() && x.before.length > 4, 'Beat last time on one exercise', 'One more rep is enough', x => [x.all.some(s => (s.items || []).some(i => { const p = x.before.find(q => (q.items || []).some(z => z.ex === i.ex && topOf(z) > 0)), z = p && p.items.find(z => z.ex === i.ex); return z && topOf(i) > topOf(z); })) ? 1 : 0, 1]],
    ['old', x => gym() && [...x.last.values()].some(t => x.now - t > 21 * DAY), 'Bring back an old exercise', 'One you haven’t done for three weeks', x => [[...x.exs].some(e => x.last.has(e) && x.t0 - x.last.get(e) > 21 * DAY) ? 1 : 0, 1]],
    ['new', x => gym() && x.before.length > 7, 'Try an exercise that’s new to you', 'The Library has over 500', x => [[...x.exs].some(e => !x.last.has(e)) ? 1 : 0, 1]],
    ['group', x => gym() && x.weekG.size > 0 && x.weekG.size < 7, 'Train something you haven’t this week', 'A body part that has had a rest', x => [[...x.exs].some(e => x.grp(e) && !x.weekG.has(x.grp(e))) ? 1 : 0, 1]],
    ['walk', () => true, 'Move for 20 minutes', 'A walk, a run, a ride: add it to today', x => [(S.data.sports || []).some(s => s.t >= x.t0 && s.t < x.t0 + DAY && (!(s.ms > 0) || s.ms >= 19 * 6e4)) || x.all.some(s => (s.items || []).some(i => x.grp(i.ex) === 'Cardio' && (i.sets || []).some(q => q.done && +q.w >= 19))) ? 1 : 0, 1]],
    ['note', x => gym() && x.before.length > 2, 'Write a line about your workout', 'How it went, for next time', x => [x.sess.some(s => String(s.note || '').trim()) || x.sess.some(s => (s.items || []).some(i => String(i.note || '').trim())) ? 1 : 0, 1]],
    ['hue', () => gym() && S.data.days.length > 0 && S.data.days.every(d => d.hue == null), 'Give a workout day a colour', 'Settings → Fun mode', () => [S.data.days.some(d => d.hue != null) ? 1 : 0, 1]],
    ['three', () => food(), 'Log all three main meals', 'Breakfast, lunch and dinner', x => [new Set(x.fd.map(f => f.meal).filter(m => /^[bld]$/.test(m))).size, 3]],
    ['bfast', x => food() && new Date(x.now).getHours() < 12, 'Log your breakfast', 'Typed, said or a photo', x => [x.fd.some(f => f.meal === 'b') ? 1 : 0, 1]],
    ['pic', () => food(), 'Log a meal with a photo', 'GymDay reads what’s on the plate', x => [x.fd.some(f => f.src === 'ai' || f.pic) ? 1 : 0, 1]],
    ['fresh', x => food() && (S.data.food || []).length > 20, 'Log a food you’ve never logged', 'Something new on your plate', x => { const old = new Set(); (S.data.food || []).forEach(f => { if (f.t < x.t0) String(f.name).toLowerCase().split(/,\s*/).forEach(n => old.add(n.replace(/^[\d./½¼¾ ]+/, '').trim())); }); return [x.fd.some(f => String(f.name).toLowerCase().split(/,\s*/).some(n => { n = n.replace(/^[\d./½¼¾ ]+/, '').trim(); return n && !old.has(n); })) ? 1 : 0, 1]; }],
    ['fruit', () => food(), 'Eat a fruit and log it', 'Any fruit you like', x => [x.fd.some(f => FRUIT.test(f.name)) ? 1 : 0, 1]],
    ['veg', () => food(), 'Have a vegetable with lunch or dinner', 'And log it', x => [x.fd.some(f => /^(l|d)$/.test(f.meal) && VEG.test(f.name)) ? 1 : 0, 1]],
    ['prot', () => { const T = food() && window.Food && window.Food.targets ? window.Food.targets(day0(Date.now())) : null; return !!(T && T.p > 0); }, 'Reach your protein target', 'All of today’s meals together', x => { const T = window.Food.targets(x.t0) || {}; return [Math.round(x.fd.reduce((n, f) => n + (+f.p || 0), 0)), Math.round(T.p || 0)]; }],
  ];
  // which quest today, and whether it was done or put away: kept on this phone (S.meta), not with the settings. Those go to the other phones as a whole, the newest one
  // wins, and a quest that writes itself when Today opens must never take a setting changed elsewhere back
  const Q = () => (S.meta.quest8 && typeof S.meta.quest8 === 'object' ? S.meta.quest8 : {}), putQ = o => { S.meta.quest8 = Object.assign({}, Q(), o); S.saveMeta(); };
  /** Today's quest: one a day, not one of the last seven days. */
  function quest(now) {
    if (!F.on()) return null; now = now || Date.now(); const k = keyOf(now), f = Q(), x = facts(now); let q = f.q && f.q.d === k ? f.q : null;
    if (!q) { const seen = new Set((f.qh || []).slice(-7)), l = QUESTS.filter(z => !seen.has(z[0]) && z[1](x) && !(z[4](x)[0] >= z[4](x)[1])).sort((a, b) => hash(k + a[0]) - hash(k + b[0])); if (!l.length) return null; q = { d: k, id: l[0][0] }; putQ({ q, qh: (f.qh || []).concat(q.id).slice(-7) }); }
    const z = QUESTS.find(y => y[0] === q.id); if (!z) return null; let p = [0, 1]; try { p = z[4](x); } catch (e) { /* not there yet */ } const done = q.ok || p[0] >= p[1]; return { id: q.id, t: z[2], s: z[3], have: Math.min(p[0], p[1]), want: p[1], done, off: !!q.x, fresh: done && !q.ok };
  }
  function questCard() {
    const q = quest(); if (!q || q.off) return ''; if (q.fresh) setTimeout(() => { const f = Q(); if (f.q && !f.q.ok) { putQ({ q: Object.assign({}, f.q, { ok: 1 }) }); if (window.FunFx178) { window.FunFx178.buzz('finish'); window.FunFx178.sound('level'); } } }, 0);
    return `<section class="card qu8${q.done ? ' ok' : ''}" id="quest8" aria-label="Today’s quest">${palOn() ? `<span class="qu8-p" aria-hidden="true">${pal(q.done ? 'flex' : 'wave')}</span>` : `<span class="f8-i">${ic(q.done ? 'check' : 'sparkles', 24, 2)}</span>`}<div class="grow"><span class="qu8-k">${q.done ? 'Quest done' : 'Today’s quest'}</span><b>${q.t}</b><span class="f8-s">${q.done ? 'Nice. The next one comes tomorrow' : q.want > 1 && q.have > 0 ? `${q.have} of ${q.want}` : q.s}</span>${!q.done && q.want > 1 && q.have > 0 ? bar(q.have, 0, q.want) : ''}</div><button type="button" class="n-ib" data-act="quX" aria-label="${q.done ? 'Close' : 'Not today'}">${ic('close', 20, 2)}</button></section>`;
  }
  ACT.quX = () => { const f = Q(); if (f.q) putQ({ q: Object.assign({}, f.q, { x: 1 }) }); A.rerender(); };

  // ---------------- livelier words (78) ----------------
  const pick = (l, salt) => l[hash(keyOf(Date.now()) + salt) % l.length], who = () => { const m = /, (.+)$/.exec(greet0 ? greet0() : ''); return m ? ', ' + m[1] : ''; };
  const HELLO = { m: ['Good morning{n}', 'Morning{n}', 'New day{n}', 'Rise and shine{n}', 'Hello{n}', 'Fresh start{n}'], a: ['Good afternoon{n}', 'Afternoon{n}', 'Hello{n}', 'Halfway there{n}', 'Hey{n}', 'Still going{n}'], e: ['Good evening{n}', 'Evening{n}', 'Hello{n}', 'Hey{n}', 'Nice to see you{n}', 'Home stretch{n}'], n: ['Hello{n}', 'Late one{n}', 'Good evening{n}', 'Hey{n}'] };
  const DONE = ['done', 'smashed', 'crushed', 'in the bag', 'nailed', 'ticked off', 'done and dusted', 'complete'];
  const greet0 = A.homeBits && A.homeBits.greeting; if (greet0) A.homeBits.greeting = function () { if (!F.on()) return greet0.apply(this, arguments); const h = new Date().getHours(); return pick(HELLO[h >= 5 && h < 12 ? 'm' : h >= 12 && h < 17 ? 'a' : h >= 17 && h < 23 ? 'e' : 'n'], 'hi').replace('{n}', who()); };
  const done = s => (F.on() ? DONE[hash(String((s && s.id) || '')) % DONE.length] : 'done');
  // an empty page has the companion asleep on it instead of the little picture
  const nap = () => { if (!palOn()) return; document.querySelectorAll('#view .empty > .big').forEach(e => { if (!e.dataset.pal) { e.dataset.pal = '1'; e.innerHTML = pal('doze'); e.classList.add('nap8'); } }); };
  { const a0 = A.afterRender; A.afterRender = function () { const r = a0 ? a0.apply(this, arguments) : undefined; try { nap(); } catch (e) { /* only a picture */ } return r; }; }

  F.part(() => `<div class="card f8-card"><h2>On Today and Progress</h2><label class="row f8-row"><span class="f8-pal" aria-hidden="true">${pal('idle') || ic('sparkles', 24, 2)}</span><span class="grow"><b>Companion</b><span class="f8-s">On Today, in big moments, on empty pages</span></span><input type="checkbox" data-bind="f8Pal" ${F.get().pal !== 0 ? 'checked' : ''}></label>${F.row('l8Open', 'trending-up', `Level ${levelOf(points()).k + 1}: ${levelOf(points()).name}`, 'Your points, and your plant')}</div>`);
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'f8Pal') { F.put({ pal: t.checked ? null : 0 }); F.redo(); } });
  window.FunPlay178 = { pal, palOn, plant, weeks, stageOf, STAGE, points, ptsOf, levelOf, levelUp, LEVELS, growCard, quest, questCard, QUESTS, facts, done, DONE, HELLO, hash };
})();
