import * as THREE from "three";

export interface FireballEffectRig { shockwave: THREE.Mesh; innerRing: THREE.Mesh; glow: THREE.Mesh; flames: THREE.Mesh[]; embers: THREE.Mesh[]; smoke: THREE.Mesh[]; }

export function createFireballExplosion(radius: number): FireballEffectRig {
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

export function updateFireballExplosion(rig: FireballEffectRig, progress: number, age: number): void {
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
