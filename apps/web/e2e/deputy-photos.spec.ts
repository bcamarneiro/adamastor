import { expect, test } from '@playwright/test';

const TINY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

test.describe('Deputy Photos', () => {
  // Issue #36 & #156: Deputy photo URL format verification
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/36
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/156
  test('deputy photos should use correct Parliament API URL format', async ({ page }) => {
    // Prevent synthetic E2E photo URLs from hitting parlamento.pt and falling back to placeholder
    await page.route('**/webutils/getimage.aspx?id=999*', (route) =>
      route.fulfill({ status: 200, contentType: 'image/svg+xml', body: TINY_SVG })
    );

    // Constituency pages render DeputyCard portraits (the /lista phonebook does not show photos)
    await page.goto('/distrito/lisboa');
    const firstImage = page.locator('[data-testid="deputy-card"] img').first();
    await expect(firstImage).toBeVisible({ timeout: 10_000 });

    const src = await firstImage.getAttribute('src');
    expect(src).toBeTruthy();

    // Verify URL follows Parliament API format, Supabase Storage mirror, or image proxy format
    const isParliamentUrl =
      src?.includes('app.parlamento.pt/webutils/getimage.aspx') && src?.includes('type=deputado');
    const isStorageUrl = src?.includes('/storage/v1/object/public/deputy-photos/');
    const isProxiedUrl = src?.includes('/_next/image') || src?.includes('vercel.app');

    expect(isParliamentUrl || isStorageUrl || isProxiedUrl).toBeTruthy();
  });

  // Issue #36 & #156: Deputy profile page photo display
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/36
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/156
  test('deputy profile page should display photo correctly', async ({ page }) => {
    await page.route('**/webutils/getimage.aspx?id=999*', (route) =>
      route.fulfill({ status: 200, contentType: 'image/svg+xml', body: TINY_SVG })
    );

    // Navigate from the deputy list to the first deputy profile (/deputado/:id)
    await page.goto('/lista');
    await expect(page.getByTestId('deputy-list-count')).toBeVisible({ timeout: 10_000 });

    const firstLink = page.locator('[data-testid="deputy-list-row"] a[href^="/deputado/"]').first();
    await expect(firstLink).toBeVisible({ timeout: 10_000 });

    await firstLink.click();
    await expect(page).toHaveURL(/\/deputado\//);

    const profilePhoto = page.getByTestId('deputy-photo');
    await expect(profilePhoto).toBeVisible({ timeout: 10_000 });

    const src = await profilePhoto.getAttribute('src');
    expect(src).toBeTruthy();
    expect(src).not.toContain('placeholder-avatar');

    const alt = await profilePhoto.getAttribute('alt');
    expect(alt?.trim().length).toBeGreaterThan(0);
  });
});
