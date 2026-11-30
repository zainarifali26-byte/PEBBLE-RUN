// Obstacles: low-poly rocks, crystals, stone spires, flying beetles and rolling boulders.
// Boxes are [x, bottom, width, height] relative to the obstacle's left edge and base height.
import { TAU } from "./util.js";

export const TYPES = {
  rock: { w: 30, h: 26, boxes: [[4, 0, 22, 21]] },
  boulder: { w: 42, h: 42, boxes: [[5, 0, 32, 36]] },
  crystals: { w: 48, h: 40, boxes: [[8, 0, 32, 32]] },
  spire: { w: 24, h: 60, boxes: [[5, 0, 14, 55]] },
  buzzer: { w: 38, h: 22, boxes: [[5, 4, 26, 14]], fly: true },
  roller: { w: 40, h: 40, boxes: [[6, 4, 28, 30]], roll: true },
};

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
    fly: false, roll: false, t: 0, rot: 0, dead: false, counted: false,
  };
}

function poly(ctx, x, base, w, h, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * w;
    const py = base - pts[i][1] * h;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function shadow(ctx, cx, ground, rx) {
  ctx.fillStyle = "rgba(20,10,30,0.16)";
  ctx.beginPath();
  ctx.ellipse(cx, ground + 1.5, rx, 3, 0, 0, TAU);
  ctx.fill();
}

const ROCK = {
  outer: [[0, 0], [0.05, 0.48], [0.3, 0.94], [0.64, 1], [0.9, 0.6], [1, 0]],
  light: [[0.05, 0.48], [0.3, 0.94], [0.64, 1], [0.5, 0.52], [0.22, 0.36]],
  dark: [[0.64, 1], [0.9, 0.6], [1, 0], [0.58, 0], [0.5, 0.52]],
};
const BOULDER = {
  outer: [[0, 0], [0.03, 0.42], [0.2, 0.82], [0.48, 1], [0.8, 0.9], [0.98, 0.5], [1, 0]],
  light: [[0.03, 0.42], [0.2, 0.82], [0.48, 1], [0.44, 0.55], [0.18, 0.3]],
  dark: [[0.8, 0.9], [0.98, 0.5], [1, 0], [0.6, 0], [0.62, 0.45]],
};
const SPIRE = {
  outer: [[0.08, 0], [0.16, 0.55], [0.22, 0.9], [0.5, 1], [0.78, 0.92], [0.86, 0.5], [0.94, 0]],
  light: [[0.08, 0], [0.16, 0.55], [0.22, 0.9], [0.5, 1], [0.42, 0.6], [0.36, 0]],
  dark: [[0.78, 0.92], [0.86, 0.5], [0.94, 0], [0.62, 0], [0.6, 0.62]],
};

function lowPoly(ctx, shape, x, ground, w, h, P) {
  poly(ctx, x, ground, w, h, shape.outer, P.objMid);
  poly(ctx, x, ground, w, h, shape.light, P.objLight);
  poly(ctx, x, ground, w, h, shape.dark, P.objDark);
}

function rock(ctx, x, ground, P) {
  shadow(ctx, x + 15, ground, 17);
  lowPoly(ctx, ROCK, x, ground, 30, 26, P);
}

function boulder(ctx, x, ground, P) {
  shadow(ctx, x + 21, ground, 23);
  lowPoly(ctx, BOULDER, x, ground, 42, 42, P);
  ctx.strokeStyle = P.objDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 20, ground - 42);
  ctx.lineTo(x + 18, ground - 27);
  ctx.lineTo(x + 23, ground - 17);
  ctx.stroke();
}

function spire(ctx, x, ground, P) {
  shadow(ctx, x + 12, ground, 13);
  lowPoly(ctx, SPIRE, x, ground, 24, 60, P);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = P.objDark;
  ctx.fillRect(x + 3, ground - 19, 18, 3);
  ctx.fillRect(x + 4, ground - 38, 16, 2.5);
  ctx.globalAlpha = 1;
}

const SHARDS = [
  [0.3, 0.26, 0.72, -0.06],
  [0.55, 0.3, 1, 0.04],
  [0.78, 0.22, 0.6, 0.1],
];

function crystals(ctx, x, ground, P, t) {
  const w = 48;
  const h = 40;
  shadow(ctx, x + 24, ground, 25);
  if (P.glow > 0.05) {
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x + 26, ground - 18, 2, x + 26, ground - 18, 40);
    g.addColorStop(0, `rgba(110,235,255,${0.42 * P.glow})`);
    g.addColorStop(1, "rgba(110,235,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 16, ground - 60, 84, 70);
    ctx.globalCompositeOperation = "source-over";
  }
  for (const [cx, sw, sh, lean] of SHARDS) {
    const bx = x + cx * w;
    const hw = (sw * w) / 2;
    const top = ground - sh * h;
    const tipX = bx + lean * w;
    const shoulder = ground - sh * h * 0.72;
    ctx.fillStyle = "#a6f4ee";
    ctx.beginPath();
    ctx.moveTo(bx - hw, ground);
    ctx.lineTo(bx - hw + lean * w * 0.3, shoulder);
    ctx.lineTo(tipX, top);
    ctx.lineTo(bx + lean * w * 0.2, ground);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3fb4b8";
    ctx.beginPath();
    ctx.moveTo(bx + lean * w * 0.2, ground);
    ctx.lineTo(tipX, top);
    ctx.lineTo(bx + hw + lean * w * 0.3, shoulder);
    ctx.lineTo(bx + hw, ground);
    ctx.closePath();
    ctx.fill();
  }
  poly(ctx, x, ground, w, 11, [[0, 0], [0.08, 0.8], [0.35, 1], [0.7, 0.9], [0.95, 0.7], [1, 0]], P.objDark);
  const k = (t * 0.7) % 1;
  if (k < 0.15) {
    const s = 3.5 * (1 - Math.abs(k - 0.075) / 0.075);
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
    ctx.fillStyle = "rgba(20,10,30,0.1)";
    ctx.beginPath();
    ctx.ellipse(cx, ground + 1.5, 11, 2.5, 0, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, cy);
  const flap = Math.abs(Math.sin(o.t * 34));
  ctx.fillStyle = "rgba(226,240,255,0.62)";
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 0.8;
  for (const [x, y, rx, ry, a] of [[3, -8, 11, 3.5 + flap * 3.5, -0.45 + flap * 0.35], [9, -7, 9.5, 3 + flap * 2.8, -0.15 + flap * 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, a, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = "#2a2259";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (const lx of [-2, 4, 10]) {
    ctx.moveTo(lx, 6);
    ctx.lineTo(lx - 2, 10);
  }
  ctx.moveTo(-14, -4);
  ctx.quadraticCurveTo(-18, -10, -21, -11);
  ctx.stroke();
  const g = ctx.createLinearGradient(0, -9, 0, 9);
  g.addColorStop(0, "#8b7cff");
  g.addColorStop(1, "#3b2f80");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(3, 0, 14, 8.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(5, -4.5, 8, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#2a2259";
  ctx.beginPath();
  ctx.arc(-11, 1, 6.2, 0, TAU);
  ctx.fill();
  if (P.glow > 0.1) {
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(255,211,77,${0.5 * P.glow})`;
    ctx.beginPath();
    ctx.arc(-13.5, -0.5, 6, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath();
  ctx.arc(-13.5, -0.5, 2.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath();
  ctx.arc(-21, -11, 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function roller(ctx, o, ground, P) {
  const cx = o.x + 20;
  const cy = ground - 20;
  shadow(ctx, cx, ground, 19);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(o.rot);
  const r = 19.5;
  for (let i = 0; i < 8; i++) {
    const a0 = (i * TAU) / 8;
    const a1 = ((i + 1) * TAU) / 8;
    ctx.fillStyle = i % 2 ? P.objMid : i % 4 === 0 ? P.objLight : P.objDark;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = P.objDark;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-8, -12);
  ctx.lineTo(-2, -3);
  ctx.lineTo(6, -6);
  ctx.moveTo(-2, -3);
  ctx.lineTo(1, 9);
  ctx.stroke();
  ctx.restore();
}

function drawKind(ctx, kind, x, ground, P, o, t) {
  switch (kind) {
    case "rock": return rock(ctx, x, ground, P);
    case "boulder": return boulder(ctx, x, ground, P);
    case "spire": return spire(ctx, x, ground, P);
    case "crystals": return crystals(ctx, x, ground, P, t + x * 0.01);
    case "buzzer": return buzzer(ctx, o, ground, P);
    case "roller": return roller(ctx, o, ground, P);
  }
}

export function drawObstacle(ctx, o, P, ground, t) {
  if (o.parts) {
    for (const part of o.parts) drawKind(ctx, part.kind, o.x + part.dx, ground, P, o, t);
  } else {
    drawKind(ctx, o.kind, o.x, ground, P, o, t);
  }
}
