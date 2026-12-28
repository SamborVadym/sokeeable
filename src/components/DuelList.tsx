import { Link } from 'react-router';
import { useI18n } from '../hooks/useI18n';
import type { DuelItemState, DuelRecordItem } from '../types/duelRecord';
import { DUEL_GAME_EMOJI, duelAgainstKey, duelItemState, duelListPerson, duelRecordPath, duelResultKey, duelScores, listDuelDeleteKind } from '../utils/duelRecord';
import { DeleteDuelButton } from './DeleteDuelButton';
import { Avatar } from './Avatar';
import { cardClass } from '../utils/cardClass';
import { DUEL_OUTCOME_COLOUR } from '../utils/duelOutcome';

type Props = {
  items: readonly DuelRecordItem[];
  avatarOf: (path: string | null) => string | null;
  /** Given on the Duels page: each waiting duel gets "Delete", and this runs after one was deleted. */
  onDeleted?: () => void;
};

const COLOUR: Readonly<Record<DuelItemState, string>> = {
  won: DUEL_OUTCOME_COLOUR.won,
  lost: DUEL_OUTCOME_COLOUR.lost,
  draw: DUEL_OUTCOME_COLOUR.draw,
  playFirst: 'text-amber-400',
  yourTurn: 'text-amber-400',
  invited: 'text-amber-400',
  waitingJoin: 'text-slate-400',
  waitingInvited: 'text-slate-400',
  waitingTurn: 'text-slate-400',
  inProgress: 'text-slate-400',
  expired: 'text-slate-500',
};

/** Duels, each with the other player, its result or what happens next, and a link to its page. */
export const DuelList = ({ items, avatarOf, onDeleted }: Props) => {
  const { t, language } = useI18n();
  const opponentName = (item: DuelRecordItem): string =>
    duelListPerson(item)?.deleted ? t('duels.deletedPlayer') : (duelListPerson(item)?.name ?? t('duels.friend'));
  const label = (item: DuelRecordItem): string => {
    const state = duelItemState(item);
    const name = opponentName(item);
    if (state === 'won' || state === 'lost' || state === 'draw') return t(duelResultKey(state, item.game), duelScores(item, language));
    return t(`duels.${state}`, { name });
  };
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => {
        const deleteKind = listDuelDeleteKind(item);
        return (
          <li key={item.id} className={`${cardClass('tile')} flex flex-col items-end gap-2 sm:flex-row sm:items-center`}>
            <Link to={duelRecordPath(item)} className="-m-1 flex w-full flex-1 items-center gap-3 rounded-xl p-1 hover:bg-slate-700">
              <Avatar url={avatarOf(duelListPerson(item)?.avatar ?? null)} name={duelListPerson(item)?.name ?? ''} className="h-8 w-8 text-xs" />
              <span className="flex flex-1 flex-col text-slate-200">
                <span>{t(duelAgainstKey(item), { name: opponentName(item) })}</span>
                <span className="text-xs text-slate-400">
                  <span aria-hidden="true">{DUEL_GAME_EMOJI[item.game]} </span>
                  {t(`game.${item.game}.title`)}
                </span>
              </span>
              <span className={`text-right font-bold ${COLOUR[duelItemState(item)]}`}>{label(item)}</span>
            </Link>
            {onDeleted && deleteKind && (
              <DeleteDuelButton
                game={item.game}
                id={item.id}
                kind={deleteKind}
                label={t('duelDelete.label', { against: t(duelAgainstKey(item), { name: opponentName(item) }), game: t(`game.${item.game}.title`) })}
                onDeleted={onDeleted}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
};
