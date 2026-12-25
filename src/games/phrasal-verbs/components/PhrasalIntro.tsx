import { Button } from '../../../components/Button';
import { cardClass } from '../../../utils/cardClass';
import type { PhrasalGame } from '../hooks/usePhrasalVerbs';
import { useI18n } from '../hooks/useI18n';
import { GapSentence } from './GapSentence';

type Props = { game: PhrasalGame };

/** The start screen: how it works, an example, whether it counts, and Start. */
export const PhrasalIntro = ({ game }: Props) => {
  const { t } = useI18n();
  const loading = game.state.phase === 'loading';
  return (
    <section className="flex flex-col items-start gap-5">
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <p className={`${cardClass('note')} max-w-xl text-slate-300`}>
        <span className="font-semibold text-pink-300">{t('intro.example')}</span>{' '}
        <GapSentence sentence={t('intro.exampleSentence')} filled={t('intro.exampleAnswer')} />
      </p>
      <p className="max-w-xl text-sm text-slate-400">{game.signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <Button size="lg" disabled={loading} onClick={game.start}>
        {loading ? t('intro.loading') : t('intro.start')}
      </Button>
    </section>
  );
};
