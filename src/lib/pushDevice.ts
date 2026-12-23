import type { PushDevice } from '../types/push';

/** This browser, as push sees it. */
export const realDevice = (): PushDevice => {
  const serviceWorker = 'serviceWorker' in navigator;
  const notification = typeof Notification !== 'undefined';
  return {
    environment: {
      serviceWorker,
      pushManager: 'PushManager' in window,
      notification,
      userAgent: navigator.userAgent,
      maxTouchPoints: navigator.maxTouchPoints,
      standalone: (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true,
    },
    browser:
      serviceWorker && notification
        ? { serviceWorker: navigator.serviceWorker, requestPermission: () => Notification.requestPermission(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }
        : null,
    permission: () => (notification ? Notification.permission : 'default'),
  };
};
