# SpecMine Engineering Audit

**Audit date:** 2026-11-19
**Scope:** Frontend, Express API, PostgreSQL access, migrations, deployment configuration, tests, dependencies, and browser behavior.
**Data handling:** No production database, deployment setting, or production record was accessed or changed. Disposable integration data was kept under `.tmp-pglite` and is removed after verification.

## Executive status

The implementation is **verified locally across API, database-compatible integration, and four browser projects**, but it is **not fully production-cleared**. Database-backed behavior and query plans ran using PGlite 0.5.16 (PostgreSQL 18.6 WASM) via the PostgreSQL wire protocol. This provides real SQL and application integration coverage, but it is not a native PostgreSQL service and does not model production storage, network, load, or Supabase configuration. Deployed service checks remain unperformed because no production target/access was authorized.

No Critical or High vulnerability was verified in source review or prior dependency-audit results. This turn retried npm audits for root, backend, and frontend; all three advisory requests failed to reach the registry. Therefore a current advisory result is **unknown**, not clean. No production records/settings were modified. No commit was created.

## Findings and status

| ID | Severity | Status | Evidence / impact | Recommended action |
|---|---|---|---|---|
| SEC-01 | High (historical) | Fixed | PostgreSQL TLS now verifies certificates when `PG_SSL=true`; explicit TLS cannot silently downgrade. Optional CA support exists. | Keep TLS verification enabled in production and provide a trusted CA if needed. |
| DEP-01 | Critical/High (historical) | Fixed in prior review; current check unavailable | Prior root/backend/frontend audits reported zero advisories. Current 2026-11-19 retries failed at `registry.npmjs.org` for all workspaces. | Retry audits from a network with registry advisory access before release. |
| AUTH-01 | Medium | Partially fixed | New client uses an HttpOnly cookie and cookie-only login response; legacy Bearer response remains for compatibility. | Plan legacy response/session retirement after migration. |
| AUTH-02 | Medium | Open | Cross-site cookie mode uses `SameSite=None; Secure; Partitioned`; privacy controls can still block or partition cookies in real deployed cross-site contexts. Local loopback tests do not verify deployed cross-site behavior. | Prefer same-site custom domains or same-origin routing and verify deployed browser behavior. |
| SEC-02 | Medium | Partially fixed | Rate limiting is bounded and per-process; limits do not coordinate across API instances. | Use a shared store only if the target deployment is multi-instance or measured traffic requires it. |
| DB-01 | Medium | Partially fixed | Numbered SQL migrations are present, but no applied-version ledger exists; backend startup also performs idempotent schema setup. | Apply reviewed migrations explicitly and consider a version ledger before automated rollouts. |
| DB-02 | Medium | Fixed and verified locally | Catalog replacement formerly used `TRUNCATE`, which conflicts with the favorites FK. It now uses transactional `DELETE`; the default JSON seed path was corrected. PGlite tests verified valid replacement, rollback on duplicate IDs, and favorite cascade behavior. | Reverify on the supported native PostgreSQL/Supabase version before release. |
| AUTH-03 | Low | Fixed and tested | Protected `/me` responses could be cached and return 304, confusing session refresh. Auth middleware now sets `Cache-Control: no-store`; browser reload verified session persistence. | Keep authenticated responses non-cacheable. |
| AUTH-04 | Medium | Fixed and tested | Session reads previously shared the strict login mutation rate-limit bucket. `/me` now has its own 120/min bucket; login mutations retain 20/15 min. Backend test verifies 25 session reads and the 21st login receives 429. | Revisit limits from production traffic and proxy topology. |
| UI-01 | Low | Open | Comparison picker fetches at most its first 100 devices; catalog pagination itself works. | Add picker paging if usage shows the cap impedes discovery. |
| UI-02 | Medium (historical) | Fixed | Detail request failures now show retryable errors and only 404 maps to missing device. | Retain coverage for failed requests. |
| API-01 | Low (historical) | Fixed | Request logs omit query strings, reducing exposure of search/filter terms. | Keep query values out of logs. |
| API-02 | Low | Open, measured | `%substring%` ILIKE uses sequential scans on the 966-row dataset. Current measurements do not establish a scale problem. | Revisit trigram/full-text indexing only after representative larger-data measurements. |
| UI-03 | Low | Partially fixed | Filter labels now associate with controls; E2E checks label associations. Specification completeness semantics and assistive-technology behavior were not exhaustively checked. | Clarify completeness denominator and run keyboard/screen-reader or automated accessibility checks. |

## Phase 1 — Disposable database integration

No Docker/Podman or native local PostgreSQL service was available. With authorization to obtain local test tooling, a temporary PGlite engine was set up only under `.tmp-pglite`; it listened on loopback at port 55432 through a PostgreSQL wire-protocol server. `backend/.env` pointed at remote Supabase and was not used for this run.

Verified against a fresh PGlite database:

- Applied `001_initial_schema.sql` and `002_reconcile_legacy_device_schema.sql`; initialized application schema and seeded **966 catalog rows** from the repository JSON.
- Verified unique email, user/device foreign keys, favorites composite key, and cascade deletion constraints.
- Exercised real API health, pagination, search, combined filters, empty results, invalid page input, registration, HttpOnly session refresh, favorites, saved comparisons, and owner isolation.
- Verified password change/session revocation behavior and transactional seed replacement rollback when duplicate IDs violate the unique constraint. A valid replacement succeeded, favorite rows cascaded as defined, then canonical seed data was restored.
- Tested migration 002 against a legacy-shaped fixture and an induced failure. The failed migration was rolled back; after correcting the fixture, reapplication succeeded.
- `npm run seed --prefix backend` was invoked without the explicit replacement confirmation and refused before replacing the catalog, as intended.

**Limit:** this is actual PostgreSQL engine SQL through PGlite, but not a native server or deployed database. Production Supabase was not contacted.

## Phase 2 — Database performance baseline

Measured `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` plans on PGlite 0.5.16 / PostgreSQL 18.6 WASM with 966 catalog rows. Detailed plans and method are in [DATABASE_PERFORMANCE.md](DATABASE_PERFORMANCE.md).

| Query shape | Observed result | Execution time | Plan |
|---|---:|---:|---|
| Phone count, 951 matching | count | 1.120 ms | sequential scan, 966 rows |
| Phone page 1, limit 24 | 24 rows | 1.300 ms | sequential scan + top-N heapsort, 66 KB |
| Phone page at offset 912 | 24 rows | 2.342 ms | sequential scan + sort, 964 KB |
| Combined phone filters | 37 matches / 24 page rows | 0.914 / 2.220 ms | sequential scans |
| Samsung substring search | 92 matches / 24 page rows | 1.096 / 1.085 ms | sequential scans; B-tree does not accelerate `%...%` |
| Two-ID comparison lookup | 2 rows | 0.038 ms | primary-key index |
| Favorite/device join | 1 row | 0.082 ms | favorites and device primary-key indexes |
| Saved comparisons, 13 rows in fixture | 1 result | 0.042 ms | sequential scan + sort |

An equality brand/order probe used `idx_devices_catalog_search` with an index-only scan, returning 24 rows in 0.072 ms. These are engine measurements on a small dataset, not production latency/capacity baselines. No cache or index change was made because these measurements show no demonstrated need.

## Phase 3 — Browser integration

Playwright exercised the production-built frontend against the local API and PGlite database, without mocked API responses. Final run: **4 passed** across Chromium desktop, Chromium mobile emulation (iPhone 13 descriptor), Firefox desktop, and WebKit desktop.

Coverage included registration, HttpOnly cookie attributes and session persistence after reload, real search/filter URL state, accessible form labels, catalog batch loading, favorites, saved comparisons, comparison URL restoration, and responsive horizontal-overflow checks. Assertions found no page errors or failed API requests. The console's expected pre-login 401 was present in Chromium/WebKit. External phone-image host requests were blocked/aborted in the environment. An expected aborted fetch during navigation was fixed to avoid a spurious console error in Firefox. WebKit can fetch multiple batches while the intersection sentinel stays visible; the test checks at least one batch of progress rather than exactly one.

**Limit:** viewport/layout checks are narrow, mobile emulation used Chromium rather than mobile Safari, and no axe, keyboard-only, screen-reader, or full supported-browser/version matrix was run. The checks establish no observed errors in these scenarios, not full accessibility certification.

## Phase 4 — Security and dependency checks

- Source review: no verified Critical or High issue in authentication, owner-scoped library SQL, parameterized filters, sort allowlist, cookie/session handling, Origin checks, or generic production error responses.
- The full npm audit was retried at root, `backend`, and `frontend`; each failed because the npm advisory endpoint request to `registry.npmjs.org` returned an error. These results are **inconclusive**. Prior verified audits on 2026-11-18 reported zero advisories for each workspace.
- Static review confirms CORS uses an origin allowlist, cookie-authenticated mutations validate Origin, passwords use scrypt, sessions are database-backed and revocable, and error responses do not expose stack traces. Process-local rate-limit topology and third-party cookie behavior remain deployment-dependent.

## Phase 5 — Deployment verification

**Not run.** No deployed frontend/backend target, production credentials, or explicit authorization to contact deployed services was provided. Production health, API connectivity, cross-site cookies, deployed CORS, database connectivity, and migration compatibility are therefore unverified. No deployment configuration was changed.

## Final verification

- Backend: **40 passed, 0 failed**.
- Frontend: **17 passed, 0 failed**.
- Lint: **passed**.
- Playwright real integration: **4 passed** (Chromium desktop/mobile, Firefox, WebKit).
- Browser page errors / failed API requests in passing run: **0 / 0**.
- Production build: passed in the final default environment with no local API URL baked into the bundle (Vite 7.3.8, 132 modules).
- npm advisory audits: **inconclusive this run**; registry requests failed for root/backend/frontend.
- Deployment: **not verified**.
- Changes are uncommitted; no production data or settings were changed.

## Readiness and remaining limitations

SpecMine has strong local implementation and browser/database-compatible verification, but is **not fully release-cleared** until the supported native PostgreSQL/Supabase environment and deployed frontend/backend are verified. Before release:

1. Run migrations and database integration checks against the supported native PostgreSQL version in a disposable environment, then verify Supabase-specific compatibility.
2. Obtain fresh npm advisory results when registry access is available.
3. Verify production health, API origin/CORS, database connectivity, migration compatibility, and cookie persistence against the authorized deployment.
4. Complete keyboard and assistive-technology accessibility review, plus mobile Safari/version coverage if those browsers are supported.
5. Reassess in-memory rate limiting if production runs multiple instances.

## Changes implemented in this verification

- Fixed catalog seed replacement to use transactional `DELETE` rather than FK-blocked `TRUNCATE`; corrected the default seed file path.
- Added no-store caching headers for authenticated responses.
- Separated auth session refresh rate limits from credential mutation rate limits, with regression coverage.
- Associated catalog filter labels with their input controls and provided a SearchBar accessible name.
- Added real API/browser Playwright coverage for Chromium, Firefox, WebKit, and mobile emulation.
- Suppressed only expected AbortError logging during compare page teardown.
- Added reproducible query-plan measurements in `DATABASE_PERFORMANCE.md`.

## Previously relevant commits

- `27632d6` verify PostgreSQL TLS certificates
- `bb2225e` bound in-memory rate-limit buckets
- `45c356e` set production mode in Render blueprint
- `caff1ec` handle device detail request failures
- `d0cbffb` add frontend content security policy
- `aab448a` cap catalog pagination offset
- `e000d89` cover API database health failures
- `72b27e0` verify library authorization boundaries
- `7799a50` update vulnerable dependency trees
- `25f9b1d` support HttpOnly session cookies in the API
- `7e8bf0a` move frontend auth to HttpOnly cookies
