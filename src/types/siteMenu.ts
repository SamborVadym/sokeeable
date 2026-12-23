/** The pages of the site menu. Each one's text is `menu.<id>`. */
type NavId = 'home' | 'games' | 'stats' | 'duels' | 'profile' | 'visits' | 'report';

/** One link of the site menu. */
export type NavItem = {
  id: NavId;
  to: string;
  /** Also in the bar on wide screens. The profile isn't: the photo beside the bar already opens it. */
  inBar: boolean;
  /** Sent along with the link (the bug report form is told which page the player was on). */
  state?: unknown;
  /** How many things on that page wait for the player (duels: invitations and their turn); shown as a number. */
  count?: number;
};
