import { CARDS, STARTER_DECK } from "../game/cards";
import type { CardId } from "../game/types";
import { CardInfoPopup } from "./cardInfoPopup";

const STORAGE_KEY = "cloneroyale.deck";
const ALL_CARD_IDS = Object.keys(CARDS) as CardId[];

function loadPlayerDeck(): CardId[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(stored) && stored.length === 8
      && stored.every(id => typeof id === "string" && Object.hasOwn(CARDS, id))
      && new Set(stored).size === 8) return stored as CardId[];
  } catch { /* Restore the starter deck when stored data is invalid. */ }
  return STARTER_DECK.slice();
}

export function initializeDeckScreen(setPlayerDeck: (deck: CardId[]) => void, setGameMenuOpen: (open: boolean) => void): void {
  let playerDeck = loadPlayerDeck();
  let selectedDeckSlot = 0;
  const decksPage = document.getElementById("decks-page");
  const deckSlots = document.getElementById("deck-slots");
  const deckCollection = document.getElementById("deck-collection");
  const deckCount = document.getElementById("deck-count");
  const deckAverage = document.getElementById("deck-average");
  const deckFeedback = document.getElementById("deck-feedback");
  const popup = new CardInfoPopup(
    (cardId, source, slot) => applyCardSelection(cardId, source, slot),
    () => selectedDeckSlot
  );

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
    const infoMark = document.createElement("span");
    infoMark.className = "deck-card-info-mark";
    infoMark.textContent = "i";
    infoMark.setAttribute("aria-hidden", "true");
    button.append(cost, image, name, infoMark);
    button.addEventListener("click", () => popup.open(cardId, source, slot, button));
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

  function applyCardSelection(cardId: CardId, source: "deck" | "collection", slot: number): void {
    if (source === "deck") {
      selectedDeckSlot = slot;
      popup.close(false);
      renderDeckPage();
      if (deckFeedback) deckFeedback.textContent = CARDS[cardId].name + " selected in slot " + (selectedDeckSlot + 1) + ".";
      return;
    }
    const currentIndex = playerDeck.indexOf(cardId);
    if (currentIndex === selectedDeckSlot) {
      if (deckFeedback) deckFeedback.textContent = CARDS[cardId].name + " is already in that slot.";
      popup.close();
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
    popup.close(false);
    renderDeckPage();
  }

  function openDecksPage(): void {
    renderDeckPage();
    if (decksPage instanceof HTMLElement) decksPage.hidden = false;
    document.body.dataset.screen = "decks";
    setGameMenuOpen(false);
  }

  function closeDecksPage(): void {
    popup.close(false);
    if (decksPage instanceof HTMLElement) decksPage.hidden = true;
    document.body.dataset.screen = "home";
  }

  setPlayerDeck(playerDeck);
  renderDeckPage();
  document.getElementById("menu-decks")?.addEventListener("click", openDecksPage);
  document.getElementById("decks-back")?.addEventListener("click", closeDecksPage);
  document.getElementById("decks-done")?.addEventListener("click", closeDecksPage);
}
