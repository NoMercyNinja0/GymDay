/* GymDay's bot check page (1.62). It shows Cloudflare Turnstile and hands the token to GymDay, and to nothing else.
   In the Android app this page is the top page of a WebView of its own (no bridge, no files), and the app put exactly one
   object in it, gymdayBotNative, for this site's address only: the token goes there. The website copy of GymDay shows this page in
   a frame: the message is addressed to the website's own address, so another site that frames this page gets nothing.
   The site key comes in the address (#k=...), from GymDay's server. */
(function () {
  var WEB = 'https://nomercyninja0.github.io';          // the website copy (same address as this page)
  var m = /[#&]k=([0-9A-Za-z_-]{10,80})/.exec(location.hash), key = m ? m[1] : '';
  function send(msg) {
    if (window.parent === window) {          // the Android app's own WebView for the check
      try { if (window.gymdayBotNative && window.gymdayBotNative.postMessage) window.gymdayBotNative.postMessage(JSON.stringify(msg)); } catch (e) { }
      return;
    }
    try { window.parent.postMessage(msg, WEB); } catch (e) { }
  }
  setTimeout(function () { if (!window.turnstile) send({ gymdayBotError: 'load' }); }, 20000);          // Cloudflare's script never came
  window.gdReady = function () {
    if (!key || !window.turnstile) { send({ gymdayBotError: 'nokey' }); return; }
    window.turnstile.render('#t', {
      sitekey: key, theme: 'auto', appearance: 'interaction-only',
      callback: function (token) { send({ gymdayBot: token }); },
      'error-callback': function () { send({ gymdayBotError: 'error' }); },
      'expired-callback': function () { send({ gymdayBotError: 'expired' }); },
      'timeout-callback': function () { send({ gymdayBotError: 'timeout' }); }
    });
  };
})();
