import type { CardDefinitionBase } from "./CardDefinitionBase";

export interface SpellCardDefinition extends CardDefinitionBase {
  category: "spell";
  effect: {
    damage: number;
    radius: number;
    towerDamageMultiplier: number;
    projectile?: {
      duration: number;
    };
    stunDuration?: number;
  };
}
