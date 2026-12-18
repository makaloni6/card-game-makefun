// Search seeds for the cover scene: the mid-duel position that shows the most at once (a chain
// or run on the felt, a selected card that extends it, an attack in the rival's intent).
//   node tools/find-scene.mjs [from] [to]
import { buildTableScene, rateTableScene } from '../game/src/shots/scenes.js';

const from = Number(process.argv[2] ?? 1);
const to = Number(process.argv[3] ?? 400);
const found = [];
for (let seed = from; seed <= to; seed += 1) for (const plays of [1, 2]) {
  const scene = buildTableScene(seed, { plays });
  const score = rateTableScene(scene);
  if (score < 0) continue;
  const { match, selectedUid } = scene;
  const selected = match.player.hand.find((entry) => entry.uid === selectedUid);
  found.push({
    seed,
    playsBefore: plays,
    score,
    hand: match.player.hand.length,
    plays: match.plays.player.map((entry) => `${entry.suit[0]}${entry.value}`).join(' '),
    next: `${selected.suit[0]}${selected.value} ${selected.kind}`,
    intent: `atk ${match.intent.attack} blk ${match.intent.block} wk ${match.intent.weaken}`,
    life: `${match.player.life} vs ${match.enemy.life}`,
  });
}
found.sort((a, b) => b.score - a.score || b.hand - a.hand);
console.table(found.slice(0, 15));
