import { resolveEnding, EndingInput } from './src/game/story/EndingResolver.ts';

function base(): EndingInput {
  return {
    choice: 'restore',
    fragments: 5,
    secondsLeft: 420,
    kaalDefeated: true,
    companionAlive: true,
    aaravRescued: true,
    missionSuccess: true,
  };
}

const cases: [Partial<EndingInput>, string][] = [
  // 1. Kaal not defeated -> rise_of_kaal
  [{ kaalDefeated: false }, 'rise_of_kaal'],
  // 2. Mission failed permanently -> fallen_hero (any choice)
  [{ missionSuccess: false, choice: 'restore' }, 'fallen_hero'],
  [{ missionSuccess: false, choice: 'destroy' }, 'fallen_hero'],
  [{ missionSuccess: false, choice: 'control' }, 'fallen_hero'],
  // 3. Control success -> new_villain
  [{ choice: 'control' }, 'new_villain'],
  // 4. Restore success: all-good -> true_hero
  [{ choice: 'restore' }, 'true_hero'],
  //    Restore success: missing fragments -> cost
  [{ choice: 'restore', fragments: 4 }, 'cost_of_victory'],
  //    Restore success: companion lost -> cost
  [{ choice: 'restore', companionAlive: false }, 'cost_of_victory'],
  //    Restore success: Aarav not rescued -> cost
  [{ choice: 'restore', aaravRescued: false }, 'cost_of_victory'],
  // 5. Destroy success: companion alive -> cost
  [{ choice: 'destroy' }, 'cost_of_victory'],
  //    Destroy success: companion lost -> fallen_hero
  [{ choice: 'destroy', companionAlive: false }, 'fallen_hero'],
  // 6. Fallback -> false_victory
  [{ choice: null }, 'false_victory'],
];

for (const [patch, expected] of cases) {
  const got = resolveEnding({ ...base(), ...patch });
  if (got !== expected) {
    throw new Error(`got '${got}', expected '${expected}' (patch=${JSON.stringify(patch)})`);
  }
}
console.log(`EndingResolver OK: ${cases.length} cases passed`);
