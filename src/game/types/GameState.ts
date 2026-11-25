import type { Effect } from "./Effect";
import type { Projectile } from "./Projectile";
import type { Side } from "./Side";
import type { SideState } from "./SideState";
import type { Tower } from "./Tower";
import type { Unit } from "./Unit";
import type { GameEvent } from "./GameEvent";
import type { GameLogEvent } from "./GameLogEvent";
import type { ScheduledGameEvent } from "./ScheduledGameEvent";

export type MatchPhase = "regulation" | "overtime" | "tiebreaker" | "finished";

export interface GameState {
  time: number;
  phase: MatchPhase;
  overtimeStartCrowns: Record<Side, number> | null;
  gameOver: boolean;
  winner: Side | "draw" | null;
  units: Unit[];
  towers: Tower[];
  projectiles: Projectile[];
  effects: Effect[];
  scheduledEvents: ScheduledGameEvent[];
  sides: Record<Side, SideState>;
  nextId: number;
  seed: number;
  events: GameLogEvent[];
  simulationEvents: GameEvent[];
}

export type DeepReadonly<T> = T extends readonly (infer Item)[]
  ? readonly DeepReadonly<Item>[]
  : T extends object
    ? { readonly [Key in keyof T]: DeepReadonly<T[Key]> }
    : T;

export type ReadonlyGameState = DeepReadonly<GameState>;
