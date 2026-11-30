// Pebble's outfits. Gems collected in runs unlock them (no real money anywhere).
// Each outfit's extra shades (highlights, shadows, iris) are worked out from a few base colours.
import { mixHex, hexA } from "./util.js";

const INK = "#1a1430";
const NIGHT = "#120c24";

const BASE = [
  { id: "mint", name: "Mint", price: 0, body: "#4fc99a", belly: "#e9f8ee", spike: "#ffb54d", scarf: "#ff5f45", iris: "#c9831f" },
  { id: "ember", name: "Ember", price: 150, body: "#f2774a", belly: "#ffe7cf", spike: "#ffd166", scarf: "#3f5bf0", iris: "#3c9a52" },
  { id: "lagoon", name: "Lagoon", price: 300, body: "#4aa3f5", belly: "#e3f2ff", spike: "#ffe066", scarf: "#ff5d8f", iris: "#c9831f" },
  { id: "sakura", name: "Sakura", price: 450, body: "#f797c0", belly: "#fff2f7", spike: "#a98bff", scarf: "#2fbf8f", iris: "#7a4fd0" },
  { id: "midnight", name: "Midnight", price: 700, body: "#5554c7", belly: "#d3d0ff", spike: "#7cf2ff", scarf: "#ffd166", iris: "#43d5ff", pattern: "stars" },
  { id: "golden", name: "Golden", price: 1000, body: "#f6c040", belly: "#fff7dc", spike: "#ff7b4a", scarf: "#7b3fe4", iris: "#6b4be0", pattern: "shine" },
];

export const SKINS = BASE.map((s) => ({
  ...s,
  light: mixHex(s.body, "#ffffff", 0.5),
  rim: mixHex(s.body, "#ffffff", 0.72),
  dark: mixHex(s.body, INK, 0.3),
  deep: mixHex(s.body, NIGHT, 0.58),
  bellyDark: mixHex(s.belly, s.body, 0.45),
  spikeLight: mixHex(s.spike, "#ffffff", 0.5),
  spikeDark: mixHex(s.spike, INK, 0.38),
  scarfLight: mixHex(s.scarf, "#ffffff", 0.35),
  scarfDark: mixHex(s.scarf, INK, 0.35),
  irisLight: mixHex(s.iris, "#ffffff", 0.45),
  irisDark: mixHex(s.iris, INK, 0.55),
  edge: hexA(mixHex(s.body, NIGHT, 0.7), 0.55),
  cheek: "#ff7f95",
}));

export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
