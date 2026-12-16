// Alat ekspor sungguhan untuk WebView2: mediabunny (demux + WebCodecs decode/encode + mux MP4).
// MP4 ditulis "fragmented" agar data keluar berurutan dan bisa dikirim bertahap ke disk lewat Tauri;
// FFmpeg kemudian menyalinnya menjadi MP4 biasa saat menggabung suara.
import {
  ALL_FORMATS, CanvasSource, Input, Mp4OutputFormat, Output, StreamTarget, UrlSource, VideoSampleSink,
  type StreamTargetChunk, type VideoSample,
} from 'mediabunny';
import type { Backend } from '../backend';
import { gambarFrame } from '../render/compositor';
import { Penggambar } from '../render/gl';
import type { AlatEkspor, DekoderBahan } from './ekspor';

const UKURAN_POTONGAN = 4 * 1024 * 1024;

export function buatAlatEkspor(backend: Backend, urlDari: (path: string) => string, codec: 'avc' | 'vp9' = 'avc'): AlatEkspor {
  return {
    backend,
    gambar: gambarFrame,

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

    buatPenggambar(lebar, tinggi) {
      const kanvas = new OffscreenCanvas(lebar, tinggi);
      return { kanvas, penggambar: new Penggambar(kanvas, lebar, tinggi) };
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
      const sumber = new CanvasSource(kanvas, { codec, bitrate, keyFrameInterval: 2, latencyMode: 'quality' });
      output.addVideoTrack(sumber, { frameRate: fps });
      await output.start();
      return {
        tambah: (detik, durasi) => sumber.add(detik, durasi),
        selesai: () => output.finalize(),
        batal: () => output.cancel(),
      };
    },
  };
}
