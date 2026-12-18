/**
 * PlayerStats — health / energy / stamina resource model for Aryan.
 * Exposes events so the player controller can react to damage/death.
 */
export class PlayerStats {
  maxHealth = 100;
  health = 100;

  maxEnergy = 100;
  energy = 100;

  maxStamina = 100;
  stamina = 100;

  healthRegen = 2; // per second (out of combat)
  energyRegen = 6; // per second
  staminaRegen = 18; // per second (standing still)
  sprintDrain = 24; // per second while sprinting

  onDeath: (() => void) | null = null;
  onDamage: (() => void) | null = null;

  private regenTimer = 0;

  takeDamage(amount: number): void {
    if (amount <= 0 || this.health <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.regenTimer = 0;
    this.onDamage?.();
    if (this.health === 0) {
      this.onDeath?.();
    }
  }

  heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  useEnergy(amount: number): boolean {
    if (this.energy < amount) return false;
    this.energy -= amount;
    return true;
  }

  gainEnergy(amount: number): void {
    this.energy = Math.min(this.maxEnergy, this.energy + amount);
  }

  drainStamina(amount: number): void {
    this.stamina = Math.max(0, this.stamina - amount);
  }

  get canSprint(): boolean {
    return this.stamina > 1;
  }

  update(dt: number, sprinting: boolean, moving: boolean, dodging: boolean): void {
    // Stamina
    if (sprinting && moving && !dodging) {
      this.drainStamina(this.sprintDrain * dt);
    } else if (!moving) {
      this.stamina = Math.min(this.maxStamina, this.stamina + this.staminaRegen * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + this.staminaRegen * 0.4 * dt);
    }

    // Energy always regens slowly
    this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegen * dt);

    // Health regen only after 3s without damage
    this.regenTimer += dt;
    if (this.regenTimer > 3 && this.health > 0 && this.health < this.maxHealth) {
      this.heal(this.healthRegen * dt);
    }
  }
}
