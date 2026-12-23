import { parseReviewQueue, parseReviewSummary } from '../../src/utils/reviewParse';

describe('parseReviewQueue', () => {
  it('reads the words due and how many are due in all, skipping odd rows', () => {
    expect(
      parseReviewQueue({ due: 12, words: [{ word: 'apple', box: 0, reviews: 0 }, { word: 'pear', box: 2.5, reviews: 1 }, { box: 1, reviews: 1 }, 'x'] }),
    ).toEqual({ due: 12, words: [{ word: 'apple', box: 0, reviews: 0 }] });
  });

  it('is null for anything else', () => {
    expect(parseReviewQueue(null)).toBeNull();
    expect(parseReviewQueue({ due: 1 })).toBeNull();
    expect(parseReviewQueue({ due: -1, words: [] })).toBeNull();
  });
});

describe('parseReviewSummary', () => {
  it('reads the counts', () => {
    expect(parseReviewSummary({ due: 3, saved: 10 })).toEqual({ due: 3, saved: 10 });
  });

  it('is null for anything else', () => {
    expect(parseReviewSummary('x')).toBeNull();
    expect(parseReviewSummary({ due: 3 })).toBeNull();
    expect(parseReviewSummary({ saved: 3 })).toBeNull();
  });
});
