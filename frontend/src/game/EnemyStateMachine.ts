export interface EnemyState {
  enter?: () => void;
  update: (dt: number) => void;
  exit?: () => void;
}

export enum EnemyStateName {
  Idle = 'idle',
  Patrol = 'patrol',
  Detect = 'detect',
  Chase = 'chase',
  Attack = 'attack',
  Search = 'search',
  Retreat = 'retreat',
  Stunned = 'stunned',
  Dead = 'dead',
}

/**
 * EnemyStateMachine — a minimal, type-safe finite-state machine. Each state
 * registers enter/update/exit hooks; transitions only happen if the target
 * state exists and differs from the current one.
 */
export class EnemyStateMachine {
  private readonly states = new Map<string, EnemyState>();
  private currentName: string = EnemyStateName.Idle;
  private current: EnemyState | null = null;

  register(name: string, state: EnemyState): void {
    this.states.set(name, state);
  }

  set(name: string): void {
    if (name === this.currentName || !this.states.has(name)) return;
    this.current?.exit?.();
    this.currentName = name;
    this.current = this.states.get(name) as EnemyState;
    this.current.enter?.();
  }

  update(dt: number): void {
    this.current?.update(dt);
  }

  get name(): string {
    return this.currentName;
  }
}
