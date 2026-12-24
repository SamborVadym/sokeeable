import { MascotLoading } from '../../components/MascotLoading';
import { Game } from './components/Game';
import { MyWordsButton } from './components/MyWordsButton';
import { MyWordsScreen } from './components/MyWordsScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { SettingsButton } from './components/SettingsButton';
import { SettingsScreen } from './components/SettingsScreen';
import { useI18n } from './hooks/useI18n';
import { LearnerContext } from './hooks/useLearner';
import { useApp } from './hooks/useApp';
import { CollectionContext } from './hooks/useCollection';
import { SavedWordsContext } from './hooks/useSavedWords';
import { Alert } from '../../components/Alert';
import { GameTitle } from '../../components/GameTitle';

/** Word Builder as a Sokeeable module: the theme and the interface language come from Sokeeable. */
export const WordBuilder = () => {
  const app = useApp();
  const { dictionary, settings } = app;
  const { t } = useI18n();

  return (
    <LearnerContext value={settings.level}>
    <SavedWordsContext value={app.savedWords}>
    <CollectionContext value={app.collection}>
    <div data-animations={settings.animations ? 'on' : 'off'} className="relative mx-auto flex w-full max-w-3xl flex-col items-center gap-8 pt-2 text-slate-100">
      {/* One row: the title keeps the middle column (also when "My words" is hidden) and wraps before it ever reaches the buttons. */}
      <header className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
        <MyWordsButton count={app.savedWords.words.length} disabled={app.playing} open={app.page === 'words'} onClick={app.toggleWords} />
        <GameTitle className="col-start-2 justify-center text-center">Word Builder</GameTitle>
        {app.showSettings && <SettingsButton disabled={app.playing} open={app.page === 'settings'} onClick={app.toggleSettings} />}
      </header>
      {app.page === 'settings' && (
        <SettingsScreen settings={settings} onChange={app.updateSettings} onBack={app.closePage} />
      )}
      {app.page === 'words' && <MyWordsScreen onBack={app.closePage} onReview={app.openReview} />}
      {app.page === 'review' && <ReviewScreen onBack={app.closePage} onPlayRound={app.playRound} onPlayingChange={app.onPlayingChange} />}
      {app.page === 'game' && dictionary.status === 'loading' && <MascotLoading text={t('app.loading')} />}
      {app.page === 'game' && dictionary.status === 'error' && (
        <Alert>
          {t('app.dictionaryError')}
        </Alert>
      )}
      {dictionary.status === 'ready' && (
        // Stays mounted behind "My words" and the review, so the results you were looking at are still there when you come back.
        <div className={app.page === 'words' || app.page === 'review' ? 'hidden' : 'contents'}>
          {app.page !== 'settings' && (
            <Game
              dictionary={dictionary.words}
              durationSeconds={settings.durationMinutes * 60}
              minLength={settings.minWordLength}
              sound={settings.sound}
              animations={settings.animations}
              onPlayingChange={app.onPlayingChange}
            />
          )}
        </div>
      )}
    </div>
    </CollectionContext>
    </SavedWordsContext>
    </LearnerContext>
  );
};
