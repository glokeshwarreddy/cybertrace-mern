# Security Considerations

## Controls Implemented

| Control | Implementation |
| --- | --- |
| Password Hashing | `bcryptjs` with 12 salt rounds; `passwordHash` has `select: false` in Mongoose and is stripped by `toSafeJSON()`. |
| Session Auth | Signed JWT stored in HTTP-only cookie (`ct_session`), `SameSite=Lax` (dev) / configurable `None` + `Secure` (prod). |
| CSRF Protection | Double-submit cookie pattern (`ct_csrf` + `X-CSRF-Token` header) using `crypto.timingSafeEqual` plus `Origin` validation. |
| Role & Object-Level Authorization | `authorize('administrator')` guards admin routes; `canAccessIncident` blocks cross-user IDOR on incidents, evidence, notes, and activity. |
| Input Validation | Zod schemas validate all request bodies; `mongoose.set('sanitizeFilter', true)` guards against NoSQL operator injection. |
| HTTP Hardening | Helmet security headers, restricted CORS allowlist, `1mb` JSON payload cap, `X-Content-Type-Options: nosniff` on downloads. |
| Rate Limiting | `express-rate-limit` on `/api` and stricter limits on `/api/auth/login` and `/api/auth/register`. |
| Evidence Upload Safety | Memory buffer limit (`10 MB` default), filename sanitization, extension allowlist, MIME match check, and magic-byte/JSON/null-byte content verification. Never executed or served statically. |
| CSV Export Safety | Leading `=`, `+`, `-`, `@`, tab, or CR characters are prefixed with `'` to prevent spreadsheet formula injection. |
| Safe Error Handling | Production responses suppress internal stack traces and raw driver errors. |
| Append-Only Logs | No update/delete endpoints for `AuditLog` or `InvestigationNote`; Mongoose pre-hooks block `updateOne`, `findOneAndUpdate`, `deleteOne`, and `findOneAndDelete`. |

## Dependency Vulnerability Review (2026-12-21)

- **Frontend production dependencies (`client`):** `0 vulnerabilities` reported by `npm audit --omit=dev`.
- **Backend upload library (`multer`):** Upgraded from `1.4.5-lts.2` (deprecated, impacted by known CVEs) to `2.x` (`multer@latest`). All 12 backend integration tests passed after the upgrade.
- **Remaining backend advisories (breaking major bumps deferred for MVP stability):**
  - `mongoose@8` → `9` (transitive `mongodb` driver advisories; CyberTrace does not use OIDC callback auth and connects via a configured URI).
  - `zod@3` → `4` (memory exhaustion advisory on oversized constrained collections; CyberTrace limits JSON bodies to `1mb` and bounds string lengths).
  - Track these upgrades in a dedicated branch with full regression testing before production deployment.
