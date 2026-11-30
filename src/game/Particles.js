// A fixed pool of particles (dust, sparks, shards, confetti, rings) so nothing is allocated mid-run.
import { TAU } from "./util.js";

export class Particles {
  constructor(max) {
    this.list = Array.from({ length: max }, () => ({ life: 0 }));
    this.i = 0;
  }

  clear() {
    for (const p of this.list) p.life = 0;
  }

  add(kind, x, y, vx, vy, life, size, color, g = 0, drag = 0) {
    const p = this.list[this.i];
    this.i = (this.i + 1) % this.list.length;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = p.max = life;
    p.size = size;
    p.color = color;
    p.g = g;
    p.drag = drag;
    p.rot = Math.random() * TAU;
    p.vr = (Math.random() - 0.5) * 14;
    return p;
  }

  update(dt) {
    for (const p of this.list) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const d = 1 - p.drag * dt;
      p.vx *= d;
      p.vy = p.vy * d + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      if (p.life <= 0) continue;
      const k = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      switch (p.kind) {
        case "puff":
          ctx.globalAlpha = k * 0.45;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.7 - k * 0.7), 0, TAU);
          ctx.fill();
          break;
        case "dot":
          ctx.globalAlpha = k;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.3, p.size * k), 0, TAU);
          ctx.fill();
          break;
        case "spark": {
          ctx.globalAlpha = k;
          const s = p.size * (0.4 + 0.6 * k);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x + s * 0.25, p.y);
          ctx.lineTo(p.x, p.y + s);
          ctx.lineTo(p.x - s * 0.25, p.y);
          ctx.closePath();
          ctx.moveTo(p.x - s, p.y);
          ctx.lineTo(p.x, p.y + s * 0.25);
          ctx.lineTo(p.x + s, p.y);
          ctx.lineTo(p.x, p.y - s * 0.25);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case "shard":
        case "confetti":
          ctx.globalAlpha = Math.min(1, k * 3);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          if (p.kind === "shard") {
            ctx.beginPath();
            ctx.moveTo(-p.size, p.size * 0.6);
            ctx.lineTo(0, -p.size);
            ctx.lineTo(p.size, p.size * 0.6);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.scale(1, Math.cos(p.rot * 1.7));
            ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
          }
          ctx.restore();
          break;
        case "ring":
          ctx.globalAlpha = k;
          ctx.lineWidth = 2 * k + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 + (1 - k) * 1.8), 0, TAU);
          ctx.stroke();
          break;
        case "flame": {
          // Yellow when new, then orange, red and finally smoke; a hot additive core while fresh.
          const r = p.size * (1.9 - k);
          ctx.globalAlpha = k < 0.22 ? k * 2.2 : Math.min(1, k * 1.8) * 0.92;
          ctx.fillStyle = k > 0.7 ? "#ffd84a" : k > 0.42 ? "#ff7f17" : k > 0.22 ? "#c92f0d" : "#4f4048";
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, TAU);
          ctx.fill();
          if (k > 0.55) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = (k - 0.55) * 1.8;
            ctx.fillStyle = "#fff4c2";
            ctx.beginPath();
            ctx.arc(p.x, p.y, r * 0.5, 0, TAU);
            ctx.fill();
            ctx.globalCompositeOperation = "source-over";
          }
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}
