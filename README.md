# CyberTrace — Cybersecurity Incident & Digital Evidence Management System

CyberTrace is a full-stack **MERN** (MongoDB, Express.js, React, Node.js) web application for recording, managing, and tracking cybersecurity incidents and associated digital evidence with SHA-256 integrity verification and append-only application-level audit logging.

> **Educational Scope Notice:** CyberTrace is an educational incident management and evidence integrity tool built for the Frigga Cloud Labs Software Developer Intern technical assessment. It is **not** a certified digital forensics acquisition suite.

---

## Problem Statement

Small organizations, security teams, and digital forensics students frequently rely on disconnected spreadsheets, shared drives, and manual notes to track incidents. This leads to:

- Missing or inconsistent incident documentation.
- Poor visibility into incident severity, lifecycle status, and ownership.
- No reliable way to confirm whether stored evidence bytes changed after upload.
- Weak accountability and missing audit trails for access and downloads.

## Solution

CyberTrace centralizes incident tracking, private evidence storage, integrity verification, investigation notes, chain-of-custody audit timelines, reporting, and role-based user administration behind a secure REST API backed by MongoDB.

---

## Key Features

- **Authentication & RBAC:** Register (always assigns `investigator`), login, logout, session expiration, bcrypt password hashing (12 salt rounds), HTTP-only JWT cookies, double-submit CSRF protection, and `administrator` / `investigator` role enforcement.
- **Analytics Dashboard:** Live KPI counts, severity distribution pie chart, status bar chart, incident trend area chart (7/14/30d), recent incidents, and recent activity feed powered by MongoDB aggregations.
- **Incident Management:** Automatic sequential IDs (`INC-YYYY-XXXX`), search, multi-facet filtering, sorting, pagination, server-validated status workflow (`Open → Investigating → Contained → Resolved → Closed`), investigator assignment, and archiving.
- **Digital Evidence Vault:** Private MongoDB GridFS storage (never exposed as static files), file-size cap (10 MB default), extension + MIME + magic-byte content validation, filename sanitization, Node.js `crypto` SHA-256 hashing on upload, authorized downloads, and on-demand hash recalculation to detect mismatches.
- **Chain of Custody & Notes:** Append-only `AuditLog` and `InvestigationNote` collections recording incident creation, status changes, assignments, archiving, notes, evidence uploads, access, downloads, and integrity checks.
- **Reports & Exports:** Real-time summary breakdowns, evidence inventory, CSV formula-injection-safe incident export, and print-friendly individual incident reports.
- **Administration:** Admin-only user directory, role updates, account activation/deactivation, self-demotion/self-deactivation guards, and system-wide audit visibility.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite 6, Tailwind CSS 3, React Router 7, Axios, Recharts, Lucide React |
| Backend | Node.js 20+, Express 4, Mongoose 8, JWT, bcryptjs, Zod, Helmet, CORS, Express Rate Limit, Multer |
| Database | MongoDB (Atlas or local/Docker) + GridFS (`evidence_files` bucket) |
| Testing & Quality | Vitest, Supertest, React Testing Library, mongodb-memory-server, ESLint, Prettier, GitHub Actions |

---

## Architecture Diagram

```mermaid
flowchart LR
  U["Browser (Analyst / Admin)"] -->|"HTTPS / Cookies + X-CSRF-Token"| FE["React + Vite Client"]
  FE -->|"Axios REST JSON / Multipart"| API["Express.js API Server"]
  API -->|"Helmet, CORS, RateLimit, CSRF, Zod"| MW["Auth & Object-Level RBAC"]
  MW -->|"Mongoose ODM"| DB[("MongoDB Collections")]
  MW -->|"Private Stream (Node crypto SHA-256)"| GFS[("MongoDB GridFS Vault")]
```

## Database Relationships

```mermaid
erDiagram
  USER ||--o{ INCIDENT : creates
  USER ||--o{ INCIDENT : "assigned to"
  USER ||--o{ EVIDENCE : uploads
  USER ||--o{ INVESTIGATION_NOTE : writes
  USER ||--o{ AUDIT_LOG : performs
  INCIDENT ||--o{ EVIDENCE : contains
  INCIDENT ||--o{ INVESTIGATION_NOTE : has
  INCIDENT ||--o{ AUDIT_LOG : tracks
```

---

## Project Structure

```text
cybertrace/
├── client/                 # React + Vite + Tailwind frontend
│   └── src/
│       ├── components/     # Reusable UI (Badge, Modal, ConfirmDialog, ProtectedRoute, Skeletons)
│       ├── context/        # AuthContext, ToastContext
│       ├── layouts/        # AppLayout (responsive sidebar + header)
│       ├── pages/          # All 15 required application screens
│       ├── services/       # Axios API client with CSRF interceptor
│       ├── tests/          # Vitest + React Testing Library specs
│       └── utils/          # Constants & formatters
├── server/                 # Express + Mongoose backend
│   ├── scripts/seed.js     # Development-only fictional demo data generator
│   └── src/
│       ├── config/         # env, db, GridFS bucket
│       ├── controllers/    # Route handlers per domain
│       ├── middleware/     # auth, csrf, rateLimiter, upload, validate, errorHandler
│       ├── models/         # User, Incident, Evidence, InvestigationNote, AuditLog, Counter
│       ├── routes/         # Express routers
│       ├── services/       # auditService, evidenceStorageService
│       ├── tests/          # Vitest + Supertest integration tests
│       └── validators/     # Zod schemas
├── docs/                   # Architecture, API, Security, Limitations, Code0, Testing, Interview Guide
├── .github/workflows/ci.yml
└── docker-compose.yml      # Optional local MongoDB 7 container
```

---

## Local Setup & Installation

### Prerequisites

- **Node.js** `>= 20.0.0` and **npm**
- **MongoDB** (local service, Docker via `docker-compose.yml`, or a MongoDB Atlas URI you authorize)
- **Git**

### 1. Install Dependencies

```bash
npm install
npm run install:all
```

### 2. Configure Environment Variables

Copy the example files (never commit real `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Update `server/.env` with a strong `JWT_SECRET` (at least 32 random characters) and your `MONGODB_URI`.

### 3. Start MongoDB (Optional Docker Helper)

```bash
docker compose up -d
```

### 4. Seed Fictional Demo Data (Development Only)

```bash
npm run seed
```

### 5. Run Frontend & Backend

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:5000/api/health`

---

## Scripts

```bash
npm run lint     # Run ESLint on server and client (PASS: 0 errors)
npm run test     # Run Vitest backend (16/16 PASS) & frontend (9/9 PASS) tests
npm run build    # Build production React bundle into client/dist (PASS)
npm run format   # Format code with Prettier
```

> Verified locally on 2026-12-21 with Node.js `v26.15.1` and npm `11.21.3`. See [docs/TESTING.md](docs/TESTING.md) for full details.

---

## Documentation Index

- [Architecture](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Security Considerations](docs/SECURITY.md)
- [Known Limitations](docs/LIMITATIONS.md)
- [Testing Report](docs/TESTING.md)
- [Code0 AI Development Experience](docs/CODE0-EXPERIENCE.md)
- [Interview Preparation Guide (25+ Q&A)](docs/INTERVIEW-PREPARATION.md)

---

## AI-Assisted Development (Code0)

The Frigga Cloud assessment requires genuine usage of the **Code0** VS Code extension (`frigga.code0`). See [docs/CODE0-EXPERIENCE.md](docs/CODE0-EXPERIENCE.md) for the exact status and activity log. No fabricated prompts, screenshots, or outputs are included.

## Deployment Overview

- **Frontend:** Vercel (`client/` root, `VITE_API_BASE_URL` pointing to your HTTPS backend API).
- **Backend:** Render / Node.js host (`server/` root, start command `npm start`, health check `/api/health`).
- **Database:** MongoDB Atlas with IP allowlist and dedicated least-privilege database user.

## License

Released under the [MIT License](LICENSE).

## Application Screenshots

### Dashboard
![Dashboard](docs/screenshots/01-dashboard.png)

### Incident Details
![Incident Details](docs/screenshots/02-incident-details.png)

### Evidence Integrity Verification
![Evidence Verification](docs/screenshots/03-evidence-verification.png)

### Chain of Custody
![Chain of Custody](docs/screenshots/04-chain-of-custody.png)
