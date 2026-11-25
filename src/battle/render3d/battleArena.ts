import * as THREE from "three";
import type { ReadonlyGameState } from "../../game/types";
import { FIELD_HEIGHT, FIELD_WIDTH } from "../../game/state";
import { BattleArenaTerrain } from "./battleArenaTerrain";
import type { BattleArenaMaterials } from "./battleArenaMaterials";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

type Model = THREE.Group;

export class BattleArena {
  private readonly towerModels = new Map<number, Model>();

  public constructor(
    private readonly scene: THREE.Scene,
    private readonly materials: BattleArenaMaterials
  ) {
    new BattleArenaTerrain(scene, materials);
  }

  private addBox(
    parent: THREE.Object3D,
    width: number,
    height: number,
    depth: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private addCylinder(
    parent: THREE.Object3D,
    top: number,
    bottom: number,
    height: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    segments = 12
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, segments), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private createTower(tower: ReadonlyGameState["towers"][number]): Model {
    const group = new THREE.Group();
    const team = tower.side === "blue" ? this.materials.blue : this.materials.red;
    const king = tower.kind === "king";
    const base = king ? 43 : 34;
    const width = king ? 67 : 54;
    const height = king ? 76 : 62;
    const roofHeight = king ? 43 : 35;

    // Layered stone foundations keep the towers visually anchored to the field.
    this.addCylinder(group, base + 4, base + 10, 13, this.materials.stoneDark, 0, 7, 0);
    this.addCylinder(group, base, base + 4, 8, this.materials.stone, 0, 17, 0);
    this.addBox(group, width + 6, 8, width + 6, this.materials.stoneDark, 0, 22, 0);
    this.addBox(group, width, height, width, this.materials.stone, 0, 15 + height / 2, 0);

    // Corner pilasters, inset arrow slits and a broad cap give each tower a
    // readable castle silhouette from the game's near-overhead camera.
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        this.addBox(
          group,
          9,
          height - 10,
          9,
          this.materials.stoneDark,
          x * (width / 2 - 4.5),
          15 + height / 2,
          z * (width / 2 - 4.5)
        );
      }
    }

    for (const z of [-1, 1]) {
      this.addBox(
        group,
        7,
        king ? 19 : 16,
        2,
        this.materials.dark,
        0,
        43,
        z * (width / 2 + 1)
      );
    }

    this.addBox(group, width + 12, 8, width + 12, this.materials.stoneDark, 0, height + 15, 0);
    this.addBox(group, width + 8, 4, width + 8, this.materials.stone, 0, height + 21, 0);
    for (let index = 0; index < 4; index += 1) {
      const angle = Math.PI / 4 + index * Math.PI / 2;
      this.addBox(
        group,
        14,
        18,
        14,
        this.materials.stone,
        Math.cos(angle) * (king ? 39 : 32),
        height + 34,
        Math.sin(angle) * (king ? 39 : 32)
      );
    }

    this.addCylinder(
      group,
      king ? 34 : 28,
      king ? 38 : 32,
      10,
      team,
      0,
      height + 29,
      0,
      10
    );
    this.addCylinder(
      group,
      king ? 36 : 30,
      king ? 36 : 30,
      5,
      this.materials.gold,
      0,
      height + 36.5,
      0,
      10
    );

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(king ? 39 : 32, roofHeight, 8),
      team
    );
    roof.position.y = height + 58 + roofHeight / 2;
    roof.rotation.y = Math.PI / 8;
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    const finial = this.addCylinder(
      group,
      2.1,
      2.1,
      13,
      this.materials.gold,
      0,
      height + 58 + roofHeight,
      0,
      7
    );
    finial.castShadow = false;

    const pole = this.addCylinder(
      group,
      1.8,
      1.8,
      45,
      this.materials.gold,
      width / 2 + 5,
      height + 50,
      0,
      6
    );
    pole.castShadow = false;
    const flag = this.addBox(
      group,
      2.5,
      17,
      25,
      team,
      width / 2 + 15,
      height + 61,
      0
    );
    flag.rotation.x = 0.12;

    this.scene.add(group);
    group.position.set(tower.x - HALF_WIDTH, 0, tower.y - HALF_HEIGHT);
    return group;
  }

  public syncTowers(state: ReadonlyGameState): void {
    const active = new Set<number>();
    for (const tower of state.towers) {
      active.add(tower.id);
      let model = this.towerModels.get(tower.id);
      if (!model) {
        model = this.createTower(tower);
        this.towerModels.set(tower.id, model);
      }
      model.visible = tower.hp > 0;
      model.position.set(tower.x - HALF_WIDTH, 0, tower.y - HALF_HEIGHT);
      const ratio = Math.max(0, Math.min(1, tower.hp / tower.maxHp));
      model.scale.y = 0.72 + ratio * 0.28;
      model.rotation.y = tower.activated ? Math.sin(state.time * 2) * 0.025 : 0;
    }
    this.removeMissing(this.towerModels, active);
  }

  private removeMissing<T extends THREE.Object3D>(models: Map<number, T>, active: Set<number>): void {
    for (const [id, model] of models) {
      if (active.has(id)) continue;
      this.scene.remove(model);
      model.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        const childMaterials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of childMaterials) {
          if (!Object.values(this.materials).includes(material as never)) material.dispose();
        }
      });
      models.delete(id);
    }
  }
}
