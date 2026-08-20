const test = require('node:test');
const assert = require('node:assert/strict');
const { detectDemoScenario, DEMO_SCENARIOS } = require('../src/config/demoScenarios');
const { createRetailState, handleRetailReturn } = require('../src/skills/demo/retailReturns');
const { createBankState, handleBankDispute } = require('../src/skills/demo/bankDispute');

test('routes spoken demo selection', () => {
  assert.equal(detectDemoScenario('I want to try retail'), 'retail');
  assert.equal(detectDemoScenario('show me the banking dispute'), 'banking');
  assert.equal(detectDemoScenario('small business receptionist'), 'smb');
});

test('demo businesses are explicitly fictional and synthetic', () => {
  assert.match(DEMO_SCENARIOS.banking.business.custom_instructions, /fictional/i);
  assert.match(DEMO_SCENARIOS.banking.business.custom_instructions, /synthetic/i);
  assert.match(DEMO_SCENARIOS.retail.business.custom_instructions, /fictional/i);
});

test('retail return skill collects filters before escalation', () => {
  const state = createRetailState();
  assert.match(handleRetailReturn('I want to return a television', state).text, /online or in a store/i);
  assert.match(handleRetailReturn('online', state).text, /order number/i);
  assert.match(handleRetailReturn('839201', state).text, /Samsung/i);
  assert.match(handleRetailReturn('the screen is cracked', state).text, /replacement or a refund/i);
  const done = handleRetailReturn('refund', state);
  assert.equal(done.escalate, true);
  assert.equal(done.outcome, 'demo_retail_return_intake');
});

test('bank dispute skill collects safe synthetic intake before escalation', () => {
  const state = createBankState();
  assert.match(handleBankDispute("I don't recognize a charge", state).text, /last four/i);
  assert.match(handleBankDispute('4821', state).text, /XYZ Electronics/i);
  assert.match(handleBankDispute('679 dollars', state).text, /recognize/i);
  assert.match(handleBankDispute('no', state).text, /physical card/i);
  assert.match(handleBankDispute('yes', state).text, /authorize anyone else/i);
  const done = handleBankDispute('no', state);
  assert.equal(done.escalate, true);
  assert.equal(done.outcome, 'demo_bank_dispute_intake');
});


test('demo router greeting is conversational', () => {
  const { demoGreeting, scenarioWelcome } = require('../src/config/demoScenarios');
  assert.match(demoGreeting(), /Hi, (welcome to|thanks for calling) Opname/i);
  assert.doesNotMatch(demoGreeting(), /demonstration uses fictional businesses/i);
  assert.match(scenarioWelcome('retail'), /Northstar Retail customer support/i);
  assert.doesNotMatch(scenarioWelcome('retail'), /selected/i);
  assert.match(scenarioWelcome('banking'), /fictional data only/i);
});

test('banking general support can verify and provide balance', () => {
  const { createDemoSkillState, handleDemoSkill } = require('../src/skills/demo');
  const s=createDemoSkillState();
  assert.match(handleDemoSkill('banking','What is my checking balance?',s).text,/1047/);
  assert.match(handleDemoSkill('banking','1047',s).text,/4,286\.42/);
});

test('retail general support can answer delivery and refund questions', () => {
  const { createDemoSkillState, handleDemoSkill } = require('../src/skills/demo');
  const s=createDemoSkillState();
  assert.match(handleDemoSkill('retail','Where is my refrigerator?',s).text,/5558/);
  assert.match(handleDemoSkill('retail','5558',s).text,/out for delivery/i);
  assert.match(handleDemoSkill('retail','Has my blender refund been processed?',s).text,/89\.00/);
});

test('SMB general support can retrieve appointment and service status', () => {
  const { createDemoSkillState, handleDemoSkill } = require('../src/skills/demo');
  const s=createDemoSkillState();
  assert.match(handleDemoSkill('smb','When is my appointment?',s).text,/2214/);
  assert.match(handleDemoSkill('smb','2214',s).text,/August 21/);
  assert.match(handleDemoSkill('smb','Is my BMW ready?',s).text,/ready for pickup/i);
});
