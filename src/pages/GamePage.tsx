import { Suspense } from 'react';
import { GameShell } from '../components/GameShell';
import type { GameEntry } from '../data/games';
import { useI18n } from '../hooks/useI18n';

type Props = { game: GameEntry };

/** A game's page: the back link (home, or back to the game's start screen), and the game itself, loaded on demand. */
export const GamePage = ({ game }: Props) => {
  const { t } = useI18n();
  const Game = game.component;
  return (
    <GameShell path={game.path} title={t(`game.${game.id}.title`)}>
      <Suspense fallback={<p className="text-slate-400">{t('game.loading')}</p>}>
        <Game />
      </Suspense>
    </GameShell>
  );
};
