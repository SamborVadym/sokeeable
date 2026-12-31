import { fireEvent, renderHook } from '@testing-library/react';
import { useDiceKeys } from '../../../../src/games/word-dice/hooks/useDiceKeys';
import type { DiceRoundApi } from '../../../../src/games/word-dice/hooks/useDiceRound';

afterEach(() => document.querySelector('dialog')?.remove());

test('typing leaves the dice alone while a dialog is open over the board, and Esc stays the dialog’s', () => {
  const round = { type: jest.fn(), back: jest.fn(), send: jest.fn(), clear: jest.fn() };
  renderHook(() => useDiceKeys(round as unknown as DiceRoundApi, true));
  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.setAttribute('open', '');
  fireEvent.keyDown(window, { key: 'a' });
  // Not prevented, so Esc still reaches the dialog.
  expect(fireEvent.keyDown(window, { key: 'Escape' })).toBe(true);
  expect(round.type).not.toHaveBeenCalled();
  expect(round.clear).not.toHaveBeenCalled();

  dialog.removeAttribute('open');
  fireEvent.keyDown(window, { key: 'a' });
  expect(round.type).toHaveBeenCalledWith('a');
});
