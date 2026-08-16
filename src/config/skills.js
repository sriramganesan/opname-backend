const CORE_SKILLS = Object.freeze({
  business_info: {
    id: 'business_info',
    label: 'Business information',
    description: 'Answer approved questions about hours, address, services, policies, and other configured business facts.',
  },
  faq: {
    id: 'faq',
    label: 'FAQ and knowledge',
    description: 'Answer from the business-approved FAQ and knowledge set without inventing facts.',
  },
  caller_intake: {
    id: 'caller_intake',
    label: 'Caller intake',
    description: 'Collect only the minimum caller details needed, one item at a time.',
  },
  human_handoff: {
    id: 'human_handoff',
    label: 'Human handoff',
    description: 'Transfer the caller to the configured escalation contact when requested or appropriate.',
  },
});

function getEnabledSkills(business = {}) {
  const configured = Array.isArray(business.enabled_skills) ? business.enabled_skills : [];
  const defaults = Object.keys(CORE_SKILLS);
  const ids = configured.length ? configured : defaults;
  return ids.filter((id) => CORE_SKILLS[id]).map((id) => CORE_SKILLS[id]);
}

module.exports = { CORE_SKILLS, getEnabledSkills };
