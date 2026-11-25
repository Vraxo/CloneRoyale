import * as THREE from "three";
import type { GameEvent } from "../../game/types";
import type { Unit, UnitType } from "../../game/types/Unit";
import type { BattleMaterials, UnitRig } from "./battleUnitFactory";
import { BattleUnitFactory } from "./battleUnitFactory";
import { FIELD_HEIGHT, FIELD_WIDTH } from "../../game/state";
import { unitRenderIdentity } from "./renderIdentity";
import { UnitAnimationState } from "./unitAnimationState";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

export class BattleUnitRenderer {
  private readonly unitModels = new Map<number, UnitRig>();
  private readonly unitModelIdentities = new Map<number, string>();
  private readonly animations = new UnitAnimationState();

  public constructor(
    private readonly scene: THREE.Scene,
    private readonly unitFactory: BattleUnitFactory,
    private readonly materials: BattleMaterials
  ) {}

  public createPreparationModels(types: readonly UnitType[]): UnitRig[] {
    const rigs: UnitRig[] = [];

    for (const type of types) {
      for (const side of ["blue", "red"] as const) {
        const rig = this.unitFactory.create({
          type,
          side,
          kind: type === "cannon" ? "building" : "troop"
        });
        this.scene.add(rig.root);
        rigs.push(rig);
      }
    }

    return rigs;
  }

  public disposePreparationModels(rigs: readonly UnitRig[]): void {
    for (const rig of rigs) this.disposeRig(rig);
  }

  public consumeEvents(events: readonly GameEvent[], time: number): void {
    this.animations.consume(events, time);
  }

  public resetAnimations(): void {
    this.animations.reset();
  }

  public sync(units: readonly Unit[], time: number): void {
    this.animations.sync(units, time);
    const active = new Set<number>();
    for (const unit of units) {
      active.add(unit.id);
      const identity = unitRenderIdentity(unit);
      let rig = this.unitModels.get(unit.id);
      if (rig && this.unitModelIdentities.get(unit.id) !== identity) {
        this.disposeRig(rig);
        this.unitModels.delete(unit.id);
        this.unitModelIdentities.delete(unit.id);
        rig = undefined;
      }
      if (!rig) {
        rig = this.unitFactory.create(unit);
        this.unitModels.set(unit.id, rig);
        this.unitModelIdentities.set(unit.id, identity);
        this.scene.add(rig.root);
      }

      const root = rig.root;
      const moving = unit.kind === "troop" && this.animations.isMoving(unit, time);
      const airborne = unit.kind === "troop" && unit.movement.isAir;
      const animationOffset = this.animations.animationOffset(unit.id);
      const attackAnim = this.animations.attackRemaining(unit.id, time);
      const phase = time * (moving ? 11 : 2.2) + animationOffset;
      const stride = moving ? Math.sin(phase) * 0.62 : Math.sin(phase) * 0.025;
      const attackProgress = attackAnim > 0
        ? 1 - attackAnim / 0.32
        : 0;
      // Simulation damage is applied on this tick, so the weapon begins at its contact pose
      // and follows through during the remaining animation instead of swinging after damage.
      const attackSwing = attackAnim > 0
        ? Math.pow(Math.max(0, 1 - attackProgress), 0.72) * 1.1
        : 0;

      root.position.set(
        unit.transform.x - HALF_WIDTH,
        airborne ? 39 + Math.sin(time * 5 + animationOffset) * 4 : 5,
        unit.transform.y - HALF_HEIGHT
      );
      const spinProgress = attackAnim > 0
        ? 1 - attackAnim / 0.32
        : 0;
      const spin = unit.type === "valkyrie" && attackAnim > 0
        ? (0.25 + spinProgress * 0.75) * Math.PI * 2
        : 0;
      // Simulation facing is an angle in the game XY plane; convert its direction
      // vector to Three.js yaw for models whose forward axis is local -Z.
      const facing = unit.transform.facing;
      root.rotation.y = Math.atan2(-Math.cos(facing), -Math.sin(facing)) + spin;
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
        const flap = Math.sin(time * 10 + animationOffset) * 0.48;
        rig.wings.forEach((wing, index) => {
          wing.rotation.z = (index === 0 ? -1 : 1) * (0.18 + flap);
          wing.rotation.x = Math.sin(time * 5 + index) * 0.12;
        });
        if (rig.weapon) {
          const firing = attackAnim > 0;
          rig.weapon.visible = firing;
          if (firing) {
            const pulse = 0.78 + attackSwing * 0.32 + Math.sin(time * 48) * 0.06;
            rig.weapon.scale.set(0.82 + attackSwing * 0.22, pulse, pulse);
            rig.weapon.rotation.x = -0.035 + Math.sin(time * 31) * 0.025;
          }
        }
      }

      if (unit.type === "cannon" && rig.weapon) {
        const firing = attackAnim > 0;
        const recoil = firing
          ? (1 - attackProgress) * Math.exp(-attackProgress * 7.5)
          : 0;
        rig.weapon.position.z = -5 + recoil * 7;
        rig.weapon.rotation.x = -recoil * 0.075;
        rig.weapon.rotation.y = Math.sin(time * 1.5 + animationOffset) * 0.04;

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
      this.disposeRig(rig);
      this.unitModels.delete(id);
      this.unitModelIdentities.delete(id);
    }
  }

  private disposeRig(rig: UnitRig): void {
    this.scene.remove(rig.root);
    rig.root.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!Object.values(this.materials).includes(material as never)) material.dispose();
      }
    });
  }
}
