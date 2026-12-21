# CyberTrace — Technical Interview Preparation Guide

This guide explains every major part of CyberTrace in plain, beginner-friendly language based on the actual codebase so you can confidently explain your implementation during interviews.

---

## Core Concepts Walkthrough

1. **How React communicates with Express:**
   The React frontend uses a centralized Axios client (`client/src/services/api.js`) with `withCredentials: true` so the browser sends session cookies. On every `POST`, `PATCH`, `PUT`, or `DELETE`, an Axios interceptor attaches the `X-CSRF-Token` header.
2. **How Express routes requests:**
   `server/src/app.js` applies global middleware (Helmet, CORS, rate limiting, CSRF), then mounts feature routers (`/api/auth`, `/api/incidents`, `/api/evidence`, `/api/audit-logs`, `/api/dashboard`, `/api/reports`, `/api/users`).
3. **How MongoDB and Mongoose work:**
   MongoDB stores JSON-like BSON documents. Mongoose schemas (`server/src/models/*.js`) define required fields, enums, relationships (`ObjectId` refs), unique constraints, validation rules, and indexes.
4. **Authentication & Password Hashing:**
   Passwords are hashed with `bcryptjs` (12 salt rounds) before saving to `passwordHash` (`select: false`). On login, `bcrypt.compare` checks the password and issues a signed JWT stored in an HTTP-only cookie (`ct_session`).
5. **Authorization (RBAC & IDOR prevention):**
   `authorize('administrator')` protects admin routes. `canAccessIncident` ensures investigators can only view or modify incidents they created or were assigned to.
6. **SHA-256 Evidence Verification:**
   When a file is uploaded, Node.js `crypto.createHash('sha256').update(buffer).digest('hex')` computes its 64-character fingerprint before streaming it to MongoDB GridFS. Clicking "Verify Integrity" reads the stored bytes back, re-hashes them, and compares with `crypto.timingSafeEqual`.
7. **Append-Only Audit Logs:**
   Every key action calls `recordAuditEvent`. There are no edit or delete routes for `AuditLog` or `InvestigationNote`, and Mongoose pre-hooks reject `updateOne`/`deleteOne` operations.

---

## 25 Likely Technical Interview Questions & Answers

1. **Why did you choose MongoDB over a relational database for CyberTrace?**
   CyberTrace's assignment requires the MERN stack, and MongoDB pairs naturally with incident documents, flexible audit `metadata`, aggregation pipelines for dashboard analytics, and GridFS for storing binary evidence files alongside metadata.

2. **How do you prevent users from registering as administrators?**
   In `server/src/controllers/authController.js`, `register` hardcodes `role: ROLES.INVESTIGATOR` regardless of what the client sends in `req.body`. Even if someone sends `"role": "administrator"`, it is ignored.

3. **Why use `bcryptjs` with a salt instead of SHA-256 for passwords?**
   SHA-256 is intentionally fast, which makes brute-force guessing easy. `bcryptjs` is intentionally slow (adaptive cost factor 12) and adds a unique random salt per password so identical passwords produce different hashes.

4. **Where is the JWT stored, and why not `localStorage`?**
   It is stored in an `httpOnly` cookie (`ct_session`), which JavaScript cannot read. This significantly reduces the impact of XSS attacks compared to `localStorage`.

5. **If you use cookies for auth, how do you prevent CSRF attacks?**
   We implement the double-submit cookie pattern in `server/src/middleware/csrf.js`: the server sets a JS-readable `ct_csrf` cookie, the frontend echoes it in `X-CSRF-Token`, and the server compares them in constant time alongside checking the `Origin` header.

6. **How is Object-Level Authorization (IDOR prevention) handled?**
   `canAccessIncident(user, incident)` checks whether the user is an `administrator`, `incident.createdBy`, or `incident.assignedInvestigator`. We run it on single-incident reads, edits, status updates, note reads/writes, evidence reads/downloads/verifications, and activity timelines.

7. **How are unique Incident IDs (`INC-2026-0001`) generated without race conditions?**
   `server/src/utils/idGenerator.js` uses MongoDB's atomic `Counter.findOneAndUpdate({ key }, { $inc: { seq: 1 } }, { upsert: true, new: true })`. MongoDB guarantees atomic increments per document.

8. **How do you validate incident status transitions?**
   `ALLOWED_STATUS_TRANSITIONS` defines permitted next states (`Open → Investigating → Contained → Resolved → Closed`, with reopen paths back to `Investigating`). `updateIncidentStatus` enforces this on the server and returns `400 INVALID_STATUS_TRANSITION` for invalid jumps like `Open → Closed`.

9. **Why store evidence in GridFS instead of a local `uploads/` folder served by Express?**
   Public static folders risk accidental unauthenticated access or execution. GridFS keeps files inside MongoDB with no public URL, so every download passes through `authenticate`, `canAccessIncident`, and audit logging.

10. **How do you protect evidence uploads from malicious files?**
    We cap file size with Multer (`10 MB`), sanitize filenames, enforce an allowlist of extensions and MIME types, and check lightweight file signatures (PNG/JPEG/WEBP/PDF magic bytes, valid JSON, no null bytes in text files). Downloads send `X-Content-Type-Options: nosniff` and `Content-Disposition: attachment`.

11. **Does SHA-256 verification prove a file is legally authentic?**
    No. It only proves whether the stored bytes match the digest calculated at upload time. It does not prove provenance before upload or defend against a compromised database administrator replacing both the file and the hash record.

12. **Why use `crypto.timingSafeEqual` for comparing hashes and CSRF tokens?**
    Standard string comparison stops at the first mismatched character, which can theoretically leak timing information. `timingSafeEqual` compares fixed-length buffers in constant time.

13. **What happens if `Evidence.create()` fails right after uploading bytes to GridFS?**
    In `evidenceController.js`, a `try/catch` calls `deleteFromGridFS(storageRef)` to clean up the orphaned GridFS file before rethrowing the error.

14. **How do you prevent NoSQL injection?**
    We validate request bodies strictly with Zod (`validate.js`), enable `mongoose.set('sanitizeFilter', true)` in `db.js`, and escape regex metacharacters in search queries.

15. **How do you protect CSV exports from formula injection?**
    `escapeCsvField` in `reportController.js` checks if a cell begins with `=`, `+`, `-`, `@`, `\t`, or `\r` and prefixes it with a single quote (`'`) before quoting commas/newlines.

16. **How are dashboard charts powered by real data?**
    `dashboardController.js` runs MongoDB `countDocuments` and `aggregate` pipelines (`$match`, `$group`, `$dateToString`) scoped to the user's authorized non-archived incidents.

17. **What happens when a user logs in with an inactive account?**
    Both `login` and the `authenticate` middleware check `user.status !== 'active'` and return `403 ACCOUNT_INACTIVE`, immediately blocking deactivated users.

18. **How do you prevent administrators from locking themselves out?**
    `userController.js` blocks an admin from changing their own role (`SELF_ROLE_CHANGE_BLOCKED`) or deactivating their own account (`SELF_DEACTIVATION_BLOCKED`).

19. **How are backend tests isolated from real databases?**
    `server/src/tests/testSetup.js` spins up an ephemeral `mongodb-memory-server` instance, clears collections between tests, and stops it in `afterAll`.

20. **What middleware order matters in `app.js`?**
    Helmet and CORS run first, then body parsing and `cookieParser`, then rate limiting and CSRF protection (which needs `req.cookies`), then routes, then `notFoundHandler`, and finally the 4-argument `errorHandler`.

21. **Why use `asyncHandler` around controllers?**
    Express 4 does not automatically catch rejected promises in `async` route handlers. `asyncHandler` forwards errors to `next(err)` so the centralized `errorHandler` catches them cleanly.

22. **How does React know whether to show the Administration menu item?**
    `AuthContext` exposes `isAdmin` (`user?.role === 'administrator'`). `AppLayout` conditionally shows the link, and `ProtectedRoute requiredRole="administrator"` blocks direct URL access. However, true security is enforced on the backend.

23. **How do you handle session expiration gracefully on the frontend?**
    The Axios response interceptor detects `401` responses on protected routes and dispatches `cybertrace:unauthorized`, clearing React auth state so `ProtectedRoute` redirects the user to `/login`.

24. **What are the biggest known limitations of this MVP?**
    In-memory upload buffering (10 MB cap), no antivirus/YARA scanning, application-level (not cryptographically immutable) audit logs, single-tenant data model, and cookie-based logout without a JWT revocation list.

25. **If you had more time, what would you improve next?**
    Add Playwright E2E tests in CI, stream large uploads directly to S3-compatible storage with incremental hashing, add JWT refresh/revocation lists, integrate ClamAV scanning, and add hash-chained audit logs for tamper evidence.
