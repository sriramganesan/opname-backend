const DEMO_HUB = Object.freeze({
  id: null,
  name: 'Opname Demo',
  agent_name: 'Sarah',
  language: 'en',
  country: 'US',
  owner_phone: process.env.OWNER_PHONE,
  services: [],
  faqs: [],
  enabled_skills: ['business_info', 'faq', 'caller_intake', 'human_handoff'],
  custom_instructions: 'Demo hub only. Route the caller to a demo scenario.',
});

const DEMO_SCENARIOS = Object.freeze({
  retail: {
    id: 'retail',
    label: 'Retail customer support',
    business: {
      id: null,
      name: 'Northstar Retail',
      agent_name: 'Sarah',
      language: 'en',
      country: 'US',
      owner_phone: process.env.OWNER_PHONE,
      hours: 'Customer support is available every day from 8 AM to 10 PM Eastern Time.',
      address: 'Online and nationwide retail support',
      services: ['Order support', 'Returns and refunds', 'Delivery issues', 'Product support'],
      enabled_skills: ['business_info', 'faq', 'caller_intake', 'human_handoff'],
      custom_instructions: 'This is a fictional retail demonstration. Never claim to access a real retailer or real customer account.',
      faqs: [
        { q_en: 'What is the return window?', a_en: 'Most demo purchases may be returned within 30 days when eligible.' },
        { q_en: 'Can damaged items be returned?', a_en: 'Yes. Damaged-delivery claims are routed through the return intake flow for review.' },
      ],
    },
  },
  banking: {
    id: 'banking',
    label: 'Bank customer support',
    business: {
      id: null,
      name: 'Northstar Bank',
      agent_name: 'Sarah',
      language: 'en',
      country: 'US',
      owner_phone: process.env.OWNER_PHONE,
      hours: 'Demo customer support is available 24 hours a day.',
      address: 'Fictional banking demonstration',
      services: ['Transaction dispute intake', 'Card support', 'Account questions', 'Fraud-team handoff'],
      enabled_skills: ['business_info', 'faq', 'caller_intake', 'human_handoff'],
      custom_instructions: 'This is a fictional banking demonstration using synthetic data only. Never request a full account number, PIN, password, SSN, CVV, or other sensitive credential.',
      faqs: [
        { q_en: 'Is this a real bank?', a_en: 'No. This is an Opname demonstration using fictional Northstar Bank data.' },
        { q_en: 'Can you dispute a transaction?', a_en: 'The demo can collect the information a fraud specialist would need and then hand off the call.' },
      ],
    },
  },
  smb: {
    id: 'smb',
    label: 'Small-business receptionist',
    business: {
      id: null,
      name: 'Springfield Auto Repair',
      agent_name: 'Sarah',
      language: 'en',
      country: 'US',
      owner_phone: process.env.OWNER_PHONE,
      hours: 'Monday through Friday, 8 AM to 6 PM, and Saturday 8 AM to 2 PM.',
      address: '123 Main Street, Springfield',
      services: ['Oil changes', 'Tire rotation', 'Brake inspection', 'Diagnostics', 'Repair estimates'],
      enabled_skills: ['business_info', 'faq', 'caller_intake', 'human_handoff'],
      custom_instructions: 'This is a fictional small-business demonstration.',
      faqs: [
        { q_en: 'How much is an oil change?', a_en: 'A standard demo oil change is $49.99 including the filter.' },
        { q_en: 'How long does an oil change take?', a_en: 'About 30 to 45 minutes in this demonstration.' },
      ],
    },
  },
});

function isDemoShowcaseEnabled(calledNumber) {
  const enabled = String(process.env.DEMO_SHOWCASE_MODE || '').toLowerCase() === 'true';
  if (!enabled) return false;
  const demoNumber = process.env.DEMO_PHONE_NUMBER || process.env.TWILIO_PHONE_NUMBER;
  return Boolean(demoNumber && calledNumber === demoNumber);
}

function demoGreeting() {
  return 'Welcome to the Opname demo. This demonstration uses fictional businesses and synthetic data. Say retail, banking, or small business to choose an experience.';
}

function detectDemoScenario(text) {
  const value = String(text || '').toLowerCase();
  if (/\b(retail|store|shopping|return|refund)\b/.test(value)) return 'retail';
  if (/\b(bank|banking|card|transaction|dispute|fraud)\b/.test(value)) return 'banking';
  if (/\b(small business|smb|auto|repair|garage|receptionist)\b/.test(value)) return 'smb';
  return null;
}

function scenarioWelcome(id) {
  if (id === 'retail') return 'Retail selected. You are now calling Northstar Retail customer support. How can I help?';
  if (id === 'banking') return 'Banking selected. You are now calling the fictional Northstar Bank demo. Please use only the synthetic demo details I provide. How can I help?';
  return 'Small business selected. You are now calling Springfield Auto Repair. How can I help?';
}

module.exports = {
  DEMO_HUB,
  DEMO_SCENARIOS,
  isDemoShowcaseEnabled,
  demoGreeting,
  detectDemoScenario,
  scenarioWelcome,
};
