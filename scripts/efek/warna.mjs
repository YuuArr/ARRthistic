import { angka, efek, KEPALA } from './bantu.mjs';

export default [
  efek({
    id: 'hitam-putih', nama: 'Hitam putih', kelompok: 'warna',
    sinonim: ['bw', 'grayscale', 'monokrom', 'black white'],
    parameter: [angka('intensitas', 'Kekuatan', 0, 100, 100, { satuan: '%' })],
    shader: `${KEPALA}uniform float u_intensitas;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float y = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
  warna = vec4(mix(c.rgb, vec3(y), u_intensitas / 100.0), c.a);
}`,
  }),
];
