import * as THREE from "three";
import { BattleEffects } from "./battleEffects";
import { BattleUnitFactory } from "./battleUnitFactory";
import { BattleUnitRenderer } from "./battleUnitRenderer";
import { BattleProjectileRenderer } from "./battleProjectileRenderer";
import { BattleArena } from "./battleArena";
import type { CardId, GameEvent, ReadonlyGameState, Side } from "../../game/types";
import { CARDS, cardById } from "../../game/cards";
import { FIELD_HEIGHT, FIELD_WIDTH, directionFor } from "../../game/state";
import { getFormationOffsets } from "../../game/formation";
import { spellPreviewColor } from "./projectilePresentation";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;
const CAMERA_DISTANCE = 1680;
const CAMERA_TILT = THREE.MathUtils.degToRad(80);
const isMobileDevice = window.matchMedia("(max-width: 760px)").matches
  || (window.innerWidth <= 1024 && window.matchMedia("(pointer: coarse)").matches);
const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
const isLowEndMobile = isMobileDevice
  && ((deviceMemory !== undefined && deviceMemory <= 4)
    || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4));
export class BattleScene {
  public readonly canvas = document.createElement("canvas");
  private readonly scene = new THREE.Scene();
  private readonly effects = new BattleEffects(this.scene);
  private readonly camera = new THREE.PerspectiveCamera(34, FIELD_WIDTH / FIELD_HEIGHT, 1, 2600);
  private readonly renderer = new THREE.WebGLRenderer({
    canvas: this.canvas,
    antialias: !isLowEndMobile,
    alpha: true,
    powerPreference: "high-performance"
  });
  private arena!: BattleArena;
  private readonly preview = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -8);
  private readonly materials = {
    grass: new THREE.MeshStandardMaterial({ color: "#7faf50", roughness: 1 }),
    grassLight: new THREE.MeshStandardMaterial({ color: "#94be69", roughness: 1 }),
    earth: new THREE.MeshStandardMaterial({ color: "#8b6845", roughness: 0.96 }),
    stone: new THREE.MeshStandardMaterial({ color: "#c8b997", roughness: 0.92 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: "#6c6658", roughness: 1 }),
    water: new THREE.MeshStandardMaterial({ color: "#36b4ce", roughness: 0.24, metalness: 0.06 }),
    wood: new THREE.MeshStandardMaterial({ color: "#926039", roughness: 0.9 }),
    blue: new THREE.MeshStandardMaterial({ color: "#4f9ad0", roughness: 0.72 }),
    red: new THREE.MeshStandardMaterial({ color: "#d65a48", roughness: 0.72 }),
    gold: new THREE.MeshStandardMaterial({ color: "#edc76d", metalness: 0.18, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ color: "#4d5146", roughness: 0.96 }),
    skin: new THREE.MeshStandardMaterial({ color: "#d9b58a", roughness: 0.86 }),
    metal: new THREE.MeshStandardMaterial({ color: "#aeb8bb", metalness: 0.62, roughness: 0.38 }),
    dragon: new THREE.MeshStandardMaterial({ color: "#6b9e69", roughness: 0.76 }),
    projectile: new THREE.MeshStandardMaterial({ color: "#f6b34b", emissive: "#b94d18", emissiveIntensity: 0.8 })
  };
  private readonly projectileRenderer = new BattleProjectileRenderer(this.scene, this.materials);
  private readonly unitFactory = new BattleUnitFactory(this.materials);
  private readonly unitRenderer = new BattleUnitRenderer(this.scene, this.unitFactory, this.materials);
  private readonly resizeObserver: ResizeObserver;
  private frame = 0;
  private active = false;
  private preparation: Promise<void> | null = null;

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
    // Near-vertical framing keeps lanes and troop formations easy to read.
    this.camera.position.set(0,
      Math.sin(CAMERA_TILT) * CAMERA_DISTANCE,
      Math.cos(CAMERA_TILT) * CAMERA_DISTANCE
    );
    this.camera.lookAt(0, 0, 0);
    const maxPixelRatio = isLowEndMobile ? 1 : isMobileDevice ? 1.25 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.scene.background = new THREE.Color("#b8d8d5");
    this.scene.fog = new THREE.Fog("#b8d8d5", 1450, 2850);
    this.scene.add(new THREE.HemisphereLight("#f0f8ff", "#617849", 1.55));
    const sun = new THREE.DirectionalLight("#fff0d7", 2.75);
    sun.position.set(-430, 850, 500);
    sun.castShadow = true;
    const shadowMapSize = isLowEndMobile ? 512 : isMobileDevice ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sun.shadow.camera.left = -430;
    sun.shadow.camera.right = 430;
    sun.shadow.camera.top = 620;
    sun.shadow.camera.bottom = -620;
    sun.shadow.normalBias = 0.028;
    sun.shadow.bias = -0.00012;
    sun.shadow.radius = isMobileDevice ? 2 : 4;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight("#a9d6f5", 0.7);
    fill.position.set(420, 380, -520);
    this.scene.add(fill);
    this.arena = new BattleArena(this.scene, this.materials);
    this.scene.add(this.preview);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
  }

  public prepare(): Promise<void> {
    if (this.preparation) return this.preparation;

    this.preparation = this.prepareScene().catch(error => {
      this.preparation = null;
      throw error;
    });
    return this.preparation;
  }

  private async prepareScene(): Promise<void> {
    this.resize();

    const unitModels = Object.values(CARDS).flatMap(card =>
      card.category === "spell"
        ? []
        : [{
            type: card.unit.identity.type,
            kind: card.category === "building" ? "building" as const : "troop" as const
          }]
    );
    const uniqueModels = [...new Map(
      unitModels.map(model => [model.type, model])
    ).values()];
    const preparationModels = this.unitRenderer.createPreparationModels(uniqueModels);

    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } finally {
      this.unitRenderer.disposePreparationModels(preparationModels);
    }
  }

  public setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;

    if (!active) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      return;
    }

    this.resize();
    this.frame = requestAnimationFrame(this.animate);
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
        new THREE.MeshBasicMaterial({ color: spellPreviewColor(card.id), transparent: true, opacity: 0.22, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(point.x - HALF_WIDTH, 9, point.y - HALF_HEIGHT);
      this.preview.add(ring);
      return;
    }
    const offsets = getFormationOffsets(card.count, card.unit.collision.radius, directionFor(side));
    for (const offset of offsets) {
      const x = point.x + offset.x;
      const y = point.y + offset.y;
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

  public consumeEvents(events: readonly GameEvent[], time: number): void {
    this.unitRenderer.consumeEvents(events, time);
  }

  public resetAnimations(): void {
    this.unitRenderer.resetAnimations();
  }

  public render(state: ReadonlyGameState): void {
    this.arena.syncTowers(state);
    this.unitRenderer.sync(state.units, state.time);
    this.projectileRenderer.sync(state.projectiles);
    this.effects.sync(state);
  }

  public destroy(): void {
    this.active = false;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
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

  private resize(): void {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private animate = (): void => {
    if (!this.active) {
      this.frame = 0;
      return;
    }

    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.animate);
  };
}
