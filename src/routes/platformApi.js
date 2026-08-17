const { requireUser } = require('../lib/auth');
const { fetchWebsiteBundle } = require('../lib/website');
const { buildSystemPrompt } = require('../../prompt');

function extractJson(text) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('AI did not return structured data');
  return JSON.parse(cleaned.slice(start, end + 1));
}

module.exports = async function platformApiRoutes(app) {
  app.post('/api/import-website', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const { website_url: websiteUrl, language = 'en', business_name: businessName = '' } = request.body || {};
    if (!websiteUrl) return reply.code(400).send({ error: 'website_url is required' });

    try {
      const { finalUrl, text, sources } = await fetchWebsiteBundle(websiteUrl, { maxPages: 6 });
      if (text.length < 80) return reply.code(422).send({ error: 'Not enough readable information was found on that page.' });

      const response = await app.clients.anthropic.messages.create({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
        max_tokens: 1200,
        temperature: 0,
        system: `You extract business facts for an AI receptionist onboarding flow. Use ONLY facts explicitly supported by the supplied website text. Never infer prices, hours, policies, addresses, or services. Return valid JSON only. The target language is ${language === 'nl' ? 'Dutch' : 'English'}.`,
        messages: [{ role: 'user', content: `Business name hint: ${businessName || 'unknown'}\nSource URL: ${finalUrl}\n\nWEBSITE TEXT:\n${text}\n\nReturn this exact JSON shape:\n{"business_description":"","hours":"","address":"","services":[""],"faqs":[{"question":"","answer":"","source_url":""}],"source_url":"${finalUrl}"}\nUse empty strings/arrays when unsupported. Maximum 10 services and 8 FAQs. FAQs must be directly supported by the website. Set each faq.source_url to the exact SOURCE URL that supports it.` }],
      });
      const raw = response.content?.find((b) => b.type === 'text')?.text || '';
      const extracted = extractJson(raw);
      return { ...extracted, source_url: finalUrl, sources, review_required: true };
    } catch (error) {
      request.log.error({ err: error }, 'website import failed');
      return reply.code(422).send({ error: error.message || 'Unable to import website' });
    }
  });

  app.post('/api/import-document', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const { name = 'Business document', text = '', language = 'en', business_name: businessName = '' } = request.body || {};
    const clean = String(text).replace(/\0/g, '').slice(0, 40000).trim();
    if (clean.length < 20) return reply.code(400).send({ error: 'Document does not contain enough readable text' });
    try {
      const response = await app.clients.anthropic.messages.create({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6', max_tokens: 900, temperature: 0,
        system: `Extract customer-service knowledge from a business document. Use ONLY supported facts. Never invent policy, pricing, eligibility, or commitments. Return JSON only. Target language: ${language === 'nl' ? 'Dutch' : 'English'}.`,
        messages: [{ role: 'user', content: `Business: ${businessName || 'unknown'}\nDocument: ${name}\n\n${clean}\n\nReturn {"services":[""],"faqs":[{"question":"","answer":""}]}. Maximum 6 services and 6 FAQs. Every FAQ must be explicitly supported by this document.` }],
      });
      const raw = response.content?.find((b) => b.type === 'text')?.text || '';
      return { ...extractJson(raw), source_name: name, review_required: true };
    } catch (error) {
      request.log.error({ err: error }, 'document import failed');
      return reply.code(422).send({ error: error.message || 'Unable to import document' });
    }
  });

  app.post('/api/test-conversation', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const { business, messages = [], language = 'en' } = request.body || {};
    if (!business?.name) return reply.code(400).send({ error: 'Business configuration is required' });
    const safeMessages = messages.slice(-12).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || m.text || '').slice(0, 1500) }));
    try {
      const response = await app.clients.anthropic.messages.create({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
        max_tokens: 180,
        temperature: 0.25,
        system: buildSystemPrompt(business, language),
        messages: safeMessages,
      });
      const text = response.content?.find((b) => b.type === 'text')?.text || '';
      return { text };
    } catch (error) {
      request.log.error({ err: error }, 'test conversation failed');
      return reply.code(500).send({ error: 'Unable to generate a test response' });
    }
  });
};
