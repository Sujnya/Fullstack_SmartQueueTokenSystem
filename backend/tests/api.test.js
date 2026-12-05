import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { io as ioClient } from 'socket.io-client';
import app from '../app.js';
import User from '../models/User.js';
import { setGoogleTokenVerifier } from '../services/googleAuthService.js';
import { initSocket } from '../socket/index.js';

let mongoServer;
let httpServer;
let baseUrl;
let socketUrl;

const request = async (path, { method = 'GET', token = null, body = null } = {}) => {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
};

test.before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  httpServer = http.createServer(app);
  initSocket(httpServer);

  await new Promise((resolve) => {
    httpServer.listen(0, () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      socketUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
  if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
});

test('End-to-end Smart Queue Backend API & Socket.IO Verification', async () => {
  // 1. Health check
  const health = await request('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.success, true);

  // 2. Seed Admin & Operators directly in DB, and register Customers via API
  await User.create([
    {
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'Password123!',
      role: 'admin',
      isPriorityEligible: true,
    },
    {
      name: 'Operator One',
      email: 'op1@test.com',
      password: 'Password123!',
      role: 'operator',
    },
    {
      name: 'Operator Two',
      email: 'op2@test.com',
      password: 'Password123!',
      role: 'operator',
    },
  ]);

  // Prevent privilege escalation on public register
  const escalationAttempt = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Hacker',
      email: 'hacker@test.com',
      password: 'Password123!',
      role: 'admin',
    },
  });
  assert.equal(escalationAttempt.status, 403);

  // Register two customers
  const reg1 = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Customer One', email: 'cust1@test.com', password: 'Password123!' },
  });
  assert.equal(reg1.status, 201);
  const cust1Token = reg1.data.data.token;

  const reg2 = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Customer Two', email: 'cust2@test.com', password: 'Password123!' },
  });
  assert.equal(reg2.status, 201);
  const cust2Token = reg2.data.data.token;

  // Login admin & operators
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'admin@test.com', password: 'Password123!' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.data.token;

  const op1Login = await request('/auth/login', {
    method: 'POST',
    body: { email: 'op1@test.com', password: 'Password123!' },
  });
  const op1Token = op1Login.data.data.token;
  const op1Id = op1Login.data.data.user._id;

  const op2Login = await request('/auth/login', {
    method: 'POST',
    body: { email: 'op2@test.com', password: 'Password123!' },
  });
  const op2Token = op2Login.data.data.token;
  const op2Id = op2Login.data.data.user._id;

  // 3. Admin creates Service Center, Service, and 2 Counters
  const centerRes = await request('/service-centers', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Test Hospital',
      code: 'THSP',
      type: 'hospital',
      address: '101 Main St',
      city: 'Bengaluru',
    },
  });
  assert.equal(centerRes.status, 201);
  const centerId = centerRes.data.data._id;

  const serviceRes = await request('/services', {
    method: 'POST',
    token: adminToken,
    body: {
      serviceCenter: centerId,
      name: 'General OPD',
      code: 'OPD',
      averageServiceMinutes: 5,
      maxDailyTokens: 100,
    },
  });
  assert.equal(serviceRes.status, 201);
  const serviceId = serviceRes.data.data._id;

  const c1Res = await request('/counters', {
    method: 'POST',
    token: adminToken,
    body: {
      serviceCenter: centerId,
      counterNumber: 'Counter 1',
      services: [serviceId],
      assignedOperator: op1Id,
      status: 'open',
    },
  });
  assert.equal(c1Res.status, 201);
  const counter1Id = c1Res.data.data._id;

  const c2Res = await request('/counters', {
    method: 'POST',
    token: adminToken,
    body: {
      serviceCenter: centerId,
      counterNumber: 'Counter 2',
      services: [serviceId],
      assignedOperator: op2Id,
      status: 'open',
    },
  });
  assert.equal(c2Res.status, 201);
  const counter2Id = c2Res.data.data._id;

  // 4. Connect Socket.IO client & listen to service room
  const socket = ioClient(socketUrl, {
    auth: { token: cust1Token },
    transports: ['websocket'],
  });
  await new Promise((resolve) => socket.on('connect', resolve));
  socket.emit('join:service', serviceId);

  let queueUpdatesReceived = 0;
  socket.on('queue:updated', () => {
    queueUpdatesReceived += 1;
  });

  // 5. Generate Tokens & Test Duplicate Prevention + Priority Authorization
  const unauthorizedPriority = await request('/tokens/generate', {
    method: 'POST',
    token: cust1Token,
    body: { serviceId, priority: 'emergency' },
  });
  assert.equal(unauthorizedPriority.status, 403);

  const tok1Res = await request('/tokens/generate', {
    method: 'POST',
    token: cust1Token,
    body: { serviceId, priority: 'normal' },
  });
  assert.equal(tok1Res.status, 201);
  assert.equal(tok1Res.data.data.token.tokenNumber, 'OPD-001');
  assert.ok(tok1Res.data.data.token.qrCodeDataUrl.startsWith('data:image/png;base64,'));
  const token1Id = tok1Res.data.data.token._id;
  const token1Code = tok1Res.data.data.token.verificationCode;

  // Duplicate token prevention for Customer 1
  const dupRes = await request('/tokens/generate', {
    method: 'POST',
    token: cust1Token,
    body: { serviceId },
  });
  assert.equal(dupRes.status, 409);

  // Customer 2 generates token
  const tok2Res = await request('/tokens/generate', {
    method: 'POST',
    token: cust2Token,
    body: { serviceId, priority: 'normal' },
  });
  assert.equal(tok2Res.status, 201);
  assert.equal(tok2Res.data.data.token.tokenNumber, 'OPD-002');
  const token2Id = tok2Res.data.data.token._id;

  // Unauthorized cancel attempt by Customer 2 on Customer 1's token
  const badCancel = await request(`/tokens/${token1Id}/cancel`, {
    method: 'PATCH',
    token: cust2Token,
  });
  assert.equal(badCancel.status, 403);

  // QR verification by Operator 1
  const verifyRes = await request(`/tokens/verify/${token1Code}`, {
    token: op1Token,
  });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.data.data.valid, true);
  assert.equal(verifyRes.data.data.token.tokenNumber, 'OPD-001');

  // 6. Concurrent call-next by Operator 1 & Operator 2 simultaneously
  const [call1, call2] = await Promise.all([
    request('/queue/call-next', {
      method: 'POST',
      token: op1Token,
      body: { counterId: counter1Id, serviceId },
    }),
    request('/queue/call-next', {
      method: 'POST',
      token: op2Token,
      body: { counterId: counter2Id, serviceId },
    }),
  ]);
  assert.equal(call1.status, 200);
  assert.equal(call2.status, 200);
  // Ensure two operators NEVER get the same token!
  assert.notEqual(call1.data.data._id, call2.data.data._id);

  // 7. Serve & Complete token on Counter 1, Skip & Recall & Transfer on Counter 2
  const op1ClaimedId = call1.data.data._id;
  const op2ClaimedId = call2.data.data._id;

  const serveRes = await request(`/queue/${op1ClaimedId}/serve`, {
    method: 'PATCH',
    token: op1Token,
  });
  assert.equal(serveRes.status, 200);
  assert.equal(serveRes.data.data.status, 'serving');

  const completeRes = await request(`/queue/${op1ClaimedId}/complete`, {
    method: 'PATCH',
    token: op1Token,
  });
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.data.data.status, 'completed');

  const skipRes = await request(`/queue/${op2ClaimedId}/skip`, {
    method: 'PATCH',
    token: op2Token,
  });
  assert.equal(skipRes.status, 200);
  assert.equal(skipRes.data.data.status, 'skipped');

  const recallRes = await request(`/queue/${op2ClaimedId}/recall`, {
    method: 'POST',
    token: op2Token,
    body: { counterId: counter2Id },
  });
  assert.equal(recallRes.status, 200);
  assert.equal(recallRes.data.data.status, 'called');
  assert.equal(recallRes.data.data.recallCount, 1);

  const transferRes = await request(`/queue/${op2ClaimedId}/transfer`, {
    method: 'POST',
    token: op2Token,
    body: { targetCounterId: counter1Id, notes: 'Transfer to Counter 1' },
  });
  assert.equal(transferRes.status, 200);
  assert.equal(transferRes.data.data.status, 'waiting');

  // 8. Check Notifications & Admin Stats & Live Queue
  const notifRes = await request('/notifications', { token: cust1Token });
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.data.data.length >= 2);

  const liveRes = await request(`/queue/live/${serviceId}`);
  assert.equal(liveRes.status, 200);
  assert.equal(liveRes.data.data.waitingQueue.length, 1);

  const statsRes = await request('/admin/stats', { token: adminToken });
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.data.data.overview.totalTodayTokens, 2);
  assert.equal(statsRes.data.data.overview.completed, 1);

  // Confirm Socket.IO events arrived in real time
  assert.ok(queueUpdatesReceived >= 3);

  // Cleanup socket
  socket.disconnect();
  assert.ok(token2Id);
});

test('Google OAuth Sign-Up, Account Linking, and Password Setup', async () => {
  const configRes = await request('/auth/config');
  assert.equal(configRes.status, 200);
  assert.equal(configRes.data.success, true);

  const missingPayloadRes = await request('/auth/google', {
    method: 'POST',
    body: {},
  });
  assert.equal(missingPayloadRes.status, 400);

  try {
    setGoogleTokenVerifier(async ({ credential }) => {
      if (credential === 'new-google-user') {
        return {
          googleId: 'google-sub-1001',
          email: 'google.user@test.com',
          name: 'Google Customer',
          picture: 'https://example.com/avatar.png',
        };
      }
      if (credential === 'link-existing-cust1') {
        return {
          googleId: 'google-sub-1002',
          email: 'cust1@test.com',
          name: 'Customer One',
          picture: 'https://example.com/cust1.png',
        };
      }
      throw new Error('Unexpected mock credential');
    });

    // 1. New Google user auto-registers as customer
    const signupRes = await request('/auth/google', {
      method: 'POST',
      body: { credential: 'new-google-user' },
    });
    assert.equal(signupRes.status, 201);
    assert.equal(signupRes.data.data.isNewUser, true);
    assert.equal(signupRes.data.data.user.role, 'customer');
    assert.equal(signupRes.data.data.user.authProvider, 'google');
    assert.equal(signupRes.data.data.user.hasPassword, false);
    const googleUserToken = signupRes.data.data.token;

    // 2. Second Google login signs in existing user
    const loginAgainRes = await request('/auth/google', {
      method: 'POST',
      body: { credential: 'new-google-user' },
    });
    assert.equal(loginAgainRes.status, 200);
    assert.equal(loginAgainRes.data.data.isNewUser, false);
    assert.equal(loginAgainRes.data.data.user.email, 'google.user@test.com');

    // 3. Google-only user cannot use password login before setting a password
    const blockedPasswordLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'google.user@test.com', password: 'Password123!' },
    });
    assert.equal(blockedPasswordLogin.status, 401);

    // 4. Google-only user sets a local password without currentPassword
    const setPwdRes = await request('/auth/password', {
      method: 'PUT',
      token: googleUserToken,
      body: { newPassword: 'NewPassword123!' },
    });
    assert.equal(setPwdRes.status, 200);
    assert.equal(setPwdRes.data.data.authProvider, 'both');

    // 5. Now local password login works
    const localLoginRes = await request('/auth/login', {
      method: 'POST',
      body: { email: 'google.user@test.com', password: 'NewPassword123!' },
    });
    assert.equal(localLoginRes.status, 200);

    // 6. Existing local account (cust1@test.com) links seamlessly on Google login
    const linkRes = await request('/auth/google', {
      method: 'POST',
      body: { credential: 'link-existing-cust1' },
    });
    assert.equal(linkRes.status, 200);
    assert.equal(linkRes.data.data.isNewUser, false);
    assert.equal(linkRes.data.data.user.authProvider, 'both');
    assert.equal(linkRes.data.data.user.avatar, 'https://example.com/cust1.png');
  } finally {
    setGoogleTokenVerifier(null);
  }
});
