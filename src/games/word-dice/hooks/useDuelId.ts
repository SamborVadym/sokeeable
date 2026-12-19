import { useSearchParams } from 'react-router';
import { duelIdFrom } from '../utils/duel';

/** The duel of `?duel=<id>`, or null on the plain game page. */
export const useDuelId = (): string | null => {
  const [params] = useSearchParams();
  return duelIdFrom(params.get('duel'));
};
