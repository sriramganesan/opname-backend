const Fastify = require('fastify');
const fastifyWs = require('@fastify/websocket');
const { createClients } = require('./lib/clients');
const voiceRoutes = require('./routes/voice');
const escalationRoutes = require('./routes/escalation');
const conversationCompleteRoutes = require('./routes/conversationComplete');
const healthRoutes = require('./routes/health');
const { registerIncomingCallWorkflow } = require('./workflows/incomingCallWorkflow');

function buildApp(options = {}) {
  const app = Fastify({ logger: options.logger ?? true });
  const clients = options.clients || createClients();

  app.register(fastifyWs);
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
  app.register(async function websocketRoutes(instance) {
    registerIncomingCallWorkflow(instance, clients);
  });

  return app;
}

module.exports = { buildApp };
