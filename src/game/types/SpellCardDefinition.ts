import type { CardDefinitionBase } from "./CardDefinitionBase";

export interface SpellCardDefinition extends CardDefinitionBase {
  category: "spell";
  effect: {
    damage: number;
    radius: number;
    towerDamageMultiplier: number;
    projectile?: {
      style: "fireball" | "arrows";
      duration: number;
    };
    stunDuration?: number;
  };
  preview?: {
    style: "arrows";
  };
}
