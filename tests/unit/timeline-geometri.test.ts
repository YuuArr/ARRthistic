import { describe, expect, it } from 'vitest';
import { frameDariX, jepitZoom, langkahPenggaris, tempelkan, xDariFrame } from '../../src/ui/timeline-geometri';

describe('geometri timeline', () => {
  it('geometri_bolak_balik', () => {
    for (const [f, zoom, gulir] of [[0, 60, 0], [45, 60, 0], [123, 37, 250], [9000, 10, 400]]) {
      expect(frameDariX(xDariFrame(f, zoom, 30, gulir), zoom, 30, gulir)).toBe(f);
    }
    expect(xDariFrame(30, 100, 30)).toBe(100);
    expect(frameDariX(-50, 100, 30)).toBe(0);
  });

  it('tempel_ke_tepi dalam ambang 8 px saja', () => {
    // zoom 60 px/dtk, 30 fps → 1 frame = 2 px.
    expect(tempelkan(100, [103, 200], 8, 60, 30)).toBe(103);
    expect(tempelkan(100, [105, 200], 8, 60, 30)).toBe(100);
    expect(tempelkan(100, [97, 102], 8, 60, 30)).toBe(102);
  });

  it('zoom dijepit dan penggaris tidak berdempetan', () => {
    expect(jepitZoom(5)).toBe(10);
    expect(jepitZoom(1000)).toBe(400);
    expect(langkahPenggaris(400) * 400).toBeGreaterThanOrEqual(70);
    expect(langkahPenggaris(10)).toBe(10);
  });
});
