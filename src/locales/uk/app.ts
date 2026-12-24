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

/** Ukrainian shell text: the areas merged. A test checks it has exactly the keys of English. */
export const uk = {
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
