import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import { AuditLog } from '../models/AuditLog.js';
import { Evidence } from '../models/Evidence.js';
import { getEvidenceBucket } from '../config/gridfs.js';
import { computeSha256Hex } from '../utils/crypto.js';
import { clearDatabase, setupTestEnv, teardownTestEnv } from './testSetup.js';

beforeAll(async () => {
  await setupTestEnv();
});

beforeEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await teardownTestEnv();
});

const registerAgent = async (name, email) => {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    password: 'Password123',
  });
  return { agent, csrf: res.body.data.csrfToken, user: res.body.data.user };
};

describe('Incidents, Evidence Integrity & Audit Logs', () => {
  it('creates an incident, validates workflow transitions, and records audit logs', async () => {
    const { agent, csrf } = await registerAgent('Alice Inv', 'alice@example.com');

    // Invalid incident payload rejected
    const badRes = await agent
      .post('/api/incidents')
      .set('X-CSRF-Token', csrf)
      .send({ title: 'Hi' });
    expect(badRes.status).toBe(400);

    // Valid incident creation
    const createRes = await agent
      .post('/api/incidents')
      .set('X-CSRF-Token', csrf)
      .send({
        title: 'Suspicious VPN login burst',
        description: 'Detected repeated failed login events from unknown IP range.',
        category: 'Unauthorized access',
        severity: 'High',
        affectedSystem: 'vpn-gw-01.test.local',
      });

    expect(createRes.status).toBe(201);
    const incident = createRes.body.data.incident;
    expect(incident.incidentId).toMatch(/^INC-\d{4}-0001$/);

    // Invalid workflow transition: Open -> Closed must be rejected
    const invalidTransition = await agent
      .patch(`/api/incidents/${incident._id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'Closed' });
    expect(invalidTransition.status).toBe(400);
    expect(invalidTransition.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Valid transition: Open -> Investigating
    const validTransition = await agent
      .patch(`/api/incidents/${incident._id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'Investigating' });
    expect(validTransition.status).toBe(200);
    expect(validTransition.body.data.incident.status).toBe('Investigating');

    // Verify audit logs created
    const logs = await AuditLog.find({ incidentId: incident._id });
    expect(logs.map((l) => l.action)).toEqual(
      expect.arrayContaining(['INCIDENT_CREATED', 'INCIDENT_STATUS_CHANGED'])
    );
  });

  it('prevents another investigator from accessing someone else incident or evidence (IDOR)', async () => {
    const alice = await registerAgent('Alice', 'alice2@example.com');
    const bob = await registerAgent('Bob', 'bob2@example.com');

    const createRes = await alice.agent
      .post('/api/incidents')
      .set('X-CSRF-Token', alice.csrf)
      .send({
        title: 'Confidential breach test',
        description: 'Testing strict object-level authorization rules across users.',
        category: 'Data breach',
        severity: 'Critical',
        affectedSystem: 'db-01.internal',
      });

    const incidentId = createRes.body.data.incident._id;

    const bobRead = await bob.agent.get(`/api/incidents/${incidentId}`);
    expect(bobRead.status).toBe(403);
  });

  it('uploads harmless evidence, generates SHA-256, verifies integrity, and detects tampering', async () => {
    const { agent, csrf } = await registerAgent('Carol', 'carol@example.com');

    const incRes = await agent
      .post('/api/incidents')
      .set('X-CSRF-Token', csrf)
      .send({
        title: 'Log inspection incident',
        description: 'Testing GridFS private evidence upload and SHA-256 hashing.',
        category: 'Suspicious activity',
        severity: 'Medium',
        affectedSystem: 'auth-node-01',
      });

    const incidentId = incRes.body.data.incident._id;
    const sampleBuffer = Buffer.from('2026-12-21T10:00:00Z [INFO] Synthetic log entry\n', 'utf8');
    const expectedHash = computeSha256Hex(sampleBuffer);

    // Reject disallowed executable extension
    const rejectedRes = await agent
      .post(`/api/incidents/${incidentId}/evidence`)
      .set('X-CSRF-Token', csrf)
      .field('title', 'Disallowed file')
      .attach('file', Buffer.from('echo hi'), { filename: 'script.sh', contentType: 'text/plain' });
    expect(rejectedRes.status).toBe(400);

    // Accept valid .log file
    const uploadRes = await agent
      .post(`/api/incidents/${incidentId}/evidence`)
      .set('X-CSRF-Token', csrf)
      .field('title', 'Auth log excerpt')
      .field('description', 'Harmless synthetic log')
      .attach('file', sampleBuffer, { filename: 'auth-sample.log', contentType: 'text/plain' });

    expect(uploadRes.status).toBe(201);
    const evidence = uploadRes.body.data.evidence;
    expect(evidence.sha256Hash).toBe(expectedHash);

    // Verify integrity matches
    const verifyRes = await agent
      .post(`/api/evidence/${evidence._id}/verify`)
      .set('X-CSRF-Token', csrf);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.matched).toBe(true);
    expect(verifyRes.body.data.verificationStatus).toBe('verified');

    // Simulate tampering: replace stored GridFS chunk directly with altered bytes
    const bucket = getEvidenceBucket();
    const tamperedStream = bucket.openUploadStream('tampered.log', { contentType: 'text/plain' });
    await new Promise((resolve, reject) => {
      tamperedStream.on('finish', resolve);
      tamperedStream.on('error', reject);
      tamperedStream.end(Buffer.from('TAMPERED CONTENT', 'utf8'));
    });

    await Evidence.findByIdAndUpdate(evidence._id, {
      storageRef: tamperedStream.id.toString(),
    });

    const mismatchRes = await agent
      .post(`/api/evidence/${evidence._id}/verify`)
      .set('X-CSRF-Token', csrf);
    expect(mismatchRes.status).toBe(200);
    expect(mismatchRes.body.data.matched).toBe(false);
    expect(mismatchRes.body.data.verificationStatus).toBe('mismatch');
  });

  it('rejects cookie-authenticated mutations missing CSRF token', async () => {
    const { agent } = await registerAgent('Csrf User', 'csrf@example.com');
    const res = await agent.post('/api/incidents').send({
      title: 'Missing CSRF test',
      description: 'Should fail because X-CSRF-Token header is omitted.',
      category: 'Other',
      severity: 'Low',
      affectedSystem: 'test-host',
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('returns healthy status from /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('connected');
    expect(mongoose.connection.readyState).toBe(1);
  });
});
