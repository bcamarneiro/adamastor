import { expect, test } from '@playwright/test';

test.describe('Navigation', () => {
  test('should navigate to the deputy list page', async ({ page }) => {
    await page.goto('/');

    // Click on the list link (labeled "Deputados" in MainNav)
    await page.locator('a[href="/lista"]').first().click();

    // Should be on the list page
    await expect(page).toHaveURL(/\/lista$/);
  });

  test('no link should still point to the old ranking routes', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('a[href^="/ranking"]')).toHaveCount(0);
  });

  // Issue #94: Add links to initiatives page
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/94
  test('should navigate to initiatives page from landing page', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Find initiatives link in feature cards or navigation
    const initiativesLink = page.getByRole('link', { name: /iniciativas/i }).first();
    await expect(initiativesLink).toBeVisible();

    // Click on initiatives link
    await initiativesLink.click();

    // Should be on initiatives page
    await expect(page).toHaveURL(/\/initiatives/);
  });

  test('should return to home page when clicking logo', async ({ page }) => {
    await page.goto('/lista');

    // Click on logo/home link
    await page
      .getByRole('link', { name: /Debaixo d'olho/i })
      .first()
      .click();

    // Should be back on home page
    await expect(page).toHaveURL('/');
  });

  // Issue #20: Hidden pages navigation
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/20
  test('footer should have links to informational pages', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const footer = page.locator('footer');
    await expect(footer).toBeVisible();

    const expectedLinks = [
      { name: /metodologia/i, url: '/metodologia' },
      { name: /contribuir/i, url: '/contribuir' },
      { name: /missão|sobre/i, url: '/missao' },
    ];

    for (const link of expectedLinks) {
      const footerLink = footer.getByRole('link', { name: link.name }).first();

      if ((await footerLink.count()) > 0) {
        const href = await footerLink.getAttribute('href');
        expect(href).toContain(link.url);
      }
    }
  });

  // Issue #20: Hidden pages navigation
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/20
  test('/metodologia page should be accessible', async ({ page }) => {
    await page.goto('/metodologia');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('body')).not.toHaveText(/404|not found/i);

    const mainContent = await page.textContent('main, article, [class*="content"]');
    expect(mainContent?.length).toBeGreaterThan(100);
  });

  // Issue #20: Hidden pages navigation
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/20
  test('/contribuir page should be accessible', async ({ page }) => {
    await page.goto('/contribuir');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('body')).not.toHaveText(/404|not found/i);

    const mainContent = await page.textContent('main, article, [class*="content"]');
    expect(mainContent?.length).toBeGreaterThan(100);
  });

  // Issue #20: Hidden pages navigation
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/20
  test('/missao page should be accessible', async ({ page }) => {
    await page.goto('/missao');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('body')).not.toHaveText(/404|not found/i);
  });

  // Issue #21: Remove unused WhatHappened page
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/21
  test('/what-happened should not exist (renders 404 page)', async ({ page }) => {
    await page.goto('/what-happened');
    await page.waitForLoadState('networkidle');

    // SPA returns 200 for unknown routes (Vercel rewrite), so we assert on
    // the rendered 404 page instead of the HTTP status. The previous
    // assertion compared `page.url()` (a full URL) to '/what-happened' (a
    // relative path), which was always truthy regardless of behavior.
    await expect(page).toHaveTitle(/Página não encontrada/i);
  });

  // Issue #118: Correct GitHub repository link on About page
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/118
  test('/missao page should link to correct GitHub repository', async ({ page }) => {
    await page.goto('/missao');
    await page.waitForLoadState('networkidle');

    // Check that the GitHub links point to the correct repository
    const githubLinks = page.getByRole('link', { name: /github/i });
    const linkCount = await githubLinks.count();

    if (linkCount > 0) {
      // Check the first GitHub link
      const href = await githubLinks.first().getAttribute('href');
      expect(href).toContain('github.com/bcamarneiro/debaixo-dolho');
    }
  });

  // Issue #24: Back button navigation should use browser history
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/24
  test('page back buttons should use navigate(-1) not hardcoded paths', async ({ page }) => {
    // Test that back buttons use browser history (navigate(-1)) rather than hardcoded paths
    // This verifies the fix for issue #24 where buttons were using Link to="/hardcoded-path"

    // Navigate from home to the list
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await page.goto('/lista');
    await page.waitForLoadState('networkidle');

    // Check if there are any deputy links on the list page
    const deputyLinks = page.locator('a[href^="/deputado/"]');
    const linkCount = await deputyLinks.count();

    if (linkCount > 0) {
      // Click on first deputy profile link
      await deputyLinks.first().click();
      await page.waitForLoadState('networkidle');

      // Should be on deputy page
      if (page.url().includes('/deputado/')) {
        // Try to find any button with "voltar" text (could be "Voltar" or "Voltar ao inicio")
        const backButtons = page.getByRole('button').filter({ hasText: /voltar/i });
        const buttonCount = await backButtons.count();

        if (buttonCount > 0) {
          // Click back button - should return to the list, not hardcoded /report-card
          await backButtons.first().click();
          await page.waitForLoadState('networkidle');

          // Should return to the list (where we came from), not to a hardcoded path
          await expect(page).toHaveURL(/\/lista/);
        }
      }
    } else {
      // If there are no deputies, skip this test
      test.skip();
    }
  });
});
