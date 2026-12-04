# Dispara

**Catálogo self-service de testes Playwright, com um gerador de testes por IA.** Quem escreve os testes publica; o resto do time escolhe **ambiente** e **conta de teste** num site, copia um comando e roda na própria máquina. Cada teste também tem um link direto para compartilhar seus detalhes. O Claude transforma histórias de usuário em casos de teste e rascunhos Playwright, que só entram no catálogo depois de passar em checagens automáticas e numa revisão humana. O CI roda as suítes públicas todo dia e o site mostra os resultados. PRs rodam um smoke de busca e carrinho em desktop e mobile, além do contrato da API de produtos e da emissão de fatura no checkout como convidado em desktop. O smoke recria o banco e usa a revisão do Toolshop registrada no mapa de seletores.

Os testes rodam de verdade contra o [Toolshop](https://practicesoftwaretesting.com), uma loja pública feita para prática de automação, em duas versões: a **estável** e uma **com bugs plantados de propósito**.

## O que este projeto mostra

| Habilidade | Onde ver |
| --- | --- |
| **IA aplicada a QA:** história de usuário → casos positivos, negativos e de borda + rascunho Playwright, com checagens e correção automática | `scripts/gerar-testes.mjs`, `scripts/lib/ia/` |
| **IA na triagem de falhas:** cada falha recebe um diagnóstico (bug no produto, teste desatualizado, instabilidade ou ambiente) com evidências e próximo passo | `scripts/triar.mjs`, `scripts/lib/ia/triagem.mjs` |
| Lint dos testes com `eslint-plugin-playwright` no CI | `eslint.config.mjs` |
| Testes E2E de UI com Playwright (29 casos em 13 arquivos, mais 3 no celular) | `exemplo-autor/` |
| Page objects para as telas do Toolshop | `paginas/` |
| Testes de API com o `request` do Playwright (produtos, autenticação, carrinho) | `exemplo-autor/api/` |
| Acessibilidade com axe (WCAG 2.1 AA, reprova só violação crítica) | `exemplo-autor/acessibilidade/` |
| Smoke no celular (Pixel 7) no mesmo pipeline | `playwright.config.ts` |
| Fixtures, dados únicos por execução e testes independentes de ordem | `fixtures.ts` |
| Mesmo teste em vários ambientes e contas, sem mudar código | `config/`, `ambiente.ts` |
| Seletores estáveis (`data-test`) conferidos contra o código-fonte da aplicação | `npm run checar` |
| Segredos fora do código e limpeza automática na publicação | `scripts/lib/sanitizar.mjs` |
| CI com matriz de ambientes, nova tentativa, relatório publicado e execução diária | `.github/workflows/testes.yml` |
| Testes dos próprios scripts (47 testes com `node:test`, incluindo gerador e triagem) | `scripts/lib/**/*.test.mjs` |
| Ferramenta interna com UI e design system próprio (catálogo, execuções, revisão de segurança) | `site/template.html`, `docs/design-system.md` |

## Como funciona

```
pasta da autora ──publicar──▶ publicados/ (Git) ──sync──▶ meus-testes/ de cada pessoa ──▶ Playwright ──▶ Toolshop
   (rascunhos)     limpa         manifest.json      só ida     (pode editar à vontade)       .env local
                   segredos      historico.json
                                       │
                                       └──▶ GitHub Actions (estável + com bugs) ──▶ relatório + histórico ──▶ site no GitHub Pages
```

| Peça | Arquivo | O que faz |
| --- | --- | --- |
| Publicar | `scripts/publicar.mjs` | Copia os `.spec.ts` da pasta da autora, remove senhas, tokens, e-mails, telefones, CPFs e caminhos pessoais, avisa a linha de cada troca e gera o manifesto e o histórico de publicações |
| Sincronizar | `scripts/sincronizar.mjs` | Leva os testes para `meus-testes/`. Arquivo novo é copiado, arquivo intocado é atualizado, arquivo que a pessoa alterou é mantido e a versão nova vai para `.novidades/`. Nunca escreve de volta |
| Rodar | `scripts/rodar.mjs` | `git pull` → sync → valida ambiente e conta → trava testes `@destrutivo` em ambiente protegido → Playwright → guarda o resultado |
| Checar seletores | `scripts/checar-seletores.mjs` | Confere cada `getByTestId` dos testes contra os `data-test` do código do Toolshop (mapa em `ref/`) |
| Coletar | `scripts/coletar-resultados.mjs` | Transforma o relatório JSON do Playwright em execuções (passou, falhou, pulado, instável) para o site |
| Site | `scripts/gerar-site.mjs` | Página estática com catálogo, execuções, contas, primeiro acesso, publicações e revisão de segurança |

## Gerador de testes com IA

```bash
npm run gerar -- --historia historias/favoritos.md            # chama a API do Claude (ANTHROPIC_API_KEY no .env)
npm run gerar -- --historia historias/favoritos.md --simular  # usa a resposta gravada em historias/favoritos.gravacao.json
npm run aprovar -- favoritos                                  # leva o rascunho revisado para a pasta da autora
```

Como funciona:

1. **Contexto:** a história vai junto com os `data-test` reais do Toolshop (do mapa em `ref/`), as fixtures, os page objects e um teste de exemplo. A parte fixa usa cache de prompt.
2. **Resposta estruturada:** o Claude é obrigado a chamar a ferramenta `registrar_casos_de_teste` (tool use), que exige casos positivos, negativos e de borda e o arquivo `.spec.ts` completo.
3. **Checagens:** formato, regras de qualidade (import das fixtures, sem `waitForTimeout`, tags válidas, `getByTestId`), seletores contra o código do Toolshop, valores sensíveis e typecheck com as fixtures e os page objects.
4. **Correção:** se algo falha, os erros exatos voltam ao Claude como `tool_result` e ele corrige uma vez. Se falhar de novo, o rascunho fica reprovado com os erros anotados.
5. **Revisão humana:** o rascunho aparece na tela **Rascunhos de IA**. `npm run aprovar` confere tudo de novo, copia o arquivo para a pasta da autora e registra quem aprovou. Daí em diante ele é um teste como outro qualquer.

Os três exemplos em `historias/` têm respostas gravadas, para tudo funcionar sem chave. O de favoritos mostra a correção: na primeira tentativa a IA inventa o seletor `add-to-favourites` e usa `waitForTimeout`, e as checagens pegam os dois.

## Triagem de falhas

Depois de cada execução no CI, cada arquivo que falhou recebe um diagnóstico, que aparece na tela de Execuções e no resumo do GitHub Actions.

```bash
npm run triar -- --execucoes parcial/estavel.json --relatorio-json test-results/cliente.json
```

- **Com `ANTHROPIC_API_KEY`** (no `.env` ou como secret do repositório), quem classifica é o Claude. Ele recebe a mensagem de erro completa, o código do teste, o histórico daquele teste nos outros ambientes e sinais já calculados.
- **Sem a chave**, regras locais fazem a mesma classificação, com confiança mais baixa. Exemplos: falha de rede ou `.env` faltando é problema de ambiente; seletor que não existe mais no Toolshop é teste desatualizado; falha só no ambiente com bugs, passando no estável, é bug no produto; teste que alterna entre passar e falhar é instabilidade.
- Se a IA responder fora do formato ou a chamada falhar, as regras assumem e o motivo fica anotado. O pipeline nunca para por causa da triagem.

## Rodando na sua máquina

```bash
git clone https://github.com/gustavaom7/dispara.git && cd dispara
npm install && npx playwright install chromium
cp .env.example .env          # já vem com as contas públicas do Toolshop

npm run t -- busca                                   # um teste, ambiente e conta padrão
npm run t -- login --ambiente=com-bugs --avatar=admin
npm run t -- --todos --exceto=pedidos --headed       # tudo, vendo o navegador
npx playwright test --project=celular                # só o smoke no Pixel 7
npx playwright show-report                           # relatório da última execução
```

| Ambiente | `--ambiente=` | Site |
| --- | --- | --- |
| Estável (padrão) | `estavel` | practicesoftwaretesting.com |
| Com bugs | `com-bugs` | with-bugs.practicesoftwaretesting.com |
| Sprint 4 | `sprint4` | v4.practicesoftwaretesting.com |

Contas (`--avatar=`): `cliente` (padrão), `cliente-2`, `cliente-3` e `admin`.

> **Sobre as credenciais:** as contas do `.env.example` são públicas, publicadas pelo próprio Toolshop. Mesmo assim, nenhum teste tem e-mail ou senha no código: tudo vem do `.env`. Num sistema de verdade, o `.env` fica só na máquina de cada pessoa e o CI usa secrets.

## Para quem escreve testes

1. Escreva na sua pasta, importando de `fixtures.ts`. Use `conta.email`, `conta.senha`, `pessoaNova()` e `getByTestId`.
2. Marque com `@smoke`, `@regressao` ou `@destrutivo` (cria ou altera dados).
3. `npm run checar -- --pasta <sua-pasta>` para conferir os seletores.
4. `npm run publicar -- --de <sua-pasta> --autor "Seu nome"`, confira os avisos e faça commit de `publicados/`.

O arquivo `exemplo-autor/admin/pedidos.spec.ts` tem um caminho pessoal e um e-mail **de propósito**, para mostrar a limpeza na publicação e a tela de Revisão de segurança.

## Decisões de teste

- **Login com erro usa e-mail inexistente.** Errar a senha de uma conta pública conta como tentativa falha e pode bloquear a conta para todo mundo.
- **Compra como convidado e cadastro com usuário novo.** O Toolshop é compartilhado: os testes que criam dados não dependem do carrinho nem do histórico de ninguém.
- **Asserções relativas, não valores fixos.** O detalhe do produto compara com o preço da listagem, e a ordenação confere a ordem, em vez de esperar preços escritos no teste.
- **Uma nova tentativa só no CI.** Separa instabilidade do site público (marcada como "instável" no site) de falha de verdade.
- **Defeitos esperados no Toolshop público.** A checagem compara [três defeitos catalogados](config/defeitos-esperados.json) com a execução estável. Só conta como detectado quando o controle passa e todas as tentativas em `com-bugs` falham com a assinatura prevista.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run t -- <testes>` | Roda testes (veja acima) |
| `npm run publicar` | Publica a pasta da autora em `publicados/` |
| `npm run sync` | Atualiza `meus-testes/` a partir de `publicados/` |
| `npm run checar` | Confere os seletores contra o mapa do Toolshop (`--atualizar` clona o código atual) |
| `npm run mapear` | Refaz `ref/toolshop-seletores.json` a partir do código do Toolshop |
| `npm run coletar` | Registra o resultado da última execução no histórico |
| `npm run site -- --demo` | Gera o site (com execuções de exemplo quando ainda não há reais) |
| `npm run gerar -- --historia <arquivo.md>` | Gera casos e rascunho com IA (`--simular` usa a gravação) |
| `npm run aprovar -- <id>` | Aprova um rascunho de IA e copia para a pasta da autora |
| `npm run resumo -- <parcial.json>` | Resumo em Markdown de uma execução (usado no GitHub Actions) |
| `npm run triar -- --execucoes <arquivo>` | Diagnostica as falhas de uma execução (Claude ou regras) |
| `npm run lint` | ESLint com as regras do Playwright |
| `npm run checar:rascunhos` | Confere se os rascunhos de IA continuam válidos |
| `npm run tipos` | Typecheck dos testes |
| `npm run test:scripts` | Testes dos scripts do Dispara |

## Publicando no GitHub

1. Crie o repositório e envie o código.
2. Em **Settings → Pages**, escolha **GitHub Actions** como fonte.
3. Na aba **Actions**, rode o workflow **Testes** uma vez. Depois ele roda a cada push e todo dia às 06:17 (Brasília).

O site fica em `https://<usuario>.github.io/dispara/`, com os relatórios do Playwright em `/relatorios/<ambiente>/` e o histórico em `/dados/execucoes.json`.

## Próximos passos

- **Triagem com o trace:** mandar para o Claude também o passo do trace onde o teste quebrou e o screenshot da falha.
- **Login e papéis no site** com Supabase ou login do GitHub.
- **App de apostas próprio** como segundo alvo, para cobrir o domínio de iGaming.
