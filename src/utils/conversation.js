const NOISE_TOKENS = new Set([
  'uh', 'um', 'umm', 'uhm', 'hmm', 'hm', 'mm', 'mmm', 'ah', 'oh', 'eh', 'er', 'huh',
  'uhh', 'ummm', 'erm', 'mhm', 'mmhm',
  'ehm', 'euh', 'hè', 'he', 'hm', 'mmm', 'uhm', 'ah', 'oh',
]);

const HUMAN_REQUEST_PATTERNS = {
  en: [
    /\b(speak|talk) (to|with) (a |an )?(person|human|someone|representative|agent|staff|team member)\b/i,
    /\b(real person|human agent|live agent)\b/i,
    /\btransfer me\b/i,
    /\bcan you (get|put|connect) me (to|through to)\b/i,
  ],
  nl: [
    /\b(medewerker|persoon|iemand|mens) (spreken|aan de lijn)\b/i,
    /\b(verbind|doorverbinden|doorverbonden)\b/i,
    /\bkan ik (een |iemand )?(medewerker|persoon|iemand) spreken\b/i,
    /\bik wil (een |met een )?(medewerker|persoon|iemand) spreken\b/i,
  ],
};

function normalizeCallerText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function isLikelyNoise(text) {
  const normalized = normalizeCallerText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}'-]/gu, '')
    .trim();

  if (!normalized) return true;
  if (normalized.length <= 1) return true;
  return NOISE_TOKENS.has(normalized);
}

function isHumanEscalationRequest(text, lang = 'en') {
  const normalized = normalizeCallerText(text);
  const patterns = HUMAN_REQUEST_PATTERNS[lang] || HUMAN_REQUEST_PATTERNS.en;
  return patterns.some((pattern) => pattern.test(normalized));
}

function estimateSpeechDurationMs(text, { wordsPerMinute = 155, minimumMs = 2200, bufferMs = 650 } = {}) {
  const words = normalizeCallerText(text).split(' ').filter(Boolean).length;
  const spokenMs = words > 0 ? Math.ceil((words / wordsPerMinute) * 60000) : 0;
  return Math.max(minimumMs, spokenMs + bufferMs);
}

function calmVoiceToken(token) {
  // TTS interprets exclamation marks as stronger prosody. Keep the receptionist calm.
  return String(token || '').replace(/!+/g, '.');
}

function textMessage(token, options = {}) {
  return JSON.stringify({
    type: 'text',
    token,
    last: options.last ?? false,
    interruptible: options.interruptible ?? true,
    preemptible: options.preemptible ?? false,
    ...(options.lang ? { lang: options.lang } : {}),
  });
}

module.exports = {
  normalizeCallerText,
  isLikelyNoise,
  isHumanEscalationRequest,
  estimateSpeechDurationMs,
  calmVoiceToken,
  textMessage,
};
