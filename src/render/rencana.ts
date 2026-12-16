// Rencana gambar satu frame: lapisan apa saja, berurutan bawah → atas. Murni (tanpa WebGL), diuji di Node.
import type { DefEfek } from '../efek/format';
import type { Pustaka } from '../efek/pustaka';
import { jabarkanResep, type LangkahEfek } from '../efek/resep';
import type { Bahan, BalokEfek, BalokTeks, Baris, Klip, Proyek, Transisi } from '../inti/model';
import { jenisBaris, urutanBaris } from '../inti/baris';
import { akhirItem, klipBaris } from '../inti/timeline';
import { detikSumber } from '../inti/waktu';

export interface SumberKlip {
  klip: Klip;
  bahan: Bahan;
  detik: number;
}

export type Lapisan =
  | ({ jenis: 'klip'; alfa: number } & SumberKlip)
  | { jenis: 'transisi'; transisi: Transisi; def: DefEfek; kiri: SumberKlip; kanan: SumberKlip; progres: number; waktu: number }
  | { jenis: 'efek'; balok: BalokEfek; langkah: LangkahEfek[]; progres: number; waktu: number }
  | { jenis: 'teks'; balok: BalokTeks; def: DefEfek; progres: number; durasiDetik: number };

const aktifDi = (x: { mulai: number; durasi: number }, f: number) => f >= x.mulai && f < akhirItem(x);
const jepit = (x: number) => Math.min(1, Math.max(0, x));

function alfaKlip(k: Klip, f: number): number {
  let a = k.opasitas;
  if (k.fadeMasuk > 0) a *= jepit((f - k.mulai) / k.fadeMasuk);
  if (k.fadeKeluar > 0) a *= jepit((akhirItem(k) - f) / k.fadeKeluar);
  return a;
}

// Kemajuan balok efek/teks: frame pertama 0, frame terakhir tepat 1.
const kemajuan = (lewat: number, durasi: number) => (durasi > 1 ? lewat / (durasi - 1) : 0);

export function rencanaFrame(p: Proyek, frame: number, pustaka: Pustaka): Lapisan[] {
  const bahan = new Map(p.bahan.map((b) => [b.id, b]));
  const sumber = (k: Klip, f: number): SumberKlip | null => {
    const b = bahan.get(k.bahanId);
    return b ? { klip: k, bahan: b, detik: detikSumber(k, f, p.fps) } : null;
  };
  const hidup = (b: Baris) => !p.barisMati.includes(b);
  const hasil: Lapisan[] = [];

  // Baris dibaca dari bawah ke atas: baris video menumpuk klip, baris efek mengubah semua yang ada di bawahnya.
  for (const baris of [...urutanBaris(p)].reverse()) {
    if (!hidup(baris)) continue;
    const jenis = jenisBaris(baris);
    if (jenis === 'video') {
      const daftar = klipBaris(p, baris);
      const tr = transisiDi(p, baris, daftar, frame, pustaka, sumber);
      if (tr) {
        hasil.push(tr);
        continue;
      }
      const k = daftar.find((x) => aktifDi(x, frame));
      const s = k && sumber(k, frame);
      if (k && s) hasil.push({ jenis: 'klip', ...s, alfa: alfaKlip(k, frame) });
    } else if (jenis === 'efek') {
      hasil.push(...lapisanEfek(p, baris, frame, pustaka));
    }
  }

  if (hidup('teks')) {
    for (const b of p.teks) {
      if (!b.aktif || !aktifDi(b, frame)) continue;
      const def = pustaka.dapat(b.efekId);
      if (!def?.teks) continue;
      hasil.push({ jenis: 'teks', balok: b, def, progres: kemajuan(frame - b.mulai, b.durasi), durasiDetik: b.durasi / p.fps });
    }
  }
  return hasil;
}

function lapisanEfek(p: Proyek, baris: Baris, frame: number, pustaka: Pustaka): Lapisan[] {
  const hasil: Lapisan[] = [];
  const efek = p.efek
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => (b.baris ?? 'efek') === baris && b.aktif && aktifDi(b, frame))
    .sort((x, y) => x.b.mulai - y.b.mulai || x.i - y.i);
  for (const { b } of efek) {
    const def = pustaka.dapat(b.efekId);
    if (!def || def.jenis !== 'efek') continue;
    let langkah: LangkahEfek[];
    try {
      langkah = def.resep ? jabarkanResep(def, pustaka) : [{ def, nilai: b.nilai }];
    } catch {
      continue; // resep rusak: lewati, jangan hentikan pratinjau
    }
    hasil.push({ jenis: 'efek', balok: b, langkah, progres: kemajuan(frame - b.mulai, b.durasi), waktu: (frame - b.mulai) / p.fps });
  }
  return hasil;
}

function transisiDi(
  p: Proyek,
  baris: Baris,
  daftar: Klip[],
  frame: number,
  pustaka: Pustaka,
  sumber: (k: Klip, f: number) => SumberKlip | null,
): Lapisan | null {
  for (const t of p.transisi) {
    if (t.baris !== baris) continue;
    const awal = t.potonganDi - Math.floor(t.durasi / 2);
    if (frame < awal || frame >= awal + t.durasi) continue;
    const kiri = daftar.find((k) => akhirItem(k) === t.potonganDi);
    const kanan = daftar.find((k) => k.mulai === t.potonganDi);
    const def = pustaka.dapat(t.efekId);
    if (!kiri || !kanan || !def || def.jenis !== 'transisi') continue;
    // Di luar rentang klipnya, sumber dibekukan di frame terakhir/pertama.
    const sKiri = sumber(kiri, Math.min(frame, akhirItem(kiri) - 1));
    const sKanan = sumber(kanan, Math.max(frame, kanan.mulai));
    if (!sKiri || !sKanan) continue;
    return { jenis: 'transisi', transisi: t, def, kiri: sKiri, kanan: sKanan, progres: (frame - awal) / t.durasi, waktu: (frame - awal) / p.fps };
  }
  return null;
}
