// Jembatan ke backend Rust (Tauri). Diperluas di tugas berikutnya; tes memakai implementasi palsu.
import { invoke } from '@tauri-apps/api/core';

export interface HasilSidecar {
  kode: number;
  stdout: string;
  stderr: string;
}

export interface Backend {
  jalankanSidecar(nama: 'ffmpeg' | 'ffprobe', args: string[]): Promise<HasilSidecar>;
}

export const backendTauri: Backend = {
  jalankanSidecar: (nama, args) => invoke<HasilSidecar>('jalankan_sidecar', { nama, args }),
};

export function adaTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}
