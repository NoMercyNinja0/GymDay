/* GymDay 1.78 · reading a picture on the phone itself (read178.js).
   The phone has a text reader of its own: Play services' on Android, Apple's Vision on the iPhone (Android.readText → window.onText). Nothing leaves the phone and it works
   without internet. A browser has none, so there the buttons don't show.
   words(canvas) → { w, h, words } or { err } · label(picture) → what its nutrition table says (label178.js), only when two looks at it say the same and the numbers add up ·
   the small camera in the number pad (88): the weight on a plate, a dumbbell or a stack, offered as numbers to tap (camnum178.js) */
(function () {
  'use strict';
  const S = window.Store, A = window.App; if (!S || !A) return;
  const B = S.isAndroid ? window.Android : (window.__native || null), $ = A.$, esc = A.esc, L = () => window.Label178, C = () => window.Cam178;
  let able = null, seq = 0; const wait = new Map(), say8 = t => { if (window.toast) window.toast(t); };
  /** Can this phone read a picture by itself? (tests: window.__readText(dataUrl) stands in for the phone) */
  const can = () => { if (window.__readText) return true; if (able == null) { try { able = !!(B && B.readText && B.canReadText && B.canReadText()); } catch (e) { able = false; } } return able; };
  window.onText = (id, r) => { const w = wait.get(id); if (!w) return; wait.delete(id); clearTimeout(w.t); w.f(r && r.words ? r : { err: (r && r.err) || 'failed' }); };
  function words(c) {
    const url = typeof c === 'string' ? c : c.toDataURL('image/jpeg', .92); if (window.__readText) return Promise.resolve(window.__readText(url)).then(r => (r && r.words ? r : { err: (r && r.err) || 'failed' }), () => ({ err: 'failed' }));
    return new Promise(f => { const id = 'r' + (++seq); wait.set(id, { f, t: setTimeout(() => { if (wait.delete(id)) f({ err: 'slow' }); }, 15000) }); try { B.readText(id, url); } catch (e) { clearTimeout(wait.get(id).t); wait.delete(id); f({ err: 'failed' }); } }).then(r => { if (r.err === 'unavailable') able = false; return r; });
  }
  const picture = src => (typeof src !== 'string' ? Promise.resolve(src) : new Promise(f => { const i = new Image(); i.onload = () => f(i); i.onerror = () => f(null); i.src = src; }));
  /** A part of a picture (box: in its own pixels; none: all of it), turned by turn degrees, its longer side `side` pixels long. back(x, y): where a point of it is in the picture. */
  function cut(im, box, side, turn) {
    const W = im.naturalWidth || im.videoWidth || im.width, H = im.naturalHeight || im.videoHeight || im.height, [x0, y0, x1, y1] = box || [0, 0, W, H], w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), k = Math.min(side / Math.max(w, h), 2.5), q = Math.round((turn || 0) / 90) % 2, c = document.createElement('canvas'), a = (turn || 0) * Math.PI / 180; c.width = Math.max(1, Math.round((q ? h : w) * k)); c.height = Math.max(1, Math.round((q ? w : h) * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.rotate(a); g.scale(k, k); g.translate(-(x0 + x1) / 2, -(y0 + y1) / 2); g.drawImage(im, 0, 0, W, H);
    return { c, back: (x, y) => { const dx = (x - c.width / 2) / k, dy = (y - c.height / 2) / k; return [(x0 + x1) / 2 + dx * Math.cos(a) + dy * Math.sin(a), (y0 + y1) / 2 - dx * Math.sin(a) + dy * Math.cos(a)]; } };
  }

  // ---------------- 93: a nutrition table ----------------
  /** What the table in a picture says: { ok, n (for 100 g or 100 ml), ml, serv, servMl, looks } or { ok: false, why }. src: a data URL or a picture that is loaded. */
  async function label(src) {
    const im = await picture(src), P = L(); if (!im || !P || !can()) return { ok: false, why: 'picture' }; const seen = [];
    const look = async (box, side, turn) => { const p = cut(im, box, side, turn), r = await words(p.c); if (r.err) return { err: r.err }; const w = P.where(r), res = P.parse(r); let to = null; if (w) { const a = p.back(w.box[0] * p.c.width / (r.w || p.c.width), w.box[1] * p.c.height / (r.h || p.c.height)), b = p.back(w.box[2] * p.c.width / (r.w || p.c.width), w.box[3] * p.c.height / (r.h || p.c.height)); to = { box: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], turn: ((turn || 0) + w.turn) % 360, n: w.n }; } const x = { res, to, n: to ? to.n : 0 }; seen.push(x); return x; };
    // the whole picture first; lying on its side or upside down it names no nutrients, so it is turned
    let best = null; for (const t of [0, 90, 270, 180]) { const x = await look(null, 1600, t); if (x.err) return { ok: false, why: x.err, looks: seen.length }; if (!best || x.n > best.n) best = x; if (best.n >= 4) break; } if (best.n < 3) return { ok: false, why: 'no table', looks: seen.length };
    const same = x => { for (const y of seen) if (y !== x) { const g = P.agree(x.res, y.res); if (g.ok) return Object.assign(g, { looks: seen.length }); } return null; };
    // then closer, only the table, at other sizes: what two looks agree on is taken
    for (const side of [1500, 1100, 1900]) { const at = seen.slice().sort((a, b) => b.n - a.n)[0].to, x = await look(at.box, side, at.turn); if (x.err) return { ok: false, why: x.err, looks: seen.length }; const g = same(x); if (g) return g; }
    const why = seen.map(x => x.res).find(r => !r.ok); return { ok: false, why: seen.some(x => x.res.ok) ? 'only one reading' : (why && why.why) || 'no table', looks: seen.length };
  }
  /** The same as the AI's answer (one serving; 100 g when the label doesn't say how much one is), so that the rest of the food page needs to know nothing new. */
  function asLabel(got, name) {
    const n = got.n, g = got.serv > 0 ? got.serv : 100, ml = got.serv > 0 ? got.servMl : got.ml, k = g / 100, v = (x, d) => (x == null ? null : Math.round(x * k * d) / d); return { label: { product: name || '', brand: '', serving_label: String(Math.round(g * 10) / 10) + (ml ? ' ml' : ' g'), serving_g: g, kcal: v(n.kcal, 1), protein: v(n.p, 100), carbs: v(n.c, 100), fat: v(n.f, 100), fibre: v(n.fib, 100), sugar: v(n.sug, 100), sat: v(n.sat, 100), salt: n.salt != null ? v(n.salt, 100) : n.na != null ? v(n.na * 2.5 / 1000, 100) : null }, own: 1, hx: [n.sug, n.sat, n.salt != null ? n.salt : n.na != null ? n.na * 2.5 / 1000 : null] };
  }

  // ---------------- 88: a weight, in the number pad ----------------
  let live = null; const unit = () => A.unit(), SOON = 'Your phone is getting its text reader ready. Try again in a minute.';          // unit: kg or lb
  const busy = () => !!live;
  /** The words of one picture → the weights in it, in the person's unit. Nothing found: it is looked at turned, for a dumbbell held on its side. */
  async function weights(src) {
    const im = await picture(src); if (!im) return []; for (const t of [0, 90, 270, 180]) { const r = await words(cut(im, null, 1400, t).c); if (r.err) return { err: r.err }; const l = C().offer(C().find(r), unit()); if (l.length) return l; } return [];
  }
  /** The camera's picture in place of the pad's keys. o: { host (where it goes), put(v) (a number was tapped), end() (closed) } */
  async function camera(o) {
    if (live) return stop(); const me = live = { o, S: C().steady(), at: Date.now(), n: 0 }, h = o.host; if (o.begin) o.begin(); h.innerHTML = `<div class="c8-view"><video class="c8-vid" playsinline muted autoplay></video><i class="c8-aim" aria-hidden="true"></i><button class="c8-x" data-c8="x" aria-label="Close the camera">✕</button></div><p class="c8-say" role="status">Point at the number on the plate, the dumbbell or the stack.</p><div class="c8-got" role="group" aria-label="Numbers in the picture"></div>`; h.hidden = false;
    try {
      const M = navigator.mediaDevices; if (!M || !M.getUserMedia) throw 0; const st = await M.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } }); if (live !== me) { st.getTracks().forEach(t => t.stop()); return; } me.st = st; const v = h.querySelector('video'); v.srcObject = st; try { await v.play(); } catch (e) { /* it starts by itself */ } tick(me, v);
    } catch (e) { if (live === me) say(me, 'The camera’s picture can’t be shown here. A photo works too.', 'photo'); }          // not allowed, or an older phone: a photo from the camera app instead
  }
  async function tick(me, v) {
    if (live !== me) return; if (Date.now() - me.at > 45000) return say(me, 'The camera is resting, to save the battery.', 'again');
    if (v.videoWidth > 0 && !document.hidden) {
      // only what the small view shows (the picture fills it from the middle), and a little around it
      const W = v.videoWidth, H = v.videoHeight, k = Math.max(v.clientWidth / W, v.clientHeight / H) || 1, w = Math.min(W, 1.12 * v.clientWidth / k), h = Math.min(H, 1.12 * v.clientHeight / k), r = await words(cut(v, w > 40 && h > 20 ? [(W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2] : null, 1000, 0).c); if (live !== me) return;
      if (r.err === 'downloading') { stop(); say8(SOON); return; } if (r.err === 'unavailable') { stop(); say8('This phone can’t read a picture by itself'); return; }
      if (!r.err) { const l = C().offer(me.S.add(C().find(r)), unit()); me.n++; show(me, l); }
    }
    setTimeout(() => tick(me, v), 260);
  }
  const chip = x => `<button class="np-chip c8-n" data-c8v="${x.v}" aria-label="${A.fmtW(x.v)} ${x.u}${x.from ? ', written as ' + esc(x.from) : ''}">${A.fmtW(x.v)}${x.from ? ` <small>${esc(x.from)}</small>` : ''}</button>`;
  function show(me, l) { const g = me.o.host.querySelector('.c8-got'), k = l.map(x => x.v + x.u).join(); if (!g || me.k === k) return; if (!l.length && me.k && Date.now() - me.seen < 1600) return; if (l.length) me.seen = Date.now(); me.k = k; g.innerHTML = l.map(chip).join(''); const s = me.o.host.querySelector('.c8-say'); if (s) s.textContent = l.length ? 'Tap the right one.' : 'Point at the number on the plate, the dumbbell or the stack.'; }
  function off(me) { if (me.st) me.st.getTracks().forEach(t => t.stop()); me.st = null; }
  // the picture is over: why, and what can be done
  function say(me, t, then) { off(me); const h = me.o.host, s = h.querySelector('.c8-say'), g = h.querySelector('.c8-got'), v = h.querySelector('.c8-view'); if (v) v.classList.add('off'); if (s) s.textContent = t; if (g) g.innerHTML = `<button class="np-chip" data-c8="${then}">${then === 'photo' ? 'Take a photo' : 'Look again'}</button><button class="np-chip" data-c8="x">Back to the keys</button>`; }
  function stop() { const me = live; if (!me) return; live = null; off(me); me.o.host.hidden = true; me.o.host.innerHTML = ''; if (me.o.end) me.o.end(); }
  // the camera app's photo, read once; its numbers then stand in the pad's top line
  async function photo(o) {
    const pick = window.Food && window.Food.pickPhoto, ph = pick ? await pick(true, true) : null; if (!ph) return; say8('Looking for the number…'); const l = await weights(ph.full || ph.big);
    if (l.err) return say8(l.err === 'downloading' ? SOON : 'That picture couldn’t be read. Type the weight instead.'); if (!l.length) return say8('No weight found in that picture. Go closer, or type it.'); say8('Tap the right one'); if (o.found) o.found(l);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.addEventListener('click', e => {
    const me = live, t = me && e.target.closest && e.target.closest('[data-c8], [data-c8v]'); if (!t || !me.o.host.contains(t)) return; e.stopPropagation(); const o = me.o; stop();
    if (t.dataset.c8v) o.put(t.dataset.c8v); else if (t.dataset.c8 === 'again') camera(o); else if (t.dataset.c8 === 'photo') photo(o);
  }, true);
  window.Read178 = { can, words, label, asLabel, weights, camera, stop, busy, cut };
})();
