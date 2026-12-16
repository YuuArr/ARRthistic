<script lang="ts">
  // Logo ARRthistic: huruf A dan R menyatu menjadi anak panah ke tombol play (sumber: docs/logo.svg).
  let { ukuran = 48 }: { ukuran?: number } = $props();
  const akhiran = Math.random().toString(36).slice(2, 8);
  const g = `logo-g-${akhiran}`;
  const c = `logo-c-${akhiran}`;
</script>

<svg width={ukuran} height={ukuran} viewBox="131 25 700 700" role="img" aria-label="Logo ARRthistic">
  <defs>
    <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="250" y1="150" x2="760" y2="560">
      <stop offset="0" stop-color="#ef7060"/>
      <stop offset=".5" stop-color="#b04fae"/>
      <stop offset="1" stop-color="#6a36f2"/>
    </linearGradient>
    <clipPath id={c}><rect x="0" y="212" width="900" height="600"/></clipPath>
  </defs>
  <g fill="none" stroke="url(#{g})" stroke-width="56">
    <path d="M190 650 L300 200 L355 360" clip-path="url(#{c})" stroke-linejoin="miter"/>
    <path d="M192 652 C236 480 335 385 480 376 L620 383" stroke-width="54"/>
    <path d="M312 138 L425 196 Q497 232 497 305 L497 368" stroke-linecap="round"/>
    <path d="M368 452 L398 612" stroke-width="46"/>
    <path d="M455 412 L508 548" stroke-width="46"/>
  </g>
  <path d="M565 248 L772 366 Q792 380 772 394 L560 517 L614 411 L602 357 Z M650 352 L700 383 L650 410 Z" fill="url(#{g})" fill-rule="evenodd"/>
</svg>
