import { Button } from '../../../components/Button';
import { LanguagePicker } from '../../../components/LanguagePicker';
import type { VerbsGame } from '../hooks/useIrregularVerbs';
import { useI18n } from '../hooks/useI18n';

type Props = { game: VerbsGame };

/** The start screen: how it works, the language of the translation (none picked at first), and Start. */
export const VerbsIntro = ({ game }: Props) => {
  const { t } = useI18n();
  const loading = game.state.phase === 'loading';
  return (
    <section className="flex flex-col items-start gap-5">
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <p className="max-w-xl text-sm text-slate-400">{t('intro.forms')}</p>
      <LanguagePicker
        language={game.language}
        id="verbs-language-missing"
        label={t('language.label')}
        missingText={t('language.missing')}
        name={(lang) => t(`language.${lang}`)}
      />
      <p className="max-w-xl text-sm text-slate-400">{game.signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <Button size="lg" disabled={loading} onClick={game.start}>
        {loading ? t('intro.loading') : t('intro.start')}
      </Button>
    </section>
  );
};
