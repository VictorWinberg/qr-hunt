// Playful label for the year. First matching rule wins, so order matters.
// The thresholds are a first guess: tune them here.
const RULES = [
  {
    // Counts all owned spots, also the ones created in earlier years
    type: "architect",
    test: s => s.collected_by_others >= 20 && s.collected_by_others > s.shards
  },
  { type: "night-owl", test: s => s.shares.night >= 0.4 },
  { type: "early-bird", test: s => s.shares.early >= 0.4 },
  { type: "streaker", test: s => s.longest_streak >= 14 },
  {
    type: "explorer",
    test: s => s.distinct_spots >= 20 && s.shares.distinct >= 0.7
  },
  { type: "regular", test: s => s.shares.favourite >= 0.3 },
  { type: "weekend-warrior", test: s => s.shares.weekend >= 0.6 }
];

const FALLBACK = "hunter";

function playerType(stats) {
  const rule = RULES.find(({ test }) => test(stats));
  return rule ? rule.type : FALLBACK;
}

module.exports = playerType;
