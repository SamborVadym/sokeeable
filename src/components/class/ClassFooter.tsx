import type { ClassGame } from '../../types/classGame';
import { showsSoloRound } from '../../utils/classGame';
import { ButtonLink } from '../Button';
import { HomeButton } from '../HomeButton';

type Props = {
  /** The class game, once read. */
  game: ClassGame | null;
  /** The game's own round, played at once (`/<game>?play=round`). */
  roundPath: string;
  /** The game's "Play a round". */
  roundLabel: string;
};

/**
 * The way out of a class game, the same in every game: "Play a round" and Home for students, and Home alone for the
 * teacher, who doesn't play (Vadym: "Play a round" took him out of the class game into a round of his own).
 */
export const ClassFooter = ({ game, roundPath, roundLabel }: Props) => (
  <div className="flex flex-wrap gap-3">
    {showsSoloRound(game) && (
      <ButtonLink to={roundPath} variant={game?.status === 'done' ? 'primary' : 'secondary'}>
        {roundLabel}
      </ButtonLink>
    )}
    <HomeButton />
  </div>
);
