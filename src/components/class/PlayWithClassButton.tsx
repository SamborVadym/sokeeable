import { usePlayWithClass } from '../../hooks/usePlayWithClass';
import { useI18n } from '../../hooks/useI18n';
import type { ClassGameName } from '../../types/classGame';
import { Alert } from '../Alert';
import { Button } from '../Button';

type Props = { game: ClassGameName };

/** "Play with class" beside a game's Start and "Challenge a friend": only a signed-in teacher sees it. Same size as them. */
export const PlayWithClassButton = ({ game }: Props) => {
  const { t } = useI18n();
  const play = usePlayWithClass(game);
  if (!play.can) return null;
  return (
    <>
      <Button type="button" variant="secondary" disabled={play.state === 'creating'} onClick={play.create}>
        {play.state === 'creating' ? t('classGame.creating') : t('classGame.playWithClass')}
      </Button>
      {play.state === 'failed' && <Alert className="basis-full">{t('classGame.createFailed')}</Alert>}
    </>
  );
};
