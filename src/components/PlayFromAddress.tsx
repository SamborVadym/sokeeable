import { useInRouterContext } from 'react-router';
import { usePlayFromAddress } from '../hooks/usePlayFromAddress';

type Props = { onStart: () => void; ready?: boolean };

const Starter = ({ onStart, ready }: Props) => {
  usePlayFromAddress(onStart, ready);
  return null;
};

/** Starts a round when the address asks for one (see `usePlayFromAddress`). Renders nothing (and nothing outside a router). */
export const PlayFromAddress = (props: Props) => (useInRouterContext() ? <Starter {...props} /> : null);
