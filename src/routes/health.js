async function healthRoutes(app) {
  app.get('/', async () => ({
    service: 'opname-backend',
    status: 'running',
    health: '/health',
  }));

  app.get('/health', async () => ({
    status: 'ok',
    service: 'opname-backend',
    version: process.env.RENDER_GIT_COMMIT || process.env.npm_package_version || 'unknown',
    ts: new Date().toISOString(),
  }));
}

module.exports = healthRoutes;
