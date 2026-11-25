import type { GameState, GameEvent } from "./types";

export function scheduleGameEvent(state: GameState, delay: number, event: GameEvent): void {
  state.scheduledEvents.push({
    time: state.time + Math.max(0, delay),
    event
  });
}

export function updateScheduledGameEvents(state: GameState): void {
  const due = state.scheduledEvents.filter((scheduled) => scheduled.time <= state.time);
  state.scheduledEvents = state.scheduledEvents.filter((scheduled) => scheduled.time > state.time);

  due.sort((first, second) => first.time - second.time);
  state.simulationEvents.push(...due.map((scheduled) => scheduled.event));
}
