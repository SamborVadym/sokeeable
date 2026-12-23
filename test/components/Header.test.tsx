import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { Header } from '../../src/components/Header';
import { LanguageContext } from '../../src/hooks/useI18n';
import { useAppStore } from '../../src/store/appStore';

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;

const renderAt = (path = '/', props: Partial<Parameters<typeof Header>[0]> = {}) => {
  const onLanguageChange = jest.fn();
  const onToggleTheme = jest.fn();
  render(
    <LanguageContext.Provider value="uk">
      <MemoryRouter initialEntries={[path]}>
        <Header theme="dark" onToggleTheme={onToggleTheme} onLanguageChange={onLanguageChange} {...props} />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
        <p>Outside</p>
      </MemoryRouter>
    </LanguageContext.Provider>,
  );
  return { onLanguageChange, onToggleTheme };
};

const bar = () => screen.getAllByRole('navigation', { name: 'Меню сайту' })[0] as HTMLElement;
const menuButton = () => screen.getByRole('button', { name: /меню/ });
const panel = () => document.getElementById('site-menu');

describe('the site menu', () => {
  it('shows Home, Games and Statistics in the bar, marking the open page', () => {
    renderAt('/games');
    const links = within(bar()).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Головна', '/'],
      ['Ігри', '/games'],
      ['Статистика', '/stats'],
    ]);
    expect(within(bar()).getByRole('link', { name: 'Ігри' })).toHaveAttribute('aria-current', 'page');
    expect(within(bar()).getByRole('link', { name: 'Головна' })).not.toHaveAttribute('aria-current');
  });

  it('adds Duels to the bar and Duels and Profile to the panel when signed in', async () => {
    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'a@b.c' }));
    renderAt('/');
    expect(
      within(bar())
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Головна', 'Ігри', 'Статистика', 'Дуелі']);
    await userEvent.click(menuButton());
    expect(
      within(panel() as HTMLElement)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Головна', 'Ігри', 'Статистика', 'Дуелі', 'Профіль']);
  });

  it('opens and closes the panel with the menu button', async () => {
    renderAt('/');
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(panel()).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Відкрити меню' }));
    expect(screen.getByRole('button', { name: 'Закрити меню' })).toHaveAttribute('aria-expanded', 'true');
    expect(panel()).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Закрити меню' }));
    expect(panel()).toBeNull();
  });

  it('closes after following a link', async () => {
    renderAt('/');
    await userEvent.click(menuButton());
    await userEvent.click(within(panel() as HTMLElement).getByRole('link', { name: 'Статистика' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/stats');
    expect(panel()).toBeNull();
  });

  it('closes on Esc and gives focus back to the menu button', async () => {
    renderAt('/');
    await userEvent.click(menuButton());
    await userEvent.keyboard('{Shift}');
    expect(panel()).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(panel()).toBeNull();
    expect(menuButton()).toHaveFocus();
  });

  it('closes on a tap outside the header, not inside it', async () => {
    renderAt('/');
    await userEvent.click(menuButton());
    fireEvent.pointerDown(panel() as HTMLElement);
    expect(panel()).not.toBeNull();
    fireEvent.pointerDown(screen.getByText('Outside'));
    expect(panel()).toBeNull();
  });

  it('has the language and theme switches in the panel too, for phones', async () => {
    const { onLanguageChange, onToggleTheme } = renderAt('/');
    await userEvent.click(menuButton());
    const inPanel = within(panel() as HTMLElement);
    await userEvent.click(inPanel.getByRole('radio', { name: 'English' }));
    expect(onLanguageChange).toHaveBeenCalledWith('en');
    await userEvent.click(inPanel.getByRole('button', { name: 'Увімкнути світлу тему' }));
    expect(onToggleTheme).toHaveBeenCalled();
    // Each switch has its own radio group, so both stay checked on the same language.
    expect(
      screen.getAllByRole('radio', { name: 'Українська' }).map((radio) => (radio as HTMLInputElement).checked),
    ).toEqual([true, true]);
  });
});

describe('the duels count in the site menu', () => {
  const waiting = (count: number) =>
    act(() => {
      useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'a@b.c' });
      useAppStore.getState().setDuelAlerts({
        userId: 'u1',
        incoming: Array.from({ length: count }, (_, i) => ({
          id: `d${i}`,
          game: 'word-builder' as const,
          at: '2026-12-16T10:00:00Z',
          opponent: null,
          status: 'invited' as const,
          invited: null,
          outcome: null,
          myTurn: 'ready' as const,
          mine: null,
          theirs: null,
          role: null,
          joinedAt: null,
        })),
        accepted: [],
        finished: [],
      });
    });

  it('counts duels waiting for the player on Duels and on the closed menu button', async () => {
    waiting(2);
    renderAt('/');
    expect(within(bar()).getByRole('link', { name: 'Дуелі (чекають на тебе: 2)' })).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Відкрити меню (дуелей чекають на тебе: 2)' });
    expect(button).toHaveTextContent('2');
    await userEvent.click(button);
    expect(screen.getByRole('button', { name: 'Закрити меню' })).not.toHaveTextContent('2');
  });

  it('shows no count with nothing waiting', () => {
    waiting(0);
    renderAt('/');
    expect(within(bar()).getByRole('link', { name: 'Дуелі' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Відкрити меню' })).toBeInTheDocument();
  });
});
