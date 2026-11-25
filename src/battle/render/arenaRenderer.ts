import type { CardId, GameEvent, ReadonlyGameState, Side } from "../../game/types";
import { BattleScene } from "../render3d/battleScene";

export class ArenaRenderer {
  private scene!: BattleScene;
  private initialized = false;

  public get canvas(): HTMLCanvasElement { return this.scene.canvas; }

  public async initialize(host: HTMLElement): Promise<void> {
    this.scene = new BattleScene(host);
    host.replaceChildren(this.scene.canvas);
    this.initialized = true;
  }

  public async prepare(): Promise<void> {
    if (this.initialized) await this.scene.prepare();
  }

  public setActive(active: boolean): void {
    if (this.initialized) this.scene.setActive(active);
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } | null {
    return this.initialized ? this.scene.screenToWorld(clientX, clientY) : null;
  }

  public setUnitPreview(cardId: CardId | null, point: { x: number; y: number } | null, side: Side = "blue"): void {
    if (!this.initialized || !cardId || !point) this.scene.clearPreview();
    else this.scene.setPreview(cardId, point, side);
  }

  public clearUnitPreview(): void {
    if (this.initialized) this.scene.clearPreview();
  }

  public consumeEvents(events: readonly GameEvent[], time: number): void {
    if (this.initialized) this.scene.consumeEvents(events, time);
  }

  public resetAnimations(): void {
    if (this.initialized) this.scene.resetAnimations();
  }

  public render(state: ReadonlyGameState): void {
    if (this.initialized) this.scene.render(state);
  }

  public destroy(): void {
    if (this.initialized) this.scene.destroy();
    this.initialized = false;
  }
}
