import { BackButton } from '../components/BackButton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import type { MessageKey } from '../types/i18n';
import { NARROW_PAGE } from '../utils/pageWidth';

const SECTIONS: ReadonlyArray<{ title: MessageKey; text: MessageKey }> = [
  { title: 'privacy.saved.title', text: 'privacy.saved.text' },
  { title: 'privacy.public.title', text: 'privacy.public.text' },
  { title: 'privacy.never.title', text: 'privacy.never.text' },
  { title: 'privacy.control.title', text: 'privacy.control.text' },
  { title: 'privacy.guest.title', text: 'privacy.guest.text' },
  { title: 'privacy.reports.title', text: 'privacy.reports.text' },
  { title: 'privacy.push.title', text: 'privacy.push.text' },
  { title: 'privacy.visits.title', text: 'privacy.visits.text' },
];

/** What Sokeeable keeps about players, in plain words. */
export const PrivacyPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('privacy.title'), t('seo.privacy.description'));
  return (
    <article className={`${NARROW_PAGE} flex flex-col gap-6 py-8 *:max-w-2xl`}>
      <BackButton />
      <h1 className="text-3xl font-extrabold text-slate-100">{t('privacy.title')}</h1>
      <p className="text-slate-300">{t('privacy.intro')}</p>
      {SECTIONS.map(({ title, text }) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="text-lg font-extrabold text-slate-100">{t(title)}</h2>
          <p className="text-slate-300">{t(text)}</p>
        </section>
      ))}
    </article>
  );
};
