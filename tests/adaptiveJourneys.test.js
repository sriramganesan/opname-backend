
const test=require('node:test');const assert=require('node:assert/strict');
const {createGeneralState,handleGeneralSupport}=require('../src/skills/demo/generalSupport');
const {createDemoSkillState,handleDemoSkill}=require('../src/skills/demo');

test('iPhone availability asks for location then answers',()=>{const s=createGeneralState();let r=handleGeneralSupport('retail','Do you have iPhone 17?',s);assert.match(r.text,/ZIP code|store area/i);r=handleGeneralSupport('retail','19055',s);assert.match(r.text,/in stock/i);});
test('retail offers alternatives when ID missing',()=>{const s=createGeneralState();let r=handleGeneralSupport('retail','Where is my refrigerator order?',s);assert.match(r.text,/order number|name|phone/i);r=handleGeneralSupport('retail',"I don't have my customer ID",s);assert.match(r.text,/name|phone/i);});
test('bank lookup can verify by name',()=>{const s=createGeneralState();handleGeneralSupport('banking','What is my checking balance?',s);const r=handleGeneralSupport('banking','Maya Chen',s);assert.match(r.text,/\$4,286\.42/);});
test('SMB lookup can verify by name',()=>{const s=createGeneralState();handleGeneralSupport('smb','Is my car ready?',s);const r=handleGeneralSupport('smb','Alex Morgan',s);assert.match(r.text,/ready for pickup/i);});
test('return flow accepts missing order number',()=>{const s=createDemoSkillState();let r=handleDemoSkill('retail','I want to return merchandise',s);assert.match(r.text,/online or in a store/i);r=handleDemoSkill('retail','online',s);assert.match(r.text,/order number/i);r=handleDemoSkill('retail',"I don't have the order number",s);assert.match(r.text,/name or phone/i);});
