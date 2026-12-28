import { MascotLoading } from '../../../components/MascotLoading';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import { HomeButton } from '../../../components/HomeButton';
import { MascotCheer } from '../../../components/MascotCheer';
import type { ReviewGrade } from '../../../types/review';
import { cardClass, statLayout } from '../../../utils/cardClass';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { useI18n } from '../hooks/useI18n';
import { useSavedWords } from '../hooks/useSavedWords';
import { useWordReview } from '../hooks/useWordReview';
import { definitionLine } from '../utils/missed';
import { answered, progressOf } from '../utils/review';

const GRADES: readonly ReviewGrade[] = ['again', 'hard', 'good'];

type Props = {
  onBack: () => void;
  onPlayRound: () => void;
  onPlayingChange?: (playing: boolean) => void;
};

type Review = ReturnType<typeof useWordReview>;

/** The card on screen: the word, then its meaning and the three answers once the player asks to see it. */
const ReviewCardView = ({ review }: { review: Review }) => {
  const { t } = useI18n();
  const { session, card, meaning } = review;
  if (!card) return null;
  const { position, total, retry } = progressOf(session);
  // A translation has no part of speech: it is Ukrainian; a definition is English.
  const meaningLang = meaning?.status === 'found' && meaning.entries[0]?.partOfSpeech === '' ? 'uk' : 'en';
  return (
    <>
      <p className="text-sm font-bold text-slate-300">{retry ? t('review.retry') : t('review.progress', { position, total })}</p>
      <div className={`${cardClass('panel')} flex flex-col items-center gap-4 text-center`}>
        <p lang="en" className="text-4xl font-black break-all text-slate-100" data-testid="review-word">
          {card.word}
        </p>
        <output className="min-h-6 text-lg text-slate-200">
          {session.revealed && <span lang={meaningLang}>{definitionLine(meaning, t)}</span>}
        </output>
        {!session.revealed && (
          <>
            <p className="text-slate-300">{t('review.intro')}</p>
            <Button size="md" onClick={review.reveal} data-focus-first>
              {t('review.show')}
            </Button>
          </>
        )}
      </div>
      {session.revealed && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-300">{t('review.gradeHint')}</p>
          <div className="grid grid-cols-3 gap-2">
            {GRADES.map((grade) => (
              <Button key={grade} size="md" variant={grade === 'good' ? 'primary' : 'secondary'} onClick={() => review.grade(grade)}>
                {t(`review.${grade}`)}
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="flex">
        <EndGameButton {...review.end} text={t('review.endText')} />
      </div>
    </>
  );
};

/** After the last card (or End game): Kee, the answers, and the next thing to do. */
const ReviewDone = ({ review, onPlayRound }: { review: Review; onPlayRound: () => void }) => {
  const { t } = useI18n();
  const { tally } = review.session;
  const total = answered(tally);
  return (
    <>
      <MascotCheer mood={cheerMood(goodShare(tally.good + tally.hard, total))} seed={tally.good} />
      <dl className="grid grid-cols-3 gap-2 text-center">
        {(['good', 'hard', 'again'] as const).map((grade) => (
          <div key={grade} className={`${cardClass('stat')} ${statLayout} gap-1 py-3`}>
            <dt className="text-sm text-slate-300">{t(`review.${grade}`)}</dt>
            <dd className="text-2xl font-black text-slate-100" data-testid={`review-${grade}`}>
              {tally[grade]}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-slate-300">{review.left > 0 ? t('review.left', { count: review.left }) : t('review.noneLeft')}</p>
      <div className="flex flex-wrap gap-3">
        {review.left > 0 ? <Button onClick={review.more}>{t('review.more')}</Button> : <Button onClick={onPlayRound}>{t('review.playRound')}</Button>}
        <HomeButton />
      </div>
    </>
  );
};

/** Nothing to review today: no saved words, or every one is waiting for a later day. */
const NothingDue = ({ onBack, onPlayRound }: Omit<Props, 'onPlayingChange'>) => {
  const { t } = useI18n();
  const { words } = useSavedWords();
  return (
    <>
      <p className="text-slate-300">{words.length === 0 ? t('review.noneSaved') : t('review.caughtUp')}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onPlayRound}>{t('review.playRound')}</Button>
        <Button variant="secondary" onClick={onBack}>
          {t('settings.back')}
        </Button>
      </div>
    </>
  );
};

/** The word review of the saved words (signed in: the database keeps when each word comes back). */
export const ReviewScreen = ({ onBack, onPlayRound, onPlayingChange }: Props) => {
  const { t } = useI18n();
  const review = useWordReview(onPlayingChange);
  const { status, session } = review;
  const nothing = status === 'ready' && session.done && session.cards.length === 0;
  return (
    <section className="flex w-full max-w-md flex-col gap-4 text-left">
      <h2 className="text-2xl font-semibold text-slate-100">{session.done && !nothing && status === 'ready' ? t('review.doneTitle') : t('review.title')}</h2>
      {status === 'signedOut' && (
        <>
          <p className="text-slate-300">{t('review.signedOut')}</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={review.signIn}>{t('review.signIn')}</Button>
            <Button variant="secondary" onClick={onBack}>
              {t('settings.back')}
            </Button>
          </div>
        </>
      )}
      {status === 'loading' && <MascotLoading text={t('review.loading')} />}
      {status === 'error' && (
        <>
          <Alert>{t('review.error')}</Alert>
          <div className="flex flex-wrap gap-3">
            <Button onClick={review.more}>{t('review.tryAgain')}</Button>
            <Button variant="secondary" onClick={onBack}>
              {t('settings.back')}
            </Button>
          </div>
        </>
      )}
      {nothing && <NothingDue onBack={onBack} onPlayRound={onPlayRound} />}
      {status === 'ready' && !session.done && <ReviewCardView review={review} />}
      {status === 'ready' && session.done && !nothing && <ReviewDone review={review} onPlayRound={onPlayRound} />}
      {review.saveFailed && <Alert>{t('review.saveFailed')}</Alert>}
    </section>
  );
};
