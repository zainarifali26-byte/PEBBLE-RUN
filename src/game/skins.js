// Pebble's outfits. Gems collected in runs unlock them (no real money anywhere).
import { mixHex } from "./util.js";

const BASE = [
  { id: "mint", name: "Mint", price: 0, body: "#52cf9f", dark: "#2c9474", belly: "#e6fbf1", spike: "#ffb54d", scarf: "#ff6a4d", cheek: "#ff8fa3" },
  { id: "ember", name: "Ember", price: 150, body: "#ff7f4f", dark: "#c64a2b", belly: "#ffe5cc", spike: "#ffd166", scarf: "#3f5bf0", cheek: "#ff5d73" },
  { id: "lagoon", name: "Lagoon", price: 300, body: "#4ea9ff", dark: "#2a6bc4", belly: "#e1f2ff", spike: "#ffe066", scarf: "#ff5d8f", cheek: "#ff8fb0" },
  { id: "sakura", name: "Sakura", price: 450, body: "#ff9fc8", dark: "#cf6596", belly: "#fff1f7", spike: "#a98bff", scarf: "#2fbf8f", cheek: "#ff6f9f" },
  { id: "midnight", name: "Midnight", price: 700, body: "#5150c4", dark: "#2a2878", belly: "#cfccff", spike: "#7cf2ff", scarf: "#ffd166", cheek: "#ff8fd0", pattern: "stars" },
  { id: "golden", name: "Golden", price: 1000, body: "#ffc93f", dark: "#c18a14", belly: "#fff7d9", spike: "#ff7b4a", scarf: "#7b3fe4", cheek: "#ff8f6b", pattern: "shine" },
];

export const SKINS = BASE.map((s) => ({
  ...s,
  light: mixHex(s.body, "#ffffff", 0.38),
  outline: mixHex(s.dark, "#1e1838", 0.35),
  scarfDark: mixHex(s.scarf, "#1e1838", 0.22),
}));

export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
