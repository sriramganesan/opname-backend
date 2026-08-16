const { getBusinessByPhone } = require('../../db');
const { getLanguageConfig, buildGreeting } = require('../config/language');
const { escapeXml } = require('../utils/xml');
const { DEMO_HUB, isDemoShowcaseEnabled, demoGreeting } = require('../config/demoScenarios');

async function voiceRoutes(app) {
  app.post('/voice', async (req, reply) => {
    const publicUrl = process.env.PUBLIC_URL || '';
    const wsHost = publicUrl.replace(/^https?:\/\//, '');
    const calledNumber = req.body?.Called || process.env.TWILIO_PHONE_NUMBER;

    const demoMode = isDemoShowcaseEnabled(calledNumber);
    const business = demoMode ? DEMO_HUB : await getBusinessByPhone(calledNumber);
    const lang = business.language || 'nl';
    const config = getLanguageConfig(lang);
    const greeting = demoMode ? demoGreeting() : buildGreeting(business);

    app.log.info({ calledNumber, lang, businessName: business.name, demoMode }, 'Incoming call');

    const twiml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '\n<Response>\n  <Connect action="' + escapeXml(publicUrl + '/conversation-complete') + '">\n    <ConversationRelay' +
      '\n      url="wss://' + escapeXml(wsHost) + '/ws"' +
      '\n      welcomeGreeting="' + escapeXml(greeting) + '"' +
      '\n      welcomeGreetingInterruptible="speech"' +
      '\n      transcriptionProvider="' + escapeXml(config.transcriptionProvider) + '"' +
      '\n      speechModel="' + escapeXml(config.speechModel) + '"' +
      '\n      language="' + escapeXml(config.sttLanguage) + '"' +
      '\n      ttsProvider="' + escapeXml(config.ttsProvider) + '"' +
      '\n      voice="' + escapeXml(config.ttsVoice) + '"' +
      '\n      interruptible="speech"' +
      '\n      interruptSensitivity="' + escapeXml(config.interruptSensitivity) + '"' +
      '\n      ignoreBackchannel="true"' +
      '\n      reportInputDuringAgentSpeech="none"' +
      '\n      preemptible="false"' +
      '\n      hints="' + escapeXml(config.hints) + '"' +
      '\n    />\n  </Connect>\n</Response>';

    reply.type('text/xml').send(twiml);
  });
}

module.exports = voiceRoutes;
