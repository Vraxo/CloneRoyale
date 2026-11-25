import * as THREE from "three";
import type { Unit } from "../../game/types";

export type UnitModelDescriptor = Pick<Unit, "type" | "kind">;

export interface BattleMaterials {
  blue: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  dragon: THREE.MeshStandardMaterial;
}

export interface UnitRig {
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

interface UnitBuildContext {
  root: THREE.Group; team: THREE.MeshStandardMaterial; darkTeam: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial;
  leftLeg: THREE.Group; rightLeg: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; wings: THREE.Group[];
  isBuilding: boolean;
  capsule: (parent: THREE.Object3D, radius: number, length: number, material: THREE.Material, x: number, y: number, z: number) => THREE.Mesh;
  sphere: (parent: THREE.Object3D, radius: number, material: THREE.Material, x: number, y: number, z: number) => THREE.Mesh;
  makeSword: (parent: THREE.Object3D, scale?: number) => THREE.Group;
}

export class BattleUnitFactory {
  public constructor(private readonly materials: BattleMaterials) {}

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

  public create(unit: UnitModelDescriptor & Pick<Unit, "side">): UnitRig {
    const root = new THREE.Group();
    const team = unit.side === "blue" ? this.materials.blue : this.materials.red;
    const darkTeam = unit.type === "cannon" || unit.type === "baby-dragon"
      ? this.materials.dark
      : unit.side === "blue"
        ? new THREE.MeshStandardMaterial({ color: "#28527b", roughness: 0.8 })
        : new THREE.MeshStandardMaterial({ color: "#793b38", roughness: 0.8 });
    const skin = this.materials.skin;
    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    const wings: THREE.Group[] = [];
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

    const context: UnitBuildContext = { root, team, darkTeam, skin, leftLeg, rightLeg, leftArm, rightArm, wings, isBuilding, capsule, sphere, makeSword };
    if (unit.type === "cannon") return this.createCannon(context);
    if (unit.type === "baby-dragon") return this.createBabyDragon(context);
    return this.createTroop(unit, context);
  }

  private createCannon(context: UnitBuildContext): UnitRig {
    const { root, team, leftLeg, rightLeg, leftArm, rightArm, wings } = context;
    let muzzleFlash: THREE.Group | null = null;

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

  private createBabyDragon(context: UnitBuildContext): UnitRig {
    const { root, wings, leftLeg, rightLeg, leftArm, rightArm, capsule, sphere } = context;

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

  private createTroop(unit: UnitModelDescriptor, context: UnitBuildContext): UnitRig {
    const { root, team, darkTeam, skin, leftLeg, rightLeg, leftArm, rightArm, wings, isBuilding, capsule, sphere, makeSword } = context;
    let weapon: THREE.Group | null = null;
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

}
