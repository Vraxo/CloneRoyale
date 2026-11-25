import type { GameEvent } from "./GameEvent";

export interface ScheduledGameEvent {
  time: number;
  event: GameEvent;
}
