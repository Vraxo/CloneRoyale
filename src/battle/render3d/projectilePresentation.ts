import type { CardId, ProjectileSource } from "../../game/types";

export type ProjectileVisualStyle = "arrow" | "fire" | "cannon" | "fireball" | "arrows";

export function projectileVisualStyle(source: ProjectileSource): ProjectileVisualStyle {
  if (source.kind === "tower") return "arrow";

  if (source.kind === "spell") {
    if (source.cardId === "fireball") return "fireball";
    if (source.cardId === "arrows") return "arrows";
    return "arrow";
  }

  if (source.unitType === "baby-dragon") return "fire";
  if (source.unitType === "cannon") return "cannon";
  return "arrow";
}

export function spellPreviewColor(cardId: CardId): string {
  return cardId === "arrows" ? "#e5c47f" : "#ff8b3d";
}
