/** The pages of the site menu. Each one's text is `menu.<id>`. */
type NavId = 'home' | 'games' | 'stats' | 'duels' | 'profile';

/** One link of the site menu. */
export type NavItem = {
  id: NavId;
  to: string;
  /** Also in the bar on wide screens. The profile isn't: the photo beside the bar already opens it. */
  inBar: boolean;
};
