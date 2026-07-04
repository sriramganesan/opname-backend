// db.js — Supabase client
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Fetch business profile by Twilio number
// Falls back to a default if no DB record found (useful during early testing)
async function getBusinessByPhone(twilioNumber) {
  const { data, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('twilio_number', twilioNumber)
    .single();

  if (error || !data) {
    // Return a safe default so calls still work before DB is fully populated
    return {
      name: process.env.DEFAULT_BUSINESS_NAME || 'Testbedrijf',
      agent_name: process.env.DEFAULT_AGENT_NAME || 'Eva',
      hours: process.env.DEFAULT_HOURS || 'maandag tot vrijdag 9:00 tot 17:00',
      owner_phone: process.env.OWNER_PHONE,
      services: ['Afspraak maken', 'Vraag stellen', 'Bericht achterlaten'],
      faqs: [],
      custom_instructions: null,
      address: null,
    };
  }
  return data;
}

// Create a call record at the start of every inbound call
async function createCallRecord(callSid, businessId, callerNumber) {
  const { data } = await supabase
    .from('calls')
    .insert({
      call_sid: callSid,
      business_id: businessId || null,
      caller_number: callerNumber || null,
      outcome: 'in_progress',
    })
    .select()
    .single();
  return data;
}

// Append a transcript turn (called after every AI reply or caller utterance)
async function appendTranscriptTurn(callSid, role, text) {
  // Read current transcript, append, write back
  const { data: current } = await supabase
    .from('calls')
    .select('transcript')
    .eq('call_sid', callSid)
    .single();

  const transcript = current?.transcript || [];
  transcript.push({ role, text, ts: new Date().toISOString() });

  await supabase
    .from('calls')
    .update({ transcript })
    .eq('call_sid', callSid);
}

// Log a low-confidence correction (heard X, caller confirmed Y)
async function logCorrection(callSid, heard, confirmed) {
  const { data: current } = await supabase
    .from('calls')
    .select('low_confidence_corrections')
    .eq('call_sid', callSid)
    .single();

  const corrections = current?.low_confidence_corrections || [];
  corrections.push({ heard, confirmed, ts: new Date().toISOString() });

  await supabase
    .from('calls')
    .update({ low_confidence_corrections: corrections })
    .eq('call_sid', callSid);
}

// Set the final outcome when a call ends
async function finaliseCall(callSid, outcome) {
  await supabase
    .from('calls')
    .update({ outcome, ended_at: new Date().toISOString() })
    .eq('call_sid', callSid);
}

module.exports = {
  getBusinessByPhone,
  createCallRecord,
  appendTranscriptTurn,
  logCorrection,
  finaliseCall,
};
