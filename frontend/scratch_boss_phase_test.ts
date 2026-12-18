import { BossPhaseManager } from './src/game/boss/BossPhaseManager.ts';

const m = new BossPhaseManager();

// [hpFraction, expectedIndex]
const cases: [number, number][] = [
  [1.0, 0],
  [0.9, 0],
  [0.8, 0],
  [0.76, 0],
  [0.75, 1], // <=75% shield activates
  [0.6, 1],
  [0.51, 1],
  [0.5, 2], // <=50% drones
  [0.4, 2],
  [0.26, 2],
  [0.25, 3], // <=25% exposed core
  [0.1, 3],
  [0, 3],
];

const EXPECTED: { shield: boolean; drones: boolean; exposed: boolean }[] = [
  { shield: false, drones: false, exposed: false },
  { shield: true, drones: false, exposed: false },
  { shield: true, drones: true, exposed: false },
  { shield: false, drones: true, exposed: true },
];

for (const [frac, expectedIndex] of cases) {
  const r = m.compute(frac);
  if (r.index !== expectedIndex) {
    throw new Error(`phase ${frac}: got ${r.index}, expected ${expectedIndex}`);
  }
  const e = EXPECTED[expectedIndex];
  if (r.shieldUp !== e.shield) throw new Error(`shield mismatch at ${frac} -> index ${r.index}`);
  if (r.spawnDrones !== e.drones) throw new Error(`drones mismatch at ${frac} -> index ${r.index}`);
  if (r.coreExposed !== e.exposed) throw new Error(`exposed mismatch at ${frac} -> index ${r.index}`);
  if (e.drones && r.attackSpeed < 1.2) throw new Error('attack speed should rise with drones');
}
console.log('phase OK: boundaries + flags verified over 13 points');
