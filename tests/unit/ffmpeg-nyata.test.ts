// Menjalankan argumen hasil penyusun dengan ffmpeg/ffprobe sistem, supaya sintaks filter terbukti valid.
// Dilewati bila ffmpeg tidak terpasang. Encoder mpeg4 dipakai karena hardware encoder tidak ada di CI.
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { argsAudio, argsBersih, argsFrameFoto, argsMux, argsNormalisasi, argsProbe, argsProxy } from '../../src/media/ffmpeg-args';
import { bacaProbe } from '../../src/media/probe';
import { buatProyek, URUTAN_BARIS, type Bahan, type Klip } from '../../src/inti/model';

const ada = (() => {
  try {
    execFileSync('ffmpeg', ['-version']);
    return true;
  } catch {
    return false;
  }
})();
const punyaEncoder = (nama: string) => {
  try {
    return execFileSync('ffmpeg', ['-v', 'error', '-encoders']).toString().includes(` ${nama} `);
  } catch {
    return false;
  }
};
const ff = (args: string[]) => execFileSync('ffmpeg', ['-v', 'error', ...args]);
const probe = (path: string) => bacaProbe(execFileSync('ffprobe', argsProbe(path)).toString(), path);

describe.skipIf(!ada)('ffmpeg sungguhan', () => {
  const dir = mkdtempSync(join(tmpdir(), 'uji spasi é '));
  const sumber = join(dir, 'sumber klip.mkv');
  ff(['-y', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=2', '-f', 'lavfi', '-i', 'sine=d=2', '-c:v', 'mpeg4', '-c:a', 'aac', '-shortest', sumber]);

  it('normalisasi, proxy, frame foto dan mux menghasilkan berkas yang terbaca', () => {
    const kerja = join(dir, 'kerja.mp4');
    ff(argsNormalisasi(sumber, kerja, 'mpeg4'));
    expect(probe(kerja).info).toMatchObject({ lebar: 1280, tinggi: 720, adaAudio: true });
    const proxy = join(dir, 'proxy.mp4');
    ff(argsProxy(kerja, proxy, 'mpeg4'));
    expect(probe(proxy).info).toMatchObject({ lebar: 960, tinggi: 540, adaAudio: false });
    const foto = join(dir, 'beku.png');
    ff(argsFrameFoto(kerja, 1, foto));
    expect(probe(foto).jenis).toBe('foto');
    const hasil = join(dir, 'hasil.mp4');
    ff(argsMux(proxy, kerja, hasil));
    expect(probe(hasil).info.adaAudio).toBe(true);
  });

  it.skipIf(!punyaEncoder('libx265') || !punyaEncoder('libx264'))('hdr_dipetakan_ke_sdr_dan_mux_menandai_bt709', () => {
    const hdr = join(dir, 'hdr hp.mp4');
    ff(['-y', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=1',
      '-vf', 'zscale=tin=bt709:min=bt709:pin=bt709:rin=tv:t=smpte2084:p=bt2020:m=bt2020nc:r=tv:npl=203,format=yuv420p10le',
      '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc', '-c:v', 'libx265', '-x265-params', 'log-level=error', hdr]);
    expect(probe(hdr).info.hdr).toBe(true);
    const kerja = join(dir, 'hdr kerja.mp4');
    ff(argsNormalisasi(hdr, kerja, 'libx264', { hdr: true }));
    expect(probe(kerja).info.hdr).toBeUndefined();
    const warna = (path: string) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=color_transfer,color_primaries,color_space,color_range', '-of', 'json', path]).toString()).streams[0];
    expect(warna(kerja)).toMatchObject({ color_transfer: 'bt709', color_primaries: 'bt709', color_space: 'bt709' });
    // Video tanpa label warna → setelah mux bt709 berlabel BT.709 rentang TV.
    const polos = join(dir, 'polos.mp4');
    ff(['-y', '-f', 'lavfi', '-i', 'testsrc2=s=320x240:d=1', '-c:v', 'libx264', polos]);
    const hasil = join(dir, 'berlabel.mp4');
    ff(argsMux(polos, sumber, hasil, { bt709: true }));
    expect(warna(hasil)).toMatchObject({ color_transfer: 'bt709', color_primaries: 'bt709', color_space: 'bt709', color_range: 'tv' });
  });

  it('graf audio valid dan panjangnya sama dengan proyek', () => {
    const b: Bahan = { id: 'a', path: sumber, pathKerja: null, pathProxy: null, ...probe(sumber) };
    const k = (id: string, ubah: Partial<Klip>): Klip => ({
      id, bahanId: 'a', baris: 'video1', mulai: 0, durasi: 30, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
      fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
    });
    const p = {
      ...buatProyek('uji', '16:9', 30),
      bahan: [b],
      klip: [k('1', { fadeMasuk: 10, fadeKeluar: 10 }), k('2', { baris: 'narasi', mulai: 45, durasi: 60, kecepatan: 0.25, masuk: 0.5 }), k('3', { baris: 'musik', mulai: 30, durasi: 30, kecepatan: 3 })],
    };
    const keluar = join(dir, 'audio.m4a');
    ff(argsAudio(p, (x) => x.path, keluar));
    expect(probe(keluar).info.durasi).toBeCloseTo(3.5, 1);
    // Musik turun saat narasi + samakan volume: ekspresi dan loudnorm harus diterima ffmpeg.
    const turun = join(dir, 'turun.m4a');
    ff(argsAudio({ ...p, duck: 0.25 }, (x) => x.path, turun, { samakanVolume: true }));
    expect(probe(turun).info.durasi).toBeCloseTo(3.5, 1);
    // Bersihkan suara: filter afftdn diterima di graf ekspor dan sebagai salinan pratinjau.
    const bersih = join(dir, 'bersih.m4a');
    ff(argsAudio({ ...p, klip: p.klip.map((x) => ({ ...x, bersih: 'kuat' as const })) }, (x) => x.path, bersih));
    expect(probe(bersih).info.durasi).toBeCloseTo(3.5, 1);
    const salinan = join(dir, 'salinan bersih.m4a');
    ff(argsBersih(sumber, salinan, 'ringan'));
    expect(probe(salinan).info).toMatchObject({ adaAudio: true });
    expect(probe(salinan).info.durasi).toBeCloseTo(2, 1);
    const sunyi = join(dir, 'sunyi.m4a');
    ff(argsAudio({ ...p, klip: [k('1', { bisu: true })] }, (x) => x.path, sunyi));
    expect(probe(sunyi).info.durasi).toBeCloseTo(1, 1);
  });

  it('suara_efek_ogg_bawaan_ikut_tercampur_di_ekspor', () => {
    // Berkas asli dari public/suara: klik 10 ms (terpendek) dan dentum 2 detik, di baris Suara 1.
    const bahan = (id: string, path: string): Bahan => ({ id, path, pathKerja: null, pathProxy: null, ...probe(path) });
    const klik = bahan('k', 'public/suara/klik-lembut.ogg');
    const dentum = bahan('d', 'public/suara/dentum-1.ogg');
    expect(klik.jenis).toBe('audio');
    const k = (id: string, bahanId: string, mulai: number, durasi: number): Klip => ({
      id, bahanId, baris: 'suara1', mulai, durasi, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
      fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1,
    });
    const p = {
      ...buatProyek('uji', '9:16', 30),
      baris: [...URUTAN_BARIS, 'suara1' as const],
      bahan: [klik, dentum],
      klip: [k('1', 'k', 0, 1), k('2', 'd', 15, 60)],
    };
    const keluar = join(dir, 'sfx.m4a');
    ff(argsAudio(p, (x) => x.path, keluar, { samakanVolume: true }));
    expect(probe(keluar).info.durasi).toBeCloseTo(2.5, 1);
  });
});
