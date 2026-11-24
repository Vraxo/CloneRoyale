import type { CardId, ReadonlyGameState, Side } from "../../game/types";
import { cardById } from "../../game/cards";
import { MATCH_RULES } from "../../game/matchRules";
import { BattleScene } from "../render3d/battleScene";

const CARD_ART: Record<CardId, string> = {
  giant: "/cards/giant.png", archers: "/cards/archers.png", "mini-pekka": "/cards/mini-pekka.png",
  "baby-dragon": "/cards/baby-dragon.png", "skeleton-army": "/cards/skeleton-army.png",
  cannon: "/cards/cannon.png", fireball: "/cards/fireball.png", arrows: "/cards/arrows.png",
  knight: "/cards/knight.png", zap: "/cards/zap.png", valkyrie: "/cards/valkyrie.png"
};

function clockText(state: ReadonlyGameState): string {
  const remaining = state.phase === "regulation" ? MATCH_RULES.regulationSeconds - state.time
    : state.phase === "overtime" ? MATCH_RULES.regulationSeconds + MATCH_RULES.overtimeSeconds - state.time : 0;
  const value = Math.max(0, Math.ceil(remaining));
  return state.phase === "tiebreaker" ? "TIE" :
    String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag);
  result.className = className;
  parent.append(result);
  return result;
}

const HUD_CSS = `
.cr3d-hud{position:absolute;inset:0;z-index:3;pointer-events:none;font-family:"Supercell Magic","SC CCBackBeat",sans-serif;color:#fff}
.cr3d-clock{position:absolute;top:10px;left:50%;transform:translateX(-50%);min-width:100px;padding:7px 13px;border:1px solid #d7b66e;border-radius:10px;background:#102d50ed;text-align:center;font-size:19px;text-shadow:0 2px 2px #0008;box-shadow:0 3px 12px #0005}
.cr3d-clock[data-mode="urgent"],.cr3d-clock[data-mode="overtime"]{border-color:#f07855;background:#482522ed;color:#ffc0a6}.cr3d-clock[data-mode="double"]{border-color:#c78aff;color:#e5c5ff}
.cr3d-mode{position:absolute;top:47px;left:50%;transform:translateX(-50%);font-size:9px;letter-spacing:.08em;color:#f4d8ff;text-shadow:0 1px 3px #000}
.cr3d-hint{position:absolute;bottom:124px;left:50%;transform:translateX(-50%);max-width:calc(100% - 28px);font-size:10px;text-align:center;color:#e2edf7;text-shadow:0 2px 4px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr3d-hand{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);display:flex;align-items:flex-end;gap:clamp(4px,1vw,9px);width:min(570px,calc(100% - 18px));justify-content:center}
.cr3d-next{position:relative;flex:none;width:clamp(43px,8vw,62px);height:82px;opacity:.78;margin-right:3px}
.cr3d-card{position:relative;isolation:isolate;flex:1;min-width:0;max-width:116px;height:90px;padding:0;border:0;background:transparent;cursor:pointer;pointer-events:auto;transition:transform .12s,filter .12s;filter:drop-shadow(0 3px 4px #0009)}
.cr3d-card img,.cr3d-next img{width:100%;height:100%;object-fit:contain;display:block}.cr3d-card::before{content:"";position:absolute;inset:0;z-index:1;border-radius:7px;pointer-events:none;background:conic-gradient(from 0deg,transparent 0turn var(--charge-progress,0turn),rgba(8,11,20,.62) var(--charge-progress,0turn) 1turn)}
.cr3d-card[data-selected="true"]{transform:translateY(-9px);filter:drop-shadow(0 0 5px #ffe28a) drop-shadow(0 3px 4px #000b)}
.cr3d-card[data-just-ready="true"]{animation:cr3d-card-ready-pop .34s ease-out}
@keyframes cr3d-card-ready-pop{0%{scale:1;filter:drop-shadow(0 3px 4px #0009)}42%{scale:1.09;filter:drop-shadow(0 0 9px #fff0a8) drop-shadow(0 3px 4px #0009)}100%{scale:1;filter:drop-shadow(0 3px 4px #0009)}}
.cr3d-cost{position:absolute;right:2px;bottom:2px;z-index:2;min-width:19px;height:19px;padding:0 4px;display:grid;place-items:center;border-radius:10px;background:#76569a;border:1px solid #c2a4df;font-size:11px;text-shadow:0 1px 2px #000}
.cr3d-elixir{position:absolute;left:50%;bottom:103px;transform:translateX(-50%);width:min(250px,52vw);height:12px;border:1px solid #b89ad7;border-radius:8px;background:#21172f;overflow:hidden;box-shadow:0 2px 5px #0008}
.cr3d-elixir-fill{height:100%;background:linear-gradient(90deg,#8652b9,#d5a3ff);transition:width .12s}
.cr3d-elixir-label{position:absolute;left:calc(50% + min(130px,27vw));bottom:99px;font-size:11px;color:#f1d8ff;text-shadow:0 1px 3px #000}
.cr3d-notice{position:absolute;top:27%;left:50%;transform:translate(-50%,-8px) scale(.96);opacity:0;min-width:min(280px,calc(100% - 36px));padding:13px 20px;border:2px solid #ffd16a;border-radius:12px;background:#102d50f2;text-align:center;box-shadow:0 5px 20px #0008;transition:opacity .18s,transform .22s}
.cr3d-notice[data-visible="true"]{opacity:1;transform:translate(-50%,0) scale(1)}.cr3d-notice strong{display:block;font-size:19px;color:#ffe6a0}.cr3d-notice span{display:block;margin-top:4px;font-size:9px;color:#f4d8ff}
@media(max-width:520px){.cr3d-hand{bottom:5px;gap:3px}.cr3d-card{height:clamp(64px,18vw,84px)}.cr3d-next{height:70px}.cr3d-hint{bottom:111px;font-size:9px}.cr3d-elixir{bottom:88px}.cr3d-elixir-label{bottom:84px}.cr3d-clock{top:8px;font-size:16px}}
`;

export class ArenaRenderer {
  private scene!: BattleScene;
  private readonly style = document.createElement("style");
  private readonly hud = document.createElement("div");
  private readonly clock = document.createElement("div");
  private readonly mode = document.createElement("div");
  private readonly hint = document.createElement("div");
  private readonly hand = document.createElement("div");
  private readonly nextCard = document.createElement("div");
  private readonly elixirFill = document.createElement("div");
  private readonly elixirLabel = document.createElement("div");
  private readonly notice = document.createElement("div");
  private initialized = false;
  private previousPhase: ReadonlyGameState["phase"] | null = null;
  private noticeTimeout = 0;
  private readonly previousCardReadiness = new Map<number, { cardId: CardId; affordable: boolean }>();

  public get canvas(): HTMLCanvasElement { return this.scene.canvas; }

  public async initialize(host: HTMLElement): Promise<void> {
    this.scene = new BattleScene(host);
    this.style.textContent = HUD_CSS;
    document.head.append(this.style);
    this.hud.className = "cr3d-hud";
    this.clock.className = "cr3d-clock";
    this.mode.className = "cr3d-mode";
    this.hint.className = "cr3d-hint";
    this.hand.className = "cr3d-hand";
    this.nextCard.className = "cr3d-next";
    this.elixirFill.className = "cr3d-elixir-fill";
    this.elixirLabel.className = "cr3d-elixir-label";
    this.notice.className = "cr3d-notice";
    const elixir = node("div", "cr3d-elixir", this.hud);
    elixir.append(this.elixirFill);
    const title = node("strong", "", this.notice);
    const subtitle = node("span", "", this.notice);
    void title; void subtitle;
    this.hud.append(this.clock, this.mode, this.hint, this.hand, this.elixirLabel, this.notice);
    host.replaceChildren(this.scene.canvas, this.hud);
    this.initialized = true;
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } | null {
    return this.initialized ? this.scene.screenToWorld(clientX, clientY) : null;
  }

  public setPlacementPreview(_point: { x: number; y: number } | null, _valid = false, _radius = 22): void {}
  public setDeploymentArea(_state: ReadonlyGameState, _side: Side, _cardId: CardId | null): void {}

  public updateBattleHud(state: ReadonlyGameState, selectedCard: CardId | null, message: string, side: Side = "blue"): void {
    if (!this.initialized) return;
    const player = state.sides[side];
    this.clock.textContent = clockText(state);
    const remaining = state.phase === "regulation" ? MATCH_RULES.regulationSeconds - state.time
      : state.phase === "overtime" ? MATCH_RULES.regulationSeconds + MATCH_RULES.overtimeSeconds - state.time : null;
    const urgent = remaining !== null && remaining <= 10;
    const triple = state.phase === "overtime" && state.time >= MATCH_RULES.regulationSeconds + MATCH_RULES.overtimeTripleElixirStartsAt;
    const double = state.phase === "regulation" ? state.time >= MATCH_RULES.doubleElixirStartsAt
      : state.phase === "overtime" && !triple;
    this.clock.dataset.mode = urgent || triple || state.phase === "tiebreaker" ? "urgent"
      : state.phase === "overtime" ? "overtime" : double ? "double" : "normal";
    this.mode.textContent = state.phase === "tiebreaker" ? "TIEBREAKER" : triple ? "TRIPLE ELIXIR"
      : state.phase === "overtime" ? "OVERTIME · 2× ELIXIR" : double ? "DOUBLE ELIXIR" : "";
    this.hint.textContent = message;
    this.elixirFill.style.width = Math.max(0, Math.min(100, player.elixir * 10)) + "%";
    this.elixirLabel.textContent = player.elixir.toFixed(1);
    this.nextCard.replaceChildren();
    const nextId = player.drawPile[0];
    if (nextId) {
      const image = node("img", "", this.nextCard);
      image.src = CARD_ART[nextId]; image.alt = ""; image.draggable = false;
      image.addEventListener("error", () => { image.style.visibility = "hidden"; }, { once: true });
      const cost = node("span", "cr3d-cost", this.nextCard);
      cost.textContent = String(cardById(nextId).cost);
    }
    this.hand.replaceChildren(this.nextCard);
    for (let index = 0; index < 4; index += 1) {
      const cardId = player.hand[index];
      const card = cardId ? cardById(cardId) : null;
      const button = node("button", "cr3d-card", this.hand);
      button.type = "button";
      button.dataset.handIndex = String(index);
      button.dataset.selected = String(cardId !== undefined && cardId === selectedCard);
      const affordable = card !== null && player.elixir >= card.cost;
      const previous = this.previousCardReadiness.get(index);
      const justReady = affordable && (!previous || previous.cardId !== cardId || !previous.affordable);
      button.dataset.affordable = String(affordable);
      button.dataset.justReady = String(justReady);
      if (card) {
        const charge = Math.max(0, Math.min(1, player.elixir / card.cost));
        button.style.setProperty("--charge-progress", charge + "turn");
        this.previousCardReadiness.set(index, { cardId, affordable });
      } else {
        this.previousCardReadiness.delete(index);
      }
      button.setAttribute("aria-label", card ? card.name + ", " + card.cost + " elixir" : "Empty card slot");
      if (cardId) {
        const image = node("img", "", button);
        image.src = CARD_ART[cardId]; image.alt = card?.name ?? ""; image.draggable = false;
        image.addEventListener("error", () => { image.style.visibility = "hidden"; }, { once: true });
      }
      const cost = node("span", "cr3d-cost", button);
      cost.textContent = card ? String(card.cost) : "";
    }
    if (this.previousPhase !== null && this.previousPhase !== state.phase) {
      const title = state.phase === "overtime" ? "OVERTIME!" : state.phase === "tiebreaker" ? "TIEBREAKER!"
        : state.phase === "finished" ? (state.winner === "draw" ? "DRAW!" : state.winner === side ? "VICTORY!" : "DEFEAT!") : "";
      if (title) this.showNotice(title, state.phase === "overtime" ? "SUDDEN DEATH" : "MATCH UPDATE");
    }
    this.previousPhase = state.phase;
  }

  private showNotice(title: string, subtitle: string): void {
    const heading = this.notice.querySelector("strong");
    const detail = this.notice.querySelector("span");
    if (heading) heading.textContent = title;
    if (detail) detail.textContent = subtitle;
    this.notice.dataset.visible = "true";
    window.clearTimeout(this.noticeTimeout);
    this.noticeTimeout = window.setTimeout(() => { this.notice.dataset.visible = "false"; }, 2800);
  }

  public setUnitPreview(cardId: CardId | null, point: { x: number; y: number } | null, side: Side = "blue"): void {
    if (!this.initialized || !cardId || !point) this.scene.clearPreview();
    else this.scene.setPreview(cardId, point, side);
  }

  public clearUnitPreview(): void { if (this.initialized) this.scene.clearPreview(); }

  public handCardAt(clientX: number, clientY: number, _selectedCard: CardId | null): number | null {
    if (!this.initialized) return null;
    const target = document.elementFromPoint(clientX, clientY);
    const card = target instanceof Element ? target.closest<HTMLButtonElement>(".cr3d-card[data-hand-index]") : null;
    if (!card || !this.hand.contains(card)) return null;
    const index = Number(card.dataset.handIndex);
    return Number.isInteger(index) && index >= 0 && index < 4 ? index : null;
  }

  public render(state: ReadonlyGameState): void { if (this.initialized) this.scene.render(state); }

  public destroy(): void {
    if (this.initialized) this.scene.destroy();
    this.hud.remove(); this.style.remove(); window.clearTimeout(this.noticeTimeout);
    this.initialized = false;
  }
}
