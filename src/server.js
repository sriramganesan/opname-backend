require('dotenv').config();
const { buildApp } = require('./app');

async function start() {
  const app = buildApp();
  try {
    await app.listen({ port: process.env.PORT || 3000, host: '0.0.0.0' });
    app.log.info('Opname backend running');
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
