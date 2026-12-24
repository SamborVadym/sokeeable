import { Alert } from '../components/Alert';
import { BackButton } from '../components/BackButton';
import { Chip } from '../components/Chip';
import { MascotLoading } from '../components/MascotLoading';
import { VisitBars } from '../components/visits/VisitBars';
import { VisitDays } from '../components/visits/VisitDays';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { useVisitsPage } from '../hooks/useVisitsPage';
import type { MessageKey } from '../types/i18n';
import type { VisitCount, VisitReport } from '../types/visits';
import { cardClass } from '../utils/cardClass';
import { allHours, deviceLabelKey, pageLabelKey, VISIT_PERIODS, visitTotals } from '../utils/visits';
import { NotFoundPage } from './NotFoundPage';

const Report = ({ report }: { report: VisitReport }) => {
  const { t, language } = useI18n();
  const totals = visitTotals(report.days);
  const tiles: ReadonlyArray<{ label: MessageKey; value: number }> = [
    { label: 'visits.total.people', value: totals.people },
    { label: 'visits.total.visits', value: totals.visits },
    { label: 'visits.total.pages', value: totals.pages },
    { label: 'visits.total.rounds', value: totals.rounds },
    { label: 'visits.total.shared', value: report.shared },
  ];
  const rows = (counts: readonly VisitCount[], label: (key: string) => MessageKey) =>
    counts.map((item) => ({ key: item.key, label: t(label(item.key)), count: item.count }));
  const hours = allHours(report.hours).map((item) => ({ key: String(item.hour), label: t('visits.hour', { hour: item.hour }), count: item.count }));
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(({ label, value }) => (
          <div key={label} className={`${cardClass('soft')} flex flex-col-reverse justify-end gap-1`}>
            <dt className="text-sm leading-snug text-slate-400">{t(label)}</dt>
            <dd className="text-2xl font-extrabold tabular-nums text-slate-100">{value.toLocaleString(language)}</dd>
          </div>
        ))}
      </dl>
      <VisitDays days={report.days} />
      <div className="grid gap-4 sm:grid-cols-2">
        <VisitBars title="visits.pages.title" rows={rows(report.pages, pageLabelKey)} />
        <VisitBars title="visits.rounds.title" rows={rows(report.rounds, pageLabelKey)} />
        <VisitBars title="visits.entries.title" rows={rows(report.entries, pageLabelKey)} />
        <VisitBars title="visits.devices.title" rows={rows(report.devices, deviceLabelKey)} />
      </div>
      <VisitBars title="visits.hours.title" note="visits.hours.note" rows={hours} />
    </>
  );
};

/** The owner's private Visits page; anyone else gets "not found" (the database refuses them anyway). */
export const VisitsPage = () => {
  const { t } = useI18n();
  const { period, setPeriod, state } = useVisitsPage();
  // Not found for anyone else: the not-found page's own title, not this one's.
  useDocumentTitle(t(state.status === 'denied' ? 'notFound.title' : 'visits.title'));
  if (state.status === 'denied') return <NotFoundPage />;
  return (
    <article className="flex flex-col gap-6 py-8">
      <div className="self-start">
        <BackButton />
      </div>
      <h1 className="text-3xl font-extrabold text-slate-100">{t('visits.title')}</h1>
      <p className="max-w-2xl text-slate-300">{t('visits.intro')}</p>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t('visits.period')}</legend>
        {VISIT_PERIODS.map((days) => (
          <Chip key={days} active={period === days} onClick={() => setPeriod(days)}>
            {t(`visits.period.${days}`)}
          </Chip>
        ))}
      </fieldset>
      {state.status === 'loading' && <MascotLoading text={t('visits.loading')} />}
      {state.status === 'error' && <Alert>{t('visits.error')}</Alert>}
      {state.status === 'ready' && <Report report={state.report} />}
    </article>
  );
};
