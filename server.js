// server.js — Opname AI Receptionist backend
// Wires: Twilio ConversationRelay ↔ WebSocket ↔ Claude ↔ Supabase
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
  logCorrection,
  finaliseCall,
} = require('./db');

// ── Clients ────────────────────────────────────────────────────────────────
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// ── Fastify setup ──────────────────────────────────────────────────────────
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

// ── Tool definition for Claude — escalate_to_human ─────────────────────────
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

// ── /voice — called by Twilio when a call comes in ────────────────────────
// Returns TwiML telling Twilio to open a ConversationRelay WebSocket
app.post('/voice', async (req, reply) => {
  const calledNumber = req.body?.Called || process.env.TWILIO_PHONE_NUMBER;
  const publicUrl = process.env.PUBLIC_URL;

  // Build the greeting using business name from env/DB
  // (Full DB lookup happens in the WebSocket handler once we have callSid)
  const greeting =
    `Goedemiddag, u spreekt met ${process.env.DEFAULT_AGENT_NAME || 'Eva'} ` +
    `van ${process.env.DEFAULT_BUSINESS_NAME || 'ons bedrijf'}. ` +
    `Waarmee kan ik u helpen?`;

  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay
      url="wss://${publicUrl.replace(/^https?:\/\//, '')}/ws"
      welcomeGreeting="${greeting}"
      transcriptionProvider="deepgram"
      speechModel="nova-3-general"
      language="nl-NL"
      ttsProvider="google"
      voice="nl-NL-Standard-D"
    />
  </Connect>
</Response>`;

  reply.type('text/xml').send(twiml);
});

// ── /ws — ConversationRelay WebSocket ─────────────────────────────────────
app.register(async function wsRoutes(app) {
  app.get('/ws', { websocket: true }, (socket, req) => {
    // Per-call state
    let callSid = null;
    let business = null;
    let conversationHistory = [];  // [{role, content}] sent to Claude
    let callDbId = null;
    let escalated = false;
    let outcome = 'unresolved';

    // ── Handle messages from ConversationRelay ──────────────────────────
    socket.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      switch (msg.type) {

        // ── setup: fired once at call start ──────────────────────────────
        case 'setup': {
          callSid = msg.callSid;
          const callerNumber = msg.from || null;
          const calledNumber = msg.to || process.env.TWILIO_PHONE_NUMBER;

          // Load business profile
          business = await getBusinessByPhone(calledNumber);

          // Update greeting with correct business name now that we have it
          const correctGreeting =
            `Goedemiddag, u spreekt met ${business.agent_name} ` +
            `van ${business.name}. Waarmee kan ik u helpen?`;

          // Seed conversation history with system prompt
          conversationHistory = [];

          // Create DB record
          const record = await createCallRecord(
            callSid, business.id || null, callerNumber
          );
          callDbId = record?.id;

          // Send corrected greeting to caller
          socket.send(JSON.stringify({
            type: 'text',
            token: correctGreeting,
            last: true,
          }));

          await appendTranscriptTurn(callSid, 'agent', correctGreeting);
          break;
        }

        // ── prompt: fired when caller finishes speaking ───────────────────
        case 'prompt': {
          if (!business || escalated) return;

          const callerText = msg.voicePrompt;
          if (!callerText?.trim()) return;

          // Log caller turn
          conversationHistory.push({ role: 'user', content: callerText });
          await appendTranscriptTurn(callSid, 'caller', callerText);

          // Call Claude
          let aiText = '';
          let toolUsed = null;

          try {
            const response = await anthropic.messages.create({
              model: 'claude-sonnet-4-6',
              max_tokens: 300,       // keep replies short for voice
              system: buildSystemPrompt(business),
              tools: TOOLS,
              messages: conversationHistory,
            });

            // Check if Claude wants to escalate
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

          // ── Escalation path ──────────────────────────────────────────
          if (toolUsed === 'escalate_to_human') {
            escalated = true;
            outcome = 'escalated_connected'; // optimistic; updated if no answer

            const transitionLine = 'Ik verbind u door met een medewerker, één moment.';
            socket.send(JSON.stringify({ type: 'text', token: transitionLine, last: true }));
            await appendTranscriptTurn(callSid, 'agent', transitionLine);

            // Brief pause so the transition line plays before transfer
            await new Promise(r => setTimeout(r, 1500));

            // Tell Twilio to dial owner and bridge the call
            try {
              await twilioClient.calls(callSid).update({
                twiml: `<Response>
  <Dial timeout="20" action="${process.env.PUBLIC_URL}/escalation-outcome">
    <Number>${business.owner_phone || process.env.OWNER_PHONE}</Number>
  </Dial>
</Response>`,
              });
            } catch (err) {
              app.log.error({ err }, 'Escalation dial failed');
              // Fall back to message-taking
              escalated = false;
              outcome = 'escalated_no_answer';
              const fallback = 'De medewerker is even niet bereikbaar. Mag ik uw naam en telefoonnummer noteren zodat we u zo snel mogelijk terugbellen?';
              socket.send(JSON.stringify({ type: 'text', token: fallback, last: true }));
              await appendTranscriptTurn(callSid, 'agent', fallback);
            }
            break;
          }

          // ── Normal reply path ─────────────────────────────────────────
          if (!aiText.trim()) {
            aiText = 'Sorry, kunt u dat herhalen?';
          }

          // Stream reply token-by-token to ConversationRelay
          // (short replies: send as single token for simplicity)
          socket.send(JSON.stringify({
            type: 'text',
            token: aiText,
            last: true,
          }));

          // Log AI turn
          conversationHistory.push({ role: 'assistant', content: aiText });
          await appendTranscriptTurn(callSid, 'agent', aiText);

          // Detect outcome keywords to update DB outcome
          const lower = aiText.toLowerCase();
          if (lower.includes('afspraak') && lower.includes('ingeplan')) {
            outcome = 'booked';
          } else if (lower.includes('noteert') || lower.includes('bericht')) {
            outcome = 'message_taken';
          }
          break;
        }

        // ── interrupt: caller spoke while AI was talking ─────────────────
        case 'interrupt': {
          // ConversationRelay handles barge-in automatically
          // Nothing extra needed unless you want to log it
          break;
        }

        default:
          break;
      }
    });

    // ── Call ended ────────────────────────────────────────────────────────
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

// ── /escalation-outcome — Twilio calls this after the <Dial> completes ───
// Updates the DB record with whether the owner answered or not
app.post('/escalation-outcome', async (req, reply) => {
  const callSid = req.body?.CallSid;
  const dialStatus = req.body?.DialCallStatus; // 'completed', 'no-answer', 'busy', etc.

  if (callSid) {
    const outcome = dialStatus === 'completed'
      ? 'escalated_connected'
      : 'escalated_no_answer';
    await finaliseCall(callSid, outcome);
  }

  // End the call gracefully
  reply.type('text/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="nl-NL">Bedankt voor uw geduld. Tot ziens.</Say>
  <Hangup/>
</Response>`);
});

// ── /health — for Render's health check ──────────────────────────────────
app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }));

// ── Start ─────────────────────────────────────────────────────────────────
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
