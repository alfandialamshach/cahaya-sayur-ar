import { expect, test } from '@playwright/test';

// Halaman publik harus terbuka tanpa error JS dan tanpa scroll horizontal di setiap lebar layar (lihat projects di config).
// Tidak butuh backend: daftar produk boleh kosong.
const PAGES = ['/', '/produk', '/keranjang', '/lacak', '/login', '/pesanan-hajatan', '/tentang', '/kontak'];

for (const path of PAGES) {
  test(`halaman ${path} tampil rapi`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const res = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(res?.status(), `status HTTP ${path}`).toBeLessThan(400);
    await expect(page.locator('body')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'lebar halaman melebihi layar (scroll horizontal)').toBeLessThanOrEqual(1);
    expect(errors, 'error JavaScript di halaman').toEqual([]);
  });
}
