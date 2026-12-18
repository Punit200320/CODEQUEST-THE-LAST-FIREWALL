/**
 * EndingResolver — deterministically maps the final mission outcome to one of
 * the game's six endings. Pure and side-effect free (no Babylon / DOM deps) so
 * it can be unit-tested in isolation.
 *
 * The six endings:
 *   true_hero       — restore NEXUS, rescue Aarav, keep ECHO, all fragments
 *   cost_of_victory — humanity survives, but ECHO and/or Aarav is lost
 *   rise_of_kaal    — the global activation countdown expires (Kaal wins)
 *   fallen_hero     — Aryan suffers a permanent defeat in the final mission
 *   new_villain     — Aryan takes control of NEXUS
 *   false_victory   — NEXUS defeated without collecting all memory fragments
 *                     (resolved earlier at Chapter 5; included for totality)
 */

export type StoryEnding =
  | 'true_hero'
  | 'cost_of_victory'
  | 'rise_of_kaal'
  | 'fallen_hero'
  | 'new_villain'
  | 'false_victory';

export interface EndingInput {
  /** The player's explicit choice at the decision terminal. */
  choice: 'restore' | 'destroy' | 'control' | null;
  /** Hidden memory fragments collected (0..5). */
  fragments: number;
  /** Seconds remaining on the global activation countdown. */
  secondsLeft: number;
  /** Whether Dr. Kaal was actually defeated. */
  kaalDefeated: boolean;
  /** Whether the companion (ECHO) survived. */
  companionAlive: boolean;
  /** Whether Aarav was rescued. */
  aaravRescued: boolean;
  /** Whether the chosen decision mission was completed. */
  missionSuccess: boolean;
}

/**
 * Precedence (highest priority first):
 *  1. Kaal not defeated                      -> rise_of_kaal
 *  2. Decision mission failed permanently     -> fallen_hero
 *  3. Control mission succeeded               -> new_villain
 *  4. Restore mission succeeded:
 *        companions + Aarav + all fragments   -> true_hero
 *        otherwise                            -> cost_of_victory
 *  5. Destroy mission succeeded:
 *        companion alive                      -> cost_of_victory
 *        companion lost                       -> fallen_hero
 *  6. Fallback (no decision resolved)         -> false_victory
 */
export function resolveEnding(i: EndingInput): StoryEnding {
  if (!i.kaalDefeated) return 'rise_of_kaal';
  if (!i.missionSuccess) return 'fallen_hero';
  if (i.choice === 'control') return 'new_villain';
  if (i.choice === 'restore') {
    return i.companionAlive && i.aaravRescued && i.fragments >= 5
      ? 'true_hero'
      : 'cost_of_victory';
  }
  if (i.choice === 'destroy') {
    return i.companionAlive ? 'cost_of_victory' : 'fallen_hero';
  }
  return 'false_victory';
}
