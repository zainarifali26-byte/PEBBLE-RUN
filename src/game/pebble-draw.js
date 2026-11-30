// Draws Pebble, the baby dinosaur, in local coordinates: origin at the feet, facing right, y up is negative.
// Shaded like a 3D render: a key light from the top-left, a soft rim, ambient occlusion underneath,
// a glossy highlight and a real eye with iris and reflections. Used by the game, the outfit previews
// and the app icon, so all three always match.
import { TAU, hexA } from "./util.js";

// Body, head and snout as one shape, so one gradient covers the whole silhouette.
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
  [6, -44.6, -0.12, 6.2],
  [0, -41, -0.55, 6.5],
  [-6.5, -32.9, -0.85, 6],
  [-12.5, -30, -1.05, 5.3],
  [-17, -26, -1.3, 4.3],
];

// Small scales on the back, darker than the skin
const SCALES = [[-9, -27, 1.4], [-4, -30, 1.1], [-13, -22, 1.2], [-15, -27, 0.9], [-1, -36, 1], [-6, -24, 0.8], [3, -41, 0.9]];

// Gradients are built once per outfit and drawing context (they live in Pebble's local space).
const cache = new WeakMap();
function shades(ctx, s) {
  let byCtx = cache.get(ctx);
  if (!byCtx) cache.set(ctx, (byCtx = new Map()));
  let g = byCtx.get(s.id);
  if (g) return g;
  const lin = (x0, y0, x1, y1, stops) => {
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    return gr;
  };
  const rad = (x0, y0, r0, x1, y1, r1, stops) => {
    const gr = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    return gr;
  };
  g = {
    body: rad(4, -43, 1, 1, -26, 38, [[0, s.light], [0.32, s.body], [0.78, s.dark], [1, s.deep]]),
    ao: lin(0, -21, 0, -5, [[0, hexA(s.deep, 0)], [1, hexA(s.deep, 0.6)]]),
    belly: lin(0, -23, 0, -6, [[0, s.belly], [1, s.bellyDark]]),
    spec: rad(4.5, -41, 0, 4.5, -41, 9, [[0, "rgba(255,255,255,0.7)"], [0.4, "rgba(255,255,255,0.22)"], [1, "rgba(255,255,255,0)"]]),
    spec2: rad(-7, -29, 0, -7, -29, 11, [[0, "rgba(255,255,255,0.28)"], [1, "rgba(255,255,255,0)"]]),
    tail: lin(0, -26, 0, -10, [[0, s.light], [0.4, s.body], [1, s.deep]]),
    legFront: lin(-4, 0, 4, 0, [[0, s.light], [0.45, s.body], [1, s.deep]]),
    legBack: lin(-4, 0, 4, 0, [[0, s.dark], [1, s.deep]]),
    foot: rad(0, 8.5, 0.5, 1.8, 10.2, 6, [[0, s.light], [0.5, s.body], [1, s.deep]]),
    footBack: rad(0, 8.5, 0.5, 1.8, 10.2, 6, [[0, s.dark], [1, s.deep]]),
    spike: lin(-5, 0, 5, 0, [[0, s.spikeLight], [0.45, s.spike], [1, s.spikeDark]]),
    scarf: lin(0, -31, 0, -19, [[0, s.scarfLight], [0.5, s.scarf], [1, s.scarfDark]]),
    tailA: lin(-4, -31, -6, -24, [[0, s.scarfLight], [1, s.scarfDark]]),
    tailB: lin(-4, -28, -6, -22, [[0, s.scarf], [1, s.scarfDark]]),
    sclera: rad(13, -36.6, 0.4, 14, -35, 6.4, [[0, "#ffffff"], [0.6, "#f3f0f8"], [1, "#c7bfd6"]]),
    iris: rad(15.2, -35.4, 0.2, 15.6, -34.6, 3.7, [[0, s.irisLight], [0.55, s.iris], [1, s.irisDark]]),
    lid: lin(0, -41, 0, -33, [[0, s.light], [1, s.body]]),
  };
  byCtx.set(s.id, g);
  return g;
}

function leg(ctx, hx, hy, angle, fill, foot, edge, lift, toes) {
  ctx.save();
  ctx.translate(hx, hy - lift * 2.5);
  ctx.rotate(angle);
  ctx.lineWidth = 1;
  ctx.strokeStyle = edge;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(-3.9, -1, 7.8, 11.5, 3.8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = foot;
  ctx.beginPath();
  ctx.ellipse(1.8, 10.2, 5.2, 2.9, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (toes) {
    ctx.fillStyle = "#fff4e2";
    for (const [x, y] of [[5.4, 9.2], [6.4, 10.6], [5.6, 12]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 1.1, 0.75, 0.3, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function scarf(ctx, s, g, t, wind) {
  const w = Math.min(1.7, 0.55 + wind * 0.65);
  // Ribbon tails, the lower one behind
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
    ctx.fillStyle = k ? g.tailB : g.tailA;
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (const [x, y] of top) ctx.lineTo(x, y);
    const [ex, ey] = top[6];
    const [bx, by] = bot[6];
    ctx.lineTo((ex + bx) / 2 + 2, (ey + by) / 2);
    for (let i = 6; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  // Soft shadow the scarf casts on the body
  ctx.strokeStyle = "rgba(20,10,30,0.2)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-2.5, -27.6);
  ctx.quadraticCurveTo(4, -19, 14, -18.4);
  ctx.stroke();
  // The wrap around the neck
  ctx.strokeStyle = g.scarf;
  ctx.lineWidth = 6.6;
  ctx.beginPath();
  ctx.moveTo(-3.5, -30);
  ctx.quadraticCurveTo(3, -21.5, 13.5, -20.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-2.4, -31.8);
  ctx.quadraticCurveTo(3.6, -23.8, 13.2, -23);
  ctx.stroke();
  // Fabric folds
  ctx.strokeStyle = hexA(s.scarfDark, 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(3.2, -25.6);
  ctx.lineTo(4.6, -20.6);
  ctx.moveTo(8.4, -23.4);
  ctx.lineTo(9.2, -18.8);
  ctx.stroke();
  // Knot
  ctx.fillStyle = s.scarfDark;
  ctx.beginPath();
  ctx.ellipse(-3.4, -29.2, 2.8, 2.3, 0.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = hexA(s.scarfLight, 0.6);
  ctx.beginPath();
  ctx.ellipse(-4, -30.1, 1.1, 0.7, 0.4, 0, TAU);
  ctx.fill();
}

function eye(ctx, s, g, blink) {
  // Socket shading gives the eye depth
  ctx.fillStyle = hexA(s.deep, 0.3);
  ctx.beginPath();
  ctx.ellipse(14.2, -34.6, 6.8, 7.3, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(14, -35, 5.5, 6.1, 0, 0, TAU);
  ctx.fillStyle = g.sclera;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = g.iris;
  ctx.beginPath();
  ctx.arc(15.6, -34.6, 3.7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#0d0a18";
  ctx.beginPath();
  ctx.ellipse(16, -34.6, 1.9, 2.3, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(17, -36.4, 1.35, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(14.6, -33.2, 0.6, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Upper lid: always a little visible (that is what makes it read as a sphere), closes on blink
  const lidY = -41.2 + 1.6 + blink * 11.2;
  ctx.fillStyle = g.lid;
  ctx.fillRect(7, -42, 15, lidY + 42);
  ctx.strokeStyle = hexA(s.deep, 0.65);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(8, lidY);
  ctx.lineTo(21, lidY);
  ctx.stroke();
  ctx.restore();
}

function wings(ctx, t) {
  const flap = Math.sin(t * 18);
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.translate(-5 + k * 3, -36 + k);
    ctx.rotate(-0.9 + flap * 0.45 + k * 0.25);
    const gr = ctx.createLinearGradient(-4, -20, 5, 0);
    gr.addColorStop(0, "#fffaf0");
    gr.addColorStop(1, k ? "#f6d58a" : "#e9b955");
    ctx.fillStyle = gr;
    ctx.strokeStyle = "rgba(160,110,20,0.6)";
    ctx.lineWidth = 0.9;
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
  const g = shades(ctx, s);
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

  // Tail, lit along the top
  ctx.beginPath();
  ctx.moveTo(-14, -25);
  ctx.quadraticCurveTo(-27, -24 + sway * 0.5, -35, -13 + sway);
  ctx.quadraticCurveTo(-25, -12, -13, -11);
  ctx.closePath();
  ctx.fillStyle = g.tail;
  ctx.fill();
  ctx.strokeStyle = s.edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = hexA(s.rim, 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-15, -24.2);
  ctx.quadraticCurveTo(-26, -23 + sway * 0.5, -32.5, -14.5 + sway);
  ctx.stroke();

  leg(ctx, -7, -12.5, -swing * 0.8 + air * 0.9, g.legBack, g.footBack, s.edge, Math.max(0, -swing), false);
  if (pose.wings) wings(ctx, t);

  // Cone-shaded spikes
  ctx.fillStyle = g.spike;
  ctx.strokeStyle = g.spike;
  ctx.lineWidth = 1.6;
  for (const [x, y, a, z] of SPIKES) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-z * 0.8, 2.4);
    ctx.lineTo(0, -z);
    ctx.lineTo(z * 0.8, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.moveTo(-z * 0.45, 1.4);
    ctx.lineTo(-z * 0.08, -z * 0.7);
    ctx.lineTo(0, 1.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = g.spike;
    ctx.restore();
  }

  // Body: soft edge, rim light, then the shaded skin slightly offset so the rim shows on the lit side
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = s.edge;
  ctx.stroke(BODY);
  ctx.fillStyle = s.rim;
  ctx.fill(BODY);
  ctx.save();
  ctx.translate(0.9, 1.2);
  ctx.fillStyle = g.body;
  ctx.fill(BODY);
  ctx.restore();

  ctx.save();
  ctx.clip(BODY);
  ctx.fillStyle = g.belly;
  ctx.beginPath();
  ctx.ellipse(4.5, -13, 10.5, 9, -0.25, 0, TAU);
  ctx.fill();
  ctx.fillStyle = hexA(s.deep, 0.22);
  for (const [x, y, r] of SCALES) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  if (s.pattern === "stars") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (const [x, y, r] of [[-10, -24, 1.1], [-4, -29, 0.8], [-14, -18, 0.9], [2, -38, 0.9], [8, -42, 0.7], [-7, -20, 0.6]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }
  // Occlusion under the belly and chin, then gloss
  ctx.fillStyle = g.ao;
  ctx.fillRect(-22, -21, 52, 17);
  ctx.strokeStyle = hexA(s.deep, 0.28);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(4, -20.6);
  ctx.quadraticCurveTo(14, -18.2, 23.5, -21.6);
  ctx.stroke();
  ctx.fillStyle = g.spec2;
  ctx.fillRect(-18, -40, 22, 22);
  ctx.fillStyle = g.spec;
  ctx.fillRect(-5, -50, 19, 19);
  if (s.pattern === "shine") {
    const x = ((t * 34) % 110) - 50;
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.beginPath();
    ctx.moveTo(x, -50);
    ctx.lineTo(x + 7, -50);
    ctx.lineTo(x - 7, 0);
    ctx.lineTo(x - 14, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  scarf(ctx, s, g, t, pose.wind ?? 1);
  eye(ctx, s, g, dead ? 1 : pose.blink || 0);

  // Cheek, nostril, mouth (kept subtle)
  ctx.fillStyle = hexA(s.cheek, 0.22);
  ctx.beginPath();
  ctx.ellipse(17, -26.4, 3.4, 2.1, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = hexA(s.deep, 0.65);
  ctx.beginPath();
  ctx.ellipse(25.3, -31.2, 0.9, 0.6, 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = hexA(s.deep, 0.8);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  if (dead) ctx.arc(22, -24.2, 1.6, 0, TAU);
  else {
    ctx.moveTo(19.4, -24.4);
    ctx.quadraticCurveTo(22.2, -22.6, 25.2, -24.9);
  }
  ctx.stroke();

  // Little arm
  ctx.strokeStyle = s.dark;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(8, -17);
  ctx.quadraticCurveTo(12.5, -15 + swing * 1.5 - air * 3, 13.5, -11.5 - air * 4);
  ctx.stroke();
  ctx.strokeStyle = hexA(s.rim, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(8.4, -18.2);
  ctx.quadraticCurveTo(12.4, -16.4 + swing * 1.5 - air * 3, 13.2, -13 - air * 4);
  ctx.stroke();

  leg(ctx, 3, -12.5, swing * 0.8 + air * 0.5, g.legFront, g.foot, s.edge, Math.max(0, swing), true);
  if (dead) dizzyStars(ctx, t);
  ctx.restore();
}
