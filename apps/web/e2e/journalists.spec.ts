import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const MOCK_MINISTRIES_SUMMARY = {
  totals: {
    sent: 3,
    answered: 1,
    awaiting: 1,
    overdue: 1,
    excludedWithdrawn: 0,
    excludedReturned: 0,
    excludedUnsent: 0,
    medianAnswerDays: 21,
  },
  byMinistry: [
    {
      entityName: 'Ministro das Infraestruturas e Habitação',
      sent: 1,
      answered: 0,
      awaiting: 1,
      overdue: 0,
      medianAnswerDays: null,
    },
    {
      entityName: 'Ministra da Saúde',
      sent: 1,
      answered: 0,
      awaiting: 0,
      overdue: 1,
      medianAnswerDays: null,
    },
    {
      entityName: 'Ministra do Ambiente e Energia',
      sent: 1,
      answered: 1,
      awaiting: 0,
      overdue: 0,
      medianAnswerDays: 21,
    },
  ],
  byGroup: [],
  unattributedEntityCount: 0,
  latestRecordDate: '2026-12-29',
};

const MOCK_THEME_COUNTS = [
  {
    theme: 'agricultura',
    legislature: 17,
    initiatives: 12,
    votes: 5,
    diplomas: 1,
    petitions: 2,
    questions: 8,
    classified_at: '2026-12-29T07:00:00+00:00',
  },
  {
    theme: 'habitacao',
    legislature: 17,
    initiatives: 20,
    votes: 9,
    diplomas: 3,
    petitions: 4,
    questions: 15,
    classified_at: '2026-12-29T07:00:00+00:00',
  },
];

async function mockJournalistsApis(page: Page, options: { unavailableMinistries?: boolean } = {}) {
  await page.route('**/rest/v1/rpc/get_government_questions_summary*', (route) => {
    if (options.unavailableMinistries) {
      return route.fulfill({
        status: 404,
        contentType: 'application/json',
        json: {
          code: 'PGRST202',
          message: 'Could not find the function public.get_government_questions_summary',
        },
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: MOCK_MINISTRIES_SUMMARY,
    });
  });

  await page.route('**/rest/v1/theme_counts*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: MOCK_THEME_COUNTS,
    })
  );

  await page.route('**/rest/v1/parties*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: [],
    })
  );

  await page.route('**/rest/v1/sync_state*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: [{ dataset: 'requerimentos', last_synced_at: '2026-12-29T07:00:00+00:00' }],
    })
  );
}

async function stubClipboard(page: Page) {
  await page.addInitScript(() => {
    const writes: string[] = [];
    (window as unknown as { __copiedTexts: string[] }).__copiedTexts = writes;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          writes.push(text);
        },
      },
    });
  });
}

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(', ')}`)
  ).toEqual([]);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('Journalists page (/jornalistas)', () => {
  test('is linked from the footer (not the main menu) and sets SEO metadata', async ({ page }) => {
    await mockJournalistsApis(page);
    await page.goto('/');

    const mainNav = page.getByRole('navigation', { name: 'Principal' }).first();
    await expect(mainNav.getByRole('link', { name: 'Para jornalistas' })).toHaveCount(0);

    const footerLink = page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Para jornalistas' });
    await expect(footerLink).toHaveAttribute('href', '/jornalistas');
    await footerLink.click();

    await expect(page).toHaveURL(/\/jornalistas$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Para jornalistas' })).toBeVisible();
    await expect(page).toHaveTitle(/Para jornalistas \| Debaixo d'olho/);
    await expect(page.locator('meta[name="description"][data-rh="true"]')).toHaveAttribute(
      'content',
      /feeds Atom/i
    );
  });

  test('builds feed addresses and supports keyboard activation of copy buttons', async ({
    page,
  }) => {
    await stubClipboard(page);
    await mockJournalistsApis(page);
    await page.goto('/jornalistas');

    // Theme select -> copy with keyboard Enter
    await page.getByLabel('Tema').selectOption('habitacao');
    const expectedThemeUrl = 'https://debaixo-dolho.vercel.app/feeds/temas/habitacao';
    await expect(page.getByTestId('theme-feed-url')).toHaveText(expectedThemeUrl);

    const themeCopy = page.getByTestId('theme-feed-copy');
    await themeCopy.focus();
    await expect(themeCopy).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(themeCopy).toContainText('Copiado');

    // Ministry select -> copy with keyboard Space
    const ministrySelect = page.getByLabel('Ministério ou entidade do Governo');
    await expect(ministrySelect).toBeVisible();
    await ministrySelect.selectOption('Ministra da Saúde');
    const expectedMinistryUrl =
      'https://debaixo-dolho.vercel.app/feeds/perguntas/prazo-ultrapassado/ministra-da-saude';
    await expect(page.getByTestId('ministry-feed-url')).toHaveText(expectedMinistryUrl);

    const ministryCopy = page.getByTestId('ministry-feed-copy');
    await ministryCopy.focus();
    await expect(ministryCopy).toBeFocused();
    await page.keyboard.press('Space');
    await expect(ministryCopy).toContainText('Copiado');

    // Word search field validation + copy with keyboard Enter (no URL query mutation)
    const searchField = page.getByLabel('Palavras a procurar');
    await searchField.fill('ab');
    await expect(page.getByRole('alert')).toContainText('pelo menos 3 caracteres');
    await expect(page.getByTestId('search-feed-copy')).toBeDisabled();

    await searchField.fill('habitação social');
    const expectedSearchUrl =
      'https://debaixo-dolho.vercel.app/feeds/pesquisa?q=habita%C3%A7%C3%A3o%20social';
    await expect(page.getByTestId('search-feed-url')).toHaveText(expectedSearchUrl);

    const searchCopy = page.getByTestId('search-feed-copy');
    await searchCopy.focus();
    await page.keyboard.press('Enter');
    await expect(searchCopy).toContainText('Copiado');

    // Citation copy button via keyboard
    const citationCopy = page.getByTestId('citation-copy');
    await citationCopy.focus();
    await page.keyboard.press('Enter');
    await expect(citationCopy).toContainText('Copiado');

    const copied = await page.evaluate(
      () => (window as unknown as { __copiedTexts: string[] }).__copiedTexts
    );
    expect(copied.slice(0, 3)).toEqual([expectedThemeUrl, expectedMinistryUrl, expectedSearchUrl]);
    expect(copied[3]).toContain("Debaixo d'olho");
    expect(new URL(page.url()).search).toBe('');
  });

  test('shows «sem dados» when ministries are unavailable', async ({ page }) => {
    await mockJournalistsApis(page, { unavailableMinistries: true });
    await page.goto('/jornalistas');

    await expect(page.getByTestId('ministry-feed-unavailable')).toContainText('sem dados');
    await expect(page.getByLabel('Ministério ou entidade do Governo')).toHaveCount(0);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const viewport of [
      { name: 'desktop 1280', width: 1280, height: 800 },
      { name: 'phone 390', width: 390, height: 844 },
    ]) {
      test(`axe WCAG 2.2 AA (${colorScheme}, ${viewport.name})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await mockJournalistsApis(page);
        await page.goto('/jornalistas');
        await expect(page.getByLabel('Ministério ou entidade do Governo')).toBeVisible();
        await page.getByLabel('Palavras a procurar').fill('habitação');
        await expect(page.getByTestId('search-feed-url')).toBeVisible();
        await expectNoViolations(page);
      });
    }
  }

  test('fits 390 px at 200% text size without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockJournalistsApis(page);
    await page.goto('/jornalistas');
    await expect(page.getByLabel('Ministério ou entidade do Governo')).toBeVisible();
    await page.getByLabel('Palavras a procurar').fill('arrendamento acessível e habitação');
    await expect(page.getByTestId('search-feed-url')).toBeVisible();

    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    await page.waitForTimeout(300);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
