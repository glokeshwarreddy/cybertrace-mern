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

_Update this section with actual command output once Node.js runtime is installed and `npm run lint && npm run test && npm run build` have been executed._
