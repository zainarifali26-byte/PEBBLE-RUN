// Draws Pebble, the baby dinosaur, in local coordinates: origin at the feet, facing right, y up is negative.
// Used by the game, the skin previews and the app icon, so all three always match.
import { TAU } from "./util.js";

const INK = "#1e1838";

// Body, head and snout as one shape, so one gradient and one outline cover the whole silhouette.
const BODY = (() => {
  const p = new Path2D();
  p.moveTo(13, -19);
  p.ellipse(-3, -19, 16, 13.5, 0, 0, TAU);
  p.moveTo(22, -32);
  p.arc(9, -32, 13, 0, TAU);
  p.moveTo(27.5, -28.5);
  p.ellipse(19, -28.5, 8.5, 7, 0, 0, TAU);
  return p;
})();

// Back spikes that follow the silhouette: [x, y, angle, size]
const SPIKES = [
  [6, -44.6, -0.12, 6],
  [0, -41, -0.55, 6.3],
  [-6.5, -32.9, -0.85, 5.8],
  [-12.5, -30, -1.05, 5.2],
  [-17, -26, -1.3, 4.2],
];

const grads = new WeakMap();
function bodyGradient(ctx, s) {
  let byCtx = grads.get(ctx);
  if (!byCtx) grads.set(ctx, (byCtx = new Map()));
  let g = byCtx.get(s.id);
  if (!g) {
    g = ctx.createRadialGradient(5, -40, 2, 2, -24, 36);
    g.addColorStop(0, s.light);
    g.addColorStop(0.45, s.body);
    g.addColorStop(1, s.dark);
    byCtx.set(s.id, g);
  }
  return g;
}

function leg(ctx, hx, hy, angle, fill, outline, lift) {
  ctx.save();
  ctx.translate(hx, hy - lift * 2.5);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-3.8, -1, 7.6, 11.5, 3.6);
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1.8, 10.2, 5, 2.8, 0, 0, TAU);
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function scarf(ctx, s, t, wind) {
  const w = Math.min(1.7, 0.55 + wind * 0.65);
  // Two tapering ribbon tails that ripple in the wind (the lower one sits behind).
  for (let k = 1; k >= 0; k--) {
    const ph = t * 13 + k * 1.9;
    const len = (k ? 13 : 16) + w * 3.5;
    const top = [];
    const bot = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const x = -4 - u * len;
      const y = -29.5 + k * 3 + Math.sin(ph - u * 2.6) * 2.8 * w * u + u * (k ? 2.5 : -0.5);
      const half = (k ? 2.2 : 2.7) * (1 - u * 0.45);
      top.push([x, y - half]);
      bot.push([x, y + half]);
    }
    ctx.fillStyle = k ? s.scarfDark : s.scarf;
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (const [x, y] of top) ctx.lineTo(x, y);
    // Notched end, like cut fabric
    const [ex, ey] = top[6];
    const [bx, by] = bot[6];
    ctx.lineTo((ex + bx) / 2 + 2, (ey + by) / 2);
    for (let i = 6; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  // The wrap: a band that follows the neck from the back of the head down to the throat.
  ctx.strokeStyle = s.scarf;
  ctx.lineWidth = 6.4;
  ctx.beginPath();
  ctx.moveTo(-3.5, -30);
  ctx.quadraticCurveTo(3, -21.5, 13.5, -20.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.32)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2.5, -31.6);
  ctx.quadraticCurveTo(3.6, -23.6, 13.2, -22.8);
  ctx.stroke();
  // Knot at the back
  ctx.fillStyle = s.scarfDark;
  ctx.beginPath();
  ctx.ellipse(-3.6, -29.4, 3.4, 3, 0.4, 0, TAU);
  ctx.fill();
}

function face(ctx, s, blink, dead) {
  ctx.lineCap = "round";
  if (dead) {
    // Dizzy spiral eye
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let a = 0; a < TAU * 2.2; a += 0.35) {
      const r = 0.6 + a * 0.36;
      const x = 14 + Math.cos(a) * r;
      const y = -35 + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    const eh = 6 * (1 - blink * 0.86);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(30,24,56,0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(14, -35, 5.4, eh, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (blink < 0.6) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(15.6, -34.5, 3.2, 3.6 * (1 - blink), 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(16.8, -36.3, 1.25, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = s.cheek;
  ctx.beginPath();
  ctx.ellipse(16.5, -26.6, 3.6, 2.3, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(25.2, -31, 0.95, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (dead) {
    ctx.arc(22, -24.2, 1.7, 0, TAU);
  } else {
    ctx.moveTo(19.6, -24.5);
    ctx.quadraticCurveTo(22.2, -22.4, 24.6, -24.7);
  }
  ctx.stroke();
}

function wings(ctx, t) {
  const flap = Math.sin(t * 18);
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.translate(-5 + k * 3, -36 + k);
    ctx.rotate(-0.9 + flap * 0.45 + k * 0.25);
    ctx.fillStyle = k ? "rgba(255,246,214,0.95)" : "rgba(255,226,150,0.9)";
    ctx.strokeStyle = "rgba(201,144,26,0.8)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-6, -14, -2, -22);
    ctx.quadraticCurveTo(3, -16, 4, -12);
    ctx.quadraticCurveTo(6, -8, 5, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function dizzyStars(ctx, t) {
  ctx.fillStyle = "#ffd34d";
  for (let i = 0; i < 3; i++) {
    const a = t * 5 + (i * TAU) / 3;
    const x = 8 + Math.cos(a) * 11;
    const y = -52 + Math.sin(a) * 3.5;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 ? 1.3 : 3.4;
      const b = (k * Math.PI) / 4;
      ctx.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * pose: { run, duck (0-1), air (0-1), sx, sy, blink (0-1), dead, wind, wings }
 */
export function drawPebble(ctx, s, pose, t) {
  const run = pose.run || 0;
  const duck = pose.duck || 0;
  const air = pose.air || 0;
  const dead = !!pose.dead;
  ctx.save();
  ctx.scale((pose.sx || 1) * (1 + duck * 0.24), (pose.sy || 1) * (1 - duck * 0.34));
  ctx.rotate(duck * 0.1 - air * 0.05 + (dead ? -0.22 : 0));
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const swing = air || dead ? 0 : Math.sin(run);
  const sway = Math.sin(t * 7) * 1.6 * (air ? 0.4 : 1);

  // Tail
  ctx.beginPath();
  ctx.moveTo(-14, -25);
  ctx.quadraticCurveTo(-27, -24 + sway * 0.5, -35, -13 + sway);
  ctx.quadraticCurveTo(-25, -12, -13, -11);
  ctx.closePath();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = s.outline;
  ctx.stroke();
  ctx.fillStyle = s.body;
  ctx.fill();

  leg(ctx, -7, -12.5, -swing * 0.8 + air * 0.9, s.dark, s.outline, Math.max(0, -swing));
  if (pose.wings) wings(ctx, t);

  ctx.fillStyle = s.spike;
  ctx.strokeStyle = s.spike;
  ctx.lineWidth = 2;
  for (const [x, y, a, z] of SPIKES) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-z * 0.8, 2.2);
    ctx.lineTo(0, -z);
    ctx.lineTo(z * 0.8, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = s.outline;
  ctx.stroke(BODY);
  ctx.fillStyle = bodyGradient(ctx, s);
  ctx.fill(BODY);

  ctx.save();
  ctx.clip(BODY);
  ctx.fillStyle = s.belly;
  ctx.beginPath();
  ctx.ellipse(4.5, -13, 10.5, 9, -0.25, 0, TAU);
  ctx.fill();
  if (s.pattern === "stars") {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (const [x, y, r] of [[-10, -24, 1.1], [-4, -29, 0.8], [-14, -18, 0.9], [2, -38, 0.9], [8, -42, 0.7], [-7, -20, 0.6]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  } else if (s.pattern === "shine") {
    const x = ((t * 34) % 110) - 50;
    ctx.fillStyle = "rgba(255,255,255,0.42)";
    ctx.beginPath();
    ctx.moveTo(x, -50);
    ctx.lineTo(x + 7, -50);
    ctx.lineTo(x - 7, 0);
    ctx.lineTo(x - 14, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  scarf(ctx, s, t, pose.wind ?? 1);
  face(ctx, s, pose.blink || 0, dead);

  // Little arm
  ctx.strokeStyle = s.dark;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(8, -17);
  ctx.quadraticCurveTo(12.5, -15 + swing * 1.5 - air * 3, 13.5, -11.5 - air * 4);
  ctx.stroke();

  leg(ctx, 3, -12.5, swing * 0.8 + air * 0.5, s.body, s.outline, Math.max(0, swing));
  if (dead) dizzyStars(ctx, t);
  ctx.restore();
}
