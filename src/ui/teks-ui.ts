// Semua label antarmuka di satu tempat (Bahasa Indonesia sehari-hari).
import type { Baris, Campur, JenisBahan, Paskan } from '../inti/model';

export const LABEL_BARIS: Record<Baris, string> = {
  teks: 'Teks', efek: 'Efek', overlay: 'Overlay', video2: 'Video 2', video1: 'Video 1', musik: 'Musik', narasi: 'Narasi',
};

export const IKON_JENIS: Record<JenisBahan, string> = { video: '🎬', foto: '🖼', audio: '🎙' };

export const LABEL_PASKAN: Record<Paskan, string> = { isi: 'Isi penuh', 'muat-blur': 'Utuh + latar blur', 'muat-hitam': 'Utuh + latar hitam' };

export const LABEL_CAMPUR: Record<Campur, string> = {
  normal: 'Normal', screen: 'Terang (screen)', overlay: 'Kontras (overlay)', multiply: 'Gelap (multiply)', tambah: 'Tambah cahaya',
};

export const T = {
  masukkanFile: '＋ Masukkan file',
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
