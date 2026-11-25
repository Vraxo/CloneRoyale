import * as THREE from "three";
import { BattleEffects } from "./battleEffects";
import { BattleUnitFactory } from "./battleUnitFactory";
import { BattleUnitRenderer } from "./battleUnitRenderer";
import { BattleProjectileRenderer } from "./battleProjectileRenderer";
import { BattleArena } from "./battleArena";
import type { CardId, GameEvent, ReadonlyGameState, Side } from "../../game/types";
import { cardById } from "../../game/cards";
import { FIELD_HEIGHT, FIELD_WIDTH, directionFor } from "../../game/state";
import { getFormationOffsets } from "../../game/formation";
import { spellPreviewColor } from "./projectilePresentation";

const HALF_WIDTH = FIELD_WIDTH / 2;
const HALF_HEIGHT = FIELD_HEIGHT / 2;
const CAMERA_DISTANCE = 1680;
const CAMERA_TILT = THREE.MathUtils.degToRad(80);
export class BattleScene {
  public readonly canvas = document.createElement("canvas");
  private readonly scene = new THREE.Scene();
  private readonly effects = new BattleEffects(this.scene);
  private readonly camera = new THREE.PerspectiveCamera(34, FIELD_WIDTH / FIELD_HEIGHT, 1, 2600);
  private readonly renderer = new THREE.WebGLRenderer({
    canvas: this.canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  private arena!: BattleArena;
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
  private readonly projectileRenderer = new BattleProjectileRenderer(this.scene, this.materials);
  private readonly unitFactory = new BattleUnitFactory(this.materials);
  private readonly unitRenderer = new BattleUnitRenderer(this.scene, this.unitFactory, this.materials);
  private readonly resizeObserver: ResizeObserver;
  private frame = 0;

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
    this.arena = new BattleArena(this.scene, this.materials);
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
    this.renderer.render(this.scene, this.camera);
  };
}
