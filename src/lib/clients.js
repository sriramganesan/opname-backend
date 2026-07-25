const Anthropic = require('@anthropic-ai/sdk');
const twilio = require('twilio');

function createClients() {
  return {
    anthropic: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }),
    twilioClient: twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    ),
  };
}

module.exports = { createClients };
