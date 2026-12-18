// Shotlist → efek, transisi, dan teks di timeline (tanpa AI).
// Tabel ditempel dari Word/Excel/Google Docs (kolom dipisah tab), tabel garis tegak "|", baris bebas,
// atau berkas CSV. Tiap frasa efek dicocokkan dengan pencarian efek yang sama dengan Ctrl+K.
import { normalisasi, skorKueri } from '../efek/cari';
import type { DefEfek } from '../efek/format';
import type { Proyek } from '../inti/model';
import { tambahEfek, tambahTeks, tambahTransisi, type Perintah } from '../inti/perintah';
import { potonganTerdekat } from '../inti/timeline';
import { keFrame } from '../inti/waktu';

export interface BarisShot {
  nomor: number; // nomor baris di teks asli (mulai 1)
  shot: number | null;
  mulai: number | null; // detik
  akhir: number | null;
  efek: string[];
  transisi: string;
  teks: string;
}

export interface Cocok {
  frasa: string;
  def: DefEfek | null;
  /** false = hanya mirip (salah ketik), sebaiknya dicek. */
  yakin: boolean;
}

export interface RencanaShot {
  nomor: number;
  label: string; // mis. "00:04–00:09" atau "Shot 2"
  mulai: number; // frame
  durasi: number;
  efek: Cocok[];
  transisi: Cocok | null;
  teks: { isi: string; def: DefEfek } | null;
  masalah: string[];
  /** false = waktunya tidak diketahui; baris ini tidak dipasang. */
  siap: boolean;
}

const DURASI_AKHIR = 3; // detik, baris terakhir tanpa waktu akhir
const JARAK_POTONGAN = 0.5; // detik, transisi mencari potongan klip sedekat ini
const GAYA_TEKS_BAWAAN = 'teks-naik';

// ---- Waktu ----

export function waktuKeDetik(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/\s*(detik|dtk|det|sec|s)$/, '').replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  const m = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(\.\d+)?$/.exec(t);
  if (!m) return null;
  const pecahan = m[4] ? Number(m[4]) : 0;
  return m[3] !== undefined ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + pecahan : Number(m[1]) * 60 + Number(m[2]) + pecahan;
}

const WAKTU = String.raw`\d{1,2}:\d{1,2}(?::\d{1,2})?(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:detik|dtk|det|sec|s)\b`;
const PEMISAH_RENTANG = String.raw`\s*(?:-|–|—|s\/d|sampai|hingga|to|>)\s*`;
const POLA_RENTANG = new RegExp(`^\\s*(${WAKTU})(?:${PEMISAH_RENTANG}(${WAKTU}))?`, 'i');

function bacaRentang(s: string): { mulai: number; akhir: number | null; sisa: string } | null {
  const m = POLA_RENTANG.exec(s);
  if (!m) {
    const angka = /^\s*(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|—|s\/d|sampai)\s*(\d+(?:[.,]\d+)?))?\s*$/.exec(s);
    if (!angka) return null;
    return { mulai: waktuKeDetik(angka[1])!, akhir: angka[2] ? waktuKeDetik(angka[2]) : null, sisa: '' };
  }
  return { mulai: waktuKeDetik(m[1])!, akhir: m[2] ? waktuKeDetik(m[2]) : null, sisa: s.slice(m[0].length).replace(/^[\s:|\-–—]+/, '') };
}

// ---- Tabel ----

type Kolom = 'shot' | 'waktu' | 'efek' | 'transisi' | 'teks';
const JUDUL: [Kolom, RegExp][] = [
  ['transisi', /^(transisi|transition)/],
  ['waktu', /^(waktu|time|timecode|durasi|detik|menit|tc)\b/],
  ['shot', /^(no|nomor|shot|scene|adegan|#)\b/],
  ['efek', /^(efek|effect|fx|editing)/],
  ['teks', /^(teks|text|caption|judul|tulisan|title)/],
];

function kolomDari(sel: string): Kolom | null {
  const t = sel.trim().toLowerCase().replace(/[.:]$/, '');
  for (const [k, pola] of JUDUL) if (pola.test(t)) return k;
  return null;
}

function pecahCsv(isi: string): string[][] {
  const pertama = isi.split(/\r?\n/, 1)[0];
  const pisah = (pertama.match(/;/g)?.length ?? 0) > (pertama.match(/,/g)?.length ?? 0) ? ';' : ',';
  const baris: string[][] = [];
  let sel = '';
  let kini: string[] = [];
  let kutip = false;
  for (let i = 0; i < isi.length; i++) {
    const c = isi[i];
    if (kutip) {
      if (c === '"' && isi[i + 1] === '"') { sel += '"'; i++; }
      else if (c === '"') kutip = false;
      else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === pisah) { kini.push(sel); sel = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && isi[i + 1] === '\n') i++;
      kini.push(sel); baris.push(kini); kini = []; sel = '';
    } else sel += c;
  }
  if (sel || kini.length) { kini.push(sel); baris.push(kini); }
  return baris;
}

function pecahBaris(isi: string): string[][] {
  return isi.split(/\r?\n/).map((l) => {
    if (l.includes('\t')) return l.split('\t');
    if (l.includes('|')) return l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|');
    return [l];
  });
}

const bersihkan = (s: string) => s.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();

export function pecahFrasa(s: string): string[] {
  return s.split(/\s*(?:,|;|\+|\/|&|\bdan\b|\bplus\b|\n)\s*/i).map(bersihkan).filter(Boolean);
}

export function bacaShotlist(isi: string, o: { csv?: boolean } = {}): BarisShot[] {
  const tabel = (o.csv ? pecahCsv(isi) : pecahBaris(isi)).map((r) => r.map((c) => c.trim()));
  let peta: (Kolom | null)[] | null = null;
  const hasil: BarisShot[] = [];
  tabel.forEach((sel, i) => {
    if (sel.every((c) => !c || /^:?-{2,}:?$/.test(c))) return; // kosong atau garis pemisah markdown
    if (!peta) {
      const k = sel.map(kolomDari);
      if (k.filter(Boolean).length >= 2 || k.includes('efek')) {
        peta = k;
        return;
      }
    }
    const b: BarisShot = { nomor: i + 1, shot: null, mulai: null, akhir: null, efek: [], transisi: '', teks: '' };
    const isiKolom = (k: Kolom) => (peta ? sel.filter((_, j) => peta![j] === k).join(', ') : '');
    if (peta) {
      const r = bacaRentang(isiKolom('waktu'));
      if (r) { b.mulai = r.mulai; b.akhir = r.akhir; }
      const n = /(\d+)/.exec(isiKolom('shot'));
      if (n) b.shot = Number(n[1]);
      b.efek = pecahFrasa(isiKolom('efek'));
      b.transisi = bersihkan(isiKolom('transisi'));
      b.teks = bersihkan(isiKolom('teks'));
    } else if (sel.length === 1) {
      // Baris bebas: "00:03 s/d 00:06 glitch dan hitam putih"
      const r = bacaRentang(sel[0]);
      if (r) { b.mulai = r.mulai; b.akhir = r.akhir; }
      b.efek = pecahFrasa(r ? r.sisa : sel[0]);
    } else {
      // Tanpa judul kolom: waktu | efek | transisi | teks
      const r = bacaRentang(sel[0]);
      if (r) { b.mulai = r.mulai; b.akhir = r.akhir; }
      b.efek = pecahFrasa(sel[1] ?? '');
      b.transisi = bersihkan(sel[2] ?? '');
      b.teks = bersihkan(sel[3] ?? '');
    }
    if (b.efek.length || b.transisi || b.teks) hasil.push(b);
  });
  return hasil;
}

// ---- Pencocokan ----

const PENGISI = new Set(['pakai', 'efek', 'effect', 'dengan', 'yang', 'ke', 'di', 'pada', 'sedikit', 'agak', 'kamera', 'beri', 'kasih', 'tambah', 'tambahkan', 'gunakan', 'transisi', 'gaya', 'teks', 'warna', 'nuansa', 'tone', 'look', 'filter']);

// Efek kurasi aplikasi yang cocok jelas didahulukan dari impor gl-transitions dan LUT film (sinonim mereka tag satu kata).
const kurasi = (e: DefEfek) => (e.id.startsWith('gl-') || e.id.startsWith('film-') ? 0 : 1);

const bandingkan = (a: number[], b: number[]) => {
  const i = a.findIndex((v, j) => v !== b[j]);
  return i < 0 ? 0 : a[i] - b[i];
};

export function cocokkan(frasa: string, efek: DefEfek[], jenis: DefEfek['jenis'][]): Cocok {
  const calon = efek.filter((e) => jenis.includes(e.jenis));
  const tanpaPengisi = normalisasi(frasa).split(' ').filter((k) => !PENGISI.has(k)).join(' ');
  const kueri = [frasa, tanpaPengisi].filter((q, i, d) => normalisasi(q) && d.indexOf(q) === i);
  let terbaik: { e: DefEfek; nilai: number[] } | null = null;
  for (const e of calon) {
    const skor = Math.max(...kueri.map((q) => skorKueri(q, e)), 0);
    if (!skor) continue;
    const nilai = [skor >= 2 ? 1 : 0, kurasi(e), skor, -jenis.indexOf(e.jenis)];
    const lebih = !terbaik || bandingkan(nilai, terbaik.nilai) > 0;
    if (lebih) terbaik = { e, nilai };
  }
  return terbaik ? { frasa, def: terbaik.e, yakin: terbaik.nilai[0] === 1 } : { frasa, def: null, yakin: false };
}

export const labelWaktu = (detik: number) => {
  const d = Math.round(detik * 10) / 10;
  const m = Math.floor(d / 60);
  const s = d - m * 60;
  return `${String(m).padStart(2, '0')}:${s < 10 ? '0' : ''}${Number.isInteger(s) ? s : s.toFixed(1)}`;
};

export function rencanakanShotlist(baris: BarisShot[], efek: DefEfek[], p: Proyek): RencanaShot[] {
  const video1 = p.klip.filter((k) => k.baris === 'video1').sort((a, b) => a.mulai - b.mulai);
  const gayaBawaan = efek.find((e) => e.id === GAYA_TEKS_BAWAAN) ?? efek.find((e) => e.jenis === 'teks');
  return baris.map((b, i) => {
    const masalah: string[] = [];
    let siap = true;
    let mulai = 0;
    let durasi = keFrame(DURASI_AKHIR, p.fps);
    let label = `Baris ${b.nomor}`;
    if (b.mulai !== null) {
      const berikut = baris.slice(i + 1).find((x) => x.mulai !== null && x.mulai > b.mulai!)?.mulai ?? null;
      const akhir = b.akhir !== null && b.akhir > b.mulai ? b.akhir : (berikut ?? b.mulai + DURASI_AKHIR);
      mulai = keFrame(b.mulai, p.fps);
      durasi = Math.max(1, keFrame(akhir, p.fps) - mulai);
      label = b.akhir !== null ? `${labelWaktu(b.mulai)}–${labelWaktu(akhir)}` : labelWaktu(b.mulai);
    } else if (b.shot !== null) {
      label = `Shot ${b.shot}`;
      const k = video1[b.shot - 1];
      if (k) { mulai = k.mulai; durasi = k.durasi; }
      else {
        siap = false;
        masalah.push(`Shot ${b.shot}: klip ke-${b.shot} di Video 1 belum ada. Masukkan footage dulu atau tulis waktunya.`);
      }
    } else {
      siap = false;
      masalah.push('Waktu tidak ada. Tulis waktu (mis. 00:05–00:08) atau nomor shot.');
    }

    const cocok = b.efek.map((f) => cocokkan(f, efek, ['efek', 'teks', 'transisi']));
    const gayaTeks = cocok.find((c) => c.def?.jenis === 'teks')?.def;
    let transisi = b.transisi ? cocokkan(b.transisi, efek, ['transisi']) : null;
    const transisiDiEfek = cocok.find((c) => c.def?.jenis === 'transisi');
    if (!transisi && transisiDiEfek) transisi = transisiDiEfek;
    if (gayaTeks && !b.teks) masalah.push(`Gaya teks "${gayaTeks.nama}" tanpa isi: tulis teksnya di kolom Teks.`);
    return {
      nomor: b.nomor, label, mulai, durasi, masalah, siap,
      efek: cocok.filter((c) => !c.def || c.def.jenis === 'efek'),
      transisi,
      teks: b.teks && gayaBawaan ? { isi: b.teks, def: gayaTeks ?? gayaBawaan } : null,
    };
  });
}

/** Semua baris jadi satu langkah urung. Yang tidak bisa dipasang (mis. transisi tanpa potongan klip) dilewati dan dicatat. */
export function perintahShotlist(rencana: RencanaShot[], dipakai?: Set<number>): { perintah: Perintah; dilewati: string[] } {
  const dilewati: string[] = [];
  const perintah: Perintah = {
    nama: 'Pasang dari shotlist',
    jalankan: (p) => {
      dilewati.length = 0;
      let q = p;
      for (const r of rencana) {
        if (dipakai && !dipakai.has(r.nomor)) continue;
        if (!r.siap) continue;
        for (const c of r.efek) if (c.def) q = tambahEfek(c.def, r.mulai, r.durasi).jalankan(q);
        if (r.teks) q = tambahTeks(r.teks.def, r.mulai, r.durasi, r.teks.isi, '').jalankan(q);
        if (r.transisi?.def) {
          const potong = r.mulai > 0 ? potonganTerdekat(q, 'video1', r.mulai, keFrame(JARAK_POTONGAN, q.fps)) : null;
          if (potong === null) dilewati.push(`${r.label}: transisi ${r.transisi.def.nama} dilewati, tidak ada sambungan dua klip di Video 1 pada waktu itu.`);
          else {
            try {
              q = tambahTransisi(r.transisi.def, 'video1', potong).jalankan(q);
            } catch (e) {
              dilewati.push(`${r.label}: ${e instanceof Error ? e.message : String(e)}`);
            }
          }
        }
      }
      return q;
    },
  };
  return { perintah, dilewati };
}
