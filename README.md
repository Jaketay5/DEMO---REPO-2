# RepForge

A gamified workout tracker for a 3-day split, built as an installable web app (PWA) and hosted on Netlify.

## Features
- **3-day split (D1/D2/D3)** that rotates automatically, with a muscle map showing which body parts each day hits. Fully editable in the Split tab.
- **Muay Thai bag warm-up**: timed rounds (default 3 × 2 min, 30 s rest) with combo call-outs every 15 s (punches, kicks, knees, elbows), a burnout finish each round, and a 3D demo of the current strike.
- **5-minute cool-down stretch** picked for the muscles you trained that day, plus hip flexors and glutes after kicking.
- **Guided workout mode**: set → check → rest countdown (beeps, vibration) → next set → next exercise. Session clock with a time-goal countdown that turns red when you are slacking. Screen stays awake.
- **3D exercise demos**: every exercise has an animated mannequin with target muscles glowing. Tap to expand, drag to rotate, change speed.
- **Smart progression**: "Last time" vs "Beat it" targets per set (double progression). Machine exercises know the multi-press machine tops out at 77 kg and switch to an **overload ladder** (rep climb to 20, slow negatives, pause reps, shorter rest, rest-pause, 1.5 reps, drop sets).
- **Plateau alerts**: an exercise with no weight, rep or volume best in 3 sessions (or 2+ sessions over 14 days) gets flagged with a fix, via in-app alert and notification.
- **Weekly progress photo** prompt with bodyweight, a photo timeline and a before/after slider. Photos stay on the device.
- **Gamification**: XP, levels, weekly-goal streaks with an XP multiplier, PR celebrations, 13 badges, weekly muscle heatmap.
- Backup export/import (JSON). All data is stored locally on the phone.

## Run locally
```
npm install
npm run dev
```

## Deploy
Netlify reads `netlify.toml` (build `npm run build`, publish `dist`). On iPhone open the site in Safari → Share → Add to Home Screen for full-screen mode and notifications.
