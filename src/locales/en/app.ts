import { common } from './common';
import { home } from './home';
import { auth } from './auth';
import { profile } from './profile';
import { privacy } from './privacy';
import { stats } from './stats';
import { achievements } from './achievements';
import { bugReport } from './bug-report';
import { levelTest } from './level-test';
import { visits } from './visits';
import { seo } from './seo';

/** All text of the shell (header, home, auth, profile, privacy). The keys here are the reference: Ukrainian has exactly the same ones. The games' texts are in their own files here and load with the game. */
export const en = {
  ...common,
  ...home,
  ...auth,
  ...profile,
  ...privacy,
  ...stats,
  ...achievements,
  ...bugReport,
  ...levelTest,
  ...visits,
  ...seo,
} as const;
