import { MascotLoading } from '../components/MascotLoading';
import { Suspense } from 'react';
import { GameShell } from '../components/GameShell';
import type { GameEntry } from '../data/games';
import { useI18n } from '../hooks/useI18n';
import { useRememberGame } from '../hooks/useLastGame';

type Props = { game: GameEntry };

/** A game's page: the back link (to the page the player came from, or back to the game's start screen), and the game itself, loaded on demand. Signed in, it is remembered as the last game ("Continue" on the home page). */
export const GamePage = ({ game }: Props) => {
  const { t } = useI18n();
  const Game = game.component;
  useRememberGame(game.id);
  return (
    <GameShell path={game.path} title={t(`game.${game.id}.title`)} description={t(`seo.${game.id}.description`)} look={game}>
      <Suspense fallback={<MascotLoading text={t('game.loading')} size="page" />}>
        <Game />
      </Suspense>
    </GameShell>
  );
};
