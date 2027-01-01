<p align="center">
  <img src="docs/icon.png" width="96" alt="GymDay icon">
</p>

<h1 align="center">GymDay: Workout &amp; Food Log</h1>

<p align="center">
  Your workouts, your food and your recovery in one place, made for training in India.<br>
  Android and iPhone · free · no ads · works without an account
</p>

<p align="center">
  <a href="https://github.com/NoMercyNinja0/GymDay/actions/workflows/tests.yml"><img src="https://github.com/NoMercyNinja0/GymDay/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/NoMercyNinja0/GymDay/actions/workflows/ios.yml"><img src="https://github.com/NoMercyNinja0/GymDay/actions/workflows/ios.yml/badge.svg" alt="iPhone build"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-blue" alt="Licence: MIT"></a>
  <img src="https://img.shields.io/badge/platforms-Android%20%7C%20iPhone-informational" alt="Platforms: Android and iPhone">
</p>

<p align="center">
  <b>Status:</b> version 1.81.1, in the beta tests on Google Play and TestFlight. 1.72.0 for iPhone, in review for the App Store. Try it in a browser: <a href="https://nomercyninja0.github.io/GymDay/">nomercyninja0.github.io/GymDay</a>
</p>

<p align="center">
  <img src="docs/screenshots/today.jpg" width="190" alt="Today: the trainer's advice, the next workout, readiness, sleep and the week">
  <img src="docs/screenshots/workout.jpg" width="190" alt="A workout in progress: one tap logs a set">
  <img src="docs/screenshots/exercise.jpg" width="190" alt="A bench press in 3D that turns with a finger">
  <img src="docs/screenshots/food.jpg" width="190" alt="Food: calories left, protein, carbs and fat against the day's targets">
</p>
<p align="center">
  <img src="docs/screenshots/trainer.jpg" width="190" alt="A week planned by the trainer">
  <img src="docs/screenshots/clubs.jpg" width="190" alt="Clubs: a friend's workout with every weight and a new record">
  <img src="docs/screenshots/lifted.jpg" width="190" alt="Lifted so far, next to real things like a blue whale">
  <img src="docs/screenshots/graphs.jpg" width="190" alt="Sleep of the last seven nights on a large graph">
</p>

## What it does

**A trainer in the app**
- A few questions, and it plans your week: the exercises, the sets, the reps and the weights. After a workout it says what to lift next time, and why.

**Workouts**
- 526 exercises, each with a moving 3D body you can turn all the way round, and the muscles it works.
- One tap logs a set. The next one starts from what you did last time.
- One set on each screen with large numbers and a swipe for the next, or the whole workout as a list: you choose, and the same goes for Today, the page after a workout and the exercises.
- Runs, rides and swims without sets: time, distance and heart rate, tracked with a clock, typed, or brought in from Apple Health or Health Connect by themselves.
- The workout on the lock screen, with buttons to tick a set or pause.
- Your one-rep max for each lift, and a nudge with the warm-ups when it is time to try a new one.
- Records for every exercise with all its milestones, sets a week for each muscle, soreness and recovery, and what you lifted next to real things (an elephant, a lorry, a blue whale).

**Food**
- 30,000 foods: home cooking, regional dishes, Indian packets, and the food tables of India, the US, the UK, Australia and West Africa.
- Type, say, scan or photograph a meal. The AI reads it, and you check each line before it is saved. It learns the foods you often have, and asks when it can't tell what something is.
- A packet's label is read by the phone itself, without internet. A meal photo taken without internet waits, and is read once you're online.
- Calories, protein, carbs, fat, fibre, vitamins and minerals against targets for your age, size and goal.

**Recovery**
- Sleep, resting heart rate, HRV and steps from Health Connect (Android) or Apple Health (iPhone), only when you turn it on, and a readiness score that shows what it is made of.

**Clubs**
- Start a club or join one with a code: workouts with photos, likes and comments, challenges, a weekly board and chat. Each person decides what the club sees. Report and Block are on every message and person.
- Work in with a friend: they get your workout on their phone, to do with their own weights, and both workouts say who you trained with.

**Ask, or let it do things for you**
- Ask a question about training, food or your own log. Or say "log 2 idlis for breakfast, and I slept seven hours": it does it on the screen in front of you, lists what it did, and one tap undoes it. It asks first only for what can't be undone or what other people would see.

**Fun mode, if you want it**
- Any colour you like for the whole app, bigger moments for a record, a companion, a small quest a day, and your month as a story. Every page stays where it is.

**Numbers you can check**
- When a number you live by changes, GymDay says from what to what and why, and you confirm it.
- Every health number names its source, with a link: the World Health Organization, the US CDC and NIH, India's ICMR-NIN, and published studies.

**Private by default**
- Use it on the phone only with no account, or sign in with your email to keep a copy in your account. No ads. Nothing is sold.

## How it's built

GymDay is one web app (plain HTML, CSS and JavaScript, no framework) that runs inside a small native app on each phone.

| Part | Folder | Made with |
|---|---|---|
| The app itself | `android/app/src/main/assets/www` | HTML, CSS, JavaScript; three.js for the 3D body |
| Android app | `android/` | Java, WebView, Health Connect, widgets, Quick Settings tiles, a live workout notification, barcodes and labels with ML Kit |
| iPhone app | `ios/` | Swift, WKWebView, Apple Health, widgets, Live Activity, Control Center, Share extension, labels with Vision |
| Voice | both | Moonshine's English model, on the phone: the sound never leaves it |
| Server (optional) | `server/` | Supabase (Postgres with row-level security) and one Edge Function in TypeScript |
| AI | `server/functions/gd-meal-photo` | Anthropic's Claude API, called only from the server |

Everything is saved on the phone first. With an account, a copy is kept on the server and clubs work.

Three things that made the biggest difference:

- **The exercises are drawn, not filmed.** The app used to carry a video for each one. Now the phone draws one 3D body from small files of movements: the app went from 399 MB to 53 MB, and every exercise can be turned.
- **Speed is measured.** The main pages are timed on a processor slowed down four times, with a log of 416 workouts and 1,840 foods. The slowest opens in 0.16 seconds.
- **Only what changed is written.** A ticked set adds one line to a journal beside the log, with its length and a checksum, instead of writing the whole log again; with an account, only the changed records are sent, and the server checks that both sides end up the same.

Every push is checked on GitHub: the Android app is built and its unit tests run, the server's tests run on a real Postgres in memory, the page's scripts are checked, and the iPhone app is built for the simulator.

## Folder layout

```
android/   Android app (Gradle). The web app lives in app/src/main/assets/www, the exercise pictures in media/
ios/       iPhone app: Swift code, widgets, Share extension and the Xcode project
server/    The Supabase setup, the Edge Functions and their tests
tools/     shape.js (a check)
docs/      Pictures for this README
```

## Build the Android app

You need JDK 17, the Android SDK with Android 16 (API 36) (Android Studio has both), Python 3, and Node with its package acorn. The app runs on Android 8.0 and newer.

```bash
npm install --no-save acorn    # once, in the top folder: it makes the page smaller
cd android
./gradlew assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
./gradlew testDebugUnitTest    # the Android tests (Robolectric)
```

Before every build, the `bundleWww` Gradle task runs `android/tools/bundle.py`: it joins the page's 167 scripts into one file, `gymday.js`, and its 45 style sheets into `gymday.css`, without their comments, so the phone loads two files instead of many. (Without Node or acorn they are only joined.)

The exercise pictures are in an asset pack (`media/`), which a debug APK doesn't hold. For one APK with everything in it, run `./gradlew packageReleaseUniversalApk`.

**Release builds:** copy `android/keystore.properties.example` to `android/keystore.properties`, fill in your own key, then run `./gradlew bundleRelease packageReleaseUniversalApk`. Git ignores `keystore.properties` and key files: never commit them.

## Build the iPhone app

You need a Mac with Xcode. The app runs on iOS 18 and newer.

```bash
npm install --no-save acorn         # once: it makes the page smaller
python3 ios/tools/make_www.py       # makes ios/www from the Android app's page, with Android words changed to iPhone ones
bash ios/tools/get_moonshine.sh     # downloads the speech library (about 70 MB) and checks it
open ios/GymDay.xcodeproj
```

Pick an iPhone simulator and press Run. To run on a real iPhone, use your own Apple developer team and app IDs:

```bash
GYMDAY_TEAM=YOUR_TEAM_ID GYMDAY_ID=com.yourname.gymday python3 ios/tools/gen_project.py
```

More in [ios/README.md](ios/README.md).

## Run your own server (optional)

GymDay works fully on the phone without a server. Accounts, clubs and the AI need a [Supabase](https://supabase.com) project. The steps are in [server/README.md](server/README.md): one SQL file, one Edge Function and one secret (a second function sends notifications, if you want them). Then fill in your project's URL and its **publishable** key in `android/app/src/main/assets/www/config.js`, or in the app under **Settings → Connect the GymDay server**. Never put the secret key in the app.

## Version history

GymDay's first build was on 14 November 2026. Every version since is in [CHANGELOG.md](CHANGELOG.md).

## Contributing

Bug reports, ideas and small fixes are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Security problems go by email: see [SECURITY.md](SECURITY.md).

## Privacy

Everything stays on the phone unless you sign in. Watch and health data is read only after you turn it on, and is never used for ads or sold. Read the [privacy policy](https://nomercyninja0.github.io/GymDay/privacy.html).

## Credits

The 3D body and muscles come from BodyParts3D, © The Database Center for Life Science (CC BY 4.0), shaped and animated for GymDay, and are drawn with three.js (MIT). Exercise photos come from the public-domain free-exercise-db project. Foods come from USDA FoodData Central, the Indian Nutrient Databank, ICMR-NIN's Indian Food Composition Tables 2017, the UK's CoFID, AUSNUT 2023, the FAO/INFOODS West Africa table, Open Food Facts (ODbL) and restaurant chains' published numbers. The pictures of real things are Microsoft's Fluent Emoji (MIT) or made for GymDay. Icons come from Lucide (ISC). The full list, with each licence, is in [THIRD_PARTY.md](THIRD_PARTY.md).

## Licence

GymDay's code is under the [MIT Licence](LICENSE). The 3D body, the food data, the photos and the icons keep their own licences: see [THIRD_PARTY.md](THIRD_PARTY.md).

The name "GymDay" and its icon are not covered by the MIT Licence. If you publish your own version, please give it a different name and icon.

## Author

Made by **Venu Anand A**, with help from Claude (Anthropic). Questions or ideas: open an issue, or write to gymday89@gmail.com.
