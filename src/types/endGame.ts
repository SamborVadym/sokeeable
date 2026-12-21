/** The "End game" button's state: whether its question is open, and what each answer does. */
export type EndGame = {
  confirming: boolean;
  onAsk: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  /** Ends the round the way "End game" does, but stays put: the player is leaving for another page. */
  onLeave: () => void;
};

/** A round that is on: what leaving it means (the question's text) and how to end it before the page changes. */
export type LeaveGuard = { text: string; onLeave: () => void };

/** What a game page gives the round inside it: `hold` while a round is on, `release` once leaving is fine. */
export type LeaveGuardHold = { hold: (guard: LeaveGuard) => void; release: () => void };

/** A step that waits for the player's answer: `next` after "Yes", `cancel` (if any) after "No". */
export type PendingLeave = { next: () => void; cancel?: (() => void) | undefined };
