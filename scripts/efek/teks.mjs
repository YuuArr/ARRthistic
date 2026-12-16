import { angka, efek, warna } from './bantu.mjs';

const SERIF = 'Cormorant Garamond';
const SANS = 'Inter';

/** Gaya teks: warna & ukuran selalu bisa diubah; latar hanya bila gaya punya latar. */
const gaya = (id, nama, sinonim, teks) => efek({
  id, nama, sinonim, kelompok: 'teks', jenis: 'teks',
  parameter: [
    warna('warna', 'Warna', teks.warna),
    angka('ukuran', 'Ukuran', 24, 200, teks.ukuran, { satuan: 'pt' }),
    ...(teks.latar ? [warna('latar', 'Warna latar', teks.latar)] : []),
  ],
  teks: { latar: null, ...teks },
});

export default [
  gaya('teks-dramatis', 'Teks dramatis', ['judul dramatis', 'kutipan', 'teks tengah', 'dramatic text'],
    { tata: 'tengah', animasi: 'muncul', font: SERIF, berat: 600, ukuran: 72, warna: '#f3e3c3' }),
  gaya('teks-ketik', 'Teks mesin ketik', ['typewriter', 'ketik', 'mengetik', 'huruf satu-satu'],
    { tata: 'tengah', animasi: 'ketik', font: SANS, berat: 400, ukuran: 56, warna: '#ffffff' }),
  gaya('teks-pantul', 'Teks memantul', ['bounce', 'pantul', 'meloncat', 'pop up'],
    { tata: 'tengah', animasi: 'pantul', font: SANS, berat: 600, ukuran: 64, warna: '#ffd84a' }),
  gaya('teks-naik', 'Teks naik pelan', ['slide up', 'naik', 'muncul naik', 'geser naik'],
    { tata: 'tengah', animasi: 'geser-naik', font: SERIF, berat: 600, ukuran: 68, warna: '#ffffff' }),
  gaya('teks-perbesar', 'Teks membesar', ['zoom text', 'membesar', 'scale up', 'teks zoom'],
    { tata: 'tengah', animasi: 'perbesar', font: SANS, berat: 600, ukuran: 60, warna: '#ffffff' }),
  gaya('teks-horor', 'Teks horor berkedip', ['horror text', 'seram', 'kedip', 'mistis'],
    { tata: 'tengah', animasi: 'kedip', font: SERIF, berat: 600, ukuran: 70, warna: '#d8d0c0' }),
  gaya('kartu-hitam', 'Kartu judul hitam', ['title card', 'layar hitam', 'kartu judul', 'black card'],
    { tata: 'tengah', animasi: 'muncul', font: SERIF, berat: 600, ukuran: 72, warna: '#f3e3c3', latar: '#000000' }),
  gaya('kartu-krem', 'Kartu krem ketik', ['cream card', 'kartu krem', 'catatan', 'surat'],
    { tata: 'tengah', animasi: 'ketik', font: SERIF, berat: 600, ukuran: 64, warna: '#2a2018', latar: '#f3e3c3' }),
  gaya('judul-besar', 'Judul besar', ['big title', 'judul', 'headline', 'judul video'],
    { tata: 'judul', animasi: 'perbesar', font: SERIF, berat: 600, ukuran: 80, warna: '#ffffff' }),
  gaya('judul-pantul', 'Judul memantul', ['bouncy title', 'judul pop', 'judul lucu', 'judul ceria'],
    { tata: 'judul', animasi: 'pantul', font: SANS, berat: 600, ukuran: 70, warna: '#ffffff' }),
  gaya('judul-kedip', 'Judul berkedip', ['glitch title', 'judul kedip', 'judul tegang', 'flicker title'],
    { tata: 'judul', animasi: 'kedip', font: SANS, berat: 600, ukuran: 64, warna: '#ff4a4a' }),
  gaya('bab', 'Pembuka bab', ['chapter', 'bab', 'babak', 'bagian'],
    { tata: 'bab', animasi: 'muncul', font: SERIF, berat: 600, ukuran: 72, warna: '#f3e3c3' }),
  gaya('bab-naik', 'Bab modern', ['chapter modern', 'bagian baru', 'sesi', 'episode'],
    { tata: 'bab', animasi: 'geser-naik', font: SANS, berat: 600, ukuran: 64, warna: '#ffffff' }),
  gaya('lower-third', 'Nama dan jabatan', ['lower third', 'nama', 'keterangan narasumber', 'label nama'],
    { tata: 'lower-third', animasi: 'geser-naik', font: SANS, berat: 600, ukuran: 60, warna: '#ffffff' }),
  gaya('lower-third-terang', 'Nama di kotak terang', ['lower third terang', 'label terang', 'nama krem', 'keterangan'],
    { tata: 'lower-third', animasi: 'muncul', font: SANS, berat: 600, ukuran: 60, warna: '#1a1a1a', latar: '#f3e3c3' }),
  gaya('keterangan-bawah', 'Keterangan bawah', ['caption', 'subtitle', 'teks bawah', 'keterangan'],
    { tata: 'bawah-kiri', animasi: 'muncul', font: SANS, berat: 600, ukuran: 56, warna: '#ffffff' }),
  gaya('keterangan-ketik', 'Keterangan diketik', ['caption ketik', 'lokasi', 'tanggal', 'typewriter caption'],
    { tata: 'bawah-kiri', animasi: 'ketik', font: SANS, berat: 400, ukuran: 52, warna: '#ffffff' }),
];
