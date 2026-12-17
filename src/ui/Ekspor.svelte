<script lang="ts">
  // Dialog ekspor: pilih lokasi, mulai, lihat kemajuan, batal.
  import type { Backend } from '../backend';
  import type { Pustaka } from '../efek/pustaka';
  import type { Proyek } from '../inti/model';
  import { timecode } from '../inti/waktu';
  import { akhirProyek } from '../inti/timeline';
  import { eksporProyek, type AlatEkspor } from '../ekspor/ekspor';
  import { KUALITAS_EKSPOR, UKURAN_EKSPOR, ukuranKeluaran, type KualitasEkspor, type UkuranEkspor } from '../ekspor/ukuran';
  import { dukungEnkode4k } from '../cek/cek';

  interface Props {
    proyek: Proyek;
    pustaka: Pustaka;
    backend: Backend;
    buatAlat: () => AlatEkspor;
    onTutup: () => void;
  }
  let { proyek, pustaka, backend, buatAlat, onTutup }: Props = $props();

  let path = $state('');
  let berjalan = $state(false);
  let persen = $state(0);
  let sisa = $state(0);
  let pesan = $state('');
  let berhasil = $state(false);
  let samakanVolume = $state(true);
  let pengendali: AbortController | null = null;

  const durasi = $derived(timecode(akhirProyek(proyek), proyek.fps));
  let ukuran = $state<UkuranEkspor>('1080p');
  let kualitas = $state<KualitasEkspor>('tinggi');
  const keluar = $derived(ukuranKeluaran(proyek, ukuran, kualitas));
  const mbps = (b: number) => Math.round(b / 1e6);
  // 4K hanya bisa dipilih bila encoder laptop sanggup (dicek sekali saat dialog dibuka).
  let bisa4k = $state<boolean | null>(null);
  $effect(() => {
    const k = ukuranKeluaran(proyek, '4k');
    void dukungEnkode4k(k.lebar, k.tinggi).then((ya) => (bisa4k = ya));
  });

  async function pilih() {
    const hasil = await backend.dialogSimpan({
      judul: 'Simpan video sebagai',
      namaBawaan: `${proyek.nama || 'video'}.mp4`,
      filter: [{ nama: 'Video MP4', ekstensi: ['mp4'] }],
    });
    if (hasil) path = hasil.toLowerCase().endsWith('.mp4') ? hasil : `${hasil}.mp4`;
  }

  async function mulai() {
    if (!path) await pilih();
    if (!path) return;
    berjalan = true;
    berhasil = false;
    pesan = '';
    persen = 0;
    pengendali = new AbortController();
    const h = await eksporProyek(proyek, pustaka, { path, ukuran, kualitas, samakanVolume }, buatAlat(), (p, s) => {
      persen = p;
      sisa = s;
    }, pengendali.signal);
    berjalan = false;
    berhasil = h.ok;
    pesan = h.ok ? `Selesai! Video tersimpan di ${h.path}` : h.pesan;
  }

  const formatSisa = (d: number) => (d < 60 ? `${Math.ceil(d)} detik` : `${Math.ceil(d / 60)} menit`);
</script>

<div class="latar" role="presentation">
  <div class="dialog" role="dialog" aria-label="Ekspor video">
    <h2>Ekspor video</h2>
    <p class="info">{keluar.lebar}×{keluar.tinggi} · {proyek.fps} fps · {mbps(keluar.bitrate)} Mbps · durasi {durasi} · MP4 (H.264 + AAC)</p>
    <fieldset class="ukuran" disabled={berjalan}>
      <legend>Ukuran hasil</legend>
      {#each UKURAN_EKSPOR as u (u.id)}
        {@const mati = u.id === '4k' && bisa4k !== true}
        <label class:mati>
          <input type="radio" name="ukuran" value={u.id} bind:group={ukuran} disabled={mati} data-uji="ukuran-{u.id}" />
          <b>{u.label}</b>
          <span>{mati ? (bisa4k === null ? 'memeriksa laptop…' : 'laptop ini tidak sanggup encode 4K') : u.ket}</span>
        </label>
      {/each}
    </fieldset>
    <fieldset class="ukuran" disabled={berjalan}>
      <legend>Kualitas</legend>
      {#each KUALITAS_EKSPOR as q (q.id)}
        <label>
          <input type="radio" name="kualitas" value={q.id} bind:group={kualitas} data-uji="kualitas-{q.id}" />
          <b>{q.label}</b>
          <span>{mbps(ukuranKeluaran(proyek, ukuran, q.id).bitrate)} Mbps, {q.ket}</span>
        </label>
      {/each}
    </fieldset>
    <div class="baris">
      <input readonly value={path} placeholder="Belum dipilih" aria-label="Lokasi berkas" />
      <button onclick={pilih} disabled={berjalan}>Pilih lokasi…</button>
    </div>
    <label class="centang">
      <input type="checkbox" bind:checked={samakanVolume} disabled={berjalan} data-uji="samakan-volume" />
      Samakan kerasnya suara (standar YouTube/TikTok, −14 LUFS)
    </label>
    {#if berjalan}
      <progress max="100" value={persen}></progress>
      <p>{Math.floor(persen)}% · perkiraan sisa {formatSisa(sisa)}</p>
    {/if}
    {#if pesan}<p class:berhasil class:gagal={!berhasil} data-uji="pesan-ekspor">{pesan}</p>{/if}
    <div class="tombol">
      {#if berjalan}
        <button onclick={() => pengendali?.abort()}>Batal</button>
      {:else}
        <button onclick={onTutup}>Tutup</button>
        <button class="utama" onclick={mulai}>Mulai ekspor</button>
      {/if}
    </div>
  </div>
</div>

<style>
  .latar {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: grid;
    place-items: center;
    z-index: 20;
  }
  .dialog {
    background: var(--panel, #1e1f24);
    padding: 20px 24px;
    border-radius: 8px;
    width: min(520px, 90vw);
  }
  h2 {
    margin: 0 0 6px;
  }
  .info {
    opacity: 0.8;
    margin: 0 0 14px;
  }
  .ukuran {
    display: grid;
    gap: 4px;
    margin: 0 0 14px;
    padding: 8px 12px;
    border: 1px solid var(--garis, #34343f);
    border-radius: 8px;
  }
  .ukuran legend {
    padding: 0 4px;
    font-size: 13px;
    opacity: 0.8;
  }
  .ukuran label {
    display: grid;
    grid-template-columns: auto 64px 1fr;
    gap: 8px;
    align-items: center;
    font-size: 13px;
  }
  .ukuran label span {
    opacity: 0.75;
  }
  .ukuran label.mati {
    opacity: 0.5;
  }
  .centang {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-top: 12px;
    font-size: 13px;
  }
  .baris {
    display: flex;
    gap: 8px;
  }
  .baris input {
    flex: 1;
  }
  progress {
    width: 100%;
    margin-top: 14px;
  }
  .tombol {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
  }
  .berhasil {
    color: #9fe3a0;
  }
  .gagal {
    color: #ffb4a8;
  }
</style>
