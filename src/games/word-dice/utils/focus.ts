/**
 * Pressing a die or a round button with the mouse or a finger doesn't move the focus to it, so a key typed next
 * (Enter above all) still goes to the round instead of pressing that button again. Keyboard users still reach every
 * button with Tab.
 */
export const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();
