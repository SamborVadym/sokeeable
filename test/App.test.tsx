import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { App } from '../src/App';
import { useAppStore } from '../src/store/appStore';

const renderAt = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

describe('the home page', () => {
  it('opens in English on a first visit', () => {
    useAppStore.setState(useAppStore.getInitialState(), true);
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'Learn English by playing' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(document.documentElement.lang).toBe('en');
  });

  it('shows the Ukrainian intro and cards linking to the game routes', () => {
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: /Грати/ });
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveAttribute('href', '/word-builder');
    expect(links[0]).toHaveTextContent('Word Builder');
    expect(links[1]).toHaveAttribute('href', '/typing-speed-test');
    expect(links[1]).toHaveTextContent('Typing Speed Test');
    expect(links[2]).toHaveAttribute('href', '/grammar-quiz');
    expect(links[2]).toHaveTextContent('English Grammar Quiz');
    expect(screen.getByRole('link', { name: 'Показати всі ігри (14)' })).toHaveAttribute('href', '/games');
    expect(document.documentElement.lang).toBe('uk');
  });

  it('switches to English', async () => {
    renderAt();
    await userEvent.click(screen.getByRole('radio', { name: 'English' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Learn English by playing' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(JSON.parse(sessionStorage.getItem('sokeeable:settings') ?? '{}')).toMatchObject({ language: 'en' });
  });

  it('toggles the theme', async () => {
    renderAt();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    await userEvent.click(screen.getByRole('button', { name: 'Увімкнути світлу тему' }));
    expect(document.documentElement.dataset['theme']).toBe('light');
    await userEvent.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }));
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('restores the settings saved in the session', () => {
    sessionStorage.setItem('sokeeable:settings', JSON.stringify({ theme: 'light', language: 'en' }));
    // In the browser the store reads sessionStorage when the app loads; here the store already exists.
    void useAppStore.persist.rehydrate();
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'Learn English by playing' })).toBeInTheDocument();
    expect(document.documentElement.dataset['theme']).toBe('light');
  });
});

describe('the Games page', () => {
  it('opens from the home page and lists every game, with a way back', async () => {
    renderAt();
    await userEvent.click(screen.getByRole('link', { name: 'Показати всі ігри (14)' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Усі ігри' })).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: /Грати/ });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/word-builder',
      '/word-dice',
      '/guess-the-word',
      '/memory-match',
      '/swipe-cards',
      '/word-groups',
      '/grammar-quiz',
      '/english-traps',
      '/sentence-builder',
      '/phrasal-verbs',
      '/irregular-verbs',
      '/typing-speed-test',
      '/listen-and-type',
      '/picture-match',
    ]);
    expect(links[1]).toHaveTextContent('Word Dice');
    expect(screen.getByRole('heading', { level: 2, name: 'Слова 6' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Для дітей 1' })).toBeInTheDocument();
    expect(screen.getByText('Незабаром з’являться нові ігри та інструменти.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '← Назад' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });

  it('shows one shelf at a time with the chips, and the pinned games first', async () => {
    useAppStore.getState().adoptSettings({ language: 'en' });
    renderAt('/games');
    expect(screen.queryByRole('button', { name: 'Pinned' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Grammar' }));
    expect(screen.getByRole('button', { name: 'Grammar' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Grammar 5']);
    await userEvent.click(screen.getByRole('button', { name: 'Pin English Traps' }));
    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Pinned 1',
      'Words 6',
      'Grammar 4',
      'Typing and listening 2',
      'For kids 1',
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Pinned' }));
    expect(screen.getAllByRole('link', { name: /Play/ }).map((link) => link.getAttribute('href'))).toEqual(['/english-traps']);
    // Unpinning the last game takes the Pinned chip away and shows every game again.
    await userEvent.click(screen.getByRole('button', { name: 'Unpin English Traps' }));
    expect(screen.queryByRole('button', { name: 'Pinned' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Play/ })).toHaveLength(14);
  });

  it('opens from its own address, in English too', () => {
    useAppStore.getState().adoptSettings({ language: 'en' });
    renderAt('/games');
    expect(screen.getByRole('heading', { level: 1, name: 'All games' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Play/ })).toHaveLength(14);
  });
});

describe('pinned games', () => {
  const hrefs = () => screen.getAllByRole('link', { name: /Грати/ }).map((link) => link.getAttribute('href'));

  it('"Choose a game" opens the Games page', async () => {
    renderAt();
    await userEvent.click(screen.getByRole('link', { name: 'Обрати гру' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Усі ігри' })).toBeInTheDocument();
  });

  it('come first on the Games page and the home page, and stay for the tab', async () => {
    renderAt('/games');
    const pin = screen.getByRole('button', { name: 'Закріпити Word Dice' });
    expect(pin).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(pin);
    expect(screen.getByRole('button', { name: 'Відкріпити Word Dice' })).toHaveAttribute('aria-pressed', 'true');
    expect(hrefs()[0]).toBe('/word-dice');
    expect(JSON.parse(sessionStorage.getItem('sokeeable:pinned-games') ?? 'null')).toEqual(['word-dice']);
    await userEvent.click(screen.getByRole('button', { name: '← Назад' }));
    expect(hrefs()).toEqual(['/word-dice', '/word-builder', '/typing-speed-test']);
  });

  it('are all shown on the home page when more than three are pinned', () => {
    useAppStore.getState().setPinnedGames(['grammar-quiz', 'english-traps', 'memory-match', 'word-dice']);
    renderAt();
    expect(hrefs()).toEqual(['/grammar-quiz', '/english-traps', '/memory-match', '/word-dice']);
  });

  it('can be unpinned', async () => {
    useAppStore.getState().setPinnedGames(['swipe-cards']);
    renderAt();
    expect(hrefs()[0]).toBe('/swipe-cards');
    await userEvent.click(screen.getByRole('button', { name: 'Відкріпити Swipe Cards' }));
    expect(hrefs()).toEqual(['/word-builder', '/typing-speed-test', '/grammar-quiz']);
  });
});

describe('routing', () => {
  it('opens a game from its card and goes back to the page it came from', async () => {
    renderAt();
    await userEvent.click(screen.getAllByRole('link', { name: /Грати/ })[1] as HTMLElement);
    expect(await screen.findByRole('heading', { level: 1, name: 'Typing Speed Test' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: '← Назад' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });

  it('steps further back each time, never round in a loop between a game and another page', async () => {
    renderAt('/games');
    expect(await screen.findByRole('heading', { level: 1, name: 'Усі ігри' })).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('link', { name: /Typing Speed Test/ })[0] as HTMLElement);
    expect(await screen.findByRole('heading', { level: 1, name: 'Typing Speed Test' })).toBeInTheDocument();
    // On to the Games page again from the menu, then Back on each page: Games → the game → the first Games page.
    await userEvent.click(screen.getAllByRole('link', { name: 'Ігри' })[0] as HTMLElement);
    expect(await screen.findByRole('heading', { level: 1, name: 'Усі ігри' })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: '← Назад' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Typing Speed Test' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: '← Назад' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Усі ігри' })).toBeInTheDocument();
  });

  it('opens a game that has moved in from its route, with a back link', async () => {
    renderAt('/word-builder');
    expect(screen.getByText('Завантажуємо гру…')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Word Builder' })).toBeInTheDocument();
    // Opened from nowhere on the site (a shared link): back leads to the Games page.
    expect(screen.getByRole('link', { name: '← Назад' })).toHaveAttribute('href', '/games');
    expect(await screen.findByRole('button', { name: 'Старт' })).toBeInTheDocument();
  });

  it.each(['/grammar-quiz', '/english-traps', '/sentence-builder', '/memory-match', '/picture-match', '/word-dice', '/swipe-cards'])(
    'skips the start page of %s when a Play button asks for a round',
    async (path) => {
      // Memory Match deals only once the second language of its cards is picked.
      sessionStorage.setItem('memory-match:language', 'uk');
      renderAt(`${path}?play=round`);
      // The round is on: its "End game" button shows.
      expect(await screen.findByRole('button', { name: 'Завершити гру' }, { timeout: 5000 })).toBeInTheDocument();
    },
  );

  it.each([
    ['/grammar-quiz', 'English Grammar Quiz'],
    ['/english-traps', 'English Traps'],
    ['/sentence-builder', 'Sentence Builder'],
    ['/memory-match', 'Memory Match'],
    ['/picture-match', 'Picture Match'],
    ['/word-dice', 'Word Dice'],
    ['/swipe-cards', 'Swipe Cards'],
  ])('leads from a round of %s back to its own start screen, and from there to the Games page', async (path, title) => {
    sessionStorage.setItem('memory-match:language', 'uk');
    renderAt(`${path}?play=round`);
    expect(await screen.findByRole('button', { name: 'Завершити гру' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '← Назад' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: `← ${title}` }));
    // Leaving the round asks first, like "End game".
    await userEvent.click(screen.getByRole('button', { name: 'Завершити' }));
    // The game opens afresh on its start screen; the round is gone.
    // Opened straight into a round (a shared link): its start screen leads to the Games page.
    expect(await screen.findByRole('link', { name: '← Назад' })).toHaveAttribute('href', '/games');
    expect(screen.queryByRole('button', { name: 'Завершити гру' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it.each(['/typing-speed-test', '/grammar-quiz', '/word-dice'])('asks before the logo or Back leaves a round of %s', async (path) => {
    // As in main.tsx: a data router, which can hold back links outside the game and Back.
    const router = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: ['/', `${path}?play=round`], initialIndex: 1 });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('button', { name: 'Завершити гру' }, { timeout: 5000 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Sokeeable, головна' }));
    expect(screen.getByRole('dialog', { name: 'Завершити гру?' })).toHaveTextContent('Якщо ти вийдеш зараз, гра закінчиться.');
    await userEvent.click(screen.getByRole('button', { name: 'Грати далі' }));
    expect(screen.getByRole('button', { name: 'Завершити гру' })).toBeInTheDocument();
    await act(() => router.navigate(-1));
    await userEvent.click(screen.getByRole('button', { name: 'Завершити' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });

  it('shows a page for an unknown route, with a way home', async () => {
    renderAt('/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Сторінку не знайдено' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'На головну' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });

  it('the logo leads home', async () => {
    renderAt('/word-builder');
    await userEvent.click(screen.getByRole('link', { name: 'Sokeeable, головна' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });
});

describe('the language toggle', () => {
  it('is a UA | EN radio group with the current language checked', () => {
    renderAt();
    const group = screen.getByRole('radiogroup', { name: 'Мова' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Українська' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'English' })).not.toBeChecked();
    expect(group).toHaveTextContent('UA');
    expect(group).toHaveTextContent('EN');
  });

  it('switches with the keyboard (arrow keys)', async () => {
    renderAt();
    screen.getByRole('radio', { name: 'Українська' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(screen.getByRole('heading', { level: 1, name: 'Learn English by playing' })).toBeInTheDocument();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Українська' })).toBeChecked();
  });
});
