import { act, fireEvent, render } from '@testing-library/react';
import { useKeyboardFocus } from '../../../../src/games/typing-speed-test/hooks/useKeyboardFocus';

const Area = ({ isTouch }: { isTouch: boolean }) => {
  const { areaRef, onFocus } = useKeyboardFocus(isTouch);
  return (
    <section ref={areaRef} data-testid="area">
      <input aria-label="field" onFocus={onFocus} />
    </section>
  );
};

describe('useKeyboardFocus', () => {
  const scrollIntoView = jest.fn();
  const visualViewport = Object.assign(new EventTarget(), { height: 800, scale: 1 });
  const resize = (height: number) => {
    act(() => {
      visualViewport.height = height;
      visualViewport.dispatchEvent(new Event('resize'));
    });
  };

  beforeEach(() => {
    scrollIntoView.mockClear();
    visualViewport.height = 800;
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    Object.defineProperty(window, 'visualViewport', { value: visualViewport, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
  });

  it('scrolls the typing area into view on focus and when the keyboard opens, on touch screens', () => {
    const { getByLabelText, unmount } = render(<Area isTouch />);

    act(() => getByLabelText('field').focus());
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' });

    resize(420);
    expect(scrollIntoView).toHaveBeenCalledTimes(2);

    // Still open (the keyboard's suggestion bar, say): no new scroll.
    resize(380);
    expect(scrollIntoView).toHaveBeenCalledTimes(2);

    unmount();
    resize(800);
    resize(420);
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it('does not scroll when the browser bars slide in or out while the page scrolls', () => {
    const { getByLabelText } = render(<Area isTouch />);
    getByLabelText('field').focus();
    scrollIntoView.mockClear();

    resize(740);
    resize(800);
    resize(720);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('does not scroll when a keyboard opens for a field outside the typing area', () => {
    render(
      <>
        <Area isTouch />
        <input aria-label="other" />
      </>,
    );
    (document.querySelector('[aria-label="other"]') as HTMLInputElement).focus();

    resize(420);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('does nothing without a touch screen', () => {
    const { getByLabelText } = render(<Area isTouch={false} />);

    fireEvent.focus(getByLabelText('field'));
    resize(420);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('does not fail where there is no visualViewport or scrollIntoView', () => {
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
    // @ts-expect-error jsdom has no scrollIntoView; that is the case under test
    delete HTMLElement.prototype.scrollIntoView;
    const { getByLabelText } = render(<Area isTouch />);

    expect(() => fireEvent.focus(getByLabelText('field'))).not.toThrow();
  });
});
