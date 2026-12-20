/** How far a card must be dragged (px) before letting go answers it. */
const SWIPE_DISTANCE = 90;

/** The answer a drag gives when let go: right = "matches", left = "doesn't match", too short = none. */
export const dragAnswer = (dx: number): boolean | null => {
  if (dx >= SWIPE_DISTANCE) return true;
  if (dx <= -SWIPE_DISTANCE) return false;
  return null;
};

/** How the card follows the finger: moved and tilted a little. */
export const dragStyle = (dx: number): { transform: string } | undefined =>
  dx === 0 ? undefined : { transform: `translateX(${dx}px) rotate(${Math.max(-15, Math.min(15, dx / 12))}deg)` };

/** Which side the card leans to while dragged, for the green or red tint (null near the middle). */
export const dragLean = (dx: number): 'yes' | 'no' | null => {
  if (dx > SWIPE_DISTANCE / 3) return 'yes';
  if (dx < -SWIPE_DISTANCE / 3) return 'no';
  return null;
};

/** The arrow keys answer: → matches, ← doesn't match. */
export const keyAnswer = (key: string): boolean | null => {
  if (key === 'ArrowRight') return true;
  if (key === 'ArrowLeft') return false;
  return null;
};
