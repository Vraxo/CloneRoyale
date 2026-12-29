import * as THREE from "three";
import { ARENA_TILE_SIZE, FIELD_HEIGHT, FIELD_WIDTH, RIVER_BOTTOM, RIVER_TOP } from "../../game/state";
import type { BattleArenaMaterials } from "./battleArenaMaterials";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

export class BattleArenaGround {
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

  public constructor(
    private readonly root: THREE.Group,
    private readonly materials: BattleArenaMaterials
  ) {
    this.createFoundation();
    this.createGrassField();
    this.createLanePaths();
    this.createRiver();
    this.createBridges();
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

    for (let row = 0; row < FIELD_HEIGHT / ARENA_TILE_SIZE; row += 1) {
      for (let column = 0; column < FIELD_WIDTH / ARENA_TILE_SIZE; column += 1) {
        const checker = (row + column) % 2;
        const variation = ((row * 17 + column * 29) % 7 - 3) * 0.012;
        const color = palette[checker * 2 + ((row * 7 + column * 3) % 2)]
          .clone()
          .multiplyScalar(1 + variation);
        this.addTile(
          positions,
          colors,
          -HALF_WIDTH + column * ARENA_TILE_SIZE + 0.35,
          -HALF_HEIGHT + row * ARENA_TILE_SIZE + 0.35,
          ARENA_TILE_SIZE - 0.7,
          ARENA_TILE_SIZE - 0.7,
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
        const rows = Math.floor((HALF_HEIGHT - (RIVER_BOTTOM - RIVER_TOP) / 2) / ARENA_TILE_SIZE);

        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < 2; column += 1) {
            const colorIndex = (row + column * 2) % palette.length;
            const color = palette[colorIndex].clone();
            const variation = ((row * 5 + column * 3) % 5 - 2) * 0.018;
            color.multiplyScalar(1 + variation);
            this.addTile(
              positions,
              colors,
              laneX - ARENA_TILE_SIZE + column * ARENA_TILE_SIZE + 0.5,
              startZ + row * ARENA_TILE_SIZE + 0.5,
              ARENA_TILE_SIZE - 1,
              ARENA_TILE_SIZE - 1,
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
    const plankGeometry = new THREE.BoxGeometry(96, 2.2, 9.2);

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
      for (const material of [this.materials.wood, this.materials.earth]) {
        const plankIndices = Array.from({ length: 9 }, (_, index) => index)
          .filter(index => (index % 3 === 0) === (material === this.materials.wood));
        const planks = new THREE.InstancedMesh(plankGeometry, material, plankIndices.length);
        const transform = new THREE.Object3D();
        plankIndices.forEach((plank, instance) => {
          transform.position.set(0, 7.35, -36 + plank * 9);
          transform.updateMatrix();
          planks.setMatrixAt(instance, transform.matrix);
        });
        planks.instanceMatrix.needsUpdate = true;
        planks.castShadow = true;
        planks.receiveShadow = true;
        bridge.add(planks);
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


}
