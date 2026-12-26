import { Button } from '../../../components/Button';
import { useI18n } from '../hooks/useI18n';
import type { BoardLevel } from '../types/memory';
import { ChallengeButton, type Challenge } from './ChallengeButton';
import type { SecondLanguageApi } from '../hooks/useSecondLanguage';
import { LanguagePicker } from './LanguagePicker';
import { PlayWithClassButton } from '../../../components/class/PlayWithClassButton';

type Props = { level: BoardLevel; signedIn: boolean; language: SecondLanguageApi; challenge: Challenge; onStart: () => void };

export const MemoryIntro = ({ level, signedIn, language, challenge, onStart }: Props) => {
  const { t } = useI18n();
  return (
    <section className="flex flex-col items-start gap-4">
      <p className="text-sm font-semibold uppercase tracking-wide text-fuchsia-300">{t(`intro.level.${level}`)}</p>
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <p className="max-w-xl text-sm text-slate-400">{signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <LanguagePicker language={language} />
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onStart}>
          {t('intro.start')}
        </Button>
        <ChallengeButton challenge={challenge} />
        {/* The class plays the teacher's board size and language: the language is picked first, as for a duel. */}
        <PlayWithClassButton game="memory-match" settings={language.lang ? { level, lang: language.lang } : undefined} ask={language.lang ? undefined : language.ask} />
      </div>
    </section>
  );
};
