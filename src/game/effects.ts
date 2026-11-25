import type { GameState } from "./types";
import { addEvent } from "./state";

const ARROWS_VOLLEY_TIMES = [0, 0.18, 0.36] as const;

export function updateEffects(state: GameState, dt: number): void {
  for (const effect of state.effects) {
    const previousAge = effect.age;
    effect.age += dt;

    if (effect.style !== "arrows") continue;

    for (const volleyTime of ARROWS_VOLLEY_TIMES) {
      if (previousAge <= volleyTime && effect.age > volleyTime) {
        state.simulationEvents.push({ type: "projectile-volley-landed", spell: "arrows", volleyIndex: ARROWS_VOLLEY_TIMES.indexOf(volleyTime) as 0 | 1 | 2 });
      }
    }
  }

  state.effects = state.effects.filter((effect) => effect.age < effect.lifetime);
}
