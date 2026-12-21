import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import { AuditLog } from '../models/AuditLog.js';
import { Evidence } from '../models/Evidence.js';
import { Incident } from '../models/Incident.js';
import { User } from '../models/User.js';
import { getEvidenceBucket } from '../config/gridfs.js';
import { ACCOUNT_STATUS, ROLES } from '../utils/constants.js';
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

  it('loads dashboard stats, trends, evidence, audit logs, and reports for an investigator without INVALID_ID errors', async () => {
    const { agent, csrf } = await registerAgent('Dana Inv', 'dana@example.com');

    // Create two incidents, transition one to Resolved so status $in is exercised
    const inc1Res = await agent
      .post('/api/incidents')
      .set('X-CSRF-Token', csrf)
      .send({
        title: 'Phishing triage case',
        description: 'Investigator dashboard regression test incident one.',
        category: 'Phishing',
        severity: 'Critical',
        affectedSystem: 'mail-gw-01.local',
      });
    expect(inc1Res.status).toBe(201);
    const inc1Id = inc1Res.body.data.incident._id;

    const inc2Res = await agent
      .post('/api/incidents')
      .set('X-CSRF-Token', csrf)
      .send({
        title: 'Resolved malware alert',
        description: 'Investigator dashboard regression test incident two.',
        category: 'Malware',
        severity: 'Medium',
        affectedSystem: 'ws-04.local',
      });
    expect(inc2Res.status).toBe(201);
    const inc2Id = inc2Res.body.data.incident._id;

    // Move inc2: Open -> Investigating -> Contained -> Resolved
    await agent
      .patch(`/api/incidents/${inc2Id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'Investigating' })
      .expect(200);
    await agent
      .patch(`/api/incidents/${inc2Id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'Contained' })
      .expect(200);
    await agent
      .patch(`/api/incidents/${inc2Id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'Resolved', resolutionSummary: 'Cleaned and verified.' })
      .expect(200);

    // Upload harmless evidence linked to inc1
    const uploadRes = await agent
      .post(`/api/incidents/${inc1Id}/evidence`)
      .set('X-CSRF-Token', csrf)
      .field('title', 'Mail header sample')
      .attach('file', Buffer.from('From: demo@example.invalid\n'), {
        filename: 'headers.txt',
        contentType: 'text/plain',
      });
    expect(uploadRes.status).toBe(201);

    // Dashboard stats (exercises status $in, evidence incident $in, auditLog $or+$in)
    const statsRes = await agent.get('/api/dashboard/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.summary).toMatchObject({
      totalIncidents: 2,
      openIncidents: 1,
      criticalIncidents: 1,
      investigatingIncidents: 0,
      resolvedIncidents: 1,
      totalEvidence: 1,
    });
    expect(statsRes.body.data.recentIncidents).toHaveLength(2);
    expect(statsRes.body.data.recentActivity.length).toBeGreaterThanOrEqual(4);

    // Dashboard trends
    const trendsRes = await agent.get('/api/dashboard/trends?days=14');
    expect(trendsRes.status).toBe(200);
    expect(trendsRes.body.data.series).toHaveLength(14);

    // Evidence vault list (exercises incident $in)
    const evListRes = await agent.get('/api/evidence');
    expect(evListRes.status).toBe(200);
    expect(evListRes.body.data.items).toHaveLength(1);

    // Audit logs list (exercises $or + incidentId $in)
    const auditRes = await agent.get('/api/audit-logs');
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.items.length).toBeGreaterThanOrEqual(4);

    // Reports summary (exercises evidence incident $in + aggregate activityFilter)
    const reportRes = await agent.get('/api/reports/summary');
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.totals.activeIncidents).toBe(2);
    expect(reportRes.body.data.totals.evidenceItems).toBe(1);
    expect(reportRes.body.data.activitySummary.length).toBeGreaterThanOrEqual(3);

    // CSV export
    const csvRes = await agent.get('/api/reports/export');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Phishing triage case');
  });

  it('validates detectionDate strictly for both date-only strings and ISO timestamps', async () => {
    const { agent, csrf } = await registerAgent('Date Tester', 'datetest@example.com');

    const basePayload = {
      title: 'Date validation test incident',
      description: 'Verifying strict calendar date and ISO-8601 validation.',
      category: 'Suspicious activity',
      severity: 'Low',
      affectedSystem: 'ntp-01.test.local',
    };

    const validDates = [
      '2026-12-21',
      '2024-02-29', // leap year
      '2026-12-21T14:30:00.000Z',
      '2026-12-21T20:00:00+05:30',
    ];

    let createdIncidentId;
    for (const detectionDate of validDates) {
      const res = await agent
        .post('/api/incidents')
        .set('X-CSRF-Token', csrf)
        .send({ ...basePayload, detectionDate });
      expect(res.status, `Expected valid date ${detectionDate}`).toBe(201);
      createdIncidentId = res.body.data.incident._id;
    }

    const invalidDates = [
      '2026-12-21xyz',
      'not-a-date',
      '2026-02-30',
      '2025-02-29', // non-leap year
      '2026-13-01',
      '2026-04-31',
      '2026-02-30T10:00:00.000Z',
      '2026-12-21T10:00:00', // missing timezone offset
    ];

    for (const detectionDate of invalidDates) {
      const res = await agent
        .post('/api/incidents')
        .set('X-CSRF-Token', csrf)
        .send({ ...basePayload, detectionDate });
      expect(res.status, `Expected invalid date ${detectionDate}`).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    // Verify PATCH update also rejects malformed detectionDate and accepts valid one
    const badPatch = await agent
      .patch(`/api/incidents/${createdIncidentId}`)
      .set('X-CSRF-Token', csrf)
      .send({ detectionDate: '2026-02-30' });
    expect(badPatch.status).toBe(400);

    const goodPatch = await agent
      .patch(`/api/incidents/${createdIncidentId}`)
      .set('X-CSRF-Token', csrf)
      .send({ detectionDate: '2026-12-20T09:15:00.000Z' });
    expect(goodPatch.status).toBe(200);
  });

  it('allows an authenticated administrator to access incidents belonging to another investigator', async () => {
    const investigator = await registerAgent('Owner Inv', 'owner@example.com');
    const createRes = await investigator.agent
      .post('/api/incidents')
      .set('X-CSRF-Token', investigator.csrf)
      .send({
        title: 'Investigator-owned incident',
        description: 'Created by an investigator to verify administrator visibility.',
        category: 'Network attack',
        severity: 'High',
        affectedSystem: 'fw-edge-01.local',
      });
    expect(createRes.status).toBe(201);
    const incidentId = createRes.body.data.incident._id;

    // Create administrator directly in test DB (no public admin registration)
    await User.create({
      name: 'Security Admin',
      email: 'secadmin@example.com',
      passwordHash: await bcrypt.hash('AdminPass123', 10),
      role: ROLES.ADMIN,
      status: ACCOUNT_STATUS.ACTIVE,
    });

    const adminAgent = request.agent(app);
    const loginRes = await adminAgent.post('/api/auth/login').send({
      email: 'secadmin@example.com',
      password: 'AdminPass123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe(ROLES.ADMIN);

    const detailRes = await adminAgent.get(`/api/incidents/${incidentId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.incident._id).toBe(incidentId);

    const listRes = await adminAgent.get('/api/incidents');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.some((item) => item._id === incidentId)).toBe(true);
  });

  it('rejects direct Investigating -> Closed status transition and leaves stored status unchanged', async () => {
    const { agent, csrf } = await registerAgent('Workflow Inv', 'workflow@example.com');
    const createRes = await agent
      .post('/api/incidents')
      .set('X-CSRF-Token', csrf)
      .send({
        title: 'Status guard regression test',
        description: 'Ensuring Investigating cannot jump straight to Closed.',
        category: 'Phishing',
        severity: 'Medium',
        affectedSystem: 'mail-relay-01.local',
      });
    expect(createRes.status).toBe(201);
    const incidentId = createRes.body.data.incident._id;

    // Transition Open -> Investigating
    const toInvestigating = await agent
      .patch(`/api/incidents/${incidentId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'Investigating' });
    expect(toInvestigating.status).toBe(200);
    expect(toInvestigating.body.data.incident.status).toBe('Investigating');

    // Attempt invalid transition Investigating -> Closed
    const invalidClose = await agent
      .patch(`/api/incidents/${incidentId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'Closed' });
    expect(invalidClose.status).toBe(400);
    expect(invalidClose.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Confirm stored status in database and via API remains Investigating
    const stored = await Incident.findById(incidentId);
    expect(stored.status).toBe('Investigating');

    const getRes = await agent.get(`/api/incidents/${incidentId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.incident.status).toBe('Investigating');
  });
});
