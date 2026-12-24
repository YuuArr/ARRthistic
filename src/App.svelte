<script lang="ts">
  // Layar aplikasi: awal (proyek baru / buka / cek), formulir proyek baru, editor, cek kemampuan.
  import { onDestroy, onMount } from 'svelte';
  import { adaTauri, dapatBackend } from './backend';
  import type { BackendPalsu } from './backend-palsu';
  import CekKemampuan from './cek/CekKemampuan.svelte';
  import { muatBawaan } from './efek/bawaan';
  import { muatEfekPengguna } from './efek/pasang';
  import { PratinjauEfek } from './efek/pratinjau-efek';
  import { Pustaka } from './efek/pustaka';
  import { siapkanFont } from './render/font';
  import { berkasFont } from './media/font-pengguna';
  import Galeri from './ui/Galeri.svelte';
  import { buatAlatEkspor } from './ekspor/alat-nyata';
  import type { Proyek } from './inti/model';
  import { dariTeksProyek, PenyimpanOtomatis, periksaAda, tandaiHilang, tawaranPemulihan } from './inti/simpan';
  import Bahan from './ui/Bahan.svelte';
  import Beranda from './ui/Beranda.svelte';
  import LayarThumbnail from './ui/Thumbnail.svelte';
  import { thumbnailBaru, type Thumbnail } from './thumbnail/model';
  import Bilah from './ui/Bilah.svelte';
  import MenuTataLetak from './ui/MenuTataLetak.svelte';
  import { aturUkuran, bacaTataLetak, NAMA_PANEL, pindahKe, sembunyikan, simpanTataLetak, slotDari, TATA_BAWAAN, terlihat, type Panel, type Slot, type TataLetak, type UkuranSlot } from './ui/tata-letak';
  import { Editor, namaBerkas } from './ui/editor.svelte';
  import Ekspor from './ui/Ekspor.svelte';
  import Shotlist from './ui/Shotlist.svelte';
  import SiapHp from './ui/SiapHp.svelte';
  import Tanya from './ui/Tanya.svelte';
  import PemilihHp from './ui/PemilihHp.svelte';
  import { pasangPemilihHp, pemilih } from './ui/pemilih-hp.svelte';
  import { SesiProyek } from './ui/sesi-proyek';
  import { pakaiTataDatar, pakaiTataSentuh } from './ui/sentuh';
  import { label, tampilan, type TabGaleri } from './ui/tampilan.svelte';
  import BilahHp from './ui/BilahHp.svelte';
  import { timecode } from './inti/waktu';
  import { akhirProyek } from './inti/timeline';
  import AlatHp from './ui/AlatHp.svelte';
  import { diHp } from './platform';
  import { muatKemampuan } from './ui/kemampuan';
  import Pengaturan from './ui/Pengaturan.svelte';
  import Pratinjau from './ui/Pratinjau.svelte';
  import { FILTER_PROYEK, PINTASAN } from './ui/teks-ui';
  import Timeline from './ui/Timeline.svelte';
  import { catatTerakhir } from './ui/terakhir';
  import { pasangPintuUji, terapkanAwalUji } from './ui/uji';

  type Layar = 'awal' | 'editor' | 'cek' | 'thumbnail';
  const backend = dapatBackend();
  const diAplikasi = adaTauri();
  const pustaka = new Pustaka();
  const bawaan = muatBawaan();
  for (const d of bawaan.efek) pustaka.tambah(d, 'bawaan');
  if (bawaan.galat.length) console.error('Efek bawaan rusak:', bawaan.galat);
  let efekPenggunaDimuat = false;
  let pratinjauEfek = $state.raw<PratinjauEfek | null>(null);
  let bukaGaleri = $state(false);
  let tabGaleri = $state<TabGaleri>('semua');

  let layar: Layar = $state('awal');
  let editor = $state.raw<Editor | null>(null);
  let thumbAktif = $state.raw<Thumbnail | null>(null);
  function bukaThumbnail(x: Thumbnail | null) {
    const id = `t-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
    thumbAktif = x ?? thumbnailBaru(id, Date.now());
    layar = 'thumbnail';
  }
  let sibuk = $state('');
  // Teks terpilih yang tampil di playhead: kotaknya digambar di pratinjau dan bisa diseret.
  const kotakTeksPilih = $derived.by(() => {
    const e = editor;
    const pil = e?.pilihan;
    if (!e || pil?.jenis !== 'teks' || pil.ids.length !== 1) return null;
    void e.versiFont;
    const t = e.teksTampil().find((x) => x.id === pil.ids[0]);
    return t ? e.batasTeks(t) : null;
  });
  // Klip terpilih yang tampil: kotak gambarnya (ukuran & posisi) digambar di pratinjau.
  const kotakKlipPilih = $derived.by(() => {
    const e = editor;
    if (!e) return null;
    const k = e.klipPilihTampil();
    return k ? e.batasKlip(k) : null;
  });
  let galatAwal = $state('');
  let bukaEkspor = $state(false);
  let tanyaTutup = $state(false);
  let bilah = $state<ReturnType<typeof Bilah>>();
  let timeline = $state<ReturnType<typeof Timeline>>();
  let bukaPintasan = $state(false);
  let bukaShotlist = $state(false);
  let bukaSiapHp = $state(false);

  // Tata letak ruang kerja (panel bisa dipindah, diubah ukurannya, disembunyikan).
  let tata = $state<TataLetak>(bacaTataLetak());
  function ubahTata(t: TataLetak) {
    tata = t;
    simpanTataLetak(t);
  }
  const tampilSlot = (s: Slot) => terlihat(tata, tata.slot[s]);
  const kolomTengah = $derived(
    [tampilSlot('kiri') ? `${tata.kiri}px 6px` : '', 'minmax(0, 1fr)', tampilSlot('kanan') ? `6px ${tata.kanan}px` : ''].filter(Boolean).join(' '),
  );
  const barisEditor = $derived(`auto minmax(0, 1fr)${tampilSlot('bawah') ? ` 6px ${tata.bawah}px` : ''}`);

  function mulaiUbahUkuran(e: PointerEvent, s: UkuranSlot) {
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const awal = { x: e.clientX, y: e.clientY, ukuran: tata[s] };
    const gerak = (ev: PointerEvent) => {
      const beda = s === 'kiri' ? ev.clientX - awal.x : s === 'kanan' ? awal.x - ev.clientX : awal.y - ev.clientY;
      tata = aturUkuran(tata, s, awal.ukuran + beda);
    };
    const lepas = () => {
      el.removeEventListener('pointermove', gerak);
      el.removeEventListener('pointerup', lepas);
      el.removeEventListener('pointercancel', lepas);
      simpanTataLetak(tata);
    };
    el.addEventListener('pointermove', gerak);
    el.addEventListener('pointerup', lepas);
    el.addEventListener('pointercancel', lepas);
  }

  // Seret bilah judul panel ke panel lain → bertukar tempat.
  let seretPanel = $state<Panel | null>(null);
  let sasaranPanel = $state<Panel | null>(null);
  function panelDi(x: number, y: number): Panel | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-panel]');
    return (el?.dataset.panel as Panel | undefined) ?? null;
  }
  function mulaiSeretPanel(e: PointerEvent, panel: Panel) {
    if (e.button !== 0) return;
    e.preventDefault();
    seretPanel = panel;
    sasaranPanel = panel;
    const gerak = (ev: PointerEvent) => (sasaranPanel = panelDi(ev.clientX, ev.clientY));
    const lepas = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', gerak);
      window.removeEventListener('pointerup', lepas);
      const ke = panelDi(ev.clientX, ev.clientY);
      if (ke && ke !== panel) ubahTata(pindahKe(tata, panel, slotDari(tata, ke)));
      seretPanel = null;
      sasaranPanel = null;
    };
    window.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', lepas);
  }


  if (diHp()) pasangPemilihHp(backend);
  if (!diAplikasi) {
    terapkanAwalUji(backend as BackendPalsu);
    pasangPintuUji(backend as BackendPalsu, () => editor);
  }

  // Simpan otomatis 2 detik setelah perubahan terakhir (berkas proyek bila ada + salinan pemulihan).
  const penyimpan = new PenyimpanOtomatis(backend);
  penyimpan.onGagal = (pesan) => editor?.beritahu(pesan, true);
  $effect(() => {
    const ed = editor;
    if (!ed || ed.versi === ed.tersimpanDiVersi) return;
    // Hanya lihat: perubahan tetap masuk salinan pemulihan, tapi berkas proyek tidak ditulis.
    const path = ed.hanyaLihat ? null : ed.pathProyek;
    penyimpan.ubah(ed.proyek, path, path ? ed.versi : -1);
  });
  penyimpan.onTersimpan = (versi) => {
    if (editor && versi >= 0) editor.tersimpanDiVersi = Math.max(editor.tersimpanDiVersi, versi);
    void sesi?.cadangkan();
  };

  // Layar sentuh (HP atau jendela sempit): pratinjau di atas, timeline di bawah, Bahan/Pengaturan sebagai lembar.
  let lebarLayar = $state(typeof window === 'undefined' ? 1366 : window.innerWidth);
  let tinggiLayar = $state(typeof window === 'undefined' ? 768 : window.innerHeight);
  const sentuh = $derived(pakaiTataSentuh(lebarLayar, diHp()));
  // HP diputar mendatar: tinggi layar kecil, jadi pratinjau di kiri, timeline di kanan, tab jadi rel di tepi.
  const datar = $derived(sentuh && pakaiTataDatar(lebarLayar, tinggiLayar));
  $effect(() => {
    tampilan.ringkas = sentuh;
    tampilan.datar = sentuh && datar;
  });
  let lembar = $state<'bahan' | 'pengaturan' | null>(null);

  // Proyek siap HP: kunci "sedang dibuka di …", cadangan, dan bentrok dari Syncthing.
  let sesi: SesiProyek | null = null;
  let tanya = $state.raw<{ judul: string; teks: string; pilihan: string[]; rincian?: string[]; jawab: (i: number) => void } | null>(null);
  const tanyakan = (judul: string, teks: string, pilihan: string[], rincian?: string[]) =>
    new Promise<number>((jawab) => (tanya = { judul, teks, pilihan, rincian, jawab: (i) => { tanya = null; jawab(i); } }));
  const jam = (ms: number) => new Date(ms).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

  /** Sebelum membuka: selesaikan bentrok dan cek kunci. null = batal; selain itu teks hanya-lihat (atau ''). */
  async function siapkanSesi(path: string): Promise<{ hanyaLihat: string } | null> {
    await sesi?.lepas();
    const s = new SesiProyek(backend, path);
    let cek = await s.periksa();
    if (cek.konflik.length) {
      const versi = [{ nama: null as string | null, waktu: cek.waktuUtama }, ...cek.konflik];
      const i = await tanyakan(
        'Ada versi proyek yang bentrok',
        'Proyek ini diubah di dua perangkat sebelum sempat tersinkron. Pilih versi yang dipakai; versi lain disimpan di cadangan.',
        [...versi.map((v, n) => `${n === 0 ? 'Versi utama' : `Versi ${n + 1}`} (${jam(v.waktu)})`), 'Batal'],
      );
      if (i >= versi.length) return null;
      await s.selesaikanKonflik(cek.konflik.map((k) => k.nama), versi[i].nama);
      cek = await s.periksa();
    }
    let hanyaLihat = '';
    const k = cek.kunci;
    if (k.status === 'dipakai') {
      const i = await tanyakan('Proyek sedang dibuka', `Proyek ini sedang dibuka di ${k.perangkat} (sejak ${jam(k.sejak)}). Tutup dulu di sana supaya perubahan tidak saling menimpa.`, ['Buka hanya-lihat', 'Batal']);
      if (i !== 0) return null;
      hanyaLihat = `sedang dibuka di ${k.perangkat}`;
    } else if (k.status === 'basi') {
      const i = await tanyakan('Proyek tidak ditutup dengan benar', `Terakhir dibuka di ${k.perangkat} (${jam(k.sejak)}) dan tidak ditutup. Bila ${k.perangkat} sudah tidak membukanya, ambil alih.`, ['Ambil alih', 'Buka hanya-lihat', 'Batal']);
      if (i === 2) return null;
      if (i === 1) hanyaLihat = `terakhir dibuka di ${k.perangkat}`;
    }
    sesi = s;
    if (!hanyaLihat) {
      await s.ambilKunci();
      await s.cadangkan(true);
    }
    return { hanyaLihat };
  }
  /** Sesudah "Siapkan untuk HP" (atau simpan pertama) proyek mulai dikunci. */
  async function kunciSetelahSiapHp() {
    const ed = editor;
    if (!ed?.pathProyek || !ed.siapHp || ed.hanyaLihat) return;
    if (sesi?.pathProyek !== ed.pathProyek) {
      await sesi?.lepas();
      sesi = new SesiProyek(backend, ed.pathProyek);
    }
    await sesi.periksa();
    if (!sesi.memegangKunci) await sesi.ambilKunci();
  }
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => void sesi?.lepas());

  // Proyek yang punya berkas masuk daftar "Proyek terakhir" di layar awal.
  $effect(() => {
    const ed = editor;
    const path = ed?.pathProyek;
    if (ed && path) catatTerakhir({ path, nama: ed.proyek.nama, rasio: ed.proyek.tinggi > ed.proyek.lebar ? '9:16' : '16:9' });
  });

  let pemulihan = $state.raw<{ proyek: Proyek; path: string | null } | null>(null);
  let ukuranCache = $state<number | null>(null);
  const mb = (byte: number) => `${(byte / 1e6).toFixed(byte < 1e7 ? 1 : 0).replace('.', ',')} MB`;

  async function pulihkan() {
    const t = pemulihan;
    if (!t) return;
    pemulihan = null;
    const ada = await backend.adaBerkas(t.proyek.bahan.map((b) => b.path));
    await mulaiEditor(tandaiHilang(t.proyek, ada), t.path);
    if (editor) {
      editor.tersimpanDiVersi = -1; // belum tersimpan sampai pengguna menyimpan
      editor.beritahu('Pekerjaan dipulihkan. Simpan (Ctrl+S) agar aman.');
      void editor.siapkanSetelahBuka();
    }
  }

  async function buangPemulihan() {
    pemulihan = null;
    await backend.hapusPemulihan();
  }

  async function bersihkanCache() {
    try {
      const dihapus = await backend.bersihkanCache();
      galatAwal = '';
      infoAwal = `${mb(dihapus)} salinan kecil dihapus. Akan dibuat lagi saat proyek dibuka.`;
      ukuranCache = await backend.ukuranCache();
    } catch (e) {
      galatAwal = `Gagal membersihkan: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  let infoAwal = $state('');

  async function mulaiEditor(p: Proyek, path: string | null) {
    sibuk = 'Menyiapkan editor…';
    try {
      const k = await muatKemampuan(backend, diAplikasi);
      let galatEfek: string[] = [];
      if (!efekPenggunaDimuat) {
        galatEfek = await muatEfekPengguna(backend, pustaka);
        efekPenggunaDimuat = true;
      }
      if (!pratinjauEfek) {
        try {
          pratinjauEfek = new PratinjauEfek(pustaka);
          await Promise.all([pratinjauEfek.siapkan(), siapkanFont()]);
        } catch {
          pratinjauEfek = null; // galeri tetap jalan tanpa gambar
        }
      }
      const ed = new Editor(backend, pustaka, k, p, path);
      const pe = pratinjauEfek;
      if (pe) ed.ujiShader = (d) => pe.uji(d);
      ed.buatAlatEkspor = () => buatAlatEkspor(backend, (x) => backend.urlDari(x));
      ed.onPathBerubah = () => void kunciSetelahSiapHp();
      editor = ed;
      layar = 'editor';
      if (galatEfek.length) ed.beritahu(`${galatEfek.length} efek saya rusak dan dilewati.`, true);
    } finally {
      sibuk = '';
    }
  }

  async function buka(path?: string) {
    galatAwal = '';
    const pilih = path ?? (await backend.dialogBuka({ judul: 'Buka proyek', filter: FILTER_PROYEK }))?.[0];
    if (!pilih) return;
    try {
      const s = await siapkanSesi(pilih);
      if (!s) return;
      const h = dariTeksProyek(await backend.bacaProyek(pilih), pilih);
      if (!h.ok) {
        galatAwal = h.pesan;
        return;
      }
      const ada = await periksaAda(backend, h.proyek, diHp());
      const p = tandaiHilang(h.proyek, ada);
      await mulaiEditor(p, pilih);
      if (editor && s.hanyaLihat) {
        editor.hanyaLihat = s.hanyaLihat;
        editor.beritahu(`Hanya lihat: proyek ${s.hanyaLihat}. Perubahan tidak disimpan ke berkas.`, true);
      }
      const hilang = p.bahan.filter((b) => b.hilang).length;
      if (hilang && diHp()) editor?.beritahu(`${hilang} file bahan belum ada di HP (⏳). Tunggu Syncthing selesai, atau jalankan 📱 HP di laptop.`, true);
      else if (hilang) editor?.beritahu(`${hilang} file bahan tidak ditemukan (ditandai merah). Klik "Cari file" untuk menggantinya.`, true);
      void editor?.siapkanSetelahBuka();
    } catch (e) {
      galatAwal = `Proyek tidak bisa dibuka: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  async function tutup(paksa = false) {
    if (!paksa && editor?.adaPerubahan) {
      tanyaTutup = true;
      return;
    }
    editor?.pemutar?.jeda();
    if (editor?.pathProyek && !editor.adaPerubahan) await penyimpan.segera();
    penyimpan.batal();
    await sesi?.lepas();
    sesi = null;
    await backend.hapusPemulihan();
    tanyaTutup = false;
    editor = null;
    layar = 'awal';
  }

  async function simpanLaluTutup() {
    if (await editor?.simpan()) tutup(true);
  }

  // Pintasan keyboard (huruf dari kata Indonesia, cocok untuk keyboard 60 % tanpa panah/F1/Home/End).
  // Daftar resmi ada di PINTASAN (teks-ui.ts). Tombol lama (S, Ctrl+F, panah, Delete, Home/End, F1) tetap jalan sebagai cadangan.
  // Saat mengetik di kotak teks, hanya Ctrl+S, Ctrl+K/F, Ctrl+E, dan Ctrl+G yang aktif.
  function tombol(e: KeyboardEvent) {
    const ed = editor;
    if (!ed || layar !== 'editor' || bukaEkspor) return;
    if (bukaShotlist) {
      if (e.key === 'Escape') bukaShotlist = false;
      return;
    }
    if (e.key === 'Escape' && (bukaGaleri || bukaPintasan)) {
      bukaGaleri = false;
      bukaPintasan = false;
      return;
    }
    const t = e.target as HTMLElement;
    const sedangMengetik = t instanceof HTMLTextAreaElement || t.isContentEditable
      || (t instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button', 'color'].includes(t.type));
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (ctrl && k === 's') {
      e.preventDefault();
      void ed.simpan(e.shiftKey);
      return;
    }
    if (ctrl && (k === 'k' || k === 'f')) {
      e.preventDefault();
      bilah?.fokusKetik();
      return;
    }
    if (ctrl && k === 'e' && !diHp()) {
      e.preventDefault();
      ed.pemutar?.jeda();
      bukaEkspor = true;
      return;
    }
    if (ctrl && k === 'g') {
      e.preventDefault();
      bukaGaleri = !bukaGaleri;
      return;
    }
    if (e.key === 'F1') {
      e.preventDefault();
      bukaPintasan = !bukaPintasan;
      return;
    }
    if (sedangMengetik) return;
    if (ctrl && k === 'z' && !e.shiftKey) ed.urungkan();
    else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) ed.ulangi();
    else if (ctrl && k === 'b') ed.potong();
    else if (ctrl && k === 'c' && e.shiftKey) ed.salinEfek();
    else if (ctrl && k === 'v' && e.shiftKey) ed.tempelEfek();
    else if (ctrl && k === 'c' && !e.shiftKey) ed.salin();
    else if (ctrl && k === 'v' && !e.shiftKey) ed.tempelDiPlayhead();
    else if (ctrl || e.altKey) return;
    else if (e.key === ' ') ed.mainJeda();
    else if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) bukaPintasan = !bukaPintasan;
    else if (e.code === 'Comma' || e.code === 'Period') {
      const langkah = (e.shiftKey ? ed.proyek.fps : 1) * (e.code === 'Comma' ? -1 : 1);
      void ed.keFrame(ed.playhead + langkah);
    } else if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && e.shiftKey) void ed.kePenanda(e.code === 'BracketLeft' ? -1 : 1);
    else if (e.code === 'BracketLeft' || e.key === 'Home') void ed.keFrame(0);
    else if (e.code === 'BracketRight' || e.key === 'End') void ed.keFrame(Infinity);
    else if (e.key === '=' || e.key === '+') void timeline?.ubahZoom(1.5);
    else if (e.key === '-' || e.key === '_') void timeline?.ubahZoom(1 / 1.5);
    else if (e.shiftKey && (k === 'h' || e.key === 'Backspace' || e.key === 'Delete')) ed.hapusRapatPilihan();
    else if (e.shiftKey) return;
    else if (k === 'p' || k === 's') ed.potong();
    else if (k === 'h' || e.key === 'Delete' || e.key === 'Backspace') ed.hapusPilihan();
    else if (k === 'a') ed.pangkasKePlayhead('awal');
    else if (k === 'u') ed.pangkasKePlayhead('akhir');
    else if (k === 'b') ed.bisuTerpilih();
    else if (k === 't') aturCrop(ed);
    else if (k === 'g') void ed.gantiDenganFile();
    else if (k === 'r') ed.aturRapat();
    else if (k === 'd') ed.duplikatPilihan();
    else if (k === 'n') ed.tandai();
    else if (k === 'f') void ed.simpanFrame();
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(t instanceof HTMLInputElement && t.type === 'range')) {
      void ed.keFrame(ed.playhead + (e.key === 'ArrowLeft' ? -1 : 1));
    } else return;
    e.preventDefault();
  }

  /** T (potong Tepi): lompat ke pengaturan crop klip terpilih. */
  function aturCrop(ed: NonNullable<typeof editor>) {
    const kotak = document.querySelector<HTMLInputElement>('[data-uji=crop-kiri]');
    if (!kotak) {
      ed.beritahu('Pilih klip video atau foto dulu, lalu tekan T untuk crop.', true);
      return;
    }
    kotak.scrollIntoView({ block: 'center' });
    kotak.focus();
  }

  // Seret bahan: label kecil mengikuti pointer.
  function gerakPointer(e: PointerEvent) {
    if (editor?.seret) editor.seret = { ...editor.seret, x: e.clientX, y: e.clientY };
  }

  // Berkas dari Explorer dijatuhkan ke jendela.
  let lepasJatuh: (() => void) | null = null;
  onMount(() => {
    void tawaranPemulihan(backend).then((t) => (pemulihan = t)).catch(() => {});
    void backend.ukuranCache().then((u) => (ukuranCache = u)).catch(() => {});
    void backend.onBerkasDijatuhkan((paths) => {
      const arrt = paths.find((p) => p.toLowerCase().endsWith('.arrt'));
      if (arrt && !editor) void buka(arrt);
      else if (editor) {
        const efek = paths.filter((p) => /\.(efek|cube)$/i.test(p));
        const font = paths.filter(berkasFont);
        const media = paths.filter((p) => !/\.(arrt|efek|cube)$/i.test(p) && !berkasFont(p));
        if (efek.length) void editor.pasang(efek);
        if (font.length) void editor.masukkanFontDari(font);
        if (media.length) void editor.impor(media);
      }
    }).then((f) => (lepasJatuh = f));
  });
  onDestroy(() => lepasJatuh?.());

  // Pesan singkat hilang sendiri setelah 4 detik (galat 7 detik).
  let pesanTampak = $state<{ teks: string; galat: boolean } | null>(null);
  $effect(() => {
    const m = editor?.pesan;
    if (!m) return;
    pesanTampak = m;
    const t = setTimeout(() => (pesanTampak = null), m.galat ? 7000 : 4000);
    return () => clearTimeout(t);
  });

  const namaSeret = $derived.by(() => {
    const s = editor?.seret;
    const b = s && editor?.proyek.bahan.find((x) => x.id === s.bahanId);
    return b ? namaBerkas(b.path) : '';
  });
</script>

<svelte:window onkeydown={tombol} onpointermove={gerakPointer} bind:innerWidth={lebarLayar} bind:innerHeight={tinggiLayar} />

{#if layar === 'editor' && editor}
  {#if sentuh}
  <div class="editor sentuh" class:datar data-uji="tata-sentuh">
    <BilahHp {editor} onTutup={() => tutup()} />
    <div class="slot" data-panel="pratinjau"><div class="badan">{@render isi('pratinjau')}</div></div>
    <div class="slot" data-panel="timeline"><div class="badan">{@render isi('timeline')}</div></div>
    <AlatHp {editor}
      onMedia={() => (lembar = lembar === 'bahan' ? null : 'bahan')}
      onGaleri={(t) => { lembar = null; tabGaleri = t; bukaGaleri = true; }}
      onPengaturan={() => (lembar = lembar === 'pengaturan' ? null : 'pengaturan')}
      onShotlist={() => (bukaShotlist = true)}
      onSiapHp={diHp() ? undefined : () => (bukaSiapHp = true)}
      onEkspor={diHp() ? undefined : () => { editor?.pemutar?.jeda(); bukaEkspor = true; }} />
    {#if lembar}
      <div class="lembar" role="dialog" aria-label={NAMA_PANEL[lembar]} data-uji="lembar-{lembar}">
        <div class="pegangan"><b>{NAMA_PANEL[lembar]}</b><button aria-label="Tutup {NAMA_PANEL[lembar]}" onclick={() => (lembar = null)}>✕</button></div>
        <div class="badan">{@render isi(lembar)}</div>
      </div>
    {/if}
  </div>
  {:else}
  <div class="editor" class:menyeret={!!editor.seret || !!seretPanel} style:grid-template-rows={barisEditor}>
    <Bilah bind:this={bilah} {editor} onGaleri={() => (bukaGaleri = !bukaGaleri)} onPintasan={() => (bukaPintasan = true)} onShotlist={() => (bukaShotlist = true)} onSiapHp={diHp() ? undefined : () => (bukaSiapHp = true)} onEkspor={() => { editor?.pemutar?.jeda(); bukaEkspor = true; }} onTutup={() => tutup()}>
      {#snippet tambahan()}
        <MenuTataLetak tata={tata} onPindah={(p, ke) => ubahTata(pindahKe(tata, p, ke))} onSembunyi={(p, ya) => ubahTata(sembunyikan(tata, p, ya))} onReset={() => ubahTata(TATA_BAWAAN)} />
      {/snippet}
    </Bilah>
    <div class="tengah" style:grid-template-columns={kolomTengah}>
      {#if tampilSlot('kiri')}
        {@render slot('kiri')}
        <div class="pemisah tegak" role="separator" aria-orientation="vertical" aria-label="Ubah lebar panel kiri" title="Seret untuk mengubah lebar (klik dua kali: ukuran awal)"
          onpointerdown={(e) => mulaiUbahUkuran(e, 'kiri')} ondblclick={() => ubahTata(aturUkuran(tata, 'kiri', TATA_BAWAAN.kiri))}></div>
      {/if}
      {@render slot('tengah')}
      {#if tampilSlot('kanan')}
        <div class="pemisah tegak" role="separator" aria-orientation="vertical" aria-label="Ubah lebar panel kanan" title="Seret untuk mengubah lebar (klik dua kali: ukuran awal)"
          onpointerdown={(e) => mulaiUbahUkuran(e, 'kanan')} ondblclick={() => ubahTata(aturUkuran(tata, 'kanan', TATA_BAWAAN.kanan))}></div>
        {@render slot('kanan')}
      {/if}
    </div>
    {#if tampilSlot('bawah')}
      <div class="pemisah datar" role="separator" aria-orientation="horizontal" aria-label="Ubah tinggi panel bawah" title="Seret untuk mengubah tinggi (klik dua kali: ukuran awal)"
        onpointerdown={(e) => mulaiUbahUkuran(e, 'bawah')} ondblclick={() => ubahTata(aturUkuran(tata, 'bawah', TATA_BAWAAN.bawah))}></div>
      {@render slot('bawah')}
    {/if}
  </div>

  {/if}

  {#snippet slot(s: Slot)}
    {@const panel = tata.slot[s]}
    <div class="slot" data-panel={panel} data-slot={s} class:sasaran={seretPanel && sasaranPanel === panel && seretPanel !== panel}>
      <div class="kepala" role="button" tabindex="-1" aria-label="Seret panel {NAMA_PANEL[panel]} ke panel lain untuk bertukar tempat"
        title="Seret ke panel lain untuk bertukar tempat" onpointerdown={(e) => mulaiSeretPanel(e, panel)}>⠿ {NAMA_PANEL[panel]}</div>
      <div class="badan">{@render isi(panel)}</div>
    </div>
  {/snippet}

  {#snippet isi(panel: Panel)}
        {#if !editor}
          <!-- editor belum siap -->
        {:else if panel === 'bahan'}
          <Bahan {editor} />
        {:else if panel === 'pengaturan'}
          <Pengaturan {editor} />
        {:else if panel === 'timeline'}
          <Timeline bind:this={timeline} {editor} />
        {:else}
          <div class="layar">
            <Pratinjau
              proyek={editor.proyek}
              versiFont={editor.versiFont}
              {pustaka}
              urlDari={(p) => backend.urlDari(p)}
              bind:pemutar={editor.pemutar}
              frameAwal={editor.playhead}
              onFrame={(f) => editor && (editor.playhead = f)}
              seretTeks={(x, y) => editor?.mulaiSeretPratinjau(x, y) ?? null}
              kotakPilih={kotakTeksPilih}
              kotakKlip={kotakKlipPilih}
              zoomRoda={(x, y, dy) => editor?.zoomKlipPratinjau(x, y, dy) ?? false}
            />
            {#if tampilan.ringkas}
              <div class="kendali-hp">
                <button class="putar-hp" onclick={() => editor?.mainJeda()} aria-label={editor.pemutar?.berjalan ? 'Jeda' : 'Putar'}>{editor.pemutar?.berjalan ? '⏸' : '▶'}</button>
                <span class="waktu-hp" data-uji="waktu-hp">{timecode(editor.playhead, editor.proyek.fps)} / {timecode(akhirProyek(editor.proyek), editor.proyek.fps)}</span>
              </div>
            {:else}
            <div class="kendali">
              <button onclick={() => editor?.mainJeda()}>{label(editor.pemutar?.berjalan ? '⏸ Jeda (Spasi)' : '▶ Putar (Spasi)')}</button>
              <button onclick={() => editor?.simpanFrame()} title="Simpan frame di playhead sebagai gambar PNG ukuran penuh, misalnya untuk thumbnail">📷 Simpan gambar (F)</button>
            </div>
            {/if}
          </div>
        {/if}
  {/snippet}
  {#if bukaGaleri}
    <Galeri {editor} pratinjau={pratinjauEfek} tabAwal={tabGaleri} onTutup={() => { bukaGaleri = false; tabGaleri = 'semua'; }} />
  {/if}
  {#if bukaPintasan}
    <div class="lapis" role="presentation" onclick={(e) => e.target === e.currentTarget && (bukaPintasan = false)}>
      <div class="dialog pintasan" role="dialog" aria-label="Pintasan keyboard">
        <h2>Pintasan keyboard</h2>
        <table>
          <tbody>
            {#each PINTASAN as [tombolnya, guna] (tombolnya)}
              <tr><td><kbd>{tombolnya}</kbd></td><td>{guna}</td></tr>
            {/each}
          </tbody>
        </table>
        <div class="tombol"><button onclick={() => (bukaPintasan = false)} aria-label="Tutup daftar pintasan">Tutup (Esc)</button></div>
      </div>
    </div>
  {/if}
  {#if bukaShotlist && editor}
    <Shotlist {editor} {backend} onTutup={() => (bukaShotlist = false)} />
  {/if}
  {#if bukaSiapHp && editor}
    <SiapHp {editor} onTutup={() => { bukaSiapHp = false; void kunciSetelahSiapHp(); }} />
  {/if}
  {#if bukaEkspor}
    <Ekspor proyek={editor.proyek} {pustaka} {backend} buatAlat={() => buatAlatEkspor(backend, (p) => backend.urlDari(p))} onTutup={() => (bukaEkspor = false)} />
  {/if}
  {#if tanyaTutup}
    <div class="lapis">
      <div class="dialog" role="dialog" aria-label="Tutup proyek">
        <p>Perubahan belum disimpan. Simpan dulu sebelum menutup?</p>
        <div class="tombol">
          <button class="utama" onclick={simpanLaluTutup}>Simpan lalu tutup</button>
          <button onclick={() => tutup(true)}>Tutup tanpa menyimpan</button>
          <button onclick={() => (tanyaTutup = false)}>Kembali</button>
        </div>
      </div>
    </div>
  {/if}
  {#if editor.seret && namaSeret}
    <div class="hantu" style:left="{editor.seret.x + 12}px" style:top="{editor.seret.y + 8}px">{namaSeret}</div>
  {/if}
  {#if pesanTampak}
    <div class="pesan" class:galat={pesanTampak.galat} role="status" data-uji="pesan">{pesanTampak.teks}</div>
  {/if}
{:else}
  {#if layar === 'awal'}
    <Beranda
      {sibuk}
      galat={galatAwal}
      info={infoAwal}
      infoCache={ukuranCache ? `Salinan kecil video (untuk pratinjau lancar) memakai ${mb(ukuranCache)}.` : null}
      pemulihan={pemulihan?.proyek.nama ?? null}
      onBaru={(p) => mulaiEditor(p, null)}
      onBuka={(path) => buka(path)}
      onCek={() => (layar = 'cek')}
      onPulihkan={pulihkan}
      onBuangPemulihan={buangPemulihan}
      onBersihkanCache={bersihkanCache}
      {backend}
      onThumbnail={bukaThumbnail}
    />
  {:else if layar === 'thumbnail' && thumbAktif}
    {#key thumbAktif.id}
      <LayarThumbnail {backend} awal={thumbAktif} onKembali={() => { layar = 'awal'; thumbAktif = null; }} />
    {/key}
  {:else}
    <main>
      <button onclick={() => (layar = 'awal')}>← Kembali</button>
      <CekKemampuan />
    </main>
  {/if}
{/if}

{#if pemilih.minta}
  <PemilihHp {backend} />
{/if}
{#if tanya}
  <Tanya judul={tanya.judul} teks={tanya.teks} pilihan={tanya.pilihan} rincian={tanya.rincian} onPilih={tanya.jawab} />
{/if}

<style>
  main { max-width: 720px; margin: 0 auto; padding: 32px 24px; }
  .galat { color: var(--galat); }
  .tombol { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  .editor { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) minmax(220px, 34vh); height: 100vh; overflow: hidden; }
  .editor.menyeret { cursor: grabbing; user-select: none; }
  .tengah { display: grid; min-height: 0; }
  .slot { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; }
  .slot.sasaran { outline: 2px dashed #b04fae; outline-offset: -2px; }
  .kepala { flex: none; padding: 2px 8px; font-size: 11px; letter-spacing: 0.04em; color: var(--redup); background: var(--latar); border-bottom: 1px solid var(--garis); cursor: grab; user-select: none; }
  .kepala:hover { color: var(--teks); }
  .badan { flex: 1; display: grid; min-width: 0; min-height: 0; overflow: hidden; }
  .badan > :global(*) { min-width: 0; min-height: 0; }
  .pemisah { background: var(--garis); transition: background-color 120ms ease; touch-action: none; }
  .pemisah:hover { background: #b04fae; }
  .pemisah.tegak { cursor: col-resize; }
  .pemisah.datar { cursor: row-resize; }
  .layar { display: grid; grid-template-rows: minmax(0, 1fr) auto; min-height: 0; background: #000; }
  .kendali { display: flex; justify-content: center; gap: 8px; padding: 6px; background: var(--latar); }
  .hantu { position: fixed; z-index: 50; pointer-events: none; padding: 4px 8px; border-radius: 6px; background: var(--aksen); color: #fff; font-size: 12px; }
  .pesan { position: fixed; z-index: 60; left: 50%; top: 56px; pointer-events: none; transform: translateX(-50%); max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: #2c3e2f; border: 1px solid var(--ok); }
  /* HP: pesan muncul di atas pratinjau, tidak menutupi timeline atau baris alat. */
  :global(body:has(.sentuh)) .pesan { top: 52px; max-width: 86vw; font-size: 13px; }
  :global(body:has(.sentuh.datar)) .pesan { left: 22%; max-width: 40vw; }
  .pesan.galat { background: #3e2c2c; border-color: var(--galat); }
  .lapis { position: fixed; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.6); }
  .pintasan { max-width: 520px; max-height: 85vh; overflow-y: auto; }
  .pintasan h2 { margin: 0 0 10px; font-size: 16px; }
  .pintasan table { border-collapse: collapse; width: 100%; font-size: 13px; }
  .pintasan td { padding: 4px 8px; border-bottom: 1px solid var(--garis); }
  .pintasan kbd { white-space: nowrap; padding: 1px 6px; border-radius: 4px; border: 1px solid var(--garis); background: var(--latar); font: inherit; }
  /* HP tegak: bilah tipis, pratinjau, timeline, baris alat. Mendatar: pratinjau | timeline, baris alat selebar layar. */
  .editor.sentuh { height: 100dvh; grid-template-rows: auto minmax(0, 44fr) minmax(0, 56fr) auto; }
  .sentuh .slot { overflow: hidden; }
  .editor.sentuh.datar { grid-template-columns: minmax(0, 44%) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; }
  .datar > :global(.bilah-hp), .datar > :global(.alat-hp) { grid-column: 1 / -1; }
  .datar > [data-panel='pratinjau'] { grid-column: 1; grid-row: 2; border-right: 1px solid var(--garis); }
  .datar > [data-panel='timeline'] { grid-column: 2; grid-row: 2; }
  .sentuh .layar { position: relative; grid-template-rows: minmax(0, 1fr); }
  .kendali-hp { position: absolute; left: 8px; bottom: 8px; display: flex; align-items: center; gap: 8px; padding: 3px 12px 3px 3px; border-radius: 22px; background: rgba(0, 0, 0, 0.55); }
  .putar-hp { min-width: 40px; min-height: 40px; padding: 0; border-radius: 50%; border: none; background: rgba(255, 255, 255, 0.15); color: #fff; font-size: 16px; }
  .waktu-hp { font-size: 12px; color: #fff; font-variant-numeric: tabular-nums; }
  .lembar { position: fixed; left: 0; right: 0; bottom: 64px; z-index: 35; display: flex; flex-direction: column; max-height: 62vh; height: 62vh; border-radius: 14px 14px 0 0; background: var(--panel); border-top: 1px solid var(--garis); box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.5); }
  .lembar .pegangan { display: flex; align-items: center; justify-content: space-between; padding: 4px 12px; border-bottom: 1px solid var(--garis); }
  .lembar .pegangan button { min-width: 40px; min-height: 40px; }
  .lembar .badan { overflow-y: auto; }
  .datar .lembar { top: 0; bottom: 64px; left: auto; right: 0; width: min(440px, 62vw); height: auto; max-height: none; border-radius: 14px 0 0 14px; border-top: none; border-left: 1px solid var(--garis); }
  .dialog { padding: 20px; border-radius: 10px; background: var(--panel); border: 1px solid var(--garis); max-width: 440px; }
</style>
