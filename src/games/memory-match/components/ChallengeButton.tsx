import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { DuelLimitNotice } from '../../../components/DuelLimitNotice';
import type { DuelCreateState } from '../../../types/duelLimit';
import { useI18n } from '../hooks/useI18n';

export type Challenge = { can: boolean; state: DuelCreateState; limit: number | null; onChallenge: () => void };

type Props = { challenge: Challenge };

/** "Challenge a friend": makes a duel on a new board (accounts only). */
export const ChallengeButton = ({ challenge }: Props) => {
  const { t } = useI18n();
  if (!challenge.can) return null;
  return (
    <>
      <Button type="button" variant="secondary" disabled={challenge.state === 'creating'} onClick={challenge.onChallenge}>
        {challenge.state === 'creating' ? t('duel.creating') : t('duel.challenge')}
      </Button>
      {challenge.state === 'failed' && <Alert className="basis-full">{t('duel.createFailed')}</Alert>}
      {challenge.state === 'limit' && challenge.limit !== null && <DuelLimitNotice limit={challenge.limit} className="basis-full" />}
    </>
  );
};
