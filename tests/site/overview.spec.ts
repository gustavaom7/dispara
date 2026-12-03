import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const catalogo = pathToFileURL(resolve(__dirname, '../../site/dist/index.html')).href;
const overviewUrl = `${catalogo}#overview`;
const titulo = 'Dispara · QA portfolio';

async function abrirOverviewPeloMenu(page: Page, isMobile: boolean | undefined) {
  if (isMobile) await page.getByRole('button', { name: 'Abrir menu' }).click();
  const item = page.getByRole('button', { name: 'English overview' });
  await item.focus();
  await page.keyboard.press('Enter');
}

test('abre a visão em inglês e alterna com o catálogo pelo teclado', async ({ page, isMobile }) => {
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));
  await page.goto(overviewUrl);

  const overview = page.getByRole('region', { name: titulo });
  await expect(overview).toHaveAttribute('lang', 'en');
  await expect(overview.getByRole('link', { name: 'Read the QA case study' })).toHaveAttribute('href', /\/docs\/ci-case-study\.md$/);
  await expect(overview.getByRole('link', { name: 'Replay the walkthrough' })).toHaveAttribute('href', /\/docs\/demo\.md$/);
  await expect(overview.getByRole('link', { name: 'View GitHub Actions runs' })).toHaveAttribute('href', /\/actions$/);

  await overview.getByRole('link', { name: 'Browse tests in Portuguese' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#testes$/);
  await expect(page.getByRole('heading', { name: 'Catálogo', exact: true })).toBeFocused();

  await abrirOverviewPeloMenu(page, isMobile);
  await expect(page).toHaveURL(/#overview$/);
  await expect(overview.getByRole('heading', { name: titulo })).toBeFocused();
  expect(erros).toEqual([]);
});

test('mantém a visão em inglês acessível e sem rolagem horizontal', async ({ page }) => {
  await page.goto(overviewUrl);
  await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
  const cabeNaTela = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(cabeNaTela).toBe(true);

  const { violations } = await new AxeBuilder({ page })
    .include('.overview')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations.map(violacao => ({ regra: violacao.id, alvos: violacao.nodes.map(no => no.target) }))).toEqual([]);
});
