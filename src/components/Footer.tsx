import { Link } from 'react-router';
import { useI18n } from '../hooks/useI18n';

export const Footer = () => {
  const { t } = useI18n();
  return (
    <footer className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-400">
      <span>{t('footer.text')}</span>
      <Link to="/privacy" className="underline-offset-4 hover:text-slate-200 hover:underline">
        {t('privacy.link')}
      </Link>
    </footer>
  );
};
