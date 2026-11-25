import * as THREE from "three";
import type { Projectile } from "../../game/types/Projectile";
import type { BattleMaterials } from "./battleUnitFactory";
import { FIELD_HEIGHT, FIELD_WIDTH } from "../../game/state";
import { projectileRenderIdentity } from "./renderIdentity";
import { projectileVisualStyle } from "./projectilePresentation";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

interface FireballProjectileRig {
  aura: THREE.Mesh;
  core: THREE.Mesh;
  flames: THREE.Mesh[];
  trail: THREE.Mesh[];
}

interface ProjectileModel extends THREE.Group {
  fireball?: FireballProjectileRig;
}

export class BattleProjectileRenderer {
  private readonly projectileModels = new Map<number, ProjectileModel>();
  private readonly projectileModelIdentities = new Map<number, string>();

  public constructor(
    private readonly scene: THREE.Scene,
    private readonly materials: BattleMaterials
  ) {}

  public sync(projectiles: readonly Projectile[]): void {
    const active = new Set<number>();
    for (const projectile of projectiles) {
      active.add(projectile.id);
      const style = projectileVisualStyle(projectile.source);
      const identity = projectileRenderIdentity(projectile);
      let model = this.projectileModels.get(projectile.id);
      if (model && this.projectileModelIdentities.get(projectile.id) !== identity) {
        this.disposeModel(model);
        this.projectileModels.delete(projectile.id);
        this.projectileModelIdentities.delete(projectile.id);
        model = undefined;
      }
      if (!model) {
        model = new THREE.Group() as ProjectileModel;
        if (style === "fireball") {
          model.fireball = this.createFireballProjectile();
        } else if (style === "fire") {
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
        } else if (style === "arrow") {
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
        this.projectileModelIdentities.set(projectile.id, identity);
      }
      const progress = Math.min(1, projectile.age / projectile.duration);
      const x = projectile.startX + (projectile.targetX - projectile.startX) * progress;
      const y = projectile.startY + (projectile.targetY - projectile.startY) * progress;
      model.position.set(x - HALF_WIDTH,
        style === "fireball" ? 43 : style === "fire" ? 47 : style === "cannon" ? 29 : 24,
        y - HALF_HEIGHT);
      if (style === "arrow") {
        // Arrow geometry points along local +X; align it with the flight vector.
        model.rotation.y = Math.atan2(
          -(projectile.targetY - projectile.startY),
          projectile.targetX - projectile.startX
        );
      }
      if (style === "fire") {
        const pulse = 0.92 + Math.sin(projectile.age * 42) * 0.12;
        model.scale.set(pulse, 0.9 + Math.sin(projectile.age * 31) * 0.12, 0.9 + Math.cos(projectile.age * 37) * 0.1);
        model.rotation.y = Math.atan2(projectile.targetX - projectile.startX, projectile.targetY - projectile.startY);
        model.children.slice(2).forEach((flame, index) => {
          flame.rotation.z = Math.sin(projectile.age * 34 + index * 2.1) * 0.16;
          flame.scale.setScalar(0.86 + Math.sin(projectile.age * 39 + index) * 0.16);
        });
      }
      if (style === "fireball" && model.fireball) {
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
    this.removeMissing(active);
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

  private disposeModel(model: ProjectileModel): void {
    this.scene.remove(model);
    model.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!Object.values(this.materials).includes(material as never)) material.dispose();
      }
    });
  }

  private removeMissing(active: Set<number>): void {
    for (const [id, model] of this.projectileModels) {
      if (active.has(id)) continue;
      this.disposeModel(model);
      this.projectileModels.delete(id);
      this.projectileModelIdentities.delete(id);
    }
  }
}
