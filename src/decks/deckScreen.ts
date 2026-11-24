import { CARDS, STARTER_DECK } from "../game/cards";
import type { CardDefinition, CardId } from "../game/types";
import { CardModelViewer } from "./cardModelViewer";

const STORAGE_KEY = "cloneroyale.deck";
const ALL_CARD_IDS = Object.keys(CARDS) as CardId[];
const TILE_SIZE = 30;

function loadPlayerDeck(): CardId[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(stored) && stored.length === 8
      && stored.every(id => typeof id === "string" && Object.hasOwn(CARDS, id))
      && new Set(stored).size === 8) {
      return stored as CardId[];
    }
  } catch { /* Restore the starter deck when stored data is invalid. */ }
  return STARTER_DECK.slice();
}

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

function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function initializeDeckScreen(setPlayerDeck: (deck: CardId[]) => void, setGameMenuOpen: (open: boolean) => void): void {
  let playerDeck = loadPlayerDeck();
  let selectedDeckSlot = 0;
  let returnFocus: HTMLElement | null = null;
  let infoCardId: CardId | null = null;
  let infoSource: "deck" | "collection" = "deck";
  let infoSlot = 0;
  let modelViewer: CardModelViewer | null = null;
  let modelViewerCardId: CardId | null = null;

  const decksPage = document.getElementById("decks-page");
  const deckSlots = document.getElementById("deck-slots");
  const deckCollection = document.getElementById("deck-collection");
  const deckCount = document.getElementById("deck-count");
  const deckAverage = document.getElementById("deck-average");
  const deckFeedback = document.getElementById("deck-feedback");

  const infoOverlay = createElement("div", "card-info-overlay");
  infoOverlay.id = "card-info-overlay";
  infoOverlay.hidden = true;
  infoOverlay.setAttribute("role", "presentation");

  const infoDialog = createElement("section", "card-info-dialog");
  infoDialog.setAttribute("role", "dialog");
  infoDialog.setAttribute("aria-modal", "true");
  infoDialog.setAttribute("aria-labelledby", "card-info-title");
  infoDialog.setAttribute("aria-describedby", "card-info-description");

  const closeButton = createElement("button", "card-info-close", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close card information");

  const infoHeading = createElement("div", "card-info-heading");
  const artworkWrap = createElement("div", "card-info-artwork-wrap");
  const artwork = createElement("img", "card-info-artwork");
  artwork.alt = "";
  const elixir = createElement("span", "card-info-elixir");
  artworkWrap.append(elixir, artwork);

  const titleGroup = createElement("div", "card-info-title-group");
  const cardType = createElement("span", "card-info-type");
  const title = createElement("h2", "card-info-title");
  title.id = "card-info-title";
  const description = createElement("p", "card-info-description");
  description.id = "card-info-description";
  titleGroup.append(cardType, title, description);
  infoHeading.append(artworkWrap, titleGroup);

  const statsHeading = createElement("div", "card-info-stats-heading", "CARD STATS");
  const statsGrid = createElement("div", "card-info-stats");
  const pageTabs = createElement("div", "card-info-tabs");
  pageTabs.setAttribute("role", "tablist");
  pageTabs.setAttribute("aria-label", "Card details pages");
  const statsTab = createElement("button", "card-info-tab is-active", "STATS");
  statsTab.type = "button";
  statsTab.setAttribute("role", "tab");
  statsTab.setAttribute("aria-selected", "true");
  const modelTab = createElement("button", "card-info-tab", "3D MODEL");
  modelTab.type = "button";
  modelTab.setAttribute("role", "tab");
  modelTab.setAttribute("aria-selected", "false");
  const statsPage = createElement("div", "card-info-page");
  statsPage.setAttribute("role", "tabpanel");
  const modelPage = createElement("div", "card-info-page card-info-model-page");
  modelPage.setAttribute("role", "tabpanel");
  modelPage.hidden = true;
  const modelHost = createElement("div", "card-model-host");
  const modelHint = createElement("span", "card-model-hint", "DRAG TO ROTATE · PINCH OR SCROLL TO ZOOM");
  modelPage.append(modelHost, modelHint);
  pageTabs.append(statsTab, modelTab);
  const actionButton = createElement("button", "card-info-action");
  actionButton.type = "button";

  statsPage.append(statsHeading, statsGrid);
  infoDialog.append(closeButton, infoHeading, pageTabs, statsPage, modelPage, actionButton);
  infoOverlay.append(infoDialog);
  document.body.append(infoOverlay);

  function setInfoPage(page: "stats" | "model"): void {
    const showModel = page === "model" && infoCardId !== null && CARDS[infoCardId].category !== "spell";
    statsPage.hidden = showModel;
    modelPage.hidden = !showModel;
    statsTab.classList.toggle("is-active", !showModel);
    modelTab.classList.toggle("is-active", showModel);
    statsTab.setAttribute("aria-selected", String(!showModel));
    modelTab.setAttribute("aria-selected", String(showModel));
    modelViewer?.setActive(false);
    if (showModel && infoCardId) {
      const cardId = infoCardId;
      const card = CARDS[cardId];
      if (card.category !== "spell") {
        if (modelViewerCardId !== cardId) {
          modelViewer?.destroy();
          modelViewer = new CardModelViewer(modelHost, card.unit.identity.type);
          modelViewerCardId = cardId;
        }
        modelViewer?.setActive(true);
      }
    }
  }

  function closeCardInfo(restoreFocus = true): void {
    modelViewer?.destroy();
    modelViewer = null;
    modelViewerCardId = null;
    infoOverlay.hidden = true;
    infoCardId = null;
    if (restoreFocus && returnFocus?.isConnected) returnFocus.focus();
    returnFocus = null;
  }

  function openCardInfo(cardId: CardId, source: "deck" | "collection", slot: number, trigger: HTMLElement): void {
    const card = CARDS[cardId];
    infoCardId = cardId;
    infoSource = source;
    infoSlot = slot;
    modelViewer?.destroy();
    modelViewer = null;
    modelViewerCardId = null;
    returnFocus = trigger;

    artwork.src = "/cards/" + cardId + ".png";
    artwork.alt = card.name;
    elixir.textContent = String(card.cost);
    title.textContent = card.name;
    cardType.textContent = card.category.toUpperCase();
    description.textContent = getCardDescription(card);
    statsGrid.replaceChildren();

    for (const stat of getCardStats(card)) {
      const item = createElement("div", "card-info-stat");
      const icon = createElement("span", "card-info-stat-icon", stat.icon);
      icon.setAttribute("aria-hidden", "true");
      const copy = createElement("span", "card-info-stat-copy");
      const label = createElement("span", "card-info-stat-label", stat.label);
      const value = createElement("strong", "card-info-stat-value", stat.value);
      copy.append(label, value);
      item.append(icon, copy);
      statsGrid.append(item);
    }

    actionButton.textContent = source === "deck" ? "SELECT SLOT " + (slot + 1) : "ADD TO DECK · SLOT " + (selectedDeckSlot + 1);
    modelTab.hidden = card.category === "spell";
    pageTabs.hidden = card.category === "spell";
    setInfoPage("stats");
    infoOverlay.hidden = false;
    closeButton.focus();
  }

  function makeDeckCard(cardId: CardId, slot: number, selected: boolean, source: "deck" | "collection"): HTMLButtonElement {
    const card = CARDS[cardId];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "deck-card" + (selected ? " is-selected" : "");
    button.setAttribute("aria-label", "View " + card.name + " card information, " + card.cost + " elixir");
    const cost = document.createElement("span");
    cost.className = "deck-card-cost";
    cost.textContent = String(card.cost);
    const image = document.createElement("img");
    image.src = "/cards/" + cardId + ".png";
    image.alt = "";
    image.loading = "lazy";
    const name = document.createElement("span");
    name.className = "deck-card-name";
    name.textContent = card.name;
    const infoMark = createElement("span", "deck-card-info-mark", "i");
    infoMark.setAttribute("aria-hidden", "true");
    button.append(cost, image, name, infoMark);
    button.addEventListener("click", () => openCardInfo(cardId, source, slot, button));
    return button;
  }

  function renderDeckPage(): void {
    if (!(deckSlots instanceof HTMLElement) || !(deckCollection instanceof HTMLElement)) return;
    deckSlots.replaceChildren();
    deckCollection.replaceChildren();
    playerDeck.forEach((cardId, slot) => {
      const card = makeDeckCard(cardId, slot, slot === selectedDeckSlot, "deck");
      card.classList.add("deck-slot-card");
      deckSlots.append(card);
    });
    ALL_CARD_IDS.filter(cardId => !playerDeck.includes(cardId)).forEach(cardId => {
      const card = makeDeckCard(cardId, STARTER_DECK.indexOf(cardId), false, "collection");
      card.classList.add("collection-card");
      deckCollection.append(card);
    });
    if (deckCount) deckCount.textContent = playerDeck.length + "/8";
    if (deckAverage) {
      const average = playerDeck.reduce((total, id) => total + CARDS[id].cost, 0) / playerDeck.length;
      deckAverage.textContent = average.toFixed(1);
    }
  }

  function applyCardSelection(): void {
    if (!infoCardId) return;
    const cardId = infoCardId;
    if (infoSource === "deck") {
      selectedDeckSlot = infoSlot;
      closeCardInfo(false);
      renderDeckPage();
      if (deckFeedback) deckFeedback.textContent = CARDS[cardId].name + " selected in slot " + (selectedDeckSlot + 1) + ".";
      return;
    }

    const currentIndex = playerDeck.indexOf(cardId);
    if (currentIndex === selectedDeckSlot) {
      if (deckFeedback) deckFeedback.textContent = CARDS[cardId].name + " is already in that slot.";
      closeCardInfo();
      return;
    }
    const displaced = playerDeck[selectedDeckSlot];
    playerDeck[selectedDeckSlot] = cardId;
    if (currentIndex >= 0) playerDeck[currentIndex] = displaced;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(playerDeck));
    setPlayerDeck(playerDeck);
    if (deckFeedback) deckFeedback.textContent = currentIndex >= 0
      ? CARDS[cardId].name + " swapped into slot " + (selectedDeckSlot + 1) + "."
      : CARDS[cardId].name + " added to your deck. " + CARDS[displaced].name + " returned to your collection.";
    closeCardInfo(false);
    renderDeckPage();
  }

  function openDecksPage(): void {
    renderDeckPage();
    if (decksPage instanceof HTMLElement) decksPage.hidden = false;
    document.body.dataset.screen = "decks";
    setGameMenuOpen(false);
  }

  function closeDecksPage(): void {
    closeCardInfo(false);
    if (decksPage instanceof HTMLElement) decksPage.hidden = true;
    document.body.dataset.screen = "home";
  }

  closeButton.addEventListener("click", () => closeCardInfo());
  statsTab.addEventListener("click", () => setInfoPage("stats"));
  modelTab.addEventListener("click", () => setInfoPage("model"));
  actionButton.addEventListener("click", applyCardSelection);
  infoOverlay.addEventListener("click", event => {
    if (event.target === infoOverlay) closeCardInfo();
  });
  document.addEventListener("keydown", event => {
    if (infoOverlay.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeCardInfo();
    }
  });

  setPlayerDeck(playerDeck);
  renderDeckPage();
  document.getElementById("menu-decks")?.addEventListener("click", openDecksPage);
  document.getElementById("decks-back")?.addEventListener("click", closeDecksPage);
  document.getElementById("decks-done")?.addEventListener("click", closeDecksPage);
}
