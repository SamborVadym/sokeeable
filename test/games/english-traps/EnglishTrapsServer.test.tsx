import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, screen } from '@testing-library/react';
import { render } from '../../mocks/renderInRouter';
import { EnglishTraps } from '../../../src/games/english-traps/EnglishTraps';
import { FALLBACK_TRAPS } from '../../../src/games/english-traps/data/fallbackTraps';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';

type Args = { p_run?: string; p_trap?: string; p_answer?: string };

/** A server that hands out the bundled traps (ten at a time, without answers) and checks answers with a streak. */
const server = (overrides: Partial<Record<string, (args: Args) => unknown>> = {}) => {
  let runs = 0;
  let streak = 0;
  let best = 0;
  const reply = (data: unknown) => (data instanceof Error ? { data: null, error: { message: data.message } } : { data, error: null });
  const handlers: Record<string, (args: Args) => unknown> = {
    start_traps_run: () => {
      runs += 1;
      streak = 0;
      best = 0;
      return `run-${runs}`;
    },
    next_traps: () => FALLBACK_TRAPS.slice(0, 10).map(({ id, topic, level, prompt, options }) => ({ id, topic, level, prompt, options })),
    answer_trap: ({ p_trap, p_answer }) => {
      const trap = FALLBACK_TRAPS.find(({ id }) => id === p_trap);
      if (!trap) return new Error('not the next trap');
      const answer = trap.options[trap.correctIndex];
      streak = p_answer === answer ? streak + 1 : 0;
      best = Math.max(best, streak);
      return { correct: p_answer === answer, answer, explanation_uk: trap.explanationUk, explanation_en: trap.explanationEn, example_en: trap.example, streak, best };
    },
    end_traps_run: () => null,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Args = {}) => reply(handlers[name]?.(args)));
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const renderGame = (client: SupabaseClient) =>
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <EnglishTraps />
      </SupabaseContext>
    </LanguageContext>,
  );

const current = () => FALLBACK_TRAPS.find(({ prompt }) => prompt === screen.getByRole('heading', { level: 2 }).textContent) as (typeof FALLBACK_TRAPS)[number];

const answer = async (right: boolean) => {
  const trap = current();
  fireEvent.click(screen.getByRole('button', { name: trap.options[right ? trap.correctIndex : (trap.correctIndex + 1) % 4] as string }));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1200);
  });
};

const playRound = async (wrongAt: number) => {
  await screen.findByRole('heading', { level: 2 });
  for (let step = 1; step <= 10; step += 1) {
    await answer(step !== wrongAt);
    fireEvent.click(screen.getByRole('button', { name: step === 10 ? 'See the results' : 'Next trap' }));
  }
};

describe('English Traps checked on the server', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('checks each answer on the server, carries the streak into the next round, and ends the run on leaving', async () => {
    const { client, rpc } = server();
    const { unmount } = renderGame(client);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByRole('heading', { level: 2 });
    const trap = current();
    fireEvent.click(screen.getByRole('button', { name: trap.options[trap.correctIndex] as string }));
    expect(screen.getByText('Checking…')).toBeInTheDocument();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1200);
    });
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByText(trap.explanationEn)).toBeInTheDocument();
    expect(screen.getByTestId('traps-streak')).toHaveTextContent('Streak: 1 · best: 1');
    fireEvent.click(screen.getByRole('button', { name: 'Next trap' }));
    for (let step = 2; step <= 10; step += 1) {
      await answer(step !== 4);
      fireEvent.click(screen.getByRole('button', { name: step === 10 ? 'See the results' : 'Next trap' }));
    }
    expect(screen.getByTestId('traps-run-streak')).toHaveTextContent('Streak: 6 · best: 6');

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await playRound(0);
    expect(screen.getByTestId('traps-run-streak')).toHaveTextContent('Streak: 16 · best: 16');
    expect(rpc.mock.calls.filter(([name]) => name === 'start_traps_run')).toHaveLength(1);
    expect(rpc).toHaveBeenCalledWith('answer_trap', expect.objectContaining({ p_run: 'run-1', p_trap: trap.id }));

    unmount();
    expect(rpc).toHaveBeenCalledWith('end_traps_run', { p_run: 'run-1' });
  });

  it('asks to pick again when an answer can’t be checked', async () => {
    let fail = true;
    const { client } = server({
      answer_trap: ({ p_trap }) => {
        if (fail) {
          fail = false;
          return new Error('offline');
        }
        const trap = FALLBACK_TRAPS.find(({ id }) => id === p_trap) as (typeof FALLBACK_TRAPS)[number];
        return { correct: true, answer: trap.options[trap.correctIndex], explanation_uk: trap.explanationUk, explanation_en: trap.explanationEn, example_en: trap.example, streak: 1, best: 1 };
      },
    });
    renderGame(client);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByRole('heading', { level: 2 });
    await answer(true);
    expect(screen.getByRole('alert')).toHaveTextContent('Your answer couldn’t be checked. Pick again.');
    await answer(true);
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('starts a new run (and a new streak) when the old one is over', async () => {
    let calls = 0;
    const { client, rpc } = server({
      next_traps: ({ p_run }) => {
        calls += 1;
        if (p_run === 'run-1' && calls > 1) return new Error('run over');
        return FALLBACK_TRAPS.slice(0, 10).map(({ id, topic, level, prompt, options }) => ({ id, topic, level, prompt, options }));
      },
    });
    renderGame(client);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await playRound(0);
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await screen.findByRole('heading', { level: 2 });
    expect(rpc).toHaveBeenCalledWith('next_traps', { p_run: 'run-2', p_count: 10, p_level: 'intermediate' });
    expect(screen.getByTestId('traps-streak')).toHaveTextContent('Streak: 0 · best: 0');
  });

  it('plays the bundled traps, checked in the browser, when the server can’t start a run', async () => {
    const { client, rpc } = server({ start_traps_run: () => new Error('offline') });
    renderGame(client);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await playRound(2);
    expect(screen.getByTestId('traps-run-streak')).toHaveTextContent('Streak: 8 · best: 8');
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await screen.findByRole('heading', { level: 2 });
    expect(rpc.mock.calls.filter(([name]) => name === 'start_traps_run')).toHaveLength(1);
    expect(rpc).not.toHaveBeenCalledWith('answer_trap', expect.anything());
  });
});
