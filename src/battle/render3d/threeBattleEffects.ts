import * as THREE from "three";
import type { ReadonlyGameState } from "../../game/types";
import { FIELD_WIDTH, FIELD_HEIGHT } from "../../game/state";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

type ImpactStyle = "hit" | "death" | "slash" | "blunt" | "spin" | "arrow-impact" | "cannon-impact";
interface FireballEffectRig { shockwave: THREE.Mesh; innerRing: THREE.Mesh; glow: THREE.Mesh; flames: THREE.Mesh[]; embers: THREE.Mesh[]; smoke: THREE.Mesh[]; }
interface ArrowRainRig { ring: THREE.Mesh; arrows: THREE.Group[]; dust: THREE.Mesh[]; }
interface ZapBoltRig { segments: THREE.Mesh[]; }
interface ZapEffectRig { ring: THREE.Mesh; flash: THREE.Mesh; bolts: ZapBoltRig[]; sparks: THREE.Mesh[]; }
interface ImpactEffectRig { ring: THREE.Mesh; outerRing?: THREE.Mesh; flash: THREE.Mesh; particles: THREE.Mesh[]; dust: THREE.Mesh[]; radius: number; }
interface EffectModel extends THREE.Group { fireball?: FireballEffectRig; arrows?: ArrowRainRig; zap?: ZapEffectRig; impact?: ImpactEffectRig; impactStyle?: ImpactStyle; }

export class ThreeBattleEffects {
  private readonly effectModels = new Map<number, EffectModel>();

  public constructor(private readonly scene: THREE.Scene) {}

  public sync(state: ReadonlyGameState): void {
    const active = new Set<number>();
    for (const effect of state.effects) {
      active.add(effect.id);
      let model = this.effectModels.get(effect.id);
      if (!model) {
        model = new THREE.Group() as EffectModel;
        if (effect.style === "fireball") {
          model.fireball = this.createFireballExplosion(effect.radius);
          const rig = model.fireball;
          model.add(rig.shockwave, rig.innerRing, rig.glow, ...rig.flames, ...rig.embers, ...rig.smoke);
        } else if (effect.style === "arrows") {
          model.arrows = this.createArrowRain(effect.radius);
          model.add(model.arrows.ring, ...model.arrows.arrows, ...model.arrows.dust);
        } else if (effect.style === "zap") {
          model.zap = this.createZapEffect(effect.radius);
          model.add(model.zap.ring, model.zap.flash, ...model.zap.bolts.flatMap(bolt => bolt.segments), ...model.zap.sparks);
        } else if (effect.style === "hit" || effect.style === "death" || effect.style === "slash" || effect.style === "blunt" || effect.style === "spin" || effect.style === "arrow-impact" || effect.style === "cannon-impact") {
          model.impactStyle = effect.style;
          model.impact = this.createImpactEffect(effect.radius, effect.style === "death", effect.style);
          model.add(model.impact.ring, ...(model.impact.outerRing ? [model.impact.outerRing] : []),
            model.impact.flash, ...model.impact.particles, ...model.impact.dust);
        } else {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(Math.max(3, effect.radius * 0.72), 1.8, 6, 32),
            new THREE.MeshBasicMaterial({
              color: effect.side === "red" ? "#e58a70" : "#79b8df",
              transparent: true,
              opacity: 0.7
            })
          );
          ring.rotation.x = -Math.PI / 2;
          model.add(ring);
        }
        this.scene.add(model);
        this.effectModels.set(effect.id, model);
      }
      model.position.set(effect.x - HALF_WIDTH, 9, effect.y - HALF_HEIGHT);
      const progress = Math.min(1, effect.age / effect.lifetime);
      if (effect.style === "fireball" && model.fireball) {
        this.updateFireballExplosion(model.fireball, progress, effect.age);
      } else if (effect.style === "arrows" && model.arrows) {
        this.updateArrowRain(model.arrows, effect.age, effect.lifetime);
      } else if (effect.style === "zap" && model.zap) {
        this.updateZapEffect(model.zap, effect.age, effect.lifetime);
      } else if (model.impact && model.impactStyle) {
        this.updateImpactEffect(model.impact, effect.age, effect.lifetime, model.impactStyle);
      } else {
        const ring = model.children[0] as THREE.Mesh;
        ring.scale.setScalar(0.55 + progress * 0.9);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.72 * (1 - progress);
      }
    }
    this.removeMissing(active);
  }

  private createImpactEffect(radius: number, death: boolean, style: "hit" | "death" | "slash" | "blunt" | "spin" | "arrow-impact" | "cannon-impact" = death ? "death" : "hit"): ImpactEffectRig {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.68, death ? 2.5 : 1.55, 7, 40),
      new THREE.MeshBasicMaterial({
        color: style === "slash" ? "#d9f1ff" : style === "spin" ? "#ffbd55" : style === "blunt" || style === "cannon-impact" ? "#d8bd8c" : death ? "#f4c77d" : "#fff0b8",
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;

    const outerRing = style === "cannon-impact"
      ? new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.9, 1.05, 6, 40),
        new THREE.MeshBasicMaterial({ color: "#eee0c4", transparent: true, opacity: 0.72, depthWrite: false })
      )
      : undefined;
    if (outerRing) outerRing.rotation.x = -Math.PI / 2;

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(radius * (death ? 0.34 : 0.24), 12, 10),
      new THREE.MeshBasicMaterial({
        color: style === "slash" ? "#ffffff" : style === "spin" ? "#ffd27a" : style === "blunt" || style === "cannon-impact" || style === "arrow-impact" ? "#e7d1a7" : death ? "#ffe0a0" : "#ffffff",
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      })
    );
    flash.position.y = death ? 12 : 18;

    const particles: THREE.Mesh[] = [];
    const count = death ? 12 : style === "cannon-impact" ? 12 : 9;
    const dust: THREE.Mesh[] = [];
    if (style === "cannon-impact") {
      for (let index = 0; index < 7; index += 1) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(1, 9, 7),
          new THREE.MeshBasicMaterial({ color: index % 2 ? "#a99b82" : "#d1c1a2", transparent: true, opacity: 0.36, depthWrite: false })
        );
        const angle = index / 7 * Math.PI * 2;
        puff.position.set(Math.cos(angle) * radius * 0.16, 5 + (index % 3) * 2, Math.sin(angle) * radius * 0.16);
        dust.push(puff);
      }
    }
    for (let index = 0; index < count; index += 1) {
      const geometry = death
        ? new THREE.TetrahedronGeometry(3.2 + (index % 3) * 1.1, 0)
        : new THREE.OctahedronGeometry(2.1 + (index % 3) * 0.7, 0);
      const particle = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({
          color: death
            ? (index % 3 === 0 ? "#ffe1a1" : "#d8d7cb")
            : style === "cannon-impact"
              ? (index % 3 === 0 ? "#f3dfb7" : "#8c806c")
              : (style === "slash" ? (index % 2 === 0 ? "#ffffff" : "#b8e8ff") : style === "spin" ? "#ffcf70" : style === "blunt" || style === "arrow-impact" ? "#d9c49b" : (index % 3 === 0 ? "#ffffff" : "#f2c96f")),
          transparent: true,
          opacity: 0.95,
          depthWrite: false
        })
      );
      const angle = index / count * Math.PI * 2;
      particle.position.set(Math.cos(angle) * radius * 0.12, 10, Math.sin(angle) * radius * 0.12);
      particles.push(particle);
    }

    return { ring, outerRing, flash, particles, dust, radius };
  }

  private updateImpactEffect(
    rig: ImpactEffectRig,
    age: number,
    lifetime: number,
    style: NonNullable<EffectModel["impactStyle"]>
  ): void {
    const death = style === "death";
    const progress = Math.min(1, age / lifetime);
    const fade = Math.max(0, 1 - progress);
    if (style === "cannon-impact") {
      const impactPulse = Math.max(0, 1 - progress * 4.2);
      rig.ring.scale.setScalar(0.38 + progress * 1.55);
      (rig.ring.material as THREE.MeshBasicMaterial).opacity = 0.96 * fade;
      if (rig.outerRing) {
        rig.outerRing.scale.setScalar(0.24 + progress * 1.9);
        (rig.outerRing.material as THREE.MeshBasicMaterial).opacity = 0.7 * Math.max(0, 1 - progress * 1.45);
      }
      rig.flash.scale.setScalar(0.2 + impactPulse * 1.05 + progress * 0.22);
      (rig.flash.material as THREE.MeshBasicMaterial).opacity = 0.96 * impactPulse;
      rig.particles.forEach((particle, index) => {
        const angle = index / rig.particles.length * Math.PI * 2 + 0.15;
        const distance = 0.12 + progress * (0.7 + (index % 3) * 0.12);
        particle.position.set(
          Math.cos(angle) * rig.radius * distance,
          12 + progress * (22 + (index % 4) * 5) - progress * progress * 12,
          Math.sin(angle) * rig.radius * distance
        );
        particle.rotation.set(progress * (index + 4), progress * (index + 2), progress * (index + 5));
        particle.scale.setScalar((1 - progress) * (0.9 + (index % 3) * 0.14));
        (particle.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
      });
      rig.dust.forEach((puff, index) => {
        const angle = index / rig.dust.length * Math.PI * 2;
        const spread = 0.2 + progress * 0.9;
        puff.position.set(
          Math.cos(angle) * rig.radius * spread,
          4 + progress * (12 + (index % 3) * 3),
          Math.sin(angle) * rig.radius * spread
        );
        puff.scale.set(7 + progress * 13, 4 + progress * 7, 7 + progress * 13);
        (puff.material as THREE.MeshBasicMaterial).opacity = 0.34 * fade;
      });
      return;
    }

    rig.ring.scale.setScalar(0.58 + progress * (death ? 1.25 : 0.95));
    (rig.ring.material as THREE.MeshBasicMaterial).opacity = (death ? 0.86 : 0.92) * fade;
    const flashFade = death ? Math.max(0, 1 - progress * 2.8) : Math.max(0, 1 - progress * 6);
    rig.flash.scale.setScalar((death ? 0.45 : 0.35) + progress * (death ? 1.2 : 0.85));
    (rig.flash.material as THREE.MeshBasicMaterial).opacity = (death ? 0.82 : 0.9) * flashFade;

    rig.particles.forEach((particle, index) => {
      const angle = index / rig.particles.length * Math.PI * 2 + 0.2;
      const distance = (death ? 0.18 + progress * 0.78 : 0.12 + progress * 0.48)
        * (death ? 1 : 0.82 + (index % 3) * 0.12);
      particle.position.set(
        Math.cos(angle) * rig.radius * distance,
        (death ? 9 : 15) + progress * (death ? 30 : 17) - progress * progress * (death ? 16 : 9),
        Math.sin(angle) * rig.radius * distance
      );
      particle.rotation.set(progress * (index + 2), progress * (index + 1.5), progress * (index + 3));
      particle.scale.setScalar(fade * (death ? 1 : 0.82));
      (particle.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;
    });
  }

  private createZapEffect(radius: number): ZapEffectRig {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.72, Math.max(1.2, radius * 0.018), 7, 48),
      new THREE.MeshBasicMaterial({ color: "#77dfff", transparent: true, opacity: 0.72, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(12, radius * 0.24), 16, 12),
      new THREE.MeshBasicMaterial({ color: "#d9f8ff", transparent: true, opacity: 0.92, depthWrite: false })
    );
    flash.position.y = 17;

    const bolts: ZapBoltRig[] = [];
    const makeBolt = (points: THREE.Vector3[], width: number): void => {
      const segments: THREE.Mesh[] = [];
      for (let index = 0; index < points.length - 1; index += 1) {
        const segment = new THREE.Mesh(
          new THREE.CylinderGeometry(1, 1, 1, 5),
          new THREE.MeshBasicMaterial({
            color: index % 2 === 0 ? "#e8fcff" : "#69dfff",
            transparent: true,
            opacity: 0.98,
            depthWrite: false
          })
        );
        const start = points[index];
        const end = points[index + 1];
        const direction = end.clone().sub(start);
        segment.position.copy(start).add(end).multiplyScalar(0.5);
        segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
        segment.scale.set(width, direction.length(), width);
        segments.push(segment);
      }
      bolts.push({ segments });
    };

    const mainPoints: THREE.Vector3[] = [];
    for (let index = 0; index <= 6; index += 1) {
      const t = index / 6;
      mainPoints.push(new THREE.Vector3(
        (Math.sin(index * 8.17) * 0.5 + Math.cos(index * 3.1) * 0.5) * radius * 0.11,
        164 - t * 145,
        (Math.cos(index * 5.73) * 0.5 + Math.sin(index * 2.7) * 0.5) * radius * 0.11
      ));
    }
    makeBolt(mainPoints, 2.8);

    for (let branch = 0; branch < 5; branch += 1) {
      const angle = branch / 5 * Math.PI * 2 + 0.32;
      const start = mainPoints[2 + branch % 3].clone();
      const distance = radius * (0.34 + (branch % 2) * 0.12);
      const end = new THREE.Vector3(Math.cos(angle) * distance, 5, Math.sin(angle) * distance);
      const middle = start.clone().lerp(end, 0.52);
      middle.x += Math.cos(angle + 1.1) * radius * 0.1;
      middle.z += Math.sin(angle + 1.1) * radius * 0.1;
      makeBolt([start, middle, end], 1.65);
    }

    const sparks: THREE.Mesh[] = [];
    for (let index = 0; index < 14; index += 1) {
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(1.8 + (index % 3) * 0.65, 7, 6),
        new THREE.MeshBasicMaterial({
          color: index % 3 === 0 ? "#ffffff" : "#74dcff",
          transparent: true,
          opacity: 0.95,
          depthWrite: false
        })
      );
      const angle = index * 2.399963;
      const distance = radius * (0.16 + (index % 4) * 0.09);
      spark.position.set(Math.cos(angle) * distance, 5 + (index % 3) * 4, Math.sin(angle) * distance);
      sparks.push(spark);
    }

    return { ring, flash, bolts, sparks };
  }

  private updateZapEffect(rig: ZapEffectRig, age: number, lifetime: number): void {
    const fade = Math.max(0, 1 - age / lifetime);
    const strike = Math.min(1, age / 0.075);
    const flicker = 0.68 + Math.abs(Math.sin(age * 83)) * 0.32;
    rig.ring.scale.setScalar(0.62 + Math.min(1, age / 0.22) * 0.62);
    (rig.ring.material as THREE.MeshBasicMaterial).opacity = 0.68 * fade * flicker;
    rig.flash.scale.setScalar((0.18 + strike * 0.82) * (0.82 + Math.sin(age * 54) * 0.18));
    (rig.flash.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade * (age < 0.16 ? 1 : 0.35);
    rig.bolts.forEach((bolt, boltIndex) => {
      bolt.segments.forEach((segment, segmentIndex) => {
        const material = segment.material as THREE.MeshBasicMaterial;
        const pulse = 0.55 + Math.abs(Math.sin(age * 91 + boltIndex * 2.7 + segmentIndex * 1.9)) * 0.45;
        material.opacity = 0.96 * fade * pulse;
        segment.visible = age < 0.28 || pulse > 0.76;
      });
    });
    rig.sparks.forEach((spark, index) => {
      const phase = age * 24 + index * 1.73;
      const material = spark.material as THREE.MeshBasicMaterial;
      material.opacity = 0.9 * fade * Math.max(0, Math.sin(phase) * 0.5 + 0.5);
      spark.scale.setScalar((0.55 + Math.abs(Math.sin(phase * 1.4)) * 1.25) * fade);
      spark.position.y = 5 + Math.max(0, age - 0.08) * (18 + index % 4 * 4);
    });
  }

  private createArrowRain(radius: number): ArrowRainRig {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.72, 1.35, 6, 48),
      new THREE.MeshBasicMaterial({ color: "#e9d8aa", transparent: true, opacity: 0.55, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;

    const shaftMaterial = new THREE.MeshStandardMaterial({ color: "#8d6238", roughness: 0.78 });
    const metalMaterial = new THREE.MeshStandardMaterial({ color: "#c6d0d4", metalness: 0.72, roughness: 0.3 });
    const featherMaterial = new THREE.MeshStandardMaterial({ color: "#d8c9a8", roughness: 0.85 });
    const arrows: THREE.Group[] = [];
    const dust: THREE.Mesh[] = [];
    const count = 18;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let index = 0; index < count; index += 1) {
      const angle = index * goldenAngle;
      const distance = radius * 0.82 * Math.sqrt((index + 0.5) / count);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      const arrow = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 31, 6), shaftMaterial);
      shaft.castShadow = true;
      arrow.add(shaft);

      const head = new THREE.Mesh(new THREE.ConeGeometry(4.1, 9, 6), metalMaterial);
      head.rotation.z = Math.PI;
      head.position.y = -19;
      head.castShadow = true;
      arrow.add(head);

      for (let featherIndex = 0; featherIndex < 3; featherIndex += 1) {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8, 4.2), featherMaterial);
        feather.position.set(0, 13, 0);
        feather.rotation.y = featherIndex * Math.PI / 3;
        arrow.add(feather);
      }
      arrow.position.set(x, 120, z);
      arrow.rotation.z = ((index % 5) - 2) * 0.035;
      arrows.push(arrow);

      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(1, 8, 6),
        new THREE.MeshBasicMaterial({ color: "#c9bda8", transparent: true, opacity: 0, depthWrite: false })
      );
      puff.position.set(x, 3, z);
      dust.push(puff);
    }

    return { ring, arrows, dust };
  }

  private updateArrowRain(rig: ArrowRainRig, age: number, lifetime: number): void {
    const fade = Math.max(0, 1 - age / lifetime);
    rig.ring.scale.setScalar(0.72 + Math.min(1, age / 0.32) * 0.42);
    (rig.ring.material as THREE.MeshBasicMaterial).opacity = 0.52 * fade;

    rig.arrows.forEach((arrow, index) => {
      const start = index / rig.arrows.length * 0.36;
      const flight = Math.max(0, Math.min(1, (age - start) / 0.2));
      const eased = 1 - Math.pow(1 - flight, 2);
      arrow.position.y = flight < 1 ? 120 - eased * 97 : 23;
      arrow.rotation.x = flight < 1 ? Math.sin(age * 28 + index) * 0.035 : 0;
      arrow.rotation.z = flight < 1 ? ((index % 5) - 2) * 0.035 : ((index % 3) - 1) * 0.025;
      arrow.visible = age >= start;
      arrow.scale.setScalar(flight < 1 ? 1 : Math.max(0.78, 1 - Math.max(0, age - start - 0.2) * 0.12));

      const impactAge = age - start - 0.2;
      const puff = rig.dust[index];
      if (impactAge >= 0) {
        const puffProgress = Math.min(1, impactAge / 0.24);
        puff.scale.set(3 + puffProgress * 8, 1.5 + puffProgress * 2.5, 3 + puffProgress * 8);
        (puff.material as THREE.MeshBasicMaterial).opacity = 0.34 * (1 - puffProgress) * fade;
      } else {
        puff.scale.setScalar(0.001);
        (puff.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    });
  }

  private createFireballExplosion(radius: number): FireballEffectRig {
    const shockwave = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.58, Math.max(2, radius * 0.035), 8, 64),
      new THREE.MeshBasicMaterial({ color: "#ffd16a", transparent: true, opacity: 0.9, depthWrite: false })
    );
    shockwave.rotation.x = -Math.PI / 2;
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.42, Math.max(1.5, radius * 0.018), 6, 64),
      new THREE.MeshBasicMaterial({ color: "#ff641e", transparent: true, opacity: 0.78, depthWrite: false })
    );
    innerRing.rotation.x = -Math.PI / 2;
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.42, 20, 14),
      new THREE.MeshBasicMaterial({ color: "#ff6a1b", transparent: true, opacity: 0.72, depthWrite: false })
    );
    glow.position.y = 16;
    const flames: THREE.Mesh[] = [];
    for (let index = 0; index < 16; index += 1) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(radius * (index % 4 === 0 ? 0.105 : 0.075), radius * (0.58 + (index % 3) * 0.12), 7),
        new THREE.MeshBasicMaterial({
          color: index % 4 === 0 ? "#ffd05a" : index % 2 === 0 ? "#ff8a20" : "#e83d18",
          transparent: true,
          opacity: 0.94,
          depthWrite: false
        })
      );
      const angle = index / 16 * Math.PI * 2;
      const direction = new THREE.Vector3(Math.cos(angle), 0.12, Math.sin(angle)).normalize();
      flame.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      flame.position.set(Math.cos(angle) * radius * 0.16, 11, Math.sin(angle) * radius * 0.16);
      flames.push(flame);
    }
    const embers: THREE.Mesh[] = [];
    for (let index = 0; index < 24; index += 1) {
      const ember = new THREE.Mesh(
        new THREE.SphereGeometry(1.7 + (index % 3) * 0.7, 7, 6),
        new THREE.MeshBasicMaterial({
          color: index % 3 === 0 ? "#fff0a3" : "#ff7a22",
          transparent: true,
          opacity: 0.95,
          depthWrite: false
        })
      );
      embers.push(ember);
    }
    const smoke: THREE.Mesh[] = [];
    for (let index = 0; index < 9; index += 1) {
      const cloud = new THREE.Mesh(
        new THREE.SphereGeometry(1, 9, 7),
        new THREE.MeshStandardMaterial({ color: "#4d4038", transparent: true, opacity: 0.26, roughness: 1, depthWrite: false })
      );
      smoke.push(cloud);
    }
    return { shockwave, innerRing, glow, flames, embers, smoke };
  }

  private updateFireballExplosion(rig: FireballEffectRig, progress: number, age: number): void {
    const expansion = 1 - Math.pow(1 - progress, 3);
    const fade = Math.pow(1 - progress, 1.15);
    rig.shockwave.scale.setScalar(0.35 + expansion * 1.42);
    rig.innerRing.scale.setScalar(0.25 + expansion * 1.08);
    (rig.shockwave.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
    (rig.innerRing.material as THREE.MeshBasicMaterial).opacity = 0.7 * fade;
    rig.glow.scale.setScalar(0.55 + expansion * 0.82);
    (rig.glow.material as THREE.MeshBasicMaterial).opacity = 0.62 * fade;
    rig.flames.forEach((flame, index) => {
      const pulse = 0.86 + Math.sin(age * 25 + index * 1.9) * 0.14;
      flame.scale.set(0.72 + expansion * 0.28, (0.5 + (1 - progress) * 0.75) * pulse, 0.72 + expansion * 0.28);
      (flame.material as THREE.MeshBasicMaterial).opacity = 0.94 * fade;
    });
    rig.embers.forEach((ember, index) => {
      const angle = index * 2.399963;
      const distance = (18 + (index % 6) * 7) * expansion;
      ember.position.set(
        Math.cos(angle) * distance,
        8 + progress * (34 + (index % 5) * 8),
        Math.sin(angle) * distance
      );
      ember.scale.setScalar((1 - progress) * (0.72 + (index % 3) * 0.22));
      (ember.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
    });
    rig.smoke.forEach((cloud, index) => {
      const angle = index * 2.399963 + 0.4;
      const distance = (12 + (index % 4) * 8) * expansion;
      cloud.position.set(
        Math.cos(angle) * distance,
        15 + progress * (28 + (index % 3) * 9),
        Math.sin(angle) * distance
      );
      cloud.scale.set(9 + progress * 15, 7 + progress * 13, 9 + progress * 15);
      (cloud.material as THREE.MeshStandardMaterial).opacity = 0.24 * fade;
    });
  }

  private removeMissing(active: Set<number>): void {
    for (const [id, model] of this.effectModels) {
      if (active.has(id)) continue;
      this.scene.remove(model);
      model.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) material.dispose();
      });
      this.effectModels.delete(id);
    }
  }
}
