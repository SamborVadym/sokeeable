import { LEVEL_QUESTIONS } from '../../src/data/levelTest';
import { LEVELS } from '../../src/utils/learner';

describe('the level test questions', () => {
  it('have four questions for every level', () => {
    LEVELS.forEach((level) => expect(LEVEL_QUESTIONS.filter((question) => question.level === level)).toHaveLength(4));
  });

  it('have unique ids', () => {
    const ids = LEVEL_QUESTIONS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('each have exactly one gap and four different options', () => {
    LEVEL_QUESTIONS.forEach(({ text, options }) => {
      expect(text.split('___')).toHaveLength(2);
      expect(new Set(options).size).toBe(4);
    });
  });
});
