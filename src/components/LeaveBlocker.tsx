import type { BlockerFunction } from 'react-router';
import { useLeaveBlocker } from '../hooks/useLeaveBlocker';

type Props = { shouldBlock: BlockerFunction; ask: (next: () => void, cancel: () => void) => void };

/** Renders nothing: it only holds back leaving a round through the router (needs a data router). */
export const LeaveBlocker = ({ shouldBlock, ask }: Props) => {
  useLeaveBlocker(shouldBlock, ask);
  return null;
};
