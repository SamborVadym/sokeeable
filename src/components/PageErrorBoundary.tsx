import { Mascot } from './Mascot';
import { MascotLoading } from './MascotLoading';
import { Component, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useI18n } from '../hooks/useI18n';
import type { Translate } from '../types/i18n';
import { pageErrorKind, shouldReload, type PageErrorKind } from '../utils/pageError';
import { Button } from './Button';

type Props = {
  children: ReactNode;
  /** A class component can't use the hook. */
  t: Translate;
  /** Reloads the page (`window.location.reload`; a stand-in in tests). */
  reload: () => void;
  /** The address: a new one clears the error. */
  pathname: string;
};

/** `reloading`: the page is being reloaded to get the new version, so the loader shows, not an error. */
type State = { error: PageErrorKind | null; pathname: string; reloading: boolean };

/** The message shown instead of a blank page. */
const PageError = ({ kind, t, reload }: { kind: PageErrorKind; t: Translate; reload: () => void }) => (
  <section role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
    <Mascot mood="encourage" size={96} />
    <h1 className="text-2xl font-bold text-amber-400">{t(kind === 'load' ? 'pageError.loadTitle' : 'pageError.crashTitle')}</h1>
    <p className="text-slate-300">{t(kind === 'load' ? 'pageError.loadText' : 'pageError.crashText')}</p>
    <Button type="button" onClick={reload}>
      {t('pageError.reload')}
    </Button>
    <Link to="/" className="text-amber-400 underline-offset-4 hover:underline">
      {t('notFound.home')}
    </Link>
  </section>
);

/**
 * Catches a page that fails, so the header stays and a message shows instead of a blank screen. When the page's
 * code couldn't be downloaded (the site was updated while the tab was open), it first reloads once by itself.
 */
class Boundary extends Component<Props, State> {
  override state: State = { error: null, pathname: this.props.pathname, reloading: false };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: pageErrorKind(error) };
  }

  // Not a `key`: remounting would also drop the page that stays on screen while the next one loads.
  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.pathname === state.pathname ? null : { error: null, pathname: props.pathname, reloading: false };
  }

  // React applies this state before the browser paints, so the error message never flashes while the page reloads.
  override componentDidCatch(error: unknown): void {
    if (!shouldReload(pageErrorKind(error))) return;
    this.setState({ reloading: true });
    this.props.reload();
  }

  override render(): ReactNode {
    const { error, reloading } = this.state;
    if (error && reloading) return <MascotLoading text={this.props.t('pageError.updating')} size="page" />;
    return error ? <PageError kind={error} t={this.props.t} reload={this.props.reload} /> : this.props.children;
  }
}

const reloadPage = () => window.location.reload();

/** Starts afresh on every new address, so the header's links and "Back" work after an error. */
export const PageErrorBoundary = ({ children, reload = reloadPage }: { children: ReactNode; reload?: () => void }) => {
  const { t } = useI18n();
  const { pathname } = useLocation();
  return (
    <Boundary pathname={pathname} t={t} reload={reload}>
      {children}
    </Boundary>
  );
};
