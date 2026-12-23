import { lazy } from 'react';

/**
 * Parts of the shell that most visits never open (the pages other than home, the dialogs). They load on first use,
 * so the first visit downloads only the home page. Each is a named export, hence the `default` step.
 */
export const ProfilePage = lazy(() => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
export const PrivacyPage = lazy(() => import('../pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
export const StatsPage = lazy(() => import('../pages/StatsPage').then((m) => ({ default: m.StatsPage })));
export const DuelsPage = lazy(() => import('../pages/DuelsPage').then((m) => ({ default: m.DuelsPage })));
export const BugReportPage = lazy(() => import('../pages/BugReportPage').then((m) => ({ default: m.BugReportPage })));
export const VisitsPage = lazy(() => import('../pages/VisitsPage').then((m) => ({ default: m.VisitsPage })));
export const NotFoundPage = lazy(() => import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
export const SignInDialog = lazy(() => import('./SignInDialog').then((m) => ({ default: m.SignInDialog })));
export const AuthLandingDialog = lazy(() =>
  import('./AuthLandingDialog').then((m) => ({ default: m.AuthLandingDialog })),
);
export const NicknameQuestion = lazy(() => import('./NicknameQuestion').then((m) => ({ default: m.NicknameQuestion })));
export const RoleQuestion = lazy(() => import('./role/RoleQuestion').then((m) => ({ default: m.RoleQuestion })));
