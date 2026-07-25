const { finaliseCall } = require('../../db');

async function escalationRoutes(app) {
  app.post('/escalation-outcome', async (req, reply) => {
    const callSid = req.body && req.body.CallSid;
    const dialStatus = req.body && req.body.DialCallStatus;
    if (callSid) {
      const outcome = dialStatus === 'completed' ? 'escalated_connected' : 'escalated_no_answer';
      await finaliseCall(callSid, outcome);
    }
    reply.type('text/xml').send(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thank you for your patience. Goodbye.</Say><Hangup/></Response>'
    );
  });
}

module.exports = escalationRoutes;
