/* GymDay 1.51 · speaking instead of typing (speech.js).
   Any text box can be spoken into: a 🎤 sits above the keyboard while a text box is in use (and beside the boxes that had
   one). GymDay listens itself (Speech.java: the phone's speech service, without its pop-up), so the words show as they are
   heard, then "Check what you said" shows the result before anything is typed: a word GymDay is not sure of is underlined
   with other choices, any word can be tapped and changed, "Say it again" starts over, "Use this" puts it in the box.
   What makes it more accurate than before:
     1. the speech service is told the words to lean towards (Android 13 and later): the foods you log and the staples of an
        Indian kitchen in a food box, your exercises in a workout box;
     2. it gives up to five guesses, and the one with the most words GymDay knows is taken (not simply the first);
     3. a word GymDay does not know is set against the food list (or the exercise names): a close match, or the word another
        guess had in its place, is offered under it.
   English, Hindi and Tamil; 1.52: what was heard in Hindi or Tamil in a food or workout box can be shown in English (toen.js),
   once or always. The sound goes to the phone's speech service; GymDay never records, keeps or sends it. The
   microphone is asked for the first time it is used. A workout set said aloud ("60 kilo 8 reps") is logged straight away,
   as before. The older way (the phone's own pop-up, voice.js) stays for a phone where GymDay cannot listen itself.
   1.58: it keeps listening through pauses until Stop (check the words) or Send (straight into the box; in Ask it sends the
   question); what was heard is put right by heard.js; the voice button is five bars that move while it listens.
   1.59: GymDay's own listener (Ears.java): once
   its speech model is downloaded (142 MB, Moonshine's English Small model, offered the first time voice is used), GymDay
   records the microphone itself, so there is no tone and no restarting, and the words are worked out on the phone, leaning
   towards the foods (in a food box) or the exercise names (in a workout box). The sound never leaves the phone. Hindi and
   Tamil, a phone without the model, and "Use the phone's speech service" in Settings keep the phone's speech service.
   1.59.1: while the phone asks for the microphone (the first time), the panel stays open ("asking"): it used to close when the
   question came up, and the phone then listened with nothing on the screen.
   1.79: everywhere it listens until Send or
   Stop: no limit of 3 minutes, no end after a minute of silence, and a set said aloud or an answer to Do it for me is no longer taken
   at the first pause. The screen stays on while words come (after 2 minutes without one it may go dark as usual), and what was
   said is kept when GymDay leaves the screen. window.__speak179 = false: as in 1.78. */
(function () {
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const { esc, ACT } = A, D = S.data, toast = m => window.toast(m);
  const N = S.isAndroid ? window.Android : (window.__native || null);
  const has = f => !!N && typeof N[f] === 'function';
  const ON = () => window.__calm !== false && window.__speech2 !== false;
  const S179 = () => window.__speak179 !== false && D.settings.spPause !== true;          // (Settings → More features → Stop listening by itself: as in 1.78)
  if (window.__speak179 !== false && S.hasData && S.hasData() && S.meta.seenVer != null && S.meta.seenVer < 117 && S.meta.sp9 == null) { S.meta.sp9 = 1; S.saveMeta(); }          // said once to whoever knows it the other way
  // 1.79: the screen stays on while someone speaks to GymDay; after 2 minutes without a word the phone may put it out as usual
  let lit = 0, litT = 0; const stayOn = on => { try { if (has('keepAwake')) N.keepAwake(!!on); } catch (e) { /* no such switch */ } };
  function light(on) { clearTimeout(litT); if (!S179()) return; if (on) { if (!lit) { lit = 1; stayOn(true); } litT = setTimeout(() => light(false), window.__dimMs || 120000); return; } if (!lit) return; lit = 0; stayOn(!!(D.settings.keepOn === true && D.active && A.top && A.top().name === 'session')); }
  // 1.59: GymDay's own listener (window.__ears stands in for it in tests)
  const EN = () => window.__ears || (has('earsInfo') ? N : null);
  let einfo = null, einfoT = 0;
  function eInfo(fresh) {
    const E = EN(); if (!E) return null;
    if (fresh || !einfo || Date.now() - einfoT > 1500) { try { einfo = JSON.parse(E.earsInfo() || '{}'); } catch (e) { einfo = {}; } einfoT = Date.now(); }
    return einfo;
  }
  const earsCan = () => { const i = eInfo(); return !!(i && i.can); };
  const earsReady = () => { const i = eInfo(); return !!(i && i.can && i.have); };
  const useEars = () => lang() === 'en-IN' && !D.settings.vxPhone && earsReady();
  const phoneCan = () => !!(window.__speech || (has('speechStart') && (!has('speechOk') || N.speechOk())));
  const can = () => ON() && (phoneCan() || earsReady());
  const LANGS = [['en-IN', 'English'], ['hi-IN', 'हिन्दी'], ['ta-IN', 'தமிழ்']], LNAME = { 'en-IN': 'English', 'hi-IN': 'Hindi', 'ta-IN': 'Tamil' };
  // 1.63: in a food box, in English, when some of what was heard isn't clear, the words heard
  // (never the sound) and GymDay's own attempt can go to GymDay's server, which asks Claude what food was most likely said. Its own
  // permission (vxAi, through Store.setPerm; 0 = not now), asked once in the panel and changed in Settings → More features.
  // window.__heardAi stands in for the server in tests.
  const V163 = () => window.__v163 !== false;
  const aiCan = () => V163() && !!P && P.ctx === 'food' && P.mode !== 'set' && /^en/i.test(lang()) && navigator.onLine !== false
    && !!(window.__heardAi || (window.Cloud && window.Cloud.configured && window.Cloud.heard && window.Cloud.signedIn && window.Cloud.signedIn()));
  const FILL = new Set('a an the of and with plus also some little bit handful handfuls cup cups bowl bowls plate plates glass glasses katori katoris piece pieces slice slices spoon spoons tablespoon tablespoons teaspoon teaspoons tbsp tsp g gm gms gram grams kg kilo ml litre liter half full small medium large big extra i had ate have my for breakfast lunch dinner snack today just'.split(' '));
  const NUMW = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)$/;
  // is some of it unclear: a word with choices under it, one put right by sound, or a word that is no food, amount or small word
  function unclear(ws) {
    const K = known('food'), F = !!(P && P.on && P.on.fixing);
    return ws.some(x => {
      if ((x.opts && x.t0 == null) || x.fixed === 'sound') return true;
      return fold(x.t).split(' ').filter(Boolean).some(w => !(/\d/.test(w) || NUMW.test(w) || FILL.has(w) || (F && FIXING.has(w)) || (K && (K.has(w) || (w.endsWith('s') && K.has(w.slice(0, -1)))))));
    });
  }
  const lang = () => (LANGS.some(l => l[0] === D.settings.voiceLang) ? D.settings.voiceLang : 'en-IN');
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
  // 1.58: the voice button is five bars; they move while GymDay listens
  const ICON = cls => `<svg class="${cls || 'vx-ico'}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 9.5v5"/><path d="M8 6v12"/><path d="M12 3v18"/><path d="M16 6.5v11"/><path d="M20 9.5v5"/></g></svg>`;

  // ---------------- the words GymDay knows ----------------
  const COMMON = new Set(('a an the and with of in on for to at from by or no not without plus less more extra some little bit one two three four five six seven eight nine ten half quarter full double single small medium large big ' +
    'cup cups glass glasses bowl bowls plate plates piece pieces slice slices spoon spoons tablespoon teaspoon tbsp tsp katori grams gram kilo kg ml litre liter serving servings packet packets scoop scoops handful ' +
    'i had ate have eaten drank it was were my me is are this that then also about around home made homemade restaurant canteen fried boiled grilled roasted baked steamed raw cooked plain sweet spicy hot cold fresh ' +
    'breakfast lunch dinner snack morning evening night today yesterday sugar salt oil ghee butter milk water rice dal roti curd tea coffee egg eggs chicken fish paneer how what why when which should can do does much many reps sets weight workout exercise day week ' +
    // 1.63: everyday words people say around their food, so a misheard food is never put "right" into "tank you" or "veal free"
    'you your yours we our us they them their he she him her his its be been being am will would could shall just like know think thank thanks please yes yeah okay ok sorry hello hi bye goodbye well so very really ' +
    'only now here there where who whose go going gone went gonna wanna gotta get got give gave take took make say said see saw look looking hear heard feel felt want need let lets come came put keep thing things ' +
    'something nothing anything everything people time times good great nice fine bad better best all any each every both few other another same own new old first last long short right left done ' +
    'dont doesnt didnt isnt arent wasnt werent wont cant couldnt wouldnt shouldnt im ive youre youve theyre thats theres whats hes shes after before again still even ever never always sometimes maybe because if than ' +
    'though while until since into onto over under up down out off through back away together alone friend friends family mother father mom dad brother sister wife husband son daughter office school work').split(' '));
  // 1.71.2: what people say when they put a meal right ("add a glass of buttermilk", "make it two", "instead of the rice"): in the Fix box these are
  // words, never a food heard wrong ("add" came out as aadu, a goat dish)
  const FIXING = new Set(('add added adding remove removed delete deleted change changed replace replaced instead make makes making correct corrected actually really also too mistake missed missing forgot forget ' +
    'count counted twice thrice triple bigger smaller larger heavier lighter lesser skip skipped leave drop minus total amount portion portions size sizes swap swapped switch rather reduce reduced increase increased ' +
    'lower higher tiny huge quite almost nearly exactly roughly mine share shared split finished leftover whole entire pieces instead include included took taken different similar type kind').split(' '));
  const STAPLES = ('roti chapati phulka paratha naan puri dosa idli vada uttapam upma poha pongal sambar rasam dal tadka rajma chole chana paneer bhurji palak aloo gobi bhindi baingan sabzi poriyal kootu curry korma biryani pulao khichdi curd raita lassi buttermilk chaas ghee ' +
    'chutney pickle papad katori thali kheer halwa payasam ladoo jalebi samosa pakora bhel pav bhaji vada pav dhokla thepla ragi jowar bajra millet oats sprouts moong masoor toor urad besan sooji atta maida whey protein shake banana apple mango papaya guava').split(' ');
  const HOMO = { to: 'two', too: 'two', tu: 'two', for: 'four', fore: 'four', won: 'one', van: 'one', ate: 'eight', tree: 'three', free: 'three', sex: 'six', hall: 'half' };
  let kn = { food: null, gym: null };
  function known(ctx) {          // word -> how common (0 = only a common word)
    if (ctx !== 'food' && ctx !== 'gym') return null;
    const F = window.Food;
    if (ctx === 'food') {
      const V = F && F.vocab ? F.vocab() : [];
      if (kn.food && kn.food.n === V.length) return kn.food.m;
      const m = new Map(); for (const [w, n, ok] of V) if (ok) m.set(w, n); for (const w of STAPLES) if (!m.has(w)) m.set(w, 3);
      for (const e of (D.food || []).slice(-400)) for (const w of fold(e.name).split(' ')) if (w.length >= 3 && !/\d/.test(w)) m.set(w, (m.get(w) || 0) + 5);
      kn.food = { n: V.length, m }; return m;
    }
    const exs = (S.allExercises ? S.allExercises() : []).length;
    if (kn.gym && kn.gym.n === exs) return kn.gym.m;
    const m = new Map(); for (const x of (S.allExercises ? S.allExercises() : [])) for (const w of fold(x.name).split(' ')) if (w.length >= 3) m.set(w, (m.get(w) || 0) + 1);
    kn.gym = { n: exs, m }; return m;
  }
  const isKnown = (w, K) => !w || w.length < 3 || /\d/.test(w) || COMMON.has(w) || (K && K.has(w)) || (w.endsWith('s') && ((K && K.has(w.slice(0, -1))) || COMMON.has(w.slice(0, -1))));
  function dist(a, b, max) {
    const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1;
    let p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) { const c = [i]; let low = i; for (let j = 1; j <= m; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (c[j] < low) low = c[j]; } if (low > max) return max + 1; p = c; }
    return p[m];
  }
  // how a word sounds, roughly: "doll" and "dal", "lassy" and "lassi", "skwat" and "squat" come out the same
  const sound = w => { const x = w.replace(/ph/g, 'f').replace(/qu/g, 'kw').replace(/ck/g, 'k').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/x/g, 'ks').replace(/v/g, 'w').replace(/([sktdbgpj])h/g, '$1'); return (x[0] + x.slice(1).replace(/[aeiouhy]/g, '')).replace(/(.)\1+/g, '$1'); };
  function nearest(w, K) {       // the closest known word to one that isn't known ("doll" -> "dal"), or ''
    if (!K || w.length < 3) return '';
    // a speech slip sounds like the word it should be: the most common known word that sounds the same comes first
    if (!K.sk) { K.sk = new Map(); for (const [k, n] of K) { if (k.length < 3) continue; const y = sound(k), l = K.sk.get(y); if (l) l.push([k, n]); else K.sk.set(y, [[k, n]]); } }
    const lim = w.length >= 6 ? 3 : 2, same = (K.sk.get(sound(w)) || []).filter(x => x[0] !== w && dist(w, x[0], lim) <= lim).sort((a, b) => b[1] - a[1])[0];          // (and not far in letters: "zzzqqq" is not "sauce")
    if (same) return same[0];
    const max = w.length >= 7 ? 2 : 1; let best = '', bd = max + 1, bn = -1;
    for (const [k, n] of K) { if (k[0] !== w[0] || Math.abs(k.length - w.length) > max) continue; const d = dist(w, k, max); if (d < bd || (d === bd && n > bn)) { bd = d; best = k; bn = n; } }
    return bd <= max ? best : '';
  }
  // the guess with the most known words (an earlier guess wins a tie: the phone put it first)
  function best(list, ctx) {
    const K = known(ctx); if (!K || list.length < 2) return 0;
    let bi = 0, bs = -1;
    list.forEach((t, i) => { const ws = fold(t).split(' ').filter(Boolean); if (!ws.length) return; const s = ws.filter(w => isKnown(w, K)).length / ws.length - i * 0.04; if (s > bs + 1e-9) { bs = s; bi = i; } });
    return bi;
  }
  // the words of the guess taken, each with other choices where GymDay is not sure of it
  function words(list, ctx) {
    const bi = best(list, ctx), text = String(list[bi] || '').replace(/\s+/g, ' ').trim(), K = known(ctx), toks = text ? text.split(' ') : [];
    const others = list.filter((_, i) => i !== bi).map(t => String(t).replace(/\s+/g, ' ').trim().split(' ')).filter(t => t.length === toks.length);
    return toks.map((t, i) => {
      const w = fold(t), o = { t }; if (!K || !w) return o;
      // a number heard as another word, where a count belongs ("to rotis", "for idlis", "won dosa")
      if (HOMO[w] && (i === 0 || /[,;]$/.test(toks[i - 1]) || /^(and|with|plus)$/.test(fold(toks[i - 1]))) && toks[i + 1] && (K.has(fold(toks[i + 1])) || K.has(fold(toks[i + 1]).replace(/s$/, '')))) { o.opts = [HOMO[w]]; return o; }
      if (isKnown(w, K)) return o;
      const opts = [];
      for (const ot of others) { const x = ot[i], fx = fold(x); if (fx && fx !== w && isKnown(fx, K) && fx.length >= 3 && !opts.some(y => fold(y) === fx)) opts.push(x); }
      const near = nearest(w, K); if (near && !opts.some(y => fold(y) === near)) opts.push(near);
      if (opts.length) o.opts = opts.slice(0, 3);
      return o;
    });
  }
  function bias(ctx) {
    const out = [], add = w => { w = String(w || '').trim(); if (w && w.length <= 40 && !out.includes(w)) out.push(w); };
    if (ctx === 'food' || ctx === 'ask') { for (const e of (D.food || []).slice(-150).reverse()) { if (out.length >= 60) break; if (e.src !== 'left') add(String(e.name).split(',')[0]); } STAPLES.forEach(add); }
    if (ctx === 'gym' || ctx === 'ask') for (const d of D.days || []) for (const it of d.items || []) { const x = S.getEx(it.ex); if (x) add(x.name); }
    return out.slice(0, 120);
  }
  // which words to lean towards and to check against, from where the box is
  function ctxOf(el) {
    if (!el || !el.closest) return 'general';
    if (el.dataset && el.dataset.voice) return el.dataset.voice;
    if (el.closest('.ask-box, #askSheet, .ask-in')) return 'ask';
    if (el.closest('.kc-add, .kc-tbox, .ml-type, .mr-fix, .kc-line, #kcRows, .kci, .mr-add') || /^(kcTypeIn|mlTypeIn|rdSay|kcQ)$/.test(el.id || '')) return 'food';
    if (el.closest('.pk-search, .lib-search') || /^(pkQ|libQ|exQ)$/.test(el.id || '')) return 'gym';
    const top = A.top ? A.top().name : '';
    return top === 'calories' ? 'food' : 'general';
  }

  // 1.71.2: a box whose words go straight on. What is said
  // into the Fix box puts the meal right, and what is said into Add food is read, after one tap and with one wait: the words are not
  // checked by the AI first (that was a wait of its own, and then a second tap), because the AI that does the job reads them anyway.
  // Such a box says so in window.VoiceOn[its id]: { label: the button's word, busy: what the wait says, can(), go(words, as heard), and, when its
  // own screen can show the wait from the first moment: hold(words so far) and none() }. Stop still shows the words first.
  const onTo = el => { const o = el && el.id && window.VoiceOn ? window.VoiceOn[el.id] : null; try { return o && o.can() ? o : null; } catch (e) { return null; } };

  // ---------------- the panel ----------------
  let P = null;          // { el, ctx, mode, state: 'listen' | 'work' | 'heard' | 'error', partial, list, words, sel, edit, err, rms: [], t0, guard }
  const root = () => { let r = document.getElementById('vxPanel'); if (!r) { r = document.createElement('div'); r.id = 'vxPanel'; r.className = 'vx-panel hidden'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-label', 'Speak instead of typing'); document.body.appendChild(r); } return r; };
  const ERR = { 9: 'GymDay needs the microphone to hear you. Allow it in the phone’s Settings → Apps → GymDay → Permissions.', 2: 'The speech service needs a connection, or its offline language pack.', 1: 'The speech service needs a connection, or its offline language pack.', 12: 'This phone’s speech service doesn’t have that language. Try English.', 13: 'This phone’s speech service doesn’t have that language yet. Try English.',
    20: 'GymDay’s voice model didn’t start. Try again, or use the phone’s speech service this time.', 21: 'GymDay’s voice model isn’t on this phone any more.',
    22: 'The more accurate voice model couldn’t start on this phone, so GymDay switched to the standard one. If it has to download (142 MB), voice works again when that’s done.' };          // 1.63
  const sendWord = () => (P.on ? P.on.label : P.mode === 'set' ? 'Log it' : 'Send');
  function html() {
    const langs = `<div class="vx-langs" role="group" aria-label="Language">${LANGS.map(([k, nm]) => `<button class="chip sm ${lang() === k ? 'on' : ''}" data-act="vxLang" data-v="${k}" aria-pressed="${lang() === k}">${nm}</button>`).join('')}</div>`;
    if (P.state === 'listen') return `<div class="vx-h vx-hl"><div class="vx-k vx-kl">${ICON('vx-ico vx-on')}Listening${P.cont ? `<span class="vx-k2">until you tap Stop or ${sendWord()}</span>` : ''}</div>${langs}</div>
      <div class="vx-wave" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="height:${barH(i)}px"></i>`).join('')}</div>
      <div class="vx-live" id="vxLive" aria-live="polite">${liveHtml()}</div>
      ${P.cont && S179() && S.meta.sp9 === 1 ? '<div class="vx-nw" id="vxNew"><span>New: a pause no longer ends it.</span><button type="button" class="n-link" data-act="vxPause">Change</button></div>' : ''}${P.cont ? `<div class="row vx-btns"><button class="btn vx-x" data-act="vxCancel" aria-label="Cancel">✕</button><button class="btn grow" data-act="vxStop">Stop</button><button class="btn primary grow" data-act="vxSend">${sendWord()}</button></div>`
        : `<div class="row vx-btns"><button class="btn" data-act="vxCancel">Cancel</button><button class="btn primary grow" data-act="vxDone">${P.on ? P.on.label : 'Done'}</button></div>`}`;
    if (P.state === 'offer' || P.state === 'dl' || P.state === 'up') return offerHtml();
    if (P.state === 'fix') return `<div class="vx-h"><div class="vx-k">Checking the words with AI…</div></div><div class="vx-live" id="vxFix"><span class="kc-spin"></span> ${esc(P.words.map(x => x.t).join(' '))}</div><div class="row vx-btns"><button class="btn grow" data-act="vxAiSkip">Use as heard</button></div>`;
    if (P.state === 'work') return `<div class="vx-h"><div class="vx-k">${P.on && P.after === 'send' ? P.on.busy : P.eng === 'ears' ? 'Getting the last words…' : 'Matching your words…'}</div></div><div class="vx-live"><span class="kc-spin"></span> ${esc(P.partial || '')}</div><div class="row vx-btns"><button class="btn grow" data-act="vxCancel">Cancel</button></div>`;
    if (P.state === 'error') return `<div class="vx-h"><div class="vx-k vx-kerr">Didn’t catch that</div>${langs}</div><div class="vx-live" id="vxErr">${esc(P.err || 'Try again, a little closer to the phone.')}</div>
      <div class="row vx-btns"><button class="btn" data-act="vxCancel">Cancel</button>${P.eng === 'ears' && P.code === 20 && phoneCan() ? '<button class="btn grow" data-act="vxPhone">Phone’s speech</button>' : ''}<button class="btn primary grow" data-act="vxAgain">Try again</button></div>`;
    const unsure = P.words.some(w => w.opts && w.t0 == null), w = P.sel != null ? P.words[P.sel] : null;          // a word that was changed is no longer in doubt
    const TE = window.ToEnglish, tr = !!(TE && P.orig && TE.can(lang(), P.ctx)), en = tr && P.view === 'en', always = !!D.settings.vxEn;          // 1.52: Translate to English
    const trRow = tr ? `<div class="vx-tr" role="group" aria-label="Show what you said in"><button class="chip sm ${en ? '' : 'on'}" data-act="vxView" data-v="orig" aria-pressed="${!en}">${esc(LANGS.find(x => x[0] === lang())[1])}</button><button class="chip sm ${en ? 'on' : ''}" data-act="vxView" data-v="en" aria-pressed="${en}">English</button><button class="vx-al${always ? ' on' : ''}" data-act="vxAlways" aria-pressed="${always}"><span class="vx-box" aria-hidden="true">${always ? '✓' : ''}</span>Always English</button></div>` : '';
    return `<div class="vx-h"><div><div class="vx-t">Check what you said</div><div class="vx-k">Heard in ${LNAME[lang()] || 'English'}${en ? ' · shown in English' : ''}</div></div><button class="ib" data-act="vxCancel" aria-label="Close">✕</button></div>
      <div class="vx-text" id="vxText">${P.words.map((x, i) => `<button class="vx-w${x.opts && x.t0 == null ? ' vx-u' : ''}${x.fixed && x.t0 != null && fold(x.t) !== fold(x.t0) ? ' vx-f' : ''}${P.sel === i ? ' on' : ''}" data-act="vxWord" data-i="${i}"${x.opts && x.t0 == null ? ` aria-label="${esc(x.t)}: not sure, tap for other choices"` : x.fixed && x.t0 != null ? ` aria-label="${esc(x.t)}: put right from ${esc(x.t0)}, tap to change"` : ''}>${esc(x.t)}</button>`).join(' ') || '<span class="muted">Nothing</span>'}</div>
      ${trRow}
      ${w ? `<div class="vx-opts" id="vxOpts">${P.edit ? `<input class="input grow" id="vxEditIn" data-novoice="1" value="${esc(w.t)}" aria-label="Change this word" autocapitalize="off" enterkeyhint="done"><button class="btn" data-act="vxEditOk">OK</button>`
        : choices(w).map(o => `<button class="chip ${fold(o) === fold(w.t) ? 'on' : ''}" data-act="vxPick" data-v="${esc(o)}">${esc(o)}</button>`).join('') + `<button class="chip" data-act="vxEdit">Edit word</button><button class="chip" data-act="vxDrop" aria-label="Remove this word">Remove</button>`}</div>`
        : `<p class="xs muted vx-hint">${unsure ? 'Tap an underlined word to change it.' : P.words.some(x => x.fixed && x.t0 != null) ? 'Words GymDay put right are marked: tap one to see what it heard.' : 'Tap any word to change it.'}</p>`}
      ${P.aiDone ? '<p class="xs muted vx-ai-st" id="vxAiSt">Checked with AI.</p>' : P.aiFail ? '<p class="xs muted vx-ai-st" id="vxAiSt">Couldn’t check with AI just now: these are GymDay’s own words.</p>' : ''}
      ${P.aiAsk && D.settings.vxAi == null && aiCan() ? `<div class="vx-ai" id="vxAiAsk"><div class="small"><b>Check these words with AI?</b></div><p class="xs muted mt4">Some words weren’t clear. GymDay can send the words it heard (never your voice) to GymDay’s server, which asks <b>Claude, an AI made by Anthropic</b>, what food you most likely said. Nothing else about you goes, and nothing is kept. You can change this in Settings → Food.</p><div class="row mt8" style="gap:8px"><button class="btn sm" data-act="vxAiNo">Not now</button><button class="btn sm primary grow" data-act="vxAiYes"${A.tok}>Check with AI</button></div></div>` : ''}
      <div class="row vx-btns"><button class="btn" data-act="vxAgain">Say it again</button><button class="btn primary grow" data-act="vxUse">${P.on ? P.on.label : P.mode === 'set' ? 'Log it' : 'Use this'}</button></div>`;
  }
  // 1.58: a word's choices: what GymDay put it right to (fx), what was heard (t0), what is shown, the other guesses; each once
  const choices = w => { const out = []; for (const o of [w.fx, w.t0, w.t].concat(w.opts || [])) if (o && !out.some(x => fold(x) === fold(o))) out.push(o); return out; };
  const barH = i => { const v = P && P.rms[P.rms.length - 28 + i]; return Math.round(4 + (v == null ? 0 : Math.max(0, Math.min(1, (v + 2) / 12))) * 30); };
  function paint() { if (!P) return; if (P.mode === 'answer') { if (P.onState) P.onState(P.state); return; } const r = root(); if (P.held) { r.classList.add('hidden'); r.innerHTML = ''; return; } r.innerHTML = html(); r.classList.remove('hidden'); r.dataset.state = P.state; if (P.edit) { const i = document.getElementById('vxEditIn'); if (i) { i.focus(); i.select(); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.vxEditOk(); } }); } } }
  ACT.vxPause = () => { D.settings.spPause = true; S.save(true); S.meta.sp9 = 0; S.saveMeta(); const x = document.getElementById('vxNew'); if (x) x.remove(); toast('From the next time it stops by itself after a pause. Settings → More features'); };
  function close() { if (S.meta.sp9 === 1 && document.getElementById('vxNew')) { S.meta.sp9 = 0; S.saveMeta(); } light(false); const a = P && P.mode === 'answer' ? P : null, h = P && P.held && !P.passed ? P.on : null; clearTimeout(P && P.guard); clearTimeout(P && P.qT); P = null; const r = document.getElementById('vxPanel'); if (r) { r.classList.add('hidden'); r.innerHTML = ''; } if (a && !a.given && a.onState) a.onState('none'); if (h) h.none(); }          // (1.71.2: the box whose own screen shows the wait is told that no words will come)
  // 1.78 (idea 47): while it keeps listening, a minute without a word ends it: the microphone and the on-device model work hard all that
  // time. What was heard is there to check, as after Stop; with nothing heard the panel closes. Only words count, not noise.
  const QUIET = () => window.__quietMs || 60000;
  function quiet(first) {
    if (S179()) { if (P && P.state === 'listen') light(true); return; }          // 1.79: only Send or Stop ends it
    if (!P || !P.cont || P.state !== 'listen' || (first && P.qT)) return; clearTimeout(P.qT); const me = P;
    P.qT = setTimeout(() => { if (P !== me || P.state !== 'listen') return; const any = P.segs.length || (P.partial && P.partial.trim()); if (any) ACT.vxStop(); else { engineStop(false); close(); } toast('Stopped listening after a minute of silence'); }, QUIET());
  }
  let eng = '';          // 1.59: who is listening: 'ears' (GymDay's own listener) or 'phone' (the phone's speech service)
  function engineStart() {
    const l = lang(), w = JSON.stringify(bias(P.ctx));
    P.asking = false; clearTimeout(P.guard); P.guard = setTimeout(() => { if (P && P.state === 'listen' && !P.ready) fail(-1); }, 6000);
    P.eng = eng = P.forcePhone || !useEars() ? 'phone' : 'ears';
    if (eng === 'ears') { const c = earsCtx(P.ctx), E = EN(); E.earsListen(c.text, c.max, !!P.cont); return; }
    if (window.__speech) window.__speech.start(l, w, !!P.cont); else if (P.cont) N.speechListen(l, w, true); else N.speechStart(l, w);
  }
  // 1.58: the phone keeps listening through pauses until Stop or Send (an older phone app: one stretch, as before); 1.59: so does
  // GymDay's own listener, always
  const contOk = () => useEars() || !!(window.__speech ? window.__speech.cont : has('speechListen'));
  const engineStop = keep => { try { if (eng === 'ears' && window.__ears) window.__ears.earsStop(!!keep); else if (window.__speech) window.__speech.stop(!!keep); else if (has('speechStop')) N.speechStop(!!keep); } catch (e) { /* nothing to stop */ } };
  // 1.59: what GymDay's own listener leans towards, as a passage it reads the unusual words from (most wanted first): your own
  // foods and the everyday foods in a food box, your exercises and every exercise name in a workout box, some of both in Ask
  const clean = x => String(x || '').replace(/\s*\([^)]*\)?/g, ' ').replace(/,.*$/, '').replace(/[|;]/g, ' ').replace(/\s+/g, ' ').trim();
  function foodCtx() {
    const out = [], seen = new Set(), add = x => { x = clean(x).toLowerCase(); if (x && x.length <= 40 && !seen.has(x)) { seen.add(x); out.push(x); } };
    for (const e of (D.food || []).slice(-300).reverse()) { if (out.length >= 80) break; if (e.src !== 'left') add(e.name); }
    const L = window.Staples && window.Staples.LIST; if (L) for (const r of L) add(r[1]); else STAPLES.forEach(add);
    return out.join(', ');
  }
  function gymCtx() {
    const out = [], seen = new Set(), add = x => { x = clean(x); if (x && !seen.has(x.toLowerCase())) { seen.add(x.toLowerCase()); out.push(x); } };
    for (const d of D.days || []) for (const it of d.items || []) { const x = S.getEx(it.ex); if (x) add(x.name); }
    for (const x of (S.allExercises ? S.allExercises() : [])) add(x.name);
    return out.join(', ');
  }
  function earsCtx(ctx) {
    if (D.settings.vxNoLean) return { text: '', max: 0 };
    if (ctx === 'food') return { text: foodCtx(), max: 200 };
    if (ctx === 'gym') return { text: gymCtx(), max: 200 };
    if (ctx === 'ask') return { text: foodCtx() + ', ' + gymCtx(), max: 120 };
    return { text: '', max: 0 };
  }
  function listen(el, o) {
    o = o || {};
    // 1.65: mode 'answer' (Do it for me's yes or no): one stretch, no panel and no offers; the words go to o.onText (null when
    // nothing was heard), the state to o.onState
    const ans = o.mode === 'answer';
    // 1.59: the first time voice is used in English, GymDay offers its own listener (until it is downloaded, or "Not now")
    const offer = !ans && ON() && lang() === 'en-IN' && !D.settings.vxPhone && earsCan() && !earsReady() && !offered && !(D.settings.vxLater && Date.now() - D.settings.vxLater < 3 * 864e5);
    if (!offer && !can()) { toast(earsCan() ? 'Voice needs the phone’s speech service, or GymDay’s voice model (Settings → More features)' : "Voice needs the phone's speech service"); return; }
    if (P) engineStop(false);
    P = { el: el || null, ctx: o.ctx || (o.mode === 'set' ? 'gym' : ctxOf(el)), mode: o.mode || 'text', state: 'listen', partial: '', list: [], words: [], sel: null, edit: false, err: '', rms: [], ready: false, segs: [], after: '' };
    P.cont = (S179() || (P.mode !== 'set' && !ans)) && contOk(); P.on = P.mode === 'text' ? onTo(el) : null;
    if (ans) { P.onText = o.onText || null; P.onState = o.onState || null; P.onLive = o.onLive || null; if (!can()) { const cb = P.onText; close(); if (cb) cb(null); return; } paint(); engineStart(); return; }
    if (offer || (lang() === 'en-IN' && !D.settings.vxPhone && (eInfo() || {}).dl && !earsReady())) { offered = true; P.state = (eInfo(true) || {}).dl ? 'dl' : 'offer'; paint(); return; }          // (1.63: a download while a model is ready doesn't stop listening)
    if (upOffer()) { offeredUp = true; P.state = 'up'; paint(); return; }          // 1.63: the more accurate model, offered once to someone with the standard one
    paint(); engineStart();
  }
  function fail(code) { if (!P) return; clearTimeout(P.guard); if (P.mode === 'answer') { const a = P; engineStop(false); close(); if (a.onText) a.onText(null, code); return; } if (P.held) { engineStop(false); close(); return; } P.state = 'error'; P.code = code; P.err = ERR[code] || (code === 7 || code === 6 ? '' : code === -1 ? (P.eng === 'ears' ? 'GymDay couldn’t use the microphone. Another app may be using it: try again.' : "The phone's speech service didn't start. Try again.") : ''); paint(); }

  // ---------------- 1.59: GymDay's own listener: offering it and the download ----------------
  let offered = false;          // offered once each time GymDay is opened (and not for 3 days after "Not now")
  // 1.63: someone who already has the standard model is offered
  // the more accurate one once, the next time they use voice in English (Not now: not again; Settings keeps the choice). It
  // downloads in the background while the standard one keeps listening.
  let offeredUp = false;
  const upOffer = () => {
    if (!V163() || offeredUp || D.settings.vxBigNo || lang() !== 'en-IN' || D.settings.vxPhone) return false;
    const i = eInfo(true) || {}, E = EN();
    return !!E && typeof E.earsUse === 'function' && i.totalM != null && !!i.can && !!i.have && !i.big && !i.haveM && !i.dl && !i.bigBroken;
  };
  const MB = b => Math.round((+b || 0) / 1e6);          // as Android counts: 142,300,974 bytes = 142 MB
  function offerHtml() {
    const i = eInfo() || {}, tot = MB(i.total || 142300974), got = MB(i.got), pc = i.total ? Math.min(100, Math.round(100 * (i.got || 0) / i.total)) : 0;
    if (P.state === 'up') {
      const totM = MB(i.totalM || 269306511);
      return `<div class="vx-h"><div><div class="vx-t">A more accurate voice model</div><div class="vx-k">GymDay’s voice model · More accurate · ${totM} MB, once</div></div><button class="ib" data-act="vxUpNo" aria-label="Close">✕</button></div>
      <ul class="vx-why"><li>Gets about 4 more food names in 100 right</li><li>Downloads in the background: voice keeps working with the one you have</li><li>Then it replaces that one, so it doesn’t take extra space for long</li></ul>
      ${i.metered ? `<p class="xs vx-warn">You’re on mobile data: Wi-Fi is better for ${totM} MB.</p>` : ''}
      <p class="xs muted vx-hint">It’s slower on older phones. You can switch back in Settings → More features → GymDay’s voice model.</p>
      <div class="row vx-btns"><button class="btn" data-act="vxUpNo">Not now</button><button class="btn primary grow" data-act="vxUpGo"${A.tok}>Download (${totM} MB)</button></div>`;
    }
    if (P.state === 'dl') return `<div class="vx-h"><div><div class="vx-t">Getting GymDay’s voice model</div><div class="vx-k">${got} of ${tot} MB · ${pc}%</div></div><button class="ib" data-act="vxCancel" aria-label="Close">✕</button></div>
      <div class="vx-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}" aria-label="Download"><i style="width:${pc}%"></i></div>
      <p class="xs muted vx-hint">${P.dlErr ? esc(P.dlErr) : 'You can keep using GymDay: it carries on in the background and starts listening here when it’s ready.'}</p>
      <div class="row vx-btns"><button class="btn" data-act="vxDlStop">${P.dlErr ? 'Close' : 'Stop download'}</button>${phoneCan() ? '<button class="btn grow" data-act="vxPhone">Phone’s speech now</button>' : ''}${P.dlErr ? '<button class="btn primary grow" data-act="vxGet">Try again</button>' : ''}</div>`;
    return `<div class="vx-h"><div><div class="vx-t">Better voice for GymDay</div><div class="vx-k">GymDay’s own voice model · ${tot} MB, once</div></div><button class="ib" data-act="vxCancel" aria-label="Close">✕</button></div>
      <ul class="vx-why"><li>Keeps listening until you tap Stop or Send, with no beeps and no restarting</li><li>Leans towards Indian foods and your exercises</li><li>Works without internet, and what you say stays on your phone</li></ul>
      ${i.metered ? `<p class="xs vx-warn">You’re on mobile data: Wi-Fi is better for ${tot} MB.</p>` : ''}
      <p class="xs muted vx-hint">It’s Moonshine’s English model, downloaded once from Moonshine’s server. Hindi and Tamil keep the phone’s speech service. You can remove it in Settings.</p>
      <div class="row vx-btns"><button class="btn" data-act="vxLater">${phoneCan() ? 'Not now' : 'Close'}</button><button class="btn primary grow" data-act="vxGet">Download (${tot} MB)</button></div>`;
  }
  const getModel = () => { const E = EN(); if (E) { try { E.earsGet(); } catch (e) { /* no listener */ } } einfoT = 0; };
  ACT.vxGet = () => { if (!P) { getModel(); A.rerender && A.rerender(); return; } P.state = 'dl'; P.dlErr = ''; getModel(); paint(); };
  ACT.vxUpNo = () => { D.settings.vxBigNo = Date.now(); S.save(); if (!P) return; P.state = 'listen'; paint(); engineStart(); };
  ACT.vxUpGo = () => { const E = EN(); try { if (E && typeof E.earsUse === 'function') E.earsUse('medium'); } catch (e) { /* nothing */ } einfoT = 0; toast('Getting the more accurate voice model in the background'); if (!P) return; P.state = 'listen'; paint(); engineStart(); };
  ACT.vxLater = () => { D.settings.vxLater = Date.now(); S.save(); if (!P) return; if (!phoneCan()) { close(); return; } P.state = 'listen'; paint(); engineStart(); };
  ACT.vxPhone = () => { if (!P) return; engineStop(false); P.forcePhone = true; P.state = 'listen'; P.partial = ''; P.segs = []; P.after = ''; P.rms = []; P.ready = false; if (!phoneCan()) { close(); return; } P.cont = (S179() || P.mode !== 'set') && !!(window.__speech ? window.__speech.cont : has('speechListen')); paint(); engineStart(); };
  ACT.vxDlStop = () => { const E = EN(); if (!P || !P.dlErr) { try { if (E) E.earsCancel(); } catch (e) { /* nothing */ } } close(); };
  const chosenMB = () => { const i = eInfo(true) || {}; return MB(i.big ? (i.totalM || 269306511) : (i.totalS || i.total || 142300974)); };          // 1.63: the chosen model's size
  ACT.vxEarsGet = () => { getModel(); toast(`Downloading GymDay’s voice model (${chosenMB()} MB)…`); A.rerender && A.rerender(); };
  ACT.vxEarsStop = () => { const E = EN(); try { if (E) E.earsCancel(); } catch (e) { /* nothing */ } einfoT = 0; setTimeout(() => A.rerender && A.rerender(), 400); };
  ACT.vxEarsRemove = () => { if (!confirmed('vxRm')) { toast(`Tap Remove again to delete the voice model (${chosenMB()} MB)`); return; } const E = EN(); try { if (E) E.earsRemove(); } catch (e) { /* nothing */ } };
  let cf = { k: '', t: 0 };
  const confirmed = k => { const ok = cf.k === k && Date.now() - cf.t < 4000; cf = ok ? { k: '', t: 0 } : { k, t: Date.now() }; return ok; };
  window.onEars = (kind, arg) => {
    einfoT = 0;
    if (kind === 'dl') {
      if (P && P.state === 'dl') { const i = eInfo(true) || {}, pc = i.total ? Math.min(100, Math.round(100 * (i.got || 0) / i.total)) : 0, b = document.querySelector('#vxPanel .vx-bar i'), k = document.querySelector('#vxPanel .vx-k'); if (b) b.style.width = pc + '%'; if (k) k.textContent = `${MB(i.got)} of ${MB(i.total)} MB · ${pc}%`; }
      const row = document.getElementById('earsRow'); if (row) row.innerHTML = earsRowInner();
      return;
    }
    if (kind === 'done') {
      toast('GymDay’s voice model is ready');
      if (P && P.state === 'dl') { P.state = 'listen'; P.cont = S179() || P.mode !== 'set'; paint(); engineStart(); }
    } else if (kind === 'error') {
      const m = (arg && arg.msg) || 'The download stopped.';
      if (P && P.state === 'dl') { if (arg && arg.code === 'stopped') close(); else { P.dlErr = m; paint(); } } else if (!(arg && arg.code === 'stopped')) toast(m);
    } else if (kind === 'removed') toast('Voice model removed: voice uses the phone’s speech service');
    const row = document.getElementById('earsRow'); if (row) row.innerHTML = earsRowInner(); else if (A.inSettings && A.inSettings() && A.rerender) A.rerender();
  };
  // Settings → More features, under Voice logging: the model, and the phone's speech service instead
  function earsRowInner() {
    const i = eInfo(true) || {}, E = EN();
    // 1.63: two models to choose from, when the phone's side knows both
    const two = V163() && i.totalM != null && !!E && typeof E.earsUse === 'function';
    const big = two && !!i.big, totS = MB(i.totalS || (two ? 0 : i.total) || 142300974), totM = MB(i.totalM || 269306511), tot = two ? (big ? totM : totS) : MB(i.total || 142300974);
    const here = two ? (big ? !!i.haveM : !!i.haveS) : !!i.have;          // the chosen model is on the phone
    let st;
    if (i.dl) st = `Downloading${two ? (i.dlBig ? ' the more accurate model' : ' the standard model') : ''} · ${MB(i.got)} of ${MB(i.total)} MB`;
    else if (two && big && i.bigBroken) st = esc(i.err || ERR[22]);
    else if (two && !here && (big ? i.haveS : i.haveM)) st = `Using the ${big ? 'standard' : 'more accurate'} model until this one is downloaded (${tot} MB)`;
    else if (here) st = `Ready · ${tot} MB on this phone`;
    else st = i.err ? esc(i.err) : `Not downloaded · ${tot} MB, once`;
    const btn = i.dl ? '<button class="btn sm" data-act="vxEarsStop">Stop</button>' : here || (!two && i.have) ? '<button class="btn sm" data-act="vxEarsRemove">Remove</button>' : `<button class="btn sm primary" data-act="vxEarsGet">Download</button>`;
    const pick = two ? `<div class="chips vx-models" role="radiogroup" aria-label="Which voice model"><button class="chip${big ? '' : ' on'}" role="radio" aria-checked="${!big}" data-act="vxModel" data-m="small">Standard · ${totS} MB</button><button class="chip${big ? ' on' : ''}" role="radio" aria-checked="${big}" data-act="vxModel" data-m="medium">More accurate · ${totM} MB</button></div>
      <div class="xs dim" style="padding:0 0 8px">More accurate gets about 4 more food names in 100 right; it’s a bigger download and slower on older phones. GymDay keeps one on your phone: the other is removed once the chosen one is ready.</div>` : '';
    return `<div class="row" style="padding:6px 0;gap:10px"><div class="grow">GymDay’s voice model<div class="xs dim">Keeps listening until Stop or Send, with no beeps; works offline and what you say stays on your phone. English. ${st}</div></div>${btn}</div>${pick}
      ${i.have || i.dl ? `<div class="row" style="padding:4px 0 8px"><div class="grow">Use the phone’s speech service instead<div class="xs dim">${window.__speak179 === false ? 'The older way: it stops after pauses and plays a tone' : 'The older way: it plays a tone each time it starts again after a pause'}</div></div><input type="checkbox" data-bind="optVxPhone" ${D.settings.vxPhone ? 'checked' : ''} style="width:22px;height:22px"></div>` : ''}`;
  }
  // 1.63: Standard or More accurate. The chosen one is used at once if it is on the phone; otherwise it downloads (on mobile
  // data, a second tap first) and the one on the phone keeps listening until it is ready.
  ACT.vxModel = el => {
    const m = el && el.dataset ? el.dataset.m : '', E = EN();
    if (!E || typeof E.earsUse !== 'function' || (m !== 'small' && m !== 'medium')) return;
    const i = eInfo(true) || {}, want = m === 'medium';
    if (!!i.big === want && !(want && i.bigBroken)) return;
    const have = want ? i.haveM : i.haveS, size = MB(want ? (i.totalM || 269306511) : (i.totalS || 142300974));
    if (!have && i.metered && !confirmed('vxModel' + m)) { toast(`You’re on mobile data: tap again to download ${size} MB`); return; }
    try { E.earsUse(m); } catch (e) { return; }
    einfoT = 0;
    toast(have ? (want ? 'Using the more accurate voice model' : 'Using the standard voice model') : `Downloading the ${want ? 'more accurate' : 'standard'} voice model (${size} MB)…`);
    setTimeout(() => { const row = document.getElementById('earsRow'); if (row) row.innerHTML = earsRowInner(); }, 300);
  };
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (ON() && earsCan() ? `<div id="earsRow">${earsRowInner()}</div>` : ''));
  // 1.79: whoever wants it to end by itself, as before
  window.SettingsRows.push(() => (window.__speak179 !== false && ON() && window.Speech && window.Speech.can && window.Speech.can() ? `<div class="row" style="padding:6px 0" id="spPauseRow"><div class="grow">Stop listening by itself<div class="xs dim">After a minute without a word, and after 3 minutes at most. Off: GymDay listens until you tap Send or Stop</div></div><input type="checkbox" data-bind="optSpPause" ${D.settings.spPause === true ? 'checked' : ''} style="width:22px;height:22px" aria-label="Stop listening by itself"></div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'optSpPause') return; if (t.checked) D.settings.spPause = true; else delete D.settings.spPause; S.meta.sp9 = 0; S.saveMeta(); S.save(true); toast(t.checked ? 'It stops listening by itself' : 'It listens until you tap Send or Stop'); });
  // 1.63: the AI check of what was heard in a food box (its own permission)
  window.SettingsRows.push(() => (ON() && V163() && window.Cloud && window.Cloud.configured ? `<div class="row" style="padding:6px 0" id="vxAiRow"><div class="grow">Check what was heard with AI<div class="xs dim">In food boxes, when some words aren’t clear: GymDay sends only the words it heard (never your voice), and Claude, an AI made by Anthropic, works out the food you most likely said. Counts as one AI read.</div></div><input type="checkbox" data-bind="optVxAi"${A.tok} ${D.settings.vxAi ? 'checked' : ''} style="width:22px;height:22px" aria-label="Check what was heard with AI"></div>` : ''));
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'optVxAi') { if (t.checked && !(t.closest && t.closest('#vxAiRow') && t.dataset.tok === A.tok.replace(/^ data-tok="|"$/g, ''))) { t.checked = false; return; } S.setPerm('vxAi', t.checked ? Date.now() : 0); S.save(true); } });          //
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'optVxPhone') { D.settings.vxPhone = t.checked; S.save(); } });
  // 1.59: GymDay's own listener writes sentences with capitals ("Two idli and Sambar."): in a food or workout box the stop or comma
  // at the end goes and the words are small, as typed (not "I", nor short names in capitals like EZ or KFC); Ask and notes keep it
  const tidy = t => (P && P.eng === 'ears' && (P.ctx === 'food' || P.ctx === 'gym') ? String(t).replace(/[.!,;]+$/, '').replace(/\b([A-Z])([a-z'’]+)/g, (m, c, r) => c.toLowerCase() + r) : String(t));
  window.onSpeech = (kind, arg) => {
    if (!P) return;
    if (kind === 'asking') { P.asking = true; clearTimeout(P.guard); return; }          // 1.59.1: the phone is asking for the microphone
    if (kind === 'ready' || kind === 'speech') { P.ready = true; P.asking = false; clearTimeout(P.guard); if (!(S179() && P.cont)) P.guard = setTimeout(() => { if (P && P.state === 'listen') { if (P.cont) ACT.vxStop(); else engineStop(true); } }, P.cont ? 185000 : P.mode === 'answer' ? 9000 : 25000); quiet(true); return; }
    if (kind === 'segment') {          // 1.58: one stretch of speech while it keeps listening
      if (!P.cont) return;
      const list = ((arg && arg.list) || []).map(String).map(s => tidy(s.trim())).filter(Boolean);
      if (list.length) { P.segs.push({ list, conf: (arg && arg.conf) || [] }); quiet(); }
      P.partial = ''; if (P.state === 'listen') { const l = document.getElementById('vxLive'); if (l) { l.innerHTML = liveHtml(); l.scrollTop = 1e6; } if (P.onLive) P.onLive(soFar()); }
      return;
    }
    if (kind === 'end') { if (P.cont) { clearTimeout(P.guard); contDone(); } return; }
    if (kind === 'rms') { if (P.state !== 'listen') return; P.rms.push(+arg || 0); if (P.rms.length > 60) P.rms.splice(0, P.rms.length - 60); const bars = document.querySelectorAll('#vxPanel .vx-wave i'); bars.forEach((b, i) => { b.style.height = barH(i) + 'px'; }); return; }
    if (kind === 'partial') { const t = Array.isArray(arg) ? arg[0] : arg; if (t && P.state === 'listen') { const was = P.partial; P.partial = tidy(String(t)); if (P.partial !== was) quiet(); const l = document.getElementById('vxLive'); if (l) { l.innerHTML = liveHtml(); l.scrollTop = 1e6; } if (P.onLive) P.onLive(soFar()); } return; }
    if (kind === 'working') { if (P.state === 'listen') { P.state = 'work'; paint(); } return; }
    if (kind === 'cancel') { if (keepSaid()) return; const a = P.mode === 'answer' ? P : null; close(); if (a && a.onText) a.onText(null); return; }
    if (kind === 'error') { P.asking = false; fail(+arg); return; }
    if (kind === 'final') {
      clearTimeout(P.guard);
      const list = ((arg && arg.list) || (Array.isArray(arg) ? arg : [])).map(String).map(s => tidy(s.trim())).filter(Boolean);
      if (!list.length) { fail(7); return; }
      if (P.mode === 'answer') { const a = P; a.given = true; close(); if (a.onText) a.onText(list); return; }
      if (P.mode === 'set') { const V = window.Voice; close(); if (V && V.done) V.done('set', list); return; }
      P.list = list; P.words = (window.Heard ? putRight(list, (arg && arg.conf) || []) : words(list, P.ctx)).map(x => (x.fixed && x.t0 != null ? Object.assign(x, { fx: x.t }) : x)); P.sel = null; P.edit = false; P.state = 'heard';
      P.orig = P.words; P.view = 'orig'; P.en = null; P.enFrom = '';
      if (D.settings.vxEn && window.ToEnglish && window.ToEnglish.can(lang(), P.ctx)) toEn();          // 1.52: always in English
      if (P.on && P.after === 'send') { straight(); return; }          // 1.71.2
      paint();
    }
  };
  // 1.52: show what was heard in English, or as it was heard (an English version is kept while the words heard stay the same)
  const said = ws => ws.map(x => x.t).join(' ');
  function toEn() { const t = said(P.orig); if (!P.en || P.enFrom !== t) { P.en = window.ToEnglish.words(t, lang(), P.ctx); P.enFrom = t; } P.words = P.en; P.view = 'en'; }
  ACT.vxView = el => { if (!P || !P.orig) return; if (el.dataset.v === 'en') toEn(); else { P.words = P.orig; P.view = 'orig'; } P.sel = null; P.edit = false; paint(); };
  ACT.vxAlways = () => { D.settings.vxEn = !D.settings.vxEn; S.save(); if (P && P.orig && D.settings.vxEn && P.view !== 'en') toEn(); P.sel = null; P.edit = false; paint(); };
  ACT.vxLang = el => { D.settings.voiceLang = el.dataset.v; S.save(); if (P && (P.state === 'listen' || P.state === 'error')) { engineStop(false); clearTimeout(P.qT); P.qT = 0; P.state = 'listen'; P.partial = ''; P.segs = []; P.after = ''; P.ready = false; paint(); engineStart(); } };
  ACT.vxCancel = () => { engineStop(false); close(); };
  ACT.vxDone = () => { if (!P) return; engineStop(true); light(false); P.state = 'work'; if (P.on) { P.after = 'send'; hold(); } paint(); clearTimeout(P.guard); P.guard = setTimeout(() => { if (P && P.state === 'work') fail(7); }, 8000); };
  // 1.58: Stop shows the words to check; Send puts them in the box straight away (both once the last stretch is in)
  function contStop(after) {
    if (!P) return; if (!P.cont) { ACT.vxDone(); return; }
    if (P.state !== 'listen') return;
    P.after = after; engineStop(true); light(false); P.state = 'work'; if (after === 'send') hold(); paint();
    clearTimeout(P.guard); P.guard = setTimeout(() => { if (P && P.state === 'work') contDone(); }, 6000);
  }
  // 1.71.2: straight on: the box's own screen shows the wait at once (with the words so far), and the words follow when the last of them are in
  const soFar = () => contWords().map(x => x.t).join(' ').replace(/\s+/g, ' ').trim();
  function hold() { if (P && P.on && P.on.hold && !P.held) { try { P.held = !!P.on.hold(soFar()); } catch (e) { P.held = false; } } }
  // what was heard before GymDay put words right, only when that may help the AI: some of it was not clear, and nobody has looked at it
  function asHeard(text) { if (D.settings.vxAi === 0 || P.after !== 'send' || !unclear(P.words)) return ''; const r = (P.segs && P.segs.length ? P.segs.map(x => x.list[0]).join(', ') : (P.list || [])[0] || '').replace(/\s+/g, ' ').trim(); return r && fold(r).replace(/ /g, '') !== fold(text).replace(/ /g, '') ? r.slice(0, 160) : ''; }
  function straight() {
    const o = P.on, text = said(P.words).replace(/\s+/g, ' ').trim(), raw = asHeard(text); if (text) P.passed = true; close();
    if (text && o.go(text, raw) === false) toast('Heard: ' + text);          // (the page it was said into is gone)
  }
  ACT.vxStop = () => contStop('check');
  ACT.vxSend = () => contStop('send');
  function contWords() {
    const H = window.Heard, segs = P.segs.slice();
    if (P.partial && P.partial.trim()) segs.push({ list: [P.partial.trim()], conf: [] });          // the last words, if their stretch never came back
    if (!H) return segs.length ? words(segs.map(s => s.list[0]), P.ctx) : [];
    return H.join(segs.map(fixed9), P.ctx);
  }
  const fixed9 = s => (s.w || (s.w = putRight(s.list, s.conf))).map(x => Object.assign({}, x));          // 1.79: each stretch once, so a long talk stays quick
  // one stretch of speech, put right (heard.js); in the Fix box with the words of FIXING left alone
  function putRight(list, conf) {
    const more = P.on && P.on.fixing ? [...FIXING].filter(w => !COMMON.has(w)) : [];
    more.forEach(w => COMMON.add(w)); try { return window.Heard.fix(list, P.ctx, lang(), conf || []).words; } finally { more.forEach(w => COMMON.delete(w)); }
  }
  function contDone() {
    if (!P || P.state === 'heard' || P.state === 'fix') return;
    const ws = contWords().map(x => (x.fixed && x.t0 != null ? Object.assign(x, { fx: x.t }) : x)); P.partial = '';
    if (!ws.length) { fail(7); return; }
    if (P.mode === 'answer') { const a = P, t = said(ws).replace(/\s+/g, ' ').trim(); a.given = true; close(); if (a.onText) a.onText([t]); return; }          // 1.79
    if (P.mode === 'set' && P.after === 'send') { const V = window.Voice, t = said(ws).replace(/,/g, ' ').replace(/\s+/g, ' ').trim(); close(); if (V && V.done) V.done('set', [t]); return; }
    P.words = ws; P.orig = ws; P.view = 'orig'; P.en = null; P.enFrom = ''; P.sel = null; P.edit = false; P.list = [ws.map(x => x.t).join(' ')];
    if (D.settings.vxEn && window.ToEnglish && window.ToEnglish.can(lang(), P.ctx)) toEn();
    if (!P.on && aiStep()) return;          // 1.63: checked with AI first (then done() as below); 1.71.2: not when the words go to an AI next
    done();
  }
  // the words shown to check, or (Send) put in the box straight away
  function done() {
    if (!P) return;
    if (P.on && P.after === 'send') { straight(); return; }
    if (P.after === 'send') { const el = P.el; ACT.vxUse(); if (el && el.id === 'askIn' && ACT.askSend) { window.__askVoiceAt = Date.now(); ACT.askSend(); } return; }          // in Ask, Send sends the question
    P.state = 'heard'; paint();
  }
  // 1.63: when to check with AI: some of it unclear, allowed (or asked once, on the Check screen; Send never waits for the question)
  function aiStep() {
    if (!aiCan() || !P.words.length || !unclear(P.words)) return false;
    if (D.settings.vxAi == null) { if (P.after !== 'send') P.aiAsk = true; return false; }
    if (!D.settings.vxAi) return false;
    aiRun(); return true;
  }
  function aiRun() {
    const mine = P, said = (P.segs && P.segs.length ? P.segs.map(x => x.list[0]).join(', ') : (P.list || [])[0] || '').slice(0, 300), local = P.words.map(x => x.t).join(' ').slice(0, 300);
    P.state = 'fix'; P.aiAsk = false; P.aiFail = false; paint();
    const call = window.__heardAi ? Promise.resolve().then(() => window.__heardAi({ said, fixed: local })) : window.Cloud.heard(said, local);
    Promise.race([Promise.resolve(call).catch(() => null), new Promise(r => setTimeout(() => r(null), 12000))]).then(r => {
      if (P !== mine || P.state !== 'fix') return;
      const h = r && r.heard;
      if (h && typeof h.text === 'string' && h.text.trim() && !h.kept) { P.words = aiWords(P.words, h); P.orig = P.words; P.list = [P.words.map(x => x.t).join(' ')]; P.aiDone = true; }
      else if (h && h.kept) P.aiDone = true;
      else P.aiFail = true;
      done();
    });
  }
  // the AI's words over GymDay's: a word that stayed keeps what it had; between two such words, the AI's words for what GymDay had
  // there, one piece for each food (split at "and", "with" and commas), marked, with what GymDay had as what was heard
  function aiWords(ws, h) {
    const H = window.Heard, toks = String(h.text).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).slice(0, 80);
    const a = ws.map(x => fold(x.t)), b = toks.map(t => fold(t));
    const anchors = (H && H._align ? H._align(a, b) : []).filter(([i, j]) => a[i] && a[i] === b[j]);
    const out = []; let pi = 0, pj = 0;
    const flush = (i1, j1) => {
      const heard = ws.slice(pi, i1).map(x => (x.t0 != null ? x.t0 : x.t)).join(' ').trim();
      let piece = [];
      const push = () => { if (!piece.length) return; const t = piece.join(' '); out.push(heard && fold(heard) !== fold(t) ? { t, t0: heard, fx: t, fixed: 'ai' } : { t }); piece = []; };
      for (let j = pj; j < j1; j++) { if (/^(and|with|aur)$/.test(b[j]) || !b[j]) { push(); out.push({ t: toks[j] }); } else piece.push(toks[j]); }
      push();
    };
    for (const [i, j] of anchors) { flush(i, j); out.push(Object.assign({}, ws[i])); pi = i + 1; pj = j + 1; }
    flush(ws.length, toks.length);
    for (const u of Array.isArray(h.unsure) ? h.unsure.slice(0, 3) : []) {          // a part the AI wasn't sure of: its guesses are the choices
      const f = fold(String(u.heard || '')); if (!f || !Array.isArray(u.guesses) || !u.guesses.length) continue;
      let k = out.findIndex(o => fold(o.t) === f); if (k < 0) k = out.findIndex(o => fold(o.t).includes(f));
      if (k >= 0) out[k].opts = u.guesses.slice(0, 3).map(String);
    }
    return out;
  }
  ACT.vxAiYes = () => { if (!P) return; S.setPerm('vxAi', Date.now()); S.save(true); P.aiAsk = false; if (P.state === 'heard' && aiCan()) { P.after = 'check'; aiRun(); } else paint(); };
  ACT.vxAiNo = () => { if (!P) return; S.setPerm('vxAi', 0); S.save(true); P.aiAsk = false; paint(); };
  ACT.vxAiSkip = () => { if (!P || P.state !== 'fix') return; P.state = 'skip'; done(); };          // (a late answer is then let go)
  // what has been heard so far (put right), and the words still coming, lighter
  function liveHtml() {
    if (!P) return '';
    const done = P.cont && P.segs.length ? contWordsSoFar() : '', part = P.partial || '';
    if (!done && !part) return `<span class="muted">${P.mode === 'set' ? 'Say: 60 kilo 8 reps' : P.ctx === 'food' ? 'Say what you ate: 2 rotis, 1 katori dal' : 'Speak now'}${P.cont ? '. Pauses are fine.' : ''}</span>`;
    return `${esc(done)}${done && part ? ' ' : ''}${part ? `<span class="vx-part">${esc(part)}</span>` : ''}`;
  }
  function contWordsSoFar() { const H = window.Heard; if (!H) return P.segs.map(s => s.list[0]).join(P.ctx === 'food' ? ', ' : ' '); return H.join(P.segs.map(fixed9), P.ctx).map(x => x.t).join(' '); }
  ACT.vxAgain = () => { if (!P) return; engineStop(false); P.state = 'listen'; P.partial = ''; P.segs = []; P.after = ''; P.rms = []; P.ready = false; paint(); engineStart(); };
  ACT.vxWord = el => { if (!P) return; const i = +el.dataset.i; P.sel = P.sel === i ? null : i; P.edit = false; paint(); };
  ACT.vxPick = el => { if (!P || P.sel == null) return; const w = P.words[P.sel]; if (w.t0 == null) w.t0 = w.t; w.t = el.dataset.v; paint(); };
  ACT.vxEdit = () => { if (!P || P.sel == null) return; P.edit = true; paint(); };
  ACT.vxEditOk = () => { if (!P || P.sel == null) return; const i = document.getElementById('vxEditIn'), v = i ? i.value.replace(/\s+/g, ' ').trim() : ''; const w = P.words[P.sel]; if (v) { if (w.t0 == null) w.t0 = w.t; w.t = v; delete w.opts; P.sel = null; } else { P.words.splice(P.sel, 1); P.sel = null; } P.edit = false; paint(); };
  ACT.vxDrop = () => { if (!P || P.sel == null) return; P.words.splice(P.sel, 1); P.sel = null; P.edit = false; paint(); };
  ACT.vxUse = () => {
    if (P && P.on) { straight(); return; }          // 1.71.2: the words were looked at (Stop): Fix or Send goes straight on from here too
    if (P && P.mode === 'set') { const V = window.Voice, t = said(P.words).replace(/,/g, ' ').replace(/\s+/g, ' ').trim(); close(); if (t && V && V.done) V.done('set', [t]); return; }          // 1.79
    if (!P) return; const text = P.words.map(w => w.t).join(' ').replace(/\s+/g, ' ').trim(), el = P.el, ctx = P.ctx; close();
    if (!text) return;
    if (!el || !document.contains(el)) { toast('Heard: ' + text); return; }
    const cur = el.value || '';
    if (ctx === 'food' && el.tagName === 'TEXTAREA') el.value = (cur.trim() ? cur.trim() + ', ' : '') + text;
    else { const a = el.selectionStart, b = el.selectionEnd; if (a != null && b != null && document.activeElement === el) el.value = cur.slice(0, a) + (a > 0 && !/\s$/.test(cur.slice(0, a)) ? ' ' : '') + text + cur.slice(b); else el.value = (cur.trim() ? cur.replace(/\s+$/, '') + ' ' : '') + text; }
    const mx = +el.getAttribute('maxlength') || 0; if (mx > 0 && el.value.length > mx) el.value = el.value.slice(0, mx);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  /** 1.79: GymDay left the screen, or the phone took the microphone, in the middle of it: the words so far are there to send or go on from. */
  function keepSaid() {
    if (!S179() || !P || P.held || P.state !== 'listen' || !P.cont || !(P.segs.length || P.partial.trim())) return false; engineStop(false); light(false);
    if (P.mode === 'answer') { const a = P, t = soFar(); a.given = true; close(); if (a.onLive) a.onLive(t); if (a.onState) a.onState('kept'); return true; }
    P.after = 'check'; contDone(); return true;
  }
  window.appPause = (f => () => { if (P && P.held) { engineStop(false); contDone(); } else if (P && !P.asking && !keepSaid()) { if (P && P.state === 'listen' || !S179()) { engineStop(false); close(); } } if (f) f(); })(window.appPause);          // 1.71.2: (a fix that was already sent off goes on with the words there are)
           // 1.59.1: the microphone question pauses GymDay too: the panel waits for the answer

  // ---------------- a 🎤 for every text box ----------------
  const okBox = el => !!el && el.matches && el.matches('textarea, input[type="text"], input[type="search"], input:not([type])') && !el.readOnly && !el.disabled && !el.dataset.novoice && !/^(numeric|decimal|tel|email|url|none)$/.test(el.getAttribute('inputmode') || '') && !/(password|email|username|one-time-code|tel)/.test(el.getAttribute('autocomplete') || '') && !el.closest('#vxPanel') && !(window.__v165 !== false && el.closest('.ask-box'));          // 1.65: Ask's box has its own mic, and the floating one covered its send button
  let dockFor = null, dockT = 0;
  // 1.80: where it stands: in the end of the box being typed in, where its words go. In the corner it lay on something to tap in 69 of 72 places (the end of "Add", the + of the last
  // food found, Clubs). A box too narrow for it: in the corner, or the first free place above it, or on the left. A box with a microphone of its own needs no second one.
  // Looked at again when the keyboard comes, after scrolling, when what is typed changes the page, and every 0.7 s (the bars at the bottom come and go by themselves)
  const TAP9 = 'button, a[href], input, select, textarea, summary, label, [data-act], [data-bind], [role="button"], [role="switch"], [role="tab"]', IN9 = 44; let putT = 0, eyeT = 0;
  const ownMic = el => !!el.id && [...document.querySelectorAll('[data-act="voiceInto"]')].some(b => b.dataset.into === el.id && b.getClientRects().length);
  // what is to be tapped under a circle of this size there (a whole page or a sheet with an action of its own is not)
  const under9 = (x, y, z, own) => { for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { const e = document.elementFromPoint(x + z / 2 + i * (z / 2 + 3), y + z / 2 + j * (z / 2 + 3)), c = e && e.closest(TAP9); if (c && c !== own && c.id !== 'vxDock' && !(c.tagName === 'LABEL' && own && c.contains(own)) && c.getBoundingClientRect().height < innerHeight * .6) return c; } return null; };
  const noRoom = () => { document.querySelectorAll('.vx-room').forEach(x => { x.classList.remove('vx-room'); x.style.removeProperty('--vx-room'); }); };
  function eye() { const d = document.getElementById('vxDock'), el = dockFor; if (!d || !el || d.classList.contains('hidden')) { clearInterval(eyeT); eyeT = 0; return; } if (!document.hidden && !d.classList.contains('vx-mv')) putDock(); }
  function putDock() {
    const d = document.getElementById('vxDock'), el = dockFor; if (window.__dock180 === false || !d || d.classList.contains('hidden') || !el || !el.isConnected) return; if (!eyeT) eyeT = setInterval(eye, 700);
    const H = innerHeight, W = innerWidth, r = el.getBoundingClientRect(), set = (cls, css) => { d.classList.remove('vx-mv'); if (d.classList.contains('vx-in') !== !!cls) d.classList.toggle('vx-in', !!cls); if (d.dataset.at !== css) { d.dataset.at = css; d.style.cssText = css; } }; d.style.pointerEvents = 'none';
    try {
      if (r.bottom < 24 || r.top > H - 24) { d.classList.add('vx-mv'); return; }          // the box has been scrolled away
      if (r.width >= 180) {          // in the box: at its end, before a ✕ of its own
        const y = r.height > 72 ? Math.min(r.bottom, H) - IN9 - 2 : r.top + (r.height - IN9) / 2; if (y < 0 || y + IN9 > H) { d.classList.add('vx-mv'); return; } let x = r.right - IN9 - 2, c = under9(x + 5, y + 5, IN9 - 10, el);
        if (c) { const q = c.getBoundingClientRect(); if (q.left > r.left + 140 && q.right <= r.right + 2 && q.height <= r.height + 2) { x = q.left - IN9 - 6; c = under9(x + 5, y + 5, IN9 - 10, el); } }
        if (!c) { const room = Math.round(r.right - x + 2) + 'px'; if (el.style.getPropertyValue('--vx-room') !== room) el.style.setProperty('--vx-room', room); el.classList.add('vx-room'); set(1, `right:auto;bottom:auto;left:${Math.round(x)}px;top:${Math.round(y)}px;`); return; }
      }
      noRoom(); const Z = 52, m = 12, sab = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0, y0 = H - m - sab - Z;
      const up = x => { let y = y0; for (let i = 0; i < 16 && y >= 8; i++) { const c = under9(x, y, Z, null); if (!c) return y; y = Math.min(y - 4, c.getBoundingClientRect().top - Z - 6); } return null; };
      let x = W - m - Z, y = up(x); if (y == null) { x = m; y = up(x); } if (y == null) { x = W - m - Z; y = y0; }
      set(0, y === y0 && x > W / 2 ? '' : `${x > W / 2 ? '' : `right:auto;left:${Math.round(x)}px;`}bottom:${Math.round(H - y - Z)}px;`);
    } finally { d.style.pointerEvents = ''; }
  }
  const soonPut = ms => { clearTimeout(putT); putT = setTimeout(putDock, ms); };
  window.addEventListener('resize', () => { if (dockFor) soonPut(90); }); document.addEventListener('input', e => { if (dockFor && e.target === dockFor) { setTimeout(putDock, 40); soonPut(420); } }); document.addEventListener('click', () => { if (dockFor) soonPut(260); });
  document.addEventListener('scroll', e => { const d = dockFor && document.getElementById('vxDock'); if (!d || (e.target && e.target === dockFor)) return; if (d.classList.contains('vx-in')) d.classList.add('vx-mv'); soonPut(140); }, { capture: true, passive: true });          // (it goes out while the page slides under it)
  const dock = () => { let d = document.getElementById('vxDock'); if (!d) { d = document.createElement('button'); d.id = 'vxDock'; d.className = 'vx-dock hidden'; d.type = 'button'; d.setAttribute('aria-label', 'Speak instead of typing'); d.innerHTML = ICON('vx-ico');
    d.addEventListener('pointerdown', e => { e.preventDefault(); }); d.addEventListener('click', e => { e.preventDefault(); const el = dockFor; if (el) listen(el); }); document.body.appendChild(d); } return d; };
  document.addEventListener('focusin', e => { if (!can()) return; clearTimeout(dockT); if (okBox(e.target)) { if (dockFor !== e.target) noRoom(); dockFor = e.target; const own = window.__dock180 !== false && ownMic(e.target); dock().classList.toggle('hidden', own); if (!own) { putDock(); soonPut(380); } } else if (!(e.target && e.target.id === 'vxDock')) { dockFor = null; noRoom(); const d = document.getElementById('vxDock'); if (d) d.classList.add('hidden'); } });
  document.addEventListener('focusout', () => { clearTimeout(dockT); dockT = setTimeout(() => { const a = document.activeElement; if (okBox(a) || (a && a.id === 'vxDock')) return; const d = document.getElementById('vxDock'); if (d) d.classList.add('hidden'); noRoom(); if (!P) dockFor = null; }, 250); });
  const stopAnswer = () => { if (P && P.mode === 'answer') { engineStop(false); close(); } };          // 1.65
  /** 1.79: Send in Do it for me's bar: the last words are waited for, then onText gets them all. False: it isn't listening. */
  const sendAnswer = () => { if (!P || P.mode !== 'answer' || P.state !== 'listen') return false; if (!P.cont) { engineStop(true); return true; } P.after = 'send'; engineStop(true); light(false); P.state = 'work'; clearTimeout(P.guard); P.guard = setTimeout(() => { if (P && P.state === 'work') contDone(); }, 6000); return true; };
  const drop = () => { if (P && P.held) { engineStop(false); P.passed = true; close(); } };          // 1.71.2: the box's own screen was cancelled while the last words were on their way
  window.Speech = { can, listen, stopAnswer, sendAnswer, drop, words, best, nearest, known, bias, ctxOf, okBox, state: () => (P ? P.state : ''), LANGS, COMMON, ICON, earsCan, earsReady, useEars, earsCtx, engine: () => eng };
})();
