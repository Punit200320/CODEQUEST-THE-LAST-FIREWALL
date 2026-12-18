import { BossAttackController } from './src/game/boss/BossAttackController.ts';
import { BossPhaseInfo } from './src/game/boss/BossPhaseManager.ts';

const phase = (index: number, spawnDrones: boolean): BossPhaseInfo => ({
  index,
  shieldUp: index >= 1,
  attackSpeed: 1 + index * 0.15,
  spawnDrones,
  coreExposed: index >= 3,
});

// [[phaseIndex, spawnDrones, disallowed kinds]]
const CASES: [number, boolean, string[]][] = [
  [0, false, ['drones', 'area', 'shockwave']],
  [1, false, ['drones']],
  [2, true, []],
  [3, true, []],
];

for (const [idx, drones, disallowed] of CASES) {
  const c = new BossAttackController();
  // Repeat enough times to force every allowed attack onto cooldown and
  // exercise the fallback pool.
  for (let i = 0; i < 400; i++) {
    const spec = c.next(phase(idx, drones));
    for (const bad of disallowed) {
      if (spec.kind === bad) {
        throw new Error(`phase ${idx}: picked disallowed '${bad}' (iter ${i})`);
      }
    }
    // Drones must appear in drone phases at least once.
    if (drones && i < 200 && spec.kind === 'drones') {
      (0 as number); // ok
    }
  }
  // Assert drones are actually reachable in drone phases.
  if (drones) {
    const c2 = new BossAttackController();
    let sawDrone = false;
    for (let i = 0; i < 300 && !sawDrone; i++) {
      if (c2.next(phase(idx, true)).kind === 'drones') sawDrone = true;
    }
    if (!sawDrone) throw new Error(`phase ${idx}: drones never selected`);
  }
}

console.log('attack controller OK: phase guards hold incl. fallback; drones reachable only in drone phases');
