import { act, renderHook, waitFor } from '@testing-library/react';
import { useRoundsStore } from '../../../../src/games/word-builder/store/roundsStore';
import type { ReactNode } from 'react';
import { LearnerContext, useHelp, useLearner, useTranslationFirst } from '../../../../src/games/word-builder/hooks/useLearner';
import { useAppStore } from '../../../../src/store/appStore';
import type { EnglishLevel } from '../../../../src/games/word-builder/types/learner';

const wrap = (level: EnglishLevel) => ({ children }: { children: ReactNode }) => (
  <LearnerContext value={level}>{children}</LearnerContext>
);

describe('useLearner', () => {
  it('defaults to a level that shows definitions', () => {
    const { result } = renderHook(() => useLearner());
    expect(result.current).toEqual({ level: 'intermediate', translates: false });
  });

  it('says when the level gets translations', () => {
    const { result } = renderHook(() => useLearner(), { wrapper: wrap('elementary') });
    expect(result.current.translates).toBe(true);
  });
});

describe('useHelp', () => {
  it('looks up the translation for a low level', async () => {
    useRoundsStore.getState().keep({ bigWord: 'seeded', answers: [], translations: { kitchen: 'кухня' } });
    const { result } = renderHook(() => useHelp(), { wrapper: wrap('beginner') });
    await waitFor(async () => expect(await result.current('kitchen')).toMatchObject({ entries: [{ text: 'кухня' }] }));
  });
});

describe('useTranslationFirst (saved words)', () => {
  it('shows the translation, but the English definition signed out', async () => {
    useRoundsStore.getState().keep({ bigWord: 'seeded', answers: [], translations: { kitchen: 'кухня' } });
    const { result } = renderHook(() => useTranslationFirst());
    expect(await result.current('kitchen')).toMatchObject({ entries: [{ text: 'кухня' }] });
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    act(() => useAppStore.getState().setAuth('signedOut', null));
    expect(JSON.stringify(await result.current('kitchen'))).not.toContain('кухня');
  });
});
