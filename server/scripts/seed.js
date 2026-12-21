/**
 * Development-only seed script for CyberTrace.
 * Creates FICTIONAL demonstration users, incidents, harmless synthetic evidence files,
 * investigation notes, and audit logs.
 *
 * Usage: npm run seed --prefix server
 * Never run against production data.
 */
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Incident } from '../src/models/Incident.js';
import { Evidence } from '../src/models/Evidence.js';
import { InvestigationNote } from '../src/models/InvestigationNote.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Counter } from '../src/models/Counter.js';
import { ACCOUNT_STATUS, AUDIT_ACTIONS, ROLES } from '../src/utils/constants.js';
import { computeSha256Hex } from '../src/utils/crypto.js';
import { uploadBufferToGridFS } from '../src/services/evidenceStorageService.js';

dotenv.config();

const daysAgo = (days) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d;
};

const runSeed = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed script in production mode.');
  }

  await connectDatabase();
  console.log('[Seed] Connected to MongoDB.');

  // Reset only if explicitly requested via --reset flag
  if (process.argv.includes('--reset')) {
    console.log('[Seed] Clearing existing demo collections...');
    await Promise.all([
      User.deleteMany({}),
      Incident.deleteMany({}),
      Evidence.deleteMany({}),
      InvestigationNote.deleteMany({}),
      AuditLog.deleteMany({}),
      Counter.deleteMany({}),
    ]);
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@cybertrace.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'CyberAdmin!2026';
  const adminName = process.env.SEED_ADMIN_NAME || 'Maya Lin (Demo Admin)';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: ROLES.ADMIN,
      status: ACCOUNT_STATUS.ACTIVE,
    });
    console.log(`[Seed] Created admin account: ${adminEmail}`);
  }

  const invEmail = 'investigator@cybertrace.local';
  let investigator = await User.findOne({ email: invEmail });
  if (!investigator) {
    investigator = await User.create({
      name: 'Arjun Nair (Demo Investigator)',
      email: invEmail,
      passwordHash: await bcrypt.hash('CyberInvest!2026', 12),
      role: ROLES.INVESTIGATOR,
      status: ACCOUNT_STATUS.ACTIVE,
    });
    console.log(`[Seed] Created investigator account: ${invEmail}`);
  }

  const existingIncidents = await Incident.countDocuments();
  if (existingIncidents > 0) {
    console.log(`[Seed] ${existingIncidents} incident(s) already exist. Skipping sample seed (use --reset to rebuild).`);
    await disconnectDatabase();
    return;
  }

  const year = new Date().getUTCFullYear();
  const sampleIncidents = [
    {
      incidentId: `INC-${year}-0001`,
      title: 'Suspicious Brute-Force Login Attempts on VPN Gateway',
      description:
        '[DEMO DATA] Automated monitoring detected 420 failed authentication attempts targeting the corporate VPN endpoint from distributed external IPs over a 15-minute window.',
      category: 'Unauthorized access',
      severity: 'High',
      status: 'Investigating',
      affectedSystem: 'vpn-gw-01.demo.internal',
      createdBy: admin._id,
      assignedInvestigator: investigator._id,
      detectionDate: daysAgo(1),
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
    },
    {
      incidentId: `INC-${year}-0002`,
      title: 'Reported Credential-Harvesting Phishing Email',
      description:
        '[DEMO DATA] Three finance department users reported receiving a spoofed password-reset email pointing to a lookalike domain. No confirmed credential submission yet.',
      category: 'Phishing',
      severity: 'Medium',
      status: 'Contained',
      affectedSystem: 'mail-relay-02.demo.internal',
      createdBy: investigator._id,
      assignedInvestigator: investigator._id,
      detectionDate: daysAgo(3),
      resolutionSummary: 'Sender domain blocked at secure email gateway; affected users advised.',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(2),
    },
    {
      incidentId: `INC-${year}-0003`,
      title: 'Potential Data Exposure from Misconfigured Staging Bucket',
      description:
        '[DEMO DATA] Internal posture scan flagged a temporary staging object store containing synthetic QA records with overly permissive read ACLs.',
      category: 'Data breach',
      severity: 'Critical',
      status: 'Open',
      affectedSystem: 'staging-assets-bucket (demo)',
      createdBy: admin._id,
      assignedInvestigator: investigator._id,
      detectionDate: daysAgo(0),
      createdAt: daysAgo(0),
      updatedAt: daysAgo(0),
    },
    {
      incidentId: `INC-${year}-0004`,
      title: 'Unexpected Outbound Beacon Traffic from Lab Workstation',
      description:
        '[DEMO DATA] DNS telemetry identified periodic outbound queries every 300 seconds from a sandboxed engineering workstation to an uncategorized domain.',
      category: 'Network attack',
      severity: 'High',
      status: 'Investigating',
      affectedSystem: 'ws-eng-lab-14.demo.internal',
      createdBy: investigator._id,
      assignedInvestigator: investigator._id,
      detectionDate: daysAgo(4),
      createdAt: daysAgo(4),
      updatedAt: daysAgo(3),
    },
    {
      incidentId: `INC-${year}-0005`,
      title: 'Unusual After-Hours Bulk Export by Service Account',
      description:
        '[DEMO DATA] A reporting service account exported 18,000 synthetic summary rows outside scheduled batch windows. Confirmed later as a manually triggered maintenance run.',
      category: 'Insider threat',
      severity: 'Low',
      status: 'Resolved',
      affectedSystem: 'analytics-api-01.demo.internal',
      createdBy: admin._id,
      assignedInvestigator: investigator._id,
      detectionDate: daysAgo(8),
      resolutionSummary: 'Verified change ticket CHG-2026-0842. Rotated token and updated alert window.',
      createdAt: daysAgo(8),
      updatedAt: daysAgo(6),
    },
    {
      incidentId: `INC-${year}-0006`,
      title: 'Quarantined Macro-Enabled Attachment in Support Queue',
      description:
        '[DEMO DATA] Endpoint antivirus quarantined an obfuscated macro document submitted via the fictional demo support portal before user execution.',
      category: 'Malware',
      severity: 'Medium',
      status: 'Closed',
      affectedSystem: 'support-ingest-01.demo.internal',
      createdBy: admin._id,
      assignedInvestigator: investigator._id,
      detectionDate: daysAgo(11),
      resolutionSummary: 'Artifact isolated in sandbox; file hash added to blocklist.',
      createdAt: daysAgo(11),
      updatedAt: daysAgo(9),
    },
  ];

  const createdIncidents = await Incident.insertMany(sampleIncidents);
  await Counter.findOneAndUpdate(
    { key: `incident_${year}` },
    { $set: { seq: createdIncidents.length } },
    { upsert: true }
  );

  // Create harmless synthetic evidence artifacts
  const syntheticLog = Buffer.from(
    [
      '2026-12-20T09:14:02Z [WARN] auth-gw failed login user=svc_demo ip=198.51.100.24',
      '2026-12-20T09:14:05Z [WARN] auth-gw failed login user=svc_demo ip=198.51.100.24',
      '2026-12-20T09:14:09Z [WARN] auth-gw failed login user=admin_test ip=203.0.113.18',
      '2026-12-20T09:15:00Z [INFO] waf rule=CT-402 rate-limit triggered for 198.51.100.24',
    ].join('\n'),
    'utf8'
  );

  const syntheticPhishHeaders = Buffer.from(
    [
      'From: "IT Support (Synthetic)" <alerts@example.invalid>',
      'To: finance-team@demo.local',
      'Subject: [DEMO] Urgent Password Verification Required',
      'Authentication-Results: demo-relay; spf=fail; dkim=none',
      'X-CyberTrace-Synthetic: TRUE',
    ].join('\n'),
    'utf8'
  );

  const syntheticAuditJson = Buffer.from(
    JSON.stringify(
      {
        synthetic: true,
        bucket: 'staging-assets-bucket-demo',
        publicRead: true,
        detectedAt: daysAgo(0).toISOString(),
        recordsSample: ['qa-fixture-01', 'qa-fixture-02'],
      },
      null,
      2
    ),
    'utf8'
  );

  const evidenceSpecs = [
    {
      evidenceId: `EVD-${year}-0001`,
      incident: createdIncidents[0],
      title: 'VPN Gateway Failed Auth Log Excerpt (Synthetic)',
      description: 'Harmless synthetic log snippet illustrating repeated authentication failures.',
      originalFilename: 'vpn-auth-sample.log',
      mimeType: 'text/plain',
      buffer: syntheticLog,
      verificationStatus: 'verified',
    },
    {
      evidenceId: `EVD-${year}-0002`,
      incident: createdIncidents[1],
      title: 'Sanitized Phishing Email Headers (Synthetic)',
      description: 'Fictional SMTP headers demonstrating SPF failure for training analysis.',
      originalFilename: 'phishing-headers-sample.txt',
      mimeType: 'text/plain',
      buffer: syntheticPhishHeaders,
      verificationStatus: 'verified',
    },
    {
      evidenceId: `EVD-${year}-0003`,
      incident: createdIncidents[2],
      title: 'Bucket ACL Snapshot JSON (Synthetic)',
      description: 'Synthetic posture scan output showing overly permissive staging ACL.',
      originalFilename: 'bucket-acl-snapshot.json',
      mimeType: 'application/json',
      buffer: syntheticAuditJson,
      verificationStatus: 'pending',
    },
  ];

  for (const spec of evidenceSpecs) {
    const hash = computeSha256Hex(spec.buffer);
    const storageRef = await uploadBufferToGridFS({
      buffer: spec.buffer,
      filename: `${spec.evidenceId}_${spec.originalFilename}`,
      mimeType: spec.mimeType,
      metadata: { synthetic: true, evidenceId: spec.evidenceId },
    });

    const ev = await Evidence.create({
      evidenceId: spec.evidenceId,
      incident: spec.incident._id,
      title: spec.title,
      description: spec.description,
      originalFilename: spec.originalFilename,
      storageRef,
      mimeType: spec.mimeType,
      fileSize: spec.buffer.length,
      sha256Hash: hash,
      uploadedBy: investigator._id,
      collectionDate: new Date(),
      verificationStatus: spec.verificationStatus,
      lastVerifiedAt: spec.verificationStatus === 'verified' ? new Date() : null,
    });

    await AuditLog.create({
      actor: investigator._id,
      action: AUDIT_ACTIONS.EVIDENCE_UPLOADED,
      entityType: 'evidence',
      entityId: ev._id,
      entityCode: ev.evidenceId,
      incidentId: spec.incident._id,
      metadata: { synthetic: true, sha256Hash: hash, originalFilename: spec.originalFilename },
    });
  }

  await Counter.findOneAndUpdate(
    { key: `evidence_${year}` },
    { $set: { seq: evidenceSpecs.length } },
    { upsert: true }
  );

  // Add sample investigation notes
  await InvestigationNote.create([
    {
      incident: createdIncidents[0]._id,
      author: investigator._id,
      content: 'Correlated failed VPN logins with WAF rate-limit trigger. No successful login observed from flagged IPs.',
    },
    {
      incident: createdIncidents[1]._id,
      author: investigator._id,
      content: 'Blocked lookalike domain at email relay and notified the three reporting users.',
    },
    {
      incident: createdIncidents[2]._id,
      author: admin._id,
      content: 'Escalated as Critical pending confirmation that bucket contains only synthetic QA data.',
    },
  ]);

  // Add sample audit logs for incidents
  for (const inc of createdIncidents) {
    await AuditLog.create({
      actor: inc.createdBy,
      action: AUDIT_ACTIONS.INCIDENT_CREATED,
      entityType: 'incident',
      entityId: inc._id,
      entityCode: inc.incidentId,
      incidentId: inc._id,
      metadata: { synthetic: true, severity: inc.severity, category: inc.category },
    });
  }

  console.log('[Seed] Completed successfully with fictional demo data.');
  console.log(`[Seed] Demo Admin: ${adminEmail} (password from SEED_ADMIN_PASSWORD env or default in script)`);
  console.log(`[Seed] Demo Investigator: ${invEmail} (password: CyberInvest!2026)`);

  await disconnectDatabase();
};

runSeed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
