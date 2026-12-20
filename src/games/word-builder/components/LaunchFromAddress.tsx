import { useInRouterContext } from 'react-router';
import { useChallengeFriend } from '../hooks/useChallengeFriend';
import { useLaunch } from '../hooks/useLaunch';
import type { RoundRules } from '../types/round';

type Props = { ready: boolean; onStart: () => void; onStartDaily: () => void; onStartWith: (rules: RoundRules) => void };

const Starter = ({ ready, onStart, onStartDaily, onStartWith }: Props) => {
  const { challenge } = useChallengeFriend();
  useLaunch(ready, { start: onStart, startDaily: onStartDaily, startWith: onStartWith, startDuel: challenge });
  return null;
};

/** Starts what the address asks for (see `useLaunch`). Renders nothing (and nothing outside a router). */
export const LaunchFromAddress = (props: Props) => (useInRouterContext() ? <Starter {...props} /> : null);
