import { useI18n } from '../hooks/useI18n';
import type { Mark } from '../types/guess';
import { tileState } from '../utils/format';

type Props = {
  letter: string;
  mark: Mark | null;
  /** The tiles of a try that was just marked show their colour one after another. */
  delay?: number | undefined;
  small?: boolean;
};

const LOOK: Readonly<Record<Mark | 'typed' | 'empty', string>> = {
  right: 'bg-emerald-600 text-white guess-mark',
  near: 'bg-amber-500 text-slate-950 guess-mark',
  absent: 'bg-slate-800 text-slate-400 guess-mark',
  typed: 'border-2 border-slate-400 bg-slate-800 text-slate-100 guess-typed',
  empty: 'border-2 border-slate-700 text-slate-100',
};

/** One letter of the grid: empty, typed, or marked (right place, another place, not in the word). Screen readers hear the mark too. */
export const LetterTile = ({ letter, mark, delay, small = false }: Props) => {
  const { t } = useI18n();
  const state = tileState(letter, mark);
  const size = small ? 'size-7 rounded-md text-sm' : 'guess-tile rounded-xl text-2xl sm:text-3xl';
  return (
    <span
      data-mark={state}
      style={delay === undefined ? undefined : { animationDelay: `${delay}ms` }}
      className={`${size} ${LOOK[state]} flex items-center justify-center font-black uppercase`}
    >
      <span aria-hidden="true">{letter}</span>
      {state === 'empty' || state === 'typed' ? null : <span className="sr-only">{t(`tile.${state}`, { letter: letter.toUpperCase() })}</span>}
    </span>
  );
};
