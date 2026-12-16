<script lang="ts">
  // Timeline: 7 baris (atas→bawah), penggaris, playhead, balok berwarna per jenis.
  import { URUTAN_BARIS, type Baris } from '../inti/model';
  import { aturMagnet } from '../inti/perintah';
  import { akhirProyek } from '../inti/timeline';
  import { timecode } from '../inti/waktu';
  import type { Editor } from './editor.svelte';
  import { namaBerkas } from './editor.svelte';
  import { LABEL_BARIS, T } from './teks-ui';
  import { frameDariX, jepitZoom, langkahPenggaris, xDariFrame } from './timeline-geometri';

  let { editor }: { editor: Editor } = $props();

  let zoom = $state(60); // piksel per detik
  let lebarTampak = $state(800);

  const p = $derived(editor.proyek);
  const lebar = $derived(Math.max(lebarTampak - 90, xDariFrame(akhirProyek(p), zoom, p.fps) + zoom * 10));
  const langkah = $derived(langkahPenggaris(zoom));
  const tanda = $derived(Array.from({ length: Math.ceil(lebar / (langkah * zoom)) + 1 }, (_, i) => i * langkah));
  const x = (f: number) => xDariFrame(f, zoom, p.fps);
  const terpilih = (id: string) => editor.pilihan?.ids.includes(id) ?? false;
  const namaBahan = (id: string) => {
    const b = p.bahan.find((x) => x.id === id);
    return b ? namaBerkas(b.path) : '?';
  };
  const jenisBahan = (id: string) => p.bahan.find((x) => x.id === id)?.jenis ?? 'video';
  const namaEfek = (id: string) => editor.pustaka.dapat(id)?.nama ?? id;

  function frameDiLajur(e: PointerEvent | MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return frameDariX(e.clientX - r.left, zoom, p.fps);
  }

  function lepasDiLajur(e: PointerEvent, baris: Baris) {
    const s = editor.seret;
    if (!s) return;
    editor.seret = null;
    editor.tambahKeTimeline(s.bahanId, frameDiLajur(e), { shift: e.shiftKey, alt: e.altKey }, baris);
  }

  function pilih(e: MouseEvent, jenis: 'klip' | 'efek' | 'teks' | 'transisi', id: string) {
    e.stopPropagation();
    const lama = editor.pilihan;
    if (e.shiftKey && lama?.jenis === jenis) {
      const ids = lama.ids.includes(id) ? lama.ids.filter((x) => x !== id) : [...lama.ids, id];
      editor.pilihan = ids.length ? { jenis, ids } : null;
    } else editor.pilihan = { jenis, ids: [id] };
  }

  function klikLajur(e: MouseEvent) {
    editor.pilihan = null;
    void editor.keFrame(frameDiLajur(e));
  }

  function ubahZoom(faktor: number) {
    zoom = jepitZoom(zoom * faktor);
  }
</script>

<section class="timeline" data-uji="timeline">
  <div class="alat">
    <button onclick={() => editor.potong()}>{T.potong}</button>
    <button onclick={() => editor.hapusPilihan()} disabled={!editor.pilihan}>{T.hapus}</button>
    <button class:aktif={p.magnet} onclick={() => editor.lakukan(aturMagnet(!p.magnet))} title="Klip di Video 1 selalu rapat tanpa celah">{T.rapat}</button>
    <button onclick={() => editor.urungkan()} disabled={!editor.bisaUrungkan}>{T.urungkan}</button>
    <button onclick={() => editor.ulangi()} disabled={!editor.bisaUlangi}>{T.ulangi}</button>
    <span class="waktu">{timecode(editor.playhead, p.fps)} / {timecode(akhirProyek(p), p.fps)}</span>
    <span class="isi"></span>
    <button onclick={() => ubahZoom(1 / 1.5)} aria-label="Perkecil timeline">🔍 −</button>
    <button onclick={() => ubahZoom(1.5)} aria-label="Perbesar timeline">🔍 +</button>
  </div>
  <div class="gulir" bind:clientWidth={lebarTampak}>
    <div class="isi-gulir" style:width="{lebar + 90}px">
      <div class="baris-penggaris">
        <div class="label"></div>
        <div class="penggaris" role="presentation" onclick={klikLajur}>
          {#each tanda as d (d)}
            <span class="tanda" style:left="{d * zoom}px">{timecode(Math.round(d * p.fps), p.fps).slice(0, 5)}</span>
          {/each}
        </div>
      </div>
      {#each URUTAN_BARIS as baris (baris)}
        <div class="baris" class:mati={p.barisMati.includes(baris)}>
          <div class="label">{LABEL_BARIS[baris]}</div>
          <div
            class="lajur"
            data-uji="baris-{baris}"
            data-baris={baris}
            role="presentation"
            onpointerup={(e) => lepasDiLajur(e, baris)}
            onclick={klikLajur}
          >
            {#if baris === 'teks'}
              {#each p.teks as t (t.id)}
                <button class="balok teks" class:pilih={terpilih(t.id)} class:padam={!t.aktif} data-uji="balok-teks"
                  style:left="{x(t.mulai)}px" style:width="{x(t.durasi)}px" onclick={(e) => pilih(e, 'teks', t.id)}>{t.isi}</button>
              {/each}
            {:else if baris === 'efek'}
              {#each p.efek as ef (ef.id)}
                <button class="balok efek" class:pilih={terpilih(ef.id)} class:padam={!ef.aktif} data-uji="balok-efek"
                  style:left="{x(ef.mulai)}px" style:width="{x(ef.durasi)}px" onclick={(e) => pilih(e, 'efek', ef.id)}>{namaEfek(ef.efekId)}</button>
              {/each}
            {:else}
              {#each p.klip.filter((k) => k.baris === baris) as k (k.id)}
                <button class="balok {baris === 'overlay' ? 'overlay' : jenisBahan(k.bahanId)}" class:pilih={terpilih(k.id)}
                  data-uji="klip" data-baris={baris} data-id={k.id}
                  style:left="{x(k.mulai)}px" style:width="{x(k.durasi)}px" onclick={(e) => pilih(e, 'klip', k.id)}>
                  {namaBahan(k.bahanId)}{k.kecepatan !== 1 ? ` ×${k.kecepatan}` : ''}{k.bisu ? ' 🔇' : ''}
                </button>
              {/each}
              {#each p.transisi.filter((t) => t.baris === baris) as t (t.id)}
                <button class="transisi" class:pilih={terpilih(t.id)} data-uji="transisi" title={namaEfek(t.efekId)}
                  style:left="{x(t.potonganDi - Math.floor(t.durasi / 2))}px" style:width="{Math.max(10, x(t.durasi))}px"
                  onclick={(e) => pilih(e, 'transisi', t.id)} aria-label={`Transisi ${namaEfek(t.efekId)}`}></button>
              {/each}
            {/if}
          </div>
        </div>
      {/each}
      <div class="playhead" style:left="{90 + x(editor.playhead)}px"></div>
    </div>
  </div>
</section>

<svelte:window onpointerup={() => (editor.seret = null)} />

<style>
  .timeline { display: flex; flex-direction: column; min-height: 0; min-width: 0; border-top: 1px solid var(--garis); background: var(--latar); }
  .alat { display: flex; gap: 6px; align-items: center; padding: 6px 8px; border-bottom: 1px solid var(--garis); flex-wrap: wrap; }
  .alat .isi { flex: 1; }
  .waktu { font-variant-numeric: tabular-nums; color: var(--redup); margin-left: 8px; }
  .aktif { background: var(--aksen); border-color: var(--aksen); color: #fff; }
  .gulir { overflow: auto; flex: 1; min-height: 0; }
  .isi-gulir { position: relative; }
  .baris, .baris-penggaris { display: flex; height: 34px; }
  .baris-penggaris { height: 22px; }
  .label {
    position: sticky; left: 0; z-index: 2; width: 90px; flex: none; padding: 0 8px; box-sizing: border-box;
    display: flex; align-items: center; font-size: 12px; color: var(--redup); background: var(--panel); border-right: 1px solid var(--garis);
  }
  .lajur, .penggaris { position: relative; flex: 1; border-bottom: 1px solid #2a2a33; }
  .penggaris { cursor: pointer; }
  .tanda { position: absolute; top: 3px; font-size: 10px; color: var(--redup); border-left: 1px solid var(--garis); padding-left: 3px; }
  .mati .lajur { opacity: 0.4; }
  .balok {
    position: absolute; top: 3px; bottom: 3px; min-height: 0; padding: 0 6px; border-radius: 4px; overflow: hidden;
    white-space: nowrap; text-overflow: ellipsis; text-align: left; font-size: 12px; color: #fff; border: 1px solid transparent;
  }
  .balok.video { background: #3b5bdb; }
  .balok.foto { background: #2f9e44; }
  .balok.audio { background: #7048e8; }
  .balok.overlay { background: #d6336c; }
  .balok.efek { background: #e8590c; }
  .balok.teks { background: #e0a800; color: #222; }
  .balok.pilih, .transisi.pilih { border-color: #fff; box-shadow: 0 0 0 1px #fff; }
  .balok.padam { opacity: 0.45; }
  .transisi { position: absolute; top: 8px; bottom: 8px; min-height: 0; padding: 0; border-radius: 3px; background: rgba(255, 255, 255, 0.75); z-index: 1; }
  .playhead { position: absolute; top: 0; bottom: 0; width: 2px; background: #ff4d4d; pointer-events: none; z-index: 3; }
</style>
