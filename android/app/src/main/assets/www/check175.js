/* GymDay 1.75 (113): "Check your meal" with the foods first. The meal and the time are one line ("Breakfast · now", Change), and each
   food is one line: its close-up, its name, how much, its calories and ✕. A tap opens it: − and +, what it is made of, another food,
   its calories. Drawn for mealread.js. Off (the screen of 1.74): window.__slim175 = false. */
(function () {
  'use strict';
  const A = window.App, ACT = A.ACT, esc = A.esc, $ = A.$, K = window.Read && window.Read.kit; if (!K || window.__slim175 === false) return;
  const on = () => window.__slim175 !== false && window.__calm !== false, US = () => (window.Us175 && window.Us175.on() ? window.Us175 : null), C = () => window.Calories;
  const NM = Object.fromEntries(K.MEALS);

  // the photo, or all of them side by side; a tap shows it whole, with a ring around each food
  function photo(R) {
    const n = R.pics.length, rings = R.items.some(it => it.bx);
    return `<div class="s75-ph${n > 1 ? ' s75-phn' : ''}">${R.pics.map((p, i) => `<button class="s75-pb" data-act="usSee" data-p="${i}" aria-label="${rings ? 'See the foods on the photo' : 'See the photo'}${n > 1 ? ` ${i + 1}` : ''}"><img class="mr-shot" src="${p.big || p.thumb}" alt="${n > 1 ? `Your meal, photo ${i + 1}` : 'Your meal'}"></button>`).join('')}${window.Shots178 ? window.Shots178.pill(R) : ''}</div>${window.Shots178 ? window.Shots178.ask(R) : ''}`;          // 1.78 (22): + Photo
  }
  // "Breakfast · now"
  function timeText(R) {
    if (R.editId || R.t0 || !C() || !C().whenRow || !C().whenRow(R.meal, true)) return ''; const w = C().whenNow(R.meal); if (!w) return '';
    if (R.pt && w.k === 'at' && Math.abs(w.t - R.pt) < 120000 && window.PhotoTime) return 'from the photo: ' + window.PhotoTime.said(w.t);          // 1.77
    return w.k === 'now' ? 'now' : w.k === 'm30' ? '30 min ago' : w.k === 'h1' ? '1 hr ago' : (w.k === 'about' ? 'about ' : 'at ') + A.fmtClock(w.t, 12);
  }
  const when = R => { const t = timeText(R); return `<button class="s75-w" id="rdWhen" data-act="rdWhen" aria-expanded="${!!R.w5}"><span class="grow"><b>${NM[R.meal] || 'Meal'}</b>${t ? ` · ${t}` : ''}</span><span class="s75-ch">${R.w5 ? 'Done' : 'Change'}</span></button>${R.w5 && R.pt && window.PhotoTime ? '<button type="button" class="n-link pt7" data-act="ptNow">Not then: log it for now</button>' : ''}`; };
  ACT.rdWhen = () => { const R = K.cur(); if (!R || R.busy) return; R.w5 = !R.w5; const p = $('#sheet .panel'), y = p ? p.scrollTop : 0; K.sheet(); const q = $('#sheet .panel'); if (q) q.scrollTop = y; const b = $('#rdWhen'); if (b) b.focus({ preventScroll: true }); };
  const say = () => { const R = K.cur(), b = $('#rdWhen'); if (!R || !b) return; const t = document.createElement('div'); t.innerHTML = when(R); b.querySelector('.grow').innerHTML = t.querySelector('.grow').innerHTML; };
  for (const ev of ['click', 'change']) document.addEventListener(ev, e => { if (e.target && e.target.closest && e.target.closest('#sheet .mr-meal, #sheet .kc-when')) setTimeout(say, 0); }, true);          // (seen on the way in: the row is drawn again by its own handler)

  const wide = (it, R) => it.more === 1 || (it.more == null && R.items.length === 1);
  function row(it, i, R) {
    const v = K.vals(it), more = wide(it, R), pics = R.items.some(x => x.cr), O = window.Order174, guess = (it.sure === 0 || it.kn === 0) && !it.gw && !it.kt && !it.uz;
    const tags = (guess ? '<span class="mr-tag mr-guess">Guess</span>' : '') + (it.gw ? '<span class="mr-tag">weighed</span>' : it.uz ? '<span class="mr-tag s75-u">your usual</span>' : it.mem ? '<span class="mr-tag">as usual</span>' : '') + (it.kt ? '<span class="mr-tag">your calories</span>' : '') + (it.lab ? '<span class="mr-tag">from the pack</span>' : '') + (O && !it.kt ? O.tag(it) : '');
    let h = `<div class="mr-row s75${more ? ' s75-open' : ''}" data-i="${i}"><div class="s75-r">${it.cr ? `<button class="s75-pic" data-act="usSee" data-i="${i}" aria-label="See ${esc(it.name)} on the photo"><img src="${it.cr}" alt=""></button>` : pics ? '<span class="s75-pic s75-no" aria-hidden="true"></span>' : ''}
      <button class="s75-m mr-name" data-act="rdMore" data-i="${i}" aria-expanded="${more}"><span class="s75-n">${K.dot(it)}<span>${esc(it.name)}</span></span> <span class="s75-a"><span id="rdA${i}">${esc((K.amountG || K.amount)(it))}</span>${tags ? ' ' + tags.replace(/<\/span><span/g, '</span> <span') : ''}</span></button>
      <button class="mr-kcal" data-act="rdOpen" data-i="${i}" data-w="kcal" aria-label="${K.n0(v.kcal)} kcal. Change the calories"><b id="rdK${i}">${K.n0(v.kcal)}</b> kcal</button><button class="mr-x" data-act="rdX" data-i="${i}" aria-label="Remove ${esc(it.name)}" title="Remove"></button></div>`;
    if (more) h += `<div class="s75-more"><div class="mr-amt"><button class="mr-step" data-act="rdStep" data-i="${i}" data-d="-1" aria-label="Less ${esc(it.name)}">−</button><button class="mr-n" data-act="rdOpen" data-i="${i}" data-w="amt" id="rdN${i}" aria-label="Amount: ${esc(K.amount(it))}. Change it">${esc(K.amount(it))}</button><button class="mr-step" data-act="rdStep" data-i="${i}" data-d="1" aria-label="More ${esc(it.name)}">+</button><span class="xs muted mr-each" id="rdE${i}">${K.byWeight(it) ? '' : `${K.g1(it.each)} ${K.wt(it)} each`}</span></div>
      ${it.made.length ? `<div class="xs muted mr-made">${esc(it.made.join(' · '))}</div>` : ''}${it.ai && K.listTxt ? `<div class="xs muted mr-made" id="rdL${i}">${esc(K.listTxt(it))}</div>` : ''}${it.open ? K.editHtml(it, i) : ''}
      ${it.open === 'name' ? '' : `<div class="s75-b"><button class="btn sm" data-act="rdOpen" data-i="${i}" data-w="name">Not ${esc(it.name.length > 24 ? 'this food' : it.name)}?</button>${it.open === 'amt' ? '' : `<button class="btn sm" data-act="rdOpen" data-i="${i}" data-w="amt">Weighed it</button>`}${K.aiTxt && K.aiTxt(it) ? `<button class="btn sm" data-act="rdAiNum" data-i="${i}" id="rdG${i}">${esc(K.aiTxt(it))}</button>` : ''}</div>`}</div>`;
    return h + '</div>';
  }
  ACT.rdMore = el => {
    const R = K.cur(), i = +el.dataset.i, it = R && !R.busy && R.items[i]; if (!it) return; const was = wide(it, R); R.items.forEach(x => { x.open = ''; if (x !== it) x.more = 0; }); it.more = was ? 0 : 1;
    K.paint(); const b = document.querySelector(`.mr-row[data-i="${i}"] .s75-m`); if (b) { b.focus({ preventScroll: true }); const r = b.closest('.mr-row').getBoundingClientRect(), f = document.querySelector('#sheet .kc-foot'), lim = f ? f.getBoundingClientRect().top : innerHeight; if (r.bottom > lim) b.closest('.mr-row').scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
  };
  window.Check175 = { on, photo, when, row };
})();
