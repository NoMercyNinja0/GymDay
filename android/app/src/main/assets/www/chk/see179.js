// GymDay 1.79 (28): is there nudity in this photo? It runs on the phone itself, in the background (a worker), and nothing is sent anywhere.
// The numbers are those of NSFW JS (MIT licence, © Infinite Red, Inc.), a small MobileNet V2: chk/nude.json is the list of its steps, chk/nude.bin its
// weights, one byte each. This file only does the arithmetic. In a worker: in { net, bin } once, then { id, d, w, h } (the picture, four bytes a point);
// out { ready: 1 }, then { id, v }: how sure it is, 0 to 1. Without a worker the page goes through look() a step at a time.
'use strict';
// the bytes become numbers once, and each step gets its kernel in the order in which it is read
function ready(j, bin) {
  const num = w => { const a = new Float32Array(w[1]), [o, n, k, m] = w; for (let i = 0; i < n; i++) a[i] = bin[o + i] * k + m; return a; };
  const S = j.steps.map(s => Object.assign({}, s)), used = S.map(() => 0); S.forEach(s => (s.i || []).forEach(i => { used[i]++; }));
  S.forEach(s => {
    if (s.t === 'conv' || s.t === 'fc') {          // [.., in, out] → one row for each thing that comes out
      const a = num(s.w), sh = s.sh, out = sh[sh.length - 1], per = a.length / out, b = new Float32Array(a.length); for (let o = 0; o < out; o++) for (let i = 0; i < per; i++) b[o * per + i] = a[i * out + o]; s.K = b;
    } else if (s.t === 'dw') s.K = num(s.w);
    if (s.b && s.t !== 'bn') s.B = num(s.b);
    if (s.t === 'bn') { const g = num(s.g), b = num(s.b), m = num(s.m), v = num(s.v), n = g.length; s.A = new Float32Array(n); s.C = new Float32Array(n); for (let i = 0; i < n; i++) { const a = g[i] / Math.sqrt(v[i] + s.e); s.A[i] = a; s.C[i] = b[i] - m[i] * a; } }
  });
  return { S, used };
}
const act = (y, a) => { if (a === 'relu' || a === 'relu6') { const m = a === 'relu6' ? 6 : Infinity; for (let i = 0; i < y.length; i++) { const v = y[i]; if (v < 0) y[i] = 0; else if (v > m) y[i] = m; } } if (a === 'softmax') { let mx = -Infinity, t = 0; for (const v of y) if (v > mx) mx = v; for (let i = 0; i < y.length; i++) { y[i] = Math.exp(y[i] - mx); t += y[i]; } for (let i = 0; i < y.length; i++) y[i] /= t; } return y; };
const same = (n, k, s, on) => { if (!on) return [Math.floor((n - k) / s) + 1, 0]; const o = Math.ceil(n / s), p = Math.max(0, (o - 1) * s + k - n); return [o, p >> 1]; };
function conv(x, s) {
  const [kh, kw, ci, co] = s.sh, st = s.s, [oh, pt] = same(x.h, kh, st, s.same), [ow, pl] = same(x.w, kw, st, s.same), X = x.d, K = s.K, B = s.B, Y = new Float32Array(oh * ow * co);
  if (kh === 1 && kw === 1 && st === 1) {          // most of the work: every point by itself, four rows of the kernel at a time
    const n = oh * ow;
    for (let p = 0; p < n; p++) {
      const a = p * ci, y = p * co; let o = 0;
      for (; o + 3 < co; o += 4) {
        let k0 = o * ci, k1 = k0 + ci, k2 = k1 + ci, k3 = k2 + ci, s0 = 0, s1 = 0, s2 = 0, s3 = 0, i = a; const e = a + ci;
        for (; i < e; i++) { const v = X[i]; if (v !== 0) { s0 += v * K[k0]; s1 += v * K[k1]; s2 += v * K[k2]; s3 += v * K[k3]; } k0++; k1++; k2++; k3++; }
        Y[y + o] = s0; Y[y + o + 1] = s1; Y[y + o + 2] = s2; Y[y + o + 3] = s3;
      }
      for (; o < co; o++) { let k = o * ci, t = 0; for (let i = a, e = a + ci; i < e; i++) t += X[i] * K[k++]; Y[y + o] = t; }
    }
  } else {
    const per = kh * kw * ci;
    for (let r = 0; r < oh; r++) for (let c = 0; c < ow; c++) for (let o = 0; o < co; o++) {
      let t = 0; for (let i = 0; i < kh; i++) { const yy = r * st - pt + i; if (yy < 0 || yy >= x.h) continue; for (let j = 0; j < kw; j++) { const xx = c * st - pl + j; if (xx < 0 || xx >= x.w) continue; const a = (yy * x.w + xx) * ci, k = o * per + (i * kw + j) * ci; for (let q = 0; q < ci; q++) t += X[a + q] * K[k + q]; } }
      Y[(r * ow + c) * co + o] = t;
    }
  }
  if (B) for (let p = 0, i = 0; p < oh * ow; p++) for (let o = 0; o < co; o++) Y[i++] += B[o];
  return { d: act(Y, s.a), h: oh, w: ow, c: co };
}
function deep(x, s) {          // each layer by itself
  const [kh, kw, ch] = s.sh, st = s.s, [oh, pt] = same(x.h, kh, st, s.same), [ow, pl] = same(x.w, kw, st, s.same), X = x.d, K = s.K, B = s.B, Y = new Float32Array(oh * ow * ch);
  for (let r = 0; r < oh; r++) for (let c = 0; c < ow; c++) {
    const y = (r * ow + c) * ch;
    for (let i = 0; i < kh; i++) { const yy = r * st - pt + i; if (yy < 0 || yy >= x.h) continue; for (let j = 0; j < kw; j++) { const xx = c * st - pl + j; if (xx < 0 || xx >= x.w) continue; let a = (yy * x.w + xx) * ch, k = (i * kw + j) * ch; for (let q = 0; q < ch; q++) Y[y + q] += X[a++] * K[k++]; } }
    if (B) for (let q = 0; q < ch; q++) Y[y + q] += B[q];
  }
  return { d: act(Y, s.a), h: oh, w: ow, c: ch };
}
const begin = (net, px) => ({ n: 0, V: [], left: net.used.slice(), px, out: null });
function step(net, r) {          // one step; true when it was the last
  const { S } = net, n = r.n++, s = S[n], V = r.V, I = (s.i || []).map(i => V[i]), a = I[0]; let y;
  if (s.t === 'in') { const p = r.px, d = new Float32Array(p.length); for (let i = 0; i < d.length; i++) d[i] = p[i] / 255; y = { d, h: 224, w: 224, c: 3 }; }
  else if (s.t === 'pad') { const [t, b, l, q] = s.p, h = a.h + t + b, w = a.w + l + q, d = new Float32Array(h * w * a.c); for (let k = 0; k < a.h; k++) d.set(a.d.subarray(k * a.w * a.c, (k + 1) * a.w * a.c), ((k + t) * w + l) * a.c); y = { d, h, w, c: a.c }; }
  else if (s.t === 'conv') y = conv(a, s);
  else if (s.t === 'dw') y = deep(a, s);
  else if (s.t === 'bn') { const d = a.d, c = a.c, A = s.A, C = s.C; for (let i = 0; i < d.length;) for (let q = 0; q < c; q++, i++) d[i] = d[i] * A[q] + C[q]; y = a; }          // in place: nothing else reads what it had
  else if (s.t === 'relu') { const d = a.d, m = s.x == null ? Infinity : s.x; for (let i = 0; i < d.length; i++) { const v = d[i]; d[i] = v < 0 ? 0 : v > m ? m : v; } y = a; }
  else if (s.t === 'add') { const d = new Float32Array(a.d.length), b = I[1].d; for (let i = 0; i < d.length; i++) d[i] = a.d[i] + b[i]; y = { d, h: a.h, w: a.w, c: a.c }; }
  else if (s.t === 'avg') { const k = s.k, h = Math.floor(a.h / k), w = Math.floor(a.w / k), d = new Float32Array(h * w * a.c); for (let e = 0; e < h; e++) for (let c = 0; c < w; c++) for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) for (let q = 0; q < a.c; q++) d[(e * w + c) * a.c + q] += a.d[((e * k + i) * a.w + c * k + j) * a.c + q] / (k * k); y = { d, h, w, c: a.c }; }
  else if (s.t === 'mul' || s.t === 'sub') { const d = a.d, v = s.v; if (s.t === 'mul') for (let i = 0; i < d.length; i++) d[i] *= v; else for (let i = 0; i < d.length; i++) d[i] -= v; y = a; }
  else if (s.t === 'soft') y = { d: act(a.d, 'softmax'), h: 1, w: 1, c: a.c };
  else if (s.t === 'flat') y = { d: a.d, h: 1, w: 1, c: a.d.length };
  else if (s.t === 'fc') { const [ci, co] = s.sh, d = new Float32Array(co); for (let o = 0; o < co; o++) { let t = s.B ? s.B[o] : 0; for (let i = 0; i < ci; i++) t += a.d[i] * s.K[o * ci + i]; d[o] = t; } y = { d: act(d, s.a), h: 1, w: 1, c: co }; }
  else throw new Error(s.t);
  V[n] = y; (s.i || []).forEach(i => { if (--r.left[i] === 0) V[i] = null; });          // what is not needed any more goes
  if (r.n < S.length) return false; r.out = Array.from(y.d); r.V = null; return true;
}
const run = (net, px) => { const r = begin(net, px); while (!step(net, r)); return r.out; };
// a part of the picture made 224 × 224, mirrored or not, by averaging what falls into each point (a triangle as wide as the picture is shrunk). Done here and not
// by the page's own drawing, which is different in every browser: the answer would be too
function fit(d, w, h, x0, y0, cw, ch, flip) {
  const N = 224, line = (n, o) => { const k = n / N, r = Math.max(1, k), L = []; for (let i = 0; i < N; i++) { const c = (i + 0.5) * k, a = Math.max(0, Math.floor(c - r + 0.5)), b = Math.min(n, Math.floor(c + r + 0.5)), W = []; let t = 0; for (let x = a; x < b; x++) { const v = Math.max(0, 1 - Math.abs((x + 0.5 - c) / r)); W.push(v); t += v; } L.push([a + o, W.map(v => v / t)]); } return L; };
  const X = line(cw, x0), Y = line(ch, y0), top = Y[0][0], rows = Y[N - 1][0] + Y[N - 1][1].length - top, T = new Float32Array(rows * N * 3), out = new Uint8Array(N * N * 3);
  for (let y = 0; y < rows; y++) for (let i = 0; i < N; i++) { const [a, W] = X[i]; let p = ((y + top) * w + a) * 4, r = 0, g = 0, b = 0; for (let k = 0; k < W.length; k++, p += 4) { r += d[p] * W[k]; g += d[p + 1] * W[k]; b += d[p + 2] * W[k]; } const o = (y * N + i) * 3; T[o] = r; T[o + 1] = g; T[o + 2] = b; }
  for (let j = 0; j < N; j++) { const [a, W] = Y[j]; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { let v = 0, p = ((a - top) * N + i) * 3 + c; for (let k = 0; k < W.length; k++, p += N * 3) v += T[p] * W[k]; out[(j * N + (flip ? N - 1 - i : i)) * 3 + c] = v + 0.5; } }
  return out;
}
// up to three looks: the whole picture, and when that one is unsure its mirror image and its middle: the average of the three
function* look(net, d, w, h) {
  const m = [Math.floor(w * 0.1), Math.floor(h * 0.1)], ask = function* (px) { const r = begin(net, px); while (!step(net, r)) yield; return r.out[1] + r.out[3]; };
  const a = yield* ask(fit(d, w, h, 0, 0, w, h)); if (!(a >= 0.5)) return a;
  const b = yield* ask(fit(d, w, h, 0, 0, w, h, true)), c = yield* ask(fit(d, w, h, m[0], m[1], Math.max(1, Math.floor(w * 0.9) - m[0]), Math.max(1, Math.floor(h * 0.9) - m[1]))); return (a + b + c) / 3;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let N = null;
  self.onmessage = e => {
    const q = e.data || {}; if (q.net) { N = ready(q.net, new Uint8Array(q.bin)); self.postMessage({ ready: 1 }); return; }
    let v = NaN; try { const g = look(N, new Uint8Array(q.d), q.w, q.h); let r = g.next(); while (!r.done) r = g.next(); v = r.value; } catch (x) { v = NaN; } self.postMessage({ id: q.id, v });
  };
} else if (typeof module !== 'undefined') module.exports = { ready, run, begin, step, fit, look };
else window.See179 = { ready, look };
