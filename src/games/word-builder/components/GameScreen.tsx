import { useEffect, useRef, type ChangeEvent, type FormEvent, type Ref } from 'react';
import type { ValidationError } from '../types/game';
import { useTranslationNote } from '../hooks/useTranslationNote';
import { keepInputFocus } from '../hooks/focus';
import { errorMessage } from '../utils/validation';
import { formatTime } from '../utils/time';
import { DefinitionHint } from './DefinitionHint';
import { EndGameButton } from '../../../components/EndGameButton';
import type { EndGame } from '../../../types/endGame';
import { LetterTiles } from './LetterTiles';
import { WordList } from './WordList';
import { useI18n } from '../hooks/useI18n';
import { Button } from '../../../components/Button';
import { Alert } from '../../../components/Alert';

type EndKind = 'round' | 'checked' | 'duel' | 'class';

const LEAVE_TEXT = { round: undefined, checked: undefined, duel: 'end.duelLeaveText', class: 'class.leaveText' } as const;

const END_TEXT = { round: 'end.text', checked: 'end.checkedText', duel: 'end.duelText', class: 'class.endText' } as const;

type Props = {
  bigWord: string;
  minLength: number;
  words: readonly string[];
  input: string;
  /** Tapped tiles, by index. */
  picked?: readonly number[];
  error: ValidationError | null;
  remaining: number;
  checking: boolean;
  total: number;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (event: FormEvent) => void;
  onTap?: (index: number) => void;
  onBackspace?: () => void;
  onClear?: () => void;
  /** The input row; shakes when a word is rejected. */
  shakeRef?: Ref<HTMLDivElement>;
  /** "End game": finish the round early, after a confirm. */
  end?: EndGame | undefined;
  /** What End game says: a plain round (its timer waits), a round the database times, or a duel turn. */
  endKind?: EndKind;
};

const LOW_TIME_SECONDS = 30;
const NO_TILES: readonly number[] = [];


export const GameScreen = ({
  bigWord,
  minLength,
  words,
  input,
  picked = NO_TILES,
  error,
  remaining,
  checking,
  total,
  onChange,
  onSubmit,
  onTap,
  onBackspace,
  onClear,
  shakeRef,
  end,
  endKind = 'round',
}: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const note = useTranslationNote(words);
  const { t } = useI18n();

  useEffect(() => {
    // On a touch screen the keyboard would pop up and cover the tiles, so only focus where there is a real pointer.
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    inputRef.current?.focus();
  }, []);

  const leaveKey = LEAVE_TEXT[endKind];
  return (
    <section className="flex w-full flex-col items-center gap-6">
      <div className="flex w-full items-center justify-between text-lg">
        {/* A status: screen readers hear the new count after each word that is taken. */}
        <output className="text-slate-300">
          {t('game.words')} <strong className="text-emerald-400">{words.length}</strong>
          <span className="text-slate-400"> {t('game.ofPossible', { total })}</span>
        </output>
        <span
          role="timer"
          aria-label={t('game.timeLeft')}
          className={`font-mono text-2xl font-bold ${remaining <= LOW_TIME_SECONDS ? 'text-rose-400' : 'text-slate-100'}`}
        >
          {formatTime(remaining)}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <LetterTiles bigWord={bigWord} input={input} picked={picked} onTap={onTap} />
        <DefinitionHint word={bigWord} large />
      </div>

      <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-2">
        <div ref={shakeRef} className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              value={input}
              onChange={onChange}
              aria-label={t('game.input')}
              aria-invalid={error !== null}
              data-focus-first
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder={t('game.placeholder')}
              // Room for the clear button only while it shows, so the placeholder isn't cut off.
              className={`h-11 w-full rounded-xl bg-slate-800 pl-4 text-xl text-slate-100 lowercase outline-none ring-2 ring-slate-700 text-ellipsis placeholder:text-sm sm:placeholder:text-base focus:ring-amber-400 ${input === '' ? 'pr-4' : 'pr-11'}`}
            />
            {onClear && input !== '' && (
              <button
                type="button"
                onClick={onClear}
                onMouseDown={keepInputFocus}
                aria-label={t('game.clear')}
                title={t('game.clear')}
                className="btn btn-icon absolute top-1/2 right-2 h-8 w-8 -translate-y-1/2 text-lg"
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
          {onBackspace && (
            // Only on touch screens: a keyboard already has Backspace.
            <Button
              onClick={onBackspace}
              onMouseDown={keepInputFocus}
              disabled={input === ''}
              aria-label={t('game.backspace')}
              title={t('game.backspace')}
              variant="secondary"
              className="hidden text-xl ring-1 ring-slate-700 pointer-coarse:inline-flex"
            >
              <span aria-hidden="true">⌫</span>
            </Button>
          )}
          <Button type="submit" onMouseDown={keepInputFocus}>
            {t('game.add')}
          </Button>
        </div>
        <Alert className="min-h-6">
          {error === null ? '' : errorMessage(error, minLength, t)}
        </Alert>
        <output className="block min-h-6 text-slate-400">
          {checking && t('game.checking')}
          {!checking && note !== null && (
            <>
              <strong className="text-slate-100">{note.word}</strong> — {note.text}
            </>
          )}
        </output>
      </form>

      {/* Read out by screen readers when a word is added (the list itself is not a live region). */}
      <output className="sr-only" data-testid="word-announcement">
        {words[0] === undefined ? '' : t('game.announce', { word: words[0], count: words.length })}
      </output>

      <WordList words={words} emptyText={t('game.empty')} />

      {end && <EndGameButton {...end} text={t(END_TEXT[endKind])} leaveText={leaveKey ? t(leaveKey) : undefined} />}
    </section>
  );
};
