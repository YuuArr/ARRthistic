# Panduan ARRthistic

ARRthistic adalah editor video ringan untuk Windows. Panduan ini menjelaskan cara memakainya dari awal sampai video jadi.

## 1. Memasang

1. Unduh `ARRthistic_…_x64-setup.exe` dari halaman Releases.
2. Saat dibuka, Windows menampilkan "Windows protected your PC". Klik **More info**, lalu **Run anyway**. Peringatan ini muncul karena installer belum ditandatangani, bukan karena berbahaya.
3. Ikuti langkah installer. Bila Windows belum punya WebView2, installer mengunduhnya otomatis.

## 2. Membuat proyek

![Layar awal](gambar/awal.png)

1. Klik kartu **Proyek baru**.
2. Isi nama video, lalu klik kartu bentuk layar: **Tegak 9:16** (Shorts, Reels, TikTok) atau **Mendatar 16:9** (YouTube biasa).
3. Pilih kecepatan gambar: 24, 25, atau 30 fps. Bila ragu, pilih 30.
4. Klik **Buat proyek**.

Untuk membuka proyek lama, klik **Buka proyek** lalu pilih berkas `.arrt`.

Proyek yang sudah pernah disimpan atau dibuka muncul di **Proyek terakhir** (paling banyak 6). Klik namanya untuk langsung membukanya. Tombol ✕ di sebelahnya hanya menghapus dari daftar; berkasnya tidak ikut terhapus. Bila berkas sudah dipindah atau dihapus, akan muncul pesan galat; hapus saja dari daftar lalu buka lewat **Buka proyek**.

## 3. Memasukkan bahan

![Layar editor](gambar/editor.png)

- Klik **＋ Masukkan file**, atau seret file dari Explorer ke jendela.
- Video, foto, dan suara muncul di panel **Bahan** (kiri).
- Video dari HP disiapkan dulu di latar (membuat salinan kecil agar pratinjau lancar). Selama itu bahan sudah bisa dipakai.
- Video HDR dari HP (misalnya Samsung dengan HDR10+ nyala) otomatis diubah ke warna biasa (SDR) saat disiapkan, supaya warnanya tidak pucat atau gelap di hasil akhir.
- Bahan dikelompokkan: **Video**, **Gambar**, **Suara**, dan **Gambar pengganti shot** (dari shotlist, terlipat). Klik judul kelompok untuk melipat atau membukanya.
- **Menghapus bahan:** arahkan kursor ke bahan, klik **✕**. Bila bahan masih dipakai di timeline, muncul pertanyaan "Dipakai di N klip. Hapus bahan dan klipnya?". **Ctrl+Z** mengembalikan bahan beserta klipnya.

### Layar hitam dan warna solid

Klik **+ Warna solid** di kanan atas panel Bahan, lalu pilih **Hitam**, **Putih**, **Krem** (#F3E3C3), atau warna lain lewat kotak warna dan **Tambah**. Warna itu jadi bahan foto seukuran proyek. Seret ke baris video mana saja, berapa kali pun: misalnya layar hitam di Video 1 sebelum kartu teks, atau latar krem di Video 2. Panjangnya bisa ditarik seperti foto biasa. Warna yang sama tidak dibuat dua kali.

## 4. Menyusun timeline

Proyek baru punya tujuh baris, dari atas ke bawah:

| Baris | Isi |
|---|---|
| Teks | tulisan di layar |
| Efek | efek yang mengenai semua yang ada di bawahnya |
| Overlay | gambar atau video di atas video utama |
| Video 2 | video lapis kedua |
| Video 1 | video utama |
| Musik | lagu latar |
| Narasi | suara narasi |

- **Menaruh bahan:** seret dari panel Bahan ke baris. Di Video 1, klip baru otomatis menempel di ujung klip terakhir.
  - Tahan **Shift** saat melepas: masuk ke Video 2.
  - Tahan **Alt** saat melepas: masuk ke Overlay.
- **Menggeser:** seret klip ke kiri atau kanan. Klip menempel ke tepi klip lain dan ke playhead.
- **Memendekkan:** seret ujung kiri atau kanan klip.
- **Memindah playhead:** klik di mana saja pada timeline, termasuk langsung di atas klip. Klik pada klip juga memilih klip itu. Klip baru bergeser bila ditarik, bukan diklik.
- **Memotong:** letakkan playhead (garis merah), lalu tekan **P**.
- **Menghapus:** pilih, lalu tekan **H** atau **Backspace**.
- **Menghapus sambil merapatkan:** tekan **Shift+H**. Klip sesudahnya di baris yang sama bergeser menutup celah.
- **Salin dan tempel:** pilih, tekan **Ctrl+C**, pindahkan playhead, lalu tekan **Ctrl+V**. Bila playhead ada di ujung klip, klip yang ada di sana didorong ke kanan. Bila playhead ada di tengah klip, tempel ditolak.
- **Duplikat:** pilih, lalu tekan **D**. Salinannya muncul tepat sesudahnya.
- **Penanda:** tekan **N** untuk memasang penanda kuning di playhead (misalnya di ketukan musik). Tekan **N** lagi di tempat yang sama untuk menghapusnya. Klik penanda atau tekan **Shift+[ / Shift+]** untuk lompat. Klip yang diseret menempel ke penanda.
- **🧲 Rapat:** menutup celah kosong di Video 1.
- **Memperbesar timeline:** tahan **Ctrl** sambil memutar roda mouse.
- **👁 / 🔊** di kiri baris: sembunyikan baris atau bisukan suara.

### Menambah baris

Butuh lapisan lebih banyak? Klik **＋ Baris ▾** di atas timeline, lalu pilih:

| Pilihan | Baris baru | Letaknya |
|---|---|---|
| ＋ Baris video | Video 3, Video 4, … | di atas baris video tertinggi (tetap di bawah Overlay) |
| ＋ Baris suara | Suara 1, Suara 2, … | di paling bawah |
| ＋ Baris efek | Efek 2, Efek 3, … | tepat di bawah Overlay |

- Tiap jenis bisa ditambah paling banyak 6 baris.
- Baris video yang lebih atas menutupi yang di bawahnya.
- Baris efek tambahan hanya mengenai baris **di bawahnya**. Contoh: taruh Efek 2 di antara Video 3 dan Video 2, maka Video 3 tidak ikut kena. Pakai **▲ ▼** untuk memindahkannya.
- **✕** menghapus baris tambahan beserta isinya. Salah hapus? Tekan **Ctrl+Z**.
- Baris tetap (Teks, Efek, Overlay, Video 1–2, Musik, Narasi) tidak bisa dihapus.

## 5. Memakai efek

**Cara cepat:** tekan **Ctrl+K**, ketik nama efek (misalnya `zoom pelan`, `hangat`, `glitch`), lalu tekan **Enter**. Salah ketik sedikit tetap ketemu. Bahasa Inggris juga bisa.

**Lewat galeri:** klik **Galeri efek**.

![Galeri efek](gambar/galeri.png)

- Arahkan mouse ke kartu untuk melihat animasinya.
- Klik kartu untuk memakai efek.
- Klik ☆ untuk menjadikan favorit. Favorit naik ke atas.

Efek dipasang sebagai balok di baris **Efek**, di posisi playhead. Balok efek mengenai semua yang ada di bawahnya. Panjangkan baloknya untuk mengenai lebih banyak klip.

Beberapa efek boleh tumpang tindih waktunya. Balok yang bertumpuk ditaruh bersusun di baris yang sama, jadi semuanya tetap terlihat dan bisa diklik. Seret balok efek ke atas atau ke bawah untuk memindahkannya ke baris efek lain.

Pilih balok efek untuk mengatur nilainya di panel **Pengaturan** (kanan). **Matikan** menyembunyikan efek sementara tanpa menghapusnya.

**Menyimpan efek sendiri:** setelah mengatur nilai, klik **💾 Simpan sebagai efek saya**, beri nama, lalu klik Simpan. Efek muncul di galeri, tab **Efek saya**.

**Koreksi warna (pengganti Lumetri):** efek **Koreksi warna** di tab Warna berisi penggeser yang sama dengan bagian *Basic Correction* di Lumetri Premiere. Ketik `lumetri` atau `koreksi` untuk menemukannya, lalu tarik baloknya sepanjang klip yang mau diwarnai.

| Di naskah (Lumetri) | Penggeser di ARRthistic | Rentang |
|---|---|---|
| Temperature | Suhu (Temperature) | −100 … 100 |
| Tint | Tint (hijau–magenta) | −100 … 100 |
| Exposure | Kecerahan (Exposure) | −4 … 4 stop |
| Contrast | Kontras (Contrast) | −100 … 100 |
| Highlights | Terang (Highlights) | −100 … 100 |
| Shadows | Bayangan (Shadows) | −100 … 100 |
| Whites | Putih (Whites) | −100 … 100 |
| Blacks | Hitam (Blacks) | −100 … 100 |
| Saturation | Saturasi (Saturation) | 0 … 200 (100 = asli) |
| Vibrance | Vibrance | −100 … 100 |
| Creative → Look | pakai efek LUT **Film …** atau berkas `.cube` | Kekuatan = Intensity |
| Vignette, Sharpen | efek **Vignette** dan **Tajamkan** di tab Fokus | |

Angkanya tidak dijamin sama persis dengan Premiere karena rumus Adobe tidak terbuka, tetapi arahnya sama. Mulai dari angka di naskah, lalu sesuaikan dengan mata. Curves, Color Wheels dan HSL Secondary belum ada.

**Tampilan film:** di tab Warna ada 51 efek bernama **Film …** (misalnya Film Portra 400, Film Velvia 50, Film H/P Tri-X 400). Warnanya meniru rol film lama, diambil dari koleksi t3mujinpack (lisensi MIT). Ketik nama filmnya, misalnya `portra`, lalu kecilkan **Kekuatan** bila terlalu kuat.

**Efek dramatis:** ketik namanya di Ctrl+K.

| Efek | Tab | Untuk apa |
|---|---|---|
| Bilah sinema | Fokus | Pita hitam atas-bawah yang masuk perlahan, kesan film bioskop. Atur tebal dan warnanya |
| Impact frame / Impact frame merah | Gerak | Kilatan pukulan ala anime: gambar jadi tinta terbalik, putih, atau merah sekejap, layar bergetar dan zoom menghentak. Pasang tepat di momen pukulan, balok 1–2 detik |
| Garis kecepatan | Tekstur | Garis-garis menuju satu titik, kesan melaju atau kaget. Pilih titiknya di pratinjau |
| Halftone | Tekstur | Titik-titik cetak koran/komik lama |
| Gaya komik | Tekstur | Garis tinta tebal dan warna rata seperti gambar komik |
| Duotone merah / biru / emas | Warna | Gambar hanya dua warna, untuk poster, kilas balik, atau adegan tegang |

**Memasang efek dari orang lain:** seret berkas `.efek` atau LUT `.cube` ke jendela, atau pilih lewat **＋ Masukkan file**. Efek yang rusak ditolak dengan pesan alasannya.

## 6. Transisi

1. Pastikan dua klip menempel tanpa celah (misalnya belah satu klip dengan P). Letakkan playhead di dekat sambungannya. Transisi dipasang di sambungan yang paling dekat dari playhead. Bila sebuah klip dipilih, transisi masuk ke baris klip itu.
2. Pilih transisi dari galeri (tab **Transisi**) atau ketik namanya.
3. Transisi tampil sebagai penanda kecil di sambungan. Pilih untuk mengatur panjangnya.

Ada 62 transisi. 35 di antaranya diambil dari koleksi **gl-transitions** (lisensi MIT), koleksi yang juga dipakai editly dan FFmpeg. Contohnya Kubus 3D, Tetes air, Transisi film terbakar dan Transisi semut TV. Cari dengan nama Inggrisnya juga bisa, misalnya `cube` atau `glitch`. Transisi ini belum punya pengaturan tambahan, hanya panjang.

### Suara efek

Galeri punya tab **Suara** berisi 63 suara efek siap pakai: wus untuk transisi, klik dan pop, ding dan notifikasi, dentum dan ledakan, glitch dan laser, suara benda (langkah kaki, pintu, koin, kartu), dan jingle pendek.

1. Letakkan playhead di titik yang mau diberi suara, misalnya tepat di sambungan transisi.
2. Buka galeri (**Ctrl+G**), pilih tab **Suara**. Tekan **▶** untuk mendengar dulu.
3. Klik kartunya. Suara masuk ke baris **Suara 1** di playhead. Bila Suara 1 sudah terisi di titik itu, baris Suara 2 dibuat otomatis (sampai Suara 6).
4. Atur volume dan fade-nya seperti klip suara biasa. **Ctrl+Z** membatalkan sekaligus menghapus baris yang baru dibuat.

Suara efek tidak ditaruh di Narasi atau Musik, jadi musik tidak ikut mengecil. Semua suara dari **Kenney** (kenney.nl) dengan lisensi **CC0**: bebas dipakai, termasuk untuk video yang dimonetisasi, tanpa wajib mencantumkan nama.

## 7. Teks

1. Pilih gaya teks dari galeri (tab **Teks**) atau ketik, misalnya `bab` atau `ketik`.
2. Pilih balok teks, lalu tulis isinya di panel Pengaturan. Beberapa gaya punya **teks kecil** (misalnya jabatan di bawah nama).
3. Ubah warna dan ukuran bila perlu.
4. **Font:** pilih dari daftar. **Ikuti gaya** memakai font bawaan gaya teks itu. Font yang selalu ada: Inter dan Cormorant Garamond.
5. **Tebal** dan **Miring:** tekan untuk menyalakan atau mematikan. Font yang tidak punya versi miring asli dimiringkan otomatis.
6. **+ Masukkan font:** pilih file `.ttf`, `.otf`, `.woff`, atau `.woff2` (misalnya font yang Anda unduh). Cara lain: seret file font ke jendela.
   - Bila sebuah teks sedang dipilih, font baru langsung dipakai. Font juga muncul di daftar untuk teks lain di proyek ini.
   - File font disalin ke folder data aplikasi, jadi tetap ada walau file aslinya dihapus.
   - Bila proyek dibuka di laptop lain, font itu belum ada di sana. Teks memakai font cadangan dan muncul pesan. Masukkan file font yang sama lagi.
   - Pastikan lisensi font mengizinkan dipakai di video, terutama untuk video komersial.

### Posisi teks

Letak teks bawaan mengikuti gayanya (misalnya Teks bawah di bawah). Untuk memindahkannya:

- **Seret di pratinjau:** klik teksnya di pratinjau lalu seret. Teks yang dipilih diberi kotak garis putus-putus. Satu kali seret = satu langkah **Ctrl+Z**.
- **Tombol rata:** di panel Pengaturan, bagian **Posisi**, ada ⇤ ↔ ⇥ (kiri, tengah, kanan) dan ⤒ ↕ ⤓ (atas, tengah, bawah). Jarak dari tepi 6 % layar, aman untuk tombol YouTube/TikTok.
- **Angka:** isi **X** dan **Y** dalam persen layar. 0 = letak bawaan, X positif ke kanan, Y positif ke bawah.
- **Reset** mengembalikan ke letak bawaan.

Animasi teks (muncul, ketik, dan lain-lain) tetap berjalan di posisi baru. Hasil ekspor sama dengan pratinjau.

### Bunyi mesin ketik

Pada gaya teks yang animasinya mengetik (misalnya **Teks mesin ketik**), panel Pengaturan punya tombol **⌨ + Bunyi mesin ketik**. Satu klik:

1. Membuat suara ketukan, satu per huruf, pas dengan munculnya huruf (spasi tidak berbunyi).
2. Menaruhnya di baris **Suara** mulai di awal teks, seperti suara efek lain.

Bila isi atau panjang teks diubah, hapus klip bunyinya lalu tekan tombolnya lagi. Suara dibuat di aplikasi, bukan rekaman orang lain, jadi bebas dipakai.

### Dari shotlist (efek otomatis)

Tombol **📋 Shotlist** di bilah atas memasang efek, transisi, dan teks dari shotlist Anda sekaligus. Footage dan suara tetap Anda masukkan sendiri.

1. Klik **📋 Shotlist**, lalu **Buka file** dan pilih file Excel (`.xlsx`). Lembar yang punya kolom *Efek* dipilih otomatis. Cara lain: blok tabel di Word, Excel, atau Google Docs, salin (Ctrl+C), lalu tempel (Ctrl+V) di kotak. File `.csv`, `.tsv`, dan `.txt` juga bisa.
2. Periksa tabel hasil:
   - **hijau**: efek ketemu;
   - **kuning**: hanya mirip (salah ketik), cek lagi;
   - **merah**: tidak ditemukan, dilewati;
   - **abu-abu**: bukan efek (misalnya *Speed 80%* atau *audio klip MUTE*), dilewati. Arahkan kursor ke chip untuk alasannya.
   Hapus centang baris yang tidak mau dipasang. Di bawah tabel ada peringatan bila ada transisi yang akan dilewati.
3. Klik **Pasang … ke timeline**. Semua masuk sebagai satu langkah: satu kali **Ctrl+Z** membatalkan semuanya.

**Belum ada footage?** Bila Video 1 masih kosong, kotak **Isi Video 1 dengan gambar pengganti** tercentang. Setiap shot diberi satu gambar uji berwarna (langit, kulit, daun, merah dan biru, tangga abu-abu hitam → putih) dengan nomor shot, *ID katalog*, waktu, dan isi kolom *Visual*. Panjangnya persis sesuai waktu shot, jadi sambungannya ada dan transisi ikut terpasang. Putar pratinjau untuk menilai apakah efek dan transisinya cocok. Nanti pilih satu klip pengganti, tekan **G**, dan pilih footage aslinya: posisi, efek, dan transisi tetap. Bila footage lebih pendek dari shot, klipnya ikut memendek. Hapus centang bila Anda tidak mau gambar pengganti.

**Cara cepat mengisi shot:** seret footage dari panel Bahan, atau klip yang sudah Anda potong di Video 2, lalu lepas tepat di atas gambar pengganti (gambar pengganti bergaris abu-abu; saat diseret, shot tujuan diberi bingkai kuning). Gambar pengganti langsung diganti dan footage tidak hilang:
- Footage lebih panjang dari shot dipotong sepanjang shot. Dari panel Bahan dipakai mulai detik 0; dari Video 2 dipakai bagian yang sudah Anda potong, dan klipnya pindah dari Video 2.
- Footage lebih pendek dari shot mengisi awal shot. Sisa shot tetap gambar pengganti, jadi footage kedua bisa langsung dijatuhkan ke sisanya (dua footage dalam satu shot).
- Ingin bagian footage yang lain? Tahan **Alt** lalu seret klipnya ke kiri atau kanan: isinya bergeser, posisi dan panjangnya tetap. Satu seret = satu Ctrl+Z.
- Efek dan transisi shot tetap di tempatnya.

**Bila footage sudah masuk duluan:** transisi dipasang di sambungan klip Video 1 terdekat. Bila shotlist sudah dipasang sebelum footage masuk (tanpa gambar pengganti), setelah footage masuk buka Shotlist lagi, centang **Hanya transisi**, lalu Pasang. Efek dan teks tidak dipasang dua kali. Transisi di 00:00 selalu dilewati karena tidak ada klip sebelumnya; untuk awal yang muncul dari hitam, pakai klip warna solid hitam di depan.

Kolom yang dibaca (dari judul kolom; huruf besar/kecil bebas). Kolom lain seperti VO, Narasi, Musik/SFX, dan Catatan diabaikan.

| Kolom | Isi |
|---|---|
| **Waktu** / **Perkiraan waktu** | `00:05–00:08`, `0:05 s/d 0:08`, `5 dtk`, atau hanya awal `00:05` (berakhir di baris berikutnya; baris terakhir 3 detik). |
| **Durasi** | Dipakai bila Waktu hanya berisi awal, atau bila tidak ada kolom Waktu (baris disusun berurutan). |
| **Shot** / **No** | Dipakai bila kolom Waktu kosong: shot 3 = klip ke-3 di Video 1. |
| **Efek** | Nama efek seperti di Ctrl+K, dipisah `;`, koma, atau `+`. Istilah Premiere juga dikenali (tabel di bawah). |
| **Transisi** | Mis. `Cross Dissolve 1 dtk`, `Dip to Black 12 frame`, `Fade from black`, `larut`. `Cut` berarti tanpa transisi. Dipasang di sambungan dua klip Video 1 yang paling dekat (paling jauh 0,5 detik). |
| **Teks** | Isi teks. Gaya bawaan *Teks naik pelan*; tulis nama gaya di kolom Efek untuk gaya lain, misalnya `mesin ketik`. |
| **ID katalog** / **ID** / **Kode** | Ditulis di gambar pengganti, mis. `S-01`. |
| **Visual** / **Jenis visual** | Bila tidak ada kolom Teks: `TEKS: "…"` dan `KARTU INFO: "…"` jadi kartu teks; `KARTU BAB: label '…' / judul '…'` jadi *Pembuka bab*. Isi Visual juga ditulis di gambar pengganti. |

Istilah Premiere Pro yang dikenali di kolom Efek:

| Di shotlist | Di ARRthistic |
|---|---|
| `Lumetri preset 'Hangat-Redup'` atau `Lumetri: preset '…'` | efek bernama sama (*Hangat redup*). `Lumetri preset` tanpa nama = preset terakhir yang disebut. Nama yang tidak ada = *Koreksi warna*. |
| `Noise 6%` | *Grain film* (kekuatan 6 × 3 = 18). |
| `Transform Scale 100→104%` | *Zoom pelan* dari 100 % ke 104 %. Di baris teks dianggap animasi teks. |
| `Ken Burns: Scale 100→110%` | *Ken Burns ke kanan* (atau *ke kiri* bila tertulis kiri) dengan skala itu. |
| `Gaussian Blur` | *Kabur*. |
| `Saturation 60%`, `Saturation turun ke 70` | *Koreksi warna*, saturasi 60 % / 70 %. |
| `Lumetri Vignette`, `Lumetri Vignette lebih kuat` | *Vignette* / *Vignette kuat*. |
| `guncangan: …`, `camera shake` | *Guncangan* (*Guncangan kuat* bila tertulis kuat/keras). |
| `zoom ke …` (awal frasa) | *Zoom pelan*. Bila baris itu sudah punya Ken Burns atau Scale, dilewati agar tidak ada dua zoom. |
| `overlay debu` | *Debu dan goresan*. |
| `Cormorant Garamond SemiBold 72pt, #F3E3C3` | Font, ukuran, dan warna teks baris itu. |
| `Speed 80%`, `audio klip MUTE`, `audio asli ON`, `Opacity`, `fade in`, `Lumetri HSL Secondary`, catatan tata letak | Dilewati (abu-abu). Kecepatan, bisu, dan fade diatur di panel klip. |

Efek warna dan tekstur yang sama di shot yang bersambung digabung jadi satu balok panjang. Zoom dan gerak tetap satu balok per shot, karena animasinya mulai ulang tiap shot.

Bila sebuah kata tidak ketemu, coba kata itu di kotak **Ketik efek** (Ctrl+K) untuk mencari nama yang dikenali.

## 8. Mengatur klip

Pilih klip, lalu di panel Pengaturan:

- **Kecepatan:** 0,25× sampai 4×.
- **Volume** dan **Bisu**.
- **Bersihkan suara:** Mati, Ringan, atau Kuat. Mengurangi desis, dengung, dan bising latar yang terus-menerus (kipas, AC, angin pelan). Pilih **Ringan** dulu; **Kuat** bisa membuat suara terdengar sedikit "kaleng". Salinan suara bersih dibuat di latar; selama itu pratinjau masih memakai suara asli. Hasil ekspor selalu memakai suara bersih. Suara yang terputus-putus (orang lewat, klakson) tidak bisa dihilangkan.
- **Muncul / hilang perlahan:** fade di awal dan akhir klip.
- **Ukuran di layar:** isi penuh, utuh dengan latar blur, atau utuh dengan latar hitam.
- **Crop:** buang tepi gambar dari kiri, kanan, atas, dan bawah (masing-masing paling banyak 45 %). Sisa gambar lalu dipaskan ke layar sesuai **Ukuran di layar**. Tekan **T** (potong **T**epi) untuk langsung ke isian crop. **Reset crop** mengembalikan gambar utuh.
- **Ukuran & posisi** (seperti Scale/Position di Premiere): perbesar atau perkecil gambar satu klip lalu geser letaknya. Klip lain tidak berubah.
  - Pilih klip. Garis putus-putus biru di pratinjau menunjukkan batas gambarnya.
  - **Seret** gambar di pratinjau untuk menggeser. Satu kali seret = satu Ctrl+Z.
  - **Ctrl + roda mouse** (atau cubit dua jari di touchpad) di pratinjau untuk zoom. Bagian di bawah kursor tetap di tempatnya.
  - Atau ketik **Zoom** (10–400 %) dan **Geser X/Y** (% lebar/tinggi layar; kanan dan bawah positif) di panel. **Reset ukuran & posisi** mengembalikan 100 % di tengah.
  - Klik pratinjau saat belum ada klip terpilih memilih klip paling atas di titik itu (tanpa menggeser). Teks selalu didahulukan.
  - Mode **Isi penuh**: bagian layar yang kosong setelah diperkecil jadi tembus (baris di bawahnya terlihat, atau hitam). **Utuh + latar blur** tetap memakai latar blur penuh.
  - Hasil ekspor sama dengan pratinjau; klip yang diperbesar/diperkecil diekspor dengan supersampling 2× agar tepinya halus.
- **Cara bercampur** dan **Opasitas** (untuk overlay).
- **❄ Bekukan frame di sini:** menyisipkan gambar diam 3 detik dari posisi playhead.
- **🔁 Ganti file… (G):** ganti isi klip dengan file lain. Posisi, panjang, volume, fade, dan pengaturan lain tetap. File baru diputar dari awal. Bila file baru lebih pendek, klip ikut memendek. Crop lama dihapus karena gambarnya berbeda.
  - Cara lain: tahan **Ctrl** sambil menyeret bahan dari panel Bahan ke atas klip.
  - Klip video atau foto hanya bisa diganti video atau foto. Klip suara hanya bisa diganti file suara.

### Musik turun saat narasi

Klik bagian kosong di timeline (tidak ada yang dipilih). Di panel Pengaturan, centang **Musik turun saat ada narasi**.

- Musik di baris **Musik** mengecil sendiri tiap kali ada klip di baris **Narasi**, lalu naik lagi sesudahnya. Turun dan naiknya halus (0,3 detik).
- **Volume musik saat narasi** mengatur seberapa kecil musiknya (bawaan 25 %).
- Jeda narasi yang pendek (0,6 detik atau kurang) tidak membuat musik naik.
- Hanya baris Musik yang diturunkan. Sound effect di baris Suara tidak ikut.

### Salin efek ke klip lain

Pilih klip yang sudah diberi efek, klik **📋 Salin efek** di panel Pengaturan (atau **Ctrl+Shift+C**). Pilih satu atau beberapa klip lain (Shift+klik), lalu **📌 Tempel efek** (**Ctrl+Shift+V**).
- Yang ikut: pengaturan klip (crop, ukuran & posisi, kecepatan, volume, bisu, fade, mode paskan, opasitas, campur, bersihkan suara) dan balok efek di atas klip sumber. Balok efek ditaruh di atas klip tujuan, panjangnya menyesuaikan klip tujuan.
- Efek yang sama persis yang sudah menutupi klip tujuan (misalnya efek shot yang menutupi dua footage sekaligus) tidak dipasang dua kali.
- Teks tidak ikut. Satu kali tempel = satu Ctrl+Z.

### Simpan frame sebagai gambar

Tekan **F** atau klik **📷 Simpan gambar (F)** di bawah pratinjau. Frame di playhead disimpan sebagai PNG ukuran penuh (1080×1920 atau 1920×1080), lengkap dengan efek dan teks. Cocok untuk thumbnail.

## 9. Menyimpan

- **Ctrl+S** menyimpan. **Ctrl+Shift+S** menyimpan dengan nama lain.
- Setelah proyek pernah disimpan, aplikasi menyimpan sendiri 2 detik setelah setiap perubahan.
- Tanda **•** di sebelah nama berarti ada perubahan yang belum tersimpan.
- Bila laptop mati mendadak, saat dibuka lagi aplikasi menawarkan **Pulihkan**.
- Bila file bahan dipindah, bahan ditandai merah. Klik **Cari file** untuk menunjuk lokasi barunya.

## 10. Ekspor

1. Klik **Ekspor MP4**.
2. Pilih **Ukuran hasil**: **720p** (file kecil), **1080p** (disarankan), atau **4K** (paling tajam, sekitar 4× lebih lama). 4K hanya bisa dipilih bila laptop sanggup meng-encode 4K.
3. Pilih **Kualitas**: **Tinggi** (bawaan, 20 Mbps di 1080p, detail terjaga di gerakan cepat dan bagian gelap) atau **Standar** (12 Mbps, file sekitar 40 % lebih kecil).
4. Pilih lokasi dan nama file.
5. Klik **Mulai ekspor**. Kemajuan tampil dalam persen. Ekspor bisa dibatalkan.

**Samakan kerasnya suara** (bawaan nyala) membuat kerasnya suara hasil ekspor setara standar YouTube dan TikTok (−14 LUFS). Suara tidak terlalu pelan dan tidak pecah. Pratinjau tidak ikut berubah, jadi hasil ekspor bisa terdengar sedikit lebih keras atau lebih pelan dari pratinjau.

Hasilnya MP4 (H.264 + AAC 256 kbps), siap diunggah ke YouTube, Instagram, atau TikTok.

Agar hasilnya setara aplikasi besar seperti Premiere:
- Warna dihitung dengan presisi tinggi di antara efek, lalu dibulatkan dengan *dither* halus, jadi langit atau dinding polos tidak bergaris.
- Video yang diperkecil (misalnya rekaman 4K ke 1080p) dirata-ratakan per piksel sehingga detail halus tidak bergerigi; yang diperbesar memakai bicubic.
- Berkas diberi label warna standar BT.709, jadi warnanya sama di YouTube, HP, dan pemutar di laptop.
- Bila proyek memakai efek gerak (zoom, geser, putar), ekspor sampai 1080p dirender 2× lebih besar lalu diperkecil. Zoom tetap setajam file aslinya, tapi ekspor sekitar 2–4× lebih lama.
- Blur di radius besar halus, tanpa tepi berbayang.

Hasilnya tidak akan sama persis per piksel dengan Premiere (rumus efek dan encoder berbeda), tapi mata tidak bisa membedakannya.

## 11. Membuat thumbnail

Thumbnail dibuat di layar sendiri, terpisah dari proyek video. Di layar awal klik **Buat thumbnail**. Hasilnya gambar 1280 × 720 untuk YouTube.

1. **Pilih templat** di panel kanan. Keenamnya satu keluarga gaya (kertas sobek, grain film, judul serif), jadi channel tetap punya ciri khas:
   - **Esai**: latar kolase gelap, foto di kanan, judul krem dan merah.
   - **Sinema**: latar hitam, foto kelam, judul putih.
   - **Terang**: kertas krem, judul cokelat tua dan merah.
   - **Dibalik**: seperti Sinema, foto di kiri dan tulisan rata kanan.
   - **Satu kata**: satu kata raksasa, cocok untuk nama tokoh.
   - **Kutipan**: kutipan tokoh dengan tanda petik besar dan namanya.
2. **Tulis judul** di kolom Tulisan. Font dan warnanya mengikuti templat. Judul yang panjang mengecil sendiri supaya tetap di dalam gambar.
3. **Atur tulisan**: seret kotak garis putus-putus di pratinjau untuk memindahkan. Tombol **⇤ ↔ ⇥** meratakan kiri, tengah, kanan. **A− / A+** mengubah ukuran (60–160 %). **Kembalikan letak & ukuran tulisan** mengembalikan bawaan templat.
4. **Masukkan foto**:
   - **Masukkan gambar** memakai foto Anda sendiri (PNG, JPG, WEBP, BMP). Foto disalin ke folder aplikasi, jadi thumbnail tetap bisa dibuka walau foto aslinya dipindah.
   - **Cari frame terbaik** memilih video, lalu menampilkan 6 frame terbaik: tajam, tidak terlalu gelap atau silau, dan tokohnya jelas di tengah. Klik satu untuk memakainya dalam ukuran penuh. Video 10 menit butuh kira-kira setengah menit.
5. **Atur foto**: seret di luar tulisan untuk menggeser foto. Geser **Perbesar foto**, **⇋ Balik** untuk mencerminkan, **Pusatkan** untuk kembali.
6. **✂ Potong tokoh** memisahkan tokoh dari latarnya dengan AI di laptop sendiri (tanpa akun, tanpa internet setelah model terunduh). Pilih **Anime / kartun** atau **Film / foto asli**.
   - Pertama kali, model AI diunduh sekali (±175 MB per jenis). Kemajuan tampil dalam persen dan bisa dibatalkan. Bila internet putus, tidak ada berkas setengah jadi yang tertinggal; klik lagi untuk mencoba.
   - Memotong butuh sekitar 5–30 detik, tergantung laptop.
7. **🖌 Kuas** merapikan potongan. **Hapus** membuang sisa latar, **Kembalikan** memunculkan lagi bagian tokoh yang ikut terhapus. Bagian yang terhapus tampak samar selama kuas aktif. Atur ukuran kuas 10–120 px. **Buang potongan** kembali ke foto utuh.
8. **Ctrl+Z / Ctrl+Y** mengurungkan dan mengulang, termasuk tiap sapuan kuas.
9. **Simpan gambar** menyimpan PNG. Bila PNG lebih dari 2 MB (batas YouTube), otomatis disimpan sebagai JPG kualitas 92 %. Beri nama berakhiran `.jpg` bila memang ingin JPG.

Thumbnail tersimpan sendiri setiap ada perubahan. Semuanya muncul di **Thumbnail terakhir** di layar awal; klik untuk membuka lagi. Tombol ✕ menghapus thumbnail itu (ada pertanyaan dulu).

## 12. Mengerjakan di HP

ARRthistic juga ada untuk HP Android (APK). Proyek yang sama bisa dilanjutkan di HP lalu kembali ke laptop. Pemindahan berkas memakai **Syncthing** (gratis, tanpa akun, langsung laptop ↔ HP di Wi-Fi yang sama). Tidak perlu Google Drive.

**Di HP bisa:** menyusun dan memotong klip, efek, transisi, teks, kecepatan, ukuran & posisi, memasukkan video dari galeri, dan menyimpan.
**Hanya di laptop:** ekspor MP4, thumbnail, bersihkan suara, bekukan frame, AI. Tombolnya bertuliskan *Kerjakan di laptop*.

### Memasang
1. Unduh `arrthistic-hp.apk` dari halaman Releases (atau artefak **arrthistic-android** di GitHub Actions).
2. Buka berkasnya di HP. Izinkan "Instal aplikasi tidak dikenal" untuk aplikasi pembukanya.
3. Saat ARRthistic pertama dibuka, HP meminta **Akses semua file**. Izinkan. Tanpa izin ini folder proyek tidak bisa dibaca.
4. Bila sebelumnya sudah memasang APK dari sumber lain, hapus dulu versi lama (tanda tangannya berbeda).

### Menyiapkan sinkron (sekali saja)
1. Laptop: pasang **Syncthing** (syncthing.net). HP: pasang **Syncthing-Fork** dari F-Droid atau Play Store.
2. Hubungkan keduanya: di laptop **Add Remote Device**, pindai kode QR dari HP.
3. Di laptop buat satu folder sinkron, misalnya `D:\Video\Sync`, lalu bagikan ke HP. Di HP pilih tempatnya, misalnya `Memori HP/Sync`.
4. Hemat ruang HP: footage asli tidak perlu ikut ke HP. Di Syncthing-Fork, buka folder itu → **Ignore Patterns**, isi:
   ```
   **/bahan
   ```
   HP memakai salinan kecil 540p dari `.arrthistic/proxy`, jadi pratinjau tetap jalan.

### Memindahkan proyek ke HP
1. Di laptop, buka proyek lalu klik **📱 HP** di bilah atas.
2. Pilih tempat proyek di dalam folder sinkron, lalu **Pindahkan** (file asli pindah ke `bahan/`) atau **Salin** (file asli tetap di tempatnya).
3. Laptop membuat salinan kecil dan gelombang suara di `.arrthistic/`. Tunggu sampai semua bahan **siap**, lalu tunggu Syncthing selesai.

Isi folder proyek:
```
Proyek A/
  Proyek A.arrt
  bahan/          footage asli (tidak perlu ada di HP)
  dari-hp/        video yang dimasukkan dari HP
  .arrthistic/    salinan kecil, gelombang suara, cadangan, kunci
```

### Bekerja di HP
- **Buka proyek** membuka penjelajah folder. Pintasan *Memori HP, Kamera, Download, Movies* ada di atas. Folder terakhir diingat.
- **Masukkan file** dari galeri: pilih beberapa video/foto lalu **Masukkan**. File disalin ke `dari-hp/` agar ikut ke laptop. Proyek baru diminta disimpan dulu; tiap proyek mendapat foldernya sendiri.
- Tampilan HP dibuat lega seperti aplikasi edit di HP:
  - **Bilah atas** hanya berisi ✕ tutup, nama proyek, ↶ ↷ dan 💾 simpan.
  - HP tegak: pratinjau di atas, timeline di bawah. HP mendatar: pratinjau di kiri, timeline di kanan.
  - Tombol ▶ dan waktu ada di pojok pratinjau.
  - Timeline punya 7 baris bawaan: Teks, Efek, Overlay, Video 2, Video 1, Musik, Narasi. **＋ Video / ＋ Suara / ＋ Efek** di bawah timeline menambah baris. Saat HP mendatar, baris bawaan yang kosong disembunyikan supaya Video 1 tetap muat; baris itu muncul lagi begitu diberi isi.
- **Baris alat di bawah** berubah sesuai pilihan:
  - Tanpa pilihan: **＋ Media** (lembar Bahan: *＋ Masukkan file*, lalu ketuk **＋** pada bahan untuk menaruhnya di playhead), **T Teks**, **✨ Efek**, **⇄ Transisi**, **♪ Audio**, **⋯ Lainnya** (Shotlist, Simpan gambar, Rapat, Simpan sebagai, Pengaturan).
  - Klip dipilih: **✂ Potong**, **🗑 Hapus**, **⧉ Duplikat**, **⏱ Kecepatan**, **🔊 Volume**, **🔍 Ukuran**, **✨ Efek**, **⚙ Atur** (semua pengaturan klip), **✓ Selesai**. Kecepatan, Volume dan Ukuran membuka panel kecil dengan penggeser.
- Galeri efek menutupi layar penuh dan tertutup sendiri setelah efek dipilih.
- Ukuran huruf di Setelan HP tidak memperbesar teks aplikasi, supaya tata letak tetap muat.
- **Cubit** timeline dengan dua jari untuk zoom timeline; cubit pratinjau untuk memperbesar gambar klip terpilih. Halaman aplikasi tidak ikut membesar. **Tekan lama** klip untuk menu Potong, Duplikat, Salin, Hapus.
- Bahan bertanda **⏳ menunggu sinkron** belum sampai di HP. Tunggu Syncthing, atau jalankan 📱 HP di laptop untuk proyek itu.
- Video yang dimasukkan dari HP dibaca ulang dan dibuatkan salinan kecil saat proyek dibuka di laptop.

### Dibuka di dua tempat
- Saat proyek dibuka, ARRthistic menandainya **sedang dibuka di HP/laptop**. Bila perangkat lain membukanya, muncul pilihan **Buka hanya-lihat**: semua bisa dilihat, tapi tidak disimpan ke berkas. Tutup dulu di perangkat pertama.
- Bila perangkat lain mati mendadak, tanda itu dianggap basi setelah 10 menit dan bisa **Ambil alih**.
- Bila tetap diubah di dua tempat sebelum tersinkron, Syncthing membuat berkas `….sync-conflict-….arrt`. Saat proyek dibuka, ARRthistic menanyakan versi mana yang dipakai. Versi lain disimpan di `.arrthistic/cadangan`, tidak ada yang hilang.
- Cadangan otomatis dibuat saat proyek dibuka dan tiap 10 menit (paling banyak 20, yang lama terhapus). Untuk memulihkan, salin berkas dari `.arrthistic/cadangan` ke samping berkas proyek lalu buka.

## Tata letak ruang kerja

Keempat panel (Bahan, Pratinjau, Pengaturan, Timeline) bisa diatur sesuai selera. Tata letak tersimpan otomatis dan tetap sama saat aplikasi dibuka lagi.

- **Pindah panel:** seret judul panel (tanda ⠿) ke panel lain. Keduanya bertukar tempat.
- **Ubah ukuran:** seret garis tipis di antara panel. Klik dua kali garis itu untuk kembali ke ukuran awal.
- **Sembunyikan panel:** klik **▦ Tata letak** di bilah atas, lalu matikan centang Bahan atau Pengaturan. Pratinjau dan Timeline selalu tampil.
- **Kembali ke awal:** di menu yang sama, klik **Reset tata letak**.

## Pintasan keyboard

Hurufnya diambil dari kata Indonesia (**P**otong, **H**apus, **B**isu, …) dan semuanya ada di keyboard 60 % (tanpa tombol panah, F1, Home, atau End). Tekan **?** atau tombol **⌨** di atas untuk melihat daftar ini di dalam aplikasi.

| Tombol | Fungsi |
|---|---|
| Spasi | putar / jeda |
| P | potong klip di playhead |
| H atau Backspace | hapus yang dipilih |
| Shift+H | hapus lalu rapatkan |
| Ctrl+C / Ctrl+V | salin / tempel di playhead |
| D | **d**uplikat |
| A | pangkas **a**wal yang dipilih sampai playhead |
| U | pangkas **u**jung yang dipilih sampai playhead |
| B | **b**isukan / bunyikan klip terpilih |
| T | crop (potong **t**epi) klip terpilih |
| Ctrl + roda (di pratinjau) | zoom gambar klip terpilih di titik kursor |
| G | **g**anti file klip terpilih |
| R | **R**apat nyala / mati |
| , / . | mundur / maju 1 frame |
| Shift + , / . | mundur / maju 1 detik |
| [ / ] | ke awal / akhir video |
| N | pasang / hapus pe**n**anda |
| Shift + [ / ] | ke penanda sebelumnya / berikutnya |
| F | simpan frame sebagai gambar (**f**oto) |
| = / - | perbesar / perkecil timeline |
| Ctrl+K | **k**etik efek |
| Ctrl+G | **g**aleri efek |
| Ctrl+S | **s**impan |
| Ctrl+Shift+S | simpan dengan nama lain |
| Ctrl+E | **e**kspor MP4 |
| Ctrl+Z / Ctrl+Y | urungkan / ulangi |
| ? | daftar pintasan |
| Ctrl + seret bahan ke klip | ganti file klip itu |

Tombol lama tetap bisa dipakai bila keyboard-mu punya: S (potong), Delete, panah, Home/End, Ctrl+F, F1.

## Membersihkan ruang disk

Salinan kecil video disimpan di `%LOCALAPPDATA%\ARRthistic\proxy`. Di layar awal, klik **Bersihkan salinan kecil** untuk menghapusnya. Salinan dibuat ulang otomatis saat proyek dibuka lagi.
