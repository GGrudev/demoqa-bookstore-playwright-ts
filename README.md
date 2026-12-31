# DemoQA Book Store Test Automation Framework

[![CI](https://github.com/GGrudev/demoqa-bookstore-playwright-ts/actions/workflows/ci.yml/badge.svg)](https://github.com/GGrudev/demoqa-bookstore-playwright-ts/actions/workflows/ci.yml)
[![Regression](https://github.com/GGrudev/demoqa-bookstore-playwright-ts/actions/workflows/regression.yml/badge.svg)](https://github.com/GGrudev/demoqa-bookstore-playwright-ts/actions/workflows/regression.yml)
![Playwright](https://img.shields.io/badge/Playwright-1.65-blue?logo=playwright)
![TypeScript](https://img.shields.io/badge/TypeScript-6.x-blue?logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

Playwright + TypeScript UI and API tests for the [DemoQA Book Store](https://demoqa.com/books).
The [test strategy](docs/test-strategy.md) covers risks, gates, and what is left out.

## How it runs

| Layer   | What it covers                                       | When                       |
| ------- | ---------------------------------------------------- | -------------------------- |
| Offline | Schema strictness, API client errors, user cleanup   | Pull requests, main pushes |
| API     | Account and book-store workflows against DemoQA      | Manual / weekly regression |
| UI      | Login, browse, details, profile, one a11y scan       | Manual / weekly regression |
| Hybrid  | Collection seeded by API, verified in the profile UI | Manual / weekly regression |

- **Pull requests do not call DemoQA.** It is a shared public site, so lint, types, format, and the offline tests are the gate.
- **The regression workflow checks the book catalog first.** If DemoQA does not return a non-empty catalog, the suite does not start.
- **Chromium end-to-end tests run as two shards with one merged report.** The suite is small enough not to need this; it is there to demonstrate the technique.
- **Chromium is the UI gate.** Firefox and WebKit are opt-in (`npm run test:cross-browser`).
- **The accessibility scan** checks the login page against WCAG 2.0 A and AA and fails on critical violations. Third-party ads and the ToolsQA banner are excluded.

## Design decisions

**Mutating tests own their data.** `apiTestUser` creates a unique user and deletes it afterward. If that delete fails, the test is annotated and `globalTeardown` retries.

**Hybrid tests set up through the API, then log in through the UI.** DemoQA invalidates the browser session if API calls happen after login, so the order is fixed:

```typescript
await apiHelpers.addBooksToUser(apiTestUser.userId, apiTestUser.token, [isbn]);
await loginViaUi(page, apiTestUser);
await profilePage.goToProfile();
```

**A static user is only for read-only checks.** The `setup` project logs it in once and saves `storageState` for the `authenticated` project. Its password is not stored in the repo.

**Contract checks are strict, setup is loose.** API specs use `z.strictObject`, so an added field fails. Fixtures use `z.looseObject` and read only the identifiers they need, so the same field cannot break every UI test.

## Layout

```text
components/          Shared UI (Header, BooksTable, ConfirmDialog)
config/              URLs, credentials, timeouts, test data
fixtures/            Page objects, ApiHelpers, per-test user lifecycle
pages/               Page workflows that compose those components
schemas/             Zod request/response contracts
reporters/           Adds category counts and case numbers to the HTML report
tests/offline/       Tests with no DemoQA traffic and no browser
tests/api/           Live API contract and workflow tests
tests/e2e/           UI and hybrid UI/API tests
utils/               API client, auth, cleanup, diagnostics
.github/workflows/   PR quality gate + scheduled/manual regression
```

## Setup

Requires Node.js 24 or newer (CI runs Node 24).

```bash
git clone https://github.com/GGrudev/demoqa-bookstore-playwright-ts.git
cd demoqa-bookstore-playwright-ts
npm install
npx playwright install chromium
cp .env.example .env   # required for local smoke, e2e, and authenticated runs
```

Offline and API-only runs do not need credentials. UI smoke, e2e, and authenticated suites need `DEMOQA_USERNAME` and `DEMOQA_PASSWORD` in `.env` locally, and as repository secrets in CI. There is no default account in the repo.

## Commands

```bash
npm test              # offline + API + Chromium UI + authenticated
npm run test:offline  # no network, no browser, no credentials
npm run test:api
npm run test:e2e
npm run test:e2e:shard:1   # first half of Chromium + authenticated
npm run test:e2e:shard:2   # second half
npm run test:smoke
npm run lint
npm run typecheck
```

HTML report: `npm run test:report`. The report groups tests by category. Each category shows how many cases passed, failed, and were flaky, and lists failed cases first, then flaky, then passed. Cases are numbered from 1 in that order. Failed CI runs upload the report, JUnit, and traces. The merged end-to-end report is the `playwright-report-e2e-merged` artifact.

To merge two local shards, set `PLAYWRIGHT_BLOB_REPORT=1`, copy each `blob-report/*.zip` into `all-blob-reports/` before the next shard starts (a new run clears `blob-report/`), then run `npm run test:report:merge`.

## Known DemoQA limitations

- **reCAPTCHA** blocks UI registration submit. `RegisterPage` covers navigation and form visibility; users are created through the API.
- **"Delete All Books"** clears the collection server-side but does not re-render the table, so the test reloads before asserting. Deleting a single book does re-render.
- **Ads and an upstream banner** are third-party markup. The a11y scan excludes those regions rather than disabling rules.
- The site can be slow or reset. Isolated users and the offline PR gate keep that from becoming the pipeline's problem.

## License

MIT
