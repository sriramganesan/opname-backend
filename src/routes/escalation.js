const { finaliseCall } = require('../../db');
const { getLanguageConfig } = require('../config/language');
const { escapeXml } = require('../utils/xml');

async function escalationRoutes(app) {
  app.post('/escalation-outcome', async (req, reply) => {
    const callSid = req.body?.CallSid;
    const dialStatus = req.body?.DialCallStatus;
    const requestedLang = req.query?.lang || 'en';
    const connected = dialStatus === 'completed';

    if (callSid) {
      await finaliseCall(callSid, connected ? 'escalated_connected' : 'escalated_no_answer');
    }

    if (connected) {
      return reply.type('text/xml').send(
        '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>'
      );
    }

    const config = getLanguageConfig(requestedLang);
    return reply.type('text/xml').send(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>' +
      escapeXml(config.transferUnavailable) + '</Say><Hangup/></Response>'
    );
  });
}

module.exports = escalationRoutes;
