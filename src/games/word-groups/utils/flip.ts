/** Where a tile was and where it is now, in the window's pixels. */
type Place = Pick<DOMRect, 'left' | 'top'>;

/**
 * The step a tile has to take back to look as if it hadn't moved yet ("FLIP": it is drawn at its new place, starts
 * shifted back to the old one and slides home). Null when it didn't move or wasn't on the board before.
 */
export const tileShift = (before: Place | undefined, after: Place): { x: number; y: number } | null => {
  if (!before) return null;
  const x = Math.round(before.left - after.left);
  const y = Math.round(before.top - after.top);
  return x === 0 && y === 0 ? null : { x, y };
};
