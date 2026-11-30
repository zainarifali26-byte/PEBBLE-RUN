// Draws Pebble, a fierce young dragon, in local coordinates: origin at the feet, facing right, y up is negative.
// Shaded like a 3D render (key light from the top-left, rim light, occlusion, gloss) with horns, a glowing
// slit eye, teeth, back spikes, a spade-tipped tail, digitigrade legs and wings that open in the air.
// Used by the game, the look previews and the app icon, so all three always match.
import { TAU, hexA, lerp } from "./util.js";

const TORSO = (() => {
  const p = new Path2D();
  p.moveTo(12.9, -25.7);
  p.ellipse(-4, -24, 17, 12.5, -0.1, 0, TAU);
  p.moveTo(17, -27);
  p.ellipse(8, -27, 9, 10, 0, 0, TAU);
  // Neck rising to the head
  p.moveTo(5, -29);
  p.quadraticCurveTo(7, -40, 13, -43.5);
  p.lineTo(21, -37);
  p.quadraticCurveTo(17.5, -29, 16, -21);
  p.closePath();
  return p;
})();

const HEAD = (() => {
  const p = new Path2D();
  p.moveTo(11, -35);
  p.bezierCurveTo(10, -45, 17, -49.5, 24.5, -46.8);
  p.quadraticCurveTo(31.5, -44.6, 36.8, -39.6);
  p.quadraticCurveTo(40.8, -36.4, 38.6, -32.4);
  p.lineTo(24, -30.6);
  p.quadraticCurveTo(17, -29.4, 12.5, -31);
  p.closePath();
  return p;
})();

// Lower jaw (closed position); it rotates around the hinge.
const HINGE = [19, -30.4];
const JAW = (() => {
  const p = new Path2D();
  p.moveTo(19, -30.6);
  p.quadraticCurveTo(29, -30.6, 37, -30.6);
  p.quadraticCurveTo(35.5, -26.6, 29.5, -25.4);
  p.quadraticCurveTo(21, -24.2, 14.5, -27.6);
  p.closePath();
  return p;
})();

const HORN_FAR = (() => {
  const p = new Path2D();
  p.moveTo(16.5, -45.5);
  p.quadraticCurveTo(13, -55, 6.5, -60);
  p.quadraticCurveTo(15, -54, 23.5, -47.2);
  p.closePath();
  return p;
})();
const HORN = (() => {
  const p = new Path2D();
  p.moveTo(11, -42);
  p.quadraticCurveTo(2.5, -48.5, -4.5, -57);
  p.quadraticCurveTo(7.5, -52.5, 19.8, -47.4);
  p.closePath();
  return p;
})();

const BROW = (() => {
  const p = new Path2D();
  p.moveTo(16.2, -43.4);
  p.quadraticCurveTo(22.4, -46, 29.4, -41.2);
  p.quadraticCurveTo(23.4, -41.8, 17.2, -40.4);
  p.closePath();
  return p;
})();

// Back spikes along the neck and back: [x, y, angle, size]
const SPIKES = [
  [-17.5, -32.2, -1.2, 5.4],
  [-12, -35.4, -0.92, 6.8],
  [-6, -36.6, -0.6, 7.6],
  [0.4, -36.3, -0.35, 7.2],
  [6.6, -35.2, -0.62, 6.2],
  [9.6, -40.2, -0.82, 5.4],
];

// Scale texture: small arcs on the upper body
const SCALE_ARCS = [
  [-14, -27], [-9, -30], [-4, -31.5], [1, -31], [-11, -24], [-6, -26], [-1, -26.5], [4, -27.5], [-8, -20.5], [-3, -21.5],
];

// Wing poses in body space: shoulder, wrist, three finger tips and the root on the back.
const WING_FOLDED = [[0, -34], [-9, -43], [-27, -39], [-25, -32], [-19, -28], [-11, -28]];
const WING_UP = [[0, -34], [-4, -58], [-30, -70], [-37, -53], [-31, -38], [-13, -29]];
const WING_DOWN = [[0, -34], [-10, -46], [-35, -42], [-34, -31], [-26, -25], [-13, -29]];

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
    torso: rad(0, -40, 1, -2, -24, 30, [[0, s.light], [0.38, s.body], [0.8, s.dark], [1, s.deep]]),
    head: rad(22, -48, 1, 24, -38, 18, [[0, s.light], [0.4, s.body], [0.85, s.dark], [1, s.deep]]),
    jaw: lin(0, -31, 0, -24, [[0, s.dark], [1, s.deep]]),
    ao: lin(0, -20, 0, -10, [[0, hexA(s.deep, 0)], [1, hexA(s.deep, 0.62)]]),
    belly: lin(0, -22, 0, -10, [[0, s.belly], [1, s.bellyDark]]),
    spec: rad(20, -46, 0, 20, -46, 7, [[0, "rgba(255,255,255,0.6)"], [1, "rgba(255,255,255,0)"]]),
    spec2: rad(-6, -34, 0, -6, -34, 11, [[0, "rgba(255,255,255,0.3)"], [1, "rgba(255,255,255,0)"]]),
    tail: lin(0, -31, 0, -10, [[0, s.light], [0.35, s.body], [1, s.deep]]),
    thigh: rad(-1.5, -4, 1, 0, 0, 8.5, [[0, s.light], [0.5, s.body], [1, s.dark]]),
    thighFar: rad(-2, -3, 1, 0, 0, 8, [[0, s.dark], [1, s.deep]]),
    spike: lin(-6, 0, 6, 0, [[0, s.spikeLight], [0.45, s.spike], [1, s.spikeDark]]),
    horn: lin(-5, -56, 18, -44, [[0, s.hornLight], [0.55, s.horn], [1, s.hornDark]]),
    hornFar: lin(6, -59, 22, -46, [[0, s.horn], [1, s.hornDark]]),
    iris: rad(22, -40, 0.2, 22.8, -39.2, 3.4, [[0, s.eyeLight], [0.5, s.eye], [1, s.eyeDark]]),
    glow: rad(22.8, -39.3, 0.5, 22.8, -39.3, 8, [[0, hexA(s.eye, 0.55)], [1, hexA(s.eye, 0)]]),
    wing: lin(-4, -60, -30, -30, [[0, s.wingLight], [0.5, s.wing], [1, s.wingDark]]),
    wingFar: lin(-4, -60, -30, -30, [[0, s.wing], [1, s.wingDark]]),
  };
  byCtx.set(s.id, g);
  return g;
}

function bez(p0, p1, p2, p3, u) {
  const v = 1 - u;
  return [
    v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0],
    v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1],
  ];
}

function spike(ctx, x, y, a, z, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-z * 0.7, 2.4);
  ctx.quadraticCurveTo(-z * 0.2, -z * 0.4, 0.6, -z * 1.15);
  ctx.quadraticCurveTo(z * 0.25, -z * 0.2, z * 0.7, 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function wing(ctx, s, g, open, flap, far) {
  const pose = WING_FOLDED.map((f, i) => {
    const up = WING_UP[i];
    const dn = WING_DOWN[i];
    const sx = lerp(up[0], dn[0], flap);
    const sy = lerp(up[1], dn[1], flap);
    return [lerp(f[0], sx, open), lerp(f[1], sy, open)];
  });
  ctx.save();
  if (far) ctx.translate(5, -2);
  const [S, W, T1, T2, T3, R] = pose;
  const pull = (a, b, k) => {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    return [mx + (W[0] - mx) * k, my + (W[1] - my) * k];
  };
  ctx.beginPath();
  ctx.moveTo(S[0], S[1]);
  ctx.lineTo(W[0], W[1]);
  ctx.lineTo(T1[0], T1[1]);
  let c = pull(T1, T2, 0.28);
  ctx.quadraticCurveTo(c[0], c[1], T2[0], T2[1]);
  c = pull(T2, T3, 0.28);
  ctx.quadraticCurveTo(c[0], c[1], T3[0], T3[1]);
  c = pull(T3, R, 0.22);
  ctx.quadraticCurveTo(c[0], c[1], R[0], R[1]);
  ctx.closePath();
  ctx.globalAlpha = far ? 0.92 : 0.97;
  ctx.fillStyle = far ? g.wingFar : g.wing;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Bones
  ctx.strokeStyle = far ? s.deep : s.dark;
  ctx.lineCap = "round";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(S[0], S[1]);
  ctx.lineTo(W[0], W[1]);
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (const tip of [T1, T2, T3]) {
    ctx.moveTo(W[0], W[1]);
    ctx.lineTo(tip[0], tip[1]);
  }
  ctx.stroke();
  // Small claw at the wrist
  ctx.fillStyle = far ? s.deep : s.spike;
  ctx.beginPath();
  ctx.moveTo(W[0] - 0.8, W[1] + 0.4);
  ctx.quadraticCurveTo(W[0] + 1, W[1] - 2.4, W[0] + 2.6, W[1] - 2.2);
  ctx.quadraticCurveTo(W[0] + 1.2, W[1] - 0.8, W[0] + 0.8, W[1] + 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function hindLeg(ctx, s, g, hx, hy, swing, air, far) {
  const thighA = air ? 0.95 : 0.22 + swing * 0.55;
  const knee = [hx + Math.sin(thighA) * 11, hy + Math.cos(thighA) * 11];
  const shinA = air ? -0.2 : -0.55 + swing * 0.25;
  const ankle = [knee[0] + Math.sin(shinA) * 10.5, knee[1] + Math.cos(shinA) * 10.5];
  // Shin and foot
  ctx.strokeStyle = far ? s.deep : s.dark;
  ctx.lineCap = "round";
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(knee[0], knee[1]);
  ctx.lineTo(ankle[0], ankle[1]);
  ctx.stroke();
  if (!far) {
    ctx.strokeStyle = hexA(s.rim, 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(knee[0] - 1.4, knee[1]);
    ctx.lineTo(ankle[0] - 1.4, ankle[1]);
    ctx.stroke();
  }
  ctx.fillStyle = far ? s.deep : s.dark;
  ctx.beginPath();
  ctx.moveTo(ankle[0] - 2, ankle[1] - 1.8);
  ctx.lineTo(ankle[0] + 6.6, ankle[1] + 0.6);
  ctx.lineTo(ankle[0] + 6.2, ankle[1] + 2.4);
  ctx.lineTo(ankle[0] - 1.6, ankle[1] + 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = s.horn;
  for (const [dx, dy] of [[6.4, 0.6], [5.2, 2.1]]) {
    ctx.beginPath();
    ctx.moveTo(ankle[0] + dx - 1, ankle[1] + dy - 0.8);
    ctx.quadraticCurveTo(ankle[0] + dx + 2.4, ankle[1] + dy, ankle[0] + dx + 1.6, ankle[1] + dy + 1.8);
    ctx.lineTo(ankle[0] + dx - 0.6, ankle[1] + dy + 0.6);
    ctx.closePath();
    ctx.fill();
  }
  // Thigh muscle
  ctx.save();
  ctx.translate((hx + knee[0]) / 2, (hy + knee[1]) / 2);
  ctx.rotate(-thighA);
  ctx.fillStyle = far ? g.thighFar : g.thigh;
  ctx.beginPath();
  ctx.ellipse(0, -1, 4.6, 7.8, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * pose: { run, duck (0-1), air (0-1), sx, sy, blink (0-1), dead, wind, wings, fire (0-1), open (wing override) }
 */
export function drawPebble(ctx, s, pose, t) {
  const g = shades(ctx, s);
  const run = pose.run || 0;
  const duck = pose.duck || 0;
  const air = pose.air || 0;
  const dead = !!pose.dead;
  const fire = pose.fire || 0;
  ctx.save();
  ctx.scale((pose.sx || 1) * (1 + duck * 0.2), (pose.sy || 1) * (1 - duck * 0.38));
  ctx.rotate(duck * 0.08 - air * 0.06 + (dead ? -0.25 : 0));
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const swing = air || dead ? 0 : Math.sin(run);
  const open = pose.open ?? Math.min(1, (pose.wings ? 1 : 0) + air * 0.9 + 0.08) * (1 - duck);
  const flap = pose.wings || air ? (Math.sin(t * 15) + 1) / 2 : (Math.sin(t * 3) + 1) * 0.08;
  const sw = Math.sin(t * 6) * 2.2 * (air ? 0.5 : 1);

  wing(ctx, s, g, open, flap, true);

  // Tail with a spade tip
  const a0 = [-14, -30];
  const a1 = [-28, -30 + sw * 0.3];
  const a2 = [-37, -20 + sw * 0.6];
  const a3 = [-47, -14 + sw];
  ctx.beginPath();
  ctx.moveTo(a0[0], a0[1]);
  ctx.bezierCurveTo(a1[0], a1[1], a2[0], a2[1], a3[0], a3[1]);
  ctx.lineTo(-54, -16.5 + sw);
  ctx.lineTo(-49.5, -9.5 + sw);
  ctx.lineTo(-46.5, -12 + sw);
  ctx.bezierCurveTo(-36, -13.5 + sw * 0.6, -27, -15.5 + sw * 0.3, -14, -16);
  ctx.closePath();
  ctx.fillStyle = g.tail;
  ctx.fill();
  ctx.strokeStyle = s.edge;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  for (const [u, z] of [[0.18, 4.4], [0.4, 3.8], [0.62, 3.2], [0.82, 2.6]]) {
    const [x, y] = bez(a0, a1, a2, a3, u);
    spike(ctx, x, y + 0.6, -1.25 - u * 0.4, z, g.spike);
  }
  ctx.strokeStyle = hexA(s.rim, 0.5);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-15, -29.2);
  ctx.bezierCurveTo(-27, -29.2 + sw * 0.3, -35, -20 + sw * 0.6, -44, -15 + sw);
  ctx.stroke();

  hindLeg(ctx, s, g, -9, -22, -swing, air, true);

  for (const [x, y, a, z] of SPIKES) spike(ctx, x, y, a, z, g.spike);

  // Torso: soft edge, rim light, then the shaded skin offset so the rim shows on the lit side
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = s.edge;
  ctx.stroke(TORSO);
  ctx.fillStyle = s.rim;
  ctx.fill(TORSO);
  ctx.save();
  ctx.translate(0.9, 1.1);
  ctx.fillStyle = g.torso;
  ctx.fill(TORSO);
  ctx.restore();
  ctx.save();
  ctx.clip(TORSO);
  // Belly plates
  ctx.fillStyle = g.belly;
  ctx.beginPath();
  ctx.ellipse(3, -14.5, 15, 7.6, -0.18, 0, TAU);
  ctx.moveTo(19, -26);
  ctx.ellipse(13.5, -24, 4.6, 8, -0.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = hexA(s.bellyDark, 0.9);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (const x of [-8, -3, 2, 7, 11.5]) {
    ctx.moveTo(x, -21);
    ctx.lineTo(x - 1.5, -8);
  }
  ctx.moveTo(10, -28);
  ctx.lineTo(16.5, -25);
  ctx.moveTo(10.5, -24);
  ctx.lineTo(16.5, -21);
  ctx.stroke();
  // Scales
  ctx.strokeStyle = hexA(s.deep, 0.32);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (const [x, y] of SCALE_ARCS) {
    ctx.moveTo(x - 2, y);
    ctx.quadraticCurveTo(x, y + 2.2, x + 2, y);
  }
  ctx.stroke();
  if (s.pattern === "stars") {
    ctx.fillStyle = hexA(s.spike, 0.85);
    for (const [x, y, r] of [[-12, -28, 0.9], [-5, -32, 0.8], [2, -30, 0.7], [-16, -22, 0.7], [-8, -25, 0.6]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.fillStyle = g.ao;
  ctx.fillRect(-24, -20, 48, 12);
  ctx.fillStyle = g.spec2;
  ctx.fillRect(-17, -45, 22, 22);
  if (s.pattern === "shine") {
    const x = ((t * 34) % 110) - 50;
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.moveTo(x, -50);
    ctx.lineTo(x + 7, -50);
    ctx.lineTo(x - 7, 0);
    ctx.lineTo(x - 14, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Lower jaw and the inside of the mouth
  const jawA = (dead ? 0.22 : 0.05) + fire * 0.38;
  const cos = Math.cos(jawA);
  const sin = Math.sin(jawA);
  const rot = (x, y) => [HINGE[0] + (x - HINGE[0]) * cos - (y - HINGE[1]) * sin, HINGE[1] + (x - HINGE[0]) * sin + (y - HINGE[1]) * cos];
  const jf = rot(37, -30.6);
  ctx.fillStyle = "#4a0b10";
  ctx.beginPath();
  ctx.moveTo(HINGE[0], HINGE[1]);
  ctx.lineTo(38.4, -32.4);
  ctx.lineTo(jf[0], jf[1]);
  ctx.closePath();
  ctx.fill();
  if (fire > 0) {
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(255,170,60,${0.7 * fire})`;
    ctx.beginPath();
    ctx.arc(35, -31, 3.5 + fire * 2, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.save();
  ctx.translate(HINGE[0], HINGE[1]);
  ctx.rotate(jawA);
  ctx.translate(-HINGE[0], -HINGE[1]);
  ctx.fillStyle = "#fff6e4";
  for (const x of [27, 31, 34.4]) {
    ctx.beginPath();
    ctx.moveTo(x, -30.4);
    ctx.lineTo(x + 1, -32.4);
    ctx.lineTo(x + 2, -30.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = g.jaw;
  ctx.fill(JAW);
  ctx.strokeStyle = s.edge;
  ctx.lineWidth = 0.9;
  ctx.stroke(JAW);
  ctx.restore();

  // Horns sit behind the head
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = s.hornDark;
  ctx.fillStyle = g.hornFar;
  ctx.fill(HORN_FAR);
  ctx.stroke(HORN_FAR);
  ctx.fillStyle = g.horn;
  ctx.fill(HORN);
  ctx.stroke(HORN);
  ctx.strokeStyle = hexA(s.hornDark, 0.7);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of [[8, -48.5, 9.6, -46.4], [3.5, -51, 4.6, -49], [-0.5, -53, 0.2, -51.4]]) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();

  // Head
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = s.edge;
  ctx.stroke(HEAD);
  ctx.fillStyle = s.rim;
  ctx.fill(HEAD);
  ctx.save();
  ctx.translate(0.7, 0.9);
  ctx.fillStyle = g.head;
  ctx.fill(HEAD);
  ctx.restore();
  // Upper teeth along the jaw line
  ctx.fillStyle = "#fff6e4";
  for (const x of [25.5, 29, 32.5, 35.6]) {
    const y = -30.6 - ((x - 24) / 14.6) * 1.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1.1, y + 2.4);
    ctx.lineTo(x + 2.2, y - 0.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.clip(HEAD);
  ctx.fillStyle = g.spec;
  ctx.fillRect(12, -54, 16, 16);
  ctx.strokeStyle = hexA(s.deep, 0.3);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(26, -44);
  ctx.quadraticCurveTo(30, -41, 33.5, -40.5);
  ctx.moveTo(14, -36);
  ctx.quadraticCurveTo(17, -33.5, 21, -33.6);
  ctx.stroke();
  ctx.restore();

  // Cheek spikes at the back of the jaw
  spike(ctx, 13.4, -32.4, -2.05, 4.2, g.spike);
  spike(ctx, 13.6, -28.8, -2.5, 3.4, g.spike);

  // Eye: glow, socket, slit pupil, under an angry brow
  const blink = dead ? 1 : pose.blink || 0;
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g.glow;
  ctx.fillRect(14, -48, 18, 18);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = hexA(s.deep, 0.5);
  ctx.beginPath();
  ctx.ellipse(22.8, -39.3, 4.5, 3.2, -0.22, 0, TAU);
  ctx.fill();
  if (blink < 0.9) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(22.8, -39.3, 3.5, 2.15 * (1 - blink), -0.22, 0, TAU);
    ctx.clip();
    ctx.fillStyle = g.iris;
    ctx.fillRect(18, -43, 10, 8);
    ctx.fillStyle = "#120806";
    ctx.beginPath();
    ctx.ellipse(23.4, -39.3, 0.6, 2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.arc(21.8, -40.2, 0.65, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = s.dark;
  ctx.fill(BROW);
  ctx.strokeStyle = hexA(s.rim, 0.45);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(16.6, -43.4);
  ctx.quadraticCurveTo(22.4, -45.8, 29, -41.4);
  ctx.stroke();

  // Nostril and a wisp of smoke
  ctx.fillStyle = hexA(s.deep, 0.85);
  ctx.beginPath();
  ctx.ellipse(36.2, -37.6, 1.1, 0.55, -0.5, 0, TAU);
  ctx.fill();
  if (!dead && fire === 0) {
    for (let k = 0; k < 2; k++) {
      const ph = (t * 0.8 + k * 0.5) % 1;
      ctx.fillStyle = `rgba(130,120,140,${0.3 * (1 - ph)})`;
      ctx.beginPath();
      ctx.arc(37 - ph * 10, -38.5 - ph * 7, 1.2 + ph * 3, 0, TAU);
      ctx.fill();
    }
  }

  wing(ctx, s, g, open, flap, false);

  // Arm with claws
  ctx.strokeStyle = s.dark;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(13, -24);
  ctx.lineTo(16.5, -18.5 + swing - air * 2);
  ctx.lineTo(21, -18.8 + swing - air * 3);
  ctx.stroke();
  ctx.fillStyle = s.horn;
  for (const dy of [-1, 1.2]) {
    const hx = 21.4;
    const hy = -18.8 + swing - air * 3 + dy;
    ctx.beginPath();
    ctx.moveTo(hx - 0.6, hy - 0.7);
    ctx.quadraticCurveTo(hx + 2.6, hy, hx + 1.6, hy + 1.8);
    ctx.lineTo(hx - 0.4, hy + 0.7);
    ctx.closePath();
    ctx.fill();
  }

  hindLeg(ctx, s, g, -3, -21, swing, air, false);

  if (dead) {
    ctx.fillStyle = "#ffd34d";
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * TAU) / 3;
      const x = 22 + Math.cos(a) * 12;
      const y = -54 + Math.sin(a) * 3.5;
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
  ctx.restore();
}

// Where the flames come out, in Pebble's local space (before the game's scale).
export const MOUTH = [38.5, -31.5];
