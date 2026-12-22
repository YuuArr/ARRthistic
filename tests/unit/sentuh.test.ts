import { afterEach, describe, expect, test, vi } from 'vitest';
import { pakaiTataSentuh, TekanLama, zoomCubit } from '../../src/ui/sentuh';
import { ZOOM_MAKS, ZOOM_MIN } from '../../src/ui/timeline-geometri';

describe('sentuh', () => {
  afterEach(() => vi.useRealTimers());
  test('tata sentuh di HP atau layar sempit', () => {
    expect(pakaiTataSentuh(1366, false)).toBe(false);
    expect(pakaiTataSentuh(412, false)).toBe(true);
    expect(pakaiTataSentuh(1366, true)).toBe(true);
  });
  test('zoomCubit sebanding jarak jari dan dijepit', () => {
    expect(zoomCubit(60, 100, 200)).toBe(120);
    expect(zoomCubit(60, 100, 50)).toBe(30);
    expect(zoomCubit(60, 100, 1e6)).toBe(ZOOM_MAKS);
    expect(zoomCubit(60, 100, 0.001)).toBe(ZOOM_MIN);
    expect(zoomCubit(60, 0, 50)).toBe(60);
  });
  test('tekan lama 500 ms, batal bila jari bergeser', () => {
    vi.useFakeTimers();
    const kena = vi.fn();
    const t = new TekanLama(kena);
    t.mulai(10, 10);
    vi.advanceTimersByTime(499);
    expect(kena).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(kena).toHaveBeenCalledWith(10, 10);
    t.mulai(10, 10);
    t.gerak(30, 10);
    vi.advanceTimersByTime(600);
    expect(kena).toHaveBeenCalledTimes(1);
  });
});
