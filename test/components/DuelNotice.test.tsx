import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { DuelNotice } from '../../src/components/DuelNotice';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';
import { DuelAlertsSync, duelClient, duelRow, type DuelLists } from '../mocks/duelAlerts';

const Where = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{`${pathname}${search}`}</p>;
};

const setup = (lists: DuelLists, path = '/') => {
  const { rpc, client } = duelClient(lists);
  render(
    <MemoryRouter initialEntries={[path]}>
      <SupabaseContext value={client}>
        <DuelAlertsSync />
        <DuelNotice />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </SupabaseContext>
    </MemoryRouter>,
  );
  return rpc;
};

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u2', email: 'me@example.com' }));
const settle = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
const notice = () => screen.queryByRole('region', { name: 'Duel news' });

describe('the duel notice', () => {
  beforeEach(() => act(() => useAppStore.setState(({ settings }) => ({ settings: { ...settings, language: 'en' } }))));

  it('tells about an invitation on any page, in a live region, with a link to it', async () => {
    signIn();
    setup({ waiting: [duelRow('d1', 'invited', 'ready', { game: 'word-dice' })], finished: [] });
    const box = await screen.findByRole('region', { name: 'Duel news' });
    expect(within(box).getByRole('status')).toHaveTextContent('Olena_K invited you to a duel in Word Dice.');
    expect(within(box).getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/word-dice?duel=d1');
    await userEvent.click(within(box).getByRole('link', { name: 'Open' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/word-dice?duel=d1');
    expect(notice()).not.toBeInTheDocument();
    // The live region stays for the next one.
    for (const output of screen.getAllByRole('status')) expect(output).toBeEmptyDOMElement();
  });

  it('declines an invitation after asking, and checks again', async () => {
    signIn();
    const lists: DuelLists = { waiting: [duelRow('d1', 'invited', 'ready')], finished: [] };
    const rpc = setup(lists);
    const box = await screen.findByRole('region', { name: 'Duel news' });
    await userEvent.click(within(box).getByRole('button', { name: 'Delete' }));
    lists.waiting = [];
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(rpc).toHaveBeenCalledWith('delete_duel', { p_game: 'word-builder', p_duel: 'd1' });
    await settle();
    expect(notice()).not.toBeInTheDocument();
    expect(rpc.mock.calls.filter(([name]) => name === 'my_duels')).toHaveLength(4);
  });

  it('shows one at a time: ✕ moves to the next, "All duels" closes them all', async () => {
    signIn();
    setup({
      waiting: [
        duelRow('a', 'invited', 'ready', { opponent: null }),
        duelRow('b', 'ready', 'ready', { game: 'swipe-cards', opponent: { name: 'Bo', avatar: 'u/b.png', deleted: true } }),
        duelRow('c', 'ready', 'ready'),
      ],
      finished: [],
    });
    const box = await screen.findByRole('region', { name: 'Duel news' });
    expect(within(box).getByRole('status')).toHaveTextContent('A player invited you');
    expect(within(box).getByText('More duels for you: 2')).toBeInTheDocument();
    await userEvent.click(within(box).getByRole('button', { name: 'Close the notice' }));
    expect(within(box).getByRole('status')).toHaveTextContent('Your turn in a duel in Swipe Cards. Deleted player is waiting.');
    expect(within(box).getByRole('link', { name: 'Play' })).toHaveAttribute('href', '/swipe-cards?duel=b');
    expect(within(box).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    await userEvent.click(within(box).getByRole('link', { name: 'All duels' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/duels?filter=waiting');
    expect(notice()).not.toBeInTheDocument();
    // Shown in this tab: not again after a reload.
    expect(JSON.parse(sessionStorage.getItem('sokeeable:duel-alerts') ?? '{}').keys).toEqual([
      'word-builder:a:invited',
      'swipe-cards:b:yourTurn',
      'word-builder:c:yourTurn',
    ]);
  });

  it('tells about a duel that ends while the site is open, not about older results', async () => {
    jest.useFakeTimers();
    try {
      signIn();
      const done = (id: string, outcome: string, game = 'memory-match') =>
        duelRow(id, 'done', 'done', { game, outcome, mine: 12_340, theirs: 15_000 });
      const lists: DuelLists = { waiting: [duelRow('new', 'ready', 'done', { game: 'memory-match' })], finished: [done('old', 'lost')] };
      setup(lists);
      await settle();
      expect(notice()).not.toBeInTheDocument();
      lists.waiting = [];
      lists.finished = [done('new', 'won'), done('old', 'lost')];
      act(() => jest.advanceTimersByTime(30_000));
      await settle();
      const box = screen.getByRole('region', { name: 'Duel news' });
      expect(within(box).getByRole('status')).toHaveTextContent('Your duel in Memory Match is over (opponent: Olena_K). Won 12.3 s vs 15.0 s.');
      expect(within(box).getByRole('link', { name: 'See the result' })).toHaveAttribute('href', '/memory-match?duel=new');
    } finally {
      jest.useRealTimers();
    }
  });

  it('tells the creator when someone accepts their duel, in any game', async () => {
    jest.useFakeTimers();
    try {
      signIn();
      const mine = { game: 'swipe-cards', role: 'creator', opponent: null };
      const lists: DuelLists = { waiting: [duelRow('s1', 'open', 'done', mine)], finished: [] };
      setup(lists);
      await settle();
      expect(notice()).not.toBeInTheDocument();
      lists.waiting = [duelRow('s1', 'ready', 'done', { ...mine, opponent: { name: 'Bo_B', avatar: null }, joined_at: new Date().toISOString() })];
      act(() => jest.advanceTimersByTime(30_000));
      await settle();
      const box = screen.getByRole('region', { name: 'Duel news' });
      expect(within(box).getByRole('status')).toHaveTextContent('Bo_B accepted your duel in Swipe Cards and is playing their turn.');
      expect(within(box).getByRole('link', { name: 'See the duel' })).toHaveAttribute('href', '/swipe-cards?duel=s1');
      expect(within(box).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
      // Not a duel waiting for the player: the menu doesn't count it.
      expect(useAppStore.getState().duelAlerts?.incoming).toEqual([]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('waits while a round is on, and skips the duel whose page is open', async () => {
    signIn();
    setup({ waiting: [duelRow('d1', 'invited', 'ready'), duelRow('d2', 'ready', 'ready')], finished: [] }, '/word-builder/duel/d1');
    await settle();
    expect(useAppStore.getState().seenAlerts?.keys).toEqual(['word-builder:d1:invited']);
    act(() => useAppStore.getState().setRoundOn(true));
    expect(notice()).not.toBeInTheDocument();
    act(() => useAppStore.getState().setRoundOn(false));
    expect(within(screen.getByRole('region', { name: 'Duel news' })).getByRole('status')).toHaveTextContent('Your turn in a duel in Word Builder');
  });

  it('checks again when the tab comes back, keeps what it had when offline, and stops when signed out', async () => {
    signIn();
    const lists: DuelLists = { waiting: [], finished: [] };
    const rpc = setup(lists);
    await settle();
    lists.waiting = [duelRow('d1', 'invited', 'ready')];
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await settle();
    expect(notice()).not.toBeInTheDocument();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await screen.findByRole('region', { name: 'Duel news' });
    lists.fail = true;
    act(() => useAppStore.getState().refreshDuelAlerts());
    await settle();
    expect(notice()).toBeInTheDocument();
    const calls = rpc.mock.calls.length;
    act(() => useAppStore.getState().setAuth('signedOut', null));
    await settle();
    expect(notice()).not.toBeInTheDocument();
    expect(rpc.mock.calls).toHaveLength(calls);
  });

  it('asks nothing during a round and once when it ends, and skips the decided duels while nothing waits', async () => {
    jest.useFakeTimers();
    try {
      signIn();
      const lists: DuelLists = { waiting: [], finished: [] };
      const rpc = setup(lists);
      await settle();
      const filters = () => rpc.mock.calls.map(([, args]) => (args as { p_filter: string }).p_filter);
      // The first check reads both lists.
      expect(filters()).toEqual(['waiting', 'finished']);
      act(() => jest.advanceTimersByTime(30_000));
      await settle();
      // Nothing waited and nothing waits: a duel can't have ended.
      expect(filters()).toEqual(['waiting', 'finished', 'waiting']);
      act(() => useAppStore.getState().setRoundOn(true));
      act(() => jest.advanceTimersByTime(90_000));
      await settle();
      expect(rpc).toHaveBeenCalledTimes(3);
      act(() => useAppStore.getState().setRoundOn(false));
      await settle();
      // After the round: both lists, once (a duel turn may have ended its duel).
      expect(filters()).toEqual(['waiting', 'finished', 'waiting', 'waiting', 'finished']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('with live signals on, reads a changed duel at once (decided ones too) and checks on the clock only every two minutes', async () => {
    jest.useFakeTimers();
    try {
      signIn();
      const lists: DuelLists = { waiting: [], finished: [] };
      const rpc = setup(lists);
      await settle();
      const filters = () => rpc.mock.calls.map(([, args]) => (args as { p_filter: string }).p_filter);
      act(() => useAppStore.getState().setLiveOn(true));
      act(() => jest.advanceTimersByTime(30_000));
      await settle();
      expect(filters()).toEqual(['waiting', 'finished']);
      // The other player just finished the duel: nothing waits, but it is read with the decided duels.
      lists.finished = [duelRow('m1', 'done', 'done', { game: 'memory-match', outcome: 'won', mine: 12_340, theirs: 15_000 })];
      act(() => useAppStore.getState().pingDuel('memory-match', 'm1'));
      await settle();
      expect(filters()).toEqual(['waiting', 'finished', 'waiting', 'finished']);
      expect(within(screen.getByRole('region', { name: 'Duel news' })).getByRole('status')).toHaveTextContent('Your duel in Memory Match is over');
      act(() => jest.advanceTimersByTime(120_000));
      await settle();
      expect(filters()).toEqual(['waiting', 'finished', 'waiting', 'finished', 'waiting']);
    } finally {
      jest.useRealTimers();
    }
  });
});
