# Test Strategy

The goal is fast feedback on the framework and clear evidence about DemoQA, a shared
public site with no access to its source, database, or deployments. The
[README](../README.md) describes the layers, data isolation, and commands.

## Quality risks

| Risk                                   | Potential impact                                        | Primary coverage                                |
| -------------------------------------- | ------------------------------------------------------- | ----------------------------------------------- |
| Authentication or session failure      | Users cannot reach protected profile features           | Account API, login UI, authenticated project    |
| Incorrect catalog data or navigation   | Users cannot discover or open books                     | Book Store API and browser tests                |
| Collection mutation failure            | Books are added, replaced, or deleted incorrectly       | API workflows and hybrid API/UI tests           |
| API contract drift                     | Setup code or assertions consume an unexpected response | Live API tests with strict Zod schemas          |
| Shared test-data collision             | Parallel tests affect another user's state              | Per-test API users and cleanup                  |
| Third-party or environment instability | Ads, latency, or outages create false alarms            | Offline PR gate, catalog check, retries, traces |

## When tests run

| Trigger                  | Checks                                             | Calls DemoQA |
| ------------------------ | -------------------------------------------------- | ------------ |
| Pull request / push      | Lint, typecheck, formatting, offline project       | No           |
| Manual API run           | Quality checks, catalog check, API project         | Yes          |
| Manual smoke run         | Quality checks, catalog check, API and UI smoke    | Yes          |
| Weekly regression        | Quality checks, catalog check, API, two E2E shards | Yes          |
| Manual cross-browser run | Quality checks, catalog check, Firefox and WebKit  | Yes          |

A change can merge when the pull request checks pass. DemoQA being available is not
a requirement.

The catalog check is one `GET /BookStore/v1/Books` that must return a non-empty
`books` array. `curl` retries once after a timeout or a transient HTTP error; an
empty catalog fails immediately.

A test that passes only on a retry is marked flaky. It does not fail the run, but it
should be reviewed.

The HTML report groups tests by the top-level `test.describe` title. Each category
shows how many cases passed, failed, and were flaky. Cases are ordered failed,
then flaky, then passed, and numbered from 1.

Tests rely on known ISBNs and titles, so a catalog reset can break them.

## Failure classification

Classify a failure before changing a test. Do not weaken an assertion just to make an
external failure pass.

| Classification           | Examples                                            | Response                                            |
| ------------------------ | --------------------------------------------------- | --------------------------------------------------- |
| Product/API defect       | Wrong response, failed mutation, broken UI behavior | Keep the evidence and report it                     |
| Test defect              | Wrong locator, race condition, weak assertion       | Fix the test                                        |
| Environment/data issue   | DemoQA outage, catalog reset, expired static user   | Restore prerequisites or rerun when healthy         |
| Third-party interference | Ad overlay or upstream banner violation             | Exclude narrowly                                    |
| Contract drift           | Added, removed, or retyped API field                | Decide whether the contract or setup schema changes |

## Not covered

- UI registration submission, because reCAPTCHA blocks automation
- Database validation and production monitoring
- Load, stress, or endurance testing
- Visual regression and mobile devices
- Full accessibility certification and security testing
