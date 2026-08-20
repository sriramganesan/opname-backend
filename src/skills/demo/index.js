const { createRetailState, handleRetailReturn } = require('./retailReturns');
const { createBankState, handleBankDispute } = require('./bankDispute');
const { createGeneralState, handleGeneralSupport } = require('./generalSupport');
function createDemoSkillState(){return {retail:createRetailState(),banking:createBankState(),general:createGeneralState()};}
function handleDemoSkill(id,text,state){
  const general=handleGeneralSupport(id,text,state.general); if(general)return general;
  if(id==='retail')return handleRetailReturn(text,state.retail);
  if(id==='banking')return handleBankDispute(text,state.banking);
  return null;
}
module.exports={createDemoSkillState,handleDemoSkill};
