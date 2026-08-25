const test = require('node:test');
const assert = require('node:assert/strict');
const { detectDemoScenario, DEMO_SCENARIOS, demoGreeting, scenarioWelcome } = require('../src/config/demoScenarios');
const { createRetailState, handleRetailReturn } = require('../src/skills/demo/retailReturns');
const { createBankState, handleBankDispute } = require('../src/skills/demo/bankDispute');

test('routes spoken demo selection', () => {
  assert.equal(detectDemoScenario('I want to try retail'), 'retail');
  assert.equal(detectDemoScenario('show me the banking dispute'), 'banking');
  assert.equal(detectDemoScenario('small business receptionist'), 'smb');
});

test('scenario safety remains internal while customer dialogue stays immersive', () => {
  assert.match(DEMO_SCENARIOS.banking.business.custom_instructions, /sample customer/i);
  assert.match(DEMO_SCENARIOS.banking.business.custom_instructions, /Never request.*PIN/i);
  assert.match(DEMO_SCENARIOS.retail.business.custom_instructions, /Never invent/i);
  assert.doesNotMatch(scenarioWelcome('banking'), /fictional|synthetic|demo/i);
  assert.doesNotMatch(scenarioWelcome('retail'), /fictional|synthetic|demo/i);
});

test('retail return skill collects filters before escalation', () => {
  const state = createRetailState();
  assert.match(handleRetailReturn('I want to return a television', state).text, /online or in a store/i);
  assert.match(handleRetailReturn('online', state).text, /order number/i);
  assert.match(handleRetailReturn('839201', state).text, /Samsung/i);
  assert.doesNotMatch(handleRetailReturn('the screen is cracked', state).text, /demo|synthetic|fictional/i);
  const done = handleRetailReturn('refund', state);
  assert.equal(done.escalate, true);
  assert.equal(done.outcome, 'demo_retail_return_intake');
  assert.doesNotMatch(done.text, /demo|synthetic|fictional/i);
});

test('bank dispute skill collects safe intake before escalation without demo language', () => {
  const state = createBankState();
  const first = handleBankDispute("I don't recognize a charge", state);
  assert.match(first.text, /last four/i);
  assert.doesNotMatch(first.text, /demo|fictional|synthetic|PIN/i);
  assert.match(handleBankDispute('4821', state).text, /XYZ Electronics/i);
  assert.match(handleBankDispute('679 dollars', state).text, /recognize/i);
  assert.match(handleBankDispute('no', state).text, /physical card/i);
  assert.match(handleBankDispute('yes', state).text, /authorize anyone else/i);
  const done = handleBankDispute('no', state);
  assert.equal(done.escalate, true);
  assert.equal(done.outcome, 'demo_bank_dispute_intake');
  assert.doesNotMatch(done.text, /demo|fictional|synthetic/i);
});

test('router provides product context once and scenario welcomes stay natural', () => {
  assert.match(demoGreeting(), /AI customer engagement platform/i);
  assert.match(demoGreeting(), /retail, banking, or small-business/i);
  assert.match(scenarioWelcome('retail'), /Northstar Retail customer support/i);
  assert.match(scenarioWelcome('banking'), /Northstar Bank/i);
  assert.match(scenarioWelcome('smb'), /Springfield Auto Repair/i);
});

test('banking general support verifies and provides balance without revealing test credentials', () => {
  const { createDemoSkillState, handleDemoSkill } = require('../src/skills/demo');
  const s=createDemoSkillState();
  const prompt=handleDemoSkill('banking','What is my checking balance?',s).text;
  assert.match(prompt,/last four digits.*customer ID/i);
  assert.doesNotMatch(prompt,/1047|demo|fictional|PIN/i);
  const answer=handleDemoSkill('banking','1047',s).text;
  assert.match(answer,/4,286\.42/);
  assert.doesNotMatch(answer,/demo|fictional|synthetic/i);
});

test('retail general support verifies and answers delivery and refund questions', () => {
  const { createDemoSkillState, handleDemoSkill } = require('../src/skills/demo');
  const s=createDemoSkillState();
  const prompt=handleDemoSkill('retail','Where is my refrigerator?',s).text;
  assert.match(prompt,/last four digits.*customer ID/i);
  assert.doesNotMatch(prompt,/5558|demo|fictional|synthetic/i);
  assert.match(handleDemoSkill('retail','5558',s).text,/out for delivery/i);
  assert.match(handleDemoSkill('retail','Has my blender refund been processed?',s).text,/89\.00/);
});

test('SMB general support verifies and retrieves appointment and service status', () => {
  const { createDemoSkillState, handleDemoSkill } = require('../src/skills/demo');
  const s=createDemoSkillState();
  const prompt=handleDemoSkill('smb','When is my appointment?',s).text;
  assert.match(prompt,/last four digits.*customer ID/i);
  assert.doesNotMatch(prompt,/2214|demo|fictional|synthetic/i);
  assert.match(handleDemoSkill('smb','2214',s).text,/August 21/);
  assert.match(handleDemoSkill('smb','Is my BMW ready?',s).text,/ready for pickup/i);
});
