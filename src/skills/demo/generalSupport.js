const { BANK_CUSTOMERS, RETAIL_CUSTOMERS, SMB_CUSTOMERS } = require('../../config/demoData');
const yes = t => /\b(yes|yeah|yep|sure|please|okay|ok|correct|do it)\b/i.test(String(t||''));
const no = t => /\b(no|nope|not now|don'?t)\b/i.test(String(t||''));
const money = n => '$' + Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
function createGeneralState(){return {pendingVerify:null, verified:{}, pendingHandoff:false};}
function last4(text){const m=String(text||'').match(/\b\d{4}\b/); return m&&m[0];}
function bank(text,state){
 const l=String(text||'').toLowerCase();
 if(state.pendingVerify==='bank'){ const id=last4(text); if(!BANK_CUSTOMERS[id]) return {text:'I could not match those demo digits. For this preview, try 1047.'}; state.verified.bank=BANK_CUSTOMERS[id]; state.pendingVerify=null; return bank(state._question||'balance',state); }
 const c=state.verified.bank;
 const needs=/balance|available|deposit|rent|payment due|minimum|credit|pending|transaction|last transaction|card balance/.test(l);
 if(needs&&!c){state.pendingVerify='bank';state._question=text;return {text:'Sure. For this fictional account, what are the last four digits of your demo customer ID? Try 1047.'};}
 if(!c)return null;
 if(/checking.*balance|balance.*checking|account balance|my balance/.test(l)){const a=c.accounts[0];return {text:`Your demo checking account ending ${a.last4} has a current balance of ${money(a.balance)} and ${money(a.available)} available.`};}
 if(/savings/.test(l)){const a=c.accounts[1];return {text:`Your demo savings account ending ${a.last4} has ${money(a.balance)} available.`};}
 if(/last deposit|deposit/.test(l)){const d=c.accounts[0].lastDeposit;return {text:`Your latest demo deposit was ${money(d.amount)} on ${d.date}, listed as ${d.description}.`};}
 if(/rent|parkview/.test(l)){const t=c.transactions.find(x=>x.merchant.includes('Parkview'));return {text:`Yes. The ${money(t.amount)} Parkview Apartments payment posted on ${t.date}.`};}
 if(/available.*lower|pending/.test(l)){const p=c.transactions.filter(x=>x.status==='pending');return {text:`There is one pending demo transaction: ${money(p[0].amount)} at ${p[0].merchant}. That is why your available balance is lower.`};}
 if(/credit.*balance|card balance/.test(l)){const card=c.cards[0];return {text:`Your demo card ending ${card.last4} has a balance of ${money(card.balance)} and ${money(card.availableCredit)} available credit.`};}
 if(/payment due|minimum/.test(l)){const card=c.cards[0];return {text:`The minimum demo payment is ${money(card.minimumDue)}, due ${card.paymentDue}.`};}
 return null;
}
function retail(text,state){
 const l=String(text||'').toLowerCase();
 if(state.pendingVerify==='retail'){const id=last4(text);if(!RETAIL_CUSTOMERS[id])return {text:'I could not match those demo digits. For this preview, try 5558.'};state.verified.retail=RETAIL_CUSTOMERS[id];state.pendingVerify=null;return retail(state._question||'order',state);}
 const c=state.verified.retail;
 const needs=/order|delivery|arrive|refund|warranty|shoes|laptop|refrigerator|blender|table|tv|television/.test(l);
 if(needs&&!c){state.pendingVerify='retail';state._question=text;return {text:'I can check that. What are the last four digits of your demo customer ID? Try 5558.'};}
 if(!c)return null;
 const find=(...terms)=>c.orders.find(o=>terms.some(t=>o.product.toLowerCase().includes(t)));
 if(/refrigerator|fridge|delivery|arrive/.test(l)){const o=find('refrigerator');return {text:`Your refrigerator order ${o.order} is out for delivery and is expected ${o.eta}.`};}
 if(/refund/.test(l)){const o=find('blender');return {text:`The ${money(o.refundAmount)} refund for the blender was processed on ${o.refundDate}.`};}
 if(/laptop.*warranty|warranty.*laptop/.test(l)){const o=find('laptop');return {text:`Yes. The laptop is covered by a ${o.warranty}.`};}
 if(/shoes/.test(l)){const o=find('shoes');return {text:`The running shoes were delivered ${o.delivered} and are within the ${o.returnWindowDays}-day demo return window.`};}
 if(/order.*839201|television|\btv\b/.test(l)){const o=find('television');return {text:`Order ${o.order} is the ${o.product}, delivered ${o.delivered} for ${money(o.price)}.`};}
 return null;
}
function smb(text,state){
 const l=String(text||'').toLowerCase();
 if(state.pendingVerify==='smb'){const id=last4(text);if(!SMB_CUSTOMERS[id])return {text:'I could not match those demo digits. For this preview, try 2214.'};state.verified.smb=SMB_CUSTOMERS[id];state.pendingVerify=null;return smb(state._question||'appointment',state);}
 const c=state.verified.smb;
 const needs=/appointment|car ready|vehicle|estimate|last time|history|brake|pickup|honda|bmw/.test(l);
 if(needs&&!c){state.pendingVerify='smb';state._question=text;return {text:'I can look that up. What are the last four digits of your demo customer ID? Try 2214.'};}
 if(!c)return null;
 if(/appointment|honda/.test(l)){const v=c.vehicles[0];return {text:`Your ${v.vehicle} is scheduled for ${v.appointment} for ${v.service}.`};}
 if(/ready|pickup|bmw/.test(l)){const v=c.vehicles[1];return {text:`Yes. Your ${v.vehicle} is ready for pickup. The current demo estimate is ${money(v.estimate)}.`};}
 if(/last time|history|replace/.test(l)){return {text:`For your Honda, I see ${c.vehicles[0].history[0]} and ${c.vehicles[0].history[1]}.`};}
 return null;
}
function handleGeneralSupport(id,text,state){if(id==='banking')return bank(text,state);if(id==='retail')return retail(text,state);if(id==='smb')return smb(text,state);return null;}
module.exports={createGeneralState,handleGeneralSupport,yes,no};
