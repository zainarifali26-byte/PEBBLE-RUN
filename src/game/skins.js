// Pebble's looks (a young dragon). Gems collected in runs unlock them (no real money anywhere).
// The ids stay the same as the first version so earlier unlocks carry over.
// Each look's extra shades (highlights, shadows, glow) are worked out from a few base colours.
import { mixHex, hexA } from "./util.js";

const INK = "#1a1430";
const NIGHT = "#0d0818";

const BASE = [
  { id: "mint", name: "Emerald", price: 0, body: "#2f9a6c", belly: "#e8c879", spike: "#173d33", horn: "#efe1bf", eye: "#ffb21f", wing: "#1f6b52" },
  { id: "ember", name: "Inferno", price: 150, body: "#b93a22", belly: "#f3b45a", spike: "#3a110c", horn: "#f2e3c2", eye: "#ffe14d", wing: "#7d1f14" },
  { id: "lagoon", name: "Frost", price: 300, body: "#4b9ad6", belly: "#e2f4ff", spike: "#e8fbff", horn: "#ffffff", eye: "#7cf2ff", wing: "#2c6aa3" },
  { id: "sakura", name: "Venom", price: 450, body: "#6b3fb5", belly: "#c8f26a", spike: "#23113d", horn: "#e9e3d0", eye: "#b6ff3c", wing: "#3f2275" },
  { id: "midnight", name: "Shadow", price: 700, body: "#34304a", belly: "#6c618f", spike: "#ff3d6e", horn: "#d8d2e6", eye: "#ff3b3b", wing: "#1c1a2b", pattern: "stars" },
  { id: "golden", name: "Golden", price: 1000, body: "#e0a52a", belly: "#fff1c9", spike: "#7a4a08", horn: "#fff8e6", eye: "#ff5a1f", wing: "#a8721a", pattern: "shine" },
];

export const SKINS = BASE.map((s) => ({
  ...s,
  light: mixHex(s.body, "#ffffff", 0.42),
  rim: mixHex(s.body, "#ffffff", 0.68),
  dark: mixHex(s.body, INK, 0.38),
  deep: mixHex(s.body, NIGHT, 0.66),
  bellyDark: mixHex(s.belly, s.body, 0.5),
  spikeLight: mixHex(s.spike, "#ffffff", 0.45),
  spikeDark: mixHex(s.spike, NIGHT, 0.4),
  hornLight: mixHex(s.horn, "#ffffff", 0.5),
  hornDark: mixHex(s.horn, "#3d2c1c", 0.6),
  eyeLight: mixHex(s.eye, "#ffffff", 0.6),
  eyeDark: mixHex(s.eye, "#5a1a00", 0.45),
  wingLight: mixHex(s.wing, "#ffffff", 0.25),
  wingDark: mixHex(s.wing, NIGHT, 0.5),
  edge: hexA(mixHex(s.body, NIGHT, 0.8), 0.6),
}));

export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
