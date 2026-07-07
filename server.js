// server.js — Opname AI Receptionist backend
// One codebase, multiple markets (NL/US), language per business
require('dotenv').config();

const Fastify = require('fastify');
const fastifyWs = require('@fastify/websocket');
const Anthropic = require('@anthropic-ai/sdk');
const twilio = require('twilio');
const { buildSystemPrompt } = require('./prompt');
const {
  getBusinessByPhone,
  createCallRecord,
  appendTranscriptTurn,
  finaliseCall,
} = require('./db');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const app = Fastify({ logger: true });
app.register(fastifyWs);
app.addContentTypeParser(
  'application/x-www-form-urlencoded',
  { parseAs: 'string' },
  (req, body, done) => {
    const parsed = Object.fromEntries(new URLSearchParams(body));
    done(null, parsed);
  }
);

const TOOLS = [
  {
    name: 'escalate_to_human',
    description: 'Transfer the caller to a real human agent. Use when: caller asks for a person, you cannot understand after one attempt, or situation is too complex.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Reason for transfer' },
      },
      required: ['reason'],
    },
  },
];

// Language config — controls STT and TTS settings per language
function getLanguageConfig(lang) {
  const configs = {
    nl: {
      sttLanguage: 'nl-NL',
      speechModel: 'nova-3-general',
      ttsProvider: 'google',
      ttsVoice: 'nl-NL-Wavenet-D',
      // Domain-specific hints help Deepgram recognise Dutch automotive/business terms
      hints: 'APK,keuring,onderhoud,reparatie,afspraak,inplannen,band,wissel,motorolie,rem,uitlaat,diagnose,garage,werkplaats,rijbewijs,verzekering,vrijdag,maandag,dinsdag,woensdag,donderdag,zaterdag',
    },
    en: {
      sttLanguage: 'en-US',
      speechModel: 'nova-3',
      ttsProvider: 'ElevenLabs',
      ttsVoice: process.env.ELEVENLABS_VOICE_ID || 'cgSgspJ2msm6clMCkdW9',
      // Domain hints for US auto repair
      hints: 'oil change,tire rotation,brake inspection,emissions,APK,appointment,schedule,estimate,repair,diagnostic,alignment,transmission,engine,filter,coolant,battery,warranty',
    },
  };
  return configs[lang] || configs.nl;
}

// Build greeting based on language
function buildGreeting(business) {
  const lang = business.language || 'nl';
  if (lang === 'en') {
    return 'Good afternoon, you have reached ' + business.name +
      ', this is ' + business.agent_name + '. How can I help you today?';
  }
  return 'Goedemiddag, u spreekt met ' + business.agent_name +
    ' van ' + business.name + '. Waarmee kan ik u helpen?';
}

// /voice — Twilio calls this when a call comes in
// Does a DB lookup to get language config BEFORE building TwiML
app.post('/voice', async (req, reply) => {
  const publicUrl = process.env.PUBLIC_URL || '';
  const wsHost = publicUrl.replace(/^https?:\/\//, '');
  const calledNumber = req.body?.Called || process.env.TWILIO_PHONE_NUMBER;

  // Look up business now so we can set the right STT/TTS language
  const business = await getBusinessByPhone(calledNumber);
  const lang = business.language || 'nl';
  const config = getLanguageConfig(lang);
  const greeting = buildGreeting(business);

  app.log.info({ calledNumber, lang, businessName: business.name }, 'Incoming call');

  const xmlDecl = '<?xml version="1.0" encoding="UTF-8"?>';

  // Build ElevenLabs API key attribute only when using ElevenLabs
  const elevenLabsAttr = config.ttsProvider === 'ElevenLabs' && process.env.ELEVENLABS_API_KEY
    ? '\n      elevenlabsApiKey="' + process.env.ELEVENLABS_API_KEY + '"'
    : '';

  const twiml =
    xmlDecl +
    '\n<Response>\n  <Connect>\n    <ConversationRelay' +
    '\n      url="wss://' + wsHost + '/ws"' +
    '\n      welcomeGreeting="' + greeting + '"' +
    '\n      transcriptionProvider="deepgram"' +
    '\n      speechModel="' + config.speechModel + '"' +
    '\n      language="' + config.sttLanguage + '"' +
    '\n      ttsProvider="' + config.ttsProvider + '"' +
    '\n      voice="' + config.ttsVoice + '"' +
    elevenLabsAttr +
    '\n      interruptible="any"' +
    '\n      hints="' + config.hints + '"' +
    '\n    />\n  </Connect>\n</Response>';

  reply.type('text/xml').send(twiml);
});

// /ws — ConversationRelay WebSocket
app.register(async function wsRoutes(app) {
  app.get('/ws', { websocket: true }, (socket, req) => {
    let callSid = null;
    let business = null;
    let lang = 'nl';
    let conversationHistory = [];
    let escalated = false;
    let outcome = 'unresolved';

    socket.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      app.log.info({ type: msg.type, callSid }, 'WS message');

      switch (msg.type) {

        case 'setup': {
          callSid = msg.callSid;
          const callerNumber = msg.from || null;
          const calledNumber = msg.to || process.env.TWILIO_PHONE_NUMBER;

          business = await getBusinessByPhone(calledNumber);
          lang = business.language || 'nl';
          conversationHistory = [];

          await createCallRecord(callSid, business.id || null, callerNumber);

          // Greeting already played via welcomeGreeting in TwiML
          // Seed conversation history with it so Claude has context
          const greeting = buildGreeting(business);
          conversationHistory.push({ role: 'assistant', content: greeting });
          await appendTranscriptTurn(callSid, 'agent', greeting);

          app.log.info({ callSid, lang, businessName: business.name }, 'Call ready');
          break;
        }

        case 'prompt': {
          if (!business || escalated) return;
          const callerText = msg.voicePrompt;
          if (!callerText || !callerText.trim()) return;

          app.log.info({ callSid, callerText, lang }, 'Caller spoke');

          conversationHistory.push({ role: 'user', content: callerText });
          await appendTranscriptTurn(callSid, 'caller', callerText);

          let aiText = '';
          let toolUsed = null;

          try {
            app.log.info({ callSid }, 'Calling Claude (streaming)');

            // Stream Claude's response token by token
            // First token reaches the caller in ~400-600ms instead of waiting for the full reply
            let streamBuffer = '';
            let firstTokenSent = false;

            const stream = await anthropic.messages.stream({
              model: 'claude-sonnet-4-6',
              max_tokens: 300,
              system: buildSystemPrompt(business, lang),
              tools: TOOLS,
              messages: conversationHistory,
            });

            for await (const event of stream) {
              // Tool use detected — stop streaming text, handle escalation below
              if (event.type === 'content_block_start' && event.content_block?.type === 'tool_use') {
                toolUsed = event.content_block.name;
                break;
              }

              // Stream text delta tokens
              if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
                const token = event.delta.text;
                streamBuffer += token;
                aiText += token;

                // Send the first meaningful chunk immediately — don't wait for the full sentence
                // This is what makes the response feel instant
                if (!firstTokenSent && streamBuffer.length >= 12) {
                  socket.send(JSON.stringify({ type: 'text', token: streamBuffer, last: false }));
                  firstTokenSent = true;
                  streamBuffer = '';
                } else if (firstTokenSent && token) {
                  // Stream remaining tokens one at a time
                  socket.send(JSON.stringify({ type: 'text', token, last: false }));
                }
              }
            }

            // Send any remaining buffered text with last: true to signal end of response
            if (streamBuffer && !firstTokenSent) {
              // Entire response was short enough to not trigger firstTokenSent
              socket.send(JSON.stringify({ type: 'text', token: streamBuffer, last: true }));
            } else if (firstTokenSent) {
              // Signal end of stream
              socket.send(JSON.stringify({ type: 'text', token: '', last: true }));
            }

            app.log.info({ callSid, aiText: aiText.slice(0, 80) }, 'Claude stream done');

          } catch (err) {
            app.log.error({ err, callSid }, 'Claude error');
            aiText = lang === 'en'
              ? 'Sorry, there is a technical issue. Please try again in a moment.'
              : 'Sorry, er is even een technisch probleem. Kunt u het over een moment opnieuw proberen?';
            socket.send(JSON.stringify({ type: 'text', token: aiText, last: true }));
          }

          // Escalation
          if (toolUsed === 'escalate_to_human') {
            escalated = true;
            outcome = 'escalated_connected';
            const line = lang === 'en'
              ? 'Let me connect you with a team member, one moment.'
              : 'Ik verbind u door met een medewerker, één moment.';
            socket.send(JSON.stringify({ type: 'text', token: line, last: true }));
            await appendTranscriptTurn(callSid, 'agent', line);
            await new Promise(r => setTimeout(r, 1500));
            try {
              await twilioClient.calls(callSid).update({
                twiml: '<Response><Dial timeout="20" action="' +
                  process.env.PUBLIC_URL + '/escalation-outcome"><Number>' +
                  (business.owner_phone || process.env.OWNER_PHONE) +
                  '</Number></Dial></Response>',
              });
            } catch (err) {
              app.log.error({ err, callSid }, 'Escalation failed');
              escalated = false;
              outcome = 'escalated_no_answer';
              const fallback = lang === 'en'
                ? 'The team member is unavailable. May I take your name and number so we can call you back?'
                : 'De medewerker is niet bereikbaar. Mag ik uw naam en telefoonnummer noteren?';
              socket.send(JSON.stringify({ type: 'text', token: fallback, last: true }));
              await appendTranscriptTurn(callSid, 'agent', fallback);
            }
            break;
          }

          // Normal reply — streaming already sent the response above
          // Just handle the fallback case and update conversation history
          if (!aiText.trim()) {
            aiText = lang === 'en' ? 'Sorry, could you repeat that?' : 'Sorry, kunt u dat herhalen?';
            socket.send(JSON.stringify({ type: 'text', token: aiText, last: true }));
          }

          app.log.info({ callSid, aiText: aiText.slice(0, 80) }, 'Reply complete');
          conversationHistory.push({ role: 'assistant', content: aiText });
          await appendTranscriptTurn(callSid, 'agent', aiText);

          const lower = aiText.toLowerCase();
          if (lower.includes('scheduled') || (lower.includes('afspraak') && lower.includes('ingeplan'))) outcome = 'booked';
          else if (lower.includes('message') || lower.includes('noteert') || lower.includes('bericht')) outcome = 'message_taken';
          break;
        }

        case 'interrupt':
          app.log.info({ callSid }, 'Interrupted');
          break;

        case 'error':
          app.log.error({ callSid, error: msg }, 'ConversationRelay error');
          break;

        default:
          app.log.info({ callSid, type: msg.type }, 'Unknown message');
          break;
      }
    });

    socket.on('close', async (code) => {
      app.log.info({ callSid, outcome, code }, 'Call ended');
      if (callSid) await finaliseCall(callSid, outcome);
    });

    socket.on('error', (err) => {
      app.log.error({ err, callSid }, 'WS error');
    });
  });
});

app.post('/escalation-outcome', async (req, reply) => {
  const callSid = req.body && req.body.CallSid;
  const dialStatus = req.body && req.body.DialCallStatus;
  if (callSid) {
    const o = dialStatus === 'completed' ? 'escalated_connected' : 'escalated_no_answer';
    await finaliseCall(callSid, o);
  }
  const xmlDecl = '<?xml version="1.0" encoding="UTF-8"?>';
  reply.type('text/xml').send(
    xmlDecl + '<Response><Say>Thank you for your patience. Goodbye.</Say><Hangup/></Response>'
  );
});

app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }));

const start = async () => {
  try {
    await app.listen({ port: process.env.PORT || 3000, host: '0.0.0.0' });
    app.log.info('Opname backend running');
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
