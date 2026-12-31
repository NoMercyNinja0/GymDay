/* GymDay 1.75 (113): type your sets, or a whole workout. "60 x 8, 8, 6" is three sets; "3 x 8 @ 60" and "60 x 8 x 3" too; "60 x 8, 62.5 x 6";
   "bw x 12, 10"; for a whole workout one exercise a line, its name first ("bench 60 x 8, 8, 6"). What was understood is shown before
   anything is added; a line that can't be read says so. No AI. Off: window.__typed175 = false. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !A.sxKit || !N || !N.on() || window.__typed175 === false) return;
  const { ACT, esc } = A, D = S.data, K = A.sxKit, { ic } = N, $ = s => document.querySelector(s), toast = m => window.toast(m), on = () => window.__typed175 !== false && window.__calm !== false;
  const num = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; }, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, r1 = v => Math.round(v * 10) / 10, unit = () => A.unit();

  // ---------------------------------------------------------------- the words: { sets: [{ w, r }] } or { err }
  const tidy = t => String(t || '').toLowerCase().replace(/[×✕✖*]/g, 'x').replace(/[–—]/g, '-').replace(/\b(kgs?|kilos?|kilograms?)\b/g, 'kg').replace(/\b(lbs?|pounds?)\b/g, 'lb').replace(/(\d)\s*(kg|lb)\b/g, '$1 $2 ').replace(/\bbody ?weight\b|\bbw\b/g, 'bw').replace(/\breps?\b|\beach (hand|side|arm|leg)\b|\bfor\b/g, ' ').replace(/\bat\b/g, '@').replace(/\s*@\s*/g, ' @ ').replace(/(\d)\s*x\s*(?=[\d.])/g, '$1 x ').replace(/\s+/g, ' ').trim();
  const conv = (w, u) => (!u || u === unit() ? w : u === 'lb' ? r1(w / 2.20462) : r1(w * 2.20462)), okW = w => w >= 0 && w <= 1500, okR = r => r >= 1 && r <= 500 && r % 1 === 0, okN = n => n >= 1 && n <= 20 && n % 1 === 0;
  // 1.78: a run, a ride, a swim: "5 km 30 min", "5.2 km in 31:30, 148 bpm", "8 x 400 m 1:30", "1 h 10 min". A measure that is there already begins the next round
  const run = ex => !!(window.Cardio178 && window.Cardio178.is(ex));
  function parseRun(text, ex) {
    const t = String(text || '').toLowerCase().replace(/[×✕✖*]/g, 'x').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/^[:\-\s]+/, '').trim(); if (!t) return { err: 'empty' }; const deep = /^(500|100)$/.test(window.Cardio178.way(ex)[1] || ''), L = []; let z = null, i = 0;
    const next = k => { if (!z || k in z) { z = { n: 1 }; L.push(z); } return z; };
    while (i < t.length) {
      const s = t.slice(i); let m;
      if ((m = /^(?:[\s,;+·]+|(?:and|in|for|at|with|avg|average|about|of|on|the|a|did|i|ran|run|rode|swam|walked|then)\b)+/.exec(s))) { i += m[0].length; continue; }
      if ((m = /^(\d{1,2}) ?x ?(?=\d)/.exec(s)) && okN(+m[1])) { z = { n: +m[1] }; L.push(z); }
      else if ((m = /^(\d+(?:\.\d+)?) ?(km|kms|k|kilomet(?:er|re)s?|mi|miles?)(?![a-z])/.exec(s))) next('km').km = +m[1] * (/^mi/.test(m[2]) ? 1.60934 : 1);
      else if ((m = /^(\d+(?:\.\d+)?) ?(met(?:er|re)s?)(?![a-z])/.exec(s)) || ((m = /^(\d+) ?(m)(?![a-z])/.exec(s)) && (deep || +m[1] >= 100) && +m[1] >= 25)) next('km').km = +m[1] / 1000;
      else if ((m = /^(\d{2,3}) ?(?:bpm|beats?)(?![a-z])/.exec(s)) || (m = /^(?:hr|heart rate)[: ]*(\d{2,3})\b/.exec(s))) next('hr').hr = +m[1];
      else if ((m = /^(\d{1,4}) ?(?:kcals?|cals?|calories)(?![a-z])/.exec(s))) next('kc').kc = +m[1];
      else if ((m = /^(\d{1,2}):(\d{2}):(\d{2})\b/.exec(s))) next('w').w = +m[1] * 60 + +m[2] + +m[3] / 60;
      else if ((m = /^(\d{1,3}):(\d{2})\b/.exec(s))) next('w').w = +m[1] + +m[2] / 60;
      else if ((m = /^(\d+(?:\.\d+)?) ?(?:h|hrs?|hours?)(?![a-z])(?: ?(?:and )?(\d{1,2})(?: ?(?:m|mins?|minutes?)(?![a-z])|(?=$|[,;])))?/.exec(s))) next('w').w = +m[1] * 60 + (m[2] ? +m[2] : 0);
      else if ((m = /^(\d+(?:\.\d+)?) ?(?:m|mins?|minutes?)(?![a-z])(?: ?(?:and )?(\d{1,2}) ?(?:s|secs?|seconds?)(?![a-z]))?/.exec(s))) next('w').w = +m[1] + (m[2] ? +m[2] / 60 : 0);
      else if ((m = /^(\d+) ?(?:s|secs?|seconds?)(?![a-z])/.exec(s))) next('w').w = +m[1] / 60;
      else if ((m = /^(\d+(?:\.\d+)?)(?=$|[\s,;])/.exec(s))) next('w').w = +m[1];          // a number alone is minutes, as before
      else return { err: 'chunk', at: s.split(/[,;]/)[0].trim().slice(0, 24) };
      i += m[0].length;
    }
    const out = []; for (const q of L) { if (!(q.w > 0) && !(q.km > 0)) return { err: 'chunk', at: t.slice(0, 24) }; if (q.w > 1440 || q.km > 500 || (q.hr && (q.hr < 40 || q.hr > 230))) return { err: 'range', at: t.slice(0, 24) }; for (let k = 0; k < q.n; k++) { const o = { w: q.w > 0 ? Math.round(q.w * 10000) / 10000 : '', r: '' }; if (q.km > 0) { o.km = Math.round(q.km * 1000) / 1000; o.r = Math.round(o.km * 100) / 100; } if (q.hr) o.hr = q.hr; if (q.kc) o.kc = q.kc; o.cd = 1; out.push(o); } }
    return out.length && out.length <= 30 ? { sets: out } : { err: out.length ? 'many' : 'empty' };
  }
  function parse(text, ex) {
    if (run(ex)) return parseRun(text, ex);
    const time = !!ex && ex.track === 'time', bw = !!ex && ex.track === 'bw'; let t = tidy(text).replace(/^[:\-\s]+/, ''); if (!t) return { err: 'empty' }; const out = [];
    if (time) {          // "20 min", "1:30, 0:45", "60 s, 45 s": minutes, as the app keeps them
      for (const c of t.split(/\s*[,;+]\s*|\s+and\s+/).filter(Boolean)) { let m; const k = (m = /^(\d+) ?x ?(.+)$/.exec(c)) && okN(+m[1]) ? +m[1] : 1, v = k > 1 ? m[2] : c; m = /^(\d{1,3}):(\d{2})$/.exec(v); let w = m ? +m[1] + +m[2] / 60 : 0; if (!w && (m = /^([\d.]+) ?(s|secs?|seconds?)$/.exec(v))) w = +m[1] / 60; if (!w && (m = /^([\d.]+) ?(m|mins?|minutes?)?$/.exec(v))) w = !m[2] && A.isHold && A.isHold(ex) ? +m[1] / 60 : +m[1]; if (!(w > 0 && w <= 600)) return { err: 'chunk', at: c }; for (let i = 0; i < k; i++) out.push({ w: Math.round(w * 10000) / 10000, r: '' }); }
      return out.length && out.length <= 30 ? { sets: out } : { err: 'many' };
    }
    // "60 8 8 6", without any x: the weight, then the reps, when the first number can only be the weight
    { const m = bw ? null : /^(\d+(?:\.\d+)?)(?: (kg|lb))?((?:[ ,]+\d{1,2})+)$/.exec(t); if (m) { const w = num(m[1]), r = m[3].split(/[ ,]+/).filter(Boolean).map(Number), l = light(ex); if (r.every(q => q >= 1 && q <= 50) && r.length <= 30 && w > Math.max(...r) && (m[2] || m[1].includes('.') || (l > 0 && l < 1e9 ? w >= 0.4 * l : w >= 20)) && okW(conv(w, m[2]))) return { sets: r.map(q => ({ w: conv(w, m[2]), r: q })) }; } }
    t = t.replace(/(\d)\s+(?=(?:bw|[\d.]))/g, (m, d, i, s) => (/@ ?[\d.]*$/.test(s.slice(0, i + 1)) ? m : d + ', ')).replace(/\b(kg|lb) (?=\d+\b(?! ?(?:kg|lb|x)))/g, '$1 x ');          // "60 x 8 8 6", "60 kg 8, 8, 6"
    let w = null, u = '';
    for (let c of t.split(/\s*[,;\/]\s*|\s+and\s+/).filter(Boolean)) {
      let m, r = 0, n = 1; const plus = c[0] === '+'; if (plus) c = c.slice(1).trim();
      if ((m = /^(\d+) ?(?:sets? ?(?:of)?|x) ?(\d+) @ (bw|[\d.]+) ?(kg|lb)?$/.exec(c))) { n = +m[1]; r = +m[2]; w = m[3] === 'bw' ? '' : num(m[3]); u = m[4] || ''; }          // 3 x 8 @ 60
      else if ((m = /^(bw|[\d.]+) ?(kg|lb)? ?x ?(\d+)(?: ?x ?(\d+))?$/.exec(c))) {
        if (bw && !plus && m[1] !== 'bw' && !m[2] && !m[4] && +m[1] <= 6 && +m[1] % 1 === 0) { n = +m[1]; r = +m[3]; w = ''; }          // push-ups: 3 x 12 is three sets of 12; +10 x 8 is 10 kg added
        else if (!m[2] && !m[4] && m[1] !== 'bw' && !bw && +m[1] <= 6 && +m[1] % 1 === 0 && +m[3] >= 5 && light(ex) > +m[1] * 2) { n = +m[1]; r = +m[3]; w = ''; u = ''; }          // 3 x 12 with no weight: three sets, the weight is left to be typed
        else { w = m[1] === 'bw' ? '' : num(m[1]); u = m[2] || ''; r = +m[3]; n = m[4] ? +m[4] : 1; }
      }
      else if ((m = /^(\d+) ?sets? ?(?:of)? ?(\d+)$/.exec(c))) { n = +m[1]; r = +m[2]; if (w == null) w = ''; }
      else if ((m = /^(\d+)$/.exec(c)) && (w != null || bw)) { r = +m[1]; if (w == null) w = ''; }          // one more set at the same weight
      else return { err: (m = /^[\d.]+ ?(kg|lb)?$/.test(c)) && w == null ? 'reps' : 'chunk', at: c };
      const v = w === '' ? '' : conv(w, u); if ((v !== '' && !okW(v)) || !okR(r) || !okN(n)) return { err: 'range', at: c }; for (let i = 0; i < n; i++) out.push({ w: v === 0 && bw ? '' : v, r }); if (out.length > 30) return { err: 'many' };
    }
    return out.length ? { sets: out } : { err: 'empty' };
  }
  function light(ex) { const l = ex && S.lastFor(ex.id); const w = l ? Math.max(0, ...(l.all || l.sets || []).map(s => num(s.w))) : 0; return w || (ex ? 1e9 : 0); }          // the weight of last time; none known: 3 x 12 can't be 3 kg by itself
  // "bench 60 x 8, 8, 6": the name goes up to the first place from where the rest reads as sets
  function split(line) {
    const t = String(line || '').replace(/^\s*(?:\d+[.)]\s+|[-•*]\s+)/, '').trim(); if (!t) return null; const re = /(^|[\s:,\-])(?=(?:bw\b|body ?weight\b|\d))/gi; let m;
    while ((m = re.exec(t))) { const i = m.index + m[1].length; if (re.lastIndex === m.index) re.lastIndex++; const name = t.slice(0, i).replace(/[\s:,\-–—@]+$/, '').trim(); if ((name.match(/\p{L}/gu) || []).length < 2) continue; const ex = match(name), p = parse(t.slice(i), ex || null); if (p.sets) return { name, rest: t.slice(i), ex, p }; }
    const z = /^([^\d]*\p{L}[^\d]*?)[\s:,\-–—]*(\d.*)?$/u.exec(t), name = z ? z[1].trim() : t; return { name, rest: z && z[2] ? z[2] : '', ex: match(name), p: z && z[2] ? parse(z[2], match(name)) : { err: 'empty' } };
  }
  // the exercise that is meant: one of the person's own first ("row" is the row they do), then the whole list
  function match(name) {
    const G = window.Gym128; if (!G || !G.matchEx) return null; let q = G.toks(name); if (!q.length) return null; const k = q.join(' '), whole = S.allExercises().find(e => [e.name].concat(e.aka || []).some(n => G.toks(n).join(' ') === k)); if (whole) return whole; if (/^biceps? curl$/.test(k)) return G.matchEx('curl'); if (G.plain && G.plain(k)) return G.matchEx(name);
    const seen = {}, from = Date.now() - 180 * 864e5; for (const d of D.days) for (const i of d.items || []) seen[i.ex] = (seen[i.ex] || 0) + 2; for (const s of D.sessions) if ((s.start || 0) > from) for (const i of s.items) seen[i.ex] = (seen[i.ex] || 0) + 1;
    let best = null; for (const id of Object.keys(seen)) { const e = S.getEx(id); if (!e) continue; for (const n of [e.name].concat(e.aka || [])) { const t = G.toks(n); if (q.every(w => t.includes(w)) && (!best || seen[id] - t.length / 10 > best.k)) best = { e, k: seen[id] - t.length / 10 }; } } if (best) return best.e;
    return G.matchEx(name) || null;
  }
  const egOf = ex => (run(ex) ? (window.Cardio178.far(ex) ? (window.Cardio178.metres(ex) ? '1000 m 20 min' : '5 km 30 min') : '20 min') : ex && A.isHold && A.isHold(ex) ? '45, 40, 1:30' : ex && ex.track === 'time' ? '1:30, 0:45' : ex && ex.track === 'bw' ? '12, 10, 8' : '60 x 8, 8, 6');
  const why = (p, ex) => (p.err === 'chunk' ? `Can’t read “${esc(p.at)}”. Try ${egOf(ex)}` : p.err === 'range' ? `Check “${esc(p.at)}”` : p.err === 'empty' ? `Type the sets after it, like ${egOf(ex)}` : p.err === 'reps' ? 'Add the reps, like 60 x 8' : p.err === 'many' ? 'That is more than 30 sets' : 'Can’t read this');
  const words = (l, ex) => l.map(s => esc(K.setWords(s, ex)));
  // sets one under the other are told short: "60 kg × 8, 8, 6"
  function short(l, ex) { if (run(ex)) return l.map(s => [esc(K.setWords(s, ex)), s.hr ? `${s.hr} bpm` : '', s.kc ? `${s.kc} kcal` : ''].filter(Boolean).join(' · ')).join(', '); if (ex.track === 'time') return words(l, ex).join(', '); const o = []; for (const s of l) { const z = o[o.length - 1]; if (z && z.w === s.w) z.r.push(s.r); else o.push({ w: s.w, r: [s.r] }); } return o.map(z => (z.w === '' ? `${ex.track === 'bw' ? 'Bodyweight' : 'No weight yet'} × ${z.r.join(', ')}` : `${ex.track === 'bw' && !ex.assist ? '+' : ''}${K.fmtW(z.w)} ${unit()} × ${z.r.join(', ')}`)).join('; '); }

  // ---------------------------------------------------------------- into the workout (a set typed without its weight is filled in, not ticked)
  function put(it, sets, done, cs) {
    const ex = S.getEx(it.ex), kg = !!ex && !/^(bw|time)$/.test(ex.track || ''), now = Date.now(), at = K.exMs(it), free = it.sets.filter(s => !s.done && !s.kind); sets.forEach((s, i) => { let t = free[i]; if (!t) { t = { w: '', r: '', done: false }; it.sets.push(t); } t.w = s.w; t.r = s.r; for (const k of ['km', 'hr', 'hrx', 'kc', 'kk', 'hid', 'cd']) if (s[k]) t[k] = s[k]; else if (k !== 'cd') delete t[k]; if (s.cd) delete it.cd; delete t.wb; if (done && !(kg && t.w === '')) { t.done = true; if (cs === D.active) { t.t = now; t.at = at; t.ms = null; } } });
    if (cs === D.active) { if (done && it.sets.every(s => s.done)) { if (it.run) { it.ms = (it.ms || 0) + (now - it.run); it.run = null; } it.fin = true; it.finAt = now; } else { if (it.fin && it.sets.some(s => !s.done)) { it.fin = false; delete it.finAt; } if (done && !it.run && !cs.pauseAt) { for (const o of cs.items) if (o.run) { o.ms = (o.ms || 0) + (now - o.run); o.run = null; } it.run = now; } } it.open = true; it.skipped = false; }          // some sets left: it is the exercise in hand, as after a tick
  }
  const undo = (m, f) => (window.Motion && window.Motion.undoToast ? window.Motion.undoToast(m, f) : toast(m));
  let T = null;          // { i } one exercise of the workout on the screen, or { all } a whole workout; text, tick, lines
  const cs = () => A.curSession();
  function openOne(i) { const s = cs(), it = s && s.items[i], ex = it && S.getEx(it.ex); if (!ex) return; T = { i, ex, text: '', tick: 1, s }; sheet(); }
  function openAll() { T = { all: 1, text: '', tick: 1, picks: {} }; sheet(); }
  function sheet() {
    const t = T.ex && T.ex.track === 'time', b = T.ex && T.ex.track === 'bw', eg = T.all ? `bench 60 x 8, 8, 6\nlat pulldown 3 x 10 @ 45\npush ups 20, 15, 12${window.Cardio178 ? '\nrunning 5 km 30 min' : ''}` : egOf(T.ex);
    A.openSheet(`<h2>${T.all ? 'Type a workout' : 'Type your sets'}</h2><p class="small muted">${T.all ? `One exercise a line: its name, then its sets.${D.active ? ' They go into the workout that is running.' : ''}` : esc(T.ex.name)}</p>
      ${T.all ? `<textarea class="input ty5-in mt8" id="tyIn" rows="5" maxlength="2000" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="${esc(eg)}" aria-label="Your workout, one exercise a line"></textarea>` : `<input class="input ty5-in mt8" id="tyIn" type="text" maxlength="200" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(eg)}" aria-label="Your sets">`}
      <p class="ty5-n">${T.all || !(t || b) ? '60 8 8 6 works too. 60 x 8 x 3 and 3 x 8 @ 60 are three sets of 8. bw x 12 is bodyweight.' : b ? '3 x 12 is three sets of 12. +10 x 8, 6 is with 10 ' + unit() + ' added.' : run(T.ex) ? 'The time and the distance, like 5 km 30 min. 148 bpm goes with it.' : 'Minutes, or 1:30, or 45 s.'}</p>
      <div id="tyPv" aria-live="polite"></div><label class="ty5-t"><input type="checkbox" id="tyTick" ${T.tick ? 'checked' : ''}><span>They are done: tick them</span></label>
      <div class="row mt12"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary grow" id="tyGo" data-act="tyGo" disabled>Add</button></div>`, s => {
      const i = s.querySelector('#tyIn'); setTimeout(() => { try { i.focus(); } catch (e) { /* fine */ } }, 80); s.querySelector('.panel').addEventListener('input', e => { if (!T) return; if (e.target.id === 'tyIn') { T.text = e.target.value; if (T.all) { i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight + 2, 320) + 'px'; } paint(); } else if (e.target.dataset && e.target.dataset.ty) find(e.target); });
      s.querySelector('.panel').addEventListener('change', e => { if (T && e.target.id === 'tyTick') T.tick = e.target.checked ? 1 : 0; }); i.addEventListener('keydown', e => { if (e.key === 'Enter' && !T.all) { e.preventDefault(); ACT.tyGo(); } });
    }, () => { T = null; });
    paint();
  }
  function read() {
    if (!T.all) { const p = parse(T.text, T.ex); return T.text.trim() ? [{ ex: T.ex, p: hk(T.ex, p), k: 'one' }] : []; }
    return T.text.split('\n').filter(l => l.trim()).slice(0, 25).map(l => { const o = split(l) || { name: l, p: { err: 'empty' } }, k = o.name.toLowerCase(); if (T.picks[k]) { o.ex = S.getEx(T.picks[k]); if (o.rest) o.p = parse(o.rest, o.ex); } o.k = k; if (o.ex) o.p = hk(o.ex, o.p); return o; });
  }
  // 1.80: the watch has that run too (import180.js): its numbers in place of the typed ones, when somebody taps them
  const day8 = () => new Date().setHours(0, 0, 0, 0), watch8 = ex => (window.Import180 && run(ex) ? window.Import180.forEx(ex, day8(), Date.now()) : []);
  function hk(ex, p) { const x = T && T.hk && T.hk.ex === ex.id ? T.hk.x : null, f = x && x.f; if (!f || !p.sets) return p; const s = { w: Math.round(f.min * 10000) / 10000, r: f.km > 0 ? Math.round(f.km * 100) / 100 : '', cd: 1, hid: x.id }; if (f.km > 0) s.km = Math.round(f.km * 1000) / 1000; if (f.hr > 0) s.hr = Math.round(f.hr); if (f.hrx > 0) s.hrx = Math.round(f.hrx); if (f.kc > 0) { s.kc = Math.round(f.kc); if (f.kk) s.kk = f.kk; } return { sets: [s] }; }
  const row8 = ex => { const L = watch8(ex), on = T.hk && T.hk.ex === ex.id; if (!L.length && !on) return ''; const x = on ? T.hk.x : L[0], I = window.Import180; return `<button type="button" class="im80-r${on ? ' on' : ''}" data-act="tyHealth" data-ex="${esc(ex.id)}" data-id="${esc(x.id)}" aria-pressed="${!!on}">${ic('heart-pulse', 20, 2)}<span class="grow"><b>${on ? 'Your watch’s numbers are used' : `I see a ${esc(I.noun(x))} in your health data`}</b><small>${esc(I.line(x, ex))}</small></span><em>${on ? 'Undo' : 'Use it'}</em></button>`; };
  ACT.tyHealth = el => { if (!T) return; const id = el.dataset.id, x = window.Bring178 && window.Bring178.get(id); if (T.hk) { T.hk = null; paint(); return; } if (!x) return; window.Bring178.full(x).then(() => { if (!T) return; T.hk = { ex: el.dataset.ex, x }; paint(); }); };
  function paint() {
    const b = $('#tyPv'), g = $('#tyGo'); if (!b || !T) return; const l = T.lines = read(), good = l.filter(x => x.ex && x.p.sets), n = good.reduce((a, x) => a + x.p.sets.length, 0);
    b.innerHTML = l.map((x, i) => {
      if (x.ex && x.p.sets) return `<div class="ty5-l">${T.all ? A.thumb(x.ex) : ic('check', 20, 2.4)}<div class="grow">${T.all ? `<b>${esc(x.ex.name)}</b>` : ''}<span class="ty5-s">${run(x.ex) ? '' : `${plural(x.p.sets.length, 'set')}: `}${short(x.p.sets, x.ex)}</span></div>${T.all ? `<button class="n-link" data-act="tyOther" data-i="${i}" aria-label="${esc(x.ex.name)} is not the right exercise">Change</button>` : ''}</div>${(o8 => (o8 ? `<p class="ty5-o" role="note">${esc(o8)}</p>` : ''))(window.Odd && window.Odd.look ? window.Odd.look(x.ex, x.p.sets) : '')}${run(x.ex) ? row8(x.ex) : ''}`;          // (1.78: a number that looks like a slip, said under the line)
      return `<div class="ty5-l ty5-bad"><div class="grow"><b>${esc(x.ex ? x.ex.name : x.name)}</b><span class="ty5-s">${!x.ex ? 'No exercise called that. Pick it from the list:' : why(x.p, x.ex)}</span>${!x.ex ? pickHtml(i) : ''}</div></div>`;
    }).join('') + (T.open != null && l[T.open] && l[T.open].ex ? '' : '');
    const rn = good.filter(x => run(x.ex)), ns = n - rn.reduce((a, x) => a + x.p.sets.length, 0); if (g) { g.disabled = !n; g.textContent = ns ? `Add ${plural(ns, 'set')}${rn.length ? ' and the cardio' : ''}` : n ? 'Add it' : 'Add'; }
  }
  const pickHtml = i => `<input class="input mt8" data-ty="${i}" type="search" placeholder="Search exercises" autocomplete="off" aria-label="Search exercises"><div id="tyR${i}"></div>`;
  function find(inp) {
    const i = inp.dataset.ty, q = inp.value.trim().toLowerCase(), b = $('#tyR' + i); if (!b) return; const w = q.split(/\s+/).filter(Boolean);
    const r = q.length < 2 ? [] : S.allExercises().map(e => { const n = ` ${e.name} ${(e.aka || []).join(' ')} ${e.group || ''}`.toLowerCase(); return w.every(x => n.includes(x)) ? { e, k: (n.startsWith(' ' + w[0]) ? 0 : 1) * 100 + e.name.length } : null; }).filter(Boolean).sort((a, z) => a.k - z.k).slice(0, 6);
    b.innerHTML = r.map(x => `<button class="kc-alt" data-act="tyPick" data-i="${i}" data-id="${esc(x.e.id)}"><span class="grow">${esc(x.e.name)}</span><span class="xs muted">${esc(x.e.group || '')}</span></button>`).join('') || (q.length > 1 ? '<p class="xs muted mt4">Nothing found.</p>' : '');
  }
  ACT.tyPick = el => { const x = T && T.lines[+el.dataset.i]; if (!x) return; T.picks[x.k] = el.dataset.id; paint(); };
  ACT.tyOther = el => { const i = +el.dataset.i, l = el.closest('.ty5-l'); if (!l || l.querySelector('[data-ty]')) return; l.querySelector('.grow').insertAdjacentHTML('beforeend', pickHtml(i)); l.querySelector('input').focus(); };
  ACT.tySets = el => openOne(+el.dataset.i);
  ACT.tyWork = () => openAll();
  ACT.tyGo = () => {
    if (!T) return; const good = (T.lines || []).filter(x => x.ex && x.p.sets), n = good.reduce((a, x) => a + x.p.sets.length, 0); if (!n) return; const done = !!T.tick, C8 = window.Cardio178, nS = good.reduce((a, x) => a + (C8 && C8.is(x.ex) ? 0 : x.p.sets.length), 0);
    if (!T.all) {
      const s = T.s, i = T.i, it = s.items[i]; if (cs() !== s || !it) { A.closeSheet(); return; } const was = JSON.stringify(it); put(it, good[0].p.sets, done, s); S.save(true); A.closeSheet(); A.rerender();
      undo(nS ? `${plural(nS, 'set')} added` : 'Added', () => { if (cs() !== s || s.items[i] !== it) return; const o = JSON.parse(was); for (const k of Object.keys(it)) if (!(k in o)) delete it[k]; Object.assign(it, o); S.save(true); A.rerender(); }); return;
    }
    // the same exercise on two lines: its sets one after the other
    const by = []; for (const x of good) { const z = by.find(q => q.ex.id === x.ex.id); if (z) z.sets = z.sets.concat(x.p.sets); else by.push({ ex: x.ex, sets: x.p.sets.slice() }); }
    const run = D.active, had = run ? JSON.stringify(run.items) : ''; A.closeSheet();
    if (!run) { const items = by.map(x => ({ ex: x.ex.id, sets: String(x.sets.length), reps: '' })); A.startNow({ id: '', name: 'My workout', items: [] }, items, true); if (!D.active) return; D.active.items = by.map(x => ({ ex: x.ex.id, sets: [], skipped: false, ms: 0 })); }
    const a = D.active; for (const x of by) { let it = a.items.find(q => q.ex === x.ex.id && !q.skipped); if (!it) { it = { ex: x.ex.id, sets: [], skipped: false, ms: 0 }; a.items.push(it); } put(it, x.sets, done, a); if (by.length > 1) it.open = false; }
    S.save(true); if (A.top().name === 'session') A.rerender(); else A.go('session');
    undo(`${plural(by.length, 'exercise')}${nS ? `, ${plural(nS, 'set')}` : ''} added`, () => { if (D.active !== a) return; if (run) { a.items = JSON.parse(had); S.save(true); A.rerender(); } else { D.active = null; S.save(true); A.setRoot('workouts'); } });
  };
  window.Typed175 = { on, parse, split, short, put, why, egOf, open: openAll,
    btn: i => (on() ? `<button type="button" class="btn sm" data-act="tySets" data-i="${i}">${ic('edit', 20, 2)}<span>Type sets</span></button>` : ''), link: i => (on() ? `<button type="button" class="n-link" data-act="tySets" data-i="${i}">${ic('edit', 18, 2)}<span>Type sets</span></button>` : ''),
    end: () => (on() ? `<button type="button" class="n-link nadd" data-act="tyWork">${ic('edit', 19, 2)}<span>Type exercises</span></button>` : ''), foot: () => (on() ? `<button type="button" class="btn block nadd ty5-w" data-act="tyWork">${ic('edit', 20, 2)}<span>Type exercises</span></button>` : ''), row: () => (on() ? N.row('tyWork', 'edit', D.active ? 'Type exercises into it' : 'Type a workout', 'bench 60 x 8, 8, 6: one exercise a line') : '') };
})();
