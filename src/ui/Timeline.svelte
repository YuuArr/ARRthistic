<script lang="ts">
  // Timeline: 7 baris (atas→bawah), penggaris, playhead, balok berwarna per jenis.
  // Tarik balok = geser (satu langkah urung saat dilepas), tarik tepi = pangkas, Ctrl+gulir = zoom.
  import { tick } from 'svelte';
  import { URUTAN_BARIS, type Baris } from '../inti/model';
  import { aturBaris, aturMagnet, gabung, geser, trim } from '../inti/perintah';
  import { akhirItem, akhirProyek } from '../inti/timeline';
  import { timecode } from '../inti/waktu';
  import { bolehDiBaris, type JenisPilihan } from './aturan';
  import type { Editor } from './editor.svelte';
  import { namaBerkas } from './editor.svelte';
  import { LABEL_BARIS, T } from './teks-ui';
  import { AMBANG_TEMPEL_PX, frameDariX, jepitZoom, langkahPenggaris, tempelkan, xDariFrame } from './timeline-geometri';

  let { editor }: { editor: Editor } = $props();

  const LEBAR_LABEL = 90;
  const BARIS_SUARA: Baris[] = ['musik', 'narasi'];
  let zoom = $state(60); // piksel per detik
  let lebarTampak = $state(800);
  let gulir: HTMLDivElement;

  type Rentang = { mulai: number; durasi: number };
  type Tarik = {
    mode: 'geser' | 'awal' | 'akhir';
    jenis: JenisPilihan;
    id: string;
    ids: string[];
    x0: number;
    delta: number;
    frame: number;
    baris: Baris | null;
    bergerak: boolean;
  };
  let tarik = $state<Tarik | null>(null);

  const p = $derived(editor.proyek);
  const lebar = $derived(Math.max(lebarTampak - LEBAR_LABEL, xDariFrame(akhirProyek(p), zoom, p.fps) + zoom * 10));
  const langkah = $derived(langkahPenggaris(zoom));
  const tanda = $derived(Array.from({ length: Math.ceil(lebar / (langkah * zoom)) + 1 }, (_, i) => i * langkah));
  const x = (f: number) => xDariFrame(f, zoom, p.fps);
  const terpilih = (id: string) => editor.pilihan?.ids.includes(id) ?? false;
  const bahanDari = (id: string) => p.bahan.find((b) => b.id === id);
  const namaEfek = (id: string) => editor.pustaka.dapat(id)?.nama ?? id;
  const semuaRentang = () => [...p.klip, ...p.efek, ...p.teks];
  const rentangDari = (id: string): Rentang | undefined => semuaRentang().find((r) => r.id === id);

  /** Posisi balok yang ditampilkan (termasuk pratinjau saat ditarik). */
  function tampil(id: string, r: Rentang): Rentang {
    const t = tarik;
    if (!t?.bergerak || !t.ids.includes(id)) return r;
    if (t.mode === 'geser') return { mulai: Math.max(0, r.mulai + t.delta), durasi: r.durasi };
    if (t.mode === 'awal') {
      const m = Math.min(Math.max(0, t.frame), akhirItem(r) - 1);
      return { mulai: m, durasi: akhirItem(r) - m };
    }
    return { mulai: r.mulai, durasi: Math.max(1, t.frame - r.mulai) };
  }

  const barisTampil = (k: { id: string; baris: Baris }) => (tarik?.bergerak && tarik.baris && tarik.ids.includes(k.id) ? tarik.baris : k.baris);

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

  function pilihSaja(e: MouseEvent, jenis: JenisPilihan, id: string) {
    const lama = editor.pilihan;
    if (e.shiftKey && lama?.jenis === jenis) {
      const ids = lama.ids.includes(id) ? lama.ids.filter((x) => x !== id) : [...lama.ids, id];
      editor.pilihan = ids.length ? { jenis, ids } : null;
    } else if (!(lama?.jenis === jenis && lama.ids.includes(id))) editor.pilihan = { jenis, ids: [id] };
  }

  function mulaiTarik(e: PointerEvent, jenis: JenisPilihan, id: string, mode: Tarik['mode']) {
    if (e.button !== 0) return;
    e.stopPropagation();
    pilihSaja(e, jenis, id);
    const pil = editor.pilihan;
    if (!pil?.ids.includes(id) || jenis === 'transisi') return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const r = rentangDari(id)!;
    tarik = {
      mode, jenis, id, ids: mode === 'geser' ? pil.ids : [id], x0: e.clientX, delta: 0,
      frame: mode === 'akhir' ? akhirItem(r) : r.mulai, baris: null, bergerak: false,
    };
  }

  function kandidatTempel(kecuali: string[]): number[] {
    const k = [0, editor.playhead];
    for (const r of semuaRentang()) if (!kecuali.includes(r.id)) k.push(r.mulai, akhirItem(r));
    return k;
  }

  function gerak(e: PointerEvent) {
    const t = tarik;
    if (!t) return;
    const dx = e.clientX - t.x0;
    if (!t.bergerak && Math.abs(dx) < 4) return;
    const r = rentangDari(t.id);
    if (!r) return;
    const df = Math.round((dx / zoom) * p.fps);
    const kand = kandidatTempel(t.ids);
    const tempel = (f: number) => tempelkan(f, kand, AMBANG_TEMPEL_PX, zoom, p.fps);
    let baris = t.baris;
    if (t.mode === 'geser') {
      let m = Math.max(0, r.mulai + df);
      const m1 = tempel(m);
      m = m1 !== m ? m1 : tempel(m + r.durasi) - r.durasi;
      if (t.jenis === 'klip' && t.ids.length === 1) {
        const lajur = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-lajur]')?.dataset.lajur as Baris | undefined;
        const k = p.klip.find((x) => x.id === t.id);
        const b = k && bahanDari(k.bahanId);
        if (lajur && b && bolehDiBaris(b.jenis, lajur)) baris = lajur === k.baris ? null : lajur;
      }
      tarik = { ...t, bergerak: true, delta: Math.max(0, m) - r.mulai, baris };
    } else {
      const asal = t.mode === 'akhir' ? akhirItem(r) : r.mulai;
      tarik = { ...t, bergerak: true, frame: Math.max(0, tempel(asal + df)) };
    }
  }

  function lepas() {
    editor.seret = null;
    const t = tarik;
    tarik = null;
    if (!t?.bergerak) return;
    if (t.mode === 'geser') {
      if (t.delta === 0 && !t.baris) return;
      // Urutan geser: yang paling depan arah gerak dulu agar tidak saling tabrak.
      const urut = [...t.ids].sort((a, b) => (rentangDari(a)!.mulai - rentangDari(b)!.mulai) * (t.delta > 0 ? -1 : 1));
      editor.lakukan(gabung('Geser', urut.map((id) => geser(id, rentangDari(id)!.mulai + t.delta, t.baris ?? undefined))));
    } else editor.lakukan(trim(t.id, t.mode, t.frame));
  }

  function klikLajur(e: MouseEvent) {
    editor.pilihan = null;
    void editor.keFrame(frameDiLajur(e));
  }

  async function ubahZoom(faktor: number, layarX = lebarTampak / 2) {
    const detik = (gulir.scrollLeft + layarX - LEBAR_LABEL) / zoom;
    zoom = jepitZoom(zoom * faktor);
    await tick();
    gulir.scrollLeft = Math.max(0, detik * zoom - layarX + LEBAR_LABEL);
  }

  // Ctrl+gulir = zoom di sekitar pointer. Pendengar non-pasif agar zoom halaman bisa dicegah.
  $effect(() => {
    const el = gulir;
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      // Sebanding dengan putaran: satu klik roda (±100) ≈ 16 %, gulir touchpad halus.
      void ubahZoom(Math.exp(-e.deltaY * 0.0015), e.clientX - el.getBoundingClientRect().left);
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  });

  function gayaGelombang(bahanId: string, masuk: number, kecepatan: number): string {
    const path = editor.gelombang[bahanId];
    const b = bahanDari(bahanId);
    if (!path || !b) return '';
    const penuh = (b.info.durasi / kecepatan) * zoom;
    return `background-image:url("${editor.backend.urlDari(path)}");background-size:${penuh}px 100%;background-position:${-(masuk / kecepatan) * zoom}px 0`;
  }

  function labelMata(baris: Baris, mati: boolean) {
    const nama = LABEL_BARIS[baris];
    if (BARIS_SUARA.includes(baris)) return mati ? `Bunyikan baris ${nama}` : `Bisukan baris ${nama}`;
    return mati ? `Tampilkan baris ${nama}` : `Sembunyikan baris ${nama}`;
  }
</script>

<svelte:window onpointermove={gerak} onpointerup={lepas} />

<section class="timeline" data-uji="timeline">
  <div class="alat">
    <button onclick={() => editor.potong()}>{T.potong}</button>
    <button onclick={() => editor.hapusPilihan()} disabled={!editor.pilihan}>{T.hapus}</button>
    <button class:aktif={p.magnet} onclick={() => editor.lakukan(aturMagnet(!p.magnet))} title="Klip di Video 1 selalu rapat tanpa celah">{T.rapat}</button>
    <button onclick={() => editor.urungkan()} disabled={!editor.bisaUrungkan}>{T.urungkan}</button>
    <button onclick={() => editor.ulangi()} disabled={!editor.bisaUlangi}>{T.ulangi}</button>
    <span class="waktu">{timecode(editor.playhead, p.fps)} / {timecode(akhirProyek(p), p.fps)}</span>
    <span class="isi"></span>
    <span class="redup">Ctrl + gulir mouse untuk memperbesar</span>
    <button onclick={() => ubahZoom(1 / 1.5)} aria-label="Perkecil timeline">🔍 −</button>
    <button onclick={() => ubahZoom(1.5)} aria-label="Perbesar timeline">🔍 +</button>
  </div>
  <div class="gulir" bind:this={gulir} bind:clientWidth={lebarTampak}>
    <div class="isi-gulir" style:width="{lebar + LEBAR_LABEL}px">
      <div class="baris-penggaris">
        <div class="label"></div>
        <div class="penggaris" role="presentation" onclick={klikLajur}>
          {#each tanda as d (d)}
            <span class="tanda" style:left="{d * zoom}px">{timecode(Math.round(d * p.fps), p.fps).slice(0, 5)}</span>
          {/each}
        </div>
      </div>
      {#each URUTAN_BARIS as baris (baris)}
        {@const mati = p.barisMati.includes(baris)}
        <div class="baris" class:mati>
          <div class="label">
            <span>{LABEL_BARIS[baris]}</span>
            <button class="mata" onclick={() => editor.lakukan(aturBaris(baris, !mati))} aria-label={labelMata(baris, mati)} title={labelMata(baris, mati)}>
              {BARIS_SUARA.includes(baris) ? (mati ? '🔇' : '🔊') : mati ? '🚫' : '👁'}
            </button>
          </div>
          <div class="lajur" data-uji="baris-{baris}" data-lajur={baris} role="presentation" onpointerup={(e) => lepasDiLajur(e, baris)} onclick={klikLajur}>
            {#if baris === 'teks' || baris === 'efek'}
              {#each baris === 'teks' ? p.teks : p.efek as bl (bl.id)}
                {@const r = tampil(bl.id, bl)}
                {@const jenis = baris === 'teks' ? 'teks' : 'efek'}
                <div class="balok {jenis}" class:pilih={terpilih(bl.id)} class:padam={!bl.aktif} data-uji="balok-{jenis}" role="button" tabindex="-1"
                  style:left="{x(r.mulai)}px" style:width="{x(r.durasi)}px"
                  onpointerdown={(e) => mulaiTarik(e, jenis, bl.id, 'geser')} onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
                  <span class="tepi kiri" role="presentation" onpointerdown={(e) => mulaiTarik(e, jenis, bl.id, 'awal')}></span>
                  <span class="nama">{'isi' in bl ? bl.isi : namaEfek(bl.efekId)}</span>
                  <span class="tepi kanan" role="presentation" onpointerdown={(e) => mulaiTarik(e, jenis, bl.id, 'akhir')}></span>
                </div>
              {/each}
            {:else}
              {#each p.klip.filter((k) => barisTampil(k) === baris) as k (k.id)}
                {@const r = tampil(k.id, k)}
                {@const b = bahanDari(k.bahanId)}
                <div class="balok {baris === 'overlay' ? 'overlay' : (b?.jenis ?? 'video')}" class:pilih={terpilih(k.id)} class:hilang={b?.hilang}
                  data-uji="klip" data-baris={baris} data-id={k.id} role="button" tabindex="-1"
                  style:left="{x(r.mulai)}px" style:width="{x(r.durasi)}px"
                  onpointerdown={(e) => mulaiTarik(e, 'klip', k.id, 'geser')} onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
                  {#if gayaGelombang(k.bahanId, k.masuk, k.kecepatan)}
                    <span class="gelombang" style={gayaGelombang(k.bahanId, k.masuk, k.kecepatan)}></span>
                  {/if}
                  <span class="tepi kiri" role="presentation" onpointerdown={(e) => mulaiTarik(e, 'klip', k.id, 'awal')}></span>
                  <span class="nama">{b ? namaBerkas(b.path) : '?'}{k.kecepatan !== 1 ? ` ×${k.kecepatan}` : ''}{k.bisu ? ' 🔇' : ''}</span>
                  <span class="tepi kanan" role="presentation" onpointerdown={(e) => mulaiTarik(e, 'klip', k.id, 'akhir')}></span>
                </div>
              {/each}
              {#each p.transisi.filter((t) => t.baris === baris) as t (t.id)}
                <button class="transisi" class:pilih={terpilih(t.id)} data-uji="transisi" title={namaEfek(t.efekId)}
                  style:left="{x(t.potonganDi - Math.floor(t.durasi / 2))}px" style:width="{Math.max(10, x(t.durasi))}px"
                  onpointerdown={(e) => mulaiTarik(e, 'transisi', t.id, 'geser')} onclick={(e) => e.stopPropagation()}
                  aria-label={`Transisi ${namaEfek(t.efekId)}`}></button>
              {/each}
            {/if}
          </div>
        </div>
      {/each}
      <div class="playhead" style:left="{LEBAR_LABEL + x(editor.playhead)}px"></div>
    </div>
  </div>
</section>

<style>
  .timeline { display: flex; flex-direction: column; min-height: 0; min-width: 0; border-top: 1px solid var(--garis); background: var(--latar); }
  .alat { display: flex; gap: 6px; align-items: center; padding: 6px 8px; border-bottom: 1px solid var(--garis); flex-wrap: wrap; }
  .alat .isi { flex: 1; }
  .waktu { font-variant-numeric: tabular-nums; color: var(--redup); margin-left: 8px; }
  .redup { color: var(--redup); font-size: 12px; }
  .aktif { background: var(--aksen); border-color: var(--aksen); color: #fff; }
  .gulir { overflow: auto; flex: 1; min-height: 0; }
  .isi-gulir { position: relative; }
  .baris, .baris-penggaris { display: flex; height: 34px; }
  .baris-penggaris { height: 22px; }
  .label {
    position: sticky; left: 0; z-index: 4; width: 90px; flex: none; padding: 0 4px 0 8px; box-sizing: border-box; gap: 4px;
    display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--redup); background: var(--panel); border-right: 1px solid var(--garis);
  }
  .mata { min-height: 22px; padding: 0 4px; border: none; background: none; font-size: 12px; }
  .lajur, .penggaris { position: relative; flex: 1; border-bottom: 1px solid #2a2a33; }
  .penggaris { cursor: pointer; }
  .tanda { position: absolute; top: 3px; font-size: 10px; color: var(--redup); border-left: 1px solid var(--garis); padding-left: 3px; }
  .mati .lajur { opacity: 0.4; }
  .balok {
    position: absolute; top: 3px; bottom: 3px; box-sizing: border-box; border-radius: 4px; overflow: hidden; cursor: grab;
    font-size: 12px; color: #fff; border: 1px solid transparent; touch-action: none; user-select: none;
  }
  .balok .nama { position: absolute; left: 7px; right: 7px; top: 0; bottom: 0; display: flex; align-items: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  .gelombang { position: absolute; inset: 0; opacity: 0.55; background-repeat: no-repeat; pointer-events: none; }
  .tepi { position: absolute; top: 0; bottom: 0; width: 7px; cursor: ew-resize; z-index: 1; }
  .tepi.kiri { left: 0; }
  .tepi.kanan { right: 0; }
  .tepi:hover { background: rgba(255, 255, 255, 0.35); }
  .balok.video { background: #3b5bdb; }
  .balok.foto { background: #2f9e44; }
  .balok.audio { background: #7048e8; }
  .balok.overlay { background: #d6336c; }
  .balok.efek { background: #e8590c; }
  .balok.teks { background: #e0a800; color: #222; }
  .balok.hilang { background: #862e2e; }
  .balok.pilih, .transisi.pilih { border-color: #fff; box-shadow: 0 0 0 1px #fff; }
  .balok.padam { opacity: 0.45; }
  .transisi { position: absolute; top: 8px; bottom: 8px; min-height: 0; padding: 0; border-radius: 3px; background: rgba(255, 255, 255, 0.75); z-index: 2; }
  .playhead { position: absolute; top: 0; bottom: 0; width: 2px; background: #ff4d4d; pointer-events: none; z-index: 3; }
</style>
