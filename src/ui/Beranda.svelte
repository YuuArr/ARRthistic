<script lang="ts">
  // Layar awal: logo, tiga aksi utama, proyek terakhir, pemulihan, dan formulir proyek baru.
  import { onDestroy, onMount } from 'svelte';
  import type { Backend } from '../backend';
  import { buatProyek, type Proyek } from '../inti/model';
  import type { Thumbnail } from '../thumbnail/model';
  import { bacaBerkas, muatSemua, pathBerkas } from '../thumbnail/simpanan';
  import Logo from './Logo.svelte';
  import { diHp, TEKS_LAPTOP } from '../platform';
  import { bacaTerakhir, hapusTerakhir, waktuRelatif, type ProyekTerakhir } from './terakhir';

  interface Props {
    sibuk: string;
    galat: string;
    info: string;
    infoCache: string | null;
    pemulihan: string | null;
    onBaru: (p: Proyek) => void;
    onBuka: (path?: string) => void;
    onCek: () => void;
    onPulihkan: () => void;
    onBuangPemulihan: () => void;
    onBersihkanCache: () => void;
    backend: Backend;
    /** null = thumbnail baru. */
    onThumbnail: (t: Thumbnail | null) => void;
  }
  let { sibuk, galat, info, infoCache, pemulihan, onBaru, onBuka, onCek, onPulihkan, onBuangPemulihan, onBersihkanCache, backend, onThumbnail }: Props = $props();

  // Thumbnail tersimpan di folder data aplikasi, dengan gambar kecil pratinjau.jpg.
  let thumbnail = $state.raw<{ t: Thumbnail; url: string | null }[]>([]);
  let tanyaHapus = $state<string | null>(null);
  onMount(async () => {
    try {
      const semua = await muatSemua(backend);
      thumbnail = await Promise.all(
        semua.map(async (t) => {
          try {
            const data = await bacaBerkas(backend, await pathBerkas(backend, t, 'pratinjau.jpg'));
            return { t, url: URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' })) };
          } catch {
            return { t, url: null };
          }
        }),
      );
    } catch {
      thumbnail = [];
    }
  });
  onDestroy(() => {
    for (const x of thumbnail) if (x.url) URL.revokeObjectURL(x.url);
  });
  async function hapusThumbnail(id: string) {
    tanyaHapus = null;
    await backend.hapusThumbnail(id);
    const x = thumbnail.find((y) => y.t.id === id);
    if (x?.url) URL.revokeObjectURL(x.url);
    thumbnail = thumbnail.filter((y) => y.t.id !== id);
  }

  let mode = $state<'awal' | 'baru'>('awal');
  let nama = $state('Video baru');
  let rasio = $state<'9:16' | '16:9'>('9:16');
  let fps = $state<24 | 25 | 30>(30);
  let terakhir = $state<ProyekTerakhir[]>(bacaTerakhir());
  const kini = Date.now();

  const RASIO = [
    { r: '9:16', judul: 'Tegak 9:16', sub: 'Shorts, Reels, TikTok', ukuran: '1080 × 1920' },
    { r: '16:9', judul: 'Mendatar 16:9', sub: 'YouTube', ukuran: '1920 × 1080' },
  ] as const;
</script>

<div class="beranda">
  <div class="cahaya" aria-hidden="true"></div>
  {#if mode === 'awal'}
    <header class="pahlawan muncul">
      <Logo ukuran={88} />
      <div>
        <h1>ARRthistic</h1>
        <p class="tagline">Editor video sederhana untuk Shorts dan YouTube.</p>
      </div>
    </header>

    <div class="aksi muncul" style="--tunda: 80ms">
      <button class="kartu utama" onclick={() => (mode = 'baru')} aria-label="Proyek baru">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <b>Proyek baru</b>
        <span>Mulai video dari nol</span>
      </button>
      <button class="kartu" onclick={() => onBuka()} disabled={!!sibuk} aria-label="Buka proyek">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
        <b>Buka proyek</b>
        <span>Lanjutkan berkas .arrt</span>
      </button>
      <button class="kartu" onclick={onCek} aria-label={diHp() ? 'Cek HP' : 'Cek laptop'}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v10H4zM2 19h20" /></svg>
        <b>{diHp() ? 'Cek HP' : 'Cek laptop'}</b>
        <span>Seberapa lancar editor di sini</span>
      </button>
      <button class="kartu" onclick={() => onThumbnail(null)} aria-label="Buat thumbnail" data-uji="tombol-thumbnail" disabled={diHp()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6" /></svg>
        <b>Buat thumbnail</b>
        <span>{diHp() ? TEKS_LAPTOP : 'Gambar 1280 × 720 untuk YouTube'}</span>
      </button>
    </div>

    {#if pemulihan}
      <div class="pulih muncul" data-uji="pemulihan">
        <p>Pekerjaan terakhir belum tersimpan: <b>{pemulihan}</b>. Pulihkan?</p>
        <div class="baris-tombol">
          <button class="utama" onclick={onPulihkan}>Pulihkan</button>
          <button onclick={onBuangPemulihan}>Buang</button>
        </div>
      </div>
    {/if}
    {#if sibuk}<p class="redup">{sibuk}</p>{/if}
    {#if galat}<p class="galat" role="alert">{galat}</p>{/if}
    {#if info}<p class="redup">{info}</p>{/if}

    <section class="terakhir muncul" style="--tunda: 160ms" aria-labelledby="judul-terakhir">
      <h2 id="judul-terakhir">Proyek terakhir</h2>
      {#if terakhir.length}
        <ul data-uji="terakhir">
          {#each terakhir as t (t.path)}
            <li>
              <button class="proyek" onclick={() => onBuka(t.path)} disabled={!!sibuk} title={t.path}>
                <span class="bentuk" class:tegak={t.rasio === '9:16'} aria-hidden="true"></span>
                <span class="teks"><b>{t.nama}</b><small>{t.rasio} · {waktuRelatif(t.waktu, kini)}</small></span>
              </button>
              <button class="lepas" aria-label="Hapus {t.nama} dari daftar" title="Hapus dari daftar (berkas tidak dihapus)" onclick={() => (terakhir = hapusTerakhir(t.path))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="kosong">Belum ada proyek. Klik <b>Proyek baru</b> untuk mulai; proyek yang disimpan akan muncul di sini.</p>
      {/if}
    </section>

    {#if thumbnail.length}
      <section class="terakhir muncul" style="--tunda: 200ms" aria-labelledby="judul-thumbnail">
        <h2 id="judul-thumbnail">Thumbnail terakhir</h2>
        <ul class="kisi-thumbnail" data-uji="daftar-thumbnail">
          {#each thumbnail as x (x.t.id)}
            <li>
              <button class="thumb" onclick={() => onThumbnail(x.t)} title="Buka {x.t.nama}" aria-label="Buka thumbnail {x.t.nama}">
                {#if x.url}<img src={x.url} alt="" />{:else}<span class="kosong-gambar"></span>{/if}
                <b>{x.t.nama}</b>
                <small>{waktuRelatif(x.t.diubah, kini)}</small>
              </button>
              {#if tanyaHapus === x.t.id}
                <div class="tanya" role="alertdialog" aria-label="Hapus thumbnail">
                  <span>Hapus?</span>
                  <button class="bahaya" onclick={() => hapusThumbnail(x.t.id)}>Hapus</button>
                  <button onclick={() => (tanyaHapus = null)}>Batal</button>
                </div>
              {:else}
                <button class="lepas atas" aria-label="Hapus thumbnail {x.t.nama}" title="Hapus thumbnail" onclick={() => (tanyaHapus = x.t.id)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    <footer class="kaki muncul" style="--tunda: 240ms">
      <span>Tekan <kbd>?</kbd> di editor untuk daftar pintasan.</span>
      <span class="pembuat" data-uji="pembuat">Dibuat oleh Yudis Jalu Wicaksono</span>
      {#if infoCache}
        <span>{infoCache} <button class="tautan" onclick={onBersihkanCache}>Bersihkan salinan kecil</button></span>
      {/if}
    </footer>
  {:else}
    <section class="formulir muncul" aria-labelledby="judul-baru">
      <button class="kembali" onclick={() => (mode = 'awal')}>← Kembali</button>
      <h1 id="judul-baru">Proyek baru</h1>
      <label class="kolom">
        <span>Nama proyek</span>
        <input type="text" bind:value={nama} maxlength="80" />
      </label>
      <span class="sub">Bentuk video</span>
      <div class="pilih-rasio">
        {#each RASIO as o (o.r)}
          <button class="opsi" class:aktif={rasio === o.r} aria-pressed={rasio === o.r} onclick={() => (rasio = o.r)}>
            <span class="layar-kecil" class:tegak={o.r === '9:16'} aria-hidden="true"></span>
            <b>{o.judul}</b>
            <small>{o.sub}</small>
          </button>
        {/each}
      </div>
      <span class="sub">Gambar per detik</span>
      <div class="segmen" role="group" aria-label="Gambar per detik">
        {#each [24, 25, 30] as const as f (f)}
          <button class:aktif={fps === f} aria-pressed={fps === f} onclick={() => (fps = f)}>{f} fps</button>
        {/each}
      </div>
      <p class="redup">Ukuran kerja: {rasio === '9:16' ? '1080 × 1920' : '1920 × 1080'}, {fps} fps. Ukuran hasil (720p, 1080p, atau 4K) dipilih saat ekspor.</p>
      <button class="utama besar" disabled={!!sibuk} onclick={() => onBaru(buatProyek(nama.trim() || 'Video baru', rasio, fps))}>Buat proyek</button>
      {#if sibuk}<p class="redup">{sibuk}</p>{/if}
    </section>
  {/if}
</div>

<style>
  .beranda { position: relative; min-height: 100vh; box-sizing: border-box; max-width: 880px; margin: 0 auto; padding: 56px 32px 32px; font-family: Inter, 'Segoe UI', system-ui, sans-serif; }
  .cahaya { position: fixed; inset: 0; z-index: -1; pointer-events: none;
    background:
      radial-gradient(600px 380px at 15% 0%, rgba(239, 112, 96, 0.14), transparent 70%),
      radial-gradient(520px 360px at 85% 10%, rgba(106, 54, 242, 0.18), transparent 70%),
      radial-gradient(700px 400px at 60% 110%, rgba(176, 79, 174, 0.12), transparent 70%); }
  .pahlawan { display: flex; align-items: center; gap: 20px; margin-bottom: 36px; }
  .pahlawan :global(svg) { filter: drop-shadow(0 8px 24px rgba(176, 79, 174, 0.45)); flex: none; }
  h1 { margin: 0; font-size: 40px; font-weight: 800; letter-spacing: -0.02em;
    background: linear-gradient(90deg, #fff 0%, #ffd2c8 45%, #d7c4ff 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .tagline { margin: 4px 0 0; color: var(--redup); font-size: 16px; }
  h2 { margin: 0 0 12px; font-size: 13px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--redup); }

  .aksi { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 28px; }
  .kartu { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-height: 132px; padding: 18px; text-align: left;
    border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 16px; background: rgba(34, 34, 42, 0.72);
    transition: transform 180ms ease, border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease; }
  .kartu svg { width: 28px; height: 28px; margin-bottom: 6px; padding: 8px; border-radius: 10px; background: rgba(255, 255, 255, 0.06);
    fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .kartu b { font-size: 16px; }
  .kartu span { color: var(--redup); font-size: 13px; }
  .kartu:hover:not(:disabled), .kartu:focus-visible { transform: translateY(-3px); border-color: rgba(176, 79, 174, 0.7); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35); }
  .kartu.utama { border: none; color: #fff; background: linear-gradient(135deg, #b8484a 0%, #9a3f95 50%, #6a36f2 100%); }
  .kartu.utama span { color: rgba(255, 255, 255, 0.85); }
  .kartu.utama svg { background: rgba(255, 255, 255, 0.18); }
  .kartu.utama:hover { box-shadow: 0 12px 34px rgba(168, 71, 159, 0.5); }

  .terakhir ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .terakhir li { position: relative; }
  .proyek { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 64px; padding: 10px 44px 10px 12px; text-align: left;
    border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 12px; background: rgba(34, 34, 42, 0.6); transition: border-color 150ms ease, background-color 150ms ease; }
  .proyek:hover:not(:disabled) { border-color: rgba(127, 155, 255, 0.55); background: rgba(44, 44, 56, 0.8); }
  .bentuk { flex: none; width: 48px; height: 27px; border-radius: 5px; background: linear-gradient(135deg, #8a3f4f, #4a2f9e); }
  .bentuk.tegak { width: 24px; height: 42px; margin: 0 12px; }
  .teks { display: flex; flex-direction: column; min-width: 0; }
  .teks b { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .teks small { color: var(--redup); }
  .lepas { position: absolute; top: 50%; right: 8px; transform: translateY(-50%); min-height: 0; width: 28px; height: 28px; padding: 0; border: none; background: transparent; color: var(--redup); opacity: 0.6; }
  .lepas:hover, .lepas:focus-visible { opacity: 1; color: var(--teks); }
  .lepas svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
  .terakhir + .terakhir { margin-top: 24px; }
  .kisi-thumbnail { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
  .thumb { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; width: 100%; padding: 6px; text-align: left; min-height: 0;
    border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 12px; background: rgba(34, 34, 42, 0.6); }
  .thumb:hover { border-color: rgba(176, 79, 174, 0.7); }
  .thumb img, .kosong-gambar { display: block; width: 100%; aspect-ratio: 16 / 9; border-radius: 7px; object-fit: cover; background: #1c1712; }
  .thumb b { max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .thumb small { color: var(--redup); }
  .lepas.atas { top: 14px; transform: none; right: 12px; background: rgba(0, 0, 0, 0.55); border-radius: 50%; }
  .tanya { position: absolute; top: 10px; right: 10px; display: flex; align-items: center; gap: 6px; padding: 6px; border-radius: 8px; background: rgba(20, 20, 26, 0.92); }
  .bahaya { border-color: var(--galat); color: var(--galat); }
  .kosong { margin: 0; padding: 20px; border: 1px dashed var(--garis); border-radius: 12px; color: var(--redup); }

  .pulih { padding: 12px 16px; margin: 0 0 24px; border: 1px solid var(--aksen); border-radius: 12px; background: rgba(108, 140, 255, 0.1); }
  .pulih p { margin: 0 0 10px; }
  .baris-tombol { display: flex; gap: 8px; }
  .kaki { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; margin-top: 36px; color: var(--redup); font-size: 13px; }
  kbd { padding: 1px 6px; border: 1px solid var(--garis); border-radius: 4px; background: var(--panel); font: inherit; }
  .tautan { min-height: 0; padding: 0; border: none; background: none; color: var(--aksen); text-decoration: underline; }
  .redup { color: var(--redup); }
  .galat { color: var(--galat); }

  .formulir { max-width: 560px; }
  .formulir h1 { margin: 12px 0 8px; font-size: 32px; }
  .kembali { min-height: 0; padding: 4px 0; border: none; background: none; color: var(--redup); }
  .kembali:hover { color: var(--teks); }
  .kolom { display: flex; flex-direction: column; gap: 6px; margin: 20px 0; color: var(--redup); }
  .kolom input { min-height: 40px; padding: 0 12px; border-radius: 10px; font-size: 15px; }
  .sub { display: block; color: var(--redup); margin: 16px 0 8px; }
  .pilih-rasio { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .opsi { display: flex; flex-direction: column; align-items: center; gap: 4px; min-height: 150px; padding: 16px; border-radius: 14px; border: 2px solid var(--garis); background: rgba(34, 34, 42, 0.7); transition: border-color 150ms ease, background-color 150ms ease; }
  .opsi small { color: var(--redup); }
  .opsi.aktif { border-color: #b04fae; background: rgba(176, 79, 174, 0.14); }
  .layar-kecil { width: 80px; height: 45px; margin: 6px 0 10px; border-radius: 6px; border: 2px solid currentColor; opacity: 0.8; }
  .layar-kecil.tegak { width: 34px; height: 60px; margin-bottom: 0; }
  .segmen { display: inline-flex; padding: 3px; gap: 3px; border-radius: 10px; background: var(--panel); border: 1px solid var(--garis); }
  .segmen button { border: none; background: transparent; border-radius: 7px; }
  .segmen button.aktif { background: var(--aksen); color: #fff; }
  .besar { min-height: 44px; padding: 0 28px; margin-top: 8px; border: none; border-radius: 10px; font-size: 15px; font-weight: 600; background: linear-gradient(135deg, #b8484a 0%, #9a3f95 50%, #6a36f2 100%); }

  .muncul { animation: muncul 420ms cubic-bezier(0.2, 0.8, 0.2, 1) both; animation-delay: var(--tunda, 0ms); }
  @keyframes muncul { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) {
    .muncul { animation: none; }
    .kartu, .proyek { transition: none; }
    .kartu:hover:not(:disabled) { transform: none; }
  }
  @media (max-width: 640px) {
    .aksi, .terakhir ul { grid-template-columns: 1fr; }
    .kisi-thumbnail { grid-template-columns: 1fr 1fr !important; }
  }
  /* HP mendatar / layar pendek: lebih rapat supaya kartu terlihat tanpa menggulir jauh. */
  @media (max-height: 560px) {
    .beranda { padding: 16px 20px; }
    .kartu { min-height: 0; padding: 12px; }
    .kartu svg { width: 22px; height: 22px; margin-bottom: 2px; padding: 6px; }
  }
</style>
