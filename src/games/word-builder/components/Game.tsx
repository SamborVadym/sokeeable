import { useEffect, useMemo } from 'react';
import { MascotLoading } from '../../../components/MascotLoading';
import { useI18n } from '../hooks/useI18n';
import { useBestScores } from '../hooks/useBestScores';
import { useChallengePlace } from '../hooks/useChallengePlace';
import { useCheckedSource } from '../hooks/useCheckedSource';
import { roundFromChecked } from '../utils/checked';
import { useDailyStreak } from '../hooks/useDailyStreak';
import { useFeedback } from '../hooks/useFeedback';
import { useFriendSkip } from '../hooks/useFriendSkip';
import { useGame } from '../hooks/useGame';
import { useRecordRound } from '../hooks/useRecordRound';
import { roundCounts } from '../utils/round';
import { useNewWords } from '../hooks/useNewWords';
import { useOnlineCheck } from '../hooks/useOnlineCheck';
import { useRoundSource } from '../hooks/useRoundSource';
import { useStats } from '../hooks/useStats';
import { useDuelId } from '../hooks/useDuel';
import { useClassId } from '../../../hooks/useClassId';
import { DuelsCard } from '../../../components/DuelsCard';
import { ChallengeFriend } from './ChallengeFriend';
import { ClassPage } from './ClassPage';
import { DuelLobby } from './DuelLobby';
import { AwayCheck } from '../../../components/away/AwayCheck';
import { useTurnAway } from '../../../hooks/useTurnAway';
import { LaunchFromAddress } from './LaunchFromAddress';
import { GameScreen } from './GameScreen';
import { ResultsScreen } from './ResultsScreen';
import { StartScreen } from './StartScreen';
import { useGameStart } from '../../../hooks/useGameStart';

type Props = {
  dictionary: ReadonlySet<string>;
  durationSeconds: number;
  minLength: number;
  onPlayingChange?: (playing: boolean) => void;
  sound: boolean;
  animations: boolean;
};

export const Game = ({ dictionary, durationSeconds, minLength, onPlayingChange, sound, animations }: Props) => {
  const { t } = useI18n();
  const feedback = useFeedback({ sound, animations });
  const rounds = useRoundSource();
  const lookup = useOnlineCheck();
  const duelId = useDuelId();
  const classId = useClassId();
  const checked = useCheckedSource();
  const friend = useFriendSkip();
  const game = useGame({ dictionary, durationSeconds, minLength, onFeedback: feedback.play, rounds, lookup, checked, skip: friend.skip, onSkipUsed: friend.drop });
  const stored = useMemo(
    () =>
      game.checkedRound ? roundFromChecked(game.checkedRound, { bigWord: game.bigWord, minutes: game.minutes, minLength: game.minLength }) : null,
    [game.checkedRound, game.bigWord, game.minutes, game.minLength],
  );
  // Only a round played to its end with a word is a played round: it counts for neither the streak nor the stats otherwise.
  const counted = game.phase === 'finished' && roundCounts(game.endedEarly, game.words.length);
  const round = useRecordRound({
    // A checked round is written by the database itself.
    counted: counted && !game.checked,
    bigWord: game.bigWord,
    words: game.words,
    possible: game.possible,
    durationMinutes: game.minutes,
    minWordLength: game.minLength,
    // A practice attempt at the daily challenge doesn't count for the daily streak.
    dailyDate: game.challenge && !game.challenge.counted ? null : game.dailyDate,
    stored,
  });
  const best = useBestScores({
    // A round stopped with "End game" doesn't count, so it sets no best.
    finished: game.phase === 'finished' && !game.endedEarly,
    bigWord: game.bigWord,
    score: game.words.length,
    durationMinutes: game.minutes,
    minWordLength: game.minLength,
    round: game.endedEarly ? null : round,
  });
  const daily = useDailyStreak({ finished: counted && game.challenge?.counted !== false, dailyDate: game.dailyDate });
  const stats = useStats({ finished: counted, score: game.words.length });
  const place = useChallengePlace(game.challenge);
  const newWords = useNewWords(counted, game.words);
  const playing = game.phase === 'playing';
  // Leaving the game during a duel or class turn: the other player or the teacher sees it.
  const away = useTurnAway('word-builder', classId ? 'class' : 'duel', classId ?? duelId, playing);
  useGameStart(game.phase === 'idle' && !duelId && !classId);

  useEffect(() => {
    onPlayingChange?.(playing);
    return () => onPlayingChange?.(false);
  }, [playing, onPlayingChange]);

  if (game.phase === 'playing') {
    return (
      <>
      <GameScreen
        bigWord={game.bigWord}
        minLength={game.minLength}
        words={game.words}
        input={game.input}
        picked={game.picked}
        error={game.error}
        remaining={game.remaining}
        checking={game.checking}
        total={game.total}
        onChange={game.handleChange}
        onSubmit={game.handleSubmit}
        onTap={game.tap}
        onBackspace={game.backspace}
        onClear={game.clear}
        shakeRef={feedback.shakeRef}
        end={{ confirming: game.confirmingEnd, onAsk: game.askEnd, onConfirm: game.endNow, onCancel: game.cancelEnd, onLeave: game.endNow }}
        endKind={classId ? 'class' : duelId ? 'duel' : game.checked ? 'checked' : 'round'}
      />
      <AwayCheck away={away} />
      </>
    );
  }
  // A duel or class turn has no end screen of its own: it is saved, then its duel or class page shows the result.
  if (game.savingTurn) return <MascotLoading text={t('results.savingTurn')} />;
  if (game.phase === 'finished') {
    return (
      <ResultsScreen
        bigWord={game.bigWord}
        words={game.words}
        possible={game.possible}
        best={best}
        daily={game.daily && counted && game.challenge?.counted !== false ? daily : null}
        challenge={game.challenge}
        place={place}
        newWords={newWords}
        endedEarly={game.endedEarly}
        // A counted daily attempt is on the day's board however it ended; until the database has said, say nothing.
        notCounted={game.endedEarly && (!game.checked || game.challenge?.counted === false)}
        stats={stats}
        showAll={game.showAll}
        onToggleShowAll={game.toggleShowAll}
        onPlayAgain={game.playAgain}
        newRound={game.newRound}
      />
    );
  }
  if (classId) return <ClassPage key={classId} id={classId} onPlay={() => game.startClass(classId)} failed={game.startFailed} />;
  if (duelId) return <DuelLobby id={duelId} onPlay={game.startDuel} starting={game.starting} startFailed={game.startFailed} />;
  return (
    <>
    <LaunchFromAddress ready={!game.starting} onStart={game.start} onStartDaily={game.startDaily} onStartWith={game.startWith} />
    <StartScreen
      minutes={durationSeconds / 60}
      minLength={minLength}
      daily={daily}
      onStart={game.start}
      onStartDaily={game.startDaily}
      starting={game.starting}
      startFailed={game.startFailed}
      stats={stats}
      fromFriend={friend.skip !== null}
    />
    <ChallengeFriend />
    <DuelsCard />
    </>
  );
};
