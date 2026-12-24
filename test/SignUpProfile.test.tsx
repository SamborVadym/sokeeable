import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../src/App';
import { fakeSupabase } from './mocks/fakeSupabase';

const user = { id: 'u1', email: 'olena@example.com' };

const renderApp = (fake: ReturnType<typeof fakeSupabase>, path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App client={fake.client} />
    </MemoryRouter>,
  );

const openSignUp = async (fake: ReturnType<typeof fakeSupabase>) => {
  renderApp(fake);
  await userEvent.click(await screen.findByRole('button', { name: 'Увійти' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Ще немає акаунта? Створи його' }));
  await userEvent.type(screen.getByLabelText('Email'), 'new@example.com');
  await userEvent.type(screen.getByLabelText('Пароль'), 'secret12');
};

/** Answers the nickname check once with `result`; other functions as usual. */
const nicknameCheckOnce = (fake: ReturnType<typeof fakeSupabase>, result: { data: unknown; error: { message: string } | null }) => {
  const usual = fake.rpc.getMockImplementation();
  fake.rpc.mockImplementation(async (name, args) => {
    if (name !== 'nickname_available' || !usual) return usual ? usual(name, args) : { data: null, error: null };
    fake.rpc.mockImplementation(usual);
    return result;
  });
};

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Створити акаунт' }));

describe('sign-up asks for the profile', () => {
  it('needs a valid nickname and valid names before anything is sent', async () => {
    const fake = fakeSupabase();
    await openSignUp(fake);
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Обери нікнейм.');
    const nickname = screen.getByLabelText('Нікнейм');
    expect(nickname).toHaveAttribute('aria-invalid', 'true');
    expect(nickname).toHaveAccessibleDescription(/рейтингах.*Обери нікнейм/s);

    await userEvent.type(nickname, 'Admin');
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('зарезервовано');

    await userEvent.clear(nickname);
    await userEvent.type(nickname, 'Olena_K');
    await userEvent.type(screen.getByLabelText('Ім’я (необов’язково)'), 'Olena 😀');
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('лише літери, пробіли');
    expect(screen.getByLabelText('Ім’я (необов’язково)')).toHaveAttribute('aria-invalid', 'true');
    expect(nickname).toHaveAttribute('aria-invalid', 'false');
    expect(fake.rpc).not.toHaveBeenCalledWith('nickname_available', expect.anything());
    expect(fake.auth.signUp).not.toHaveBeenCalled();
  });

  it('sends every field, cleaned', async () => {
    const fake = fakeSupabase();
    await openSignUp(fake);
    await userEvent.type(screen.getByLabelText('Нікнейм'), ' Їжачок ');
    await userEvent.type(screen.getByLabelText('Ім’я (необов’язково)'), '  Olena  ');
    await userEvent.type(screen.getByLabelText('Прізвище (необов’язково)'), 'Kovalenko');
    await userEvent.selectOptions(screen.getByLabelText('Твій рівень англійської'), 'advanced');
    await userEvent.selectOptions(screen.getByLabelText('Мова інтерфейсу'), 'en');
    await userEvent.selectOptions(screen.getByLabelText('Мета на день'), '15');
    await userEvent.click(screen.getByRole('checkbox', { name: /Показувати мене в рейтингах/ }));
    expect(screen.getByText('Фото можна додати на сторінці профілю.')).toBeInTheDocument();
    await submit();
    expect(fake.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: {
          emailRedirectTo: 'http://localhost/',
          data: {
            role: 'student',
            nickname: 'Їжачок',
            first_name: 'Olena',
            last_name: 'Kovalenko',
            english_level: 'advanced',
            ui_language: 'en',
            daily_goal: 15,
            show_on_leaderboards: false,
          },
        },
      }),
    );
  });

  it('offers the quick level test in place of the form, keeping what was typed', async () => {
    const fake = fakeSupabase();
    await openSignUp(fake);
    await userEvent.type(screen.getByLabelText('Нікнейм'), 'olena');
    await userEvent.click(screen.getByRole('button', { name: 'Не знаєш свого рівня? Пройди короткий тест' }));
    expect(screen.getByRole('dialog', { name: 'Дізнайся свій рівень англійської' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Назад' }));
    expect(screen.getByLabelText('Твій рівень англійської')).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Не знаєш свого рівня? Пройди короткий тест' }));
    await userEvent.click(screen.getByRole('button', { name: 'Почати тест' }));
    for (let step = 0; step < 3; step += 1) await userEvent.click(screen.getByRole('button', { name: 'Не знаю' }));
    expect(screen.getByRole('heading', { name: 'Радимо: Початковий (A1)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Обрати цей рівень' }));

    const level = screen.getByLabelText('Твій рівень англійської');
    expect(level).toHaveValue('beginner');
    expect(level).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveValue('new@example.com');
    expect(screen.getByLabelText('Нікнейм')).toHaveValue('olena');
    await submit();
    await waitFor(() =>
      expect(fake.auth.signUp).toHaveBeenCalledWith(
        expect.objectContaining({ options: expect.objectContaining({ data: expect.objectContaining({ english_level: 'beginner' }) }) }),
      ),
    );
  });

  it('stops at a nickname someone already has, and goes on when it cannot be checked', async () => {
    const fake = fakeSupabase();
    await openSignUp(fake);
    nicknameCheckOnce(fake, { data: false, error: null });
    await userEvent.type(screen.getByLabelText('Нікнейм'), 'olena');
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('уже зайнятий');
    expect(screen.getByLabelText('Нікнейм')).toHaveAttribute('aria-invalid', 'true');
    expect(fake.auth.signUp).not.toHaveBeenCalled();

    nicknameCheckOnce(fake, { data: null, error: { message: 'offline' } });
    await submit();
    expect(await screen.findByRole('dialog', { name: 'Перевір пошту' })).toBeInTheDocument();
    expect(fake.auth.signUp).toHaveBeenCalledTimes(1);
  });

  it('starts over when switching to sign-in and back', async () => {
    const fake = fakeSupabase();
    await openSignUp(fake);
    await userEvent.type(screen.getByLabelText('Нікнейм'), 'olena');
    await userEvent.click(screen.getByRole('button', { name: 'Вже маєш акаунт? Увійди' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ще немає акаунта? Створи його' }));
    expect(screen.getByLabelText('Нікнейм')).toHaveValue('');
  });
});

describe('an account without a nickname', () => {
  const noNickname = () => fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'uk', role: 'student' } });

  it('is asked for one, and the answer is saved with the names kept', async () => {
    const fake = fakeSupabase({
      session: { user },
      profile: { english_level: 'beginner', ui_language: 'uk', role: 'student', first_name: 'Olena' },
    });
    renderApp(fake);
    const question = await screen.findByRole('dialog', { name: 'Обери нікнейм' });
    const save = () => userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('Обери нікнейм.');
    expect(screen.getByLabelText('Нікнейм')).toHaveAttribute('aria-invalid', 'true');

    fake.from.mockImplementationOnce(
      () => ({ update: () => ({ eq: async () => ({ error: { code: '23505', message: 'taken' } }) }) }) as unknown as ReturnType<typeof fake.from>,
    );
    await userEvent.type(screen.getByLabelText('Нікнейм'), 'olena');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('уже зайнятий');

    await userEvent.type(screen.getByLabelText('Нікнейм'), '_k');
    await save();
    await waitFor(() => expect(question).not.toBeInTheDocument());
    expect(fake.updates).toContainEqual({ first_name: 'Olena', last_name: null, nickname: 'olena_k' });
  });

  it('can answer later', async () => {
    renderApp(noNickname());
    await screen.findByRole('dialog', { name: 'Обери нікнейм' });
    await userEvent.click(screen.getByRole('button', { name: 'Пізніше' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is not asked on the profile page', async () => {
    renderApp(noNickname(), '/profile');
    expect(await screen.findByRole('region', { name: 'Ім’я та нікнейм' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Обери нікнейм' })).not.toBeInTheDocument();
  });

  it('gets the role question first', async () => {
    renderApp(fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'uk', role: null } }));
    await screen.findByRole('dialog', { name: 'Одне коротке питання' });
    expect(screen.queryByRole('dialog', { name: 'Обери нікнейм' })).not.toBeInTheDocument();
  });

  it('is not asked when the profile cannot be read', async () => {
    renderApp(fakeSupabase({ session: { user }, profileError: true }));
    expect(await screen.findByRole('link', { name: /Твій профіль/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('the daily goal', () => {
  it('is changed on the profile page and saved to the account', async () => {
    const fake = fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'uk', nickname: 'olena', preferences: { dailyGoal: 5 } } });
    renderApp(fake, '/profile');
    const goal = await screen.findByLabelText('Мета на день');
    await waitFor(() => expect(goal).toHaveValue('5'));
    await userEvent.selectOptions(goal, '15');
    await waitFor(() => expect(fake.updates).toContainEqual({ preferences: expect.objectContaining({ dailyGoal: 15 }) }));
  });
});

describe('settings that follow the account', () => {
  it('fills the theme, daily goal, avatar frame, helper and pinned games in one go, without one write undoing another', async () => {
    const fake = fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'uk', nickname: 'olena', preferences: {} } });
    renderApp(fake);
    await waitFor(() =>
      expect(fake.updates.at(-1)).toEqual({ preferences: { theme: 'dark', dailyGoal: 10, avatarFrame: 'none', helper: 'kee', pinnedGames: [] } }),
    );
  });

  it('puts the games pinned on the account first, and saves a new pin there', async () => {
    const fake = fakeSupabase({
      session: { user },
      profile: { english_level: 'beginner', ui_language: 'uk', nickname: 'olena', preferences: { pinnedGames: ['word-dice'] } },
    });
    renderApp(fake);
    await waitFor(() => expect(screen.getAllByRole('link', { name: /Грати/ })[0]).toHaveAttribute('href', '/word-dice'));
    await userEvent.click(screen.getByRole('button', { name: 'Закріпити Word Builder' }));
    await waitFor(() =>
      expect(fake.updates).toContainEqual({ preferences: expect.objectContaining({ pinnedGames: ['word-builder', 'word-dice'] }) }),
    );
  });
});

describe('the home page for a signed-in player', () => {
  it('welcomes them by name and continues the game they opened last', async () => {
    const fake = fakeSupabase({
      session: { user },
      profile: { english_level: 'beginner', ui_language: 'uk', nickname: 'olena', first_name: 'Олена', preferences: { lastGame: 'word-dice' } },
    });
    renderApp(fake);
    expect(await screen.findByRole('heading', { level: 1, name: 'З поверненням, Олена' })).toBeInTheDocument();
    expect(await screen.findByText('Твоя остання гра: Word Dice. Ще один раунд, і серія триває.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Продовжити Word Dice' })).toHaveAttribute('href', '/word-dice?play=round');
    expect(screen.getByRole('link', { name: 'Обрати гру' })).toHaveAttribute('href', '/games');
    expect(screen.queryByRole('region', { name: 'Спробуй Word Builder' })).not.toBeInTheDocument();
  });

  it('remembers the game opened last in the account', async () => {
    const fake = fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'uk', nickname: 'olena', preferences: {} } });
    renderApp(fake, '/memory-match');
    await waitFor(() => expect(fake.updates).toContainEqual({ preferences: expect.objectContaining({ lastGame: 'memory-match' }) }));
  });

  it('without a game opened yet, offers to choose one', async () => {
    const fake = fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'uk', nickname: 'olena', preferences: { lastGame: 'chess' } } });
    renderApp(fake);
    expect(await screen.findByRole('heading', { level: 1, name: 'З поверненням, olena' })).toBeInTheDocument();
    expect(screen.getByText('Обери гру і зіграй короткий раунд.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Продовжити/ })).not.toBeInTheDocument();
  });
});
