// Alat ekspor sungguhan untuk WebView2: mediabunny (demux + WebCodecs decode/encode + mux MP4).
// MP4 ditulis "fragmented" agar data keluar berurutan dan bisa dikirim bertahap ke disk lewat Tauri;
// FFmpeg kemudian menyalinnya menjadi MP4 biasa saat menggabung suara.
// Warna: komposit float diubah sendiri ke YUV 4:2:0 BT.709 (render/yuv.ts) lalu diberikan ke encoder apa adanya,
// sehingga encoder tidak menebak rumus warna. Ukuran yang tidak bisa dikemas memakai jalur kanvas lama.
import {
  ALL_FORMATS, CanvasSource, Input, Mp4OutputFormat, Output, StreamTarget, UrlSource, VideoSample, VideoSampleSink,
  VideoSampleSource, type StreamTargetChunk,
} from 'mediabunny';
import type { Backend } from '../backend';
import { gambarFrame } from '../render/compositor';
import { Penggambar } from '../render/gl';
import { bisaYuv, PengubahYuv, WARNA_BT709 } from '../render/yuv';
import type { AlatEkspor, DekoderBahan } from './ekspor';

const UKURAN_POTONGAN = 4 * 1024 * 1024;

// Pengubah YUV per penggambar ekspor, dicari juga lewat kanvasnya saat encoder dibuat.
const yuvPenggambar = new WeakMap<object, PengubahYuv>();
const yuvKanvas = new WeakMap<object, PengubahYuv>();

export function buatAlatEkspor(backend: Backend, urlDari: (path: string) => string, codec: 'avc' | 'vp9' = 'avc'): AlatEkspor {
  return {
    backend,
    gambar: (g, p, f, s, pustaka, skala) => {
      const yuv = yuvPenggambar.get(g);
      return gambarFrame(g, p, f, s, pustaka, skala, yuv ? (t) => void yuv.ubah(t, f + 1) : undefined);
    },

    buatDekoder(b, path): DekoderBahan {
      const input = new Input({ source: new UrlSource(urlDari(path)), formats: ALL_FORMATS });
      let iter: AsyncGenerator<VideoSample, void, unknown> | null = null;
      let kini: VideoSample | null = null;
      let berikut: VideoSample | null = null;
      let habis = false;
      return {
        async frame(detik) {
          if (!iter) {
            const trek = await input.getPrimaryVideoTrack();
            if (!trek) return null;
            iter = new VideoSampleSink(trek).samples(Math.max(0, detik));
          }
          // Maju berurutan sampai sampel berikutnya melewati detik yang diminta.
          while (!habis) {
            if (!berikut) {
              const r = await iter.next();
              if (r.done) {
                habis = true;
                break;
              }
              berikut = r.value;
            }
            if (!kini || berikut.timestamp <= detik + 1e-6) {
              kini?.close();
              kini = berikut;
              berikut = null;
            } else break;
          }
          if (!kini) return null;
          const vf = kini.toVideoFrame();
          return { gambar: vf, rotasi: b.info.rotasi, tutup: () => vf.close() };
        },
        tutup() {
          kini?.close();
          berikut?.close();
          kini = berikut = null;
          void iter?.return();
          input.dispose();
        },
      };
    },

    async muatFoto(_b, path) {
      const respons = await fetch(urlDari(path));
      if (!respons.ok) throw new Error(`Foto tidak bisa dibaca: ${path}`);
      const bmp = await createImageBitmap(await respons.blob(), { imageOrientation: 'from-image' });
      return { gambar: bmp, rotasi: 0, tutup: () => bmp.close() };
    },

    buatPenggambar(lebar, tinggi, opsi = {}) {
      const faktor = opsi.faktor ?? 1;
      const pakaiYuv = !!opsi.yuv && bisaYuv(lebar, tinggi);
      if (faktor !== 1 && !pakaiYuv) throw new Error('Supersampling hanya untuk ekspor YUV.');
      const kanvas = new OffscreenCanvas(lebar * faktor, tinggi * faktor);
      const penggambar = new Penggambar(kanvas, lebar * faktor, tinggi * faktor);
      if (pakaiYuv) {
        const yuv = new PengubahYuv(penggambar, lebar, tinggi, faktor);
        yuvPenggambar.set(penggambar, yuv);
        yuvKanvas.set(kanvas, yuv);
      }
      return { kanvas, penggambar };
    },

    async buatEnkoder({ kanvas, fps, bitrate, tulis }) {
      let posisi = 0;
      const writable = new WritableStream<StreamTargetChunk>({
        async write(c) {
          if (c.position !== posisi) throw new Error('Data video tidak berurutan.');
          await tulis(c.data);
          posisi += c.data.byteLength;
        },
      });
      const output = new Output({
        format: new Mp4OutputFormat({ fastStart: 'fragmented' }),
        target: new StreamTarget(writable, { chunked: true, chunkSize: UKURAN_POTONGAN }),
      });
      const config = { codec, bitrate, keyFrameInterval: 2, latencyMode: 'quality' } as const;
      const yuv = yuvKanvas.get(kanvas);
      if (!yuv) {
        const sumber = new CanvasSource(kanvas, config);
        output.addVideoTrack(sumber, { frameRate: fps });
        await output.start();
        return { tambah: (detik, durasi) => sumber.add(detik, durasi), selesai: () => output.finalize(), batal: () => output.cancel() };
      }
      const sumber = new VideoSampleSource(config);
      output.addVideoTrack(sumber, { frameRate: fps });
      await output.start();
      return {
        bt709: codec === 'avc',
        async tambah(detik, durasi) {
          // VideoFrame menyalin data saat dibuat, jadi penyangga yuv.data aman dipakai ulang frame berikutnya.
          const frame = new VideoFrame(yuv.data, {
            format: 'I420', codedWidth: yuv.lebar, codedHeight: yuv.tinggi,
            timestamp: Math.round(detik * 1e6), duration: Math.round(durasi * 1e6), colorSpace: WARNA_BT709,
          });
          const sampel = new VideoSample(frame);
          try {
            await sumber.add(sampel);
          } finally {
            sampel.close();
          }
        },
        selesai: () => output.finalize(),
        batal: () => output.cancel(),
      };
    },
  };
}
