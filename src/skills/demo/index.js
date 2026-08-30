
const {createRetailState,handleRetailReturn,isRetailReturnIntent}=require('./retailReturns');
const {createBankState,handleBankDispute}=require('./bankDispute');
const {createGeneralState,handleGeneralSupport}=require('./generalSupport');
function createDemoSkillState(){return{retail:createRetailState(),banking:createBankState(),general:createGeneralState()};}
function handleDemoSkill(id,text,state){
 if(id==='retail'&&(state.retail.active||isRetailReturnIntent(text))){const r=handleRetailReturn(text,state.retail);if(r)return r;}
 if(id==='banking'&&state.banking.active){const r=handleBankDispute(text,state.banking);if(r)return r;}
 const g=handleGeneralSupport(id,text,state.general);if(g)return g;
 if(id==='banking'){const r=handleBankDispute(text,state.banking);if(r)return r;}
 return null;
}
module.exports={createDemoSkillState,handleDemoSkill};
