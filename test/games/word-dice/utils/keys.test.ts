import { keyAction } from '../../../../src/games/word-dice/utils/keys';

const key = (value: string, extra: Partial<Parameters<typeof keyAction>[0]> = {}) =>
  keyAction({ key: value, ctrlKey: false, metaKey: false, altKey: false, target: document.body, ...extra });

describe('keys during a round', () => {
  it('reads letters, Backspace, Enter and Esc', () => {
    expect(key('A')).toEqual({ kind: 'letter', letter: 'a' });
    expect(key('Backspace')).toEqual({ kind: 'back' });
    expect(key('Enter')).toEqual({ kind: 'send' });
    expect(key('Escape')).toEqual({ kind: 'clear' });
    expect(key('1')).toBeNull();
    expect(key('ї')).toBeNull();
  });

  it('leaves shortcuts, form fields and Enter on a button alone', () => {
    expect(key('a', { metaKey: true })).toBeNull();
    expect(key('a', { ctrlKey: true })).toBeNull();
    expect(key('a', { altKey: true })).toBeNull();
    expect(key('a', { target: document.createElement('input') })).toBeNull();
    expect(key('Enter', { target: document.createElement('button') })).toBeNull();
    expect(key('a', { target: null })).toEqual({ kind: 'letter', letter: 'a' });
  });
});
