/* GymDay in a browser (the GitHub Pages copy only): the browser's Back button, and a swipe back, work like the phone's back:
   they close a sheet or go back a screen, and only leave GymDay from Today. */
(function () {
  if (!window.history || !history.pushState) return;
  try { history.replaceState({ gymday: 0 }, ''); history.pushState({ gymday: 1 }, ''); } catch (e) { return; }
  window.addEventListener('popstate', function () {
    var handled = false;
    try { handled = !!(window.appBack && window.appBack()); } catch (e) { handled = false; }
    if (handled) { try { history.pushState({ gymday: 1 }, ''); } catch (e) { /* nothing */ } }
    else history.back();
  });
  window.addEventListener('pagehide', function () { try { if (window.appPause) window.appPause(); } catch (e) { /* nothing */ } });
  document.addEventListener('visibilitychange', function () { try { if (document.hidden && window.appPause) window.appPause(); } catch (e) { /* nothing */ } });
})();
