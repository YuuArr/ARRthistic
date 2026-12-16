# Arsitektur

ARRthistic adalah aplikasi Tauri 2. Hampir semua logika ada di WebView (Svelte 5 + TypeScript). Rust hanya mengurus berkas, folder aplikasi, dan menjalankan FFmpeg.

## Peta modul

| Folder | Isi | Murni? |
|---|---|---|
| `src/inti/` | model proyek, perintah + urungkan/ulangi, waktu, interpolasi nilai, simpan/pemulihan | ya (tanpa DOM, diuji di Node) |
| `src/efek/` | format `.efek`, validasi, pustaka, resep, LUT `.cube`, pencarian, pemasangan, pratinjau galeri | sebagian besar |
| `src/render/` | rencana frame, penggambar WebGL2, compositor, teks Canvas2D, animasi teks, pemutar, sumber pratinjau | `rencana.ts`, `teks.ts` (tata letak), `animasi-teks.ts` murni |
| `src/media/` | argumen FFmpeg, probe, antrean impor (normalisasi + proxy) | ya |
| `src/ekspor/` | alur ekspor (`ekspor.ts`, alat disuntik) dan alat nyata (mediabunny) | `ekspor.ts` diuji dengan alat palsu |
| `src/ui/` | komponen Svelte, kelas `Editor` (status aplikasi), aturan seret-lepas | — |
| `src/cek/` | cek kemampuan laptop | — |
| `src/backend.ts` | antarmuka ke Tauri; `backend-palsu.ts` untuk tes di browser | — |
| `src-tauri/src/` | perintah Tauri: simpan atomik, folder efek, cache proxy, tulis bertahap, sidecar FFmpeg | diuji `cargo test` |
| `scripts/efek/` | generator efek bawaan → `efek/<kelompok>/<id>.efek` (hasilnya di-commit) | — |

## Model dan perintah

`Proyek` berisi bahan, klip (Video 1, Video 2, Overlay, Musik, Narasi, serta baris tambahan Video 3–8 dan Suara 1–6), balok efek, balok teks, transisi, dan baris yang dimatikan. Daftar `baris` (opsional) menyimpan urutan baris bila ada baris tambahan; proyek lama tanpa daftar ini memakai tujuh baris tetap. `rencanaFrame` membaca baris dari bawah ke atas, jadi balok di baris efek tambahan (Efek 2–7) hanya mengenai baris di bawahnya. Waktu disimpan dalam **frame** (bilangan bulat) agar tidak ada galat pembulatan.

Setiap ubahan adalah `Perintah`: fungsi murni `Proyek → Proyek`. `Riwayat` menyimpan keadaan sebelum dan sesudah, sehingga urungkan/ulangi hanya menukar keadaan. Beberapa perintah bisa digabung jadi satu langkah (`gabung`), misalnya menggeser banyak item sekaligus. Ubahan di luar kendali pengguna (proxy selesai, bahan disambung ulang) diterapkan ke semua langkah riwayat dengan `perbaruiSemua`.

## Menggambar satu frame

```
rencanaFrame(proyek, frame)        ← murni: daftar lapisan bawah → atas
  Video 1 (+ transisi) → Video 2 → Overlay → Efek → Teks
gambarFrame(penggambar, …)         ← WebGL2
```

1. **Rencana** (`render/rencana.ts`) memilih klip yang tampil, menghitung detik sumber (kecepatan, potongan), dan kemajuan setiap balok efek (`0` di frame pertama, `1` di frame terakhir).
2. **Compositor** (`render/compositor.ts`) menggambar tiap lapisan ke tekstur. Klip dipaskan (isi / utuh + blur / utuh + hitam) lalu dicampur (normal, screen, overlay, multiply, tambah).
3. **Efek** bekerja seperti kaca di atas hasil gabungan di bawahnya. Resep dijabarkan jadi beberapa shader berurutan (paling dalam 3 lapis). Nilai parameter bisa bergerak dari awal ke akhir dengan easing.
4. **Teks** ditata di Canvas2D (ukuran mengacu sisi pendek 1080 px), lalu diunggah sebagai tekstur.

Shader menerima uniform tetap: `u_sumber`, `u_tujuan` (transisi), `u_resolusi`, `u_progres`, `u_waktu`, `u_seed`, dan `u_<parameter>`. Rincian di [format-efek.md](format-efek.md).

## Pratinjau dan ekspor

| | Pratinjau | Ekspor |
|---|---|---|
| Ukuran | sisi pendek 540 px | 1080 × 1920 atau 1920 × 1080 |
| Sumber video | salinan kecil (proxy) 540p H.264 di `<video>` | berkas asli, decode WebCodecs (mediabunny) |
| Jam | jam nyata; frame dilewati bila lambat, suara tetap sinkron | setiap frame digambar |
| Suara | `<audio>` berkas asli | dicampur FFmpeg (volume, fade, kecepatan) |
| Keluaran | kanvas | H.264 (WebCodecs) → MP4 fragmented, ditulis bertahap ke disk → FFmpeg menggabung dengan AAC |

Keduanya memakai `gambarFrame` yang sama, jadi efek terlihat sama.

## Impor

`media/impor.ts` menjalankan antrean:

1. `ffprobe` segera, agar bahan langsung bisa ditaruh di timeline.
2. **Normalisasi** bila format tidak bisa diputar WebView2 (mis. HEVC di laptop tanpa decoder HEVC, atau wadah seperti MKV/AVI).
3. **Proxy** 540p dengan encoder terbaik yang ada: `h264_qsv` (Intel), `h264_mf` (Windows), atau `libopenh264`.

Hasil disimpan di `%LOCALAPPDATA%\ARRthistic\proxy` dan dibuat ulang bila cache dibersihkan.

## Simpan dan pemulihan

- Berkas proyek `.arrt` adalah JSON. Path bahan disimpan relatif terhadap folder proyek bila bisa.
- Rust menulis secara atomik (berkas sementara, lalu ganti nama), jadi berkas tidak pernah setengah tertulis.
- `PenyimpanOtomatis` menulis 2 detik setelah perubahan terakhir: ke berkas proyek (bila sudah punya path) dan ke salinan pemulihan di `%APPDATA%\ARRthistic`.
- Saat dibuka, salinan pemulihan ditawarkan hanya bila isinya sah dan berbeda dari berkas proyek.

## Efek pengguna

Efek pengguna disimpan di `%APPDATA%\ARRthistic\efek`. Saat dipasang, berkas divalidasi, id tidak boleh sama dengan efek bawaan, resep harus merujuk efek yang ada, dan shader dikompilasi dulu. Rust menolak id yang berisi path.

## Tes

| Lapisan | Alat | Contoh |
|---|---|---|
| Logika murni | Vitest (Node) | perintah timeline, rencana frame, validasi `.efek`, pencarian, simpan, alur ekspor dengan alat palsu |
| Render | Playwright + SwiftShader | semua efek bawaan dirender di progres 0 / 0,5 / 1; golden test zoom, tepi, grain, transisi, teks |
| UI | Playwright, backend palsu | impor, seret-lepas, trim, galeri, pemulihan, ekspor |
| Rust | `cargo test` | simpan atomik, folder efek, cache, tulis bertahap, nama sidecar |

CI (GitHub Actions) menjalankan semuanya di Ubuntu, lalu membangun installer NSIS di Windows.
