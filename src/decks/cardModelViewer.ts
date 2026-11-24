import * as THREE from "three";
import { BattleUnitFactory } from "../battle/render3d/battleUnitFactory";
import type { BattleMaterials } from "../battle/render3d/battleUnitFactory";
import type { Unit, UnitType } from "../game/types";

export class CardModelViewer {
  public readonly canvas: HTMLCanvasElement;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 1, 1200);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly model = new THREE.Group();
  private readonly resizeObserver: ResizeObserver;
  private readonly materials: BattleMaterials;
  private readonly pointers = new Map<number, THREE.Vector2>();
  private frame = 0;
  private active = false;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pinchDistance = 0;
  private cameraDistance = 235;

  public constructor(private readonly host: HTMLElement, type: UnitType) {
    this.materials = {
      blue: new THREE.MeshStandardMaterial({ color: "#438bc4", roughness: 0.65 }),
      red: new THREE.MeshStandardMaterial({ color: "#c85e50", roughness: 0.65 }),
      gold: new THREE.MeshStandardMaterial({ color: "#e6c477", metalness: 0.25, roughness: 0.45 }),
      dark: new THREE.MeshStandardMaterial({ color: "#39423a", roughness: 0.92 }),
      skin: new THREE.MeshStandardMaterial({ color: "#d9b58a", roughness: 0.86 }),
      metal: new THREE.MeshStandardMaterial({ color: "#aeb8bb", metalness: 0.62, roughness: 0.38 }),
      wood: new THREE.MeshStandardMaterial({ color: "#946b43", roughness: 0.88 }),
      stone: new THREE.MeshStandardMaterial({ color: "#b6a27c", roughness: 0.9 }),
      dragon: new THREE.MeshStandardMaterial({ color: "#6b9e69", roughness: 0.76 })
    };

    this.canvas = document.createElement("canvas");
    this.canvas.className = "card-model-canvas";
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Rotating three-dimensional unit model. Drag to rotate and scroll or pinch to zoom.");
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "low-power"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene.background = new THREE.Color("#172c3b");
    this.scene.add(new THREE.HemisphereLight("#e4f1ff", "#526176", 2.2));

    const key = new THREE.DirectionalLight("#fff0d2", 3);
    key.position.set(-150, 230, 180);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight("#9ac9ff", 1.3);
    fill.position.set(170, 120, -180);
    this.scene.add(fill);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(66, 72, 5, 64),
      new THREE.MeshStandardMaterial({ color: "#354d5d", metalness: 0.2, roughness: 0.7 })
    );
    floor.position.y = -2.5;
    this.scene.add(floor);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(68, 1.5, 8, 64),
      new THREE.MeshStandardMaterial({ color: "#d0ae68", metalness: 0.45, roughness: 0.42 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.4;
    this.scene.add(rim);

    const previewUnit = {
      side: "blue",
      kind: type === "cannon" ? "building" : "troop",
      type
    } as unknown as Unit;
    const rig = new BattleUnitFactory(this.materials).create(previewUnit);
    this.model.add(rig.root);
    this.model.rotation.y = -0.55;
    this.scene.add(this.model);

    this.camera.position.set(115, 105, this.cameraDistance);
    this.camera.lookAt(0, 35, 0);
    this.host.replaceChildren(this.canvas);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.resize();
  }

  public setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (active) {
      this.resize();
      this.frame = requestAnimationFrame(this.animate);
    } else {
      cancelAnimationFrame(this.frame);
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.dispose();
    });
    for (const material of Object.values(this.materials)) material.dispose();
    this.renderer.dispose();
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

  private updateZoom(delta: number): void {
    this.cameraDistance = THREE.MathUtils.clamp(this.cameraDistance + delta, 125, 390);
    this.camera.position.set(this.cameraDistance * 0.48, this.cameraDistance * 0.44, this.cameraDistance);
    this.camera.lookAt(0, 35, 0);
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, new THREE.Vector2(event.clientX, event.clientY));
    if (this.pointers.size === 1) {
      this.dragging = true;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
    } else if (this.pointers.size === 2) {
      const [first, second] = [...this.pointers.values()];
      this.pinchDistance = first.distanceTo(second);
    }
  };

  private onPointerMove = (event: PointerEvent): void => {
    const pointer = this.pointers.get(event.pointerId);
    if (!pointer) return;
    pointer.set(event.clientX, event.clientY);
    if (this.pointers.size >= 2) {
      const [first, second] = [...this.pointers.values()];
      const distance = first.distanceTo(second);
      if (this.pinchDistance > 0) this.updateZoom((this.pinchDistance - distance) * 0.9);
      this.pinchDistance = distance;
      return;
    }
    if (!this.dragging) return;
    this.model.rotation.y += (event.clientX - this.lastPointerX) * 0.012;
    this.model.rotation.x = THREE.MathUtils.clamp(
      this.model.rotation.x + (event.clientY - this.lastPointerY) * 0.006,
      -0.28,
      0.28
    );
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
  };

  private onPointerUp = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    this.dragging = this.pointers.size === 1;
    this.pinchDistance = 0;
    if (this.dragging) {
      const remaining = [...this.pointers.values()][0];
      this.lastPointerX = remaining.x;
      this.lastPointerY = remaining.y;
    }
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.updateZoom(event.deltaY * 0.22);
  };

  private animate = (): void => {
    if (!this.active) return;
    if (!this.dragging) this.model.rotation.y += 0.0045;
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.animate);
  };
}
