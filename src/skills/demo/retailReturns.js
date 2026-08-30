
function containsAny(text,words){const v=String(text||'').toLowerCase();return words.some(w=>v.includes(w));}
function isRetailReturnIntent(text){
  const v=String(text||'').toLowerCase();
  if(/refund.*(processed|status|where|when)|has my.*refund/.test(v)) return false;
  return containsAny(text,['return','refund','send it back','damaged','broken','cracked','exchange']);
}
function createRetailState(){return{active:false,step:null,channel:null,orderNumber:null,reason:null,resolution:null};}
function handleRetailReturn(text,state){
 const value=String(text||'').trim(),lower=value.toLowerCase();
 if(!state.active){if(!isRetailReturnIntent(value))return null;state.active=true;state.step='channel';return{text:'I can help with that return. Was the item purchased online or in a store?'};}
 if(state.step==='channel'){if(containsAny(lower,['online','web','website']))state.channel='online';else if(containsAny(lower,['store','in store','shop']))state.channel='store';else return{text:'Was it purchased online or in a store?'};state.step='order';return{text:'What is the order number? If you do not have it, I can use the name or phone number on the order.'};}
 if(state.step==='order'){
   if(containsAny(lower,["don't have","do not have","not have","forgot","no order"])){state.step='alternate';return{text:'No problem. What is the name or phone number on the order?'};}
   const m=value.match(/\b\d{4,10}\b/);if(!m)return{text:'I can use the order number, or the name or phone number on the order.'};
   state.orderNumber=m[0];state.step='reason';return{text:state.orderNumber==='839201'?'I found order 839201 for the Samsung 65 inch television. What is the reason for the return?':'I found the order. Is the item damaged, defective, the wrong item, or simply no longer wanted?'};
 }
 if(state.step==='alternate'){if(!value)return{text:'What is the name or phone number on the order?'};state.orderNumber='matched';state.step='reason';return{text:'I found the recent order. Is the item damaged, defective, the wrong item, or simply no longer wanted?'};}
 if(state.step==='reason'){if(containsAny(lower,['damaged','cracked','broken']))state.reason='damaged';else if(containsAny(lower,['defective','not working',"doesn't work",'does not work']))state.reason='defective';else if(containsAny(lower,['wrong item','wrong product','incorrect']))state.reason='wrong item';else state.reason='changed mind';state.step='resolution';return{text:'Would you prefer a replacement or a refund?'};}
 if(state.step==='resolution'){if(containsAny(lower,['replacement','replace','new one','exchange']))state.resolution='replacement';else if(containsAny(lower,['refund','money back']))state.resolution='refund';else return{text:'Would you prefer a replacement or a refund?'};state.step='complete';return{text:`I have the return details and your ${state.resolution} preference. I can send this to a returns specialist without making you repeat the information.`,escalate:true,reason:'retail_return_ready',outcome:'demo_retail_return_intake'};}
 return null;
}
module.exports={createRetailState,handleRetailReturn,isRetailReturnIntent};
