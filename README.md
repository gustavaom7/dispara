# Dispara

[Português](README.pt-BR.md)

**A self-service Playwright test catalog for QA and product teams.** Test authors publish reviewed specs. Teammates pick an environment and a test account in the catalog, copy a command, and run the test locally. GitHub Actions runs the same published specs and shares the reports with the team.

[Open the English catalog overview](https://gustavaom7.github.io/dispara/#overview) · [Walk through the demo](docs/demo.md) · [Read the QA case study](docs/ci-case-study.md) · [View the latest Playwright report](https://gustavaom7.github.io/dispara/relatorios/estavel/cliente/)

```sh
# From the repository root with Node.js 22 and npm. No AI API key needed.
npm ci
npm run gerar -- --historia historias/favoritos.md --simular
```

The recorded Favorites example generates a draft, catches a selector that does not exist and a fixed wait, then validates the revised draft for human review.

## How it works

1. **Author and review.** Write a Playwright spec or start from an AI-generated draft. The generator validates the draft against the versioned selector map and the project's test conventions. A reviewer checks the behavior before approving it.
2. **Publish and run.** Publishing creates a versioned catalog and scrubs sensitive values from specs. Sync updates untouched local copies and puts incoming versions of locally edited tests in `.novidades/`. Teammates can choose what to run from the catalog and share a direct link to the Run, Code, or History tab of a published test. [Publish script](scripts/publicar.mjs) · [Sync script](scripts/sincronizar.mjs)
3. **Read the evidence.** GitHub Actions runs UI, API, accessibility, and mobile smoke coverage against [Toolshop](https://practicesoftwaretesting.com). The catalog shows execution history and triage. The GitHub Actions summary links each test directly to its history in the catalog. Triage uses Claude when configured and falls back to local rules. [CI workflow](.github/workflows/testes.yml)

## Test design

- **Isolation.** Playwright fixtures and page objects give specs a shared setup. Guest checkout and unique registration data reduce dependence on shared accounts and existing records. [Fixtures](fixtures.ts) · [Checkout scenarios](exemplo-autor/checkout/)
- **Layered checks.** The suite covers browser journeys, API behavior, axe accessibility checks, and a Chromium mobile project for UI smoke tests. [Example specs](exemplo-autor/) · [Playwright configuration](playwright.config.ts)
- **CI signal.** Pull requests run script checks and a smoke covering search and cart totals in desktop and mobile Chromium, plus the product API contract and a desktop guest checkout that creates an invoice in the local database. The smoke uses a fresh database and the Toolshop commit recorded in the selector map. The smoke runs without retries. The public suites run on `main`, on a schedule, and on demand. A separate public check compares three tracked defects with the stable run. A defect counts as detected when the stable case passes and every attempt in `com-bugs` fails with the expected signature. [Tracked defects](config/defeitos-esperados.json) · [CI workflow](.github/workflows/testes.yml)

The same required CI job checks the English catalog overview at desktop and mobile widths. It verifies keyboard navigation, focus, and WCAG A/AA rules with axe. It also checks that copy uses the selected environment and account, remembers those selections, and offers a manual copy dialog when clipboard access is denied. Run these checks with `npm run test:site` after installing Chromium.

## Run a catalog test locally

```sh
npx playwright install chromium
cp .env.example .env
npm run t -- busca
npx playwright show-report
```

The `busca` spec exercises product search on the public stable Toolshop. `.env.example` contains public demo credentials. See the [Portuguese operator guide](README.pt-BR.md) for environment and account options, authoring, and deployment.
