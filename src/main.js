// Pebble Run: wires the game to the screens, controls, saved progress and the installable app shell.
import "./style.css";
import { Game, POWER_TIME } from "./game/Game.js";
import { Sound } from "./game/Sound.js";
import { SKINS, skinById } from "./game/skins.js";
import { TROPHIES } from "./game/trophies.js";
import { load, save, defaults } from "./game/store.js";
import { drawPebble } from "./game/pebble-draw.js";
import { POWER_COLOR } from "./game/items.js";
import { fmt, shortDate } from "./game/util.js";
import { unlockSecret, checkLifeCode, CODE_LIVES } from "./secret.js";
import { anim, squash, stagger, shake, celebrate, reduced, EASE, DUR } from "./motion.js";
import { dailyMissions, missionText, missionReward, applyRun, today, GIFT } from "./game/missions.js";
import { crazyInit, crazyLoaded, crazyPlaying, crazyHappy, crazyBreakAd, crazyRewardAd, crazyReady, crazyStripWeb } from "./crazy.js";

const $ = (s) => document.querySelector(s);
const REVIVE_COST = 25;
const POWER_NAMES = { shield: "Shield: one free hit", magnet: "Magnet: gems come to you", wings: "Wings: double jump" };
const OUCH = ["Ouch!", "Crash!", "So close!", "Oof!", "Rough landing!"];

let data = load();
const params = new URLSearchParams(location.search);
const demo = params.has("demo"); // plays by itself, nothing is saved
const coarse = matchMedia("(pointer: coarse)").matches;
const sound = new Sound(data.settings);

const el = {
  app: $("#app"),
  hud: $("#hud"),
  score: $("#score"),
  best: $("#hudBest"),
  gems: $("#hudGems"),
  powers: $("#powers"),
  title: $("#titleScreen"),
  pause: $("#pauseScreen"),
  over: $("#overScreen"),
  touch: $("#touch"),
  toast: $("#toast"),
  milestone: $("#milestone"),
  live: $("#live"),
  speed: $("#hudSpeed"),
  fire: $("#fireBtn"),
  fireTouch: $("#fireTouch"),
};

const pad = (n) => String(n).padStart(5, "0");

function icon(name, cls = "ico") {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", cls);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

function make(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// ---------- Feedback ----------
const toasts = [];
let toastBusy = false;
function toast(text, iconName) {
  if (toasts.length > 3) toasts.shift();
  toasts.push([text, iconName]);
  if (!toastBusy) nextToast();
}
function nextToast() {
  const item = toasts.shift();
  if (!item) {
    toastBusy = false;
    return;
  }
  toastBusy = true;
  el.toast.replaceChildren();
  if (item[1]) el.toast.append(icon(item[1]));
  el.toast.append(item[0]);
  el.toast.classList.add("is-on");
  setTimeout(() => {
    el.toast.classList.remove("is-on");
    setTimeout(nextToast, 260);
  }, 2000);
}

function milestone(n) {
  if (data.settings.reducedMotion) return;
  el.milestone.textContent = fmt(n);
  el.milestone.classList.remove("is-on");
  void el.milestone.offsetWidth;
  el.milestone.classList.add("is-on");
}

// ---------- Trophies ----------
function unlockTrophies() {
  for (const t of TROPHIES) {
    if (data.trophies[t.id] || t.value(data) < t.goal) continue;
    data.trophies[t.id] = Date.now();
    toast(`Trophy unlocked: ${t.name}`, "trophy");
  }
}

function checkScoreTrophies(score) {
  if (demo) return;
  for (const id of ["s500", "s1500", "s3000"]) {
    const t = TROPHIES.find((x) => x.id === id);
    if (!data.trophies[id] && score >= t.goal) {
      data.trophies[id] = Date.now();
      save(data);
      toast(`Trophy unlocked: ${t.name}`, "trophy");
    }
  }
}

// ---------- HUD ----------
const shown = { score: -1, powers: "", beat: false, speed: "" };
function setFire(meter, ready, active) {
  for (const b of [el.fire, el.fireTouch]) {
    b.style.setProperty("--p", active ? 1 : meter.toFixed(3));
    b.classList.toggle("is-ready", ready);
    b.classList.toggle("is-active", active);
    b.disabled = !ready;
  }
  const label = active ? "Fire breath, burning" : ready ? "Fire breath ready" : `Fire breath, charging ${Math.round(meter * 100)} percent`;
  el.fire.setAttribute("aria-label", `${label} (F)`);
  el.fireTouch.setAttribute("aria-label", label);
}
function hudFrame(g) {
  if (g.state !== "playing" && g.state !== "dying") return;
  const sp = `${g.speedFactor().toFixed(1)}x`;
  if (sp !== shown.speed) {
    shown.speed = sp;
    el.speed.textContent = sp;
  }
  if (g.score !== shown.score) {
    shown.score = g.score;
    el.score.textContent = pad(g.score);
    if (!shown.beat && data.best > 0 && g.score > data.best) {
      shown.beat = true;
      el.hud.classList.add("is-best");
      toast("New best! Keep going", "trophy");
    }
    checkScoreTrophies(g.score);
  }
  const p = g.player;
  const list = [];
  if (p.shield) list.push(["shield", 1]);
  if (p.magnet > 0) list.push(["magnet", p.magnet / POWER_TIME]);
  if (p.wings > 0) list.push(["wings", p.wings / POWER_TIME]);
  const key = list.map((x) => x[0]).join();
  if (key !== shown.powers) {
    shown.powers = key;
    el.powers.replaceChildren(
      ...list.map(([kind]) => {
        const s = make("span", "power");
        s.style.setProperty("--c", POWER_COLOR[kind]);
        s.append(icon(kind === "wings" ? "feather" : kind), make("span", "sr-only", kind));
        return s;
      }),
    );
  }
  list.forEach(([, v], i) => el.powers.children[i]?.style.setProperty("--p", v.toFixed(3)));
}

// ---------- Game ----------
const game = new Game($("#game"), {
  sound,
  settings: data.settings,
  skin: skinById(data.skin),
  autopilot: demo,
  getBest: () => data.best,
  onResize(v) {
    el.app.style.setProperty("--ground", `${v.ground * v.scale}px`);
  },
  onFrame: hudFrame,
  onGem(n) {
    el.gems.textContent = n;
  },
  onPower(kind) {
    toast(POWER_NAMES[kind], kind === "wings" ? "feather" : kind);
  },
  onMilestone(n) {
    milestone(n);
    sound.whoosh();
    toast(`Speed up! ${game.speedFactor().toFixed(1)}x`, "bolt");
  },
  onFire: setFire,
  onDawn() {
    toast("You made it through the night!", "trophy");
  },
  onOver: gameOver,
});

// ---------- Screens ----------
let mode = "title";
let counted = {};
let runId = 0;
let lastRun = null;
let overAt = 0;
let rewardUsed = false; // a rewarded ad was watched this run: one per run, and no break ad after it
let adBusy = false;

function showScreen(name) {
  mode = name;
  el.app.dataset.mode = name;
  // CrazyGames: play starts and stops with this screen (a pause from leaving the tab is not a stop)
  if (name === "playing") crazyPlaying(true);
  else if (name !== "paused" || (!document.hidden && document.hasFocus())) crazyPlaying(false);
  el.title.hidden = name !== "title";
  el.pause.hidden = name !== "paused";
  el.over.hidden = name !== "over";
  el.hud.hidden = !(name === "playing" || name === "paused");
  const touchOn = coarse && data.settings.touch;
  el.touch.hidden = !(name === "playing" && touchOn);
  el.app.dataset.touch = touchOn ? "on" : "off";
  if (name === "playing") document.activeElement?.blur?.();
  if (name === "paused") $("#resumeBtn").focus();
  if (name === "over") $("#againBtn").focus();
  if (name === "title") refreshTitle();
}

function refreshTitle() {
  $("#titleBest").textContent = fmt(data.best);
  $("#titleGems").textContent = fmt(data.gems);
  const m = dailyMissions(data);
  const open = m.list.filter((x) => !x.done).length + (data.giftDay !== today() ? 1 : 0);
  const badge = $("#missionBadge");
  badge.hidden = open === 0;
  badge.textContent = open;
}

function startRun() {
  sound.unlock();
  sound.startMusic();
  counted = {};
  runId = Date.now();
  shown.score = -1;
  shown.beat = false;
  shown.powers = "";
  shown.speed = "";
  el.powers.replaceChildren();
  setFire(0, false, false);
  el.hud.classList.remove("is-best");
  el.best.textContent = pad(data.best);
  el.gems.textContent = "0";
  el.score.textContent = pad(0);
  game.setSkin(skinById(data.skin));
  rewardUsed = false;
  game.start();
  showScreen("playing");
}

function pauseGame() {
  if (mode !== "playing" || game.state !== "playing") return;
  game.pause();
  sound.stopMusic();
  showScreen("paused");
}

function resumeGame() {
  if (mode !== "paused") return;
  sound.unlock();
  sound.startMusic();
  game.resume();
  showScreen("playing");
}

function goHome() {
  sound.stopMusic();
  game.toTitle();
  showScreen("title");
}

function gameOver(r) {
  lastRun = r;
  overAt = performance.now();
  if (demo) {
    $("#overScore").textContent = fmt(r.score);
    showScreen("over");
    return;
  }
  const prevBest = data.best;
  // A revived run reports its totals again, so only the new part is added.
  const add = (k) => r[k] - (counted[k] || 0);
  const gems = add("gems");
  data.gems += gems;
  data.totalGems += gems;
  data.jumps += add("jumps");
  data.ducked += add("ducked");
  data.shieldSaves += add("shieldSaves");
  data.distance += add("distance");
  data.time += add("time");
  data.burned += add("burned");
  data.near += add("near");
  const delta = { jumps: add("jumps"), ducked: add("ducked"), burned: add("burned"), near: add("near"), powers: add("powers") };
  const newRun = !counted.run;
  if (newRun) data.runs++;
  counted = { ...r, run: true };
  data.topRuns = [...data.topRuns.filter((x) => x.id !== runId), { id: runId, score: r.score, date: Date.now() }]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  for (const m of applyRun(data, r, delta, newRun)) toast(`Mission done: +${missionReward(m)} gems`, "target");
  const newBest = r.score > prevBest;
  if (newBest) data.best = r.score;
  data.bestGems = Math.max(data.bestGems, r.gems);
  if (r.sawDawn) data.sawDawn = true;
  unlockTrophies();
  save(data);

  $("#overTitle").textContent = newBest && prevBest > 0 ? "New record!" : OUCH[(Math.random() * OUCH.length) | 0];
  $("#overScore").textContent = fmt(r.score);
  $("#overBest").textContent = fmt(data.best);
  $("#overGems").textContent = `+${r.gems}`;
  $("#overBurned").textContent = fmt(r.burned);
  $("#overBadge").hidden = !(newBest && prevBest > 0);
  $("#reviveBtn").hidden = r.revived || data.gems < REVIVE_COST;
  $("#reviveAdBtn").hidden = !crazyReady() || rewardUsed;
  $("#codeBtn").hidden = game.run.codeLives >= CODE_LIVES;
  showScreen("over");
  el.live.textContent = `Run over. Score ${r.score}. Best ${data.best}.`;
  if (newBest && prevBest > 0) {
    sound.best();
    game.celebrate();
    crazyHappy();
  }
}

function revive() {
  if (data.gems < REVIVE_COST) return;
  data.gems -= REVIVE_COST;
  save(data);
  sound.unlock();
  sound.startMusic();
  game.revive();
  showScreen("playing");
}

async function share() {
  const score = lastRun ? lastRun.score : data.best;
  const text = `My dragon ran ${fmt(score)} in Pebble Run. Can you beat it?`;
  const url = location.origin;
  try {
    if (navigator.share) await navigator.share({ title: "Pebble Run", text, url });
    else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast("Copied. Paste it anywhere to challenge a friend.");
    }
  } catch {
    /* share cancelled */
  }
}

$("#playBtn").addEventListener("click", startRun);
// On CrazyGames, a break ad may play before the next run (the platform decides how often).
async function runAgain() {
  if (adBusy) return;
  adBusy = true;
  if (!rewardUsed) await crazyBreakAd();
  adBusy = false;
  startRun();
}
async function reviveWithAd() {
  if (adBusy) return;
  adBusy = true;
  const btn = $("#reviveAdBtn");
  btn.disabled = true;
  const ok = await crazyRewardAd();
  adBusy = false;
  btn.disabled = false;
  if (!ok) {
    btn.hidden = true;
    return toast("No ad is available right now.");
  }
  rewardUsed = true;
  sound.unlock();
  sound.startMusic();
  game.revive();
  showScreen("playing");
}
$("#againBtn").addEventListener("click", runAgain);
$("#reviveAdBtn").addEventListener("click", reviveWithAd);
$("#restartBtn").addEventListener("click", startRun);
$("#resumeBtn").addEventListener("click", resumeGame);
$("#homeBtn").addEventListener("click", goHome);
$("#overHomeBtn").addEventListener("click", goHome);
$("#reviveBtn").addEventListener("click", revive);
$("#shareBtn").addEventListener("click", share);
$("#pauseBtn").addEventListener("click", pauseGame);

// ---------- Keyboard ----------
const JUMP = new Set(["Space", "ArrowUp", "KeyW"]);
const DUCK = new Set(["ArrowDown", "KeyS"]);

addEventListener("keydown", (e) => {
  if (sheet) {
    if (e.key === "Escape") closeSheet();
    return;
  }
  const isJump = JUMP.has(e.code);
  const isDuck = DUCK.has(e.code);
  if (isJump || isDuck) {
    if (mode === "playing") {
      e.preventDefault();
      if (e.repeat) return;
      if (isJump) game.press();
      else game.setDuck(true);
      return;
    }
    const onControl = e.target.closest?.("button, input, a");
    if (isJump && !onControl && (mode === "title" || (mode === "over" && performance.now() - overAt > 500))) {
      e.preventDefault();
      startRun();
    }
    return;
  }
  if (mode === "playing" && (e.code === "KeyF" || e.code === "Enter")) {
    e.preventDefault();
    game.breathe();
    return;
  }
  if (e.key === "Escape" || e.code === "KeyP") {
    if (mode === "playing") pauseGame();
    else if (mode === "paused") resumeGame();
  }
});

addEventListener("keyup", (e) => {
  if (JUMP.has(e.code)) game.release();
  if (DUCK.has(e.code)) game.setDuck(false);
});

// ---------- Touch and mouse on the world ----------
const canvas = $("#game");
let swipe = null;
canvas.addEventListener("pointerdown", (e) => {
  if (mode === "title") return startRun();
  if (mode !== "playing") return;
  e.preventDefault();
  canvas.setPointerCapture?.(e.pointerId);
  swipe = { id: e.pointerId, y: e.clientY, ducking: false };
  game.press();
});
canvas.addEventListener("pointermove", (e) => {
  if (!swipe || e.pointerId !== swipe.id || swipe.ducking) return;
  if (e.clientY - swipe.y > 26) {
    swipe.ducking = true;
    game.release();
    game.setDuck(true);
  }
});
function endSwipe(e) {
  if (!swipe || e.pointerId !== swipe.id) return;
  game.release();
  if (swipe.ducking) game.setDuck(false);
  swipe = null;
}
canvas.addEventListener("pointerup", endSwipe);
canvas.addEventListener("pointercancel", endSwipe);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

function holdButton(btn, down, up) {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    btn.classList.add("is-down");
    down();
  });
  const off = () => {
    if (!btn.classList.contains("is-down")) return;
    btn.classList.remove("is-down");
    up();
  };
  btn.addEventListener("pointerup", off);
  btn.addEventListener("pointercancel", off);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
}
holdButton($("#jumpBtn"), () => game.press(), () => game.release());
holdButton(el.fireTouch, () => game.breathe(), () => {});
el.fire.addEventListener("click", () => game.breathe());
holdButton($("#duckBtn"), () => game.setDuck(true), () => game.setDuck(false));

// Pause when the app goes to the background.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pauseGame();
    sound.suspend();
  } else {
    sound.resume();
  }
});
addEventListener("blur", pauseGame);

// ---------- Sheets ----------
let sheet = null;
let sheetReturn = null;
const behind = [el.title, el.pause, el.over, el.hud, $("#secretBtn")];
const renderers = { "#shopSheet": renderShop, "#trophySheet": renderTrophies, "#settingsSheet": syncSettings, "#missionSheet": renderMissions, "#secretSheet": resetSecret, "#codeSheet": resetCode };

function openSheet(id, from) {
  renderers[id]?.();
  sheet = $(id);
  sheetReturn = from || document.activeElement;
  sheet.hidden = false;
  for (const s of behind) s.inert = true;
  // Follow-through: backdrop fades, the card lands with a small overshoot, its parts follow.
  const card = sheet.querySelector(".card");
  anim(sheet, [{ opacity: 0 }, { opacity: 1 }], { duration: DUR.base, easing: EASE.out });
  anim(card, [{ opacity: 0, transform: "translateY(24px) scale(.96)" }, { opacity: 1, transform: "translateY(-3px)", offset: 0.7 }, { opacity: 1, transform: "none" }], { duration: 460, easing: EASE.out });
  stagger([...card.children].filter((c) => !c.hidden), 45);
  (sheet.querySelector("[data-autofocus]") || sheet.querySelector("[data-close]"))?.focus();
}

function closeSheet() {
  if (!sheet) return;
  const closing = sheet;
  sheet = null;
  const done = () => {
    closing.hidden = true;
    if (closing.id === "secretSheet") resetSecret();
  };
  const out = anim(closing.querySelector(".card"), [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(12px) scale(.98)" }], { duration: 200, easing: EASE.in });
  anim(closing, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: EASE.in });
  if (out) out.finished.then(done, () => {});
  else done();
  for (const s of behind) s.inert = false;
  if (mode === "title") refreshTitle();
  if (mode === "over") $("#reviveBtn").hidden = !lastRun || lastRun.revived || data.gems < REVIVE_COST;
  sheetReturn?.focus?.();
}

document.addEventListener("click", (e) => {
  const opener = e.target.closest("[data-sheet]");
  if (opener) {
    sound.unlock();
    openSheet(opener.dataset.sheet, opener);
    return;
  }
  if (e.target.closest("[data-close]") || (sheet && e.target === sheet)) closeSheet();
});

// Outfits
function drawPreview(cv, s) {
  const c = cv.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  c.setTransform(2.75, 0, 0, 2.75, cv.width * 0.5 + 8, cv.height * 0.86);
  c.fillStyle = "rgba(30,24,56,0.16)";
  c.beginPath();
  c.ellipse(-2, 1.5, 24, 3.4, 0, 0, Math.PI * 2);
  c.fill();
  drawPebble(c, s, { run: 0.6, wind: 0.8, open: 0.55 }, 0.35);
}

function renderShop(focusId) {
  $("#shopGems").textContent = fmt(data.gems);
  const grid = $("#skinGrid");
  grid.replaceChildren();
  for (const s of SKINS) {
    const owned = data.skins.includes(s.id);
    const selected = data.skin === s.id;
    const card = make("div", `skin${selected ? " is-selected" : ""}`);
    const cv = make("canvas", "skin__art");
    cv.width = 320;
    cv.height = 240;
    cv.setAttribute("aria-hidden", "true");
    drawPreview(cv, s);
    const btn = make("button", "btn btn--small");
    btn.type = "button";
    btn.dataset.skin = s.id;
    if (selected) {
      btn.classList.add("btn--done");
      btn.append(icon("check"), "Wearing");
      btn.disabled = true;
    } else if (owned) {
      btn.textContent = "Wear";
      btn.setAttribute("aria-label", `Wear ${s.name}`);
      btn.addEventListener("click", () => {
        data.skin = s.id;
        save(data);
        game.setSkin(s);
        sound.click();
        renderShop(s.id);
      });
    } else {
      const short = s.price - data.gems;
      btn.append(icon(short > 0 ? "lock" : "gem", short > 0 ? "ico" : "ico ico--gem"), fmt(s.price));
      btn.setAttribute("aria-label", short > 0 ? `${s.name}: ${fmt(s.price)} gems, you need ${fmt(short)} more` : `Unlock ${s.name} for ${fmt(s.price)} gems`);
      btn.disabled = short > 0;
      btn.addEventListener("click", () => {
        if (data.gems < s.price) return;
        data.gems -= s.price;
        data.skins.push(s.id);
        data.skin = s.id;
        unlockTrophies();
        save(data);
        game.setSkin(s);
        sound.power();
        toast(`${s.name} look unlocked`, "shirt");
        renderShop(s.id);
      });
    }
    card.append(cv, make("h3", "skin__name", s.name), btn);
    grid.append(card);
  }
  if (focusId) grid.querySelector(`[data-skin="${focusId}"]`)?.focus();
}

// Trophies and stats
function renderTrophies() {
  const done = TROPHIES.filter((t) => data.trophies[t.id]).length;
  $("#trophyCount").textContent = `${done} / ${TROPHIES.length}`;
  const meters = data.distance / 10;
  const stats = [
    ["Best", fmt(data.best)],
    ["Runs", fmt(data.runs)],
    ["Distance", meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${fmt(meters)} m`],
    ["Gems found", fmt(data.totalGems)],
    ["Jumps", fmt(data.jumps)],
    ["Played", `${fmt(data.time / 60)} min`],
  ];
  $("#statGrid").replaceChildren(
    ...stats.map(([k, v]) => {
      const d = make("div");
      d.append(make("dt", "", k), make("dd", "", v));
      return d;
    }),
  );
  const top = $("#topRuns");
  if (!data.topRuns.length) {
    top.replaceChildren(make("li", "empty", "No runs yet. Your best five will show here."));
  } else {
    top.replaceChildren(
      ...data.topRuns.map((x) => {
        const li = make("li");
        li.append(make("b", "", fmt(x.score)), make("span", "", shortDate(x.date)));
        return li;
      }),
    );
  }
  $("#trophyList").replaceChildren(
    ...TROPHIES.map((t) => {
      const isDone = !!data.trophies[t.id];
      const li = make("li", `trophy${isDone ? " is-done" : ""}`);
      const ic = make("span", "trophy__icon");
      ic.append(icon(isDone ? "trophy" : "lock"));
      const body = make("div");
      const v = Math.min(t.value(data), t.goal);
      body.append(make("h3", "", t.name), make("p", "", isDone ? `${t.desc} Done.` : `${t.desc} ${fmt(v)} / ${fmt(t.goal)}`));
      if (!isDone && t.goal > 1) {
        const bar = make("div", "trophy__bar");
        const fill = make("i");
        fill.style.width = `${(v / t.goal) * 100}%`;
        bar.append(fill);
        body.append(bar);
      }
      li.append(ic, body);
      return li;
    }),
  );
}

// Missions and the daily gift
function renderMissions() {
  const m = dailyMissions(data);
  $("#missionGems").textContent = fmt(data.gems);
  const claimed = data.giftDay === today();
  const btn = $("#giftBtn");
  btn.disabled = claimed;
  btn.textContent = claimed ? "Claimed" : `Claim ${GIFT}`;
  $("#giftText").textContent = claimed ? "Come back tomorrow for more." : `${GIFT} free gems, every day.`;
  $("#missionList").replaceChildren(
    ...m.list.map((x) => {
      const li = make("li", `mission${x.done ? " is-done" : ""}`);
      const reward = make("span", "mission__reward");
      reward.append(icon(x.done ? "check" : "gem", x.done ? "ico" : "ico ico--gem"), x.done ? "Done" : `+${missionReward(x)}`);
      const bar = make("div", "mission__bar");
      const fill = make("i");
      fill.style.width = `${(x.progress / x.goal) * 100}%`;
      bar.append(fill);
      li.append(make("h3", "", missionText(x)), reward, bar, make("p", "mission__count", `${fmt(x.progress)} / ${fmt(x.goal)}`));
      return li;
    }),
  );
}
$("#giftBtn").addEventListener("click", () => {
  if (data.giftDay === today()) return;
  data.giftDay = today();
  data.gems += GIFT;
  save(data);
  sound.power();
  toast(`+${GIFT} gems`, "gift");
  renderMissions();
});

// Settings
function syncSettings() {
  document.querySelectorAll("[data-setting]").forEach((input) => {
    input.checked = !!data.settings[input.dataset.setting];
  });
}
document.querySelectorAll("[data-setting]").forEach((input) => {
  input.addEventListener("change", () => {
    const key = input.dataset.setting;
    data.settings[key] = input.checked;
    save(data);
    if (key === "sound") sound.setSfx(input.checked);
    if (key === "reducedMotion") document.documentElement.classList.toggle("reduce-motion", input.checked);
    if (key === "music") {
      sound.unlock();
      sound.musicOn = input.checked;
      if (input.checked && (mode === "playing" || mode === "paused")) {
        if (mode === "playing") sound.startMusic();
      } else sound.stopMusic();
    }
    syncSettings();
  });
});
if (!("vibrate" in navigator)) $("#vibeRow").hidden = true;
if (!coarse) $("#touchRow").hidden = true;

let resetArmed = false;
$("#resetBtn").addEventListener("click", (e) => {
  if (!resetArmed) {
    resetArmed = true;
    e.currentTarget.textContent = "Tap again to erase everything";
    setTimeout(() => {
      resetArmed = false;
      $("#resetBtn").textContent = "Reset progress";
    }, 3000);
    return;
  }
  const settings = data.settings;
  data = { ...defaults(), settings };
  game.o.settings = settings;
  save(data);
  game.setSkin(skinById(data.skin));
  resetArmed = false;
  e.currentTarget.textContent = "Reset progress";
  toast("Progress reset");
  refreshTitle();
});

// ---------- Install, full screen, offline ----------
let installPrompt = null;
const installBtn = $("#installBtn");
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  installBtn.hidden = false;
});
if (isIOS && !standalone) installBtn.hidden = false;
installBtn.addEventListener("click", async () => {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installBtn.hidden = true;
  } else {
    openSheet("#installSheet", installBtn);
  }
});
addEventListener("appinstalled", () => {
  installBtn.hidden = true;
  toast("Pebble Run is on your home screen");
});

const fullBtn = $("#fullBtn");
if (document.fullscreenEnabled && !standalone) {
  fullBtn.hidden = false;
  fullBtn.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  });
}

document.documentElement.classList.toggle("reduce-motion", !!data.settings.reducedMotion);
document.querySelectorAll("[data-squash]").forEach(squash);

// ---------- Locked creator card ----------
const secretForm = $("#secretForm");
const secretPass = $("#secretPass");
const secretError = $("#secretError");
const secretSubmit = $("#secretSubmit");
const secretReveal = $("#secretReveal");
let secretBusy = false;

function resetSecret() {
  secretForm.hidden = false;
  secretReveal.hidden = true;
  secretReveal.replaceChildren();
  secretPass.value = "";
  secretPass.removeAttribute("aria-invalid");
  secretError.textContent = "";
  $("#secretTitle").textContent = "Locked";
}

function secretFail(message) {
  secretError.textContent = message;
  secretPass.setAttribute("aria-invalid", "true");
  shake(secretPass);
  sound.deny();
  secretPass.focus();
  secretPass.select();
}

function showCreator(c) {
  sound.power();
  if (data.settings.vibration) navigator.vibrate?.(10);
  $("#secretTitle").textContent = c.title;
  secretForm.hidden = true;
  const badge = make("div", "creator__badge");
  const cv = make("canvas");
  cv.width = 320;
  cv.height = 240;
  cv.setAttribute("aria-hidden", "true");
  drawPreview(cv, skinById(data.skin));
  badge.append(cv);
  const facts = make("ul", "creator__facts");
  for (const f of c.facts) facts.append(make("li", "", f));
  const link = make("a", "creator__link", "See his work: zainaliarif.com");
  link.href = c.link;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  secretReveal.replaceChildren(badge, make("h3", "creator__name", c.name), facts, ...c.lines.map((l) => make("p", "", l)), make("p", "", c.also), link);
  secretReveal.hidden = false;
  celebrate(badge);
  stagger([...secretReveal.children].slice(1), 60);
  $("#secretTitle").focus();
}

secretForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (secretBusy) return;
  if (!secretPass.value.trim()) {
    secretFail("Type the password first.");
    return;
  }
  sound.unlock();
  secretBusy = true;
  secretSubmit.disabled = true;
  secretSubmit.textContent = "Checking...";
  let content = null;
  let broken = false;
  try {
    content = await unlockSecret(secretPass.value);
  } catch {
    broken = true;
  }
  secretBusy = false;
  secretSubmit.disabled = false;
  secretSubmit.textContent = "Unlock";
  if (broken) secretFail("This browser can't open the note. Try Chrome or Safari.");
  else if (!content) secretFail("Wrong password. Try again.");
  else showCreator(content);
});

// ---------- Extra-life code (up to CODE_LIVES per run) ----------
const codeForm = $("#codeForm");
const codeInput = $("#codeInput");
const codeError = $("#codeError");
const codeSubmit = $("#codeSubmit");
let codeBusy = false;

function resetCode() {
  const left = CODE_LIVES - game.run.codeLives;
  $("#codeLeft").textContent = left === 1 ? "1 code left this run" : `${left} codes left this run`;
  codeInput.value = "";
  codeInput.removeAttribute("aria-invalid");
  codeError.textContent = "";
  codeSubmit.disabled = false;
  codeSubmit.textContent = "Use code";
}

function codeFail(message) {
  codeError.textContent = message;
  codeInput.setAttribute("aria-invalid", "true");
  shake(codeInput);
  sound.deny();
  codeInput.focus();
  codeInput.select();
}

codeForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (codeBusy) return;
  if (game.state !== "over" || game.run.codeLives >= CODE_LIVES) {
    codeFail("No more codes in this run.");
    return;
  }
  if (!codeInput.value.trim()) {
    codeFail("Type the code first.");
    return;
  }
  sound.unlock();
  codeBusy = true;
  codeSubmit.disabled = true;
  codeSubmit.textContent = "Checking...";
  let ok = false;
  let broken = false;
  try {
    ok = await checkLifeCode(codeInput.value);
  } catch {
    broken = true;
  }
  codeBusy = false;
  codeSubmit.disabled = false;
  codeSubmit.textContent = "Use code";
  if (broken) return codeFail("This browser can't check the code. Try Chrome or Safari.");
  if (!ok) return codeFail("Wrong code. Try again.");
  // Right code: celebrate, then continue the run from where it stopped.
  codeSubmit.disabled = true;
  codeSubmit.textContent = "Extra life!";
  sound.power();
  if (data.settings.vibration) navigator.vibrate?.(10);
  celebrate($("#codeIcon"));
  setTimeout(() => {
    closeSheet();
    sound.startMusic();
    game.revive(true);
    const left = CODE_LIVES - game.run.codeLives;
    showScreen("playing");
    toast(left ? `Extra life! ${left} code${left === 1 ? "" : "s"} left this run` : "Extra life! That was the last code for this run", "heart");
  }, reduced() ? 0 : 650);
});

if (coarse) $("#hint").textContent = "Tap to jump, swipe down to duck, flame button to breathe fire.";
refreshTitle();
crazyStripWeb();
crazyInit((on) => sound.setHush(on)).then(crazyLoaded);

if (import.meta.env.MODE === "production" && "serviceWorker" in navigator) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
