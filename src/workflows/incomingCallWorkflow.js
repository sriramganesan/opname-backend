const { buildSystemPrompt } = require('../../prompt');
const {
  getBusinessByPhone,
  createCallRecord,
  appendTranscriptTurn,
  finaliseCall,
} = require('../../db');
const { buildGreeting } = require('../config/language');
const { TOOLS } = require('../config/tools');

function registerIncomingCallWorkflow(app, { anthropic, twilioClient }) {
  app.get('/ws', { websocket: true }, (socket) => {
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
            let streamBuffer = '';
            let firstTokenSent = false;

            const stream = await anthropic.messages.stream({
              model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
              max_tokens: 300,
              system: buildSystemPrompt(business, lang),
              tools: TOOLS,
              messages: conversationHistory,
            });

            for await (const event of stream) {
              if (event.type === 'content_block_start' && event.content_block?.type === 'tool_use') {
                toolUsed = event.content_block.name;
                break;
              }

              if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
                const token = event.delta.text;
                streamBuffer += token;
                aiText += token;

                if (!firstTokenSent && streamBuffer.length >= 12) {
                  socket.send(JSON.stringify({ type: 'text', token: streamBuffer, last: false }));
                  firstTokenSent = true;
                  streamBuffer = '';
                } else if (firstTokenSent && token) {
                  socket.send(JSON.stringify({ type: 'text', token, last: false }));
                }
              }
            }

            if (streamBuffer && !firstTokenSent) {
              socket.send(JSON.stringify({ type: 'text', token: streamBuffer, last: true }));
            } else if (firstTokenSent) {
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

          if (toolUsed === 'escalate_to_human') {
            escalated = true;
            outcome = 'escalated_connected';
            const line = lang === 'en'
              ? 'Let me connect you with a team member, one moment.'
              : 'Ik verbind u door met een medewerker, één moment.';
            socket.send(JSON.stringify({ type: 'text', token: line, last: true }));
            await appendTranscriptTurn(callSid, 'agent', line);
            await new Promise((resolve) => setTimeout(resolve, 1500));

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
}

module.exports = { registerIncomingCallWorkflow };
