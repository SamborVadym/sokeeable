import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router';
import { App } from '../../src/App';
import { fakeSupabase } from '../mocks/fakeSupabase';

const user = { id: 'u1', email: 'olena@example.com' };

const renderProfile = (props: ComponentProps<typeof App> = {}) =>
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <App {...props} />
    </MemoryRouter>,
  );

const signedIn = async (profile: Record<string, unknown> = { english_level: 'beginner', ui_language: 'uk' }) => {
  const fake = fakeSupabase({ session: { user }, profile });
  renderProfile({ client: fake.client });
  expect(await screen.findByRole('region', { name: 'Акаунт' })).toBeInTheDocument();
  return fake;
};

const typePasswords = async (password: string, repeat: string) => {
  await userEvent.type(screen.getByLabelText('Новий пароль'), password);
  await userEvent.type(screen.getByLabelText('Повтори новий пароль'), repeat);
  await userEvent.click(screen.getByRole('button', { name: 'Зберегти новий пароль' }));
};

describe('the profile page', () => {
  it('says accounts are unavailable without Supabase', async () => {
    renderProfile();
    expect(await screen.findByRole('heading', { level: 1, name: 'Твій профіль' })).toBeInTheDocument();
    expect(screen.getByText('Акаунти зараз недоступні.')).toBeInTheDocument();
  });

  it('has a Back button that goes to the home page when the profile was opened directly', async () => {
    renderProfile();
    await userEvent.click(screen.getByRole('button', { name: '← Назад' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });

  it('has a Back button that goes to the previous page when there is one', async () => {
    render(
      <MemoryRouter initialEntries={['/word-builder', '/profile']} initialIndex={1}>
        <App />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: '← Назад' }));
    // The app never saw what came before the game page (as after a reload), so its back link leads to the Games page.
    expect(await screen.findByRole('link', { name: '← Назад' })).toHaveAttribute('href', '/games');
  });

  it('has the Back button while the session loads', () => {
    renderProfile({ client: fakeSupabase({ session: { user } }).client });
    expect(screen.getByRole('button', { name: '← Назад' })).toBeInTheDocument();
    // The same look and hover as the game pages’ "← Back" link (the style is in index.css).
    expect(screen.getByRole('button', { name: '← Назад' })).toHaveClass('back-link');
  });

  it('has the Back button when signed in', async () => {
    await signedIn();
    expect(screen.getByRole('button', { name: '← Назад' })).toBeInTheDocument();
  });

  it('shows only the heading while the session loads', () => {
    renderProfile({ client: fakeSupabase({ session: { user } }).client });
    expect(screen.getByRole('heading', { level: 1, name: 'Твій профіль' })).toBeInTheDocument();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('has one section per topic', async () => {
    await signedIn();
    expect(screen.getByRole('region', { name: 'Фото' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Навчання' })).toBeInTheDocument();
    expect(screen.getByText('Рівень і мова інтерфейсу зберігаються в акаунті.')).toBeInTheDocument();
  });

  it('suggests a level from the quick test and saves the one taken', async () => {
    const fake = await signedIn({ english_level: 'advanced', ui_language: 'uk' });
    const open = screen.getByRole('button', { name: 'Пройти тест рівня' });
    await userEvent.click(open);
    const dialog = screen.getByRole('dialog', { name: 'Дізнайся свій рівень англійської' });
    expect(dialog).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Почати тест' }));
    for (let step = 0; step < 3; step += 1) await userEvent.click(screen.getByRole('button', { name: 'Не знаю' }));
    await userEvent.click(screen.getByRole('button', { name: 'Обрати цей рівень' }));
    expect(dialog).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Твій рівень англійської' })).toHaveValue('beginner');
    await waitFor(() => expect(fake.updates).toContainEqual({ english_level: 'beginner' }));
    expect(open).toHaveFocus();
  });

  it('closes the level test without changing the level', async () => {
    await signedIn({ english_level: 'advanced', ui_language: 'uk' });
    await userEvent.click(screen.getByRole('button', { name: 'Пройти тест рівня' }));
    await userEvent.click(screen.getByRole('button', { name: 'Назад' }));
    expect(screen.queryByRole('dialog', { name: 'Дізнайся свій рівень англійської' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Твій рівень англійської' })).toHaveValue('advanced');
  });

  it('changes the interface language from the profile and saves it', async () => {
    const fake = await signedIn();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Мова інтерфейсу' }), 'en');
    expect(await screen.findByRole('heading', { level: 1, name: 'Your profile' })).toBeInTheDocument();
    await waitFor(() => expect(fake.updates).toContainEqual({ ui_language: 'en' }));
  });

  it('says when a setting could not be saved to the account', async () => {
    const fake = await signedIn();
    fake.from.mockImplementation(
      () => ({ update: () => ({ eq: async () => ({ error: { message: 'offline' } }) }) }) as unknown as ReturnType<typeof fake.from>,
    );
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Твій рівень англійської' }), 'advanced');
    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося зберегти в акаунті');
  });

  it('changes the password', async () => {
    const fake = await signedIn();
    await typePasswords('newSecret1', 'newSecret1');
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: 'newSecret1' });
    expect(await screen.findByText('Пароль змінено.')).toBeInTheDocument();
    expect(screen.getByLabelText('Новий пароль')).toHaveValue('');
    expect(screen.getByLabelText('Повтори новий пароль')).toHaveValue('');
  });

  it('asks for a stronger new password, shows how strong it is, and marks the field', async () => {
    const fake = await signedIn();
    const field = screen.getByLabelText('Новий пароль');
    expect(field).toHaveAccessibleDescription('Щонайменше 8 символів, літери й цифри.');
    await typePasswords('password', 'password');
    expect(await screen.findByRole('alert')).toHaveTextContent('Додай у пароль хоча б одну літеру й одну цифру.');
    expect(screen.getByText('Надійність: слабкий')).toBeInTheDocument();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(/Щонайменше 8 символів.*Додай у пароль/);
    expect(fake.auth.updateUser).not.toHaveBeenCalled();
    await userEvent.type(field, '12');
    expect(screen.getByText('Надійність: середній')).toBeInTheDocument();
  });

  it('checks that both passwords match, and shows what Supabase refused', async () => {
    const fake = await signedIn();
    await typePasswords('newSecret1', 'newSecret2');
    expect(await screen.findByRole('alert')).toHaveTextContent('Паролі не збігаються.');
    expect(screen.getByLabelText('Повтори новий пароль')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Новий пароль')).toHaveAttribute('aria-invalid', 'false');
    expect(fake.auth.updateUser).not.toHaveBeenCalled();

    fake.auth.updateUser.mockResolvedValueOnce({ error: { code: 'same_password', message: 'same' } });
    await userEvent.clear(screen.getByLabelText('Повтори новий пароль'));
    await userEvent.type(screen.getByLabelText('Повтори новий пароль'), 'newSecret1');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти новий пароль' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Це твій поточний пароль');

    fake.auth.updateUser.mockRejectedValueOnce(new Error('offline'));
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти новий пароль' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Щось пішло не так');
  });
});
