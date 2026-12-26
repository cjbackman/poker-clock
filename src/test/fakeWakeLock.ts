import { vi } from 'vitest';

/**
 * Install a stand-in for the browser's Screen Wake Lock API, which jsdom lacks.
 * Like the browser, it drops every lock when the page is hidden and refuses
 * requests while hidden. Call uninstall() after the test.
 */
export const installFakeWakeLock = () => {
  const held = new Set<object>();
  let requests = 0;
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');

  const request = async () => {
    requests += 1;
    if (document.visibilityState !== 'visible') {
      throw new DOMException('The page is not visible', 'NotAllowedError');
    }
    const sentinel = {
      release: async () => {
        held.delete(sentinel);
      },
    };
    held.add(sentinel);
    return sentinel;
  };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });

  const setVisibility = (state: DocumentVisibilityState) => {
    visibility.mockReturnValue(state);
    if (state === 'hidden') held.clear();
    document.dispatchEvent(new Event('visibilitychange'));
  };

  return {
    heldLocks: () => held.size,
    requestCount: () => requests,
    hidePage: () => setVisibility('hidden'),
    showPage: () => setVisibility('visible'),
    uninstall: () => {
      visibility.mockRestore();
      Reflect.deleteProperty(navigator, 'wakeLock');
    },
  };
};
