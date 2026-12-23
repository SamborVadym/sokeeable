import { readPushConfig } from '../../src/utils/pushConfig';

const KEY = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';

describe('readPushConfig', () => {
  it('offers push in a production build with a VAPID key, the worker at the site’s base', () => {
    expect(readPushConfig({ PROD: true, BASE_URL: '/sokeeable/', VITE_VAPID_PUBLIC_KEY: ` ${KEY} ` })).toEqual({ publicKey: KEY, workerUrl: '/sokeeable/sw.js' });
    expect(readPushConfig({ PROD: true, BASE_URL: '/app', VITE_VAPID_PUBLIC_KEY: KEY })?.workerUrl).toBe('/app/sw.js');
  });

  it('is null on the dev server, without a key, with a broken key or without a base', () => {
    expect(readPushConfig({ PROD: false, BASE_URL: '/', VITE_VAPID_PUBLIC_KEY: KEY })).toBeNull();
    expect(readPushConfig({ PROD: true, BASE_URL: '/' })).toBeNull();
    expect(readPushConfig({ PROD: true, BASE_URL: '/', VITE_VAPID_PUBLIC_KEY: 'not a key' })).toBeNull();
    expect(readPushConfig({ PROD: true, VITE_VAPID_PUBLIC_KEY: KEY })).toBeNull();
  });
});
