import { useInRouterContext } from 'react-router';
import { usePlayFromAddress, type PlayRequest } from '../hooks/usePlayFromAddress';

type Props = { onStart: () => void; ready?: boolean | undefined; play?: PlayRequest | undefined };

const Starter = ({ onStart, ready, play }: Props) => {
  usePlayFromAddress(onStart, ready, play);
  return null;
};

/** Starts a round (or, with `play="duel"`, makes a duel) when the address asks for one (see `usePlayFromAddress`). Renders nothing (and nothing outside a router). */
export const PlayFromAddress = (props: Props) => (useInRouterContext() ? <Starter {...props} /> : null);
