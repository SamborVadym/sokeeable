import { Mascot } from '../components/Mascot';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { ButtonLink } from '../components/Button';
import { NARROW_PAGE } from '../utils/pageWidth';

export const NotFoundPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('notFound.title'));
  return (
    <div className={`${NARROW_PAGE} flex flex-col items-start gap-4 py-10`}>
      <Mascot mood="thinking" size={96} />
      <h1 className="text-3xl font-extrabold text-slate-100">{t('notFound.title')}</h1>
      <p className="text-slate-300">{t('notFound.text')}</p>
      <ButtonLink to="/">
        {t('notFound.home')}
      </ButtonLink>
    </div>
  );
};
