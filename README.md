# Pebble Run

A tiny dinosaur, a very long run. **Pebble Run** is an endless runner that plays in the browser and installs on phones and computers like an app. Once opened, it works with no internet at all.

**Play:** https://pebble-run.vercel.app

Pebble Run is an original game: the character, art, sound and music are all made in code for this project.

## Features

- **Tight controls.** Jump with Space, Up or a tap; hold for a higher jump. Duck with Down or a swipe; in the air it drops you fast. Jumps pressed a moment early still count.
- **A living world.** The sky moves from day to sunset to a starry night with a moon, fireflies and shooting stars, then back to sunrise. Three parallax layers of mountains, mesas and dunes, and fossils in the ground.
- **Obstacles you can always see:** dark lava rocks and boulders with glowing cracks and rising embers, obsidian spikes, glowing crystals, flying beetles at three heights, double obstacles and a rolling magma ball. They grow harder as you go.
- **Gems and power-ups:** collect gems in arcs and lines. Shield saves you once, magnet pulls gems in, wings give a double jump.
- **Six outfits** for Pebble, unlocked with gems (no real money anywhere).
- **Ten trophies** and lifetime stats (runs, distance, gems, jumps, time played).
- **Keep going:** spend 25 gems once per run to continue after a hit.
- **Sound:** every effect and the background music are synthesised live with the Web Audio API.
- **App shell:** installable (web app manifest with icons and screenshots), full screen, and fully offline through a service worker that stores every game file on the first visit.
- **Phones first:** big touch buttons in the space under the track on tall phones, a one-row title layout on landscape phones, and safe-area support for notches.
- **Accessible:** keyboard play, visible focus, a reduce-motion setting (no shake or flashes), labelled controls and screen-reader announcements for results.

Lighthouse (mobile): Performance 100, Accessibility 100, Best Practices 100, SEO 100.

## Run it locally

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/ (also writes the service worker)
npm run preview   # serve the build
```

Add `?demo` to the URL to watch Pebble play by itself.

## Project layout

```
index.html            screens and the inline SVG icon set
src/main.js           screens, controls, saving, outfits, trophies, install and share
src/style.css         the interface
src/game/Game.js      loop, physics, spawning, collisions, power-ups, scoring, rendering
src/game/World.js     sky, sun and moon, stars, parallax layers, ground
src/game/pebble-draw.js  Pebble, drawn with canvas paths and 3D-style shading (also used for previews and icons)
src/game/obstacles.js, items.js, Particles.js, Sound.js, palette.js, skins.js, trophies.js, store.js
tools/icon.html       dev tool that renders the app icons with the same drawing code
tools/lineup.html     dev tool that shows Pebble and every obstacle, large, by day and by night
vite.config.js        build, plus the plugin that writes sw.js with the full offline file list
```

Progress is saved only in the player's browser (localStorage).

Made by Zain Ali Arif.
