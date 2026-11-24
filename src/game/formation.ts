export interface FormationOffset {
  x: number;
  y: number;
}

/**
 * Returns a centered, non-overlapping deployment layout shared by the card
 * preview and the simulation's troop spawn positions.
 */
export function getFormationOffsets(
  count: number,
  collisionRadius: number,
  direction = 1
): FormationOffset[] {
  if (count <= 0) return [];

  const columns = Math.min(count, 5);
  const rows = Math.ceil(count / columns);
  const spacing = Math.max(18, collisionRadius * 2 + 8);

  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const rowStart = row * columns;
    const itemsInRow = Math.min(columns, count - rowStart);
    const column = index - rowStart;

    return {
      x: (column - (itemsInRow - 1) / 2) * spacing,
      y: (row - (rows - 1) / 2) * spacing * direction
    };
  });
}
