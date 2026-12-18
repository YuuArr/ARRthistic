// Shotlist → efek, transisi, dan teks di timeline (tanpa AI).
// Tabel ditempel dari Word/Excel/Google Docs (kolom dipisah tab), tabel garis tegak "|", baris bebas,
// berkas CSV, atau lembar .xlsx (lihat xlsx.ts). Istilah Premiere Pro yang umum (Lumetri preset, Noise,
// Transform Scale, Dip to Black, ...) diterjemahkan lewat kamus; sisanya dicocokkan dengan pencarian Ctrl+K.
import { normalisasi, skorKueri } from '../efek/cari';
import type { DefEfek } from '../efek/format';
import type { NilaiParam, Proyek } from '../inti/model';
import { aturBalok, tambahEfek, tambahTeks, tambahTransisi, type Perintah } from '../inti/perintah';
import { potonganTerdekat } from '../inti/timeline';
import { keFrame } from '../inti/waktu';
import { FONT_BAWAAN_TEKS } from '../media/font-pengguna';

export interface BarisShot {
  nomor: number; // nomor baris di tabel asli (mulai 1)
  shot: number | null;
  mulai: number | null; // detik
  akhir: number | null;
  durasi: number | null; // detik, dari kolom Durasi
  efek: string[]; // potongan teks kolom Efek (dipisah ";" atau baris baru)
  transisi: string;
  teks: string;
  visual: string; // kolom Visual/adegan (sumber teks "TEKS: ..." dan "KARTU BAB: ...")
  jenisVisual: string;
  kode: string; // kolom ID katalog (mis. S-01), untuk gambar pengganti
}

export interface Cocok {
  frasa: string;
  def: DefEfek | null;
  /** false = hanya mirip (salah ketik), sebaiknya dicek. */
  yakin: boolean;
  /** Nilai parameter dari shotlist (mis. Scale 100→104%). */
  nilai?: Record<string, NilaiParam>;
  /** Lama transisi (frame). */
  durasi?: number;
  /** Bila diisi: frasa sengaja dilewati (bukan efek, mis. Speed atau catatan tata letak). */
  alasan?: string;
}

export interface TeksShot {
  isi: string;
  isiKecil: string;
  def: DefEfek;
  font?: string;
  nilai?: Record<string, NilaiParam>;
}

export interface RencanaShot {
  nomor: number;
  label: string; // mis. "00:04–00:09" atau "Shot 2"
  mulai: number; // frame
  durasi: number;
  efek: Cocok[];
  transisi: Cocok | null;
  teks: TeksShot | null;
  masalah: string[];
  /** false = waktunya tidak diketahui; baris ini tidak dipasang. */
  siap: boolean;
  /** Untuk gambar pengganti: nomor shot (kolom No), ID katalog, dan isi kolom Visual. */
  shot: number | null;
  kode: string;
  visual: string;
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

export type Kolom = 'kode' | 'shot' | 'waktu' | 'durasi' | 'efek' | 'transisi' | 'teks' | 'jenis' | 'visual';
const JUDUL: [Kolom, RegExp][] = [
  ['transisi', /^(transisi|transition)/],
  ['waktu', /\b(waktu|time|timecode|tc)\b/],
  ['durasi', /^(durasi|duration|lama)\b/],
  ['kode', /^(id|kode)\b|katalog/],
  ['shot', /^(no|nomor|shot|scene|adegan|#)\b/],
  ['efek', /^(efek|effect|effects|fx)\b/],
  ['teks', /^(teks|text|caption|judul|tulisan|title)\b/],
  ['jenis', /^jenis\b/],
  ['visual', /\b(visual|gambar)\b/],
];

export function kolomDari(sel: string): Kolom | null {
  const t = sel.trim().toLowerCase().replace(/[.:]$/, '');
  for (const [k, pola] of JUDUL) if (pola.test(t)) return k;
  return null;
}

/** Tabel dengan pemisah kolom; sel berkutip (diawali ") boleh berisi pemisah dan baris baru, seperti salinan Excel. */
function pecahBerpemisah(isi: string, pisah: string): string[][] {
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
    } else if (c === '"' && sel === '') kutip = true;
    else if (c === pisah) { kini.push(sel); sel = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && isi[i + 1] === '\n') i++;
      kini.push(sel); baris.push(kini); kini = []; sel = '';
    } else sel += c;
  }
  if (sel || kini.length) { kini.push(sel); baris.push(kini); }
  return baris;
}

function pecahCsv(isi: string): string[][] {
  const pertama = isi.split(/\r?\n/, 1)[0];
  return pecahBerpemisah(isi, (pertama.match(/;/g)?.length ?? 0) > (pertama.match(/,/g)?.length ?? 0) ? ';' : ',');
}

function pecahTempelan(isi: string): string[][] {
  if (isi.includes('\t')) return pecahBerpemisah(isi, '\t');
  return isi.split(/\r?\n/).map((l) => (l.includes('|') ? l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|') : [l]));
}

const bersihkan = (s: string) => s.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();

/** Frasa efek dari satu potongan teks: dipisah koma (bukan koma desimal), +, /, &, "dan". */
export function pecahFrasa(s: string): string[] {
  return s.split(/\s*(?:,(?!\d)|;|\+|\/|&|\bdan\b|\bplus\b|\n)\s*/i).map(bersihkan).filter(Boolean);
}

const pecahPotongan = (s: string) => s.split(/\s*[;\n]\s*/).map((x) => x.trim()).filter(Boolean);

export function bacaTabel(tabel: string[][]): BarisShot[] {
  const rapi = tabel.map((r) => r.map((c) => (c ?? '').trim()));
  let peta: (Kolom | null)[] | null = null;
  const hasil: BarisShot[] = [];
  rapi.forEach((sel, i) => {
    if (sel.every((c) => !c || /^:?-{2,}:?$/.test(c))) return; // kosong atau garis pemisah markdown
    if (!peta) {
      // Baris judul: sel pendek, bukan waktu, dan ada nama kolom yang dikenal.
      const k = sel.map(kolomDari);
      const pendek = sel.every((c) => c.length <= 40 && !bacaRentang(c));
      if (pendek && (k.filter(Boolean).length >= 2 || k.includes('efek'))) {
        peta = k;
        return;
      }
    }
    const b: BarisShot = { nomor: i + 1, shot: null, mulai: null, akhir: null, durasi: null, efek: [], transisi: '', teks: '', visual: '', jenisVisual: '', kode: '' };
    const ambil = (k: Kolom) => (peta ? sel.filter((_, j) => peta![j] === k).filter(Boolean).join('; ') : '');
    let teksEfek: string;
    if (peta) {
      const r = bacaRentang(ambil('waktu'));
      if (r) { b.mulai = r.mulai; b.akhir = r.akhir; }
      const n = /(\d+)/.exec(ambil('shot'));
      if (n) b.shot = Number(n[1]);
      const d = waktuKeDetik(ambil('durasi'));
      if (d !== null && d > 0) b.durasi = d;
      teksEfek = ambil('efek');
      b.transisi = bersihkan(ambil('transisi'));
      b.teks = bersihkan(ambil('teks'));
      b.visual = ambil('visual');
      b.jenisVisual = ambil('jenis');
      b.kode = ambil('kode');
    } else if (sel.length === 1) {
      // Baris bebas: "00:03 s/d 00:06 glitch dan hitam putih"
      const r = bacaRentang(sel[0]);
      if (r) { b.mulai = r.mulai; b.akhir = r.akhir; }
      teksEfek = r ? r.sisa : sel[0];
    } else {
      // Tanpa judul kolom: waktu | efek | transisi | teks
      const r = bacaRentang(sel[0]);
      if (r) { b.mulai = r.mulai; b.akhir = r.akhir; }
      teksEfek = sel[1] ?? '';
      b.transisi = bersihkan(sel[2] ?? '');
      b.teks = bersihkan(sel[3] ?? '');
    }
    b.efek = pecahPotongan(teksEfek).flatMap((p) => (KAMUS.some((a) => a.pola.test(p)) ? [p] : pecahFrasa(p)));
    if (b.efek.length || b.transisi || b.teks || /^(teks|kartu)/i.test(b.visual)) hasil.push(b);
  });
  return hasil;
}

export function bacaShotlist(isi: string, o: { csv?: boolean } = {}): BarisShot[] {
  return bacaTabel(o.csv ? pecahCsv(isi) : pecahTempelan(isi));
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
  const cari = (daftar: string[]) => {
    let terbaik: { e: DefEfek; nilai: number[] } | null = null;
    for (const e of calon) {
      const skor = Math.max(...daftar.map((q) => skorKueri(q, e)), 0);
      if (!skor) continue;
      const nilai = [skor >= 2 ? 1 : 0, kurasi(e), skor, -jenis.indexOf(e.jenis)];
      if (!terbaik || bandingkan(nilai, terbaik.nilai) > 0) terbaik = { e, nilai };
    }
    return terbaik;
  };
  let terbaik = cari(kueri);
  // Frasa panjang ("zoom pelan ke wajah tokoh"): coba kata-kata depannya, dari yang terpanjang, minimal dua kata.
  const kata = tanpaPengisi.split(' ').filter(Boolean);
  for (let n = kata.length - 1; (!terbaik || terbaik.nilai[0] === 0) && n >= 2; n--) {
    const t = cari([kata.slice(0, n).join(' ')]);
    if (t && t.nilai[0] === 1) terbaik = t;
  }
  return terbaik ? { frasa, def: terbaik.e, yakin: terbaik.nilai[0] === 1 } : { frasa, def: null, yakin: false };
}

// ---- Kamus istilah Premiere Pro / editor umum ----

interface GayaTeks { font?: string; ukuran?: number; warna?: string }
type HasilKamus = { efek: string; nilai?: Record<string, NilaiParam>; titik?: boolean } | { abaikan: string } | { gaya: GayaTeks } | { preset: string | null };
interface Aturan { pola: RegExp; hasil: (m: RegExpExecArray, s: string) => HasilKamus[] }

const angka = (s: string) => Number(s.replace(',', '.'));
const SKALA = /scale\s*(\d+(?:[.,]\d+)?)\s*%?\s*(?:→|->|–|—|-|ke|to)\s*(\d+(?:[.,]\d+)?)\s*%?/i;
const skala = (s: string) => {
  const m = SKALA.exec(s);
  return m ? { zoomAwal: angka(m[1]), zoomAkhir: angka(m[2]) } : undefined;
};

function gayaDari(s: string): GayaTeks {
  const g: GayaTeks = {};
  const warna = /#([0-9a-f]{6})\b/i.exec(s);
  if (warna) g.warna = `#${warna[1].toLowerCase()}`;
  // Font yang dikenal + ukuran pt; bila ada kata "judul", font sesudahnya yang dipakai.
  const sebut = [...s.matchAll(/\b(cormorant(?:\s+garamond)?|inter)\b[^;,]*?(\d+)\s*pt/gi)].map((m) => ({
    i: m.index ?? 0, font: /^cormorant/i.test(m[1]) ? 'Cormorant Garamond' : 'Inter', ukuran: Number(m[2]),
  }));
  const judul = s.toLowerCase().indexOf('judul');
  const pilih = (judul >= 0 ? sebut.find((x) => x.i > judul) : undefined) ?? sebut[0];
  if (pilih) { g.font = pilih.font; g.ukuran = pilih.ukuran; }
  return g;
}

const KAMUS: Aturan[] = [
  { pola: /lumetri\s+hsl|hsl\s+secondary/i, hasil: () => [{ abaikan: 'HSL secondary belum ada; pakai Koreksi warna bila perlu.' }] },
  { pola: /lumetri\s*:?\s*preset\s*(?:['"‘’“”]([^'"‘’“”]+)['"‘’“”])?/i, hasil: (m) => [{ preset: m[1]?.trim() ?? null }] },
  { pola: /ken\s*burns/i, hasil: (_m, s) => [{ efek: /kiri|left/i.test(s) ? 'ken-burns-kiri' : 'ken-burns-kanan', nilai: skala(s) }] },
  { pola: /\bnoise\s*(\d+(?:[.,]\d+)?)\s*%?/i, hasil: (m) => [{ efek: 'grain', nilai: { kuat: Math.min(100, Math.round(angka(m[1]) * 3)) } }] },
  { pola: /^(?!.*ken\s*burns).*\bscale\s*\d/i, hasil: (_m, s) => [{ efek: 'zoom-pelan', nilai: skala(s) }] },
  { pola: /gaussian\s+blur|camera\s+blur|\bblur\s+\d/i, hasil: () => [{ efek: 'kabur' }] },
  { pola: /\bsaturation\s*(?:turun|naik|down|up)?\s*(?:ke|to|jadi)?\s*(\d+)\s*%?/i, hasil: (m) => [{ efek: 'koreksi-warna', nilai: { saturasi: Math.min(200, Number(m[1])) } }] },
  { pola: /lumetri\s*:?\s*vignette/i, hasil: (_m, s) => [{ efek: /kuat|strong|-\s*[2-9]|lebih/i.test(s) ? 'vignette-kuat' : 'vignette' }] },
  { pola: /\bguncang(?:an)?\s*:|camera\s+shake/i, hasil: (_m, s) => [{ efek: /kuat|keras|strong|hard/i.test(s) ? 'guncangan-kuat' : 'guncangan' }] },
  { pola: /^zoom\s+(?:ke|in|masuk|to)\b/i, hasil: () => [{ efek: 'zoom-pelan', titik: true }] },
  { pola: /\b(?:audio|suara)\s+asli\b/i, hasil: () => [{ abaikan: 'Suara klip diatur di panel klip (volume/bisu).' }] },
  { pola: /overlay\s+debu|dust\s+overlay/i, hasil: () => [{ efek: 'debu-goresan' }] },
  { pola: /\bspeed\s*\d|\bkecepatan\s*\d|slow\s*-?\s*mo/i, hasil: () => [{ abaikan: 'Kecepatan diatur di panel klip.' }] },
  { pola: /\bmute\b|\bbisu\b/i, hasil: () => [{ abaikan: 'Bisu diatur di panel klip.' }] },
  { pola: /\bopacity\b|\bfade\s+(in|out)\b/i, hasil: () => [{ abaikan: 'Muncul/hilang perlahan: ikut animasi teks, atau atur fade di panel klip.' }] },
  { pola: /\b(cormorant|inter)\b[^;]*\d+\s*pt|#[0-9a-f]{6}\b/i, hasil: (_m, s) => [{ gaya: gayaDari(s) }] },
  { pola: /latar\s+hitam|panel\s+.*layar|potongan\s+.*(ketukan|beat)|^\s*center\s*$|tracking\s+\d/i, hasil: () => [{ abaikan: 'Catatan tata letak.' }] },
];

function terjemahkan(p: string): HasilKamus[] | null {
  const hasil = KAMUS.flatMap((a) => {
    const m = a.pola.exec(p);
    return m ? a.hasil(m, p) : [];
  });
  // Gaya teks yang ditemukan lewat aturan font juga menangkap "latar hitam": cukup satu catatan.
  return hasil.length ? hasil : null;
}

const KAMUS_TRANSISI: [RegExp, string, Record<string, NilaiParam>?][] = [
  [/dip\s+to\s+black|fade\s+(?:to|from)\s+black|fade\s+(?:dari|ke)\s+hitam|celup\s+hitam/i, 'fade-hitam'],
  [/dip\s+to\s+white|fade\s+(?:to|from)\s+white|fade\s+(?:dari|ke)\s+putih|celup\s+putih/i, 'dip-warna', { warna: '#ffffff' }],
  [/cross\s*dissolve|film\s+dissolve|crossfade|\bdissolve\b/i, 'larut'],
  [/white\s+flash|\bflash\b/i, 'kilat-putih'],
];

function lamaTransisi(s: string, fps: number): number | undefined {
  const f = /(\d+)\s*(?:frame|fr|f)\b/i.exec(s);
  if (f) return Math.max(1, Number(f[1]));
  const d = /(\d+(?:[.,]\d+)?)\s*(?:dtk|detik|det|sec|s)\b/i.exec(s);
  return d ? Math.max(1, keFrame(angka(d[1]), fps)) : undefined;
}

function cocokkanTransisi(s: string, efek: DefEfek[], fps: number): Cocok | null {
  if (!s || /^(cut|potong|-|—|tidak ada|tanpa|none)\b/i.test(s.trim())) return null;
  const durasi = lamaTransisi(s, fps);
  for (const [pola, id, nilai] of KAMUS_TRANSISI) {
    const def = pola.test(s) ? efek.find((e) => e.id === id) : undefined;
    if (def) return { frasa: s, def, yakin: true, durasi, ...(nilai ? { nilai } : {}) };
  }
  const bersih = s.replace(/\(.*?\)/g, '').replace(/\d+(?:[.,]\d+)?\s*(?:frame|fr|f|dtk|detik|det|sec|s)\b/gi, '').trim();
  return { ...cocokkan(bersih || s, efek, ['transisi']), frasa: s, durasi };
}

const KUTIP = /["“”'‘’]([^"“”'‘’]+)["“”'‘’]/;

/** Teks dari kolom Visual: TEKS: "...", KARTU BAB: label '...' / judul '...', KARTU INFO: "...". */
function teksDariVisual(b: BarisShot): { isi: string; isiKecil: string; jenis: 'teks' | 'bab' | 'info' } | null {
  const v = b.visual;
  const awalan = /^\s*(teks|text|kartu\s+info|kartu\s+judul|info|kartu\s+bab|chapter)\s*:/i.exec(v)?.[1].toLowerCase();
  const jenis = (awalan ?? `${b.jenisVisual} ${v}`).toLowerCase();
  if (/kartu\s+bab|chapter/.test(jenis)) {
    const label = /label\s*:?\s*["“”'‘’]([^"“”'‘’]+)/i.exec(v)?.[1] ?? '';
    const judul = /judul\s*:?\s*["“”'‘’]([^"“”'‘’]+)/i.exec(v)?.[1] ?? v.replace(/^[^:]*:/, '').trim();
    return { isi: judul.trim(), isiKecil: label.trim(), jenis: 'bab' };
  }
  const m = /^\s*(teks|text|kartu\s+info|kartu\s+judul|info)\s*:\s*(.*)$/i.exec(v);
  if (!m && !/^\s*teks\s*$/i.test(b.jenisVisual)) return null;
  const isi = m ? (KUTIP.exec(m[2])?.[1] ?? m[2]) : (KUTIP.exec(v)?.[1] ?? v);
  return isi.trim() ? { isi: isi.trim(), isiKecil: '', jenis: m && /info/i.test(m[1]) ? 'info' : 'teks' } : null;
}

export const labelWaktu = (detik: number) => {
  const d = Math.round(detik * 10) / 10;
  const m = Math.floor(d / 60);
  const s = d - m * 60;
  return `${String(m).padStart(2, '0')}:${s < 10 ? '0' : ''}${Number.isInteger(s) ? s : s.toFixed(1)}`;
};

export function rencanakanShotlist(baris: BarisShot[], efek: DefEfek[], p: Proyek): RencanaShot[] {
  const video1 = p.klip.filter((k) => k.baris === 'video1').sort((a, b) => a.mulai - b.mulai);
  const dapat = (id: string) => efek.find((e) => e.id === id);
  const gayaBawaan = dapat(GAYA_TEKS_BAWAAN) ?? efek.find((e) => e.jenis === 'teks');
  const fontDikenal = [...FONT_BAWAAN_TEKS, ...(p.font ?? []).map((f) => f.keluarga)];
  let presetTerakhir: string | null = null;
  let kursor = 0; // detik, untuk baris yang hanya punya durasi
  return baris.map((b, i) => {
    const masalah: string[] = [];
    let siap = true;
    let mulai = 0;
    let durasi = keFrame(DURASI_AKHIR, p.fps);
    let label = `Baris ${b.nomor}`;
    const k = b.shot !== null ? video1[b.shot - 1] : undefined;
    if (b.mulai !== null) {
      const berikut = baris.slice(i + 1).find((x) => x.mulai !== null && x.mulai > b.mulai!)?.mulai ?? null;
      const akhir = b.akhir !== null && b.akhir > b.mulai ? b.akhir : b.durasi !== null ? b.mulai + b.durasi : (berikut ?? b.mulai + DURASI_AKHIR);
      mulai = keFrame(b.mulai, p.fps);
      durasi = Math.max(1, keFrame(akhir, p.fps) - mulai);
      label = b.akhir !== null ? `${labelWaktu(b.mulai)}–${labelWaktu(akhir)}` : labelWaktu(b.mulai);
      kursor = akhir;
    } else if (k) {
      label = `Shot ${b.shot}`;
      mulai = k.mulai;
      durasi = k.durasi;
    } else if (b.durasi !== null) {
      mulai = keFrame(kursor, p.fps);
      durasi = Math.max(1, keFrame(kursor + b.durasi, p.fps) - mulai);
      label = `${labelWaktu(kursor)}–${labelWaktu(kursor + b.durasi)}`;
      kursor += b.durasi;
    } else if (b.shot !== null) {
      siap = false;
      label = `Shot ${b.shot}`;
      masalah.push(`Shot ${b.shot}: klip ke-${b.shot} di Video 1 belum ada. Masukkan footage dulu atau tulis waktunya.`);
    } else {
      siap = false;
      masalah.push('Waktu tidak ada. Tulis waktu (mis. 00:05–00:08) atau nomor shot.');
    }

    const dariVisual = b.teks ? null : teksDariVisual(b);
    const adaTeks = !!(b.teks || dariVisual);
    const cocok: Cocok[] = [];
    let gaya: GayaTeks = {};
    for (const f of b.efek) {
      const kamus = terjemahkan(f);
      if (!kamus) {
        cocok.push(cocokkan(f, efek, ['efek', 'teks', 'transisi']));
        continue;
      }
      for (const h of kamus) {
        if ('abaikan' in h) cocok.push({ frasa: f, def: null, yakin: true, alasan: h.abaikan });
        else if ('gaya' in h) {
          gaya = { ...gaya, ...h.gaya };
          cocok.push({ frasa: f, def: null, yakin: true, alasan: adaTeks ? 'Gaya teks: dipakai untuk teks baris ini.' : 'Gaya teks, tapi baris ini tidak punya teks.' });
        } else if ('preset' in h) {
          const nama = h.preset ?? presetTerakhir;
          if (h.preset) presetTerakhir = h.preset;
          const c = nama ? cocokkan(nama, efek, ['efek']) : { frasa: f, def: null, yakin: false };
          cocok.push(c.def && c.yakin ? { ...c, frasa: f } : { frasa: f, def: dapat('koreksi-warna') ?? null, yakin: !nama });
        } else {
          const def = dapat(h.efek);
          // Scale/Opacity di baris teks adalah animasi teks, bukan zoom gambar.
          if (adaTeks && h.efek === 'zoom-pelan') cocok.push({ frasa: f, def: null, yakin: true, alasan: 'Animasi teks: ikut gaya teks.' });
          else if (h.titik && b.efek.some((x) => x !== f && /ken\s*burns|\bscale\s*\d/i.test(x)))
            cocok.push({ frasa: f, def: null, yakin: true, alasan: 'Ken Burns/Scale di baris ini sudah memperbesar gambar; arahkan titiknya lewat Crop bila perlu.' });
          else cocok.push({ frasa: f, def: def ?? null, yakin: !!def, ...(h.nilai ? { nilai: h.nilai } : {}) });
        }
      }
    }
    const gayaTeks = cocok.find((c) => c.def?.jenis === 'teks')?.def;
    let transisi = cocokkanTransisi(b.transisi, efek, p.fps);
    const transisiDiEfek = cocok.find((c) => c.def?.jenis === 'transisi');
    if (!transisi && transisiDiEfek) transisi = transisiDiEfek;
    if (gayaTeks && !adaTeks) masalah.push(`Gaya teks "${gayaTeks.nama}" tanpa isi: tulis teksnya di kolom Teks.`);

    let teks: TeksShot | null = null;
    const latarHitam = b.efek.some((f) => /latar\s+hitam/i.test(f));
    const isi = b.teks || dariVisual?.isi || '';
    if (isi && gayaBawaan) {
      const def = gayaTeks
        ?? (dariVisual?.jenis === 'bab' ? dapat('bab') : dariVisual ? dapat(latarHitam || dariVisual.jenis === 'info' ? 'kartu-hitam' : 'teks-dramatis') : undefined)
        ?? gayaBawaan;
      const nilai: Record<string, NilaiParam> = {};
      if (gaya.ukuran && def.parameter.some((x) => x.id === 'ukuran')) nilai.ukuran = gaya.ukuran;
      if (gaya.warna && def.parameter.some((x) => x.id === 'warna')) nilai.warna = gaya.warna;
      const font = gaya.font && fontDikenal.includes(gaya.font) ? gaya.font : undefined;
      teks = { isi, isiKecil: dariVisual?.isiKecil ?? '', def, ...(font ? { font } : {}), ...(Object.keys(nilai).length ? { nilai } : {}) };
    }
    return {
      nomor: b.nomor, label, mulai, durasi, masalah, siap, shot: b.shot, kode: b.kode, visual: b.visual,
      efek: cocok.filter((c) => !c.def || c.def.jenis === 'efek'),
      transisi,
      teks,
    };
  });
}

/** Semua baris jadi satu langkah urung. Yang tidak bisa dipasang (mis. transisi tanpa potongan klip) dilewati dan dicatat. */
/** Transisi yang tidak bisa dipasang: pesan null = belum ada sambungan dua klip di Video 1. */
export interface Dilewati {
  waktu: string;
  pesan: string | null;
}

export function perintahShotlist(rencana: RencanaShot[], dipakai?: Set<number>, o: { hanyaTransisi?: boolean } = {}): { perintah: Perintah; dilewati: Dilewati[] } {
  const dilewati: Dilewati[] = [];
  const perintah: Perintah = {
    nama: 'Pasang dari shotlist',
    jalankan: (p) => {
      dilewati.length = 0;
      let q = p;
      const baru = (sebelum: { id: string }[], sesudah: { id: string }[]) => sesudah.find((x) => !sebelum.some((y) => y.id === x.id));
      const atur = (id: string | undefined, ubah: Parameters<typeof aturBalok>[1]) => {
        if (id) q = aturBalok(id, ubah).jalankan(q);
      };
      // Efek warna/tekstur yang sama di shot bersambung: satu balok panjang (zoom/gerak tetap per shot).
      const sambung = new Map<string, { id: string; mulai: number; akhir: number }>();
      for (const r of rencana) {
        if (dipakai && !dipakai.has(r.nomor)) continue;
        if (!r.siap) continue;
        for (const c of r.efek) {
          if (!c.def || o.hanyaTransisi) continue;
          const kunci = `${c.def.id}|${JSON.stringify(c.nilai ?? {})}`;
          const bisaSambung = c.def.kelompok === 'warna' || c.def.kelompok === 'tekstur';
          const lanjut = bisaSambung ? sambung.get(kunci) : undefined;
          if (lanjut && lanjut.akhir === r.mulai) {
            lanjut.akhir = r.mulai + r.durasi;
            atur(lanjut.id, { durasi: lanjut.akhir - lanjut.mulai });
            continue;
          }
          const lama = q.efek;
          q = tambahEfek(c.def, r.mulai, r.durasi).jalankan(q);
          const id = baru(lama, q.efek)?.id;
          if (c.nilai) atur(id, { nilai: c.nilai });
          if (bisaSambung && id) sambung.set(kunci, { id, mulai: r.mulai, akhir: r.mulai + r.durasi });
        }
        if (r.teks && !o.hanyaTransisi) {
          const lama = q.teks;
          q = tambahTeks(r.teks.def, r.mulai, r.durasi, r.teks.isi, r.teks.isiKecil).jalankan(q);
          atur(baru(lama, q.teks)?.id, { ...(r.teks.nilai ? { nilai: r.teks.nilai } : {}), ...(r.teks.font ? { font: r.teks.font } : {}) });
        }
        if (r.transisi?.def) {
          if (r.mulai === 0) {
            dilewati.push({ waktu: r.label.split('–')[0], pesan: 'awal video, tidak ada klip sebelumnya untuk disambung' });
            continue;
          }
          const potong = potonganTerdekat(q, 'video1', r.mulai, keFrame(JARAK_POTONGAN, q.fps));
          if (potong === null) {
            dilewati.push({ waktu: r.label.split('–')[0], pesan: null });
            continue;
          }
          try {
            q = tambahTransisi(r.transisi.def, 'video1', potong).jalankan(q);
            const t = q.transisi.find((x) => x.baris === 'video1' && x.potonganDi === potong)!;
            const kiri = q.klip.find((k) => k.baris === 'video1' && k.mulai + k.durasi === potong);
            const kanan = q.klip.find((k) => k.baris === 'video1' && k.mulai === potong);
            const batas = Math.min(kiri?.durasi ?? Infinity, kanan?.durasi ?? Infinity);
            atur(t.id, {
              ...(r.transisi.nilai ? { nilai: r.transisi.nilai } : {}),
              ...(r.transisi.durasi ? { durasi: Math.max(1, Math.min(r.transisi.durasi, batas)) } : {}),
            });
          } catch (e) {
            dilewati.push({ waktu: r.label.split('–')[0], pesan: e instanceof Error ? e.message : String(e) });
          }
        }
      }
      return q;
    },
  };
  return { perintah, dilewati };
}

/** Ringkasan transisi yang dilewati, singkat. */
export function ringkasDilewati(dilewati: Dilewati[]): string {
  const tanpa = dilewati.filter((d) => d.pesan === null).map((d) => d.waktu);
  const bagian: string[] = [];
  if (tanpa.length)
    bagian.push(`${tanpa.length} transisi dilewati karena belum ada sambungan dua klip di Video 1 (${tanpa.slice(0, 5).join(', ')}${tanpa.length > 5 ? ', …' : ''}). Masukkan footage dulu, lalu buka Shotlist lagi dan pilih "Hanya transisi".`);
  for (const d of dilewati) if (d.pesan) bagian.push(`${d.waktu}: ${d.pesan}`);
  return bagian.join(' ');
}
