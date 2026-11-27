# Hora

A calm, all-in-one time app that works on phones and computers. Open `index.html` in a browser.

**Apps:** Clock (digital or analog), Timer, Stopwatch, World Clock (with a time-travel slider), Countdown, Calendar, Time Calculator, Calculator, Converter, Random, Tasks, Notes, Focus (Pomodoro), Breathe, Habits, Stats and Settings.

The bottom dock holds four apps of your choice; the **Apps** button opens everything else. Data is stored on your device only.

Shortcuts: `K` opens apps, `1`–`4` jump to dock apps, `F` fullscreen, `Space` starts or pauses timers.

Code: `js/core.js` (routing, dock, launcher, settings, sound), `js/apps-*.js` (one block per app), `styles.css`.
`python3 build.py out.html` bundles everything into one file.
