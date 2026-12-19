# GymDay in a browser

This branch is the web copy of GymDay, served by GitHub Pages at https://nomercyninja0.github.io/GymDay/

It is made from the app's own page (`android/app/src/main/assets/www`, joined by `tools/bundle.py`) and its exercise
pictures and clips (`media/`), with a few files for browsers: a manifest and icons, `web-first.js` (tells the page it runs in
a browser; a file because the page's Content Security Policy only runs GymDay's own script files), `web.js` (the browser's
Back button) and `.nojekyll`. The code lives on the `main` branch.
The watch, Health Connect, reminders, widgets and the lock screen need the Android or iPhone app.
