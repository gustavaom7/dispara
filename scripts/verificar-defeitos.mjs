#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { specsDe } from './lib/coletar.mjs';
import { argumentos, executadoDireto, lerJson, RAIZ } from './lib/util.mjs';

function testesDoRelatorio(relatorio) {
  return (relatorio?.suites ?? []).flatMap(suite => [...specsDe(suite)].flatMap(({ arquivo, spec }) =>
    (spec.tests ?? []).map(teste => ({ ...teste, arquivo, caso: spec.title }))));
}

function tipoDeResultado(teste, trechos) {
  const tentativas = teste?.results ?? [];
  if (teste?.status === 'expected' && tentativas.at(-1)?.status === 'passed') return 'passou';
  if (teste?.status !== 'unexpected' || !tentativas.length) return 'inconclusivo';

  const corresponde = tentativa => {
    const erros = tentativa.errors?.length ? tentativa.errors : [tentativa.error];
    return tentativa.status === 'failed' && erros.some(erro => {
      const mensagem = (erro?.message ?? '').replace(/\u001b\[[0-9;]*m/g, '');
      return trechos.every(trecho => mensagem.includes(trecho));
    });
  };
  return tentativas.every(corresponde) ? 'falha-esperada' : 'outra-falha';
}

export function verificarDefeitos(defeitos, estavel, comBugs) {
  const controle = testesDoRelatorio(estavel);
  const experimental = testesDoRelatorio(comBugs);
  return defeitos.map(defeito => {
    const { arquivo, projeto, caso, trechos } = defeito;
    const conferir = testes => {
      const candidatos = testes.filter(t => t.arquivo === arquivo && t.projectName === projeto && t.caso === caso);
      return tipoDeResultado(candidatos.length === 1 ? candidatos[0] : null, trechos);
    };
    return { ...defeito, estavel: conferir(controle), comBugs: conferir(experimental) };
  });
}

const resultados = {
  passou: 'Passou',
  'falha-esperada': 'Falha esperada',
  'outra-falha': 'Falha por outro motivo',
  inconclusivo: 'Inconclusivo',
};

if (executadoDireto(import.meta.url)) {
  try {
    const a = argumentos();
    const defeitos = JSON.parse(readFileSync(resolve(RAIZ, 'config/defeitos-esperados.json'), 'utf8'));
    if (!defeitos.length || defeitos.some(d => !d.trechos?.length)) throw new Error('O catálogo precisa ter defeitos com assinaturas de erro.');
    const estavel = lerJson(resolve(a.estavel ?? 'relatorios-defeitos/relatorio-cliente-estavel/cliente.json'), null);
    const comBugs = lerJson(resolve(a['com-bugs'] ?? 'relatorios-defeitos/relatorio-cliente-com-bugs/cliente.json'), null);
    const verificacoes = verificarDefeitos(defeitos, estavel, comBugs);
    const detectado = v => v.estavel === 'passou' && v.comBugs === 'falha-esperada';
    const detectados = verificacoes.filter(detectado);
    console.log('## Defeitos esperados no Toolshop\n');
    console.log(`**${detectados.length}/${verificacoes.length} detectados**\n`);
    if (!estavel || !comBugs) console.log('Relatório de cliente ausente em pelo menos um ambiente.\n');
    console.log('| Defeito | Estável | Com bugs | Resultado |\n| --- | --- | --- | --- |');
    for (const v of verificacoes) {
      let resultado = 'Inconclusivo';
      if (detectado(v)) resultado = 'Detectado';
      else if (v.estavel === 'passou' && v.comBugs === 'passou') resultado = 'Não detectado';
      console.log(`| ${v.descricao} | ${resultados[v.estavel]} | ${resultados[v.comBugs]} | ${resultado} |`);
    }
    if (detectados.length !== verificacoes.length) process.exitCode = 1;
  } catch (e) {
    console.error(`Não foi possível verificar os defeitos esperados: ${e.message}`);
    process.exitCode = 1;
  }
}
