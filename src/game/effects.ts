import type { Effect, GameState } from "./types";

export function spawnEffect(
  state: Pick<GameState, "nextId" | "effects">,
  effect: Omit<Effect, "id" | "age">
): void {
  state.effects.push({ id: state.nextId++, age: 0, ...effect });
}

export function updateEffects(state: GameState, dt: number): void {
  for (const effect of state.effects) {
    effect.age += dt;
  }

  state.effects = state.effects.filter((effect) => effect.age < effect.lifetime);
}
