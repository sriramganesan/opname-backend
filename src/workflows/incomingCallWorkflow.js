const { buildSystemPrompt } = require('../../prompt');
const {
  getBusinessByPhone,
  createCallRecord,
  appendTranscriptTurn,
  updateLastAgentTranscriptTurn,
  finaliseCall,
} = require('../../db');
const { buildGreeting, getLanguageConfig } = require('../config/language');
const { TOOLS } = require('../config/tools');
const {
  normalizeCallerText,
  isLikelyNoise,
  isHumanEscalationRequest,
  estimateSpeechDurationMs,
  calmVoiceToken,
  textMessage,
} = require('../utils/conversation');
const {
  DEMO_HUB,
  DEMO_SCENARIOS,
  isDemoShowcaseEnabled,
  detectDemoScenario,
  scenarioWelcome,
  demoGreeting,
} = require('../config/demoScenarios');
const { createDemoSkillState, handleDemoSkill } = require('../skills/demo');

function registerIncomingCallWorkflow(app, { anthropic }) {
  app.get('/ws', { websocket: true }, (socket) => {
    let callSid = null;
    let business = null;
    let lang = 'nl';
    let conversationHistory = [];
    let escalated = false;
    let outcome = 'unresolved';
    let lastAssistantHistoryIndex = -1;
    let demoMode = false;
    let demoScenarioId = null;
    let demoSkillState = createDemoSkillState();
    let pendingHandoff = false;

    async function beginHumanHandoff(reason = 'caller_requested_human') {
      if (escalated || !business) return;
      escalated = true;
      outcome = 'escalation_requested';
      const config = getLanguageConfig(lang);
      const line = config.transferLine;

      conversationHistory.push({ role: 'assistant', content: line });
      lastAssistantHistoryIndex = conversationHistory.length - 1;
      await appendTranscriptTurn(callSid, 'agent', line);

      // Make the handoff phrase non-interruptible so incidental sounds cannot cut it off.
      socket.send(textMessage(line, {
        last: true,
        interruptible: false,
        preemptible: false,
        lang: config.sttLanguage,
      }));

      // Let ConversationRelay finish speaking the handoff line before ending the session.
      const waitMs = estimateSpeechDurationMs(line);
      app.log.info({ callSid, reason, waitMs }, 'Human handoff phrase playing');
      await new Promise((resolve) => setTimeout(resolve, waitMs));

      if (socket.readyState === 1) {
        socket.send(JSON.stringify({
          type: 'end',
          handoffData: JSON.stringify({ reasonCode: 'live-agent-handoff', reason }),
        }));
      }
    }

    socket.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      app.log.info({ type: msg.type, callSid }, 'WS message');

      switch (msg.type) {
        case 'setup': {
          callSid = msg.callSid;
          const callerNumber = msg.from || null;
          const calledNumber = msg.to || process.env.TWILIO_PHONE_NUMBER;

          demoMode = isDemoShowcaseEnabled(calledNumber);
          business = demoMode ? DEMO_HUB : await getBusinessByPhone(calledNumber);
          lang = business.language || 'nl';
          conversationHistory = [];
          demoScenarioId = null;
          demoSkillState = createDemoSkillState();

          await createCallRecord(callSid, business.id || null, callerNumber);

          const greeting = demoMode
            ? demoGreeting()
            : buildGreeting(business);
          conversationHistory.push({ role: 'assistant', content: greeting });
          lastAssistantHistoryIndex = 0;
          await appendTranscriptTurn(callSid, 'agent', greeting);

          app.log.info({ callSid, lang, businessName: business.name, demoMode }, 'Call ready');
          break;
        }

        case 'prompt': {
          if (!business || escalated) return;
          if (msg.last === false) return; // Process only finalized caller turns.

          const callerText = normalizeCallerText(msg.voicePrompt);
          if (!callerText || isLikelyNoise(callerText)) {
            app.log.info({ callSid, callerText }, 'Ignored likely non-speech/noise prompt');
            return;
          }

          app.log.info({ callSid, callerText, lang, demoMode, demoScenarioId }, 'Caller spoke');
          conversationHistory.push({ role: 'user', content: callerText });
          await appendTranscriptTurn(callSid, 'caller', callerText);

          if (pendingHandoff && /\b(yes|yeah|yep|sure|please|okay|ok|go ahead)\b/i.test(callerText)) {
            pendingHandoff = false;
            await beginHumanHandoff('caller_confirmed_handoff');
            return;
          }
          if (pendingHandoff && /\b(no|nope|not now|don\'t)\b/i.test(callerText)) pendingHandoff = false;

          if (demoMode && !demoScenarioId) {
            const selected = detectDemoScenario(callerText);
            if (!selected) {
              const retry = 'Sure. Just say retail, banking, or small business.';
              socket.send(textMessage(retry, { last: true, interruptible: true, lang: getLanguageConfig('en').sttLanguage }));
              conversationHistory.push({ role: 'assistant', content: retry });
              await appendTranscriptTurn(callSid, 'agent', retry);
              return;
            }

            demoScenarioId = selected;
            business = DEMO_SCENARIOS[selected].business;
            lang = 'en';
            const welcome = scenarioWelcome(selected);
            conversationHistory = [{ role: 'assistant', content: welcome }];
            socket.send(textMessage(welcome, { last: true, interruptible: true, lang: getLanguageConfig('en').sttLanguage }));
            await appendTranscriptTurn(callSid, 'agent', welcome);
            app.log.info({ callSid, demoScenarioId }, 'Demo scenario selected');
            return;
          }

          // Deterministic human-request routing is faster and avoids an LLM preamble.
          if (isHumanEscalationRequest(callerText, lang)) {
            await beginHumanHandoff('caller_requested_human');
            return;
          }

          if (demoMode && demoScenarioId) {
            const skillResult = handleDemoSkill(demoScenarioId, callerText, demoSkillState);
            if (skillResult) {
              const config = getLanguageConfig('en');
              socket.send(textMessage(skillResult.text, {
                last: true,
                interruptible: !skillResult.escalate,
                preemptible: false,
                lang: config.sttLanguage,
              }));
              conversationHistory.push({ role: 'assistant', content: skillResult.text });
              lastAssistantHistoryIndex = conversationHistory.length - 1;
              await appendTranscriptTurn(callSid, 'agent', skillResult.text);
              if (skillResult.outcome) outcome = skillResult.outcome;
              if (skillResult.escalate) {
                const waitMs = estimateSpeechDurationMs(skillResult.text);
                app.log.info({ callSid, demoScenarioId, waitMs }, 'Demo skill completed; preparing handoff');
                await new Promise((resolve) => setTimeout(resolve, waitMs));
                await beginHumanHandoff(skillResult.reason || 'demo_skill_handoff');
              }
              return;
            }
          }

          let aiText = '';
          let toolUsed = null;
          const requestStartedAt = Date.now();
          let firstTokenAt = null;

          try {
            app.log.info({ callSid }, 'Calling Claude (streaming)');
            const stream = await anthropic.messages.stream({
              model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
              max_tokens: 140,
              temperature: 0.3,
              system: buildSystemPrompt(business, lang),
              tools: TOOLS,
              messages: conversationHistory,
            });

            let sentAnyText = false;
            for await (const event of stream) {
              if (event.type === 'content_block_start' && event.content_block?.type === 'tool_use') {
                toolUsed = event.content_block.name;
                break;
              }

              if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
                const token = calmVoiceToken(event.delta.text);
                if (!token) continue;

                if (!firstTokenAt) {
                  firstTokenAt = Date.now();
                  app.log.info({
                    callSid,
                    firstTokenMs: firstTokenAt - requestStartedAt,
                  }, 'Claude first token');
                }

                aiText += token;
                sentAnyText = true;
                socket.send(textMessage(token, {
                  last: false,
                  interruptible: true,
                  preemptible: false,
                  lang: getLanguageConfig(lang).sttLanguage,
                }));
              }
            }

            if (sentAnyText) {
              socket.send(textMessage('', {
                last: true,
                interruptible: true,
                preemptible: false,
                lang: getLanguageConfig(lang).sttLanguage,
              }));
            }

            app.log.info({
              callSid,
              totalModelMs: Date.now() - requestStartedAt,
              aiText: aiText.slice(0, 100),
              toolUsed,
            }, 'Claude stream done');
          } catch (err) {
            app.log.error({ err, callSid }, 'Claude error');
            aiText = getLanguageConfig(lang).technicalIssue;
            socket.send(textMessage(aiText, {
              last: true,
              interruptible: true,
              lang: getLanguageConfig(lang).sttLanguage,
            }));
          }

          if (toolUsed === 'escalate_to_human') {
            await beginHumanHandoff('assistant_requested_handoff');
            return;
          }

          if (!aiText.trim()) {
            aiText = getLanguageConfig(lang).repeatPrompt;
            socket.send(textMessage(aiText, {
              last: true,
              interruptible: true,
              lang: getLanguageConfig(lang).sttLanguage,
            }));
          }

          app.log.info({ callSid, aiText: aiText.slice(0, 100) }, 'Reply complete');
          if (/\b(connect|transfer).{0,45}\b(specialist|team member|representative|person|agent)\b/i.test(aiText) && /\b(would you like|can i|shall i)\b/i.test(aiText)) pendingHandoff = true;
          conversationHistory.push({ role: 'assistant', content: aiText });
          lastAssistantHistoryIndex = conversationHistory.length - 1;
          await appendTranscriptTurn(callSid, 'agent', aiText);

          const lower = aiText.toLowerCase();
          if (lower.includes('scheduled') || (lower.includes('afspraak') && lower.includes('ingeplan'))) outcome = 'booked';
          else if (lower.includes('message') || lower.includes('noteert') || lower.includes('bericht')) outcome = 'message_taken';
          break;
        }

        case 'interrupt': {
          const actuallySpoken = normalizeCallerText(msg.utteranceUntilInterrupt);
          app.log.info({ callSid, actuallySpoken, durationMs: msg.durationUntilInterruptMs }, 'Agent interrupted');

          // Keep model memory aligned with what the caller actually heard.
          if (actuallySpoken && lastAssistantHistoryIndex >= 0 && conversationHistory[lastAssistantHistoryIndex]?.role === 'assistant') {
            conversationHistory[lastAssistantHistoryIndex] = {
              role: 'assistant',
              content: actuallySpoken + ' [interrupted by caller]',
            };
            await updateLastAgentTranscriptTurn(callSid, actuallySpoken, true);
          }
          break;
        }

        case 'error':
          app.log.error({ callSid, error: msg }, 'ConversationRelay error');
          break;

        default:
          app.log.debug({ callSid, type: msg.type }, 'Unhandled ConversationRelay message');
      }
    });

    socket.on('close', async (code) => {
      app.log.info({ callSid, outcome, code }, 'Call ended');
      if (callSid && outcome !== 'escalation_requested') await finaliseCall(callSid, outcome);
    });

    socket.on('error', (err) => {
      app.log.error({ err, callSid }, 'WS error');
    });
  });
}

module.exports = { registerIncomingCallWorkflow };
