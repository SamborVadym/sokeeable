import type { SupabaseClient } from '@supabase/supabase-js';
import { Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { AccountButton } from './components/AccountButton';
import { Layout } from './components/Layout';
import { PageErrorBoundary } from './components/PageErrorBoundary';
import { GAMES } from './data/games';
import {
  AuthLandingDialog,
  BugReportPage,
  DuelsPage,
  NicknameQuestion,
  NotFoundPage,
  PrivacyPage,
  ProfilePage,
  RoleQuestion,
  SignInDialog,
  StatsPage,
  VisitsPage,
} from './components/lazy';
import { useApp } from './hooks/useApp';
import { REPORT_PATH } from './utils/siteMenu';
import { VISITS_PATH } from './utils/visits';
import { LanguageContext } from './hooks/useI18n';
import { SupabaseContext } from './hooks/useSupabase';
import { GamePage } from './pages/GamePage';
import { GamesPage } from './pages/GamesPage';
import { HomePage } from './pages/HomePage';
import type { AuthLanding } from './types/auth';
import type { PushConfig } from './types/push';
import { PushContext } from './hooks/usePushConfig';

/** `client` is null where Supabase isn't configured: the site then works as before, without sign-in. */
type Props = { client?: SupabaseClient | null; google?: boolean; landing?: AuthLanding | null; push?: PushConfig | null };

/** Needs a router around it (a data router from `createBrowserRouter` in `main.tsx`, `MemoryRouter` in tests). */
export const App = ({ client = null, google = false, landing = null, push = null }: Props) => {
  const app = useApp(client, landing);
  return (
    <SupabaseContext.Provider value={client}>
      <PushContext.Provider value={push}>
      <LanguageContext.Provider value={app.settings.language}>
        <Routes>
          <Route
            element={
              <Layout
                theme={app.settings.theme}
                onToggleTheme={app.toggleTheme}
                onLanguageChange={app.setLanguage}
                account={client && <AccountButton />}
              />
            }
          >
            <Route index element={<HomePage />} />
            {GAMES.map((game) => (
              <Route key={game.id} path={`${game.path}/*`} element={<GamePage game={game} />} />
            ))}
            <Route path="games" element={<GamesPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="privacy" element={<PrivacyPage />} />
            <Route path="stats" element={<StatsPage />} />
            <Route path="duels" element={<DuelsPage />} />
            <Route path={REPORT_PATH.slice(1)} element={<BugReportPage />} />
            <Route path={VISITS_PATH.slice(1)} element={<VisitsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        {/* A dialog whose code can't be downloaded shows the message instead of taking the whole page down. */}
        <PageErrorBoundary>
        <Suspense fallback={null}>
          {client && app.dialog === 'signIn' && <SignInDialog client={client} google={google} onClose={app.closeDialog} />}
          {client && app.askRole && <RoleQuestion />}
          {client && app.askNickname && <NicknameQuestion />}
          {app.dialog === 'landing' && app.landing && (
            <AuthLandingDialog landing={app.landing} onSignIn={app.openSignIn} onClose={app.closeDialog} />
          )}
        </Suspense>
        </PageErrorBoundary>
      </LanguageContext.Provider>
      </PushContext.Provider>
    </SupabaseContext.Provider>
  );
};
