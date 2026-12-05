// Progress and settings, saved in this browser only (localStorage). Every access is guarded,
// so private windows or blocked storage just mean progress isn't kept.
import { storage } from "../crazy.js";
const KEY = "pebble-run:v1";

export function defaults() {
  let reduced = false;
  try {
    reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    /* older browsers */
  }
  return {
    best: 0, gems: 0, totalGems: 0, bestGems: 0, runs: 0, distance: 0, jumps: 0, ducked: 0, time: 0,
    shieldSaves: 0, sawDawn: false, burned: 0, near: 0, skins: ["mint"], skin: "mint", trophies: {},
    topRuns: [], missions: null, giftDay: "",
    settings: { sound: true, music: true, vibration: true, reducedMotion: reduced, touch: true },
  };
}

export function load() {
  const def = defaults();
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return def;
    const d = JSON.parse(raw);
    return { ...def, ...d, settings: { ...def.settings, ...(d.settings || {}) } };
  } catch {
    return def;
  }
}

export function save(data) {
  try {
    storage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable */
  }
}
