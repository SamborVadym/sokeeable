/** The "End game" button's state: whether its question is open, and what each answer does. */
export type EndGame = { confirming: boolean; onAsk: () => void; onConfirm: () => void; onCancel: () => void };
