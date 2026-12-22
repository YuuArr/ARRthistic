import { expect, test } from '@playwright/test';
import { impor, proyekBaru } from './bantu';

test('siap_hp_memindah_bahan_dan_membuat_proxy_di_folder_proyek', async ({ page }) => {
  await proyekBaru(page, '16:9');
  await page.addStyleTag({ content: '[data-uji=pesan] { display: none !important; }' });
  // FFmpeg palsu menulis berkas keluaran (argumen terakhir) supaya bisa dipindah.
  await page.evaluate(() => {
    const b = window.ARRT_UJI.backend;
    b.berkas.set('palsu:/rekaman/a.mp4', new Uint8Array([1, 2, 3]));
    b.berkas.set('palsu:/rekaman/lain/a.mp4', new Uint8Array([4]));
    b.ffmpeg = async (_id, args, _d, onProgres) => {
      b.berkas.set(args[args.length - 1], new Uint8Array([9]));
      onProgres?.(100);
    };
  });
  await impor(page, ['palsu:/rekaman/a.mp4', 'palsu:/rekaman/lain/a.mp4']);
  await expect.poll(() => page.evaluate(() => window.ARRT_UJI.editor!.proyek.bahan.filter((x) => x.pathProxy).length)).toBe(2);

  await page.evaluate(() => window.ARRT_UJI.backend.jawabanSimpan.push('palsu:/kanal/Proyek A/Proyek A.arrt'));
  await page.locator('[data-uji=tombol-siap-hp]').click();
  await page.getByRole('button', { name: 'Siapkan', exact: true }).click();
  await expect(page.locator('[data-uji=siap-hp-selesai]')).toBeVisible();

  const r = await page.evaluate(async () => {
    const e = window.ARRT_UJI.editor!;
    await e.antrean.selesai();
    const b = window.ARRT_UJI.backend;
    return {
      path: e.proyek.bahan.map((x) => x.path),
      proxy: e.proyek.bahan.map((x) => x.pathProxy),
      asalHilang: !b.berkas.has('palsu:/rekaman/a.mp4'),
      tersimpan: String(b.berkas.get('palsu:/kanal/Proyek A/Proyek A.arrt') ?? ''),
      siap: e.siapHp,
    };
  });
  expect(r.path).toEqual(['palsu:/kanal/Proyek A/bahan/a.mp4', 'palsu:/kanal/Proyek A/bahan/a-2.mp4']);
  for (const p of r.proxy) expect(p).toMatch(/^palsu:\/kanal\/Proyek A\/\.arrthistic\/proxy\/.+-proxy\.mp4$/);
  expect(r.asalHilang).toBe(true);
  expect(r.siap).toBe(true);
  // Di berkas .arrt semua path relatif: bisa dibuka dari folder mana pun (laptop atau HP).
  expect(r.tersimpan).toContain('"path": "bahan/a.mp4"');
  expect(r.tersimpan).toContain('"pathProxy": ".arrthistic/proxy/');
  await expect(page.locator('[data-uji=tombol-siap-hp]')).toContainText('✓');
});
