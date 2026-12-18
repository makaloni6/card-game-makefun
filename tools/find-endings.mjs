// Search seeds for the victory and defeat screenshots: endings that look like real fights
// (several turns, close at the end, chains and runs used), played by the sharp autopilot.
//   node tools/find-endings.mjs [to]
import { buildDefeatScene, buildVictoryScene, rateEnding } from '../game/src/shots/scenes.js';

const to = Number(process.argv[2] ?? 300);
for (const [label, build, wanted] of [['victory', buildVictoryScene, 'player'], ['defeat', buildDefeatScene, 'enemy']]) {
  const rows = [];
  for (let seed = 1; seed <= to; seed += 1) {
    const { match } = build(seed);
    const score = rateEnding(match, wanted);
    if (score < 0) continue;
    rows.push({ seed, score: Number(score.toFixed(1)), turns: match.turn, life: match.player.life, rival: match.enemy.life, chain: match.stats.bestChain, run: match.stats.bestRun, cause: match.result.cause });
  }
  rows.sort((a, b) => b.score - a.score);
  console.log(label);
  console.table(rows.slice(0, 6));
}
