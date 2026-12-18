import { AbstractMesh, Vector3 } from '@babylonjs/core';

export interface PlayerRig {
  body: AbstractMesh;
  head: AbstractMesh;
  armL: AbstractMesh;
  armR: AbstractMesh;
  legL: AbstractMesh;
  legR: AbstractMesh;
  weapon: AbstractMesh;
}

export interface AnimState {
  speed: number;
  moving: boolean;
  airborne: boolean;
  crouching: boolean;
  dodging: boolean;
  dead: boolean;
  time: number;
}

interface Stored {
  rot: Vector3;
  pos: Vector3;
  y: number;
}

/**
 * AnimationController — drives the procedural placeholder character rig.
 * No GLB assets required; motion is synthesized from state (walk cycle,
 * bob, sprint lean, crouch, dodge spin, death fall).
 */
export class AnimationController {
  private readonly rig: PlayerRig;
  private readonly base = {} as Record<keyof PlayerRig, Stored>;
  private phase = 0;
  private deathT = 0;

  constructor(rig: PlayerRig) {
    this.rig = rig;
    for (const key of Object.keys(rig) as (keyof PlayerRig)[]) {
      const node = rig[key];
      this.base[key] = {
        rot: node.rotation.clone(),
        pos: node.position.clone(),
        y: node.scaling.y,
      };
    }
  }

  update(_dt: number, state: AnimState): void {
    const r = this.rig;

    if (state.dead) {
      this.deathT = Math.min(1, this.deathT + _dt * 2);
      r.body.rotation.x = this.base.body.rot.x + this.deathT * Math.PI * 0.5;
      r.head.rotation.x = this.base.head.rot.x - this.deathT * Math.PI * 0.4;
      return;
    }
    this.deathT = Math.max(0, this.deathT - _dt * 3);

    // Walk / run cycle
    const speedPct = Math.min(1, state.speed / 8);
    this.phase += _dt * (4 + speedPct * 8);

    const swing = Math.sin(this.phase) * 0.7 * speedPct;
    const swing2 = Math.sin(this.phase + Math.PI) * 0.7 * speedPct;
    const crouchScale = state.crouching ? 0.72 : 1;

    r.legL.rotation.x = this.base.legL.rot.x + swing;
    r.legR.rotation.x = this.base.legR.rot.x + swing2;
    r.armL.rotation.x = this.base.armL.rot.x + swing2 * 0.8;
    r.armR.rotation.x = this.base.armR.rot.x + swing * 0.8;
    r.weapon.rotation.x = this.base.weapon.rot.x - swing * 0.4;

    // Bob + crouch
    const bob = state.moving ? Math.abs(Math.sin(this.phase * 0.5)) * 0.06 : 0;
    r.body.position.y = this.base.body.pos.y + bob * crouchScale;
    r.body.scaling.set(1, crouchScale, 1);
    r.head.position.y = this.base.head.pos.y + bob * crouchScale;

    // Sprint lean
    const lean = Math.min(1, Math.max(0, (state.speed - 6) / 4)) * 0.25;
    r.body.rotation.x = this.base.body.rot.x + lean;

    // Dodge spin (brief roll)
    if (state.dodging) {
      r.body.rotation.z = this.base.body.rot.z + Math.sin(state.time * 18) * 1.2;
    } else {
      r.body.rotation.z = this.base.body.rot.z;
    }
  }
}
