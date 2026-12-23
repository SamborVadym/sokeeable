import type { Mark } from '../types/guess';
import { useI18n } from '../hooks/useI18n';
import { MARK_SIGN } from '../utils/marks';

type Props = {
  marks: ReadonlyMap<string, Mark>;
  disabled: boolean;
  onLetter: (letter: string) => void;
  onBack: () => void;
  onEnter: () => void;
};

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

const KEY_LOOK: Readonly<Record<Mark, string>> = {
  right: 'bg-emerald-600 text-white',
  near: 'bg-amber-500 text-slate-950',
  absent: 'bg-rose-700 text-rose-100',
};

const KEY = 'guess-key relative flex items-center justify-center rounded-lg font-bold uppercase disabled:cursor-not-allowed';

/**
 * The on-screen keyboard (phones have no other): each letter shows the best mark it got, with Enter and ⌫ on the last row.
 * On a phone it takes almost the whole width and its keys are tall (Vadym: keys were too small to hit).
 */
export const GuessKeyboard = ({ marks, disabled, onLetter, onBack, onEnter }: Props) => {
  const { t } = useI18n();
  return (
    <fieldset className="-mx-4 flex flex-col gap-1.5 sm:mx-auto sm:w-full sm:max-w-lg">
      <legend className="sr-only">{t('board.keyboard')}</legend>
      {ROWS.map((row, index) => (
        <div key={row} className="flex justify-center gap-1 sm:gap-1.5">
          {index === ROWS.length - 1 && (
            <button type="button" disabled={disabled} onClick={onEnter} className={`${KEY} flex-[1.6] bg-slate-600 px-1 text-xs text-slate-100 sm:text-sm`}>
              {t('board.enter')}
            </button>
          )}
          {[...row].map((letter) => {
            const mark = marks.get(letter);
            return (
              <button
                key={letter}
                type="button"
                disabled={disabled}
                aria-label={mark ? t(`tile.${mark}`, { letter: letter.toUpperCase() }) : letter.toUpperCase()}
                onClick={() => onLetter(letter)}
                className={`${KEY} flex-1 text-lg ${mark ? KEY_LOOK[mark] : 'bg-slate-700 text-slate-100'}`}
              >
                {letter}
                {mark && (
                  <span aria-hidden="true" className="absolute top-0.5 right-1 text-[0.7rem] leading-none">
                    {MARK_SIGN[mark]}
                  </span>
                )}
              </button>
            );
          })}
          {index === ROWS.length - 1 && (
            <button type="button" disabled={disabled} aria-label={t('board.back')} onClick={onBack} className={`${KEY} flex-[1.6] bg-slate-600 text-lg text-slate-100`}>
              ⌫
            </button>
          )}
        </div>
      ))}
    </fieldset>
  );
};
