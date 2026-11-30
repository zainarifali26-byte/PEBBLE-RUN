// The game itself: loop, physics, spawning, collisions, power-ups, scoring and rendering.
// World units: the screen is scaled so about 420 units of height (and at least 460 of width) are visible.
import { World } from "./World.js";
import { Particles } from "./Particles.js";
import { drawPebble } from "./pebble-draw.js";
import { makeObstacle, makePair, drawObstacle, LAVA } from "./obstacles.js";
import { drawItem, POWER_COLOR } from "./items.js";
import { DAWN_AT } from "./palette.js";
import { TAU, clamp, rand, pick, weighted } from "./util.js";

const GRAVITY = 2600;
const JUMP_V = 700;
const HOLD_G = 0.45; // gravity while the jump is held (higher jump)
const HOLD_TIME = 0.2;
const FAST_FALL = 3.2; // gravity while holding down in the air
const START_SPEED = 330;
const MAX_SPEED = 780;
const SCORE_DIV = 30; // world units per point
export const CYCLE = 1600; // points per full day-night cycle
const STEP = 1 / 120;
export const POWER_TIME = 9;
const CONFETTI = ["#ff7a45", "#ffd34d", "#5fe1ff", "#52cf9f", "#ff8fc8", "#a98bff"];

const speedAt = (d) => START_SPEED + (MAX_SPEED - START_SPEED) * (1 - Math.exp(-d / 60000));

export class Game {
  constructor(canvas, o) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.o = o;
    this.skin = o.skin;
    this.world = new World();
    this.fx = new Particles(420);
    this.obstacles = [];
    this.items = [];
    this.input = { pressed: false, held: false, duck: false };
    this.state = "title";
    this.time = 0;
    this.shake = 0;
    this.flash = 0;
    this.player = null;
    this.resize();
    addEventListener("resize", () => this.resize());
    this.resetRun(true);
    this.last = performance.now();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  resize() {
    const cssW = this.canvas.clientWidth || innerWidth;
    const cssH = this.canvas.clientHeight || innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    const scale = Math.min(cssH / 420, cssW / 460);
    const w = cssW / scale;
    const h = cssH / scale;
    // Landscape: ground near the bottom. Tall portrait screens: ground a bit above the middle, deep earth below.
    const ground = h - Math.max(80, (h - 420) * 0.6 + 80);
    this.view = { w, h, ground, scale, dpr, cssW, cssH };
    this.world.resize(this.view);
    if (this.player) this.player.x = this.playerX();
    this.o.onResize?.(this.view);
  }

  playerX() {
    return clamp(this.view.w * 0.17, 70, 150);
  }

  reduced() {
    return !!this.o.settings.reducedMotion;
  }

  newPlayer() {
    return {
      x: this.playerX(), y: 0, vy: 0, ground: true, hold: 0, duckT: 0, run: 0, sx: 1, sy: 1,
      blink: 0, blinkT: 2, buffer: 0, airJumps: 0, dust: 0, inv: 0, shield: false, magnet: 0, wings: 0, dead: false,
    };
  }

  resetRun(title) {
    this.obstacles.length = 0;
    this.items.length = 0;
    this.fx.clear();
    // The title screen starts in the late afternoon so the first thing people see is a warm sky.
    this.distance = title ? 0.28 * CYCLE * SCORE_DIV : 0;
    this.score = 0;
    this.speed = title ? 300 : START_SPEED;
    this.distToNext = title ? 260 : this.view.w * 0.85 + 160;
    this.powerCd = rand(16, 24);
    this.player = this.newPlayer();
    this.input.pressed = this.input.held = this.input.duck = false;
    this.run = { gems: 0, jumps: 0, ducked: 0, shieldSaves: 0, powers: 0, revived: false, time: 0, sawDawn: false, distance: 0 };
    this.nextMilestone = 500;
    this.combo = 0;
    this.comboT = 0;
    this.dieT = 0;
  }

  // ---------- Public controls ----------
  start() {
    this.resetRun(false);
    this.state = "playing";
  }

  toTitle() {
    this.resetRun(true);
    this.state = "title";
  }

  pause() {
    if (this.state === "playing") this.state = "paused";
  }

  resume() {
    if (this.state === "paused") this.state = "playing";
  }

  press() {
    if (this.state !== "playing") return;
    this.input.pressed = true;
    this.input.held = true;
  }

  release() {
    this.input.held = false;
  }

  setDuck(on) {
    this.input.duck = on && this.state === "playing";
  }

  setSkin(skin) {
    this.skin = skin;
  }

  revive() {
    if (this.state !== "over") return;
    const p = this.player;
    Object.assign(p, { dead: false, y: 0, vy: 0, ground: true, inv: 2.2, sx: 1, sy: 1, duckT: 0 });
    this.speed = speedAt(this.distance);
    const safe = p.x + this.speed * 1.6 + 120;
    this.obstacles = this.obstacles.filter((o) => o.x > safe);
    this.distToNext = Math.max(this.distToNext, 160);
    this.run.revived = true;
    this.state = "playing";
    this.fx.add("ring", p.x + 4, this.view.ground - 24, 0, 0, 0.7, 30, "#ffffff");
  }

  celebrate() {
    const { w } = this.view;
    for (let i = 0; i < 80; i++) {
      this.fx.add("confetti", rand(0, w), rand(-60, -10), rand(-40, 40), rand(60, 220), rand(2.2, 3.4), rand(2.5, 4), pick(CONFETTI), 60, 0.6);
    }
  }

  result() {
    const r = this.run;
    return {
      score: this.score, gems: r.gems, jumps: r.jumps, ducked: r.ducked, shieldSaves: r.shieldSaves,
      distance: r.distance, time: r.time, revived: r.revived, sawDawn: r.sawDawn,
    };
  }

  cycle() {
    return (this.distance / SCORE_DIV / CYCLE) % 1;
  }

  // ---------- Loop ----------
  frame(now) {
    requestAnimationFrame(this.frame);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) return;
    this.update(dt);
    this.render();
    this.o.onFrame?.(this);
  }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    if (this.state === "paused" || this.state === "over") {
      this.world.ambient(dt);
      this.fx.update(dt);
      return;
    }
    let t = dt;
    if (this.state === "dying") {
      this.dieT += dt;
      t = dt * (this.dieT < 0.5 ? 0.25 : 0.7); // slow motion on impact
      if (this.dieT > 1) {
        this.state = "over";
        this.o.onOver?.(this.result());
      }
    }
    this.time += t;
    const n = Math.ceil(t / STEP);
    const h = t / n;
    for (let i = 0; i < n; i++) this.tick(h);
    this.fx.update(t);
  }

  tick(dt) {
    const st = this.state;
    const p = this.player;
    const playing = st === "playing";
    if (st === "title" || (playing && this.o.autopilot)) this.autopilot();
    if (playing) {
      this.speed = speedAt(this.distance);
      this.run.time += dt;
      this.run.distance += this.speed * dt;
    } else if (st === "dying") {
      this.speed *= 1 - Math.min(1, dt * 2.5);
    }
    this.distance += this.speed * dt;
    this.world.update(dt, this.speed, this.cycle());

    if (st === "dying") this.tickDead(dt);
    else this.tickPlayer(dt);

    const obs = this.obstacles;
    for (let i = obs.length - 1; i >= 0; i--) {
      const o = obs[i];
      const v = this.speed * (o.roll ? 1.32 : 1);
      o.x -= v * dt;
      o.t += dt;
      if (o.roll) {
        o.rot -= (v * dt) / 19.5;
        if (Math.random() < dt * 16) {
          this.fx.add("puff", o.x + 36, this.view.ground - rand(4, 30), rand(20, 60), rand(-30, -8), 0.6, rand(2, 4), "rgba(60,40,60,0.9)");
          this.fx.add("dot", o.x + 30, this.view.ground - rand(6, 34), rand(30, 110), rand(-90, -20), 0.7, rand(1.2, 2.2), "#ffb048", 120, 1);
        }
      } else if (o.x < this.view.w && Math.random() < dt * 2.2 && (LAVA.has(o.kind) || o.kind === "pair")) {
        // Embers drifting up from the lava cracks
        this.fx.add("dot", o.x + rand(6, o.w - 6), this.view.ground - rand(6, o.h * 0.7), rand(-30, 10), rand(-70, -30), 1, rand(1, 1.8), "#ffb048", -10, 0.6);
      }
      if (!o.counted && o.x + o.w < p.x - 16) {
        o.counted = true;
        if (playing && o.fly && o.alt >= 28 && o.alt < 50 && p.duckT > 0.5) this.run.ducked++;
      }
      if (o.x + o.w < -80) obs.splice(i, 1);
    }

    const its = this.items;
    for (let i = its.length - 1; i >= 0; i--) {
      const it = its[i];
      it.x -= this.speed * dt;
      if (p.magnet > 0 && (it.kind === "gem" || it.kind === "big")) {
        const dx = p.x + 4 - it.x;
        const dy = p.y + 22 - it.y;
        if (dx * dx + dy * dy < 270 * 270) {
          const k = Math.min(1, dt * 9);
          it.x += dx * k;
          it.y += dy * k;
        }
      }
      if (it.x < -40) its.splice(i, 1);
    }

    if (playing || st === "title") {
      this.spawn(dt);
      this.collide();
    }
    if (playing) this.scoreTick();
    if (this.comboT > 0) this.comboT -= dt;
    else this.combo = 0;
  }

  tickPlayer(dt) {
    const p = this.player;
    const inp = this.input;
    if (p.buffer > 0) p.buffer -= dt;
    if (inp.pressed) {
      inp.pressed = false;
      this.jump();
    }
    if (!p.ground) {
      let g = GRAVITY;
      if (inp.held && p.vy > 0 && p.hold < HOLD_TIME) {
        g *= HOLD_G;
        p.hold += dt;
      }
      if (inp.duck) g *= FAST_FALL;
      p.vy -= g * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        this.land();
      }
    }
    p.duckT += ((inp.duck ? 1 : 0) - p.duckT) * Math.min(1, dt * 20);
    p.run += dt * this.speed * 0.045;
    const k = Math.min(1, dt * 11);
    p.sx += (1 - p.sx) * k;
    p.sy += (1 - p.sy) * k;
    p.blinkT -= dt;
    if (p.blinkT <= 0) {
      p.blink = 1;
      if (p.blinkT < -0.12) {
        p.blink = 0;
        p.blinkT = rand(1.8, 4.5);
      }
    }
    p.inv = Math.max(0, p.inv - dt);
    if (p.magnet > 0) p.magnet = Math.max(0, p.magnet - dt);
    if (p.wings > 0) p.wings = Math.max(0, p.wings - dt);
    if (p.ground) {
      p.dust -= dt;
      if (p.dust <= 0) {
        p.dust = 0.08;
        this.fx.add("puff", p.x - 8, this.view.ground - 2, -this.speed * 0.25, rand(-14, -4), 0.45, rand(1.6, 3), this.world.pal.groundTop);
      }
    }
  }

  tickDead(dt) {
    const p = this.player;
    p.vy -= GRAVITY * 0.8 * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = Math.abs(p.vy) > 140 ? -p.vy * 0.3 : 0;
    }
    const k = Math.min(1, dt * 8);
    p.sx += (1 - p.sx) * k;
    p.sy += (1 - p.sy) * k;
  }

  puffs(n, x, vx0, vx1, life) {
    for (let i = 0; i < n; i++) {
      this.fx.add("puff", x + rand(-10, 10), this.view.ground - 2, rand(vx0, vx1), rand(-34, -6), life, rand(2, 4), this.world.pal.groundTop);
    }
  }

  jump() {
    const p = this.player;
    const playing = this.state === "playing";
    if (p.ground) {
      Object.assign(p, { ground: false, vy: JUMP_V, hold: 0, sx: 0.8, sy: 1.24, airJumps: p.wings > 0 ? 1 : 0 });
      this.puffs(5, p.x, -80, 20, 0.4);
      if (playing) {
        this.o.sound.jump(false);
        this.run.jumps++;
      }
    } else if (p.airJumps > 0) {
      Object.assign(p, { airJumps: p.airJumps - 1, vy: JUMP_V * 0.92, hold: 0, sx: 0.85, sy: 1.18 });
      for (let i = 0; i < 9; i++) {
        this.fx.add("confetti", p.x - 6, this.view.ground - p.y - 30, rand(-140, 10), rand(-40, 90), 0.7, 2.2, "#fff2c4", 260, 2);
      }
      if (playing) this.o.sound.jump(true);
    } else {
      p.buffer = 0.13; // pressed slightly early: jump the moment Pebble lands
    }
  }

  land() {
    const p = this.player;
    Object.assign(p, { ground: true, vy: 0, sx: 1.22, sy: 0.8 });
    this.puffs(6, p.x, -120, 60, 0.45);
    if (this.state === "playing") this.o.sound.land();
    if (p.buffer > 0) {
      p.buffer = 0;
      this.jump();
    }
  }

  playerBoxes() {
    const p = this.player;
    if (p.duckT > 0.5) return [[p.x - 18, p.y + 2, 38, 22]];
    return [
      [p.x - 14, p.y + 2, 25, 27],
      [p.x + 1, p.y + 22, 22, 20],
    ];
  }

  collide() {
    const p = this.player;
    if (this.state === "playing" && p.inv <= 0) {
      const pb = this.playerBoxes();
      for (const o of this.obstacles) {
        if (o.dead || o.x > p.x + 40 || o.x + o.w < p.x - 30) continue;
        for (const [bx, by, bw, bh] of o.boxes) {
          const ax = o.x + bx;
          const ay = o.alt + by;
          for (const b of pb) {
            if (ax < b[0] + b[2] && ax + bw > b[0] && ay < b[1] + b[3] && ay + bh > b[1]) {
              this.hit(o);
              return;
            }
          }
        }
      }
    }
    const cx = p.x + 4;
    const cy = p.y + 22;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      const r = it.kind === "gem" ? 8 : it.kind === "big" ? 12 : 14;
      if (Math.abs(it.x - cx) < r + 18 && Math.abs(it.y - cy) < r + 24) {
        this.items.splice(i, 1);
        this.collect(it);
      }
    }
  }

  collect(it) {
    const p = this.player;
    const x = it.x;
    const y = this.view.ground - it.y;
    const playing = this.state === "playing";
    if (it.kind === "gem" || it.kind === "big") {
      for (let i = 0; i < 6; i++) {
        this.fx.add("spark", x, y, rand(-90, 90), rand(-110, 30), 0.45, rand(3, 5), it.kind === "big" ? "#d7b8ff" : "#ffe27a", 200, 2);
      }
      if (!playing) return;
      this.run.gems += it.kind === "big" ? 5 : 1;
      this.combo = this.comboT > 0 ? this.combo + 1 : 0;
      this.comboT = 0.5;
      this.o.sound.gem(this.combo);
      this.o.onGem?.(this.run.gems);
      return;
    }
    if (!playing) return;
    if (it.kind === "shield") p.shield = true;
    else if (it.kind === "magnet") p.magnet = POWER_TIME;
    else {
      p.wings = POWER_TIME;
      if (!p.ground) p.airJumps = 1;
    }
    this.run.powers++;
    this.fx.add("ring", x, y, 0, 0, 0.6, 16, POWER_COLOR[it.kind]);
    for (let i = 0; i < 10; i++) this.fx.add("spark", x, y, rand(-120, 120), rand(-140, 60), 0.6, rand(3, 5), POWER_COLOR[it.kind], 200, 2);
    this.o.sound.power();
    this.o.onPower?.(it.kind);
  }

  hit(o) {
    const p = this.player;
    if (p.shield) {
      p.shield = false;
      p.inv = 1.2;
      o.dead = true;
      this.run.shieldSaves++;
      const cx = o.x + o.w / 2;
      const cy = this.view.ground - o.alt - o.h / 2;
      for (let i = 0; i < 16; i++) this.fx.add("shard", cx, cy, rand(-60, 260), rand(-260, -40), 0.9, rand(2, 4.5), this.world.pal.objLight, 700, 0.5);
      this.fx.add("ring", p.x + 2, this.view.ground - p.y - 22, 0, 0, 0.5, 30, POWER_COLOR.shield);
      this.o.sound.shield();
      if (!this.reduced()) this.shake = 0.25;
      return;
    }
    this.die();
  }

  die() {
    const p = this.player;
    this.state = "dying";
    this.dieT = 0;
    Object.assign(p, { dead: true, ground: false, vy: 520, sx: 1.3, sy: 0.75, duckT: 0 });
    this.input.duck = this.input.held = false;
    const cx = p.x + 4;
    const cy = this.view.ground - 24;
    for (let i = 0; i < 26; i++) {
      this.fx.add(i % 3 ? "dot" : "spark", cx, cy, rand(-260, 260), rand(-320, 40), rand(0.5, 0.9), rand(2, 4), i % 2 ? this.skin.spike : "#ffffff", 600, 1.2);
    }
    this.fx.add("ring", cx, cy, 0, 0, 0.5, 26, "#ffffff");
    this.o.sound.hit();
    this.o.sound.stopMusic();
    if (!this.reduced()) {
      this.shake = 0.55;
      this.flash = 0.35;
    }
    if (this.o.settings.vibration) navigator.vibrate?.(60);
  }

  scoreTick() {
    const s = Math.floor(this.run.distance / SCORE_DIV);
    if (s === this.score) return;
    this.score = s;
    if (s >= this.nextMilestone) {
      this.nextMilestone += 500;
      this.o.sound.milestone();
      this.o.onMilestone?.(s - (s % 500));
    }
    if (!this.run.sawDawn && s >= CYCLE * DAWN_AT) {
      this.run.sawDawn = true;
      this.o.onDawn?.();
    }
    this.o.sound.setPace((this.speed - START_SPEED) / (MAX_SPEED - START_SPEED), this.world.pal.glow);
  }

  // ---------- Spawning ----------
  spawn(dt) {
    if (this.state === "playing" && this.score > 220) this.powerCd -= dt;
    this.distToNext -= this.speed * dt;
    if (this.distToNext <= 0) this.spawnObstacle();
  }

  spawnObstacle() {
    const title = this.state === "title";
    const s = title ? 500 : this.score;
    const pool = [["rock", 3], ["boulder", 2]];
    if (s > 120) pool.push(["crystals", 2], ["spire", 1.4]);
    if (s > 350) pool.push(["buzzer", 2.2]);
    if (s > 700 && !title) pool.push(["pair", 1.4]);
    if (s > 1100 && !title) pool.push(["roller", 1.1]);
    const kind = weighted(pool);
    const sp = this.speed;
    let x = this.view.w + 40;
    let o;
    if (kind === "pair") o = makePair(pick(["rock", "rock", "crystals"]), pick(["rock", "boulder"]), x);
    else if (kind === "buzzer") {
      const alts = title ? [[12, 1], [56, 1]] : [[12, 1.2], [32, s > 600 ? 1.4 : 0.8], [56, 1]];
      o = makeObstacle("buzzer", x, weighted(alts));
    } else {
      // Rolling boulders move faster than the ground, so they start further out.
      if (kind === "roller") x += sp * 0.8;
      o = makeObstacle(kind, x);
    }
    this.obstacles.push(o);
    let gap = sp * 0.62 + 100 + Math.random() * sp * (0.95 - Math.min(0.4, s / 7000));
    if (o.roll) gap += sp * 0.4;
    if (kind === "pair") gap += 40;
    this.distToNext = o.w + gap;
    const gapStart = this.view.w + 40 + o.w;
    if (o.roll) return; // it overtakes the ground, so nothing is placed behind it
    if (!title && this.powerCd <= 0 && gap > 240) {
      this.powerCd = rand(20, 32);
      const kinds = [["shield", 4], ["magnet", 3.5], ["wings", 2.5]];
      this.items.push({ kind: weighted(kinds), x: gapStart + gap * 0.5, y: Math.random() < 0.5 ? 26 : 74, ph: Math.random() * TAU });
    } else if (Math.random() < 0.6) {
      this.spawnGems(o, gapStart, gap);
    }
  }

  spawnGems(o, gapStart, gap) {
    const sp = this.speed;
    if (!o.fly && !o.roll && Math.random() < 0.45) {
      // An arc over the obstacle that follows a normal jump.
      const cx = o.x + o.w / 2;
      const R = sp * 0.27;
      for (let i = 0; i < 5; i++) {
        const dx = (i / 4 - 0.5) * 1.5 * R;
        this.items.push({ kind: "gem", x: cx + dx, y: Math.max(16, 94 * (1 - (dx / R) ** 2) + 18), ph: i * 0.4 });
      }
      return;
    }
    if (o.fly && o.alt >= 28 && o.alt < 50) {
      for (let i = 0; i < 3; i++) this.items.push({ kind: "gem", x: o.x + 4 + i * 16, y: 12, ph: i * 0.4 });
      return;
    }
    const n = 3 + ((Math.random() * 4) | 0);
    const len = (n - 1) * 30;
    if (len > gap - sp * 0.55) return;
    const start = gapStart + (gap - len) * 0.5;
    const hgt = Math.random() < 0.72 ? 16 : 72;
    const bigAt = Math.random() < 0.12 ? n >> 1 : -1;
    for (let i = 0; i < n; i++) this.items.push({ kind: i === bigAt ? "big" : "gem", x: start + i * 30, y: hgt, ph: i * 0.4 });
  }

  // Plays by itself on the title screen (and in ?demo mode).
  autopilot() {
    const p = this.player;
    const inp = this.input;
    let next = null;
    for (const o of this.obstacles) {
      if (!o.dead && o.x + o.w > p.x - 18 && (!next || o.x < next.x)) next = o;
    }
    inp.duck = false;
    if (!next) {
      inp.held = false;
      return;
    }
    const v = this.speed * (next.roll ? 1.32 : 1);
    if (next.fly && next.alt >= 50) {
      inp.held = false;
      return;
    }
    if (next.fly && next.alt >= 28) {
      if (next.x - p.x < v * 0.3 + 30) inp.duck = true;
      return;
    }
    const c = next.x + next.w / 2 - p.x;
    const tall = next.h > 45 || next.fly || next.roll || next.w > 50;
    if (p.ground && c > 0 && c <= v * (tall ? 0.36 : 0.27)) {
      inp.pressed = true;
      inp.held = tall;
    }
    if (!p.ground && p.vy < 0) inp.held = false;
  }

  // ---------- Rendering ----------
  render() {
    const ctx = this.ctx;
    const v = this.view;
    const k = v.scale * v.dpr;
    let ox = 0;
    let oy = 0;
    if (this.shake > 0) {
      const m = this.shake * 8;
      ox = (Math.random() * 2 - 1) * m;
      oy = (Math.random() * 2 - 1) * m;
    }
    ctx.setTransform(k, 0, 0, k, ox * k, oy * k);
    const W = this.world;
    const g = v.ground;
    const t = this.time;
    W.drawSky(ctx);
    W.drawLayers(ctx);
    W.drawGround(ctx);

    // Soft contact shadow that shrinks and fades as Pebble rises
    const p = this.player;
    const lift = Math.min(1, p.y / 160);
    const sw = 18 * (1 - lift * 0.45) * (1 + p.duckT * 0.25);
    ctx.save();
    ctx.translate(p.x, g + 1.5);
    ctx.scale(sw / 10, 0.3);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
    sh.addColorStop(0, `rgba(16,6,22,${0.42 * (1 - lift * 0.6)})`);
    sh.addColorStop(1, "rgba(16,6,22,0)");
    ctx.fillStyle = sh;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();

    for (const o of this.obstacles) if (!o.dead && o.x < v.w + 60) drawObstacle(ctx, o, W.pal, g, t);
    for (const it of this.items) if (it.x < v.w + 30) drawItem(ctx, it, g, t);
    this.drawPlayer(ctx);
    this.fx.draw(ctx);
    W.drawFront(ctx, this.speed, this.reduced());
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash})`;
      ctx.fillRect(-40, -40, v.w + 80, v.h + 80);
    }
  }

  drawPlayer(ctx) {
    const p = this.player;
    const g = this.view.ground;
    ctx.save();
    ctx.translate(p.x, g - p.y);
    if (p.inv > 0 && !p.dead && Math.floor(this.time * 18) % 2 === 0) ctx.globalAlpha = 0.5;
    drawPebble(ctx, this.skin, {
      run: p.run, duck: p.duckT, air: p.ground ? 0 : 1, sx: p.sx, sy: p.sy, blink: p.blink,
      dead: p.dead, wind: this.speed / 420, wings: p.wings > 0,
    }, this.time);
    ctx.restore();
    const cx = p.x + 2;
    const cy = g - p.y - 22 * (1 - p.duckT * 0.3);
    if (p.shield) {
      const r = 33 + Math.sin(this.time * 5) * 1.5;
      const grd = ctx.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, r);
      grd.addColorStop(0, "rgba(255,255,255,0.05)");
      grd.addColorStop(0.75, "rgba(95,225,255,0.12)");
      grd.addColorStop(1, "rgba(95,225,255,0.45)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(220,250,255,0.75)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, -2.5, -1.8);
      ctx.stroke();
    }
    if (p.magnet > 0) {
      ctx.strokeStyle = POWER_COLOR.magnet;
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(this.time * 8);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, 40, this.time * 2, this.time * 2 + TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
}
