<script lang="ts">
  // Satu kontrol parameter efek: angka = geser + kotak angka, pilihan = tombol, titik = kisi 3×3,
  // warna = pemilih warna, teks = kotak teks. Perubahan dikirim saat dilepas (satu langkah urung).
  import type { DefParam } from '../efek/format';
  import type { NilaiParam } from '../inti/model';

  interface Props {
    def: DefParam;
    nilai: NilaiParam | undefined;
    onUbah: (v: NilaiParam) => void;
  }
  let { def, nilai, onUbah }: Props = $props();

  const angka = $derived(typeof nilai === 'number' ? nilai : typeof def.bawaan === 'number' ? def.bawaan : 0);
  const titik = $derived(Array.isArray(nilai) ? nilai : Array.isArray(def.bawaan) ? def.bawaan : [0.5, 0.5]);
  const teks = $derived(typeof nilai === 'string' ? nilai : typeof def.bawaan === 'string' ? def.bawaan : '');
  const animasi = $derived(typeof nilai === 'object' && nilai !== null && !Array.isArray(nilai));
  const KISI = [0, 0.5, 1];

  function angkaDari(e: Event) {
    const v = Number((e.currentTarget as HTMLInputElement).value);
    if (Number.isFinite(v)) onUbah(Math.min(def.maks ?? Infinity, Math.max(def.min ?? -Infinity, v)));
  }
</script>

<div class="param">
  <span class="label">{def.label}{def.satuan ? ` (${def.satuan})` : ''}</span>
  {#if def.tipe === 'angka'}
    {#if animasi && typeof nilai === 'object' && !Array.isArray(nilai)}
      <span class="redup">Bergerak {nilai.awal} → {nilai.akhir}</span>
    {:else}
      <div class="baris">
        <input type="range" min={def.min} max={def.maks} step={def.langkah ?? 1} value={angka} onchange={angkaDari} aria-label={def.label} />
        <input type="number" min={def.min} max={def.maks} step={def.langkah ?? 1} value={angka} onchange={angkaDari} aria-label={`${def.label} (angka)`} />
      </div>
    {/if}
  {:else if def.tipe === 'pilihan'}
    <div class="tombol">
      {#each def.pilihan ?? [] as p (p)}
        <button class:aktif={teks === p} onclick={() => onUbah(p)}>{p}</button>
      {/each}
    </div>
  {:else if def.tipe === 'titik'}
    <div class="kisi" title="Atau klik langsung di pratinjau">
      {#each KISI as y (y)}
        {#each KISI as x (x)}
          <button
            class:aktif={Math.abs(titik[0] - x) < 0.01 && Math.abs(titik[1] - y) < 0.01}
            onclick={() => onUbah([x, y])}
            aria-label={`Titik ${x * 2 + 1 + y * 6}`}
          ></button>
        {/each}
      {/each}
    </div>
  {:else if def.tipe === 'warna'}
    <input type="color" value={teks || '#ffffff'} onchange={(e) => onUbah((e.currentTarget as HTMLInputElement).value)} aria-label={def.label} />
  {:else}
    <input type="text" value={teks} onchange={(e) => onUbah((e.currentTarget as HTMLInputElement).value)} aria-label={def.label} />
  {/if}
</div>

<style>
  .param { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
  .label { color: var(--redup); font-size: 12px; }
  .baris { display: flex; gap: 6px; align-items: center; }
  .baris input[type='range'] { flex: 1; }
  .baris input[type='number'] { width: 64px; }
  .tombol { display: flex; flex-wrap: wrap; gap: 4px; }
  .aktif { background: var(--aksen); border-color: var(--aksen); color: #fff; }
  .kisi { display: grid; grid-template-columns: repeat(3, 28px); gap: 3px; }
  .kisi button { min-height: 28px; padding: 0; }
  .redup { color: var(--redup); }
</style>
