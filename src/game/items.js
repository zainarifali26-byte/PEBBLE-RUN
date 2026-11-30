// Gems (the currency for skins) and the three power-ups: shield, magnet and wings.
import { TAU } from "./util.js";

const INK = "#1e1838";
const GEM = ["#fff1a8", "#ffd24d", "#ffae1f", "#e07f00"];
const BIG = ["#efdcff", "#bf94ff", "#8d5cf2", "#5f36c9"];
export const POWER_COLOR = { shield: "#5fe1ff", magnet: "#ff6f91", wings: "#ffd34d" };

function gem(ctx, x, y, t, big) {
  const c = big ? BIG : GEM;
  const s = big ? 1.45 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (0.86 + 0.14 * Math.cos(t * 3)), s);
  const faces = [
    [c[0], [0, -9], [-7, -2], [0, -2]],
    [c[1], [0, -9], [7, -2], [0, -2]],
    [c[2], [-7, -2], [0, 10], [0, -2]],
    [c[3], [7, -2], [0, 10], [0, -2]],
  ];
  for (const [col, a, b, d] of faces) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.closePath();
    ctx.fill();
  }
  const k = (t * 0.55) % 1;
  if (k < 0.12) {
    const r = 4.5 * (1 - Math.abs(k - 0.06) / 0.06);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-2, -6 - r);
    ctx.lineTo(-1.2, -6);
    ctx.lineTo(-2, -6 + r);
    ctx.lineTo(-2.8, -6);
    ctx.closePath();
    ctx.moveTo(-2 - r, -6);
    ctx.lineTo(-2, -5.2);
    ctx.lineTo(-2 + r, -6);
    ctx.lineTo(-2, -6.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function powerIcon(ctx, kind) {
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "shield") {
    ctx.moveTo(0, -7);
    ctx.lineTo(6, -4.5);
    ctx.lineTo(6, 0.5);
    ctx.quadraticCurveTo(5.5, 5.5, 0, 7.5);
    ctx.quadraticCurveTo(-5.5, 5.5, -6, 0.5);
    ctx.lineTo(-6, -4.5);
    ctx.closePath();
    ctx.stroke();
  } else if (kind === "magnet") {
    ctx.moveTo(-5, -6);
    ctx.lineTo(-5, 1);
    ctx.arc(0, 1, 5, Math.PI, 0, true);
    ctx.lineTo(5, -6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.lineTo(-3, -4);
    ctx.moveTo(3, -4);
    ctx.lineTo(7, -4);
    ctx.stroke();
  } else {
    ctx.moveTo(5.5, -7);
    ctx.quadraticCurveTo(-5, -5, -5, 7);
    ctx.moveTo(5.5, -7);
    ctx.quadraticCurveTo(5, 3, -5, 7);
    ctx.moveTo(-1, 2);
    ctx.lineTo(3, -2);
    ctx.stroke();
  }
}

function power(ctx, kind, x, y, t) {
  const col = POWER_COLOR[kind];
  const k = (t * 1.1) % 1;
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 1 - k;
  ctx.beginPath();
  ctx.arc(x, y, 15 + k * 10, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(x - 4, y - 5, 1, x, y, 15);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, col);
  g.addColorStop(1, col);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y + 0.5);
  powerIcon(ctx, kind);
  ctx.restore();
}

export function drawItem(ctx, it, ground, t) {
  const y = ground - it.y + Math.sin(t * 4 + it.ph) * 2.5;
  if (it.kind === "gem" || it.kind === "big") gem(ctx, it.x, y, t + it.ph, it.kind === "big");
  else power(ctx, it.kind, it.x, y, t + it.ph);
}
