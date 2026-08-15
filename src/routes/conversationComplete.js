const { getBusinessByPhone, finaliseCall } = require('../../db');
const { getLanguageConfig } = require('../config/language');
const { escapeXml } = require('../utils/xml');

function parseHandoffData(value) {
  if (!value) return null;
  try { return JSON.parse(value); } catch { return null; }
}

async function conversationCompleteRoutes(app) {
  app.post('/conversation-complete', async (req, reply) => {
    const callSid = req.body?.CallSid;
    const calledNumber = req.body?.To || process.env.TWILIO_PHONE_NUMBER;
    const handoff = parseHandoffData(req.body?.HandoffData);

    if (!handoff || handoff.reasonCode !== 'live-agent-handoff') {
      if (callSid) await finaliseCall(callSid, 'completed');
      return reply.type('text/xml').send(
        '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>'
      );
    }

    const business = await getBusinessByPhone(calledNumber);
    const destination = business.owner_phone || process.env.OWNER_PHONE;
    const publicUrl = process.env.PUBLIC_URL || '';
    const lang = business.language || 'nl';

    if (!destination) {
      app.log.error({ callSid, businessName: business.name }, 'No escalation destination configured');
      if (callSid) await finaliseCall(callSid, 'escalated_no_destination');
      const config = getLanguageConfig(business.language || 'nl');
      return reply.type('text/xml').send(
        '<?xml version="1.0" encoding="UTF-8"?><Response><Say>' +
        escapeXml(config.transferUnavailable) + '</Say><Hangup/></Response>'
      );
    }

    app.log.info({ callSid, businessName: business.name, destination }, 'Starting human handoff');
    if (callSid) await finaliseCall(callSid, 'escalation_requested');

    const twiml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<Response><Dial timeout="20" action="' + escapeXml(publicUrl + '/escalation-outcome?lang=' + encodeURIComponent(lang)) + '">' +
      '<Number>' + escapeXml(destination) + '</Number></Dial></Response>';

    return reply.type('text/xml').send(twiml);
  });
}

module.exports = conversationCompleteRoutes;
