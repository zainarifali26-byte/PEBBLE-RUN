# Pebble Run

A fierce little dragon, a very long run. **Pebble Run** is an endless runner that plays in the browser and installs on phones and computers like an app. Once opened, it works with no internet at all.

**Play:** https://pebble-run.vercel.app

Pebble Run is an original game: the dragon, the art, the sound and the music are all made in code for this project.

## Features

- **A dragon with attitude.** Pebble is a young dragon drawn with 3D-style shading: horns, a glowing slit eye, teeth, smoke from the nostrils, back spikes, a spade-tipped tail and wings that open when it jumps.
- **Speed that keeps climbing.** The run starts calm and keeps getting faster, up to about three times the starting speed. Every 500 points shows a "Speed up" banner. Jumps get snappier at speed so it stays fair.
- **Tight controls.** Jump with Space, Up or a tap; hold for a higher jump. Duck with Down or a swipe; in the air it drops you fast. Jumps pressed a moment early still count.
- **Fire breath.** Gems charge a flame meter. When it glows, press F (or the flame button) and Pebble burns everything ahead for bonus points.
- **Close calls.** Passing an obstacle by a hair gives bonus points, and chaining them multiplies the bonus.
- **Daily missions and a daily gift.** Three new missions every day pay out gems, plus free gems once a day.
- **Obstacles you can always see:** dark lava rocks with glowing cracks and embers, obsidian spikes, glowing crystals, flying beetles at three heights, double obstacles and a rolling magma ball.
- **A living world.** Day, sunset, a starry night with a moon, fireflies and shooting stars, then sunrise. Three parallax layers and fossils in the ground. A flag marks your best score in the world.
- **Power-ups:** shield (saves you once), magnet (pulls gems in), wings (double jump).
- **Six dragon looks** unlocked with gems (no real money anywhere), **12 trophies**, lifetime stats and your **top 5 runs**.
- **Keep going:** spend 25 gems once per run to continue after a hit.
- **Sound:** every effect, the roar and the background music are synthesised live with the Web Audio API.
- **App shell:** installable (manifest with icons and screenshots), full screen, and fully offline through a service worker that stores every game file on the first visit.
- **Phones first:** big jump, fire and duck buttons under the track on tall phones, a one-row title layout on landscape phones, and safe-area support for notches.
- **Extra-life code.** After a crash, a small key button on the game-over card asks for a code. The right code gives one more life and the run continues from where it stopped, up to 3 times per run. Only a salted PBKDF2 hash of the code is in the source.
- **A locked note from the maker.** A small key button at the side of the title screen opens a password-protected card. The card text is encrypted (PBKDF2 + AES-256-GCM), so neither the text nor the password is in the source.
- **Accessible:** keyboard play, visible focus, a reduce-motion setting (no shake or flashes), labelled controls and screen-reader announcements for results.

## Smoothness

- Pebble's animation frames and the rock bodies are pre-drawn into images (sprites) at the screen's resolution, so each frame copies images instead of redrawing hundreds of shapes. Common frames are prepared in idle time.
- Gradients are built once and reused; the vignette is a static CSS layer.
- The canvas resolution is capped at 1.75x and drops a step automatically if a device can't keep up.
- Frame timing jitter is smoothed, and physics runs in fixed 1/120 s steps.

Measured in headless Chrome during play: about 56-60 FPS on a phone-sized screen, about 51-54 FPS with the CPU slowed 4x. Lighthouse (mobile): Accessibility, Best Practices and SEO 100. Lighthouse's Performance score is about 70-79, because its test emulates a slow phone without a GPU and the game keeps drawing animation the whole time.

## Run it locally

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/ (also writes the service worker)
npm run preview   # serve the build
```

Add `?demo` to the URL to watch Pebble play by itself (nothing is saved in demo mode).

## Project layout

```
index.html               screens and the inline SVG icon set
src/main.js              screens, controls, saving, looks, missions, trophies, install and share
src/style.css            the interface
src/game/Game.js         loop, physics, spawning, collisions, fire breath, close calls, scoring, sprites, rendering
src/game/World.js        sky, sun and moon, stars, parallax layers, ground
src/game/pebble-draw.js  the dragon, drawn with canvas paths and 3D-style shading (also used for previews and icons)
src/game/missions.js     daily missions and the daily gift
src/motion.js            shared UI motion helpers (squash, stagger, shake, celebrate) with reduced-motion support
src/secret.js            the encrypted creator card and its unlock
src/game/obstacles.js, items.js, Particles.js, Sound.js, palette.js, skins.js, trophies.js, store.js, util.js
public/fonts/            Fredoka (SIL Open Font License), self-hosted so it works offline
tools/icon.html          dev tool that renders the app icons with the same drawing code
tools/lineup.html        dev tool that shows Pebble and every obstacle, large, by day and by night
vite.config.js           build, plus the plugin that writes sw.js with the full offline file list
```

Progress is saved only in the player's browser (localStorage).

Made by Zain Ali Arif.
