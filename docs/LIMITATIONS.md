# Known Limitations

1. **Educational Tool Only:** CyberTrace is designed for learning and portfolio demonstration. It is not a certified forensic acquisition or legally admissible evidence-handling platform.
2. **SHA-256 Scope:** Re-verifying the SHA-256 digest only confirms whether stored GridFS bytes match the digest calculated when the file was uploaded. It does not establish provenance prior to upload or prove legal authenticity.
3. **Application-Level Audit Logs:** `AuditLog` and `InvestigationNote` records are protected from edits/deletes at the API and Mongoose middleware layers, but they are **not** cryptographically tamper-proof against a privileged MongoDB administrator or direct database write.
4. **In-Memory Upload Buffering:** Multer buffers uploads in memory (default max `10 MB`) before hashing and streaming to GridFS. Larger forensic disk images or PCAPs would require streaming multipart hashing and object storage (e.g., S3-compatible bucket).
5. **No Server-Side Virus Scanning:** Uploaded files are validated by extension, MIME type, and lightweight magic-byte checks, not scanned with an antivirus/YARA engine.
6. **Single-Tenant Model:** All users share one MongoDB database scoped by creator/assignee or administrator role rather than isolated multi-tenant organizations.
7. **Token Revocation:** JWT logout clears browser cookies, but a previously captured token remains cryptographically valid until expiration unless backed by a server-side revocation list.

## Dependency Audit � December 21, 2026

- Backend: 11 reported vulnerabilities (7 critical, 1 high, 3 moderate).
- Backend production dependencies: 3 (2 critical, 1 high).
- Frontend: 6 reported vulnerabilities (3 critical, 3 moderate).
- Frontend production dependencies: 0 reported vulnerabilities.
- Breaking dependency upgrades are deferred pending compatibility testing.
- This application is intended for local educational demonstration and is not production-ready.
