import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import { User } from '../models/User.js';
import { ACCOUNT_STATUS, ROLES } from '../utils/constants.js';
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

const extractCookie = (res, name) => {
  const cookies = res.headers['set-cookie'] || [];
  const found = cookies.find((c) => c.startsWith(`${name}=`));
  if (!found) return null;
  return found.split(';')[0].split('=')[1];
};

describe('Authentication & RBAC API', () => {
  it('registers a new investigator account and never exposes passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Taylor QA',
      email: 'taylor@example.com',
      password: 'Password123',
      role: 'administrator', // Attempted privilege escalation must be ignored
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe(ROLES.INVESTIGATOR);
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(extractCookie(res, 'ct_session')).toBeTruthy();
    expect(extractCookie(res, 'ct_csrf')).toBeTruthy();
  });

  it('rejects duplicate email registration with 409', async () => {
    const payload = { name: 'User One', email: 'dup@example.com', password: 'Password123' };
    await request(app).post('/api/auth/register').send(payload).expect(201);
    const res = await request(app).post('/api/auth/register').send(payload);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_EXISTS');
  });

  it('rejects invalid login credentials with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword1',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs in successfully and accesses /api/auth/me', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Valid User',
      email: 'valid@example.com',
      password: 'Password123',
    });

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'valid@example.com',
      password: 'Password123',
    });

    expect(loginRes.status).toBe(200);
    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('valid@example.com');
  });

  it('blocks unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.status).toBe(401);
  });

  it('blocks investigator from admin user listing endpoint', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Normal Inv',
      email: 'inv@example.com',
      password: 'Password123',
    });

    const res = await agent.get('/api/users');
    expect(res.status).toBe(403);
  });

  it('allows seeded administrator to list users', async () => {
    await User.create({
      name: 'Admin Tester',
      email: 'admin@example.com',
      passwordHash: await bcrypt.hash('AdminPass123', 10),
      role: ROLES.ADMIN,
      status: ACCOUNT_STATUS.ACTIVE,
    });

    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123',
    });

    const res = await agent.get('/api/users');
    expect(res.status).toBe(200);
    expect(res.body.data.users.length).toBeGreaterThanOrEqual(1);
  });
});
