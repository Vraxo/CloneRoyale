import * as THREE from "three";
import type { ReadonlyGameState } from "../../game/types";
import { FIELD_WIDTH, FIELD_HEIGHT } from "../../game/state";
import { createImpactEffect, updateImpactEffect, type ImpactEffectRig, type ImpactStyle } from "./battleImpactEffects";
import { createZapEffect, updateZapEffect, type ZapEffectRig } from "./battleZapEffects";
import { createArrowRain, updateArrowRain, type ArrowRainRig } from "./battleArrowRainEffects";
import { createFireballExplosion, updateFireballExplosion, type FireballEffectRig } from "./battleFireballEffects";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;

type ImpactStyle = "hit" | "death" | "slash" | "blunt" | "spin" | "arrow-impact" | "cannon-impact";
interface FireballEffectRig { shockwave: THREE.Mesh; innerRing: THREE.Mesh; glow: THREE.Mesh; flames: THREE.Mesh[]; embers: THREE.Mesh[]; smoke: THREE.Mesh[]; }
interface ArrowRainRig { ring: THREE.Mesh; arrows: THREE.Group[]; dust: THREE.Mesh[]; }
interface ZapBoltRig { segments: THREE.Mesh[]; }
interface ZapEffectRig { ring: THREE.Mesh; flash: THREE.Mesh; bolts: ZapBoltRig[]; sparks: THREE.Mesh[]; }
interface ImpactEffectRig { ring: THREE.Mesh; outerRing?: THREE.Mesh; flash: THREE.Mesh; particles: THREE.Mesh[]; dust: THREE.Mesh[]; radius: number; }
interface EffectModel extends THREE.Group { fireball?: FireballEffectRig; arrows?: ArrowRainRig; zap?: ZapEffectRig; impact?: ImpactEffectRig; impactStyle?: ImpactStyle; }

export class BattleEffects {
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
          model.fireball = createFireballExplosion(effect.radius);
          const rig = model.fireball;
          model.add(rig.shockwave, rig.innerRing, rig.glow, ...rig.flames, ...rig.embers, ...rig.smoke);
        } else if (effect.style === "arrows") {
          model.arrows = createArrowRain(effect.radius);
          model.add(model.arrows.ring, ...model.arrows.arrows, ...model.arrows.dust);
        } else if (effect.style === "zap") {
          model.zap = createZapEffect(effect.radius);
          model.add(model.zap.ring, model.zap.flash, ...model.zap.bolts.flatMap(bolt => bolt.segments), ...model.zap.sparks);
        } else if (effect.style === "hit" || effect.style === "death" || effect.style === "slash" || effect.style === "blunt" || effect.style === "spin" || effect.style === "arrow-impact" || effect.style === "cannon-impact") {
          model.impactStyle = effect.style;
          model.impact = createImpactEffect(effect.radius, effect.style === "death", effect.style);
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
        updateFireballExplosion(model.fireball, progress, effect.age);
      } else if (effect.style === "arrows" && model.arrows) {
        updateArrowRain(model.arrows, effect.age, effect.lifetime);
      } else if (effect.style === "zap" && model.zap) {
        updateZapEffect(model.zap, effect.age, effect.lifetime);
      } else if (model.impact && model.impactStyle) {
        updateImpactEffect(model.impact, effect.age, effect.lifetime, model.impactStyle);
      } else {
        const ring = model.children[0] as THREE.Mesh;
        ring.scale.setScalar(0.55 + progress * 0.9);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.72 * (1 - progress);
      }
    }
    this.removeMissing(active);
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
