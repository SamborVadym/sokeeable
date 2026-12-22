import { keyAction } from '../../../../src/games/guess-the-word/utils/keys';

const key = (value: string, extra: Partial<Parameters<typeof keyAction>[0]> = {}) =>
  keyAction({ key: value, ctrlKey: false, metaKey: false, altKey: false, target: null, ...extra });

describe('keys', () => {
  it('types letters, deletes and sends', () => {
    expect(key('A')).toEqual({ kind: 'letter', letter: 'a' });
    expect(key('Backspace')).toEqual({ kind: 'back' });
    expect(key('Enter')).toEqual({ kind: 'send' });
  });

  it('leaves shortcuts, other keys, form fields and buttons alone', () => {
    expect(key('a', { metaKey: true })).toBeNull();
    expect(key('1')).toBeNull();
    expect(key('a', { target: document.createElement('input') })).toBeNull();
    expect(key('Enter', { target: document.createElement('button') })).toBeNull();
  });
});
