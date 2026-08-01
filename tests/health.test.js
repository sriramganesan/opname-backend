const test = require('node:test');
const assert = require('node:assert/strict');
const { buildApp } = require('../src/app');

const mockClients = {
  anthropic: {},
  twilioClient: {},
};

test('GET / returns service status', async (t) => {
  const app = buildApp({ logger: false, clients: mockClients });
  t.after(() => app.close());
  const response = await app.inject({ method: 'GET', url: '/' });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), {
    service: 'opname-backend',
    status: 'running',
    health: '/health',
  });
});

test('GET /health returns healthy status', async (t) => {
  const app = buildApp({ logger: false, clients: mockClients });
  t.after(() => app.close());
  const response = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'opname-backend');
  assert.ok(body.version);
  assert.ok(body.ts);
});
