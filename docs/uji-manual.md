# Uji manual di laptop sungguhan

Tes otomatis berjalan di Linux dengan GPU tiruan. Daftar ini memeriksa hal yang hanya bisa dilihat di Windows asli: WebView2, GPU Intel, FFmpeg, file dari HP, kecepatan, dan memori.

**Laptop acuan:** Core i5-11300H, Iris Xe, RAM 8 GB, SSD 256 GB, Windows 11.

**Bahan uji (footage stok atau rekaman sendiri, tanpa wajah orang lain):**

- 1 narasi WAV/MP3 sekitar 3 menit
- 10 klip video dari HP (campur 1080p dan 4K, ada yang HEVC)
- 5 foto
- 1 lagu latar

Isi kolom **Hasil** dengan ✓ atau ✗. Tulis apa yang terjadi di **Catatan**, terutama untuk ✗.

| No | Langkah | Yang diharapkan | Hasil | Catatan |
|---|---|---|---|---|
| 1 | Pasang dari installer. SmartScreen: More info → Run anyway | Terpasang, ikon muncul di Start | | |
| 2 | Buka aplikasi. Di layar awal, jalankan Cek kemampuan laptop | Layar awal tanpa pesan galat; hasil cek menyebut H.264 dan WebGL2 tersedia | | |
| 3 | Proyek baru 9:16, 30 fps | Editor terbuka, timeline kosong | | |
| 4 | Masukkan narasi, 10 klip, 5 foto, 1 lagu sekaligus | Semua muncul di Bahan. Video menampilkan "menyiapkan" lalu siap | | |
| 5 | Catat lama menyiapkan 10 klip | Selesai, tidak macet | | menit: |
| 6 | Susun klip di Video 1, narasi di Narasi, lagu di Musik | Klip menempel berurutan | | |
| 7 | Potong (S), hapus (Delete), geser, pendekkan ujung klip | Semua bekerja; Ctrl+Z membatalkan | | |
| 8 | Pakai 10 efek dari galeri | Pratinjau berubah sesuai efek | | |
| 9 | Pakai 5 efek lewat Ctrl+K (coba 1 dengan salah ketik) | Efek ketemu dan terpasang | | |
| 10 | Pasang 3 transisi di sambungan klip | Transisi terlihat saat diputar | | |
| 11 | Tambah 2 teks (1 gaya ketik, 1 lower-third) | Teks terbaca, animasi jalan | | |
| 12 | Bekukan frame di tengah satu klip | Gambar diam 3 detik tersisip, sisa klip bergeser | | |
| 13 | Ubah satu klip ke kecepatan 0,5× | Klip melambat dan memanjang | | |
| 14 | Atur volume lagu 30 %, fade masuk/keluar | Suara lagu lebih pelan, halus di ujung | | |
| 15 | Simpan efek sendiri ("Simpan sebagai efek saya") | Muncul di tab Efek saya | | |
| 16 | Simpan (Ctrl+S), tutup proyek, buka lagi | Semua sama seperti sebelum ditutup | | |
| 17 | Ubah sesuatu, lalu matikan paksa lewat Task Manager. Buka lagi | Muncul tawaran Pulihkan; hasil pulih berisi perubahan terakhir | | |
| 18 | Tutup, pindahkan satu file bahan ke folder lain, buka proyek | Bahan ditandai merah; Cari file menyambungkan lagi | | |
| 19 | Ekspor seluruh video (±3 menit) | Selesai tanpa galat | | lama ekspor: |
| 20 | Buka hasil di Media Player Windows | Gambar dan suara sinkron dari awal sampai akhir | | |
| 21 | Bandingkan hasil dengan pratinjau di 3 titik | Warna, efek, dan teks sama | | |
| 22 | Task Manager: RAM saat diam di editor | Di bawah ±600 MB | | MB: |
| 23 | Task Manager: RAM saat memutar pratinjau | Tidak terus naik selama 2 menit | | MB: |
| 24 | Putar pratinjau dengan 3 efek bertumpuk | Lancar (tidak patah-patah berat); suara tidak putus | | kesan: |
| 25 | Proyek baru 16:9, masukkan 2 klip, ekspor 10 detik | Hasil 1920×1080 benar | | |
| 26 | Seret satu berkas `.cube` ke jendela | Terpasang sebagai efek warna | | |
| 27 | Bersihkan salinan kecil di layar awal, buka proyek lagi | Salinan dibuat ulang, proyek tetap bisa diedit | | |
| 28 | ＋ Baris ▾ → Video 3, taruh foto di Video 3 di atas klip Video 1 | Foto menutupi Video 1 di pratinjau dan hasil ekspor | | |
| 29 | ＋ Baris efek, taruh efek hitam-putih di Efek 2, pindahkan dengan ▼ sampai di bawah Video 3 | Hanya Video 1–2 yang hitam-putih, Video 3 tetap berwarna | | |
| 30 | Pasang 2 efek di waktu yang sama, lalu hapus baris Video 3 dan tekan Ctrl+Z | Kedua balok efek terlihat bersusun; baris Video 3 kembali beserta isinya | | |
| 31 | Pilih klip video HP, tekan T, crop kiri 20 % dan bawah 10 %, lalu ekspor | Tepi terbuang sama di pratinjau dan hasil ekspor; gambar tidak gepeng | | |
| 32 | Pilih klip, tekan G, pilih video lain | Klip berganti di tempat yang sama; Ctrl+Z mengembalikan | | |
| 33 | Tekan ? lalu coba P, H, A, U, B, R, `,` `.` `[` `]`, =, - di keyboard 60 % | Daftar pintasan muncul; tiap tombol bekerja sesuai daftar | | |
| 34 | Narasi + musik, nyalakan "Musik turun saat ada narasi", putar lalu ekspor | Musik mengecil halus saat narasi, sama di pratinjau dan hasil | | |
| 35 | Ekspor dengan "Samakan kerasnya suara" nyala, unggah percobaan ke YouTube (privat) | Volume terdengar wajar, tidak pecah | | |
| 36 | Tekan F di frame bertulisan teks | PNG 1080×1920 tersimpan, teks dan efek ikut | | |
| 37 | Ctrl+C / Ctrl+V, D, Shift+H, N lalu Shift+[ | Semua bekerja; Ctrl+Z membatalkan | | |
| 38 | Simpan proyek, tutup aplikasi, buka lagi. Klik namanya di **Proyek terakhir** | Ikon baru (huruf A-R jadi panah ke tombol play) di taskbar dan desktop; proyek langsung terbuka | | |
| 39 | Rekam suara di dekat kipas/AC, pasang di Narasi, Bersihkan suara Ringan lalu Kuat, putar dan ekspor | Desis berkurang di pratinjau setelah tulisan "Siap", hasil ekspor sama | | |
| 40 | Seret judul Timeline ke panel kanan, perlebar panel kiri, sembunyikan Pengaturan, tutup lalu buka lagi aplikasi, lalu **Reset tata letak** | Panel bertukar dan berubah ukuran; susunan sama setelah dibuka lagi; Reset mengembalikan susunan awal | | |
| 41 | Ekspor klip yang sama dari ARRthistic (Kualitas Tinggi) dan Premiere, putar berdampingan layar penuh; pilih adegan gelap, langit, gerakan cepat | Tidak ada beda yang terlihat; langit tidak bergaris; warna sama di HP dan laptop | | |
| 42 | Rekam video HDR10+ di S24, masukkan, tunggu siap, lalu ekspor | Warna wajar, tidak pucat dan tidak terlalu gelap dibanding di galeri HP | | |
| 43 | Rekam video 4K di HP, pasang di proyek 1080p, beri efek Ken Burns zoom 150 %, ekspor; bandingkan dengan zoom 150 % di Premiere | Detail (rambut, tulisan) sama tajamnya |  | |
| 44 | Beri Kabur radius 60 dan Blur gerak panjang 120 pada video bertulisan, ekspor | Kabur halus, tulisan tidak tampak berlapis/berbayang | | |
| 45 | Tekan F (simpan frame) | PNG berisi gambar frame, bukan hitam | | |
| 46 | Pasang Kubus 3D, Tetes air dan Transisi semut TV di sambungan dua klip, putar lalu ekspor | Mulai dari klip pertama, berakhir tepat di klip kedua, tanpa kedip hitam | | |
| 47 | Ketik `portra` lalu pasang Film Portra 400 pada video wajah; coba juga Film Velvia 50 pada pemandangan dan Film H/P Tri-X 400 | Kulit tetap natural, langit/daun tidak bergaris, hitam putih tanpa sisa warna | | |
| 48 | Ketik `lumetri`, pasang Koreksi warna. Geser Bayangan +60 lalu Terang −60 pada video langit cerah | Bagian gelap terangkat, langit tidak putih terbakar; video lama yang sudah memakai Koreksi warna tampak sama seperti sebelumnya | | |
| 49 | Klik di tengah klip video di timeline (tanpa menyeret) | Klip terpilih, playhead pindah ke titik yang diklik, klip tidak bergeser | | |
| 50 | Ctrl+G, tab Suara: tekan ▶ pada Wus naik 1, lalu klik kartunya di sambungan dua klip. Klik lagi di titik yang sama, lalu ekspor | Suara terdengar saat ▶ ditekan; masuk ke Suara 1 lalu Suara 2; ada di hasil ekspor; musik tidak mengecil | | |
| 51 | Pasang teks Bab modern. Di panel kanan pilih font Cormorant Garamond, matikan Tebal, nyalakan Miring. Lalu + Masukkan font: pilih file .ttf dari C:\Windows\Fonts (mis. arial.ttf). Simpan, tutup, buka lagi proyeknya, lalu ekspor | Pratinjau langsung berubah tiap pilihan; font baru dipakai teks terpilih; setelah dibuka lagi font tetap; hasil ekspor sama dengan pratinjau | | |
| 52 | Masukkan 3 video ke Video 1. Di Google Docs/Word buat tabel Waktu, Efek, Transisi, Teks dengan 4 baris (pakai waktu sambungan klip untuk transisi). Salin, klik 📋 Shotlist, tempel, Pasang. Lalu Ctrl+Z | Tabel hasil hijau/kuning/merah sesuai; efek dan teks ada di waktu yang benar; transisi di sambungan; Ctrl+Z membatalkan semuanya sekaligus | | |
| 53 | Proyek 16:9 baru. 📋 Shotlist → Buka file → pilih file shotlist .xlsx Anda. Hapus centang gambar pengganti, Pasang. Lalu masukkan beberapa video ke Video 1 (sambungannya dekat waktu transisi), buka Shotlist lagi, centang Hanya transisi, Pasang | Lembar "5. Shot List" terpilih; hampir semua hijau/abu-abu; kartu teks dan kartu bab dengan Cormorant; Hangat redup jadi balok panjang; peringatan transisi muncul; langkah kedua hanya menambah transisi | | |
| 54 | Proyek 16:9 baru (Video 1 kosong). 📋 Shotlist → Buka file .xlsx Anda. Pastikan "Isi Video 1 dengan gambar pengganti" tercentang, Pasang. Putar beberapa detik. Pilih satu klip pengganti, tekan G, pilih video | Video 1 berisi gambar uji per shot (nomor shot, ID katalog, Visual terbaca); efek Hangat redup/grain terlihat jelas di gambar uji; transisi ada di sambungan; pesan tidak merah; setelah G klip itu jadi video dengan efek tetap | | |
| 55 | Panel Bahan → + Warna solid → Hitam. Lalu Krem, lalu warna bebas. Seret Hitam ke Video 1 dan Krem ke Video 2, ekspor 5 detik | Tiga bahan warna muncul; memilih Hitam lagi tidak menambah bahan baru; pratinjau dan hasil ekspor berwarna sesuai | | |
| 56 | Pasang teks Teks dramatis. Seret teksnya di pratinjau ke kiri atas, lalu Ctrl+Z. Lalu tekan ⤒ dan ⇥, isi X = −10, lalu Reset. Ekspor 5 detik dengan teks digeser | Kotak garis putus-putus ikut teks; Ctrl+Z mengembalikan satu kali seret; tombol rata menempelkan teks 6 % dari tepi; Reset kembali ke tengah; posisi di hasil ekspor sama | | |
| 57 | Pasang Teks mesin ketik, tulis kalimat pendek, tekan ⌨ + Bunyi mesin ketik, putar lalu ekspor | Klip suara muncul di baris Suara mulai di awal teks; ketukan terdengar pas dengan huruf yang muncul; ada di hasil ekspor | | |
| 58 | Pada video aksi, pasang Bilah sinema, Impact frame (1 detik), Garis kecepatan (klik titik di wajah), Halftone, Komik, Duotone merah satu per satu; putar dan ekspor | Bilah masuk dan keluar halus; impact frame berkedip lalu kembali normal; garis mengarah ke titik; semua sama di hasil ekspor | | |
| 59 | Layar awal → Buat thumbnail. Tulis judul sendiri, coba keenam templat, seret tulisan, ⇥, A+ dua kali, lalu Ctrl+Z | Pratinjau langsung berubah; huruf Anton/Oswald/Caslon tampil (bukan font biasa); Ctrl+Z membatalkan satu langkah | | |
| 60 | Masukkan gambar foto tokoh (JPG HP), ✂ Potong tokoh → Film / foto asli (pertama kali: tunggu unduhan) | Progres unduhan tampil sampai 100 %; tokoh terpotong rapi dalam ±30 detik | | detik: |
| 61 | Putuskan Wi-Fi saat unduhan model kedua (Anime / kartun) berjalan, lalu sambungkan lagi dan ulangi | Pesan galat jelas; percobaan kedua berhasil | | |
| 62 | Potong tokoh dari gambar anime, rapikan rambut dengan Kuas Hapus/Kembalikan, lalu Ctrl+Z | Kuas mengikuti kursor; bagian terhapus tampak samar; Ctrl+Z membatalkan satu sapuan | | |
| 63 | Cari frame terbaik pada video episode 10 menit | 6 frame muncul dalam ±1 menit; tidak ada frame hitam atau buram; frame terpilih tajam dalam ukuran penuh | | detik: |
| 64 | Simpan gambar, unggah sebagai thumbnail video privat di YouTube | Diterima YouTube; tajam; warna sama | | |
| 65 | Tutup aplikasi, buka lagi, klik thumbnail di Thumbnail terakhir; lalu hapus satu thumbnail lain | Semua isian, potongan dan foto kembali; hapus bertanya dulu lalu hilang dari daftar | | |
| 66 | Masukkan 2 video, 2 foto, 1 suara, lalu pasang shotlist dengan gambar pengganti. Lipat dan buka tiap kelompok di panel Bahan | Kelompok Video, Gambar, Suara, Gambar pengganti shot dengan jumlah benar; pengganti terlipat | | |
| 67 | Klik ✕ pada video yang dipakai di timeline → Hapus. Lalu Ctrl+Z | Muncul pertanyaan dengan jumlah klip; bahan dan klipnya hilang; Ctrl+Z mengembalikan keduanya | | |
| 68 | Seret footage panjang dari Bahan ke gambar pengganti shot 1; lalu potong footage lain di Video 2 dan seret ke shot 2 | Shot langsung terisi sepanjang shot; klip Video 2 pindah, tidak tertinggal atau hilang; transisi tetap | | |
| 69 | Seret footage 2 detik ke shot 5 detik, lalu footage kedua ke sisa shot. Alt + seret footage kedua | Footage pertama mengisi awal, sisa tetap pengganti lalu terisi footage kedua; Alt + seret mengganti bagian yang tampil tanpa menggeser klip | | |
| 70 | Beri klip efek Hangat + crop + volume 50 %, 📋 Salin efek, pilih 2 klip lain, Ctrl+Shift+V, putar dan ekspor | Kedua klip ikut berefek dan ber-crop; efek shot yang sudah menutupi klip tidak dobel; sama di hasil ekspor | | |
| 71 | Pilih klip video, Ctrl + roda (atau cubit touchpad) di wajah orang di pratinjau sampai ±200 %, lalu seret gambar ke kiri. Ctrl+Z sekali | Zoom berpusat di kursor (wajah tetap di bawah kursor); gambar tajam; Ctrl+Z hanya mengurungkan seretan | | |
| 72 | Ketik Zoom 60 % pada klip mode Isi penuh, lalu Utuh + latar blur; ekspor 1080p | Isi penuh: sisa layar hitam/baris bawah terlihat; Utuh + latar blur: latar blur penuh, gambar kecil di depannya; ekspor sama dengan pratinjau | | |
| 73 | 📋 Salin efek dari klip ber-zoom, tempel ke klip berikutnya; lalu Reset ukuran & posisi | Klip tujuan ikut ber-zoom dan bergeser sama; Reset mengembalikan 100 % di tengah | | |
| 74 | Laptop: buka proyek, klik 📱 HP, pilih folder Syncthing, Pindahkan | Bahan pindah ke `bahan/`, `.arrthistic/proxy` berisi salinan kecil, proyek tetap bisa diputar; tombol jadi 📱 ✓ HP | | |
| 75 | Pasang APK di HP, buka, izinkan Akses semua file, jalankan Cek HP | Folder bisa ditulis-dibaca; video DCIM diputar dan melompat ke 50 % dalam < 1 detik | | |
| 76 | HP: Buka proyek dari folder Sync (dengan `**/bahan` di Ignore Patterns) | Video tampil dari salinan kecil; tidak ada ⏳; Ekspor bertuliskan (laptop) | | |
| 77 | HP: potong klip, tambah efek, masukkan 1 video dari Kamera, tutup. Laptop: buka proyek | Perubahan dari HP ada; video baru ada di `dari-hp/` dan dibuatkan salinan kecil; ekspor jalan | | |
| 78 | Buka proyek yang sama di laptop dan HP | Perangkat kedua menampilkan "Proyek sedang dibuka" dengan nama perangkat pertama; Buka hanya-lihat tidak menimpa | | |
| 79 | Ubah proyek di laptop dan HP saat Syncthing dijeda, lalu sinkronkan dan buka | Muncul pilihan versi; versi lain ada di `.arrthistic/cadangan` | | |
| 80 | HP: cubit timeline, tekan lama klip → Duplikat; buka lembar Bahan dan Pengaturan | Zoom mengikuti jari; menu muncul setelah ±0,5 detik; lembar bisa ditutup | | |
| 81 | HP: putar ke mendatar di editor, lalu tegak lagi; buka Galeri efek dan pilih satu efek | Mendatar: pratinjau kiri, timeline kanan dengan baris Video 1 terlihat, tidak ada tombol tertutup bar sistem; pekerjaan tidak hilang saat diputar; galeri penuh layar dan tertutup setelah memilih | | |
| 82 | HP: ＋ Media → Masukkan file → ketuk ＋ pada video; pilih klip → Kecepatan 2×, Volume, Ukuran; ✓ Selesai; cubit timeline dan pratinjau | Klip muncul di Video 1 pada playhead; baris alat berganti sesuai pilihan; panel penggeser bekerja; cubit hanya memperbesar timeline/gambar, halaman tidak membesar | | |

## Bila ada ✗

Tulis langkah, apa yang terlihat, dan pesan galat (salin teksnya). Untuk masalah kecepatan atau ekspor, buka **Cek kemampuan laptop** di layar awal, klik **Mulai cek**, lalu **Simpan ke berkas**, dan lampirkan laporannya. Laporan itu hanya berisi kemampuan laptop, bukan isi proyek.
