const { createRetailState, handleRetailReturn } = require('./retailReturns');
const { createBankState, handleBankDispute } = require('./bankDispute');

function createDemoSkillState() {
  return {
    retail: createRetailState(),
    banking: createBankState(),
  };
}

function handleDemoSkill(scenarioId, text, state) {
  if (scenarioId === 'retail') return handleRetailReturn(text, state.retail);
  if (scenarioId === 'banking') return handleBankDispute(text, state.banking);
  return null;
}

module.exports = { createDemoSkillState, handleDemoSkill };
