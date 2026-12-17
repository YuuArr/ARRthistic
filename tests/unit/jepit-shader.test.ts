import { describe, expect, it } from 'vitest';
import { denganJepit } from '../../src/render/gl';

describe('denganJepit', () => {
  it('main_dibungkus_dan_keluaran_dijepit', () => {
    const asli = '#version 300 es\nprecision highp float;\nout vec4 warna;\nvoid main() { warna = vec4(2.0); }';
    const hasil = denganJepit(asli);
    expect(hasil).toContain('void arrt_utama() { warna = vec4(2.0); }');
    expect(hasil).toContain('void main() { arrt_utama(); warna = clamp(warna, 0.0, 1.0); }');
  });

  it('nama_keluaran_lain_dan_main_void', () => {
    const hasil = denganJepit('out highp vec4 hasil;\nvoid main(void){ hasil = vec4(1.0); return; }');
    expect(hasil).toContain('void arrt_utama(){');
    expect(hasil).toContain('hasil = clamp(hasil, 0.0, 1.0);');
  });

  it('tanpa_keluaran_vec4_dibiarkan', () => {
    const s = 'void main() { gl_FragColor = vec4(1.0); }';
    expect(denganJepit(s)).toBe(s);
  });
});
