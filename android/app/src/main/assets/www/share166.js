/* GymDay 1.66 · the pictures that leave the app (share166.js): one workout, a month, the year. The same look as the widgets and the
   notifications: dark blue glass with a soft light, the body figure with what was trained lit up, big calm numbers.
   A workout has two ways to be shown (the muscles, or every exercise), a month too (its days, or the lifts that went up).
   Drawn on a canvas in the picture's own small units (300 wide), so nothing here depends on the phone's screen. */
(function () {
  'use strict';
  if (window.__new166 === false) return;
  const A = window.App, S = window.Store; if (!A || !S) return;
  const D = S.data, ACT = A.ACT, esc = A.esc, toast = window.toast, num = v => { const n = +v; return isFinite(n) ? n : 0; };
  const plural = (n, w) => `${A.fmtBig ? A.fmtBig(n) : n} ${w}${n === 1 ? '' : 's'}`, MON = i => A.MONTHS_LONG[i], pad = n => String(n).padStart(2, '0');
  const K = 3.6, W = 300, H = 375, NUM = 'GDNum, Roboto, "Segoe UI", "Helvetica Neue", Arial, sans-serif', TXT = 'Roboto, -apple-system, "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const INK = '#FFFFFF', WARM = '#FFDCA6'; let SUB, DATE, LIT;

  // ---------------- the letters and the body's light, loaded once ----------------
  const pics = {}; let kit = null;
  const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const inTime = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);          // a picture never waits for ever
  function ready() {
    const sx = window.BodyFig && window.BodyFig.sex ? window.BodyFig.sex() : 'm';
    if (!kit || kit.sx !== sx) {
      const fonts = window.FontFace && document.fonts ? [500, 600].map(w => new FontFace('GDNum', `url(font/outfit-${w}.woff2)`, { weight: String(w) }).load().then(f => document.fonts.add(f)).catch(() => null)) : [];
      kit = { sx, ok: false }; const k = kit;
      k.p = inTime(Promise.all([...fonts, ...['f', 'b'].map(v => load(`img/body/${sx}${v}_d.webp`).then(i => { pics[sx + v] = i; }))]), 4000).then(() => { k.ok = true; });
    }
    return kit.p;
  }

  // ---------------- the drawing kit ----------------
  function sheet(h) {
    const c = document.createElement('canvas'); c.width = Math.round(W * K); c.height = Math.round(h * K); const g = c.getContext('2d'); g.scale(K, K); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineCap = 'round'; g.lineJoin = 'round';
    return { c, g };
  }
  const font = (g, size, w, f) => { g.font = `${w} ${size}px ${f || TXT}`; };
  function lin(g, x0, y0, x1, y1, stops) { const l = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => l.addColorStop(o, c)); return l; }
  // a soft light: an ellipse of colour that fades to nothing
  function light(g, x, y, rx, ry, rgb, a, end) {
    g.save(); g.translate(x, y); g.scale(1, ry / rx); const r = g.createRadialGradient(0, 0, 0, 0, 0, rx), e = end || .7;
    for (let i = 0; i <= 8; i++) { const t = i / 8, k = (1 - t) * (1 - t) * (1 + 2 * t); r.addColorStop(t * e, `rgba(${rgb},${(a * k).toFixed(3)})`); } r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
  }
  function glass(g, h) { g.fillStyle = lin(g, W * .36, 0, W * .64, h, [[0, K178('#182B4E')], [.58, K178('#0D182B')], [1, K178('#0A111F')]]); g.fillRect(0, 0, W, h); }
  function box(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const wide = (g, t, size, w, f) => { font(g, size, w, f); return g.measureText(t).width; };
  // words cut to a width, with … at the end
  function cut(g, t, size, w, f, max) { t = String(t); if (wide(g, t, size, w, f) <= max) return t; while (t.length > 2 && g.measureText(t + '…').width > max) t = t.slice(0, -1).trimEnd(); return t.replace(/[\s,.·-]+$/, '') + '…'; }
  const say = (g, t, x, y, size, w, f, col, right) => { font(g, size, w, f); g.fillStyle = col; g.textAlign = right ? 'right' : 'left'; g.fillText(t, x, y); g.textAlign = 'left'; };
  // a title in one to `most` lines, as big as fits
  function lines(g, t, size, max, most) {
    const words = String(t).trim().split(/\s+/);
    for (let s = size; s >= 17; s -= 1) {
      font(g, s, 600, NUM); const out = []; let line = '';
      for (const w of words) { const n = line ? line + ' ' + w : w; if (!line || g.measureText(n).width <= max) line = n; else { out.push(line); line = w; } }
      out.push(line);
      if (out.length <= most && out.every(l => g.measureText(l).width <= max)) return { s, l: out };
    }
    const all = []; let line = ''; font(g, 17, 600, NUM);
    for (const w of words) { const n = line ? line + ' ' + w : w; if (!line || g.measureText(n).width <= max) line = n; else { all.push(line); line = w; } } all.push(line);
    const l = all.slice(0, most); if (all.length > most) l[most - 1] = all.slice(most - 1).join(' '); return { s: 17, l: l.map(x => cut(g, x, 17, 600, NUM, max)) };
  }
  function mark(g, x, y, w) {
    const k = w / 70, r = (a, b, c, d, rr, col) => { g.fillStyle = col; if (rr) { box(g, a, b, c, d, rr); g.fill(); } else g.fillRect(a, b, c, d); };
    g.save(); g.translate(x, y); g.scale(k, k); g.translate(-19, -42);
    r(38, 51, 32, 6, 0, K178('#3D9BFF')); r(28, 42, 12, 24, 2.4, K178('#3D9BFF')); r(68, 42, 12, 24, 2.4, K178('#3D9BFF')); r(19, 46, 10, 16, 2.4, K178('#22E3FF')); r(79, 46, 10, 16, 2.4, K178('#22E3FF')); g.restore();
  }
  const ICON = { trophy: 'M8 4.5h8v5.2a4 4 0 0 1-8 0zM8 6H5.2c0 2.6 1 4.2 3 4.4M16 6h2.8c0 2.6-1 4.2-3 4.4M12 13.8v3M8.8 19.5h6.4M9.8 19.5c0-1.7 1-2.7 2.2-2.7s2.2 1 2.2 2.7' };
  function icon(g, name, x, y, s, col, w) { g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.strokeStyle = col; g.lineWidth = w || 2; g.stroke(new Path2D(ICON[name])); g.restore(); }
  function sign(g, y) { const w = wide(g, 'GymDay', 13, 600); say(g, 'GymDay', W - 21 - w, y, 13, 600, TXT, K178('#D5E3FA')); mark(g, W - 21 - w - 31, y - 8.5, 24); return W - 21 - w - 31; }
  // the record at the foot, in its warm pill; short when its words don't fit beside GymDay's name
  function pill(g, h, max, ways) {
    const t = ways.find(x => wide(g, x, 13, 600) + 42 <= max) || cut(g, ways[ways.length - 1], 13, 600, TXT, max - 42), w = wide(g, t, 13, 600) + 42;
    box(g, 20, h - 54, w, 34, 17); g.fillStyle = 'rgba(255,190,92,.17)'; g.fill(); box(g, 20.5, h - 53.5, w - 1, 33, 16.5); g.strokeStyle = 'rgba(255,200,120,.45)'; g.lineWidth = 1; g.stroke();
    icon(g, 'trophy', 30, h - 45, 16, '#FFC56B', 2); say(g, t, 53, h - 32.5, 13, 600, TXT, WARM);
  }

  // ---------------- the body ----------------
  const inks = () => { SUB = K178('#B4C3DE'); DATE = K178('#A9C4E8'); LIT = [null, ['#2F64D6', '#2450B4'], ['#4AA0FF', '#2670EE'], ['#3BE9FF', '#0FA6F2']].map(x => x && x.map(K178)); }; inks(); window.Colour178.on(inks);          // 1.78 (63): turned with the rest
  const AREA = { upper: ['upperChest', 'midChest', 'lowerChest', 'frontDelt', 'sideDelt', 'serratus'], upperB: ['latsUpper', 'latsLower', 'rhomboids', 'midTraps', 'lowerTraps', 'teres', 'rearDelt', 'rotatorCuff', 'upperTraps'],
    arms: ['bicepsLong', 'bicepsShort', 'brachialis', 'brachiorad', 'foreFlex'], armsB: ['tricepsLong', 'tricepsLat', 'tricepsMed', 'foreExt'],
    legs: ['rectusFem', 'vastusLat', 'vastusMed', 'adductors', 'hipFlexors'], legsB: ['gluteMain', 'gluteSide', 'hamsOuter', 'hamsInner', 'abductors'], calves: ['gastroMed', 'gastroLat', 'soleus'], core: ['absUpper', 'absLower', 'obliques'] };
  // [from behind, from which height of the figure, how far right it stands, where it starts to come out of the dark on its left, from its top too]
  const VIEW = { upper: [0, 6, 102, 88], upperB: [1, 6, 102, 88], arms: [0, 6, 112, 56], armsB: [1, 6, 112, 56], legs: [0, 190, 102, 88, 1], legsB: [1, 172, 102, 88, 1], calves: [1, 250, 102, 88, 1], core: [0, 62, 102, 88, 1], full: [0, 6, 158, 0] };
  // the piece of the body that shows best what was trained; the whole figure when the top and the legs were worked alike
  function best(lit) {
    const sc = {}; for (const [k, ps] of Object.entries(AREA)) sc[k] = ps.reduce((a, p) => a + (lit[p] >= 3 ? 3 : lit[p] === 2 ? 1 : 0), 0) / Math.sqrt(ps.length) * (/^arms/.test(k) ? .6 : 1);          // the arms help on most days: they lead only when they are what the day was for
    const top = Math.max(sc.upper, sc.upperB, sc.arms, sc.armsB), low = Math.max(sc.legs, sc.legsB, sc.calves); if (Math.min(top, low) > 0 && Math.min(top, low) >= .72 * Math.max(top, low)) return 'full';
    const m = Object.entries(sc).sort((a, b) => b[1] - a[1])[0]; return m[1] > 0 ? m[0] : 'upper';
  }
  // a figure on its own (the end of a workout): `by` picks the piece of the body, `lit` what is lit on it
  function figure(lit, by) { const v = best(by || lit), at = VIEW[v], c = document.createElement('canvas'), full = v === 'full', w = full ? 122 : 230, h = 268; c.width = Math.round(w * 3); c.height = Math.round(h * 3); const g = c.getContext('2d'); g.scale(3, 3); body(g, lit, v, 0, full ? 4 : 0, w, full ? 332 * .8 : 304, { b: full ? [.93, 1] : [.62, .88], l: full ? null : [0, at[3] * .8], t: at[4] ? .2 : 0 }); return { c, full }; }
  function body(g, lit, key, x, y, w, h, fade) {
    const F = window.BodyFig, data = window.BODYDATA; if (!F || !data) return;
    const sx = F.sex(), [back, vy] = VIEW[key], V = data[sx][back ? 'b' : 'f'], c = document.createElement('canvas'); c.width = Math.round(w * K); c.height = Math.round(h * K);
    const q = c.getContext('2d'), vw = key === 'full' ? 156 : 132, vx = key === 'full' ? 22 : 34, k = w / vw;
    q.scale(K, K); q.scale(k, k); q.translate(-vx, -vy);
    const both = (p, f) => { f(p); q.save(); q.translate(200, 0); q.scale(-1, 1); f(p); q.restore(); }, fill = p => q.fill(p), parts = V.parts.concat(V.also || []);
    // the glow round what was trained, then the figure over it
    q.save(); q.shadowBlur = 26 * k * K / 4; for (const [id, , d] of parts) { const l = lit[id] | 0; if (l < 2) continue; q.shadowColor = l >= 3 ? K178('rgba(59,233,255,.8)') : K178('rgba(74,160,255,.6)'); q.fillStyle = LIT[l][1]; both(new Path2D(d), fill); } q.restore();
    q.fillStyle = K178('#3D4D74'); both(new Path2D(V.sil), fill); if (V.head) { q.fillStyle = K178('#455680'); both(new Path2D(V.head), fill); } if (V.hair) { q.fillStyle = K178('#1D2A4B'); both(new Path2D(V.hair), fill); }
    for (const [id, , d] of parts) {
      const l = Math.max(0, Math.min(3, lit[id] | 0)), p = new Path2D(d);
      if (!l) q.fillStyle = K178('#31426B');
      else { const n = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number); let a = 1e9, b = 1e9, e = -1e9, f = -1e9; for (let i = 0; i + 1 < n.length; i += 2) { a = Math.min(a, n[i]); e = Math.max(e, n[i]); b = Math.min(b, n[i + 1]); f = Math.max(f, n[i + 1]); }
        const r = q.createRadialGradient(a + (e - a) * .46, b + (f - b) * .38, 0, a + (e - a) * .46, b + (f - b) * .38, Math.max(e - a, f - b) * .66 || 1); r.addColorStop(0, LIT[l][0]); r.addColorStop(1, LIT[l][1]); q.fillStyle = r; }
      both(p, fill);
    }
    const sh = pics[sx + (back ? 'b' : 'f')]; if (sh) q.drawImage(sh, 22, 6, 156, 424);
    q.setTransform(K, 0, 0, K, 0, 0); q.globalCompositeOperation = 'destination-in';
    if (fade.b) { q.fillStyle = lin(q, 0, h * fade.b[0], 0, h * fade.b[1], [[0, '#000'], [1, 'rgba(0,0,0,0)']]); q.fillRect(0, 0, w, h); }
    if (fade.t) { q.fillStyle = lin(q, 0, 0, 0, h * fade.t, [[0, 'rgba(0,0,0,0)'], [.55, 'rgba(0,0,0,.55)'], [1, '#000']]); q.fillRect(0, 0, w, h); }
    if (fade.l) { q.fillStyle = lin(q, fade.l[0], 0, fade.l[1], 0, [[0, 'rgba(0,0,0,0)'], [.5, 'rgba(0,0,0,.45)'], [1, '#000']]); q.fillRect(0, 0, w, h); }
    g.drawImage(c, x, y, w, h);
  }

  // ---------------- a workout ----------------
  // an exercise in one short piece: its heaviest set ("77.5 kg × 9"); without a weight, its most reps; the minutes or km of a timed one
  function bestSet(done, ex) {
    if (ex.track === 'time') return A.setsSummary(done, ex);
    const b = done.slice().sort((p, q) => num(q.w) - num(p.w) || num(q.r) - num(p.r))[0], r = num(b.r); if (num(b.w) > 0) return `${A.fmtW(num(b.w))} ${A.unit()}${r ? ' × ' + r : ''}`;
    return r ? `${Math.max(...done.map(x => num(x.r)))} reps` : A.setsSummary(done, ex);
  }
  function facts(s) {
    const ls = [], its = []; let sets = 0, vol = 0;
    for (const it of s.items || []) {
      if (it.skipped) continue; const ex = S.getEx(it.ex), done = (it.sets || []).filter(x => x.done); if (!ex || !done.length) continue;
      sets += done.length; if (ex.track !== 'time') done.forEach(x => { vol += S.volOf(ex, x, s.start); }); its.push(it); ls.push({ name: ex.name, id: ex.id, did: bestSet(done, ex) });
    }
    const ms = S.gymMs(s), m = Math.floor(Math.round(ms / 1000) / 60), rows = [];          // the same minutes as on the pages (A.fmtDur)
    if (m > 0) rows.push(m >= 60 ? [`${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 : ''}`, m % 60 ? 'min' : ''] : [String(m), 'min']);
    if (vol > 0 && A.repsOn()) rows.push([A.fmtBig(vol), A.unit()]);
    rows.push([String(sets), sets === 1 ? 'set' : 'sets']); if (rows.length < 3) rows.push([String(ls.length), ls.length === 1 ? 'exercise' : 'exercises']);
    const prs = (s.prs || []).filter(p => S.getEx(p.ex)), one = prs.find(p => p.kind === 'Heaviest weight') || prs[0];
    const rec = one ? { ex: S.getEx(one.ex).name, t: String(one.text || '').replace(/\s*\(was.*$/, '') } : null;
    return { ls, sets, vol, rows, prs, rec, recIds: new Set(prs.map(p => p.ex)), ex: ls.length, lit: window.New166 && window.New166.litOf ? window.New166.litOf(its) : {}, hc: s.hc && (s.hc.avg || (window.Calories && window.Calories.hcKcal ? window.Calories.hcKcal(s) : s.hc.kcal)) ? [s.hc.avg ? `${Math.round(s.hc.avg)} bpm on average` : '', (window.Calories && window.Calories.hcKcal ? window.Calories.hcKcal(s) : s.hc.kcal) ? `${Math.round(s.hc.kcal)} kcal` : ''].filter(Boolean) : [] };
  }
  const dateOf = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(',', '');
  // "Barbell Flat Bench Press" -> "Bench Press": the words that say which kind go first, two always stay
  const KIND = /^(barbell|dumbbell|db|cable|machine|smith|ez-?bar|kettlebell|band|flat|seated|standing|lying|wide-?grip|close-?grip|one-?arm|single-?arm|two-?arm|plate-?loaded|lever|straight-?arm)$/i;
  function brief(name) { let w = String(name).replace(/\([^)]*\)/g, ' ').trim().split(/\s+/); for (let i = 0; i < w.length && w.length > 2;) { if (KIND.test(w[i])) w.splice(i, 1); else i++; } return w.join(' '); }
  function records(f) {
    if (!f.rec) return []; const t = f.rec.t, kg = t.replace(/\s*×.*$/, ''); if (f.prs.length > 1) return [`${f.prs.length} new records`];
    return [...new Set([`${f.rec.ex} ${t}`, `${brief(f.rec.ex)} ${t}`, `${brief(f.rec.ex)} ${kg}`, `New record: ${t}`, 'New record'].map(x => x.trim()))];
  }
  // bg: the glass, its two lights; then the way that was picked
  function workout(s, way) {
    const { c, g } = sheet(H), f = facts(s), list = way === 'list' && f.ls.length;
    glass(g, H); light(g, W * .76, H * .44, 300, 300, '34,170,255', list ? .24 : .40); light(g, 0, H * 1.08, 260, 200, '128,92,255', .34);
    if (!list) {
      const v = best(f.lit), at = VIEW[v]; if (v === 'full') body(g, f.lit, v, at[2], 22, 124, 337, { b: f.rec ? [.78, .93] : [.93, 1] }); else body(g, f.lit, v, at[2], at[4] ? 12 : 20, 250, 330, { b: [.62, .96], l: [0, at[3]], t: at[4] ? .22 : 0 });
    }
    say(g, dateOf(s.start), 22, 33, 13, 500, TXT, DATE);
    const ti = lines(g, s.dayName || 'Workout', list ? 27 : 33, list ? 256 : 150, list ? 2 : 3); let y = 44;
    ti.l.forEach(l => { y += ti.s * 1.03; say(g, l, 21.5, y - ti.s * .13, ti.s, 600, NUM, INK); });
    const say1 = records(f), low = 158, up = f.rec && wide(g, say1.length > 2 ? say1[2] : say1[0], 13, 600) + 42 > low; sign(g, up ? 33 : H - 32.5);
    if (f.rec) pill(g, H, up ? 260 : low, say1);
    if (!list) {
      y = Math.max(132, y + 14); const end = f.rec ? H - 64 : H - 50, step = Math.min(42, (end - y) / f.rows.length);
      for (const [a, b] of f.rows) { y += step; font(g, 29, 500, NUM); const w = g.measureText(a).width; say(g, a, 21.5, y - 12, 29, 500, NUM, INK); if (b) say(g, b, 21.5 + w + 5, y - 12, 13.5, 500, TXT, SUB); }
      if (f.hc.length && y + 18 < end) say(g, f.hc[0], 22, y + 8, 12.5, 500, TXT, SUB);
      return c;
    }
    // every exercise: the numbers in a row, then the list
    y += 14; const n = f.rows.length, cw = 256 / n; f.rows.forEach(([a, b], i) => { const x = 22 + i * cw; let z = 23; while (z > 15 && wide(g, a, z, 500, NUM) + (b ? wide(g, b, 12, 500) + 4 : 0) > cw - 8) z -= 1; const w = wide(g, a, z, 500, NUM); say(g, a, x, y + 19, z, 500, NUM, INK); if (b) say(g, b, x + w + 4, y + 19, 12, 500, TXT, SUB); });
    y += 32; if (f.hc.length) { say(g, f.hc.join('  ·  '), 22, y + 9, 12, 500, TXT, SUB); y += 20; }
    const end = H - (f.rec ? 62 : 50), h1 = 25.5, can = Math.max(1, Math.floor((end - y) / h1)), show = f.ls.slice(0, f.ls.length > can ? can - 1 : can);
    show.forEach(l => {
      g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(22, y, 256, .7); const r = cut(g, l.did, 12.5, 500, TXT, 118), rw = wide(g, r, 12.5, 500), won = f.recIds.has(l.id); say(g, r, 278, y + 17, 12.5, 500, TXT, SUB, true);
      const t = cut(g, l.name, 13.5, 600, TXT, 256 - rw - 12 - (won ? 18 : 0)), tw = wide(g, t, 13.5, 600); say(g, t, 22, y + 17, 13.5, 600, TXT, INK); if (won) icon(g, 'trophy', 22 + tw + 4, y + 5, 14, '#FFC56B', 2.2); y += h1;
    });
    if (f.ls.length > show.length) { g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(22, y, 256, .7); say(g, `+ ${f.ls.length - show.length} more`, 22, y + 17, 12.5, 500, TXT, SUB); }
    return c;
  }

  // ---------------- a workout in real life (1.71): one big picture of what the weight comes to ----------------
  function real(s) {
    const { c, g } = sheet(H), L = window.Lifted171, x = L.of(s), f = facts(s); glass(g, H); light(g, W * .5, H * .50, 300, 280, '34,150,255', .52); light(g, 0, H * 1.08, 260, 200, '128,92,255', .34); light(g, W, H * -.05, 240, 190, '70,150,255', .30);
    say(g, `${dateOf(s.start)}`, 22, 33, 13, 500, TXT, DATE); const ti = lines(g, `I lifted ${x.short ? 'almost ' : ''}${L.things(x)}`, 32, 256, 2); let y = 44; ti.l.forEach(l => { y += ti.s * 1.05; say(g, l, 21.5, y - ti.s * .13, ti.s, 600, NUM, INK); });
    // one row or two of it; of more than twelve one picture with its number
    const R = L.rowsOf(x.n), lots = x.n > 12, top = y + 6, room = H - 92 - top, gap = R[0] > 4 ? 6 : 8, z = Math.min(lots ? 132 : 186, (room - (R.length - 1) * gap) / R.length, (256 - (R[0] - 1) * gap) / R[0]), num = lots ? `×${x.n}` : '', nz = 46, side = lots ? wide(g, num, nz, 600, NUM) + 12 : 0, blue = lin(g, 0, 0, 32, 32, [[0, K178('#22E3FF')], [1, K178('#4C86FF')]]);
    R.forEach((m, r) => { const wd = m * z + (m - 1) * gap + side, X0 = W / 2 - wd / 2, Y = top + (room - (R.length * z + (R.length - 1) * gap)) / 2 + r * (z + gap); for (let i = 0; i < m; i++) { g.save(); g.translate(X0 + i * (z + gap), Y); g.scale(z / 32, z / 32); L.paint(g, x.k, blue); g.restore(); } if (lots) say(g, num, X0 + z + 12, Y + z / 2 + nz * .36, nz, 600, NUM, INK); });
    say(g, `${A.fmtBig(Math.round(L.sum(s).v))} ${A.unit()}`, 21.5, H - 44, 27, 500, NUM, INK); say(g, cut(g, `${s.dayName || 'Workout'}, ${plural(f.sets, 'set')}`, 13, 500, TXT, 200), 22, H - 24, 13, 500, TXT, SUB); mark(g, W - 22 - 28, H - 31, 28);
    return c;
  }

  // ---------------- eaten so far (1.72): what all the logged food weighs, as a real thing, and what it was. Nothing about calories or the body ----------------
  function eaten() {
    const { c, g } = sheet(H), R = window.Real172, L = window.Lifted171, a = R.all(), k = a.P[a.i - 1]; glass(g, H); light(g, W * .5, H * .50, 300, 280, '34,150,255', .52); light(g, 0, H * 1.08, 260, 200, '128,92,255', .34); light(g, W, H * -.05, 240, 190, '70,150,255', .30);
    say(g, `Since ${dateOf(a.first)}`, 22, 33, 13, 500, TXT, DATE); const ti = lines(g, `I’ve eaten ${R.kgT(a.kg)} so far`, 32, 256, 2); let y = 44; ti.l.forEach(l => { y += ti.s * 1.05; say(g, l, 21.5, y - ti.s * .13, ti.s, 600, NUM, INK); });
    // what was eaten in the last 30 days: as many as fit on one line
    const all = R.counts(30).slice(0, 4).map(x => x.t), some = []; for (const t of all) if (some.length < 3 && wide(g, some.concat(t).join(', '), 13, 500) <= 218) some.push(t); const sub = some.length ? some.join(', ') : `Food logged on ${plural(a.days, 'day')}`;
    const say1 = R.says(a), w1 = lines(g, say1, 21, 256, 1), w = w1.l[0] === say1 ? w1 : lines(g, say1, 19, 256, 2), foot = H - 42 - (w.l.length - 1) * w.s * 1.12, top = y + 4, room = foot - w.s - 6 - top, z = Math.min(168, room); g.save(); g.translate(W / 2 - z / 2, top + (room - z) / 2); g.scale(z / 32, z / 32); L.paint(g, k, lin(g, 0, 0, 32, 32, [[0, K178('#22E3FF')], [1, K178('#4C86FF')]])); g.restore();
    w.l.forEach((l, i) => say(g, l, 21.5, foot + i * w.s * 1.12, w.s, 600, NUM, INK)); say(g, cut(g, sub, 13, 500, TXT, 222), 22, H - 22, 13, 500, TXT, SUB); mark(g, W - 22 - 28, H - 31, 28);
    return c;
  }

  // ---------------- my own photo with the workout on it (1.71): the photo fills the card, the numbers stand at its foot ----------------
  function onPhoto(s, im) {
    const { c, g } = sheet(H), f = facts(s), iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.max(W / iw, H / ih); g.imageSmoothingQuality = 'high'; g.drawImage(im, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    g.fillStyle = lin(g, 0, 0, 0, 96, [[0, K178('rgba(4,8,18,.66)')], [1, K178('rgba(4,8,18,0)')]]); g.fillRect(0, 0, W, 96); g.fillStyle = lin(g, 0, H - 214, 0, H, [[0, K178('rgba(4,8,18,0)')], [.5, K178('rgba(4,8,18,.66)')], [1, K178('rgba(4,8,18,.93)')]]); g.fillRect(0, H - 214, W, 214);
    say(g, dateOf(s.start), 22, 33, 13, 500, TXT, K178('#E3ECFB')); sign(g, 33); const ti = lines(g, s.dayName || 'Workout', 29, 256, 2), n = f.rows.length; let y = H - 64;
    ti.l.slice().reverse().forEach(l => { say(g, l, 21.5, y, ti.s, 600, NUM, INK); y -= ti.s * 1.06; }); if (f.rec) { const t = records(f).find(x => wide(g, x, 13, 600) <= 226) || 'New record'; icon(g, 'trophy', 21, y - 13, 16, '#FFC56B', 2); say(g, t, 43, y, 13, 600, TXT, WARM); }
    // the numbers in one row, the same size and the same space between them
    let z = 24, x = 22; const one = ([a, b]) => wide(g, a, z, 500, NUM) + (b ? wide(g, b, 12.5, 500) + 4 : 0), all = () => f.rows.reduce((t, r) => t + one(r), 0); while (z > 15 && all() + (n - 1) * 14 > 256) z -= 1; const gap = n > 1 ? Math.min(24, (256 - all()) / (n - 1)) : 0;
    f.rows.forEach(r => { const [a, b] = r; say(g, a, x, H - 27, z, 500, NUM, INK); if (b) say(g, b, x + wide(g, a, z, 500, NUM) + 4, H - 27, 12.5, 500, TXT, K178('#C9D6EC')); x += one(r) + gap; });
    return c;
  }

  // ---------------- a month ----------------
  function month(f, withKg, way) {
    const { c, g } = sheet(H), lifts = way === 'lifts' && f.ups.length; glass(g, H); light(g, W * .5, H * 1.12, 320, 220, '255,150,70', .42); light(g, W, H * -.06, 260, 200, '70,150,255', .34);
    say(g, MON(f.m), 21.5, 46, 27, 600, NUM, INK); const mw = wide(g, MON(f.m), 27, 600, NUM); say(g, String(f.y), 21.5 + mw + 8, 46, 27, 500, NUM, K178('rgba(180,195,222,.62)'));
    say(g, `${plural(f.n, 'workout')}${f.cur ? ' so far' : ''}, ${A.fmtDur(f.ms)}`, 22, 68, 13.5, 500, TXT, SUB);
    // the foot: up to three numbers
    const st = []; if (A.repsOn() && f.vol > 0) st.push([A.fmtBig(f.vol), `${A.unit()} lifted`, SUB]); if (f.streak > 1) st.push([String(f.streak), 'weeks in a row', '#FFD0A0']);
    if (withKg && f.kg != null && Math.abs(f.kg) >= .05) { const k = A.unit() === 'lb' && window.__v1651 === false ? 2.20462 : 1, d = Math.round(Math.abs(f.kg) * k * 10) / 10; st.push([`${f.kg > 0 ? '+' : '−'}${A.fmtW(d)} ${A.unit()}`, 'body weight', SUB]); }
    if (st.length < 2) st.push([String(f.sets), f.sets === 1 ? 'set' : 'sets', SUB]);
    let z = 27, gap = 18; const roomy = () => st.reduce((a, q) => a + Math.max(wide(g, q[0], z, 500, NUM), wide(g, q[1], 12.5, 500)), 0) + gap * (st.length - 1); const top = st.length > 2; while (z > 17 && roomy() > 256 - (top ? 0 : 36)) { z -= 1; if (gap > 12) gap -= 1; }
    let x = 21.5; st.forEach(q => { say(g, q[0], x, H - 40, z, 500, NUM, INK); say(g, q[1], x + .5, H - 22, 12.5, 500, TXT, q[2]); x += Math.max(wide(g, q[0], z, 500, NUM), wide(g, q[1], 12.5, 500)) + gap; });
    if (top) mark(g, W - 22 - 28, 33, 28); else mark(g, W - 22 - 28, H - 31, 28);
    if (lifts) {
      let y = 92; say(g, f.ups.length === 1 ? 'One lift went up' : `${f.ups.length} lifts went up`, 22, y + 10, 13.5, 600, TXT, '#8FF0C4'); y += 22; const h1 = 27, can = Math.floor((H - 78 - y) / h1), show = f.ups.slice(0, f.ups.length > can ? can - 1 : can);
      show.forEach(l => { g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(22, y, 256, .7); const r = `${A.fmtW(l.from)} → ${A.fmtW(l.to)} ${A.unit()}`, rw = wide(g, r, 13, 600); say(g, r, 278, y + 18, 13, 600, TXT, '#8FF0C4', true); say(g, cut(g, l.name, 13.5, 600, TXT, 256 - rw - 12), 22, y + 18, 13.5, 600, TXT, INK); y += h1; });
      if (f.ups.length > show.length) { g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(22, y, 256, .7); say(g, `+ ${f.ups.length - show.length} more`, 22, y + 18, 13, 500, TXT, SUB); }
      return c;
    }
    // the month's days, Monday first; a day with a workout glows
    const first = new Date(f.y, f.m, 1), lead = (first.getDay() + 6) % 7, days = new Date(f.y, f.m + 1, 0).getDate(), rows = Math.ceil((lead + days) / 7), on = new Set(), today = new Date();
    D.sessions.forEach(s => { const d = new Date(s.start); if (d.getFullYear() === f.y && d.getMonth() === f.m) on.add(d.getDate()); });
    const y0 = 104, y1 = H - 82, gp = 8, cw = (256 - gp * 6) / 7, ch = Math.min(27, (y1 - y0 - gp * (rows - 1)) / rows), off = (y1 - y0 - ch * rows - gp * (rows - 1)) / 2;
    'MTWTFSS'.split('').forEach((l, i) => { font(g, 10.5, 600); g.textAlign = 'center'; g.fillStyle = K178('rgba(180,195,222,.75)'); g.fillText(l, 22 + i * (cw + gp) + cw / 2, y0 - 9 + off / 2); g.textAlign = 'left'; });
    for (let d = 1; d <= days; d++) {
      const i = lead + d - 1, X = 22 + (i % 7) * (cw + gp), Y = y0 + off + Math.floor(i / 7) * (ch + gp), later = f.cur && d > today.getDate(); box(g, X, Y, cw, ch, 10);
      if (!on.has(d)) { g.fillStyle = later ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.10)'; g.fill(); if (f.cur && d === today.getDate()) { box(g, X + .6, Y + .6, cw - 1.2, ch - 1.2, 9.4); g.strokeStyle = K178('rgba(127,230,255,.55)'); g.lineWidth = 1.2; g.stroke(); } continue; }
      g.save(); g.shadowColor = K178('rgba(34,200,255,.65)'); g.shadowBlur = 12 * K / 1.6; g.fillStyle = lin(g, X, Y, X + cw, Y + ch, [[0, K178('#4C93FF')], [1, K178('#22E3FF')]]); g.fill(); g.restore();
    }
    return c;
  }

  // ---------------- the year, as tall as a phone's story ----------------
  function year(s) {
    const h = W * 16 / 9, { c, g } = sheet(h), t = s.t; glass(g, h); light(g, W * .5, h * 1.06, 330, 300, '255,140,80', .46); light(g, W * 1.02, h * -.02, 300, 260, '70,150,255', .38); light(g, 0, h * .46, 240, 240, '128,92,255', .30);
    say(g, `My ${s.y}`, 24, 58, 30, 600, NUM, INK); say(g, 'in GymDay', 24 + wide(g, `My ${s.y}`, 30, 600, NUM) + 8, 58, 14.5, 500, TXT, SUB);
    const n0 = A.fmtBig(t.n); say(g, n0, 23, 126, 58, 500, NUM, INK); const nw = wide(g, n0, 58, 500, NUM); say(g, t.n === 1 ? 'workout' : 'workouts', 23 + nw + 8, 104, 15, 600, TXT, INK); say(g, `${A.fmtDur(t.ms)} in the gym`, 23 + nw + 8, 123, 13, 500, TXT, SUB);
    // the months as bars: the one with the most workouts is the brightest
    const ms = (t.months || []).map(m => m.n || 0), most = Math.max(1, ...ms), bw = (250 - 11 * 7) / 12, by = 214, bh = 58;
    for (let i = 0; i < 12; i++) {
      const x = 25 + i * (bw + 7), n = ms[i] || 0, z = n ? Math.max(9, bh * n / most) : 4; box(g, x, by - z, bw, z, Math.min(6, z / 2)); g.save();
      if (n) { const top = i === t.bestM; g.shadowColor = top ? K178('rgba(34,210,255,.75)') : K178('rgba(60,130,255,.35)'); g.shadowBlur = (top ? 16 : 8) * K / 2; g.fillStyle = lin(g, 0, by - z, 0, by, top ? [[0, K178('#3BE9FF')], [1, K178('#3D8BFF')]] : [[0, K178('#4C86F0')], [1, K178('#2F5CC4')]]); } else g.fillStyle = 'rgba(255,255,255,.12)'; g.fill(); g.restore();
      font(g, 10.5, 600); g.textAlign = 'center'; g.fillStyle = i === t.bestM ? INK : K178('rgba(180,195,222,.8)'); g.fillText(MON(i)[0], x + bw / 2, by + 15); g.textAlign = 'left';
    }
    const L = [], u = A.unit(), kg = u === 'lb' ? t.vol * .45359237 : t.vol, el = kg / (window.Lifted171 ? 4000 : 6000);
    if (t.streak > 1) L.push([`${t.streak} weeks in a row`, 'without missing one']);
    if (t.topEx && t.topEx.ex) L.push([t.topEx.ex.name, `the exercise done most: ${plural(t.topEx.n, 'workout')}`]);
    if (t.heavy) L.push([`${A.fmtW(t.heavy.w)} ${u}${t.heavy.r ? ' × ' + t.heavy.r : ''}`, `the heaviest lift: ${t.heavy.ex.name}`]);
    if (t.vol > 0 && A.repsOn()) L.push([`${A.fmtBig(t.vol)} ${u}`, `lifted in all${el >= 1 ? `, about ${el >= 10 ? A.fmtBig(Math.round(el)) : Math.round(el * 10) / 10} elephant${el >= 1.05 ? 's' : ''}` : ''}`]);
    if (t.wd !== null && t.wd !== undefined) L.push([['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][t.wd], `the favourite day to train: ${plural(t.wdN, 'time')}`]);
    if (s.f && s.f.n >= 20 && L.length < 5) L.push([`${plural(s.f.n, 'food')} logged`, `on ${plural(s.f.days, 'day')}`]);
    const y0 = 250, y1 = h - 58, step = Math.min(52, (y1 - y0) / Math.max(1, L.length)); let y = y0;
    L.forEach(([a, b], i) => { if (i) { g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(25, y, 250, .7); } let z = 20; while (z > 14 && wide(g, a, z, 600, NUM) > 250) z -= 1; const m = y + step / 2; say(g, cut(g, a, z, 600, NUM, 250), 25, m - .5, z, 600, NUM, INK); say(g, cut(g, b, 12.5, 500, TXT, 250), 25, m + 15.5, 12.5, 500, TXT, SUB); y += step; });
    sign(g, h - 26); return c;
  }

  // ---------------- the year, told card by card ----------------
  // the same facts as its picture, one at a time, each with a small drawing of its own numbers
  let yr = null;          // { y, s, cards, i }
  const inYear = (L, y) => L.filter(e => new Date(e.t || e.start).getFullYear() === y), ringOf = (v, inner) => `<div class="wy-ring"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="wyr" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FF9F4A"/><stop offset="1" stop-color="#FFE08A"/></linearGradient></defs><circle cx="100" cy="100" r="86" class="tr"/><circle cx="100" cy="100" r="86" class="on" pathLength="100" style="--v:${v}"/></svg><div>${inner}</div></div>`;
  const ART = {
    n: (t, y) => { const m = t.months.map(x => x.n || 0), top = Math.max(1, ...m); return `<div class="wy-bars">${m.map((n, i) => `<span class="${n && i === t.bestM ? 'hi' : n ? 'on' : ''}" style="--h:${n ? Math.max(.1, n / top) : .035};--i:${i}"><i></i><em>${MON(i)[0]}</em></span>`).join('')}</div>`; },
    month: (t, y) => { const f = new Date(y, t.bestM, 1), lead = (f.getDay() + 6) % 7, n = new Date(y, t.bestM + 1, 0).getDate(), on = new Set(inYear(D.sessions, y).filter(s => new Date(s.start).getMonth() === t.bestM).map(s => new Date(s.start).getDate())); let k = 0; return `<div class="wy-cal">${'<i class="no"></i>'.repeat(lead)}${Array.from({ length: n }, (_, d) => `<i class="${on.has(d + 1) ? 'on' : ''}"${on.has(d + 1) ? ` style="--i:${k++}"` : ''}></i>`).join('')}</div>`; },
    streak: t => ringOf(Math.min(100, Math.round(t.streak / 52 * 100)), `<b>${t.streak}</b><span>of 52 weeks</span>`),
    ex: t => { const F = window.BodyFig, lit = F ? F.levels(t.topEx.ex) : {}, c = document.createElement('canvas'); c.width = 250 * K; c.height = 286 * K; const g = c.getContext('2d'), v = best(lit), at = VIEW[v]; g.scale(K, K); body(g, lit, v, v === 'full' ? 72 : 0, 0, v === 'full' ? 105 : 250, 286, { b: [.82, 1], t: at[4] ? .2 : 0 }); return `<img class="wy-body" alt="" src="${c.toDataURL('image/png')}">`; },
    heavy: t => { const kg = A.unit() === 'lb' ? t.heavy.w * .4536 : t.heavy.w; let left = Math.max(0, (kg - 20) / 2); const pl = []; for (const [w, h, c] of [[25, 84, '#22D3FF'], [20, 78, '#4C93FF'], [15, 68, '#7E8CFF'], [10, 56, '#B08CFF'], [5, 42, '#FFB45C'], [2.5, 32, '#FFD48A'], [1.25, 24, '#DCE8FF']]) while (left >= w - .01 && pl.length < 6) { pl.push([h, c]); left -= w; } if (!pl.length) pl.push([kg >= 10 ? 56 : 42, '#4C93FF']); const side = d => pl.map(([h, c], i) => `<rect x="${d > 0 ? 196 + i * 13 : 93 - i * 13}" y="${70 - h / 2}" width="11" height="${h}" rx="3.5" fill="${c}" style="--i:${i};--d:${d}"/>`).join(''); return `<svg class="wy-bar" viewBox="0 0 300 140" aria-hidden="true"><rect x="14" y="66.5" width="272" height="7" rx="3.5" fill="#8FA3C8"/><rect x="104" y="62" width="4" height="16" rx="1.5" fill="#C6D3EA"/><rect x="192" y="62" width="4" height="16" rx="1.5" fill="#C6D3EA"/>${side(-1)}${side(1)}</svg>`; },
    vol: t => { const kg = A.unit() === 'lb' ? t.vol * .45359237 : t.vol, one = kg > 3e6 ? 1e4 : kg > 3e5 ? 1e3 * Math.ceil(kg / 3e5) : 1e3, n = Math.max(1, Math.round(kg / one)); return `<div class="wy-dots">${Array.from({ length: n }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div><p class="wy-note">Each dot is ${A.fmtBig(one)} kg</p>`; },
    wd: (t, y) => { const n = [0, 0, 0, 0, 0, 0, 0]; inYear(D.sessions, y).forEach(s => { n[(new Date(s.start).getDay() + 6) % 7]++; }); const top = Math.max(1, ...n), b = (t.wd + 6) % 7; return `<div class="wy-bars wk">${n.map((v, i) => `<span class="${i === b ? 'hi' : v ? 'on' : ''}" style="--h:${v ? Math.max(.1, v / top) : .035};--i:${i}"><i></i><em>${'MTWTFSS'[i]}</em></span>`).join('')}</div>`; },
    food: (t, y) => { const on = new Set(inYear(D.food || [], y).map(e => { const d = new Date(e.t); return Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(y, 0, 1)) / 864e5 + .5); })), days = Math.round((new Date(y + 1, 0, 1) - new Date(y, 0, 1)) / 864e5); return `<div class="wy-days">${Array.from({ length: days }, (_, i) => `<i class="${on.has(i) ? 'on' : ''}"></i>`).join('')}</div><p class="wy-note">Every square is a day of ${y}</p>`; },
    end: (t, y) => `<img class="wy-pic" id="wyPic" alt="A picture of your ${y}: ${plural(t.n, 'workout')}">` };
  function yearCards(s) {
    const t = s.t, y = s.y, u = A.unit(), L = [['n', plural(t.n, 'workout'), `${A.fmtDur(t.ms)} in the gym in ${y}`]], el = (u === 'lb' ? t.vol * .45359237 : t.vol) / (window.Lifted171 ? 4000 : 6000);
    if (t.bestM !== null) L.push(['month', MON(t.bestM), `was your month: ${plural(t.months[t.bestM].n, 'workout')}`]);
    if (t.streak > 1) L.push(['streak', `${t.streak} weeks in a row`, 'your longest run without missing a week']);
    if (t.topEx && t.topEx.ex) L.push(['ex', t.topEx.ex.name, `your most done exercise: ${plural(t.topEx.n, 'workout')}`]);
    if (t.heavy) L.push(['heavy', `${A.fmtW(t.heavy.w)} ${u}`, `your heaviest lift: ${t.heavy.ex.name}${t.heavy.r ? ' × ' + t.heavy.r : ''}${t.prs ? `. ${plural(t.prs, 'new record')} this year` : ''}`]);
    if (t.vol > 0 && A.repsOn()) L.push(['vol', `${A.fmtBig(t.vol)} ${u}`, `lifted in all${el >= 1 ? `: about ${el >= 10 ? A.fmtBig(Math.round(el)) : Math.round(el * 10) / 10} elephant${el >= 1.05 ? 's' : ''}` : ''}`]);
    if (t.wd !== null) L.push(['wd', ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][t.wd], `your favourite day to train: ${plural(t.wdN, 'time')}`]);
    if (s.f && s.f.n >= 20) L.push(['food', `${plural(s.f.n, 'food')} logged`, `on ${plural(s.f.days, 'day')}${s.f.prot >= 1 ? `, ${Math.round(s.f.prot)} g protein a day on average` : ''}`]);
    L.push(['end', `That was ${y}`, 'Here’s to the next one. Share your year?']); return L;
  }
  const CHEV = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? 'M14.5 6 8.5 12l6 6' : 'M9.5 6l6 6-6 6'}"/></svg>`;
  function yearCard(o) {
    const [k, h, sub] = o.cards[o.i], n = o.cards.length, end = k === 'end';
    return `<div class="wy-prog" aria-hidden="true">${o.cards.map((x, i) => `<i class="${i <= o.i ? 'on' : ''}"></i>`).join('')}</div><button type="button" class="wy-x" data-act="wrapClose" aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="wy-in" aria-live="polite"><div class="wy-art" aria-hidden="${!end}">${ART[k](o.s.t, o.y)}</div><div class="wy-h">${esc(h)}</div><div class="wy-s">${esc(sub).replace(/(\w)-(?=\w)/g, '$1\u2011')}</div></div>
      <div class="wy-nav"><button type="button" class="wy-go" data-act="wrapStep" data-d="-1" aria-label="Back"${o.i ? '' : ' disabled'}>${CHEV(-1)}</button><span>${o.i + 1} of ${n}</span>${end ? `<button type="button" class="btn primary" data-act="wrapShare">Share my year</button>` : `<button type="button" class="wy-go" data-act="wrapStep" data-d="1" aria-label="Next">${CHEV(1)}</button>`}</div>`;
  }
  function yearDraw(first) {
    const o = yr; if (!o) return; const k = o.cards[o.i][0], h = yearCard(o);
    if (first) A.openSheet(`<h2 class="sr-only" id="wyT">Your ${o.y}, card by card</h2><div class="wy" data-k="${k}">${h}</div>`, null, () => { if (yr === o) yr = null; }); else { const w = document.querySelector('#sheet .wy'); if (!w) return; w.dataset.k = k; w.innerHTML = h; }
    if (k === 'end') { const put = () => { if (yr !== o) return; try { o.url = o.url || year(o.s).toDataURL('image/jpeg', .92); } catch (e) { o.url = ''; } const i = document.getElementById('wyPic'); if (i && o.url) { i.src = o.url; i.classList.add('in'); } }; const p = ready(); if (kit.ok) put(); else p.then(put); }
  }
  if (window.Wrapped && window.Wrapped.story) {
    ACT.wrapOpen = el => {
      const y = +(el && el.dataset && el.dataset.y) || window.Wrapped.wrapYear() || new Date().getFullYear(), s = window.Wrapped.story(y);
      if (!s) { toast(`No workouts logged in ${y} yet`); if (A.top().name !== 'year') A.go('year'); return; }
      yr = { y, s, cards: yearCards(s), i: 0, url: '' }; const p = ready(), go = () => { if (yr && yr.y === y) yearDraw(true); }; if (kit.ok) go(); else p.then(go);
    };
    ACT.wrapStep = el => { const o = yr; if (!o) return; const i = Math.max(0, Math.min(o.cards.length - 1, o.i + (+el.dataset.d || 0))); if (i === o.i) return; o.i = i; yearDraw(); const b = document.querySelector(`#sheet .wy [data-d="${el.dataset.d}"]:not([disabled]), #sheet .wy [data-act="wrapShare"]`); if (b && document.activeElement === document.body) b.focus({ preventScroll: true }); };
    ACT.wrapClose = () => { yr = null; A.closeSheet(); };
    ACT.wrapShare = () => { const o = yr; if (!o) return; if (!o.url) { ready().then(() => { if (yr === o && o.url) ACT.wrapShare(); }); return; } send({ url: o.url }, `My ${o.y} in GymDay: ${plural(o.s.t.n, 'workout')}`, `GymDay-${o.y}.jpg`); };
    // a swipe over the card goes on or back, like a story
    let sx = null, sy = 0;
    document.addEventListener('pointerdown', e => { sx = e.target.closest && e.target.closest('#sheet .wy') && !e.target.closest('button') ? e.clientX : null; sy = e.clientY; }, true);
    document.addEventListener('pointerup', e => { if (sx === null || !yr) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 44 && Math.abs(dx) > 1.6 * Math.abs(dy)) ACT.wrapStep({ dataset: { d: dx < 0 ? 1 : -1 } }); }, true);
  }

  // ---------------- the sheets ----------------
  // one picture at a time: what is shown, how, its address once drawn, and whether Share was tapped before that
  let cur = null;
  const seg = (o, cr) => `<div class="n-seg sp-seg" role="group" aria-label="What the picture shows">${o.map(([v, t]) => `<button type="button" class="n-segb${v === cr ? ' on' : ''}" data-act="picWay" data-v="${v}" aria-pressed="${v === cr}">${t}</button>`).join('')}</div>`;
  function draw(me) {
    const put = () => { if (cur !== me) return; try { me.url = me.make().toDataURL('image/jpeg', .92); } catch (e) { me.url = ''; if (cur === me) { cur = null; A.closeSheet(); } toast("Couldn't make the picture"); return; } const i = document.getElementById(me.img); if (i) { i.src = me.url; i.alt = me.alt(); i.classList.add('in'); } if (me.wait) { me.wait = false; me.go(); } };
    me.url = ''; const p = ready(); if (kit.ok) put(); else p.then(put);
  }
  function open(me) {
    cur = me;
    A.openSheet(`<h2>${me.title}</h2>${me.ways ? seg(me.ways, me.way) : ''}<img id="${me.img}" class="sp-pic${me.more && me.more() ? ' less' : ''}" alt="The picture is being made">${me.more ? me.more() : ''}<div id="spFoot">${me.foot ? me.foot() : ''}</div>
      <div class="row mt12"><button class="btn grow" data-act="picClose">${me.back ? 'Back' : 'Close'}</button><button class="btn primary grow" data-act="${me.act}"${me.id ? ` data-id="${esc(me.id)}"` : ''}>${S.isAndroid ? 'Share' : 'Save the picture'}</button></div>`, null, () => { if (cur === me) cur = null; });
    draw(me);
  }
  ACT.picClose = () => { const me = cur; A.closeSheet(); if (me && me.back) me.back(); };
  // a photo for the picture: the one my post of this workout has, else one from the phone. It stays on the phone; only the finished picture is shared
  const opened = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  function fromPhone() {
    if (window.__pickImage) return Promise.resolve(window.__pickImage(false, 1)).then(d => { const x = Array.isArray(d) ? d[0] : d; return x ? opened(x) : null; });          // tests
    return new Promise(res => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none'; document.body.appendChild(inp); inp.addEventListener('cancel', () => { inp.remove(); res(null); }); inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) { res(null); return; } const u = URL.createObjectURL(f), im = await opened(u); if (!im) toast("That photo couldn't be opened"); setTimeout(() => URL.revokeObjectURL(u), 4000); res(im); }); inp.click(); });
  }
  async function photoFor(me, other) { const P = !other && window.Posts171 ? window.Posts171.photoOf(me.s) : null; for (let i = 0; P && !P.url && i < 24; i++) { await new Promise(r => setTimeout(r, 250)); P.url = (window.Posts171.photoOf(me.s) || {}).url || ''; } return P && P.url ? opened(P.url) : fromPhone(); }
  const foot = me => { const b = document.getElementById('spFoot'); if (b) b.innerHTML = me.foot ? me.foot() : ''; };
  ACT.picPhoto = async () => { const me = cur; if (!me || !me.s) return; const im = await photoFor(me, true); if (im && cur === me) { me.im = im; draw(me); } };
  ACT.picWay = el => { const me = cur; if (!me || !me.ways || me.way === el.dataset.v) return; if (el.dataset.v === 'photo' && !me.im) { photoFor(me).then(im => { if (im && cur === me) { me.im = im; ACT.picWay(el); } }); return; } me.way = el.dataset.v; const sg = el.closest('.sp-seg'); if (sg) sg.querySelectorAll('button').forEach(b => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); foot(me); draw(me); };
  function send(me, text, file) {
    if (!me.url) { me.wait = true; return; }
    if (S.isAndroid) {
      let ok = false; try { ok = !!(window.Android.shareImage && window.Android.shareImage(me.url, text)); } catch (e) { }
      if (!ok) { try { window.Android.share(text); } catch (e) { } toast('This phone can only share the words, not the picture'); }
      A.closeSheet(); if (me.back) me.back(); return;
    }
    const a = document.createElement('a'); a.href = me.url; a.download = file; document.body.appendChild(a); a.click(); a.remove(); A.closeSheet(); if (me.back) me.back(); toast('Picture saved to your downloads');
  }

  ACT.shareCard = el => {
    const s = D.sessions.find(x => String(x.id) === String(el.dataset.id)); if (!s) return; const f = facts(s);
    const fin = el.closest && el.closest('.ff166') && window.Anim166 ? window.Anim166.back : null;          // from the sheet after a workout: back to it afterwards
    const me = { back: fin, title: 'Share this workout', img: 'cardImg', id: s.id, act: 'shareCardGo', way: 'body', ways: f.ls.length ? [['body', 'Muscles'], ['list', 'Exercises']].concat(window.Lifted171 && window.Lifted171.of(s) ? [['real', 'Real life']] : [], window.__posts171 === false ? [] : [['photo', 'Photo']]) : null, make: () => (me.way === 'real' ? real(s) : me.way === 'photo' && me.im ? onPhoto(s, me.im) : workout(s, me.way)), s, foot: () => (me.way === 'photo' ? '<button type="button" class="n-link sp-chg" data-act="picPhoto">Use another photo</button>' : ''),
      alt: () => `A picture of this workout: ${s.dayName || 'Workout'}, ${f.rows.map(r => r.join(' ').trim()).join(', ')}${f.rec ? `, new record: ${f.rec.ex} ${f.rec.t}` : ''}`, go: () => send(me, `${s.dayName || 'Workout'} · ${A.fmtDur(S.gymMs(s))} in the gym`, `GymDay-${new Date(s.start).getFullYear()}-${pad(new Date(s.start).getMonth() + 1)}-${pad(new Date(s.start).getDate())}.jpg`) };
    if (el.dataset.way === 'photo' && me.ways) { photoFor(me).then(im => { if (im) { me.im = im; me.way = 'photo'; } open(me); }); return; }          // 1.71: from a post with a photo
    open(me);
  };
  // 1.72: from the page Eaten so far
  ACT.eatShare = () => {
    const R = window.Real172, a = R && R.all(); if (!a || !a.i) return; const say1 = R.says(a).replace(/^./, x => x.toLowerCase());
    const me = { title: 'Share what you ate so far', img: 'eatImg', act: 'eatShareGo', make: () => eaten(), alt: () => `A picture: I’ve eaten ${R.kgT(a.kg)} so far, ${say1}`, go: () => send(me, `I’ve eaten ${R.kgT(a.kg)} so far, ${say1}`, 'GymDay-eaten.jpg') }; open(me);
  };
  ACT.eatShareGo = () => { if (cur && cur.act === 'eatShareGo') cur.go(); };
  ACT.shareCardGo = () => { if (cur && cur.act === 'shareCardGo') cur.go(); };

  if (window.Glance && window.Glance.monthFacts) {
    ACT.monthCard = el => {
      const f = window.Glance.monthFacts(+el.dataset.y, +el.dataset.m); if (!f.n) { toast('No workouts in this month to share'); return; }
      const me = { title: `Share ${esc(MON(f.m))} as a picture`, img: 'monthImg', act: 'monthCardGo', way: 'days', kg: false, ways: f.ups.length ? [['days', 'Days'], ['lifts', 'Lifts that went up']] : null, make: () => month(f, me.kg, me.way),
        more: () => (f.kg != null && Math.abs(f.kg) >= .05 ? `<label class="row mt12" style="gap:10px"><input type="checkbox" data-bind="picKg" ${me.kg ? 'checked' : ''} style="width:22px;height:22px"><span class="small grow">Show my body weight change on it<span class="xs dim" style="display:block">Off unless you turn it on: this picture can go to anyone.</span></span></label>` : ''),
        alt: () => `A picture of your month: ${plural(f.n, 'workout')}, ${A.fmtDur(f.ms)} in the gym${f.ups.length ? ', ' + plural(f.ups.length, 'lift') + ' that went up' : ''}`, go: () => send(me, `${MON(f.m)} ${f.y}: ${plural(f.n, 'workout')}, ${A.fmtDur(f.ms)} in the gym`, `GymDay-${f.y}-${pad(f.m + 1)}.jpg`) };
      open(me);
    };
    ACT.monthCardGo = () => { if (cur && cur.act === 'monthCardGo') cur.go(); };
    document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'picKg' && cur) { cur.kg = t.checked; draw(cur); } });
  }
  window.Share166 = { real, eaten, onPhoto, ready, isReady: () => !!(kit && kit.ok), figure, workout, month, year, yearCards, facts, best, now: () => cur, story: () => yr };
})();
