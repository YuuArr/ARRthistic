import { describe, expect, it } from 'vitest';
import { argsAudio, argsFrameFoto, argsGelombang, argsMux, argsNormalisasi, argsProbe, argsProxy } from '../../src/media/ffmpeg-args';
import { buatProyek, type Bahan, type Klip, type Proyek } from '../../src/inti/model';

const bahan = (id: string, jenis: Bahan['jenis'], adaAudio = true): Bahan => ({
  id, path: `C:/m/${id}`, jenis, pathKerja: null, pathProxy: null,
  info: { durasi: 100, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0, codecVideo: jenis === 'audio' ? null : 'h264', codecAudio: adaAudio ? 'aac' : null, adaAudio },
});
const klip = (id: string, bahanId: string, baris: Klip['baris'], ubah: Partial<Klip> = {}): Klip => ({
  id, bahanId, baris, mulai: 0, durasi: 30, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
});
const proyek = (b: Bahan[], k: Klip[]): Proyek => ({ ...buatProyek('uji', '9:16', 30), bahan: b, klip: k });
const pathBahan = (b: Bahan) => b.pathKerja ?? b.path;

describe('argumen ffmpeg', () => {
  it('args_gelombang: satu PNG gelombang audio 2000×40', () => {
    expect(argsGelombang('C:/a b/narasi.wav', 'C:/cache/x-gelombang.png')).toEqual([
      '-y', '-i', 'C:/a b/narasi.wav', '-filter_complex', 'aformat=channel_layouts=mono,showwavespic=s=2000x40:colors=#d8ccff',
      '-frames:v', '1', 'C:/cache/x-gelombang.png',
    ]);
  });

  it('args_probe', () => {
    expect(argsProbe('C:/a b/é.mp4')).toEqual(['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', 'C:/a b/é.mp4']);
  });

  it('args_proxy_tepat', () => {
    expect(argsProxy('in.mp4', 'out.mp4', 'h264_qsv')).toEqual([
      '-y', '-i', 'in.mp4', '-map', '0:v:0',
      '-vf', "scale='if(gt(iw,ih),-2,540)':'if(gt(iw,ih),540,-2)'",
      '-c:v', 'h264_qsv', '-b:v', '2M', '-g', '15', '-an', 'out.mp4',
    ]);
  });

  it('args_normalisasi', () => {
    expect(argsNormalisasi('in.mov', 'out.mp4', 'h264_mf')).toEqual([
      '-y', '-i', 'in.mov', '-map', '0:v:0', '-map', '0:a:0?',
      '-c:v', 'h264_mf', '-b:v', '12M', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', 'out.mp4',
    ]);
  });

  it('args_normalisasi_hdr_dipetakan_ke_sdr_bt709', () => {
    const a = argsNormalisasi('hdr.mp4', 'out.mp4', 'h264_qsv', { hdr: true });
    const vf = a[a.indexOf('-vf') + 1];
    expect(vf).toContain('zscale=t=linear');
    expect(vf).toContain('tonemap=tonemap=mobius');
    expect(vf).toContain('zscale=t=bt709:m=bt709:r=tv');
    expect(a).toEqual(expect.arrayContaining(['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']));
    expect(a.at(-1)).toBe('out.mp4');
  });

  it('args_frame_foto dan mux', () => {
    expect(argsFrameFoto('in.mp4', 2.5, 'f.png')).toEqual(['-y', '-ss', '2.5', '-i', 'in.mp4', '-frames:v', '1', 'f.png']);
    expect(argsMux('v.mp4', 'a.m4a', 'hasil.mp4')).toEqual([
      '-y', '-i', 'v.mp4', '-i', 'a.m4a', '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-shortest', '-movflags', '+faststart', 'hasil.mp4',
    ]);
    const bt = argsMux('v.mp4', 'a.m4a', 'hasil.mp4', { bt709: true });
    expect(bt.slice(bt.indexOf('-bsf:v'), bt.indexOf('-bsf:v') + 2)).toEqual([
      '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
    ]);
  });

  it('args_audio_delay_trim_tempo', () => {
    const p = proyek([bahan('n', 'audio')], [klip('k', 'n', 'narasi', { mulai: 30, durasi: 60, masuk: 2, volume: 0.8 })]);
    const a = argsAudio(p, pathBahan, 'audio.m4a');
    const graf = a[a.indexOf('-filter_complex') + 1];
    expect(a.slice(0, 3)).toEqual(['-y', '-i', 'C:/m/n']);
    expect(graf).toContain('[0:a]atrim=start=2:end=4,asetpts=PTS-STARTPTS,aresample=48000');
    expect(graf).toContain('volume=0.8');
    expect(graf).toContain('adelay=1000|1000');
    expect(graf).toContain('amix=inputs=1:normalize=0:dropout_transition=0');
    expect(a.slice(-9)).toEqual(['-map', '[keluar]', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', 'audio.m4a']);

    const lambat = proyek([bahan('n', 'audio')], [klip('k', 'n', 'narasi', { kecepatan: 0.25 })]);
    const g2 = argsAudio(lambat, pathBahan, 'o.m4a').join(' ');
    expect(g2).toContain('atempo=0.5,atempo=0.5');
    expect(g2).toContain('atrim=start=0:end=0.25');
    const cepat = proyek([bahan('n', 'audio')], [klip('k', 'n', 'narasi', { kecepatan: 3 })]);
    expect(argsAudio(cepat, pathBahan, 'o.m4a').join(' ')).toContain('atempo=2,atempo=1.5');
  });

  it('klip bisu, foto, video tanpa audio dan baris mati tidak ikut', () => {
    const p = proyek(
      [bahan('v', 'video'), bahan('f', 'foto', false), bahan('s', 'video', false), bahan('m', 'audio')],
      [
        klip('a', 'v', 'video1', { bisu: true }),
        klip('b', 'f', 'video2'),
        klip('c', 's', 'overlay'),
        klip('d', 'm', 'musik'),
        klip('e', 'v', 'video1', { mulai: 30, fadeMasuk: 15, fadeKeluar: 15 }),
      ],
    );
    const a = argsAudio(p, pathBahan, 'o.m4a');
    expect(a.filter((x) => x === '-i')).toHaveLength(2);
    const graf = a[a.indexOf('-filter_complex') + 1];
    expect(graf).toContain('afade=t=in:st=0:d=0.5');
    expect(graf).toContain('afade=t=out:st=0.5:d=0.5');
    expect(graf).toContain('amix=inputs=2');
    const mati = argsAudio({ ...p, barisMati: ['musik'] }, pathBahan, 'o.m4a');
    expect(mati.filter((x) => x === '-i')).toHaveLength(1);
  });

  it('args_audio_kosong', () => {
    const p = proyek([bahan('f', 'foto', false)], [klip('b', 'f', 'video1', { durasi: 90 })]);
    expect(argsAudio(p, pathBahan, 'o.m4a')).toEqual([
      '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '3', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', 'o.m4a',
    ]);
  });

  it('audio dipotong/ditambal sepanjang proyek', () => {
    const p = proyek([bahan('n', 'audio'), bahan('f', 'foto', false)], [klip('k', 'n', 'narasi'), klip('b', 'f', 'video1', { durasi: 90 })]);
    const graf = argsAudio(p, pathBahan, 'o.m4a').join(' ');
    expect(graf).toContain('apad=whole_dur=3,atrim=end=3[keluar]');
  });
});
