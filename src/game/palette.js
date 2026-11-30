// Time-of-day colours. The world cycles day > sunset > night > dawn as the score grows.
import { hexToRgb, lerp, rgba, smooth } from "./util.js";

const RAW = {
  day: {
    skyTop: "#6cb6ea", skyMid: "#a9d7ef", skyBot: "#ffe3bf", far: "#a8bfdb", mid: "#e0ad83", near: "#c98556",
    groundTop: "#f7d39e", ground: "#eab47a", soilA: "#d39560", soilB: "#b5764b", soilC: "#8a5538", soilLine: "#b8774c",
    deco: "#a86a42", cloud: "#ffffff", objLight: "#c3ae97", objMid: "#9a8570", objDark: "#6f5c4c", haze: "#ffe6c6",
    rim: "#fff0d2", sunGlow: "#fff1c2", starA: 0, cloudA: 0.92, glow: 0,
  },
  sunset: {
    skyTop: "#4a5bc6", skyMid: "#c67ba3", skyBot: "#ffa86e", far: "#8a76b8", mid: "#c46f6c", near: "#9c4e52",
    groundTop: "#f2a07a", ground: "#d9825f", soilA: "#b96748", soilB: "#94503d", soilC: "#683a32", soilLine: "#9a5640",
    deco: "#87473a", cloud: "#ffc7aa", objLight: "#cf9483", objMid: "#a06c5e", objDark: "#704842", haze: "#ffad75",
    rim: "#ffc29a", sunGlow: "#ffb27a", starA: 0.18, cloudA: 0.88, glow: 0.35,
  },
  night: {
    skyTop: "#060920", skyMid: "#141a4a", skyBot: "#2f306f", far: "#1f2353", mid: "#29275e", near: "#24204e",
    groundTop: "#5b4f90", ground: "#3d3570", soilA: "#2f2a5c", soilB: "#25224c", soilC: "#18163a", soilLine: "#463f7a",
    deco: "#4d4585", cloud: "#3c4080", objLight: "#7570aa", objMid: "#524d86", objDark: "#353060", haze: "#30316f",
    rim: "#bdb6ff", sunGlow: "#c9d4ff", starA: 1, cloudA: 0.55, glow: 1,
  },
  dawn: {
    skyTop: "#3b58ac", skyMid: "#9b86c1", skyBot: "#ffc1a0", far: "#7d8bc0", mid: "#c99286", near: "#a06a66",
    groundTop: "#f4bd96", ground: "#d99c7a", soilA: "#bb7a5e", soilB: "#975c49", soilC: "#6c4038", soilLine: "#a36650",
    deco: "#8c5446", cloud: "#ffdac8", objLight: "#c9a497", objMid: "#9a786b", objDark: "#6d5048", haze: "#ffc4a4",
    rim: "#ffd6bf", sunGlow: "#ffd0b0", starA: 0.35, cloudA: 0.88, glow: 0.4,
  },
};

// Converted once to [r, g, b] so mixing every frame is cheap.
const PAL = {};
for (const [name, set] of Object.entries(RAW)) {
  PAL[name] = {};
  for (const [k, v] of Object.entries(set)) PAL[name][k] = typeof v === "string" ? hexToRgb(v) : v;
}

// Position in the cycle (0-1) and which palette sits there.
const KEYS = [
  [0, "day"], [0.3, "day"], [0.38, "sunset"], [0.46, "night"],
  [0.74, "night"], [0.82, "dawn"], [0.9, "day"], [1, "day"],
];
export const DAWN_AT = 0.82;

// Fills `out` with CSS colour strings (and numbers) for cycle position p.
export function samplePalette(p, out) {
  p = ((p % 1) + 1) % 1;
  let i = 0;
  while (i < KEYS.length - 2 && p >= KEYS[i + 1][0]) i++;
  const [p0, n0] = KEYS[i];
  const [p1, n1] = KEYS[i + 1];
  const t = p1 > p0 ? smooth((p - p0) / (p1 - p0)) : 0;
  const a = PAL[n0];
  const b = PAL[n1];
  for (const k in a) {
    const x = a[k];
    const y = b[k];
    if (typeof x === "number") out[k] = lerp(x, y, t);
    else out[k] = rgba([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]);
  }
  return out;
}
