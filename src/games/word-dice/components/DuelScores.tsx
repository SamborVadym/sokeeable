import { AwayNote } from '../../../components/away/AwayNote';
import type { DuelAway, TurnAway } from '../../../types/turnAway';
import { awayOf } from '../../../utils/turnAway';
import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import { DuelOutcome } from '../../../components/DuelOutcome';
import { duelOutcomeOf } from '../../../utils/duelOutcome';
import type { DiceDuel, DuelPlayer, DuelSide } from '../types/dice';
import { duelSides, winnerKey } from '../utils/duel';

type Props = { duel: DiceDuel; away?: DuelAway | null };

const Side = ({ player, side, you, away }: { player: DuelPlayer | null; side: DuelSide | null; you: boolean; away: TurnAway | null }) => {
  const { t } = useI18n();
  let name = player?.name ?? t('duel.player');
  if (player?.guest) name = player.name ? t('duel.guestName', { name: player.name }) : t('duel.guest');
  if (player?.deleted) name = t('duel.deleted');
  if (!player) name = t('duel.nobody');
  let result: string | null = side && side.turn !== 'none' ? t('duel.notPlayed') : null;
  if (side?.turn === 'playing') result = t('duel.inPlay');
  if (side?.turn === 'done') result = `${t('results.score', { count: side.score ?? 0 })} · ${t('results.wordCount', { count: side.words ?? 0 })}`;
  return (
    <li className={`${cardClass('tile')} flex flex-col gap-1`}>
      <span className="font-semibold text-slate-100">
        {name}
        {you && <span className="text-slate-400"> · {t('duel.you')}</span>}
      </span>
      {result && <span className="text-slate-300 tabular-nums">{result}</span>}
      {side?.turn === 'done' && <AwayNote away={away} />}
    </li>
  );
};

/** The two players and their scores (the other side's only once both have played), and the winner. */
export const DuelScores = ({ duel, away = null }: Props) => {
  const { t } = useI18n();
  const { left, right } = duelSides(duel);
  const opponentFirst = duel.me === 'opponent';
  const key = winnerKey(duel);
  return (
    <div className="flex flex-col gap-3">
      {key && <DuelOutcome outcome={duelOutcomeOf(key)} text={t(key)} />}
      <ul className="grid gap-2 sm:grid-cols-2">
        <Side player={opponentFirst ? duel.opponent : duel.creator} side={left} you={duel.me !== null} away={awayOf(away, duel.me, 'me')} />
        <Side player={opponentFirst ? duel.creator : duel.opponent} side={right} you={false} away={awayOf(away, duel.me, 'them')} />
      </ul>
    </div>
  );
};
