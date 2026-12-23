import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { parseSkip, SKIP_PARAM } from '../utils/share';

/**
 * A friend's shared result (`?skip=<big word>`): the big word their next plain round must not be, and `drop`, which takes
 * it off the address once a round has used it, so only the first round is kept off the sharer's word.
 */
export const useFriendSkip = () => {
  const [params, setParams] = useSearchParams();
  const skip = parseSkip(params.get(SKIP_PARAM));
  const drop = useCallback(() => {
    setParams(
      (current) => {
        current.delete(SKIP_PARAM);
        return current;
      },
      { replace: true },
    );
  }, [setParams]);
  return { skip, drop };
};
