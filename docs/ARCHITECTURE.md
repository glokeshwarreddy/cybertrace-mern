# CyberTrace Architecture

## High-Level Design

CyberTrace follows a clean monorepo split between a React SPA (`client/`) and a layered Express REST API (`server/`) connected to MongoDB.

```mermaid
flowchart TB
  subgraph Client["client/ (React + Vite + Tailwind)"]
    Pages["Pages (15 screens)"]
    Ctx["AuthContext & ToastContext"]
    Svc["Axios API Client (CSRF + Cookies)"]
    Pages --> Ctx --> Svc
  end

  subgraph Server["server/ (Express + Mongoose)"]
    App["app.js (Helmet, CORS, RateLimit, CSRF)"]
    Routes["routes/*"]
    MW["middleware/ (auth, validate, upload)"]
    Ctrl["controllers/*"]
    Services["services/ (audit, GridFS storage)"]
    Models["models/* (Mongoose Schemas)"]
    App --> Routes --> MW --> Ctrl --> Services --> Models
  end

  subgraph Data["MongoDB"]
    Cols["users, incidents, evidences, investigationnotes, auditlogs, counters"]
    Bucket["GridFS: evidence_files"]
  end

  Svc -->|"REST JSON / Multipart"| App
  Models --> Cols
  Services --> Bucket
```

## Request Lifecycle

1. Incoming requests hit security middleware in `server/src/app.js`: Helmet, restricted CORS, JSON body limit (`1mb`), `cookie-parser`, rate limiter, and double-submit CSRF validation.
2. Protected routes run `authenticate` (verifies JWT from HTTP-only `ct_session` cookie or Bearer token and reloads user status from MongoDB) and optional `authorize('administrator')`.
3. Input payloads are validated with Zod via `validate(schema)` before controllers execute.
4. Object-level authorization (`canAccessIncident`) prevents IDOR across investigators while granting administrators full visibility.
5. State changes write an append-only `AuditLog` document via `recordAuditEvent`.
6. Unhandled errors flow to `errorHandler`, which normalizes Mongoose/Multer/AppError responses and suppresses stack traces in production.

## Evidence Vault Design

Uploaded evidence files are held briefly in Multer memory storage (max `10 MB` default), checked against an extension allowlist, MIME mapping, and lightweight magic-byte signatures, hashed with Node.js `crypto.createHash('sha256')`, and streamed into a private MongoDB GridFS bucket (`evidence_files`). Files are never saved to a public static directory.

## Sequential Human-Readable IDs

`Counter` documents provide atomic `findOneAndUpdate(..., { $inc: { seq: 1 } }, { upsert: true })` sequences to generate collision-free `INC-YYYY-XXXX` and `EVD-YYYY-XXXX` identifiers.
