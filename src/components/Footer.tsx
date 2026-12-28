import { Link } from 'react-router';
import { useI18n } from '../hooks/useI18n';
import { useReportLink } from '../hooks/useReportLink';
import { useSupabase } from '../hooks/useSupabase';

const LINK = 'underline-offset-4 hover:text-slate-200 hover:underline';

export const Footer = () => {
  const { t } = useI18n();
  const report = useReportLink();
  // Reports go to the database, so the link is there only where Supabase is.
  const canReport = useSupabase() !== null;
  return (
    <footer className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-400">
      <span>{t('footer.text')}</span>
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        <Link to="/privacy" className={LINK}>
          {t('privacy.link')}
        </Link>
        {canReport && (
          <Link to={report.to} state={report.state} className={LINK}>
            {t('bugReport.link')}
          </Link>
        )}
      </div>
      <small className="text-xs">{t('footer.copyright')}</small>
    </footer>
  );
};
