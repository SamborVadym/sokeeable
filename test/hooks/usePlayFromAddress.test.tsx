import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { PlayFromAddress } from '../../src/components/PlayFromAddress';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';

const Where = () => <output data-testid="where">{useLocation().search}</output>;

const renderAt = (path: string, start: () => void, { client = null as SupabaseClient | null, ready = true, play = undefined as 'round' | 'duel' | undefined } = {}) =>
  render(
    <StrictMode>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <PlayFromAddress onStart={start} ready={ready} play={play} />
          <Where />
        </MemoryRouter>
      </SupabaseContext>
    </StrictMode>,
  );

const tick = async () => {
  await act(async () => {
    jest.advanceTimersByTime(0);
  });
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('PlayFromAddress', () => {
  it('starts one round when the address asks for it, then drops the request (strict mode too)', async () => {
    const start = jest.fn();
    renderAt('/game?play=round&x=1', start);
    await tick();
    expect(start).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('where')).toHaveTextContent('?x=1');
    await tick();
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('makes a duel for ?play=duel when asked to, and leaves ?play=round alone then', async () => {
    const challenge = jest.fn();
    const view = renderAt('/game?play=duel', challenge, { play: 'duel' });
    await tick();
    expect(challenge).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('where')).toHaveTextContent('');
    view.unmount();
    const other = jest.fn();
    renderAt('/game?play=round', other, { play: 'duel' });
    await tick();
    expect(other).not.toHaveBeenCalled();
  });

  it('does nothing without the request', async () => {
    const start = jest.fn();
    renderAt('/game?play=daily', start);
    await tick();
    expect(start).not.toHaveBeenCalled();
  });

  it('waits until the game is ready and sign-in is known', async () => {
    const start = jest.fn();
    const client = {} as SupabaseClient;
    const { rerender } = renderAt('/game?play=round', start, { client, ready: false });
    await tick();
    expect(start).not.toHaveBeenCalled();
    rerender(
      <StrictMode>
        <SupabaseContext value={client}>
          <MemoryRouter initialEntries={['/game?play=round']}>
            <PlayFromAddress onStart={start} />
          </MemoryRouter>
        </SupabaseContext>
      </StrictMode>,
    );
    await tick();
    // Sign-in is still loading: a signed-in round must start on the server.
    expect(start).not.toHaveBeenCalled();
    act(() => {
      useAppStore.setState({ auth: { status: 'signedOut', account: null } } as never);
    });
    await tick();
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('renders nothing outside a router', () => {
    const { container } = render(<PlayFromAddress onStart={jest.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
