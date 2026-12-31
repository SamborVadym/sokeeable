/**
 * Whether a modal dialog is open (End game's question, "You left the game", …). A game's keys typed on the page must
 * leave the board alone then: it is behind the dialog.
 */
export const dialogOpen = (): boolean => document.querySelector('dialog[open]') !== null;
