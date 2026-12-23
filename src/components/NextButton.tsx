import type { ComponentProps } from 'react';
import { useFocusOnMount } from '../hooks/useFocusOnMount';
import { Button } from './Button';

/**
 * "Next" / "Finish" after an answer: it takes the focus as it appears (the answer just picked is disabled, so the focus
 * would fall to the top of the page), and Enter goes on from here. Every game with a Next step uses it.
 */
export const NextButton = (props: ComponentProps<typeof Button>) => {
  const ref = useFocusOnMount<HTMLButtonElement>();
  return <Button ref={ref} {...props} />;
};
