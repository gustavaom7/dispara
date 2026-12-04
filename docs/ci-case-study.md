# A pull-request smoke test the team can trust

Dispara lets a QA or product teammate run a published Playwright test from a shared catalog. Its pull-request checks originally ran against the public Toolshop, where the application, test accounts, and seeded data are shared with other users. On November 29, 2026, four cases failed in the stable customer job, including a mobile cart timeout. A December 2 run on the same Dispara commit passed. The run history showed intermittent behavior. The timeout alone left its cause open. [November 29 run](https://github.com/gustavaom7/dispara/actions/runs/46292070635/job/141437974739) · [December 2 run](https://github.com/gustavaom7/dispara/actions/runs/46828532528)

## The decision

- **Require a small local smoke before merge.** Start with the published search spec in Chromium desktop and mobile. The smoke now also checks the cart journey that timed out in the public run. Start the Toolshop commit recorded in the selector map, seed a fresh database, and use zero Playwright retries. GitHub requires both the smoke and the script checks on `main`. [Workflow](../.github/workflows/testes.yml) · [Branch rule](https://github.com/gustavaom7/dispara/rules/28654883)
- **Keep the broader public runs.** They still exercise UI, API, and accessibility against the public Toolshop on `main`, on a schedule, and on demand. The defect comparison checks whether the same case passed on stable and failed with the expected signature in every `com-bugs` attempt. An unrelated error or a missing result leaves the detection inconclusive. [Expected defects](../config/defeitos-esperados.json)

## Baseline measurements

| Measure | Observed on December 3, 2026 | Evidence |
| --- | --- | --- |
| Local smoke | 3 of 3 passed on the first attempt. The Playwright session took 15 s and the full job, including setup, took 4 min 34 s. | [PR smoke job](https://github.com/gustavaom7/dispara/actions/runs/47103994700/job/144245186467) |
| Public stable customer suite | 1 case passed only after retry. The same run had 27 first-attempt passes and 3 skipped cases. | [Stable customer job](https://github.com/gustavaom7/dispara/actions/runs/47103991371/job/144245305449) |
| Expected defects | 3 of 3 detected. The cases covered product ID types, a missing product's HTTP status, and an accessible name on a login button. | [Comparison job](https://github.com/gustavaom7/dispara/actions/runs/47103991371/job/144250929211) |

The local smoke checks search and verifies that two units reach the cart and the line total matches the unit price. The same job checks the products API for pagination, lookup, search, and the expected `404` for a missing product. These API cases make it possible to inspect a product contract failure separately from a browser failure. The desktop guest checkout uses the local postcode lookup, submits a test order, and checks the invoice number. That case writes only to the database that the runner seeded for the job. Track the full job time alongside the browser session time when changing CI, and use public retry counts and the defect comparison to check how the broader suite behaves over time. The figures above are a dated baseline from individual runs.

The workflow caches the built API and Nginx images for the exact Toolshop revision and runner platform. Every smoke still starts fresh containers and recreates the database. With an empty cache, the runner builds the images from the pinned checkout. [Workflow](../.github/workflows/testes.yml)

In two runs of the same commit, the cold smoke took 5 min 02 s and the cached smoke took 2 min 20 s. All three cases in that baseline passed in both runs. [Cold job](https://github.com/gustavaom7/dispara/actions/runs/47129512482/job/144335619631) · [Cached job](https://github.com/gustavaom7/dispara/actions/runs/47129512482/job/144339608941)

The public stable checkout returned HTTP `422` when a manually entered city differed from Toolshop’s postcode response. The published scenario now uses the postcode lookup in both the stable and local environments and waits for the address fields to match the response before submitting the test invoice. [Failing public job](https://github.com/gustavaom7/dispara/actions/runs/47223777702/job/144673096874) · [Checkout page object](../paginas/checkout.ts)
