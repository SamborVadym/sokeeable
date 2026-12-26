import { useInRouterContext } from 'react-router';
import { Alert } from '../../../components/Alert';
import { DuelLimitNotice } from '../../../components/DuelLimitNotice';
import { useChallengeFriend } from '../hooks/useChallengeFriend';
import { useI18n } from '../hooks/useI18n';
import { useLaunch } from '../hooks/useLaunch';
import type { RoundRules } from '../types/round';

type Props = { ready: boolean; onStart: () => void; onStartDaily: () => void; onStartWith: (rules: RoundRules) => void };

const Starter = ({ ready, onStart, onStartDaily, onStartWith }: Props) => {
  const { t } = useI18n();
  const friend = useChallengeFriend();
  useLaunch(ready, { start: onStart, startDaily: onStartDaily, startWith: onStartWith, startDuel: friend.challenge });
  // "Start a new duel" (`?play=duel`) lands on the start screen when the duel isn't made: it says why.
  if (friend.limit !== null) return <DuelLimitNotice limit={friend.limit} className="mb-4 text-center" />;
  if (friend.failed) return <Alert className="mb-4 text-center">{t('duel.createFailed')}</Alert>;
  return null;
};

/** Starts what the address asks for (see `useLaunch`). Renders nothing but a failed duel's reason (and nothing outside a router). */
export const LaunchFromAddress = (props: Props) => (useInRouterContext() ? <Starter {...props} /> : null);
