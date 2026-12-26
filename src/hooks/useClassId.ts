import { useSearchParams } from 'react-router';
import { classIdFrom } from '../utils/classGame';

/** The class game of `?class=<id>`, or null on the plain game page. */
export const useClassId = (): string | null => {
  const [params] = useSearchParams();
  return classIdFrom(params.get('class'));
};
