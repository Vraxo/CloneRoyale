import * as THREE from "three";
import { FIELD_HEIGHT, FIELD_WIDTH } from "../../game/state";
import type { BattleArenaMaterials } from "./battleArenaMaterials";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

export class BattleArenaEnvironment {
  private readonly leafMaterials = [
    new THREE.MeshStandardMaterial({ color: "#397f42", roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: "#4d9148", roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: "#679d50", roughness: 1 })
  ];
  private readonly flowerMaterials = [
    new THREE.MeshStandardMaterial({ color: "#f5d76e", roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: "#f3e4cf", roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: "#e88c82", roughness: 0.9 })
  ];

  public constructor(
    private readonly root: THREE.Group,
    private readonly materials: BattleArenaMaterials
  ) {
    this.createCastlePerimeter();
    this.createLandscaping();
  }

  private addBox(
    parent: THREE.Object3D,
    width: number,
    height: number,
    depth: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private addCylinder(
    parent: THREE.Object3D,
    topRadius: number,
    bottomRadius: number,
    height: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    segments = 10
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments),
      material
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private createCastlePerimeter(): void {
    const m = this.materials;
    const sideX = HALF_WIDTH + 24;
    const endZ = HALF_HEIGHT + 24;

    for (const side of [-1, 1]) {
      this.addBox(this.root, 22, 40, FIELD_HEIGHT + 54, m.stoneDark, side * sideX, 22, 0);
      this.addBox(this.root, 24, 6, FIELD_HEIGHT + 54, m.stone, side * sideX, 45, 0);
      this.addBox(this.root, 9, 34, FIELD_HEIGHT + 38, m.stone, side * (sideX - 5), 21, 0, false);

      for (const z of [-340, -170, 170, 340]) {
        const team = z < 0 ? m.red : m.blue;
        this.createBanner(side * (sideX + 10), z, team, side);
      }
    }

    for (const side of [-1, 1]) {
      this.addBox(this.root, FIELD_WIDTH + 62, 40, 22, m.stoneDark, 0, 22, side * endZ);
      this.addBox(this.root, FIELD_WIDTH + 62, 6, 22, m.stone, 0, 45, side * endZ);
    }

    const sideMerlons = new THREE.InstancedMesh(
      new THREE.BoxGeometry(26, 14, 22),
      m.stone,
      36
    );
    const endMerlons = new THREE.InstancedMesh(
      new THREE.BoxGeometry(22, 14, 26),
      m.stone,
      24
    );
    const merlonTransform = new THREE.Object3D();
    let sideIndex = 0;
    let endIndex = 0;

    for (const side of [-1, 1]) {
      for (let index = 0; index < 18; index += 1) {
        merlonTransform.position.set(
          side * sideX,
          54,
          -HALF_HEIGHT - 4 + index * 58
        );
        merlonTransform.updateMatrix();
        sideMerlons.setMatrixAt(sideIndex, merlonTransform.matrix);
        sideIndex += 1;
      }
      for (let index = 0; index < 12; index += 1) {
        merlonTransform.position.set(
          -HALF_WIDTH - 10 + index * 49,
          54,
          side * endZ
        );
        merlonTransform.updateMatrix();
        endMerlons.setMatrixAt(endIndex, merlonTransform.matrix);
        endIndex += 1;
      }
    }

    sideMerlons.instanceMatrix.needsUpdate = true;
    endMerlons.instanceMatrix.needsUpdate = true;
    sideMerlons.castShadow = true;
    endMerlons.castShadow = true;
    this.root.add(sideMerlons, endMerlons);

    for (const x of [-sideX, sideX]) {
      for (const z of [-endZ, endZ]) {
        this.createCornerTurret(x, z);
      }
    }

    // A line of warm timber seating and colorful spectators gives the arena
    // the feeling of a small royal tournament ground rather than an empty diorama.
    this.createSpectatorRail(-1);
    this.createSpectatorRail(1);
  }

  private createBanner(x: number, z: number, team: THREE.Material, side: number): void {
    const pole = this.addCylinder(
      this.root,
      1.5,
      1.5,
      40,
      this.materials.gold,
      x,
      58,
      z,
      7
    );
    pole.castShadow = false;
    const cloth = this.addBox(
      this.root,
      2.5,
      26,
      17,
      team,
      x - side * 3,
      54,
      z + 8,
      false
    );
    cloth.rotation.x = 0.12;
    const hem = this.addBox(
      this.root,
      3,
      2.2,
      17,
      this.materials.gold,
      x - side * 3,
      41,
      z + 8,
      false
    );
    hem.rotation.x = 0.12;
  }

  private createCornerTurret(x: number, z: number): void {
    const team = z < 0 ? this.materials.red : this.materials.blue;
    this.addCylinder(this.root, 25, 30, 18, this.materials.stoneDark, x, 10, z, 10);
    this.addCylinder(this.root, 22, 25, 12, this.materials.stone, x, 24, z, 10);
    this.addCylinder(this.root, 24, 24, 5, team, x, 32.5, z, 10);
    this.addCylinder(this.root, 18, 18, 2, this.materials.gold, x, 36, z, 10);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(25, 30, 8),
      team
    );
    roof.position.set(x, 52, z);
    roof.castShadow = true;
    this.root.add(roof);
    this.addCylinder(this.root, 2, 2, 12, this.materials.gold, x, 73, z, 7);
  }

  private createSpectatorRail(side: number): void {
    const z = side * (HALF_HEIGHT + 53);
    const clothing = [this.materials.blue, this.materials.red, this.materials.gold, this.materials.dark];
    const headMaterial = new THREE.MeshStandardMaterial({
      color: side < 0 ? "#e6bc91" : "#bf8e69",
      roughness: 0.94
    });
    const bodyGeometry = new THREE.BoxGeometry(5.5, 7, 5.5);
    const headGeometry = new THREE.SphereGeometry(3, 7, 6);

    for (let colorIndex = 0; colorIndex < clothing.length; colorIndex += 1) {
      const bodies: THREE.Vector3[] = [];
      for (let index = 0; index < 14; index += 1) {
        if (index % clothing.length !== colorIndex) continue;
        bodies.push(new THREE.Vector3(-248 + index * 38, 51 + (index % 2) * 2, z));
      }
      const bodyMesh = new THREE.InstancedMesh(bodyGeometry, clothing[colorIndex], bodies.length);
      const transform = new THREE.Object3D();
      bodies.forEach((position, index) => {
        transform.position.copy(position);
        transform.rotation.y = (index % 3) * 0.35;
        transform.updateMatrix();
        bodyMesh.setMatrixAt(index, transform.matrix);
      });
      bodyMesh.instanceMatrix.needsUpdate = true;
      bodyMesh.castShadow = true;
      this.root.add(bodyMesh);
    }

    const heads = new THREE.InstancedMesh(headGeometry, headMaterial, 14);
    const transform = new THREE.Object3D();
    for (let index = 0; index < 14; index += 1) {
      transform.position.set(-248 + index * 38, 59, z);
      transform.scale.setScalar(0.9 + (index % 3) * 0.08);
      transform.updateMatrix();
      heads.setMatrixAt(index, transform.matrix);
    }
    heads.instanceMatrix.needsUpdate = true;
    this.root.add(heads);

    this.addBox(this.root, FIELD_WIDTH + 25, 44, 38, this.materials.stoneDark, 0, 24, z + side * 20);
    this.addBox(this.root, FIELD_WIDTH + 25, 4, 32, this.materials.wood, 0, 48, z + side * 20, false);
  }

  private createLandscaping(): void {
    const trunkGeometry = new THREE.CylinderGeometry(4, 7, 38, 7);
    const crownGeometry = new THREE.IcosahedronGeometry(24, 1);
    const lowerCrownGeometry = new THREE.IcosahedronGeometry(19, 1);
    const shrubGeometry = new THREE.IcosahedronGeometry(10, 1);
    const trees: { x: number; z: number; scale: number; shade: number }[] = [];

    for (const side of [-1, 1]) {
      for (let index = 0; index < 9; index += 1) {
        trees.push({
          x: side * (350 + (index % 2) * 35),
          z: -455 + index * 114,
          scale: 0.8 + (index % 3) * 0.17,
          shade: (index + (side > 0 ? 1 : 0)) % 3
        });
      }
      for (let index = 0; index < 5; index += 1) {
        trees.push({
          x: -270 + index * 135,
          z: side * 565,
          scale: 0.9 + (index % 2) * 0.18,
          shade: (index + 1) % 3
        });
      }
    }

    // Trees use instanced trunks and canopy layers: rich silhouettes without
    // turning a decorative tree line into dozens of independent draw calls.
    const trunks = new THREE.InstancedMesh(trunkGeometry, this.materials.wood, trees.length);
    const transform = new THREE.Object3D();
    trees.forEach((tree, index) => {
      transform.position.set(tree.x, 17 * tree.scale, tree.z);
      transform.scale.setScalar(tree.scale);
      transform.updateMatrix();
      trunks.setMatrixAt(index, transform.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    trunks.castShadow = true;
    this.root.add(trunks);

    const canopyLayers = [
      { geometry: crownGeometry, y: 48, x: 0, z: 0, sx: 1.12, sy: 1.08, sz: 1.02, shadeOffset: 0 },
      { geometry: lowerCrownGeometry, y: 37, x: 11, z: 3, sx: 1.1, sy: 0.85, sz: 1.15, shadeOffset: 1 },
      { geometry: lowerCrownGeometry, y: 43, x: -12, z: -7, sx: 0.86, sy: 0.82, sz: 0.92, shadeOffset: 2 }
    ];

    for (const layer of canopyLayers) {
      for (let shade = 0; shade < 3; shade += 1) {
        const matchingTrees = trees.filter(tree => tree.shade === shade);
        const canopy = new THREE.InstancedMesh(
          layer.geometry,
          this.leafMaterials[(shade + layer.shadeOffset) % 3],
          matchingTrees.length
        );
        matchingTrees.forEach((tree, index) => {
          transform.position.set(
            tree.x + layer.x * tree.scale,
            layer.y * tree.scale,
            tree.z + layer.z * tree.scale
          );
          transform.scale.set(
            layer.sx * tree.scale,
            layer.sy * tree.scale,
            layer.sz * tree.scale
          );
          transform.updateMatrix();
          canopy.setMatrixAt(index, transform.matrix);
        });
        canopy.instanceMatrix.needsUpdate = true;
        canopy.castShadow = true;
        canopy.receiveShadow = true;
        this.root.add(canopy);
      }
    }

    const shrubs = new THREE.InstancedMesh(shrubGeometry, this.leafMaterials[1], 42);
    for (let index = 0; index < 42; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      transform.position.set(side * (305 + (row % 3) * 9), 8, -455 + row * 43);
      transform.rotation.set(0.1, row * 1.7, 0);
      transform.scale.set(1.25, 0.8 + (row % 3) * 0.1, 1.1);
      transform.updateMatrix();
      shrubs.setMatrixAt(index, transform.matrix);
    }
    shrubs.instanceMatrix.needsUpdate = true;
    shrubs.castShadow = true;
    shrubs.receiveShadow = true;
    this.root.add(shrubs);

    this.createFlowers();
    this.createDecorativeRocks();
  }

  private createFlowers(): void {
    const flowerGeometry = new THREE.IcosahedronGeometry(1.8, 0);
    const transform = new THREE.Object3D();
    for (let colorIndex = 0; colorIndex < this.flowerMaterials.length; colorIndex += 1) {
      const instances = new THREE.InstancedMesh(
        flowerGeometry,
        this.flowerMaterials[colorIndex],
        22
      );
      for (let index = 0; index < 22; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const row = Math.floor(index / 2);
        transform.position.set(
          side * (252 + (row % 3) * 4),
          10 + (index % 3) * 0.2,
          -420 + row * 40 + colorIndex * 7
        );
        transform.rotation.set(0, index * 0.8, 0);
        transform.scale.set(1, 0.75, 1);
        transform.updateMatrix();
        instances.setMatrixAt(index, transform.matrix);
      }
      instances.instanceMatrix.needsUpdate = true;
      instances.castShadow = false;
      this.root.add(instances);
    }
  }

  private createDecorativeRocks(): void {
    const rockGeometry = new THREE.DodecahedronGeometry(7, 0);
    const rocks = new THREE.InstancedMesh(rockGeometry, this.materials.stoneDark, 18);
    const transform = new THREE.Object3D();
    for (let index = 0; index < 18; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      transform.position.set(side * (270 + (row % 2) * 9), 10, -430 + row * 96);
      transform.rotation.set(0.2, index * 1.2, 0.1);
      transform.scale.set(0.7 + (row % 3) * 0.2, 0.6, 0.8 + (index % 2) * 0.3);
      transform.updateMatrix();
      rocks.setMatrixAt(index, transform.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.castShadow = true;
    this.root.add(rocks);
  }
}
