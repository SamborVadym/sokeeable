import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { App } from './App';
import './index.css';
import { authLanding, googleEnabled, pushConfig, supabase } from './lib/supabase';
import { routerBasename } from './utils/router';
import { applySettings, loadSettings } from './utils/settings';

// Before the first render, so a light-theme visitor never sees a dark flash.
applySettings(loadSettings());

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found');
}

// A data router (one route; `App` keeps its own `<Routes>`), so a game page can hold back leaving a round (`useBlocker`).
const router = createBrowserRouter([{ path: '*', element: <App client={supabase} google={googleEnabled} landing={authLanding} push={pushConfig} /> }], {
  basename: routerBasename(import.meta.env.BASE_URL),
});

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
