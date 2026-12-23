/** Whether things may move: false when the player asked for reduced motion, or where it can't be asked (tests). */
export const motionAllowed = (win: Pick<Window, 'matchMedia'> | undefined = globalThis.window): boolean =>
  typeof win?.matchMedia === 'function' && !win.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Eases out: fast at first, slowing down at the end (0 to 1). */
export const easeOut = (progress: number): number => 1 - (1 - Math.min(Math.max(progress, 0), 1)) ** 3;

/** The number to show `elapsed` ms into counting up to `target` over `duration` ms (whole numbers, the target at the end). */
export const countUpValue = (target: number, elapsed: number, duration: number): number =>
  elapsed >= duration ? target : Math.round(target * easeOut(elapsed / duration));
