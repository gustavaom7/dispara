import assert from 'node:assert/strict';
import test from 'node:test';
import { verificarDefeitos } from '../verificar-defeitos.mjs';

const defeito = {
  arquivo: 'api/produtos.spec.ts', projeto: 'chromium', caso: 'produto inexistente', trechos: ['Expected: 404', 'Received: 200'],
};
const tentativa = { status: 'failed', errors: [{ message: 'Expected: 404\nReceived: \u001b[31m200\u001b[0m' }] };
const falhou = { status: 'unexpected', results: [tentativa, tentativa] };
const passou = { status: 'expected', results: [{ status: 'passed' }] };
const relatorio = (teste, projectName = 'chromium') => ({
  suites: [{ file: defeito.arquivo, suites: [{ specs: [{ title: defeito.caso, tests: [{ ...teste, projectName }] }] }] }],
});

test('confere a assinatura em todas as tentativas e exige resultado em ambos os ambientes', () => {
  assert.deepEqual(verificarDefeitos([defeito], relatorio(passou), relatorio(falhou)), [
    { ...defeito, estavel: 'passou', comBugs: 'falha-esperada' },
  ]);
  assert.equal(verificarDefeitos([defeito], relatorio(passou), relatorio(passou))[0].comBugs, 'passou');
});

test('um timeout ou motivo divergente em qualquer tentativa não confirma o defeito', () => {
  const misto = { status: 'unexpected', results: [{ status: 'timedOut' }, tentativa] };
  assert.equal(verificarDefeitos([defeito], relatorio(passou), relatorio(misto))[0].comBugs, 'outra-falha');
  const divergente = { status: 'unexpected', results: [{ status: 'failed', error: { message: 'Expected: 404\nReceived: 503' } }] };
  assert.equal(verificarDefeitos([defeito], relatorio(passou), relatorio(divergente))[0].comBugs, 'outra-falha');
});

test('trata relatório ausente, projeto diferente, teste pulado e instabilidade como inconclusivos', () => {
  for (const controle of [null, relatorio(passou, 'celular'), relatorio({ status: 'skipped' }), relatorio({ status: 'flaky' })]) {
    assert.equal(verificarDefeitos([defeito], controle, relatorio(falhou))[0].estavel, 'inconclusivo');
  }
});
