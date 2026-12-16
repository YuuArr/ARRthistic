# Format berkas `.efek`

Berkas `.efek` adalah JSON biasa (UTF-8, paling besar 256 KB). Isinya tidak boleh berupa JavaScript. Satu berkas berisi satu efek dengan salah satu dari empat bentuk:

| Bentuk | Bidang yang diisi | Contoh |
|---|---|---|
| Shader | `shader` (GLSL ES 3.0) | zoom, grain, transisi |
| LUT warna | `shader` + `lut` (isi berkas `.cube`) | tampilan warna |
| Resep | `resep` (daftar efek lain) | kabur = kabur mendatar + kabur tegak |
| Gaya teks | `teks` | judul, lower-third |

Berkas `.cube` biasa juga bisa dipasang langsung. ARRthistic membungkusnya menjadi efek warna dengan penggeser Kekuatan.

## Bidang utama

```json
{
  "format": 1,
  "id": "zoom-pelan-saya",
  "versi": 1,
  "nama": "Zoom pelan saya",
  "sinonim": ["slow zoom", "zoom halus"],
  "kelompok": "gerak",
  "jenis": "efek",
  "parameter": [],
  "shader": "…",
  "resep": null,
  "teks": null
}
```

| Bidang | Aturan |
|---|---|
| `format` | selalu `1` |
| `id` | huruf kecil, angka, tanda minus; 2–40 karakter. Tidak boleh sama dengan efek bawaan |
| `versi` | bilangan bulat ≥ 1. Naikkan bila isi efek berubah |
| `nama` | 1–40 karakter, tampil di galeri |
| `sinonim` | kata lain untuk pencarian (Indonesia atau Inggris) |
| `kelompok` | `gerak`, `warna`, `tekstur`, `fokus`, `transisi`, `teks` |
| `jenis` | `efek`, `transisi`, atau `teks` |
| `parameter` | paling banyak 12 |
| `shader`, `resep`, `teks` | tepat satu yang diisi, sisanya `null` |
| `lut` | opsional, isi berkas `.cube` (hanya bersama `shader`) |

Bidang lain yang tidak dikenal membuat berkas ditolak.

## Parameter

```json
{ "id": "zoomAkhir", "label": "Zoom akhir", "tipe": "angka", "min": 100, "maks": 200, "bawaan": 112, "satuan": "%", "animasi": true }
```

| Bidang | Aturan |
|---|---|
| `id` | diawali huruf kecil, lalu huruf/angka, tanpa spasi (maks 21 karakter) |
| `label` | teks di panel Pengaturan |
| `tipe` | `angka`, `pilihan`, `titik`, `warna`, `teks` |
| `min`, `maks`, `langkah`, `satuan` | untuk `angka` |
| `pilihan` | untuk `pilihan`, minimal 2 teks |
| `bawaan` | nilai awal, harus sesuai tipe dan batas |
| `animasi` | `true` bila nilai boleh bergerak dari awal ke akhir balok |

Nilai yang bergerak ditulis sebagai `{ "awal": 0, "akhir": 15, "easing": "masuk" }`. Easing: `linear`, `halus`, `masuk`, `keluar`.

## Shader

Shader adalah fragment shader GLSL ES 3.0 dan harus berisi `void main`. Gambar keluar ditulis ke `out vec4 warna`.

```glsl
#version 300 es
precision highp float;
in vec2 v_uv;            // 0..1, (0,0) = kiri bawah
out vec4 warna;
uniform sampler2D u_sumber;   // gambar di bawah efek
uniform vec2 u_resolusi;      // ukuran keluaran dalam piksel
uniform float u_progres;      // 0 di frame pertama balok, 1 di frame terakhir
uniform float u_waktu;        // detik sejak awal balok
uniform float u_seed;         // angka acak tetap per balok
uniform float u_zoomAkhir;    // parameter: u_ + id
void main() {
  float z = mix(1.0, u_zoomAkhir / 100.0, u_progres);
  warna = texture(u_sumber, (v_uv - 0.5) / z + 0.5);
}
```

Cara parameter dikirim ke shader:

| Tipe | Uniform | Isi |
|---|---|---|
| `angka` | `float` | nilai apa adanya |
| `pilihan` | `float` | urutan pilihan (0, 1, 2, …) |
| `titik` | `vec2` | (x, 1 − y), sudah dalam koordinat `v_uv` |
| `warna` | `vec3` | RGB 0..1 |
| `teks` | — | tidak dikirim ke shader |

**Transisi** (`jenis: "transisi"`) juga menerima `uniform sampler2D u_tujuan` (klip kanan). Aturannya: `u_progres = 0` harus sama persis dengan `u_sumber`, dan `u_progres = 1` sama persis dengan `u_tujuan`.

**Efek LUT** menerima `uniform sampler3D u_lut` dan `uniform float u_lutUkuran`. Tambahkan `precision highp sampler3D;`.

Saran:

- Tekstur memakai `CLAMP_TO_EDGE`. Untuk efek gerak, jaga koordinat tetap di dalam 0..1 agar tepi tidak meregang.
- Ukuran dalam piksel sebaiknya mengacu sisi pendek 1080: `min(u_resolusi.x, u_resolusi.y) / 1080.0`. Pratinjau berukuran separuh, jadi efek tampak sama.
- Untuk acak, pakai `u_seed` dan nomor frame (`floor(u_waktu * 24.0)`), bukan nilai yang berubah setiap kali digambar. Pratinjau dan ekspor jadi sama persis.

Shader dikompilasi saat dipasang. Bila gagal, efek ditolak dengan pesan dari compiler.

## Resep

```json
"resep": [
  { "efekId": "kabur-mendatar", "nilai": { "radius": 14 } },
  { "efekId": "kabur-tegak",    "nilai": { "radius": { "awal": 0, "akhir": 14, "easing": "masuk" } } }
]
```

Efek dijalankan berurutan. Nilai yang tidak ditulis memakai bawaan efek tersebut. Resep boleh berisi resep lain, paling dalam 3 lapis. Setiap `efekId` harus sudah ada.

## Gaya teks

```json
"teks": {
  "tata": "lower-third",
  "animasi": "geser-naik",
  "font": "Inter",
  "berat": 600,
  "ukuran": 60,
  "warna": "#ffffff",
  "latar": null
}
```

| Bidang | Nilai |
|---|---|
| `tata` | `tengah`, `bawah-kiri`, `lower-third`, `judul`, `bab` |
| `animasi` | `muncul`, `ketik`, `pantul`, `geser-naik`, `perbesar`, `kedip` |
| `font` | `Inter` atau `Cormorant Garamond` (terpasang bersama aplikasi) |
| `berat` | ketebalan, mis. 400 atau 600 |
| `ukuran` | dalam pt, mengacu sisi pendek 1080 px |
| `warna` | `#rrggbb` |
| `latar` | `#rrggbb` untuk layar penuh berwarna (atau kotak pada `lower-third`), atau `null` |

Parameter dengan id `warna`, `ukuran`, dan `latar` mengganti nilai gaya ini dari panel Pengaturan.

## Memasang

Seret berkas ke jendela ARRthistic, atau pilih lewat **＋ Masukkan file**. Efek muncul di galeri, tab **Efek saya**, dan disimpan di `%APPDATA%\ARRthistic\efek`.

Contoh lengkap: lihat berkas di folder [`efek/`](../efek) pada repositori ini. Semuanya dibuat oleh `node scripts/buat-efek.mjs` dari `scripts/efek/*.mjs`.
