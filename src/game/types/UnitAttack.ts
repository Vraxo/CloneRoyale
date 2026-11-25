export type UnitAttack =
  | {
      type: "melee";
    }
  | {
      type: "projectile";
      speed: number;
    };
