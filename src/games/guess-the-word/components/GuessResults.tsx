import { MascotCheer } from '../../../components/MascotCheer';
import { cheerMood } from '../../../utils/mascot';
import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import type { GuessFinish, GuessStats } from '../types/guess';
import { headingKey, resultNoteKey } from '../utils/format';
import { GuessStatsCard } from './GuessStatsCard';
import { LetterTile } from './LetterTile';
import { ResultShare } from '../../../components/ResultShare';
import { shareSquares, shareUrl } from '../utils/share';
import { NextWord } from './NextWord';

type Save = { can: boolean; state: 'idle' | 'busy' | 'done' | 'failed'; onSave: () => void };

type Props = {
  finish: GuessFinish;
  /** The word of the day was played before, so this is its result again, not a new round. */
  kept: boolean;
  online: boolean;
  signedIn: boolean;
  /** At pre-intermediate and below the Ukrainian translation comes first, else the English meaning. */
  translationFirst: boolean;
  stats: GuessStats | null;
  save: Save;
  onAgain: () => void;
};

/** The end of a round: the word with its meaning or translation, the tries, points, sharing, the player's numbers, and what's next. */
export const GuessResults = ({ finish, kept, online, signedIn, translationFirst, stats, save, onAgain }: Props) => {
  const { t } = useI18n();
  const tries = finish.guesses.length;
  const note = resultNoteKey({ finish, online, signedIn });
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-cyan-300">{finish.number === null ? t('board.practice') : t('board.daily', { number: finish.number })}</p>
        {kept && (
          <p data-testid="guess-kept" className="text-sm text-slate-300">
            {t('results.kept')}
          </p>
        )}
        {finish.daily !== null && <NextWord />}
        <h2 data-testid="guess-heading" className={`dice-pop text-2xl font-black sm:text-3xl ${finish.solved ? 'text-emerald-400' : 'text-slate-100'}`}>
          {t(headingKey(finish), { count: tries })}
        </h2>
      </div>
      <MascotCheer mood={cheerMood(finish.solved)} seed={tries} />
      <div className={`${cardClass('note')} flex flex-col gap-2`}>
        <p className="text-xs text-slate-400">{t('results.word')}</p>
        <p data-testid="guess-word" lang="en" className="text-4xl font-black tracking-[0.2em] text-slate-100 uppercase">
          {finish.word}
        </p>
        <p data-testid="guess-help" lang={translationFirst ? 'uk' : 'en'} className="text-lg text-amber-300">
          {translationFirst ? finish.uk : finish.meaning}
        </p>
        {save.can ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" size="sm" variant="secondary" disabled={save.state === 'busy' || save.state === 'done'} onClick={save.onSave}>
              {save.state === 'done' ? t('results.saved') : t('results.save')}
            </Button>
            {save.state === 'failed' && <span className="text-sm text-rose-400">{t('results.saveFailed')}</span>}
          </div>
        ) : (
          <p className="text-sm text-slate-400">{t('results.saveSignIn')}</p>
        )}
      </div>
      <div className="flex flex-col gap-1" data-testid="guess-tries">
        {finish.guesses.map((guess) => (
          <div key={guess.word} className="flex gap-1">
            {[...guess.word].map((letter, i) => (
              // A word can have the same letter twice; its place is what tells the tiles apart.
              // oxlint-disable-next-line react/no-array-index-key
              <LetterTile key={i} letter={letter} mark={guess.marks[i] ?? null} small />
            ))}
          </div>
        ))}
      </div>
      {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
      {note !== 'results.points' && (
        <p data-testid="guess-note" className="text-sm text-slate-400">
          {t(note, { count: finish.points })}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onAgain}>
          {t('results.again')}
        </Button>
        <HomeButton />
      </div>
      {/* Only a practice word is shared (Vadym): the word of the day is the same for everyone, so its link would mean nothing. */}
      {!finish.ended && finish.daily === null && (
        <ResultShare
          title={t('share.title')}
          result={finish.solved ? t('share.result', { count: tries }) : null}
          about={t('share.about')}
          extra={shareSquares(finish)}
          challenge={t('share.challenge')}
          invite={t('share.challengeMissed')}
          url={shareUrl(finish.word)}
        />
      )}
      {stats && <GuessStatsCard stats={stats} tries={finish.solved ? tries : null} />}
    </section>
  );
};
