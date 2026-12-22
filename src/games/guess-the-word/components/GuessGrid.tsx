import type { Guess } from '../types/guess';
import { useI18n } from '../hooks/useI18n';
import { MAX_TRIES, WORD_LENGTH } from '../utils/marks';
import { LetterTile } from './LetterTile';

type Props = {
  guesses: readonly Guess[];
  /** The letters typed for the next try (none once the round is over). */
  typed: string;
  /** Changes when a try is turned down, so its row shakes again. */
  shake: number | null;
  /** The tiles of the latest try show their colours one after another. */
  reveal: boolean;
};

const SLOTS = Array.from({ length: WORD_LENGTH }, (_, i) => i);

/** Six rows of five letters: the tries with their marks, the word being typed, then empty rows. */
export const GuessGrid = ({ guesses, typed, shake, reveal }: Props) => {
  const { t } = useI18n();
  const rows = Array.from({ length: MAX_TRIES }, (_, row) => row);
  return (
    <ol aria-label={t('board.grid')} className="mx-auto grid gap-1.5 sm:gap-2">
      {rows.map((row) => {
        const guess = guesses[row];
        const current = row === guesses.length;
        const letters = guess?.word ?? (current ? typed : '');
        return (
          <li
            key={current && shake !== null ? `row-${row}-${shake}` : `row-${row}`}
            data-testid={`guess-row-${row}`}
            className={`flex justify-center gap-1.5 sm:gap-2 ${current && shake !== null ? 'dice-shake' : ''}`}
          >
            {SLOTS.map((slot) => (
              <LetterTile
                key={slot}
                letter={letters[slot] ?? ''}
                mark={guess?.marks[slot] ?? null}
                delay={guess && reveal && row === guesses.length - 1 ? slot * 120 : undefined}
              />
            ))}
          </li>
        );
      })}
    </ol>
  );
};
