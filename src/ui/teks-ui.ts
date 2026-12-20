// Semua label antarmuka di satu tempat (Bahasa Indonesia sehari-hari).
import type { Campur, JenisBahan, Paskan } from '../inti/model';

export const IKON_JENIS: Record<JenisBahan, string> = { video: '🎬', foto: '🖼', audio: '🎙' };

export const LABEL_PASKAN: Record<Paskan, string> = { isi: 'Isi penuh', 'muat-blur': 'Utuh + latar blur', 'muat-hitam': 'Utuh + latar hitam' };

export const LABEL_CAMPUR: Record<Campur, string> = {
  normal: 'Normal', screen: 'Terang (screen)', overlay: 'Kontras (overlay)', multiply: 'Gelap (multiply)', tambah: 'Tambah cahaya',
};

/** Daftar pintasan keyboard (ditampilkan lewat ? atau F1). */
/** Daftar pintasan keyboard (ditampilkan lewat ? atau tombol ⌨). Huruf dari kata Indonesia; cocok untuk keyboard 60 %. */
export const PINTASAN: [string, string][] = [
  ['Spasi', 'Putar / jeda'],
  ['P', 'Potong klip di playhead'],
  ['H atau Backspace', 'Hapus yang dipilih'],
  ['Shift+H', 'Hapus lalu rapatkan klip sesudahnya'],
  ['Ctrl+C / Ctrl+V', 'Salin / tempel di playhead'],
  ['Ctrl+Shift+C / Ctrl+Shift+V', 'Salin efek klip / tempel efek ke klip terpilih'],
  ['Ctrl + roda di pratinjau', 'Zoom gambar klip terpilih di titik kursor (seret gambar untuk menggeser)'],
  ['D', 'Duplikat yang dipilih'],
  ['A', 'Pangkas awal yang dipilih sampai playhead'],
  ['U', 'Pangkas ujung yang dipilih sampai playhead'],
  ['B', 'Bisukan / bunyikan klip terpilih'],
  ['T', 'Crop (potong tepi) klip terpilih'],
  ['G', 'Ganti file klip terpilih'],
  ['R', 'Rapat nyala / mati (tutup celah Video 1)'],
  [', / .', 'Mundur / maju 1 frame'],
  ['Shift + , / .', 'Mundur / maju 1 detik'],
  ['[ / ]', 'Ke awal / akhir video'],
  ['N', 'Pasang / hapus penanda di playhead'],
  ['Shift + [ / ]', 'Ke penanda sebelumnya / berikutnya'],
  ['F', 'Simpan frame sebagai gambar (foto)'],
  ['= / -', 'Perbesar / perkecil timeline'],
  ['Ctrl+K', 'Ketik efek'],
  ['Ctrl+G', 'Galeri efek'],
  ['Ctrl+S', 'Simpan'],
  ['Ctrl+Shift+S', 'Simpan dengan nama lain'],
  ['Ctrl+E', 'Ekspor MP4'],
  ['Ctrl+Z', 'Urungkan'],
  ['Ctrl+Y', 'Ulangi'],
  ['?', 'Daftar pintasan ini'],
  ['Ctrl + seret bahan ke klip', 'Ganti file klip itu'],
  ['Seret bahan/klip ke gambar pengganti', 'Isi shot itu (panjang mengikuti shot)'],
  ['Alt + seret klip', 'Geser isi footage (posisi dan panjang tetap)'],
];

export const T = {
  masukkanFile: '＋ Masukkan file',
  tambahBaris: '＋ Baris ▾',
  barisVideo: '＋ Baris video',
  barisSuara: '＋ Baris suara',
  barisEfek: '＋ Baris efek',
  ketikEfek: 'Ketik efek…',
  galeri: 'Galeri efek',
  urungkan: '↶ Urungkan (Ctrl+Z)',
  ulangi: '↷ Ulangi (Ctrl+Y)',
  simpan: 'Simpan (Ctrl+S)',
  ekspor: 'Ekspor MP4',
  potong: '✂ Potong (P)',
  hapus: '🗑 Hapus (H)',
  rapat: '🧲 Rapat (R)',
  main: '▶ Putar (Spasi)',
  jeda: '⏸ Jeda (Spasi)',
  bahanKosong: 'Belum ada bahan. Klik "Masukkan file" atau seret file ke jendela ini.',
  pilihSesuatu: 'Pilih klip, efek, atau teks di timeline untuk mengatur.',
  teksBawaan: 'Tulis teks di sini',
} as const;

export const FILTER_MEDIA = [
  { nama: 'Video, foto, dan suara', ekstensi: ['mp4', 'mov', 'm4v', 'mkv', 'webm', 'avi', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'] },
  { nama: 'Efek ARRthistic dan LUT warna', ekstensi: ['efek', 'cube'] },
];
export const FILTER_FONT = [{ nama: 'Font (TrueType, OpenType, WOFF)', ekstensi: ['ttf', 'otf', 'woff', 'woff2'] }];
export const FILTER_SHOTLIST = [{ nama: 'Shotlist (Excel, CSV, teks)', ekstensi: ['xlsx', 'csv', 'tsv', 'txt'] }];
export const FILTER_PROYEK = [{ nama: 'Proyek ARRthistic', ekstensi: ['arrt'] }];
