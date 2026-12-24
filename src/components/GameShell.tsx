import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { GameStartContext } from '../hooks/useGameStart';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useFocusRescue } from '../hooks/useFocusRescue';
import { GameLookContext } from '../hooks/useGameLook';
import { useGameShell } from '../hooks/useGameShell';
import { useI18n } from '../hooks/useI18n';
import { LeaveGuardContext } from '../hooks/useLeaveGuard';
import type { GameLook } from '../types/game';
import { ACCENT_CLASSES } from '../utils/games';
import { EndGameQuestion } from './EndGameQuestion';
import { LeaveBlocker } from './LeaveBlocker';

type Props = { path: string; title: string; look: GameLook; children: ReactNode };

/**
 * What every game page has around the game: a back link. On the game's start screen it goes back to the page the
 * player came from, stepping back through the history like the browser's Back (the Games page when they came from
 * nowhere on the site, like a shared link);
 * on any other screen (a round, the results, a duel) it goes back to the game's start screen.
 * While a round is on, leaving it (this link, the menu, the browser's Back) asks "End the game?" first.
 * The game's colour (`look`) tints almost the whole window behind the page, a little more on the start screen, and colours its title.
 */
export const GameShell = ({ path, title, look, children }: Props) => {
  const { t } = useI18n();
  const shell = useGameShell(path);
  useDocumentTitle(title);
  const boxRef = useFocusRescue<HTMLDivElement>();
  const { leave } = shell;
  return (
    <div
      ref={boxRef}
      data-accent={look.accent}
      data-at-start={shell.atStart ? 'true' : undefined}
      className={`game-stage flex flex-col gap-6 ${ACCENT_CLASSES[look.accent].stage}`}
    >
      {shell.atStart ? (
        <Link to={shell.back.to} className="back-link" onClick={shell.back.onClick}>
          {t('profile.back')}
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
          <GameLookContext value={look}>
            {/* A new key remounts the game, so it opens on its start screen again. */}
            <Fragment key={shell.visit}>{children}</Fragment>
          </GameLookContext>
        </GameStartContext>
      </LeaveGuardContext>
    </div>
  );
};
