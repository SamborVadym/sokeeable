import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router';
import { App } from '../src/App';
import { fakeSupabase } from './mocks/fakeSupabase';

const renderApp = (props: ComponentProps<typeof App> = {}, initialEntries = ['/']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <App {...props} />
    </MemoryRouter>,
  );

const user = { id: 'u1', email: 'olena@example.com' };

describe('accounts', () => {
  it('has no sign-in where Supabase is not configured', () => {
    renderApp();
    expect(screen.queryByRole('button', { name: 'Увійти' })).not.toBeInTheDocument();
  });

  it('signs in with email and password, then takes over the profile', async () => {
    const fake = fakeSupabase({ profile: { english_level: null, ui_language: 'en' } });
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));

    const dialog = await screen.findByRole('dialog', { name: 'Вхід у Sokeeable' });
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Продовжити з Google' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email'), ' olena@example.com ');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret12');
    await userEvent.click(screen.getAllByRole('button', { name: 'Увійти' }).at(-1) as HTMLElement);
    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'olena@example.com', password: 'secret12' });
    expect(dialog).not.toBeInTheDocument();

    act(() => fake.emit('SIGNED_IN', { user }));
    // The profile's language wins; its missing level is filled from this device.
    expect(await screen.findByRole('heading', { level: 1, name: 'Learn English by playing' })).toBeInTheDocument();
    await waitFor(() => expect(fake.updates).toEqual([{ english_level: 'intermediate' }]));

    await userEvent.click(screen.getByRole('radio', { name: 'Українська' }));
    await waitFor(() => expect(fake.updates).toContainEqual({ ui_language: 'uk' }));
  });

  it('changes the level and signs out on the profile page', async () => {
    const fake = fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'uk' } });
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('link', { name: 'Твій профіль (olena@example.com)' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Твій профіль' })).toBeInTheDocument();
    expect(screen.getByText('olena@example.com')).toBeInTheDocument();
    const level = screen.getByRole('combobox', { name: 'Твій рівень англійської' });
    await waitFor(() => expect(level).toHaveValue('beginner'));
    await userEvent.selectOptions(level, 'advanced');
    await waitFor(() => expect(fake.updates).toEqual([{ english_level: 'advanced' }]));
    expect(await screen.findByText('Збережено в акаунті.')).toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('sokeeable:settings') ?? '{}')).toMatchObject({ level: 'advanced' });

    await userEvent.click(screen.getByRole('button', { name: 'Вийти' }));
    expect(fake.auth.signOut).toHaveBeenCalled();
    // Signing out leads to the home page.
    expect(await screen.findByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Увійти' })).toBeInTheDocument();
  });

  it('goes to the home page when the session ends on any page, and keeps signed-out visitors off the profile', async () => {
    const fake = fakeSupabase({ session: { user } });
    render(
      <MemoryRouter initialEntries={['/typing-speed-test']}>
        <App client={fake.client} />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('link', { name: /Твій профіль/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).not.toBeInTheDocument();
    act(() => fake.emit('SIGNED_OUT', null));
    expect(await screen.findByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });

  it('sends a signed-out visitor from the profile page to the home page', async () => {
    renderApp({ client: fakeSupabase().client }, ['/profile']);
    expect(await screen.findByRole('heading', { level: 1, name: 'Вчи англійську, граючи' })).toBeInTheDocument();
  });

  it('focuses no form control by itself on a touch screen, so no keyboard or picker pops up', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query === '(pointer: coarse)' })) as typeof window.matchMedia;
    try {
      renderApp({ client: fakeSupabase().client });
      await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
      expect(screen.getByLabelText('Email')).not.toHaveFocus();
    } finally {
      window.matchMedia = original;
    }
  });

  it('checks the email and the new password before sending anything, and marks the field', async () => {
    const fake = fakeSupabase();
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    const email = screen.getByLabelText('Email');
    await userEvent.type(email, 'olena@example');
    await userEvent.type(screen.getByLabelText('Пароль'), 'old');
    await userEvent.click(screen.getAllByRole('button', { name: 'Увійти' }).at(-1) as HTMLElement);
    expect(await screen.findByRole('alert')).toHaveTextContent('Це не схоже на адресу email');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription(/Це не схоже на адресу email/);
    expect(fake.auth.signInWithPassword).not.toHaveBeenCalled();

    // Signing in doesn't check the password rule: older accounts may have shorter ones.
    await userEvent.type(email, '.com');
    await userEvent.click(screen.getAllByRole('button', { name: 'Увійти' }).at(-1) as HTMLElement);
    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'olena@example.com', password: 'old' });
  });

  it('asks for a stronger password when creating an account', async () => {
    const fake = fakeSupabase();
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ще немає акаунта? Створи його' }));
    await userEvent.click(screen.getByRole('button', { name: 'Створити акаунт' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Введи email.');
    await userEvent.type(screen.getByLabelText('Email'), 'new@example.com');
    const password = screen.getByLabelText('Пароль');
    await userEvent.type(password, 'secret');
    expect(screen.getByText('Надійність: слабкий')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Створити акаунт' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Пароль має містити щонайменше 8 символів.');
    expect(password).toHaveAttribute('aria-invalid', 'true');
    expect(fake.auth.signUp).not.toHaveBeenCalled();
  });

  it('creates an account and asks to confirm the email', async () => {
    const fake = fakeSupabase();
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ще немає акаунта? Створи його' }));
    expect(screen.getByRole('dialog', { name: 'Створення акаунта' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Email'), 'new@example.com');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret12');
    await userEvent.type(screen.getByLabelText('Нікнейм'), 'Olena_K');
    // The role: learning is chosen until another is picked.
    expect(screen.getByRole('radio', { name: /Хочу навчатися/ })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /Я викладаю/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Створити акаунт' }));
    expect(fake.auth.signUp).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'secret12',
      options: {
        emailRedirectTo: 'http://localhost/',
        data: {
          role: 'teacher',
          nickname: 'Olena_K',
          first_name: null,
          last_name: null,
          english_level: 'intermediate',
          ui_language: 'uk',
          daily_goal: 10,
          show_on_leaderboards: true,
        },
      },
    });
    expect(fake.rpc).toHaveBeenCalledWith('nickname_available', { p_nickname: 'Olena_K' });
    // The form is replaced by clear next steps for the address just used.
    expect(await screen.findByRole('dialog', { name: 'Перевір пошту' })).toBeInTheDocument();
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
    expect(screen.getByText('Натисни в ньому посилання для підтвердження.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Пароль')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Надіслати лист ще раз' }));
    expect(fake.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'new@example.com',
      options: { emailRedirectTo: 'http://localhost/' },
    });
    expect(await screen.findByText('Надіслали ще раз. Перевір пошту.')).toBeInTheDocument();

    fake.auth.resend.mockResolvedValueOnce({ error: { code: 'over_email_send_rate_limit', message: 'slow down' } });
    await userEvent.click(screen.getByRole('button', { name: 'Надіслати лист ще раз' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Забагато спроб');
    expect(screen.queryByText('Надіслали ще раз. Перевір пошту.')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Назад до входу' }));
    expect(screen.getByRole('dialog', { name: 'Вхід у Sokeeable' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(screen.getByLabelText('Пароль')).toHaveValue('');
  });

  it('starts every view clean: switching forms, and closing and reopening the dialog', async () => {
    const fake = fakeSupabase();
    fake.auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', message: 'no' } });
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.c');
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrong12');
    fireEvent.submit(screen.getByLabelText('Email').closest('form') as HTMLFormElement);
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ще немає акаунта? Створи його' }));
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(screen.getByLabelText('Пароль')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Email'), 'c@d.e');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret12');
    await userEvent.click(screen.getByRole('button', { name: 'Вже маєш акаунт? Увійди' }));
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(screen.getByLabelText('Пароль')).toHaveValue('');

    await userEvent.type(screen.getByLabelText('Email'), 'c@d.e');
    await userEvent.click(screen.getByRole('button', { name: 'Закрити' }));
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(screen.getByRole('dialog', { name: 'Вхід у Sokeeable' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('');
  });

  it('offers a new link when signing in before confirming the email', async () => {
    const fake = fakeSupabase();
    fake.auth.signInWithPassword.mockResolvedValueOnce({ error: { code: 'email_not_confirmed', message: 'no' } });
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    await userEvent.type(screen.getByLabelText('Email'), 'late@example.com');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret12');
    fireEvent.submit(screen.getByLabelText('Email').closest('form') as HTMLFormElement);
    expect(await screen.findByRole('alert')).toHaveTextContent('Спершу підтвердь email');

    await userEvent.click(screen.getByRole('button', { name: 'Надіслати лист ще раз' }));
    expect(fake.auth.resend).toHaveBeenCalledWith(expect.objectContaining({ email: 'late@example.com' }));
    expect(await screen.findByRole('dialog', { name: 'Перевір пошту' })).toBeInTheDocument();
    expect(screen.queryByText('Надіслали ще раз. Перевір пошту.')).not.toBeInTheDocument();
  });

  it('stays on the form when the new link cannot be sent', async () => {
    const fake = fakeSupabase();
    fake.auth.signInWithPassword.mockResolvedValueOnce({ error: { code: 'email_not_confirmed', message: 'no' } });
    fake.auth.resend.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    await userEvent.type(screen.getByLabelText('Email'), 'late@example.com');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret12');
    fireEvent.submit(screen.getByLabelText('Email').closest('form') as HTMLFormElement);
    await userEvent.click(await screen.findByRole('button', { name: 'Надіслати лист ще раз' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Щось пішло не так');
    expect(screen.getByRole('dialog', { name: 'Вхід у Sokeeable' })).toBeInTheDocument();
  });

  it('says the email is confirmed once the link has signed the visitor in', async () => {
    const fake = fakeSupabase({ session: { user } });
    renderApp({ client: fake.client, landing: 'confirmed' });
    expect(await screen.findByRole('dialog', { name: 'Email підтверджено' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Грати' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says nothing about a confirmation when no session came with the link', async () => {
    const fake = fakeSupabase();
    renderApp({ client: fake.client, landing: 'confirmed' });
    expect(await screen.findByRole('button', { name: 'Увійти' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('explains an expired or broken link and leads to sign-in', async () => {
    const fake = fakeSupabase();
    const { unmount } = renderApp({ client: fake.client, landing: 'linkExpired' });
    expect(await screen.findByRole('dialog', { name: 'Термін дії посилання минув' })).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Увійти' }).at(-1) as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'Вхід у Sokeeable' })).toBeInTheDocument();
    unmount();

    renderApp({ client: fake.client, landing: 'linkFailed' });
    expect(await screen.findByRole('dialog', { name: 'Посилання не спрацювало' })).toBeInTheDocument();
  });

  it('shows why signing in failed', async () => {
    const fake = fakeSupabase();
    fake.auth.signInWithPassword.mockResolvedValueOnce({ error: { code: 'invalid_credentials', message: 'no' } });
    renderApp({ client: fake.client });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.c');
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrong12');
    fireEvent.submit(screen.getByLabelText('Email').closest('form') as HTMLFormElement);
    expect(await screen.findByRole('alert')).toHaveTextContent('Неправильний email або пароль.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('goes to Google when it is enabled, and reports a failure', async () => {
    const fake = fakeSupabase();
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: 'x' } });
    renderApp({ client: fake.client, google: true });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    const google = screen.getByRole('button', { name: 'Продовжити з Google' });
    await userEvent.click(google);
    expect(fake.auth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: 'http://localhost/' } });
    expect(google).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a Google failure', async () => {
    const fake = fakeSupabase();
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ error: { message: 'provider is not enabled' } });
    renderApp({ client: fake.client, google: true });
    await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
    await userEvent.click(screen.getByRole('button', { name: 'Продовжити з Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Щось пішло не так');
    expect(screen.getByRole('button', { name: 'Продовжити з Google' })).toBeEnabled();
  });

  it('closes the dialog with the close button or Esc, and hides it once signed in elsewhere', async () => {
    const fake = fakeSupabase();
    const showModal = jest.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.showModal = showModal;
    try {
      renderApp({ client: fake.client });
      const signIn = await screen.findByRole('button', { name: 'Увійти' });
      await userEvent.click(signIn);
      expect(showModal).toHaveBeenCalled();
      await userEvent.click(screen.getByRole('button', { name: 'Закрити' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(signIn).toHaveFocus();

      await userEvent.click(signIn);
      fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      await userEvent.click(signIn);
      act(() => fake.emit('SIGNED_IN', { user }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
    }
  });

  it('shows a placeholder while the session is loading, and an icon for an account without email', async () => {
    const fake = fakeSupabase({ session: { user: { id: 'u2' } }, profileError: true });
    renderApp({ client: fake.client });
    expect(screen.queryByRole('button', { name: 'Увійти' })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Твій профіль ()' })).toHaveTextContent('👤');
    expect(fake.updates).toEqual([]);
  });
});
