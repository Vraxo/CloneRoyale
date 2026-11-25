export interface BattleLoopController {
  update(elapsedSeconds: number): void;
}

export type BattleLoopControl = (active: boolean) => void;

export function startBattleLoop(controller: BattleLoopController): BattleLoopControl {
  let active = false;
  let frame = 0;
  let previousTime = 0;

  const update = (timestamp: number): void => {
    frame = 0;
    if (!active) return;

    const elapsed = previousTime === 0 ? 0 : Math.min((timestamp - previousTime) / 1000, 0.1);
    previousTime = timestamp;
    controller.update(elapsed);

    if (active) frame = requestAnimationFrame(update);
  };

  return (nextActive: boolean): void => {
    if (active === nextActive) return;
    active = nextActive;
    previousTime = 0;

    if (!active) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }

    frame = requestAnimationFrame(update);
  };
}
