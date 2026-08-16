const test = require('node:test');
const assert = require('node:assert/strict');
const { htmlToText } = require('../src/lib/website');
const { getEnabledSkills } = require('../src/config/skills');

test('website text extraction removes scripts and markup', () => {
  const text = htmlToText('<html><style>.x{}</style><script>alert(1)</script><h1>Springfield Auto</h1><p>Open Monday</p></html>');
  assert.equal(text.includes('alert'), false);
  assert.match(text, /Springfield Auto/);
  assert.match(text, /Open Monday/);
});

test('core skills default when business has no explicit selection', () => {
  const ids = getEnabledSkills({}).map((s) => s.id);
  assert.deepEqual(ids, ['business_info', 'faq', 'caller_intake', 'human_handoff']);
});

test('configured skills are filtered to supported skills', () => {
  const ids = getEnabledSkills({ enabled_skills: ['faq', 'made_up', 'human_handoff'] }).map((s) => s.id);
  assert.deepEqual(ids, ['faq', 'human_handoff']);
});
