/* GymDay 1.22 · Search everything from one box (find.js).
   The 🔍 at the top of every tab (and "Search" in the + sheet) opens one page that looks through: places in the app
   ("add an activity", "sleep", "body map"), every settings row, the exercises, the foods (yours first, then the food list),
   your days, your past workouts, and the Help page. A hit opens the thing itself: a setting opens its page with the row lit up,
   a food opens its amount sheet for today, a help answer opens at that question.
   Nothing here is synced or sent anywhere; the last few searches are kept on this phone (Store.meta.finds). */
(function () {
  const A = window.App, S = window.Store;
  if (!A) return;
  const { $, $$, esc, ACT, VIEWS } = A, D = S.data;
  const st = () => D.settings;
  const fold = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9ऀ-෿]+/g, ' ').trim();
  const calOn = () => !!(window.Calories && window.Calories.on && window.Calories.on());
  const trainerOn = () => !!(window.Trainer && window.Trainer.on && window.Trainer.on());
  const recOn = () => st().recovery !== false;
  const wOn = () => !window.Watch || window.Watch.on();          // 1.33: off = no watch (watch.js)
  // 1.48: with food only (use.js) the places, exercises, days and workouts of the gym are not found
  const gymOn = () => !window.Use || window.Use.gym();
  const GYM_DEST = new Set(['Library', 'Start a workout', 'New day', 'Recovery', 'Muscles', 'Records', 'Strength level', 'Balance', 'This month', 'Year in review', 'Badges', 'Readiness', 'Weekly goal', 'Build me a workout', 'Programs', 'My gym',
    'Your weekly sets per body part', 'Week recap', 'Try a week', 'Soreness for each part', 'Import a program', 'Type a workout', 'Share days', 'Add shared days', 'Forgot to log? Ask my watch', 'Next milestones', 'Your year, wrapped', 'Harder bodyweight moves', 'Start next time from this workout’s numbers']);
  let q = '', more = {}, hits = [], setIdx = null, wantFocus = false;
  // 1.66: the new look (nav166.js): one box for searching and asking, line icons, the days on the Workouts page
  const N6 = window.N166 && window.N166.on() ? window.N166 : null, askOn = () => !!(N6 && window.Ask && window.Ask.ON && window.Ask.ON());
  const daysRoot = () => A.setRoot(N6 ? 'workouts' : 'days');

  // how well the typed words match a name (and its extra words): 0 = not at all
  const forms = t => { const L = [t]; if ((t.length > 3 || t === 'ups') && /[^s]s$/.test(t)) L.push(t.slice(0, -1)); if (t.length > 4 && /(?:ss|x|ch|sh)es$/.test(t)) L.push(t.slice(0, -2)); if (t.length > 4 && /[^aeiou]ies$/.test(t)) L.push(t.slice(0, -3) + 'y'); return L; };          // 1.79: "push ups", "bench presses", "crunches", "flies"
  function score(toks, name, extra) {
    const n = fold(name), nw = n.split(' '), xw = extra ? fold(extra).split(' ') : [];
    let sc = 0;
    for (const t0 of toks) {
      let hit = 0;
      for (const t of forms(t0)) {          // 1.37 (19): "workouts" finds "workout"
        const v = nw.some(w => w.startsWith(t)) ? (nw[0].startsWith(t) ? 12 : 8) : t.length >= 3 && n.includes(t) ? 5 : xw.some(w => w.startsWith(t)) ? 3 : t.length >= 4 && xw.some(w => w.includes(t)) ? 1 : 0;
        if (v > hit) hit = v;
      }
      if (!hit) return 0;
      sc += hit;
    }
    const all = toks.join(' ');
    if (n === all) sc += 20; else if (n.startsWith(all)) sc += 10;
    return sc;
  }

  // 1.37 (19): questions as people type them. "how do i back up" found "Moving a set up or down"; "change weight unit", "back up my
  // data" found nothing; "dark mode", "add sleep", "remind me", "delete a workout" only foods. The little words are left out, a few
  // phrases are said the app's way, and a word like "change" or "add" in front no longer hides the thing it is about
  const STOP = new Set('how do does did i im ive my me can could to a an the is are am was what whats where when why which please want wanna would should will there of in on for with it its this that your you u'.split(' '));
  const VERB = new Set('add log change edit set turn make create use show open view see check put update switch get find'.split(' '));
  const PHRASE = [[/\bback up\b/g, 'backup'], [/\b(dark|night) mode\b/g, 'dark theme'], [/\blight mode\b/g, 'light theme'], [/\b(pounds|lbs)\b/g, 'lb'], [/\b(kilos|kilograms)\b/g, 'kg'],
    [/\bsign in\b/g, 'signin'], [/\blog in\b/g, 'signin'], [/\bwork out\b/g, 'workout']];
  function tokensOf(text) {
    let t = fold(text); for (const [re, to] of PHRASE) t = t.replace(re, to);
    const all = t.replace(/\bsignin\b/g, 'sign in').split(' ').filter(Boolean), keep = all.filter(w => !STOP.has(w));
    return keep.length ? keep : all;
  }

  // ---------------- places in the app ----------------
  const root = r => () => A.setRoot(r);
  const page = (r, v, p) => () => A.reset(N6 && r === 'days' ? 'workouts' : r, v, p);          // 1.66: the builder, the programs and the gym belong to Workouts
  const quick = to => () => ACT.quickGo({ dataset: { to } });
  const foodTab = fn => () => { ACT.openCalories(); setTimeout(fn, 40); };
  // [icon, title, more words to find it by, what it does, shown when]
  const DEST = [
    // 1.51
    ['💬', 'Ask', 'ask a question assistant ai chat how is my going what can i do for what should i whole log how many how often when did i total count look up lookup', () => ACT.askOpen && ACT.askOpen(), () => !!(window.Ask && window.Ask.ON())],
    ['🕒', 'Eating pattern', 'meal times when i eat first meal last meal snacks timing spread across the day pattern', () => A.go('eatPattern'), () => calOn() && !!A.VIEWS.eatPattern && !!(window.Food && window.Food.TON && window.Food.TON())],
    ['🔔', 'Notifications', 'notification morning afternoon evening meal reminder reminders remind me brief wrap up alerts time bell turn on fresh words wording different each day', () => A.go('setPage', { p: 'notifs' }), () => !!(window.Native && window.Native.notifPage && window.Native.notifPage())],
    ['ℹ️', 'Help make GymDay better', 'problem reports bug error crash send share corrections meal reads privacy', () => A.go('setPage', { p: 'about' }), () => !!(window.Better178 && window.Better178.about())],          // 1.78 (105, 114)
    ['🎉', 'Fun mode', 'colour color theme picker wheel palette sunset lava mint ocean grape gold sounds companion mascot quest levels stickers lively kids', () => A.go('fun', {}), () => !!window.Fun178],
    ['🎨', 'A colour for each workout day', 'color dot calendar day label', () => A.go('funDays', {}), () => !!window.Fun178 && window.Fun178.on() && window.Store.data.days.length > 0],
    ['🌱', 'Your level and your plant', 'points level grow rank xp', () => A.go('level8', {}), () => !!window.Fun178 && window.Fun178.on()],
    ['📱', 'App icon', 'change icon home screen colour color', () => A.go('fun', {}), () => !!window.Fun178 && window.Store.isAndroid],
    ['📱', 'Widgets and shortcuts', 'widget widgets home screen lock screen tile tiles quick settings control center shortcut shortcuts icon long press add ring streak week food recovery', () => ACT.widgetsOpen(), () => !!(window.Widgets179 && window.Widgets179.can())],          // 1.79 (11)
    ['👥', 'Notifications from clubs', 'push message chat comment plan work in silent mute quiet club tell me', () => A.go('setPage', { p: 'notifs' }), () => !!(window.Push178 && window.Push178.card())],          // 1.78 (18)
    ['◎', 'Today', 'home dashboard rings summary start page', root('days')],
    ['🍽', 'Food', 'calories eaten meals breakfast lunch dinner snacks log diet', () => ACT.openCalories(), calOn],
    ['📚', 'Library', 'exercises list all movements', root('library')],
    ['👥', 'Clubs', 'friends club mates join code leaderboard most improved board challenge idea this week idea', root('clubs')],
    // 1.71
    ['📣', 'Your trainer', 'hire a trainer mode personal coach make me a plan week workouts what should i do today schedule', () => { A.setRoot('workouts'); ACT.trOpen(); }, () => !!window.Trainer171 && (!window.Use || window.Use.gym())],
    ['📷', 'Posts', 'photos pictures club mates feed wall likes comments newest', () => { if (window.Posts171) window.Posts171.show('posts'); A.setRoot('clubs'); }, () => !!window.Posts171 && window.Posts171.on()],
    ['📷', 'Share a workout with my clubs', 'post photo picture workout club friends words', () => { A.setRoot('clubs'); ACT.poNew({ dataset: {} }); }, () => !!window.Posts171 && window.Posts171.on() && window.Posts171.inClub()],
    ['🐘', 'Lifted so far', 'elephant truck whale rocket jcb train titanic eiffel tower real life total weight lifted ever lifetime everything', () => { A.setRoot('history'); A.go('lifted'); }, () => !!window.Lifted171 && (!window.Use || window.Use.gym())],
    ['🍚', 'Eaten so far', 'food weight eaten real life elephant sack of rice goat counts how many eggs idlis litres of milk biryani last 30 days protein fibre total ever', () => { A.setRoot('history'); A.go('eaten'); }, () => !!window.Real172 && window.Real172.on()],          // 1.72
    ['👁', 'What my clubs see', 'share full workouts summary everything nothing privacy club mates see weights sets records show hide', () => { window.Share172.ask(); }, () => !!window.Share172 && window.Share172.on()],
    ['📊', 'History', 'past workouts log calendar progress', root('history')],
    ['⚙️', 'Settings', 'options preferences', root('settings')],
    ['▶', 'Start a workout', 'begin train gym session next day', quick('workout')],
    ['＋', 'New day', 'create make a workout day routine split', () => { daysRoot(); ACT.newDay(); }],
    ['🍽', 'Add food', 'log eat meal search food calories', quick('food'), calOn],
    ['📷', 'Meal photo', 'camera picture snap plate photo of food', quick('photo'), calOn],
    ['▥', 'Scan a barcode', 'packet packaged label scanner', quick('scan'), calOn],
    ['📷', 'Read a packet’s label', 'nutrition facts table numbers photo camera offline without internet quick add', foodTab(() => ACT.kcOwn()), () => calOn() && !!window.Read178 && window.Read178.can()],          // 1.78 (93)
    ['🍴', 'Eating out', 'restaurant menu cafe takeaway swiggy zomato dish', quick('out'), () => calOn() && window.__calm === false],
    ['✍', 'Type or say a meal', 'type say speak meal ai read words what i ate restaurant canteen hotel', quick('type'), () => calOn() && window.__calm !== false],
    ['🥗', 'Healthy check', 'healthy unhealthy junk marks green amber red avoid list summary sugar processed limit', foodTab(() => ACT.hlOpen && ACT.hlOpen()), () => calOn() && !!window.Healthy && window.Healthy.on()],
    ['🍽', 'Your food patterns', 'food patterns habits most often eat protein comes from goes with together', foodTab(() => ACT.foodPattern && ACT.foodPattern()), () => calOn() && !!window.Food175 && window.Food175.on()],          // 1.75
    ['🧠', 'What GymDay remembers', 'memory remembers usual foods often jam pack scan picture sizes answers oil sugar forget ai meal read', foodTab(() => ACT.rdMemOpen && ACT.rdMemOpen()), () => calOn() && !!window.Read && window.__calm !== false],
    ['★', 'Favourite foods', 'favorite favorites favourites star starred saved one tap', foodTab(() => ACT.kcFavList && ACT.kcFavList()), () => calOn() && !!ACT.kcFavList && window.__calm !== false],          // 1.47.1 (12)
    ['🏃', 'Add an activity', 'sport walk run swim cycle cricket football badminton yoga steps burnt cardio manual', quick('activity'), calOn],
    ['👟', 'Steps', 'steps walked today step count type my steps pedometer walking 10000', () => ACT.owSteps && ACT.owSteps(), () => !!window.Own180 && calOn()],          // 1.80
    ['🔥', 'Calories burnt', 'burn everyday resting workouts watch active', foodTab(() => ACT.kcBurntWhy && ACT.kcBurntWhy()), calOn],
    ['🎯', 'Daily target', 'calorie goal gain lose cut bulk maintain keep weight plan protein target', foodTab(() => ACT.kcPlan && ACT.kcPlan()), calOn],
    ['🙂', 'About me', 'height age sex activity level body details', foodTab(() => ACT.kcMe && ACT.kcMe()), calOn],
    ['💊', 'Supplements', 'creatine whey protein powder vitamins tablets ors electrolyte caffeine', () => A.reset('calories', 'supps', { day: window.Supps.today() }), () => calOn() && !!window.Supps],
    ['🥦', 'Vitamins & minerals', 'micros iron calcium b12 vitamin d sodium salt potassium zinc magnesium', () => { A.setRoot('calories'); ACT.spMicro(); }, () => calOn() && !!window.Supps && !!ACT.spMicro],
    ['⚖', 'Body weight', 'weigh scale kg weight log add chart trend weigh in', quick('weight')],
    ['📏', 'Measurements', 'waist chest arms thighs tape body fat', page('history', 'measure')],
    ['😴', 'Sleep & heart', 'sleep resting heart rate hrv blood oxygen spo2 breathing bedtime wake night add log last night hours', quick('sleep'), recOn],
    ['🔋', 'Recovery', 'rest sore fresh tired muscles ready', page('history', 'recovery'), recOn],
    ['💪', 'Muscles', 'sets per muscle body map volume weekly balance my week lagging behind', page('history', 'muscles')],
    ['🏆', 'Records', 'personal best pr max heaviest 1rm milestones milestone ladder round number every exercise all weights', page('history', 'records')],
    ['🐘', 'Your shelf', 'real life things shelf collection every workout car tiger elephant camel what my workouts were', () => { A.setRoot('history'); A.go('shelf'); }, () => !!window.Lifted177 && window.Lifted171.on() && (!window.Use || window.Use.gym())],          // 1.77
    ['🏅', 'Before GymDay', 'old records past best before the app previous totals workouts done earlier heaviest lift farthest run fastest 5 km 5k import history count it in', page('history', 'before'), () => !!window.Own180 && (!window.Use || window.Use.gym())],          // 1.80
    ['📱', 'Cards or lists', 'cards list swipe swiping scroll reels feed one thing at a time big numbers large one set on each screen simple view layout how pages look whole page old page back', () => ACT.lkOpen && ACT.lkOpen(), () => !!window.Look181],          // 1.81
    ['📈', 'Strength level', 'beginner intermediate advanced standards how strong', page('history', 'strength')],
    ['⚖️', 'Balance', 'push pull ratio front back upper lower', page('history', 'balance')],
    ['📊', 'Eaten and burnt', 'graph chart calories in and out deficit surplus burned against eaten each day week by week target difference', () => { A.setRoot('calories'); A.go('calories', { part: 'more' }); }, () => !!window.Graph172 && window.Graph172.on() && !!window.Calories && window.Calories.on()],          // 1.72
    ['📊', 'Insights', 'charts graphs days side by side week month trends sleep training steps eaten daily insights last 7 30 days 5 weeks week by week axis', () => ACT.diOpen && ACT.diOpen(), () => !!ACT.diOpen],
    ['⌚', 'Sleep from your watch', 'sleep watch import bring in last night health connect apple health screenshot oneplus samsung noise boat fire-boltt', () => ACT.sleepWatch && ACT.sleepWatch(), () => !!ACT.sleepWatch && wOn()],
    ['🗓', 'Today’s page', 'day page summary the day in short insights today workout sleep food charts', () => window.Daily && window.Daily.openDay(Date.now()), () => !!window.Daily],
    ['🗓', 'This month', 'recap summary month compare last month against versus share picture card', page('history', 'recap')],
    ['📅', 'Day by day', 'day by day every day in one sentence yesterday summed up diary journal what did i do that day history of days log short line', () => ACT.dlOpen && ACT.dlOpen(), () => !!window.Dayline178],          // 1.78 (97)
    ['📋', 'Week recap', 'week in review recap last week summary new bests skipped muscles one thing for next week share to a club arrows against the week before', () => { A.setRoot('history'); if (ACT.weekRecapOpen) ACT.weekRecapOpen(); }, () => !!window.WeekRecap && !!ACT.weekRecapOpen],
    ['🗓', 'Try a week', 'plan the week lay out days monday sunday swap days how rested sets a week simulate schedule before saving', () => { A.setRoot('history'); if (ACT.weekSimOpen) ACT.weekSimOpen(); }, () => !!window.WeekSim && !!ACT.weekSimOpen],
    ['📅', 'Year in review', 'year heatmap heat map calendar total every day trained food logged', page('history', 'year')],
    ['🎖', 'Badges', 'achievements awards streak medals', page('history', 'badges')],
    ['🌐', 'A restaurant’s menu from the web', 'menu restaurant cafe starbucks eating out order size milk extras customise customize web search', foodTab(() => ACT.kcMenu && ACT.kcMenu()), () => calOn() && !!ACT.kcMenu && window.__calm === false],
    ['📷', 'What can I make?', 'fridge shelf photo cook dishes ideas ingredients what to make', () => ACT.kcFridgeStart(), () => calOn() && !!ACT.kcFridgeStart],
    ['🥚', 'Protein per meal', 'protein breakfast lunch dinner light meal spread which meal', () => ACT.kcProteinMeals(), () => calOn() && !!ACT.kcProteinMeals],
    ['📋', 'Recipe from a photo or text', 'recipe paste cookbook screenshot ingredients read my recipes', foodTab(() => { if (ACT.kcAdd) ACT.kcAdd(); setTimeout(() => ACT.kcRecipeTab && ACT.kcRecipeTab(), 80); }), () => calOn() && !!ACT.kcRecipeTab],
    ['🤔', 'What should I eat now?', 'suggest food hungry what to eat protein left calories left ideas', () => ACT.kcWhatNow(), () => calOn() && !!ACT.kcWhatNow],
    ['🥣', 'My bowl, glass and spoon', 'katori cup tablespoon teaspoon size measure portion utensil ml', foodTab(() => ACT.kcMine && ACT.kcMine()), () => calOn() && !!ACT.kcMine],
    ['🔋', 'Readiness', 'ready score go heavy lighter rest today how recovered', () => { A.setRoot('days'); if (window.Ready && window.Ready.readiness()) ACT.readyOpen(); else ACT.openRecovery(); }, () => recOn() && !!ACT.readyOpen],
    ['🎯', 'Goal weight', 'target weight when will i reach date pace', page('history', 'body')],
    ['🔎', 'Patterns', 'insights trends habits weekend protein stuck goal date when will i reach something changed shift sleeping less sleeping more steps down training more resting heart rate up since about', page('history', 'patterns'), () => !!VIEWS.patterns],
    ['🔥', 'Weekly goal', 'streak workouts a week target', () => { A.setRoot('days'); ACT.goalEdit(); }],
    ['🤖', 'Build me a workout', 'trainer generate plan ai suggest', page('days', 'builder'), trainerOn],
    ['📋', 'Programs', 'trainer program weeks ppl 5x5 routine plan', page('days', 'programs'), () => !!N6 || trainerOn()],
    ['🏠', 'My gym', 'equipment machines home gym what i have missing machine not there piece by piece', page('days', 'gym'), () => !!window.Gear179 || trainerOn()],
    ['✨', 'Everything GymDay can do', 'features list never used what can it do all functions tour discover tips tricks hidden', () => ACT.usesOpen(), () => !!window.Uses179],          // 1.79 (2)
    ['🏋️', 'Exercises by equipment', 'machine cable bar bench picture pictures what can i do with this which equipment kettlebell rings sled', () => { A.setRoot('library'); if (ACT.libView) ACT.libView({ dataset: { v: 'all' } }); setTimeout(() => ACT.r9Equip && ACT.r9Equip(), 60); }, () => !!window.Gear179],
    ['⇅', 'Arrange your Today page', 'order cards hide reorder today home page layout move', () => { A.setRoot('days'); setTimeout(() => A.ACT.homeArrange(), 60); }],
    ['🎯', 'Your weekly sets per body part', 'targets sets per muscle week goal volume balance', () => { A.setRoot('history'); A.go('muscles'); setTimeout(() => A.ACT.setsGoalOpen(), 60); }],
    ['🌙', 'Evening wrap-up', 'notification night 9 pm summary reminder log food', page('settings', 'setPage', { p: 'extras' })],
    ['🩹', 'Soreness for each part', 'sore soreness doms aching muscle head part long head upper chest each part how sore', page('settings', 'setPage', { p: 'extras' })],
    ['🧂', 'How was it made? (meal photos)', 'oil butter ghee salt pepper sugar jaggery honey milk sauce mayo cheese cream cooked estimate meal photo questions', page('settings', 'setPage', { p: window.__calm === false ? 'extras' : 'food' }), () => !!window.Cook],
    ['🧾', 'Order screenshot', 'swiggy zomato bill delivery order ordered in restaurant food screenshot log items', () => { A.setRoot('calories'); setTimeout(() => ACT.kcPhoto(), 250); }, () => !!window.Order174 && !!ACT.kcPhoto],
    ['⚖', 'Which pack is better?', 'compare two packs packets labels nutrition protein sugar salt per 100 g healthier biscuits noodles chips', () => { A.setRoot('calories'); ACT.packCmp(); }, () => !!ACT.packCmp],
    ['🔗', 'Recipe from a link', 'youtube instagram recipe link url website import recipe', () => { A.setRoot('days'); if (ACT.kcAddHome) { ACT.kcAddHome(); setTimeout(() => ACT.kcRecipeLink(), 80); } }, () => !!ACT.kcRecipeLink],
    ['📤', 'Share days', 'share send days workout plan split link club mates friend code', () => { daysRoot(); ACT.daysShare(); }, () => !!ACT.daysShare && !!S.data.days.length],
    ['📥', 'Add shared days', 'add shared days link code someone sent friend club mate received import', () => { daysRoot(); ACT.daysAddCode(); }, () => !!ACT.daysAddCode],
    ['⌨️', 'Type a workout', 'type sets write text quick fast log workout reps weight 60 x 8', () => { daysRoot(); ACT.tyWork(); }, () => !!ACT.tyWork && !!window.Typed175 && window.Typed175.on()],          // 1.75
    ['📷', 'Import a program', 'program photo whiteboard plan paste text routine days import split', () => { daysRoot(); ACT.progImport(); }, () => !!ACT.progImport],
    ['⌚', 'Forgot to log? Ask my watch', 'missed workout watch recorded gym session estimate health connect forgot log', page('settings', 'setPage', { p: 'extras' }), () => !!window.Missed && wOn()],
    ['🎯', 'Next milestones', 'milestone round number goal next weight records main lifts how close', page('history', 'records')],
    ['🎁', 'Your year, wrapped', 'wrapped year review story share 2026 recap december', () => { A.setRoot('days'); ACT.wrapOpen(); }, () => !!ACT.wrapOpen],
    ['💪', 'Harder bodyweight moves', 'push up progression knee decline archer dips pull up chin up inverted row harder trainer', page('settings', 'setPage', { p: 'extras' }), trainerOn],
    ['👤', 'Account', 'sign out delete my account name profile picture club mates see share sync now saving blocked people unblock report reports club rules', page('settings', 'setPage', { p: 'account' }), () => !!(window.Cloud && window.Cloud.configured && window.Cloud.signedIn())],
    ['🍽', 'Share my food with my clubs', 'share food meals club mates see friends food challenge board stop sharing privacy what they see my food', page('settings', 'setPage', { p: 'account' }), () => !!(window.ClubFood && window.__calm !== false && window.Cloud && window.Cloud.configured && window.Cloud.signedIn() && (!window.Use || window.Use.food()))],
    ['🥗', 'Food challenges in my clubs', 'food challenge club log every day protein healthy junk board meals friends ate share', page('clubs'), () => !!(window.ClubFood && window.__calm !== false && window.Cloud && window.Cloud.configured && window.Cloud.signedIn() && (!window.Use || window.Use.food()))],
    ['💾', 'Backup & export', 'save restore import export spreadsheet csv file delete all data', page('settings', 'setPage', { p: 'data' })],
    ['⌚', 'I have a smartwatch or band', 'watch smartwatch band no watch hide turn off switch heart rate sleep from watch health connect apple health', page('settings')],
    ['🔁', 'Start next time from this workout’s numbers', 'save numbers next time starting point ask before saving keep weights always ask me question', page('settings')],          // 1.36 (14)
    ['⌚', 'Watch & Health Connect', 'health connect smartwatch heart rate steps noise fitbit samsung sync sleep automatic garmin zepp', page('settings', 'setPage', { p: 'health' }), () => !!(window.Health && window.Health.settingsCard && window.Health.settingsCard())],
    ['🗑', 'Recently deleted', 'bin trash restore undo deleted removed bring back recover put back', () => ACT.binOpen(), () => !!ACT.binOpen],
    ['📱', 'Check this phone', 'slow crash crashes problem fault error bug wrong not working stuck freezes speed fast smooth animation moving figure report notes send gymday check phone', () => ACT.checkOpen && ACT.checkOpen(), () => !!(window.Check168 && window.Check168.on())],          // 1.68
    ['🐘', 'Real-life comparisons', 'elephant idli parotta dosa truck switch off compare with real things', page('settings', 'setPage', { p: 'extras' }), () => !!window.Lifted171],
    ['✨', 'More features', 'switches options schedule plans alerts number pad trainer mode voice', page('settings', 'setPage', { p: 'extras' })],
    ['ⓘ', 'About GymDay', 'version credits tour', page('settings', 'setPage', { p: 'about' })],
    ['📚', 'Health sources', 'source sources citation citations reference references medical health doctor advice who cdc nih icmr nin study studies science where numbers come from link links', () => ACT.srcAll(), () => !!(window.Src170 && window.Src170.on())],          // 1.70
    ['?', 'Help & tips', 'how to guide questions faq explain', page('settings', 'help')],
    ['📄', 'One-page report (PDF)', 'report pdf print coach doctor parents summary week month share', () => ACT.reportOpen()],          // 1.33 (50)
    ['✉', 'Send feedback', 'feedback idea problem bug report email contact support suggestion', () => ACT.feedback()],          // 1.33 (49)
    ['🆕', 'What\'s new', 'update changes new features version', () => ACT.whatsNew && ACT.whatsNew(), () => !!ACT.whatsNew],
  ];

  // 1.66: the tab says Progress now, the days have a page of their own, and each place has a line icon
  const LINE = {};
  if (N6) {
    const hi = DEST.find(d => d[1] === 'History'); if (hi) { hi[1] = 'Progress'; hi[2] += ' history'; }
    DEST.splice(DEST.findIndex(d => d[1] === 'Library'), 0, ['🗓', 'Workouts', 'my days list split routine start edit train gym', root('workouts')]); GYM_DEST.add('Workouts');
    const byIcon = { chat: 'Ask|Send feedback', clock: 'Eating pattern|Forgot to log? Ask my watch', bell: 'Notifications|Notifications from clubs|Evening wrap-up', today: 'Today|Arrange your Today page', food: 'Food|Add food|Eating out|What should I eat now?', dumbbell: 'Workouts|Strength level', book: 'Library',
      users: 'Clubs', chart: 'Progress|Protein per meal|Your food patterns', gear: 'Settings|More features', play: 'Start a workout', plus: 'New day', camera: 'Meal photo|What can I make?|Import a program', barcode: 'Scan a barcode', edit: 'Type or say a meal|Type a workout', leaf: 'Healthy check|Vitamins & minerals',
      note: 'What GymDay remembers|Recipe from a photo or text|One-page report (PDF)', heart: 'Favourite foods', walk: 'Add an activity', flame: 'Calories burnt|Weekly goal', target: 'Daily target|Goal weight|Your weekly sets per body part|Next milestones', user: 'About me|Account', pill: 'Supplements',
      scale: 'Body weight', ruler: 'Measurements', moon: 'Sleep & heart|Sleep from your watch', bolt: 'Recovery|Readiness', body: 'Muscles|Soreness for each part|Harder bodyweight moves', trophy: 'Records|Food challenges in my clubs', swap: 'Balance|Which pack is better?', spark: 'Insights|Patterns',
      phone: 'Widgets and shortcuts|Check this phone|App icon', calendar: 'Today’s page|This month|Week recap|Try a week|Year in review', medal: 'Badges', globe: 'A restaurant’s menu from the web', drop: 'My bowl, glass and spoon|How was it made? (meal photos)', wand: 'Build me a workout', list: 'Programs', house: 'My gym', bag: 'Order screenshot',
      link: 'Recipe from a link', share: 'Share days|Share my food with my clubs', down: 'Add shared days|Backup & export', gift: 'Your year, wrapped', watch: 'I have a smartwatch or band|Watch & Health Connect', copy: 'Start next time from this workout’s numbers', trash: 'Recently deleted', info: 'About GymDay', help: 'Help & tips', news: 'What\'s new' };
    Object.keys(byIcon).forEach(k => byIcon[k].split('|').forEach(t => { LINE[t] = k; }));
  }
  const goIcon = d => (N6 ? N6.ic(LINE[d[1]] || 'chevR', 22, 1.9) : d[0]), kindIcon = (line, old) => (N6 ? N6.ic(line, 22, 1.9) : old);

  // ---------------- every settings row, read off the settings pages themselves so it never goes stale ----------------
  // 1.37 (19): other words people use for a few of them
  const SET_ALIAS = { 'Weight unit': 'kg lb units kilos pounds', Theme: 'dark light mode night colours colors', 'Text size': 'font bigger smaller large letters', 'Gym reminders': 'remind notification alarm alert',
    'Each set records': 'reps track reps weight only', 'Weekly goal': 'workouts a week target streak', 'Favourite foods': 'favorite favorites star starred saved', 'Keep the screen on': 'stay awake sleep lock dim goes off timeout battery',
    'Pure black': 'dark blue black oled amoled battery background colour color', 'One-rep maxes': '1rm orm rm one rep max maximum strongest test attempt pr', 'Ask before every change': 'do it for me confirm confirmation permission undo ai', 'Stop listening by itself': 'voice speech microphone pause silence speak talk mic', 'Height unit': 'cm centimetres feet inches ft tall', 'Your details': 'about me profile age birth month born height weight sex gender goal diet' };          // 1.47.1 (12): the US spelling
  const rowTitle = el => { const g = el.cloneNode(true); g.querySelectorAll('.xs, select, input, button, .chev').forEach(x => x.remove()); return g.textContent.replace(/\s+/g, ' ').trim(); };
  const KIND = { row: '.row > .grow, .field > .lbl, .field > label', btn: 'button.btn', h3: '.card > h3' };
  function settingsIndex() {
    if (setIdx) return setIdx;
    const out = [], seen = new Set(), box = document.createElement('div');
    const scan = (html, p, where) => {
      box.innerHTML = html;
      Object.keys(KIND).forEach(kind => box.querySelectorAll(KIND[kind]).forEach(g => {
        const t = rowTitle(g), x = kind === 'row' ? g.querySelector('.xs') : null, d = x ? x.textContent.replace(/\s+/g, ' ').trim() : '';
        if (!t || t.length > 70 || seen.has(t) || /^(GymDay \d|Credits$)/.test(t) || (kind === 'btn' && !/\s/.test(t))) return;      // one-word buttons (Open, Change) say nothing by themselves
        seen.add(t); out.push({ t, d, p, where, kind });
      }));
    };
    try { scan(VIEWS.settings.html(), '', 'Settings'); } catch (e) { /* a page that can't be drawn right now is skipped */ }
    [['account', 'Account'], ['extras', 'More features']].concat(window.__calm !== false ? [['food', 'Food']] : []).concat([['health', 'Watch & Health Connect'], ['data', 'Backup & export'], ['about', 'About GymDay']]).forEach(([p, nm]) => { try { scan(VIEWS.setPage.html({ p }), p, 'Settings → ' + nm); } catch (e) { /* skipped */ } });
    return (setIdx = out);
  }
  function openSetting(i) {
    const s = settingsIndex()[i]; if (!s) return;
    if (s.p) A.reset('settings', 'setPage', { p: s.p }); else A.setRoot('settings');
    setTimeout(() => {
      const el = $$(KIND[s.kind].split(', ').map(k => '#view ' + k).join(', ')).find(g => rowTitle(g) === s.t); if (!el) return;
      const row = s.kind === 'row' ? el.closest('.row, .field') || el : el;
      row.scrollIntoView({ block: 'center' }); row.classList.add('find-flash'); setTimeout(() => row.classList.remove('find-flash'), 2200);
    }, 60);
  }

  // ---------------- searching ----------------
  const N = { go: 4, set: 4, ex: 5, food: 5, day: 3, wo: 4, help: 4 };
  function search(text) {
    const toks = tokensOf(text), out = { go: [], set: [], ex: [], food: [], day: [], wo: [], help: [] };
    if (!toks.length) return out;
    const NUM = /^\s*\d+(?:[.,]\d+)?\s*(?:x|×|reps?|sets?|kgs?|lbs?|km|mins?|minutes?|hours?|h)?\s+(?=\D)/i, xt = NUM.test(text) ? tokensOf(text.replace(NUM, '')) : null;          // 1.79: "10 push ups"
    const bare = toks.filter(w => !VERB.has(w)), also = bare.length && bare.length < toks.length ? bare : null;          // "change weight unit": "weight unit" too
    const best = (name, extra) => { const a = score(toks, name, extra), b = also ? score(also, name, extra) : 0; return a ? a + (also ? 50 : 0) : b ? Math.max(1, b - 6) : 0; };
    out.sentence = !!also || toks.length < fold(text).split(' ').filter(Boolean).length;          // typed as a question: answers first
    const gy = gymOn();
    DEST.forEach((d, i) => { if (d[4] && !d[4]()) return; if (!gy && GYM_DEST.has(d[1])) return; const sc = best(d[1], d[2]); if (sc) out.go.push({ sc, i }); });
    settingsIndex().forEach((s, i) => { const sc = best(s.t, s.d + ' ' + (SET_ALIAS[s.t] || '')); if (sc) out.set.push({ sc, i }); });
    const xd = id => D.ex[id] || {};
    if (gy) S.allExercises().forEach(e => { if (xd(e.id).hide) return; const more = (e.aka || []).join(' ') + ' ' + e.primary.join(' ') + ' ' + (e.secondary || []).join(' ') + ' ' + e.group + ' ' + e.equip, sc = score(toks, e.name, more) || (xt && xt.length ? score(xt, e.name, more) : 0); if (sc) out.ex.push({ sc: sc + (xd(e.id).fav ? 2 : 0) + (xd(e.id).max ? 1 : 0), e }); });
    if (gy) D.days.forEach(d => { const sc = score(toks, d.name, d.items.map(it => (S.getEx(it.ex) || {}).name || '').join(' ')); if (sc) out.day.push({ sc, d }); });
    if (gy) D.sessions.forEach(s => { const sc = score(toks, s.dayName, s.items.filter(it => !it.skipped).map(it => (S.getEx(it.ex) || {}).name || '').join(' ')); if (sc) out.wo.push({ sc: 1, s }); });      // newest first, as they are kept
    ((window.Help || {}).HELP || []).forEach(([id, ic, title, qs]) => qs.forEach(([qq, a], i) => { if (window.Help.shown && !window.Help.shown(id, i)) return; const sc = best(qq, a + ' ' + title); if (sc) out.help.push({ sc, id, i, q: window.__calm === false ? qq : String(qq).replace(/\s*\(1\.\d+(?:\.\d+)?(?:,\s*([^)]*))?\)\s*$/, (m, g) => (g ? ` (${g})` : '')), ic }); }));          // 1.35.2: no version number in the title
    ['go', 'set', 'ex', 'day', 'help'].forEach(k => out[k].sort((a, b) => b.sc - a.sc));
    return out;
  }
  const item = (act, data, ic, name, sub) => `<div class="list-item tap find-it" data-act="${act}" ${data}><span class="find-ic" aria-hidden="true">${ic}</span><div class="grow" style="min-width:0"><div class="small ellipsis" style="font-weight:600">${name}</div>${sub ? `<div class="xs muted ellipsis">${sub}</div>` : ''}</div><span class="chev">›</span></div>`;
  function group(key, title, rows, total) {
    if (!rows.length) return '';
    const n = more[key] ? rows.length : Math.min(rows.length, N[key]);
    return `<div class="sec-h find-h"><span>${title}</span><span class="sec-n">${total == null ? rows.length : total}</span></div><div class="card find-g" data-g="${key}">${rows.slice(0, n).join('')}${rows.length > n ? `<button class="btn ghost block find-more" data-act="findMore" data-g="${key}">Show all ${rows.length}</button>` : ''}</div>`;
  }
  function resultsHtml() {
    const text = q.trim();
    if (!text) return startHtml();
    const r = search(text), F = window.Food;
    hits = r;
    const mk = t => (window.Mark ? window.Mark(t, text) : esc(t));          // 1.33: the letters typed, in bold
    let foods = [];
    if (calOn() && F && F.findRows) foods = F.findRows(text, more.food ? 40 : 12);
    const G = {
      go: () => group('go', 'Go to', r.go.map(x => { const d = DEST[x.i]; return item('findGo', `data-i="${x.i}"`, goIcon(d), mk(d[1]), ''); })),
      set: () => group('set', 'Settings', r.set.map(x => { const s = settingsIndex()[x.i]; return item('findSet', `data-i="${x.i}"`, kindIcon('gear', '⚙️'), mk(s.t), esc(s.where) + (s.d ? ' · ' + esc(s.d) : '')); })),
      help: () => group('help', 'Help', r.help.map(x => item('findHelp', `data-s="${x.id}" data-i="${x.i}"`, kindIcon('help', x.ic), mk(x.q), ''))),
    };
    // 1.37 (19): a question ("delete a workout") puts the best answers first, Help too, and foods after them
    const first = r.sentence ? ['go', 'set', 'help'].sort((a, b) => ((r[b][0] || {}).sc || 0) - ((r[a][0] || {}).sc || 0)) : ['go', 'set'];
    const h = askRow(text) + first.map(k => G[k]()).join('')
      + group('ex', 'Exercises', r.ex.map(x => item('findEx', `data-id="${esc(x.e.id)}"`, N6 && A.thumb ? A.thumb(x.e, 'find-th') : '🏋', mk(x.e.name), esc(x.e.group) + ' · ' + esc(x.e.equip))))
      + (foods.length ? group('food', 'Foods', foods) : calOn() && F && F.dbReady && !F.dbReady() ? `<div class="sec-h find-h"><span>Foods</span></div><p class="small muted" style="margin:0 4px 12px"><span class="kc-spin"></span> Opening the food list…</p>` : '')
      + group('day', 'Your days', r.day.map(x => item('findDay', `data-id="${esc(x.d.id)}"`, kindIcon('dumbbell', '🗓'), mk(x.d.name), `${x.d.items.length} exercise${x.d.items.length === 1 ? '' : 's'}`)))
      + group('wo', 'Past workouts', r.wo.map(x => item('openSession', `data-id="${esc(x.s.id)}"`, kindIcon('check', '✓'), esc(x.s.dayName), esc(A.fmtDate(x.s.start)))))
      + (r.sentence ? '' : G.help());
    const none = !h || (N6 && h === askRow(text));
    return none ? askRow(text) + `<div class="empty"><div class="big">${kindIcon('search', '🔍')}</div><p>Nothing matches “${esc(text)}”.</p><p class="small muted mt8">Try fewer letters, or another word: “sleep”, “backup”, “squat”, “dal”.</p></div>` : h;
  }
  // 1.66: the first row asks GymDay what was typed; Enter does the same when it reads as a question or something to do
  const DOES = /^(?:please |can you |could you )?(?:add|log|start|change|set|delete|remove|move|swap|rename|turn|switch|make|create|put|undo|skip|open)\b/i;
  const ASKS = /\?\s*$|^(?:how|what|when|why|which|who|where|is|are|am|was|were|do|does|did|can|could|should|will|would|has|have|tell|show me|compare|explain|suggest|give)\b/i;
  const doOn = () => askOn() && window.__v165 !== false && !!window.Agent && window.Agent.ON();
  const wordsIn = t => t.split(/\s+/).filter(Boolean).length;
  const modeFor = t => (doOn() && DOES.test(t) && wordsIn(t) >= 3 ? 'do' : 'ask');
  function askRow(text) {
    if (!askOn() || text.length < 2) return '';
    const act = modeFor(text) === 'do';
    return `<button type="button" class="card n-one n-askrow" data-act="findAsk"><span class="n-rowic">${N6.ic(act ? 'wand' : 'chat', 22, 1.9)}</span><span class="n-rowt"><span class="n-rown">${act ? 'Do it for me' : 'Ask GymDay'}</span><span class="n-rows ellipsis">“${esc(text)}”</span></span>${N6.ic('send', 20, 2, 'n-chev')}</button>`;
  }
  ACT.findAsk = () => { const t = q.trim(); if (!askOn() || t.length < 2) return; keep(); window.Ask.open(t.slice(0, 400), modeFor(t)); };
  ACT.findAskOpen = el => { if (askOn()) window.Ask.open('', el.dataset.m === 'do' ? 'do' : 'ask'); };
  const askStart = () => (askOn() ? `<div class="card n-rowsbox">${N6.row('findAskOpen', 'chat', 'Ask a question', 'About your training, your food or your sleep', { data: ' data-m="ask"' })}${doOn() ? N6.row('findAskOpen', 'wand', 'Do it for me', 'Say it or type it, and GymDay does it', { data: ' data-m="do"' }) : ''}</div>` : '');
  const START = ['Add food', 'Add an activity', 'Body weight', 'Sleep & heart', 'Records', 'Muscles', 'Daily target', 'Backup & export', 'Help & tips'];
  function startHtml() {
    const fs = (S.meta.finds || []).slice(0, 6);
    const tiles = START.map(t => DEST.findIndex(d => d[1] === t)).filter(i => i >= 0 && (!DEST[i][4] || DEST[i][4]()) && (gymOn() || !GYM_DEST.has(DEST[i][1])));
    return `${askStart()}${fs.length ? `<div class="sec-h find-h"><span>Recent</span><span class="seg"><button class="btn sm ghost" data-act="findForget">Clear</button></span></div><div class="chips find-rec">${fs.map(f => `<button class="chip" data-act="findAgain" data-q="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
      <div class="sec-h find-h"><span>Jump to</span></div><div class="card find-g">${tiles.map(i => item('findGo', `data-i="${i}"`, goIcon(DEST[i]), esc(DEST[i][1]), '')).join('')}</div>
      <p class="xs dim" style="text-align:center;margin-top:14px">Type anything: a food, an exercise, a setting, or a question like ${askOn() ? '“how is my bench press going?”' : '“how do I back up”'}.</p>`;
  }
  function paint() { const r = $('#findRes'); if (r) r.innerHTML = resultsHtml(); const c = $('#findClr'); if (c) c.classList.toggle('hidden', !q); }
  const keep = () => { const t = q.trim(); if (t.length < 2) return; const m = S.meta; m.finds = [t].concat((m.finds || []).filter(x => fold(x) !== fold(t))).slice(0, 6); if (S.saveMeta) S.saveMeta(); };

  VIEWS.find = {
    noNav: true,
    html() {
      return `<div class="top find-top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="search grow"><span class="ic" aria-hidden="true">⌕</span><input class="input" id="findQ" placeholder="${askOn() ? 'Ask GymDay or search' : 'Search everything'}" aria-label="${askOn() ? 'Ask GymDay or search foods, exercises, settings and help' : 'Search foods, exercises, settings and help'}" value="${esc(q)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button class="clr ${q ? '' : 'hidden'}" id="findClr" data-act="findClear" aria-label="Clear search">✕</button></div></div>
        <div id="findRes">${resultsHtml()}</div>`;
    },
    mount() {
      const i = $('#findQ'); if (!i) return;
      let tm = 0;
      i.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { q = i.value; more = {}; paint(); }, 90); });
      i.addEventListener('keydown', e => { if (e.key !== 'Enter') return; clearTimeout(tm); if (q !== i.value) { q = i.value; more = {}; paint(); } const t = q.trim(); if (askOn() && wordsIn(t) >= 3 && (ASKS.test(t) || modeFor(t) === 'do')) { e.preventDefault(); i.blur(); ACT.findAsk(); } else i.blur(); });          // 1.66: a question is asked, a name is searched
      if (wantFocus) { wantFocus = false; setTimeout(() => { try { i.focus(); } catch (e) { /* no keyboard */ } }, 60); }
      const F = window.Food;
      if (calOn() && F && F.loadDb && F.dbReady && !F.dbReady()) F.loadDb().then(() => { if ($('#findRes')) paint(); }).catch(() => {});
    },
    leave() { setIdx = null; }
  };
  ACT.findOpen = () => { if (A.top().name === 'find') return; q = ''; more = {}; setIdx = null; wantFocus = true; A.closeSheet(); A.go('find'); };
  ACT.findClear = () => { q = ''; more = {}; const i = $('#findQ'); if (i) { i.value = ''; i.focus(); } paint(); };
  ACT.findMore = el => { more[el.dataset.g] = true; paint(); };
  ACT.findAgain = el => { q = el.dataset.q || ''; more = {}; const i = $('#findQ'); if (i) i.value = q; paint(); };
  ACT.findForget = () => { S.meta.finds = []; if (S.saveMeta) S.saveMeta(); paint(); };
  ACT.findGo = el => { const d = DEST[+el.dataset.i]; if (!d) return; keep(); d[3](); };
  ACT.findSet = el => { keep(); openSetting(+el.dataset.i); };
  ACT.findEx = el => { keep(); A.go('exercise', { id: el.dataset.id }); };
  ACT.findDay = el => { keep(); A.go('day', { id: el.dataset.id }); };
  ACT.findHelp = el => { keep(); A.go('help', { s: el.dataset.s, i: +el.dataset.i }); };
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#findRes [data-act="kcPick"], #findRes [data-act="openSession"]'); if (t) keep(); }, true);

  window.Find = { search, score, DEST, settingsIndex, fold };
})();
