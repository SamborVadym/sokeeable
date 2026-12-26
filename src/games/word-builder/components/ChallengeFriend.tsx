import { useCanChallenge, useChallengeFriend } from '../hooks/useChallengeFriend';
import { useI18n } from '../hooks/useI18n';
import { Button } from '../../../components/Button';
import { Alert } from '../../../components/Alert';
import { DuelLimitNotice } from '../../../components/DuelLimitNotice';
import { PlayWithClassButton } from '../../../components/class/PlayWithClassButton';

const ChallengeButton = () => {
  const { t } = useI18n();
  const friend = useChallengeFriend();
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" disabled={friend.busy} onClick={friend.challenge} variant="secondary">
          {t('duel.challengeFriend')}
        </Button>
        <PlayWithClassButton game="word-builder" />
      </div>
      {friend.failed && (
        <Alert>
          {t('duel.createFailed')}
        </Alert>
      )}
      {friend.limit !== null && <DuelLimitNotice limit={friend.limit} />}
    </div>
  );
};

/** On the start screen, signed in: makes a duel and opens it to share the link. */
export const ChallengeFriend = () => (useCanChallenge() ? <ChallengeButton /> : null);
