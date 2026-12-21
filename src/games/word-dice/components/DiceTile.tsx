import { useI18n } from '../hooks/useI18n';
import { keepFocus } from '../utils/focus';
import { faceLabel } from '../utils/format';

type Props = { index: number; tile: string; order: number | null; disabled: boolean; onPick: (index: number) => void };

/** One letter die: tap to add its letter (tap the last one again to take it back). A picked die glows and shows its place in the word. */
export const DiceTile = ({ index, tile, order, disabled, onPick }: Props) => {
  const { t } = useI18n();
  const picked = order !== null;
  return (
    <button
      type="button"
      data-testid={`dice-${index}`}
      aria-label={t('board.tile', { letter: faceLabel(tile) })}
      aria-pressed={picked}
      disabled={disabled}
      onMouseDown={keepFocus}
      onClick={() => onPick(index)}
      // Each die lands a little after the one before.
      style={{ animationDelay: `${index * 35}ms` }}
      className={`dice-roll dice-face relative flex aspect-square cursor-pointer touch-manipulation items-center justify-center rounded-[24%] text-2xl font-black select-none focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-300/70 disabled:cursor-default min-[400px]:text-3xl sm:text-4xl ${
        picked ? 'dice-picked bg-teal-400 text-slate-900' : 'bg-linear-to-br from-slate-100 to-slate-300 text-slate-900'
      }`}
    >
      <span lang="en" aria-hidden="true" className={tile === 'qu' ? 'tracking-tighter' : ''}>
        {faceLabel(tile)}
      </span>
      {picked && (
        <span aria-hidden="true" className="absolute top-1 right-1.5 text-xs font-bold text-slate-900/70 tabular-nums">
          {order}
        </span>
      )}
    </button>
  );
};
