const Fastify = require('fastify');
const fastifyWs = require('@fastify/websocket');
const fastifyCors = require('@fastify/cors');
const { createClients } = require('./lib/clients');
const voiceRoutes = require('./routes/voice');
const escalationRoutes = require('./routes/escalation');
const conversationCompleteRoutes = require('./routes/conversationComplete');
const healthRoutes = require('./routes/health');
const platformApiRoutes = require('./routes/platformApi');
const { registerIncomingCallWorkflow } = require('./workflows/incomingCallWorkflow');

function buildApp(options = {}) {
  const app = Fastify({ logger: options.logger ?? true });
  const clients = options.clients || createClients();
  app.decorate('clients', clients);

  app.register(fastifyWs);
  const allowedOrigins = (process.env.PLATFORM_ORIGIN || '').split(',').map((v) => v.trim()).filter(Boolean);
  app.register(fastifyCors, {
    origin: allowedOrigins.length ? allowedOrigins : true,
    methods: ['GET', 'POST', 'OPTIONS'],
  });
  app.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (req, body, done) => {
      done(null, Object.fromEntries(new URLSearchParams(body)));
    }
  );

  app.register(healthRoutes);
  app.register(voiceRoutes);
  app.register(escalationRoutes);
  app.register(conversationCompleteRoutes);
  app.register(platformApiRoutes);
  app.register(async function websocketRoutes(instance) {
    registerIncomingCallWorkflow(instance, clients);
  });

  return app;
}

module.exports = { buildApp };
