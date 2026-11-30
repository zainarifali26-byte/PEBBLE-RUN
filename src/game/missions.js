// Daily missions: three goals picked from today's date (the same for everyone on a given day),
// each paying gems when it is completed. Also the once-a-day gem gift.
import { mulberry32, fmt } from "./util.js";

const TEMPLATES = [
  { id: "gems", text: (n) => `Collect ${n} gems in one run`, goals: [30, 50, 80], reward: 30, mode: "max", key: "gems" },
  { id: "score", text: (n) => `Score ${fmt(n)} in one run`, goals: [600, 1000, 1600], reward: 40, mode: "max", key: "score" },
  { id: "jumps", text: (n) => `Jump ${n} times`, goals: [60, 100, 160], reward: 25, mode: "sum", key: "jumps" },
  { id: "burn", text: (n) => `Burn ${n} obstacles with fire breath`, goals: [3, 6, 10], reward: 40, mode: "sum", key: "burned" },
  { id: "near", text: (n) => `Get ${n} close calls`, goals: [5, 10, 16], reward: 35, mode: "sum", key: "near" },
  { id: "duck", text: (n) => `Duck under ${n} flying beetles`, goals: [4, 8, 12], reward: 25, mode: "sum", key: "ducked" },
  { id: "power", text: (n) => `Pick up ${n} power-ups`, goals: [2, 4, 6], reward: 25, mode: "sum", key: "powers" },
  { id: "runs", text: (n) => `Play ${n} runs`, goals: [3, 5, 8], reward: 20, mode: "count" },
];
export const GIFT = 25;

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

const byId = (id) => TEMPLATES.find((t) => t.id === id);

// Returns today's missions, creating them if the day has changed.
export function dailyMissions(data) {
  const day = today();
  if (data.missions && data.missions.day === day) return data.missions;
  const r = mulberry32(hash(day));
  const pool = TEMPLATES.slice();
  const list = [];
  while (list.length < 3) {
    const t = pool.splice((r() * pool.length) | 0, 1)[0];
    list.push({ id: t.id, goal: t.goals[(r() * t.goals.length) | 0], progress: 0, done: false });
  }
  data.missions = { day, list };
  return data.missions;
}

export function missionText(m) {
  return byId(m.id).text(m.goal);
}

export function missionReward(m) {
  return byId(m.id).reward;
}

// Adds a finished run to today's missions. `delta` holds only what is new since the last report
// (a revived run reports twice). Returns the missions completed just now.
export function applyRun(data, run, delta, newRun) {
  const done = [];
  for (const m of dailyMissions(data).list) {
    if (m.done) continue;
    const t = byId(m.id);
    if (t.mode === "max") m.progress = Math.max(m.progress, run[t.key] || 0);
    else if (t.mode === "sum") m.progress += delta[t.key] || 0;
    else if (newRun) m.progress += 1;
    if (m.progress >= m.goal) {
      m.progress = m.goal;
      m.done = true;
      data.gems += t.reward;
      done.push(m);
    }
  }
  return done;
}
