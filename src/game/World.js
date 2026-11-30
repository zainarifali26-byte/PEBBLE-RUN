// The scenery: sky, sun and moon, stars, clouds, three parallax layers and the ground.
// Layers are built once as seamless Path2D tiles (relative to the ground line) and filled
// with the current time-of-day colour every frame.
import { samplePalette } from "./palette.js";
import { TAU, clamp, mulberry32, smooth } from "./util.js";

const FAR_TW = 1600;
const MID_TW = 1300;
const NEAR_TW = 1000;
const GROUND_TW = 1200;

function ridge(tw, step, fn) {
  const p = new Path2D();
  p.moveTo(0, 3000);
  // Runs a little past the tile edge so neighbouring tiles overlap (no hairline seam).
  for (let x = 0; x <= tw + step; x += step) p.lineTo(x, fn(x));
  p.lineTo(tw + step, 3000);
  p.closePath();
  return p;
}

function makeFar(r) {
  const waves = [
    { f: 3, a: 62, ph: r() * TAU },
    { f: 7, a: 30, ph: r() * TAU },
    { f: 13, a: 12, ph: r() * TAU },
  ];
  // (1 - |sin|) gives sharp peaks and soft valleys; integer frequencies keep the tile seamless.
  return ridge(FAR_TW, 8, (x) => {
    let y = 0;
    for (const w of waves) y += w.a * Math.pow(1 - Math.abs(Math.sin((Math.PI * w.f * x) / FAR_TW + w.ph)), 1.6);
    return -40 - y;
  });
}

function makeMid(r) {
  const mesas = [];
  let x = 60;
  while (x < MID_TW - 260) {
    const w = 120 + r() * 200;
    mesas.push({ x0: x, x1: x + w, h: 38 + r() * 52, s: 16 + r() * 14 });
    x += w + 90 + r() * 220;
  }
  return ridge(MID_TW, 5, (x) => {
    const base = 12 * Math.sin((TAU * 2 * x) / MID_TW + 1.3) + 7 * Math.sin((TAU * 5 * x) / MID_TW + 0.4);
    let m = 0;
    for (const q of mesas) {
      const k = clamp(Math.min((x - q.x0) / q.s, (q.x1 - x) / q.s), 0, 1);
      if (k > 0) m = Math.max(m, q.h * smooth(k) + 2.5 * Math.sin(x * 0.11));
    }
    return -24 - base * 0.6 - m;
  });
}

function makeNear(r) {
  const y = (x) => -8 - 9 * (1 + Math.sin((TAU * 3 * x) / NEAR_TW + 0.7)) - 5 * (1 + Math.sin((TAU * 7 * x) / NEAR_TW + 2.1));
  const p = ridge(NEAR_TW, 6, y);
  // Shrubs on the dunes
  for (let i = 0; i < 10; i++) {
    const bx = 50 + r() * (NEAR_TW - 100);
    const by = y(bx) + 2;
    const s = 5 + r() * 7;
    for (const [dx, dy, k] of [[0, 0, 1], [-s * 0.8, s * 0.3, 0.7], [s * 0.8, s * 0.35, 0.65]]) {
      p.moveTo(bx + dx + s * k, by + dy);
      p.arc(bx + dx, by + dy, s * k, 0, TAU);
    }
  }
  return p;
}

function makeGround(r) {
  const strata = new Path2D();
  for (const d of [20, 52, 100, 172, 262, 380, 520]) {
    const ph = r() * TAU;
    const amp = 2 + d * 0.012;
    for (let x = 0; x <= GROUND_TW; x += 12) {
      const yy = d + amp * Math.sin((TAU * 4 * x) / GROUND_TW + ph) + amp * 0.5 * Math.sin((TAU * 9 * x) / GROUND_TW + ph * 2);
      if (x === 0) strata.moveTo(x, yy);
      else strata.lineTo(x, yy);
    }
  }
  const fossils = [];
  for (let i = 0; i < 11; i++) {
    fossils.push({ x: 40 + r() * (GROUND_TW - 80), d: 34 + r() * 420, kind: r() < 0.5 ? "shell" : "bone", s: 5 + r() * 6, rot: r() * TAU });
  }
  const surface = [];
  for (let i = 0; i < 46; i++) surface.push({ x: r() * GROUND_TW, kind: r() < 0.55 ? "pebble" : "tuft", s: 1.4 + r() * 2.6, d: 4 + r() * 14 });
  // Fossils, pebbles and grass tufts are baked into three paths (positions already applied).
  const fossilPath = new Path2D();
  for (const f of fossils) {
    const c = Math.cos(f.rot);
    const sn = Math.sin(f.rot);
    const at = (x, y) => [f.x + x * c - y * sn, f.d + x * sn + y * c];
    if (f.kind === "shell") {
      for (let a = 0; a < TAU * 2.4; a += 0.3) {
        const rr = f.s * 0.12 * a;
        const [px, py] = at(Math.cos(a) * rr, Math.sin(a) * rr);
        if (a === 0) fossilPath.moveTo(px, py);
        else fossilPath.lineTo(px, py);
      }
    } else {
      const [ax, ay] = at(-f.s, 0);
      const [bx, by] = at(f.s, 0);
      fossilPath.moveTo(ax, ay);
      fossilPath.lineTo(bx, by);
      for (const ex of [-f.s, f.s]) {
        for (const ey of [-1.6, 1.6]) {
          const [cx, cy] = at(ex, ey);
          fossilPath.moveTo(cx + 1.8, cy);
          fossilPath.arc(cx, cy, 1.8, 0, TAU);
        }
      }
    }
  }
  const pebbles = new Path2D();
  const tufts = new Path2D();
  for (const s of surface) {
    if (s.kind === "pebble") {
      pebbles.moveTo(s.x + s.s * 1.3, s.d);
      pebbles.ellipse(s.x, s.d, s.s * 1.3, s.s * 0.8, 0, 0, TAU);
    } else {
      tufts.moveTo(s.x - 2, 1);
      tufts.lineTo(s.x - 3.2, -s.s * 1.4);
      tufts.moveTo(s.x, 1);
      tufts.lineTo(s.x + 0.4, -s.s * 1.9);
      tufts.moveTo(s.x + 2, 1);
      tufts.lineTo(s.x + 3.4, -s.s * 1.3);
    }
  }
  return { strata, fossilPath, pebbles, tufts };
}

function makeCloud(r, i) {
  const blobs = [];
  const n = 4 + ((r() * 3) | 0);
  const w = 60 + r() * 70;
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1);
    blobs.push([u * w - w / 2, -Math.sin(u * Math.PI) * (10 + r() * 8), 12 + Math.sin(u * Math.PI) * (10 + r() * 10)]);
  }
  return { x: r() * 1.6, y: 0.08 + r() * 0.42, f: 0.05 + r() * 0.05, a: 0.6 + r() * 0.4, blobs, drift: 4 + (i % 3) * 3 };
}

export class World {
  constructor() {
    const r = mulberry32(20261130);
    this.pal = samplePalette(0.3, {});
    this.scroll = 0;
    this.time = 0;
    this.p = 0;
    this.far = makeFar(r);
    this.mid = makeMid(r);
    this.near = makeNear(r);
    this.ground = makeGround(r);
    this.stars = Array.from({ length: 110 }, () => ({ x: r(), y: Math.pow(r(), 1.5), s: 0.6 + r() * 1.4, ph: r() * TAU }));
    this.clouds = Array.from({ length: 7 }, (_, i) => makeCloud(r, i));
    this.flies = Array.from({ length: 16 }, () => ({ x: r(), y: r(), ph: r() * TAU, sp: 0.6 + r() }));
    this.streaks = Array.from({ length: 12 }, () => ({ x: r(), y: r(), l: 24 + r() * 50 }));
    this.shooting = null;
    this.shootT = 3;
    this.v = { w: 800, h: 380, ground: 300 };
  }

  resize(v) {
    this.v = v;
    this.gkey = null;
  }

  // Sky, haze and soil gradients only change with the time of day, so they are rebuilt
  // when the colours move a visible step instead of on every frame.
  gradients(ctx) {
    const { w, h, ground } = this.v;
    const key = Math.round(this.p * 600);
    if (key === this.gkey && this.grads) return this.grads;
    this.gkey = key;
    const P = this.pal;
    const sky = ctx.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, P.skyTop);
    sky.addColorStop(0.55, P.skyMid);
    sky.addColorStop(1, P.skyBot);
    const haze = (top, alpha) => {
      const g = ctx.createLinearGradient(0, ground - top, 0, ground);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, P.haze.replace(/[\d.]+\)$/, `${alpha})`));
      return g;
    };
    const depth = h - ground + 40;
    const soil = ctx.createLinearGradient(0, ground, 0, ground + depth);
    soil.addColorStop(0, P.ground);
    soil.addColorStop(Math.min(1, 36 / depth), P.soilA);
    soil.addColorStop(Math.min(1, 170 / depth), P.soilB);
    soil.addColorStop(1, P.soilC);
    this.grads = { sky, far: haze(120, 0.45), mid: haze(70, 0.3), near: haze(46, 0.2), soil, w };
    return this.grads;
  }

  update(dt, speed, p) {
    this.scroll += speed * dt;
    this.time += dt;
    this.p = p;
    samplePalette(p, this.pal);
    const { w } = this.v;
    for (const c of this.clouds) {
      c.x -= ((speed * c.f + c.drift) * dt) / w;
      if (c.x < -0.3) c.x += 1.6;
    }
    for (const s of this.streaks) {
      s.x -= (speed * 1.5 * dt) / w;
      if (s.x < -0.1) {
        s.x = 1.05 + Math.random() * 0.3;
        s.y = Math.random();
      }
    }
    if (this.pal.starA > 0.6) {
      this.shootT -= dt;
      if (this.shootT <= 0 && !this.shooting) {
        this.shooting = { x: 0.3 + Math.random() * 0.6, y: 0.05 + Math.random() * 0.3, t: 0 };
        this.shootT = 4 + Math.random() * 6;
      }
    }
    if (this.shooting) {
      this.shooting.t += dt;
      if (this.shooting.t > 0.9) this.shooting = null;
    }
  }

  // Keeps stars twinkling while the game is paused.
  ambient(dt) {
    this.time += dt;
  }

  drawSky(ctx) {
    const { w, ground } = this.v;
    const P = this.pal;
    ctx.fillStyle = this.gradients(ctx).sky;
    ctx.fillRect(-40, -40, w + 80, ground + 42);

    if (P.starA > 0.02) {
      ctx.fillStyle = "#ffffff";
      const span = w + 40;
      for (const s of this.stars) {
        ctx.globalAlpha = P.starA * (0.5 + 0.5 * Math.sin(this.time * 2.2 + s.ph));
        const x = ((((s.x * span - this.scroll * 0.01) % span) + span) % span) - 20;
        ctx.fillRect(x, s.y * ground * 0.82, s.s, s.s);
      }
      ctx.globalAlpha = 1;
    }
    if (this.shooting) {
      const sh = this.shooting;
      const k = sh.t / 0.9;
      const x = (sh.x - k * 0.25) * w;
      const y = (sh.y + k * 0.12) * ground;
      const tail = ctx.createLinearGradient(x, y, x + 70, y - 34);
      tail.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - k)})`);
      tail.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = tail;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 70, y - 34);
      ctx.stroke();
    }

    const e = Math.cos(TAU * (this.p - 0.16));
    this.drawOrb(ctx, e, false);
    this.drawOrb(ctx, -e, true);

    ctx.fillStyle = P.cloud;
    for (const c of this.clouds) {
      ctx.globalAlpha = P.cloudA * c.a;
      const cx = c.x * w;
      const cy = c.y * ground;
      ctx.beginPath();
      for (const [dx, dy, rr] of c.blobs) {
        ctx.moveTo(cx + dx + rr, cy + dy);
        ctx.arc(cx + dx, cy + dy, rr, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun (moon=false) or moon on an arc across the sky; e is its elevation (-1..1).
  drawOrb(ctx, e, moon) {
    if (e < -0.14) return;
    const { w, ground } = this.v;
    const a = clamp((e + 0.14) / 0.3, 0, 1);
    const ang = TAU * (this.p - (moon ? 0.66 : 0.16));
    const x = w * (0.55 + 0.34 * Math.sin(ang));
    const y = ground * (0.96 - 0.74 * Math.max(-0.15, e));
    const r = moon ? 15 : 21;
    const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * (moon ? 5 : 6));
    glow.addColorStop(0, moon ? `rgba(200,212,255,${0.4 * a})` : `rgba(255,236,190,${0.6 * a})`);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    ctx.globalAlpha = a;
    ctx.fillStyle = moon ? "#f2f0ff" : "#fff6dc";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (moon) {
      ctx.fillStyle = "rgba(120,120,180,0.18)";
      for (const [dx, dy, rr] of [[-5, -4, 3.4], [4, 3, 2.4], [-2, 6, 1.8], [6, -6, 1.5]]) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, rr, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  tile(ctx, path, tw, factor, color) {
    const { w, ground } = this.v;
    ctx.fillStyle = color;
    for (let x = -((this.scroll * factor) % tw); x < w; x += tw) {
      ctx.translate(x, ground);
      ctx.fill(path);
      ctx.translate(-x, -ground);
    }
  }

  haze(ctx, grad, top) {
    const { w, ground } = this.v;
    ctx.fillStyle = grad;
    ctx.fillRect(-40, ground - top, w + 80, top);
  }

  drawLayers(ctx) {
    const P = this.pal;
    const G = this.gradients(ctx);
    this.tile(ctx, this.far, FAR_TW, 0.1, P.far);
    this.haze(ctx, G.far, 120);
    this.tile(ctx, this.mid, MID_TW, 0.28, P.mid);
    this.haze(ctx, G.mid, 70);
    this.tile(ctx, this.near, NEAR_TW, 0.55, P.near);
    // A little haze on the nearest hills too, so the obstacles in front stand out against them
    this.haze(ctx, G.near, 46);
  }

  drawGround(ctx) {
    const { w, h, ground } = this.v;
    const P = this.pal;
    const depth = h - ground + 40;
    ctx.fillStyle = this.gradients(ctx).soil;
    ctx.fillRect(-40, ground, w + 80, depth);

    const G = this.ground;
    const off = this.scroll % GROUND_TW;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let x = -off; x < w; x += GROUND_TW) {
      ctx.translate(x, ground);
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = P.soilLine;
      ctx.stroke(G.strata);
      ctx.strokeStyle = P.deco;
      ctx.globalAlpha = 0.6;
      ctx.stroke(G.fossilPath);
      ctx.globalAlpha = 1;
      ctx.fillStyle = P.deco;
      ctx.fill(G.pebbles);
      ctx.strokeStyle = P.near;
      ctx.lineWidth = 1.2;
      ctx.stroke(G.tufts);
      ctx.translate(-x, -ground);
    }
    ctx.fillStyle = P.groundTop;
    ctx.fillRect(-40, ground - 1, w + 80, 4);
  }

  drawFront(ctx, speed, reduced) {
    const { w, h, ground } = this.v;
    const P = this.pal;
    if (P.glow > 0.5) {
      ctx.fillStyle = "#fff3a8";
      for (const f of this.flies) {
        const x = ((((f.x * w - this.scroll * 0.75) % w) + w) % w) + Math.sin(this.time * f.sp + f.ph) * 10;
        const y = ground - 20 - f.y * 90 + Math.cos(this.time * f.sp * 1.3 + f.ph) * 8;
        ctx.globalAlpha = (P.glow - 0.5) * 2 * (0.4 + 0.6 * Math.abs(Math.sin(this.time * 1.7 + f.ph)));
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (!reduced && speed > 360) {
      const k = Math.min(1, (speed - 360) / 360);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.16 * k * (1 - P.glow * 0.5);
      ctx.beginPath();
      for (const s of this.streaks) {
        const x = s.x * w;
        const y = s.y * ground * 0.95;
        ctx.moveTo(x, y);
        ctx.lineTo(x + s.l * (0.6 + k), y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // The vignette is a static CSS layer over the canvas (.vignette), so it is not repainted every frame.
  }
}
