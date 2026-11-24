import * as THREE from "three";
import { ThreeBattleEffects } from "./threeBattleEffects";
import type { CardId, ReadonlyGameState, Side, Unit } from "../../game/types";
import { cardById } from "../../game/cards";
import { FIELD_HEIGHT, FIELD_WIDTH, RIVER_BOTTOM, RIVER_TOP } from "../../game/state";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;
const CAMERA_DISTANCE = 1680;
const CAMERA_TILT = THREE.MathUtils.degToRad(55);
type Model = THREE.Group;
interface UnitRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  wings: THREE.Group[];
  weapon: THREE.Group | null;
  muzzleFlash?: THREE.Group;
  isBuilding: boolean;
}
interface FireballProjectileRig {
  aura: THREE.Mesh;
  core: THREE.Mesh;
  flames: THREE.Mesh[];
  trail: THREE.Mesh[];
}
interface ProjectileModel extends THREE.Group {
  fireball?: FireballProjectileRig;
}
export class ThreeBattleScene {
  public readonly canvas = document.createElement("canvas");
  private readonly scene = new THREE.Scene();
  private readonly effects = new ThreeBattleEffects(this.scene);
  private readonly camera = new THREE.PerspectiveCamera(34, FIELD_WIDTH / FIELD_HEIGHT, 1, 2600);
  private readonly renderer = new THREE.WebGLRenderer({
    canvas: this.canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  private readonly towerModels = new Map<number, Model>();
  private readonly unitModels = new Map<number, UnitRig>();
  private readonly projectileModels = new Map<number, ProjectileModel>();
  private readonly preview = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -8);
  private readonly materials = {
    grass: new THREE.MeshStandardMaterial({ color: "#779b57", roughness: 1 }),
    grassLight: new THREE.MeshStandardMaterial({ color: "#8eaa68", roughness: 1 }),
    earth: new THREE.MeshStandardMaterial({ color: "#6b573e", roughness: 1 }),
    stone: new THREE.MeshStandardMaterial({ color: "#b6a27c", roughness: 0.9 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: "#645b48", roughness: 1 }),
    water: new THREE.MeshStandardMaterial({ color: "#3c91a0", roughness: 0.28, metalness: 0.08 }),
    wood: new THREE.MeshStandardMaterial({ color: "#946b43", roughness: 0.88 }),
    blue: new THREE.MeshStandardMaterial({ color: "#438bc4", roughness: 0.65 }),
    red: new THREE.MeshStandardMaterial({ color: "#c85e50", roughness: 0.65 }),
    gold: new THREE.MeshStandardMaterial({ color: "#e6c477", metalness: 0.25, roughness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: "#39423a", roughness: 0.92 }),
    skin: new THREE.MeshStandardMaterial({ color: "#d9b58a", roughness: 0.86 }),
    metal: new THREE.MeshStandardMaterial({ color: "#aeb8bb", metalness: 0.62, roughness: 0.38 }),
    dragon: new THREE.MeshStandardMaterial({ color: "#6b9e69", roughness: 0.76 }),
    projectile: new THREE.MeshStandardMaterial({ color: "#f6b34b", emissive: "#b94d18", emissiveIntensity: 0.8 })
  };
  private readonly resizeObserver: ResizeObserver;
  private frame = 0;
  private readonly clock = new THREE.Clock();

  public constructor(private readonly host: HTMLElement) {
    this.canvas.className = "three-battle-canvas";
    this.canvas.setAttribute("aria-label", "Three-dimensional live battle arena");
    Object.assign(this.canvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      zIndex: "0",
      pointerEvents: "none"
    });
    this.host.style.position = "relative";
    // A fixed, elevated oblique view: strategic top-down readability without a flat bird's-eye angle.
    this.camera.position.set(0,
      Math.sin(CAMERA_TILT) * CAMERA_DISTANCE,
      Math.cos(CAMERA_TILT) * CAMERA_DISTANCE
    );
    this.camera.lookAt(0, 0, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene.background = new THREE.Color("#172c35");
    this.scene.fog = new THREE.Fog("#172c35", 1350, 2500);
    this.scene.add(new THREE.HemisphereLight("#dcecff", "#56613e", 2));
    const sun = new THREE.DirectionalLight("#fff0d2", 3.1);
    sun.position.set(-430, 850, 500);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -430;
    sun.shadow.camera.right = 430;
    sun.shadow.camera.top = 620;
    sun.shadow.camera.bottom = -620;
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight("#9ac9ff", 1.05);
    fill.position.set(420, 380, -520);
    this.scene.add(fill);
    this.createArena();
    this.scene.add(this.preview);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.animate();
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    const intersection = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, intersection)) return null;
    const x = intersection.x + HALF_WIDTH;
    const y = intersection.z + HALF_HEIGHT;
    if (x < 0 || x > FIELD_WIDTH || y < 0 || y > FIELD_HEIGHT) return null;
    return { x, y };
  }

  public setPreview(cardId: CardId, point: { x: number; y: number }, side: Side): void {
    this.clearPreview();
    const card = cardById(cardId);
    const color = side === "blue" ? "#91c9ff" : "#ff958c";
    if (card.category === "spell") {
      const ring = new THREE.Mesh(
        new THREE.CircleGeometry(card.effect.radius, 48),
        new THREE.MeshBasicMaterial({ color: card.preview?.style === "arrows" ? "#e5c47f" : "#ff8b3d", transparent: true, opacity: 0.22, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(point.x - HALF_WIDTH, 9, point.y - HALF_HEIGHT);
      this.preview.add(ring);
      return;
    }
    const spacing = Math.max(18, card.unit.collision.radius * 2 + 8);
    const columns = Math.min(card.count, 5);
    const rows = Math.ceil(card.count / columns);
    for (let index = 0; index < card.count; index += 1) {
      const x = point.x + (index % columns - (columns - 1) / 2) * spacing;
      const y = point.y + (Math.floor(index / columns) - (rows - 1) / 2) * spacing;
      const marker = new THREE.Mesh(
        new THREE.CircleGeometry(card.unit.collision.radius * 0.8, 24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(x - HALF_WIDTH, 9, y - HALF_HEIGHT);
      this.preview.add(marker);
    }
  }

  public clearPreview(): void {
    for (const child of [...this.preview.children]) {
      this.preview.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) material.dispose();
      }
    }
  }

  public render(state: ReadonlyGameState): void {
    this.syncTowers(state);
    this.syncUnits(state);
    this.syncProjectiles(state);
    this.syncEffects(state);
  }

  public destroy(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.renderer.dispose();
    this.scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.dispose();
    });
    for (const material of Object.values(this.materials)) material.dispose();
    this.canvas.remove();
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
    for (const x of [-275, 275]) {
      this.addBox(this.scene, 18, 34, 18, m.stoneDark, x, 17, 0);
      this.addBox(this.scene, 25, 8, 25, m.stone, x, 38, 0);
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

  private createUnit(unit: Unit): UnitRig {
    const root = new THREE.Group();
    const team = unit.side === "blue" ? this.materials.blue : this.materials.red;
    const darkTeam = unit.side === "blue"
      ? new THREE.MeshStandardMaterial({ color: "#28527b", roughness: 0.8 })
      : new THREE.MeshStandardMaterial({ color: "#793b38", roughness: 0.8 });
    const skin = this.materials.skin;
    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    const wings: THREE.Group[] = [];
    let weapon: THREE.Group | null = null;
    let muzzleFlash: THREE.Group | null = null;
    const isBuilding = unit.kind === "building";

    const capsule = (parent: THREE.Object3D, radius: number, length: number,
      material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const sphere = (parent: THREE.Object3D, radius: number, material: THREE.Material,
      x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 12), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const pivot = (x: number, y: number, z: number): THREE.Group => {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      root.add(group);
      return group;
    };
    const makeSword = (parent: THREE.Object3D, scale = 1): THREE.Group => {
      const sword = new THREE.Group();
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(4 * scale, 27 * scale, 3 * scale),
        this.materials.metal
      );
      blade.position.y = -15 * scale;
      blade.castShadow = true;
      sword.add(blade);
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(13 * scale, 3 * scale, 5 * scale),
        this.materials.gold
      );
      guard.position.y = -2 * scale;
      sword.add(guard);
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(2 * scale, 2 * scale, 10 * scale, 8),
        this.materials.wood
      );
      grip.position.y = 5 * scale;
      sword.add(grip);
      parent.add(sword);
      return sword;
    };

    if (unit.type === "cannon") {
      this.addCylinder(root, 20, 23, 12, this.materials.dark, 0, 12, 0);
      this.addCylinder(root, 14, 17, 15, team, 0, 24, 0);
      const barrelPivot = new THREE.Group();
      barrelPivot.position.set(0, 31, -5);
      root.add(barrelPivot);
      const barrel = this.addCylinder(barrelPivot, 5, 7, 38, this.materials.metal, 0, 0, -16, 12);
      barrel.rotation.x = Math.PI / 2;
      this.addCylinder(barrelPivot, 8, 8, 3, this.materials.dark, 0, 0, -34, 12);

      muzzleFlash = new THREE.Group();
      muzzleFlash.visible = false;
      const flashGlow = new THREE.Mesh(
        new THREE.SphereGeometry(8, 10, 8),
        new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0.82, depthWrite: false })
      );
      flashGlow.position.z = -38;
      const flashCore = new THREE.Mesh(
        new THREE.SphereGeometry(4.5, 10, 8),
        new THREE.MeshBasicMaterial({ color: "#fff4c2", transparent: true, opacity: 0.96, depthWrite: false })
      );
      flashCore.position.z = -40;
      const flashFlame = new THREE.Mesh(
        new THREE.ConeGeometry(7, 25, 9),
        new THREE.MeshBasicMaterial({ color: "#ff6a22", transparent: true, opacity: 0.88, depthWrite: false })
      );
      flashFlame.rotation.x = -Math.PI / 2;
      flashFlame.position.z = -50;
      const flashTip = new THREE.Mesh(
        new THREE.ConeGeometry(3.8, 17, 8),
        new THREE.MeshBasicMaterial({ color: "#ffe69a", transparent: true, opacity: 0.94, depthWrite: false })
      );
      flashTip.rotation.x = -Math.PI / 2;
      flashTip.position.z = -51;
      muzzleFlash.add(flashGlow, flashCore, flashFlame, flashTip);
      barrelPivot.add(muzzleFlash);

      return { root, leftLeg, rightLeg, leftArm, rightArm, wings, weapon: barrelPivot, muzzleFlash, isBuilding: true };
    }

    if (unit.type === "baby-dragon") {
      const body = new THREE.Group();
      root.add(body);
      capsule(body, 13, 19, this.materials.dragon, 0, 27, 0);
      sphere(body, 10, this.materials.dragon, 0, 36, -17);
      sphere(body, 2.2, this.materials.gold, -4, 39, -25);
      sphere(body, 2.2, this.materials.gold, 4, 39, -25);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(5, 12, 8), this.materials.dragon);
      snout.rotation.x = -Math.PI / 2;
      snout.position.set(0, 32, -28);
      body.add(snout);
      for (const side of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(side * 9, 34, 1);
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.quadraticCurveTo(side * 20, 12, side * 35, 8);
        shape.quadraticCurveTo(side * 24, -13, side * 10, -15);
        shape.lineTo(0, 0);
        const wingShape = new THREE.ShapeGeometry(shape);
        const wingMesh = new THREE.Mesh(wingShape, this.materials.dragon);
        wingMesh.material = new THREE.MeshStandardMaterial({ color: "#80ad69", side: THREE.DoubleSide, roughness: 0.8 });
        wingMesh.castShadow = true;
        wing.add(wingMesh);
        const bone = this.addCylinder(wing, 1.5, 1.5, 37, this.materials.dark, side * 15, 0, 0, 6);
        bone.rotation.z = side * Math.PI / 2;
        root.add(wing);
        wings.push(wing);
      }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(6, 24, 8), this.materials.dragon);
      tail.rotation.x = Math.PI / 2;
      tail.position.set(0, 22, 19);
      root.add(tail);

      // A short mouth plume makes the firing moment readable before the
      // travelling flame projectile separates from the dragon.
      const breath = new THREE.Group();
      breath.position.set(0, 32, -29);
      breath.visible = false;
      const outerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(8, 36, 9),
        new THREE.MeshBasicMaterial({ color: "#ed5b20", transparent: true, opacity: 0.82, depthWrite: false })
      );
      outerFlame.rotation.x = -1.9;
      outerFlame.position.z = -16;
      const innerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(4.5, 27, 8),
        new THREE.MeshBasicMaterial({ color: "#ffd16a", transparent: true, opacity: 0.94, depthWrite: false })
      );
      innerFlame.rotation.x = -1.9;
      innerFlame.position.z = -12;
      breath.add(outerFlame, innerFlame);
      root.add(breath);
      return { root, leftLeg, rightLeg, leftArm, rightArm, wings, weapon: breath, isBuilding: false };
    }

    const giant = unit.type === "giant";
    const pekka = unit.type === "mini-pekka";
    const skeleton = unit.type === "skeleton";
    const knight = unit.type === "knight";
    const valkyrie = unit.type === "valkyrie";
    const archer = unit.type === "archer";
    const height = giant ? 66 : pekka ? 57 : skeleton ? 43 : valkyrie ? 56 : 54;
    const torsoMaterial = giant ? darkTeam : pekka ? this.materials.metal : skeleton ? this.materials.stone : team;
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(giant ? 17 : pekka ? 14 : skeleton ? 7 : 11, giant ? 21 : 17, 5, 12),
      torsoMaterial
    );
    torso.position.y = giant ? 39 : 31;
    torso.castShadow = true;
    root.add(torso);

    if (giant) {
      const belt = this.addBox(root, 34, 7, 22, this.materials.wood, 0, 29, 0);
      belt.rotation.x = 0.04;
      sphere(root, 12, skin, 0, 59, -1);
      this.addBox(root, 18, 7, 15, darkTeam, 0, 51, 0);
      for (const side of [-1, 1]) {
        const pauldron = sphere(root, 11, this.materials.wood, side * 19, 48, 0);
        pauldron.scale.set(1.25, 0.8, 1);
      }
    } else if (pekka) {
      const helmet = new THREE.Mesh(new THREE.ConeGeometry(15, 22, 6), this.materials.metal);
      helmet.position.set(0, 56, 0);
      helmet.rotation.y = Math.PI / 6;
      root.add(helmet);
      this.addBox(root, 20, 6, 3, this.materials.gold, 0, 53, -12);
      this.addBox(root, 24, 8, 23, team, 0, 43, 0);
      const crest = this.addBox(root, 3, 17, 5, this.materials.gold, 0, 68, 0);
      crest.rotation.z = 0.18;
    } else if (skeleton) {
      sphere(root, 8, this.materials.stone, 0, 52, 0);
      this.addBox(root, 11, 3, 2, this.materials.dark, 0, 53, -7);
      for (const side of [-1, 1]) {
        sphere(root, 2, this.materials.dark, side * 3, 53, -7.5);
      }
    } else {
      sphere(root, knight ? 8.5 : 7.5, skin, 0, height - 2, -1);
      if (knight) {
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(10, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), this.materials.metal);
        helmet.position.set(0, height + 1, 0);
        root.add(helmet);
        this.addBox(root, 13, 4, 3, this.materials.gold, 0, height - 2, -9);
        const plume = new THREE.Mesh(new THREE.ConeGeometry(4, 17, 7), this.materials.red);
        plume.position.set(0, height + 13, 2);
        root.add(plume);
      }
      if (valkyrie) {
        const hair = new THREE.MeshStandardMaterial({ color: "#b95d32", roughness: 0.88 });
        const hairCap = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 10), hair);
        hairCap.scale.set(1, 0.82, 1.05);
        hairCap.position.set(0, height + 2, 1);
        root.add(hairCap);
        const braid = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 17, 4, 8), hair);
        braid.position.set(7, height - 8, 3);
        braid.rotation.z = -0.32;
        root.add(braid);
        this.addBox(root, 21, 5, 18, this.materials.gold, 0, 42, 0);
      }
      if (archer) {
        const hood = new THREE.Mesh(new THREE.ConeGeometry(11, 17, 7), this.materials.red);
        hood.position.set(0, height + 6, 1);
        root.add(hood);
        const quiver = this.addBox(root, 8, 19, 8, this.materials.wood, 10, 35, 5);
        quiver.rotation.z = -0.25;
      }
    }

    leftLeg.position.set(-7, 22, 0);
    rightLeg.position.set(7, 22, 0);
    capsule(leftLeg, skeleton ? 2.8 : 5.5, skeleton ? 13 : 15, skeleton ? this.materials.stone : darkTeam, 0, -9, 0);
    capsule(rightLeg, skeleton ? 2.8 : 5.5, skeleton ? 13 : 15, skeleton ? this.materials.stone : darkTeam, 0, -9, 0);
    this.addBox(leftLeg, 8, 5, 13, this.materials.dark, 0, -19, -2);
    this.addBox(rightLeg, 8, 5, 13, this.materials.dark, 0, -19, -2);
    root.add(leftLeg, rightLeg);

    leftArm.position.set(-14, 42, 0);
    rightArm.position.set(14, 42, 0);
    capsule(leftArm, skeleton ? 2.5 : 5, 14, skeleton ? this.materials.stone : torsoMaterial, 0, -9, 0);
    capsule(rightArm, skeleton ? 2.5 : 5, 14, skeleton ? this.materials.stone : torsoMaterial, 0, -9, 0);
    sphere(leftArm, skeleton ? 3 : 5, skeleton ? this.materials.stone : skin, 0, -18, -1);
    sphere(rightArm, skeleton ? 3 : 5, skeleton ? this.materials.stone : skin, 0, -18, -1);
    root.add(leftArm, rightArm);

    if (valkyrie) {
      weapon = new THREE.Group();
      const haft = this.addCylinder(weapon, 1.8, 1.8, 36, this.materials.wood, 0, -13, 0, 8);
      haft.rotation.z = 0.06;
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, -12);
      bladeShape.quadraticCurveTo(13, -19, 20, -8);
      bladeShape.quadraticCurveTo(24, 1, 13, 9);
      bladeShape.quadraticCurveTo(6, 13, 0, 5);
      bladeShape.lineTo(0, -12);
      const blade = new THREE.Mesh(
        new THREE.ExtrudeGeometry(bladeShape, {
          depth: 3,
          bevelEnabled: true,
          bevelSegments: 2,
          steps: 1,
          bevelSize: 0.8,
          bevelThickness: 0.8
        }),
        this.materials.metal
      );
      blade.position.set(3, -25, 0);
      blade.castShadow = true;
      weapon.add(blade);
      const bladeEdge = new THREE.Mesh(
        new THREE.TorusGeometry(8, 0.65, 5, 14, Math.PI * 0.72),
        this.materials.gold
      );
      bladeEdge.position.set(17, -24, 3.5);
      bladeEdge.rotation.z = -0.6;
      weapon.add(bladeEdge);
      const collar = this.addCylinder(weapon, 2.8, 2.8, 4, this.materials.gold, 0, -8, 0, 8);
      collar.rotation.z = Math.PI / 2;
      weapon.position.set(0, -18, -3);
      rightArm.add(weapon);
    } else if (knight || pekka || skeleton) {
      weapon = makeSword(rightArm, pekka ? 1.3 : skeleton ? 0.65 : 0.95);
      weapon.position.set(0, -18, -3);
      if (knight) {
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 3, 8), this.materials.gold);
        shield.rotation.x = Math.PI / 2;
        shield.position.set(0, -17, -6);
        leftArm.add(shield);
        const boss = sphere(leftArm, 3, this.materials.red, 0, -17, -8);
        boss.scale.z = 0.5;
      }
    } else if (archer) {
      weapon = new THREE.Group();
      const bow = new THREE.Mesh(new THREE.TorusGeometry(10, 1.8, 6, 16, Math.PI), this.materials.wood);
      bow.rotation.z = Math.PI / 2;
      bow.position.set(0, -12, -4);
      weapon.add(bow);
      const string = this.addCylinder(weapon, 0.6, 0.6, 20, this.materials.gold, 0, -12, -4, 5);
      string.rotation.z = Math.PI / 2;
      // The left hand braces the bow; the right hand draws and releases the string.
      leftArm.add(weapon);
    } else if (giant) {
      const fist = sphere(rightArm, 7, skin, 0, -18, -2);
      fist.scale.set(1.15, 1, 1.1);
    }

    return { root, leftLeg, rightLeg, leftArm, rightArm, wings, weapon, isBuilding };
  }

  private syncTowers(state: ReadonlyGameState): void {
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

  private syncUnits(state: ReadonlyGameState): void {
    const active = new Set<number>();
    for (const unit of state.units) {
      active.add(unit.id);
      let rig = this.unitModels.get(unit.id);
      if (!rig) {
        rig = this.createUnit(unit);
        this.unitModels.set(unit.id, rig);
        this.scene.add(rig.root);
      }

      const root = rig.root;
      const moving = unit.kind === "troop" && unit.movement.isMoving;
      const airborne = unit.kind === "troop" && unit.movement.isAir;
      const phase = state.time * (moving ? 11 : 2.2) + unit.presentation.animationOffset;
      const stride = moving ? Math.sin(phase) * 0.62 : Math.sin(phase) * 0.025;
      const attackProgress = unit.presentation.attackAnim > 0
        ? 1 - unit.presentation.attackAnim / 0.32
        : 0;
      // Simulation damage is applied on this tick, so the weapon begins at its contact pose
      // and follows through during the remaining animation instead of swinging after damage.
      const attackSwing = unit.presentation.attackAnim > 0
        ? Math.pow(Math.max(0, 1 - attackProgress), 0.72) * 1.1
        : 0;

      root.position.set(
        unit.transform.x - HALF_WIDTH,
        airborne ? 39 + Math.sin(state.time * 5 + unit.presentation.animationOffset) * 4 : 5,
        unit.transform.y - HALF_HEIGHT
      );
      const spinProgress = unit.presentation.attackAnim > 0
        ? 1 - unit.presentation.attackAnim / 0.32
        : 0;
      const spin = unit.type === "valkyrie" && unit.presentation.attackAnim > 0
        ? (0.25 + spinProgress * 0.75) * Math.PI * 2
        : 0;
      root.rotation.y = -unit.transform.facing + spin;
      root.rotation.z = moving ? Math.sin(phase * 0.5) * 0.035 : 0;
      root.scale.setScalar(unit.type === "giant" ? 1.08 : unit.type === "skeleton" ? 0.9 : 1);

      if (!rig.isBuilding && unit.type !== "baby-dragon") {
        rig.leftLeg.rotation.x = stride;
        rig.rightLeg.rotation.x = -stride;
        rig.leftArm.rotation.x = -stride * 0.72 + attackSwing * (unit.type === "giant" ? 0.34 : 0.12);
        rig.rightArm.rotation.x = stride * 0.72 - attackSwing * (unit.type === "giant" ? 0.35 : 0.82);
        rig.rightArm.rotation.z = -attackSwing * (unit.type === "valkyrie" ? 1.15 : unit.type === "giant" ? 0.16 : 0.58);
        if (rig.weapon && (unit.type === "knight" || unit.type === "mini-pekka" || unit.type === "skeleton")) {
          rig.weapon.rotation.z = -attackSwing * (unit.type === "mini-pekka" ? 0.9 : 0.68);
          rig.weapon.rotation.x = attackSwing * 0.62;
        }
        if (unit.type === "valkyrie" && rig.weapon) {
          rig.weapon.rotation.z = -attackSwing * 1.25;
        }
        if (unit.type === "archer" && rig.weapon) {
          // Keep the bow planted in the support hand while the drawing arm
          // snaps through the release pose that coincides with projectile spawn.
          rig.weapon.rotation.x = -attackSwing * 0.08;
          rig.weapon.rotation.z = attackSwing * 0.06;
          rig.rightArm.rotation.x = stride * 0.72 - attackSwing * 0.48;
          rig.rightArm.rotation.z = -attackSwing * 0.72;
          rig.leftArm.rotation.x = -stride * 0.72 + attackSwing * 0.08;
        }
      }

      if (unit.type === "baby-dragon") {
        const flap = Math.sin(state.time * 10 + unit.presentation.animationOffset) * 0.48;
        rig.wings.forEach((wing, index) => {
          wing.rotation.z = (index === 0 ? -1 : 1) * (0.18 + flap);
          wing.rotation.x = Math.sin(state.time * 5 + index) * 0.12;
        });
        if (rig.weapon) {
          const firing = unit.presentation.attackAnim > 0;
          rig.weapon.visible = firing;
          if (firing) {
            const pulse = 0.78 + attackSwing * 0.32 + Math.sin(state.time * 48) * 0.06;
            rig.weapon.scale.set(0.82 + attackSwing * 0.22, pulse, pulse);
            rig.weapon.rotation.x = -0.035 + Math.sin(state.time * 31) * 0.025;
          }
        }
      }

      if (unit.type === "cannon" && rig.weapon) {
        const firing = unit.presentation.attackAnim > 0;
        const recoil = firing
          ? (1 - attackProgress) * Math.exp(-attackProgress * 7.5)
          : 0;
        rig.weapon.position.z = -5 + recoil * 7;
        rig.weapon.rotation.x = -recoil * 0.075;
        rig.weapon.rotation.y = Math.sin(state.time * 1.5 + unit.presentation.animationOffset) * 0.04;

        if (rig.muzzleFlash) {
          const flashProgress = Math.min(1, attackProgress / 0.24);
          rig.muzzleFlash.visible = firing && attackProgress < 0.24;
          const flashPulse = Math.sin(flashProgress * Math.PI);
          rig.muzzleFlash.scale.setScalar(0.62 + flashPulse * 0.62);
        }
      }
    }
    for (const [id, rig] of this.unitModels) {
      if (active.has(id)) continue;
      this.scene.remove(rig.root);
      rig.root.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          if (!Object.values(this.materials).includes(material as never)) material.dispose();
        }
      });
      this.unitModels.delete(id);
    }
  }

  private syncProjectiles(state: ReadonlyGameState): void {
    const active = new Set<number>();
    for (const projectile of state.projectiles) {
      active.add(projectile.id);
      let model = this.projectileModels.get(projectile.id);
      if (!model) {
        model = new THREE.Group() as ProjectileModel;
        if (projectile.style === "fireball") {
          model.fireball = this.createFireballProjectile();
        } else if (projectile.style === "fire") {
          const aura = new THREE.Mesh(
            new THREE.SphereGeometry(10, 12, 10),
            new THREE.MeshBasicMaterial({ color: "#f15b20", transparent: true, opacity: 0.32, depthWrite: false })
          );
          const core = new THREE.Mesh(
            new THREE.SphereGeometry(5.5, 12, 10),
            new THREE.MeshStandardMaterial({ color: "#ffd16a", emissive: "#ff5a18", emissiveIntensity: 2.2, roughness: 0.35 })
          );
          core.castShadow = true;
          model.add(aura, core);
          for (let index = 0; index < 3; index += 1) {
            const flame = new THREE.Mesh(
              new THREE.ConeGeometry(3.8 - index * 0.55, 15 - index * 2.5, 7),
              new THREE.MeshBasicMaterial({
                color: index === 0 ? "#fff0a3" : index === 1 ? "#ff9b35" : "#e94c1b",
                transparent: true,
                opacity: 0.88 - index * 0.12,
                depthWrite: false
              })
            );
            flame.rotation.x = -Math.PI / 2;
            flame.position.set(0, 0, 5 + index * 5);
            model.add(flame);
          }
        } else if (projectile.style === "arrow") {
          const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(1.25, 1.25, 27, 7),
            this.materials.wood
          );
          shaft.rotation.z = -Math.PI / 2;
          shaft.position.x = 1;
          shaft.castShadow = true;
          const head = new THREE.Mesh(
            new THREE.ConeGeometry(3.2, 8, 5),
            this.materials.metal
          );
          head.rotation.z = -Math.PI / 2;
          head.position.x = 18;
          const feathers = new THREE.Mesh(
            new THREE.ConeGeometry(3.2, 8, 4),
            projectile.side === "blue" ? this.materials.blue : this.materials.red
          );
          feathers.rotation.z = Math.PI / 2;
          feathers.position.x = -14;
          model.add(shaft, head, feathers);
        } else {
          const radius = 7;
          const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), this.materials.dark);
          ball.castShadow = true;
          model.add(ball);
          for (let index = 0; index < 4; index += 1) {
            const trail = new THREE.Mesh(
              new THREE.SphereGeometry(2.2 - index * 0.25, 7, 6),
              new THREE.MeshBasicMaterial({ color: index % 2 ? "#c8b994" : "#f0dfb8", transparent: true, opacity: 0.42 - index * 0.07, depthWrite: false })
            );
            trail.position.x = -11 - index * 7;
            model.add(trail);
          }
        }
        if (model.fireball) {
          const rig = model.fireball;
          model.add(rig.aura, rig.core, ...rig.flames, ...rig.trail);
        }
        this.scene.add(model);
        this.projectileModels.set(projectile.id, model);
      }
      model.position.set(projectile.x - HALF_WIDTH,
        projectile.style === "fireball" ? 43 : projectile.style === "fire" ? 47 : projectile.style === "cannon" ? 29 : 24,
        projectile.y - HALF_HEIGHT);
      if (projectile.style === "fire") {
        const pulse = 0.92 + Math.sin(projectile.age * 42) * 0.12;
        model.scale.set(pulse, 0.9 + Math.sin(projectile.age * 31) * 0.12, 0.9 + Math.cos(projectile.age * 37) * 0.1);
        model.rotation.y = Math.atan2(projectile.targetX - projectile.startX, projectile.targetY - projectile.startY);
        model.children.slice(2).forEach((flame, index) => {
          flame.rotation.z = Math.sin(projectile.age * 34 + index * 2.1) * 0.16;
          flame.scale.setScalar(0.86 + Math.sin(projectile.age * 39 + index) * 0.16);
        });
      }
      if (projectile.style === "fireball" && model.fireball) {
        const rig = model.fireball;
        const angle = Math.atan2(projectile.targetX - projectile.startX, projectile.targetY - projectile.startY);
        model.rotation.y = angle;
        const pulse = 1 + Math.sin(projectile.age * 27) * 0.055;
        rig.core.scale.setScalar(pulse);
        rig.aura.scale.setScalar(0.92 + Math.sin(projectile.age * 19) * 0.1);
        rig.flames.forEach((flame, index) => {
          flame.rotation.y = projectile.age * (index % 2 ? -1.8 : 1.5) + index * 2.1;
          flame.scale.y = 0.82 + Math.sin(projectile.age * 31 + index * 1.7) * 0.22;
        });
        rig.trail.forEach((particle, index) => {
          const phase = projectile.age * 15 + index * 2.4;
          particle.position.set(
            -10 - index * 5,
            Math.sin(phase) * (2.5 + index * 0.45),
            Math.cos(phase * 0.8) * (2 + index * 0.35)
          );
          const life = 1 - index / rig.trail.length;
          particle.scale.setScalar(life * (0.8 + Math.sin(phase) * 0.16));
        });
      }
    }
    this.removeMissing(this.projectileModels, active);
  }

  private createFireballProjectile(): FireballProjectileRig {
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(17, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#f04417", transparent: true, opacity: 0.2, depthWrite: false })
    );
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(9, 18, 14),
      new THREE.MeshStandardMaterial({ color: "#ff9a25", emissive: "#ff4b12", emissiveIntensity: 2.8, roughness: 0.35 })
    );
    core.castShadow = true;
    const flameMaterial = new THREE.MeshBasicMaterial({
      color: "#ff5a16", transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false
    });
    const hotFlameMaterial = new THREE.MeshBasicMaterial({
      color: "#ffd15a", transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false
    });
    const flames: THREE.Mesh[] = [];
    for (let index = 0; index < 7; index += 1) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(index % 3 === 0 ? 4.4 : 3.2, 17 + (index % 3) * 3, 7),
        index % 3 === 0 ? hotFlameMaterial : flameMaterial
      );
      flame.position.set(-3, 0, 0);
      flame.rotation.z = Math.PI / 2;
      flame.rotation.y = index * 2.399;
      flame.castShadow = false;
      flames.push(flame);
    }
    const trail: THREE.Mesh[] = [];
    for (let index = 0; index < 8; index += 1) {
      const particle = new THREE.Mesh(
        new THREE.SphereGeometry(1.8 + (index % 3) * 0.65, 7, 6),
        new THREE.MeshBasicMaterial({
          color: index % 2 ? "#ff6a1c" : "#ffd36a",
          transparent: true,
          opacity: 0.82,
          depthWrite: false
        })
      );
      trail.push(particle);
    }
    return { aura, core, flames, trail };
  }

  private syncEffects(state: ReadonlyGameState): void {
    this.effects.sync(state);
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

  private resize(): void {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private animate = (): void => {
    this.frame = requestAnimationFrame(this.animate);
    const elapsed = this.clock.getElapsedTime();
    this.renderer.render(this.scene, this.camera);
    void elapsed;
  };
}
