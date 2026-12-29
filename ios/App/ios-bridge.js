/* GymDay on iPhone: gives the page the same "Android" bridge it has on Android phones, answered by the iPhone app (Bridge.swift).
   Calls that must answer at once (load, metaLoad, hcStatus, pendingGo, …) are answered from window.__GD, which the app puts in
   before the page's scripts run and keeps up to date; a stored photo is read from the app with a quick request; everything else is
   a message to the app, which answers through the same window.onXxx callbacks Android uses. */
(function () {
  if (window.Android) return;
  var G = window.__GD || {};
  window.__GD = G;
  window.GYMDAY_IOS = true;
  var post = function (m, a) { try { window.webkit.messageHandlers.gd.postMessage({ m: m, a: a || [] }); } catch (e) { } };
  var take = function (k) { var v = (G.pend && G.pend[k]) || ''; if (G.pend) G.pend[k] = ''; return v; };
  var photo = function (id) {
    try {
      var x = new XMLHttpRequest();
      x.open('GET', '/__photo/' + encodeURIComponent(id), false);
      x.send();
      return x.status === 200 ? x.responseText : '';
    } catch (e) { return ''; }
  };
  window.Android = {
    platform: function () { return 'ios'; },
    // the workout data and this phone's own sign-in notes
    load: function () { return G.data || ''; },
    save: function (json) { G.data = json; G.log = ''; post('save', [json]); return true; },
    // 1.78: the small file of what changed since (store.js); a line the app could not write is told by window.onLogFail
    logLoad: function () { return G.log || ''; },
    logAppend: function (line) { G.log = (G.log || '') + line; post('logAppend', [line]); return true; },
    logClear: function () { G.log = ''; post('logClear'); return true; },
    metaLoad: function () { return G.meta || ''; },
    metaSave: function (json) { G.meta = json; post('metaSave', [json]); return true; },
    // photos
    savePhoto: function (id, dataUrl) { post('savePhoto', [String(id), String(dataUrl)]); return true; },
    loadPhoto: function (id) { return photo(String(id)); },
    deletePhoto: function (id) { post('deletePhoto', [String(id)]); },
    sharedPhotos: function () { var s = G.shared || ''; G.shared = ''; if (s) post('sharedTaken'); return s || '[]'; },
    sharedTimes: function () { var s = G.sharedAt || ''; G.sharedAt = ''; return s || '[]'; },          // 1.77: when each was taken (ms, 0: not known)
    // Apple Health, in Health Connect's place
    hcStatus: function () { return JSON.stringify(G.hc || { sdk: 0, available: false, granted: false }); },
    hcRequest: function () { post('hcRequest'); },
    hcRead: function (key, s, e) { post('hcRead', [String(key), String(s), String(e)]); },
    hcDay: function (key, s, e) { post('hcDay', [String(key), String(s), String(e)]); },
    hcAutoAsk: function () { post('hcAutoAsk'); },
    hcOpen: function () { post('hcOpen'); },
    hcWeight: function (key) { post('hcWeight', [String(key)]); },
    hcWeightAsk: function () { post('hcWeightAsk'); },
    hcBody: function (key) { post('hcBody', [String(key)]); },          // 1.78: the newest height and weight
    hcBodyAsk: function () { post('hcBodyAsk'); },
    hcSessions: function (key, from, to) { post('hcSessions', [String(key), +from, +to]); },
    hcSessionsAsk: function () { post('hcSessionsAsk'); },
    hcBringAsk: function () { post('hcBringAsk'); },          // 1.78: workouts with how far, the heart rate and the calories
    hcWrite: function (key, json) { post('hcWrite', [String(key), String(json)]); },
    hcRemove: function (key, ids) { post('hcRemove', [String(key), String(ids)]); },
    hcWriteAsk: function () { post('hcWriteAsk'); },
    // what a link, a shortcut, a widget or Control Center asked for
    pendingGo: function () { return take('go'); },
    pendingStart: function () { return take('start'); },
    pendingJoin: function () { return take('join'); },
    pendingDays: function () { return take('days'); },          // 1.59.1: days someone shared (gymday://days/CODE)
    // the running workout (a Live Activity on the Lock Screen)
    workoutCard: function (json) { post('workoutCard', [String(json)]); },
    workoutSaved: function (title, text) { post('workoutSaved', [String(title || ''), String(text || '')]); },
    workoutClear: function () { post('workoutClear'); },
    noteToast: function (msg) { if (window.toast) window.toast(msg); },
    capsuleState: function () { return G.live || 'na'; },
    capsuleOpen: function () { post('openSettings'); },
    // reminders
    notifAllowed: function () { return !!G.notif; },
    notifAsk: function () { post('notifAsk'); },
    notifOpen: function () { post('openSettings'); },
    notifTest: function () { post('notifTest'); },          // 1.73: "Show me one now" in Settings, Notifications
    stillAt: function (ms) { post('stillAt', [String(ms)]); },
    tellNow: function (json) { post('tellNow', [json]); },          // 1.78 (118)
    waitReads: function (json) { post('waitReads', [json]); },
    pushOn: function (json) { post('pushOn', [json]); },          // 1.78 (18): notifications from clubs; the address goes to window.__push
    pushOff: function () { post('pushOff'); },
    remindersSet: function (json) { post('remindersSet', [String(json)]); },
    suppRemindSet: function (json) { post('suppRemindSet', [String(json)]); },
    proteinNudgeSet: function (json) { post('proteinNudgeSet', [String(json)]); },
    // widgets, the morning brief and the evening wrap-up
    todayData: function (json) { post('todayData', [String(json)]); },
    foodWidgetData: function (json) { post('foodWidgetData', [String(json)]); },
    widgetData: function (json) { post('widgetData', [String(json)]); },
    recoveryData: function (json) { post('recoveryData', [String(json)]); },          // 1.61: the Recovery widget
    // 1.66: what was logged from a widget or a reminder in one tap ({"add":[…],"undo":[ids]}), until the page has added it
    widgetLogs: function () { return G.wlogs || ''; },
    widgetLogsDone: function (ids) { G.wlogs = ''; post('widgetLogsDone', [String(ids || '[]')]); },
    // the phone
    themeBars: function (light) { post('themeBars', [!!light]); },
    blackBars: function (on) { post('blackBars', [!!on]); },
    widgetTheme: function (t) { post('widgetTheme', [String(t)]); },          // 1.60: the widgets follow GymDay's theme
    funLook: function (j) { post('funLook', [String(j || '')]); },          // 1.78 (81): and the colour chosen in Fun mode
    // 1.78 (81): the sign on the Home Screen; '' asks which one it is. iOS tells the person itself when it has changed (window.__iconIs hears it too)
    appIcon: function (id) { if (id && /^(electric|sunset|lava|sand|mint|ocean|grape|mono)$/.test(id)) { G.icon = id; post('appIcon', [id]); } return G.icon || 'electric'; },
    fontScale: function () { return +G.font || 1; },
    voiceOk: function () { return !!G.voice; },
    voiceListen: function (lang, prompt) { post('voiceListen', [String(lang || 'en-IN'), String(prompt || '')]); },
    // 1.59.1: speaking instead of typing, as on Android (speech.js): the iPhone's speech recognition ("the phone's speech
    // service") and GymDay's own voice model (Ears.swift); what is heard comes back through window.onSpeech, the model's
    // download through window.onEars, and the model's state (earsInfo) is kept in window.__GD.ears by the app
    speechOk: function () { return !!G.voice; },
    speechStart: function (lang, words) { post('speechListen', [String(lang || 'en-IN'), String(words || '[]'), false]); },
    speechListen: function (lang, words, cont) { post('speechListen', [String(lang || 'en-IN'), String(words || '[]'), !!cont]); },
    speechStop: function (done) { post('speechStop', [!!done]); },
    // 1.65: speaking (Do it for me reads its questions and answers aloud): the iPhone's own voice; window.onSpeak(kind, id)
    ttsOk: function () { return true; },
    speak: function (text, lang) { G.spk = (G.spk || 0) + 1; var id = 'gs' + G.spk; post('speak', [String(text || '').slice(0, 600), String(lang || 'en-IN'), id]); return id; },
    speakStop: function () { post('speakStop'); },
    earsInfo: function () { return JSON.stringify(G.ears || { can: false }); },
    earsGet: function () { var e = G.ears; if (e && e.can && !e.have) e.dl = true; post('earsGet'); },
    earsCancel: function () { post('earsCancel'); },
    earsRemove: function () { post('earsRemove'); },
    earsListen: function (text, max, cont) { post('earsListen', [String(text || ''), +max || 0, !!cont]); },
    is24h: function () { return !!G.h24; },
    canLock: function () { return !!G.lock; },
    unlock: function () { post('unlock'); },
    share: function (text) { post('share', [String(text || '')]); },
    saveFile: function (name, mime, text) { post('saveFile', [String(name), String(mime), String(text)]); },
    shareFile: function (name, mime, text) { post('shareFile', [String(name), String(mime), String(text)]); return true; },
    shareImage: function (dataUrl, text) { post('shareImage', [String(dataUrl), String(text || '')]); return true; },
    exportBackup: function (json) { post('exportBackup', [String(json)]); },
    importBackup: function () { post('importBackup'); },
    keepAwake: function (on) { post('keepAwake', [!!on]); },
    scanBarcode: function (key) { post('scanBarcode', [String(key || '')]); },
    canReadText: function () { return true; },          // 1.78 (88, 93): the words on a photo, read by the iPhone itself; the answer comes to window.onText(id, json)
    readText: function (id, dataUrl) { post('readText', [String(id || ''), String(dataUrl || '')]); },
    hideKeyboard: function () { try { var a = document.activeElement; if (a && a.blur) a.blur(); } catch (e) { } },
    vibrate: function (ms) { post('vibrate', [+ms || 20]); },
    openUrl: function (url) { post('openUrl', [String(url || '')]); }
  };
  // the app keeps these up to date while the page is open (an answer to "allow?", a photo shared, a shortcut used)
  window.__gdSet = function (k, v) { G[k] = v; };
  window.__gdPend = function (k, v) { if (!G.pend) G.pend = {}; G.pend[k] = v; };
  document.documentElement.classList.add('ios');
})();
