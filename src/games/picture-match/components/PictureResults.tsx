import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import type { NamedPicture } from '../types/picture';
import { praiseKey } from '../utils/results';

type Props = {
  named: readonly NamedPicture[];
  stars: number;
  /** Signed in with the server: the round counts. Signed out with the server: say what signing in adds. */
  account: 'counts' | 'signIn' | null;
  /** Stopped with End game: the pictures named so far, no praise or sharing, and it doesn't count. */
  ended: boolean;
  onPlayAgain: () => void;
};

export const PictureResults = ({ named, stars, account, ended, onPlayAgain }: Props) => {
  const { t } = useI18n();
  const total = named.length;
  return (
    <section aria-labelledby="picture-results" className="mx-auto flex w-full max-w-md flex-col gap-5">
      <h2 id="picture-results" className="text-2xl font-bold text-slate-100">
        {t('results.title')}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(stars, total))} seed={stars} />
      <div className={`${cardClass('panel')} flex flex-col items-center gap-2 text-center`}>
        <p aria-hidden="true" className="text-2xl sm:text-3xl">
          {'⭐'.repeat(stars)}
          <span className="opacity-30">{'⭐'.repeat(total - stars)}</span>
        </p>
        <p data-testid="picture-score" className="text-xl font-bold text-amber-300">
          {t('results.stars', { stars, total })}
        </p>
        {ended ? (
          <p data-testid="picture-ended" className="text-slate-300">
            {t('results.ended')}
          </p>
        ) : (
          <p className="text-slate-300">{t(praiseKey(stars, total))}</p>
        )}
      </div>
      {total > 0 && (
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold text-slate-100">{t('results.words')}</h3>
        <ul className="grid grid-cols-2 gap-2">
          {named.map((picture) => (
            <li key={picture.word} className={`${cardClass('stat')} flex items-center gap-2 px-3`}>
              <span aria-hidden="true" className="text-3xl">
                {picture.emoji}
              </span>
              <span className="flex min-w-0 flex-col">
                <span lang="en" className="font-semibold text-slate-100">
                  {picture.word}
                </span>
                <UkrainianHelp>
                  <span lang="uk" className="truncate text-sm text-slate-400">
                    {picture.uk}
                  </span>
                </UkrainianHelp>
              </span>
              <span className="ml-auto" title={picture.firstTry ? t('results.firstTry') : t('results.retried')}>
                <span aria-hidden="true">{picture.firstTry ? '⭐' : '🔁'}</span>
                <span className="sr-only">{picture.firstTry ? t('results.firstTry') : t('results.retried')}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      )}
      {!ended && account === 'counts' && <p className="text-sm text-slate-400">{t('results.counts')}</p>}
      {!ended && account === 'signIn' && <p className="text-sm text-slate-400">{t('results.signIn')}</p>}
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={onPlayAgain}>
          {t('results.playAgain')}
        </Button>
        <HomeButton size="lg" />
      </div>
      {!ended && <ResultShare title={t('share.title')} result={stars > 0 ? t('share.result', { stars, total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/picture-match')} />}
    </section>
  );
};
