import { render, screen } from '@testing-library/react';
import { DuelLimitNotice } from '../../src/components/DuelLimitNotice';

describe('DuelLimitNotice', () => {
  it('says how many duels a day a student has, as an alert', () => {
    render(<DuelLimitNotice limit={10} />);
    expect(screen.getByRole('alert')).toHaveTextContent('up to 10 new duels a day');
  });
});
