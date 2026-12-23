import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { GameStartContext } from '../hooks/useGameStart';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useFocusRescue } from '../hooks/useFocusRescue';
import { useGameShell } from '../hooks/useGameShell';
import { useI18n } from '../hooks/useI18n';
import { LeaveGuardContext } from '../hooks/useLeaveGuard';
import { EndGameQuestion } from './EndGameQuestion';
import { LeaveBlocker } from './LeaveBlocker';

type Props = { path: string; title: string; children: ReactNode };

/**
 * What every game page has around the game: a back link. On the game's start screen it goes home;
 * on any other screen (a round, the results, a duel) it goes back to the game's start screen.
 * While a round is on, leaving it (this link, the menu, the browser's Back) asks "End the game?" first.
 */
export const GameShell = ({ path, title, children }: Props) => {
  const { t } = useI18n();
  const shell = useGameShell(path);
  useDocumentTitle(title);
  const boxRef = useFocusRescue<HTMLDivElement>();
  const { leave } = shell;
  return (
    <div ref={boxRef} className="flex flex-col gap-6">
      {shell.atStart ? (
        <Link to="/" className="back-link">
          {t('game.backHome')}
        </Link>
      ) : (
        <Link to={path} className="back-link" onClick={shell.backToGame}>
          {t('game.backToGame', { game: title })}
        </Link>
      )}
      {leave.canBlock && <LeaveBlocker shouldBlock={leave.shouldBlock} ask={leave.ask} />}
      {leave.question && <EndGameQuestion {...leave.question} />}
      <LeaveGuardContext value={leave.hold}>
        <GameStartContext value={shell.report}>
          {/* A new key remounts the game, so it opens on its start screen again. */}
          <Fragment key={shell.visit}>{children}</Fragment>
        </GameStartContext>
      </LeaveGuardContext>
    </div>
  );
};
