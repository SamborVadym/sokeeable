import verbs from '../../../../src/games/irregular-verbs/data/verbs.json';
import type { BankVerb } from '../../../../src/games/irregular-verbs/types/verbs';
import { localNext, localReply, localRound, localStart } from '../../../../src/games/irregular-verbs/utils/local';

const bank = verbs as BankVerb[];

describe('a round in the browser', () => {
  it('deals ten verbs of the tier and below, the tab’s recent ones last', () => {
    const round = localRound(bank, 1, 'es', ['be', 'have'], () => 0);
    expect(round.verbs).toHaveLength(10);
    expect(round.verbs.every((verb) => verb.tier === 1)).toBe(true);
    expect(round.verbs.map(({ base }) => base)).not.toContain('be');
    expect(localRound(bank, 3, 'uk', [], () => 0.5).verbs.some((verb) => verb.tier < 3)).toBe(true);
  });

  it('starts, checks each verb like the server (never counting), and gives the next one', () => {
    const round = localRound(bank, 1, 'es', [], () => 0);
    const first = round.verbs[0] as BankVerb;
    expect(localStart(round)).toEqual({ run: 'local', total: 10, item: { pos: 1, base: first.base, meaning: first.meaning, translation: first.es } });
    expect(localReply(round, first.past.join(', '), first.participle[0] ?? '', false)).toMatchObject({ mark: 'r', right: 1, over: false, counted: false, points: 0 });
    const second = round.verbs[1] as BankVerb;
    expect(localNext(round)).toEqual({ pos: 2, base: second.base, meaning: second.meaning, translation: second.es });
    expect(localReply(round, second.past[0] ?? '', second.participle[0] ?? '', true)).toMatchObject({ mark: 't', pastRight: false, right: 1 });
    for (let i = 2; i < 10; i += 1) localReply(round, 'x', 'y', false);
    expect(round.marks.at(-1)).toBe('w');
    expect(localNext(round)).toBeNull();
  });
});
