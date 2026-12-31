import { fireEvent, renderHook } from '@testing-library/react';
import { useSwipeKeys } from '../../../../src/games/swipe-cards/hooks/useSwipeKeys';

afterEach(() => document.querySelector('dialog')?.remove());

test('the arrows leave the card alone while a dialog is open over the board', () => {
  const answer = jest.fn();
  renderHook(() => useSwipeKeys(answer, true));
  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.setAttribute('open', '');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(answer).not.toHaveBeenCalled();

  dialog.removeAttribute('open');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(answer).toHaveBeenCalledWith(true);
});
