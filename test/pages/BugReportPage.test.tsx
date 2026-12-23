import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../../src/App';
import { shrinkImage } from '../../src/lib/image';
import { fakeSupabase } from '../mocks/fakeSupabase';

jest.mock('../../src/lib/image', () => ({
  ...jest.requireActual('../../src/lib/image'),
  shrinkImage: jest.fn(async (file: Blob) => new Blob([file], { type: 'image/webp' })),
}));

const shrink = jest.mocked(shrinkImage);

const user = () => userEvent.setup({ applyAccept: false });
const picture = (name: string, type = 'image/png') => new File(['x'], name, { type });
const filesInput = () => screen.getByTestId('report-files');
const description = () => screen.getByRole('textbox', { name: 'Що пішло не так?' });
const emailField = () => screen.getByRole('textbox', { name: 'Email для відповіді (необов’язково)' });
const send = () => screen.getByRole('button', { name: 'Надіслати' });

type Answer = { data?: unknown; error: { message: string } | null };

const setUp = (answer: Answer = { data: 'r1', error: null }, options: Parameters<typeof fakeSupabase>[0] = {}) => {
  const fake = fakeSupabase(options);
  fake.rpc.mockImplementation(async (name: string) => (name === 'submit_bug_report' ? answer : { data: null, error: { message: 'none' } }));
  return fake;
};

/** Opens the form from the footer of another page, as a player would. */
const openForm = async (client: ReturnType<typeof fakeSupabase>['client'] | null, start = '/privacy') => {
  render(
    <MemoryRouter initialEntries={[start]}>
      <App client={client} />
    </MemoryRouter>,
  );
  const footer = screen.getByRole('contentinfo');
  await user().click(within(footer).getByRole('link', { name: 'Повідомити про помилку' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Повідомити про помилку' })).toBeInTheDocument();
};

beforeAll(() => {
  // jsdom has no object URLs.
  Object.assign(URL, { createObjectURL: jest.fn(() => 'blob:shot'), revokeObjectURL: jest.fn() });
});

afterEach(() => shrink.mockClear());

describe('the bug report page', () => {
  it('sends the description, the email, the page it came from and the screenshots', async () => {
    const fake = setUp();
    await openForm(fake.client);
    expect(screen.getByText(/сторінку \(\/privacy\)/)).toBeInTheDocument();
    const u = user();
    await u.type(description(), '  The timer froze at 0:12.  ');
    await u.type(emailField(), 'ann@example.com');
    await u.upload(filesInput(), [picture('one.png'), picture('two.jpg', 'image/jpeg')]);
    expect(await screen.findByRole('img', { name: 'one.png' })).toHaveAttribute('src', 'blob:shot');
    expect(shrink).toHaveBeenCalledWith(expect.any(File), 1600);
    await u.click(send());
    expect(await screen.findByRole('heading', { name: 'Дякуємо!' })).toBeInTheDocument();
    expect(fake.rpc).toHaveBeenCalledWith(
      'submit_bug_report',
      expect.objectContaining({ p_description: 'The timer froze at 0:12.', p_email: 'ann@example.com', p_page: '/privacy', p_screenshots: 2, p_language: 'uk', p_theme: 'dark' }),
    );
    expect(fake.bucket.upload).toHaveBeenCalledTimes(2);
    // Back to the page the report was about.
    expect(screen.getByRole('link', { name: 'Повернутися на сторінку' })).toHaveAttribute('href', '/privacy');
    // "Send another" gives an empty form again.
    await u.click(screen.getByRole('button', { name: 'Надіслати ще' }));
    expect(description()).toHaveValue('');
    expect(screen.getByRole('link', { name: 'Головна', hidden: true })).toBeInTheDocument();
  });

  it('starts from the account email and says when a screenshot did not go', async () => {
    const fake = setUp(undefined, { session: { user: { id: 'u1', email: 'olena@example.com' } } });
    fake.bucket.upload.mockResolvedValueOnce({ data: null, error: { message: 'denied' } });
    render(
      <MemoryRouter initialEntries={['/report-bug']}>
        <App client={fake.client} />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Повідомити про помилку' });
    // The account arrives after the page, and still fills the field.
    expect(await screen.findByDisplayValue('olena@example.com')).toBe(emailField());
    const u = user();
    await u.type(description(), 'Something is off here.');
    await u.upload(filesInput(), picture('a.png'));
    await screen.findByRole('img', { name: 'a.png' });
    await u.click(send());
    expect(await screen.findByText(/один зі скриншотів не завантажився/)).toBeInTheDocument();
    expect(fake.rpc).toHaveBeenCalledWith('submit_bug_report', expect.objectContaining({ p_page: '/', p_email: 'olena@example.com' }));
    // Opened directly, there is no page to go back to: home.
    expect(screen.queryByRole('link', { name: 'Повернутися на сторінку' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Головна' }).at(-1)).toHaveAttribute('href', '/');
  });

  it('checks the fields before sending and points at the first one to fix', async () => {
    const fake = setUp();
    await openForm(fake.client);
    const u = user();
    await u.click(send());
    expect(screen.getByRole('alert')).toHaveTextContent('Опиши, що пішло не так.');
    expect(description()).toHaveAttribute('aria-invalid', 'true');
    expect(description()).toHaveFocus();
    await u.type(description(), 'Too short');
    await u.type(emailField(), 'ann@');
    await u.click(send());
    expect(screen.getByText('Розкажи трохи більше: щонайменше 10 символів.')).toBeInTheDocument();
    await u.type(description(), ' really');
    await u.click(send());
    expect(emailField()).toHaveAttribute('aria-invalid', 'true');
    expect(emailField()).toHaveFocus();
    expect(fake.rpc).not.toHaveBeenCalledWith('submit_bug_report', expect.anything());
  });

  it('takes at most three pictures, lets one be removed, and says what was wrong with a file', async () => {
    await openForm(setUp().client);
    const u = user();
    await u.upload(filesInput(), [picture('1.png'), picture('2.png'), picture('3.png'), picture('4.png')]);
    expect(await screen.findAllByRole('img')).toHaveLength(3);
    expect(screen.getByText('Можна додати не більше 3 скриншотів.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Додати скриншоти' })).toBeDisabled();
    await u.click(screen.getByRole('button', { name: 'Прибрати 2.png' }));
    expect(screen.getAllByRole('img').map((img) => img.getAttribute('alt'))).toEqual(['1.png', '3.png']);
    expect(screen.queryByText('Можна додати не більше 3 скриншотів.')).not.toBeInTheDocument();
    await u.upload(filesInput(), picture('notes.pdf', 'application/pdf'));
    expect(screen.getByText(/має бути зображенням/)).toBeInTheDocument();
    shrink.mockRejectedValueOnce(new Error('cannot decode'));
    await u.upload(filesInput(), picture('broken.png'));
    expect(await screen.findByText('Не вдалося відкрити це зображення. Спробуй інше.')).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('opens the file picker from the button', async () => {
    await openForm(setUp().client);
    const click = jest.spyOn(filesInput(), 'click').mockImplementation(() => undefined);
    await user().click(screen.getByRole('button', { name: 'Додати скриншоти' }));
    expect(click).toHaveBeenCalled();
  });

  it('says when too many reports were sent, or when it could not send', async () => {
    await openForm(setUp({ data: null, error: { message: 'too many reports' } }).client);
    const u = user();
    await u.type(description(), 'The page went blank.');
    await u.click(send());
    expect(await screen.findByText(/забагато повідомлень/)).toBeInTheDocument();
  });

  it('says when the report could not be sent', async () => {
    await openForm(setUp({ data: null, error: { message: 'offline' } }).client);
    const u = user();
    await u.type(description(), 'The page went blank.');
    await u.click(send());
    expect(await screen.findByText(/Перевір з’єднання/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Дякуємо!' })).not.toBeInTheDocument();
  });

  it('is in the menu panel, telling the form which page it came from', async () => {
    const fake = setUp();
    render(
      <MemoryRouter initialEntries={['/stats']}>
        <App client={fake.client} />
      </MemoryRouter>,
    );
    const u = user();
    await u.click(screen.getByRole('button', { name: 'Відкрити меню' }));
    const panel = document.getElementById('site-menu') as HTMLElement;
    await u.click(within(panel).getByRole('link', { name: 'Повідомити про помилку' }));
    expect(await screen.findByText(/сторінку \(\/stats\)/)).toBeInTheDocument();
    // Following the footer link on the form keeps the page the report is about.
    await u.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Повідомити про помилку' }));
    expect(screen.getByText(/сторінку \(\/stats\)/)).toBeInTheDocument();
  });

  it('has no link without Supabase, and says reports cannot be sent there', async () => {
    render(
      <MemoryRouter initialEntries={['/report-bug']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByText('З цієї версії сайту повідомлення надіслати не можна.')).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
    expect(within(screen.getByRole('contentinfo')).queryByRole('link', { name: 'Повідомити про помилку' })).not.toBeInTheDocument();
    await act(async () => undefined);
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
  });
});
