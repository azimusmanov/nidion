// Made-up leaderboard entries so the board doesn't look empty while testing.
// Live site:  npm run board -- seed --live   /   npm run board -- clear-sample --live
// Local dev:   npm run board -- seed          /   npm run board -- clear-sample
// (see README > Leaderboard)
export const SAMPLE_PLAYERS: { name: string; depth: number; tries: number }[] = [
  { name: "Harika", depth: 455, tries: 3 },
  { name: "Tomas", depth: 410, tries: 2 },
  { name: "Leila", depth: 365, tries: 1 },
  { name: "Pranav", depth: 300, tries: 3 },
  { name: "Natalie", depth: 255, tries: 2 },
  { name: "Josh", depth: 190, tries: 1 },
  { name: "Shayan", depth: 120, tries: 2 },
];
