
const {BANK_CUSTOMERS,RETAIL_CUSTOMERS,RETAIL_CATALOG,SMB_CUSTOMERS}=require('../../config/demoData');
const money=n=>'$'+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const textOf=t=>String(t||'').trim();
const lower=t=>textOf(t).toLowerCase();
function createGeneralState(){return{pendingVerify:null,verified:{},pendingQuestion:null,pendingLocation:null,verifyAttempts:{bank:0,retail:0,smb:0}};}
function last4(t){const a=textOf(t).match(/\b\d{4}\b/g);return a&&a[a.length-1];}
function noId(t){return /\b(don'?t have|do not have|forgot|no customer id|no id|not with me|don'?t know)\b/i.test(textOf(t));}
function findPerson(records,t){
  const raw=textOf(t),l=raw.toLowerCase(),digits=raw.replace(/\D/g,''),four=last4(raw);
  return Object.values(records).find(c=>{
    if(four&&[c.customerIdLast4,c.phoneLast4].includes(four))return true;
    if(digits.length>=7&&c.phoneLast4&&digits.endsWith(c.phoneLast4))return true;
    const parts=c.name.toLowerCase().split(/\s+/);
    return parts.every(p=>l.includes(p))||parts.some(p=>p.length>3&&l.includes(p));
  })||null;
}
function verifyPrompt(kind){
  if(kind==='bank')return 'I can look that up. What is the last four digits of your customer ID, or the name or phone number on the account?';
  if(kind==='retail')return 'I can look that up. You can give me the last four digits of your customer ID, the order number, or the name or phone number on the order.';
  return 'I can look that up. You can give me the last four digits of your customer ID, or the name or phone number on the service account.';
}
function startVerify(kind,text,state){state.pendingVerify=kind;state.pendingQuestion=text;return{text:verifyPrompt(kind)};}
function finishVerify(kind,records,text,state){
  const c=findPerson(records,text);
  if(c){state.verified[kind]=c;state.pendingVerify=null;const q=state.pendingQuestion||'';state.pendingQuestion=null;return{customer:c,question:q};}
  if(noId(text)){
    return{response:kind==='bank'?'No problem. I can use the name or phone number on the account instead.':kind==='retail'?'No problem. I can use the order number, name, or phone number instead.':'No problem. I can use the name or phone number on the service account.'};
  }
  state.verifyAttempts[kind]=(state.verifyAttempts[kind]||0)+1;
  if(state.verifyAttempts[kind]>=2)return{response:'I’m not finding a match from that. We can still continue with general information, or I can connect you for the account-specific part.'};
  return{response:verifyPrompt(kind)};
}
function bank(text,state){
  const l=lower(text);
  if(state.pendingVerify==='bank'){const r=finishVerify('bank',BANK_CUSTOMERS,text,state);if(r.response)return{text:r.response};return bank(r.question||'balance',state);}
  const c=state.verified.bank;
  if(/balance|available|deposit|rent|payment due|minimum|credit|pending|transaction|account|statement/.test(l)&&!c)return startVerify('bank',text,state);
  if(!c)return null;
  if(/checking.*balance|balance.*checking|account balance|my balance/.test(l)){const a=c.accounts[0];return{text:`Your checking account ending ${a.last4} has a current balance of ${money(a.balance)} and ${money(a.available)} available.`};}
  if(/savings/.test(l)){const a=c.accounts[1];return{text:`Your savings account ending ${a.last4} has ${money(a.balance)} available.`};}
  if(/last deposit|deposit/.test(l)){const d=c.accounts[0].lastDeposit;return{text:`Your latest deposit was ${money(d.amount)} on ${d.date}, listed as ${d.description}.`};}
  if(/rent|parkview/.test(l)){const t=c.transactions.find(x=>x.merchant.includes('Parkview'));return{text:`Yes. The ${money(t.amount)} Parkview Apartments payment posted on ${t.date}.`};}
  if(/pending|available.*lower/.test(l)){const p=c.transactions.filter(x=>x.status==='pending');return{text:p.length?`There is one pending transaction: ${money(p[0].amount)} at ${p[0].merchant}.`:'I do not see any pending transactions right now.'};}
  if(/credit.*balance|card balance/.test(l)){const card=c.cards[0];return{text:`Your card ending ${card.last4} has a balance of ${money(card.balance)} and ${money(card.availableCredit)} available credit.`};}
  if(/payment due|minimum/.test(l)){const card=c.cards[0];return{text:`Your minimum payment is ${money(card.minimumDue)}, due ${card.paymentDue}.`};}
  if(/recent|last transaction|transactions/.test(l)){const t=c.transactions[0];return{text:`Your most recent posted transaction is ${money(t.amount)} at ${t.merchant} on ${t.date}.`};}
  return null;
}
function productMatch(text){const l=lower(text);return RETAIL_CATALOG.find(p=>[p.product,...p.aliases].some(a=>l.includes(a.toLowerCase())));}
function retail(text,state){
  const l=lower(text);
  if(state.pendingLocation){
    const zip=(textOf(text).match(/\b\d{5}\b/)||[])[0];
    if(!zip)return{text:'What ZIP code should I check?'};
    const p=state.pendingLocation;state.pendingLocation=null;const qty=Number(p.stores[zip]||0);
    return{text:qty>0?`${p.product} is showing in stock near ${zip}, with ${qty} available.`:`I’m not showing store inventory for ${p.product} near ${zip}. It is ${p.online?'available online':'not currently available online'}.`};
  }
  const product=productMatch(text);
  if(product&&/have|carry|stock|available|availability|sell|price|cost/.test(l)){
    const zip=(textOf(text).match(/\b\d{5}\b/)||[])[0];
    if(/price|cost/.test(l)&&!/stock|available|availability/.test(l))return{text:`${product.product} is listed at ${money(product.price)}.`};
    if(!zip){state.pendingLocation=product;return{text:`I can check ${product.product}. What ZIP code or store area should I use?`};}
    const qty=Number(product.stores[zip]||0);
    return{text:qty>0?`${product.product} is showing in stock near ${zip}, with ${qty} available.`:`I’m not showing store inventory near ${zip}. It is ${product.online?'available online':'not currently available online'}.`};
  }
  if(state.pendingVerify==='retail'){
    const order=(textOf(text).match(/\b\d{6}\b/)||[])[0];
    if(order){
      const c=Object.values(RETAIL_CUSTOMERS).find(x=>x.orders.some(o=>o.order===order));
      if(c){state.verified.retail=c;state.pendingVerify=null;const q=state.pendingQuestion||'order';state.pendingQuestion=null;return retail(q,state);}
    }
    const r=finishVerify('retail',RETAIL_CUSTOMERS,text,state);if(r.response)return{text:r.response};return retail(r.question||'order',state);
  }
  const c=state.verified.retail;
  if(/order|delivery|arrive|refund|warranty|shoes|laptop|refrigerator|blender|table|tv|television|purchase/.test(l)&&!c)return startVerify('retail',text,state);
  if(!c)return null;
  const find=(...terms)=>c.orders.find(o=>terms.some(t=>o.product.toLowerCase().includes(t)));
  if(/refrigerator|fridge|delivery|arrive/.test(l)){const o=find('refrigerator');return{text:`Your refrigerator order ${o.order} is out for delivery and is expected ${o.eta}.`};}
  if(/refund/.test(l)){const o=find('blender');return{text:`The ${money(o.refundAmount)} refund for the blender was processed on ${o.refundDate}.`};}
  if(/laptop.*warranty|warranty.*laptop/.test(l)){const o=find('laptop');return{text:`Yes. The laptop is covered by a ${o.warranty}.`};}
  if(/shoes/.test(l)){const o=find('shoes');return{text:`The running shoes were delivered ${o.delivered} and are within the ${o.returnWindowDays}-day return window.`};}
  if(/television|\btv\b|839201/.test(l)){const o=find('television');return{text:`Order ${o.order} is the ${o.product}, delivered ${o.delivered} for ${money(o.price)}.`};}
  if(/orders|purchase|what did i buy/.test(l)){return{text:`I found several recent orders. Which product are you calling about?`};}
  return null;
}
function smb(text,state){
  const l=lower(text);
  if(state.pendingVerify==='smb'){const r=finishVerify('smb',SMB_CUSTOMERS,text,state);if(r.response)return{text:r.response};return smb(r.question||'appointment',state);}
  const c=state.verified.smb;
  if(/appointment|car ready|vehicle|estimate|last time|history|brake|pickup|honda|bmw|repair status/.test(l)&&!c)return startVerify('smb',text,state);
  if(!c)return null;
  if(/appointment|honda/.test(l)){const v=c.vehicles[0];return{text:`Your ${v.vehicle} is scheduled for ${v.appointment} for ${v.service}.`};}
  if(/ready|pickup|bmw|status/.test(l)){const v=c.vehicles[1];return{text:`Your ${v.vehicle} is ready for pickup. The current estimate is ${money(v.estimate)}.`};}
  if(/last time|history|replace/.test(l))return{text:`For your Honda, I see ${c.vehicles[0].history[0]} and ${c.vehicles[0].history[1]}.`};
  if(/estimate/.test(l)){const v=c.vehicles.find(v=>v.estimate);return{text:`The current estimate I have is ${money(v.estimate)} for ${v.service}.`};}
  return null;
}
function handleGeneralSupport(id,text,state){if(id==='banking')return bank(text,state);if(id==='retail')return retail(text,state);if(id==='smb')return smb(text,state);return null;}
module.exports={createGeneralState,handleGeneralSupport};
