import type { AudioEvent, TroopUnit, UnitType } from "./types";

type UnitSound = "attack" | "hit" | "deploy" | "death";
interface UnitAudioProfile {
  attack?: AudioEvent;
  hit?: AudioEvent;
  deploy?: AudioEvent;
  death?: AudioEvent;
  movement?: { event: AudioEvent; interval: number };
}

const UNIT_AUDIO: Partial<Record<UnitType, UnitAudioProfile>> = {
  knight: { attack: "knight-attack", hit: "knight-hit", deploy: "knight-deploy", death: "knight-death", movement: { event: "knight-step", interval: 0.56 } },
  valkyrie: { attack: "valkyrie-attack", hit: "valkyrie-hit", deploy: "valkyrie-deploy", death: "valkyrie-death", movement: { event: "valkyrie-step", interval: 0.58 } },
  "mini-pekka": { attack: "mini-pekka-attack", hit: "mini-pekka-hit", deploy: "mini-pekka-deploy", death: "mini-pekka-death", movement: { event: "mini-pekka-step", interval: 0.42 } },
  giant: { attack: "giant-attack", hit: "giant-hit", deploy: "giant-deploy", death: "giant-death", movement: { event: "giant-step", interval: 0.62 } },
  skeleton: { attack: "skeleton-attack", hit: "skeleton-hit", deploy: "skeleton-deploy", death: "skeleton-death", movement: { event: "skeleton-step", interval: 0.5 } },
  archer: { attack: "archer-attack", deploy: "archer-deploy", death: "archer-death", movement: { event: "archer-step", interval: 0.48 } },
  "baby-dragon": { attack: "baby-dragon-attack", deploy: "baby-dragon-deploy", death: "baby-dragon-death", movement: { event: "baby-dragon-wing", interval: 0.58 } },
  cannon: { attack: "cannon-attack", deploy: "cannon-deploy", death: "cannon-death" }
};

export function getUnitAudioEvent(type: UnitType, sound: UnitSound): AudioEvent | undefined {
  return UNIT_AUDIO[type]?.[sound];
}

type MovementAudioUnit = Pick<TroopUnit, "type" | "movement">;

export function updateMovementAudio(unit: MovementAudioUnit, audioEvents: AudioEvent[], dt: number): void {
  const movementSound = UNIT_AUDIO[unit.type]?.movement;
  if (!movementSound) return;
  if (unit.movement.isMoving) {
    unit.movement.footstepCooldown = (unit.movement.footstepCooldown ?? 0) - dt;
    if (unit.movement.footstepCooldown <= 0) {
      audioEvents.push(movementSound.event);
      unit.movement.footstepCooldown = movementSound.interval;
    }
  } else {
    unit.movement.footstepCooldown = Math.min(unit.movement.footstepCooldown ?? 0.12, 0.12);
  }
}
