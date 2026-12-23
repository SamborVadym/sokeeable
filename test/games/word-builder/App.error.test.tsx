import { screen } from '@testing-library/react';
import { render } from '../../mocks/renderInRouter';
import { WordBuilder } from '../../../src/games/word-builder/WordBuilder';

jest.mock('../../../src/games/word-builder/data/words', () => ({
  BIG_WORDS: ['teacher'],
  loadDictionary: () => Promise.reject(new Error('fail')),
}));

describe('WordBuilder when the dictionary fails to load', () => {
  it('shows an error', async () => {
    render(<WordBuilder />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load/i);
  });
});
