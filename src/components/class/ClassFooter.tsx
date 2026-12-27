import { HomeButton } from '../HomeButton';

/**
 * The way out of a class game, the same in every game: Home only. No "Play a round" (Vadym: it took the teacher, and
 * would take a student, out of the class game into a round of their own).
 */
export const ClassFooter = () => (
  <div className="flex flex-wrap gap-3">
    <HomeButton />
  </div>
);
