import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { PageErrorBoundary } from '../../src/components/PageErrorBoundary';
import { RELOAD_KEY } from '../../src/utils/pageError';

const LOAD_ERROR = 'Failed to fetch dynamically imported module: https://x/assets/word-builder-abc.js';

const Broken = ({ message }: { message: string }) => {
  throw new Error(message);
};

const renderWith = (message: string, reload = jest.fn()) => {
  render(
    <MemoryRouter initialEntries={['/broken']}>
      <PageErrorBoundary reload={reload}>
        <Routes>
          <Route path="/broken" element={<Broken message={message} />} />
          <Route path="/" element={<p>Home</p>} />
        </Routes>
      </PageErrorBoundary>
      <Link to="/">Header home</Link>
    </MemoryRouter>,
  );
  return reload;
};

describe('PageErrorBoundary', () => {
  let consoleError: jest.SpyInstance;
  beforeEach(() => {
    sessionStorage.clear();
    // React logs the caught error.
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => consoleError.mockRestore());

  it('reloads once by itself when the page’s code could not be downloaded, showing the loader, not an error', () => {
    const reload = renderWith(LOAD_ERROR);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Loading the new version of Sokeeable…')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(RELOAD_KEY)).not.toBeNull();
  });

  it('does not reload again right after a reload; the visitor can reload by hand', async () => {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    const reload = renderWith(LOAD_ERROR);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('This page didn’t load');
    await userEvent.click(screen.getByRole('button', { name: 'Reload the page' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('shows a crash message without reloading, and starts afresh on another page', async () => {
    const reload = renderWith('x is undefined');
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('link', { name: 'Header home' }));
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('links to the home page', async () => {
    renderWith('boom');
    await userEvent.click(screen.getByRole('link', { name: 'Go to the home page' }));
    expect(screen.getByText('Home')).toBeInTheDocument();
  });
});
