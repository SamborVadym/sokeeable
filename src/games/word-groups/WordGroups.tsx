import { GameTitle } from '../../components/GameTitle';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { GroupsIntro } from './components/GroupsIntro';
import { GroupsResults } from './components/GroupsResults';
import { GroupsRound } from './components/GroupsRound';
import { useWordGroups } from './hooks/useWordGroups';

/** Word Groups: sort the words on the board into groups that share something (3 groups of 3, or 4 of 4). */
export const WordGroups = () => {
  const game = useWordGroups();
  const { phase } = game.state;
  const atStart = phase === 'intro' || phase === 'loading';
  useGameStart(atStart);
  return (
    <div data-game="word-groups" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Word Groups</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {atStart && <GroupsIntro game={game} />}
      {(phase === 'playing' || phase === 'failed') && <GroupsRound game={game} />}
      {phase === 'finished' && <GroupsResults game={game} />}
    </div>
  );
};
