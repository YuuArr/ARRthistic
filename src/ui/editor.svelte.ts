// Keadaan editor yang dibagi semua panel: proyek (lewat riwayat), pilihan, playhead, status bahan, pesan.
/* eslint-disable svelte/prefer-svelte-reactivity -- Set di sini hanya lokal sementara dalam fungsi, bukan keadaan tampilan. */
import type { Backend } from '../backend';
import type { Kemampuan } from '../cek/cek';
import type { DefEfek } from '../efek/format';
import type { Pustaka } from '../efek/pustaka';
import type { Bahan, Baris, Proyek, TingkatBersih } from '../inti/model';
import { validasiEfek } from '../efek/format';
import type { AlatEkspor } from '../ekspor/ekspor';
import { gambarFramePng } from '../ekspor/frame-gambar';
import { buatResep, pasangBerkas, type UjiShader } from '../efek/pasang';
import { cekPengganti, keTeksProyek } from '../inti/simpan';
import {
  tambahBaris, tambahFont, aturBalok, aturMasuk, hapusBahan, isiPengganti, salinEfekKlip, tempelEfekKlip, type SalinanEfekKlip, aturDuck, aturKlip, aturMagnet, aturPenanda, bekukanFrame, duplikat, hapusRapat, salinItem, tempel, type Salinan, gabung, gantiBahan, hapus, potongDi, Riwayat, trim, tambahBahan, tambahEfek, tambahKlip, tambahTeks, tambahTransisi, type Perintah,
} from '../inti/perintah';
import { akhirItem, akhirProyek, klipBaris } from '../inti/timeline';
import { argsBersih, argsFrameFoto, argsGelombang } from '../media/ffmpeg-args';
import { detikSumber, keFrame } from '../inti/waktu';
import { labelBaris } from '../inti/baris';
import { urlSuara, type SuaraEfek } from '../suara/katalog';
import { AntreanImpor } from '../media/impor';
import type { Pemutar } from '../render/pemutar';
import { barisTransisi, barisUntukBahan, barisUntukSuaraEfek, sasaranEfek, type Pilihan } from './aturan';
import { catatPakai } from './simpanan-lokal';
import { FILTER_FONT, FILTER_MEDIA, FILTER_PROYEK, T } from './teks-ui';
import { daftarkanFont } from '../render/font';
import { labelWaktu, perintahShotlist, ringkasDilewati, type RencanaShot } from '../shotlist/shotlist';
import { berkasFont, keluargaDariPath, FONT_BAWAAN_TEKS } from '../media/font-pengguna';
import { bahanFoto, perintahPengganti, rentangPengganti, video1Kosong } from '../shotlist/pengganti';
import { gambarSolid, gambarUji, namaWarna, pngDari, rapikanWarna } from '../media/gambar-dibuat';
import { batasTata, gayaBalokPada, geserUntukRata, pengukurKanvas, tataBalok, type ArahRata, type Batas, type Pengukur } from '../render/teks';
import type { BalokTeks, Bingkai, Klip } from '../inti/model';
import { rencanaFrame } from '../render/rencana';
import { diDalam, FOLDER_BAHAN, FOLDER_DARI_HP, FOLDER_DATA, gabungPath, namaUnik, rencanaSiapHp } from '../inti/siap-hp';
import { folderDari } from '../inti/model';
import { bisa, TEKS_LAPTOP } from '../platform';
import { tampilan } from './tampilan.svelte';
import { bacaUkuranDiPeramban, infoDariUkuran, jenisDariNama } from '../media/info-hp';
import { kotakKlip, zoomDiTitik } from '../inti/bingkai';
import { keWav, sintesisKetik, waktuKetik } from '../suara/bunyi-ketik';

export type StatusBahan = { tahap: 'menormalisasi' | 'menyiapkan' | 'siap'; persen: number };

export class Editor {
  proyek = $state.raw<Proyek>(null as unknown as Proyek);
  pilihan = $state.raw<Pilihan | null>(null);
  playhead = $state(0);
  pathProyek = $state<string | null>(null);
  /** Folder proyek berisi .arrthistic/ (sudah "Siapkan untuk HP"): proxy/gelombang disimpan di sana. */
  siapHp = $state(false);
  /** Proyek sedang dibuka di perangkat lain: semua bisa dilihat dan dicoba, tapi tidak disimpan ke berkas. */
  hanyaLihat = $state<string | null>(null);
  /** Dipanggil sesudah proyek disimpan ke berkas baru (App mengambil kunci proyek siap HP). */
  onPathBerubah: () => void = () => {};
  status = $state.raw<Record<string, StatusBahan>>({});
  pesan = $state.raw<{ teks: string; galat: boolean; id: number } | null>(null);
  /** Bahan yang sedang diseret ke timeline. */
  seret = $state.raw<{ bahanId: string; x: number; y: number } | null>(null);
  pemutar = $state.raw<Pemutar | undefined>(undefined);
  /** Gambar gelombang suara per bahan (path PNG di cache); tidak disimpan di proyek. */
  gelombang = $state.raw<Record<string, string>>({});
  /** Salinan suara bersih yang sedang dibuat / gagal, kunci "bahanId|tingkat". */
  bersihJalan = $state.raw<Set<string>>(new Set());
  bersihGagal = $state.raw<Set<string>>(new Set());
  /** Naik tiap kali isi pustaka efek berubah (pasang, simpan resep, hapus). */
  versiPustaka = $state(0);
  versiFont = $state(0);
  /** Papan salin internal (Ctrl+C / Ctrl+V). */
  papanSalin = $state.raw<{ jenis: Pilihan['jenis']; isi: Salinan } | null>(null);
  /** "Salin efek" klip: pengaturan + balok efek di atasnya, untuk ditempel ke klip lain. */
  papanEfek = $state.raw<{ nama: string; isi: SalinanEfekKlip } | null>(null);
  /** Alat render ukuran penuh (diisi App) untuk menyimpan frame sebagai gambar. */
  buatAlatEkspor: (() => AlatEkspor) | null = null;
  /** Uji kompilasi shader (diisi App bila WebGL tersedia). */
  ujiShader: UjiShader = () => null;
  /** Naik tiap kali proyek berubah lewat riwayat (untuk simpan otomatis & tombol urung). */
  versi = $state(0);
  tersimpanDiVersi = $state(0);
  readonly riwayat: Riwayat;
  readonly antrean: AntreanImpor;
  private nomorPesan = 0;

  constructor(
    readonly backend: Backend,
    readonly pustaka: Pustaka,
    kemampuan: Kemampuan,
    awal: Proyek,
    path: string | null = null,
  ) {
    this.proyek = awal;
    this.pathProyek = path;
    this.riwayat = new Riwayat(awal);
    this.riwayat.berubah = (p) => {
      this.proyek = p;
      this.versi++;
    };
    this.antrean = new AntreanImpor(backend, kemampuan);
    this.antrean.onBahanSiap = (b) => this.perbaruiBahan(b);
    this.antrean.onGagal = (path, pesan) => this.beritahu(`${namaBerkas(path)}: ${pesan}`, true);
    this.antrean.onProgres = (id, langkah, persen) =>
      this.aturStatus(id, { tahap: langkah === 'normalisasi' ? 'menormalisasi' : 'menyiapkan', persen });
    this.antrean.folderKeluaran = async (langkah) => {
      const data = this.folderData();
      if (!data) return this.backend.folderCache();
      const folder = gabungPath(data, langkah === 'normalisasi' ? 'kerja' : 'proxy');
      await this.backend.buatFolder(folder);
      return folder;
    };
    if (!bisa().ffmpeg)
      this.antrean.probeTanpaFfmpeg = async (path) => {
        const jenis = jenisDariNama(path);
        if (!jenis) throw new Error('Jenis file tidak dikenal.');
        return { jenis, info: infoDariUkuran(jenis, await bacaUkuranDiPeramban(this.backend.urlDari(path), jenis)) };
      };
  }

  /**
   * HP: file dari luar folder proyek disalin dulu ke <proyek>/dari-hp/ (nama unik) supaya ikut tersinkron
   * ke laptop. Proyek yang belum disimpan diminta disimpan dulu. null = batal.
   */
  async salinKeDariHp(paths: string[]): Promise<string[] | null> {
    if (bisa().ffmpeg) return paths;
    if (!this.pathProyek && !(await this.simpan())) {
      this.beritahu('Simpan proyek dulu supaya file dari HP punya tempat di folder proyek.', true);
      return null;
    }
    const folder = folderDari(this.pathProyek!);
    const tujuan = gabungPath(folder, FOLDER_DARI_HP);
    const luar = paths.filter((p) => !diDalam(folder, p));
    if (!luar.length) return paths;
    await this.backend.buatFolder(tujuan);
    const ada = new Set((await this.backend.daftarFolder(tujuan)).map((x) => x.nama.toLowerCase()));
    const hasil: string[] = [];
    for (const p of paths) {
      if (diDalam(folder, p)) {
        hasil.push(p);
        continue;
      }
      const nama = namaUnik(namaBerkas(p), ada);
      ada.add(nama.toLowerCase());
      const ke = gabungPath(tujuan, nama);
      try {
        await this.backend.salinBerkas(p, ke);
        hasil.push(ke);
      } catch (e) {
        this.beritahu(`${namaBerkas(p)}: gagal disalin (${e instanceof Error ? e.message : String(e)})`, true);
      }
    }
    return hasil;
  }

  /** <proyek>/.arrthistic bila proyek siap HP, selain itu null. */
  folderData(): string | null {
    return this.siapHp && this.pathProyek ? gabungPath(folderDari(this.pathProyek), FOLDER_DATA) : null;
  }

  /** Periksa apakah folder proyek sudah siap HP (ada .arrthistic/). */
  async periksaSiapHp(): Promise<boolean> {
    if (!this.pathProyek) return (this.siapHp = false);
    try {
      const isi = await this.backend.daftarFolder(folderDari(this.pathProyek));
      this.siapHp = isi.some((x) => x.folder && x.nama === FOLDER_DATA);
    } catch {
      this.siapHp = false;
    }
    return this.siapHp;
  }

  /**
   * "📱 Siapkan untuk HP": bahan ke <proyek>/bahan, salinan kerja & proxy ke .arrthistic/, lalu buat
   * proxy dan gelombang yang belum ada, dan simpan. Tidak bisa diurungkan (berkas dipindah).
   */
  async siapkanUntukHp(mode: 'pindah' | 'salin', onProgres: (selesai: number, total: number) => void = () => {}): Promise<{ gagal: string[] }> {
    if (!this.pathProyek && !(await this.simpan())) return { gagal: ['Proyek belum disimpan.'] };
    const pathProyek = this.pathProyek!;
    const folder = folderDari(pathProyek);
    let namaAda = new Set<string>();
    try {
      namaAda = new Set((await this.backend.daftarFolder(gabungPath(folder, FOLDER_BAHAN))).map((x) => x.nama.toLowerCase()));
    } catch {
      /* folder bahan belum ada */
    }
    const r = rencanaSiapHp(this.proyek, pathProyek, namaAda);
    const gagal: string[] = [];
    const berhasil = new Set<string>();
    let n = 0;
    for (const l of r.langkah) {
      try {
        if (l.jenis === 'bahan' && mode === 'salin') await this.backend.salinBerkas(l.dari, l.ke);
        else await this.backend.pindahBerkas(l.dari, l.ke);
        berhasil.add(l.dari);
      } catch (e) {
        gagal.push(`${namaBerkas(l.dari)}: ${e instanceof Error ? e.message : String(e)}`);
      }
      onProgres(++n, r.langkah.length);
    }
    // Path hanya diganti untuk berkas yang benar-benar berhasil dipindah/disalin.
    const lama = new Map(this.proyek.bahan.map((b) => [b.id, b]));
    const pilih = (asal: string | null, baru: string | null) => (asal && !berhasil.has(asal) ? asal : baru);
    this.riwayat.perbaruiSemua((p) => ({
      ...p,
      bahan: p.bahan.map((b) => {
        const rb = r.proyek.bahan.find((x) => x.id === b.id);
        const a = lama.get(b.id);
        if (!rb || !a) return b;
        return { ...b, path: pilih(a.path, rb.path)!, pathKerja: pilih(a.pathKerja, rb.pathKerja), pathProxy: pilih(a.pathProxy, rb.pathProxy) };
      }),
    }));
    await this.backend.buatFolder(gabungPath(folder, FOLDER_DATA));
    this.siapHp = true;
    this.gelombang = {};
    await this.simpan();
    await this.siapkanSetelahBuka();
    return { gagal };
  }

  get bisaUrungkan() {
    void this.versi;
    return this.riwayat.bisaUrungkan;
  }
  get bisaUlangi() {
    void this.versi;
    return this.riwayat.bisaUlangi;
  }

  beritahu(teks: string, galat = false) {
    this.pesan = { teks, galat, id: ++this.nomorPesan };
  }

  /** Jalankan perintah; galat ditampilkan sebagai pesan, proyek tidak berubah. */
  lakukan(c: Perintah, kunciGabung?: string): boolean {
    try {
      this.riwayat.lakukan(c, kunciGabung);
      this.rapikanPilihan();
      void this.pastikanSuaraBersih();
      return true;
    } catch (e) {
      this.beritahu(e instanceof Error ? e.message : String(e), true);
      return false;
    }
  }

  urungkan() {
    if (this.riwayat.urungkan()) this.rapikanPilihan();
  }
  ulangi() {
    if (this.riwayat.ulangi()) this.rapikanPilihan();
  }

  async keFrame(f: number) {
    const akhir = akhirProyek(this.proyek);
    const frame = Math.min(akhir, Math.max(0, Math.round(f)));
    this.playhead = frame;
    await this.pemutar?.ke(frame);
  }

  mainJeda() {
    const p = this.pemutar;
    if (!p) return;
    if (p.berjalan) p.jeda();
    else p.main();
  }

  async pilihDanImpor() {
    const paths = await this.backend.dialogBuka({ judul: 'Masukkan file', filter: FILTER_MEDIA, banyak: true });
    if (!paths?.length) return;
    const efek = paths.filter((p) => /\.(efek|cube)$/i.test(p));
    const font = paths.filter(berkasFont);
    const media = paths.filter((p) => !/\.(efek|cube)$/i.test(p) && !berkasFont(p));
    if (efek.length) await this.pasang(efek);
    if (font.length) await this.masukkanFontDari(font);
    if (media.length) await this.impor(media);
  }

  /** Pasang efek, teks, dan transisi dari shotlist sebagai satu langkah urung. */
  /**
   * Pasang hasil shotlist (satu langkah urung). pengganti: bila Video 1 kosong, isi dulu dengan gambar uji per shot
   * supaya efek dan transisi bisa dicek; nanti tiap klip diganti footage (G).
   */
  async pasangShotlist(rencana: RencanaShot[], dipakai: Set<number>, o: { hanyaTransisi?: boolean; pengganti?: boolean } = {}): Promise<boolean> {
    const hanyaTransisi = !!o.hanyaTransisi;
    const daftar: Perintah[] = [];
    let jumlahPengganti = 0;
    if (o.pengganti && !hanyaTransisi && video1Kosong(this.proyek.klip)) {
      const rentang = rentangPengganti(rencana, dipakai);
      try {
        const folder = await this.backend.folderBeku();
        const { lebar, tinggi, fps } = this.proyek;
        const bahan = [];
        for (const r of rentang) {
          const id = crypto.randomUUID();
          const nama = r.judul.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
          const path = `${folder}/pengganti-${nama}-${id.slice(0, 8)}.png`;
          const waktu = `${labelWaktu(r.mulai / fps)}–${labelWaktu((r.mulai + r.durasi) / fps)}`;
          await this.tulisBerkas(path, await pngDari(lebar, tinggi, (ctx) => gambarUji(ctx, lebar, tinggi, { judul: r.judul, waktu, visual: r.visual })));
          bahan.push(bahanFoto(id, path, lebar, tinggi));
        }
        daftar.push(perintahPengganti(rentang, bahan));
        jumlahPengganti = bahan.length;
        for (const b of bahan) this.aturStatus(b.id, { tahap: 'siap', persen: 100 });
      } catch (e) {
        this.beritahu(`Gambar pengganti gagal dibuat: ${e instanceof Error ? e.message : String(e)}`, true);
        return false;
      }
    }
    const { perintah, dilewati } = perintahShotlist(rencana, dipakai, { hanyaTransisi });
    daftar.push(perintah);
    const sebelum = this.proyek;
    if (!this.lakukan(daftar.length > 1 ? gabung('Pasang dari shotlist', daftar) : perintah)) return false;
    const q = this.proyek;
    const n = (q.efek.length - sebelum.efek.length) + (q.teks.length - sebelum.teks.length) + (q.transisi.length - sebelum.transisi.length);
    const ganti = jumlahPengganti ? ` ${jumlahPengganti} gambar pengganti di Video 1: pilih klip lalu tekan G untuk menggantinya dengan footage.` : '';
    // Transisi yang dilewati bukan galat: memang menunggu footage.
    this.beritahu(`Shotlist: ${n} efek/teks/transisi dipasang (Ctrl+Z untuk membatalkan semuanya).${ganti}${dilewati.length ? ` ${ringkasDilewati(dilewati)}` : ''}`);
    return true;
  }

  /** Tulis berkas utuh lewat backend; bila gagal, berkas setengah jadi dibuang. */
  private async tulisBerkas(path: string, data: Uint8Array) {
    const id = await this.backend.tulisMulai(path);
    try {
      await this.backend.tulisTambah(id, data);
      await this.backend.tulisSelesai(id);
    } catch (e) {
      await this.backend.tulisBatal(id).catch(() => {});
      throw e;
    }
  }

  /** "+ Warna solid": gambar satu warna seukuran proyek jadi bahan foto (dipakai ulang bila warna dan ukurannya sama). */
  async tambahWarnaSolid(warnaMentah: string): Promise<Bahan | null> {
    const warna = rapikanWarna(warnaMentah);
    if (!warna) {
      this.beritahu(`Warna "${warnaMentah}" tidak dikenal. Tulis seperti #000000.`, true);
      return null;
    }
    const { lebar, tinggi } = this.proyek;
    try {
      const path = `${await this.backend.folderBeku()}/warna-${namaWarna(warna).replace('#', '').toLowerCase()}-${lebar}x${tinggi}.png`;
      const ada = this.proyek.bahan.find((b) => b.path === path);
      if (ada) {
        this.beritahu(`Warna ${namaWarna(warna)} sudah ada di Bahan. ${tampilan.ringkas ? 'Ketuk ＋ untuk menaruhnya di timeline.' : 'Seret ke baris video.'}`);
        return ada;
      }
      if (!(await this.backend.adaBerkas([path]))[0]) await this.tulisBerkas(path, await pngDari(lebar, tinggi, (ctx) => gambarSolid(ctx, lebar, tinggi, warna)));
      const b = bahanFoto(crypto.randomUUID(), path, lebar, tinggi);
      if (!this.lakukan(tambahBahan(b))) return null;
      this.aturStatus(b.id, { tahap: 'siap', persen: 100 });
      this.beritahu(`Warna solid ${namaWarna(warna)} ditambahkan ke Bahan. ${tampilan.ringkas ? 'Ketuk ＋ untuk menaruhnya di timeline.' : 'Seret ke baris video mana saja.'}`);
      return b;
    } catch (e) {
      this.beritahu(`Warna solid gagal dibuat: ${e instanceof Error ? e.message : String(e)}`, true);
      return null;
    }
  }

  /** Tombol "+ Masukkan font" di panel teks. */
  async pilihFont() {
    const paths = await this.backend.dialogBuka({ judul: 'Masukkan font', filter: FILTER_FONT, banyak: true });
    if (paths?.length) await this.masukkanFontDari(paths);
  }

  /**
   * Salin berkas font ke folder data aplikasi, daftarkan, lalu tambahkan ke proyek.
   * Bila satu balok teks sedang dipilih, font terakhir langsung dipakai (satu langkah urung).
   */
  async masukkanFontDari(paths: string[]): Promise<string | null> {
    let terakhir: string | null = null;
    for (const asal of paths) {
      try {
        const r = await fetch(this.backend.urlDari(asal));
        if (!r.ok) throw new Error(`berkas tidak bisa dibaca (${r.status})`);
        const data = await r.arrayBuffer();
        const keluarga = keluargaDariPath(asal, [...FONT_BAWAAN_TEKS, ...(this.proyek.font ?? []).map((f) => f.keluarga)]);
        try {
          await daftarkanFont(keluarga, data.slice(0));
        } catch {
          throw new Error('bukan berkas font yang sah atau rusak');
        }
        const ext = asal.slice(asal.lastIndexOf('.')).toLowerCase();
        const aman = keluarga.replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 40) || 'font';
        const path = `${await this.backend.folderBeku()}/font-${aman}-${Date.now().toString(36)}${ext}`;
        const id = await this.backend.tulisMulai(path);
        try {
          await this.backend.tulisTambah(id, new Uint8Array(data));
          await this.backend.tulisSelesai(id);
        } catch (e) {
          await this.backend.tulisBatal(id).catch(() => {});
          throw e;
        }
        const pil = this.pilihan;
        const tambah = tambahFont({ keluarga, path });
        this.lakukan(pil?.jenis === 'teks' && pil.ids.length ? gabung('Masukkan font', [tambah, ...pil.ids.map((x) => aturBalok(x, { font: keluarga }))]) : tambah);
        this.versiFont++;
        terakhir = keluarga;
        this.beritahu(`Font "${keluarga}" dimasukkan.${pil?.jenis === 'teks' ? ' Dipakai di teks terpilih.' : ' Pilih teks, lalu pilih font ini di panel kanan.'}`);
      } catch (e) {
        this.beritahu(`Font ${namaBerkas(asal)} gagal dimasukkan: ${e instanceof Error ? e.message : String(e)}`, true);
      }
    }
    return terakhir;
  }

  /** Setelah proyek dibuka: muat font pengguna dari folder data. Yang hilang: teks memakai font cadangan. */
  async muatFontProyek() {
    const hilang: string[] = [];
    for (const f of this.proyek.font ?? []) {
      try {
        await daftarkanFont(f.keluarga, this.backend.urlDari(f.path));
      } catch {
        hilang.push(f.keluarga);
      }
    }
    this.versiFont++;
    if (hilang.length) this.beritahu(`Font tidak ditemukan: ${hilang.join(', ')}. Teks memakai font cadangan sampai font dimasukkan lagi.`, true);
  }

  async impor(paths: string[]): Promise<Bahan[]> {
    const disalin = await this.salinKeDariHp(paths);
    if (!disalin) return [];
    const bahan = await this.antrean.impor(disalin);
    for (const b of bahan) {
      this.lakukan(tambahBahan(b));
      this.aturStatus(b.id, { tahap: b.jenis === 'video' && bisa().ffmpeg ? 'menyiapkan' : 'siap', persen: 0 });
    }
    if (bahan.length) this.beritahu(`${bahan.length} file dimasukkan.`);
    for (const b of bahan) void this.buatGelombang(b);
    return bahan;
  }

  /** Ganti bahan sebuah klip; posisi dan panjang tetap. */
  gantiKlip(klipId: string, bahanId: string): boolean {
    const ok = this.lakukan(gantiBahan(klipId, bahanId));
    if (ok) this.beritahu('Klip diganti. Ctrl+Z untuk membatalkan.');
    return ok;
  }

  /** Pilih file baru lalu pakai untuk menggantikan klip terpilih. */
  async gantiDenganFile() {
    const pil = this.pilihan;
    if (pil?.jenis !== 'klip' || pil.ids.length !== 1) {
      this.beritahu('Pilih satu klip dulu, lalu tekan G untuk mengganti filenya.', true);
      return;
    }
    const paths = await this.backend.dialogBuka({ judul: 'Ganti file klip', filter: FILTER_MEDIA.filter((f) => !f.ekstensi.includes('efek')) });
    if (!paths?.length) return;
    const ada = this.proyek.bahan.find((b) => b.path === paths[0]);
    const b = ada ?? (await this.impor(paths.slice(0, 1)))[0];
    if (b) this.gantiKlip(pil.ids[0], b.id);
  }

  /** A/U: pangkas awal atau akhir semua yang dipilih sampai playhead (satu langkah urung). */
  pangkasKePlayhead(sisi: 'awal' | 'akhir') {
    const pil = this.pilihan;
    if (!pil || pil.jenis === 'transisi') return;
    const f = this.playhead;
    const semua = [...this.proyek.klip, ...this.proyek.efek, ...this.proyek.teks].filter((x) => pil.ids.includes(x.id));
    const kena = semua.filter((x) => f > x.mulai && f < akhirItem(x));
    if (!kena.length) {
      this.beritahu('Playhead harus berada di dalam yang dipilih untuk memangkas.', true);
      return;
    }
    this.lakukan(gabung('Pangkas', kena.map((x) => trim(x.id, sisi, f))));
  }

  /** Pilih item yang baru muncul sesudah sebuah perintah (hasil tempel/duplikat). */
  private pilihYangBaru(jenis: Pilihan['jenis'], lama: Set<string>) {
    const p = this.proyek;
    const daftar = jenis === 'klip' ? p.klip : jenis === 'efek' ? p.efek : jenis === 'teks' ? p.teks : [];
    const ids = daftar.map((x) => x.id).filter((id) => !lama.has(id));
    if (ids.length) this.pilihan = { jenis, ids };
  }

  private semuaId() {
    const p = this.proyek;
    return new Set([...p.klip, ...p.efek, ...p.teks].map((x) => x.id));
  }

  /** Hapus bahan dari panel. Klip yang memakainya ikut terhapus (sudah ditanyakan di panel). */
  hapusBahanIni(bahanId: string) {
    const b = this.proyek.bahan.find((x) => x.id === bahanId);
    if (!b) return;
    const jumlah = this.proyek.klip.filter((k) => k.bahanId === bahanId).length;
    if (this.lakukan(hapusBahan(bahanId))) {
      this.beritahu(`${namaBerkas(b.path)} dihapus${jumlah ? ` beserta ${jumlah} klip` : ''}. Ctrl+Z untuk membatalkan.`);
    }
  }

  /** Jatuhkan footage ke gambar pengganti shot: langsung mengganti, panjang mengikuti shot. */
  isiGambarPengganti(penggantiId: string, sumber: { bahanId: string } | { klipId: string }): boolean {
    const sebelum = new Set(this.proyek.klip.map((k) => k.id));
    const pengganti = this.proyek.klip.find((k) => k.id === penggantiId);
    if (!pengganti || !this.lakukan(isiPengganti(penggantiId, sumber))) return false;
    const baru = this.proyek.klip.find((k) => !sebelum.has(k.id) && k.mulai === pengganti.mulai && k.baris === pengganti.baris);
    if (baru) this.pilihan = { jenis: 'klip', ids: [baru.id] };
    const sisa = baru && baru.durasi < pengganti.durasi;
    this.beritahu(sisa
      ? 'Footage lebih pendek dari shot: sisa shot tetap gambar pengganti, jatuhkan footage kedua ke sana.'
      : 'Gambar pengganti diganti footage. Alt + seret klip untuk menggeser isinya.');
    return true;
  }

  /** Alt + seret klip: geser bagian footage yang tampil (satu seret = satu langkah urung). */
  geserIsiKlip(klipId: string, masuk: number, kunci: string) {
    this.lakukan(aturMasuk(klipId, masuk), kunci);
  }

  /** Ctrl+Shift+C: salin pengaturan dan efek klip terpilih. */
  salinEfek() {
    const pil = this.pilihan;
    if (pil?.jenis !== 'klip' || pil.ids.length !== 1) {
      this.beritahu('Pilih satu klip yang efeknya mau disalin.', true);
      return;
    }
    const k = this.proyek.klip.find((x) => x.id === pil.ids[0]);
    const b = k && this.proyek.bahan.find((x) => x.id === k.bahanId);
    if (!k || !b) return;
    const isi = salinEfekKlip(this.proyek, k.id);
    this.papanEfek = { nama: namaBerkas(b.path), isi };
    this.beritahu(`Efek ${namaBerkas(b.path)} disalin (${isi.balok.length} efek + pengaturan klip). Pilih klip lain lalu Tempel efek (Ctrl+Shift+V).`);
  }

  /** Ctrl+Shift+V: tempel efek yang disalin ke klip-klip terpilih. */
  tempelEfek() {
    const s = this.papanEfek;
    const pil = this.pilihan;
    if (!s) {
      this.beritahu('Belum ada efek yang disalin. Pilih klip lalu Salin efek (Ctrl+Shift+C).', true);
      return;
    }
    if (pil?.jenis !== 'klip' || !pil.ids.length) {
      this.beritahu('Pilih klip tujuan dulu.', true);
      return;
    }
    const sebelum = this.proyek.efek.length;
    if (this.lakukan(tempelEfekKlip(s.isi, pil.ids))) {
      const tambah = this.proyek.efek.length - sebelum;
      this.beritahu(`Efek ditempel ke ${pil.ids.length} klip${tambah ? ` (${tambah} balok efek baru)` : ' (efeknya sudah ada di atas klip, hanya pengaturan klip)'}.`);
    }
  }

  /** Ctrl+C: salin yang dipilih (klip, efek, atau teks). */
  salin() {
    const pil = this.pilihan;
    if (!pil || pil.jenis === 'transisi') return;
    this.papanSalin = { jenis: pil.jenis, isi: salinItem(this.proyek, pil.ids) };
    this.beritahu(`${pil.ids.length} disalin. Ctrl+V untuk menempel di playhead.`);
  }

  /** Ctrl+V: tempel di playhead. */
  tempelDiPlayhead() {
    const s = this.papanSalin;
    if (!s) {
      this.beritahu('Belum ada yang disalin. Pilih sesuatu lalu tekan Ctrl+C.', true);
      return;
    }
    const lama = this.semuaId();
    if (this.lakukan(tempel(s.isi, this.playhead))) this.pilihYangBaru(s.jenis, lama);
  }

  /** D: duplikat yang dipilih tepat sesudahnya. */
  duplikatPilihan() {
    const pil = this.pilihan;
    if (!pil || pil.jenis === 'transisi') return;
    const lama = this.semuaId();
    if (this.lakukan(duplikat(pil.ids))) this.pilihYangBaru(pil.jenis, lama);
  }

  /** Shift+H: hapus lalu rapatkan klip sesudahnya. */
  hapusRapatPilihan() {
    if (!this.pilihan) return;
    this.lakukan(hapusRapat(this.pilihan.ids));
    this.pilihan = null;
  }

  /** N: tambah/hapus penanda di playhead. */
  tandai() {
    this.lakukan(aturPenanda(this.playhead));
  }

  /** Shift+[ / Shift+]: lompat ke penanda sebelumnya / berikutnya. */
  async kePenanda(arah: -1 | 1) {
    const daftar = this.proyek.penanda ?? [];
    const f = arah < 0 ? [...daftar].reverse().find((x) => x < this.playhead) : daftar.find((x) => x > this.playhead);
    if (f === undefined) this.beritahu(arah < 0 ? 'Tidak ada penanda sebelum playhead.' : 'Tidak ada penanda sesudah playhead.');
    else await this.keFrame(f);
  }

  aturDuck(level: number | undefined) {
    this.lakukan(aturDuck(level));
  }

  /** F: simpan frame di playhead sebagai PNG ukuran penuh. */
  async simpanFrame() {
    const buat = this.buatAlatEkspor;
    if (!buat) return;
    const nama = `${this.proyek.nama || 'frame'}-${String(this.playhead).padStart(5, '0')}.png`;
    const path = await this.backend.dialogSimpan({ judul: 'Simpan frame sebagai gambar', namaBawaan: nama, filter: [{ nama: 'Gambar PNG', ekstensi: ['png'] }] });
    if (!path) return;
    const tujuan = /\.png$/i.test(path) ? path : `${path}.png`;
    let id: number | null = null;
    try {
      const png = await gambarFramePng(this.proyek, this.pustaka, this.playhead, buat());
      id = await this.backend.tulisMulai(tujuan);
      await this.backend.tulisTambah(id, png);
      await this.backend.tulisSelesai(id);
      this.beritahu(`Gambar tersimpan: ${namaBerkas(tujuan)}`);
    } catch (e) {
      if (id !== null) await this.backend.tulisBatal(id).catch(() => {});
      this.beritahu(`Gambar gagal disimpan: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }

  /** R: Rapat (tutup celah Video 1) nyala/mati. */
  aturRapat() {
    this.lakukan(aturMagnet(!this.proyek.magnet));
    this.beritahu(this.proyek.magnet ? 'Rapat nyala: klip Video 1 dirapatkan.' : 'Rapat mati.');
  }

  /** B: bisukan / bunyikan klip terpilih. */
  bisuTerpilih() {
    const pil = this.pilihan;
    if (pil?.jenis !== 'klip') return;
    const semuaBisu = this.proyek.klip.filter((k) => pil.ids.includes(k.id)).every((k) => k.bisu);
    this.aturKlipTerpilih({ bisu: !semuaBisu });
  }

  /** Gelombang suara untuk balok timeline. Gagal = balok tanpa gelombang (tidak mengganggu). */
  async buatGelombang(b: Bahan) {
    if (b.jenis === 'foto' || !b.info.adaAudio || this.gelombang[b.id]) return;
    try {
      const data = this.folderData();
      let keluar = `${await this.backend.folderCache()}/${b.id}-gelombang.png`;
      if (data) {
        // Proyek siap HP: gelombang disimpan di folder proyek supaya HP (tanpa FFmpeg) juga bisa menampilkannya.
        await this.backend.buatFolder(gabungPath(data, 'gelombang'));
        keluar = gabungPath(data, 'gelombang', `${b.id}.png`);
        const [ada] = await this.backend.adaBerkas([keluar]);
        if (ada) {
          this.gelombang = { ...this.gelombang, [b.id]: keluar };
          return;
        }
      }
      if (!bisa().ffmpeg) return;
      const h = await this.backend.jalankanSidecar('ffmpeg', argsGelombang(b.path, keluar));
      if (h.kode === 0) this.gelombang = { ...this.gelombang, [b.id]: keluar };
    } catch {
      /* tanpa gelombang */
    }
  }

  /** Bahan dijatuhkan di timeline pada frame (dan baris bila tepat di atas baris). */
  /** HP: ketuk ＋ di Bahan = taruh di playhead (suara ke Musik, lainnya ke Video 1). */
  tambahDiPlayhead(bahanId: string) {
    const b = this.proyek.bahan.find((x) => x.id === bahanId);
    if (!b) return;
    const sebelum = this.proyek.klip.length;
    this.tambahKeTimeline(bahanId, this.playhead, { shift: false, alt: false }, b.jenis === 'audio' ? 'musik' : 'video1');
    if (this.proyek.klip.length > sebelum) this.beritahu(`${namaBerkas(b.path)} ditaruh di timeline.`);
  }

  tambahKeTimeline(bahanId: string, frame: number, mod: { shift: boolean; alt: boolean }, baris?: Baris) {
    const b = this.proyek.bahan.find((x) => x.id === bahanId);
    if (!b) return;
    const tujuan = barisUntukBahan(this.proyek, b, frame, mod, baris);
    // Rapat (magnet) aktif: klip baru di Video 1 menempel ke ujung klip terakhir, tanpa celah.
    if (tujuan === 'video1' && this.proyek.magnet) {
      const ujung = Math.max(0, ...klipBaris(this.proyek, 'video1').map(akhirItem));
      if (frame > ujung) frame = ujung;
    }
    const sebelum = new Set(this.proyek.klip.map((k) => k.id));
    if (this.lakukan(tambahKlip(bahanId, tujuan, frame))) {
      const baru = this.proyek.klip.find((k) => !sebelum.has(k.id));
      if (baru) this.pilihan = { jenis: 'klip', ids: [baru.id] };
    }
  }

  potong() {
    const pil = this.pilihan;
    const baris = pil?.jenis === 'klip' ? [...new Set(this.proyek.klip.filter((k) => pil.ids.includes(k.id)).map((k) => k.baris))] : 'semua';
    const sebelum = this.proyek.klip.length;
    this.lakukan(potongDi(this.playhead, baris));
    if (this.proyek.klip.length === sebelum) this.beritahu('Tidak ada klip di bawah playhead untuk dipotong.');
  }

  hapusPilihan() {
    if (!this.pilihan) return;
    this.lakukan(hapus(this.pilihan.ids));
    this.pilihan = null;
  }

  /** Terapkan efek/transisi/teks sesuai aturan: rentang klip terpilih atau 3 detik dari playhead. */
  terapkanEfek(def: DefEfek) {
    const p = this.proyek;
    const lama = new Set([...p.efek, ...p.teks, ...p.transisi].map((x) => x.id));
    let ok: boolean;
    if (def.jenis === 'transisi') ok = this.lakukan(tambahTransisi(def, barisTransisi(p, this.pilihan, this.playhead), this.playhead));
    else {
      const { mulai, durasi } = sasaranEfek(p, this.pilihan, this.playhead);
      ok = this.lakukan(def.jenis === 'teks' ? tambahTeks(def, mulai, durasi, T.teksBawaan, '') : tambahEfek(def, mulai, durasi));
    }
    if (!ok) return;
    const q = this.proyek;
    const baru = [...q.efek.map((x) => ['efek', x.id]), ...q.teks.map((x) => ['teks', x.id]), ...q.transisi.map((x) => ['transisi', x.id])]
      .find(([, id]) => !lama.has(id));
    if (baru) this.pilihan = { jenis: baru[0] as Pilihan['jenis'], ids: [baru[1]] };
    catatPakai(def.id);
  }

  /** Ubah properti semua klip terpilih sebagai satu langkah urung. */
  aturKlipTerpilih(ubah: Parameters<typeof aturKlip>[1]) {
    const pil = this.pilihan;
    if (pil?.jenis !== 'klip') return;
    this.lakukan(gabung('Ubah klip', pil.ids.map((id) => aturKlip(id, ubah))));
  }

  aturBalokTerpilih(ubah: Parameters<typeof aturBalok>[1]) {
    const pil = this.pilihan;
    if (!pil || pil.jenis === 'klip') return;
    this.lakukan(gabung('Ubah efek', pil.ids.map((id) => aturBalok(id, ubah))));
  }

  /** Pasang berkas .efek / .cube (dari dialog atau dijatuhkan dari Explorer). */
  async pasang(paths: string[]) {
    for (const path of paths) {
      const h = await pasangBerkas(path, this.backend, this.pustaka, this.ujiShader);
      if (h.ok) this.beritahu(`Efek "${h.def.nama}" dipasang. Ada di Galeri → Efek saya.`);
      else this.beritahu(h.pesan, true);
    }
    this.versiPustaka++;
  }

  /** Setelah proyek dibuka: buat ulang format kerja/salinan kecil yang hilang (cache dibersihkan) dan gelombang suara. */
  async siapkanSetelahBuka() {
    void this.muatFontProyek();
    await this.periksaSiapHp();
    const video = this.proyek.bahan.filter((b) => b.jenis === 'video' && !b.hilang);
    const cache = video.flatMap((b) => [b.pathKerja, b.pathProxy]).filter((x): x is string => !!x);
    const ada = new Map<string, boolean>();
    if (cache.length) (await this.backend.adaBerkas(cache)).forEach((x, i) => ada.set(cache[i], x));
    if (!bisa().ffmpeg) {
      // HP: tidak membuat apa pun. Proxy yang sudah ada dipakai; sisanya dibuat laptop nanti.
      for (const b of video) if (b.pathProxy && ada.get(b.pathProxy)) this.aturStatus(b.id, { tahap: 'siap', persen: 100 });
      for (const b of this.proyek.bahan) if (!b.hilang) void this.buatGelombang(b);
      return;
    }
    // File yang dimasukkan dari HP: info dari HP hanya perkiraan, baca ulang dengan ffprobe sebelum dibuat proxy.
    const dariHp = this.pathProyek ? gabungPath(folderDari(this.pathProyek), FOLDER_DARI_HP) : null;
    for (const b of video) {
      if (!dariHp || b.pathProxy || !diDalam(dariHp, b.path)) continue;
      try {
        const { info } = await this.antrean.periksa(b.path);
        this.riwayat.perbaruiSemua((p) => ({ ...p, bahan: p.bahan.map((x) => (x.id === b.id ? { ...x, info } : x)) }));
      } catch {
        /* tetap pakai info dari HP */
      }
    }
    for (const b of video) {
      const rusak = (b.pathKerja && !ada.get(b.pathKerja)) || !b.pathProxy || !ada.get(b.pathProxy);
      if (!rusak) {
        this.aturStatus(b.id, { tahap: 'siap', persen: 100 });
        continue;
      }
      this.riwayat.perbaruiSemua((p) => ({ ...p, bahan: p.bahan.map((x) => (x.id === b.id ? { ...x, pathKerja: null, pathProxy: null } : x)) }));
      this.aturStatus(b.id, { tahap: 'menyiapkan', persen: 0 });
      this.antrean.siapkanUlang(this.proyek.bahan.find((x) => x.id === b.id) ?? b);
    }
    for (const b of this.proyek.bahan) if (!b.hilang) void this.buatGelombang(b);
    // Salinan suara bersih yang sudah terhapus dibuat ulang.
    const bersih = this.proyek.bahan.flatMap((b) => Object.values(b.pathBersih ?? {}));
    if (bersih.length) {
      const adaBersih = await this.backend.adaBerkas(bersih);
      const hilang = new Set(bersih.filter((_, i) => !adaBersih[i]));
      if (hilang.size)
        this.riwayat.perbaruiSemua((p) => ({
          ...p,
          bahan: p.bahan.map((b) => {
            if (!b.pathBersih) return b;
            const sisa = Object.fromEntries(Object.entries(b.pathBersih).filter(([, v]) => !hilang.has(v)));
            const { pathBersih: _lama, ...tanpa } = b;
            void _lama;
            return Object.keys(sisa).length ? { ...tanpa, pathBersih: sisa } : tanpa;
          }),
        }));
    }
    void this.pastikanSuaraBersih();
  }

  /** Buat salinan suara bersih (di latar) untuk tiap klip yang memintanya dan belum punya. */
  async pastikanSuaraBersih() {
    if (!bisa().ffmpeg) return; // HP: suara bersih dibuat di laptop
    const perlu = new Map<string, { b: Bahan; t: TingkatBersih }>();
    for (const k of this.proyek.klip) {
      if (!k.bersih) continue;
      const b = this.proyek.bahan.find((x) => x.id === k.bahanId);
      if (!b || b.hilang || b.jenis === 'foto' || !b.info.adaAudio || b.pathBersih?.[k.bersih]) continue;
      const kunci = `${b.id}|${k.bersih}`;
      if (!this.bersihJalan.has(kunci) && !this.bersihGagal.has(kunci)) perlu.set(kunci, { b, t: k.bersih });
    }
    for (const [kunci, { b, t }] of perlu) {
      this.bersihJalan = new Set([...this.bersihJalan, kunci]);
      try {
        const keluar = `${await this.backend.folderCache()}/${b.id}-bersih-${t}.m4a`;
        const h = await this.backend.jalankanSidecar('ffmpeg', argsBersih(b.pathKerja ?? b.path, keluar, t));
        if (h.kode !== 0) throw new Error(h.stderr.trim().split('\n').pop() || `kode ${h.kode}`);
        this.riwayat.perbaruiSemua((p) => ({
          ...p,
          bahan: p.bahan.map((x) => (x.id === b.id ? { ...x, pathBersih: { ...x.pathBersih, [t]: keluar } } : x)),
        }));
      } catch (e) {
        this.bersihGagal = new Set([...this.bersihGagal, kunci]);
        this.beritahu(`Suara ${namaBerkas(b.path)} gagal dibersihkan: ${e instanceof Error ? e.message : String(e)}`, true);
      } finally {
        this.bersihJalan = new Set([...this.bersihJalan].filter((x) => x !== kunci));
      }
    }
  }

  /** Ganti berkas bahan yang hilang dengan berkas lain (durasi harus cukup). */
  async cariFile(bahanId: string) {
    if (!bisa().ffmpeg) return this.beritahu(`${TEKS_LAPTOP}: mencari file pengganti butuh FFmpeg.`, true);
    const lama = this.proyek.bahan.find((b) => b.id === bahanId);
    if (!lama) return;
    const pilih = (await this.backend.dialogBuka({ judul: `Cari pengganti ${namaBerkas(lama.path)}`, filter: FILTER_MEDIA }))?.[0];
    if (!pilih) return;
    try {
      const { jenis, info } = await this.antrean.periksa(pilih);
      const salah = jenis !== lama.jenis
        ? `File pengganti harus ${lama.jenis === 'foto' ? 'foto' : lama.jenis === 'audio' ? 'suara' : 'video'}, sama seperti aslinya.`
        : cekPengganti(this.proyek, bahanId, info);
      if (salah) {
        this.beritahu(salah, true);
        return;
      }
      const baru: Bahan = { ...lama, path: pilih, info, pathKerja: null, pathProxy: null, hilang: false };
      this.riwayat.perbaruiSemua((p) => ({ ...p, bahan: p.bahan.map((x) => (x.id === bahanId ? baru : x)) }));
      this.gelombang = Object.fromEntries(Object.entries(this.gelombang).filter(([k]) => k !== bahanId));
      if (baru.jenis === 'video') {
        this.aturStatus(baru.id, { tahap: 'menyiapkan', persen: 0 });
        this.antrean.siapkanUlang(baru);
      }
      void this.buatGelombang(baru);
      this.beritahu(`${namaBerkas(lama.path)} diganti dengan ${namaBerkas(pilih)}.`);
    } catch (e) {
      this.beritahu(e instanceof Error ? e.message : String(e), true);
    }
  }

  /** Bekukan frame di playhead: gambar diam 3 detik disisipkan di klip video terpilih. */
  /**
   * Pasang suara efek bawaan di playhead. Berkasnya disalin sekali ke folder data (ikut terbaca FFmpeg saat ekspor),
   * jadi bahan (dipakai ulang bila sudah ada), lalu ditaruh di baris Suara tambahan yang kosong.
   */
  async pasangSuaraEfek(s: SuaraEfek) {
    try {
      const path = `${await this.backend.folderBeku()}/sfx-${s.id}.ogg`;
      if (!(await this.backend.adaBerkas([path]))[0]) {
        const r = await fetch(urlSuara(s.id));
        if (!r.ok) throw new Error(`berkas suara tidak ditemukan (${r.status})`);
        const data = new Uint8Array(await r.arrayBuffer());
        const id = await this.backend.tulisMulai(path);
        try {
          await this.backend.tulisTambah(id, data);
          await this.backend.tulisSelesai(id);
        } catch (e) {
          await this.backend.tulisBatal(id).catch(() => {});
          throw e;
        }
      }
      const b = this.proyek.bahan.find((x) => x.path === path) ?? (await this.impor([path]))[0];
      if (!b) throw new Error('berkas suara tidak bisa dibaca');
      const mulai = this.playhead;
      const t = barisUntukSuaraEfek(this.proyek, mulai, Math.max(1, keFrame(b.info.durasi, this.proyek.fps)));
      if (!t) {
        this.beritahu('Enam baris Suara sudah terisi di titik ini. Geser playhead atau hapus salah satu suara.', true);
        return;
      }
      const sebelum = new Set(this.proyek.klip.map((k) => k.id));
      const klip = tambahKlip(b.id, t.baris, mulai);
      // Baris baru dan klipnya satu langkah urung.
      if (this.lakukan(t.baru ? gabung(`Suara efek ${s.nama}`, [tambahBaris('suara'), klip]) : klip)) {
        const baru = this.proyek.klip.find((k) => !sebelum.has(k.id));
        if (baru) this.pilihan = { jenis: 'klip', ids: [baru.id] };
        this.beritahu(`${s.nama} dipasang di baris ${labelBaris(t.baris)}.`);
      }
    } catch (e) {
      this.beritahu(`Suara efek gagal dipasang: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }

  /**
   * Bunyi mesin ketik untuk teks beranimasi ketik: satu ketukan per huruf, dibuat sebagai WAV di folder data,
   * lalu dipasang di baris Suara yang kosong mulai awal teks (satu langkah urung).
   */
  async pasangBunyiKetik(teksId: string) {
    const t = this.proyek.teks.find((x) => x.id === teksId);
    if (!t) return;
    const fps = this.proyek.fps;
    const durasi = t.durasi / fps;
    const waktu = waktuKetik(t.isi, durasi);
    if (!waktu.length) {
      this.beritahu('Teksnya masih kosong: tulis teksnya dulu.', true);
      return;
    }
    try {
      const lama = Math.min(durasi, waktu[waktu.length - 1] + 0.3);
      const kunci = [...`${t.isi}|${durasi}`].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);
      const path = `${await this.backend.folderBeku()}/ketik-${kunci}.wav`;
      if (!(await this.backend.adaBerkas([path]))[0]) await this.tulisBerkas(path, keWav(sintesisKetik(waktu, lama)));
      let b = this.proyek.bahan.find((x) => x.path === path);
      const baru = !b;
      if (!b) {
        b = {
          id: crypto.randomUUID(), path, jenis: 'audio', pathKerja: null, pathProxy: null,
          info: { durasi: lama, lebar: 0, tinggi: 0, fps: 0, rotasi: 0, codecVideo: null, codecAudio: 'pcm_s16le', adaAudio: true },
        };
      }
      const panjang = Math.max(1, keFrame(lama, fps));
      const tujuan = barisUntukSuaraEfek(this.proyek, t.mulai, panjang);
      if (!tujuan) {
        this.beritahu('Enam baris Suara sudah terisi di titik ini. Hapus salah satu suara dulu.', true);
        return;
      }
      const daftar: Perintah[] = [];
      if (baru) daftar.push(tambahBahan(b));
      if (tujuan.baru) daftar.push(tambahBaris('suara'));
      daftar.push(tambahKlip(b.id, tujuan.baris, t.mulai));
      if (this.lakukan(gabung('Bunyi mesin ketik', daftar))) {
        if (baru) {
          this.aturStatus(b.id, { tahap: 'siap', persen: 100 });
          void this.buatGelombang(b);
        }
        this.beritahu(`Bunyi mesin ketik (${waktu.length} ketukan) dipasang di baris ${labelBaris(tujuan.baris)}.`);
      }
    } catch (e) {
      this.beritahu(`Bunyi mesin ketik gagal dibuat: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }

  async bekukanFrameDiSini() {
    if (!bisa().ffmpeg) return this.beritahu(`${TEKS_LAPTOP}: bekukan frame butuh FFmpeg.`, true);
    const pil = this.pilihan;
    const k = pil?.jenis === 'klip' && pil.ids.length === 1 ? this.proyek.klip.find((x) => x.id === pil.ids[0]) : undefined;
    const b = k && this.proyek.bahan.find((x) => x.id === k.bahanId);
    if (!k || b?.jenis !== 'video') {
      this.beritahu('Pilih satu klip video dulu.', true);
      return;
    }
    if (this.playhead <= k.mulai || this.playhead >= akhirItem(k)) {
      this.beritahu('Letakkan playhead di dalam klip yang dipilih.', true);
      return;
    }
    const id = crypto.randomUUID();
    const keluar = `${await this.backend.folderBeku()}/${id}.png`;
    const h = await this.backend.jalankanSidecar('ffmpeg', argsFrameFoto(b.pathKerja ?? b.path, detikSumber(k, this.playhead, this.proyek.fps), keluar));
    if (h.kode !== 0) {
      this.beritahu('Gagal mengambil gambar dari video.', true);
      return;
    }
    // FFmpeg sudah memutar gambar sesuai rotasi video, jadi foto selalu tegak.
    const tegak = b.info.rotasi === 90 || b.info.rotasi === 270;
    const foto: Bahan = {
      id, path: keluar, jenis: 'foto', pathKerja: null, pathProxy: null,
      info: { durasi: 0, lebar: tegak ? b.info.tinggi : b.info.lebar, tinggi: tegak ? b.info.lebar : b.info.tinggi, fps: 0, rotasi: 0, codecVideo: 'png', codecAudio: null, adaAudio: false },
    };
    if (this.lakukan(bekukanFrame(k.id, this.playhead, foto))) this.aturStatus(id, { tahap: 'siap', persen: 100 });
  }

  /** Simpan balok efek terpilih sebagai resep "Efek saya". */
  async simpanResep(nama: string): Promise<boolean> {
    const pil = this.pilihan;
    if (pil?.jenis !== 'efek') return false;
    const balok = this.proyek.efek.filter((e) => pil.ids.includes(e.id));
    if (!balok.length) return false;
    const def = buatResep(nama, balok, this.pustaka);
    const isi = JSON.stringify(def, null, 2);
    const h = validasiEfek(isi);
    if (!h.ok) {
      this.beritahu(h.pesan, true);
      return false;
    }
    try {
      await this.backend.simpanEfekPengguna(def.id, isi);
    } catch (e) {
      this.beritahu(`Gagal menyimpan efek: ${e instanceof Error ? e.message : String(e)}`, true);
      return false;
    }
    this.pustaka.ganti(def, 'pengguna');
    this.versiPustaka++;
    this.beritahu(`"${def.nama}" disimpan di Galeri → Efek saya.`);
    return true;
  }

  async hapusEfekSaya(id: string) {
    if (this.pustaka.sumber(id) !== 'pengguna') return;
    try {
      await this.backend.hapusEfekPengguna(id);
      this.pustaka.hapus(id);
      this.versiPustaka++;
    } catch (e) {
      this.beritahu(`Gagal menghapus efek: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }

  /** Simpan ke .arrt. Belum punya path (atau "simpan sebagai") → tanya lokasi. */
  async simpan(sebagai = false): Promise<boolean> {
    let path = sebagai ? null : this.pathProyek;
    if (this.hanyaLihat && !sebagai) {
      this.beritahu(`Hanya lihat: ${this.hanyaLihat}. Pakai "Simpan sebagai" untuk menyimpan salinan.`, true);
      return false;
    }
    if (!path) {
      const pilih = await this.backend.dialogSimpan({ judul: 'Simpan proyek', namaBawaan: `${this.proyek.nama || 'proyek'}.arrt`, filter: FILTER_PROYEK });
      if (!pilih) return false;
      path = pilih.toLowerCase().endsWith('.arrt') ? pilih : `${pilih}.arrt`;
    }
    try {
      await this.backend.simpanProyek(path, keTeksProyek(this.proyek, path));
      const pindah = path !== this.pathProyek;
      this.pathProyek = path;
      this.tersimpanDiVersi = this.versi;
      this.beritahu(`Proyek disimpan: ${namaBerkas(path)}`);
      if (pindah) {
        // Berkas baru: bukan lagi salinan hanya-lihat. Proyek yang dibuat di HP langsung siap HP.
        this.hanyaLihat = null;
        if (!bisa().ffmpeg) await this.backend.buatFolder(gabungPath(folderDari(path), FOLDER_DATA)).catch(() => {});
        await this.periksaSiapHp();
        this.onPathBerubah();
      }
      return true;
    } catch (e) {
      this.beritahu(`Gagal menyimpan: ${e instanceof Error ? e.message : String(e)}`, true);
      return false;
    }
  }

  get adaPerubahan() {
    return this.versi !== this.tersimpanDiVersi;
  }

  /** Bahan diperbarui di luar riwayat (salinan kecil / format baru siap). */
  perbaruiBahan(b: Bahan) {
    this.riwayat.perbaruiSemua((p) => ({
      ...p,
      bahan: p.bahan.map((x) => (x.id === b.id ? { ...x, pathKerja: b.pathKerja, pathProxy: b.pathProxy, info: b.info, hilang: b.hilang } : x)),
    }));
    if (b.pathProxy) this.aturStatus(b.id, { tahap: 'siap', persen: 100 });
  }

  private aturStatus(id: string, s: StatusBahan) {
    this.status = { ...this.status, [id]: s };
  }

  // ---- Posisi teks ----

  private pengukur: Pengukur | null = null;
  private ukurTeks(): Pengukur {
    if (!this.pengukur) {
      const k = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
      this.pengukur = pengukurKanvas(k.getContext('2d') as CanvasRenderingContext2D);
    }
    return this.pengukur;
  }

  /** Kotak teks di playhead dalam pecahan layar (0..1); tanpaGeser = di letak bawaan gayanya. */
  batasTeks(t: BalokTeks, tanpaGeser = false): Batas | null {
    const def = this.pustaka.dapat(t.efekId);
    if (!def?.teks) return null;
    const { lebar, tinggi } = this.proyek;
    const progres = Math.min(1, Math.max(0, (this.playhead - t.mulai) / Math.max(1, t.durasi)));
    const balok = tanpaGeser ? { ...t, geser: undefined } : t;
    const b = batasTata(tataBalok({ balok, gaya: gayaBalokPada(def, t, progres), lebar, tinggi, ukur: this.ukurTeks() }), this.ukurTeks());
    return b && { x: b.x / lebar, y: b.y / tinggi, l: b.l / lebar, t: b.t / tinggi };
  }

  /** Teks yang tampil di playhead (paling atas dulu). */
  teksTampil(): BalokTeks[] {
    const f = this.playhead;
    return this.proyek.teks.filter((t) => t.aktif && f >= t.mulai && f < akhirItem(t)).reverse();
  }

  /** Teks teratas di titik (pecahan layar), dengan sedikit kelonggaran. */
  teksDiTitik(x: number, y: number): BalokTeks | null {
    const longgar = 0.015;
    return this.teksTampil().find((t) => {
      const b = this.batasTeks(t);
      return !!b && x >= b.x - longgar && x <= b.x + b.l + longgar && y >= b.y - longgar && y <= b.y + b.t + longgar;
    }) ?? null;
  }

  private nomorSeret = 0;
  /**
   * Mulai seret teks di pratinjau: pilih teks di titik itu, lalu kembalikan fungsi gerak (pecahan layar).
   * Satu kali seret = satu langkah urung.
   */
  mulaiSeretTeks(x: number, y: number): ((x: number, y: number) => void) | null {
    const t = this.teksDiTitik(x, y);
    if (!t) return null;
    this.pilihan = { jenis: 'teks', ids: [t.id] };
    const awal = t.geser ?? { x: 0, y: 0 };
    const kunci = `seret-teks-${t.id}-${++this.nomorSeret}`;
    return (x2, y2) => {
      this.lakukan(aturBalok(t.id, { geser: { x: awal.x + (x2 - x), y: awal.y + (y2 - y) } }), kunci);
    };
  }

  /** Angka posisi di panel (pecahan layar). */
  aturGeserTeks(id: string, geser: { x: number; y: number }) {
    this.lakukan(aturBalok(id, { geser }), `posisi-teks-${id}`);
  }

  /** Tombol rata: semua teks terpilih. */
  rataTeks(arah: ArahRata) {
    const pil = this.pilihan;
    if (pil?.jenis !== 'teks') return;
    const ubah = this.proyek.teks.filter((t) => pil.ids.includes(t.id)).flatMap((t) => {
      const b = this.batasTeks(t, true);
      return b ? [aturBalok(t.id, { geser: geserUntukRata(b, 1, 1, arah, t.geser) })] : [];
    });
    if (ubah.length) this.lakukan(gabung('Rata teks', ubah));
  }

  /** Klip bergambar yang tampil di playhead, paling atas dulu (urutan sama dengan renderer). */
  klipGambarTampil(): Klip[] {
    const hasil: Klip[] = [];
    for (const l of rencanaFrame(this.proyek, this.playhead, this.pustaka)) {
      if (l.jenis === 'klip') hasil.push(l.klip);
      else if (l.jenis === 'transisi') hasil.push(l.kiri.klip, l.kanan.klip);
    }
    return hasil.reverse();
  }

  /** Kotak gambar klip di layar (pecahan), sudah termasuk ukuran & posisi. */
  batasKlip(k: Klip): Batas | null {
    const b = this.proyek.bahan.find((x) => x.id === k.bahanId);
    if (!b || b.jenis === 'audio' || !b.info.lebar || !b.info.tinggi) return null;
    return kotakKlip(b, k, this.proyek.lebar, this.proyek.tinggi);
  }

  /** Klip terpilih (satu) yang sedang tampil di pratinjau. */
  klipPilihTampil(): Klip | null {
    const pil = this.pilihan;
    if (pil?.jenis !== 'klip' || pil.ids.length !== 1) return null;
    return this.klipGambarTampil().find((k) => k.id === pil.ids[0]) ?? null;
  }

  /**
   * Tekan di pratinjau. Teks di titik itu menang. Lalu klip terpilih: seret gambarnya (ukuran & posisi).
   * Kalau belum ada klip terpilih di titik itu, klik memilih klip paling atas di bawah kursor (belum menggeser).
   */
  mulaiSeretPratinjau(x: number, y: number): ((x: number, y: number) => void) | null {
    const teks = this.mulaiSeretTeks(x, y);
    if (teks) return teks;
    const di = (k: Klip) => {
      const b = this.batasKlip(k);
      return !!b && x >= b.x && x <= b.x + b.l && y >= b.y && y <= b.y + b.t;
    };
    const k = this.klipPilihTampil();
    if (!k || !di(k)) {
      const atas = this.klipGambarTampil().find(di);
      if (atas) this.pilihan = { jenis: 'klip', ids: [atas.id] };
      return null;
    }
    const awal = k.bingkai ?? { skala: 1, x: 0, y: 0 };
    const kunci = `seret-klip-${k.id}-${++this.nomorSeret}`;
    return (x2, y2) => {
      this.lakukan(aturKlip(k.id, { bingkai: { ...awal, x: awal.x + (x2 - x), y: awal.y + (y2 - y) } }), kunci);
    };
  }

  /** Ctrl+roda (atau cubit touchpad) di pratinjau: zoom klip terpilih di sekitar kursor. Benar = dipakai. */
  zoomKlipPratinjau(x: number, y: number, deltaY: number): boolean {
    const k = this.klipPilihTampil();
    if (!k) return false;
    const awal = k.bingkai ?? { skala: 1, x: 0, y: 0 };
    const baru = zoomDiTitik(awal, awal.skala * Math.exp(-deltaY * 0.002), x, y);
    this.lakukan(aturKlip(k.id, { bingkai: baru }), `zoom-klip-${k.id}`);
    return true;
  }

  /** Angka di panel Ukuran & posisi. undefined = kembali 100 % di tengah. */
  aturBingkai(id: string, bingkai: Bingkai | undefined) {
    this.lakukan(aturKlip(id, { bingkai }), `bingkai-klip-${id}`);
  }

  private rapikanPilihan() {
    const pil = this.pilihan;
    if (!pil) return;
    const p = this.proyek;
    const ada = new Set([...p.klip, ...p.efek, ...p.teks, ...p.transisi].map((x) => x.id));
    const ids = pil.ids.filter((id) => ada.has(id));
    this.pilihan = ids.length ? { ...pil, ids } : null;
  }
}

export const namaBerkas = (path: string) => path.split(/[\\/]/).pop() ?? path;
