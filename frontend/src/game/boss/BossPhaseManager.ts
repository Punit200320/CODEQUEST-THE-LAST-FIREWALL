/**
 * BossPhaseManager — maps NEXUS health fraction to a combat phase and the
 * modifiers that phase applies (shield, attack speed, drones, exposed core).
 */
export type BossPhaseInfo = {
  index: number;
  shieldUp: boolean;
  attackSpeed: number;
  spawnDrones: boolean;
  coreExposed: boolean;
};

const THRESHOLDS: Omit<BossPhaseInfo, 'index'>[] = [
  { shieldUp: false, attackSpeed: 1.0, spawnDrones: false, coreExposed: false },
  { shieldUp: true, attackSpeed: 1.15, spawnDrones: false, coreExposed: false },
  { shieldUp: true, attackSpeed: 1.3, spawnDrones: true, coreExposed: false },
  { shieldUp: false, attackSpeed: 1.5, spawnDrones: true, coreExposed: true },
];

export class BossPhaseManager {
  compute(hpFraction: number): BossPhaseInfo {
    const frac = Math.max(0, Math.min(1, hpFraction));
    // Phase bands (per spec):
    //  100–75% -> index 0 (basic attacks)
    //   75–50% -> index 1 (shield activates)
    //   50–25% -> index 2 (faster, shockwaves, drones)
    //    <25%  -> index 3 (exposed core, aggressive)
    let i: number;
    if (frac > 0.75) i = 0;
    else if (frac > 0.5) i = 1;
    else if (frac > 0.25) i = 2;
    else i = 3;
    return { index: i, ...THRESHOLDS[i] };
  }
}
