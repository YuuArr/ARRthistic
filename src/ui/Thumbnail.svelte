<script lang="ts">
  // Layar Thumbnail (terpisah dari editor video): pilih templat, tulis judul sendiri, masukkan foto
  // atau cari frame terbaik dari video, potong tokoh dengan AI lokal, rapikan dengan kuas, simpan PNG.
  import { onDestroy, onMount } from 'svelte';
  import type { Backend } from '../backend';
  import { argsProbe } from '../media/ffmpeg-args';
  import { bacaProbe } from '../media/probe';
  import { MODEL, potongTokoh, siapkanModel, type NamaModel } from '../thumbnail/ai';
  import { ambilFramePenuh, cariFrameTerbaik } from '../thumbnail/frame-terbaik';
  import { gambarThumbnail, kotakTulisan, letakFoto, muatAsetThumbnail, simpanGambar, type AsetThumbnail, type SumberGambar } from '../thumbnail/gambar';
  import { ID_TEMPLAT, SKALA_MAKS, SKALA_MIN, type IdTemplat, type Rata, type Thumbnail } from '../thumbnail/model';
  import { bacaBerkas, pasangFoto, pathBerkas, simpanThumbnail, tulisBiner } from '../thumbnail/simpanan';
  import { LEBAR, templat, TINGGI } from '../thumbnail/templat';
  import { KUAS_MAKS, KUAS_MIN, keTopeng, RiwayatThumbnail, sapu, type Keadaan, type ModeKuas } from './thumbnail-kuas';

  interface Props {
    backend: Backend;
    awal: Thumbnail;
    onKembali: () => void;
  }
  let { backend, awal, onKembali }: Props = $props();

  type Kanvas = OffscreenCanvas | HTMLCanvasElement;
  const NAMA_TOPENG = 'topeng.png';
  const FILTER_GAMBAR = [{ nama: 'Gambar (PNG, JPG, WEBP, BMP)', ekstensi: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }];
  const FILTER_VIDEO = [{ nama: 'Video', ekstensi: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v'] }];

  // svelte-ignore state_referenced_locally
  let t = $state.raw<Thumbnail>(awal);
  let aset = $state.raw<AsetThumbnail | null>(null);
  let foto = $state.raw<ImageBitmap | null>(null);
  let topeng = $state.raw<Kanvas | null>(null);
  let versiTopeng = $state(0);
  /** Isi topeng terakhir yang sudah dicatat; dibagi antar-langkah urung selama topeng tidak berubah. */
  let snapKini: ImageData | null = null;
  let topengKotor = false;
  const riwayat = new RiwayatThumbnail<ImageData>(30);
  let versiRiwayat = $state(0);

  let pesan = $state<{ teks: string; galat: boolean } | null>(null);
  let sibuk = $state('');
  let progres = $state<number | null>(null);
  let bisaBatal = $state<null | (() => void)>(null);
  let pilihModel = $state(false);
  let frame = $state.raw<{ detik: number; gambar: ImageBitmap }[]>([]);
  let pathVideo = '';
  let mode = $state<'atur' | 'kuas'>('atur');
  let modeKuas = $state<ModeKuas>('hapus');
  let ukuranKuas = $state(40);

  let kanvas = $state<HTMLCanvasElement>();
  let kotak = $state<{ x: number; y: number; l: number; t: number } | null>(null);
  const def = $derived(templat(t.templat));

  const ctx2d = (c: Kanvas) => c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  const sumber = (): SumberGambar => ({ foto, lebarFoto: foto?.width ?? 1, tinggiFoto: foto?.height ?? 1, topeng });
  const kabar = (teks: string, galat = false) => (pesan = { teks, galat });
  const galatDari = (e: unknown) => (e instanceof Error ? e.message : String(e));

  // ---------- Perubahan, urung, simpan otomatis ----------
  const keadaan = (): Keadaan<ImageData> => ({ t, topeng: snapKini });
  function ubah(baru: Thumbnail, kunci = '') {
    riwayat.catat(keadaan(), kunci);
    t = { ...baru, diubah: Date.now() };
    versiRiwayat++;
    jadwalSimpan();
  }
  function pulihkan(k: Keadaan<ImageData>) {
    t = { ...k.t, diubah: Date.now() };
    if (k.topeng !== snapKini) {
      snapKini = k.topeng;
      if (k.topeng) {
        const c = new OffscreenCanvas(k.topeng.width, k.topeng.height);
        ctx2d(c).putImageData(k.topeng, 0, 0);
        topeng = c;
      } else topeng = null;
      topengKotor = true;
      versiTopeng++;
    }
    versiRiwayat++;
    jadwalSimpan();
  }
  function urung() {
    const k = riwayat.urung(keadaan());
    if (k) pulihkan(k);
  }
  function ulang() {
    const k = riwayat.ulang(keadaan());
    if (k) pulihkan(k);
  }
  function catatTopeng() {
    snapKini = topeng ? ctx2d(topeng).getImageData(0, 0, topeng.width, topeng.height) : null;
    topengKotor = true;
    versiTopeng++;
    jadwalSimpan();
  }

  let pewaktu: ReturnType<typeof setTimeout> | undefined;
  let antrean: Promise<void> = Promise.resolve();
  function jadwalSimpan() {
    clearTimeout(pewaktu);
    pewaktu = setTimeout(() => void simpanSekarang(), 600);
  }
  function simpanSekarang(): Promise<void> {
    clearTimeout(pewaktu);
    pewaktu = undefined;
    const isi = t;
    antrean = antrean.then(async () => {
      try {
        if (topengKotor) {
          topengKotor = false;
          if (topeng) {
            const blob = await (topeng instanceof OffscreenCanvas
              ? topeng.convertToBlob({ type: 'image/png' })
              : new Promise<Blob>((ok, gagal) => (topeng as HTMLCanvasElement).toBlob((b) => (b ? ok(b) : gagal(new Error('topeng'))), 'image/png')));
            await tulisBiner(backend, await pathBerkas(backend, isi, NAMA_TOPENG), new Uint8Array(await blob.arrayBuffer()));
          }
        }
        await simpanThumbnail(backend, isi);
        // Gambar kecil untuk daftar "Thumbnail terakhir" di layar awal.
        const kecil = new OffscreenCanvas(320, 180);
        const c = kecil.getContext('2d')!;
        c.scale(320 / LEBAR, 180 / TINGGI);
        gambarThumbnail(c, isi, sumber(), aset);
        const jpg = await kecil.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
        await tulisBiner(backend, await pathBerkas(backend, isi, 'pratinjau.jpg'), new Uint8Array(await jpg.arrayBuffer()));
      } catch (e) {
        kabar(`Gagal menyimpan otomatis: ${galatDari(e)}`, true);
      }
    });
    return antrean;
  }
  async function kembali() {
    kendali?.abort();
    if (pewaktu !== undefined) await simpanSekarang();
    else await antrean;
    onKembali();
  }

  // ---------- Muat foto, topeng, aset ----------
  let fotoDimuat: string | null | undefined;
  $effect(() => {
    const nama = t.foto.berkas;
    if (nama === fotoDimuat) return;
    fotoDimuat = nama;
    void muatFoto(nama);
  });
  async function muatBitmap(nama: string): Promise<ImageBitmap> {
    const data = await bacaBerkas(backend, await pathBerkas(backend, t, nama));
    return createImageBitmap(new Blob([data as Uint8Array<ArrayBuffer>]));
  }
  async function muatFoto(nama: string | null) {
    if (!nama) {
      foto = null;
      return;
    }
    try {
      const b = await muatBitmap(nama);
      if (t.foto.berkas === nama) foto = b;
    } catch {
      foto = null;
      kabar('Foto thumbnail ini tidak ditemukan lagi. Masukkan gambar baru.', true);
    }
  }

  onMount(async () => {
    aset = await muatAsetThumbnail();
    if (awal.topeng) {
      try {
        const b = await muatBitmap(awal.topeng);
        const c = new OffscreenCanvas(b.width, b.height);
        ctx2d(c).drawImage(b, 0, 0);
        b.close();
        topeng = c;
        snapKini = ctx2d(c).getImageData(0, 0, c.width, c.height);
      } catch {
        t = { ...t, topeng: null };
      }
    }
  });
  onDestroy(() => {
    clearTimeout(pewaktu);
    for (const f of frame) f.gambar.close();
  });

  // ---------- Gambar pratinjau ----------
  let bingkai = 0;
  $effect(() => {
    void [t, foto, topeng, versiTopeng, aset, mode, kanvas];
    cancelAnimationFrame(bingkai);
    bingkai = requestAnimationFrame(gambarBesar);
  });
  function gambarBesar() {
    if (!kanvas) return;
    const ctx = kanvas.getContext('2d')!;
    gambarThumbnail(ctx, t, sumber(), aset);
    if (mode === 'kuas' && foto && topeng) {
      // Bagian yang terhapus tampak samar, supaya bisa dikembalikan dengan kuas.
      const k = letakFoto(t, foto.width, foto.height);
      ctx.save();
      ctx.globalAlpha = 0.28;
      if (t.foto.balik) {
        ctx.translate(k.x + k.l / 2, 0);
        ctx.scale(-1, 1);
        ctx.translate(-(k.x + k.l / 2), 0);
      }
      ctx.drawImage(foto, k.x, k.y, k.l, k.t);
      ctx.restore();
    }
    kotak = kotakTulisan(ctx, t);
  }

  let pewaktuMini: ReturnType<typeof setTimeout> | undefined;
  // Daftar kanvas kecil untuk digambar ulang, bukan keadaan tampilan: tidak perlu reaktif.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const mini = new Map<IdTemplat, HTMLCanvasElement>();
  $effect(() => {
    void [t.teks, t.logo, t.tulisan.skala, t.foto, foto, topeng, versiTopeng, aset];
    clearTimeout(pewaktuMini);
    pewaktuMini = setTimeout(gambarMini, 250);
  });
  function gambarMini() {
    for (const [id, c] of mini) {
      const ctx = c.getContext('2d')!;
      ctx.setTransform(c.width / LEBAR, 0, 0, c.height / TINGGI, 0, 0);
      gambarThumbnail(ctx, { ...t, templat: id, tulisan: { ...t.tulisan, x: 0, y: 0, rata: templat(id).rata } }, sumber(), aset);
    }
  }
  function daftarMini(c: HTMLCanvasElement, id: IdTemplat) {
    mini.set(id, c);
    clearTimeout(pewaktuMini);
    pewaktuMini = setTimeout(gambarMini, 50);
    return { destroy: () => mini.delete(id) };
  }
  function lukisBitmap(c: HTMLCanvasElement, b: ImageBitmap) {
    c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
  }

  // ---------- Seret tulisan / foto, kuas ----------
  let seret: null | { jenis: 'tulisan' | 'foto' | 'kuas'; x0: number; y0: number; awal: { x: number; y: number }; gerak: boolean; akhir?: { x: number; y: number } } = null;
  function titik(e: PointerEvent) {
    const r = kanvas!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * LEBAR, y: ((e.clientY - r.top) / r.height) * TINGGI };
  }
  function diKotak(p: { x: number; y: number }) {
    const k = kotak;
    return !!k && p.x >= k.x - 12 && p.x <= k.x + k.l + 12 && p.y >= k.y - 12 && p.y <= k.y + k.t + 12;
  }
  function tekan(e: PointerEvent) {
    if (e.button !== 0 || !kanvas) return;
    (document.activeElement as HTMLElement | null)?.blur();
    const p = titik(e);
    if (mode === 'kuas' && foto && topeng) {
      riwayat.catat(keadaan());
      seret = { jenis: 'kuas', x0: p.x, y0: p.y, awal: p, gerak: true, akhir: p };
      kuasKe(p);
    } else if (diKotak(p)) {
      riwayat.catat(keadaan());
      seret = { jenis: 'tulisan', x0: p.x, y0: p.y, awal: { x: t.tulisan.x, y: t.tulisan.y }, gerak: false };
    } else if (foto) {
      riwayat.catat(keadaan());
      seret = { jenis: 'foto', x0: p.x, y0: p.y, awal: { x: t.foto.x, y: t.foto.y }, gerak: false };
    } else return;
    kanvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function kuasKe(p: { x: number; y: number }) {
    if (!foto || !topeng || !seret) return;
    const a = keTopeng(t, foto.width, foto.height, topeng.width, topeng.height, seret.akhir!.x, seret.akhir!.y);
    const b = keTopeng(t, foto.width, foto.height, topeng.width, topeng.height, p.x, p.y);
    sapu(ctx2d(topeng), modeKuas, a, b, (ukuranKuas / 2) * b.skala);
    seret.akhir = p;
    versiTopeng++;
  }
  function gerak(e: PointerEvent) {
    if (!seret) return;
    const p = titik(e);
    if (seret.jenis === 'kuas') return kuasKe(p);
    const dx = Math.round(p.x - seret.x0);
    const dy = Math.round(p.y - seret.y0);
    if (!seret.gerak && Math.abs(dx) + Math.abs(dy) < 3) return;
    seret.gerak = true;
    if (seret.jenis === 'tulisan') t = { ...t, tulisan: { ...t.tulisan, x: seret.awal.x + dx, y: seret.awal.y + dy } };
    else t = { ...t, foto: { ...t.foto, x: seret.awal.x + dx, y: seret.awal.y + dy } };
  }
  function lepas() {
    if (!seret) return;
    const s = seret;
    seret = null;
    if (s.jenis === 'kuas') catatTopeng();
    else if (s.gerak) {
      t = { ...t, diubah: Date.now() };
      jadwalSimpan();
    } else {
      riwayat.batalCatat();
      return;
    }
    versiRiwayat++;
  }

  function tombol(e: KeyboardEvent) {
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) urung();
    else if (k === 'y' || (k === 'z' && e.shiftKey)) ulang();
    else return;
    e.preventDefault();
  }

  // ---------- Aksi panel ----------
  function pilihTemplat(id: IdTemplat) {
    if (id === t.templat) return;
    ubah({ ...t, templat: id, tulisan: { ...t.tulisan, x: 0, y: 0, rata: templat(id).rata } });
  }
  const aturTeks = (peran: keyof Thumbnail['teks'], isi: string) => ubah({ ...t, teks: { ...t.teks, [peran]: isi } }, `teks-${peran}`);
  const aturRata = (rata: Rata) => ubah({ ...t, tulisan: { ...t.tulisan, rata, x: 0 } });
  const aturSkala = (d: number) => {
    const skala = Math.round(Math.min(SKALA_MAKS, Math.max(SKALA_MIN, t.tulisan.skala + d)) * 10) / 10;
    if (skala !== t.tulisan.skala) ubah({ ...t, tulisan: { ...t.tulisan, skala } });
  };

  async function masukkanGambar() {
    const p = await backend.dialogBuka({ judul: 'Pilih gambar untuk thumbnail', filter: FILTER_GAMBAR });
    if (p?.[0]) await pakaiGambar(p[0]);
  }
  async function pakaiGambar(path: string) {
    try {
      const baru = await pasangFoto(backend, t, path);
      ubah(baru);
      topeng = null;
      snapKini = null;
      mode = 'atur';
      frame = [];
      pesan = null;
    } catch (e) {
      kabar(galatDari(e), true);
    }
  }

  let kendali: AbortController | null = null;
  async function cariFrame() {
    const p = await backend.dialogBuka({ judul: 'Pilih video untuk dicari frame terbaiknya', filter: FILTER_VIDEO });
    if (!p?.[0]) return;
    pathVideo = p[0];
    pesan = null;
    kendali = new AbortController();
    const k = kendali;
    bisaBatal = () => k.abort();
    sibuk = 'Mencari frame terbaik…';
    progres = 0;
    try {
      const r = await backend.jalankanSidecar('ffprobe', argsProbe(pathVideo));
      const info = bacaProbe(r.stdout, pathVideo);
      if (info.jenis !== 'video') throw new Error('Berkas ini bukan video.');
      for (const f of frame) f.gambar.close();
      frame = await cariFrameTerbaik(backend, pathVideo, info.info.durasi, (x) => (progres = x), k.signal);
    } catch (e) {
      if ((e as Error).name === 'AbortError') kabar('Pencarian frame dibatalkan.');
      else kabar(galatDari(e), true);
    } finally {
      sibuk = '';
      progres = null;
      bisaBatal = null;
      kendali = null;
    }
  }
  async function pilihFrame(detik: number) {
    sibuk = 'Mengambil frame ukuran penuh…';
    try {
      const keluar = `${await backend.folderCache()}/frame-penuh-${Date.now().toString(36)}.png`;
      await ambilFramePenuh(backend, pathVideo, detik, keluar);
      await pakaiGambar(keluar);
    } catch (e) {
      kabar(galatDari(e), true);
    } finally {
      sibuk = '';
    }
  }
  const jam = (d: number) => `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}`;

  async function potong(nama: NamaModel) {
    pilihModel = false;
    if (!foto) return kabar('Masukkan gambar dulu.', true);
    const f = foto;
    pesan = null;
    try {
      if (MODEL[nama].unduh && !(await backend.adaModel(nama))) {
        sibuk = 'Mengunduh model AI (sekali saja, ±175 MB)…';
        progres = 0;
        bisaBatal = () => void backend.batalUnduh();
        await siapkanModel(backend, nama, (x) => (progres = x));
      }
      bisaBatal = null;
      progres = null;
      sibuk = 'Memotong tokoh dari latar… (10–30 detik)';
      const c = await potongTokoh(backend, nama, f, f.width, f.height);
      if (foto !== f) return; // foto diganti selagi AI bekerja
      riwayat.catat(keadaan());
      topeng = c;
      t = { ...t, topeng: NAMA_TOPENG, diubah: Date.now() };
      catatTopeng();
      versiRiwayat++;
      kabar('Tokoh terpotong. Bila ada bagian yang salah, rapikan dengan Kuas.');
    } catch (e) {
      kabar(galatDari(e), true);
    } finally {
      sibuk = '';
      progres = null;
      bisaBatal = null;
    }
  }
  function buangPotongan() {
    riwayat.catat(keadaan());
    topeng = null;
    t = { ...t, topeng: null, diubah: Date.now() };
    mode = 'atur';
    catatTopeng();
    versiRiwayat++;
  }

  async function simpanKeBerkas() {
    const dasar = t.nama.trim().replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'thumbnail';
    const path = await backend.dialogSimpan({
      judul: 'Simpan thumbnail',
      namaBawaan: `${dasar}.png`,
      filter: [{ nama: 'Gambar PNG', ekstensi: ['png'] }, { nama: 'Gambar JPG', ekstensi: ['jpg'] }],
    });
    if (!path) return;
    sibuk = 'Menyimpan gambar…';
    try {
      const minta = /\.jpe?g$/i.test(path) ? 'jpg' : 'png';
      const { data, ekstensi } = await simpanGambar(t, sumber(), aset, minta);
      const keluar = ekstensi === minta ? path : path.replace(/\.[^./\\]*$/, '') + '.jpg';
      await tulisBiner(backend, keluar, data);
      kabar(ekstensi === minta ? `Tersimpan: ${keluar}` : `PNG lebih dari 2 MB (batas YouTube), jadi disimpan sebagai JPG: ${keluar}`);
    } catch (e) {
      kabar(`Gagal menyimpan: ${galatDari(e)}`, true);
    } finally {
      sibuk = '';
    }
  }

  const PERAN = ['label', 'baris1', 'baris2', 'sub'] as const;
  const persen = (x: number) => `${Math.round(x * 100)}%`;
</script>

<svelte:window onkeydown={tombol} />

<div class="layar-thumbnail" data-uji="layar-thumbnail">
  <header>
    <button class="kembali" onclick={kembali}>← Kembali</button>
    <input class="nama" aria-label="Nama thumbnail" value={t.nama} maxlength="80" oninput={(e) => ubah({ ...t, nama: e.currentTarget.value }, 'nama')} />
    <div class="urung">
      {#key versiRiwayat}
        <button onclick={urung} disabled={!riwayat.bisaUrung} title="Urungkan (Ctrl+Z)" aria-label="Urungkan">↶</button>
        <button onclick={ulang} disabled={!riwayat.bisaUlang} title="Ulangi (Ctrl+Y)" aria-label="Ulangi">↷</button>
      {/key}
    </div>
    <button class="utama" onclick={simpanKeBerkas} disabled={!!sibuk} data-uji="simpan-thumbnail">Simpan gambar</button>
  </header>

  <div class="isi">
    <section class="panggung">
      <div class="bingkai">
        <canvas
          bind:this={kanvas}
          width={LEBAR}
          height={TINGGI}
          data-uji="kanvas-thumbnail"
          class:kuas={mode === 'kuas'}
          onpointerdown={tekan}
          onpointermove={gerak}
          onpointerup={lepas}
          onpointercancel={lepas}
        ></canvas>
        {#if kotak && mode === 'atur'}
          <div
            class="kotak"
            data-uji="kotak-tulisan"
            style:left="{(kotak.x / LEBAR) * 100}%"
            style:top="{(kotak.y / TINGGI) * 100}%"
            style:width="{(kotak.l / LEBAR) * 100}%"
            style:height="{(kotak.t / TINGGI) * 100}%"
          ></div>
        {/if}
      </div>
      <p class="petunjuk">
        {#if mode === 'kuas'}Sapukan kuas di gambar. Bagian samar = sudah terhapus.
        {:else}Seret tulisan untuk memindahkannya{#if foto}; seret di luar tulisan untuk menggeser foto{/if}. Ctrl+Z mengurungkan.{/if}
      </p>
      {#if sibuk}
        <div class="sibuk" role="status" data-uji="sibuk">
          <span>{sibuk}{#if progres !== null} {persen(progres)}{/if}</span>
          {#if progres !== null}<progress max="1" value={progres}></progress>{/if}
          {#if bisaBatal}<button onclick={bisaBatal}>Batal</button>{/if}
        </div>
      {/if}
      {#if pesan}<p class="pesan" class:galat={pesan.galat} role={pesan.galat ? 'alert' : 'status'} data-uji="pesan-thumbnail">{pesan.teks}</p>{/if}
      {#if frame.length}
        <div class="frame" data-uji="daftar-frame">
          <span>Pilih frame:</span>
          {#each frame as f (f.detik)}
            <button onclick={() => pilihFrame(f.detik)} disabled={!!sibuk} aria-label="Frame detik {jam(f.detik)}">
              <canvas width="160" height="90" use:lukisBitmap={f.gambar}></canvas>
              <small>{jam(f.detik)}</small>
            </button>
          {/each}
          <button class="tutup" onclick={() => (frame = [])} aria-label="Tutup pilihan frame">✕</button>
        </div>
      {/if}
    </section>

    <aside class="panel">
      <h3>Templat</h3>
      <div class="templat" data-uji="pilih-templat">
        {#each ID_TEMPLAT as id (id)}
          <button class:aktif={t.templat === id} aria-pressed={t.templat === id} onclick={() => pilihTemplat(id)} title={templat(id).keterangan} aria-label="Templat {templat(id).nama}">
            <canvas width="160" height="90" use:daftarMini={id}></canvas>
            <small>{templat(id).nama}</small>
          </button>
        {/each}
      </div>

      <h3>Tulisan</h3>
      {#each PERAN as peran (peran)}
        {#if def.kolom[peran]}
          <label class="kolom">
            <span>{def.kolom[peran]}</span>
            <input value={t.teks[peran]} maxlength="120" oninput={(e) => aturTeks(peran, e.currentTarget.value)} />
          </label>
        {/if}
      {/each}
      {#if def.latar !== 'hitam'}
        <label class="kolom">
          <span>Catatan tangan di kertas latar (boleh kosong)</span>
          <textarea rows="2" value={t.teks.catatan} maxlength="400" oninput={(e) => aturTeks('catatan', e.currentTarget.value)}></textarea>
        </label>
      {/if}
      <div class="baris">
        <div class="segmen" role="group" aria-label="Rata tulisan">
          {#each [['kiri', '⇤', 'Rata kiri'], ['tengah', '↔', 'Rata tengah'], ['kanan', '⇥', 'Rata kanan']] as [r, ikon, nama] (r)}
            <button class:aktif={t.tulisan.rata === r} aria-pressed={t.tulisan.rata === r} aria-label={nama} title={nama} onclick={() => aturRata(r as Rata)}>{ikon}</button>
          {/each}
        </div>
        <div class="segmen" role="group" aria-label="Ukuran tulisan">
          <button aria-label="Perkecil tulisan" onclick={() => aturSkala(-0.1)} disabled={t.tulisan.skala <= SKALA_MIN}>A−</button>
          <span class="angka" data-uji="skala-tulisan">{persen(t.tulisan.skala)}</span>
          <button aria-label="Perbesar tulisan" onclick={() => aturSkala(0.1)} disabled={t.tulisan.skala >= SKALA_MAKS}>A+</button>
        </div>
      </div>
      <button class="tautan" onclick={() => ubah({ ...t, tulisan: { ...t.tulisan, x: 0, y: 0, skala: 1, rata: def.rata } })}>Kembalikan letak & ukuran tulisan</button>

      <h3>Foto</h3>
      <div class="tombol-foto">
        <button onclick={masukkanGambar} disabled={!!sibuk}>Masukkan gambar</button>
        <button onclick={cariFrame} disabled={!!sibuk} data-uji="cari-frame">Cari frame terbaik</button>
      </div>
      {#if foto}
        <label class="kolom">
          <span>Perbesar foto: {persen(t.foto.skala)}</span>
          <input type="range" min="0.5" max="3" step="0.05" value={t.foto.skala} oninput={(e) => ubah({ ...t, foto: { ...t.foto, skala: +e.currentTarget.value } }, 'skala-foto')} />
        </label>
        <div class="baris">
          <button onclick={() => ubah({ ...t, foto: { ...t.foto, balik: !t.foto.balik } })} aria-pressed={t.foto.balik}>⇋ Balik</button>
          <button onclick={() => ubah({ ...t, foto: { ...t.foto, x: 0, y: 0, skala: 1 } })}>Pusatkan</button>
        </div>
        <h3>Potong tokoh (AI)</h3>
        {#if pilihModel}
          <div class="pilih-model">
            <button onclick={() => potong('isnet-anime')}>Anime / kartun</button>
            <button onclick={() => potong('isnet-general-use')}>Film / foto asli</button>
            <button class="tautan" onclick={() => (pilihModel = false)}>Batal</button>
          </div>
        {:else}
          <button class="utama" onclick={() => (pilihModel = true)} disabled={!!sibuk} data-uji="potong-tokoh">✂ Potong tokoh</button>
        {/if}
        {#if topeng}
          <div class="baris">
            <button class:aktif={mode === 'kuas'} aria-pressed={mode === 'kuas'} onclick={() => (mode = mode === 'kuas' ? 'atur' : 'kuas')}>🖌 Kuas</button>
            <button onclick={buangPotongan}>Buang potongan</button>
          </div>
          {#if mode === 'kuas'}
            <div class="segmen" role="group" aria-label="Mode kuas">
              <button class:aktif={modeKuas === 'hapus'} aria-pressed={modeKuas === 'hapus'} onclick={() => (modeKuas = 'hapus')}>Hapus</button>
              <button class:aktif={modeKuas === 'kembalikan'} aria-pressed={modeKuas === 'kembalikan'} onclick={() => (modeKuas = 'kembalikan')}>Kembalikan</button>
            </div>
            <label class="kolom">
              <span>Ukuran kuas: {ukuranKuas} px</span>
              <input type="range" min={KUAS_MIN} max={KUAS_MAKS} step="2" bind:value={ukuranKuas} />
            </label>
          {/if}
        {/if}
      {/if}

      <h3>Lainnya</h3>
      <label class="centang"><input type="checkbox" checked={t.logo} onchange={(e) => ubah({ ...t, logo: e.currentTarget.checked })} /> Logo ARRthistic di pojok</label>
      <p class="redup kecil">Tersimpan otomatis. Font dan warna mengikuti templat supaya gayanya tetap khas.</p>
    </aside>
  </div>
</div>

<style>
  .layar-thumbnail { display: grid; grid-template-rows: auto minmax(0, 1fr); height: 100vh; overflow: hidden; }
  header { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-bottom: 1px solid var(--garis); background: var(--panel); }
  .kembali { border: none; background: none; color: var(--redup); }
  .kembali:hover { color: var(--teks); }
  .nama { flex: 1; max-width: 360px; min-height: 32px; padding: 0 10px; border-radius: 6px; border: 1px solid var(--garis); background: var(--latar); color: var(--teks); font: inherit; }
  .urung { display: flex; gap: 4px; margin-left: auto; }
  .utama { border: none; color: #fff; font-weight: 600; background: linear-gradient(135deg, #b8484a 0%, #9a3f95 50%, #6a36f2 100%); }
  .isi { display: grid; grid-template-columns: minmax(0, 1fr) 340px; min-height: 0; }
  .panggung { display: flex; flex-direction: column; gap: 8px; padding: 16px; min-width: 0; overflow: auto; }
  .bingkai { position: relative; width: 100%; max-width: calc((100vh - 200px) * 16 / 9); margin: 0 auto; aspect-ratio: 16 / 9; }
  canvas[data-uji='kanvas-thumbnail'] { display: block; width: 100%; height: 100%; border-radius: 6px; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5); cursor: grab; touch-action: none; }
  canvas.kuas { cursor: crosshair; }
  .kotak { position: absolute; pointer-events: none; outline: 1.5px dashed rgba(255, 255, 255, 0.7); outline-offset: 6px; border-radius: 2px; }
  .petunjuk { margin: 0; text-align: center; color: var(--redup); font-size: 12px; }
  .sibuk { display: flex; align-items: center; justify-content: center; gap: 10px; }
  .sibuk progress { width: 200px; }
  .pesan { margin: 0; text-align: center; }
  .pesan.galat { color: var(--galat); }
  .frame { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
  .frame button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px; min-height: 0; }
  .frame canvas { width: 160px; height: 90px; border-radius: 4px; }
  .frame .tutup { align-self: flex-start; }
  .panel { overflow: auto; padding: 8px 14px 24px; border-left: 1px solid var(--garis); background: var(--panel); }
  h3 { margin: 16px 0 8px; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--redup); }
  .templat { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .templat button { display: flex; flex-direction: column; gap: 4px; padding: 4px; min-height: 0; border: 2px solid transparent; background: var(--latar); }
  .templat button.aktif { border-color: #b04fae; }
  .templat canvas { width: 100%; aspect-ratio: 16 / 9; border-radius: 3px; }
  .templat small { color: var(--redup); }
  .kolom { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; color: var(--redup); font-size: 12px; }
  .kolom input:not([type='range']), .kolom textarea { min-height: 30px; padding: 4px 8px; border-radius: 6px; border: 1px solid var(--garis); background: var(--latar); color: var(--teks); font: inherit; font-size: 14px; resize: vertical; }
  .baris { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0; }
  .segmen { display: inline-flex; align-items: center; padding: 2px; gap: 2px; border-radius: 8px; background: var(--latar); border: 1px solid var(--garis); }
  .segmen button { border: none; background: transparent; min-height: 28px; padding: 0 10px; }
  .segmen button.aktif, .baris button.aktif { background: var(--aksen); color: #fff; }
  .angka { min-width: 44px; text-align: center; font-variant-numeric: tabular-nums; }
  .tombol-foto { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
  .pilih-model { display: flex; flex-wrap: wrap; gap: 8px; }
  .tautan { min-height: 0; padding: 2px 0; border: none; background: none; color: var(--aksen); text-decoration: underline; font-size: 12px; }
  .centang { display: flex; align-items: center; gap: 8px; }
  .redup { color: var(--redup); }
  .kecil { font-size: 12px; }
  input[type='range'] { width: 100%; }
</style>
