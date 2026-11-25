import type { GameState } from "./types";

export function updateEffects(state: GameState, dt: number): void {
  for (const effect of state.effects) {
    effect.age += dt;
  }

  state.effects = state.effects.filter((effect) => effect.age < effect.lifetime);
}
