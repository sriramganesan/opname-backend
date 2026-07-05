// server.js — Opname AI Receptionist backend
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
    description:
      'Transfer the caller to a real human. Use when: (1) caller explicitly asks for a person, (2) you cannot understand after one clarification attempt, or (3) the situation is too complex or sensitive.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Reason for transfer (for logs)' },
      },
      required: ['reason'],
    },
  },
];

// Bilingual welcome — asks caller to pick language
const WELCOME_GREETING =
  'Welcome! For Dutch press 1 or say Nederlands. ' +
  'Voor Nederlands, druk 1 of zeg Nederlands. ' +
  'For English, press 2 or say English.';

// Detect language from first caller utterance
function detectLanguage(text) {
  const t = (text || '').toLowerCase().trim();
  // Dutch signals
  if (
    t.includes('nederlands') ||
    t.includes('dutch') ||
    t === '1' ||
    t.includes('neder') ||
    t.includes('nl')
  ) return 'nl';
  // English signals
  if (
    t.includes('english') ||
    t.includes('engels') ||
    t === '2' ||
    t.includes('eng')
  ) return 'en';
  // Fallback: if they just start speaking Dutch or English, detect by common words
  const dutchWords = ['ik', 'wil', 'een', 'afspraak', 'maken', 'hallo', 'goedemiddag', 'graag', 'kan'];
  const englishWords = ['i', 'want', 'appointment', 'hello', 'hi', 'good', 'please', 'can', 'would'];
  const words = t.split(/\s+/);
  let dutchScore = words.filter(w => dutchWords.includes(w)).length;
  let englishScore = words.filter(w => englishWords.includes(w)).length;
  if (dutchScore > englishScore) return 'nl';
  if (englishScore > dutchScore) return 'en';
  return 'nl'; // default to Dutch for NL market
}

app.post('/voice', async (req, reply) => {
  const publicUrl = process.env.PUBLIC_URL || '';
  const wsHost = publicUrl.replace(/^https?:\/\//, '');
  const xmlDecl = '<?xml version="1.0" encoding="UTF-8"?>';

  const twiml =
    xmlDecl +
    '\n<Response>\n  <Connect>\n    <ConversationRelay' +
    '\n      url="wss://' + wsHost + '/ws"' +
    '\n      welcomeGreeting="' + WELCOME_GREETING + '"' +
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
    let lang = null; // null = not yet chosen

    socket.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      switch (msg.type) {

        case 'setup': {
          callSid = msg.callSid;
          const callerNumber = msg.from || null;
          const calledNumber = msg.to || process.env.TWILIO_PHONE_NUMBER;
          business = await getBusinessByPhone(calledNumber);
          conversationHistory = [];
          await createCallRecord(callSid, business.id || null, callerNumber);
          // Don't send a greeting here — welcomeGreeting in TwiML handles it
          break;
        }

        case 'prompt': {
          if (!business || escalated) return;

          const callerText = msg.voicePrompt;
          if (!callerText || !callerText.trim()) return;

          // ── Language selection on first turn ──────────────────────────
          if (!lang) {
            lang = detectLanguage(callerText);

            const langGreeting = lang === 'nl'
              ? 'Goedemiddag, u spreekt met ' + business.agent_name +
                ' van ' + business.name + '. Waarmee kan ik u helpen?'
              : 'Good afternoon, you are speaking with ' + business.agent_name +
                ' from ' + business.name + '. How can I help you?';

            socket.send(JSON.stringify({
              type: 'text',
              token: langGreeting,
              last: true,
            }));

            await appendTranscriptTurn(callSid, 'agent', langGreeting);
            await appendTranscriptTurn(callSid, 'caller', callerText);
            // Don't push language-selection turn to Claude history
            // — start fresh with the greeting as context
            conversationHistory.push({
              role: 'assistant',
              content: langGreeting,
            });
            break;
          }

          // ── Normal conversation turn ───────────────────────────────────
          conversationHistory.push({ role: 'user', content: callerText });
          await appendTranscriptTurn(callSid, 'caller', callerText);

          let aiText = '';
          let toolUsed = null;

          try {
            const response = await anthropic.messages.create({
              model: 'claude-sonnet-4-6',
              max_tokens: 300,
              system: buildSystemPrompt(business, lang),
              tools: TOOLS,
              messages: conversationHistory,
            });

            for (const block of response.content) {
              if (block.type === 'tool_use' && block.name === 'escalate_to_human') {
                toolUsed = 'escalate_to_human';
                break;
              }
              if (block.type === 'text') aiText += block.text;
            }
          } catch (err) {
            app.log.error({ err }, 'Claude API error');
            aiText = lang === 'nl'
              ? 'Sorry, er is even een technisch probleem. Kunt u het over een moment opnieuw proberen?'
              : 'Sorry, there is a technical issue. Could you please try again in a moment?';
          }

          // ── Escalation ────────────────────────────────────────────────
          if (toolUsed === 'escalate_to_human') {
            escalated = true;
            outcome = 'escalated_connected';

            const transitionLine = lang === 'nl'
              ? 'Ik verbind u door met een medewerker, één moment.'
              : 'Let me connect you with a team member, one moment.';

            socket.send(JSON.stringify({ type: 'text', token: transitionLine, last: true }));
            await appendTranscriptTurn(callSid, 'agent', transitionLine);
            await new Promise(r => setTimeout(r, 1500));

            try {
              await twilioClient.calls(callSid).update({
                twiml: '<Response><Dial timeout="20" action="' +
                  process.env.PUBLIC_URL + '/escalation-outcome"><Number>' +
                  (business.owner_phone || process.env.OWNER_PHONE) +
                  '</Number></Dial></Response>',
              });
            } catch (err) {
              app.log.error({ err }, 'Escalation dial failed');
              escalated = false;
              outcome = 'escalated_no_answer';
              const fallback = lang === 'nl'
                ? 'De medewerker is even niet bereikbaar. Mag ik uw naam en telefoonnummer noteren zodat we u zo snel mogelijk terugbellen?'
                : 'The team member is unavailable right now. May I take your name and number so we can call you back as soon as possible?';
              socket.send(JSON.stringify({ type: 'text', token: fallback, last: true }));
              await appendTranscriptTurn(callSid, 'agent', fallback);
            }
            break;
          }

          // ── Normal reply ──────────────────────────────────────────────
          if (!aiText.trim()) {
            aiText = lang === 'nl'
              ? 'Sorry, kunt u dat herhalen?'
              : 'Sorry, could you repeat that?';
          }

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
          break;

        default:
          break;
      }
    });

    socket.on('close', async () => {
      if (callSid) {
        await finaliseCall(callSid, outcome);
        app.log.info({ callSid, outcome }, 'Call ended');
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
