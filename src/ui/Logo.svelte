<script lang="ts">
  // Logo ARRthistic: segitiga play berisi huruf "ART" (sumber: docs/logo.svg).
  let { ukuran = 48, latar = true }: { ukuran?: number; latar?: boolean } = $props();
  const id = `logo-g-${Math.random().toString(36).slice(2, 8)}`;
</script>

<svg width={ukuran} height={ukuran} viewBox="0 0 512 512" role="img" aria-label="Logo ARRthistic">
  <defs>
    <linearGradient {id} gradientUnits="userSpaceOnUse" x1="80" y1="80" x2="440" y2="440">
      <stop offset="0" stop-color="#7f9bff" />
      <stop offset=".55" stop-color="#b46cff" />
      <stop offset="1" stop-color="#ff5fa2" />
    </linearGradient>
  </defs>
  {#if latar}<rect width="512" height="512" rx="112" fill="#14141a" />{/if}
  <path d="M96 66 Q70 52 70 82 V430 Q70 460 96 446 L448 272 Q476 256 448 240 Z" fill="url(#{id})" />
  <g fill="none" stroke="#14141a" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" transform="translate(222 256) scale(.74) translate(-256 -256)">
    <path d="M96 404 L156 108 L216 404" /><path d="M122 314 H190" />
    <path d="M252 350 V162 H290 A43 43 0 0 1 290 248 H252" /><path d="M284 248 L322 350" />
    <path d="M360 212 H420" /><path d="M390 212 V300" />
  </g>
</svg>
