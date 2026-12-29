/* GymDay 1.78 (idea 22) · several photos of one meal with the camera. The gallery always let you pick up to four at once; the camera takes one
   at a time, and that one was read straight away.
   · A photo just taken opens a small tray: take another, add from the gallery, or Read my meal. Up to four, and all of them are read
     together, so it stays one read. ✕ takes one out. Photos picked in the gallery are read at once, as before.
   · A meal that is already read has "+ Photo" on its picture: another photo is added and all of them are read again, together. It says
     first that this is one more read. If that read does not come, the meal stays as it was (mealread.js: again).
   · The tray survives the phone closing the app while the camera is open (short of memory): the photos taken before are offered again.
   · Within two hours of a meal it also asks nothing but offers "This is what I left of my lunch" (30 Dec 2026: leftover.js).
   Styles: usual175.css. window.__shots178 = false, before the page loads: a photo from the camera is read at once, as in 1.77. */
(function () {
  'use strict';
  const A = window.App, ACT = A.ACT, esc = A.esc, MAX = 4, KEY = 'gymday-tray', F = () => window.Food, C = () => window.Calories, RD = () => window.Read; if (window.__shots178 === false) return;
  let T = null;          // the tray that is open: { pics: [{ big, thumb, at, cam }], opt: what ACT.kcPhoto was called with, busy }
  const wants = (pics, o) => !!(pics && pics.length === 1 && pics[0].cam && !(o && (o.old || o.tray)));
  const put = () => { try { if (T && T.pics.length) localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), pics: T.pics.map(p => ({ big: p.big, thumb: p.thumb, at: p.at || 0 })), opt: T.opt })); } catch (e) { /* no room: the tray works without it */ } };
  const drop = () => { try { localStorage.removeItem(KEY); } catch (e) { } };

  function open(pics, opt) { const o = opt || {}; T = { pics: pics.slice(0, MAX), opt: { out: !!o.out, place: o.place || '', meal: o.meal || '' }, busy: false }; sheet(); }
  function sheet() {
    const n = T.pics.length, full = n >= MAX, me = T, left = n <= 2 && !me.opt.out && window.Leftover && window.Leftover.recent ? window.Leftover.recent() : '';          // (a plate after a meal of the last two hours: leftover.js)
    A.openSheet(`<h2>${n > 1 ? `Your meal, ${n} photos` : 'Your meal'}</h2><p class="small muted">${full ? `That is ${MAX} photos, the most for one meal.` : n > 1 ? 'All of them are read together.' : 'Another dish, or something the photo doesn’t show? Take one more. All of them are read together.'}</p>
      <div class="sh8-strip sh8-${n}" id="sh8Strip">${me.pics.map((p, i) => `<div class="sh8-p"><img src="${p.big || p.thumb}" alt="Photo ${i + 1} of your meal">${n > 1 ? `<button type="button" class="sh8-x" data-act="sh8Del" data-i="${i}" aria-label="Remove photo ${i + 1}"></button>` : ''}</div>`).join('')}</div>
      ${full ? '' : `<div class="row mt12 sh8-b"><button type="button" class="btn grow" id="sh8Cam" data-act="sh8Add" data-cam="1">Take another photo</button><button type="button" class="btn grow" id="sh8Gal" data-act="sh8Add">From the gallery</button></div>`}
      <div class="row mt12"><button type="button" class="btn" data-act="sh8No">Cancel</button><button type="button" class="btn primary grow" id="sh8Go" data-act="sh8Go">Read my meal${n > 1 ? ` (${n} photos)` : ''}</button></div>${left ? `<button type="button" class="btn ghost block mt8" id="sh8Left" data-act="sh8Left" data-meal="${left}">This is what I left of my ${esc(window.Leftover.mealName(left).toLowerCase())}</button>` : ''}`,
    null, () => { if (T === me && !me.busy && !me.gone) lost(me); });
  }
  // closed without reading: said, with a way back
  function lost(me) { me.gone = 1; T = null; drop(); const u = window.Motion && window.Motion.undoToast, m = me.pics.length > 1 ? `${me.pics.length} photos not used` : 'Photo not used'; if (u) u(m, () => { me.gone = 0; T = me; sheet(); }); }
  ACT.sh8No = () => A.closeSheet();
  ACT.sh8Del = el => { const me = T, i = +el.dataset.i; if (!me || me.busy || me.pics.length < 2 || !me.pics[i]) return; me.gone = 1; me.pics.splice(i, 1); sheet(); me.gone = 0; const b = document.getElementById(me.pics.length < MAX ? 'sh8Cam' : 'sh8Go'); if (b) b.focus({ preventScroll: true }); };
  ACT.sh8Add = async el => {
    const me = T, cam = !!(el && el.dataset && el.dataset.cam); if (!me || me.busy || me.pics.length >= MAX || !F() || !F().pickPhotos) return;
    me.busy = true; put(); let got = [];
    try { got = await F().pickPhotos({ max: cam ? 1 : MAX - me.pics.length, camera: cam, side: 900, q: 0.8 }); } catch (e) { got = []; }
    me.busy = false; drop(); if (T !== me) return; if (!got.length) { if (document.getElementById('sheet').classList.contains('hidden')) sheet(); return; }
    me.pics = me.pics.concat(got).slice(0, MAX); me.gone = 1; sheet(); me.gone = 0;
  };
  ACT.sh8Go = () => { const me = T; if (!me || me.busy) return; me.gone = 1; T = null; drop(); A.closeSheet(); ACT.kcPhoto(null, null, Object.assign({}, me.opt, { pics: me.pics, tray: 1 })); };

  // the plate after a meal, not a new meal: taken off it (leftover.js)
  ACT.sh8Left = el => { const me = T; if (!me || me.busy) return; me.gone = 1; T = null; drop(); A.closeSheet(); window.Leftover.withPhotos(el.dataset.meal, me.pics); };

  // ---------------------------------------------------------------- one more photo of a meal that is already read
  const can = R => !!(R && R.photo && !R.editId && !R.busy && !R.err && !R.ord && R.pics.length < MAX && RD() && RD().can() && RD().again);
  const pill = R => (can(R) ? `<button type="button" class="sh8-pill" id="sh8More" data-act="sh8Ask" aria-expanded="${!!R.ask8}" aria-label="Add a photo of this meal"><span aria-hidden="true">+</span>Photo</button>` : '');
  const ask = R => (can(R) && R.ask8 ? `<div class="sh8-ask" id="sh8Ask"><p class="small"><b>Add a photo of this meal?</b> All its photos are read again, together. That is one more read, and what you changed here starts over.</p><div class="row mt8 sh8-b"><button type="button" class="btn grow" data-act="sh8More" data-cam="1">Take a photo</button><button type="button" class="btn grow" data-act="sh8More">From the gallery</button></div></div>` : '');
  ACT.sh8Ask = () => { const K = RD() && RD().kit, R = K && K.cur(); if (!can(R)) return; R.ask8 = !R.ask8; const p = document.querySelector('#sheet .panel'), y = p ? p.scrollTop : 0; K.sheet(); const q = document.querySelector('#sheet .panel'); if (q) q.scrollTop = y; const b = document.getElementById('sh8More'); if (b) b.focus({ preventScroll: true }); };
  ACT.sh8More = async el => {
    const K = RD() && RD().kit, R = K && K.cur(), cam = !!(el && el.dataset && el.dataset.cam); if (!can(R) || !F() || !F().pickPhotos || R.pk8) return;
    R.pk8 = 1; let got = []; try { got = await F().pickPhotos({ max: cam ? 1 : MAX - R.pics.length, camera: cam, side: 900, q: 0.8 }); } catch (e) { got = []; }
    delete R.pk8; if (K.cur() !== R || !got.length || !can(R)) return; R.ask8 = false; RD().again(got);
  };

  // the app was closed while the camera was open: the photos taken before are offered again (within 30 minutes)
  function back() {
    let k = null; try { k = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { } if (!k) return false; drop();
    if (!Array.isArray(k.pics) || !k.pics.length || !(Date.now() - k.t < 30 * 60000) || !document.getElementById('sheet').classList.contains('hidden')) return false;
    open(k.pics.filter(p => p && /^data:image\//.test(p.big || '')).slice(0, MAX), k.opt); return true;
  }
  setTimeout(() => { try { if (T == null) back(); } catch (e) { } }, 1500);
  window.Shots178 = { wants, open, pill, ask, can, back, cur: () => T, KEY };
})();
