import { fetchRoundProgress } from '../../src/lib/roundProgress';
import { progressClient } from '../mocks/progressRpc';

const NOW = new Date(2026, 11, 23, 18);

describe('fetchRoundProgress', () => {
  it('reads the league points, the streak, today and the badge levels', async () => {
    const { client, rpc } = progressClient({ points: 70, days: [{ day: '2026-12-22', count: 2 }, { day: '2026-12-23', count: 3 }], counts: { streak: 3 } });
    await expect(fetchRoundProgress(client, 'u1', NOW, 'Europe/Kyiv')).resolves.toEqual(
      expect.objectContaining({ userId: 'u1', week: '2026-12-21', points: 70, streak: 2, today: 3, levels: expect.objectContaining({ streak: 1 }) }),
    );
    expect(rpc).toHaveBeenCalledWith('my_activity', { p_tz: 'Europe/Kyiv' });
  });

  it('gives null when any part can’t be read', async () => {
    for (const broken of ['my_league', 'my_activity', 'my_achievements']) {
      await expect(fetchRoundProgress(progressClient({ points: 0, days: [], broken }).client, 'u1', NOW)).resolves.toBeNull();
    }
  });
});
