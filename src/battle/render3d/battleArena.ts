import * as THREE from "three";
import type { ReadonlyGameState } from "../../game/types";
import { FIELD_HEIGHT, FIELD_WIDTH, RIVER_BOTTOM, RIVER_TOP } from "../../game/state";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

interface BattleArenaMaterials {
  grass: THREE.MeshStandardMaterial;
  grassLight: THREE.MeshStandardMaterial;
  earth: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  blue: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
}

type Model = THREE.Group;

export class BattleArena {
  private readonly towerModels = new Map<number, Model>();

  public constructor(
    private readonly scene: THREE.Scene,
    private readonly materials: BattleArenaMaterials
  ) {
    this.createArena();
  }

  private addBox(parent: THREE.Object3D, width: number, height: number, depth: number,
    material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private addCylinder(parent: THREE.Object3D, top: number, bottom: number, height: number,
    material: THREE.Material, x: number, y: number, z: number, segments = 12): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, segments), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private createArena(): void {
    const m = this.materials;
    // A continuous landscape beneath the arena prevents exposed edges on wide,
    // tall, and dynamically resized battle viewports.
    const surroundings = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 6000),
      new THREE.MeshStandardMaterial({ color: "#526b42", roughness: 1 })
    );
    surroundings.rotation.x = -Math.PI / 2;
    surroundings.position.y = -46;
    surroundings.receiveShadow = true;
    this.scene.add(surroundings);

    this.addBox(this.scene, FIELD_WIDTH + 70, 34, FIELD_HEIGHT + 70, m.earth, 0, -28, 0);
    this.addBox(this.scene, FIELD_WIDTH + 38, 12, FIELD_HEIGHT + 38, m.stoneDark, 0, -5, 0);
    this.addBox(this.scene, FIELD_WIDTH, 8, FIELD_HEIGHT, m.grass, 0, 4, 0);
    for (let row = 0; row < 28; row += 1) {
      for (let column = 0; column < 16; column += 1) {
        const seed = (row * 31 + column * 17) % 13;
        if (seed < 5) continue;
        const tuft = new THREE.Mesh(
          new THREE.SphereGeometry(2.5 + seed % 4, 5, 4),
          seed % 3 === 0 ? m.grass : m.grassLight
        );
        tuft.position.set(-250 + column * 33 + (row % 2) * 13, 8, -460 + row * 34);
        tuft.scale.set(1.3, 0.34, 0.8);
        tuft.castShadow = false;
        this.scene.add(tuft);
      }
    }
    for (const laneX of [-165, 165]) {
      for (const centerZ of [-285, 285]) {
        this.addBox(this.scene, 82, 2, 390, m.earth, laneX, 9, centerZ);
      }
      const bridge = new THREE.Group();
      bridge.position.set(laneX, 0, 0);
      this.scene.add(bridge);
      this.addBox(bridge, 100, 12, 142, m.wood, 0, 13, 0);
      this.addBox(bridge, 92, 4, 132, m.gold, 0, 21, 0);
      for (let plank = 0; plank < 10; plank += 1) {
        this.addBox(bridge, 88, 2, 11, m.wood, 0, 24, -59 + plank * 13);
      }
      for (const side of [-1, 1]) {
        this.addBox(bridge, 8, 13, 142, m.wood, side * 48, 28, 0);
      }
    }
    this.addBox(this.scene, FIELD_WIDTH, 15, RIVER_BOTTOM - RIVER_TOP + 18,
      m.earth, 0, 1, 0);
    this.addBox(this.scene, FIELD_WIDTH - 8, 5, RIVER_BOTTOM - RIVER_TOP,
      m.water, 0, 10, 0);
    for (let i = 0; i < 17; i += 1) {
      const ripple = this.addBox(this.scene, 17 + (i % 3) * 8, 0.8, 2.2,
        m.stone, -260 + i * 32, 13, (i % 4 - 1.5) * 19);
      ripple.rotation.y = -0.13;
      ripple.castShadow = false;
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i += 1) {
        const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(13 + (i % 3) * 3, 1),
          i % 2 ? m.grass : m.grassLight);
        shrub.position.set(side * (250 + (i % 2) * 10), 14, -390 + i * 125);
        shrub.scale.y = 0.72;
        this.scene.add(shrub);
      }
    }
    this.createSurroundings();
    for (const x of [-275, 275]) {
      this.addBox(this.scene, 18, 34, 18, m.stoneDark, x, 17, 0);
      this.addBox(this.scene, 25, 8, 25, m.stone, x, 38, 0);
    }
  }

  private createSurroundings(): void {
    const m = this.materials;
    const tree = (x: number, z: number, scale: number): void => {
      this.addCylinder(this.scene, 5 * scale, 7 * scale, 34 * scale,
        m.wood, x, 17 * scale - 2, z, 7);
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(25 * scale, 66 * scale, 7),
        m.grass
      );
      crown.position.set(x, 62 * scale - 2, z);
      crown.castShadow = true;
      crown.receiveShadow = true;
      this.scene.add(crown);
      const lowerCrown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(19 * scale, 1),
        m.grassLight
      );
      lowerCrown.position.set(x + 8 * scale, 43 * scale - 2, z + 3 * scale);
      lowerCrown.scale.set(1, 0.82, 1);
      lowerCrown.castShadow = true;
      this.scene.add(lowerCrown);
    };

    // Frame every side of the field so the arena remains grounded in both
    // portrait and landscape layouts, even when the camera reveals more world.
    for (const side of [-1, 1]) {
      for (let index = 0; index < 9; index += 1) {
        const offset = -520 + index * 130;
        tree(side * (390 + (index % 2) * 55), offset, 0.78 + (index % 3) * 0.16);
      }
      for (let index = 0; index < 7; index += 1) {
        const offset = -410 + index * 135;
        tree(offset, side * (570 + (index % 2) * 65), 0.8 + (index % 3) * 0.18);
      }
    }

    for (const side of [-1, 1]) {
      for (let index = 0; index < 11; index += 1) {
        const shrub = new THREE.Mesh(
          new THREE.IcosahedronGeometry(10 + (index % 3) * 3, 1),
          index % 2 ? m.grass : m.grassLight
        );
        shrub.position.set(side * (300 + (index % 2) * 18), 1, -510 + index * 102);
        shrub.scale.y = 0.7;
        shrub.castShadow = true;
        this.scene.add(shrub);
      }
    }
  }

  private createTower(tower: ReadonlyGameState["towers"][number]): Model {
    const group = new THREE.Group();
    const team = tower.side === "blue" ? this.materials.blue : this.materials.red;
    const king = tower.kind === "king";
    const base = king ? 43 : 34;
    const width = king ? 67 : 54;
    const height = king ? 76 : 62;
    this.addCylinder(group, base, base + 7, 15, this.materials.stoneDark, 0, 8, 0);
    this.addCylinder(group, base - 3, base, 9, this.materials.stone, 0, 18, 0);
    this.addBox(group, width, height, width, this.materials.stone, 0, 15 + height / 2, 0);
    this.addBox(group, width + 5, 8, width + 5, team, 0, height + 15, 0);
    this.addCylinder(group, king ? 31 : 25, king ? 35 : 29, 27, team, 0, height + 38, 0, 10);
    this.addCylinder(group, king ? 34 : 28, king ? 34 : 28, 8, this.materials.stone, 0, height + 54, 0, 10);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(king ? 36 : 30, king ? 42 : 35, 8),
      this.materials.dark);
    roof.position.y = height + 77;
    roof.rotation.y = Math.PI / 8;
    roof.castShadow = true;
    group.add(roof);
    for (let i = 0; i < 4; i += 1) {
      const angle = Math.PI / 4 + i * Math.PI / 2;
      this.addBox(group, 13, 20, 13, this.materials.stone,
        Math.cos(angle) * (king ? 38 : 31), height + 38, Math.sin(angle) * (king ? 38 : 31));
    }
    const pole = this.addCylinder(group, 1.8, 1.8, 48, this.materials.gold,
      width / 2 + 4, height + 65, 0, 6);
    pole.castShadow = false;
    const flag = this.addBox(group, 24, 16, 2, team, width / 2 + 15, height + 77, 0);
    flag.rotation.z = -0.12;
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
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          if (!Object.values(this.materials).includes(material as never)) material.dispose();
        }
      });
      models.delete(id);
    }
  }

}
