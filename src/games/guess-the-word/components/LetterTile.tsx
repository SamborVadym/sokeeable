import { useI18n } from '../hooks/useI18n';
import type { Mark } from '../types/guess';
import { type TileFocus, tileState } from '../utils/format';
import { MARK_SIGN } from '../utils/marks';

type Props = {
  letter: string;
  mark: Mark | null;
  /** The tiles of a try that was just marked show their colour one after another. */
  delay?: number | undefined;
  small?: boolean;
  /** While a round is on: the cell the next letter goes into, or another cell of the row being typed. */
  focus?: TileFocus;
};

const LOOK: Readonly<Record<Mark | 'typed' | 'next' | 'row' | 'empty', string>> = {
  right: 'bg-emerald-600 text-white guess-mark',
  near: 'bg-amber-500 text-slate-950 guess-mark',
  absent: 'bg-rose-600 text-white guess-mark',
  typed: 'border-2 border-slate-300 bg-slate-800 text-slate-100 guess-typed',
  next: 'border-2 border-amber-400 bg-slate-800 text-slate-100 guess-caret',
  row: 'border-2 border-slate-500 bg-slate-800/50 text-slate-100',
  empty: 'border-2 border-slate-800 text-slate-100',
};

/** One letter of the grid: empty, typed, or marked (right place, another place, not in the word). Screen readers hear the mark too. */
export const LetterTile = ({ letter, mark, delay, small = false, focus = null }: Props) => {
  const { t } = useI18n();
  const state = tileState(letter, mark, focus);
  const size = small ? 'size-7 rounded-md text-sm' : 'guess-tile rounded-xl text-2xl sm:text-3xl';
  const sign = small ? 'top-0 right-0.5 text-[0.6rem]' : 'top-0.5 right-1 text-xs sm:text-sm';
  return (
    <span
      data-mark={state}
      style={delay === undefined ? undefined : { animationDelay: `${delay}ms` }}
      className={`${size} ${LOOK[state]} relative flex items-center justify-center font-black uppercase`}
    >
      <span aria-hidden="true">{letter}</span>
      {mark !== null && (
        <span aria-hidden="true" data-testid="mark-sign" className={`absolute leading-none font-bold ${sign}`}>
          {MARK_SIGN[mark]}
        </span>
      )}
      {state === 'empty' || state === 'typed' || state === 'next' || state === 'row' ? null : <span className="sr-only">{t(`tile.${state}`, { letter: letter.toUpperCase() })}</span>}
    </span>
  );
};
