import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { skipWithoutData } from './helpers/data';

/**
 * Automated rules find only part of what WCAG asks for. The second half of this file
 * covers what they cannot see: where the focus is, and what the keyboard can reach.
 */
const ROUTES = [
  '/',
  '/lista',
  '/distritos',
  '/distrito/acores',
  '/distritos/comparar?a=lisboa&b=porto',
  '/partidos',
  '/partidos/psd',
  '/partidos/comparar?a=psd&b=ps',
  '/votacoes',
  '/votacoes/E2E-VOTE-001',
  '/como-votavas',
  '/agenda',
  '/diplomas',
  '/temas',
  '/temas/habitacao',
  '/perguntas',
  '/peticoes',
  '/initiatives',
  '/parliament',
  '/report-card',
  '/semana',
  '/semana/lisboa',
  '/metodologia',
  '/dados',
  '/jornalistas',
  '/missao',
  '/contribuir',
  '/privacidade',
  '/nao-existe',
];

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`axe, ${colorScheme}`, () => {
    test.use({ colorScheme });

    for (const route of ROUTES) {
      test(route, async ({ page }) => {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await expectNoViolations(page);
      });
    }

    test('a returning reader who follows topics', async ({ page }) => {
      await page.addInitScript(() => {
        const seenAt = new Date(Date.now() - 90 * 86_400_000).toISOString();
        localStorage.setItem('dolho:visita', JSON.stringify({ since: null, seenAt }));
        localStorage.setItem(
          'dolho:temas',
          JSON.stringify({ state: { topics: ['saude', 'habitação'] }, version: 1 })
        );
      });
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Temas que segues' })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoViolations(page);
    });

    test('a returning reader with a circle', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('dolho:distrito', JSON.stringify({ slug: 'lisboa', name: 'Lisboa' }));
      });
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Eleitos por Lisboa' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Votado nos últimos 7 dias' })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoViolations(page);
    });

    test('open states', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('search-toggle').click();
      await page.getByTestId('global-search-input').first().fill('lisboa');
      await page.waitForLoadState('networkidle');
      await expectNoViolations(page);

      await page.goto('/votacoes?q=zzzzqqqq');
      await page.waitForLoadState('networkidle');
      await expectNoViolations(page);

      await page.goto('/initiatives');
      const toggle = page.getByRole('list', { name: 'Iniciativas' }).getByRole('button').first();
      await skipWithoutData(toggle);
      await toggle.click();
      await expectNoViolations(page);
    });
  });
}

test.describe('keyboard and focus', () => {
  test('the first Tab offers to skip the navigation', async ({ page }) => {
    await page.goto('/partidos');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Saltar para o conteúdo' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();

    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('a new page gets the focus and is announced', async ({ page }) => {
    await page.goto('/partidos');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Metodologia' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/metodologia$/);
    await expect(page.getByRole('main')).toBeFocused();
    await expect(page.getByTestId('route-announcer')).toContainText('Metodologia');
  });

  test('typing in a filter does not lose the focus', async ({ page }) => {
    await page.goto('/votacoes');
    const field = page.getByLabel('Pesquisar votações');
    // The field exists before the page of the server gives way: type when a reader could.
    await field.click();
    await field.pressSequentially('saude', { delay: 80 });
    await expect(page).toHaveURL(/q=saude/);
    await page.waitForLoadState('networkidle');
    await expect(field).toBeFocused();
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('the menu keeps the focus inside, and Escape gives it back', async ({ page }) => {
      await page.goto('/');
      const toggle = page.getByRole('button', { name: /^(Abrir|Fechar) menu$/ });
      await toggle.focus();
      await page.keyboard.press('Enter');
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press('Tab');
        const outside = await page.evaluate(
          () =>
            document.activeElement !== document.body && !document.activeElement?.closest('header')
        );
        expect(outside).toBe(false);
      }
      await page.keyboard.press('Escape');
      await expect(toggle).toBeFocused();
    });

    test('choosing a page from the menu moves the focus to it', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Abrir menu' }).click();
      await page.locator('#mobile-navigation').getByRole('link', { name: 'Votações' }).click();
      await expect(page).toHaveURL(/\/votacoes$/);
      await expect(page.getByRole('main')).toBeFocused();
    });
  });

  for (const route of [
    '/',
    '/lista',
    '/votacoes',
    '/votacoes/E2E-VOTE-001',
    '/como-votavas',
    '/agenda',
    '/diplomas',
    '/temas',
    '/temas/habitacao',
    '/perguntas',
    '/peticoes',
    '/partidos/psd',
    '/distrito/porto',
    '/semana',
    '/semana/lisboa',
    '/initiatives',
    '/parliament',
    '/dados',
    '/jornalistas',
  ]) {
    test(`${route} fits a phone with letters at twice the size`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('main').getByText('A carregar')).toHaveCount(0);
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      // Measured once, when the page is still: a page that has yet to fill always fits.
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
