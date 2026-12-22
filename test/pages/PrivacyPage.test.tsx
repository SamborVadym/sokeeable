import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../../src/App';
import { fakeSupabase } from '../mocks/fakeSupabase';

describe('privacy', () => {
  it('explains what is kept, linked from every page', async () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('link', { name: 'Конфіденційність' }));
    // react-router renders a navigation as a transition, so the new page can come a moment after the click.
    expect(await screen.findByRole('heading', { level: 1, name: 'Конфіденційність' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Що ніколи не показується' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6);
  });

  it('says it at sign-up, with a link that closes the dialog', async () => {
    render(
      <MemoryRouter>
        <App client={fakeSupabase().client} />
      </MemoryRouter>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    expect(screen.queryByText(/Результати ігор зберігаються/)).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Ще немає акаунта? Створи його' }));
    expect(screen.getByText(/Результати ігор зберігаються/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Як ми це використовуємо' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Конфіденційність' })).toBeInTheDocument();
  });
});
