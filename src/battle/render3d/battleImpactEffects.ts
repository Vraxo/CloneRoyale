import * as THREE from "three";

export type ImpactStyle = "hit" | "death" | "slash" | "blunt" | "spin" | "arrow-impact" | "cannon-impact";
export interface ImpactEffectRig { ring: THREE.Mesh; outerRing?: THREE.Mesh; flash: THREE.Mesh; particles: THREE.Mesh[]; dust: THREE.Mesh[]; radius: number; }

export function createImpactEffect(radius: number, death: boolean, style: "hit" | "death" | "slash" | "blunt" | "spin" | "arrow-impact" | "cannon-impact" = death ? "death" : "hit"): ImpactEffectRig {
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

export function updateImpactEffect(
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
