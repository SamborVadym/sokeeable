import type { RefObject } from 'react';
import { LiveStats } from './LiveStats';
import { StartOverlay } from './StartOverlay';
import { TextDisplay } from './TextDisplay';
import type { TextSizeStyle } from '../types/appearance';
import type { TypingTest } from '../hooks/useTypingTest';
import { useI18n } from '../hooks/useI18n';

type TypingAreaProps = {
  textStyle: TextSizeStyle;
  isTouch: boolean;
  areaRef: RefObject<HTMLElement | null>;
  onFocus: () => void;
} & Pick<
  TypingTest,
  | 'isPractice'
  | 'text'
  | 'paragraphStarts'
  | 'hasError'
  | 'mistakes'
  | 'errorIndexes'
  | 'typed'
  | 'status'
  | 'countdown'
  | 'start'
  | 'stats'
  | 'remainingSeconds'
  | 'inputRef'
  | 'onChange'
  | 'onKeyDown'
  | 'onPaste'
  | 'focusInput'
>;

export const TypingArea = ({
  textStyle,
  isTouch,
  areaRef,
  onFocus,
  isPractice,
  text,
  paragraphStarts,
  hasError,
  mistakes,
  errorIndexes,
  typed,
  status,
  countdown,
  start,
  stats,
  remainingSeconds,
  inputRef,
  onChange,
  onKeyDown,
  onPaste,
  focusInput,
}: TypingAreaProps) => {
  const { t } = useI18n();
  return (
    <section ref={areaRef} className="flex scroll-mt-2 flex-col gap-4">
      {isPractice && (
        <p className="text-center text-sm text-amber-300">
          {t('typing.practice')}
        </p>
      )}
      <LiveStats remainingSeconds={remainingSeconds} wpm={stats.wpm} accuracy={stats.accuracy} />
      <div className="relative">
        <input
          ref={inputRef}
          value={typed}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onFocus={onFocus}
          enterKeyHint="done"
          aria-label={t('typing.inputLabel')}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="peer absolute inset-0 h-full w-full cursor-text opacity-0"
        />
        {/* Mouse and touch only: keyboard users reach the input itself with Tab. */}
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <div className="relative cursor-text" onClick={focusInput}>
          <TextDisplay
            text={text}
            paragraphStarts={paragraphStarts}
            typed={typed}
            hasError={hasError}
            errorIndexes={errorIndexes}
            mistakes={mistakes}
            shakeOnMistake={!isTouch}
            textStyle={textStyle}
          />
          <StartOverlay status={status} countdown={countdown} onStart={start} />
        </div>
        {/* Its room is kept while hidden, so the buttons below never move when the text loses focus (a first click on End game was lost). */}
        <p className="mt-2 invisible text-center text-sm text-slate-500 peer-[:not(:focus)]:visible">
          {isTouch ? t('typing.tapToKeep') : t('typing.clickToKeep')}
        </p>
      </div>
      {status === 'idle' && (
        <p className="text-center text-sm text-slate-500">
          {t('start.timerNote')}
        </p>
      )}
    </section>
  );
};
