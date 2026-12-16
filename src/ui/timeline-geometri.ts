// Geometri timeline: frame ↔ piksel. zoom = piksel per detik, gulir = piksel tergulir ke kanan.
export const ZOOM_MIN = 10;
export const ZOOM_MAKS = 400;
export const AMBANG_TEMPEL_PX = 8;

export const xDariFrame = (f: number, zoom: number, fps: number, gulir = 0) => (f / fps) * zoom - gulir;

export const frameDariX = (x: number, zoom: number, fps: number, gulir = 0) => Math.max(0, Math.round(((x + gulir) / zoom) * fps));

/** Tempelkan frame ke kandidat terdekat (playhead/tepi klip) bila jaraknya ≤ ambang piksel. */
export function tempelkan(frame: number, kandidat: number[], ambangPx: number, zoom: number, fps: number): number {
  let terbaik = frame;
  let jarak = Infinity;
  for (const k of kandidat) {
    const px = Math.abs(((k - frame) / fps) * zoom);
    if (px <= ambangPx && px < jarak) {
      jarak = px;
      terbaik = k;
    }
  }
  return terbaik;
}

export const jepitZoom = (z: number) => Math.min(ZOOM_MAKS, Math.max(ZOOM_MIN, z));

/** Jarak label penggaris (detik) agar label tidak berdempetan (min 70 px). */
export function langkahPenggaris(zoom: number): number {
  for (const s of [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]) if (s * zoom >= 70) return s;
  return 600;
}
