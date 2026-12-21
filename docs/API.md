# CyberTrace REST API Reference

Base URL: `http://localhost:5000/api` (development)

All JSON responses follow a consistent envelope:

```json
{
  "success": true,
  "data": { ... }
}
```

Error responses:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation",
    "details": []
  }
}
```

State-changing cookie-authenticated requests (`POST`, `PATCH`, `PUT`, `DELETE`) require the `X-CSRF-Token` header matching the `ct_csrf` cookie.

---

## Health

- `GET /api/health` — Returns `{ service, status, database, timestamp }`.

## Authentication

- `POST /api/auth/register` — Public registration (always creates `investigator`). Body: `{ name, email, password }`.
- `POST /api/auth/login` — Body: `{ email, password }`. Sets `ct_session` (HTTP-only) and `ct_csrf` cookies.
- `POST /api/auth/logout` — Clears session cookies and records `USER_LOGOUT`.
- `GET /api/auth/me` — Returns current authenticated user profile and CSRF token.

## Incidents

- `GET /api/incidents` — Query params: `search`, `status`, `severity`, `category`, `archived`, `sortBy`, `sortOrder`, `page`, `limit`.
- `POST /api/incidents` — Create incident. Auto-assigns `INC-YYYY-XXXX`.
- `GET /api/incidents/:id` — Retrieve incident (object-level access checked).
- `PATCH /api/incidents/:id` — Update editable fields on non-archived incident.
- `PATCH /api/incidents/:id/status` — Enforce workflow transitions (`Open → Investigating → Contained → Resolved → Closed`).
- `PATCH /api/incidents/:id/assign` — **Admin only.** Body: `{ investigatorId: string | null }`.
- `PATCH /api/incidents/:id/archive` — **Admin only.** Marks incident read-only/archived.

## Evidence

- `GET /api/evidence` — Search/filter accessible evidence (`search`, `verificationStatus`, `incidentId`, `page`, `limit`).
- `POST /api/incidents/:id/evidence` — Multipart upload (`file`, `title`, `description`, `collectionDate`). Generates SHA-256 and stores in GridFS.
- `GET /api/evidence/:id` — Inspect metadata (logs `EVIDENCE_ACCESSED`).
- `GET /api/evidence/:id/download` — Streams file with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` (logs `EVIDENCE_DOWNLOADED`).
- `POST /api/evidence/:id/verify` — Recalculates SHA-256 from GridFS bytes and updates `verificationStatus` (`verified` | `mismatch` | `missing`).

## Investigation Notes

- `GET /api/incidents/:id/notes` — List chronological append-only notes.
- `POST /api/incidents/:id/notes` — Body: `{ content }`.

## Audit Logs

- `GET /api/audit-logs` — List paginated audit events (`search`, `action`, `entityType`, `page`, `limit`).
- `GET /api/incidents/:id/activity` — Chronological timeline for a specific incident.

## Dashboard

- `GET /api/dashboard/stats` — Summary counts, severity/status distributions, recent incidents, recent activity.
- `GET /api/dashboard/trends?days=14` — Daily incident creation and critical counts (7–90 days).

## Reports

- `GET /api/reports/summary` — Totals, severity/status/category breakdowns, activity summary, evidence inventory.
- `GET /api/reports/export` — Downloads formula-injection-protected CSV of authorized active incidents.

## Administration (Admin Only)

- `GET /api/users` — List all registered users (password hashes excluded).
- `GET /api/users/investigators` — List active users eligible for incident assignment.
- `PATCH /api/users/:id/role` — Body: `{ role: 'investigator' | 'administrator' }`. Blocks self-demotion.
- `PATCH /api/users/:id/status` — Body: `{ status: 'active' | 'inactive' }`. Blocks self-deactivation.
