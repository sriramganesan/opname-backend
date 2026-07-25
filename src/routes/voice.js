const { getBusinessByPhone } = require('../../db');
const { getLanguageConfig, buildGreeting } = require('../config/language');

async function voiceRoutes(app) {
  app.post('/voice', async (req, reply) => {
    const publicUrl = process.env.PUBLIC_URL || '';
    const wsHost = publicUrl.replace(/^https?:\/\//, '');
    const calledNumber = req.body?.Called || process.env.TWILIO_PHONE_NUMBER;

    const business = await getBusinessByPhone(calledNumber);
    const lang = business.language || 'nl';
    const config = getLanguageConfig(lang);
    const greeting = buildGreeting(business);

    app.log.info({ calledNumber, lang, businessName: business.name }, 'Incoming call');

    const elevenLabsAttr = config.ttsProvider === 'ElevenLabs' && process.env.ELEVENLABS_API_KEY
      ? '\n      elevenlabsApiKey="' + process.env.ELEVENLABS_API_KEY + '"'
      : '';

    const twiml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '\n<Response>\n  <Connect>\n    <ConversationRelay' +
      '\n      url="wss://' + wsHost + '/ws"' +
      '\n      welcomeGreeting="' + greeting + '"' +
      '\n      transcriptionProvider="deepgram"' +
      '\n      speechModel="' + config.speechModel + '"' +
      '\n      language="' + config.sttLanguage + '"' +
      '\n      ttsProvider="' + config.ttsProvider + '"' +
      '\n      voice="' + config.ttsVoice + '"' +
      elevenLabsAttr +
      '\n      interruptible="speech"' +
      '\n      interruptSensitivity="medium"' +
      '\n      hints="' + config.hints + '"' +
      '\n    />\n  </Connect>\n</Response>';

    reply.type('text/xml').send(twiml);
  });
}

module.exports = voiceRoutes;
