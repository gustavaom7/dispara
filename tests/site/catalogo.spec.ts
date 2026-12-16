import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const catalogo = pathToFileURL(resolve(__dirname, '../../site/dist/index.html')).href;

function linhaDeBusca(page: Page) {
  return page.locator('.linha').filter({ has: page.getByRole('button', { name: 'Busca', exact: true }) });
}

async function registrarCopias(page: Page) {
  const copias: string[] = [];
  await page.exposeFunction('registrarCopia', (texto: string) => { copias.push(texto); });
  await page.addInitScript(() => {
    const janela = window as unknown as { registrarCopia: (texto: string) => Promise<void> };
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (texto: string) => janela.registrarCopia(texto) },
    });
  });
  return copias;
}

async function recusarClipboard(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => { throw new DOMException('Clipboard access denied', 'NotAllowedError'); } },
    });
  });
}

test('copia o comando com o ambiente e a conta selecionados e mantém as escolhas após recarregar', async ({ page }) => {
  const copias = await registrarCopias(page);
  await page.goto(`${catalogo}#testes`);

  const linha = linhaDeBusca(page);
  const ambiente = linha.getByRole('combobox', { name: 'Ambiente de Busca' });
  const conta = linha.getByRole('combobox', { name: 'Conta de Busca' });
  await ambiente.selectOption('sprint4');
  await conta.selectOption('cliente-2');
  await linha.getByRole('button', { name: 'Copiar', exact: true }).click();

  await expect(page.getByRole('status')).toHaveText('Comando copiado');
  expect(copias).toEqual(['npm run t -- busca --ambiente=sprint4 --avatar=cliente-2']);
  await page.reload();
  await expect(ambiente).toHaveValue('sprint4');
  await expect(conta).toHaveValue('cliente-2');
});

test('mostra e seleciona o comando para cópia manual quando o navegador recusa o acesso', async ({ page }) => {
  await recusarClipboard(page);
  await page.goto(`${catalogo}#testes`);
  await linhaDeBusca(page).getByRole('button', { name: 'Copiar', exact: true }).click();

  const dialogo = page.getByRole('dialog', { name: 'Copiar comando' });
  const comando = dialogo.getByRole('textbox', { name: 'Comando' });
  await expect(dialogo).toBeVisible();
  await expect(comando).toBeFocused();
  await expect(comando).toHaveValue('npm run t -- busca --ambiente=estavel --avatar=cliente');
  expect(await comando.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd)))
    .toBe('npm run t -- busca --ambiente=estavel --avatar=cliente');
  await dialogo.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialogo).toBeHidden();
});


test('abre e compartilha um teste pelo link e volta ao catálogo com foco no teste', async ({ page }) => {
  const copias = await registrarCopias(page);
  await page.goto(`${catalogo}?preview=1#testes/busca`);
  const detalhes = page.getByRole('complementary', { name: 'Detalhes do teste' });
  await expect(detalhes.getByRole('heading', { name: 'Busca', exact: true })).toBeVisible();
  await detalhes.getByRole('button', { name: 'Copiar link do teste' }).click();
  await expect(page.getByRole('status')).toHaveText('Link do teste copiado');
  expect(copias).toEqual([`${catalogo}#testes/busca`]);

  await page.reload();
  const fechar = detalhes.getByRole('button', { name: 'Fechar' });
  await expect(fechar).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(detalhes).toBeHidden();
  await expect(page).toHaveURL(/#testes$/);
  await expect(linhaDeBusca(page).getByRole('button', { name: 'Busca', exact: true })).toBeFocused();

  await page.goto(`${catalogo}#inicio`);
  await expect(page.getByText('Os comandos que você copiar ficam aqui para rodar de novo.')).toBeVisible();
});

test('oferece a cópia manual do link do teste', async ({ page }) => {
  await recusarClipboard(page);
  await page.goto(`${catalogo}#testes`);
  await linhaDeBusca(page).getByRole('button', { name: 'Busca', exact: true }).click();
  await expect(page).toHaveURL(/#testes\/busca$/);
  await page.getByRole('button', { name: 'Copiar link do teste' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Copiar link' });
  await expect(dialogo.getByRole('textbox', { name: 'Link' })).toHaveValue(`${catalogo}#testes/busca`);
});

test('volta ao catálogo quando o link aponta para um teste inexistente', async ({ page }) => {
  await page.goto(`${catalogo}#testes/nao-existe`);
  await expect(page).toHaveURL(/#testes$/);
  await expect(page.getByRole('heading', { name: 'Catálogo', exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Teste não encontrado no catálogo');
});

test('compartilha a aba Histórico e restaura a aba a partir do link', async ({ page }) => {
  const copias = await registrarCopias(page);
  await page.goto(`${catalogo}#testes/busca`);
  const detalhes = page.getByRole('complementary', { name: 'Detalhes do teste' });
  const historico = detalhes.getByRole('tab', { name: /^Histórico/ });
  await historico.click();
  await expect(historico).toBeFocused();
  await expect(page).toHaveURL(/#testes\/busca\/historico$/);
  await detalhes.getByRole('button', { name: 'Copiar link do teste' }).click();
  await expect(page.getByRole('status')).toHaveText('Link do teste copiado');
  expect(copias).toEqual([`${catalogo}#testes/busca/historico`]);

  await page.reload();
  await expect(historico).toHaveAttribute('aria-selected', 'true');
  await detalhes.getByRole('tab', { name: 'Código' }).click();
  await expect(page).toHaveURL(/#testes\/busca\/codigo$/);
  await page.reload();
  await expect(detalhes.getByRole('tab', { name: 'Código' })).toHaveAttribute('aria-selected', 'true');

  await page.goto(`${catalogo}#testes/busca/aba-antiga`);
  await expect(detalhes.getByRole('tab', { name: 'Rodar' })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/#testes\/busca$/);
});
