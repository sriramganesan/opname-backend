// server.js — Opname AI Receptionist backend
// Stable version: Google TTS (working), bilingual, freeze-resistant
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
    description: 'Transfer the caller to a real human agent.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Reason for transfer' },
      },
      required: ['reason'],
    },
  },
];

function detectLanguage(text) {
  const t = (text || '').toLowerCase().trim();
  if (t.includes('english') || t.includes('engels') || t === '2') return 'en';
  if (t.includes('nederlands') || t.includes('dutch') || t === '1') return 'nl';
  const dutchWords = ['ik', 'wil', 'een', 'afspraak', 'maken', 'hallo', 'goedemiddag', 'graag', 'kan', 'wat', 'kost', 'voor', 'mijn'];
  const englishWords = ['i', 'want', 'appointment', 'hello', 'hi', 'please', 'can', 'would', 'like', 'help', 'book', 'schedule'];
  const words = t.split(/\s+/);
  const nl = words.filter(w => dutchWords.includes(w)).length;
  const en = words.filter(w => englishWords.includes(w)).length;
  if (en > nl) return 'en';
  return 'nl';
}

app.post('/voice', async (req, reply) => {
  const publicUrl = process.env.PUBLIC_URL || '';
  const wsHost = publicUrl.replace(/^https?:\/\//, '');
  const xmlDecl = '<?xml version="1.0" encoding="UTF-8"?>';

  // Simple, proven TwiML — Google TTS, Dutch by default
  // No ElevenLabs yet — stabilize first, add later
  const twiml =
    xmlDecl +
    '\n<Response>\n  <Connect>\n    <ConversationRelay' +
    '\n      url="wss://' + wsHost + '/ws"' +
    '\n      transcriptionProvider="deepgram"' +
    '\n      speechModel="nova-3-general"' +
    '\n      language="nl-NL"' +
    '\n      ttsProvider="google"' +
    '\n      voice="nl-NL-Standard-D"' +
    '\n    />\n  </Connect>\n</Response>';

  reply.type('text/xml').send(twiml);
});

app.register(async function wsRoutes(app) {
  app.get('/ws', { websocket: true }, (socket, req) => {
    let callSid = null;
    let business = null;
    let conversationHistory = [];
    let escalated = false;
    let outcome = 'unresolved';
    let lang = null;
    let greeted = false;

    // Safety net — if no message in 10 seconds after setup, send a greeting anyway
    let greetingTimer = null;

    socket.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      app.log.info({ type: msg.type, callSid }, 'WS message received');

      switch (msg.type) {

        case 'setup': {
          callSid = msg.callSid;
          const callerNumber = msg.from || null;
          const calledNumber = msg.to || process.env.TWILIO_PHONE_NUMBER;

          app.log.info({ callSid, calledNumber }, 'Call setup');

          business = await getBusinessByPhone(calledNumber);
          conversationHistory = [];
          await createCallRecord(callSid, business.id || null, callerNumber);

          // Send greeting immediately on setup — don't wait for caller to speak first
          // This fixes the "Eva freezes" issue
          const greeting =
            'Goedemiddag, u spreekt met ' + business.agent_name +
            ' van ' + business.name +
            '. Voor Nederlands, spreek gewoon. For English, just speak English.';

          lang = 'nl'; // default until caller speaks
          greeted = true;

          socket.send(JSON.stringify({
            type: 'text',
            token: greeting,
            last: true,
          }));

          await appendTranscriptTurn(callSid, 'agent', greeting);
          conversationHistory.push({ role: 'assistant', content: greeting });

          app.log.info({ callSid }, 'Greeting sent');
          break;
        }

        case 'prompt': {
          if (!business || escalated) return;
          const callerText = msg.voicePrompt;
          if (!callerText || !callerText.trim()) return;

          app.log.info({ callSid, callerText }, 'Caller spoke');

          // Detect language from first real caller utterance
          if (conversationHistory.length <= 1) {
            lang = detectLanguage(callerText);
            app.log.info({ callSid, lang }, 'Language detected');
          }

          conversationHistory.push({ role: 'user', content: callerText });
          await appendTranscriptTurn(callSid, 'caller', callerText);

          let aiText = '';
          let toolUsed = null;

          try {
            app.log.info({ callSid }, 'Calling Claude');
            const response = await anthropic.messages.create({
              model: 'claude-sonnet-4-6',
              max_tokens: 300,
              system: buildSystemPrompt(business, lang),
              tools: TOOLS,
              messages: conversationHistory,
            });
            app.log.info({ callSid, stopReason: response.stop_reason }, 'Claude responded');

            for (const block of response.content) {
              if (block.type === 'tool_use' && block.name === 'escalate_to_human') {
                toolUsed = 'escalate_to_human';
                break;
              }
              if (block.type === 'text') aiText += block.text;
            }
          } catch (err) {
            app.log.error({ err, callSid }, 'Claude API error');
            aiText = lang === 'nl'
              ? 'Sorry, er is even een technisch probleem. Kunt u het over een moment opnieuw proberen?'
              : 'Sorry, there is a technical issue. Please try again in a moment.';
          }

          // Escalation
          if (toolUsed === 'escalate_to_human') {
            escalated = true;
            outcome = 'escalated_connected';
            const line = lang === 'nl'
              ? 'Ik verbind u door met een medewerker, één moment.'
              : 'Let me connect you with a team member, one moment.';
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
              const fallback = lang === 'nl'
                ? 'De medewerker is niet bereikbaar. Mag ik uw naam en telefoonnummer noteren?'
                : 'The team member is unavailable. May I take your name and number?';
              socket.send(JSON.stringify({ type: 'text', token: fallback, last: true }));
              await appendTranscriptTurn(callSid, 'agent', fallback);
            }
            break;
          }

          // Normal reply
          if (!aiText.trim()) {
            aiText = lang === 'nl' ? 'Sorry, kunt u dat herhalen?' : 'Sorry, could you repeat that?';
          }

          app.log.info({ callSid, aiText: aiText.slice(0, 80) }, 'Sending reply');
          socket.send(JSON.stringify({ type: 'text', token: aiText, last: true }));
          conversationHistory.push({ role: 'assistant', content: aiText });
          await appendTranscriptTurn(callSid, 'agent', aiText);

          const lower = aiText.toLowerCase();
          if (lower.includes('afspraak') && lower.includes('ingeplan')) outcome = 'booked';
          else if (lower.includes('appointment') && lower.includes('scheduled')) outcome = 'booked';
          else if (lower.includes('noteert') || lower.includes('bericht') || lower.includes('message')) outcome = 'message_taken';
          break;
        }

        case 'interrupt':
          app.log.info({ callSid }, 'Caller interrupted');
          break;

        case 'error':
          app.log.error({ callSid, error: msg }, 'ConversationRelay error');
          break;

        default:
          app.log.info({ callSid, type: msg.type }, 'Unknown message type');
          break;
      }
    });

    socket.on('close', async (code, reason) => {
      clearTimeout(greetingTimer);
      app.log.info({ callSid, outcome, code }, 'Call ended');
      if (callSid) {
        await finaliseCall(callSid, outcome);
      }
    });

    socket.on('error', (err) => {
      app.log.error({ err, callSid }, 'WebSocket error');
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
    xmlDecl + '<Response><Say language="nl-NL">Bedankt voor uw geduld. Tot ziens.</Say><Hangup/></Response>'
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
