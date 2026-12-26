import { useI18n } from '../../hooks/useI18n';
import type { ClassPlayer } from '../../types/classGame';
import { playerLabel } from '../../utils/classGame';

type Props = { players: readonly ClassPlayer[] };

/** Who has joined a class game, while the class is joining. */
export const ClassNames = ({ players }: Props) => {
  const { t } = useI18n();
  return (
    <ul className="flex flex-wrap gap-2" data-testid="class-names">
      {players.map((player, index) => (
          // Names can repeat; a player's position in the list is stable for one reply.
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index} className={`rounded-full px-3 py-1 text-sm ${player.me ? 'bg-amber-400/15 text-amber-200' : 'bg-slate-700 text-slate-100'}`}>
            {playerLabel(player, t)}
          </li>
      ))}
    </ul>
  );
};
