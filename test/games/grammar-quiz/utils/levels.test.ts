import { explanationLanguage, levelDistance, levelWindow, quizLevelFor } from '../../../../src/games/grammar-quiz/utils/levels';

describe('levels', () => {
  it('maps every profile level to a quiz level', () => {
    expect(quizLevelFor('beginner')).toBe('A1');
    expect(quizLevelFor('elementary')).toBe('A2');
    expect(quizLevelFor('pre-intermediate')).toBe('B1');
    expect(quizLevelFor('intermediate')).toBe('B1');
    expect(quizLevelFor('upper-intermediate')).toBe('B2');
    expect(quizLevelFor('advanced')).toBe('C1');
  });

  it('explains the rule in Ukrainian at pre-intermediate and below and in English above', () => {
    expect((['beginner', 'elementary', 'pre-intermediate'] as const).map(explanationLanguage)).toEqual(['uk', 'uk', 'uk']);
    expect((['intermediate', 'upper-intermediate', 'advanced'] as const).map(explanationLanguage)).toEqual(['en', 'en', 'en']);
  });

  it('takes questions from the level and the one below it', () => {
    expect(levelWindow('A1')).toEqual(['A1']);
    expect(levelWindow('B2')).toEqual(['B1', 'B2']);
    expect(levelDistance('A1', 'C1')).toBe(4);
    expect(levelDistance('B1', 'B1')).toBe(0);
  });
});
