/* GymDay – how the app looks: one colour scheme (electric blue + cyan) on a dark or a light background.
   The choice is kept on this phone (Store.meta.theme: 'dark' | 'light' | 'auto' = same as the phone).
   1.21: and the text size (Store.meta.textSize: 'phone' = the phone's own font size, or S / M / L / XL); style.css scales
   every font by --fs, big numbers and titles by --fsl (half as much), and data-fs="big" lets a few crowded rows rearrange. */
(function () {
  document.documentElement.classList.toggle('v1651', window.__v1651 !== false);          // 1.65.1: the cleanup's styles (app165.css) hang on this; __v1651 = false gives 1.65.0's look
  const S = window.Store, M = S.meta;
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  const mode = () => (['dark', 'light', 'auto'].includes(M.theme) ? M.theme : 'dark');
  const isLight = () => mode() === 'light' || (mode() === 'auto' && !!mq && mq.matches);
  // 1.78 (48): the dark theme is pure black (black178.css).
  // Settings → Look → Pure black, Off (Store.meta.black = false, on this phone like the theme) brings the dark blue of before
  const canBlack = () => window.__black178 !== false, isBlack = () => canBlack() && M.black !== false && !isLight();
  function apply() {
    const light = isLight(), black = isBlack(), h = document.documentElement;
    h.dataset.theme = light ? 'light' : 'dark'; if (black) h.dataset.black = '1'; else delete h.dataset.black;
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', light ? window.K178('#F2F6FC') : black ? '#000000' : window.K178('#05080F'));
    try { localStorage.setItem('gymday-light', light ? '1' : '0'); if (canBlack() && M.black !== false) localStorage.removeItem('gymday-black'); else localStorage.setItem('gymday-black', '0'); } catch (e) { }          // 1.66: read by first166.js the next time the page opens
    try { if (S.isAndroid && window.Android.blackBars) window.Android.blackBars(black); } catch (e) { }          // 1.78: before the next line, which paints them
    try { if (S.isAndroid && window.Android.themeBars) window.Android.themeBars(light); } catch (e) { }      // status bar and the phone's own buttons
    // 1.60: the home-screen widgets follow GymDay's setting: light, dark, or (auto) the phone's own, switching by themselves
    try { if (window.Android && window.Android.widgetTheme && mode() !== sentTheme) { sentTheme = mode(); window.Android.widgetTheme(sentTheme); } } catch (e) { }
  }
  let sentTheme = '';
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply); }
  apply();
  // ---------------- the look (1.22): Glass (frosted see-through cards, soft glow, bigger numbers), or the look before it ----------------
  // Store.meta.look: 'glass' (the default) | 'classic'. glass.css holds every Glass rule under html[data-look="glass"].
  const LOOKS = [['glass', 'Glass (new)'], ['classic', 'Classic']];
  const lookMode = () => (M.look === 'classic' ? 'classic' : 'glass');
  function applyLook() { document.documentElement.dataset.look = lookMode(); }
  applyLook();
  // ---------------- the bottom bar (1.63: always the Pill) ----------------
  // 1.62 had four bars to pick from (Store.meta.navStyle: lens, pill, hop, notch). Now the Pill is the only one: the open tab shows its
  // name in a pill, and a finger sliding along the bar widens the pill to the name of the tab under it (motion.js). A choice saved by
  // 1.62 is forgotten on start. html[data-bar="pill"] stays, because the pill's rules (anim162.css) hang on it.
  const barMode = () => (window.N166 && window.N166.on() ? 'five' : 'pill');          // 1.66: five tabs, each with its name always shown (nav166.js)
  function applyBar() { document.documentElement.dataset.bar = barMode(); if (window.NavBar162) window.NavBar162.restyle(); }
  if (M && 'navStyle' in M) { delete M.navStyle; try { S.saveMeta(); } catch (e) { } }
  applyBar();
  // ---------------- text size (1.21) ----------------
  const SIZES = [['phone', 'Same as phone'], ['S', 'Small'], ['M', 'Normal'], ['L', 'Large'], ['XL', 'Extra large']];
  const SCALE = { S: 0.9, M: 1, L: 1.15, XL: 1.3 };
  const sizeMode = () => (SIZES.some(z => z[0] === M.textSize) ? M.textSize : 'phone');
  const phoneScale = () => {
    let f = window.__fontScale || 1;                                       // (the tests' stand-in for the phone)
    try { if (S.isAndroid && window.Android && window.Android.fontScale) f = +window.Android.fontScale() || 1; } catch (e) { }
    return f;
  };
  const fsNow = () => { const m = sizeMode(), f = m === 'phone' ? phoneScale() : SCALE[m]; return Math.min(1.6, Math.max(0.85, +f || 1)); };
  function applySize() {
    const f = fsNow(), h = document.documentElement;
    h.style.setProperty('--fs', String(+f.toFixed(3))); h.style.setProperty('--fsl', String(+(1 + (f - 1) * 0.5).toFixed(3)));
    if (f >= 1.12) h.dataset.fs = 'big'; else delete h.dataset.fs;
    if (f >= 1.4) h.dataset.fsx = '1'; else delete h.dataset.fsx;          // 1.78: the phone's own size can go past GymDay's largest: a few lines may take a second one there (touch178.css)
  }
  applySize();
  // v1.26: Theme and Style are pills, Text size a small box; each row has its icon
  function settingsCard() {
    const m = mode(), o = (v, t) => `<option value="${v}" ${m === v ? 'selected' : ''}>${t}</option>`;
    const z = sizeMode(), ph = Math.round(phoneScale() * 100), K = window.SetKit;
    if (!K) return `<div class="card"><h3>Look</h3><div class="row" style="padding:6px 0"><div class="grow">Theme<div class="xs dim">Dark or light background</div></div>
      <select class="input" data-bind="theme" style="width:158px">${o('dark', 'Dark')}${o('light', 'Light')}${o('auto', 'Same as phone')}</select></div></div>`;
    return `<div class="card set-card"><h3>Look</h3>
      <div class="row">${K.tile('moon')}<div class="grow">Theme<div class="xs dim">Dark or light background; Auto follows your phone</div></div>${K.seg('theme', m, [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto', 'Same as phone']], 'Theme', { wide: true })}</div>
      ${canBlack() && m !== 'light' ? `<div class="row">${K.tile('phone')}<div class="grow">Pure black<div class="xs dim">Black page. Saves battery on OLED</div></div>${K.seg('black', M.black !== false ? 'on' : 'off', [['off', 'Off'], ['on', 'On']], 'Pure black page')}</div>` : ''}
      <div class="row">${K.tile('sparkles')}<div class="grow">Style<div class="xs dim">${lookMode() === 'glass' ? 'Frosted cards, soft glow, bigger numbers' : 'The look GymDay had before 1.22'}</div></div>${K.seg('look', lookMode(), LOOKS.map(([v, t]) => [v, t.replace(/\s*\(new\)/, '')]), 'Style', { wide: true })}</div>
      <div class="row">${K.tile('text')}<div class="grow">Text size<div class="xs dim">${z === 'phone' ? `Auto follows your phone's font size${ph !== 100 ? ` (${ph}% now)` : ''}` : 'Bigger or smaller text everywhere in GymDay'}</div></div>
      <select class="input" data-bind="textSize" aria-label="Text size">${SIZES.map(([v, t]) => `<option value="${v}" ${z === v ? 'selected' : ''}>${v === 'phone' ? 'Auto' : t}</option>`).join('')}</select></div>
      ${window.BodyFig ? `<div class="row">${K.tile('user')}<div class="grow">Body figure<div class="xs dim">On muscle maps, recovery and soreness</div></div>${K.seg('figure', window.BodyFig.sex(), [['m', 'Male'], ['f', 'Female']], 'Body figure')}</div>` : ''}</div>`;
  }
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.bind === 'theme') {
      // 1.62 (7): when the page really changes from dark to light or back, the new colours spread out from where it was tapped (anim162.js)
      const v = t.value, willLight = v === 'light' || (v === 'auto' && !!mq && mq.matches), go = () => { M.theme = v; S.saveMeta(); apply(); if (canBlack() && window.App && window.App.rerender && document.querySelector('#view .set-card')) window.App.rerender(); };          // (the row for pure black goes with a light page and comes back with a dark one)
      if (window.Reveal162 && willLight !== isLight()) window.Reveal162.run(go, t, willLight); else go();
    }
    else if (t.dataset.bind === 'black') { if (t.value === 'off') M.black = false; else delete M.black; S.saveMeta(); apply(); }
    else if (t.dataset.bind === 'look') { M.look = t.value === 'classic' ? 'classic' : 'glass'; S.saveMeta(); applyLook(); if (window.App && window.App.rerender) window.App.rerender(); }
    else if (t.dataset.bind === 'textSize') { M.textSize = t.value; S.saveMeta(); applySize(); if (window.App && window.App.rerender) window.App.rerender(); }
    else if (t.dataset.bind === 'figure') { S.data.settings.figure = t.value === 'f' ? 'f' : 'm'; S.save(true); if (window.App && window.App.rerender) window.App.rerender(); }      // 1.35
  });
  window.Look = { apply, mode, isLight, isBlack, canBlack, settingsCard, applySize, fsNow, sizeMode, lookMode, applyLook, barMode, applyBar };
})();
