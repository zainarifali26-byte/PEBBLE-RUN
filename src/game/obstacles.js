// Obstacles, designed to stand out from the scenery at any time of day: dark lava rocks with glowing
// cracks, obsidian spikes, glowing crystals, flying beetles and a rolling magma ball.
// Boxes are [x, bottom, width, height] relative to the obstacle's left edge and base height.
import { TAU } from "./util.js";

export const TYPES = {
  rock: { w: 30, h: 26, boxes: [[4, 0, 22, 21]] },
  boulder: { w: 42, h: 42, boxes: [[5, 0, 32, 36]] },
  crystals: { w: 48, h: 40, boxes: [[8, 0, 32, 32]] },
  spire: { w: 24, h: 60, boxes: [[6, 0, 13, 54]] },
  buzzer: { w: 38, h: 22, boxes: [[5, 4, 26, 14]], fly: true },
  roller: { w: 40, h: 40, boxes: [[6, 4, 28, 30]], roll: true },
};
export const LAVA = new Set(["rock", "boulder", "spire", "roller"]);

export function makeObstacle(kind, x, alt = 0) {
  const T = TYPES[kind];
  return { kind, x, w: T.w, h: T.h, alt, boxes: T.boxes, fly: !!T.fly, roll: !!T.roll, parts: null, t: Math.random() * 10, rot: 0, dead: false, counted: false };
}

// Two ground obstacles side by side: one wider jump.
export function makePair(a, b, x) {
  const A = TYPES[a];
  const B = TYPES[b];
  const dx = A.w - 4;
  return {
    kind: "pair", x, w: dx + B.w, h: Math.max(A.h, B.h), alt: 0,
    boxes: [...A.boxes, ...B.boxes.map(([bx, by, bw, bh]) => [bx + dx, by, bw, bh])],
    parts: [{ kind: a, dx: 0 }, { kind: b, dx }],
    fly: false, roll: false, t: Math.random() * 10, rot: 0, dead: false, counted: false,
  };
}

// Basalt: deliberately darker than any background layer, so the silhouette always reads.
const BASALT = { light: "#62546e", mid: "#3a3145", dark: "#211a29" };
const LAVA_OUT = "#ff6a1f";
const LAVA_IN = "#ffd66b";

// Gradients are made once per canvas in local space and reused every frame (smoother on phones).
const cache = new WeakMap();
function grads(ctx) {
  let g = cache.get(ctx);
  if (g) return g;
  const glow = (rgb) => {
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    return gr;
  };
  const beetle = ctx.createRadialGradient(-1, -5, 1, 3, 0, 15);
  beetle.addColorStop(0, "#c58bff");
  beetle.addColorStop(0.45, "#7b3fe4");
  beetle.addColorStop(1, "#2a1460");
  const crust = ctx.createRadialGradient(-6, -7, 2, 0, 0, 19.5);
  crust.addColorStop(0, BASALT.light);
  crust.addColorStop(0.6, BASALT.mid);
  crust.addColorStop(1, BASALT.dark);
  const heat = ctx.createRadialGradient(6, 8, 2, 4, 6, 19.5);
  heat.addColorStop(0, "rgba(255,120,40,0.35)");
  heat.addColorStop(1, "rgba(255,120,40,0)");
  g = { lava: glow("255,116,36"), ice: glow("90,235,255"), beetle, crust, heat };
  cache.set(ctx, g);
  return g;
}

function glowAt(ctx, grad, cx, cy, r, a) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = Math.min(1, a);
  ctx.translate(cx, cy);
  ctx.scale(r, r);
  ctx.fillStyle = grad;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function path(ctx, x, base, w, h, pts) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * w;
    const py = base - pts[i][1] * h;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
}

function poly(ctx, x, base, w, h, pts, color) {
  path(ctx, x, base, w, h, pts);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function shadow(ctx, cx, ground, rx) {
  ctx.fillStyle = "rgba(16,6,22,0.34)";
  ctx.beginPath();
  ctx.ellipse(cx, ground + 1.5, rx, 3.6, 0, 0, TAU);
  ctx.fill();
}

// Warm glow on the ground around a lava obstacle (stronger at night).
function halo(ctx, cx, cy, r, P, k = 1) {
  glowAt(ctx, grads(ctx).lava, cx, cy, r, (0.16 + 0.42 * P.glow) * k);
}

function cracks(ctx, x, base, w, h, lines, t) {
  const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [col, lw, a] of [[LAVA_OUT, 2.6, 0.95 * pulse], [LAVA_IN, 1, 1]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.globalAlpha = a;
    for (const line of lines) {
      path(ctx, x, base, w, h, line);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// A sunlit / moonlit edge along the top of the silhouette.
function rim(ctx, x, base, w, h, outer, P) {
  ctx.strokeStyle = P.rim;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.9;
  path(ctx, x, base, w, h, outer.slice(1, -1));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

const ROCK = {
  outer: [[0, 0], [0.05, 0.48], [0.3, 0.94], [0.64, 1], [0.9, 0.6], [1, 0]],
  light: [[0.05, 0.48], [0.3, 0.94], [0.64, 1], [0.5, 0.52], [0.22, 0.36]],
  dark: [[0.64, 1], [0.9, 0.6], [1, 0], [0.58, 0], [0.5, 0.52]],
  cracks: [[[0.3, 0.78], [0.42, 0.5], [0.34, 0.18]], [[0.42, 0.5], [0.66, 0.34]]],
};
const BOULDER = {
  outer: [[0, 0], [0.03, 0.42], [0.2, 0.82], [0.48, 1], [0.8, 0.9], [0.98, 0.5], [1, 0]],
  light: [[0.03, 0.42], [0.2, 0.82], [0.48, 1], [0.44, 0.55], [0.18, 0.3]],
  dark: [[0.8, 0.9], [0.98, 0.5], [1, 0], [0.6, 0], [0.62, 0.45]],
  cracks: [[[0.48, 0.98], [0.44, 0.62], [0.56, 0.4], [0.5, 0.1]], [[0.44, 0.62], [0.22, 0.5]], [[0.56, 0.4], [0.8, 0.3]]],
};
const SPIRE = {
  outer: [[0.04, 0], [0.2, 0.55], [0.42, 0.93], [0.55, 1], [0.7, 0.6], [0.96, 0]],
  light: [[0.04, 0], [0.2, 0.55], [0.42, 0.93], [0.55, 1], [0.46, 0.5], [0.4, 0]],
  dark: [[0.55, 1], [0.7, 0.6], [0.96, 0], [0.6, 0], [0.5, 0.48]],
  cracks: [[[0.52, 0.86], [0.44, 0.58], [0.52, 0.32], [0.46, 0.04]]],
};

// Rock bodies (facets + rim light) are cached as images per screen scale and time-of-day step;
// only the glowing cracks, the glow and the shadow are drawn live.
const bodies = new Map();
let bodyScale = 0;
const PAD = 2;
function body(key, w, h, px, draw) {
  if (px !== bodyScale) {
    bodies.clear();
    bodyScale = px;
  }
  let img = bodies.get(key);
  if (!img) {
    img = document.createElement("canvas");
    img.width = Math.ceil((w + PAD * 2) * px);
    img.height = Math.ceil((h + PAD * 2) * px);
    const c = img.getContext("2d");
    c.setTransform(px, 0, 0, px, PAD * px, PAD * px);
    draw(c);
    bodies.set(key, img);
    if (bodies.size > 160) bodies.delete(bodies.keys().next().value);
  }
  return img;
}

function rockBody(ctx, shape, x, ground, w, h, P) {
  poly(ctx, x, ground, w, h, shape.outer, BASALT.mid);
  poly(ctx, x, ground, w, h, shape.light, BASALT.light);
  poly(ctx, x, ground, w, h, shape.dark, BASALT.dark);
  rim(ctx, x, ground, w, h, shape.outer, P);
}

function lavaRock(ctx, shape, x, ground, w, h, P, t, px, pk, kind) {
  halo(ctx, x + w / 2, ground - 2, w * 0.95, P);
  shadow(ctx, x + w / 2, ground, w * 0.58);
  if (px) {
    const img = body(kind + "|" + pk, w, h, px, (c) => rockBody(c, shape, 0, h, w, h, P));
    ctx.drawImage(img, x - PAD, ground - h - PAD, w + PAD * 2, h + PAD * 2);
  } else {
    rockBody(ctx, shape, x, ground, w, h, P);
  }
  cracks(ctx, x, ground, w, h, shape.cracks, t);
}

const SHARDS = [
  [0.3, 0.26, 0.72, -0.06],
  [0.55, 0.3, 1, 0.04],
  [0.78, 0.22, 0.6, 0.1],
];

function crystalBody(ctx, x, ground) {
  const w = 48;
  const h = 40;
  for (const [cx, sw, sh, lean] of SHARDS) {
    const bx = x + cx * w;
    const hw = (sw * w) / 2;
    const top = ground - sh * h;
    const tipX = bx + lean * w;
    const shoulder = ground - sh * h * 0.72;
    ctx.fillStyle = "#b5fbf6";
    ctx.beginPath();
    ctx.moveTo(bx - hw, ground);
    ctx.lineTo(bx - hw + lean * w * 0.3, shoulder);
    ctx.lineTo(tipX, top);
    ctx.lineTo(bx + lean * w * 0.2, ground);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1fa7b3";
    ctx.beginPath();
    ctx.moveTo(bx + lean * w * 0.2, ground);
    ctx.lineTo(tipX, top);
    ctx.lineTo(bx + hw + lean * w * 0.3, shoulder);
    ctx.lineTo(bx + hw, ground);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - hw + lean * w * 0.3, shoulder);
    ctx.lineTo(tipX, top);
    ctx.stroke();
  }
  poly(ctx, x, ground, w, 12, [[0, 0], [0.08, 0.8], [0.35, 1], [0.7, 0.9], [0.95, 0.7], [1, 0]], BASALT.dark);
}

function crystals(ctx, x, ground, P, t, px) {
  shadow(ctx, x + 24, ground, 26);
  glowAt(ctx, grads(ctx).ice, x + 26, ground - 18, 42, 0.2 + 0.4 * P.glow);
  if (px) {
    const img = body("crystals", 48, 40, px, (c) => crystalBody(c, 0, 40));
    ctx.drawImage(img, x - PAD, ground - 40 - PAD, 48 + PAD * 2, 40 + PAD * 2);
  } else {
    crystalBody(ctx, x, ground);
  }
  const k = (t * 0.7) % 1;
  if (k < 0.15) {
    const s = 4 * (1 - Math.abs(k - 0.075) / 0.075);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(x + 28.5, ground - 40 - s);
    ctx.lineTo(x + 29.3, ground - 40);
    ctx.lineTo(x + 28.5, ground - 40 + s);
    ctx.lineTo(x + 27.7, ground - 40);
    ctx.closePath();
    ctx.fill();
  }
}

function buzzer(ctx, o, ground, P) {
  const cx = o.x + 19;
  const cy = ground - o.alt - 11 + Math.sin(o.t * 5) * 2;
  if (o.alt < 40) {
    ctx.fillStyle = "rgba(16,6,22,0.16)";
    ctx.beginPath();
    ctx.ellipse(cx, ground + 1.5, 11, 2.5, 0, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, cy);
  const flap = Math.abs(Math.sin(o.t * 34));
  ctx.fillStyle = "rgba(226,240,255,0.62)";
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 0.8;
  for (const [x, y, rx, ry, a] of [[3, -8, 11, 3.5 + flap * 3.5, -0.45 + flap * 0.35], [9, -7, 9.5, 3 + flap * 2.8, -0.15 + flap * 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, a, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = "#1c1238";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const lx of [-2, 4, 10]) {
    ctx.moveTo(lx, 6);
    ctx.lineTo(lx - 2, 10);
  }
  ctx.moveTo(-14, -4);
  ctx.quadraticCurveTo(-18, -10, -21, -11);
  ctx.stroke();
  ctx.fillStyle = grads(ctx).beetle;
  ctx.beginPath();
  ctx.ellipse(3, 0, 14, 8.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(4, -4.8, 7, 1.9, -0.05, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#1c1238";
  ctx.beginPath();
  ctx.arc(-11, 1, 6.2, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = `rgba(255,211,77,${0.25 + 0.4 * P.glow})`;
  ctx.beginPath();
  ctx.arc(-13.5, -0.5, 6, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath();
  ctx.arc(-13.5, -0.5, 2.3, 0, TAU);
  ctx.arc(-21, -11, 1.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Glowing crack network on the magma ball, in its own rotating frame (radius 1).
const MAGMA_CRACKS = [
  [[-0.95, -0.1], [-0.5, -0.05], [-0.2, -0.35], [0.15, -0.3], [0.45, -0.7]],
  [[-0.2, -0.35], [-0.35, -0.85]],
  [[0.15, -0.3], [0.3, 0.1], [0.75, 0.3], [0.97, 0.15]],
  [[0.3, 0.1], [0.1, 0.5], [-0.25, 0.6], [-0.4, 0.92]],
  [[0.1, 0.5], [0.45, 0.85]],
  [[-0.5, -0.05], [-0.6, 0.4], [-0.9, 0.42]],
];

function roller(ctx, o, ground, P, t) {
  const cx = o.x + 20;
  const cy = ground - 20;
  const r = 19.5;
  halo(ctx, cx, cy, 48, P, 1.5);
  shadow(ctx, cx, ground, 19);
  ctx.save();
  ctx.translate(cx, cy);
  const G = grads(ctx);
  ctx.fillStyle = G.crust;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, TAU);
  ctx.clip();
  ctx.rotate(o.rot);
  ctx.scale(r, r);
  const pulse = 0.75 + 0.25 * Math.sin(t * 4);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [col, lw, a] of [[LAVA_OUT, 3.4 / r, pulse], [LAVA_IN, 1.3 / r, 1]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.globalAlpha = a;
    for (const line of MAGMA_CRACKS) {
      ctx.beginPath();
      line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Heat glow on the side facing away from the light, sunlit rim on top
  ctx.fillStyle = G.heat;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = P.rim;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.7, Math.PI * 1.02, Math.PI * 1.62);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawKind(ctx, kind, x, ground, P, o, t, px, pk) {
  switch (kind) {
    case "rock": return lavaRock(ctx, ROCK, x, ground, 30, 26, P, t, px, pk, kind);
    case "boulder": return lavaRock(ctx, BOULDER, x, ground, 42, 42, P, t, px, pk, kind);
    case "spire": return lavaRock(ctx, SPIRE, x, ground, 24, 60, P, t, px, pk, kind);
    case "crystals": return crystals(ctx, x, ground, P, t + x * 0.01, px);
    case "buzzer": return buzzer(ctx, o, ground, P);
    case "roller": return roller(ctx, o, ground, P, t);
  }
}

// px (screen pixels per world unit) and pk (time-of-day step) turn on the cached rock bodies.
export function drawObstacle(ctx, o, P, ground, t, px, pk) {
  if (o.parts) {
    for (const part of o.parts) drawKind(ctx, part.kind, o.x + part.dx, ground, P, o, o.t + part.dx, px, pk);
  } else {
    drawKind(ctx, o.kind, o.x, ground, P, o, o.t, px, pk);
  }
}
