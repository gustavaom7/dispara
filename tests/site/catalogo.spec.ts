import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const catalogo = pathToFileURL(resolve(__dirname, '../../site/dist/index.html')).href;

function linhaDeBusca(page: Page) {
  return page.locator('.linha').filter({ has: page.getByRole('button', { name: 'Busca', exact: true }) });
}

test('copia o comando com o ambiente e a conta selecionados e mantém as escolhas após recarregar', async ({ page }) => {
  const copias: string[] = [];
  await page.exposeFunction('registrarCopia', (texto: string) => { copias.push(texto); });
  await page.addInitScript(() => {
    const janela = window as unknown as { registrarCopia: (texto: string) => Promise<void> };
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (texto: string) => janela.registrarCopia(texto) },
    });
  });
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
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => { throw new DOMException('Clipboard access denied', 'NotAllowedError'); } },
    });
  });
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
