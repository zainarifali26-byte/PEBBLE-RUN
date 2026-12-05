// Entry of the CrazyGames build only (vite.config.js swaps it in for main.js): start the SDK first, then
// load the game, so saved progress is read from the SDK's Data module.
import { crazyInit } from "./crazy.js";

crazyInit().finally(() => import("./main.js"));
