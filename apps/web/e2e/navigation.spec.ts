import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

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

/** Every list is empty: the menu and the tabs come from the address, not from the data. */
async function mockEmptyBackend(page: Page) {
  // The static e2e server answers Vercel's script addresses with index.html.
  await page.route('**/_vercel/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  );
  await page.route('**/rest/v1/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': '*',
        'access-control-expose-headers': 'content-range',
        'content-range': '*/0',
      },
      body: (route.request().headers().accept ?? '').includes('vnd.pgrst.object') ? 'null' : '[]',
    })
  );
}

const PROPOSALS = ['Iniciativas', 'Votações', 'Leis e diplomas', 'Petições'];
const DEPUTIES = ['Lista', 'Partidos', 'Perguntas ao Governo'];
const CIRCLES = ['O teu círculo', 'A tua semana', 'Todos os círculos'];

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('Menu and section tabs', () => {
  test.beforeEach(async ({ page }) => {
    await mockEmptyBackend(page);
  });

  test('the menu has five entries, and «Sobre» is in the footer', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const menu = page.getByRole('banner').getByRole('navigation', { name: 'Principal' });
    await expect(menu.getByRole('link')).toHaveText([
      'O teu círculo',
      'Propostas',
      'Deputados',
      'Temas',
      'Agenda',
    ]);
    await expect(menu.locator('[aria-current]')).toHaveCount(0);
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'Sobre', exact: true })
    ).toHaveAttribute('href', '/about');
  });

  for (const [path, section, tabs, tab, current] of [
    ['/initiatives', 'Propostas', PROPOSALS, 'Iniciativas', 'page'],
    ['/votacoes', 'Propostas', PROPOSALS, 'Votações', 'page'],
    ['/votacoes/E2E-1', 'Propostas', PROPOSALS, 'Votações', 'true'],
    ['/diplomas', 'Propostas', PROPOSALS, 'Leis e diplomas', 'page'],
    ['/diplomas/1', 'Propostas', PROPOSALS, 'Leis e diplomas', 'true'],
    ['/peticoes', 'Propostas', PROPOSALS, 'Petições', 'page'],
    ['/peticoes/1', 'Propostas', PROPOSALS, 'Petições', 'true'],
    ['/lista', 'Deputados', DEPUTIES, 'Lista', 'page'],
    ['/partidos', 'Deputados', DEPUTIES, 'Partidos', 'page'],
    ['/partidos/aaa', 'Deputados', DEPUTIES, 'Partidos', 'true'],
    ['/perguntas', 'Deputados', DEPUTIES, 'Perguntas ao Governo', 'page'],
    ['/report-card', 'O teu círculo', CIRCLES, 'O teu círculo', 'page'],
    ['/semana', 'O teu círculo', CIRCLES, 'A tua semana', 'page'],
    ['/semana/porto', 'O teu círculo', CIRCLES, 'A tua semana', 'true'],
    ['/distritos', 'O teu círculo', CIRCLES, 'Todos os círculos', 'page'],
    ['/distrito/porto', 'O teu círculo', CIRCLES, 'Todos os círculos', 'true'],
  ] as const) {
    test(`${path} is in «${section}», on the tab «${tab}»`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);

      const menu = page.getByRole('banner').getByRole('navigation', { name: 'Principal' });
      await expect(menu.locator('[aria-current]')).toHaveText([section]);

      const nav = page.getByRole('navigation', { name: `Páginas de «${section}»` });
      await expect(nav).toHaveCount(1);
      await expect(nav.getByRole('link')).toHaveText([...tabs]);
      await expect(nav.locator('[aria-current]')).toHaveText([tab]);
      await expect(nav.getByRole('link', { name: tab, exact: true })).toHaveAttribute(
        'aria-current',
        current
      );
      // Links, not ARIA tabs: each one leads to another page.
      await expect(page.getByRole('tablist')).toHaveCount(0);
    });
  }

  for (const [path, section] of [
    ['/temas', 'Temas'],
    ['/temas/habitacao', 'Temas'],
    ['/agenda', 'Agenda'],
    ['/como-votavas', 'Propostas'],
  ] as const) {
    test(`${path} is in «${section}» and has no tabs`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);

      const menu = page.getByRole('banner').getByRole('navigation', { name: 'Principal' });
      await expect(menu.locator('[aria-current]')).toHaveText([section]);
      await expect(page.getByTestId('section-tabs')).toHaveCount(0);
    });
  }

  test('a tab leads to its page by keyboard', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/initiatives');

    const tab = page
      .getByRole('navigation', { name: 'Páginas de «Propostas»' })
      .getByRole('link', { name: 'Leis e diplomas' });
    await tab.focus();
    await expect(tab).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/diplomas$/);
    await expect(
      page.getByTestId('section-tabs').getByRole('link', { name: 'Leis e diplomas' })
    ).toHaveAttribute('aria-current', 'page');
  });

  test('the small-screen menu lists the pages under each section', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/diplomas');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir menu' }).click();

    const menu = page.locator('#mobile-navigation');
    await expect(menu.getByRole('link')).toHaveText([
      'O teu círculo',
      'A tua semana',
      'Todos os círculos',
      'Propostas',
      'Iniciativas',
      'Votações',
      'Leis e diplomas',
      'Petições',
      'E tu, como votavas?',
      'Deputados',
      'Lista',
      'Partidos',
      'Perguntas ao Governo',
      'Parlamento',
      'Temas',
      'Agenda',
      'Sobre',
      'Metodologia',
      'Estado dos dados',
    ]);
    await expect(menu.getByRole('link', { name: 'Leis e diplomas' })).toHaveAttribute(
      'aria-current',
      'page'
    );

    // A page sits further in than the section it belongs to.
    const left = async (name: string) =>
      (await menu.getByRole('link', { name, exact: true }).evaluate((link) => {
        const range = document.createRange();
        range.selectNodeContents(link);
        return range.getBoundingClientRect().left;
      })) as number;
    expect(await left('Votações')).toBeGreaterThan(await left('Propostas'));
    expect(await left('Sobre')).toBe(await left('Propostas'));

    await menu.getByRole('link', { name: 'Perguntas ao Governo' }).click();
    await expect(page).toHaveURL(/\/perguntas$/);
    await expect(menu).toHaveCount(0);
  });

  for (const path of ['/votacoes', '/perguntas', '/distritos']) {
    test(`the tabs of ${path} fit 390 px, also with text at 200%`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      const nav = page.getByTestId('section-tabs');
      await expect(nav).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);

      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      for (const link of await nav.getByRole('link').all()) {
        const box = await link.boundingBox();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
        expect(box?.height).toBeGreaterThanOrEqual(24);
      }
    });
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`menu, tabs and footer pass axe (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/votacoes');
      await expect(page.getByTestId('section-tabs')).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const check = async (scope?: string) => {
        const axe = new AxeBuilder({ page }).withTags([
          'wcag2a',
          'wcag2aa',
          'wcag21a',
          'wcag21aa',
          'wcag22aa',
          'best-practice',
        ]);
        const { violations } = await (scope ? axe.include(scope) : axe).analyze();
        expect(
          violations.map(
            ({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`
          )
        ).toEqual([]);
      };

      await check();
      await page.getByRole('button', { name: 'Abrir menu' }).click();
      await expect(page.locator('#mobile-navigation')).toBeVisible();
      await check('header');
    });
  }
});
