<script lang="ts">
  // Kanvas pratinjau 540p: menggambar frame playhead, memutar video dan suara.
  import { onDestroy, onMount } from 'svelte';
  import type { Pustaka } from '../efek/pustaka';
  import type { Proyek } from '../inti/model';
  import { gambarFrame } from '../render/compositor';
  import { siapkanFont } from '../render/font';
  import { Penggambar } from '../render/gl';
  import { Pemutar } from '../render/pemutar';
  import { SumberPratinjau } from '../render/sumber-pratinjau';

  interface Props {
    proyek: Proyek;
    pustaka: Pustaka;
    urlDari: (path: string) => string;
    modeCek?: boolean;
    pemutar?: Pemutar;
    onFrame?: (frame: number) => void;
    onKlikTitik?: (x: number, y: number) => void;
    /** Frame awal saat panel dibuat (mis. setelah panel dipindah tempat). */
    frameAwal?: number;
    /** Naik saat font pengguna selesai dimuat: frame digambar ulang. */
    versiFont?: number;
    /** Tekan di pratinjau (pecahan layar): kembalikan fungsi gerak untuk menyeret, atau null. */
    seretTeks?: (x: number, y: number) => ((x: number, y: number) => void) | null;
    /** Kotak teks terpilih (pecahan layar), digambar garis putus-putus. */
    kotakPilih?: { x: number; y: number; l: number; t: number } | null;
    /** Kotak gambar klip terpilih (pecahan layar, bisa lewat tepi). */
    kotakKlip?: { x: number; y: number; l: number; t: number } | null;
    /** Ctrl+roda di titik (pecahan layar). Kembalikan benar kalau dipakai (gulir halaman dicegah). */
    zoomRoda?: (x: number, y: number, deltaY: number) => boolean;
  }
  let {
    proyek, pustaka, urlDari, modeCek = false, pemutar = $bindable(), onFrame, onKlikTitik, frameAwal = 0, versiFont = 0, seretTeks, kotakPilih = null, kotakKlip = null, zoomRoda,
  }: Props = $props();

  const SISI_PENDEK = 540;
  let kanvas: HTMLCanvasElement;
  let penggambar: Penggambar | null = null;
  let sumber: SumberPratinjau | null = null;
  let masalah = $state<string[]>([]);
  let fps = $state(0);
  let galat = $state('');

  const ukuran = (p: Proyek) => {
    const skala = SISI_PENDEK / Math.min(p.lebar, p.tinggi);
    return { skala, lebar: Math.round(p.lebar * skala), tinggi: Math.round(p.tinggi * skala) };
  };

  async function gambar(frame: number, berjalan: boolean) {
    if (!penggambar || !sumber) return;
    const p = proyek;
    const u = ukuran(p);
    penggambar.ubahUkuran(u.lebar, u.tinggi);
    if (berjalan) sumber.sinkron(p, frame);
    else await sumber.siapkan(p, frame);
    masalah = gambarFrame(penggambar, p, frame, sumber, pustaka, u.skala);
    fps = pemutar?.fpsTerukur ?? 0;
  }

  onMount(() => {
    try {
      const u = ukuran(proyek);
      penggambar = new Penggambar(kanvas, u.lebar, u.tinggi);
    } catch (e) {
      galat = e instanceof Error ? e.message : String(e);
      return;
    }
    sumber = new SumberPratinjau(urlDari, pustaka);
    const p = new Pemutar(() => proyek, gambar);
    p.onFrame = (f) => onFrame?.(f);
    p.onBerhenti = () => sumber?.hentikan();
    pemutar = p;
    void siapkanFont().then(() => p.ke(frameAwal));
  });

  // Proyek berubah (edit/undo) saat diam → gambar ulang frame sekarang.
  $effect(() => {
    void proyek;
    void versiFont;
    if (pemutar && !pemutar.berjalan) void pemutar.ke(pemutar.frame);
  });

  onDestroy(() => {
    pemutar?.jeda();
    sumber?.hapus();
    penggambar?.hapus();
  });

  // Letak kanvas di dalam panel (kanvas diperkecil agar muat), untuk kotak pilihan.
  let wadah: HTMLDivElement;
  let letak = $state({ x: 0, y: 0, l: 0, t: 0 });
  const ukurLetak = () => {
    if (kanvas) letak = { x: kanvas.offsetLeft, y: kanvas.offsetTop, l: kanvas.offsetWidth, t: kanvas.offsetHeight };
  };
  onMount(() => {
    const ro = new ResizeObserver(ukurLetak);
    ro.observe(wadah);
    ro.observe(kanvas);
    return () => ro.disconnect();
  });

  const titikDari = (e: PointerEvent) => {
    const r = kanvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
  };
  let gerak: ((x: number, y: number) => void) | null = null;
  function tekan(e: PointerEvent) {
    if (e.button !== 0 || !seretTeks) return;
    const [x, y] = titikDari(e);
    gerak = seretTeks(x, y);
    if (gerak) {
      e.preventDefault();
      // Lepas fokus kotak angka supaya Ctrl+Z sesudah seret mengurungkan seretnya.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      kanvas.setPointerCapture(e.pointerId);
    }
  }
  function geser(e: PointerEvent) {
    if (!gerak) return;
    const [x, y] = titikDari(e);
    gerak(x, y);
  }
  function lepas() {
    gerak = null;
  }

  // Roda harus non-pasif agar Ctrl+roda tidak ikut men-zoom halaman.
  $effect(() => {
    const k = kanvas;
    if (!k || !zoomRoda) return;
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      const r = k.getBoundingClientRect();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (zoomRoda((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, dy)) e.preventDefault();
    };
    k.addEventListener('wheel', roda, { passive: false });
    return () => k.removeEventListener('wheel', roda);
  });

  // HP: cubit dua jari di pratinjau = zoom gambar klip terpilih (sama dengan Ctrl+roda), bukan zoom halaman.
  $effect(() => {
    const k = kanvas;
    if (!k || !zoomRoda) return;
    let jarakLalu = 0;
    const ukur = (t: TouchList) => {
      const r = k.getBoundingClientRect();
      const [a, b] = [t[0], t[1]];
      return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: ((a.clientX + b.clientX) / 2 - r.left) / r.width, y: ((a.clientY + b.clientY) / 2 - r.top) / r.height };
    };
    const mulai = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      jarakLalu = ukur(e.touches).d;
    };
    const gerak = (e: TouchEvent) => {
      if (e.touches.length !== 2 || jarakLalu <= 0) return;
      e.preventDefault();
      const u = ukur(e.touches);
      if (u.d > 0) zoomRoda(u.x, u.y, -Math.log(u.d / jarakLalu) / 0.002);
      jarakLalu = u.d;
    };
    const selesai = (e: TouchEvent) => {
      if (e.touches.length < 2) jarakLalu = 0;
    };
    k.addEventListener('touchstart', mulai, { passive: false });
    k.addEventListener('touchmove', gerak, { passive: false });
    k.addEventListener('touchend', selesai);
    return () => {
      k.removeEventListener('touchstart', mulai);
      k.removeEventListener('touchmove', gerak);
      k.removeEventListener('touchend', selesai);
    };
  });

  function klik(e: MouseEvent) {
    if (!onKlikTitik) return;
    const r = kanvas.getBoundingClientRect();
    onKlikTitik((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }
</script>

<div class="pratinjau" bind:this={wadah}>
  {#if galat}
    <p class="galat">Pratinjau tidak bisa dibuat: {galat}</p>
  {/if}
  <canvas
    bind:this={kanvas}
    onclick={klik}
    onpointerdown={tekan}
    onpointermove={geser}
    onpointerup={lepas}
    onpointercancel={lepas}
    class:bisa-seret={!!kotakPilih || !!kotakKlip}
    data-uji="kanvas-pratinjau"
  ></canvas>
  {#if kotakPilih && letak.l}
    <div
      class="kotak-pilih"
      data-uji="kotak-teks"
      style:left="{letak.x + kotakPilih.x * letak.l}px"
      style:top="{letak.y + kotakPilih.y * letak.t}px"
      style:width="{kotakPilih.l * letak.l}px"
      style:height="{kotakPilih.t * letak.t}px"
    ></div>
  {/if}
  {#if kotakKlip && !kotakPilih && letak.l}
    <div
      class="kotak-pilih klip"
      data-uji="kotak-klip"
      style:left="{letak.x + kotakKlip.x * letak.l}px"
      style:top="{letak.y + kotakKlip.y * letak.t}px"
      style:width="{kotakKlip.l * letak.l}px"
      style:height="{kotakKlip.t * letak.t}px"
    ></div>
  {/if}
  {#if modeCek}<span class="fps">{fps} fps</span>{/if}
  {#if masalah.length}
    <ul class="masalah" title="Efek yang dilewati">
      {#each masalah as m (m)}<li>{m}</li>{/each}
    </ul>
  {/if}
</div>

<style>
  .pratinjau {
    overflow: hidden;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    min-height: 0;
    background: #000;
  }
  canvas {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  canvas.bisa-seret { cursor: move; }
  .kotak-pilih {
    position: absolute;
    pointer-events: none;
    border: 1px dashed rgba(255, 255, 255, 0.85);
    outline: 1px dashed rgba(0, 0, 0, 0.6);
    outline-offset: 1px;
  }
  .kotak-pilih.klip { border-color: rgba(120, 200, 255, 0.9); }
  .fps {
    position: absolute;
    top: 4px;
    right: 6px;
    font-size: 11px;
    color: #9f9;
    background: rgba(0, 0, 0, 0.6);
    padding: 1px 4px;
  }
  .masalah {
    position: absolute;
    bottom: 4px;
    left: 4px;
    margin: 0;
    padding: 4px 8px;
    list-style: none;
    font-size: 11px;
    color: #ffb4a8;
    background: rgba(0, 0, 0, 0.7);
  }
  .galat {
    color: #ffb4a8;
  }
</style>
