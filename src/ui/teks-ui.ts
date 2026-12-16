// Semua label antarmuka di satu tempat (Bahasa Indonesia sehari-hari).
import type { Campur, JenisBahan, Paskan } from '../inti/model';

export const IKON_JENIS: Record<JenisBahan, string> = { video: '🎬', foto: '🖼', audio: '🎙' };

export const LABEL_PASKAN: Record<Paskan, string> = { isi: 'Isi penuh', 'muat-blur': 'Utuh + latar blur', 'muat-hitam': 'Utuh + latar hitam' };

export const LABEL_CAMPUR: Record<Campur, string> = {
  normal: 'Normal', screen: 'Terang (screen)', overlay: 'Kontras (overlay)', multiply: 'Gelap (multiply)', tambah: 'Tambah cahaya',
};

/** Daftar pintasan keyboard (ditampilkan lewat ? atau F1). */
export const PINTASAN: [string, string][] = [
  ['Spasi', 'Putar / jeda'],
  ['S atau Ctrl+B', 'Potong klip di playhead'],
  ['Delete', 'Hapus yang dipilih'],
  ['Q', 'Pangkas awal yang dipilih sampai playhead'],
  ['W', 'Pangkas akhir yang dipilih sampai playhead'],
  ['M', 'Bisukan / bunyikan klip terpilih'],
  ['C', 'Atur crop klip terpilih'],
  ['R', 'Ganti file klip terpilih'],
  ['Ctrl + seret bahan ke klip', 'Ganti file klip itu'],
  ['← / →', 'Mundur / maju 1 frame'],
  ['Shift + ← / →', 'Mundur / maju 1 detik'],
  ['Home / End', 'Ke awal / akhir video'],
  ['= / -', 'Perbesar / perkecil timeline'],
  ['Ctrl+F', 'Ketik efek'],
  ['Ctrl+G', 'Galeri efek'],
  ['Ctrl+Z', 'Urungkan'],
  ['Ctrl+Y', 'Ulangi'],
  ['Ctrl+S', 'Simpan'],
  ['Ctrl+Shift+S', 'Simpan sebagai'],
  ['Ctrl+E', 'Ekspor MP4'],
  ['? atau F1', 'Daftar pintasan ini'],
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
  potong: '✂ Potong (S)',
  hapus: '🗑 Hapus (Del)',
  rapat: '🧲 Rapat',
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
export const FILTER_PROYEK = [{ nama: 'Proyek ARRthistic', ekstensi: ['arrt'] }];
