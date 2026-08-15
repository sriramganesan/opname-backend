const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isLikelyNoise,
  isHumanEscalationRequest,
  estimateSpeechDurationMs,
  calmVoiceToken,
} = require('../src/utils/conversation');
const { buildSystemPrompt } = require('../prompt');
const { getLanguageConfig } = require('../src/config/language');

test('filters common non-speech filler', () => {
  assert.equal(isLikelyNoise('uh'), true);
  assert.equal(isLikelyNoise('hmm'), true);
  assert.equal(isLikelyNoise('I need an oil change'), false);
});

test('detects direct English human request', () => {
  assert.equal(isHumanEscalationRequest('Can I speak to a person?', 'en'), true);
  assert.equal(isHumanEscalationRequest('I need an oil change', 'en'), false);
});

test('detects direct Dutch human request', () => {
  assert.equal(isHumanEscalationRequest('Ik wil een medewerker spreken', 'nl'), true);
});

test('handoff speech duration is long enough not to cut sentence', () => {
  assert.ok(estimateSpeechDurationMs('Of course. I’ll connect you with a team member now. One moment, please.') >= 3000);
});

test('English configuration uses Google Journey female voice and low interrupt sensitivity', () => {
  const config = getLanguageConfig('en');
  assert.equal(config.ttsProvider, 'google');
  assert.equal(config.ttsVoice, 'en-US-Journey-F');
  assert.equal(config.interruptSensitivity, 'low');
});

test('prompt enforces concise, single-question voice behavior', () => {
  const prompt = buildSystemPrompt({ name: 'Test Shop', agent_name: 'Sarah', services: [], faqs: [] }, 'en');
  assert.match(prompt, /at most ONE follow-up question/i);
  assert.match(prompt, /fewer than twenty-five words/i);
  assert.match(prompt, /Say NOTHING before the tool call/i);
});


test('calms TTS prosody by removing exclamation emphasis', () => {
  assert.equal(calmVoiceToken('Great! Take care!!'), 'Great. Take care.');
});

test('prompt enforces calm professional persona and one farewell', () => {
  const prompt = buildSystemPrompt({ name: 'Test Shop', agent_name: 'Sarah', services: [], faqs: [] }, 'en');
  assert.match(prompt, /warm, calm, confident, and professional/i);
  assert.match(prompt, /exactly ONE short farewell sentence/i);
  assert.match(prompt, /Avoid exclamation marks/i);
});
