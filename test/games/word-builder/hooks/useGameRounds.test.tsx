import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { render } from '../../../mocks/renderInRouter';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ChangeEvent, FormEvent } from 'react';
import { WordBuilder } from '../../../../src/games/word-builder/WordBuilder';
import { StartScreen } from '../../../../src/games/word-builder/components/StartScreen';
import { useGame } from '../../../../src/games/word-builder/hooks/useGame';
import { useRoundsStore } from '../../../../src/games/word-builder/store/roundsStore';
import type { Round, RoundSource } from '../../../../src/games/word-builder/types/round';
import { SupabaseContext } from '../../../../src/hooks/useSupabase';

const ROUND: Round = { bigWord: 'trouble', answers: ['blue', 'rot', 'tub'], translations: {} };
const change = (value: string) => ({ target: { value } }) as ChangeEvent<HTMLInputElement>;
const submit = { preventDefault: jest.fn() } as unknown as FormEvent;

const source = (round: Round | null, fallback: () => Promise<ReadonlySet<string>> = async () => new Set(['tea', 'ear'])) => {
  const load = jest.fn(async (_day?: string) => round);
  return { load, fallback: jest.fn(fallback) } satisfies RoundSource;
};

const setup = (rounds: RoundSource, minLength = 3) =>
  renderHook(() =>
    useGame({ dictionary: new Set(), bigWords: ['teacher'], durationSeconds: 60, minLength, rounds, now: () => new Date(2026, 11, 15) }),
  );

describe('useGame with database rounds', () => {
  it('plays a round from the database, with only its own words', async () => {
    const rounds = source(ROUND);
    const { result } = setup(rounds);
    act(() => result.current.start());
    expect(result.current.starting).toBe(true);
    act(() => result.current.start()); // a second click while loading does nothing
    await waitFor(() => expect(result.current.phase).toBe('playing'));
    expect(rounds.load).toHaveBeenCalledTimes(1);
    expect(rounds.load).toHaveBeenCalledWith(undefined);
    expect(result.current.bigWord).toBe('trouble');
    expect(result.current.possible).toEqual(['blue', 'rot', 'tub']);
    expect(rounds.fallback).not.toHaveBeenCalled();

    act(() => result.current.handleChange(change('rot')));
    act(() => result.current.handleSubmit(submit));
    expect(result.current.words).toEqual(['rot']);
  });

  it('keeps the first round off a friend’s shared big word, on the server and with the bundled words', async () => {
    const used = jest.fn();
    const rounds = source(ROUND);
    const { result } = renderHook(() =>
      useGame({ dictionary: new Set(), bigWords: ['teacher'], durationSeconds: 60, rounds, skip: 'kitchen', onSkipUsed: used }),
    );
    act(() => result.current.start());
    await waitFor(() => expect(result.current.phase).toBe('playing'));
    expect(rounds.load).toHaveBeenCalledWith(undefined, 'kitchen');
    expect(used).toHaveBeenCalledTimes(1);

    const offline = source(null);
    const fallback = renderHook(() =>
      useGame({ dictionary: new Set(), bigWords: ['teacher', 'kitchen'], random: () => 0, durationSeconds: 60, rounds: offline, skip: 'teacher' }),
    );
    act(() => fallback.result.current.start());
    await waitFor(() => expect(fallback.result.current.phase).toBe('playing'));
    expect(fallback.result.current.bigWord).toBe('kitchen');

    const local = renderHook(() => useGame({ dictionary: new Set(), bigWords: ['teacher', 'kitchen'], random: () => 0, durationSeconds: 60, skip: 'teacher' }));
    act(() => local.result.current.start());
    expect(local.result.current.bigWord).toBe('kitchen');
  });

  it('applies the minimum word length to the round', async () => {
    const { result } = setup(source(ROUND), 4);
    act(() => result.current.start());
    await waitFor(() => expect(result.current.possible).toEqual(['blue']));
  });

  it('asks for the day’s round', async () => {
    const rounds = source(ROUND);
    const { result } = setup(rounds);
    act(() => result.current.startDaily());
    await waitFor(() => expect(result.current.phase).toBe('playing'));
    expect(rounds.load).toHaveBeenCalledWith('2026-12-15');
    expect(result.current.dailyDate).toBe('2026-12-15');
  });

  it('falls back to the bundled words when the database has no round', async () => {
    const rounds = source(null);
    const { result } = setup(rounds);
    act(() => result.current.startDaily());
    await waitFor(() => expect(result.current.phase).toBe('playing'));
    expect(result.current.bigWord).toBe('teacher');
    expect(result.current.possible).toEqual(['ear', 'tea']);
  });

  it('says so when neither works', async () => {
    const { result } = setup(source(null, () => Promise.reject(new Error('offline'))));
    act(() => result.current.start());
    await waitFor(() => expect(result.current.startFailed).toBe(true));
    expect(result.current.phase).toBe('idle');
    expect(result.current.starting).toBe(false);
  });
});

describe('Word Builder with Supabase', () => {
  beforeEach(() => useRoundsStore.setState({ rounds: {}, order: [] }));

  it('starts a database round without downloading the dictionary first', async () => {
    let answer: (value: unknown) => void = () => {};
    const rpc = jest.fn(() => new Promise((resolve) => (answer = resolve)));
    render(
      <SupabaseContext value={{ rpc } as unknown as SupabaseClient}>
        <WordBuilder />
      </SupabaseContext>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.getByText('Getting a word…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
    act(() => answer({ data: { big_word: 'trouble', known: false, answers: [{ word: 'rot', uk: 'гниль' }] }, error: null }));
    expect(await screen.findByRole('list', { name: 'Word: trouble' })).toBeInTheDocument();
    expect(screen.getByText(/^Words:/)).toHaveTextContent('Words: 0 of 1 possible');
  });

  it('says on the start page that a friend’s link gives a different big word, and drops it once a round starts', async () => {
    const rpc = jest.fn(async () => ({ data: { big_word: 'trouble', known: false, answers: [{ word: 'rot', uk: 'гниль' }] }, error: null }));
    render(
      <SupabaseContext value={{ rpc } as unknown as SupabaseClient}>
        <WordBuilder />
      </SupabaseContext>,
      { wrapper: ({ children }) => <MemoryRouter initialEntries={['/word-builder?skip=kitchen']}>{children}</MemoryRouter> },
    );
    expect(await screen.findByTestId('from-friend')).toHaveTextContent('you’ll get a different big word');
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByRole('list', { name: 'Word: trouble' })).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('random_round', expect.objectContaining({ p_skip: 'kitchen' }));
  });

  it('shows an error when no word can be had', () => {
    render(<StartScreen minutes={3} minLength={3} onStart={() => {}} startFailed />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not get a word');
  });
});
