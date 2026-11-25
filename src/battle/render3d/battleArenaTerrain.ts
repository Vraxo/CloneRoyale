import * as THREE from "three";
import { FIELD_HEIGHT, FIELD_WIDTH, RIVER_BOTTOM, RIVER_TOP } from "../../game/state";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;
const TILE_SIZE = 30;

export interface BattleArenaMaterials {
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

export class BattleArenaTerrain {
  private readonly root = new THREE.Group();
  private readonly grassTileMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1
  });
  private readonly pathTileMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94
  });
  private readonly riverMaterial = new THREE.MeshPhysicalMaterial({
    color: "#36b4ce",
    roughness: 0.23,
    metalness: 0.06,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16
  });
  private readonly waterHighlightMaterial = new THREE.MeshBasicMaterial({
    color: "#d0fbf4",
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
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
    scene: THREE.Scene,
    private readonly materials: BattleArenaMaterials
  ) {
    this.root.name = "battle-arena-environment";
    scene.add(this.root);
    this.createFoundation();
    this.createGrassField();
    this.createLanePaths();
    this.createRiver();
    this.createBridges();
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

  private createFoundation(): void {
    const m = this.materials;
    const surroundingGround = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 6000),
      new THREE.MeshStandardMaterial({ color: "#91aa70", roughness: 1 })
    );
    surroundingGround.rotation.x = -Math.PI / 2;
    surroundingGround.position.y = -46;
    surroundingGround.receiveShadow = true;
    this.root.add(surroundingGround);

    this.addBox(
      this.root,
      FIELD_WIDTH + 70,
      34,
      FIELD_HEIGHT + 70,
      m.earth,
      0,
      -28,
      0
    );
    this.addBox(
      this.root,
      FIELD_WIDTH + 38,
      12,
      FIELD_HEIGHT + 38,
      m.stoneDark,
      0,
      -5,
      0
    );
    this.addBox(this.root, FIELD_WIDTH, 8, FIELD_HEIGHT, m.grass, 0, 4, 0, false);

    // A narrow limestone lip gives the playing surface a finished, raised edge.
    this.addBox(this.root, FIELD_WIDTH + 22, 5, 12, m.stone, 0, 7, -HALF_HEIGHT - 4);
    this.addBox(this.root, FIELD_WIDTH + 22, 5, 12, m.stone, 0, 7, HALF_HEIGHT + 4);
    this.addBox(this.root, 12, 5, FIELD_HEIGHT + 16, m.stone, -HALF_WIDTH - 4, 7, 0);
    this.addBox(this.root, 12, 5, FIELD_HEIGHT + 16, m.stone, HALF_WIDTH + 4, 7, 0);
  }

  private createGrassField(): void {
    const palette = [
      new THREE.Color("#80b94e"),
      new THREE.Color("#8ac45a"),
      new THREE.Color("#76ae49"),
      new THREE.Color("#84bd54")
    ];
    const positions: number[] = [];
    const colors: number[] = [];

    for (let row = 0; row < FIELD_HEIGHT / TILE_SIZE; row += 1) {
      for (let column = 0; column < FIELD_WIDTH / TILE_SIZE; column += 1) {
        const checker = (row + column) % 2;
        const variation = ((row * 17 + column * 29) % 7 - 3) * 0.012;
        const color = palette[checker * 2 + ((row * 7 + column * 3) % 2)]
          .clone()
          .multiplyScalar(1 + variation);
        this.addTile(
          positions,
          colors,
          -HALF_WIDTH + column * TILE_SIZE + 0.35,
          -HALF_HEIGHT + row * TILE_SIZE + 0.35,
          TILE_SIZE - 0.7,
          TILE_SIZE - 0.7,
          8.45,
          color
        );
      }
    }

    this.addTiledMesh(positions, colors, this.grassTileMaterial, "checkered-grass");
  }

  private createLanePaths(): void {
    const palette = [
      new THREE.Color("#c4a35d"),
      new THREE.Color("#d6b86e"),
      new THREE.Color("#b99650"),
      new THREE.Color("#d0ae63")
    ];

    for (const laneX of [-165, 165]) {
      for (const side of [-1, 1]) {
        const positions: number[] = [];
        const colors: number[] = [];
        const startZ = side < 0 ? -HALF_HEIGHT : RIVER_BOTTOM - HALF_HEIGHT;
        const rows = Math.floor((HALF_HEIGHT - (RIVER_BOTTOM - RIVER_TOP) / 2) / TILE_SIZE);

        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < 2; column += 1) {
            const colorIndex = (row + column * 2) % palette.length;
            const color = palette[colorIndex].clone();
            const variation = ((row * 5 + column * 3) % 5 - 2) * 0.018;
            color.multiplyScalar(1 + variation);
            this.addTile(
              positions,
              colors,
              laneX - TILE_SIZE + column * TILE_SIZE + 0.5,
              startZ + row * TILE_SIZE + 0.5,
              TILE_SIZE - 1,
              TILE_SIZE - 1,
              9.05,
              color
            );
          }
        }

        this.addTiledMesh(
          positions,
          colors,
          this.pathTileMaterial,
          `lane-path-${laneX}-${side}`
        );
      }
    }
  }

  private addTile(
    positions: number[],
    colors: number[],
    x: number,
    z: number,
    width: number,
    depth: number,
    y: number,
    color: THREE.Color
  ): void {
    const x1 = x + width;
    const z1 = z + depth;
    const points = [
      x, y, z,
      x, y, z1,
      x1, y, z,
      x1, y, z,
      x, y, z1,
      x1, y, z1
    ];
    for (const value of points) positions.push(value);
    for (let vertex = 0; vertex < 6; vertex += 1) {
      colors.push(color.r, color.g, color.b);
    }
  }

  private addTiledMesh(
    positions: number[],
    colors: number[],
    material: THREE.Material,
    name: string
  ): void {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.root.add(mesh);
  }

  private createRiver(): void {
    const m = this.materials;
    const riverDepth = RIVER_BOTTOM - RIVER_TOP;

    // The water sits below the grass banks, not on top of the bridge deck.
    for (const side of [-1, 1]) {
      this.addBox(
        this.root,
        FIELD_WIDTH + 8,
        9,
        18,
        m.earth,
        0,
        3.5,
        side * (riverDepth / 2 + 8)
      );
      this.addBox(
        this.root,
        FIELD_WIDTH + 4,
        3,
        7,
        m.stoneDark,
        0,
        8.5,
        side * (riverDepth / 2 + 2.5),
        false
      );
    }

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(FIELD_WIDTH - 4, riverDepth - 7, 36, 4),
      this.riverMaterial
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 5.4;
    water.receiveShadow = true;
    water.name = "clear-turquoise-river";
    this.root.add(water);

    const waveCurves = [-18, -8, 3, 13, 21];
    for (let index = 0; index < waveCurves.length; index += 1) {
      const offset = waveCurves[index];
      const points: THREE.Vector3[] = [];
      for (let step = 0; step <= 12; step += 1) {
        const x = -250 + step * (500 / 12);
        const z = offset + Math.sin(step * 0.72 + index) * 2.2;
        points.push(new THREE.Vector3(x, 6.15 + (index % 2) * 0.025, z));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const geometry = new THREE.TubeGeometry(curve, 72, 0.7, 5, false);
      const highlight = new THREE.Mesh(geometry, this.waterHighlightMaterial);
      highlight.castShadow = false;
      this.root.add(highlight);
    }

    const stoneGeometry = new THREE.DodecahedronGeometry(5.2, 0);
    const stones = new THREE.InstancedMesh(stoneGeometry, m.stone, 28);
    const transform = new THREE.Object3D();
    for (let index = 0; index < 28; index += 1) {
      const x = -252 + index * 18.65;
      const side = index % 2 === 0 ? -1 : 1;
      transform.position.set(x, 8.2, side * (riverDepth / 2 + 2.5));
      transform.rotation.set(0.1, index * 1.7, 0.18);
      const scale = 0.65 + (index % 4) * 0.14;
      transform.scale.set(scale * 1.3, scale * 0.55, scale);
      transform.updateMatrix();
      stones.setMatrixAt(index, transform.matrix);
    }
    stones.instanceMatrix.needsUpdate = true;
    stones.castShadow = true;
    stones.receiveShadow = true;
    this.root.add(stones);
  }

  private createBridges(): void {
    for (const laneX of [-165, 165]) {
      const bridge = new THREE.Group();
      bridge.position.x = laneX;
      bridge.name = `wooden-bridge-${laneX}`;
      this.root.add(bridge);

      // The walking surface is level with the field. Only its timber supports
      // descend into the water, so troops never appear to walk underneath it.
      this.addBox(bridge, 102, 5, 94, this.materials.wood, 0, 4.9, 0);
      this.addBox(bridge, 108, 6, 10, this.materials.dark, 0, 2.6, -39);
      this.addBox(bridge, 108, 6, 10, this.materials.dark, 0, 2.6, 39);
      for (let plank = 0; plank < 9; plank += 1) {
        const shade = plank % 3 === 0 ? this.materials.wood : this.materials.earth;
        this.addBox(
          bridge,
          96,
          2.2,
          9.2,
          shade,
          0,
          7.35,
          -36 + plank * 9
        );
      }

      // Low rails and short posts give the bridges a sturdy, hand-built profile.
      for (const side of [-1, 1]) {
        this.addBox(bridge, 6, 6, 94, this.materials.wood, side * 49, 11.7, 0);
        for (const z of [-38, -13, 13, 38]) {
          this.addCylinder(
            bridge,
            3.5,
            4.2,
            13,
            this.materials.wood,
            side * 49,
            14.7,
            z,
            8
          );
            this.addCylinder(
            bridge,
            1.1,
            1.1,
            2.5,
            this.materials.gold,
            side * 49,
            21.5,
            z,
            8
          );
        }
        this.addBox(bridge, 5, 4, 94, this.materials.gold, side * 49, 19.8, 0, false);
      }

      // Iron fastening plates sit on the bridge ends like real joinery.
      for (const z of [-43, 43]) {
        for (const side of [-1, 1]) {
          this.addBox(bridge, 7, 1.2, 9, this.materials.gold, side * 38, 9.9, z, false);
        }
      }
    }
  }

  private createCastlePerimeter(): void {
    const m = this.materials;
    const sideX = HALF_WIDTH + 24;
    const endZ = HALF_HEIGHT + 24;

    for (const side of [-1, 1]) {
      this.addBox(this.root, 22, 40, FIELD_HEIGHT + 54, m.stoneDark, side * sideX, 22, 0);
      this.addBox(this.root, 24, 6, FIELD_HEIGHT + 54, m.stone, side * sideX, 45, 0);
      this.addBox(this.root, 9, 34, FIELD_HEIGHT + 38, m.stone, side * (sideX - 5), 21, 0, false);

      for (let index = 0; index < 18; index += 1) {
        const z = -HALF_HEIGHT - 4 + index * 58;
        this.addBox(this.root, 26, 14, 22, m.stone, side * sideX, 54, z);
      }

      for (const z of [-340, -170, 170, 340]) {
        const team = z < 0 ? m.red : m.blue;
        this.createBanner(side * (sideX + 10), z, team, side);
      }
    }

    for (const side of [-1, 1]) {
      this.addBox(this.root, FIELD_WIDTH + 62, 40, 22, m.stoneDark, 0, 22, side * endZ);
      this.addBox(this.root, FIELD_WIDTH + 62, 6, 22, m.stone, 0, 45, side * endZ);
      for (let index = 0; index < 12; index += 1) {
        const x = -HALF_WIDTH - 10 + index * 49;
        this.addBox(this.root, 22, 14, 26, m.stone, x, 54, side * endZ);
      }
    }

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
    const trunkMaterial = this.materials.wood;
    const shrubGeometry = new THREE.IcosahedronGeometry(10, 1);

    const createTree = (x: number, z: number, scale: number, shade: number): void => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
      trunk.position.y = 17 * scale;
      trunk.scale.setScalar(scale);
      trunk.castShadow = true;
      tree.add(trunk);

      const crown = new THREE.Mesh(crownGeometry, this.leafMaterials[shade]);
      crown.position.set(0, 48 * scale, 0);
      crown.scale.set(1.12 * scale, 1.08 * scale, 1.02 * scale);
      crown.castShadow = true;
      crown.receiveShadow = true;
      tree.add(crown);

      const lower = new THREE.Mesh(lowerCrownGeometry, this.leafMaterials[(shade + 1) % 3]);
      lower.position.set(11 * scale, 37 * scale, 3 * scale);
      lower.scale.set(1.1 * scale, 0.85 * scale, 1.15 * scale);
      lower.castShadow = true;
      tree.add(lower);

      const sideCrown = new THREE.Mesh(lowerCrownGeometry, this.leafMaterials[(shade + 2) % 3]);
      sideCrown.position.set(-12 * scale, 43 * scale, -7 * scale);
      sideCrown.scale.set(0.86 * scale, 0.82 * scale, 0.92 * scale);
      sideCrown.castShadow = true;
      tree.add(sideCrown);

      tree.position.set(x, 0, z);
      this.root.add(tree);
    };

    for (const side of [-1, 1]) {
      for (let index = 0; index < 9; index += 1) {
        const scale = 0.8 + (index % 3) * 0.17;
        createTree(
          side * (350 + (index % 2) * 35),
          -455 + index * 114,
          scale,
          (index + (side > 0 ? 1 : 0)) % 3
        );
      }
      for (let index = 0; index < 5; index += 1) {
        const x = -270 + index * 135;
        createTree(x, side * 565, 0.9 + (index % 2) * 0.18, (index + 1) % 3);
      }
    }

    const shrubs = new THREE.InstancedMesh(shrubGeometry, this.leafMaterials[1], 42);
    const transform = new THREE.Object3D();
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
