import { expect, type Page, test } from '@playwright/test';

test.describe('Home Page', () => {
  test('should load the home page', async ({ page }) => {
    await page.goto('/');

    // Check that the page loads without errors
    await expect(page).toHaveTitle(/Debaixo d'olho/i);
  });

  test('should display the main navigation', async ({ page }) => {
    await page.goto('/');

    // Check for navigation links
    await expect(page.getByRole('navigation')).toBeVisible();
  });

  test('should display the footer', async ({ page }) => {
    await page.goto('/');

    // Check footer is visible
    const footer = page.locator('footer');
    await expect(footer).toBeVisible();
  });

  // Issue #35: Footer section titles low contrast
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/35
  test('footer should have readable section titles', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const footer = page.locator('footer');
    await expect(footer).toBeVisible();

    const footerHeadings = footer.locator('h3, h4, [class*="title"], strong');

    if ((await footerHeadings.count()) > 0) {
      const firstHeading = footerHeadings.first();
      await expect(firstHeading).toBeVisible();

      const headingText = await firstHeading.textContent();
      expect(headingText?.trim().length).toBeGreaterThan(0);
    }
  });

  // Issue #90: Loading string flash
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/90
  test('should not flash "assembleia" loading text', async ({ page }) => {
    await page.goto('/');

    const assembleiaText = page.getByText(/^assembleia$/i);

    await expect(assembleiaText)
      .not.toBeVisible({ timeout: 1000 })
      .catch(() => {
        throw new Error('"assembleia" loading text was visible - regression of #90');
      });
  });

  // Issue #92: Homepage tabs broken
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/92
  test('should display content sections', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const heroSection = page.locator('section, [class*="hero"]').first();
    await expect(heroSection).toBeVisible();

    // Find the features section and verify it has content
    const featuresSection = page
      .locator('section')
      .filter({ hasText: /funcionalidades/i })
      .first();

    if ((await featuresSection.count()) > 0) {
      const sectionText = await featuresSection.textContent();
      // Verify the section has more than just the title "funcionalidades"
      expect(sectionText?.trim().length).toBeGreaterThan(20);
    }
  });

  // Issue #92: Homepage tabs broken
  // @see https://github.com/bcamarneiro/debaixo-dolho/issues/92
  test('tabs should be clickable if present', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const tabList = page.getByRole('tablist').first();

    if ((await tabList.count()) > 0) {
      const tabs = tabList.getByRole('tab');
      const tabCount = await tabs.count();

      if (tabCount > 1) {
        await tabs.nth(1).click();
        await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');

        const tabPanel = page.getByRole('tabpanel').first();
        const panelText = await tabPanel.textContent();
        expect(panelText?.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

/** Empty lists: what is asserted here does not come from the database. */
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

test.describe('Home page as one thread', () => {
  test.beforeEach(async ({ page }) => {
    await mockEmptyBackend(page);
  });

  test('goes from the circle to the themes and ends in one directory', async ({ page }) => {
    await page.goto('/');

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(
      /O Parlamento\s*debaixo d'olho/
    );
    await expect(main.getByLabel('O teu código postal')).toBeVisible();

    const themes = page.getByTestId('landing-themes');
    const directory = page.getByTestId('landing-directory');
    const top = async (locator: typeof themes) => (await locator.boundingBox())?.y ?? 0;
    expect(await top(themes)).toBeLessThan(await top(directory));

    // Themes in the order of the themes page: alphabetical, the catch-all last.
    const names = await themes.getByRole('link').allTextContents();
    const sorted = [...names.slice(0, -1)].sort((a, b) => a.localeCompare(b, 'pt'));
    expect(names.slice(0, -1)).toEqual(sorted);
    expect(names.at(-1)).toMatch(/^Outros/);
    await expect(themes.getByRole('link', { name: 'Habitação' })).toHaveAttribute(
      'href',
      '/temas/habitacao'
    );

    for (const [name, href] of [
      ['O teu círculo', '/report-card'],
      ['Propostas', '/initiatives'],
      ['Deputados', '/lista'],
      ['Temas', '/temas'],
      ['Agenda', '/agenda'],
      ['E tu, como votavas?', '/como-votavas'],
    ]) {
      await expect(
        directory.getByRole('link', { name: new RegExp(`^${name.replace('?', '\\?')}`) })
      ).toHaveAttribute('href', href);
    }
    for (const name of [
      'Votações',
      'Leis e diplomas',
      'Petições',
      'Partidos',
      'Perguntas ao Governo',
      'Todos os círculos',
    ]) {
      await expect(directory.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(main.getByRole('link', { name: 'Metodologia', exact: true })).toHaveAttribute(
      'href',
      '/metodologia'
    );
    await expect(main.getByRole('link', { name: 'Contribuir', exact: true })).toHaveAttribute(
      'href',
      '/contribuir'
    );
    await expect(page.getByTestId('section-tabs')).toHaveCount(0);
  });

  test('a theme of the home page opens its page', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('landing-themes').getByRole('link', { name: 'Habitação' }).click();

    await expect(page).toHaveURL(/\/temas\/habitacao$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Habitação');
  });

  test('fits 390 px, also with text at 200%', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('landing-directory')).toBeVisible();
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);

    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
});
