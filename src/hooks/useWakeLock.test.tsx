import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { installFakeWakeLock } from '@/test/fakeWakeLock';
import { useWakeLock } from './useWakeLock';

describe('useWakeLock', () => {
  let screen: ReturnType<typeof installFakeWakeLock>;

  beforeEach(() => {
    screen = installFakeWakeLock();
  });

  afterEach(() => {
    screen.uninstall();
  });

  const renderWakeLock = async (active: boolean) => {
    const view = renderHook((props) => useWakeLock(props.active), { initialProps: { active } });
    await act(async () => {});
    return view;
  };

  it('keeps the screen on only while active', async () => {
    const { rerender } = await renderWakeLock(false);
    expect(screen.heldLocks()).toBe(0);

    await act(async () => rerender({ active: true }));
    expect(screen.heldLocks()).toBe(1);

    await act(async () => rerender({ active: false }));
    expect(screen.heldLocks()).toBe(0);
  });

  it('lets the screen sleep after unmount', async () => {
    const { unmount } = await renderWakeLock(true);
    expect(screen.heldLocks()).toBe(1);

    await act(async () => unmount());
    expect(screen.heldLocks()).toBe(0);
  });

  it('takes the lock again when the page becomes visible', async () => {
    await renderWakeLock(true);
    await act(async () => screen.hidePage());
    expect(screen.heldLocks()).toBe(0);

    await act(async () => screen.showPage());
    expect(screen.heldLocks()).toBe(1);
  });

  it('does not take the lock on return if it became inactive while hidden', async () => {
    const { rerender } = await renderWakeLock(true);
    expect(screen.heldLocks()).toBe(1);
    await act(async () => screen.hidePage());
    await act(async () => rerender({ active: false }));

    await act(async () => screen.showPage());
    expect(screen.heldLocks()).toBe(0);
  });

  it('releases a lock that is granted after it became inactive', async () => {
    const view = renderHook((props) => useWakeLock(props.active), {
      initialProps: { active: true },
    });
    view.rerender({ active: false }); // before the request resolves
    await act(async () => {});

    expect(screen.requestCount()).toBe(1);
    expect(screen.heldLocks()).toBe(0);
  });

  // An unhandled rejection fails the Vitest run, so these need no more than a render.
  it('ignores a refused request', async () => {
    const request = vi
      .spyOn(navigator.wakeLock, 'request')
      .mockRejectedValue(new DOMException('Low battery', 'NotAllowedError'));

    await renderWakeLock(true);
    expect(request).toHaveBeenCalled();
  });

  it('does nothing in a browser without the API', async () => {
    screen.uninstall();
    await expect(renderWakeLock(true)).resolves.toBeDefined();
  });
});
