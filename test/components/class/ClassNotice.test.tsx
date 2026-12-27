import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { ClassNotice } from '../../../src/components/class/ClassNotice';
import { useAppStore } from '../../../src/store/appStore';

const NEW = '1f8b2c3d-1234-4abc-9def-0123456789ab';
const OLD = '0f8b2c3d-1234-4abc-9def-0123456789ab';

const Where = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{`${pathname}${search}`}</p>;
};

const setup = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ClassNotice />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

const invite = () => act(() => useAppStore.getState().setClassInvite({ game: 'swipe-cards', id: NEW, from: OLD }));
const notice = () => screen.queryByRole('region', { name: 'Class game news' });

describe('the class notice', () => {
  beforeEach(() => act(() => useAppStore.setState(({ settings }) => ({ settings: { ...settings, language: 'en' } }))));

  it('tells a student on any page that the teacher started a new game, and joins it', () => {
    setup('/games');
    expect(notice()).not.toBeInTheDocument();
    invite();
    const box = screen.getByRole('region', { name: 'Class game news' });
    expect(within(box).getByRole('status')).toHaveTextContent('Your teacher started a new game of Swipe Cards for your class.');
    fireEvent.click(within(box).getByRole('link', { name: 'Join' }));
    expect(screen.getByTestId('where')).toHaveTextContent(`/swipe-cards?class=${NEW}`);
    expect(notice()).not.toBeInTheDocument();
    expect(useAppStore.getState().classInvite).toBeNull();
  });

  it('closes with its button', () => {
    setup('/games');
    invite();
    fireEvent.click(screen.getByRole('button', { name: 'Close the notice' }));
    expect(notice()).not.toBeInTheDocument();
  });

  it('stays away during a round and on the finished game’s page, which moves on by itself', () => {
    setup(`/swipe-cards?class=${OLD}`);
    invite();
    expect(notice()).not.toBeInTheDocument();
    act(() => useAppStore.getState().setRoundOn(true));
    expect(notice()).not.toBeInTheDocument();
  });

  it('is put away once the new game is open', () => {
    setup(`/swipe-cards?class=${NEW}`);
    invite();
    expect(notice()).not.toBeInTheDocument();
    expect(useAppStore.getState().classInvite).toBeNull();
  });
});
