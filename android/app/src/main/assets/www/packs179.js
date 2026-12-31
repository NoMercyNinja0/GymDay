/* GymDay 1.79 · Which pack is better? (packs179.js, packs179.css). It was in GymDay from 1.28 to 1.46 and went out with Eating out;
   this one is new. Two packets side by side, each found by its barcode, by a photo of its nutrition table (read on the phone, label178.js; the account's AI when the phone can't) or by
   its name. What is compared is 100 g (100 ml) of each. Which one is better is not GymDay's opinion: it is the nutrient profile score of the UK's Department of Health (2011 guidance,
   the 2004/05 model): points for energy, saturated fat, sugar and sodium, less the points for fibre and protein; the lower score is the better one. A label that leaves one of the four
   out gets no verdict, only the lines. window.__packs179 = false: not there. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, F = () => window.Food; if (!A || !S || !N || !N.on() || window.__packs179 === false) return;
  const { ACT, esc } = A, { ic } = N, $ = q => document.querySelector(q), num = v => { const x = parseFloat(v); return isFinite(x) ? x : null; }, r = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

  // ---------------- the score ----------------
  const steps = (v, l) => l.filter(x => v > x).length, ten = k => Array.from({ length: 10 }, (_, i) => (i + 1) * k);
  const EN = ten(335), SF = ten(1), SG = [4.5, 9, 13.5, 18, 22.5, 27, 31, 36, 40, 45], NA = ten(90), FB = [0.9, 1.9, 2.8, 3.7, 4.7], PR = [1.6, 3.2, 4.8, 6.4, 8];
  /** v: { kcal, sat, sug, na (mg), fib, p } in 100 g or 100 ml. null when the label leaves out energy, saturated fat, sugar or sodium. */
  function score(v) {
    if (!v || [v.kcal, v.sat, v.sug, v.na].some(x => x == null)) return null; const a = steps(v.kcal * 4.184, EN) + steps(v.sat, SF) + steps(v.sug, SG) + steps(v.na, NA), f = steps(v.fib || 0, FB), p = steps(v.p || 0, PR); return a >= 11 ? a - f : a - f - p;          // from 11 points on protein doesn't count (the model's rule; fruit and nuts, which no label gives in per cent, are left out)
  }
  const ROWS = [['kcal', 'Energy', 'kcal', 0, -1], ['sug', 'Sugar', 'g', 1, -1], ['sat', 'Saturated fat', 'g', 1, -1], ['salt', 'Salt', 'g', 2, -1], ['fib', 'Fibre', 'g', 1, 1], ['p', 'Protein', 'g', 1, 1]], LEAST = { kcal: 15, sug: 1, sat: .5, salt: .1, fib: .7, p: 1 };
  const val = (o, k) => (k === 'salt' ? (o.v.na == null ? null : o.v.na * 2.5 / 1000) : o.v[k]);
  /** Which line is better for whom: 'a', 'b' or '' (as good as the same, or not on one of the labels). */
  function line(a, b, R) { const x = val(a, R[0]), y = val(b, R[0]); if (x == null || y == null) return ''; const d = x - y; if (Math.abs(d) < LEAST[R[0]] || Math.abs(d) < .08 * Math.max(x, y)) return ''; return (d > 0) === (R[4] > 0) ? 'a' : 'b'; }
  function verdict(a, b) {
    const sa = score(a.v), sb = score(b.v), out = { sa, sb, win: '', why: [], miss: null }; if (a.ml !== b.ml) return Object.assign(out, { odd: true });
    if (sa == null || sb == null) { out.miss = [a, b].filter((x, i) => (i ? sb : sa) == null); return out; } if (Math.abs(sa - sb) >= 2) out.win = sa < sb ? 'a' : 'b';
    const W = { kcal: 'fewer calories', sug: 'less sugar', sat: 'less saturated fat', salt: 'less salt', fib: 'more fibre', p: 'more protein' }; if (out.win) out.why = ROWS.filter(R => line(a, b, R) === out.win).map(R => W[R[0]]); return out;
  }

  // ---------------- a packet: by its barcode, its label or its name ----------------
  const box = (name, ml, v, from) => ({ name: String(name || 'Packet').slice(0, 80), ml: !!ml, v, from });
  async function ofRow(x) {
    const b = F().dbFood(x).base; let m = null; try { await window.Supps.loadMicro(); m = window.Supps.rowOf(x.id); const s = window.FOODMICRO && window.FOODMICRO.d[x.id]; if (s) { const p = s.split(','); m = m || []; m.sg = num(p[26]); m.sf = num(p[27]); m.na = num(p[18]); } } catch (e) { /* without them there is no verdict, and it says so */ }
    return box(x.name, /\b(drink|juice|soda|cola|milk|lassi|water|tea|coffee|beverage|shake)\b/i.test(x.name) && !/powder|mix|biscuit|chocolate/i.test(x.name) && b.kcal < 120, { kcal: num(b.kcal), p: num(b.p), fib: b.fib > 0 ? num(b.fib) : null, sug: m ? m.sg : null, sat: m ? m.sf : null, na: m ? m.na : null }, 'GymDay’s list');          // (a shared label without fibre has 0 in the list: not known)
  }
  function ofOff(p) { const q = p.per100, hx = p.hx || []; if (!q || q.kcal == null) return null; return box(p.name, /\bml\b/i.test(p.qty || '') || /\bml\b/i.test(p.serv || ''), { kcal: num(q.kcal), p: num(q.p), fib: q.fib > 0 ? num(q.fib) : null, sug: num(hx[0]), sat: num(hx[1]), na: hx[2] == null ? null : hx[2] * 400 }, p.src === 'shared' ? 'its label' : 'Open Food Facts'); }
  async function byCode(code) { const f = F(); await f.loadDb(); const x = f.packOf ? await f.packOf(code) : null; if (x) return ofRow(x); const p = await f.offProduct(code); return p ? ofOff(p) : null; }
  async function byPhoto(ph) {
    const R = window.Read178; if (R && R.can()) { const g = await R.label(ph.full || ph.big); if (g.ok) { const n = g.n; return box('', g.ml, { kcal: num(n.kcal), p: num(n.p), fib: num(n.fib), sug: num(n.sug), sat: num(n.sat), na: n.na != null ? num(n.na) : n.salt != null ? n.salt * 400 : null }, 'its label'); } }
    const C = window.Cloud; if (!C || !C.packRead || !(C.signedIn && C.signedIn())) throw new Error('That label couldn’t be read. Hold the camera flat over the nutrition table and try again.');
    const q = await C.packRead([ph.big]), k = q && q.pack; if (!k) throw new Error('No nutrition table was found in that photo.'); const u = k.per100 || {}; return box([k.brand, k.product].filter(Boolean).join(' '), k.unit === 'ml', { kcal: num(u.kcal), p: num(u.protein), fib: num(u.fibre), sug: num(u.sugars), sat: num(u.sat_fat), na: u.salt_g == null ? null : u.salt_g * 400 }, 'its label');
  }

  // ---------------- the sheet ----------------
  let T = null;          // { a, b, busy: 'a' | 'b' | '', err, find: 'a' | 'b' | '', q, list }
  const slot = k => {
    const o = T[k], n = k === 'a' ? 'First pack' : 'Second pack';
    if (T.busy === k) return `<div class="pk9-s"><div class="pk9-n">${n}</div><div class="pk9-w" role="status">Looking…</div></div>`;
    if (o) return `<div class="pk9-s has"><div class="pk9-n">${esc(o.name)}</div><div class="pk9-f">${esc(o.from)}</div><button type="button" class="n-link" data-act="pk9Out" data-k="${k}">Another one</button></div>`;
    return `<div class="pk9-s"><div class="pk9-n">${n}</div><button type="button" class="btn" data-act="pk9Scan" data-k="${k}">${ic('barcode', 20, 2)}<span>Barcode</span></button><button type="button" class="btn" data-act="pk9Photo" data-k="${k}">${ic('camera', 20, 2)}<span>Its label</span></button><button type="button" class="n-link" data-act="pk9Find" data-k="${k}">Type its name</button></div>`;
  };
  const show = (o, R) => { const v = val(o, R[0]); return v == null ? '<i>not on it</i>' : `${r(v, R[3])}\u00a0${R[2]}`; };
  function result() {
    if (!T.a || !T.b) return ''; const { a, b } = T, V = verdict(a, b), W = V.win ? T[V.win] : null;
    const head = V.odd ? `<h3>One is a drink, the other isn’t</h3><p>They can’t be scored against each other. The lines below are for 100 ml and 100 g.</p>` : W ? `<h3>${ic('check', 22, 2.8)}<span>${esc(W.name)} is the better one</span></h3><p>${V.why.length ? cap(V.why.join(', ')) + '.' : 'By a little on several lines.'}</p>`
      : V.miss ? `<h3>No clear answer</h3><p>${esc(V.miss.map(x => x.name).join(' and '))}: ${V.miss.length > 1 ? 'their labels don’t' : 'its label doesn’t'} give everything a verdict needs (energy, sugar, saturated fat and salt).</p>` : `<h3>As good as the same</h3><p>The two come out alike for ${a.ml ? '100 ml' : '100 g'}. Take the one you like, or the smaller pack.</p>`;
    const both = !V.miss && !V.odd ? [V.sa, V.sb].every(x => x >= (a.ml ? 1 : 4)) : false;
    return `<div class="pk9-v${W ? ' win' : ''}">${head}</div><table class="pk9-t"><thead><tr><th scope="col">In ${a.ml && b.ml ? '100 ml' : '100 g'}</th><th scope="col">${esc(short(a.name))}</th><th scope="col">${esc(short(b.name))}</th></tr></thead><tbody>${ROWS.map(R => { const w = line(a, b, R); return `<tr><th scope="row">${R[1]}</th>${['a', 'b'].map(k => `<td class="${w === k ? 'w' : ''}">${w === k ? ic('check', 15, 3) + '<span class="sr-only">better: </span>' : ''}${show(T[k], R)}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
      ${both ? '<p class="pk9-b">Both are packets to have now and then: a food that scores 4 points or more counts as less healthy, a drink from 1 point on.</p>' : ''}${!V.miss && !V.odd ? `<p class="small muted mt8">Score: ${V.sa} and ${V.sb}. Lower is better.</p>` : ''}${[a, b].some(o => o.from !== 'its label') ? '<p class="xs dim mt8">Numbers from labels that people shared. Makers change recipes, so look at your packs too.</p>' : ''}${window.srcLine('npm')}`;
  }
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1), short = n => (n.length > 26 ? n.slice(0, 25).trim() + '…' : n);
  const list = () => `<div class="search mt12"><span class="ic">⌕</span><input class="input" id="pk9Q" type="search" placeholder="Biscuits, noodles, a brand" value="${esc(T.q || '')}" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Search packets"></div><div id="pk9L">${rows()}</div>`;
  const rows = () => (T.list || []).map((x, i) => `<button type="button" class="n-row" data-act="pk9Pick" data-i="${i}"><span class="n-rowt"><span class="n-rown">${esc(x.name)}</span><span class="n-rows">${Math.round(x.kcal)} kcal in 100 g</span></span></button>`).join('') || (T.q && T.q.length > 2 ? '<p class="small muted mt12">Nothing found. Try the brand, or photograph the label.</p>' : '');
  function paint() {
    if (!T) return; const h = `<h2>Which pack is better?</h2><p class="small muted">Two packets of the same kind, 100 g against 100 g.</p><div class="pk9-two">${slot('a')}${slot('b')}</div>${T.err ? `<p class="pk9-e" role="alert">${esc(T.err)}</p>` : ''}${T.find ? list() : result()}<button type="button" class="btn block mt16" data-act="closeSheet">Close</button>`;
    const b = $('#pk9'); if (b) b.innerHTML = h; else A.openSheet(`<div id="pk9">${h}</div>`, s => { s.querySelector('.panel').classList.add('kc-tall'); }, () => { T = null; });
    const q = $('#pk9Q'); if (q) { q.focus({ preventScroll: true }); q.addEventListener('input', () => { if (!T) return; T.q = q.value; clearTimeout(T.t); T.t = setTimeout(find, 160); }); }
  }
  async function find() {
    if (!T) return; const q = String(T.q || '').trim(), f = F(); if (q.length < 2) { T.list = []; } else { await f.loadDb(); if (!T) return; const l = (f.search(q, -1) || []).filter(x => x && x.id && (x.src === 7 || x.src === 8)); T.list = l.slice(0, 12); }
    const b = $('#pk9L'); if (b) b.innerHTML = rows();
  }
  async function put(k, job) { if (!T) return; const me = T; me.busy = k; me.err = ''; me.find = ''; paint(); try { const o = await job(); if (T !== me) return; if (!o) me.err = 'That packet isn’t in the list yet. Photograph its nutrition table instead.'; else { if (!o.name || o.name === 'Packet') o.name = k === 'a' ? 'First pack' : 'Second pack'; me[k] = o; } } catch (e) { if (T !== me) return; me.err = (e && e.message) || 'That didn’t work. Try again.'; } me.busy = ''; paint(); }
  ACT.packCmp = () => { T = { a: null, b: null, busy: '', err: '', find: '' }; if (F()) F().loadDb().catch(() => { }); paint(); };
  // from a packet that was scanned or found: it is the first one
  const can = f => !!f && (f.src === 7 || f.src === 8 || (f.kind === 'off' && !!f.per100));
  ACT.pk9From = () => { const f = F() && F().picked && F().picked(); if (!can(f)) return ACT.packCmp(); const x = f.fid && F().rowById ? F().rowById(f.fid) : null; A.closeSheet(); ACT.packCmp(); put('a', async () => (x ? ofRow(x) : ofOff(f.off))); };
  ACT.pk9Out = el => { if (T) { T[el.dataset.k] = null; T.err = ''; paint(); } };
  ACT.pk9Find = el => { if (T) { T.find = el.dataset.k; T.q = ''; T.list = []; T.err = ''; paint(); } };
  ACT.pk9Pick = el => { if (!T) return; const x = (T.list || [])[+el.dataset.i], k = T.find; if (x) put(k, () => ofRow(x)); };
  ACT.pk9Scan = async el => { if (!T) return; const k = el.dataset.k, me = T, q = await F().scanCode('food'); if (T !== me) return; if (q.code) return put(k, () => byCode(q.code)); if (q.err === 'cancelled') return; me.err = q.err === 'not_product' ? 'That isn’t a product’s barcode.' : 'The barcode reader works in the app on your phone. Here, type the name or use a photo of the label.'; paint(); };
  ACT.pk9Photo = async el => { if (!T) return; const k = el.dataset.k, me = T, ph = await F().pickPhoto(true, true); if (T !== me || !ph) return; put(k, () => byPhoto(ph)); };

  window.Packs179 = { can, score, verdict, line, ofRow, ofOff, ROWS, state: () => T };
})();
