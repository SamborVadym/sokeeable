import { render } from '@testing-library/react';
import { LeagueIcon } from '../../../src/components/league/LeagueIcon';
import { ALL_TIERS } from '../../../src/utils/league';

const look = (svg: Element) => {
  const [body, details] = Array.from(svg.querySelectorAll('path'));
  return { shape: `${body?.getAttribute('d')}|${details?.getAttribute('d')}`, colour: body?.getAttribute('class') ?? '' };
};

describe('the league icons', () => {
  it('give every league its own shape and its own colour', () => {
    const { container } = render(
      <>
        {ALL_TIERS.map((tier) => (
          <LeagueIcon key={tier} tier={tier} />
        ))}
      </>,
    );
    const icons = Array.from(container.querySelectorAll('svg')).map(look);
    expect(icons).toHaveLength(10);
    expect(new Set(icons.map(({ shape }) => shape)).size).toBe(10);
    expect(new Set(icons.map(({ colour }) => colour)).size).toBe(10);
  });

  it('are grey for a league not reached yet, and hidden from screen readers', () => {
    const { container } = render(<LeagueIcon tier={9} locked className="size-6" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveClass('size-6');
    expect(look(svg as Element).colour).toBe('fill-slate-700 stroke-slate-500');
  });
});
