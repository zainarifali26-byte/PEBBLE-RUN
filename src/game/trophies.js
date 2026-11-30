// Trophies: each one reads a value from the saved progress and unlocks at its goal.
export const TROPHIES = [
  { id: "hatch", name: "Hatchling", desc: "Finish your first run.", goal: 1, value: (d) => d.runs },
  { id: "s500", name: "Warming up", desc: "Score 500 in one run.", goal: 500, value: (d) => d.best },
  { id: "s1500", name: "Long legs", desc: "Score 1,500 in one run.", goal: 1500, value: (d) => d.best },
  { id: "s3000", name: "Unstoppable", desc: "Score 3,000 in one run.", goal: 3000, value: (d) => d.best },
  { id: "dawn", name: "Night owl", desc: "Keep running through the night until sunrise.", goal: 1, value: (d) => (d.sawDawn ? 1 : 0) },
  { id: "g50", name: "Treasure hunter", desc: "Collect 50 gems in one run.", goal: 50, value: (d) => d.bestGems },
  { id: "g1000", name: "Dragon hoard", desc: "Collect 1,000 gems in total.", goal: 1000, value: (d) => d.totalGems },
  { id: "bubble", name: "Saved by the bubble", desc: "Survive a hit with a shield.", goal: 1, value: (d) => d.shieldSaves },
  { id: "duck", name: "Low profile", desc: "Duck under 30 flying beetles.", goal: 30, value: (d) => d.ducked },
  { id: "style", name: "Collector", desc: "Own 3 dragon looks.", goal: 3, value: (d) => d.skins.length },
  { id: "fire", name: "Dragonfire", desc: "Burn 25 obstacles with fire breath.", goal: 25, value: (d) => d.burned },
  { id: "daredevil", name: "Daredevil", desc: "Get 40 close calls.", goal: 40, value: (d) => d.near },
];
