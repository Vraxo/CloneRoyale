import type { MovableUnitDefinition } from "../../game/types";

export const VALKYRIE: MovableUnitDefinition = {
  identity: { type: "valkyrie" },
  health: { hp: 1400 },
  collision: { radius: 16, mass: 46 },
  movement: { speed: 30, isAir: false },
  combat: {
    damage: 120,
    range: 27,
    attackInterval: 1.35,
    attack: { type: "melee" },
    splashRadius: 42
  },
  targeting: { canTargetAir: false, targetsBuildingsOnly: false },
  audio: {
    attack: "valkyrie-attack",
    hit: "valkyrie-hit",
    deploy: "valkyrie-deploy",
    death: "valkyrie-death",
    movement: { event: "valkyrie-step", interval: 0.58 }
  }
};
