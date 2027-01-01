/* GymDay 1.22 · no doubts (guide.js): the 🔍 and ? at the top of every screen, how each number is worked out, and "What's new".
   - Top tools: a 🔍 (search everything, find.js) on the six tabs, and a ? on every screen: what the screen is for, in two
     lines, the numbers on it with how each is worked out, and a button to its Help topic.
   - Tap a number: stat tiles that did nothing when tapped now open their explanation (a small ⓘ marks them).
   - What's new: after an update, one sheet with what changed since the version this phone last opened, each with a
     "Show me" button. A fresh install is not shown it (the tour covers that). Kept in Store.meta.seenVer (this phone only).
   Tests switch the automatic sheet off with window.__tips = false. */
(function () {
  const A = window.App, S = window.Store;
  if (!A) return;
  const { $, $$, esc, ACT, VIEWS } = A, D = S.data;
  const st = () => D.settings;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const u = () => A.unit();
  const ROOTS = ['days', 'calories', 'library', 'workouts', 'clubs', 'history', 'settings'];
  const calOn = () => !!(window.Calories && window.Calories.on && window.Calories.on());

  // ---------------- what each screen is for: [icon, title, text, help topic] (the first-time tips cover the rest) ----------------
  const ABOUT = {
    workouts: ['🏋', 'Workouts', 'Your workout days, and the Library beside them. The next day is marked and its play button is lit; any day can be started. Tap a day to change its exercises, or hold it for its quick actions. New day, Programs and Share are under the list.', 'days'],
    days: ['◎', 'Today', 'Your day at a glance. The big ring is what you have eaten against today\'s target, with protein and what you burnt beside it. The small rings are last night\'s sleep, how recovered your muscles are and this week\'s workouts. Tap any of them to open what is behind it. Your workout days are below: Start ▶ begins one.', 'start'],
    badges: ['🎖', 'Badges', 'Each badge is earned by training: workouts done, weeks in a row, weight lifted and more. A badge you don\'t have yet shows what it takes and how far along you are.', 'progress'],
    balance: ['⚖️', 'Balance', 'Your last 4 weeks as pairs: pushing against pulling, upper body against legs, and so on. It says what to even out so nothing falls behind.', 'progress'],
    body: ['⚖', 'Body weight', 'Your weight over time. Add it whenever you weigh yourself; the chart and “Now” use the latest one, and so do your calorie numbers.', 'progress'],
    bodyPick: ['🧍', 'By body part', 'Tap a part of the body, front or back, to see the exercises that train it.', 'library'],
    builder: ['🤖', 'Build me a workout', 'Pick body parts and how long you have, and GymDay builds a workout from what your gym has. Pick nothing and it takes the muscles that are most rested.', 'days'],
    gym: ['🏠', 'My gym', 'Tick the equipment your gym has. The library and the workout builder then leave out what you can\'t do there.', 'library'],
    measure: ['📏', 'Measurements', 'Tape measurements over time: chest, waist, arms and more. Measure at the same spot, relaxed, at the same time of day. Only you see this.', 'progress'],
    micros: ['🥦', 'Vitamins and minerals', 'What your food and supplements gave you, against what you need each day. Look at one day or a 7-day average.', 'food'],
    muscles: ['💪', 'Muscles', 'How many working sets each body part got in a week, on the body map. Use ‹ › to look at other weeks.', 'progress'],
    programs: ['📋', 'Programs', 'Ready-made programs that run for a few weeks. Follow one and GymDay says which workout is next.', 'days'],
    recap: ['🗓', 'Your month', 'One month of training: workouts, time in the gym, sets and weight lifted, compared with the month before.', 'progress'],
    records: ['🏆', 'Records', 'Your best on every exercise: the heaviest weight, the strongest set and the most lifted in one workout. Tap an exercise to open it.', 'progress'],
    recovery: ['🔋', 'Recovery', 'How rested each muscle is, and last night\'s sleep and heart numbers at the top. Type them in or add a screenshot from your watch app.', 'progress'],
    sessionDetail: ['✓', 'A saved workout', 'Every set of one workout, its calories, and its heart rate if you added it. Tap Gym time to set how long it was and when. Edit changes anything else.', 'progress'],
    sessionEdit: ['✎', 'Editing a workout', 'Change the name, date, time and every set. It saves as you go, and only ticked sets count. Press and hold an exercise’s name and drag it to change the order.', 'progress'],
    setPage: ['⚙️', 'Settings', 'Switches for the parts of GymDay you want. Each row says what it does; nothing here deletes data except “Delete all my data”.', 'start'],
    strength: ['📈', 'Strength levels', 'Where your main lifts stand for your body weight, from Beginner upwards, and how far the next level is.', 'progress'],
    supps: ['💊', 'Supplements', 'What you take and when. Each one is counted on the days it is due, and its vitamins and minerals are added to your day.', 'food'],
    year: ['📅', 'Your year', 'The whole year: workouts each month, your best month, longest run of weeks, records and badges.', 'progress'],
    insights: ['📊', 'Insights', 'Your last 7 or 30 days, a day beside a day: a card with the day\'s numbers, then one chart for each thing GymDay tracks (sleep, training, food, steps, readiness, heart, body weight), then those days in a few sentences. Swipe the card for the day before or after, or slide a finger across the charts: the card and every chart show that day. Tap the card to open that day\'s own page. A chart only shows when those days have something for it.', 'progress'],
    dayx: ['🗓', 'A day', 'Everything about one day: the day in a few sentences, rings for your targets, then a card for each workout, your sleep the night before, food, movement, readiness and body weight. Swipe left or right, or use ‹ ›, for another day. Each card\'s button opens the page that has the details.', 'progress'],
    patterns: ['🔎', 'Patterns', 'Things in your own log that are easy to miss: what changes at weekends, lifts going up or stuck, sleep, body parts falling behind, and when you would reach your goals at your pace. Each needs enough days before it says anything; tap one for its numbers.', 'progress'],
    bin: ['🗑', 'Recently deleted', 'What you deleted on this phone in the last 30 days. Put back brings it back exactly as it was (photos are not kept). After 30 days it is gone for good.', 'data'],
    club: ['👥', 'A club', 'Workouts: what your club mates did this week. Food: the meals of those who share them, challenges and the board. You choose in Settings what they see of you.', 'clubs'],
    member: ['👤', 'A club mate', 'What this club mate shares with the club.', 'clubs'],
  };
  const ACCOUNT = ['👤', 'Account', 'Your name and picture, what your club mates see of your workouts and of your food, and where your data is saved. Sign out and Delete my account are at the bottom; both ask before they do anything.', 'clubs'];      // v1.26
  if (window.N166 && window.N166.on()) {          // 1.66: the new pages
    ABOUT.days = ['◎', 'Today', 'Your day at a glance. First your next workout, with the muscles it trains lit on the body. Then how ready you are, last night’s sleep and this week’s workouts: tap one to open what is behind it. Then your food today against your target, with what you burnt and your steps. Other cards show only when they have something to say; Arrange this page changes their order or hides them. The box at the bottom searches everything and answers questions, and + beside it adds food, your weight, sleep or an activity.', 'start'];
    ABOUT.day = ['✏️', 'A day', 'The exercises of this day, in order. Start workout begins it. Hold ≡ and drag to change the order; the three dots beside an exercise hold its sets and reps, how it is done, move up or down, and remove it. Rename, share and delete are under the three dots at the top.', 'days'];
    if (window.__slim169 !== false && window.__near169 !== false) ABOUT.day[2] = ABOUT.day[2].replace('Hold ≡ and drag to change the order;', 'Press and hold an exercise, then drag it, to change the order;');          // 1.69: the pages around a workout (near169.js)
    if (window.__slim169 !== false) ABOUT.sessionEdit = ['✎', 'Editing a workout', 'Each exercise is folded to its numbers: tap one to open its sets, and tap a set to change it. The name, the date, the times and your note are in the line at the top. It saves as you go, and only ticked sets count. Press and hold an exercise to move it.', 'progress'];
    ABOUT.exercise = ['📈', 'One exercise', 'At the top, how it is done: turn the animation with a finger, and pause it at its bottom right. Under it, five tabs: about it, every time you did it, your progress, your records, and your clubs.', 'library'];
    ABOUT.history = ['📊', 'Progress', 'This week first: your workouts against your goal, and the muscles you trained. Then your records, how rested you are, your body, your badges and your year, with more under More. Then every workout you saved, as a list or a calendar: tap one to see or change it.', 'progress'];
    ABOUT.calories = ['🍽', 'Food', 'The day at the top: the calories left, and protein, carbs and fat against your targets. Then Add food, Photo and Scan, and your meals: tap a food to change it, or hold it to move it. Healthy check, what to eat, vitamins, what you burnt and more are under the meals.', 'food'];
    ABOUT.settings = ['⚙️', 'Settings', 'Your account at the top, then the settings you change most. More features, Food, notifications, your watch, backups and Help are at the bottom. A row with a value opens its choices.', 'start'];
    ABOUT.records = ['🏆', 'Records', 'Your best on every exercise: the heaviest weight at the right, and under the name the best set with what it means for one rep, and the most lifted in one workout. Tap an exercise to open it.', 'progress'];
    ABOUT.library = ['📚', 'Library', 'Every exercise, by muscle, as a list, or your favourites. Search by name or muscle, tap the body map, take a photo of a machine, or add an exercise of your own.', 'library'];
    // 1.66.1: Insights shows its four main charts first (daily.js)
    if (window.__ch1661 !== false && window.__ch1662 !== false) ABOUT.insights = ['📊', 'Insights', 'Your last 7 or 30 days, a day beside a day: a card with the day\'s numbers, then the main charts (sleep, training, food and readiness; Show more charts opens the others: protein, steps, calories burnt, the heart and body weight), then those days in a few sentences. Swipe the card for the day before or after, or slide a finger across the charts: the card and every chart show that day. Tap the card to open that day\'s own page. A chart only shows when those days have something for it.', 'progress'];
  }
  if (window.__src170 !== false) ABOUT.sources = ['📚', 'Health sources', 'Who each health number in GymDay comes from: what GymDay does with it, in plain words, and a link to the original page. The links open in your browser. At the top is when to talk to a doctor.', 'start'];          // 1.70
  const INS167 = ['📊', 'Insights', 'Your last 7 days, or the last 5 weeks. First a summary, one row for each thing GymDay tracks; tap a row to go to its graph. Each graph names both its sides: the days along the bottom, and what is counted up the left. The row under the days gives each day\'s number. A dashed line is your target, or where a zone begins, and its name is written on it. Slide a graph sideways, or use the arrows by the dates, for the week before. Tap a day to open its own page; in 5 weeks, tap a week to see its 7 days. A graph only shows when those days have something for it.', 'progress'];          // 1.67: the redrawn page (daily167.js)
  // 1.68: the pages that are new or drawn again (graphs168.js, check168.js)
  const BODY168 = ['⚖', 'Body weight', 'Your weight over time. Add it whenever you weigh yourself. The graph shows your newest 7 weigh-ins, each with its date and its number under it; the arrows by the dates, or a sideways slide on the graph, go to the 7 before. Your calorie numbers use the latest weigh-in.', 'progress'];
  const CHECK168 = ['📱', 'Check this phone', 'How GymDay runs on your phone: how long it took to open, how many pictures a second the moving figure of an exercise gets, how big your log is, and a short note for anything that went wrong. Nothing leaves your phone by itself. Send to GymDay by email, or Share, passes on the report shown at the end of the page, and nothing else. GymDay puts no name, no email address and nothing you logged in it.', 'trouble'];
  const g168 = () => window.__gr168 !== false && window.Ins167 && window.Ins167.on();
  const aboutOf = name => (name === 'setPage' && ((A.top().params || {}).p === 'account') ? ACCOUNT : name === 'insights' && window.Ins167 && window.Ins167.on() ? INS167 : name === 'body' && g168() ? BODY168 : name === 'phoneCheck' ? CHECK168 : (window.About171 || {})[name] || ABOUT[name] || ((window.Help || {}).TIPS || {})[name] || null);

  // ---------------- how each number is worked out ----------------
  // key → [title, () => html]; `p` = the open screen's params (an exercise's id, a workout's id)
  const exNow = () => { const t = A.top(); return t.name === 'exercise' && t.params ? S.getEx(t.params.id) : null; };
  const WHY = {
    top: ['Heaviest', () => `<p>The heaviest weight you have ticked for a working set of this exercise.</p><p class="mt8">It moves up by itself the moment you tick a heavier set. Warm-up sets don't count, and neither does a workout you saved without keeping its numbers. You can also type it: tap the tile.</p>`],
    orm: ['One-rep max', () => {
      const ex = exNow(), r = ex ? A.recordsFor(ex.id).e : null;
      const eg = r && r.r > 1 ? `Your strongest set here: ${A.fmtW(r.w)} ${u()} × ${r.r} → ${A.fmtW(r.w)} × ${(1 + r.r / 30).toFixed(2)} = about <b>${A.fmtW(Math.round(r.v * 2) / 2)} ${u()}</b>.` : `Example: 50 ${u()} × 9 reps → 50 × 1.3 = about <b>65 ${u()}</b>.`;
      return `<p>The most you could lift for a single rep.</p><p class="mt8">The <b>One-rep max</b> tile is a number you type yourself after testing it${window.Max179 ? '. It goes up by itself when you tick a heavier set' : ''}.</p><p class="mt8">“Est. one-rep max” on the chart and “Strongest set” in Records are estimates from your sets:</p><p class="why-f">weight × (1 + reps ÷ 30)</p><p>${eg}</p><p class="mt8 small muted">Only sets of 1 to 12 reps are used: beyond that the estimate stops being reliable. It comes closest with fewer than 10 reps.</p>`;
    }],
    vol: ['Weight lifted', () => `<p>Weight × reps for every set you ticked, added up.</p><p class="why-f">3 sets of 50 ${u()} × 10 reps = 1,500 ${u()}</p><p class="small muted">Timed exercises, like a plank, add nothing here. Skipped exercises don't count.</p>`],
    lift: ['Weight lifted in clubs', () => `<p>The weight of every set you ticked, added up. Reps aren't counted, so people who log reps and people who log only the weight are counted the same way.</p><p class="why-f">3 sets of 50 ${u()} = 150 ${u()}</p><p class="small muted">A pair of dumbbells counts both if you said so on the exercise; push-ups, pull-ups and dips count your share of your body weight. Timed exercises, like a plank, add nothing. Your own Progress page still shows weight × reps when you log reps.</p>`],
    gym: ['Gym time', () => `<p>From the moment you pressed Start to the moment you finished, without any time the workout was paused.</p><p class="mt8 small muted">Got the time wrong, or logged it after training? Open the workout from Progress and tap Gym time: you can set how long it was, the day and the start.</p>`],
    setcount: ['Sets', () => `<p>Every set you ticked ✓. Sets you left unticked and skipped exercises don't count.</p>`],
    count: ['Workouts', () => `<p>Every workout you saved. “This week” starts on Monday and “this month” on the 1st.</p><p class="mt8 small muted">Sports and other activities are listed in Progress too if you chose that in Settings, but these three numbers are gym workouts.</p>`],
    msets: ['Sets per body part', () => `<p>A ticked working set counts <b>1</b> for each body part its exercise is for, and <b>½</b> for each part that helps. Warm-up sets don't count.</p><p class="why-f">3 sets of bench press = 3 for chest, 1½ each for shoulders and triceps</p><p class="small muted">10 to 20 sets a week for a body part is the range studies of muscle growth point to.</p>`],
    rec: ['Recovery %', () => `<p>An estimate of how rested a muscle is: 100% is fresh.</p><p class="mt8">Every workout of the last four days tires the parts it used: 8 hard sets tire a part fully, fewer sets less. A part is back after about 48 hours for light work and up to 72 hours for a full load. A set you marked all-out counts a quarter more, an easy one a quarter less.</p><p class="mt8">A short night, too little protein or food the day before, or a resting heart rate above your usual each slow it a little. The Recovery page lists what counted today.</p><p class="mt8 small muted">It is a guide, not a measurement: if a muscle still hurts, give it another day.</p>`],
    sleepneed: ['Sleep you need', () => { const C = window.Calories, a = C && C.ageNow ? C.ageNow() : 0; return `<p>The target on the sleep ring follows the usual advice by age: 9 hours under 13, 8 hours from 13 to 17, 7 hours for adults.</p><p class="mt8 small muted">${a ? 'Yours comes from the age in About me (Food tab).' : 'Add your age in About me (Food tab) so it fits you; until then it is 7 hours.'}</p>`; }],
    week: ['This week', () => { const g = st().weekGoal == null ? 3 : +st().weekGoal || 0; return `<p>Workouts done since Monday, against your weekly goal${g ? ` of <b>${g}</b>` : ''}.</p><p class="mt8">The 🔥 streak counts the weeks in a row in which you reached the goal.</p><p class="mt8 small muted">Change the goal by tapping the ring, or in Settings → Weekly goal.</p>`; }],
    kcal: ['Eaten, burnt and your target', () => `<p>The big ring fills as you eat towards today's target.</p><p class="mt8">Each of these numbers has its own explanation on the Food tab: tap <b>Eaten</b>, <b>Burnt</b>, or “usual day …” under the target.</p>`],
    str: ['Strength level', () => `<p>Your strongest set on the lift, as an estimated one-rep max, divided by your body weight, ${window.__lv179 === false ? 'against the usual numbers for each level' : 'next to people of your sex and age who compete in lifting. Advanced starts at the middle one of them, Elite at the top tenth'}.</p><p class="why-f">estimated one-rep max ÷ body weight</p><p class="small muted">It uses your latest body weight and the group you picked at the top. The bar shows how far the next level is.</p>`],
    bal: ['Balance', () => `<p>Ticked working sets from your last 4 weeks, as pairs. A set counts 1 for each body part its exercise is for and ½ for the parts that help.</p><p class="mt8 small muted">A pair is called balanced when the two sides are close; otherwise it says which side to give more sets.</p>`],
    ready: ['Readiness', () => `<p>One number from 0 to 100 for how ready you are to train today, with what to do about it.</p><p class="mt8">Four parts, each scored out of 100: <b>sleep</b> last night against what you need (35% of the score), the <b>muscles</b> of your next workout (30%), your <b>heart</b>: resting heart rate and HRV against your usual (20%), and <b>food</b> yesterday: protein and calories (15%). A part with nothing logged is left out and the others share its weight.</p><p class="mt8"><b>80+</b> go heavy · <b>60–79</b> train as planned · <b>40–59</b> go lighter · <b>under 40</b> rest.</p><p class="mt8 small muted">Tap the Readiness ring on Today to see each part's score today. It is an estimate: how you feel comes first.</p>`],
    nextset: ['Next set', () => `<p>With Trainer mode on, GymDay suggests the next set from the one you just ticked and how hard you said it was:</p><p class="mt8"><b>Easy</b>: one step heavier, the same reps.<br><b>2 more in me</b>: the same again. That is where most sets should end.<br><b>1 more</b>: the same weight, one rep fewer is fine.<br><b>All out</b>: about 8% lighter, so you can keep your reps.</p><p class="mt8 small muted">No answer to “How hard?”: the same again. It is a suggestion: tap Use to fill it in, or type what you like. Warm-up and drop sets are left alone.</p>`],
    trend: ['Weight change', () => `<p>“Now” is your latest weigh-in. The change is the difference between it and the first weigh-in on the chart.</p><p class="mt8 small muted">One weigh-in can swing a kilo with water and food, so judge by the line over a couple of weeks.</p>`],
  };
  // 1.70: who the number comes from (src170.js), for the ones that are about health
  const WHYSRC = { orm: ['orm'], str: ['orm'], msets: ['sets'], rec: ['rec'], sleepneed: ['sleep'], ready: ['ready'], kcal: ['kcal', 'macro'], trend: ['weight'] };
  const PAGESRC = { days: ['sleep', 'ready', 'kcal'], calories: ['kcal', 'macro', 'limit', 'burn'], recovery: ['sleep', 'heart', 'air', 'rec'], insights: ['sleep', 'kcal', 'heart', 'ready'], dayx: ['sleep', 'kcal', 'heart', 'ready'], body: ['weight'], muscles: ['sets'], exercise: ['orm'], records: window.__rec177 === false ? ['orm'] : [], ladder: ['orm'], strength: window.__lv179 === false ? ['orm'] : ['lvl', 'orm'], patterns: ['sleep', 'heart', 'macro'] };
  // which numbers each screen shows
  const NUMS = { days: () => (calOn() ? ['kcal', 'week', 'sleepneed', 'ready', 'rec'] : ['week', 'sleepneed', 'ready', 'rec']), exercise: ['top', 'orm', 'vol'], records: window.__rec177 === false ? ['orm', 'vol'] : [], ladder: ['orm', 'vol'], history: ['count'], sessionDetail: ['gym', 'vol'],
    muscles: ['msets'], recovery: ['rec', 'sleepneed'], strength: ['str'], balance: ['bal'], body: ['trend'], recap: ['gym', 'setcount', 'vol'], year: ['gym', 'setcount', 'vol'] };
  const numsOf = name => { const n = NUMS[name]; return typeof n === 'function' ? n() : n || []; };
  ACT.why = el => {
    const w = WHY[el.dataset.why]; if (!w) return;
    A.openSheet(`<h2>${esc(w[0])}</h2><div class="why-b">${w[1]()}</div>${srcRows(...(WHYSRC[el.dataset.why] || []))}<button class="btn primary block mt16" data-act="closeSheet">Got it</button>`);
  };
  // stat tiles that did nothing when tapped: the label decides which explanation opens
  const STAT = [[/gym time|in the gym/i, 'gym'], [/lifted/i, 'vol'], [/^sets$/i, 'setcount'], [/^(this week|this month|total|workouts?)$/i, 'count']];
  function mark(view) {
    view.querySelectorAll('.stat:not([data-act])').forEach(t => {
      const k = t.querySelector('.k'); if (!k) return;
      const lbl = k.textContent.trim(), hit = STAT.find(([re]) => re.test(lbl)); if (!hit) return;
      t.dataset.act = 'why'; t.dataset.why = hit[1]; t.classList.add('why');
    });
  }

  // ---------------- the 🔍 and ? at the top ----------------
  const NO_TOOLS = ['find', 'help', 'welcome', 'signin', 'code', 'name', 'session', 'choose', 'picker'];
  function tools() {
    const view = $('#view'); if (!view) return;
    const name = A.top().name;
    mark(view);
    if (NO_TOOLS.includes(name)) return;
    const top = view.querySelector('.top'); if (!top || top.querySelector('.top-tools')) return;
    const isRoot = ROOTS.includes(name) && A.depth() === 1;
    if (window.New166 && isRoot && name !== 'settings') { top.insertAdjacentHTML('beforeend', window.New166.tools(true)); return; }          // 1.66: Search and the round button (Settings, Help, About this page)
    top.insertAdjacentHTML('beforeend', `<span class="top-tools">${isRoot && VIEWS.find ? `<button class="tool" data-act="findOpen" aria-label="Search everything"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button>` : ''}${aboutOf(name) ? `<button class="tool" data-act="helpHere" aria-label="About this screen">?</button>` : ''}</span>`);
  }
  let queued = false;
  const later = () => { if (queued) return; queued = true; Promise.resolve().then(() => { queued = false; tools(); }); };
  const viewEl = $('#view');
  if (viewEl) new MutationObserver(later).observe(viewEl, { childList: true, subtree: true });
  const after0 = A.afterRender;
  A.afterRender = name => { if (after0) after0(name); tools(); showNewSoon(); };

  ACT.helpHere = () => {
    const name = A.top().name, a = aboutOf(name); if (!a) return;
    const nums = numsOf(name);
    A.openSheet(`<div class="here-h"><span class="here-ic" aria-hidden="true">${a[0]}</span><h2>${esc(a[1])}</h2></div><p>${esc(a[2])}</p>
      ${nums.length ? `<div class="k2 mt16 mb8">The numbers here</div><div class="card here-nums">${nums.map(k => `<div class="list-item tap" data-act="why" data-why="${k}"><div class="grow small" style="font-weight:600">${esc(WHY[k][0])}</div><span class="xs muted">how it's worked out</span><span class="chev">›</span></div>`).join('')}</div>` : ''}${srcLine(...(PAGESRC[name] || []))}
      <div class="row mt16"><button class="btn grow" data-act="helpOpen" data-s="${a[3]}">More help</button><button class="btn primary grow" data-act="closeSheet">Got it</button></div>`);
  };

  // ---------------- What's new ----------------
  // newest first; [version code, version name, [[icon, title, text, button, what the button does]]]
  const go = fn => () => { A.closeSheet(); setTimeout(fn, 30); };
  // the place of a Help question within its topic, by the first words of its title
  // 1.51: open the Help entry that starts with these words, whichever section it is in
  const helpGo = words => { const H = ((window.Help || {}).HELP || []); for (const x of H) { let i = x[3].findIndex(q => q[0].replace(/^[“"]/, '').startsWith(words)); if (i < 0 && window.Help.old) i = window.Help.old(x[0], words); if (i >= 0) return A.go('help', { s: x[0], i }); } A.go('help'); };
  const helpAt = (sec, words) => { const s = ((window.Help || {}).HELP || []).find(x => x[0] === sec); let i = s ? s[3].findIndex(q => q[0].replace(/^[“"]/, '').startsWith(words)) : -1; if (i < 0 && window.Help && window.Help.old) i = window.Help.old(sec, words); return i < 0 ? 0 : i; };
  const v166 = () => codeNow() >= 99 && !!(window.N166 && window.N166.on());
  const v1661 = () => codeNow() >= 100 && v166() && window.__ch1661 !== false;          // 1.66.1: the clean charts (and the new look) are on
  const v167 = () => codeNow() >= 101 && v166() && !!(window.Ins167 && window.Ins167.on());          // 1.67.0: the redrawn Insights page is on
  // 1.68.0: each line goes with its own switch (graphs168.js, check168.js with diag168.js, v168.css)
  const v168 = () => codeNow() >= 102 && v166();
  const v168g = () => v168() && window.__gr168 !== false && !!(window.Graph168 && window.Graph168.on());
  const v168c = () => v168() && !!(window.Check168 && window.Check168.on());
  const v168f = () => v168() && window.__v168 !== false;
  // 1.69.0: the slimmer workout page (work169.js)
  const v169 = () => codeNow() >= 103 && v166() && !!window.Slim169;
  const v169n = () => v169() && !!window.Near169;          // the pages around a workout, the exercise list and Add food (near169.js)
  const v169r = () => codeNow() >= 103 && !!(window.Nights169 && window.Nights169.on());          // Your nights, drawn like Insights (nights169.js)
  const v169w = () => codeNow() >= 103 && v166() && !!S.isAndroid;          // the widgets' and notifications' colours (Look.java); the iPhone's follow with its own build
  // 1.70.0: where the health numbers come from (src170.js)
  const v170 = () => codeNow() >= 104 && !!(window.Src170 && window.Src170.on());
  // 1.71.0: a trainer (trainer171.js), what the weight comes to (lifted171.js), posts (posts171.js); each line goes with its own part
  const v171 = k => () => codeNow() >= 106 && !!window[k], clubsOn = () => v171('Posts171')() && (!window.Use || window.Use.gym());
  // [version code, name, its lines, and for a small step after a big one: the version it is new to. Someone coming from before that reads the big one alone]
  const v175 = k => () => codeNow() >= 113 && !!window[k], foodOn = () => !window.Use || window.Use.food();
  // 1.77.0: each line goes with its own part (lifted177.js, records177.js, workin176.js, more177.js, and the seconds of a hold in app.js)
  const v177 = f => () => codeNow() >= 115 && !!f() && (!window.Use || window.Use.gym());
  // 1.78.0: each line goes with its own part
  const v178 = f => () => codeNow() >= 116 && !!f(), gymOn = () => !window.Use || window.Use.gym();
  const v179 = f => () => codeNow() >= 117 && !!f();
  const v180 = f => () => codeNow() >= 119 && !!f();
  const v181 = f => () => codeNow() >= 120 && !!f();
  const NEWS = [
    [121, '1.81.1', [
      ['🔧', 'Small things, put right', 'The targets under protein, carbs and fat are small again, and the buttons at the top of Clubs stand in one line. On small phones with large text, a few rows no longer run into each other.', '', null, () => codeNow() >= 121],
    ]],
    [120, '1.81.0', [
      ['📱', 'Cards, if you like them', 'One thing on each screen, and a swipe for the next: Today, your workout, the page after it and the exercises. You choose cards or lists, and can change it any time.', 'Choose', go(() => ACT.lkOpen()), v181(() => window.Look181)],
      ['💪', 'Your workout, one set at a time', 'Large numbers and one Done button; the next set slides in by itself. Slide along the bar at the top for another exercise, swipe sideways for Pause, Finish and Swap.', 'How it works', go(() => helpGo('A workout as cards')), v181(() => window.Cards181 && gymOn())],
      ['🎬', 'Exercises to swipe through', 'With cards on, an exercise you tap in the Library fills the screen and moves. Swipe for the next one, save it, add it to a day or start it.', 'Open the Library', go(() => { A.setRoot('library'); if (ACT.libView) ACT.libView({ dataset: { v: 'all' } }); }), v181(() => window.Feed181 && gymOn())],
      ['🏁', 'After a workout, one by one', 'Your numbers, a record, your badges, the muscles and the calories, each on its own screen.', 'How it works', go(() => helpGo('After a workout, one by one')), v181(() => window.After181 && gymOn())],
    ]],
    [119, '1.80.0', [
      ['🏁', 'Finish, and it’s done', 'When every set is ticked, Finish saves the workout at once and its page opens, from the Lock Screen and the notification too. Not finished yet? One tap takes you back.', 'How it works', go(() => helpGo('Finishing')), v180(() => window.After180 && gymOn())],
      ['✏', 'Change any total', 'After a workout, tap the time, the distance or another number and type the right one. The time of one exercise, a day’s steps and the calories of a whole meal can be typed too.', 'How it works', go(() => helpGo('Changing the numbers after a workout')), v180(() => window.Own180 && window.After180 && gymOn())],
      ['⌚', 'I see a run in your health data', 'Add a run, a ride or a swim by hand, and GymDay looks whether your watch has it: all its numbers, and one tap to import it.', 'How it works', go(() => helpGo('A run your watch has recorded')), v180(() => window.Import180 && window.Import180.on() && window.Bring178 && window.Bring178.can())],
      ['🏅', 'Your records from before GymDay', 'Add your old best lifts, your farthest run and your totals. Records, milestones and badges then start from there.', 'Add them', go(() => { A.setRoot('history'); ACT.bfOpen(); }), v180(() => window.Own180 && gymOn())],
      ['🍲', 'Same food, same calories', 'A food from a photo now counts like the same food added by hand. If something you eat often changes, Today shows it, from what to what.', 'How it works', go(() => helpGo('The same calories by photo and by hand')), v180(() => window.List180 && foodOn())],
      ['🔔', 'Taps go where you expect', 'A tap on your running workout, “Workout saved” or a reminder opens what it is about. Buttons like Taken or Add say what they did, with Undo.', '', null, v180(() => window.GYMDAY_IOS || (window.Store && window.Store.isAndroid))],
      ['🎤', 'The microphone, out of the way', 'It stands inside the box you type in now, and no longer covers a button.', '', null, v180(() => window.Speech && window.Speech.can && window.Speech.can())],
    ]],
    [118, '1.79.1', [          // the iPhone's own step: Android and the website never had the fault
      ['📱', 'Typing weight and reps', 'The number pad in a workout works on an iPhone now. Before, it closed after one digit, or GymDay stopped for a minute.', '', null, () => codeNow() >= 118 && !!window.GYMDAY_IOS],
    ]],
    [117, '1.79.0', [
      ['🧮', 'Your calories, re-checked', 'Everyday burn and daily target were worked out again from the sources, for every age. If yours changed, GymDay shows you from what to what, with everything it is made of, and you confirm it. There is a fourth goal: Gain weight.', 'Open Food', go(() => { A.setRoot('calories'); if (window.Kcal179 && window.Kcal179.due()) ACT.kc9Open(); }), v179(() => window.Calories && window.Calories.kc9 && window.Calories.kc9() && foodOn())],
      ['🪄', 'Do it for me, without the asking', 'It does what you ask at once, lists what it did, and one tap undoes it all. It asks only for what can’t be undone or what others would see, and the answer it recommends stands first.', 'Try it', go(() => window.Ask && window.Ask.open(null, 'do')), v179(() => window.__do179 !== false && window.Agent && window.Agent.ON())],
      ['🎤', 'Speak for as long as you like', 'GymDay listens until you tap Send or Stop, in Ask, in Do it for me and in every box. A pause no longer ends it. Settings → More features has a switch for the old way.', 'See the switch', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'extras' }); setTimeout(() => { const r = document.getElementById('spPauseRow'); if (r) r.scrollIntoView({ block: 'center' }); }, 350); }), v179(() => window.__speak179 !== false && window.Speech && window.Speech.can && window.Speech.can())],
      ['👆', 'What you’ve never used', 'Each time you open GymDay, Today shows one thing you haven’t used yet, and the way to it. All of it is on one page now: Everything GymDay can do.', 'See the page', go(() => ACT.usesOpen()), v179(() => window.Uses179)],
      ['💪', 'Your one-rep max in each exercise', 'A workout asks once for the most you can lift. When you get stronger, GymDay tells you it’s time to try a new max, with the warm-up steps.', 'See your maxes', go(() => { A.setRoot('settings'); A.go('maxes', {}); }), v179(() => window.Max179 && gymOn())],
      ['🏋', 'Equipment in pictures', 'Pick a machine by what it looks like, see what an exercise needs, and leave out what your gym doesn’t have.', 'See the pictures', go(() => { A.setRoot('library'); if (ACT.libView) ACT.libView({ dataset: { v: 'all' } }); setTimeout(() => window.Gear179.sheet(), 350); }), v179(() => window.Gear179 && gymOn())],
      ['🏅', 'Strength levels, by your age', 'Your squat, bench press and deadlift next to people of your sex and age who compete. Your level may have moved: Today tells you.', 'See yours', go(() => { A.setRoot('history'); A.go('strength'); }), v179(() => window.__lv179 !== false && gymOn() && VIEWS.strength)],
      ['⚖', 'Which pack is better?', 'Scan two packets, or pick them by name. GymDay says which is the better choice, and why.', 'Compare two', go(() => { A.setRoot('calories'); ACT.packCmp(); }), v179(() => window.Packs179 && foodOn())],
      ['🍽', 'The food list, checked again', 'All 32,000 foods were gone through; 214 packets and dishes were put right or taken out. If you logged one, the Food page offers to put it right.', 'Open Food', go(() => A.setRoot('calories')), v179(() => window.Fixed179 && foodOn())],
      ['📱', 'All widgets on one page', 'Each one as a picture, with the way to your home screen. What to hold and what to pull down is there too.', 'See them', go(() => ACT.widgetsOpen()), v179(() => window.Widgets179 && window.Widgets179.can())],
      ['🔎', 'Easier to find', 'The microphone for Do it for me is on every tab. What is this machine? is in the + menu. The search understands “2 roti” and “10 push ups”. Your week stands first on Monday, and a line says when a muscle falls behind.', '', null, v179(() => window.Small179 && gymOn())],
      ['🛡', 'Photos checked before they go into a club', 'Your phone looks at a photo first; nothing is sent for that. What you report is gone for you at once.', 'How it works', go(() => helpGo('Photos are checked before')), v179(() => window.Photo179 && window.Cloud && window.Cloud.signedIn && window.Cloud.signedIn())],
      ['📏', 'While you are growing', 'Under 18, Lose weight is there only when your weight is above the healthy range for your age. Your goals are Keep my weight, Gain muscle and Gain weight.', 'Why', go(() => helpGo('Losing weight under 18')), v179(() => window.Food && window.Food.mayLose && foodOn() && !window.Food.mayLose())],
    ]],
    [116, '1.78.0', [
      ['🎨', 'Fun mode', 'The same GymDay, livelier: any colour you like, a big moment for a record, a small companion with one quest a day, stickers in your clubs. It stays off until you switch it on.', 'Have a look', go(() => A.go('fun', {})), v178(() => window.Fun178)],
      ['🏃', 'Runs and rides without sets', 'Running, cycling and other cardio take time, distance and heart rate. Track it with a clock, or tap I’ve already done it: type it in, or have a screenshot of your watch read. It works for strength too.', 'How it works', go(() => helpGo('Running, cycling and other cardio')), v178(() => window.Cardio178 && gymOn())],
      ['⌚', 'Workouts from your health app', 'GymDay can bring in runs, rides, swims and yoga by itself each time you open it. Switch on Bring in my workouts in Settings, under Workouts.', 'How it works', go(() => helpGo('Runs, rides and yoga by themselves')), v178(() => window.Bring178 && window.Bring178.can() && gymOn())],
      ['📷', 'Your phone reads labels and weights', 'Point the camera at a packet’s nutrition table, or at the number on a plate or a stack. Your phone reads it itself, without internet, and you check it before it counts.', 'How it works', go(() => helpGo('A label read by your phone')), v178(() => window.Read178 && window.Read178.can())],
      ['🍽', 'Several photos of one meal', 'Take up to 4 photos before a meal is read. Without internet they wait on the Food tab and are read by themselves once you’re online.', 'How it works', go(() => helpGo('More than one photo of a meal')), v178(() => window.Shots178 && foodOn())],
      ['🥣', 'Left some? Take a photo', 'It stands under the meal you ate last on the Food tab. The AI compares the plate with the meal’s first photo and takes off what you didn’t eat.', 'How it works', go(() => helpGo('Leftovers')), v178(() => window.Leftover && window.Leftover.recent && foodOn())],
      ['📝', 'Yesterday in one sentence', 'What you trained and ate, summed up in one line the next morning and at the top of Today. Every line is kept in Day by day.', '', null, v178(() => window.Dayline178)],
      ['⚡', 'Quicker, and easier on your battery', 'GymDay opens faster and a year of logs no longer slows it down. Your phone sleeps as usual during a workout, and the dark theme is pure black. Settings → Look brings the dark blue back.', '', null, v178(() => true)],
      ['📱', 'Two columns on a wide screen', 'On a tablet, an unfolded phone or a phone on its side, the exercise you are on is on the left and the others are on the right.', '', null, v178(() => window.Wide178 && !window.GYMDAY_IOS)],
    ]],
    [115, '1.77.0', [
      ['🐘', 'Tap anything on Lifted so far', 'Each thing opens now: what it weighs, the workout in which you passed it, and the exercises that got you there. Those still to come say how far they are. Your shelf has every thing your workouts have been.', 'See Lifted so far', go(() => { A.setRoot('history'); A.go('lifted'); }), v177(() => window.Lifted177 && window.Lifted171.on())],
      ['🏆', 'Records for every exercise', 'Records lists every exercise you have logged. Tap one for all its milestones: the weights you passed, each with its day, and the ones still to come.', 'See your records', go(() => { A.setRoot('history'); A.go('records'); }), v177(() => window.Records177)],
      ['👥', 'Working in, made easier', 'Whoever is training now stands first. A message with a link brings them straight to the question. What one of you adds is offered to the other, and you can say afterwards who you trained with.', 'How it works', go(() => helpGo('Who is in the list when you work in')), v177(() => window.WorkIn176 && window.WorkIn176.ready() && window.__workin177 !== false)],
      ['⏱', 'Planks in seconds', 'Planks, hangs and carries are typed in seconds: 45, not 0.75 minutes. What you logged before stays right.', '', null, v177(() => A.isHold && window.__holds177 !== false)],
      ['📷', 'A meal photo knows its time', 'Pick a photo of yesterday’s lunch and it is logged for yesterday’s lunch. The line above the foods says so, and Change still changes it.', 'How it works', go(() => helpGo('A meal photo knows when')), () => codeNow() >= 115 && !!window.PhotoTime && foodOn()],
      ['☕', 'A break in the middle', 'Nothing ticked for half an hour or more? Finish asks whether to take it out of your gym time.', '', null, v177(() => window.Break177)],
      ['🔁', 'Do it again, or keep it as a day', 'Two new buttons on the page of every saved workout: start it again, or put it into your days.', '', null, v177(() => window.More177)],
    ]],
    [114, '1.76.0', [
      ['👥', 'Working in with someone', 'When a workout starts, GymDay asks who you’re training with. Someone from your clubs gets the same workout to do with their own weights, and both workouts say who they were with.', 'How it works', go(() => helpGo('Working in with someone')), () => codeNow() >= 114 && !!window.WorkIn176 && window.WorkIn176.ready()],
      ['⏱', 'Logged after training?', 'When you tick a whole workout in a minute or two, Finish asks how long it really was, with your usual time filled in. Your gym time and calories are then right.', 'How it works', go(() => helpGo('A workout logged after training')), () => codeNow() >= 114 && !!window.After175 && (!window.Use || window.Use.gym())],
      ['✏️', 'Gym time is one tap to change', 'Tap Gym time on a workout’s page, or on the Finish sheet: set the hours and minutes, the day and the start. Good for a late start or a pause you forgot.', '', null, () => codeNow() >= 114 && !!window.After175 && (!window.Use || window.Use.gym())],
      ['🐘', 'Every workout keeps its real-life thing', 'What you lifted, as a small car or a tiger, now stays with each workout: on its page and in your list in Progress. Your older workouts have theirs too.', '', null, () => codeNow() >= 114 && !!window.Each176 && window.Each176.on() && (!window.Use || window.Use.gym())],
      ['⚖️', 'A weight for an earlier day', 'Forgot to log a weigh-in or a measurement? Tap Another day under the box and pick the day.', '', null, () => codeNow() >= 114 && !!window.After175],
    ]],
    [113, '1.75.0', [
      ['📷', 'Photos know your usual foods', 'When something in your photo could be a food you often have, GymDay asks: “Is it your usual jam?” Say Yes and it is counted with that food’s own numbers. Soon it knows without asking.', 'See your usual foods', go(() => { A.setRoot('calories'); ACT.rdMemOpen && ACT.rdMemOpen(); }), () => v175('Us175')() && foodOn()],
      ['🔍', 'Can’t tell? It shows you and asks', 'You see a close-up of that part of the plate and what it could be. Tap the right one, or search for it. Each food in Check your meal now has its own little picture.', 'How it works', go(() => helpGo('When a food is hard to tell')), () => v175('Us175')() && foodOn()],
      ['✅', 'Put it right once, everywhere', 'After you correct a food, GymDay offers to fix the earlier meals that have the same mistake. You choose which.', 'How it works', go(() => helpGo('Fix earlier meals too')), () => v175('Us175')() && foodOn()],
      ['📊', 'Your food patterns', 'The foods you have most, what you have with what, and where your protein comes from. Worked out on your phone.', 'See your patterns', go(() => { A.setRoot('calories'); ACT.foodPattern(); }), () => v175('Food175')() && foodOn()],
      ['⌨️', 'Type your sets', '“60 x 8, 8, 6” is three sets. Or type a whole workout, one exercise a line: “bench 60 x 8, 8, 6”. GymDay shows what it understood before it adds anything.', 'Type a workout', go(() => { A.setRoot('workouts'); if (window.Typed175) window.Typed175.open(); }), () => v175('Typed175')() && (!window.Use || window.Use.gym())],
    ]],
    [112, '1.74.0', [
      ['🧾', 'Order screenshots with the restaurant’s own calories', 'Send a Swiggy or Zomato screenshot as a meal photo. GymDay sees where the order is from and uses that place’s own numbers when it publishes them. No name in the picture? It asks you.', 'Open Add food', go(() => { A.setRoot('calories'); setTimeout(() => A.ACT.kcAdd && A.ACT.kcAdd(), 300); }), () => !!window.Order174],
    ]],
    [111, '1.73.1', [          // 1.73.0 (110) was replaced before it was released: its reminders came every day
      ['🔔', 'Reminders on the days you forget', 'Log your food and GymDay stays quiet. On a day with nothing logged it reminds you in the evening, and when the day before was empty too, in the afternoon as well. Change the times or turn them off whenever you like.', 'See your reminders', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'notifs' }); }), () => !!window.Remind173 && !!(window.Native && window.Native.notifPage && window.Native.notifPage())],
    ]],
    [109, '1.72.0', [
      ['👥', 'See what your clubs really did', 'Posts shows every exercise with its weight. Tap “2 new records” to see which ones, or a name for all their workouts. Each person decides: GymDay asks you once, and shows nothing without your yes.', 'Choose what your clubs see', go(() => { A.setRoot('clubs'); if (window.Share172.on()) window.Share172.ask(); }), () => clubsOn() && !!window.Share172],
      ['🍚', 'Eaten so far', 'All the food you logged, next to real things: a sack of rice, a scooter, an SUV. With your eggs, idlis and litres of milk of the last 30 days. It is on Progress.', 'See Eaten so far', go(() => { A.setRoot('history'); A.go('eaten'); }), () => !!window.Real172 && window.Real172.on()],
      ['🏆', 'Records in real life', 'A new heaviest weight says what one rep of it weighs: as heavy as a lion, heavier than a fridge.', 'How it works', go(() => helpGo('A record in real life')), () => !!window.Real172 && (!window.Use || window.Use.gym())],
      ['📊', 'The last small graphs are big and clear', 'Eaten and burnt, In 12 weeks, a day’s week and the PDF report: both sides named, big letters, and each day’s number under it.', 'See Eaten and burnt', go(() => { A.setRoot('calories'); A.go('calories', { part: 'more' }); }), () => !!window.Graph172 && window.Graph172.on() && (!window.Use || window.Use.food())],
      ['⚖️', 'Amounts go by a quarter', 'In Check your meal, minus takes 1 cup to ¾, ½, ¼ and ⅛. An amount like 1.3 goes to 1.2. Or tap it and type your own.', 'How it works', go(() => helpGo('Plus and minus go by a quarter')), () => !!window.Amount172 && (!window.Use || window.Use.food())],
      ['⚡', 'Pages open faster', 'Most of all with a long log: Badges and Your year open about five times as fast. The 3D view gets ready without holding the page still.', '', null],
    ]],
    [108, '1.71.2', [
      ['👆', 'Menus move with your finger', 'Pull a menu down and it stays with your finger, then slides straight away. Menus open faster too, Add food most of all.', 'Open one', go(() => { A.setRoot('days'); ACT.quickAdd(); })],
      ['🎙', 'Say what is wrong, wait once', 'In Check your meal, tap the voice button, say what is wrong and tap Fix. The meal comes back put right, with no second tap. Heard wrong? Tap Undo. A meal you say in Add food is read straight away too.', 'How it works', go(() => helpGo('Check your meal (1.47)')), () => codeNow() >= 108 && !!window.VoiceOn],
    ]],
    [107, '1.71.1', [
      ['🐘', 'Many more things you can lift', '67 now, each with its own picture: a JCB, sacks of rice, a Royal Enfield, a Tejas, even the Titanic. Lifted so far has twenty steps, up to INS Vikrant.', 'See Lifted so far', go(() => { A.setRoot('history'); A.go('lifted'); }), v171('Lifted171')],
    ], 106],
    [106, '1.71.0', [
      ['📣', 'Hire a trainer', 'Answer a few questions. It plans your week, picks your weights and tells you what to lift next time. Free, and you choose how it talks: calm, strict or funny.', 'Meet your trainer', go(() => { A.setRoot('workouts'); ACT.trOpen(); }), v171('Trainer171')],
      ['📷', 'Posts, with photos from your clubs', 'Clubs opens on what everyone did, newest first. Like it, comment, or share a workout of yours with up to 3 photos. Only people in your clubs see it.', 'Open Posts', go(() => { if (window.Posts171) window.Posts171.show('posts'); A.setRoot('clubs'); }), clubsOn],
      ['🐘', 'You lifted an elephant', 'After a workout, see what you lifted in real life: a JCB, 3 rhinos, 90 sacks of rice. The energy is shown in idlis or parottas. Lifted so far, on Progress, adds up everything.', 'See Lifted so far', go(() => { A.setRoot('history'); A.go('lifted'); }), v171('Lifted171')],
      ['🖼', 'Your photo on the picture you share', 'Photo puts a photo of yours behind the numbers. Real life shows what you lifted.', 'How it works', go(() => helpGo('A workout as a picture')), v171('Posts171')],
    ]],
    [105, '1.70.0', [
      ['📚', 'See where the health numbers come from', 'Under your calories, sleep, readiness, vitamins and other health numbers is a small line, Sources. Tap it for how GymDay uses the number, with links to the original pages: the World Health Organization, India’s ICMR-NIN, the US CDC, and published studies. All of them, and when to ask a doctor, are in Settings → Health sources.', 'Open Health sources', go(() => { A.setRoot('settings'); A.go('sources'); }), v170],
      ['✏️', 'Put right against the sources', 'Every health number was checked against who it comes from. Three texts were not exact: soreness after training can last 1 to 5 days, an adult at rest breathes 12 to 18 times a minute, and a one-rep max is closest from a set of fewer than 10 reps. When a supplement is above the safe limit, GymDay now says to check with a doctor or a pharmacist.', 'See Recovery', go(() => A.reset('history', 'recovery', {})), v170],
      ['💬', 'Ask says exactly what it sends', 'Before your first question, Ask now lists everything in the short summary it sends: what you ate today and your readiness are in it too. Nothing more is sent than before.', 'How it works', go(() => helpGo('Ask (1.51)')), v170],
    ]],
    [103, '1.69.0', [
      ['🏋️', 'The workout page, smaller and calmer', 'Each set is one line, and the set you are on is one slim card with − and + and Done. The open exercise takes about half the room it took, and so does the number pad. The setup note, Focus, what comes next and Finish this exercise are in the three dots of the exercise. Press and hold an exercise to move it.', 'How it works', go(() => helpGo('The workout page (1.69)')), v169],
      ['✅', 'Two lines for each exercise', 'Picking what you do today, and a day’s own page, show two lines for each exercise in place of about four, so a whole day fits on the screen. A saved workout you change is folded in the same way: tap an exercise to open its sets.', 'See your days', go(() => A.setRoot('workouts')), v169n],
      ['📚', 'The exercise list starts at the top', 'Muscle, Equipment and Popular are on one line now; the first two open a short list to choose from. When you add exercises to a day, every row is smaller, so you see about twice as many at once.', 'Open the Library', go(() => { A.setRoot('library'); if (ACT.libView) ACT.libView({ dataset: { v: 'all' } }); }), v169n],
      ['🍽', 'Your recent foods come first', 'Add food opens with one line to type or say what you ate, and your recent foods right under it. Tap the line and it opens up. Photo, Barcode and More are beside each other above the foods.', 'Open Add food', go(() => { A.setRoot('calories'); if (ACT.kcAdd) ACT.kcAdd({ dataset: {} }); }), v169n],
      ['🌙', 'Your nights, drawn like Insights', 'On Recovery, your nights are one large graph with both sides named. Choose Sleep, Resting heart or HRV, slide it for the nights before, or see 5 weeks at once. Tap a night to open that day.', 'Open Recovery', go(() => A.reset('history', 'recovery', {})), v169r],
      ['🎨', 'Widgets in the same colours', 'The widgets and notifications now use the app’s own colours: blue while you are getting there, green when it is reached, amber as a warning, and red when you need rest.', 'How it works', go(() => helpGo('What the colours of bars and rings mean')), v169w],
    ]],
    [102, '1.68.0', [
      ['📈', 'The Insights graph for body weight and your lifts', 'Body weight, Measurements and the Progress tab of an exercise now draw their graph like Insights: both sides are named, the marks are round numbers, and each point has its date and its number under it. A graph shows 7 points, the newest first; the arrows by the dates, or a sideways slide, go to the 7 before. On an exercise, tap a date to open that workout.', 'Open Body weight', go(() => A.reset('history', 'body', {})), v168g],
      ['📱', 'Check this phone', 'A new page shows how GymDay runs on your phone: how long it took to open, how smooth the moving figure of an exercise is, and a short note for anything that went wrong. Nothing is sent by itself. You can send or share the report it shows, and read it first: it is counts and the faults’ own words, and GymDay puts no name, no email address and nothing you logged in it.', 'Open it', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'about' }); A.go('phoneCheck', {}); }), v168c],
      ['✨', 'Small things put right', 'A long exercise name is no longer cut by its card on a small phone with large text. In the light theme, a main button that is not ready yet is easier to read.', '', null, v168f],
    ]],
    [101, '1.67.0', [
      ['📈', 'Graphs that are easy to read', 'Insights is drawn again. Each graph is bigger and names both its sides: the days along the bottom, and what is counted up the left. The marks have round numbers, each day\'s number stands under its day, and the name of your target is written on its dashed line.', 'Open Insights', go(() => A.reset('history', 'insights', {})), v167],
      ['📊', 'Your week in four lines', 'Insights starts with a summary: sleep, training, food and readiness, each with its number and one sentence. Tap a line to go to its graph.', 'Open Insights', go(() => A.reset('history', 'insights', {})), v167],
      ['🗓', 'Slide to the week before', 'Slide a graph sideways, or use the arrows by the dates, to see the 7 days before. The second tab shows 5 weeks, one point for each week: tap a week to see its days.', 'Open Insights', go(() => A.reset('history', 'insights', {})), v167],
    ]],
    [100, '1.66.1', [
      ['📈', 'Charts you can read', 'The charts of Insights, Your nights and each day are drawn again, and taller: one blue line, a dot for each day in green, amber or red, the days under each chart, and nothing written over the line.', 'Open Insights', go(() => A.reset('history', 'insights', {})), v1661],
      ['📊', 'Insights starts with four', 'The four main charts come first: sleep, training, food and readiness. A button under them opens the rest, and GymDay remembers your choice.', 'Open Insights', go(() => A.reset('history', 'insights', {})), () => v1661() && window.__ch1662 !== false],
      ['🗓', 'Your year in months', 'The year is now small months with a dot for each day you trained, from your first month on. Switch to Food to see the days you logged, and tap a month to open it.', 'Open your year', go(() => A.reset('history', 'year', {})), v1661],
      ['🎨', 'One meaning for each colour', 'On every bar and ring: blue while you are getting there, green when it is reached, amber as a warning, and red only when it is serious.', 'How it works', go(() => helpGo('What the colours of bars and rings mean')), () => v1661() && window.__ch1664 !== false],
    ]],
    [99, '1.66.0', [
      ['✨', 'A new look, everywhere', 'Every page is new: easier to read, bigger buttons, one main button on each page, and one set of line icons. Everything you had is still there.', 'Open Today', go(() => A.setRoot('days')), v166],
      ['◎', 'Five tabs, each with its name', 'Today, Workouts, Food, Progress and Clubs. Your days and the Library are together in Workouts, and what was History is now Progress. Settings and Help are under the round button at the top right.', 'Open Workouts', go(() => A.setRoot('workouts')), v166],
      ['🔄', 'Animations you can turn', 'All 526 exercises have a new animation, with the form checked one by one. Drag a finger on it to see it from any side; two fingers zoom.', 'Show me', go(() => A.reset('library', 'exercise', { id: 'bench-press' })), v166],
      ['💪', 'A new body', 'The body on every page is drawn again from a real muscle model, so you can tell each part from the next.', 'See Muscles', go(() => A.reset('history', 'muscles', {})), v166],
      ['🔎', 'One box to search and ask', 'The box at the bottom of Today searches everything and answers questions. + beside it adds food, your weight, sleep or an activity.', 'Try it', go(() => ACT.findOpen && ACT.findOpen()), v166],
      ['▦', 'New widgets', 'They change through the day and show the one next thing: how ready you are, Start, your meal, the protein still to go. Your usual meal is added in one tap, right on the home screen. New ones for your week and your weeks in a row.', 'How it works', go(() => helpGo('The GymDay widget')), v166],
      ['🔔', 'Notifications you can answer', 'Each one has its own picture, and buttons for the next step: your usual meal, a meal photo, or Taken for a supplement.', 'How it works', go(() => helpGo('Log in one tap')), () => v166() && !!(window.Native && window.Native.notifPage && window.Native.notifPage())],
      ['🖼', 'Pictures to share', 'A workout, a month and your whole year as new pictures, with the muscles you trained lit up. After a workout, Share is right there.', 'Your year', go(() => ACT.wrapOpen && ACT.wrapOpen()), () => v166() && !!(window.Extras && window.Extras.yearStats && window.Extras.yearStats(new Date().getFullYear()).n)],
      ['🪄', 'New movements', 'A page grows out of the card you tapped, a ticked set moves you on to the next one, the food circle fills like a glass, and a record lifts the bar. All off with Reduce motion on your phone.', null, null, v166],
      ['📦', 'A much smaller app', 'The new animations are drawn by your phone instead of played from videos, so GymDay takes far less space.', null, null, v166],
    ]],
    [98, '1.65.2', [
      ['▶', 'Start within reach', 'On Today, Start is now beside your next workout’s name, above the bottom bar as the app opens. The bar is solid, so nothing shines through it.', 'Open Today', go(() => A.setRoot('days'))],
      ['🔧', 'Put right', 'The round + is back in its corner. And “worked yesterday” goes by the dates now: on Tuesday, Sunday evening’s workout is 2 days ago.', 'See Muscles', go(() => A.reset('library', 'muscles', {}))],
    ]],
    [97, '1.65.1', [
      ['⚖', 'Your weight counts everywhere', 'A new weight changes today’s calorie and protein targets at once, and the toast tells you the new numbers. Protein is now worked out to the gram, so each kilo shows. With weights in lb, calories and protein now come from your weight in kg, as they should: they came out far too high. A target you typed keeps the numbers you typed, and the others follow your weight.', 'How it works', go(() => helpGo('Your weight and your targets')), () => window.__v1651 !== false],
      ['🪄', 'A clearer Do it for me', 'The bar at the top is solid and easier to read, with each step in its own panel and Yes and No easy to tap.', null, null, () => window.__v1651 !== false],
      ['📦', 'A smaller app', 'Exercise clips and pictures take far less space and look the same.', null, null, () => window.__v1651 !== false],
      ['🏷', 'Barcodes found more often', 'A packet that isn’t found is searched for by a stronger AI, on Indian shops and barcode sites too. When only its name is known, GymDay offers the same product in another pack size. And Photo of the front lets the AI recognise the packet and find its label online.', 'How it works', go(() => helpGo('Barcodes found more often')), () => window.__v1651 !== false],
      ['🧹', 'A tidier app', 'Long setting texts show two lines (tap one to read it all), empty cards stay out of the way, small links are easier to tap, and many small things read more clearly, like a workout’s time on each exercise.', null, null, () => window.__v1651 !== false],
    ]],
    [96, '1.65.0', [
      ['🪄', 'Do it for me', 'Ask has a second side. Switch to Do it for me and say or type what to do: “set today’s weight to 72 kg”, “log 2 idli and sambar for breakfast”, “turn on the meal reminder”, “start my push day”. GymDay goes to the right screen and does it, asking you before every change. It reads its questions out loud and hears your yes or no. It never deletes your account or your data, touches passwords, or signs you out.', 'Try it', go(() => window.Ask && window.Ask.open(null, 'do')), () => window.__v165 !== false && !!(window.Agent && window.Agent.ON())],
      ['🔑', 'Forgot your password?', 'On the sign-in screen, and in Settings → Account → Password: GymDay emails you a code, and with it you choose a new password without the old one. Signed in with an emailed code, you’re never asked for the current password.', 'How it works', go(() => helpGo('Forgot your password')), () => window.__v165 !== false && !!(window.Cloud && window.Cloud.configured)],
      ['🥛', 'Drinks in ml', 'Milk, juice, tea, coffee, soft drinks, soups and rasam are now measured in ml: a glass of milk is “1 glass (250 ml)”, and an ml chip sits just before grams. Food stays in grams.', 'How it works', go(() => helpGo('Drinks, soups and rasam in ml')), () => window.__v165 !== false],
    ]],
    [95, '1.64.0', [
      ['👥', 'See who reacted', 'Under a club mate’s workout or a shared meal, small faces now show who reacted, and under a meal who ate it too. Tap them for the list, each with their reaction. You only see people you share a club with.', 'How it works', go(() => helpGo('Who reacted, who ate it too')), () => window.__v164 !== false && !!(window.Cloud && window.Cloud.configured)],
      ['🍽', 'I ate this too, for everyone', 'When you tap “I ate this too” on a club mate’s meal, your face now shows on it for the club. Undo takes it off again.', 'How it works', go(() => helpGo('Who reacted, who ate it too')), () => window.__v164 !== false && !!(window.Cloud && window.Cloud.configured)],
      ['①', 'Challenges in two steps', 'Setting up a club challenge or a food challenge now goes in two steps joined by a line: first the goal, then the dates. Back keeps what you typed.', 'How it works', go(() => helpGo('Setting up a challenge')), () => window.__v164 !== false && !!(window.Cloud && window.Cloud.configured)],
      ['🔑', 'Your current password first', 'When your account already has a password, changing it now asks for the current one first, so nobody can change it from a phone left signed in.', 'How it works', go(() => helpGo('Changing your password')), () => window.__v164 !== false && !!(window.Cloud && window.Cloud.configured)],
      ['🔔', 'The meal reminder on iPhone', 'On iPhone, the meal reminder now works: on a day with nothing logged by the time you chose, GymDay reminds you once. The morning and evening notifications also come in fresh words, as on Android.', 'Notifications', go(() => A.ACT.setGo && A.ACT.setGo({ dataset: { p: 'notifs' } })), () => window.__v164 !== false && !!window.GYMDAY_IOS],
    ]],
    [94, '1.63.0', [
      ['📋', 'Your week in review', 'One page for a week: your workouts and gym time, new bests, the muscles with the most sets and the ones skipped, sleep, food and steps, with arrows against the week before and one thing for next week. It shows on Today from Sunday evening, and you can share a line of training to a club.', 'Open it', go(() => A.ACT.weekRecapOpen && A.ACT.weekRecapOpen()), () => window.__v163 !== false && !!window.WeekRecap],
      ['🗓', 'Try a week', 'Lay your days out over Monday to Sunday and see how many sets each body part would get and how rested each training day would be, before you save anything.', 'Try it', go(() => A.ACT.weekSimOpen && A.ACT.weekSimOpen()), () => window.__v163 !== false && !!window.WeekSim],
      ['🔎', 'Describe the exercise you want', 'In the Library, type what you are after: “upper chest no bench”, “back with dumbbells”, “legs at home”. GymDay shows what fits and how it read your words, and you can drop any part.', 'Open the Library', go(() => A.setRoot('library')), () => window.__v163 !== false && !!window.ExMean],
      ['🍬', 'Sugars, saturated fat and salt count more', 'Foods the AI reads (a typed meal, a photo, a label, a barcode) now count in the Sugars, Sat. fat and Salt bars, so they show numbers instead of “? not enough data” more often.', 'How it works', go(() => helpGo('Sugars, saturated fat and salt')), () => window.__v163 !== false && !!(window.Calories && window.Calories.on && window.Calories.on())],
      ['🍛', 'One food, many names', 'Mosaranna, pulihora, guddu kura and more names for the same dish now find it, signed out too. When GymDay is only guessing from the words, the line says Check this.', 'How it works', go(() => helpGo('One food, many names')), () => window.__v163 !== false && !!window.FOOD_NAMES],
      ['📈', 'In 12 weeks', 'On the Progress tab of an exercise you lift with weights: where your heaviest set could be in 12 weeks, as a likely range worked out from your own log. A range, not a promise.', 'How it works', go(() => helpGo('In 12 weeks')), () => window.__v163 !== false],
      ['🔄', 'Something changed', 'Patterns now notices a shift in your sleep, steps, resting heart rate, HRV, protein, calories or training: what changed, since about when, and how it compares with before.', 'Open Patterns', go(() => A.ACT.patOpen && A.ACT.patOpen()), () => window.__v163 !== false && !!(A.VIEWS && A.VIEWS.patterns)],
      ['💬', 'Ask looks through your whole log', 'For a question like “How many leg days did I do in November?”, Ask works the answer out on your phone from your whole log. GymDay asks you once before it sends the result of a lookup, and a “Looked up” line shows what it looked at.', 'How it works', go(() => helpGo('Ask (1.51)')), () => window.__v163 !== false && !!(window.Ask && window.Ask.ON && window.Ask.ON())],
      ['💡', 'Club challenge ideas', 'If you run a club with no challenge on, you get a ready-made idea each week, worked out from what the club did last week. Use it opens the challenge filled in. The Food part has one too.', 'How it works', go(() => helpGo('Club challenge ideas')), () => window.__v163 !== false && !!(window.Cloud && window.Cloud.configured)],
      ['🚀', 'Most improved', 'A new club board: this week’s weight lifted against each person’s own usual, so everyone can win it, not only the strongest.', 'How it works', go(() => helpGo('Most improved')), () => window.__v163 !== false && !!(window.Cloud && window.Cloud.configured)],
      ['🔔', 'Notifications in fresh words', 'The morning brief, the evening wrap-up and the meal reminder now say things a few different ways, so they don’t read the same every day. The numbers and what they mean don’t change.', 'How it works', go(() => helpGo('Notifications in fresh words')), () => window.__v163 !== false && !!(window.Native && window.Native.notifPage && window.Native.notifPage())],
      ['🎙', 'Voice gets your food right', 'Food names are now put right by how they sound (“pisa rat to” is pesarattu), and words still unclear can be checked with AI if you allow it: only the words go, never your voice. A more accurate voice model comes too. Both help most when your voice is soft or muffled.', 'How it works', go(() => helpGo('Voice for food')), () => window.__v163 !== false],
      ['▭', 'Slide along the bar', 'The pill is now the only bottom bar, so the choice in Settings is gone. Slide a finger along the bar and the pill opens to show the name of the tab under it.', '', null, () => window.__v163 !== false],
    ]],
    [93, '1.62.0', [
      ['✉', 'A new sign-in', 'One box for your email, then the code in boxes: the last digit signs you in. GymDay says your age back before it goes on, and remembers the email you used last on this phone.', 'How it works', go(() => helpGo('Signing in')), () => window.__v162 !== false],
      ['⇠', 'Swipe a row', 'Swipe a row to the left for its quick actions: a food (Copy to…, Delete), a set (Copy, Delete), a workout in History (Again, Delete), a supplement (Edit, Remove), an exercise in a day (Remove), a weigh-in or measurement (Delete), a chat message or comment (Copy, Delete) and a shared link (Copy link, Stop). A long swipe does the red one, and every delete has an Undo.', 'How it works', go(() => helpGo('Swipe a row')), () => window.__v162 !== false && !window.GYMDAY_WEB],
      ['☑', 'Pick several', 'Tap Select above a list to tick several at once: the foods of a day (Move, Copy, Delete), the workouts in History (Export, Delete) or the exercises of a day (Move, Copy, Remove). One Undo brings the whole lot back. In Food you can also press and hold a ticked food and drag all of them onto another meal.', 'How it works', go(() => helpGo('Pick several')), () => window.__v162 !== false],
      ['✎', 'Fix before you save', 'In Check your meal, when you type something in “Tell the AI”, the bottom button says Fix instead of Save meal, so a meal can’t be saved without the fix you just typed. After a fix there is a tick, and a new box for another one.', 'How it works', go(() => helpGo('Check your meal (1.47)')), () => window.__v162 !== false],
      ['📜', 'Terms of service', 'GymDay now has Terms of service in plain words: what you agree to, what you may post in clubs, and how to complain. They are in Settings → About GymDay. The club rules are part of them, so GymDay asks you to agree to the rules once more before your next club.', 'Read the Terms', go(() => { if (ACT.termsOpen) ACT.termsOpen(); }), () => window.__v162 !== false],
      ['▭', 'The bottom bar', 'The tab you are on shows its name in a pill, and the other tabs are icons. Badges are now a carousel too, with the grid one tap away.', '', null, () => window.__v162 !== false],
      ['✨', 'More small moves', 'The theme spreads from where you tap, steps are joined by a line, numbers roll when they change, a counter shows when a box is nearly full, a tick is drawn when you tick, and a deleted row folds away. Messages now stack, so an Undo isn’t lost to the next message, and you can select words to Copy or Share them.', 'What changed', go(() => helpGo('More small moves')), () => window.__v162 !== false],
    ]],
    [92, '1.61.0', [
      ['◔', 'Three new widgets', 'Week ring: your week as seven arcs around 2/4. Recovery: a body that shows which muscles are ready, and whether today’s workout is. Quick log: Start, Food, Photo and Weight in one row.', 'How to add one', go(() => helpGo('The Week ring widget')), () => window.__v161 !== false && !window.GYMDAY_IOS],
      ['◔', 'New widgets', 'Week ring: your week as seven arcs around 2/4. Recovery: a body that shows which muscles are ready, and whether today’s workout is. And GymDay on the Lock Screen: this week’s ring, today’s workout with the calories left and your readiness, or one line above the clock.', 'How to add one', go(() => helpGo('The Week ring widget')), () => window.__v161 !== false && !!window.GYMDAY_IOS],
      ['✨', 'Small moves', 'Choices glide to where you tap, a working button shows a moving bar, lists grow from the box you tap, and an exercise you carry leans as it moves. Deleting your account, a day or everything now needs the button held (or tapped twice).', 'How it works', go(() => helpGo('Hold to confirm')), () => window.__v161 !== false],
    ]],
    [91, '1.60.0', [
      ['🏷', 'Barcodes found far more often', 'A pack that isn’t in Open Food Facts is now looked up in USDA’s list of branded foods and in labels other GymDay users have shared, and you can ask GymDay to search the web for it. The camera also zooms in by itself, and 2× helps with small codes.', 'How it works', go(() => helpGo('Where a barcode is looked up')), () => window.__v160 !== false],
      ['🤝', 'Share a label for everyone', 'Still not found? Read the label with the camera and leave Share ticked: the next person who scans that pack gets its numbers at once. Only the product and its numbers are shared, never your name.', 'How it works', go(() => helpGo('A pack that isn’t found')), () => window.__v160 !== false],
      ['▦', 'New widgets', 'The widgets have a new, clean look, light or dark as GymDay is set (Auto follows your phone). During a workout they show just Tick set and Pause, always written in full.', 'How to add one', go(() => helpGo('The GymDay widget')), () => window.__v160 !== false],
    ]],
    [89, '1.59.0', [
      ['〰', 'Voice with no beeps', 'GymDay now has its own voice model (142 MB, downloaded once when you first use voice in English): it listens until you tap Stop or Send, with no beeps and no starting again after a pause, and the words show as you speak. It works without internet, and what you say stays on your phone.', 'How it works', go(() => helpGo('GymDay’s voice model')), () => window.__v159 !== false && !!(window.Speech && window.Speech.earsCan && window.Speech.earsCan())],
      ['🍛', 'Leans towards your foods', 'In a food box the voice model leans towards the foods you log and everyday Indian foods (idli, pongal, rajma…); in a workout box, towards your exercises. Hindi and Tamil keep the phone’s speech service.', null, null, () => window.__v159 !== false && !!(window.Speech && window.Speech.earsCan && window.Speech.earsCan())],
    ]],
    [88, '1.58.0', [
      ['🍽', 'A cleaner Add food', 'One line for the meal and the time (Change opens them), the box to type in, then Photo, Barcode and More, with tidy icons and plain tabs.', 'Open Add food', go(() => { A.setRoot('calories'); if (A.ACT.kcAdd) A.ACT.kcAdd(); }), () => window.__v158 !== false],
      ['〰', 'Voice keeps listening', 'Tap the voice button (five bars, the new look) and speak, pausing as you like: GymDay listens until you tap Stop (to check the words) or Send (to put them in).', 'How it works', go(() => helpGo('Speak instead of typing')), () => window.__v158 !== false && !!(window.Speech && window.Speech.can())],
      ['🎯', 'Hears you right far more often', 'Indian food and gym words that speech services get wrong are put right on the phone: “Italy” → idli, “pan ear” → paneer, “to rotis” → two rotis. Tap a word with a dotted line to see what was heard.', 'How it works', go(() => helpGo('How GymDay hears you right')), () => window.__v158 !== false && !!(window.Speech && window.Speech.can())],
    ]],
    [87, '1.57.0', [
      ['📤', 'Share your days', 'Tap Share above your days, tick the days, then send them to club mates you pick (they see them the next time they open GymDay), share a link with anyone, or post them to a club’s Days tab. Exercises, sets and reps go, never your weights.', 'Share days', go(() => { A.setRoot('days'); if (A.ACT.daysShare) A.ACT.daysShare(); }), () => window.__v157 !== false && !!A.ACT.daysShare],
      ['📥', 'Add days someone shared', 'A link opens GymDay on the days: pick the ones to add. Days a club mate sends you wait on Today. A code works too: Add shared days, below your days.', 'How it works', go(() => helpGo('Adding days someone shared')), () => window.__v157 !== false && !!A.ACT.daysShare],
    ]],
    [86, '1.56.0', [
      ['🎬', 'ChatGPT’s newest exercise videos', 'The latest drawings are in: 247 exercises look different, with fixes to form, camera angles and muscle colours (the lat pulldown, face pull and lateral raise among them). Holds now get into the position once and stay there: tap Play again to watch it again.', 'See the lat pulldown', go(() => { A.setRoot('library'); A.go('exercise', { id: 'lat-pulldown-wide' }); }), () => window.__v156 !== false],
    ]],
    [85, '1.55.0', [
      ['⚖', 'kg ↔ lb changes your numbers too', 'Switching between kg and lb now offers to change every weight you logged (80 kg becomes 176.4 lb). If you typed them in the new unit all along, keep them as they are.', 'Settings', go(() => A.setRoot('settings')), () => window.__v155 !== false],
      ['🌙', 'Food after midnight keeps its time', 'A late snack still counts for last night, and now shows when you really ate it: “12:40 am, after midnight”.', 'How it works', go(() => helpGo('After midnight')), () => window.__v155 !== false],
      ['💬', 'Ask steps aside', 'The Ask button gets out of the way of buttons, boxes and rows, as the + does. Signed out, Ask says to sign in instead of clearing what you typed.', null, null, () => window.__v155 !== false],
      ['⚡', 'Quicker to open', 'With a lot logged, the first screen comes sooner: the vitamin table loads once it is up.', null, null, () => window.__v155 !== false],
      ['🔧', 'Small fixes', 'Messages at the bottom are solid, titles stay readable with the biggest text, the muscle map’s Front and Back sit under its title, and the first tip on Today has its own + Add.', null, null, () => window.__v155 !== false],
    ]],
    [84, '1.54.0', [
      ['✕', 'Remove a food before you save', 'Check your meal now has ✕ on every food: tap it to take one out (the pickle, say) before you save. Undo puts it back.', 'How it works', go(() => helpGo('Check your meal (1.47)')), () => window.__v154 !== false],
      ['🍽', 'Unusual foods get a best guess', 'When the AI can’t tell what a food is, it now names the closest food it looks like, marked Guess for you to check. A photo it finds no food in has “It’s food: guess it”, and a barcode found nowhere has “No label: AI guess”.', 'How it works', go(() => helpGo('Check your meal (1.47)')), () => window.__v154 !== false],
    ]],
    [83, '1.53.0', [
      ['🎬', 'Redrawn exercise videos', 'ChatGPT redrew all 526 exercises: the red and blue follow the muscles instead of spilling onto hands and shorts, and many moves, camera angles and pieces of equipment are fixed. The pictures are full size now.', 'See the pull-up', go(() => { A.setRoot('library'); A.go('exercise', { id: 'pull-up' }); }), () => window.__v153 !== false],
    ]],
    [82, '1.52.0', [
      ['🎬', 'A video for every exercise', 'Every exercise now plays its own smooth video, drawn by ChatGPT: 60 frames a second, on repeat, muscles in red and blue. A hold shows its position. Tap ❚❚ to pause it.', 'See the bench press', go(() => { A.setRoot('library'); A.go('exercise', { id: 'bench-press' }); }), () => window.__v152 !== false],
      ['➕', '250 new exercises', 'Machines, cables and grips; calisthenics and skills; kettlebells, strongman and cardio. Each has its video, the muscles it works and a form tip. 526 in all.', 'Open the Library', go(() => A.setRoot('library')), () => window.__v152 !== false],
      ['💪', 'A picture for each part of a muscle', 'Inside a muscle, pick a part, like the upper chest or the long head of the biceps, to see its own picture and its exercises.', 'See the upper chest', go(() => { A.setRoot('library'); if (A.ACT.libMus) A.ACT.libMus({ dataset: { m: 'chest~upperChest' } }); }), () => window.__v152 !== false],
      ['🕒', 'Meal times by day, redrawn', 'One line for each day, a dot for each time you ate, coloured by meal; a bigger dot is more calories. Tap a day to see its times and foods.', 'How it works', go(() => helpGo('Meal times by day (1.52)')), () => window.__v152 !== false],
      ['🌐', 'Translate to English', 'When GymDay hears Tamil or Hindi in a food or workout box, tap English to see it in English, or tick Always English. It works without internet.', 'How it works', go(() => helpGo('Translate to English (1.52)')), () => window.__v152 !== false],
    ]],
    [81, '1.51.0', [
      ['💬', 'Ask', 'Ask about training, food or your own log: “How is my bench press going?”, “What can I do for upper chest?”. Short answers, with exercises you can add to a day. 30 questions a day; the chat is cleared when you close it.', 'Ask a question', go(() => (window.Ask && window.Ask.ON() ? A.ACT.askOpen() : helpGo('Ask (1.51)')))],
      ['🎤', 'Speak instead of typing', 'A 🎤 above the keyboard in every text box. GymDay shows what it heard before it is typed: tap a word to change it. It knows your foods and exercises, so sambar and katori come out right.', 'How it works', go(() => A.go('help', { s: 'start', i: helpAt('start', 'Speak instead') }))],
      ['🍽', 'Add food by typing, with the time', 'Add food opens on “Type what you ate”; Photo and Barcode are beside it. Choose when you ate: Now, 30 min ago, 1 hr ago or a time. Each food shows its time.', 'Add food', go(() => A.ACT.kcAddHome && A.ACT.kcAddHome())],
      ['🕒', 'Your eating pattern', 'Your usual first and last meal, meals and snacks a day, and how your energy and protein fall across the day. It describes what you logged and sets no targets.', 'Open it', go(() => A.go('eatPattern'))],
      ['🔔', 'Three notifications a day', 'Morning: readiness, sleep and your workouts this week. 2 pm: only if no food is logged yet. Evening: your meals, and your workout or a reminder of it. Each has its own switch and time.', 'Open Notifications', go(() => (window.Native && window.Native.notifPage && window.Native.notifPage() ? A.go('setPage', { p: 'notifs' }) : helpGo('Notifications (1.51)')))],
      ['💪', 'A better soreness guess', 'It is set against what each muscle is used to, and it learns from your answers. It asks less often, and you answer on the card with one tap.', 'How it works', go(() => A.go('help', { s: 'progress', i: helpAt('progress', 'How the soreness guess') }))],
      ['📅', 'Choose your next day', 'On Today, Change on the Next workout card picks the day you want to do next. It stays until you finish that workout.', 'Open Today', go(() => A.setRoot('days'))],
    ]],
    [80, '1.50.0', [
      ['🧍', 'A sharper 3D figure', 'More muscle, clearer fibres, dark hair and shorts, on black, in every exercise and every Library picture. Drag it any way you like, up and down too.', 'See the dumbbell curl', go(() => { A.setRoot('library'); A.go('exercise', { id: 'db-curl' }); })],
      ['🎯', 'Tap a muscle head', 'Target muscles now names every head: the long and short head of the biceps, the three heads of the triceps, the inner and outer calf. Tap one to see only it on the body.', 'How it works', go(() => A.go('help', { s: 'library', i: helpAt('library', 'Muscle heads') }))],
      ['💡', 'Form tip and common mistake', 'Each exercise shows its tip, the mistake people make most, and a picture of its equipment.', 'See the bench press', go(() => { A.setRoot('library'); A.go('exercise', { id: 'bench-press' }); })],
      ['💪', 'New muscle pictures, and parts of a muscle', 'The 15 muscles of the Library have new detailed pictures. Inside a muscle, pick one part of it to see the exercises for that part.', 'Open the Library', go(() => A.setRoot('library'))],
    ]],
    [79, '1.49.0', [
      ['💪', 'The muscle menu', 'The Library opens on 15 muscles, each in 3D, with how many sets it got this week. Tap one for its exercises.', 'Open the Library', go(() => A.setRoot('library'))],
      ['🧍', 'Every exercise in 3D', 'All 276 exercises move in 3D with their equipment, target muscles in red and the helpers in blue: drag to turn, pinch to zoom. Their pictures in the Library are 3D too.', 'See the bench press', go(() => { A.setRoot('library'); A.go('exercise', { id: 'bench-press' }); })],
      ['🗂', 'An exercise in tabs', 'About, History, Progress, Records (your best for 1 to 12 reps) and Club (who lifts the most on it), with similar exercises for a busy machine.', 'How it works', go(() => A.go('help', { s: 'library', i: helpAt('library', 'An exercise’s page') }))],
      ['🤸', '53 new exercises', 'Calisthenics, plyometrics and the gym ones that were missing, like the barbell shrug, the kettlebell swing and the assisted dip and pull-up machine (its weight is the help).', 'See them', go(() => { A.setRoot('library'); const l = A.libState && A.libState(); if (l) { l.view = 'all'; l.group = 'Cal'; } A.rerender(); })],
      ['📋', 'Smaller set rows, and what you did last time', 'Each set is one short row with Previous; tap it to use last time’s numbers. − and + are a choice in Settings.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Smaller set rows') }))],
      ['🔀', 'Pick the next exercise', 'Machine busy? Up next · Change lets you do any exercise that’s left next.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Pick the next exercise') }))],
      ['🔎', 'Search by muscle, or another name', 'Type traps, lats or rear delts and the exercises for it come first. Other names work too, like seated pec deck or supinated pull-up.', 'Open the Library', go(() => A.setRoot('library'))],
    ]],
    [78, '1.48.1', [
      ['🏋️', 'Weight lifted in clubs', 'Every set’s weight, added up: 3 sets of 50 kg are 150 kg. Reps don’t count, so everyone is counted the same way, with or without reps. Each person’s page shows this week, this month and in all, next to what the club lifted together.', 'How it works', go(() => A.go('help', { s: 'clubs', i: helpAt('clubs', 'Weight lifted in clubs') }))],
      ['📋', 'Importing a program reads better', 'A long program is no longer cut off, and plain names find the usual exercise: a deadlift is the conventional one, a lateral raise the dumbbell one.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Import a program') }))],
    ]],
    [77, '1.48.0', [
      ['👥', 'Clubs: Workouts, Food and Chat', 'A club now has two main parts and the chat. Records, shared days and trophies are inside Workouts.', 'Open Clubs', go(() => A.setRoot('clubs'))],
      ['🍽', 'Share your food with your clubs', 'Say yes once and club mates see the meals you log, each with its calories, protein, carbs and fat. Off, you can still look, but you are not in food challenges. Change it in Settings → Account.', 'How it works', go(() => A.go('help', { s: 'clubs', i: helpAt('clubs', 'Food in clubs') }))],
      ['📸', 'Share a meal with a photo', 'Tap the share arrow on a meal on the Food tab. Club mates can react, comment and tap “I ate this too”.', 'Open the Food tab', go(() => A.setRoot('calories'))],
      ['🥗', 'Food challenges and the food board', 'Log every day, hit your protein, eat healthy, or make your own. They count days, never how little anyone ate.', 'How it works', go(() => A.go('help', { s: 'clubs', i: helpAt('clubs', 'Food in clubs') }))],
      ['🎛', 'Workouts, food, or both', 'Tell GymDay what you use it for and it hides the rest. Nothing is deleted, and you can change it any time.', 'Open Settings', go(() => A.setRoot('settings'))],
      ['🔎', 'A cleaner Add food page', 'A bigger search box, with Photo, Barcode and Type it as large buttons. More opens the other ways.', 'Open Add food', go(() => { A.setRoot('calories'); setTimeout(() => A.ACT.kcAdd && A.ACT.kcAdd(), 300); })],
    ]],
    [76, '1.47.1', [
      ['🏁', 'A clearer first day', 'On a new phone, making your first day comes first on Today, and the Food tab starts with your daily limits. What you eat is asked in the same form.', 'Open Today', go(() => A.setRoot('days'))],
      ['✍', 'Type it on the Food tab', 'Type or say a meal straight from the Food tab, next to Photo and Scan.', 'Open Type it', go(() => { A.setRoot('calories'); setTimeout(() => A.ACT.kcType && A.ACT.kcType({ dataset: {} }), 60); })],
      ['🏋', 'The next set fills in', 'Tick a set and the next empty one starts at the same weight and reps. Change it if today is different.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'The next set fills in') }))],
      ['⚙️', 'Settings → Food', 'Calories, meal photos and AI reads, favourites and healthy marks have a page of their own in Settings.', 'Open it', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'food' }); })],
      ['🩹', 'Smaller things', '“Still sore?” is one line on Today, long favourite names show in full, and TalkBack reads every box by its own name.', 'OK', go(() => A.setRoot('days'))],
    ]],
    [75, '1.47.0', [
      ['🤖', 'One read for every meal', 'A photo, or what you type or say, is read once: each food, how much, what it is made of (the oil, ghee and sugar counted) and its calories. It takes about ten seconds.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Check your meal') }))],
      ['❓', 'It asks only when it matters', 'It estimates first. When it can’t tell and that changes the meal a lot, you answer with one tap, the numbers change at once, and GymDay remembers it for next time.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Quick check') }))],
      ['✏️', 'Put it right your way', '− and +, type what you weighed, type the calories, pick another food, or tell the AI in words what is wrong.', 'Open Type it', go(() => { A.setRoot('calories'); setTimeout(() => A.ACT.kcType && A.ACT.kcType({ dataset: {} }), 250); })],
      ['🥗', 'Healthy check and your Avoid list', 'Every food gets a green, amber or red mark, by India’s dietary guidelines. See your day, your week, and your own foods to have less often, each with a swap.', 'Open it', go(() => { A.setRoot('calories'); setTimeout(() => A.ACT.hlOpen && A.ACT.hlOpen(), 250); })],
      ['🏃', 'Over your target?', 'On a day over your calorie target, a line shows what the extra comes to as a run or a walk. Information only: nothing has to be worked off.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Over your target') }))],
      ['📋', 'Everyday foods, right without the AI too', 'No signal? “2 idli, 1 katori dal, 2 parotta with chicken salna” now use the same everyday-food list and sizes as the AI.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['★', 'Favourites on top of Recent', 'Tap ☆ on any food. One tap adds it: the same as last time, or an amount you set, with your own calories and macros if yours is different. Press and hold to arrange them.', 'Open Add food', go(() => { A.setRoot('calories'); setTimeout(() => A.ACT.kcAdd && A.ACT.kcAdd(), 300); })],
      ['🧹', 'Eating out and Compare are gone', 'Restaurant and canteen food is logged like any meal: say where it is from. The Eating out screen, restaurant menus, order screenshots and Compare two packets were removed.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Restaurant and canteen food') }))],
    ]],
    [74, '1.46.1', [
      ['📷', 'The camera for food photos', 'On Android, “Take a photo” could do nothing. GymDay now asks once to use the camera; say no and your gallery opens instead.', 'How it works', go(() => A.go('help', { s: 'trouble', i: helpAt('trouble', 'The camera doesn’t open') }))],
    ]],
    [73, '1.46.0', [
      ['📷', 'Sharper photo reads', 'Say yes once and each meal photo goes with which meal it is, veg or not, your bowl sizes and your usual foods. Look-alikes are told apart.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Sharper photo reads (1.46)') }))],
      ['⚖️', 'Photo check', 'Weigh a food from a photo now and then and tap “I weighed it”. After four checks, new photos are sized for you.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Photo check (1.46)') }))],
      ['🧠', 'It remembers', 'The food you pick for a line is used next time. A day that was only part-logged leaves your averages and the smart target.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'The food you picked is remembered (1.46)') }))],
      ['🔥', 'Truer burn', 'Steps move your everyday burn, a run inside your gym time counts once, and under 19s get the youth numbers.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Steps and your everyday burn (1.46)') }))],
      ['⌚', 'Watch check', 'GymDay compares your watch with your food and weight, and can count watch days a little lower or higher. The smart target is steadier too.', 'How it works', go(() => A.go('help', { s: 'watch', i: helpAt('watch', 'Watch check (1.46)') }))],
      ['🏋️', 'Total lifted, for real', 'Pull-ups and dips count your body weight, push-ups 64% of it, and a pair of dumbbells counts both.', 'How it works', go(() => A.go('help', { s: 'progress', i: helpAt('progress', 'Total lifted: your body and both dumbbells (1.46)') }))],
    ]],
    [72, '1.45.0', [
      ['✍️', 'Typed meals, understood', '“Podi dosa with 100 ml sambar” is two foods now, each with its own amount. A2B is no longer “2”, litres and kilos count, and large or big picks that size.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Typed meals: “with” and “and” (1.45)') }))],
      ['🥗', 'Everyday words', 'Chips, toast, salad, papad, coke, meals, dal rice, pav bhaji and about 130 more words go to the right food, with a usual amount.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Everyday words (1.45)') }))],
      ['⚖️', 'Lighter katoris', 'A katori of poha or upma is lighter than a katori of dal: about 100 g and 110 g, not 150 g.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Sizes checked (1.45)') }))],
      ['✅', 'Carbs and labels', 'Carbs are counted without fibre for every food, and a label photo whose numbers don’t add up says so.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Carbs, counted one way (1.45)') }))],
    ]],
    [71, '1.44.1', [
      ['🔑', 'Signing in with a password', 'A password sign-in that didn’t work said why behind its sheet, so nothing seemed to happen: it says so in the sheet now. And Settings → Account → Password sets one for your account.', 'How it works', go(() => A.go('help', { s: 'data', i: helpAt('data', 'A password for your account (1.44.1)') }))],
    ]],
    [70, '1.44.0', [
      ['📷', 'Scanning in one go', 'Barcodes are read by GymDay’s own camera screen now: hold the pack in the box and it reads it, checked twice so a wrong number never gets through. A light for dark corners, and Type the number.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Scanning a barcode (1.44)') }))],
      ['🏷', 'Every pack, found', 'A pack that isn’t in GymDay’s list or Open Food Facts: take a photo of its label once. It’s kept with the barcode, so the next scan finds it, even offline.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'A pack that isn’t found (1.44)') }))],
      ['✅', 'Numbers checked', 'Open Food Facts is filled in by people: kJ typed as kcal is put right, missing calories are worked out, and numbers that don’t add up are marked to check against the label.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Open Food Facts’ numbers, checked (1.44)') }))],
    ]],
    [69, '1.43.0', [
      ['📸', 'Better photo reads', 'Meal photos are read by a stronger AI (Claude Sonnet), told the sizes of a plate, katori, glass and spoon and the usual Indian servings to judge the grams by.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['❓', 'One quick question', 'A photo asks at most one short question now, only when it changes the meal a lot. Tap an answer and it goes straight on.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'One quick question (1.43)') }))],
      ['🧂', 'How it was made, counted for you', 'No more questions about the oil, salt or sugar in every dish: each is counted from what you said last time, or an estimate. Tap ✎ on the dish to change it.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'How it was made, counted for you (1.43)') }))],
    ]],
    [68, '1.42.1', [
      ['🧮', 'Food totals fixed', 'A dish added from a restaurant’s menu on the web made protein, carbs, fat and fibre show NaN on the Food tab (or a wrong number). Fixed, and the foods already logged are put right.', 'See the Food tab', go(() => A.setRoot('calories'))],
    ]],
    [67, '1.42.0', [
      ['📝', 'What you typed stays', 'A sheet closed straight after typing (a tap outside, back, a swipe down) lost what you typed. It’s kept at once now, and comes back the next time that sheet opens.', 'How it works', go(() => A.go('help', { s: 'start', i: helpAt('start', 'What you typed stays (1.42)') }))],
      ['🌙', 'After midnight', 'Until 4 am, food goes to last night: a late dinner or snack isn’t counted in the new day. Today › still takes you to the new day.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🔤', 'Spelling slips', 'sambhar, panner, omlette, protien, watermellon and other everyday slips find the food you meant, typed or searched (sambhar was counted as buttermilk).', 'Add food', go(() => { A.setRoot('calories'); if (A.ACT.kcAdd) A.ACT.kcAdd(); })],
      ['🔎', 'Exercise search', 'squats, hammer curls, chinup, skullcrusher, OHP and leg extention find their exercise, and “pull up” shows Pull-Up first.', 'Library', go(() => A.setRoot('library'))],
      ['🏋️', 'The rest follow', 'Change a set’s weight and tick it: the sets after it at the old weight follow (straight sets); sets you changed yourself are left as they are. Warm-up sets have Stop adding in their message.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'A heavier set: the rest follow (1.42)') }))],
      ['⏱', 'Smaller things', 'Times follow your phone (9:30 pm or 21:30). The weight box shows your last weight. Undo stays longer for long messages. And this What’s new is a line on Today now, not a pop-up.', 'How it works', go(() => A.go('help', { s: 'start', i: helpAt('start', 'Times, Undo and What’s new (1.42)') }))],
    ]],
    [66, '1.41.0', [
      ['☕', 'Your tea and coffee', 'Set your cup, milk and sugar once (Food → About me → Your tea and coffee): “tea” and “coffee”, typed, searched or in a meal photo, are then yours.', 'Set them', go(() => { A.setRoot('calories'); if (A.ACT.kcDrinks) A.ACT.kcDrinks(); })],
      ['±', 'Give or take', 'The day’s calories say how sure they are: “give or take 120” when some were rough guesses (a photo’s amounts, a food GymDay wasn’t sure of). Tap Eaten to see which.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['⚖️', 'Weighed raw', 'Rice, dal, oats, chicken and soya chunks have “g raw” among their amounts: type what you weighed before cooking and GymDay counts the cooked food it makes.', 'Add food', go(() => { A.setRoot('calories'); if (A.ACT.kcAdd) A.ACT.kcAdd(); })],
      ['✖️', 'Half or double', 'Tap a logged food or meal: ½, 1½ and 2× change all its numbers at once, with Undo.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🔔', 'Meal reminders', 'If breakfast, lunch or dinner isn’t logged an hour after you usually have it, a reminder. Off until you switch it on: Settings → Food.', 'Settings', go(() => A.go('setPage', { p: window.__calm === false ? 'extras' : 'food' }))],
      ['👆', 'Logged twice?', 'The same food added again within 10 minutes asks whether it was a double tap, with Undo.', 'See the Food tab', go(() => A.setRoot('calories'))],
    ]],
    [65, '1.40.0', [
      ['🎯', 'Food that counts right', '“chicken 65” is one plate (it was 65 plates, over 30,000 kcal), milk is toned milk (not curd), whey is whey protein, an idli is 40 g, an omelette is 2 eggs, and 7UP and 5 Star are found. Biryani and a burger follow what you eat.', 'Add food', go(() => { A.setRoot('calories'); if (A.ACT.kcAdd) A.ACT.kcAdd(); })],
      ['🍛', 'Usual amounts', 'With no amount typed, biryani, upma and other one-dish meals start at a plate; curries, dal, sambar and rasam at a katori (rasam was 390 g); dates at 3 and a chocolate at its small pack. “2 slices” of pizza are 2 medium slices.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Usual amounts (1.40)') }))],
      ['🧀', 'Paneer from India’s table', 'Paneer is counted from IFCT 2017: 18.9 g protein in 100 g, not the UK table’s 26 g. GymDay’s paneer dishes are worked out again with it, and Paneer 65 is new.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Paneer (1.40)') }))],
      ['💊', 'B12, vitamin D and omega-3', 'Indian dishes now count vitamin B12, vitamin D and fish omega-3, estimated from the egg, meat, fish or milk in them (the Indian table doesn’t measure them). A dish with nothing from animals counts 0.', 'See vitamins', go(() => A.go('micros', {}))],
      ['🧂', 'Salt in dosa and idli', 'Dosa, idli, appam, uttapam, paniyaram and paratha count a usual home amount of salt (their recipes listed almost none) and follow your salt setting.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🥄', 'A better Estimate', 'In How was it made?, Estimate uses what you said last time for that dish, then what you usually put in, then a usual home recipe for the dish’s size at your oil and salt. The AI’s guess comes last.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'How was it made? (1.29)') }))],
    ]],
    [64, '1.39.0', [
      ['🔎', 'Find what you had before', 'A search finds what you logged before by typing or from a photo: “milk” finds your “Milk, 1 glass”. A barcode that isn’t found stays with what you type, so the next scan finds it. Packets named only “Coffee” or “Amul” no longer come up in a search.', 'Add food', go(() => { A.setRoot('calories'); if (A.ACT.kcAdd) A.ACT.kcAdd(); })],
      ['📅', 'Another day, clearly', 'Adding on another day says so (“Add to yesterday’s lunch”), and a food logged on the wrong day moves there: tap it, then Another day › under Move to.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🥣', 'Truer amounts', 'A food table’s own bowl far from 250 ml is a small or big bowl, a boiled egg weighs 50 g (not 151 g with its water), US measures are written plainly and pounds and “1 oz yields” are gone, a little is “under 1%”, and a source’s date says when GymDay checked it.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🧾', 'Meal lines that fit', 'Each calories box says kcal, and + Another line and the total stay at the bottom with Save, which no longer lets the lines show through it. Caffeine’s bar is grey like the others until you go over, and a recipe says why its cooked weight helps.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🏋️', 'Heaviest, everywhere', 'Your record for an exercise has one name, Heaviest: on its page, in the workout, in the messages and on the finish screen (it was Top set in some places).', 'See Records', go(() => A.reset('history', 'records', {}))],
      ['💪', 'Programs and your own exercises', 'While you follow a program, Today’s Next workout and + → Start a workout go to the program’s next day. On your own exercise, tap a muscle once for one it mainly works and twice for one it only helps.', 'Go to Today', go(() => A.setRoot('days'))],
      ['😴', 'Sleep, weight and Insights', 'Recovery’s sleep moves in 15 minutes and keeps last night as it is (a watch’s 7 h 32 stays 7 h 32). Two weigh-ins on one day show their times, and Insights’ workout time is no longer cut.', 'See Recovery', go(() => A.reset('days', 'recovery', {}))],
    ]],
    [63, '1.38.0', [
      ['🩹', 'Recovery that agrees with soreness', 'On Recovery and in readiness, a muscle GymDay guesses is still sore says so beside its %, and your days list which muscles are still sore. The red level on the body map is now “needs rest”, so “sore” means one thing. The % and the score are as before.', 'See Recovery', go(() => A.reset('days', 'recovery', {}))],
      ['🎨', 'Colours that mean one thing', 'On the Food tab every bar is blue while you are getting there, green when reached or in its range, and amber when over: fibre no longer looks reached early, and fat under its range no longer looks over. Eaten marks carbs’ and fat’s share against ICMR-NIN’s ranges.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['⚖️', 'A fairer Balance my week', 'It shows from your second workout, once one is this week, counts what is coming the way Muscles does, and leaves out a muscle that is sore today.', 'See Muscles', go(() => A.reset('history', 'muscles', {}))],
      ['🗓', 'Clearer days', 'A day’s page has one “+ Add something”, not one on every line. Your days show every muscle they train (Legs: glutes too). In your first week the goal says it starts next week instead of asking for the impossible.', 'Go to Today', go(() => A.setRoot('days'))],
      ['❤️', 'No gauge after weights', 'After a weights workout the watch summary shows your heart-rate numbers without the effort gauge, which pointed at “light”.', 'Go to History', go(() => A.setRoot('history'))],
      ['✏️', 'Plainer words', '“Heaviest yet” in the workout too, a unit on Records, no “2,940 = 2,940” on Burnt, GymDay never says “I”, a plain sentence for the watch setting, how many more parts are sore, and the soreness card’s own name in Arrange.', 'Go to Today', go(() => A.setRoot('days'))],
      ['📱', 'Nothing cut', 'A food’s line keeps “F 4.5” together, Insights’ day line takes two lines, and the Eating out search hint fits.', 'See Insights', go(() => A.ACT.diOpen && A.ACT.diOpen())],
    ]],
    [62, '1.37.0', [
      ['💪', 'Muscles count every muscle', 'A squat, leg press or RDL now counts for your glutes too, not just your quads or hamstrings. Muscles shows sore, a bit sore or recovering from the same guess as Today and Recovery, and says how many more sets reach 10.', 'See Muscles', go(() => A.reset('history', 'muscles', {}))],
      ['🩹', 'Soreness from the right workout', 'Each sore muscle says which workout it is from (Back · from Pull, 4 days ago), and a workout’s page shows only the soreness it caused. The colour key is at the top of the soreness sheet.', 'See Recovery', go(() => A.reset('days', 'recovery', {}))],
      ['🍚', 'Carbs and fat as a range', 'On the Food tab, carbs and fat are under Keep within, as a range (ICMR-NIN: carbs 45–65% and fat 20–35% of your calories), not a number to reach. About me shows your daily target and opens the one place to change it.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['❤️', 'Fairer heart-rate words', 'After weights, the watch summary says “Heart rate: light” and why the average is low, instead of calling a hard workout light. Strength levels say when the one-rep weight is worked out from a set of more reps.', 'Strength levels', go(() => A.reset('history', 'strength', {}))],
      ['🔍', 'Search that understands questions', 'Search everything answers “how do I back up”, “dark mode”, “change weight unit”, “remind me” or “delete a workout”. History search finds “leg day”, a month (“november”), “last week” or a weekday, and its examples come from your own lifts.', 'Search', go(() => ACT.findOpen && ACT.findOpen())],
      ['✏️', 'Plainer words', 'Buttons say what they do (Find these foods, Estimate them, Use GymDay’s numbers), Each set records: Weight + reps or Weight only, the weekly goal says how many days are left, “heaviest yet” on a day’s exercises, and ? for a number a food doesn’t have.', 'Go to Today', go(() => A.setRoot('days'))],
      ['📱', 'Fits small phones', 'Long exercise names and “Last:” lines take a second line instead of being cut on 360-pixel-wide phones, and so does the line under a food beside − and +.', 'Go to Today', go(() => A.setRoot('days'))],
    ]],
    [61, '1.36.0', [
      ['🎯', 'Numbers that agree', 'Your day’s target and burn are the same on Today, Food and Insights, using that day’s last weigh-in. Sleep counts as enough within 15 minutes of what you need, on every screen. Resting heart rate and HRV are compared with your own usual, so they never show as a danger zone.', 'See Insights', go(() => A.go('insights'))],
      ['🧪', 'Says when it can’t tell', 'When most of a day’s foods have no sugar, saturated fat or vitamin numbers, Food and Micros say “Not enough data” instead of showing a number that looks low.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🏋️', 'Clearer in a workout', 'The aim says “on every set” and shows last time’s reps. Filling down copies only to sets of the same kind, so warm-ups and drop sets keep their own weights. One-rep max shows GymDay’s estimate until you type yours, and one tip shows at a time.', 'Go to Today', go(() => A.setRoot('days'))],
      ['😴', 'A truer sleep slider', 'Sleep on Today starts at your usual night (not a perfect one) and moves in 15 minutes.', 'Add last night’s sleep', go(() => { A.setRoot('days'); setTimeout(() => A.ACT.todaySleep && A.ACT.todaySleep(), 80); })],
      ['🔍', 'Food search, tidier', 'The same dish from two or three food tables is now one row, with “other versions” under it. Each row says where its numbers come from in plain words (Indian table, US table, GymDay’s estimate) and shows the whole name.', 'Search a food', go(() => { if (ACT.openCalories) ACT.openCalories(); setTimeout(() => ACT.kcAdd && ACT.kcAdd(), 60); })],
      ['✏️', 'Plainer words', 'Watch & Health Connect, “GymDay’s guess” for soreness, “Training at the gym”, whole sets on Muscles and Balance, Show and Equipment on the Library filters, a clear choice for starting next time from a workout’s numbers, and badges dated by the day you earned them.', 'Open the Library', go(() => A.setRoot('library'))],
      ['👆', 'Easier to tap and read', 'Small text buttons have a bigger tap area, and chart labels and small print are at least 11 px.', 'Go to Today', go(() => A.setRoot('days'))],
    ]],
    [60, '1.35.2', [
      ['🧹', 'Calmer and simpler', 'After a long real-user test, GymDay starts quieter: Today shows five kinds of card, a tip shows on three screens, the save question and the daily reminders are off at first, and How hard? is asked once per exercise. Everything is still in Settings → More features and Arrange this page.', 'Arrange Today', go(() => { A.setRoot('days'); setTimeout(() => A.ACT.homeArrange && A.ACT.homeArrange(), 60); })],
      ['✅', 'Fewer taps in a workout', 'Tap an exercise to start it, and the last set you tick finishes it. ▶ Start and Done ✓ are still there when you want them. Your first real set is 1 again after warm-ups.', 'Go to Today', go(() => A.setRoot('days'))],
      ['🍛', 'Food, tidied', 'Add food comes first on the Food tab, with Photo, Barcode and Type it (More has the rest). 333 Indian foods got a real serving (1 butter naan, 1 katori dum aloo…), Popular starts with what you eat most days, and search puts Indian everyday food first.', 'See the Food tab', go(() => A.setRoot('calories'))],
      ['🎯', 'Adding food, easier', 'Type an amount with the food, like “2 roti”, “100 g paneer” or “1 cup rice”, and tap +. Search puts the everyday food first (tea is chai with milk, egg a boiled egg), foods start at an amount people eat (a teaspoon of sugar, 10 almonds, 100 g of chicken), and the quick amounts fit what you measure in.', 'Add food now', go(() => { A.setRoot('calories'); setTimeout(() => A.ACT.kcAdd && A.ACT.kcAdd(), 80); })],
      ['😴', 'Sleep, right from Today', 'Tap Sleep on Today when last night isn’t in: slide the hours, add up to 10 screenshots of your watch app’s sleep (read together), or bring last night in from your watch with one tap. Workout, activity and day screenshots take up to 10 too.', 'Add last night’s sleep', go(() => { A.setRoot('days'); setTimeout(() => A.ACT.todaySleep && A.ACT.todaySleep(), 80); }), () => !window.Watch || window.Watch.on()],
      ['🔒', 'Your privacy, in the open', 'About has the privacy policy and a contact. Before a photo or a screenshot is read by AI, GymDay asks once and says who reads it: Claude, an AI made by Anthropic. You can turn it off in Settings → Food.', 'See About', go(() => A.go('setPage', { p: 'about' }))],
      ['🛠', 'Fixes', 'Today and Food move on to the new day when GymDay was left open overnight; Back goes to Today first; swiping a page no longer changes the tab; a new day is made only when you save its name; durations read the same everywhere.', 'Go to Today', go(() => A.setRoot('days'))],
    ]],
    [57, '1.35.1', [
      ['🧮', 'Soreness worked out for you', 'The day after a workout, GymDay works out how sore you should be from your sets, how hard they were, the time since, and whether the exercise or the muscle was new to you. Today says it, like “Triceps: sore · mostly the long head”. That’s right keeps it; Change it sets each muscle to how you feel.', 'See how sore', go(() => A.go('recovery'))],
      ['🏋️', 'Soreness in your workout', 'During a workout, each exercise says how sore the muscles it works are today, like “Chest: sore · Triceps: a bit sore”, so you know before you start it.', 'Go to Today', go(() => A.setRoot('days'))],
      ['🧑‍🏫', 'Trainer: sore parts', 'Trainer mode shows how sore each part is, the sorest first. Build me a workout goes easy on them: it keeps away from very sore parts when it can, and gives an exercise for a sore part 2 sets, not 3.', 'Build a workout', go(() => A.go('builder'))],
      ['🎛', 'Each part, if you like', 'You change soreness for the whole muscle, and GymDay spreads it over its parts by how hard each one worked. To set each head or part yourself (the long head, the upper chest…), turn on Settings → More features → Soreness for each part.', 'Open the switch', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'extras' }); })],
      ['📈', 'Bigger night charts', 'On Recovery, Your nights’ charts are about 2½ times as tall, with bigger numbers and day letters. Slide a finger along one: the night is marked and its value and day show above the chart. Open in Insights takes you to that night.', 'See your nights', go(() => A.go('recovery'))],
    ]],
    [56, '1.35', [
      ['💪', 'A new body, part by part', 'The body map is drawn again, muscle by muscle, and every muscle is split into its parts: 43 in all, like the long head, short head and brachialis of the biceps, the three heads of the triceps and of the delts, and the upper, middle and lower chest. Settings → Look → Body figure picks a male or a female figure.', 'Find exercises by muscle', go(() => A.go('bodyPick'))],
      ['🎯', 'Every exercise, part by part', 'All 223 exercises show what they hit hardest (deep red), what they work well and what they help. On the body part page, tap a part, then Best exercises: the ones that hit it hardest come first.', 'Open the Library', go(() => A.setRoot('library'))],
      ['🔍', 'Big and easy to tap', 'Tap an area of the body and it zooms in, then tap the exact part. Pinch to zoom, drag to look around, and Whole body zooms back out. The small maps on an exercise’s or a workout’s page open full screen with ⤢.', 'Try it', go(() => A.go('bodyPick'))],
      ['🩹', 'How sore are you?', 'The day after a workout, and the day after that, Today asks how sore you are. Tap the sore parts, then Save: it counts for Recovery, and stretches for those parts are one tap away. A workout’s page shows how sore it left you.', 'Open Recovery', go(() => A.go('recovery'))],
      ['👉', 'Swipe through your days', 'Insights has a card for each day with all its numbers. Swipe it left or right for the day after or before, and the charts follow. On Today, the week tile now says Workouts: 4 of 3 means 4 workouts done of the 3 you planned.', 'Open Insights', go(() => ACT.diOpen && ACT.diOpen())],
      ['🚦', 'Needs improvement', 'The zones on the charts have three steps now: green is the safe zone, amber needs improvement, and red, the danger zone, is only for what is really low.', 'Show me', go(() => ACT.diOpen && ACT.diOpen())],
      ['✏️', 'Longer food names', 'A food’s name can be up to about 100 words now, and its box grows so you can read every word. And a teaspoon typed in a meal (“2 tsp oil”) is counted as a teaspoon.', 'Go to Food', go(() => A.setRoot('calories'))],
    ]],
    [55, '1.34', [
      ['✅', 'Every food checked', 'All 32,000 foods were checked. These were far off and are fixed: curd rice and appam were counted too high; boiled kappa (tapioca), shrikhand, amrakhand, rasmalai and rasgulla too low. Restaurant-style dal makhani, paneer tikka, seekh kebab, korma, palak paneer, kadai paneer, kulfi and kheer were added, and Eating out and search show them first.', 'Open Food', go(() => ACT.openCalories && ACT.openCalories())],
    ]],
    [54, '1.33', [
      ['🚦', 'Safe zone and danger zone', 'The charts that have a healthy range now show it: a green safe zone and a red danger zone behind the line, each named on the chart. Sleep, calories eaten, protein, readiness, resting heart rate and HRV have them, and a day in the danger zone gets a red dot. Eating over your target is never a danger zone.', 'Show me', go(() => ACT.diOpen && ACT.diOpen())],
      ['⌚', 'No watch? Switch it off', 'Settings → Watch → “I have a smartwatch or band”. Switched off, everything that needs a watch is hidden and paused, and sleep is typed by hand. Nothing you logged is deleted, and a new phone asks once at the end of the short tour.', 'Open Settings', go(() => A.setRoot('settings'))],
      ['🍛', 'More than 900 new dishes', 'Foods from every part of India (athirasam, kozhukattai, sadya dishes, pithas, street food) and from around the world, from ramen and bulgogi to jollof rice, pelmeni and feijoada. No lab measures these, so each one says it was worked out from a home recipe.', 'Search a food', go(() => { if (ACT.openCalories) ACT.openCalories(); setTimeout(() => ACT.kcAdd && ACT.kcAdd(), 60); })],
      ['⚡', 'Faster food logging', 'Your usual amount comes first. Recent searches, “Did you mean”, and ＋ to add straight from the list. The sheet stays open so you can keep adding. Pick several foods at once, change a logged food with − and ＋, and copy a meal to other days.', 'Try it', go(() => { if (ACT.openCalories) ACT.openCalories(); setTimeout(() => ACT.kcAdd && ACT.kcAdd(), 60); })],
      ['🏋', 'Quicker workouts', 'Last time’s exercises come ticked. Your recent weights sit above the number pad, and “for the other sets” fills the rest in one tap. Drag ≡ to move an exercise. The exercises you do most come first in the list.', 'OK', go(() => A.setRoot('days'))],
      ['↩', 'Undo instead of “Are you sure?”', 'Deleting a workout, a day, a set, a food or a measurement happens at once, with an Undo button for a few seconds.', 'Open History', go(() => A.setRoot('history'))],
      ['📈', 'Every graph in the new look', 'All the graphs now have numbers up the side and the safe zone. Tap a graph’s name to open its page. The weekly report and the morning note say how many days were in the safe zone, and Recovery shows your sleep debt.', 'Show me', go(() => ACT.diOpen && ACT.diOpen())],
      ['📄', 'A one-page report', 'Your last 7 or 30 days on one A4 page as a PDF, to send to a coach or a doctor. Settings → Backup & export → One-page report.', 'Make one', go(() => ACT.reportOpen && ACT.reportOpen())],
      ['✨', 'Smoother everywhere', 'Tap the tab you are on to go back to the top. Enter or Done saves. The keyboard never covers the box you type in, and what you typed comes back if a sheet closes by mistake. Bigger buttons, and Clubs shows once you sign in.', 'OK', go(() => A.setRoot('days'))],
      ['✉', 'Send feedback', 'Settings → Send feedback writes an email to us with your app version and phone already in it.', 'Write one', go(() => ACT.feedback && ACT.feedback())],
    ]],
    [53, '1.32.1', [
      ['📈', 'Line graphs with numbers', 'Insights and a day’s page now draw each thing as a line through your days, twice as tall, with its numbers up the side and faint lines across. A day with nothing logged breaks the line, so it never looks like zero.', 'Show me', go(() => ACT.diOpen && ACT.diOpen())],
    ]],
    [52, '1.32', [
      ['↕', 'Move exercises during a workout', 'Press and hold an exercise’s name for a moment, then drag it up or down and let go. While you drag, every exercise folds to one line so you see the whole workout; when you let go they open again. The new order is only for this workout: your day keeps its own order. It works when you edit a saved workout too.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Changing the order of exercises (1.32)') }))],
      ['⌚', 'Sleep from your watch, made easy', 'Tell GymDay which watch you wear (OnePlus, Samsung, Noise, boAt, Fire-Boltt, Apple Watch or another) and it shows the easiest way to bring in last night’s sleep: automatically every morning, or from one screenshot of your watch’s app. A card on Today reminds you while last night isn’t in yet.', 'Set it up', go(() => ACT.sleepWatch && ACT.sleepWatch())],
    ]],
    [51, '1.31', [
      ['📊', 'Insights: your days side by side', 'Sleep, training, food, steps, readiness, heart rate and body weight as charts for the last 7 or 30 days, lined up by day. Slide a finger across to read a day. It opens from the new Last 7 days card on Today and from History.', 'Show me', go(() => ACT.diOpen && ACT.diOpen())],
      ['🗓', 'A page for every day', 'Tap a day (on Today’s card, in Insights, or in History’s week and calendar) for that day in a few sentences and charts: each workout against the time before, your sleep, food, movement and readiness. Swipe for the day before or after.', 'Open today', go(() => window.Daily && window.Daily.openDay(Date.now()))],
    ]],
    [50, '1.30', [
      ['📱', 'Ready for Android 16', 'GymDay now fits phones that draw right to the screen’s edges: nothing hides under the status bar, the phone’s buttons or the keyboard, and the back gesture closes a sheet or goes back a screen.', 'OK', go(() => A.setRoot('days')), () => !window.GYMDAY_IOS],
      ['🛡', 'Report and block in clubs', 'Any message, comment or person in a club can be reported, and a person blocked. Before using clubs you agree to the club rules. An AI answer can be reported too.', 'How it works', go(() => A.go('help', { s: 'clubs', i: helpAt('clubs', 'Report and block (1.30)') }))],
    ]],
    [49, '1.29', [
      ['🧂', 'How was it made?', 'After a meal photo, each dish asks about the oil or butter it was cooked in, salt, pepper, sugar (even jaggery or honey), milk, sauces, cheese and cream, with Estimate when you don’t know. Your answers are filled in next time.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'How was it made? (1.29)') }))],
    ]],
    [48, '1.28', [
      ['🔗', 'A recipe from a link', 'Paste a recipe site or YouTube link and it becomes one of My recipes, counted from GymDay’s own food list.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'A recipe from a link (1.28)') }))],
      ['📷', 'Import a program, or a club mate’s workout', 'A whiteboard photo or pasted program becomes your days. In a club, Do this workout makes a mate’s workout one of your days.', 'Import', go(() => { A.setRoot('days'); setTimeout(() => A.ACT.progImport(), 60); })],
      ['⌚', 'Forgot to log?', 'Your watch recorded a gym session GymDay doesn’t have? It is logged as estimated from last time, and you’re asked if the weights changed.', 'Turn it on', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'extras' }); })],
      ['🎯', 'Next milestones', 'Each main lift’s next round number, how close you are, and about when at your pace. Harder bodyweight moves come with Trainer mode.', 'See them', go(() => { A.setRoot('history'); A.go('records'); })],
      ['⚡', 'Quick Settings tiles and new dropdowns', 'Add GymDay’s Meal photo and Add food tiles to your pull-down shade. Every dropdown now opens GymDay’s own menu. And in December: your year, wrapped.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Quick Settings tiles (1.28)') }))],
    ]],
    [47, '1.27', [
      ['🏷', 'Packs and portions', 'A packet read from its label is kept in My foods, so next time it is one tap. And GymDay learns how much of a food you usually have and offers it on a photo line.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Save a pack once') }))],
      ['📶', 'Photos without signal, and Share', 'No internet? Keep the meal photo and it is read later, before anything is logged. And share a photo from your gallery or WhatsApp straight to GymDay.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Photos without signal') }))],
      ['✅', 'Best picks and workout fuel', 'A fetched menu marks what fits what is left of today. With Trainer mode on, Today says what to eat before and after your workout.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Best picks on a menu') }))],
      ['🎯', 'Your sets, and a plan when stuck', 'Set your own weekly sets for each body part. An exercise stuck for 4 weeks can start a 3-week plateau plan.', 'Set targets', go(() => { A.setRoot('history'); A.go('muscles'); setTimeout(() => A.ACT.setsGoalOpen(), 60); })],
      ['⇅', 'Arrange your Today page', 'Choose which cards show on Today and put them in your own order.', 'Arrange', go(() => { A.setRoot('days'); setTimeout(() => A.ACT.homeArrange(), 60); })],
      ['🌙', 'Evening wrap-up at 9 pm', 'One notification each evening with today’s workout, calories and protein, and what is on tomorrow; on a day with nothing logged, a reminder to log.', 'Set the time', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'extras' }); })],
    ]],
    [46, '1.26', [
      ['⚙️', 'Settings, a new look', 'Your account at the top, then tidy rows with icons that show what they are set to. Short choices are pills you tap. Sign out and Delete my account are on the Account page: tap your name. Nothing was taken out.', 'Open Settings', go(() => A.setRoot('settings'))],
      ['🧪', 'Meal photos: nutrients first', 'The photo AI now works out each food’s weight and what it holds (protein, carbs, fat, fibre), and the calories are calculated from those: 4, 4, 9 and 2 kcal a gram. It no longer needs the food to be in the food list.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Meal photos: nutrients first') }))],
      ['🏷', 'A packet in a meal photo', 'When the photo shows a packet’s nutrition table, its numbers are copied, not estimated. One tap sets 1 serving, half the pack or all of it.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'A packet in a meal photo') }))],
    ]],
    [45, '1.25', [
      ['⬆', 'Auto-progression', 'Give an exercise a rep range, say 8–12. When every set reaches the top, the next workout starts one step heavier. On each exercise’s page, while each set records weight + reps (Settings).', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Auto-progression') }))],
      ['⚡', 'Busy week', 'A 20, 25 or 30 minute version of your day: the main exercise for each body part, 2 working sets, your usual weights. Tap ⚡ Busy week when you pick your exercises.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Busy week') }))],
      ['⚖', 'Balance my week', 'The Muscles page shows the body parts still under 10 sets this week and adds a few sets for them to your next workout in one tap.', 'Open Muscles', go(() => { A.setRoot('history'); A.go('muscles'); })],
      ['💡', 'Form cues', 'With Trainer mode on, each exercise shows one short reminder in big letters while you lift. Tap it to write your own.', 'Trainer mode', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'extras' }); })],
      ['📷', 'Recipes, and What can I make?', 'Add food → My recipes reads a recipe from a photo or pasted text. What should I eat now? can look at a photo of your fridge and suggest dishes, and shows which meals are light on protein.', 'What should I eat now?', go(() => ACT.kcWhatNow && ACT.kcWhatNow())],
      ['🌅', 'Morning brief and Today widget', 'One notification each morning with your workout, calorie target and readiness. And a new home-screen widget: readiness, calories left and your next workout.', 'Set the time', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'extras' }); }), () => !!(window.Native && window.Native.todayData && S.isAndroid)],
      ['🗓', 'Your year and your month', 'The Year page shows every day you trained and logged food. The month page sets this month against the last one, fairly, and makes a picture to share.', 'Open this month', go(() => { A.setRoot('history'); A.go('recap'); })],
    ]],
    [44, '1.24', [
      ['⌚', 'Automatic from your watch', 'Sleep, resting heart rate, HRV, steps and the day\'s calories come in from Health Connect by themselves. No screenshots. What you type always wins.', 'Switch it on', go(() => { A.setRoot('settings'); A.go('setPage', { p: 'health' }); }), () => !!(window.HealthAuto && window.HealthAuto.can())],
      ['👣', 'Steps on Today', 'With a watch day, Today shows your steps next to Burnt.', 'Open Today', go(() => A.setRoot('days')), () => !!(window.HealthAuto && window.HealthAuto.can())],
      ['🧮', 'One number everywhere', 'Every screen was checked against the others. Eaten and Burnt now read the same on Today, the Food tab and the watch card, leftovers follow their food when you move or remove it, and History says which activities counted towards your week.', 'Open Food', go(() => ACT.openCalories())],
      ['⚡', 'Faster, and checked from end to end', 'The app opens sooner and the food search keeps up with your typing. Before this version went out, tens of thousands of random taps and odd entries were tried on every screen.', 'Search a food', go(() => { ACT.openCalories(); setTimeout(() => ACT.kcAdd && ACT.kcAdd(), 60); })],
    ]],
    [43, '1.23', [
      ['◎', 'Focus workout', 'One exercise at a time with big numbers. The workout still opens as the list: tap ◎ Focus in its bar.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Focus') }))],
      ['🔋', 'Readiness', 'A score from 0 to 100 on Today from your sleep, muscles, heart and food, with what to do: go heavy, go lighter or rest.', 'Show me', go(() => { A.setRoot('days'); if (ACT.readyOpen) ACT.readyOpen(); })],
      ['⭐', 'Your usual meals', 'An empty meal offers what you usually eat then. One tap adds it all.', 'Open Food', go(() => ACT.openCalories())],
      ['🤔', 'What should I eat now?', 'Foods you already eat that best fill what is left of today\'s protein and calories.', 'Ask it', go(() => ACT.kcWhatNow && ACT.kcWhatNow())],
      ['📷', 'Quick snap', 'A clear photo of a meal is logged straight away, with Edit and Undo.', 'How it works', go(() => A.go('help', { s: 'food', i: helpAt('food', 'Quick snap') }))],
      ['🔎', 'Patterns and goal dates', 'What your own log shows, like protein dropping at weekends, and when you would reach your goals at your pace.', 'Open Patterns', go(() => A.reset('history', 'patterns'))],
      ['🥣', 'My bowl, glass and spoon', 'Measure yours once and every katori, glass and spoon uses your sizes. Oil can be set per dish too.', 'Set mine', go(() => { ACT.openCalories(); setTimeout(() => ACT.kcMine && ACT.kcMine(), 60); })],
      ['❓', '“Is this right?”', 'Odd entries, like 525 kg instead of 52.5, are asked about before they count.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'Is this right') }))],
      ['🗑', 'Recently deleted', 'Anything you delete can be put back for 30 days.', 'Open it', go(() => ACT.binOpen && ACT.binOpen())],
      ['➜', 'The next set (Trainer mode)', 'After each set, a suggestion for the next one from how hard it felt.', 'How it works', go(() => A.go('help', { s: 'workout', i: helpAt('workout', 'The next set') }))],
    ]],
    [42, '1.22', [
      ['✨', 'A new look: Glass', 'Frosted cards, glowing rings and bigger numbers, in dark and light. The look from before is still there.', 'Choose the look', go(() => { A.setRoot('settings'); setTimeout(() => { const r = $('[data-bind="look"]'); if (r) { const f = r.closest('.field, .row') || r; f.scrollIntoView({ block: 'center' }); f.classList.add('find-flash'); setTimeout(() => f.classList.remove('find-flash'), 2200); } }, 80); })],
      ['◎', 'Today', 'The first tab is now Today: calories, protein, burnt, sleep, recovery and your next workout together. Your days are still on it.', 'Open Today', go(() => A.setRoot('days'))],
      ['＋', 'One + button', 'On every tab: add food, a meal photo, an activity, your weight or sleep, or start a workout.', 'Open it', go(() => { A.setRoot('days'); ACT.quickAdd(); })],
      ['🔍', 'Search everything', 'One box finds foods, exercises, past workouts, settings and help. It is the 🔍 at the top of every tab.', 'Search', go(() => ACT.findOpen())],
      ['👆', 'Charts you can touch', 'Slide a finger along any chart to read each day\'s value.', 'Open a chart', go(() => A.reset('history', 'body'))],
      ['?', 'No more guessing', 'A ? at the top of every screen says what it is for and how its numbers are worked out. Tiles marked ⓘ explain themselves when tapped.', 'Show me', go(() => { A.setRoot('history'); setTimeout(() => ACT.helpHere(), 60); })],
    ]],
  ];
  const codeNow = () => +(window.GYMDAY_APP || {}).code || 0;
  function newsHtml(since, all) {
    const shows = n => n[2].some(it => !it[5] || it[5]());          // 1.52: a version whose lines are all hidden is left out
    const list = NEWS.filter(n => n[0] > since && shows(n) && !(n[3] > since));
    const use = list.length ? list : NEWS.filter(shows).slice(0, 1);
    return `<h2>What's new</h2><p class="muted mb12">GymDay ${esc((window.GYMDAY_APP || {}).name || '')}${list.length > 1 && !all ? ` · everything since your last version` : ''}</p>
      <div class="wn">${use.map(([code, nm, items]) => (use.length > 1 ? `<div class="k2 mt12 mb8">Version ${esc(nm)}</div>` : '') + items.map((it, i) => (it[5] && !it[5]() ? '' : `<div class="wn-it"><span class="wn-ic" aria-hidden="true">${it[0]}</span><div class="grow"><div class="wn-t">${esc(it[1])}</div><div class="small muted">${esc(it[2])}</div>${it[3] ? `<button class="btn sm mt8" data-act="newsGo" data-c="${code}" data-i="${i}">${esc(it[3])} ›</button>` : ''}</div></div>`)).join('')).join('')}</div>
      <button class="btn primary block mt16" data-act="closeSheet">Got it</button>`;
  }
  const seen = () => { const m = S.meta; if (m.seenVer !== codeNow()) { m.seenVer = codeNow(); if (S.saveMeta) S.saveMeta(); } };
  // from Settings: the last big version (1.71.0) with the small steps after it
  ACT.whatsNew = el => { const given = el && el.dataset && el.dataset.since != null, big = NEWS.find(n => /\.0$/.test(n[1]) && n[2].length > 2);          // 1.73: one line of its own is read with the big one before it
     A.openSheet(newsHtml(given ? +el.dataset.since : Math.min(codeNow() - 1, big[0] - 1), !given)); seen(); };
  ACT.newsGo = el => { const n = NEWS.find(x => x[0] === +el.dataset.c), it = n && n[2][+el.dataset.i]; if (it) it[4](); };
  // after an update: once, on a tab, when nothing else is open. A fresh install starts at this version without the sheet.
  let asked = false, newsSince = null;
  function newsBanner() {
    if (newsSince == null) return '';
    return `<div class="card tap news-line" data-act="newsLine"><div class="row" style="gap:10px;align-items:center"><span aria-hidden="true">✨</span><div class="grow"><b>What’s new in ${esc((NEWS.find(n => n[2].some(it => !it[5] || it[5]())) || NEWS[0])[1].replace(/\.0$/, ''))}</b></div><span class="accent" aria-hidden="true">›</span><button class="ib news-x" data-act="newsLineX" aria-label="Hide what’s new">✕</button></div></div>`;
  }
  ACT.newsLine = () => { const s = newsSince; newsSince = null; seen(); A.openSheet(newsHtml(s == null ? (NEWS[1] ? NEWS[1][0] : 0) : s)); A.rerender(); };
  ACT.newsLineX = () => { newsSince = null; seen(); A.rerender(); };
  // read before the first screen is drawn (the tour marks itself as seen on that first draw)
  const fresh = S.meta.seenVer == null && !S.meta.toured && !D.sessions.length && !D.food.length && !D.days.length;
  function showNewSoon() {
    if (asked) return;
    const m = S.meta, code = codeNow(); if (!code) return;
    if (fresh) { asked = true; seen(); return; }                                                                    // a fresh install: the tour covers it
    if (m.seenVer != null && m.seenVer >= code) { asked = true; return; }
    if (window.__tips === false) return;
    // 1.42 (67): a line at the top of Today (What's new in 1.42 ›, ✕) instead of the sheet opening by itself over what you came to do
    if (window.__calm !== false) { asked = true; newsSince = m.seenVer == null ? 41 : m.seenVer; if (A.top().name === 'days' && !(document.querySelector('#view .news-line'))) A.rerender(); return; }
    const t = A.top(); if (!ROOTS.includes(t.name) || A.depth() !== 1 || D.active) return;
    asked = true;
    const since = m.seenVer == null ? 41 : m.seenVer;
    setTimeout(() => { const sh = $('#sheet'); if (sh && !sh.classList.contains('hidden')) { asked = false; return; } if (!ROOTS.includes(A.top().name)) { asked = false; return; } A.openSheet(newsHtml(since)); seen(); }, 700);
  }

  window.Guide = { ABOUT, WHY, NEWS, numsOf, newsHtml, tools, newsBanner, newsCheck: () => { asked = false; showNewSoon(); } };          // newsCheck: tests
})();
