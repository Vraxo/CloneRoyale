import * as THREE from "three";
import type { BattleArenaMaterials } from "./battleArenaMaterials";
import { BattleArenaEnvironment } from "./battleArenaEnvironment";
import { BattleArenaGround } from "./battleArenaGround";

export type { BattleArenaMaterials } from "./battleArenaMaterials";

export class BattleArenaTerrain {
  public constructor(scene: THREE.Scene, materials: BattleArenaMaterials) {
    const root = new THREE.Group();
    root.name = "battle-arena-environment";
    scene.add(root);

    new BattleArenaGround(root, materials);
    new BattleArenaEnvironment(root, materials);
  }
}
