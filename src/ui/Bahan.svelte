<script lang="ts">
  // Panel kiri: daftar bahan. Tekan lalu seret ke timeline (pointer, bukan HTML5 drag: Tauri mematikannya).
  import type { Editor } from './editor.svelte';
  import { namaBerkas } from './editor.svelte';
  import { IKON_JENIS, T } from './teks-ui';
  import { WARNA_SOLID_CEPAT } from '../media/gambar-dibuat';
  import { adalahPengganti } from '../inti/perintah';
  import type { Bahan } from '../inti/model';
  import { diHp } from '../platform';
  import { tampilan } from './tampilan.svelte';

  let { editor }: { editor: Editor } = $props();

  // Bahan dikelompokkan per jenis; gambar pengganti shotlist (bisa puluhan) punya kelompok sendiri, terlipat.
  type Kelompok = 'video' | 'foto' | 'audio' | 'pengganti';
  const KELOMPOK: [Kelompok, string][] = [['video', 'Video'], ['foto', 'Gambar'], ['audio', 'Suara'], ['pengganti', 'Gambar pengganti shot']];
  const kelompokDari = (b: Bahan): Kelompok => (adalahPengganti(b) ? 'pengganti' : b.jenis);
  let terlipat = $state<Record<Kelompok, boolean>>({ video: false, foto: false, audio: false, pengganti: true });
  const isi = $derived(KELOMPOK.map(([k, judul]) => ({ k, judul, bahan: editor.proyek.bahan.filter((b) => kelompokDari(b) === k) })).filter((x) => x.bahan.length));

  let tanyaHapus = $state<string | null>(null);
  const dipakai = (id: string) => editor.proyek.klip.filter((k) => k.bahanId === id).length;
  function minta(id: string) {
    if (dipakai(id)) tanyaHapus = id;
    else editor.hapusBahanIni(id);
  }

  function mulaiSeret(e: PointerEvent, bahanId: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    editor.seret = { bahanId, x: e.clientX, y: e.clientY };
  }

  // "+ Warna solid": hitam, putih, krem, atau warna bebas jadi bahan foto seukuran proyek.
  let bukaWarna = $state(false);
  let warnaBebas = $state('#336699');
  async function tambahWarna(warna: string) {
    if (await editor.tambahWarnaSolid(warna)) bukaWarna = false;
  }

  const keterangan = (id: string, jenis: string) => {
    const s = editor.status[id];
    if (!s || s.tahap === 'siap' || jenis !== 'video') return '';
    return s.tahap === 'menormalisasi' ? `mengubah format… ${Math.round(s.persen)}%` : `menyiapkan… ${Math.round(s.persen)}%`;
  };
</script>

<aside class="bahan">
  <div class="atas">
    <h2>Bahan</h2>
    {#if tampilan.ringkas}<button class="kecil utama" onclick={() => editor.pilihDanImpor()}>＋ Masukkan file</button>{/if}
    <button class="kecil" data-uji="tombol-warna-solid" aria-expanded={bukaWarna} onclick={() => (bukaWarna = !bukaWarna)} title="Layar hitam atau warna solid lain, untuk dipakai di baris video mana saja">+ Warna solid</button>
  </div>
  {#if bukaWarna}
    <div class="warna" data-uji="pilih-warna-solid">
      {#each WARNA_SOLID_CEPAT as w (w.warna)}
        <button class="contoh" onclick={() => tambahWarna(w.warna)} title={w.warna}><span class="kotak" style:background={w.warna}></span>{w.nama}</button>
      {/each}
      <label class="bebas">
        <input type="color" bind:value={warnaBebas} aria-label="Warna lain" />
        <button onclick={() => tambahWarna(warnaBebas)}>Tambah {warnaBebas.toUpperCase()}</button>
      </label>
    </div>
  {/if}
  {#if editor.proyek.bahan.length === 0}
    <p class="redup">{T.bahanKosong}</p>
  {/if}
  {#each isi as g (g.k)}
    <section class="kelompok" data-uji="kelompok-bahan" data-kelompok={g.k}>
      <button class="judul" aria-expanded={!terlipat[g.k]} onclick={() => (terlipat[g.k] = !terlipat[g.k])}>
        <span class="panah" class:tutup={terlipat[g.k]}>▾</span> {g.judul} <span class="jumlah">({g.bahan.length})</span>
      </button>
      {#if !terlipat[g.k]}
        <ul>
          {#each g.bahan as b (b.id)}
            <li
              data-uji="bahan"
              data-jenis={b.jenis}
              class:hilang={b.hilang}
              onpointerdown={(e) => mulaiSeret(e, b.id)}
              title={b.hilang ? (diHp() ? 'Belum ada di HP. Tunggu Syncthing selesai, atau jalankan 📱 HP di laptop.' : `File tidak ditemukan: ${b.path}`) : b.path}
            >
              <span class="ikon">{IKON_JENIS[b.jenis]}</span>
              <span class="nama">{namaBerkas(b.path)}</span>
              {#if tampilan.ringkas && !b.hilang}
                <button class="ke-timeline" aria-label="Taruh {namaBerkas(b.path)} di timeline" title="Taruh di playhead" data-uji="taruh-bahan"
                  onpointerdown={(e) => e.stopPropagation()} onclick={() => editor.tambahDiPlayhead(b.id)}>＋</button>
              {/if}
              <button class="hapus" aria-label="Hapus bahan {namaBerkas(b.path)}" title="Hapus dari Bahan"
                onpointerdown={(e) => e.stopPropagation()} onclick={() => minta(b.id)}>✕</button>
              {#if keterangan(b.id, b.jenis)}<span class="status">{keterangan(b.id, b.jenis)}</span>{/if}
              {#if b.hilang && diHp()}
                <span class="status menunggu" data-uji="menunggu-sinkron">⏳ menunggu sinkron</span>
              {:else if b.hilang}
                <span class="status merah">file hilang</span>
                <button class="cari" onpointerdown={(e) => e.stopPropagation()} onclick={() => editor.cariFile(b.id)}>Cari file</button>
              {/if}
              {#if tanyaHapus === b.id}
                <div class="tanya" role="alertdialog" tabindex="-1" aria-label="Hapus bahan" onpointerdown={(e) => e.stopPropagation()}>
                  <span>Dipakai di {dipakai(b.id)} klip. Hapus bahan dan klipnya?</span>
                  <button class="bahaya" onclick={() => { tanyaHapus = null; editor.hapusBahanIni(b.id); }}>Hapus</button>
                  <button onclick={() => (tanyaHapus = null)}>Batal</button>
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/each}
</aside>

<style>
  .bahan { padding: 10px 12px; overflow-y: auto; border-right: 1px solid var(--garis); background: var(--panel); }
  .atas { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; margin-bottom: 10px; }
  .kecil { font-size: 11.5px; padding: 2px 8px; }
  .warna { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; padding: 8px; border: 1px solid var(--garis); border-radius: 6px; }
  .contoh { display: flex; align-items: center; gap: 6px; font-size: 12px; padding: 3px 8px; }
  .kotak { width: 14px; height: 14px; border-radius: 3px; border: 1px solid rgba(255, 255, 255, 0.35); }
  .bebas { display: flex; align-items: center; gap: 6px; font-size: 12px; }
  .bebas input { width: 32px; height: 24px; padding: 0; border: none; background: none; }
  h2 { font-size: 13px; margin: 0; color: var(--redup); text-transform: uppercase; letter-spacing: 0.05em; }
  ul { list-style: none; margin: 0; padding: 0; }
  li {
    display: grid; grid-template-columns: 22px 1fr auto; column-gap: 6px; align-items: center;
    padding: 6px; border-radius: 6px; cursor: grab; user-select: none; touch-action: none;
  }
  li:hover { background: var(--garis); }
  .nama { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kelompok { margin-bottom: 6px; }
  .judul { display: flex; align-items: center; gap: 4px; width: 100%; min-height: 26px; padding: 0 4px; border: none; background: none; color: var(--redup); font-size: 12px; font-weight: 600; text-align: left; }
  .judul:hover { color: var(--teks); }
  .panah { display: inline-block; transition: transform 120ms ease; }
  .panah.tutup { transform: rotate(-90deg); }
  .jumlah { font-weight: 400; }
  .hapus { min-height: 0; width: 22px; height: 22px; padding: 0; border: none; background: none; color: var(--redup); opacity: 0; font-size: 12px; }
  li:hover .hapus, .hapus:focus-visible { opacity: 1; }
  .hapus:hover { color: var(--galat); }
  .tanya { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; padding: 6px; border: 1px solid var(--galat); border-radius: 6px; font-size: 12px; cursor: default; }
  .tanya button { min-height: 24px; padding: 0 8px; }
  .bahaya { border-color: var(--galat); color: var(--galat); }
  .status { grid-column: 2; font-size: 11px; color: var(--redup); }
  .merah, .hilang .nama { color: var(--galat); }
  .menunggu { color: var(--peringatan, #d9a400); }
  .ke-timeline { min-width: 40px; padding: 0; font-size: 18px; background: var(--aksen); color: #fff; border: none; }
  .redup { color: var(--redup); }
  .cari { grid-column: 2; justify-self: start; min-height: 26px; margin-top: 4px; border-color: var(--galat); }
</style>
