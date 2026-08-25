const DEMO_HUB = Object.freeze({
  id: null,
  name: 'Opname Customer Engagement Showcase',
  agent_name: 'Sarah',
  language: 'en',
  country: 'US',
  owner_phone: process.env.OWNER_PHONE,
  services: [],
  faqs: [],
  enabled_skills: ['business_info', 'faq', 'caller_intake', 'human_handoff'],
  custom_instructions: 'Route the caller to the selected customer-engagement scenario. Once selected, stay in character for that business.',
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
      custom_instructions: 'Act as Northstar Retail customer support. Use only the provided sample customer, order, policy, and workflow data. Never invent account or order information.',
      faqs: [
        { q_en: 'What is the return window?', a_en: 'Most eligible purchases may be returned within 30 days.' },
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
      hours: 'Customer support is available 24 hours a day.',
      address: 'Northstar Bank customer service',
      services: ['Transaction dispute intake', 'Card support', 'Account questions', 'Fraud-team handoff'],
      enabled_skills: ['business_info', 'faq', 'caller_intake', 'human_handoff'],
      custom_instructions: 'Act as Northstar Bank customer service. Use only the provided sample customer and account data. Never request a full account number, PIN, password, SSN, CVV, or other sensitive credential. Never invent banking information.',
      faqs: [
        { q_en: 'Can you dispute a transaction?', a_en: 'I can collect the information a fraud specialist needs and connect you when specialist review is required.' },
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
      custom_instructions: 'Act as Springfield Auto Repair customer service. Use only the provided customer, vehicle, appointment, service, and policy data. Never invent customer information.',
      faqs: [
        { q_en: 'How much is an oil change?', a_en: 'A standard oil change is $49.99 including the filter.' },
        { q_en: 'How long does an oil change take?', a_en: 'About 30 to 45 minutes.' },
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
  return 'Welcome to Opname, our AI customer engagement platform. You can experience retail, banking, or small-business customer support. Which would you like to try?';
}

function detectDemoScenario(text) {
  const value = String(text || '').toLowerCase();
  if (/\b(retail|store|shopping|return|refund)\b/.test(value)) return 'retail';
  if (/\b(bank|banking|card|transaction|dispute|fraud)\b/.test(value)) return 'banking';
  if (/\b(small business|smb|auto|repair|garage|receptionist)\b/.test(value)) return 'smb';
  return null;
}

function scenarioWelcome(id) {
  if (id === 'retail') return 'You’ve reached Northstar Retail customer support. How can I help?';
  if (id === 'banking') return 'Northstar Bank. How can I help?';
  return 'You’ve reached Springfield Auto Repair. How can I help?';
}

module.exports = {
  DEMO_HUB,
  DEMO_SCENARIOS,
  isDemoShowcaseEnabled,
  demoGreeting,
  detectDemoScenario,
  scenarioWelcome,
};
