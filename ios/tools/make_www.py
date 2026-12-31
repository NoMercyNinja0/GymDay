#!/usr/bin/env python3
"""Makes the iPhone app's page (www/) from the page's own files, the ones the Android app is built from (…/app/src/main/assets/www), with the
words that are about Android changed to their iPhone versions: Apple Health for Health Connect, Control Center for Quick Settings,
Face ID for the fingerprint, the Lock Screen for Android 16's capsule. Only whole phrases of the page's text are changed, never the
code. Each change must be found, so a reworded Android text is noticed here rather than slipping through. 1.59.1: the exercise pictures
and clips (the Android build's media pack, 1115 files) go in too, into www/media, where the page looks for them.
1.78: the words are changed in the page's own files, and only then are these joined and made smaller, by the same tool as Android's
(tools/bundle.py of the Android project; it needs Node with the package acorn). lines.txt beside www/ says which line of gymday.js is which. Run:
    python3 tools/make_www.py [path to the page's files] [path to the Android media folder (…/assets/www/media)]"""
import os, re, shutil, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANDROID = os.path.join(ROOT, '..', 'android')
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ANDROID, 'app', 'src', 'main', 'assets', 'www')
MEDIA = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ANDROID, 'media', 'src', 'main', 'assets', 'www', 'media')
DST = os.path.join(ROOT, 'www')
sys.path.insert(0, os.path.join(ANDROID, 'tools'))
import bundle

# 1.79 (27): parts of the page that the iPhone app doesn't have, because what they need doesn't exist for iPhones yet (Apple's guidelines 2.3.1 and 2.5.19: nothing
# dormant). push178.js: notifications from clubs, until GymDay's server can send them to iPhones (App/Push.swift)
LEFT_OUT = ('push178.js',)

# (Android words, iPhone words, how many times at least)
WORDS = [
    # 1.70: Apple's guideline 2.3.10: no other mobile platform is named anywhere in the iPhone app. Longer phrases first
    # 1.78: the workouts that come in by themselves
    ('it looks in Health Connect (on an iPhone: Apple Health) for the workouts', 'it looks in Apple Health for the workouts', 1),
    ('open your watch’s app (Samsung Health, Fitbit, Garmin Connect, Strava and others) and allow it to share workouts with Health Connect or Apple Health.',
     'open your watch’s app (Fitbit, Garmin Connect, Strava and others) and allow it to share workouts with Apple Health.', 1),
    ('some of which may come from Health Connect or Apple Health', 'some of which may come from Apple Health', 1),
    ('Some of it may come from Health Connect or Apple Health.', 'Some of it may come from Apple Health.', 1),
    ('Health Connect or Apple Health', 'Apple Health', 0),
    # 1.77: the message that asks a friend to update names both kinds of phone on Android; here the other one stays unnamed
    ('[up.android ? `Android: ${up.android}` : \'\',', '[up.android ? `Other phones: ${up.android}` : \'\',', 1),
    # 1.75: the feedback card and its Help
    ('with your app version and whether you use Android or iPhone.', 'with your app version and the kind of phone you use.', 1),
    ('your app version and whether you use Android or iPhone, and only', 'your app version and the kind of phone you use, and only', 1),
    ('(Settings → Display on the phone)', '(Settings → Display & Brightness → Text Size)', 1),
    ('It uses your phone’s own speech recognition (Google’s), so GymDay needs no microphone permission.', 'It uses your iPhone’s own speech recognition: the first time, allow the microphone and Speech Recognition.', 1),
    ('On iPhone only product barcodes are read (not QR codes or shop labels), and the camera zooms so it can focus close up. Without the camera, Google’s scanner is used on Android.',
     'Only product barcodes are read (not QR codes or shop labels), and the camera zooms so it can focus close up.', 1),
    (' Android’s own backup (1.55) brings back your log, photos and settings but not your sign-in: sign in again after a restore. Moving straight from your old phone takes everything.',
     ' An iPhone backup brings back your log, photos and settings; if GymDay asks, sign in again.', 1),
    ('(on Android, long-press the home screen → Widgets → GymDay; on iPhone, touch and hold the Home Screen → Edit → Add Widget → GymDay)', '(touch and hold the Home Screen → Edit → Add Widget → GymDay)', 1),
    ('(on Android it is called GymDay week; on iPhone, Week ring)', '(it is called Week ring)', 1),
    ("'The Quick log widget (1.61)', 'One row of four buttons: Start (today’s workout, or the one running, when it says Open), Food (Add food), Photo (a meal photo) and Weight (your body weight). Android only: on iPhone, Control Center has Start workout, Add food and Meal photo.'",
     "'Buttons in Control Center (1.61)', 'Control Center can have three GymDay buttons: Start workout, Add food and Meal photo. Open Control Center, tap + at the top left, then Add a Control, and search for GymDay.'", 1),
    ('Android must allow GymDay’s notifications.', 'Your iPhone must allow GymDay’s notifications: Settings → Notifications → GymDay.', 1),
    ('OnePlus (OHealth) and Samsung Galaxy watches share sleep with Health Connect: switch on Health Connect in their app, then Turn on automatic, and last night comes in by itself each morning. Noise, boAt and Fire-Boltt apps often don’t share sleep with Health Connect, so take a screenshot of last night in their app and choose it: GymDay reads the numbers. On an iPhone it is Apple Health: an Apple Watch and NoiseFit share sleep there.',
     'An Apple Watch shares sleep with Apple Health by itself, and NoiseFit does once you allow Sleep there: tap Turn on automatic, and last night comes in by itself each morning. Some boAt and Fire-Boltt apps don’t share sleep with Apple Health, so take a screenshot of last night in their app and choose it: GymDay reads the numbers.', 1),
    ('on Android long-press the home screen → Widgets → GymDay food; on iPhone touch and hold', 'touch and hold', 1),
    ('on Android long-press the home screen → Widgets → GymDay; on iPhone touch and hold', 'touch and hold', 1),
    (' On Android it is GymDay today in the list of widgets.', '', 1),
    ("Voice needs Google's speech service on this phone", "Voice isn’t available on this iPhone", 1),
    ('Google Play is getting the barcode scanner ready. Try again in a minute, or type the number now.', 'The barcode scanner is getting ready. Try again in a minute, or type the number now.', 1),
    ('This needs the Android app and Health Connect', 'This needs the GymDay app and Apple Health', 1),
    ('OnePlus and OPPO watches work with Android phones, so on this iPhone use', 'OnePlus and OPPO watches don’t share sleep with an iPhone: use', 1),
    ('Galaxy watches work with Android phones, so on this iPhone use', 'A Galaxy Watch doesn’t share sleep with an iPhone: use', 1),
    ('Needs the GymDay app on your Android phone, with Health Connect.', 'Needs the GymDay app on your iPhone.', 1),
    # the Terms: the iPhone app names the iPhone's own services only (the public page covers both phones)
    ('These terms cover the GymDay app for Android and iPhone, GymDay on the web,', 'These terms cover the GymDay app, GymDay on the web,', 1),
    ('Apple Health and Health Connect (only if you turn them on), and the App Store and Google Play.', 'Apple Health (only if you turn it on), and the App Store.', 1),
    ('App Store and Google Play</h3>', 'App Store</h3>', 1),
    ('These terms are between you and us only, not Apple or Google. Apple and Google are not responsible for GymDay or what is in it, do not have to support or maintain it, and are not the ones',
     'These terms are between you and us only, not Apple. Apple is not responsible for GymDay or what is in it, does not have to support or maintain it, and is not the one', 1),
    # 1.47.1: the iPhone's screen reader is VoiceOver
    ('and TalkBack reads every box by its own name.', 'and VoiceOver reads every box by its own name.', 1),
    ('Text size and TalkBack', 'Text size and VoiceOver', 4),          # (1.78: also where Help puts its new entries after this one)
    ('Every screen also works with TalkBack, the phone’s screen reader', 'Every screen also works with VoiceOver, the iPhone’s screen reader', 1),
    # 1.46.1: the camera on Android; the iPhone's own camera answer, and what 1.46.1 changes there (a photo picker closed without a photo)
    ('On Android, the first time you take a photo GymDay asks to use the camera: tap Allow. If you tap Don’t allow, your gallery opens instead, so you can still pick a photo. To allow the camera later: the phone’s Settings → Apps → GymDay → Permissions → Camera. On iPhone: Settings → GymDay → Camera.',
     'The first time you take a photo, your iPhone asks to let GymDay use the camera: tap Allow. If you tap Don’t Allow, choose Photo Library instead, so you can still pick a photo. To allow the camera later: Settings → GymDay → Camera.', 1),
    ('On Android, “Take a photo” could do nothing. GymDay now asks once to use the camera; say no and your gallery opens instead.',
     'Closing the photo picker without a photo now always lets you carry on, and Help says how to allow the camera.', 1),
    ('On Android 16 it also shows in the capsule at the top: tap the capsule for the buttons.',
     'On iPhone it also shows on the Lock Screen and in the Dynamic Island, with the same buttons.', 1),
    ('Pull down the shade, tap ✎ (edit) and drag GymDay’s “Meal photo” or “Add food” tile in.',
     'Open Control Center, tap + at the top left, then Add a Control, and search for GymDay: add “Meal photo” or “Add food”.', 1),
    ('Add GymDay’s Meal photo and Add food tiles to your pull-down shade.', 'Add GymDay’s Meal photo and Add food buttons to Control Center.', 1),
    ('Quick Settings tiles and new dropdowns', 'Control Center buttons and new dropdowns', 1),
    ('Quick Settings tiles (1.28)', 'Control Center buttons (1.28)', 2),
    ('Long-press your home screen → Widgets → GymDay → GymDay food', 'Press and hold your Home Screen, tap Edit → Add Widget → GymDay → GymDay food', 1),
    ('Press and hold your home screen, choose Widgets, then GymDay today.', 'Press and hold your Home Screen, tap Edit → Add Widget, then GymDay today.', 1),
    ('Fingerprint lock', 'Face ID lock', 1),
    ("Ask for your fingerprint or the phone\\'s PIN when GymDay opens", "Ask for Face ID or the iPhone\\'s passcode when GymDay opens", 1),
    ('Android can estimate one with no watch at all', 'an iPhone can estimate one with no watch at all', 1),
    ('Health Connect (Google Health)', 'Apple Health', 0),          # 1.36: the app says Health Connect only now
    ('Health Connect, a free app from Google', 'Apple Health', 1),
    ('Watch &amp; Google Health', 'Watch &amp; Apple Health', 0),
    ('Watch & Google Health', 'Watch & Apple Health', 0),
    ('Google Health', 'Apple Health', 0),
    ('Health Connect', 'Apple Health', 20),
    # the watch apps people have on an iPhone (Samsung Health and Google Fit are Android's); an Apple Watch shares by itself
    ('(Samsung Health, Fitbit, Garmin Connect, Zepp…)', '(Garmin Connect, Fitbit, Zepp…; an Apple Watch does it by itself)', 1),
    ('(Samsung Health, Fitbit, Garmin Connect, Strava…)', '(Garmin Connect, Fitbit, Strava…; an Apple Watch does it by itself)', 1),
    ('(Samsung Health, Fitbit, Garmin Connect, Zepp, Mi Fitness and others)', '(Garmin Connect, Fitbit, Zepp, Mi Fitness and others; an Apple Watch does it by itself)', 1),
    ('(Samsung Health, Google Fit, Fitbit, Garmin and others)', '(the Fitness app, Fitbit, Garmin and others)', 1),
    # 1.59.1: the voice panel's microphone answer, and GymDay's voice model runs on every iPhone that runs GymDay
    ('GymDay needs the microphone to hear you. Allow it in the phone’s Settings → Apps → GymDay → Permissions.',
     'GymDay needs the microphone to hear you. Allow it in Settings → GymDay → Microphone (and Speech Recognition, for the iPhone’s speech).', 1),
    ('On phones with a 64-bit chip (almost all phones from recent years).', 'On every iPhone that runs GymDay.', 1),
    # 1.66: the buttons on widgets and reminders (an iPhone shows a reminder's buttons when it is held)
    ('On Android it has two buttons: Taken ticks it off, In an hour asks again.', 'Press and hold it for two buttons: Taken ticks it off, In an hour asks again.', 1),
    ('On Android, the GymDay and Food widgets have a button with + and the name of a food', 'The GymDay and Food widgets have a button with + and the name of a food', 1),
    ('The meal reminder and the evening protein reminder have the same button, and a supplement reminder has Taken.',
     'The meal reminder and the evening protein reminder have the same button, and a supplement reminder has Taken: press and hold the reminder to see them.', 1),
    ('Each one has its own picture, and buttons for the next step', 'Each one has its own picture, and buttons for the next step when you press and hold it', 1),
    # 1.78: Help on photos without signal and Fun mode's colours
    ('If GymDay is closed, an Android phone tells you when you’re online again, and a tap has the photo read; an iPhone reminds you after an hour.',
     'If GymDay is closed, your iPhone reminds you after an hour.', 1),
    (' On Android 12 or newer, Like my phone takes the colour of your wallpaper.', '', 1),
    # 1.73: an iPhone asks once only; after that it is a switch in its Settings
    ('Your phone won’t let GymDay remind you yet, so a day can slip by without a word. Tap the button once more and choose <b>Allow</b>.',
     'Your iPhone won’t let GymDay remind you yet, so a day can slip by without a word. Tap the button once more and switch on <b>Allow Notifications</b>.', 1),
    ('GymDay can only remind you if your phone allows it.', 'GymDay can only remind you if your iPhone allows it.', 1),
]


# lines that never show on an iPhone (the phone's own answer hides them), and the guard's own list of what they are
ALLOWED = ('Capsule not showing? On a OnePlus', 'Ready for Android 16')


def main():
    if os.path.isfile(os.path.join(SRC, 'gymday.js')) or not os.path.isfile(os.path.join(SRC, 'app.js')):
        sys.exit('Not the page\'s own files at ' + SRC + ': give …/app/src/main/assets/www (this changes the words first and joins the files itself)')
    tmp = tempfile.TemporaryDirectory(); W = os.path.join(tmp.name, 'www'); shutil.copytree(SRC, W)
    i = os.path.join(W, 'index.html'); idx = open(i, encoding='utf-8').read()
    for f in LEFT_OUT:
        tag = f'<script src="{f}"></script>\n'
        if tag not in idx:
            sys.exit(f'{f} is not in index.html')
        idx = idx.replace(tag, ''); os.remove(os.path.join(W, f))
    open(i, 'w', encoding='utf-8').write(idx)
    names = bundle.TAG.findall(idx)
    page = {n: open(os.path.join(W, n), encoding='utf-8', newline='').read() for n in names}
    for old, new, at_least in WORDS:
        n = sum(t.count(old) for t in page.values())
        if n < at_least:
            sys.exit(f'Expected "{old}" at least {at_least}× in the page, found {n}: the Android words changed, so update tools/make_www.py')
        if n:
            page = {k: t.replace(old, new) for k, t in page.items()}
    for n, t in page.items():
        open(os.path.join(W, n), 'w', encoding='utf-8', newline='').write(t)
    s = '\n'.join(page.values())
    _, _, where = bundle.make(W, DST, must=True)
    open(os.path.join(ROOT, 'lines.txt'), 'w', encoding='utf-8').write('\n'.join(where) + '\n')
    # a few touches for Safari's engine: no grey flash on a tap, no callout on a long press, no text selection on buttons
    h = os.path.join(DST, 'index.html')
    html = open(h, encoding='utf-8').read()
    css = ('<style>html.ios{-webkit-text-size-adjust:100%}html.ios *{-webkit-tap-highlight-color:transparent}'
           'html.ios button,html.ios .btn,html.ios [data-act]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}'
           'html.ios input,html.ios textarea{-webkit-user-select:text;user-select:text}</style>\n')
    if '</head>' not in html:
        sys.exit('index.html has no </head>')
    html = html.replace('</head>', css + '</head>', 1)
    if 'viewport-fit' not in html:
        html = html.replace('name="viewport" content="', 'name="viewport" content="viewport-fit=cover, ', 1)
    if '127.0.0.1' in html:          # the tests' copy of the page lets it reach the stand-in server; the app's own page doesn't
        sys.exit('This is the tests\' copy of the page')
    open(h, 'w', encoding='utf-8').write(html)
    left = [w for w in ('Health Connect', 'Quick Settings', 'pull-down shade') if w in s]
    # 1.70: any other visible line that names Android or Google stops the build here (Apple turns such an app down). A line counts when
    # the word stands in a text of its own words; the code's own names (S.isAndroid, window.Android) are not texts
    # 1.78: looked for in the finished file, which has no comments any more
    ok = re.compile(r"Google Sheets|Sleep as Android|An Android phone|'Android ' ?\+|, ?Android \$|\? ?'Android' ?:|/Android \(")
    seen = []
    for line in open(os.path.join(DST, 'gymday.js'), encoding='utf-8').read().split('\n'):
        for m in re.finditer(r"(?<![\w.$])(?:Android|Google|TalkBack|Play Store)\b(?!\.| ?&&|\)|\?|;| ?\|\|)", line):
            near = line[max(0, m.start() - 70):m.end() + 70]
            if re.search(r"[a-z]{2,} [a-z]{2,}", near) and not ok.search(line[max(0, m.start() - 30):m.end() + 30]):
                seen.append(near.strip())
    seen = [x for x in seen if not any(k in x for k in ALLOWED)]
    # 1.59.1: the exercise pictures and clips (media/s, v, f, p), where the page looks for them
    if os.path.isdir(MEDIA):
        shutil.copytree(MEDIA, os.path.join(DST, 'media'))
    else:
        print('No media at', MEDIA, ': the exercise pictures and clips are left out')
    media = sum(len(f) for _, _, f in os.walk(os.path.join(DST, 'media')))
    files = sum(len(f) for _, _, f in os.walk(DST))
    if seen:
        sys.exit('Lines on the iPhone that still name another phone, put them in WORDS:\n  ' + '\n  '.join(seen[:40]))
    print('www for iPhone:', files, 'files (media:', media, ');', 'Android words left:', left or 'none')


main()
