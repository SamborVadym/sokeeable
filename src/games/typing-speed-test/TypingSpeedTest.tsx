import { AppearanceBar } from './components/AppearanceBar';
import { CertificatePanel } from './components/CertificatePanel';
import { Controls } from './components/Controls';
import { DurationFromAddress } from './components/DurationFromAddress';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryList } from './components/HistoryList';
import { MistakesBreakdown } from './components/MistakesBreakdown';
import { Results } from './components/Results';
import { SettingsBar } from './components/SettingsBar';
import { TypingArea } from './components/TypingArea';
import { useI18n } from './hooks/useI18n';
import { useAppearance } from './hooks/useAppearance';
import { useCertificate } from './hooks/useCertificate';
import { useEndTest } from './hooks/useEndTest';
import { useKeyboardFocus } from './hooks/useKeyboardFocus';
import { TOUCH_QUERY, useMediaQuery } from './hooks/useMediaQuery';
import { useTypingTest } from './hooks/useTypingTest';
import { useGameStart } from '../../hooks/useGameStart';
import { GameTitle } from '../../components/GameTitle';

/** Typing Speed Test as a Sokeeable module: the theme is Sokeeable's. */
export const TypingSpeedTest = () => {
  const test = useTypingTest();
  // "End game" during the countdown or the test: asks, then shows the end screen (the test doesn't count).
  const end = useEndTest(test);
  const certificate = useCertificate(test.lastResult);
  const { t } = useI18n();
  useGameStart(test.status === 'idle');
  const isTouch = useMediaQuery(TOUCH_QUERY);
  const { areaRef, onFocus } = useKeyboardFocus(isTouch);
  const { appearance, textStyle, selectTextSize } = useAppearance();

  return (
    <ErrorBoundary t={t}>
    <div data-game="typing-speed-test" className="mx-auto flex w-full max-w-4xl flex-col gap-8 py-2 text-slate-200">
      <DurationFromAddress onChoose={test.chooseDurationOnce} onStart={test.start} />
      <header className="flex flex-col items-center gap-4">
        <GameTitle className="justify-center">Typing Speed Test</GameTitle>
        <SettingsBar
          settings={test.settings}
          onSelectDuration={test.selectDuration}
          onSelectVariant={test.selectVariant}
          onToggleStopOnError={test.toggleStopOnError}
        />
        <AppearanceBar appearance={appearance} onSelectTextSize={selectTextSize} />
      </header>
      {test.status === 'finished' ? (
        <>
          <Results
            stats={test.stats}
            isNewBest={test.isNewBest}
            showRawWpm={!test.settings.stopOnError}
            chart={test.chart}
            onPlayAgain={test.playAgain}
            shareable={test.lastResult !== null}
            ended={test.endedEarly}
          />
          <MistakesBreakdown
            missedWords={test.missedWords}
            missedKeys={test.missedKeys}
            keyHeat={test.keyHeat}
            onPractice={test.practiceMissedWords}
          />
          {test.lastResult !== null && <CertificatePanel {...certificate} />}
        </>
      ) : (
        <TypingArea
          {...test}
          textStyle={textStyle}
          isTouch={isTouch}
          areaRef={areaRef}
          onFocus={onFocus}
        />
      )}
      <Controls isTouch={isTouch} onRestart={test.restart} onNewText={test.newText} end={test.status === 'running' || test.status === 'countdown' ? end : null} />
      <HistoryList history={test.history} best={test.best} />
    </div>
    </ErrorBoundary>
  );
};
