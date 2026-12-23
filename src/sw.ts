// The service worker's entry, built on its own into dist/sw.js (vite.sw.config.ts). Not covered by tests: the work is
// in src/lib/serviceWorker.ts.
import { startServiceWorker, type WorkerScope } from './lib/serviceWorker';

startServiceWorker(self as unknown as WorkerScope);
