import { angka, efek, KEPALA, titik } from './bantu.mjs';

export default [
  efek({
    id: 'zoom-pelan', nama: 'Zoom pelan', kelompok: 'gerak',
    sinonim: ['zoom', 'perbesar pelan', 'slow zoom', 'zoom in'],
    parameter: [angka('zoom', 'Zoom akhir', 100, 200, 104, { satuan: '%' }), titik('titik', 'Titik pusat')],
    shader: `${KEPALA}uniform float u_zoom; uniform vec2 u_titik;
void main() {
  float s = mix(100.0, u_zoom, u_progres) / 100.0;
  warna = texture(u_sumber, u_titik + (v_uv - u_titik) / s);
}`,
  }),
];
