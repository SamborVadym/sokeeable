import { useInRouterContext } from 'react-router';
import { usePlayFromAddress } from '../../../hooks/usePlayFromAddress';
import { useDurationFromAddress } from '../hooks/useDurationFromAddress';
import type { Duration } from '../types/settings';

type Props = { onChoose: (duration: Duration) => void; onStart: () => void };

const Chooser = ({ onChoose, onStart }: Props) => {
  const pending = useDurationFromAddress(onChoose);
  usePlayFromAddress(onStart, !pending);
  return null;
};

/**
 * Applies a test length from the address (see `useDurationFromAddress`), then starts the test when the address asks
 * for it (`?play=round`, see `usePlayFromAddress`). Renders nothing (and nothing outside a router).
 */
export const DurationFromAddress = (props: Props) => {
  const routed = useInRouterContext();
  return routed ? <Chooser {...props} /> : null;
};
