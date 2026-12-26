import { Button } from '../../../components/Button';
import { useI18n } from '../hooks/useI18n';
import { PlayWithClassButton } from '../../../components/class/PlayWithClassButton';
import { ChallengeButton, type Challenge } from './ChallengeButton';
import { WordCard } from './WordCard';

type Props = { signedIn: boolean; challenge: Challenge; onStart: () => void };

/** A sample card on the start screen; it is English like every card. */
const SAMPLE = { word: 'honey', definition: 'A sweet, sticky golden food made by bees.' };

/** The start screen: a sample card, the rules, and the buttons. */
export const SwipeIntro = ({ signedIn, challenge, onStart }: Props) => {
  const { t } = useI18n();
  return (
    <section className="flex flex-col items-start gap-5">
      <WordCard card={SAMPLE} className="swipe-pop w-full max-w-sm -rotate-2" hidden />
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <ul className="flex max-w-xl list-disc flex-col gap-1 pl-5 text-sm text-slate-400">
        <li>{t('intro.swipe')}</li>
        <li>{t('intro.keys')}</li>
        <li>{t('intro.penalty')}</li>
      </ul>
      <p className="max-w-xl text-sm text-slate-400">{signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onStart}>
          {t('intro.start')}
        </Button>
        <ChallengeButton challenge={challenge} />
        <PlayWithClassButton game="swipe-cards" />
      </div>
    </section>
  );
};
