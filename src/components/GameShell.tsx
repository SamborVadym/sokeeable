import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { GameStartContext } from '../hooks/useGameStart';
import { useGameShell } from '../hooks/useGameShell';
import { useI18n } from '../hooks/useI18n';

type Props = { path: string; title: string; children: ReactNode };

/**
 * What every game page has around the game: a back link. On the game's start screen it goes home;
 * on any other screen (a round, the results, a duel) it goes back to the game's start screen.
 */
export const GameShell = ({ path, title, children }: Props) => {
  const { t } = useI18n();
  const shell = useGameShell();
  return (
    <div className="flex flex-col gap-6">
      {shell.atStart ? (
        <Link to="/" className="back-link">
          {t('game.backHome')}
        </Link>
      ) : (
        <Link to={path} className="back-link" onClick={shell.restart}>
          {t('game.backToGame', { game: title })}
        </Link>
      )}
      <GameStartContext value={shell.report}>
        {/* A new key remounts the game, so it opens on its start screen again. */}
        <Fragment key={shell.visit}>{children}</Fragment>
      </GameStartContext>
    </div>
  );
};
