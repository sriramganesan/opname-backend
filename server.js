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
      'Verbindt de beller door naar een echte medewerker. Gebruik dit als: (1) de beller expliciet om een medewerker vraagt, (2) je na één verduidelijkingspoging nog steeds niet begrijpt wat de beller wil, of (3) de situatie te complex of gevoelig is voor de AI.',
    input_schema: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: 'Reden voor doorverbinden (voor de logboeken)',
        },
      },
      required: ['reason'],
    },
  },
];

app.post('/voice', async (req, reply) => {
  const publicUrl = process.env.PUBLIC_URL || '';
  const greeting =
    'Goedemiddag, u spreekt met ' +
    (process.env.DEFAULT_AGENT_NAME || 'Eva') +
    ' van ' +
    (process.env.DEFAULT_BUSINESS_NAME || 'ons bedrijf') +
    '. Waarmee kan ik u helpen?';

  const wsHost = publicUrl.replace(/^https?:\/\//, '');
  const xmlDeclaration = '<?xml version="1.0" encoding="UTF-8"?>';

  const twiml =
    xmlDeclaration +
    '\n<Response>\n  <Connect>\n    <ConversationRelay' +
    '\n      url="wss://' + wsHost + '/ws"' +
    '\n      welcomeGreeting="' + greeting + '"' +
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

    socket.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      switch (msg.type) {

        case 'setup': {
          callSid = msg.callSid;
          const callerNumber = msg.from || null;
          const calledNumber = msg.to || process.env.TWILIO_PHONE_NUMBER;

          business = await getBusinessByPhone(calledNumber);

          const correctGreeting =
            'Goedemiddag, u spreekt met ' + business.agent_name +
            ' van ' + business.name + '. Waarmee kan ik u helpen?';

          conversationHistory = [];

          await createCallRecord(callSid, business.id || null, callerNumber);

          socket.send(JSON.stringify({
            type: 'text',
            token: correctGreeting,
            last: true,
          }));

          await appendTranscriptTurn(callSid, 'agent', correctGreeting);
          break;
        }

        case 'prompt': {
          if (!business || escalated) return;

          const callerText = msg.voicePrompt;
          if (!callerText || !callerText.trim()) return;

          conversationHistory.push({ role: 'user', content: callerText });
          await appendTranscriptTurn(callSid, 'caller', callerText);

          let aiText = '';
          let toolUsed = null;

          try {
            const response = await anthropic.messages.create({
              model: 'claude-sonnet-4-6',
              max_tokens: 300,
              system: buildSystemPrompt(business),
              tools: TOOLS,
              messages: conversationHistory,
            });

            for (const block of response.content) {
              if (block.type === 'tool_use' && block.name === 'escalate_to_human') {
                toolUsed = 'escalate_to_human';
                break;
              }
              if (block.type === 'text') {
                aiText += block.text;
              }
            }
          } catch (err) {
            app.log.error({ err }, 'Claude API error');
            aiText = 'Sorry, er is even een technisch probleem. Kunt u het over een moment opnieuw proberen?';
          }

          if (toolUsed === 'escalate_to_human') {
            escalated = true;
            outcome = 'escalated_connected';

            const transitionLine = 'Ik verbind u door met een medewerker, één moment.';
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
              const fallback = 'De medewerker is even niet bereikbaar. Mag ik uw naam en telefoonnummer noteren zodat we u zo snel mogelijk terugbellen?';
              socket.send(JSON.stringify({ type: 'text', token: fallback, last: true }));
              await appendTranscriptTurn(callSid, 'agent', fallback);
            }
            break;
          }

          if (!aiText.trim()) {
            aiText = 'Sorry, kunt u dat herhalen?';
          }

          socket.send(JSON.stringify({
            type: 'text',
            token: aiText,
            last: true,
          }));

          conversationHistory.push({ role: 'assistant', content: aiText });
          await appendTranscriptTurn(callSid, 'agent', aiText);

          const lower = aiText.toLowerCase();
          if (lower.includes('afspraak') && lower.includes('ingeplan')) {
            outcome = 'booked';
          } else if (lower.includes('noteert') || lower.includes('bericht')) {
            outcome = 'message_taken';
          }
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
    const outcome = dialStatus === 'completed'
      ? 'escalated_connected'
      : 'escalated_no_answer';
    await finaliseCall(callSid, outcome);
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
