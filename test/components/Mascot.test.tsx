import { render, screen } from '@testing-library/react';
import { Mascot } from '../../src/components/Mascot';
import { MascotCheer } from '../../src/components/MascotCheer';
import { MascotLoading } from '../../src/components/MascotLoading';
import type { MascotMood } from '../../src/types/mascot';

const MOODS: MascotMood[] = ['neutral', 'happy', 'encourage', 'thinking'];

describe('Mascot', () => {
  it.each(MOODS)('draws Kee %s, hidden from screen readers', (mood) => {
    const { container } = render(<Mascot mood={mood} size={40} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('data-mood', mood);
    expect(svg).toHaveAttribute('width', '40');
  });

  it('is neutral by default', () => {
    const { container } = render(<Mascot />);
    expect(container.querySelector('svg')).toHaveAttribute('data-mood', 'neutral');
  });
});

describe('MascotCheer', () => {
  it('says a happy line after a good round', () => {
    render(<MascotCheer mood="happy" seed={0} />);
    expect(screen.getByText('Brilliant! Keep it going.')).toBeInTheDocument();
    expect(screen.getByTestId('mascot-cheer').querySelector('svg')).toHaveAttribute('data-mood', 'happy');
  });

  it('says a kind line after a weak round', () => {
    render(<MascotCheer mood="encourage" seed={1} />);
    expect(screen.getByText('So close! Have another go.')).toBeInTheDocument();
  });
});

describe('MascotLoading', () => {
  it('shows Kee thinking beside the text', () => {
    const { container } = render(<MascotLoading text="Loading the game…" />);
    expect(screen.getByText('Loading the game…')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('data-mood', 'thinking');
  });
});
