/* GymDay 1.51 · Eating pattern (eatpat.js).
   A page that describes when you eat, from the times kept with each food (Food → Meal times → Eating pattern): the usual
   first and last meal, meals and snacks in a day, how the day's energy and protein fall across morning, afternoon, evening
   and late night, the last seven days' meal times, how steady the main meals' times are, and food after workouts.
   It describes; it sets no targets. There are no fasting timers, stages or goals, no hours-without-food, and nothing
   ranks or praises eating less. A time GymDay guessed (a meal's usual hour) is "about": it is left out of the usual
   times and drawn as a ring. Everything is worked out on the phone. Switch: Settings → More features → Food → Meal times. */
(function () {
  const A = window.App, S = window.Store;
  if (!A) return;
  const { esc, ACT, VIEWS } = A, D = S.data, DAYS = 21;
  const F = () => window.Food, C = () => window.Calories;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const on = () => D.settings.mealTimes !== false;
  const mins = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
  const late = m => (m < 240 ? m + 1440 : m);                        // 1 am belongs to the night before
  const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const clock = m => A.clockOf(Math.floor((((Math.round(m) % 1440) + 1440) % 1440) / 60), Math.round(m) % 60, 12);
  const span = m => { m = Math.round(m / 5) * 5; return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`; };
  const PARTS = [['Morning', 240, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1260], ['Late night', 1260, 1680]];
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MEALN = { b: 'Breakfast', ms: 'Morning snack', l: 'Lunch', es: 'Evening snack', d: 'Dinner' };

  // the last three weeks' days that have food, each with its times of eating
  function days() {
    const Fd = F(), Cl = C(); if (!Fd || !Cl || !Fd.occasions || !Cl.dayOf) return [];
    const out = []; let t0 = Cl.foodToday ? Cl.foodToday() : new Date().setHours(0, 0, 0, 0);
    for (let i = 0; i < DAYS; i++) {
      const d = Cl.dayOf(t0); if (d.food.length) { const oc = Fd.occasions(d.food); if (oc.length) out.push({ t0, oc }); }
      t0 = Cl.prevDay ? Cl.prevDay(t0) : t0 - 86400000;
    }
    return out;
  }
  function stats() {
    const ds = days(), s = { ds, n: ds.length };
    if (ds.length < 3) return s;
    // the usual first and last meal: only from days whose first (last) time of eating is a known time
    const first = ds.filter(d => d.oc[0].known).map(d => mins(d.oc[0].t)), last = ds.filter(d => d.oc[d.oc.length - 1].known).map(d => late(mins(d.oc[d.oc.length - 1].t)));
    s.first = first.length >= 3 ? med(first) : null; s.last = last.length >= 3 ? med(last) : null; s.timed = Math.min(first.length, last.length);
    s.meals = Math.round(med(ds.map(d => d.oc.filter(o => o.kind === 'meal').length))); s.snacks = Math.round(med(ds.map(d => d.oc.filter(o => o.kind !== 'meal').length)));
    // how the energy and protein fall over the day
    let k = 0, p = 0; const parts = PARTS.map(x => ({ name: x[0], kcal: 0, p: 0 })), byMeal = {};
    for (const d of ds) for (const o of d.oc) {
      const m = late(mins(o.t)), i = Math.max(0, PARTS.findIndex(x => m >= x[1] && m < x[2])), kc = Math.max(0, o.kcal), pr = Math.max(0, o.p);
      parts[i].kcal += kc; parts[i].p += pr; k += kc; p += pr;
      (byMeal[o.meal] = byMeal[o.meal] || { kcal: 0, p: 0 }).p += pr; byMeal[o.meal].kcal += kc;
    }
    s.parts = parts.map(x => ({ name: x.name, e: k > 0 ? x.kcal / k * 100 : 0, p: p > 0 ? x.p / p * 100 : 0 })); s.kcal = k; s.p = p; s.byMeal = byMeal;
    // how steady the main meals' times are: the middle time, and how far a usual day is from it
    s.steady = ['b', 'l', 'd'].map(mk => {
      const ts = ds.map(d => d.oc.find(o => o.known && o.meal === mk)).filter(Boolean).map(o => late(mins(o.t))); if (ts.length < 4) return null;
      const m = med(ts), dev = med(ts.map(t => Math.abs(t - m))); return { meal: mk, at: m, dev, n: ts.length };
    }).filter(Boolean);
    // food after workouts: the foods with a known time in the two hours after a workout ended
    const t1 = ds[0].t0 + 2 * 86400000, tA = ds[ds.length - 1].t0, all = ds.flatMap(d => d.oc).filter(o => o.known);
    const ws = (D.sessions || []).filter(w => w.end && w.end >= tA && w.end < t1 && ds.some(d => w.end >= d.t0 && w.end < d.t0 + 28 * 3600000 && d.oc.some(o => o.known)));
    const after = ws.map(w => { const l = all.filter(o => o.t >= w.end - 5 * 60000 && o.t <= w.end + 2 * 3600000); return l.length ? l.reduce((a, o) => a + Math.max(0, o.p), 0) : null; });
    s.wk = { n: ws.length, ate: after.filter(x => x != null).length, p: med(after.filter(x => x != null)) };
    return s;
  }
  // one plain line about the pattern (never advice to eat less, never about going without food)
  function line(s) {
    if (!(s.p > 0)) return '';
    const top = Object.keys(s.byMeal).map(k => [k, s.byMeal[k].p / s.p * 100]).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 45) return `${MEALN[top[0]] || 'One meal'} has ${Math.round(top[1])}% of your usual protein.`;
    const big = s.parts.filter(x => x.p >= 20).length;
    if (big >= 3) return 'Your protein is spread across the day.';
    const tp = s.parts.slice().sort((a, b) => b.e - a.e)[0];
    return tp && tp.e >= 40 ? `${tp.name} has ${Math.round(tp.e)}% of your usual energy.` : '';
  }
  // the last seven days: a dot for each time of eating (a ring for a time GymDay guessed)
  function grid(s) {
    const Cl = C(), cols = []; let t0 = Cl.foodToday ? Cl.foodToday() : new Date().setHours(0, 0, 0, 0);
    for (let i = 0; i < 7; i++) { cols.unshift({ t0, oc: (s.ds.find(d => d.t0 === t0) || { oc: [] }).oc }); t0 = Cl.prevDay ? Cl.prevDay(t0) : t0 - 86400000; }
    const ms = cols.flatMap(c => c.oc.map(o => late(mins(o.t)))), lo = Math.min(420, ...ms.map(m => m - 40)), hi = Math.max(1290, ...ms.map(m => m + 40));
    const W = 320, H = 150, L = 46, R = 8, T = 8, B = 22, cw = (W - L - R) / 7, y = m => T + (m - lo) / (hi - lo) * (H - T - B);
    const ticks = [[480, '8 am'], [840, '2 pm'], [1200, '8 pm']].filter(t => t[0] >= lo && t[0] <= hi);
    const said = cols.map(c => `${WD[new Date(c.t0).getDay()]}: ${c.oc.length ? c.oc.map(o => (o.known ? '' : 'about ') + A.fmtClock(o.t, 12)).join(', ') : 'nothing logged'}`).join('. ');
    return `<svg class="ep-grid" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Meal times in the last 7 days. ' + said)}">
      ${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t[0]).toFixed(1)}" y2="${y(t[0]).toFixed(1)}" class="ep-gl"/><text x="0" y="${(y(t[0]) + 4).toFixed(1)}" class="ep-gt">${t[1]}</text>`).join('')}
      ${cols.map((c, i) => { const x = L + cw * (i + 0.5), today = i === 6; return `<text x="${x.toFixed(1)}" y="${H - 5}" text-anchor="middle" class="ep-gt${today ? ' ep-gt1' : ''}">${'SMTWTFS'[new Date(c.t0).getDay()]}</text>` + c.oc.map(o => `<circle cx="${x.toFixed(1)}" cy="${y(late(mins(o.t))).toFixed(1)}" r="4.5" class="${o.known ? 'ep-dot' : 'ep-dot ep-dot0'}"/>`).join(''); }).join('')}</svg>`;
  }
  // 1.52: the last seven days as one timeline each: a dot for each time of eating, coloured by meal (breakfast, lunch, dinner;
  // snacks grey), bigger for more calories, a ring for a time GymDay guessed. A day opens its times and foods.
  const CAT = { b: 'b', l: 'l', d: 'd' }, CATN = { b: 'Breakfast', l: 'Lunch', d: 'Dinner', s: 'Snack' };
  const hr = m => { const h = Math.floor(((m % 1440) + 1440) % 1440 / 60); return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); };
  const week = s => { const Cl = C(), out = []; let t0 = Cl.foodToday ? Cl.foodToday() : new Date().setHours(0, 0, 0, 0);
    for (let i = 0; i < 7; i++) { out.unshift({ t0, oc: (s.ds.find(d => d.t0 === t0) || { oc: [] }).oc, today: i === 0 }); t0 = Cl.prevDay ? Cl.prevDay(t0) : t0 - 86400000; } return out; };
  const said = o => `${(o.known ? '' : 'about ') + A.fmtClock(o.t, 12)} ${(MEALN[o.meal] || 'Snack').toLowerCase()}${o.kcal > 0 ? ', ' + n0(o.kcal) + ' kcal' : ''}`;
  function timeline(s) {
    const days = week(s), ms = days.flatMap(c => c.oc.map(o => late(mins(o.t))));
    const lo = Math.floor(Math.min(360, ...ms.map(m => m - 30)) / 180) * 180, hi = Math.ceil(Math.max(1440, ...ms.map(m => m + 30)) / 180) * 180;
    const x = m => ((m - lo) / (hi - lo) * 100).toFixed(2), kmax = Math.max(1, ...days.flatMap(c => c.oc.map(o => o.kcal || 0)));
    const ticks = []; for (let m = lo + 180; m < hi; m += 180) ticks.push(m);
    const grid = ticks.map(m => `<i class="ep-tl-g" style="left:${x(m)}%"></i>`).join('');
    const labs = []; for (let m = lo; m <= hi; m += 180) if (m % 360 === 0) labs.push(`<span class="ep-tl-l" style="left:${x(m)}%">${hr(m)}</span>`);
    const rows = days.map(c => {
      const d = new Date(c.t0), wd = c.today ? 'Today' : WD[d.getDay()].slice(0, 3);
      const dots = c.oc.map(o => { const k = CAT[o.meal] || 's', dia = Math.round(8 + 8 * Math.sqrt(Math.max(0, o.kcal || 0) / kmax)); return `<i class="ep-m m-${k}${o.known ? '' : ' g'}" style="left:${x(late(mins(o.t)))}%;--d:${dia}px"></i>`; }).join('');
      const lab = `${c.today ? 'Today' : WD[d.getDay()]} ${d.getDate()}: ${c.oc.length ? c.oc.map(said).join('; ') : 'nothing logged'}`;
      return `<button class="ep-tl-r${c.today ? ' now' : ''}" data-act="epDay" data-t="${c.t0}" aria-label="${esc(lab)}"><span class="ep-tl-d"><b>${wd}</b><small>${d.getDate()}</small></span><span class="ep-tl-tk">${c.oc.length ? `<span class="ep-tl-in">${grid}${dots}</span>` : '<em>Nothing logged</em>'}</span></button>`;
    }).join('');
    const used = new Set(days.flatMap(c => c.oc.map(o => CAT[o.meal] || 's'))), guess = days.some(c => c.oc.some(o => !o.known));
    const leg = ['b', 'l', 'd', 's'].filter(k => used.has(k)).map(k => `<span><i class="ep-m m-${k}"></i>${CATN[k]}</span>`).join('') + (guess ? `<span><i class="ep-m m-s g"></i>Time GymDay guessed</span>` : '');
    return `<div class="ep-tl" role="group" aria-label="Meal times in the last 7 days"><div class="ep-tl-ax" aria-hidden="true"><span></span><span class="ep-tl-tk"><span class="ep-tl-in">${labs.join('')}</span></span></div>${rows}</div>
      <div class="ep-tl-leg" aria-hidden="true">${leg}</div><p class="xs dim ep-n">A bigger dot is more calories. Tap a day to see its times and foods.</p>`;
  }
  ACT.epDay = el => {
    const t0 = +el.dataset.t, s = stats(), c = week(s).find(x => x.t0 === t0); if (!c) return;
    const d = new Date(t0), title = (c.today ? 'Today, ' : WD[d.getDay()] + ', ') + d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' });
    const rows = c.oc.map(o => { const k = CAT[o.meal] || 's'; return `<div class="ep-dl"><i class="ep-m m-${k}${o.known ? '' : ' g'}"></i><div class="grow"><div><b>${o.known ? '' : 'about '}${A.fmtClock(o.t, 12)}</b> · ${esc(MEALN[o.meal] || 'Snack')}${o.kcal > 0 ? ` <span class="muted">· ${n0(o.kcal)} kcal${o.p > 0 ? ' · ' + n0(o.p) + ' g protein' : ''}</span>` : ''}</div>${o.names && o.names.length ? `<div class="xs muted">${esc(o.names.slice(0, 4).join(', '))}${o.names.length > 4 ? ` and ${o.names.length - 4} more` : ''}</div>` : ''}${o.known ? '' : '<div class="xs dim">GymDay guessed this time from the meal. Open the food to set when you ate it.</div>'}</div></div>`; }).join('');
    A.openSheet(`<h2>${esc(title)}</h2>${rows || '<p class="muted">Nothing logged on this day.</p>'}<div class="row mt16"><button class="btn grow" data-act="closeSheet">Close</button><button class="btn primary grow" data-act="epFood" data-t="${t0}">Open this day’s food</button></div>`);
  };
  ACT.epFood = el => { A.closeSheet(); const t = +el.dataset.t; A.setRoot('calories'); if (A.ACT.kcDay) A.ACT.kcDay({ dataset: { t } }); };
  const bar = v => `<div class="ep-track"><i style="width:${Math.max(v > 0 ? 2 : 0, Math.min(100, v)).toFixed(1)}%"></i></div>`;
  VIEWS.eatPattern = {
    html() {
      const top = `<div class="top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Eating pattern</h1><div class="sub">Last 3 weeks, from the times on your food</div></div></div>`;
      if (!on()) return top + `<div class="empty"><p>Meal times are switched off.</p><p class="small muted mt8">Settings → More features → Food → Meal times.</p><div class="mt12"><button class="btn primary" data-act="setGo" data-p="extras">Open More features</button></div></div>`;
      const s = stats();
      if (s.n < 3) return top + `<div class="empty"><div class="big">🕒</div><p>Not enough days yet.</p><p class="small muted mt8">Your pattern shows after food is logged on 3 days${s.n ? ` (${s.n} so far)` : ''}. Each food keeps the time you ate it: Now, 30 min ago, 1 hr ago, or a time you choose.</p><div class="mt12"><button class="btn primary" data-act="kcAddHome">Add food</button></div></div>`;
      const mx = Math.max(1, ...s.parts.map(x => Math.max(x.e, x.p))), sc = v => v / mx * 100;
      let h = top + `<div class="card ep-card" id="epUsual"><div class="k2">Usual times</div><div class="ep-3">
          <div><div class="ep-v">${s.first != null ? clock(s.first) : '–'}</div><div class="ep-k">First meal</div></div>
          <div><div class="ep-v">${s.last != null ? clock(s.last) : '–'}</div><div class="ep-k">Last meal</div></div>
          <div><div class="ep-v">${s.meals} + ${s.snacks}</div><div class="ep-k">Meals + snacks</div></div></div>
          <p class="xs dim ep-n">${s.first == null || s.last == null ? 'The times fill in once 3 days have foods with a known time. ' : ''}From ${s.n} day${s.n === 1 ? '' : 's'} with food logged. The middle value, so one odd day doesn’t move it.</p></div>`;
      h += `<div class="card ep-card" id="epDist"><div class="row"><div class="k2 grow">Across the day</div><div class="ep-leg" aria-hidden="true"><span><i class="ep-ke"></i>Energy</span><span><i class="ep-kp"></i>Protein</span></div></div>
          ${s.parts.map(x => `<div class="ep-row" role="group" aria-label="${x.name}: ${Math.round(x.e)}% of energy, ${Math.round(x.p)}% of protein"><div class="ep-rn">${x.name}</div><div class="ep-bars"><div class="ep-b ep-be">${bar(sc(x.e))}<span>${Math.round(x.e)}%</span></div><div class="ep-b ep-bp">${bar(sc(x.p))}<span>${Math.round(x.p)}%</span></div></div></div>`).join('')}
          <p class="xs dim ep-n">Each bar is that part’s share of everything logged in these days. Morning is before noon, afternoon to 5 pm, evening to 9 pm.</p></div>`;
      if (window.__v152 !== false) h += `<div class="card ep-card" id="epWeek"><div class="row"><div class="k2 grow">Meal times by day</div><div class="xs muted">Last 7 days</div></div>${timeline(s)}</div>`;
      else h += `<div class="card ep-card" id="epWeek"><div class="row"><div class="k2 grow">Meal times by day</div><div class="xs muted">Last 7 days</div></div>${grid(s)}<p class="xs dim ep-n"><i class="ep-kd"></i> the time you ate &nbsp; <i class="ep-kd ep-kd0"></i> a time GymDay guessed (change it on the food)</p></div>`;
      if (s.steady.length) h += `<div class="card ep-card" id="epSteady"><div class="k2">How regular</div>${s.steady.map(x => `<div class="ep-st"><div class="grow"><b>${MEALN[x.meal]}</b><div class="xs muted">usually around ${clock(x.at)}</div></div><div class="right small">${x.dev < 8 ? 'the same time most days' : 'give or take ' + span(x.dev)}</div></div>`).join('')}<p class="xs dim ep-n">From days with a known time for that meal.</p></div>`;
      h += `<div class="card ep-card" id="epAfter"><div class="k2">After workouts</div>${s.wk.n >= 3 ? `<p class="small" style="margin:6px 0 0">After <b>${s.wk.ate} of ${s.wk.n}</b> workouts, food was logged within 2 hours${s.wk.ate && s.wk.p != null ? `, with about <b>${n0(s.wk.p)} g</b> of protein` : ''}.</p>` : `<p class="small muted" style="margin:6px 0 0">This fills in after 3 workouts on days with timed food.</p>`}</div>`;
      const ln = line(s);
      if (ln) h += `<p class="ep-line" id="epLine">${esc(ln)}</p>`;
      h += `<p class="xs dim" style="text-align:center;margin:14px 8px 0">This page describes what you logged. It sets no targets, and nothing here leaves your phone.</p><div style="text-align:center"><button class="kc-lk" data-act="epWhy">What research says about meal timing, with sources</button></div>`;
      return h;
    }
  };
  const SRC = [['International Society of Sports Nutrition: nutrient timing (2017)', 'https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0189-4'], ['International Society of Sports Nutrition: protein and exercise (2017)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153']];
  ACT.epWhy = () => A.openSheet(`<h2>What research says</h2>
    <ul class="ep-ul"><li>How many times a day you eat makes little difference to weight or muscle when the day’s total is the same.</li>
    <li>In studies of adults who train, protein spread over the day (about 20 to 40 g every three to four hours) and some protein in the two hours after training supported muscle.</li>
    <li>These studies are of healthy adults who exercise. They are information, not targets. If you are under 18, or pregnant, or have a health condition, eat regular meals and ask a doctor or dietitian before changing how you eat.</li></ul>
    ${srcRows('time') || '<div class="sp-sub">Sources</div>' + SRC.map((x, i) => `<button class="list-item tap ep-src" data-act="epSrc" data-i="${i}"><div class="grow small">${esc(x[0])}</div><div class="accent">↗</div></button>`).join('')}
    <div class="row mt16"><button class="btn grow" data-act="closeSheet">Close</button></div>`);
  ACT.epSrc = el => { const x = SRC[+el.dataset.i]; if (!x) return; if (S.isAndroid && window.Android && window.Android.openUrl) window.Android.openUrl(x[1]); else window.open(x[1], '_blank'); };
  // Settings → More features → Food
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (window.Calories && window.Calories.on && window.Calories.on() && window.__calm !== false && window.__typeAdd !== false ? `<div class="row" style="padding:6px 0"><div class="grow">Meal times<div class="xs dim">The day’s meal times on the Food page, and the Eating pattern page</div></div><input type="checkbox" data-bind="optMealTimes" ${on() ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'optMealTimes') return; D.settings.mealTimes = t.checked; S.save(true); window.toast(t.checked ? 'Meal times are shown' : 'Meal times are hidden'); });
  window.EatPattern = { stats, days, line, on, timeline };
})();
