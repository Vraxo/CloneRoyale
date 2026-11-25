import { CARDS } from "../game/cards";
import type { CardDefinition, CardId } from "../game/types";
import { CardModelViewer } from "./cardModelViewer";

type CardSource = "deck" | "collection";

function formatTiles(distance: number): string {
  const tiles = distance / TILE_SIZE;
  return tiles < 1 ? tiles.toFixed(1) + " tiles" : tiles.toFixed(1) + " tiles";
}

function getCardDescription(card: CardDefinition): string {
  if (card.category === "spell") {
    if (card.effect.stunDuration) return "Damages enemy units in an area and briefly stuns them.";
    if (card.id === "arrows") return "Fires a volley of arrows across a wide area.";
    return "Launches an explosive projectile that damages units in an area.";
  }
  if (card.category === "building") return "Places a defensive building that attacks nearby ground units.";
  const count = card.count > 1 ? "Deploys " + card.count + " " + card.name.toLowerCase() + "." : "Deploys a " + card.name + ".";
  if (card.unit.targeting.targetsBuildingsOnly) return count + " Targets enemy buildings.";
  if (card.unit.combat.splashRadius > 0) return count + " Deals area damage to nearby enemies.";
  return count + (card.unit.movement.isAir ? " Flies over the arena." : " Fights on the ground.");
}

function getCardStats(card: CardDefinition): { icon: string; label: string; value: string }[] {
  if (card.category === "spell") {
    const stats = [
      { icon: "🔥", label: "Damage", value: String(card.effect.damage) },
      { icon: "◎", label: "Area radius", value: formatTiles(card.effect.radius) }
    ];
    if (card.effect.stunDuration) {
      stats.push({ icon: "⚡", label: "Stun duration", value: card.effect.stunDuration.toFixed(2) + " sec" });
    }
    return stats;
  }

  const unit = card.unit;
  const stats = [
    { icon: "♥", label: "Hitpoints", value: String(unit.health.hp) },
    { icon: "🔥", label: "Damage", value: String(unit.combat.damage) },
    { icon: "✦", label: "Damage per second", value: String(Math.round(unit.combat.damage / unit.combat.attackInterval)) },
    { icon: "⚔", label: "Hit speed", value: unit.combat.attackInterval.toFixed(2) + " sec" },
    {
      icon: "◎",
      label: "Targets",
      value: unit.targeting.targetsBuildingsOnly ? "Buildings" : unit.targeting.canTargetAir ? "Air & ground" : "Ground"
    },
    { icon: "➶", label: "Range", value: formatTiles(unit.combat.range) }
  ];

  if (unit.movement) {
    const speed = unit.movement.speed <= 22.5 ? "Slow" : unit.movement.speed <= 30 ? "Medium" : "Fast";
    stats.push({ icon: "➤", label: "Speed", value: speed });
  }
  if (card.count > 1) stats.push({ icon: "♟", label: "Count", value: "×" + card.count });
  if (card.deployTime !== undefined) stats.push({ icon: "◷", label: "Deploy time", value: card.deployTime.toFixed(1) + " sec" });
  if (card.category === "building" && unit.lifetime) {
    stats.push({ icon: "⌛", label: "Lifetime", value: unit.lifetime.duration + " sec" });
  }
  if (unit.combat.splashRadius > 0) {
    stats.push({ icon: "✹", label: "Splash radius", value: formatTiles(unit.combat.splashRadius) });
  }
  return stats;
}


function createElement<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export class CardInfoPopup {
  private readonly overlay: HTMLDivElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly artwork: HTMLImageElement;
  private readonly elixir: HTMLSpanElement;
  private readonly cardType: HTMLSpanElement;
  private readonly title: HTMLHeadingElement;
  private readonly description: HTMLParagraphElement;
  private readonly statsGrid: HTMLDivElement;
  private readonly pageTabs: HTMLDivElement;
  private readonly statsTab: HTMLButtonElement;
  private readonly modelTab: HTMLButtonElement;
  private readonly statsPage: HTMLDivElement;
  private readonly modelPage: HTMLDivElement;
  private readonly modelHost: HTMLDivElement;
  private readonly actionButton: HTMLButtonElement;
  private infoCardId: CardId | null = null;
  private infoSource: CardSource = "deck";
  private infoSlot = 0;
  private returnFocus: HTMLElement | null = null;
  private modelViewer: CardModelViewer | null = null;
  private modelViewerCardId: CardId | null = null;

  public constructor(
    private readonly onAction: (cardId: CardId, source: CardSource, slot: number) => void,
    private readonly getSelectedDeckSlot: () => number
  ) {
    this.overlay = createElement("div", "card-info-overlay");
    this.overlay.id = "card-info-overlay";
    this.overlay.hidden = true;
    this.overlay.setAttribute("role", "presentation");
    const dialog = createElement("section", "card-info-dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "card-info-title");
    dialog.setAttribute("aria-describedby", "card-info-description");
    this.closeButton = createElement("button", "card-info-close", "×");
    this.closeButton.type = "button";
    this.closeButton.setAttribute("aria-label", "Close card information");

    const heading = createElement("div", "card-info-heading");
    const artworkWrap = createElement("div", "card-info-artwork-wrap");
    this.artwork = createElement("img", "card-info-artwork");
    this.artwork.alt = "";
    this.elixir = createElement("span", "card-info-elixir");
    artworkWrap.append(this.elixir, this.artwork);
    const titleGroup = createElement("div", "card-info-title-group");
    this.cardType = createElement("span", "card-info-type");
    this.title = createElement("h2", "card-info-title");
    this.title.id = "card-info-title";
    this.description = createElement("p", "card-info-description");
    this.description.id = "card-info-description";
    titleGroup.append(this.cardType, this.title, this.description);
    heading.append(artworkWrap, titleGroup);

    const statsHeading = createElement("div", "card-info-stats-heading", "CARD STATS");
    this.statsGrid = createElement("div", "card-info-stats");
    this.pageTabs = createElement("div", "card-info-tabs");
    this.pageTabs.setAttribute("role", "tablist");
    this.pageTabs.setAttribute("aria-label", "Card details pages");
    this.statsTab = createElement("button", "card-info-tab is-active", "STATS");
    this.statsTab.type = "button";
    this.statsTab.setAttribute("role", "tab");
    this.statsTab.setAttribute("aria-selected", "true");
    this.modelTab = createElement("button", "card-info-tab", "3D MODEL");
    this.modelTab.type = "button";
    this.modelTab.setAttribute("role", "tab");
    this.modelTab.setAttribute("aria-selected", "false");
    this.statsPage = createElement("div", "card-info-page");
    this.statsPage.setAttribute("role", "tabpanel");
    this.modelPage = createElement("div", "card-info-page card-info-model-page");
    this.modelPage.setAttribute("role", "tabpanel");
    this.modelPage.hidden = true;
    this.modelHost = createElement("div", "card-model-host");
    const hint = createElement("span", "card-model-hint", "DRAG TO ROTATE · PINCH OR SCROLL TO ZOOM");
    this.modelPage.append(this.modelHost, hint);
    this.pageTabs.append(this.statsTab, this.modelTab);
    this.actionButton = createElement("button", "card-info-action");
    this.actionButton.type = "button";
    this.statsPage.append(statsHeading, this.statsGrid);
    dialog.append(this.closeButton, heading, this.pageTabs, this.statsPage, this.modelPage, this.actionButton);
    this.overlay.append(dialog);
    document.body.append(this.overlay);

    this.closeButton.addEventListener("click", () => this.close());
    this.statsTab.addEventListener("click", () => this.setPage("stats"));
    this.modelTab.addEventListener("click", () => this.setPage("model"));
    this.actionButton.addEventListener("click", () => {
      if (this.infoCardId) this.onAction(this.infoCardId, this.infoSource, this.infoSlot);
    });
    this.overlay.addEventListener("click", event => {
      if (event.target === this.overlay) this.close();
    });
    document.addEventListener("keydown", this.handleKeyDown);
  }

  public open(cardId: CardId, source: CardSource, slot: number, trigger: HTMLElement): void {
    const card = CARDS[cardId];
    this.infoCardId = cardId;
    this.infoSource = source;
    this.infoSlot = slot;
    this.destroyViewer();
    this.returnFocus = trigger;
    this.artwork.src = "/cards/" + cardId + ".png";
    this.artwork.alt = card.name;
    this.elixir.textContent = String(card.cost);
    this.title.textContent = card.name;
    this.cardType.textContent = card.category.toUpperCase();
    this.description.textContent = getCardDescription(card);
    this.statsGrid.replaceChildren();
    for (const stat of getCardStats(card)) {
      const item = createElement("div", "card-info-stat");
      const icon = createElement("span", "card-info-stat-icon", stat.icon);
      icon.setAttribute("aria-hidden", "true");
      const copy = createElement("span", "card-info-stat-copy");
      const label = createElement("span", "card-info-stat-label", stat.label);
      const value = createElement("strong", "card-info-stat-value", stat.value);
      copy.append(label, value);
      item.append(icon, copy);
      this.statsGrid.append(item);
    }
    const selectedSlot = this.getSelectedDeckSlot();
    this.actionButton.textContent = source === "deck" ? "SELECT SLOT " + (slot + 1) : "ADD TO DECK · SLOT " + (selectedSlot + 1);
    this.modelTab.hidden = card.category === "spell";
    this.pageTabs.hidden = card.category === "spell";
    this.setPage("stats");
    this.overlay.hidden = false;
    this.closeButton.focus();
  }

  public close(restoreFocus = true): void {
    this.destroyViewer();
    this.overlay.hidden = true;
    this.infoCardId = null;
    if (restoreFocus && this.returnFocus?.isConnected) this.returnFocus.focus();
    this.returnFocus = null;
  }

  public destroy(): void {
    this.close(false);
    document.removeEventListener("keydown", this.handleKeyDown);
    this.overlay.remove();
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.overlay.hidden || event.key !== "Escape") return;
    event.preventDefault();
    this.close();
  };

  private setPage(page: "stats" | "model"): void {
    const showModel = page === "model" && this.infoCardId !== null && CARDS[this.infoCardId].category !== "spell";
    this.statsPage.hidden = showModel;
    this.modelPage.hidden = !showModel;
    this.statsTab.classList.toggle("is-active", !showModel);
    this.modelTab.classList.toggle("is-active", showModel);
    this.statsTab.setAttribute("aria-selected", String(!showModel));
    this.modelTab.setAttribute("aria-selected", String(showModel));
    this.modelViewer?.setActive(false);
    if (!showModel || !this.infoCardId) return;
    const cardId = this.infoCardId;
    const card = CARDS[cardId];
    if (card.category === "spell") return;
    if (this.modelViewerCardId !== cardId) {
      this.destroyViewer();
      this.modelViewer = new CardModelViewer(this.modelHost, card.unit.identity.type);
      this.modelViewerCardId = cardId;
    }
    this.modelViewer?.setActive(true);
  }

  private destroyViewer(): void {
    this.modelViewer?.destroy();
    this.modelViewer = null;
    this.modelViewerCardId = null;
  }
}
