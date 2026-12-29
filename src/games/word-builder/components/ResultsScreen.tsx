import { MascotCheer } from '../../../components/MascotCheer';
import { useCountUp } from '../../../hooks/useCountUp';
import { cheerMood } from '../../../utils/mascot';
import { useFocusOnMount } from '../../../hooks/useFocusOnMount';
import { longestWord, sortForResults } from '../utils/game';
import { encouragement } from '../utils/encouragement';
import { resultWords, totalWords } from '../utils/possible';
import type { ChallengeOutcome, ChallengePlace } from '../types/checked';
import type { DailyStatus } from '../types/daily';
import type { ScoreUpdate } from '../types/scores';
import type { Stats } from '../types/stats';
import { missedWords } from '../utils/missed';
import { AllWordsList } from './AllWordsList';
import { DefinitionHint } from './DefinitionHint';
import { challengeShare } from '../utils/share';
import { ShareControls } from './ShareControls';
import { StatsPanel } from './StatsPanel';
import { MissedWords } from './MissedWords';
import { WordList } from './WordList';
import { HomeButton } from '../../../components/HomeButton';
import { Button } from '../../../components/Button';
import { useI18n } from '../hooks/useI18n';
import { useResetTimes } from '../../../hooks/useResetTimes';

type Props = {
  bigWord: string;
  words: readonly string[];
  possible: readonly string[];
  best?: ScoreUpdate | null;
  /** Set when this round was the daily word. */
  daily?: DailyStatus | null;
  /** The daily challenge: its number and whether this attempt counts on the daily board. */
  challenge?: ChallengeOutcome | null;
  /** How many of the round's words are new to the collection (signed in). */
  newWords?: number | null;
  /** Where a counted challenge attempt landed on the day's board. */
  place?: ChallengePlace | null;
  /** The player pressed "End game" before the time ran out. */
  endedEarly?: boolean;
  /** "End game" stopped a round that therefore doesn't count. */
  notCounted?: boolean;
  stats?: Stats | undefined;
  showAll: boolean;
  onToggleShowAll: () => void;
  onPlayAgain: () => void;
  /** After the daily word the button starts a plain round, so it says "New round". */
  newRound?: boolean;
};


export const ResultsScreen = ({
  bigWord,
  words,
  possible,
  best = null,
  daily = null,
  challenge = null,
  place = null,
  newWords = null,
  endedEarly = false,
  notCounted = false,
  stats,
  showAll,
  onToggleShowAll,
  onPlayAgain,
  newRound = false,
}: Props) => {
  const { t } = useI18n();
  const { day } = useResetTimes();
  const shownScore = useCountUp(words.length);
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const longest = longestWord(words);
  const missed = missedWords(possible, words);
  // After "End game" the answers stay hidden (Vadym), so leaving early can't be used to peek at the words.
  const revealAnswers = !endedEarly;
  return (
    <section className="flex flex-col items-center gap-6 text-center">
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-slate-100 outline-none">{endedEarly ? t('results.roundOver') : t('results.timesUp')}</h2>
      <MascotCheer mood={cheerMood(words.length >= 5)} seed={words.length} />
      {notCounted && (
        <p className="text-slate-400" data-testid="round-ended">
          {t('results.ended')}
        </p>
      )}
      {challenge !== null && (
        <p className="text-slate-300" data-testid="challenge">
          {challenge.counted
            ? t('results.challengeCounted', { number: challenge.number ?? '' })
            : t('results.challengePractice', { number: challenge.number ?? '' })}
        </p>
      )}
      {place !== null && (
        <p className="text-xl font-extrabold text-amber-400" data-testid="challenge-place">
          {t('results.challengePlace', { place: place.place, total: place.total })}
        </p>
      )}
      {daily !== null && (
        <p className="font-semibold text-amber-400" data-testid="daily-streak">
          {t('results.dailyDone', { count: daily.streak, days: t('unit.days', { count: daily.streak }) })}{' '}
          <span className="font-normal text-slate-300" data-testid="daily-next">
            {t('start.dailyNext', { time: day })}
          </span>
        </p>
      )}
      <p className="text-slate-300">
        {t('results.word')} <strong className="text-amber-400 uppercase">{bigWord}</strong>
        <DefinitionHint word={bigWord} large />
      </p>
      <p className="text-5xl font-bold text-emerald-400" data-testid="score">
        {shownScore}
      </p>
      {newWords !== null && newWords > 0 && (
        <p className="font-bold text-fuchsia-300" data-testid="new-words">
          {t('results.newWords', { count: newWords })}
        </p>
      )}
      <p className="text-slate-300">
        {t('results.foundOf', { count: words.length, total: totalWords(possible, words) })}
      </p>
      {!endedEarly && (
        <p className="text-lg font-semibold text-amber-400" data-testid="encouragement">
          {encouragement(words.length, totalWords(possible, words), best?.isNewBest ?? false, t)}
        </p>
      )}
      {best !== null && (
        <p className={best.isNewBest ? 'font-semibold text-emerald-400' : 'text-slate-400'} data-testid="best">
          {best.isNewBest ? `${t('results.newBest')} ` : ''}{t('results.best', { word: best.current.words[bigWord] ?? 0, overall: best.current.overall })}
        </p>
      )}
      {stats && <StatsPanel stats={stats} />}
      {longest !== null && (
        <p className="text-slate-400">
          {t('results.longest')} <strong className="text-slate-100">{longest}</strong>
        </p>
      )}
      {showAll && revealAnswers ? (
        <AllWordsList words={resultWords(possible, words)} />
      ) : (
        <WordList words={sortForResults(words)} emptyText={t('results.none')} />
      )}
      <div className="flex flex-wrap justify-center gap-3">
        {revealAnswers && (
          <Button size="lg" variant="secondary" onClick={onToggleShowAll} aria-pressed={showAll}>
            {showAll ? t('results.showMine') : t('results.showAll')}
          </Button>
        )}
        {!endedEarly && (
          <ShareControls
            content={{ bigWord, found: words.length, total: totalWords(possible, words), dailyStreak: daily?.streak ?? null,
              challenge: challengeShare(challenge, place),
            }}
          />
        )}
        <Button size="lg" onClick={onPlayAgain}>
          {newRound ? t('results.newRound') : t('results.playAgain')}
        </Button>
        <HomeButton size="lg" />
      </div>
      {revealAnswers && !showAll && <MissedWords words={missed.words} more={missed.more} />}
    </section>
  );
};
