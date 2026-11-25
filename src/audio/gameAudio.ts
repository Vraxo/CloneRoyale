import type { AudioEvent } from "./AudioEvent";
import type { SoundEffects } from "./soundEffects";
import type { GameEvent } from "../game/types";
import type { UnitType } from "../game/types";

interface UnitSoundProfile {
  deploy?: AudioEvent;
  attack?: AudioEvent;
  impact?: AudioEvent;
  death?: AudioEvent;
  step?: AudioEvent;
}

const UNIT_SOUNDS: Partial<Record<UnitType, UnitSoundProfile>> = {
  knight: { deploy: "knight-deploy", attack: "knight-attack", impact: "knight-hit", death: "knight-death", step: "knight-step" },
  valkyrie: { deploy: "valkyrie-deploy", attack: "valkyrie-attack", impact: "valkyrie-hit", death: "valkyrie-death", step: "valkyrie-step" },
  "mini-pekka": { deploy: "mini-pekka-deploy", attack: "mini-pekka-attack", impact: "mini-pekka-hit", death: "mini-pekka-death", step: "mini-pekka-step" },
  giant: { deploy: "giant-deploy", attack: "giant-attack", impact: "giant-hit", death: "giant-death", step: "giant-step" },
  skeleton: { deploy: "skeleton-deploy", attack: "skeleton-attack", impact: "skeleton-hit", death: "skeleton-death", step: "skeleton-step" },
  archer: { deploy: "archer-deploy", attack: "archer-attack", death: "archer-death", step: "archer-step" },
  "baby-dragon": { deploy: "baby-dragon-deploy", attack: "baby-dragon-attack", death: "baby-dragon-death", step: "baby-dragon-wing" },
  cannon: { deploy: "cannon-deploy", attack: "cannon-attack", death: "cannon-death" }
};

export function audioEventsForGameEvent(event: GameEvent): AudioEvent[] {
  switch (event.type) {
    case "unit-deployed": return cue(UNIT_SOUNDS[event.unitType]?.deploy);
    case "unit-attacked": return cue(UNIT_SOUNDS[event.unitType]?.attack);
    case "unit-attack-impact": return cue(UNIT_SOUNDS[event.unitType]?.impact);
    case "unit-died": return cue(UNIT_SOUNDS[event.unitType]?.death);
    case "unit-stepped": return cue(UNIT_SOUNDS[event.unitType]?.step);
    case "spell-cast":
      if (event.cardId === "fireball") return ["fireball-launch"];
      if (event.cardId === "zap") return ["zap-cast"];
      return [];
    case "spell-resolved": return event.spell === "zap" ? ["zap-impact"] : [];
    case "projectile-exploded":
      return event.projectileStyle === "fireball" ? ["fireball-explosion"] : ["arrows-impact"];
    case "projectile-hit": return [event.targetKind === "unit" ? "projectile-impact" : "tower-hit"];
    case "tower-attacked": return [event.towerKind === "king" ? "king-tower-attack" : "princess-tower-attack"];
    case "tower-activated": return ["king-activation"];
    case "tower-destroyed":
      return event.towerKind === "king" ? ["king-tower-destroyed"] : ["tower-destroyed", "crown-earned"];
    case "match-phase-changed": return event.phase === "overtime" ? ["overtime-start"] : [];
    case "match-ended":
      return event.winner === "draw" ? ["match-draw"] : [event.winner === "blue" ? "match-victory" : "match-defeat"];
    case "countdown-started": return [`countdown-${event.seconds}` as AudioEvent];
    case "elixir-boost-started": return [event.multiplier === 2 ? "double-elixir" : "triple-elixir"];
  }
}

function cue(event: AudioEvent | undefined): AudioEvent[] {
  return event ? [event] : [];
}

export function playGameEvents(events: readonly GameEvent[], soundEffects: Pick<SoundEffects, "play">): void {
  for (const event of events) {
    for (const cueEvent of audioEventsForGameEvent(event)) soundEffects.play(cueEvent);
  }
}
