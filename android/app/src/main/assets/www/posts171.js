/* GymDay 1.71 · posts (posts171.js; its styles are in posts171.css; the server part is v1.21). Asked for on 25 Dec 2026: people put up a photo with
   their workout, club mates like it and write under it, on a page of its own: "a list of most recent posts".
   · The Clubs tab has two parts, Posts and My clubs. Posts: the workouts of everyone in your clubs, newest first, a post with its photos big.
   · A post is one finished workout with up to 3 photos and a few words. Only people in the clubs it was posted to see it (checked on the server);
     its owner can change it or take it down. Photos are made smaller on the phone, which also drops where they were taken. No videos.
   · A like is one tap (a hold: the other four), comments are the ones a club always had. Someone else's post can be reported; its workout can be done.
   · Photos already seen are kept on the phone (the newest 60), so they are there at once and cost no data again.
   An older server has no posts (gd_posts is missing): the Clubs tab is then as in 1.70. window.__posts171 = false, before the page loads: the same. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, C = window.Cloud; if (!A || !S || !N || !N.on() || !C || !C.clubs || window.__posts171 === false) return;
  const { VIEWS, ACT, esc } = A, D = S.data, M = S.meta, { ic } = N, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], CU = () => window.CloudUI || {}, toast = m => window.toast(m);
  const num = v => +v || 0, plural = (n, w) => `${A.fmtBig(n)} ${w}${n === 1 ? '' : 's'}`, key = f => f.owner_id + '|' + f.id, tOf = v => new Date(v).getTime() || 0, KD = k => `data-k="${esc(k)}"`;
  const LIMIT = 3, WORDS = 300, PAGE = 10, KEEP = 60, PIC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, UID = /^[0-9a-f-]{36}$/i;
  const uid = () => { const u = C.user(); return u ? u.id : ''; }, known = () => { const l = CU().clubs ? CU().clubs() : null, c = M.cc && M.cc.u === uid() && M.cc.list ? M.cc.list.v : null; return Array.isArray(l) ? l : Array.isArray(c) ? c : null; }, clubs = () => known() || [];          // the last list kept on the phone does until a new one is here
  let none = false, tab = 'posts';
  const on = () => !none && !!C.configured && C.signedIn() && !!C.profile() && (!window.Use || window.Use.gym());
  const missing = e => /^(PGRST202|42883)$/.test(String((e && e.code) || ''));

  // ---------------- the lists: '' is everyone in my clubs, a club's id is that club alone ----------------
  let F = {}, one = {}, who0 = '', kept = false;
  function fresh() { const u = uid(); if (who0 !== u) { who0 = u; F = {}; one = {}; kept = false; dr = null; mem.forEach(v => URL.revokeObjectURL(v)); mem.clear(); } }          // another account: nothing of the last one stays
  const feed = id => F[id || ''] || (F[id || ''] = { id: id || '', L: null, more: false, at: 0, tried: 0, err: '', busy: false });
  const every = () => Object.values(F).flatMap(q => q.L || []).concat(Object.values(one));
  const find = k => every().find(f => key(f) === k) || null;
  const mineOf = s => find(uid() + '|' + String(s.id));
  // an item that changed goes to every list it is in
  function put(f) { const k = key(f); Object.values(F).forEach(q => { if (q.L) q.L = q.L.map(x => (key(x) === k ? Object.assign({}, x, f) : x)); }); if (one[k]) one[k] = Object.assign({}, one[k], f); }
  const okList = r => (r && Array.isArray(r.items) ? r.items : []).filter(f => f && f.owner_id && f.id != null);
  const showing = q => { const t = A.top(); return q.id ? t.name === 'clubPosts' && t.params.id === q.id : t.name === 'clubs' && tab === 'posts'; };
  function load(q, o) {
    o = o || {}; if (!on() || q.busy) return; if (o.next ? !q.more || !(q.L || []).length : !o.force && Date.now() - q.tried < 15000) return;
    q.busy = true; if (!o.next) q.tried = Date.now(); const u0 = uid(), n0 = (q.L || []).length;
    C.clubs.posts(o.next ? q.L[n0 - 1].at : null, q.id || null, null, PAGE).then(r => {
      q.busy = false; if (uid() !== u0) return; const got = okList(r), was = JSON.stringify(q.L), e0 = q.err; q.err = '';
      if (o.next) { const have = new Set(q.L.map(key)); q.L = q.L.concat(got.filter(f => !have.has(key(f)))); q.more = !!r.more; if (showing(q)) grow(q, n0); return; }
      // the pages read before stay under the new first one when they join up with it: its last post was in the list, and nothing came in between
      // (a new member brings a year of workouts). Else they are read again
      const have = new Set(got.map(key)), had = new Set((q.L || []).map(key)), z = got[got.length - 1], last = z ? tOf(z.at) : 0, top0 = q.L && q.L[0] ? tOf(q.L[0].at) : 0, joins = !!z && had.has(key(z)) && !got.some(f => tOf(f.at) < top0 && !had.has(key(f)));
      const older = r.more && joins ? q.L.filter(f => !have.has(key(f)) && tOf(f.at) < last) : [];
      q.L = got.concat(older); if (!older.length) q.more = !!r.more; q.at = Date.now(); if (!q.id && CU().ccPut) CU().ccPut('posts', null, got);
      if (showing(q) && (JSON.stringify(q.L) !== was || e0)) draw(got.some(f => top0 && tOf(f.at) > top0 && !f.me));
    }).catch(e => { q.busy = false; if (uid() !== u0) return; if (missing(e)) { none = true; if (['clubs', 'clubPosts'].includes(A.top().name)) A.setRoot('clubs'); return; } q.err = e.message; if (showing(q)) { if (o.next) end(q); else draw(); } });
  }
  // drawn again without moving what the person is reading; new posts above it are said in a small button instead
  function draw(news) {
    if (!$('#sheet').classList.contains('hidden') || /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '')) { if (CU().soft) CU().soft(); return; }
    const v = $$('.po[data-k]').find(e => e.getBoundingClientRect().bottom > 96), k = v && v.dataset.k, y = v ? v.getBoundingClientRect().top : 0, down = window.scrollY > 60; A.rerender();
    if (!down || !k) return; const n = $$('.po[data-k]').find(e => e.dataset.k === k); if (n) window.scrollBy(0, n.getBoundingClientRect().top - y); if (news && !$('#poTop')) $('#view').insertAdjacentHTML('beforeend', `<button type="button" class="po-top" id="poTop" data-act="poTop">${ic('arrow-up', 18, 2.4)}New posts</button>`);
  }
  ACT.poTop = () => { const b = $('#poTop'); if (b) b.remove(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  function grow(q, n0) { const l = $('#poList'); if (!l) return; l.insertAdjacentHTML('beforeend', q.L.slice(n0).map(f => card(f)).join('')); end(q); watch(); }
  function end(q) { const e = $('#poEnd'); if (e) { e.outerHTML = tail(q); watch(); } }

  // ---------------- the photos: held as pictures for this visit, kept as files on the phone ----------------
  const mem = new Map(), bad = new Map(), fly = new Set(), B = S.isAndroid ? window.Android : null; let want = [], metaT = null;
  const okPic = d => typeof d === 'string' && d.length > 100 && d.length < 460000 && PIC.test(d);
  function address(d) { const b = atob(d.slice(d.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: u[0] === 0x52 ? 'image/webp' : u[0] === 0x89 ? 'image/png' : 'image/jpeg' })); }
  function hold(id, d) {
    if (!mem.has(id)) mem.set(id, address(d));
    if (mem.size > 40) for (const [k, v] of mem) { if (mem.size <= 30) break; if (k !== id && !$(`img[data-p="${k}"]`)) { URL.revokeObjectURL(v); mem.delete(k); } }
  }
  function keep(id, d) {
    if (!B) return; try { B.savePhoto('po_' + id, d); } catch (e) { return; }
    const P = M.postPics || (M.postPics = {}); P[id] = Date.now(); const ids = Object.keys(P); if (ids.length > KEEP) ids.sort((a, b) => P[a] - P[b]).slice(0, ids.length - KEEP).forEach(k => { try { B.deletePhoto('po_' + k); } catch (e) { /* gone already */ } delete P[k]; });
    clearTimeout(metaT); metaT = setTimeout(() => S.saveMeta(), 1200);
  }
  const local = id => { if (!B || !(M.postPics || {})[id]) return ''; try { const d = B.loadPhoto('po_' + id); return okPic(d) ? d : ''; } catch (e) { return ''; } };
  const forgetPic = id => { if (mem.has(id)) { URL.revokeObjectURL(mem.get(id)); mem.delete(id); } if (B && (M.postPics || {})[id]) { try { B.deletePhoto('po_' + id); } catch (e) { /* gone already */ } delete M.postPics[id]; } };
  function show(id) { $$(`img[data-p="${id}"]`).forEach(im => { if (im.getAttribute('src')) return; const b = im.closest('.po-p'); if (b) b.classList.remove('bad'); im.onload = () => im.classList.add('in'); im.src = mem.get(id); if (im.complete) im.classList.add('in'); }); }
  function need(id) { if (!UID.test(id)) return; if (mem.has(id)) { show(id); return; } if (want.includes(id) || fly.has(id) || Date.now() - (bad.get(id) || 0) < 4000) return; want.push(id); pump(); }
  function pump() {
    while (want.length && fly.size < 2) {
      const id = want.shift(), d0 = local(id); if (d0) { hold(id, d0); show(id); continue; }
      fly.add(id); const u0 = uid();
      C.clubs.postPhotos([id]).then(r => { const d = r && r[id]; if (uid() !== u0) return; if (okPic(d)) { hold(id, d); keep(id, d); show(id); } else fail(id); }).catch(() => fail(id)).then(() => { fly.delete(id); pump(); });
    }
  }
  function fail(id) { bad.set(id, Date.now()); $$(`img[data-p="${id}"]`).forEach(im => { const b = im.closest('.po-p'); if (b && !im.getAttribute('src')) b.classList.add('bad'); }); }
  // a photo is asked for when its post comes near the screen (then the other photos of the post), the next page when the end does
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); if (e.target.id === 'poEnd') { const t = A.top(); load(feed(t.name === 'clubPosts' ? t.params.id : ''), { next: true }); return; } const box = e.target.closest('.po-ps') || e.target; [...(box.querySelectorAll ? box.querySelectorAll('img[data-p]') : [])].concat(e.target.dataset.p ? [e.target] : []).forEach(im => need(im.dataset.p)); }), { rootMargin: '600px 0px' }) : null;
  function watch() { $$('img[data-p]:not([src])').forEach(im => (io ? io.observe(im) : need(im.dataset.p))); const e = $('#poEnd'); if (e && io) io.observe(e); }

  // ---------------- one post ----------------
  const unit = () => A.unit(), per = () => (unit() === 'lb' ? 0.45359237 : 1), kgOf = f => num(f.volume) || num(f.lifted), big = kg => `${A.fmtBig(kg / per())}\u00a0${unit()}`;
  const name = x => (window.Share172 ? window.Share172.nm(x) : x.name);          // 1.72: a name someone typed themselves is masked like chat words
  const likes = f => Object.values(f.reactions || {}).reduce((a, n) => a + num(n), 0), first = n => String(n || 'Someone').trim().split(/\s+/)[0];
  const sess = f => (f && f.me ? D.sessions.find(s => String(s.id) === String(f.id)) || null : null);
  const endOf = f => (f.post ? tOf(f.post.at) : tOf(f.started_at) + num(f.gym_ms));
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000), d0 = new Date().setHours(0, 0, 0, 0); if (m < 1) return 'Just now'; if (m < 60) return `${m} min ago`; if (t >= d0) return `${Math.round(m / 60)} h ago`;
    return `${A.fmtDate(t)}, ${A.fmtClock(t)}`;
  }
  // what the weight comes to: my own workout says what it said to me
  function real(f) { const L = window.Lifted171, kg = kgOf(f); if (!L || !L.on() || !(kg >= L.LEAST)) return null; const s = sess(f), c = s ? L.of(s) : L.pick(kg, '', String(f.id)); return c ? Object.assign({ words: cap(`${c.short ? 'almost ' : ''}${L.things(c)}`) }, c) : null; }
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const tiny = t => (typeof t === 'string' && t.length <= 2400 && PIC.test(t) ? ` style="background-image:url(${t})"` : '');
  function photos(f) {
    const ph = ((f.post && f.post.photos) || []).filter(x => x && UID.test(x.id)).slice(0, LIMIT); if (!ph.length) return ''; const r = Math.max(0.8, Math.min(1.78, num(ph[0].w) / (num(ph[0].h) || 1) || 1)), k = key(f), by = f.me ? 'your' : `${esc(first(f.name))}’s`;
    return `<div class="po-pw"><div class="po-ps${ph.length > 1 ? ' many' : ''}" style="aspect-ratio:${r.toFixed(3)}">${ph.map((x, i) => `<button type="button" class="po-p" data-act="poView" ${KD(k)} data-i="${i}" aria-label="Open ${by} photo${ph.length > 1 ? ` ${i + 1} of ${ph.length}` : ''}"${tiny(x.t)}><img data-p="${x.id}"${mem.has(x.id) ? ` src="${mem.get(x.id)}" class="in"` : ''} alt="" draggable="false"></button>`).join('')}</div>${ph.length > 1 ? `<span class="po-n" aria-hidden="true">1/${ph.length}</span><div class="po-dots" aria-hidden="true">${ph.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}</div>`;
  }
  const HEART = '<svg class="po-hs" viewBox="0 0 24 24" width="25" height="25" aria-hidden="true"><path d="M12 20.6 4.3 13a5.1 5.1 0 0 1 0-7.2 5.1 5.1 0 0 1 7.2 0l.5.5.5-.5a5.1 5.1 0 0 1 7.2 7.2Z"/></svg>', EMO = k => ((CU().KINDS || []).find(x => x[0] === k) || ['', '👏'])[1];
  function acts(f) {
    const k = KD(key(f)), n = likes(f), c = num(f.comments), s = sess(f), did = f.detail && (f.detail.items || []).length;
    const like = f.me ? `<button type="button" class="po-b" data-act="poWho" ${k} aria-label="${n ? `${plural(n, 'like')}. See who` : 'No likes yet'}"${n ? '' : ' disabled'}>${HEART}${n ? `<span>${n}</span>` : ''}</button>`
      : `<button type="button" class="po-b po-like${f.mine ? ' on' : ''}" data-act="poLike" ${k} aria-pressed="${!!f.mine}" aria-label="Like${n ? `, ${n} so far` : ''}">${f.mine && f.mine !== 'heart' ? `<span class="po-e no-ic">${EMO(f.mine)}</span>` : HEART}${n ? `<span>${n}</span>` : ''}</button>`;
    const com = `<button type="button" class="po-b" data-act="poCom" ${k} aria-label="${c ? plural(c, 'comment') : 'Write a comment'}">${ic('chat', 25, 1.9)}${c ? `<span>${c}</span>` : ''}</button>`;
    const third = f.me ? (s ? `<button type="button" class="po-b" data-act="poShare" ${k} aria-label="Share it outside GymDay">${ic('share', 24, 1.9)}</button>` : '') : '';
    const right = f.me ? (!f.post && s ? `<button type="button" class="po-b po-r" data-act="poEdit" ${k}>${ic('camera', 22, 1.9)}<span>Add a photo</span></button>` : '') : did ? `<button type="button" class="po-b po-r" data-act="copyWorkout" data-i="${esc(key(f))}">${ic('copy', 21, 1.9)}<span>Do this workout</span></button>` : '';
    const sf = window.Safety, l = f.last && !(sf && (sf.isBlocked(f.last.user_id) || (sf.awayLast && sf.awayLast(f.last)))) ? f.last : null, wl = CU().whoLine ? CU().whoLine(f.who, n, 'poWho', k, 'Liked by') : '';
    return `<div class="po-a">${like}${com}${third}${right}</div>${wl || l ? `<div class="po-by">${wl}${l ? `<button type="button" class="po-last" data-act="poCom" ${k}><b>${esc(l.me ? 'You' : first(l.name))}</b> <span class="no-ic">${esc(l.body)}</span></button>${c > 1 ? `<button type="button" class="po-all" data-act="poCom" ${k}>See all ${c} comments</button>` : ''}` : ''}</div>` : ''}`;
  }
  // the words as they are kept: no blank stretches, nothing that cannot be seen (the server does the same)
  const tidy = w => String(w || '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u0001-\u0008\u000B-\u001F\u007F\u200B\u202A-\u202E\u2060-\u2064\uFEFF]/g, '').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  function card(f, whole) {
    const s9 = window.Safety; if (s9 && s9.away && f.post && s9.away(f.post.id)) return '';          // 1.79: reported, so out of sight
    const k = key(f), p = f.post, ph = photos(f), r = real(f), kg = kgOf(f), many = clubs().length > 1, L = window.Lifted171;
    const to = p && many && Array.isArray(p.clubs) && p.clubs.length === 1 ? ` · ${esc(p.clubs[0].name)}` : '', fig = [];
    if (num(f.gym_ms) > 0) fig.push([esc(A.fmtDur(+f.gym_ms)), 'in the gym']); if (kg > 0) fig.push([big(kg), 'lifted']); if (num(f.set_count) > 0) fig.push([num(f.set_count), num(f.set_count) === 1 ? 'set' : 'sets']); if (fig.length < 3) fig.push([num(f.ex_count), num(f.ex_count) === 1 ? 'exercise' : 'exercises']);
    const SH = window.Share172, ls = SH && !whole ? SH.lines(f, 3) : '';          // 1.72: what was done, in the post itself
    const opens = !!sess(f) || !!(f.detail && (f.detail.items || []).length), body = `<span class="po-tx"><span class="po-t">${esc(f.day_name || 'Workout')}</span><span class="po-f">${fig.map(([a, b]) => `<span><b>${a}</b><i>${b}</i></span>`).join('')}</span></span>${!ph && r ? `<span class="po-art">${L.pic(r.k, '', true)}</span>` : ''}${ls}`;
    const chips = [r ? `<span class="po-c">${ph ? L.pic(r.k) : ''}${esc(r.words)}</span>` : '', !num(f.prs) ? '' : SH ? (whole && SH.recs(f).length ? '' : SH.chip(f, k)) : `<span class="po-c rec">${ic('trophy', 17, 2)}${plural(num(f.prs), 'new record')}</span>`, window.WorkIn176 ? window.WorkIn176.chip(f) : ''].join('');
    return `<article class="card po${ph ? ' has' : ''}" ${KD(k)}><header class="po-h"><button type="button" class="po-who" data-act="memberOpen" data-u="${esc(f.owner_id)}" data-id="">${CU().face(f.owner_id, f.name, f.avatar_at)}<span class="grow"><b>${f.me ? 'You' : esc(f.name)}</b><span>${esc(ago(endOf(f)))}${to}</span></span></button><button type="button" class="n-ib po-m" data-act="poMore" ${KD(k)} aria-label="More about this post">${ic('more', 24)}</button></header>
      ${ph}${opens ? `<button type="button" class="po-w${ls ? ' ls' : ''}" data-act="poOpen" ${KD(k)}>${body}</button>` : `<div class="po-w">${body}</div>`}${chips ? `<div class="po-cs">${chips}</div>` : ''}${p && p.words ? `<p class="po-words no-ic${whole ? ' all' : ''}" dir="auto">${esc(window.Safety ? window.Safety.clean(tidy(p.words)) : tidy(p.words))}</p>` : ''}<div class="po-x">${acts(f)}</div></article>`;
  }
  const repaint = f => $$('.po[data-k]').filter(e => e.dataset.k === key(f)).forEach(e => { const x = e.querySelector('.po-x'); if (x) x.innerHTML = acts(find(key(f)) || f); });

  // ---------------- the page ----------------
  // the finished workouts that can be posted, newest first; the one offered is the newest that has no post yet
  const done = () => D.sessions.filter(s => s.end && s.keep !== false).slice(0, 40).filter(s => A.sessStat(s).sets + (A.sessStat(s).cd || 0) > 0), posted = s => { const f = mineOf(s); return !!(f && f.post); };
  const newest = () => { const l = done(); return l.slice(0, 15).find(s => !posted(s)) || l[0] || null; };
  function newCard() { const s = newest(); return `<button type="button" class="card po-new" data-act="poNew"><span class="po-cam">${ic('camera', 24, 2)}</span><span class="grow"><b>Share a workout</b><span>${!s ? 'Finish one, then post it here' : posted(s) || Date.now() - s.start > 3 * 86400000 ? 'With a photo or a few words' : `${esc(s.dayName || 'Workout')}, ${esc(A.fmtDate(s.start).toLowerCase().replace(/^(?!today|yesterday).*/, () => A.fmtDate(s.start)))}`}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`; }
  function liveRow() {
    const got = new Set(), l = ((CU().live ? CU().live() : null) || []).filter(x => x && !x.me && !got.has(x.user_id) && got.add(x.user_id)); if (!l.length) return '';          // someone in two of my clubs comes twice
    const mins = x => Math.max(1, Math.round((Date.now() - tOf(x.since)) / 60000));
    return `<div class="po-live" aria-label="Training now">${l.slice(0, 12).map(x => `<button type="button" class="po-lv" data-act="memberOpen" data-u="${esc(x.user_id)}" data-id="" aria-label="${esc(x.name)} is training now, ${mins(x)} min in"><span class="po-ring">${CU().face(x.user_id, x.name, x.avatar_at || ((M.pics || {}).u || {})[x.user_id])}</span><b>${esc(first(x.name))}</b><i>${mins(x)} min</i></button>`).join('')}<span class="po-lt">Training<br>now</span></div>`;
  }
  const SK = `<div class="po-sk" aria-label="Loading">${[1, 0].map(p => `<div class="card po"><div class="po-h"><i class="c"></i><span class="grow"><i style="width:38%"></i><i style="width:24%"></i></span></div>${p ? '<i class="p"></i>' : ''}<div class="po-w"><span class="grow"><i style="width:56%"></i><i style="width:78%"></i></span></div></div>`).join('')}</div>`;
  const tail = q => (q.more ? (q.err ? `<div class="card po-er" id="poEnd2"><p class="small muted">${esc(q.err)}</p><button type="button" class="btn block mt12" data-act="poNext">Try again</button></div>` : `<div class="po-end" id="poEnd" role="status">Loading more…</div>`) : `<p class="po-done">That’s everything for now</p>`);
  function list(q) {
    if (!q.L) return q.err ? `<div class="card po-er"><p class="small muted">${esc(q.err)}</p><button type="button" class="btn block mt12" data-act="poAgain">Try again</button></div>` : SK;
    if (!q.L.length) return `<div class="empty po-empty"><div class="po-cam big">${ic('users', 34, 1.8)}</div><h2>Nothing here yet</h2><p>When someone in your clubs finishes a workout, it shows here. Share one of yours to begin.</p></div>`;
    return `<div id="poList">${q.L.map(f => card(f)).join('')}</div>${tail(q)}${q.err && !q.more ? `<p class="xs dim po-done">${esc(q.err)}</p>` : ''}`;
  }
  function html() {
    fresh(); const q = feed(''); if (!q.L && !kept) { kept = true; const c = CU().ccGet ? CU().ccGet('posts') : null; if (Array.isArray(c) && c.length) { q.L = okList({ items: c }); q.more = false; } }
    return newCard() + (window.Share172 ? window.Share172.card() : '') + liveRow() + list(q);
  }
  function mount(q) { watch(); load(q); A.later(() => { if (!document.hidden) load(q, { force: true }); }, 60000, true); }
  ACT.poAgain = () => { const t = A.top(), q = feed(t.name === 'clubPosts' ? t.params.id : ''); q.err = ''; load(q, { force: true }); A.rerender(); };
  ACT.poNext = () => { const t = A.top(), q = feed(t.name === 'clubPosts' ? t.params.id : ''); q.err = ''; const e = $('#poEnd2'); if (e) e.outerHTML = tail(q); load(q, { next: true }); };
  ACT.poTab = el => { if (tab === el.dataset.v) return; tab = el.dataset.v; window.scrollTo(0, 0); A.rerender(); };
  // the dots and the number follow the photo that is showing
  document.addEventListener('scroll', e => { const b = e.target; if (!b || !b.classList || !b.classList.contains('po-ps')) return; const i = Math.round(b.scrollLeft / (b.clientWidth || 1)), w = b.parentNode; w.querySelectorAll('.po-dots i').forEach((d, j) => d.classList.toggle('on', j === i)); const n = w.querySelector('.po-n'); if (n) n.textContent = `${i + 1}/${b.children.length}`; }, true);

  // one club's posts, from its page
  VIEWS.clubPosts = {
    refresh(p) { load(feed(p.id), { force: true }); },
    html({ id }) { fresh(); const c = clubs().find(x => x.id === id); return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Posts</h1><div class="sub">${esc(c ? c.name : 'Club')}</div></div></div>${newCard()}${list(feed(id))}`; },
    mount({ id }) { mount(feed(id)); }
  };
  const clubLink = d => `<button type="button" class="card po-new" data-act="poClub" data-id="${esc(d.club.id)}"><span class="po-stack">${[...new Map((d.feed || []).map(f => [f.owner_id, f])).values()].slice(0, 3).map(f => CU().face(f.owner_id, f.name, f.avatar_at)).join('') || ic('image', 24, 2)}</span><span class="grow"><b>Posts</b><span>${(d.feed || []).length ? `Latest: ${esc(d.feed[0].me ? 'you' : first(d.feed[0].name))}, ${esc(d.feed[0].day_name || 'Workout')}` : 'Workouts and photos of this club'}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
  ACT.poClub = el => A.go('clubPosts', { id: el.dataset.id });

  // one post on a page of its own (from What's new)
  VIEWS.post = {
    refresh(p) { getOne(p.o, p.w, true); },
    html({ o, w }) {
      fresh(); const f = find(o + '|' + w), its = f && f.detail ? f.detail.items || [] : [], e = one['!' + o + '|' + w];
      const top = `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${f ? (f.me ? 'Your workout' : `${esc(first(f.name))}’s workout`) : 'Workout'}</h1></div></div>`;
      if (!f) return top + (e ? `<div class="card po-er"><p class="small muted">${esc(e.msg)}</p><button type="button" class="btn block mt12" data-act="back">Back</button></div>` : SK);
      return top + card(f, true) + (window.Share172 ? window.Share172.recCard(f) : '') + (its.length ? `<div class="card po-ex">${its.map(x => `<div><b>${esc(name(x))}</b><span>${esc(x.text)}</span></div>`).join('')}</div>` : '');
    },
    mount({ o, w, c }) { watch(); getOne(o, w); if (c && !this.seen) { this.seen = true; const f = find(o + '|' + w); if (f) setTimeout(() => ACT.poCom({ dataset: { k: key(f) } }), 260); else this.seen = false; } },
    leave() { this.seen = false; }
  };
  let oneT = {};
  function getOne(o, w, force) {
    const k = o + '|' + w; if (!on() || (!force && Date.now() - (oneT[k] || 0) < 15000)) return; oneT[k] = Date.now(); const u0 = uid(), back = () => { const t = A.top(); if (t.name === 'post' && t.params.o === o && t.params.w === w) draw(); };
    C.clubs.postGet(o, w).then(f => { if (uid() !== u0) return; if (f && f.owner_id) { const had = JSON.stringify(find(k)); delete one['!' + k]; one[k] = f; put(f); if (JSON.stringify(find(k)) !== had) back(); } else { Object.values(F).forEach(q => { if (q.L) q.L = q.L.filter(x => key(x) !== k); }); delete one[k]; one['!' + k] = { msg: 'This workout is not shared any more.', owner_id: '!', id: k }; back(); } })
      .catch(e => { if (uid() !== u0) return; if (!find(k)) { one['!' + k] = { msg: e.message, owner_id: '!', id: k }; back(); } });
  }

  // ---------------- likes ----------------
  let held = false, holdT = null, tapT = null;
  async function like(f, kind) {
    if (!f || f.me || f.busy) return; f.busy = true; const was = { reactions: Object.assign({}, f.reactions || {}), mine: f.mine || null }, nx = Object.assign({}, was.reactions);
    if (was.mine && num(nx[was.mine]) > 0) nx[was.mine]--; if (kind) nx[kind] = num(nx[kind]) + 1; f.reactions = nx; f.mine = kind; put({ owner_id: f.owner_id, id: f.id, reactions: nx, mine: kind }); repaint(f);
    let up = null; try { const r = await C.clubs.react(f.owner_id, f.id, kind); up = { reactions: r.reactions || {}, mine: r.mine || null }; if (Array.isArray(r.who)) up.who = r.who; }
    catch (e) { up = was; if (A.failToast) A.failToast(e, () => like(find(key(f)), kind)); else toast(e.message); }
    f.busy = false; Object.assign(f, up); put(Object.assign({ owner_id: f.owner_id, id: f.id, busy: false }, up)); repaint(f);
  }
  const buzz = n => { try { if (window.Motion && window.Motion.buzz) window.Motion.buzz(n); else if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* no buzz here */ } };
  ACT.poLike = el => { if (held) { held = false; return; } unpick(); const f = find(el.dataset.k); if (!f) return; if (!f.mine) buzz(8); like(f, f.mine ? null : 'heart'); };
  // a hold on the heart: the other ways to like
  function unpick() { const p = $('#poPick'); if (p) p.remove(); }
  function pick(b) { unpick(); const f = find(b.dataset.k); if (!f) return; b.insertAdjacentHTML('afterend', `<div class="po-pick" id="poPick" role="group" aria-label="Choose a like">${(CU().KINDS || []).map(x => `<button type="button" class="no-ic${f.mine === x[0] ? ' on' : ''}" data-act="poKind" ${KD(b.dataset.k)} data-v="${x[0]}" aria-label="${x[0]}">${x[1]}</button>`).join('')}</div>`); }
  ACT.poKind = el => { const f = find(el.dataset.k), v = el.dataset.v; unpick(); if (f) like(f, f.mine === v ? null : v); };
  document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.po-like'); if (!e.target.closest || !e.target.closest('#poPick')) unpick(); held = false; clearTimeout(holdT); if (b) holdT = setTimeout(() => { held = true; buzz(12); pick(b); }, 420); }, true);
  ['pointerup', 'pointercancel', 'pointermove'].forEach(n => document.addEventListener(n, e => { if (n !== 'pointermove' || Math.abs(e.movementY) + Math.abs(e.movementX) > 6) clearTimeout(holdT); }, true));
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.po-like, .po-p')) e.preventDefault(); });
  window.addEventListener('scroll', () => { if ($('#poPick')) unpick(); }, { passive: true });
  ACT.poWho = el => {
    const f = find(el.dataset.k); if (!f) return; const n = likes(f);
    A.openSheet(`<h2>${plural(n, 'like')}</h2>${CU().whoList(f.who, n, true)}${f.me ? '' : `<div class="rxpick mt16">${(CU().KINDS || []).map(x => `<button type="button" class="no-ic${f.mine === x[0] ? ' on' : ''}" data-act="poKind2" ${KD(key(f))} data-v="${x[0]}" aria-label="${x[0]}">${x[1]}</button>`).join('')}</div>`}<button class="btn block mt16" data-act="closeSheet">Close</button>`);
  };
  ACT.poKind2 = el => { A.closeSheet(); ACT.poKind(el); };
  ACT.poCom = el => { const f = find(el.dataset.k); if (!f || !CU().openComments) return; CU().openComments(f, l => { if (Array.isArray(l)) { const z = l[l.length - 1]; put({ owner_id: f.owner_id, id: f.id, comments: l.length, last: z ? { user_id: z.user_id, name: z.name, me: z.me, body: z.body, at: z.at } : null }); } repaint(f); }); };

  // ---------------- looking at the photos: a tap opens them full size, two taps like ----------------
  ACT.poView = (el, ev) => {
    const f = find(el.dataset.k), i = num(el.dataset.i), im = el.querySelector('img'); if (!f) return; if (im && !im.getAttribute('src')) { bad.delete(im.dataset.p); el.classList.remove('bad'); need(im.dataset.p); return; }
    if (tapT) { clearTimeout(tapT); tapT = null; if (!f.me) { heart(el); if (!f.mine) like(f, 'heart'); } return; }
    if (f.me) { full(f, i); return; } tapT = setTimeout(() => { tapT = null; full(f, i); }, 260);
  };
  function heart(el) { buzz(10); const h = document.createElement('i'); h.className = 'po-hp'; h.innerHTML = HEART; el.appendChild(h); setTimeout(() => h.remove(), 850); }
  function full(f, i) {
    const ph = ((f.post || {}).photos || []).filter(x => UID.test(x.id)); if (!ph.length) return; const d = document.createElement('div'); d.className = 'lightbox po-full'; d.id = 'lightbox'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', `${f.me ? 'Your' : first(f.name) + '’s'} photos`);
    d.innerHTML = `<div class="po-fs">${ph.map(x => `<div class="po-fp"><img data-p="${x.id}"${mem.has(x.id) ? ` src="${mem.get(x.id)}" class="in"` : ''} alt="${esc(`${f.me ? 'Your' : first(f.name) + '’s'} photo: ${f.day_name || 'workout'}`)}" draggable="false"></div>`).join('')}</div><button type="button" class="po-fx" aria-label="Close">${ic('close', 26, 2.2)}</button>${ph.length > 1 ? `<span class="po-fn">${i + 1} of ${ph.length}</span>` : ''}<div class="po-fb"><b>${f.me ? 'You' : esc(f.name)}</b><span>${esc(f.day_name || 'Workout')}, ${esc(ago(endOf(f)).toLowerCase())}</span></div>`;
    document.body.appendChild(d); const s = d.querySelector('.po-fs'), shut = () => { d.remove(); }; s.scrollLeft = i * s.clientWidth; ph.forEach(x => need(x.id)); d.querySelector('.po-fx').addEventListener('click', shut); d.querySelector('.po-fx').focus({ preventScroll: true });
    s.addEventListener('scroll', () => { const n = d.querySelector('.po-fn'); if (n) n.textContent = `${Math.round(s.scrollLeft / (s.clientWidth || 1)) + 1} of ${ph.length}`; }, { passive: true });
    // two fingers make a photo bigger; one moves it then; a tap closes, or takes it back to its size
    d.querySelectorAll('.po-fp img').forEach(im => {
      let z = 1, x = 0, y = 0, d0 = 0, z0 = 1, px = 0, py = 0, moved = false; const set = () => { im.style.transform = z > 1.01 ? `translate(${x}px, ${y}px) scale(${z})` : ''; s.style.overflowX = z > 1.01 ? 'hidden' : ''; }, gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
      const within = () => { const mx = im.clientWidth * (z - 1) / 2, my = im.clientHeight * (z - 1) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); }, hold1 = t => { px = t.clientX - x; py = t.clientY - y; };          // 1.78 (115): the photo's edge never comes inside the screen, also while it shrinks; and the finger that stays after a pinch takes hold where it is (the photo jumped)
      im.addEventListener('touchstart', e => { moved = false; if (e.touches.length === 2) { d0 = gap(e.touches); z0 = z; moved = true; } else hold1(e.touches[0]); }, { passive: true });
      im.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { e.preventDefault(); z = Math.max(1, Math.min(4, z0 * gap(e.touches) / d0)); if (z <= 1.01) { x = 0; y = 0; } else within(); set(); } else if (z > 1.01) { e.preventDefault(); moved = true; x = e.touches[0].clientX - px; y = e.touches[0].clientY - py; within(); set(); } }, { passive: false });
      const lift = e => { d0 = 0; if (e.touches.length) hold1(e.touches[0]); }; im.addEventListener('touchend', lift, { passive: true }); im.addEventListener('touchcancel', lift, { passive: true }); im.addEventListener('click', () => { if (moved) { moved = false; return; } if (z > 1.01) { z = 1; x = 0; y = 0; set(); } else shut(); });
    });
  }

  // ---------------- what a post opens, and its menu ----------------
  ACT.poOpen = el => {
    const f = find(el.dataset.k); if (!f) return; const s = sess(f); if (s) { ACT.openSession({ dataset: { id: String(s.id) } }); return; } const its = (f.detail && f.detail.items) || []; if (!its.length) return;
    A.openSheet(`<h2>${esc(f.day_name || 'Workout')}</h2><p class="muted small">${esc(f.name)}, ${esc(ago(tOf(f.started_at)).toLowerCase())}</p>${window.Share172 ? window.Share172.recCard(f, true) : ''}<div class="po-ex mt12">${its.map(x => `<div><b>${esc(name(x))}</b><span>${esc(x.text)}</span></div>`).join('')}</div>${f.me ? '' : `<button class="btn primary block mt16" data-act="copyWorkout" data-i="${esc(key(f))}">Do this workout</button>`}<button class="btn block mt8" data-act="closeSheet">Close</button>`);
  };
  ACT.poMore = el => {
    const f = find(el.dataset.k); if (!f) return; const k = ` ${KD(key(f))}`, s = sess(f), R = N.row, L = [];
    if (f.me) {
      if (s) L.push(R('poEdit', f.post ? 'edit' : 'camera', f.post ? 'Edit this post' : 'Add a photo or a few words', '', { data: k })); if (s) L.push(R('poOpen2', 'dumbbell', 'See the workout', '', { data: k })); if (s) L.push(R('poShare', 'share', 'Share it outside GymDay', 'As a picture', { data: k })); if (f.post) L.push(R('poDown', 'trash', 'Take it down', 'The photos and words go for everyone', { data: k }));
    } else {
      if (f.detail && (f.detail.items || []).length) L.push(R('copyWorkout', 'copy', 'Do this workout', 'It becomes one of your days', { data: ` data-i="${esc(key(f))}"` }));
      L.push(R('memberOpen', 'user', `${esc(first(f.name))}’s page`, '', { data: ` data-u="${esc(f.owner_id)}" data-id=""` }));
      L.push(f.post ? R('ugcReport', 'flag', 'Report this post', 'Nobody is told who reported it', { data: ` data-k="post" data-m="${esc(f.post.id)}" data-u="${esc(f.owner_id)}" data-n="${esc(f.name)}" data-b="${esc(String(f.post.words || '').slice(0, 300))}"` }) : R('ugcReport', 'flag', `Report ${esc(first(f.name))}`, 'Nobody is told who reported them', { data: ` data-k="user" data-u="${esc(f.owner_id)}" data-n="${esc(f.name)}"` }));
      L.push(R('ugcBlock', 'shield', `Block ${esc(first(f.name))}`, 'You no longer see each other’s posts', { data: ` data-u="${esc(f.owner_id)}" data-n="${esc(f.name)}"` }));
    }
    if (window.WorkIn176) window.WorkIn176.more(f, L, R);          // 1.76
    A.openSheet(`<h2>${f.me ? 'Your workout' : `${esc(first(f.name))}’s workout`}</h2><div class="n-rowsbox mt12">${L.join('')}</div><button class="btn block mt16" data-act="closeSheet">Close</button>`);
  };
  ACT.poOpen2 = el => { A.closeSheet(); ACT.poOpen(el); };
  ACT.poShare = el => { const f = find(el.dataset.k), s = sess(f); if (!s) return; A.closeSheet(); ACT.shareCard({ dataset: { id: String(s.id), way: f.post && (f.post.photos || []).length ? 'photo' : '' } }); };
  ACT.poEdit = el => { const f = find(el.dataset.k), s = sess(f); if (!s) return; A.closeSheet(); compose(s); };
  ACT.poDown = el => { const f = find(el.dataset.k); if (f) A.openSheet(`<h2>Take this post down?</h2><p class="muted">Its photos and words go for everyone, and can’t be brought back. The workout itself still shows in your clubs, like every workout you finish.</p><div class="auth-err hidden" id="authErr"></div><div class="row mt16"><button class="btn grow" data-act="closeSheet">Cancel</button><button class="btn danger grow" id="poDownGo" data-act="poDownYes"${A.tok} ${KD(key(f))}>Take it down</button></div>`); };
  ACT.poDownYes = async el => {
    const f = find(el.dataset.k), b = $('#poDownGo'); if (!f || !b) return; b.disabled = true; b.textContent = 'Taking it down…';
    try { await C.clubs.postRemove(String(f.id)); ((f.post || {}).photos || []).forEach(x => forgetPic(x.id)); put({ owner_id: f.owner_id, id: f.id, post: null }); if (dr && String(dr.s.id) === String(f.id)) dr = null; A.closeSheet(); Object.values(F).forEach(q => { q.tried = 0; }); A.rerender(); toast('Taken down'); }
    catch (e) { b.disabled = false; b.textContent = 'Take it down'; const x = $('#authErr'); if (x) { x.textContent = e.message; x.classList.remove('hidden'); } }
  };

  // ---------------- making a post ----------------
  let dr = null;          // the post being made: { s, words, ph: [{ id, data, url, w, h, t }], club, edit, known, share, busy, say, err }
  const fits = p => (Array.isArray(p.clubs) && p.clubs.length === 1 && clubs().length > 1 ? p.clubs[0].id : '');
  const begin = (s, f) => { const p = f && f.post; dr = { s, words: p ? p.words || '' : '', ph: p ? (p.photos || []).map(x => ({ id: x.id, w: x.w, h: x.h, t: x.t })) : [], club: p ? fits(p) : '', edit: !!p, known: !!f }; };
  function compose(s) {
    fresh(); if (!s) return; if (!on()) { A.setRoot('clubs'); return; } if (!dr || String(dr.s.id) !== String(s.id) || dr.edit) begin(s, mineOf(s)); dr.err = '';
    if (A.top().name === 'postNew') A.rerender(); else A.go('postNew', {}); if (!dr.known) askFor();
  }
  // an older workout may have a post already: the account knows, and it is asked before anything is written over
  const askFor = () => { check().catch(() => { /* no internet: it is asked again before the post is sent */ }); };
  async function check() { const d = dr; if (!d || d.known) return; const f = await C.clubs.postGet(uid(), String(d.s.id)).catch(e => { if (/not in a club/i.test(e.message || '')) return null; throw e; }); if (dr !== d) return; d.known = true; if (f && f.post) { const w = d.words, ph = d.ph; begin(d.s, f); if (w) dr.words = w; if (ph.length) dr.ph = dr.ph.concat(ph).slice(0, LIMIT); one[key(f)] = f; if (A.top().name === 'postNew') A.rerender(); } }
  ACT.poNew = el => { const id = el && el.dataset ? el.dataset.id : '', s = id ? D.sessions.find(x => String(x.id) === String(id)) : newest(); if (!s) { toast('Finish a workout first, then share it here'); A.setRoot('workouts'); return; } if (!$('#sheet').classList.contains('hidden')) A.closeSheet(); if (!clubs().length) { A.setRoot('clubs'); return; } const go = () => { if (dr && !dr.edit && !id && (dr.ph.length || dr.words)) compose(dr.s); else compose(s); }; const sf = window.Safety; if (sf && sf.rulesOk && !sf.rulesOk() && sf.rules) sf.rules(go); else go(); };
  const WEBP = window.Fast.lazy(() => { try { const c = document.createElement('canvas'); c.width = c.height = 2; return c.toDataURL('image/webp').startsWith('data:image/webp'); } catch (e) { return false; } }, true);
  // a photo made small enough for a phone's data: at most 1440 px, about 250 KB. Drawing it again leaves out the place and the camera's notes
  const shrink = src => new Promise(res => {
    const im = new Image(); im.onerror = () => res(null);
    im.onload = () => { try {
      const W = im.naturalWidth, H = im.naturalHeight, type = WEBP() ? 'image/webp' : 'image/jpeg', to = (w, h, t, q) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); return c.toDataURL(t, q); }; if (!(W >= 40 && H >= 40)) { res(null); return; }
      let side = 1440, q = 0.8, out = '', w = 0, h = 0; for (let i = 0; i < 9; i++) { const k = Math.min(1, side / Math.max(W, H)); w = Math.max(40, Math.round(W * k)); h = Math.max(40, Math.round(H * k)); out = to(w, h, type, q); if (out.length <= 330000) break; if (q > 0.62) q -= 0.09; else side = Math.round(side * 0.84); }
      if (!okPic(out) || out.length > 430000) { res(null); return; } const k = 26 / Math.max(w, h); let t = to(Math.max(4, Math.round(w * k)), Math.max(4, Math.round(h * k)), type, 0.5); if (!PIC.test(t) || t.length > 2300) t = '';
      res({ data: out, w, h, t, url: address(out) });
    } catch (e) { res(null); } }; im.src = src;
  });
  async function take(list) { const d = dr; if (!d) return; d.wait = true; if (A.top().name === 'postNew') A.rerender(); let lost = 0, no = 0; const K9 = window.Photo179; for (const src of list) { const x = await shrink(src); if (!x) { lost++; continue; } if (K9 && !(await K9.fine(x.url))) { no++; URL.revokeObjectURL(x.url); continue; } if (dr === d && d.ph.length < LIMIT) d.ph.push(x); } d.wait = false; if (no) { hear(); d.err = K9.WORDS; }          // 1.79 (28): looked at on the phone first (photocheck179.js)
    if (lost) toast(lost > 1 ? 'Those photos couldn’t be opened' : 'That photo couldn’t be opened'); if (dr === d && A.top().name === 'postNew') A.rerender(); }
  ACT.poPic = el => {
    const d = dr; if (!d || d.busy || d.wait) return; const room = LIMIT - d.ph.length, cam = !!el.dataset.cam; if (room <= 0) return; hear();
    if (window.__pickImage) { Promise.resolve(window.__pickImage(cam, room)).then(r => take((Array.isArray(r) ? r : r ? [r] : []).slice(0, room))); return; }          // tests
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none'; if (cam) inp.setAttribute('capture', 'environment'); else if (room > 1) inp.multiple = true; document.body.appendChild(inp);
    inp.addEventListener('cancel', () => inp.remove()); inp.addEventListener('change', async () => { const fs = Array.from(inp.files || []); inp.remove(); if (!fs.length) return; if (fs.length > room) toast(`Up to ${LIMIT} photos in a post: the first ${room} ${room === 1 ? 'is' : 'are'} used`); const u = fs.slice(0, room).map(x => URL.createObjectURL(x)); await take(u); u.forEach(x => URL.revokeObjectURL(x)); }); inp.click();
  };
  ACT.poPicNo = el => { const d = dr; if (!d || d.busy) return; hear(); const [x] = d.ph.splice(num(el.dataset.i), 1); if (x && x.url) URL.revokeObjectURL(x.url); A.rerender(); };
  const hear = () => { const t = $('#poWords'); if (t && dr) dr.words = t.value; };
  const fitBox = t => { if (!t) return; t.style.height = 'auto'; t.style.height = Math.max(92, t.scrollHeight) + 'px'; };          // the box is as tall as the words in it
  const ready = d => !d.busy && !d.wait && (d.ph.length > 0 || !!tidy(d.words));
  function wake() { const d = dr, b = $('#poGo'), n = $('#poCount'); if (!d) return; if (b) b.disabled = !ready(d); if (n) { const left = WORDS - d.words.length; n.textContent = left <= 60 ? `${left} left` : ''; } }
  document.addEventListener('input', e => { if (e.target && e.target.id === 'poWords' && dr) { dr.words = e.target.value; dr.err = ''; const x = $('#poErr'); if (x) x.remove(); fitBox(e.target); wake(); } });
  const statLine = s => { const w = window.Lifted171 ? window.Lifted171.sum(s).v : A.sessStat(s).vol; return [esc(A.fmtDate(s.start)), esc(A.fmtDur(S.gymMs(s))), w > 0 ? `${A.fmtBig(Math.round(w))}\u00a0${unit()}` : window.Cardio178 ? esc(window.Cardio178.did(s)) : plural(A.sessStat(s).sets, 'set')].join(', '); };
  const goText = d => (d.busy ? d.say || 'Posting…' : d.edit ? 'Save' : 'Post');
  VIEWS.postNew = {
    noNav: true,
    html() {
      const d = dr; if (!d) return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Share a workout</h1></div></div>`; const cl = clubs(), c = cl.find(x => x.id === d.club), p = C.profile() || {}, off = p.share === 'none', s = d.s, room = LIMIT - d.ph.length, L = window.Lifted171, r = L ? L.of(s) : null, dis = d.busy ? ' disabled' : '';
      const src = x => x.url || mem.get(x.id) || '';
      const pics = d.ph.length ? `<div class="pn-strip">${d.ph.map((x, i) => `<div class="pn-p"${tiny(x.t)}><img ${x.id && !x.url ? `data-p="${esc(x.id)}"` : ''}${src(x) ? ` src="${src(x)}" class="in"` : ''} alt="Photo ${i + 1}"><button type="button" class="pn-x" data-act="poPicNo" data-i="${i}" aria-label="Remove photo ${i + 1}"${dis}>${ic('close', 18, 2.6)}</button></div>`).join('')}${room > 0 && !d.busy ? d.wait ? '<div class="pn-add pn-busy" role="status"><span>Getting it ready…</span></div>' : `<div class="pn-add"><button type="button" data-act="poPic" data-cam="1" aria-label="Take a photo">${ic('camera', 25, 1.9)}<span>Camera</span></button><button type="button" data-act="poPic" aria-label="Choose a photo">${ic('image', 25, 1.9)}<span>Photos</span></button></div>` : ''}</div>`
        : `<div class="pn-none">${d.wait ? '<b>Getting the photo ready…</b>' : `<b>Add up to ${LIMIT} photos</b><div><button type="button" class="btn" data-act="poPic" data-cam="1">${ic('camera', 22, 1.9)}<span>Camera</span></button><button type="button" class="btn" data-act="poPic">${ic('image', 22, 1.9)}<span>Photos</span></button></div>`}</div>`;
      return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${d.edit ? 'Edit your post' : 'Share a workout'}</h1></div></div>
        <div class="card pn"><${d.edit ? 'div' : 'button type="button" data-act="poWhich"'} class="pn-w"${d.edit ? '' : dis}><span class="pn-art">${r ? L.pic(r.k) : ic('dumbbell', 28, 1.9)}</span><span class="grow"><b>${esc(s.dayName || 'Workout')}</b><span>${statLine(s)}</span></span>${d.edit ? '' : '<em>Change</em>'}</${d.edit ? 'div' : 'button'}>
        ${pics}<div class="pn-t"><textarea id="poWords" class="no-ic" rows="3" maxlength="${WORDS}" placeholder="How did it go?" aria-label="A few words about this workout"${dis}>${esc(d.words)}</textarea><span id="poCount" aria-live="polite">${WORDS - d.words.length <= 60 ? `${WORDS - d.words.length} left` : ''}</span></div>
        ${cl.length > 1 ? `<button type="button" class="pn-see" data-act="poSee"${dis}>${ic('users', 22, 1.9)}<span class="grow"><b>Who sees it</b><span>${c ? esc(c.name) : `All my clubs (${cl.length})`}</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>` : ''}${window.WorkIn176 ? window.WorkIn176.postRow(s, d.busy) : ''}</div>
        ${off ? `<div class="card pn-off"><b>Your clubs can’t see your workouts now</b><p>To post, choose what they see. It counts for your other workouts too, and you can change it on your Account page.</p>${[['summary', 'A summary', 'Day, time, sets and weight in total'], ['all', 'Everything', 'Each exercise with its weights too']].map(([v, a, b]) => `<button type="button" class="opt${(d.share || 'summary') === v ? ' on' : ''}" data-act="poShareAs" data-v="${v}" role="radio" aria-checked="${(d.share || 'summary') === v}"><span class="rd"></span><span class="grow"><span class="title">${a}</span><span class="d">${b}</span></span></button>`).join('')}</div>` : ''}
        ${d.err ? `<div class="auth-err" id="poErr" role="alert">${esc(d.err)}</div>` : ''}<p class="pn-note">Only people in ${cl.length > 1 && !c ? 'your clubs' : esc((c || cl[0] || { name: 'your club' }).name)} see it. You can take it down any time.${d.ph.length ? ' If someone else is in the photo, ask them first.' : ''}</p>
        <div class="pn-foot"><button type="button" class="btn primary block" id="poGo" data-act="poSend"${ready(d) ? '' : ' disabled'}>${esc(goText(d))}</button></div>`;
    },
    mount() { if (!dr) { A.later(() => { if (!dr && A.top().name === 'postNew') window.appBack(); }, 0); return; } watch(); fitBox($('#poWords')); },
    leave() { hear(); }
  };
  ACT.poShareAs = el => { if (!dr) return; hear(); dr.share = el.dataset.v; A.rerender(); };
  ACT.poSee = () => { const d = dr; if (!d) return; hear(); const cl = clubs(), o = [['', 'All my clubs', cl.map(c => c.name).join(', ')], ...cl.map(c => [c.id, c.name, plural(c.members, 'member')])]; A.openSheet(`<h2>Who sees it</h2><div class="mt12">${o.map(([v, a, b]) => `<button type="button" class="opt${d.club === v ? ' on' : ''}" data-act="poSeeSet" data-v="${esc(v)}" role="radio" aria-checked="${d.club === v}"><span class="rd"></span><span class="grow"><span class="title">${esc(a)}</span><span class="d">${esc(b)}</span></span></button>`).join('')}</div><button class="btn block mt12" data-act="closeSheet">Close</button>`); };
  ACT.poSeeSet = el => { if (dr) dr.club = el.dataset.v; A.closeSheet(); A.rerender(); };
  ACT.poWhich = () => { hear(); const l = done().slice(0, 15); A.openSheet(`<h2>Which workout?</h2><div class="n-rowsbox mt12">${l.map(s => { const f = mineOf(s); return N.row('poWhichSet', 'dumbbell', esc(s.dayName || 'Workout'), statLine(s), { data: ` data-id="${esc(s.id)}"`, end: f && f.post ? '<span class="n-tag">Posted</span>' : dr && dr.s === s ? ic('check', 20, 2.6) : '' }); }).join('')}</div><button class="btn block mt16" data-act="closeSheet">Close</button>`); };
  ACT.poWhichSet = el => { const s = D.sessions.find(x => String(x.id) === String(el.dataset.id)), d = dr; A.closeSheet(); if (!s || !d || d.s === s) return; const f = mineOf(s); if (f && f.post) { compose(s); return; } const w = d.words, ph = d.ph, cb = d.club; begin(s, f); Object.assign(dr, { words: w, ph, club: cb }); A.rerender(); if (!dr.known) askFor(); };
  const stage = (d, t) => { d.say = t; const b = $('#poGo'); if (b) b.textContent = t; };
  ACT.poSend = async () => {
    const d = dr; if (!d || !ready(d)) return; hear(); d.busy = true; d.err = ''; d.say = d.edit ? 'Saving…' : 'Posting…'; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); A.rerender();
    try {
      if ((C.profile() || {}).share === 'none') await C.setProfile(null, d.share || 'summary');
      if (!d.known) { await check(); if (dr !== d) { if (dr) dr.busy = false; A.rerender(); toast('You posted this one before. Look it over, then save.'); return; } }
      await C.clubs.postWorkout(d.s); const left = d.ph.filter(x => !x.id), all = left.length; let i = 0;
      for (const x of left) { i++; stage(d, all > 1 ? `Sending photo ${i} of ${all}…` : 'Sending the photo…'); x.id = await C.clubs.postPhotoPut(x.data, x.w, x.h, x.t); hold(x.id, x.data); keep(x.id, x.data); }
      stage(d, d.edit ? 'Saving…' : 'Posting…'); const send = () => C.clubs.postSave(String(d.s.id), tidy(d.words), d.ph.map(x => x.id), d.club || null);
      let it; try { it = await send(); } catch (e) { if (!/not with your clubs yet/i.test(e.message || '')) throw e; await C.clubs.postWorkout(d.s, true); it = await send(); }
      d.ph.forEach(x => { if (x.url) URL.revokeObjectURL(x.url); }); const k = key(it), was = d.edit; dr = null; one[k] = it;
      if (was) put(it); else Object.values(F).forEach(q => { if (q.L && (!q.id || ((it.post || {}).clubs || []).some(c => c.id === q.id))) q.L = [it].concat(q.L.filter(x => key(x) !== k)); }); Object.values(F).forEach(q => { q.tried = 0; });
      tab = 'posts'; A.setRoot('clubs'); toast(was ? 'Saved' : 'Posted'); buzz(14);
    } catch (e) { d.busy = false; d.say = ''; if (e && /photos is gone/i.test(e.message || '')) d.ph.forEach(x => { if (x.data) x.id = ''; }); d.err = e.offline ? 'No internet right now. Your post is kept here: try again when you’re back online.' : e.message; if (dr === d && A.top().name === 'postNew') { A.rerender(); const x = $('#poErr'); if (x) x.scrollIntoView({ block: 'center' }); } else toast(d.err); }
  };

  // ---------------- after a workout ----------------
  function finishRow(s) {
    if (!s || s.keep === false || !on()) return ''; const cl = known();
    if (!cl) { if (CU().loadClubs) CU().loadClubs().then(() => { const e = $('#poFin'); if (e && known()) e.outerHTML = finishRow(s); }).catch(() => { }); return '<div id="poFin"></div>'; }          // not known yet on this phone: asked for, and put in when it comes
    if (!cl.length || posted(s)) return '';
    return `<button type="button" class="card po-new po-fin" data-act="poNew" data-id="${esc(s.id)}"><span class="po-cam">${ic('camera', 24, 2)}</span><span class="grow"><b>Post it to ${cl.length === 1 ? esc(cl[0].name) : 'your clubs'}</b><span>With a photo or a few words</span></span>${ic('chevR', 20, 2, 'n-chev')}</button>`;
  }
  // my own photo of a workout, for the picture to share: its address on this phone, or '' while it is on its way
  function photoOf(s) { const f = mineOf(s), x = f && f.post && (f.post.photos || [])[0]; if (!x) return null; if (!mem.has(x.id)) need(x.id); return { id: x.id, url: mem.get(x.id) || '' }; }

  // ---------------- what's new, behind the bell ----------------
  const newsT = n => tOf(n.at), bellOn = () => (((CU().news && CU().news()) || []).some(n => newsT(n) > (M.bellAt == null ? M.newsSeen || 0 : M.bellAt)));
  const bell = () => `<button type="button" class="n-ib po-bell${bellOn() ? ' on' : ''}" id="poBell" data-act="poBell" aria-label="What’s new in your clubs${bellOn() ? ', something new' : ''}">${ic('bell', 22)}<i></i></button>`;
  ACT.poBell = () => {
    const l = ((CU().news && CU().news()) || []).slice(0, 60), seen = M.bellAt == null ? M.newsSeen || 0 : M.bellAt; M.bellAt = Math.max(seen, ...l.map(newsT), 0); S.saveMeta(); const b = $('#poBell'); if (b) b.outerHTML = bell();
    A.openSheet(`<h2>What’s new</h2>${l.length ? `<div class="po-news mt8">${l.map((n, i) => `<button type="button" class="po-nw${newsT(n) > seen ? ' new' : ''}" data-act="poNews" data-i="${i}">${CU().face(n.user_id, n.name, ((M.pics || {}).u || {})[n.user_id])}<span class="grow">${CU().newsLine(n)}</span><i>${CU().agoShort(n.at)}</i></button>`).join('')}</div>` : `<p class="muted mt8">Nothing yet. Likes, comments and new workouts from your clubs show here.</p>`}<button class="btn block mt16" data-act="closeSheet">Close</button>`);
  };
  ACT.poNews = el => {
    const n = ((CU().news && CU().news()) || [])[num(el.dataset.i)]; if (!n) return; A.closeSheet(); const o = n.owner_id || (n.type === 'workout' ? n.user_id : uid());
    if (n.workout_id && (n.type === 'react' || n.type === 'comment' || n.type === 'workout')) A.go('post', { o, w: String(n.workout_id), c: n.type === 'comment' ? 1 : 0 }); else if (n.club_id && CU().openClub) CU().openClub(n.club_id, n.type === 'chat' ? 'chat' : ''); else ACT.memberOpen({ dataset: { u: n.user_id, id: '' } });
  };

  window.Posts171 = { on, inClub: () => clubs().length > 0, tab: () => tab, html, mount: () => mount(feed('')), refresh: () => load(feed(''), { force: true }), bell, find, finishRow, clubLink, compose, photoOf, need, shrink, watch, forget: fresh, draft: () => dr, seg: () => N.seg([['posts', 'Posts'], ['clubs', 'My clubs']], tab, 'poTab', 'Clubs'), show: k => { tab = k || 'posts'; } };
})();
