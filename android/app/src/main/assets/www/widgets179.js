/* GymDay 1.79 · Widgets and shortcuts on one page, with pictures (widgets179.js, widgets179.css). Until now only Help told of them.
   On Android a tap on Add puts the widget on the home screen: the phone asks the person first (PinWidget.java), and the page then says that it is there. On a home screen that can't, and
   on the iPhone, the page says how it is done. The pictures are the ones of the phone's own widget list (img/w/, drawn by LookTest from the widgets themselves).
   window.__widgets179 = false: not there. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || window.__widgets179 === false) return;
  const { ACT, esc, VIEWS } = A, { ic } = N, B = () => (S.isAndroid ? window.Android : null) || null, ask = (f, d) => { try { const b = B(); return b && typeof b[f] === 'function' ? b[f]() : d; } catch (e) { return d; } };
  const ios = () => { try { return document.documentElement.classList.contains('ios') || !!(window.Android && window.Android.platform && window.Android.platform() === 'ios'); } catch (e) { return false; } };
  const can = () => !!B() || window.__widgetPage === true, pin = () => !ios() && ask('canPinWidget', false) === true, tile = () => !ios() && ask('canAddTile', false) === true, there = () => String(ask('widgetsOn', '') || '').split(',').filter(Boolean);
  const gym = () => !window.Use || window.Use.gym(), food = () => { const C = window.Calories; return !!(C && C.on && C.on()) && (!window.Use || window.Use.food()); };
  // [name, what it is called, what it shows, who has it: b both, a Android, narrow]
  const L = () => [['main', 'GymDay', 'The one next thing, all day: how ready you are, your workout with Start, your meal', 'b', gym()], ['today', 'Today', 'How ready you are, what is left to eat, your next workout', 'b', gym() && food()], ['food', 'Food', 'Calories and protein, and your usual meal in one tap', 'b', food()], ['bars', 'Week', 'Your week in seven bars and your weeks in a row', 'b', gym()],
    ['body', 'Recovery', 'Your body with the muscles that still rest', 'b', gym()], ['quick', 'Quick log', 'Start, Food, Photo and Weight in one tap', 'a', gym() && food()], ['ring', 'Week ring', 'This week as a ring', 'b', gym(), 1], ['streak', 'Streak', 'How many weeks in a row you reached your goal', 'b', gym(), 1]].filter(x => x[4] && (x[3] === 'b' || !ios()));
  const steps = l => `<ol class="st9">${l.map(x => `<li>${x}</li>`).join('')}</ol>`;
  VIEWS.widgets = {
    html() {
      const on = there(), p = pin(), i = ios(); drawn = on.join();
      const how = i ? steps(['Hold an empty spot on your home screen until the icons shake.', 'Tap <b>Edit</b>, then <b>Add Widget</b>, and look for <b>GymDay</b>.', 'Swipe to the one you like and tap <b>Add Widget</b>.']) : steps(['Hold an empty spot on your home screen.', 'Tap <b>Widgets</b> and look for <b>GymDay</b>.', 'Hold the one you like and put it where you want it.']);
      const one = x => { const has = on.includes(x[0]); return `<section class="card wd9${x[5] ? ' sq' : ''}"><img src="img/w/${x[0]}.webp" alt="" loading="lazy" decoding="async"><div class="wd9-r"><div class="grow"><b>${x[1]}</b><span>${x[2]}</span></div>${p ? `<button type="button" class="btn${has ? '' : ' wd9-go'}" data-act="wd9Add" data-k="${x[0]}" aria-label="${has ? `${x[1]} is on your home screen. Add one more` : `Add the ${x[1]} widget to your home screen`}">${has ? `${ic('check', 18, 2.6)}<span>There</span>` : '<span>Add</span>'}</button>` : ''}</div></section>`; };
      const row = (icon, t, s, act, k) => `<div class="n-row wd9-l"><span class="n-rowic">${ic(icon, 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">${t}</span><span class="n-rows">${s}</span></span>${act ? `<button type="button" class="btn wd9-go" data-act="${act}" data-k="${k}" aria-label="Add ${esc(t)} to the pull-down menu"><span>Add</span></button>` : ''}</div>`;
      let h = `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Widgets and shortcuts</h1><div class="sub">GymDay without opening it</div></div></div>`;
      if (!can()) return h + `<div class="card"><p>These are in the GymDay app on your phone.</p></div>`;
      h += p ? '' : `<div class="card"><h3>How to add one</h3>${how}</div>`; h += `<div class="wd9-g">${L().map(one).join('')}</div>`;
      if (i) h += `<div class="n-sec">Lock Screen</div><div class="card n-rowsbox">${row('phone', 'On your Lock Screen', 'Hold the Lock Screen, tap Customise, then the row under the clock, and pick GymDay', '', '')}</div><div class="n-sec">Control Center</div><div class="card n-rowsbox">${food() ? row('camera', 'Meal photo', 'Open Control Center, tap +, then Add a Control, and look for GymDay', '', '') + row('plus', 'Add food', 'In the same list', '', '') : ''}${gym() ? row('play', 'Start workout', 'In the same list', '', '') : ''}</div>`;
      else if (food()) h += `<div class="n-sec">In the pull-down menu</div><div class="card n-rowsbox">${row('camera', 'Meal photo', tile() ? 'Pull down, tap, take the photo' : 'Pull the menu down twice, tap the pencil and drag it up', tile() ? 'wd9Tile' : '', 'meal')}${row('plus', 'Add food', tile() ? 'Pull down, tap, type' : 'In the same list', tile() ? 'wd9Tile' : '', 'food')}</div>`;
      h += `<div class="n-sec">Hold the GymDay icon</div><div class="card n-rowsbox">${gym() ? row('play', 'Start a workout', 'Today’s day, ready to start', '', '') : ''}${food() ? row('food', 'Add food', 'Straight to the search', '', '') : ''}${row('scale', 'Body weight', 'Log it in two taps', '', '')}</div>`;
      return h + `<div class="n-sec">From another app</div><div class="card n-rowsbox"><button type="button" class="n-row" data-act="share9"><span class="n-rowic">${ic('share', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">Share a photo to GymDay</span><span class="n-rows">From your gallery or WhatsApp: a meal, a label or an order</span></span>${ic('chevR', 20, 2, 'n-chev')}</button></div>`;
    }
  };
  // the phone asks; when the person comes back the page looks again whether it is there
  let looks = [], drawn = ''; const again = () => { looks.forEach(clearTimeout); looks = [500, 1800, 4500, 9000].map(ms => setTimeout(() => { if (A.top().name !== 'widgets' || there().join() === drawn) return; const y = window.scrollY; A.rerender(); window.scrollTo(0, y); }, ms)); };          // (drawn: the widgets that were there when the page was last drawn)
  ACT.wd9Add = el => { let ok = false; try { ok = B().pinWidget(el.dataset.k) === true; } catch (e) { /* it can't */ } if (!ok) window.toast('This home screen doesn’t take widgets from an app. Hold an empty spot on it, tap Widgets and look for GymDay.'); else again(); };
  const BYHAND = 'Pull the menu down twice, tap the pencil and drag GymDay’s tile up.'; let askedAt = 0;
  ACT.wd9Tile = el => { let ok = false; askedAt = Date.now(); try { ok = B().addTile(el.dataset.k) === true; } catch (e) { /* it can't */ } if (!ok) window.toast(BYHAND); };
  // what became of it (PinWidget.java): 2 added, 1 there already (the system asks nothing then), 0 not added. A 0 that comes at once: the system no longer asks, because it was refused before
  window.onTile = (k, code) => { const n = k === 'meal' ? 'Meal photo' : 'Add food'; if (code === 2) window.toast(`${n} is in your pull-down menu now, on its last page.`); else if (code === 1) window.toast(`${n} is there already. Pull the menu down twice and swipe to its last page.`); else if (code !== 0 || Date.now() - askedAt < 1200) window.toast(BYHAND); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.top().name === 'widgets') again(); }); window.addEventListener('focus', () => { if (A.top().name === 'widgets') again(); });
  const back0 = window.appResume; window.appResume = () => { if (back0) back0(); if (A.top() && A.top().name === 'widgets') again(); };          // the home screen's question lies over GymDay without hiding it, for as long as the person reads: the app itself says when it is in front again
  ACT.widgetsOpen = () => { if (A.top().name !== 'widgets') A.go('widgets', {}); };
  window.Widgets179 = { can, pin, there, ios };
})();
