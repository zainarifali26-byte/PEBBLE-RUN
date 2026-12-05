// CrazyGames integration (SDK v3). Only the `crazygames` build loads the SDK; in every other build
// (website, itch.io) each function here does nothing, so the game code can call them freely.
// Docs: https://docs.crazygames.com/sdk/intro/

export const isCrazy = import.meta.env.MODE === "crazygames";

let sdk = null; // set once init succeeds on a CrazyGames (or local test) page
let playing = false;
let adOn = false;
let platformMute = false;
let hush = () => {};
let started = null;

/** Starts the SDK (once; later calls join the same start). `setHush(on)` silences the game (used during
 * ads and for the platform mute). The CrazyGames entry (crazy-entry.js) starts it before the game loads,
 * so saved progress can come from the SDK's Data module. */
export function crazyInit(setHush) {
  if (!isCrazy) return Promise.resolve();
  if (setHush) {
    hush = setHush;
    hush(platformMute || adOn);
  }
  if (!started) started = start();
  return started;
}

async function start() {
  const s = window.CrazyGames?.SDK;
  if (!s) return;
  try {
    await s.init();
    if (s.environment === "disabled") return;
    sdk = s;
    sdk.game.loadingStart();
    const applyMute = () => {
      platformMute = !!sdk.game.settings?.muteAudio;
      hush(platformMute || adOn);
    };
    applyMute();
    sdk.game.addSettingsChangeListener(applyMute);
  } catch {
    sdk = null;
  }
}

/** The game has finished loading and shows its first screen. */
export function crazyLoaded() {
  try {
    sdk?.game.loadingStop();
  } catch {
    /* the SDK is optional at run time */
  }
}

/** Tells the platform whether the player is in active play (true) or at a break (false). */
export function crazyPlaying(on) {
  if (!sdk || on === playing) return;
  playing = on;
  try {
    if (on) sdk.game.gameplayStart();
    else sdk.game.gameplayStop();
  } catch {
    /* ignore */
  }
}

/** A short celebration from the platform, for big moments only. */
export function crazyHappy() {
  try {
    sdk?.game.happytime();
  } catch {
    /* ignore */
  }
}

function showAd(kind) {
  return new Promise((resolve) => {
    if (!sdk) return resolve(false);
    const wasPlaying = playing;
    crazyPlaying(false);
    const done = (ok) => {
      adOn = false;
      document.documentElement.classList.remove("crazy-ad");
      hush(platformMute);
      if (wasPlaying) crazyPlaying(true);
      resolve(ok);
    };
    try {
      sdk.ad.requestAd(kind, {
        adStarted: () => {
          adOn = true;
          hush(true);
          document.documentElement.classList.add("crazy-ad");
        },
        adFinished: () => done(true),
        adError: () => done(false),
      });
    } catch {
      done(false);
    }
  });
}

/** An ad at a natural break (level end, after a game over). The platform decides whether one plays;
 * the promise resolves when the game may go on. */
export function crazyBreakAd() {
  return showAd("midgame").then(() => undefined);
}

/** An ad the player chose to watch for a reward. Resolves true only if the ad played to the end. */
export function crazyRewardAd() {
  return showAd("rewarded");
}

/** True when the SDK is running, so ad buttons can be offered. */
export const crazyReady = () => !!sdk;

/** CrazyGames allows no links to other sites, install prompts or own fullscreen buttons inside the
 * game. In its build the page gets the class "crazy": CSS hides everything marked data-web-only, and
 * elements marked data-crazy-only (hidden elsewhere) are shown. */
export function crazyStripWeb() {
  if (!isCrazy) return;
  document.documentElement.classList.add("crazy");
  document.querySelectorAll("[data-crazy-only]").forEach((el) => (el.hidden = false));
  // links to other sites are taken out of the page, not only hidden
  document.querySelectorAll('a[href^="http"]').forEach((a) => a.remove());
}

/** Where progress is saved: the SDK Data module on CrazyGames (synced to the player's CrazyGames
 * account), localStorage everywhere else. Same API as localStorage. */
export const storage = {
  getItem(key) {
    try {
      if (sdk?.data) return sdk.data.getItem(key);
    } catch {
      /* fall back to this device */
    }
    return localStorage.getItem(key);
  },
  setItem(key, value) {
    try {
      if (sdk?.data) return sdk.data.setItem(key, value);
    } catch {
      /* fall back to this device */
    }
    localStorage.setItem(key, value);
  },
  removeItem(key) {
    try {
      if (sdk?.data) return sdk.data.removeItem(key);
    } catch {
      /* fall back to this device */
    }
    localStorage.removeItem(key);
  },
};
