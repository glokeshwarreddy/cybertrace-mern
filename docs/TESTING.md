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
  - Workflow validation (`Open → Closed` rejected, `Open → Investigating` accepted)
  - Audit log creation (`INCIDENT_CREATED`, `INCIDENT_STATUS_CHANGED`)
  - Cross-user object-level authorization / IDOR prevention (`403`)
  - Evidence upload rejects disallowed `.sh` extension (`400`)
  - Evidence upload accepts `.log`, stores in GridFS, calculates SHA-256
  - Integrity verification returns `verified`, then detects tampered GridFS bytes as `mismatch`
  - CSRF enforcement blocks cookie-authenticated mutation missing `X-CSRF-Token` (`403`)
  - `/api/health` returns connected status

### Frontend (`client/src/tests/`)
Uses **Vitest**, **React Testing Library**, and **jsdom**.

- `authPages.test.jsx`: Login empty-field validation; registration password strength & confirmation validation.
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
| Backend Tests | `npm run test --prefix server` | **PASS** — 2 test files, **13/13 tests passed** (incl. `sanitizeFilter` / `INVALID_ID` regression test, `27.13s`) |
| Frontend Tests | `npm run test --prefix client` | **PASS** — 2 test files, **5/5 tests passed** (`12.22s`) |
| Production Build | `npm run build --prefix client` | **PASS** — built in `10.14s` (`dist/index.html`, `28.58 kB` CSS, `781.39 kB` JS) |
| Client Prod Audit | `npm audit --prefix client --omit=dev` | **0 vulnerabilities** |
| Server Prod Audit | `npm audit --prefix server --omit=dev` | Upgraded `multer` to `2.x`; remaining advisories require breaking major bumps (`mongoose@9`, `zod@4`) |

### Backend Test Output Summary
- `src/tests/incidents-evidence.test.js` — 6/6 passed (incl. investigator dashboard, trends, evidence, audit logs, reports, and CSV export regression test)
- `src/tests/auth.test.js` — 7/7 passed

### Frontend Test Output Summary
- `src/tests/routingAndComponents.test.jsx` — 3/3 passed
- `src/tests/authPages.test.jsx` — 2/2 passed

### Note on Chunk Size Warning
Vite reports a non-fatal chunk size warning (`> 500 kB`) on the main JS bundle due to Recharts; code-splitting with dynamic imports is a recommended future optimization.
