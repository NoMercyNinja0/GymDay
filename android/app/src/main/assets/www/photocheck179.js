/* GymDay 1.79 (28): a photo is looked at before it goes into a club: in a post, with a shared meal, as a profile picture or a club's logo. It
   happens on this phone, in the background, with a small free model that comes with the app (chk/see179.js does the arithmetic); nothing is sent
   anywhere for it. Only a photo that very likely shows nudity is held back, and the person is told. When the check can't run, the photo goes in as
   before: people can report it, and what is reported is hidden (safety.js). Off: window.__photo179 = false. */
(function () {
  'use strict';
  const LINE = 0.75, WAIT = 15000, START = 5000, REST = 60000, on = () => window.__photo179 !== false;
  let W = null, net = null, id = 0, rest = 0; const open = new Map();
  const get = u => fetch(u).then(r => { if (!r.ok && r.status !== 0) throw new Error('not there'); return r; });
  const files = () => Promise.all([get('chk/nude.json').then(r => r.json()), get('chk/nude.bin').then(r => r.arrayBuffer())]);
  const end = () => { if (W && W.terminate) W.terminate(); W = null; net = null; };          // a minute after the last photo its memory goes back to the phone
  const later = () => { clearTimeout(rest); rest = setTimeout(end, REST); };
  function worker() {
    return net || (net = files().then(([j, b]) => {
      let w; try { w = new Worker('chk/see179.js'); } catch (e) { return here(j, b); }
      return new Promise((ok, no) => {
        const t = setTimeout(() => no(new Error('slow')), START);
        w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); clearTimeout(t); open.forEach(f => f(NaN)); open.clear(); no(new Error('worker')); };
        w.onmessage = e => { const d = e.data || {}; if (d.ready) { clearTimeout(t); W = w; ok(im => new Promise(res => { const n = ++id; open.set(n, res); w.postMessage({ id: n, d: im.data.buffer, w: im.width, h: im.height }, [im.data.buffer]); })); } else if (open.has(d.id)) { open.get(d.id)(d.v); open.delete(d.id); } };
        w.postMessage({ net: j, bin: b.slice(0) });
      }).catch(() => { try { w.terminate(); } catch (e) { /* gone */ } return here(j, b); });
    }).catch(e => { net = null; throw e; }));
  }
  // a phone whose page can't start a worker: the same arithmetic here, a step at a time, so that the page keeps answering
  function here(j, b) {
    return new Promise((ok, no) => { if (window.See179) { ok(); return; } const s = document.createElement('script'); s.src = 'chk/see179.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); })
      .then(() => { const S = window.See179, n = S.ready(j, new Uint8Array(b)); return async im => { const g = S.look(n, im.data, im.width, im.height); let r = g.next(); while (!r.done) { await new Promise(f => setTimeout(f, 0)); r = g.next(); } return r.value; }; });
  }
  const pic = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('picture')); im.src = src; });
  // the photo's points, at most 1440 a side, on white where it is see-through
  function points(im) {
    const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 1440 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height);
  }
  async function share(src) { const im = await pic(src), f = await worker(), v = await f(points(im)); if (!(v >= 0)) throw new Error('no answer'); return v; }
  const slow = p => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), WAIT); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });
  /** true: the photo can go into a club (or it couldn't be looked at). src: a data: or blob: address */
  async function fine(src) { if (!on() || !src) return true; try { const v = await slow(share(src)); later(); return !(v > LINE); } catch (e) { later(); return true; } }
  const WORDS = 'GymDay’s photo check thinks this photo shows nudity, so it can’t go into a club. The check runs on this phone and nothing was sent. If it is wrong about it, choose another photo.';
  window.Photo179 = { fine, share, WORDS, LINE, end, on };
})();
