#!/usr/bin/env node
// Escreve um resumo em Markdown das execuções de um ambiente, para a página do GitHub Actions.
// Uso no CI: npm run -s resumo -- parcial/estavel.json --relatorio https://.../relatorios/estavel/ --catalogo https://.../dispara/ >> "$GITHUB_STEP_SUMMARY"
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { RAIZ, argumentos, executadoDireto } from './lib/util.mjs';
import { CATEGORIAS } from './lib/ia/triagem.mjs';

const ICONE = { passou: '✅', falhou: '❌', pulado: '⏭️' };
function dur(ms) {
  const segundos = Math.round(ms / 1000);
  return segundos < 60 ? `${segundos} s` : `${Math.floor(segundos / 60)} min ${segundos % 60} s`;
}
const celula = t => String(t ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function urlDoCatalogo(endereco) {
  try {
    const url = new URL(endereco);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    url.pathname = url.pathname.replace(/\/+$/, '') + '/';
    url.search = '';
    return url;
  } catch {
    return null;
  }
}

function testeNoResumo(execucao, catalogo) {
  const nome = celula(execucao.arquivo ?? execucao.teste);
  if (!catalogo || !execucao.teste) return nome;
  const rotulo = nome.replace(/[\[\]]/g, '\\$&');
  const url = new URL(`#testes/${encodeURIComponent(execucao.teste)}/historico`, catalogo);
  return `[${rotulo}](<${url.href}>)`;
}

export function resumoMarkdown(execucoes, { relatorio, catalogo } = {}) {
  if (!execucoes.length) return '### Nenhuma execução registrada\n';
  const ambiente = execucoes[0].ambiente;
  const url = urlDoCatalogo(catalogo);
  const conta = s => execucoes.filter(e => e.status === s).length;
  const casos = execucoes.reduce((t, e) => ({ passou: t.passou + (e.casos?.passou ?? 0), falhou: t.falhou + (e.casos?.falhou ?? 0), instavel: t.instavel + (e.casos?.instavel ?? 0) }), { passou: 0, falhou: 0, instavel: 0 });
  const linhas = [
    `### ${conta('falhou') ? '❌' : '✅'} Toolshop · ${ambiente}`,
    '',
    `**${conta('passou')}** arquivo(s) passaram, **${conta('falhou')}** falharam e **${conta('pulado')}** foram pulados · ${casos.passou} caso(s) ok, ${casos.falhou} com falha · **${casos.instavel}** passaram após retry${relatorio ? ` · [relatório do Playwright](${relatorio})` : ''}`,
    '',
    '| | Teste | Dispositivo | Conta | Casos | Duração | Erro | Diagnóstico |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...[...execucoes]
      .sort((a, b) => (a.status === 'falhou' ? -1 : 0) - (b.status === 'falhou' ? -1 : 0) || a.teste.localeCompare(b.teste))
      .map(e => `| ${ICONE[e.status] ?? ''} | ${testeNoResumo(e, url)} | ${e.dispositivo ?? 'desktop'} | ${e.avatar} | ${e.casos ? `${e.casos.passou}/${e.casos.passou + e.casos.falhou + e.casos.pulado}` : ''}${e.instavel ? ' (instável)' : ''} | ${dur(e.duracaoMs)} | ${celula(e.erro ?? '')} | ${e.triagem ? `${CATEGORIAS[e.triagem.categoria]} (${e.triagem.confianca}${e.triagem.modo === 'ia' ? ', Claude' : ''}): ${celula(e.triagem.proximoPasso)}` : ''} |`),
    '',
  ];
  return linhas.join('\n');
}

export function resumoSmoke(relatorio) {
  const stats = relatorio?.stats;
  const titulo = '### Smoke · Toolshop local';
  if (!stats || ![stats.duration, stats.expected, stats.unexpected, stats.flaky, stats.skipped].every(Number.isFinite)) {
    return { passou: false, markdown: `${titulo}\n\nRelatório Playwright ausente ou inválido.\n` };
  }
  const passou = stats.expected > 0 && stats.unexpected === 0 && stats.flaky === 0 && stats.skipped === 0;
  const markdown = [
    titulo,
    '',
    '| Métrica | Resultado |',
    '| --- | --- |',
    `| Duração da sessão do Playwright | ${dur(stats.duration)} |`,
    `| Passaram de primeira | ${stats.expected} |`,
    `| Passaram após retry | ${stats.flaky} |`,
    `| Falharam | ${stats.unexpected} |`,
    `| Pulados | ${stats.skipped} |`,
    '',
  ].join('\n');
  return { passou, markdown };
}

if (executadoDireto(import.meta.url)) {
  const a = argumentos();
  if (typeof a.smoke === 'string') {
    let relatorio;
    try { relatorio = JSON.parse(readFileSync(resolve(RAIZ, a.smoke), 'utf8')); } catch { /* resumo registra relatório inválido */ }
    const { passou, markdown } = resumoSmoke(relatorio);
    process.stdout.write(markdown);
    process.exitCode = passou ? 0 : 1;
  } else {
    const arquivo = a._[0] && resolve(RAIZ, a._[0]);
    if (!arquivo || !existsSync(arquivo)) {
      console.log('### Nenhuma execução registrada\n');
      process.exit(0);
    }
    let execucoes = [];
    try { execucoes = JSON.parse(readFileSync(arquivo, 'utf8')); } catch { /* arquivo vazio ou corrompido: resumo vazio */ }
    process.stdout.write(resumoMarkdown(Array.isArray(execucoes) ? execucoes : [], { relatorio: a.relatorio, catalogo: a.catalogo }));
  }
}
