import { Color3 } from '@babylonjs/core';

export type WeaponKind = 'projectile' | 'melee' | 'emp';

export interface WeaponDef {
  id: string;
  name: string;
  kind: WeaponKind;
  damage: number;
  ammo: number;
  capacity: number;
  cooldown: number;
  speed: number;
  color: Color3;
  spread: number;
}

/**
 * WeaponManager — owns the four fictional weapons, tracks ammo/reload and
 * fire cooldown, and arbitrates whether a shot may be fired.
 */
export class WeaponManager {
  readonly weapons: WeaponDef[];
  index = 0;

  private cd = 0;
  private reloadT = 0;
  private reloading = false;

  constructor() {
    this.weapons = [
      { id: 'pulse', name: 'PULSE RIFLE', kind: 'projectile', damage: 10, ammo: 70, capacity: 70, cooldown: 0.11, speed: 62, color: new Color3(0, 0.898, 1), spread: 0.02 },
      { id: 'plasma', name: 'PLASMA BLASTER', kind: 'projectile', damage: 38, ammo: 12, capacity: 12, cooldown: 0.55, speed: 34, color: new Color3(1, 0, 0.498), spread: 0.06 },
      { id: 'emp', name: 'EMP CANNON', kind: 'emp', damage: 0, ammo: 6, capacity: 6, cooldown: 0.8, speed: 26, color: new Color3(0.659, 0.333, 0.969), spread: 0.03 },
      { id: 'blade', name: 'CYBER BLADE', kind: 'melee', damage: 60, ammo: 9999, capacity: 9999, cooldown: 0.4, speed: 0, color: new Color3(0, 1, 0.533), spread: 0 },
    ];
  }

  get current(): WeaponDef {
    return this.weapons[this.index];
  }

  get isReloading(): boolean {
    return this.reloading;
  }

  get ammoLabel(): string {
    const w = this.current;
    return w.kind === 'melee' ? '∞' : `${w.ammo}/${w.capacity}`;
  }

  update(dt: number): void {
    this.cd = Math.max(0, this.cd - dt);
    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        const w = this.current;
        w.ammo = w.capacity;
        this.reloading = false;
      }
    }
  }

  canFire(): boolean {
    const w = this.current;
    if (this.cd > 0 || this.reloading) return false;
    return w.kind === 'melee' || w.ammo > 0;
  }

  /** Consume a shot if possible; returns the weapon fired or null. */
  fire(): WeaponDef | null {
    if (!this.canFire()) return null;
    const w = this.current;
    this.cd = w.cooldown;
    if (w.kind !== 'melee') w.ammo -= 1;
    return w;
  }

  reload(): void {
    const w = this.current;
    if (w.kind === 'melee' || this.reloading || w.ammo >= w.capacity) return;
    this.reloading = true;
    this.reloadT = 1.15;
  }

  switch(index: number): void {
    if (index >= 0 && index < this.weapons.length) {
      this.index = index;
      this.reloading = false;
    }
  }

  /** Strip all ranged weapons (capture) — leaves only the melee blade. */
  strip(): void {
    for (const w of this.weapons) {
      if (w.kind !== 'melee') w.ammo = 0;
    }
    this.index = this.weapons.length - 1;
    this.reloading = false;
  }

  /** Refill the current weapon's ammo (arena pickup). */
  refillCurrent(): void {
    const w = this.weapons[this.index];
    if (w.kind !== 'melee') w.ammo = w.capacity;
  }
}
