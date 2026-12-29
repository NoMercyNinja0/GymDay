/* GymDay 1.72 · clubs see what everyone did, for those who say yes (share172.js; its styles are in share172.css). Asked for on 26 Dec 2026: "make it very visible what the people
   in the club are doing … ask the person if they want to share … the weights they did … when I click on records, it should show what record they did … and block people".
   · one question, once: after the update for someone who is in a club, and when joining or starting a first club. It shows their own last workout the way clubs would see it, says who sees
     it and what is never sent, and has two equal answers. Nothing changes without a yes; closed without an answer it stays as a card on the Clubs tab. The choice is on the Account page;
   · with a yes: every workout's exercises with their sets and weights stand in the posts, new records say what they are, and a member's page has all their workouts and records;
   · names someone typed themselves are masked like chat words, and a blocked person sees nothing (the server leaves them out, both ways).
   The sharing levels, the details and the blocking are the server's since 1.5 and 1.30; new in what is sent: what the records are, and each exercise's best set.
   window.__share172 = false, before the page loads: clubs as in 1.71. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, C = window.Cloud, N = window.N166, P7 = window.Posts171; if (!A || !S || !C || !N || !N.on() || !P7 || window.__share172 === false) return;
  const { ACT, esc } = A, D = S.data, M = S.meta, { ic } = N, CU = () => window.CloudUI || {}, st = () => D.settings, $ = s => document.querySelector(s), num = v => { const n = +v; return isFinite(n) ? n : 0; }, plural = (n, w) => `${A.fmtBig(n)} ${w}${n === 1 ? '' : 's'}`;
  N.icons.eye = N.icons.eye || '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'; N.icons.lock = N.icons.lock || '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';          // Lucide (ISC)
  const toast = (...a) => window.toast(...a), uid = () => { const u = C.user && C.user(); return u ? u.id : ''; }, clean = t => (window.Safety && window.Safety.clean ? window.Safety.clean(String(t || '')) : String(t || '')), first = n => String(n || 'Someone').trim().split(/\s+/)[0], tOf = t => new Date(t).getTime();
  const share = () => (C.profile && C.profile() ? C.profile().share || 'summary' : '');
  /** An exercise's name: GymDay's own, or the one its owner typed, with rude words masked. */
  const nm = x => { const e = x && x.ex ? S.getEx(x.ex) : null; return e ? e.name : clean((x && (x.name || x.n)) || 'Exercise'); };

  // ---------------- what goes with a workout: each exercise's best set, and what its new records are ----------------
  function best(done, ex) {
    if (!done.length) return ''; if (ex.track === 'time') return A.setsSummary(done, ex); const w = x => num(x.w), r = x => num(x.r), b = done.slice().sort((p, q) => (ex.assist ? w(p) - w(q) : w(q) - w(p)) || r(q) - r(p))[0], pre = ex.track === 'bw' ? (ex.assist ? '−' : '+') : '';
    return w(b) > 0 ? `${pre}${A.fmtW(w(b))} ${A.unit()}${A.repsOn() && r(b) ? ` × ${r(b)}` : ''}` : A.repsOn() && r(b) ? `${Math.max(...done.map(r))} reps` : A.setsSummary(done, ex);
  }
  const records = s => (s.prs || []).map(p => { const ex = S.getEx(p.ex); return ex ? { ex: String(ex.id), n: String(ex.name).slice(0, 60), k: String(p.kind || '').slice(0, 40), t: String(p.text || '').slice(0, 60) } : null; }).filter(Boolean).slice(0, 20);

  // ---------------- a workout's exercises in a few lines, and its records ----------------
  const recs = f => ((f && f.detail && Array.isArray(f.detail.prs) ? f.detail.prs : []).filter(r => r && r.t)), items = f => ((f && f.detail && f.detail.items) || []);
  function lines(f, most) {
    const its = items(f); if (!its.length) return ''; const rec = new Set(recs(f).map(r => r.ex)), n = its.length === most + 1 ? most + 1 : most, L = its.slice(0, n), more = its.length - L.length;
    return `<span class="sh7-ls">${L.map(x => `<span><b>${esc(nm(x))}</b><i${rec.has(x.ex) ? ' class="rec"' : ''}>${rec.has(x.ex) ? ic('trophy', 15, 2.2) : ''}${esc(x.b || x.text)}</i></span>`).join('')}${more > 0 ? `<em>${more} more ${more === 1 ? 'exercise' : 'exercises'}</em>` : ''}</span>`;
  }
  const split = t => { const m = /^(.*?)(?:\s*\(was (.*)\))?$/.exec(String(t || '')); return { now: (m && m[1]) || '', was: (m && m[2]) || '' }; };
  const recRow = r => { const v = split(r.t); return `<div class="sh7-r"><span class="sh7-t">${ic('trophy', 20, 2)}</span><span class="grow"><b>${esc(nm(r))}</b><span>${esc(clean(r.k))}</span></span><span class="sh7-v"><b>${esc(v.now)}</b>${v.was ? `<span>was ${esc(v.was)}</span>` : ''}</span></div>`; };
  /** The chip under a workout: says the record when there is one, and opens them all. */
  function chip(f, key) {
    const n = num(f.prs); if (!n) return ''; const R = recs(f), one = R.length === 1 && n === 1 ? R[0] : null; return `<button type="button" class="po-c rec sh7-c" data-act="shRec" data-k="${esc(key)}">${ic('trophy', 17, 2)}<span>${one ? `New record: ${esc(nm(one))}, ${esc(split(one.t).now)}` : plural(n, 'new record')}</span>${ic('chevR', 16, 2.4)}</button>`;
  }
  /** Their records in full, on the workout's own page (plain: inside a sheet). */
  const recCard = (f, plain) => { const R = recs(f); if (!R.length) return ''; const h = `<h3>${R.length === 1 ? 'New record' : `${R.length} new records`}</h3>${R.map(recRow).join('')}`; return plain ? `<div class="mt12">${h}</div>` : `<div class="card sh7-rl">${h}</div>`; };
  // the workout a chip belongs to: one of the posts, or one on a member's page
  const seen = new Map(), found = k => (P7.find && P7.find(k)) || seen.get(k) || null;
  ACT.shRec = el => {
    const f = found(el.dataset.k); if (!f) return; const mine = f.me ? D.sessions.find(s => String(s.id) === String(f.id)) : null, R = recs(f).length ? recs(f) : mine ? records(mine) : [], who = f.me ? 'Your' : `${esc(first(f.name))}’s`;
    A.openSheet(`<h2>${who} new ${num(f.prs) === 1 ? 'record' : 'records'}</h2><p class="muted small">${esc(f.day_name || 'Workout')}, ${esc(A.fmtDate(tOf(f.started_at)))}</p>${R.length ? `<div class="mt8">${R.map(recRow).join('')}</div>` : `<p class="mt12">${f.detail ? `What they are shows once ${esc(first(f.name))} has the newest GymDay.` : `${esc(first(f.name))} shares a summary, so what they are isn’t shown.`}</p>`}<button class="btn block mt16" data-act="closeSheet">Close</button>`);
  };

  // ---------------- a member's page: all their workouts, and their records ----------------
  const Q = {}; let part = 'w', who = '';
  const q0 = u => Q[u] || (Q[u] = { L: null, more: true, busy: false, err: '' });
  function rows(d, u) { const by = new Map(); (d.recent || []).concat(q0(u).L || []).forEach(w => by.set(String(w.id), Object.assign({}, by.get(String(w.id)), w))); return [...by.values()].map(w => Object.assign({ owner_id: u, name: d.name, me: d.me }, w)).sort((a, b) => tOf(b.started_at) - tOf(a.started_at)); }
  const left = (d, u, n) => { const q = q0(u); return q.L ? q.more : num(d.all && d.all.workouts) > n; };
  const moreBtn = (d, u, n, what) => { const q = q0(u); return `${q.err ? `<p class="small muted sh7-er">${esc(q.err)}</p>` : ''}${left(d, u, n) ? `<button type="button" class="btn block sh7-more" data-act="shMore" data-u="${esc(u)}"${q.busy ? ' disabled' : ''}>${q.busy ? 'Loading…' : q.err ? 'Try again' : `Show older ${what || 'workouts'}`}</button>` : ''}`; };
  function member(d, u) {
    if (who !== u) { who = u; part = 'w'; } const L = rows(d, u), all = d.share === 'all', per = A.unit() === 'lb' ? 0.45359237 : 1, me = d.me; seen.clear(); L.forEach(w => seen.set(`${u}|${w.id}`, w));
    const kg = w => num(w.volume) || num(w.lifted), sub = w => [A.fmtDate(tOf(w.started_at)), num(w.gym_ms) ? A.fmtDur(num(w.gym_ms)) : '', num(w.set_count) > 0 ? plural(num(w.set_count), 'set') : '', kg(w) ? `${A.fmtBig(Math.round(kg(w) / per))}\u00a0${A.unit()}` : ''].filter(Boolean).join(' · ');
    const say = me ? `<div class="card sh7-me">${ic('eye', 22, 2)}<span class="grow">${all ? 'This is what your clubs see: every workout in full.' : 'This is what your clubs see: a summary of each workout.'}</span><button type="button" class="n-link" data-act="shAsk">Change</button></div>` : !all ? `<p class="sh7-sum">${esc(first(d.name))} shares a summary, so exercises and weights aren’t shown.</p>` : '';
    const work = L.length ? L.map(w => `<div class="card sh7-w"><button type="button" class="sh7-h" data-act="shOpen" data-u="${esc(u)}" data-w="${esc(w.id)}"><span class="sh7-tt"><span class="grow"><b>${esc(clean(w.day_name || 'Workout'))}</b><span>${esc(sub(w))}</span></span>${ic('chevR', 20, 2)}</span>${lines(w, 5)}</button>${num(w.prs) ? `<div class="sh7-cs">${chip(w, `${u}|${w.id}`)}</div>` : ''}</div>`).join('') + moreBtn(d, u, L.length) : '<div class="card"><p class="small muted">No workouts shared yet.</p></div>';
    // the records: what they are, by day; a day whose records have no names yet says how many
    const days = L.filter(w => num(w.prs)), rec = days.map(w => `<h4>${esc(A.fmtDate(tOf(w.started_at)))}</h4>${recs(w).length ? recs(w).map(recRow).join('') : `<div class="sh7-r"><span class="sh7-t">${ic('trophy', 20, 2)}</span><span class="grow"><b>${plural(num(w.prs), 'new record')}</b><span>${esc(clean(w.day_name || 'Workout'))}</span></span></div>`}`).join('');
    const bests = (d.bests || []).slice(0, 60).map(b => { const ex = S.getEx(b.ex), v = A.fmtW(Math.round(num(b.w) / per * 2) / 2); return `<div class="sh7-b"><b>${esc(ex ? ex.name : clean(b.name || 'Exercise'))}</b><span>${v}\u00a0${A.unit()}${num(b.reps) ? ` × ${num(b.reps)}` : ''}</span></div>`; }).join('');
    const recPart = `${days.length ? `<div class="card sh7-rl"><h3>New records</h3>${rec}</div>${moreBtn(d, u, L.length, 'records')}` : ''}${bests ? `<div class="card sh7-bl"><h3>Best lifts</h3>${bests}</div>` : ''}` || `<div class="card"><p class="small muted">${all || me ? 'No records yet.' : `${esc(first(d.name))} shares a summary, so the records themselves aren’t shown.`}</p></div>`;
    return `${say}<div class="sh7-seg">${N.seg([['w', 'Workouts'], ['r', 'Records']], part, 'shPart', 'What they did')}</div><div id="sh7list">${part === 'r' ? recPart : work}</div>`;
  }
  ACT.shPart = el => { if (part === el.dataset.v) return; part = el.dataset.v; A.rerender(); };
  ACT.shRecs = () => { part = 'r'; A.rerender(); const e = $('.sh7-seg'); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  ACT.shOpen = el => A.go('post', { o: el.dataset.u, w: el.dataset.w });
  ACT.shMore = async el => {
    const u = el.dataset.u, q = q0(u); if (q.busy) return; q.busy = true; q.err = ''; el.disabled = true; el.textContent = 'Loading…'; const me = uid(), last = q.L && q.L[q.L.length - 1];
    try { const r = await C.clubs.posts(last ? last.at : null, null, u, 30); if (uid() !== me) return; const got = (r && Array.isArray(r.items) ? r.items : []).filter(x => x && x.id != null && x.owner_id === u), have = new Set((q.L || []).map(x => String(x.id))); q.L = (q.L || []).concat(got.filter(x => !have.has(String(x.id)))); q.more = !!(r && r.more) && got.length > 0; }
    catch (e) { if (uid() !== me) return; if (/^(PGRST202|42883)$/.test(String(e.code || ''))) { q.L = q.L || []; q.more = false; } else q.err = e.offline ? 'No internet right now.' : e.message; }
    q.busy = false; if (A.top().name === 'member' && A.top().params.u === u) { const y = window.scrollY; A.rerender(); window.scrollTo(0, y); }
  };

  // ---------------- the question ----------------
  const kept = () => { const l = CU().clubs ? CU().clubs() : null, c = M.cc && M.cc.u === uid() && M.cc.list ? M.cc.list.v : null; return Array.isArray(l) ? l : Array.isArray(c) ? c : null; }, clubs = () => kept() || [];
  const may = () => !!C.configured && C.signedIn() && !!share() && share() !== 'all' && !st().clubAsk && clubs().length > 0 && (!window.Use || window.Use.gym());
  const sheetUp = () => { const s = $('#sheet'); return !!s && !s.classList.contains('hidden'); };
  function ask() {
    const cl = clubs(), names = cl.map(c => c.name).filter(Boolean), where = names.length === 1 ? names[0] : names.length === 2 ? names.join(' and ') : names.length ? `your ${names.length} clubs` : 'your clubs', now = share(), all = now === 'all';
    const s = D.sessions.find(x => x.end && x.keep !== false && A.sessStat(x).sets > 0), it = s && C.preview ? C.preview(s) : null, f = it ? Object.assign({ me: true }, it) : null, R = recs(f)[0];
    const row = (i, t) => `<div class="sh7-p">${ic(i, 22, 2)}<span>${t}</span></div>`, no = now === 'none' ? 'Keep it private' : all ? 'Show a summary' : 'Keep the summary';
    A.openSheet(`<h2>${all ? 'Your clubs see your full workouts' : 'Show your clubs your full workouts?'}</h2><p class="muted">${all ? 'You can go back to a summary any time.' : now === 'none' ? 'Now they see none of your workouts.' : 'Now they see a summary: the day, the time and the totals.'}</p>
      ${f && (f.detail.items || []).length ? `<div class="sh7-pre"><small>${all ? 'What they see' : 'What they’d see'}</small><b>${esc(f.day_name)}</b>${lines(f, 3)}${R ? `<span class="po-c rec">${ic('trophy', 17, 2)}<span>New record: ${esc(nm(R))}, ${esc(split(R.t).now)}</span></span>` : ''}</div>` : ''}
      ${row('dumbbell', 'Every workout with its exercises, sets and weights, your new records and your best lifts')}${row('users', `Only people in ${esc(where)}. Someone you block sees none of it`)}${row('lock', 'This never sends your body weight, measurements, heart rate, sleep or notes')}
      <div class="auth-err hidden" id="authErr" role="alert"></div><div class="sh7-bt"><button type="button" class="btn" data-act="shNo">${no}</button><button type="button" class="btn${all ? '' : ' primary'}" data-act="${all ? 'closeSheet' : 'shYes'}" id="shYes">${all ? 'Keep it' : 'Show everything'}</button></div><p class="xs dim mt8 sh7-n">You can change this any time on your Account page.</p>`);
  }
  ACT.shAsk = ask;
  const fail = m => { const x = $('#authErr'); if (x) { x.textContent = m; x.classList.remove('hidden'); } else toast(m); };
  const again = () => { if (['clubs', 'member', 'clubPosts', 'setPage', 'settings'].includes(A.top().name)) A.rerender(); };
  async function choose(v, el) {
    const was = el.textContent; if (share() !== v) { el.disabled = true; el.textContent = 'Saving…'; try { await C.setProfile(null, v); } catch (e) { el.disabled = false; el.textContent = was; fail(e.offline ? 'No internet right now. Try again when you’re back online.' : e.message); return; } }
    st().clubAsk = v === 'all' ? 'yes' : 'no'; S.save(true); for (const k in Q) delete Q[k]; A.closeSheet(); toast(v === 'all' ? 'Your clubs now see your full workouts' : v === 'none' ? 'Your workouts stay private' : 'Your clubs see a summary'); again();
  }
  ACT.shYes = el => choose('all', el); ACT.shNo = el => choose(share() === 'none' ? 'none' : 'summary', el);
  // chosen on the Account page: that is an answer too
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'share' && !st().clubAsk) { st().clubAsk = t.value === 'all' ? 'yes' : 'no'; S.save(true); } });
  /** On the Clubs tab until it is answered. */
  const card = () => (may() ? `<div class="card sh7-card" id="sh7card"><span class="po-cam">${ic('eye', 24, 2)}</span><span class="grow"><b>Show your clubs your full workouts?</b><span>Your sets, weights and records. Now they see ${share() === 'none' ? 'nothing' : 'a summary'}.</span></span><button type="button" class="btn" data-act="shAsk">Choose</button></div>` : '');
  // by itself once on this phone: when nothing else is open, on one of the main pages, and not in the middle of a workout
  let left0 = 60; const MAIN = ['days', 'workouts', 'calories', 'history', 'clubs', 'club', 'library'], shown = () => M.shareAsked === uid();
  function byItself() { if (window.Remind173 && window.Remind173.now) return false;          // 1.73: one question a visit
    if (!may() || shown() || D.active || document.hidden || sheetUp() || !MAIN.includes(A.top().name)) return false; const w = $('#wait'); if (w && !w.classList.contains('gone')) return false; M.shareAsked = uid(); S.saveMeta(); ask(); return true; }
  function wait(ms) { setTimeout(() => { if (--left0 < 0 || byItself()) return; wait(4000); }, ms); }
  if (window.__noAsk172 !== true) {
    wait(4000); setTimeout(() => { if (C.configured && C.signedIn() && !kept() && !st().clubAsk && CU().loadClubs) CU().loadClubs().catch(() => { }); }, 7000);          // signed in on a new phone: its clubs are not known yet
    // joining or starting a club: asked right after, unless it was answered before
    for (const k of ['join', 'create']) { const f0 = C.clubs[k]; if (typeof f0 === 'function') C.clubs[k] = async function () { const r = await f0.apply(this, arguments); if (r && r.ok !== false && !st().clubAsk && share() !== 'all') { delete M.shareAsked; left0 = 60; wait(1500); } return r; }; }
  }

  const on = () => !!C.configured && C.signedIn() && !!share() && clubs().length > 0 && (!window.Use || window.Use.gym());
  window.Share172 = { on, nm, best, records, recs, recCard, lines, chip, member, card, ask, may, byItself, rows, split, state: Q };
})();
