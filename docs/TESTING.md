# Testing Guide & Status

## Automated Test Suites

### Backend (`server/src/tests/`)
Uses **Vitest**, **Supertest**, and **mongodb-memory-server** (isolated ephemeral MongoDB instance — never touches production data).

- `auth.test.js`
  - Registration forces `investigator` role (blocks privilege escalation) and hides `passwordHash`
  - Rejects duplicate email (`409`)
  - Rejects invalid login (`401`)
  - Logs in and fetches `/api/auth/me`
  - Blocks unauthenticated access (`401`)
  - Blocks investigator from `/api/users` (`403`)
  - Allows seeded administrator to list users (`200`)
- `incidents-evidence.test.js`
  - Incident creation with `INC-YYYY-XXXX` auto-generation and invalid payload rejection (`400`)
  - Workflow validation (`Open → Closed` rejected, `Open → Investigating` accepted, `Investigating → Closed` rejected leaving stored status unchanged)
  - Strict `detectionDate` validation (accepts valid `YYYY-MM-DD`, leap year, UTC/offset ISO timestamps; rejects malformed strings and impossible calendar dates on `POST` and `PATCH`)
  - Audit log creation (`INCIDENT_CREATED`, `INCIDENT_STATUS_CHANGED`)
  - Cross-user object-level authorization / IDOR prevention (`403`) for investigators and full read visibility (`200`) for authenticated administrators
  - Evidence upload rejects disallowed `.sh` extension (`400`)
  - Evidence upload accepts `.log`, stores in GridFS, calculates SHA-256
  - Integrity verification returns `verified`, then detects tampered GridFS bytes as `mismatch`
  - CSRF enforcement blocks cookie-authenticated mutation missing `X-CSRF-Token` (`403`)
  - Investigator dashboard stats, trends, evidence, audit logs, reports, and CSV export regression test (verifying `mongoose.trusted` `$in` handling with `sanitizeFilter: true`)
  - `/api/health` returns connected status

### Frontend (`client/src/tests/`)
Uses **Vitest**, **React Testing Library**, and **jsdom**.

- `authPages.test.jsx`: Login empty-field validation; registration password strength & confirmation validation.
- `dashboardPage.test.jsx`: Trend range buttons (`7d`/`14d`/`30d`) `aria-pressed` and accessible labels; Status Distribution `EmptyState` for empty array and all-zero counts; `BarChart` rendering when non-zero data exists.
- `routingAndComponents.test.jsx`: `ProtectedRoute` redirect for unauthenticated users and investigators on admin routes; badge rendering (`Critical`, `Investigating`, `Hash Verified`, `Hash Mismatch`).

## Commands

```bash
npm run lint
npm run test
npm run build
```

## Verified Results

Executed on **2026-12-21** with **Node.js `v26.15.1`** and **npm `11.21.3`**:

| Check | Command | Result |
| --- | --- | --- |
| Backend Lint | `npm run lint --prefix server` | **PASS** (0 errors, 0 warnings) |
| Frontend Lint | `npm run lint --prefix client` | **PASS** (0 errors, 0 warnings) |
| Backend Tests | `npm.cmd run test --prefix server` | **PASS** — 2 test files, **16/16 tests passed** (incl. `detectionDate`, admin access, `Investigating → Closed`, and `sanitizeFilter` / `INVALID_ID` regression tests, `17.56s`) |
| Frontend Tests | `npm.cmd run test --prefix client` | **PASS** — 3 test files, **9/9 tests passed** (`5.34s`, zero warnings) |
| Production Build | `npm.cmd run build --prefix client` | **PASS** — built in `23.01s` (`dist/index.html` `0.86 kB`, `28.58 kB` CSS, `781.66 kB` JS) |
| Client Prod Audit | `npm audit --prefix client --omit=dev` | **0 vulnerabilities** |
| Server Prod Audit | `npm audit --prefix server --omit=dev` | Upgraded `multer` to `2.x`; remaining advisories require breaking major bumps (`mongoose@9`, `zod@4`) |

### Backend Test Output Summary
- `src/tests/incidents-evidence.test.js` — 9/9 passed (workflow transitions, IDOR & admin access, `detectionDate` validation, GridFS SHA-256 + tamper detection, CSRF, investigator dashboard/evidence/audit/reports regression)
- `src/tests/auth.test.js` — 7/7 passed

### Frontend Test Output Summary
- `src/tests/routingAndComponents.test.jsx` — 3/3 passed
- `src/tests/dashboardPage.test.jsx` — 4/4 passed
- `src/tests/authPages.test.jsx` — 2/2 passed

### Note on Chunk Size Warning
Vite reports a non-fatal chunk size warning (`> 500 kB`) on the main JS bundle due to Recharts; code-splitting with dynamic imports is a recommended future optimization.
