import type { BattleController } from "../app/battleController";

export function startBattleLoop(controller: BattleController): void {
  let previousTime = 0;
  const update = (timestamp: number): void => {
    const elapsed = previousTime === 0 ? 0 : Math.min((timestamp - previousTime) / 1000, 0.1);
    previousTime = timestamp;
    controller.update(elapsed);
    requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}
