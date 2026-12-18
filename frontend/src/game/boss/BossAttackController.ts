import { BossPhaseInfo } from './BossPhaseManager';

export type BossAttackKind = 'laser' | 'shockwave' | 'volley' | 'drones' | 'area';

export interface BossAttackSpec {
  kind: BossAttackKind;
  telegraph: number;
  active: number;
  cooldown: number;
}

const ATTACKS: Record<BossAttackKind, BossAttackSpec> = {
  laser: { kind: 'laser', telegraph: 1.3, active: 1.6, cooldown: 4.5 },
  shockwave: { kind: 'shockwave', telegraph: 0.9, active: 1.1, cooldown: 6 },
  volley: { kind: 'volley', telegraph: 0.8, active: 0.4, cooldown: 2.5 },
  drones: { kind: 'drones', telegraph: 1.1, active: 0.5, cooldown: 9 },
  area: { kind: 'area', telegraph: 1.4, active: 0.6, cooldown: 5 },
};

const ORDER: BossAttackKind[] = ['volley', 'laser', 'shockwave', 'area', 'drones'];

/**
 * BossAttackController — selects the next telegraphed attack based on the
 * current phase, keeping fair cooldowns (attacks are avoidable, never
 * instantaneous or guaranteed to hit).
 */
export class BossAttackController {
  private remaining: Record<BossAttackKind, number> = {
    laser: 0, shockwave: 0, volley: 0, drones: 0, area: 0,
  };
  private pick = 0;

  update(dt: number): void {
    for (const k of Object.keys(this.remaining) as BossAttackKind[]) {
      if (this.remaining[k] > 0) this.remaining[k] -= dt;
    }
  }

  next(phase: BossPhaseInfo): BossAttackSpec {
    // Phase guard applies to BOTH pools: drones only in drone phases; area and
    // shockwave only from phase index >= 1.
    const allowed = ORDER.filter((k) => {
      if (k === 'drones') return phase.spawnDrones;
      if (k === 'area') return phase.index >= 1;
      if (k === 'shockwave') return phase.index >= 1;
      return true;
    });

    // Prefer off-cooldown allowed attacks; fall back to allowed (even if on
    // cooldown) so the pool is never empty — but never violates the phase guard.
    const ready = allowed.filter((k) => this.remaining[k] <= 0);
    const pool = ready.length ? ready : allowed;

    const kind = pool[this.pick % pool.length];
    this.pick += 1;
    const spec = ATTACKS[kind];
    this.remaining[kind] = spec.cooldown * (1 / phase.attackSpeed);
    return spec;
  }

  specFor(kind: BossAttackKind): BossAttackSpec {
    return ATTACKS[kind];
  }
}
