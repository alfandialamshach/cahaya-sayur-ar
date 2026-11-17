import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useIdleLogout } from './useIdleLogout';

describe('useIdleLogout', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('memanggil onIdle setelah tidak ada aktivitas selama batas waktu', () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(true, 1000, onIdle));
    vi.advanceTimersByTime(999);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('aktivitas pengguna mengulang hitungan', () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(true, 1000, onIdle));
    vi.advanceTimersByTime(800);
    window.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(800);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('tidak aktif (belum login): tidak pernah memanggil onIdle', () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleLogout(false, 1000, onIdle));
    vi.advanceTimersByTime(10_000);
    expect(onIdle).not.toHaveBeenCalled();
  });

  it('berhenti memantau setelah dilepas', () => {
    const onIdle = vi.fn();
    const { unmount } = renderHook(() => useIdleLogout(true, 1000, onIdle));
    unmount();
    vi.advanceTimersByTime(5000);
    expect(onIdle).not.toHaveBeenCalled();
  });
});
