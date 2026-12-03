# Dispara walkthrough

[Back to the README](../README.md) · [Open the live catalog](https://gustavaom7.github.io/dispara/)

This walkthrough follows a test draft from a user story to human review, then shows how to investigate a real failure from the published suite.

## 1. Replay the Favorites draft

Use a fresh checkout with Node.js 22 and npm. The replay uses the checked-in model responses and writes to the local `rascunhos-ia/favoritos/` directory. It requires no browser installation or AI API key.

```sh
git clone https://github.com/gustavaom7/dispara.git
cd dispara
npm ci
npm run gerar -- --historia historias/favoritos.md --simular
```

The first attempt includes `waitForTimeout` and the unknown selector `add-to-favourites`. Both are rejected. The second attempt passes validation and the generator reports `status corrigido` (corrected). Compare the [user story](../historias/favoritos.md), the [recorded responses](../historias/favoritos.gravacao.json), and the resulting [test cases](../rascunhos-ia/favoritos/casos.md). The [status file](../rascunhos-ia/favoritos/status.json) records the checks and the draft's review state.

## 2. Review and approve locally

Read `rascunhos-ia/favoritos/casos.md` and `rascunhos-ia/favoritos/favoritos.spec.ts`. Check whether the assertions capture the behavior in the story. The generator's checks cover structure, selectors, and test conventions. The reviewer decides whether the scenarios and assertions cover the risks in the story.

```sh
npm run aprovar -- favoritos --autor "Demo reviewer"
```

Approval revalidates the spec, copies it to the authoring tree under `exemplo-autor/`, and records the reviewer in `rascunhos-ia/favoritos/status.json`. Publication is a separate action. The walkthrough ends with local approval, so the shared catalog stays as it was.

## 3. Investigate a real CI failure

Open the [stable customer job from November 29, 2026](https://github.com/gustavaom7/dispara/actions/runs/46292070635/job/141437974739). In **Roda o catálogo com a conta Cliente**, search for `adiciona 2 unidades ao carrinho`. The mobile cart smoke timed out during a click, and the job reported four failed tests. A [later scheduled run](https://github.com/gustavaom7/dispara/actions/runs/46828532528) passed in the stable environment at the same commit. The two runs show intermittent behavior. The timeout alone leaves its cause open.

For current results, open **Execuções** in the [live catalog](https://gustavaom7.github.io/dispara/) or go directly to the [stable customer report](https://gustavaom7.github.io/dispara/relatorios/estavel/cliente/). For a failed test, compare its device, environment, and retry history. Open its Playwright trace when available, then check the action and network response at the point of failure. Dispara's triage provides a diagnosis, supporting observations, and a suggested next step for the reviewer.
