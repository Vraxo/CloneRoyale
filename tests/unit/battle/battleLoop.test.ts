import assert from "node:assert/strict";
import test from "node:test";
import type { BattleController } from "../../../src/app/battleController.js";
import { startBattleLoop } from "../../../src/battle/battleLoop.js";

test("battle loop only schedules frames while active and resets elapsed time on resume", () => {
  type FrameCallback = (timestamp: number) => void;
  const previousRequest = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame");
  const previousCancel = Object.getOwnPropertyDescriptor(globalThis, "cancelAnimationFrame");
  const pending = new Map<number, FrameCallback>();
  const cancelled: number[] = [];
  let nextId = 1;

  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true,
    writable: true,
    value: (callback: FrameRequestCallback): number => {
      const id = nextId++;
      pending.set(id, callback);
      return id;
    }
  });
  Object.defineProperty(globalThis, "cancelAnimationFrame", {
    configurable: true,
    writable: true,
    value: (id: number): void => {
      cancelled.push(id);
      pending.delete(id);
    }
  });

  try {
    const elapsed: number[] = [];
    const controller = {
      update: (seconds: number): void => { elapsed.push(seconds); }
    } as unknown as BattleController;
    const setActive = startBattleLoop(controller);

    assert.equal(pending.size, 0);

    setActive(true);
    assert.equal(pending.size, 1);

    function runFrame(timestamp: number): void {
      const entry = pending.entries().next().value as [number, FrameCallback] | undefined;
      assert.ok(entry, "an active loop should have a scheduled frame");
      pending.delete(entry[0]);
      entry[1](timestamp);
    }

    runFrame(1000);
    runFrame(1016);
    assert.deepEqual(elapsed, [0, 0.016]);
    assert.equal(pending.size, 1);

    const scheduledFrame = pending.keys().next().value;
    assert.notEqual(scheduledFrame, undefined);
    setActive(false);
    assert.equal(pending.size, 0);
    assert.equal(cancelled.at(-1), scheduledFrame);

    setActive(true);
    runFrame(12000);
    assert.equal(elapsed.at(-1), 0);
    setActive(false);
    assert.equal(pending.size, 0);
  } finally {
    if (previousRequest) Object.defineProperty(globalThis, "requestAnimationFrame", previousRequest);
    else Reflect.deleteProperty(globalThis, "requestAnimationFrame");

    if (previousCancel) Object.defineProperty(globalThis, "cancelAnimationFrame", previousCancel);
    else Reflect.deleteProperty(globalThis, "cancelAnimationFrame");
  }
});
