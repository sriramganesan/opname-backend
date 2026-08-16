// db.js — Supabase client
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Fetch business profile by Twilio number
async function getBusinessByPhone(twilioNumber) {
  console.log('[db] Looking up business for number:', twilioNumber);

  const { data, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('twilio_number', twilioNumber)
    .maybeSingle();

  if (error) {
    console.error('[db] Supabase error:', error.message);
  }

  if (!data) {
    console.warn('[db] No business found for number:', twilioNumber, '— using default');
    return {
      name: process.env.DEFAULT_BUSINESS_NAME || 'Testbedrijf',
      agent_name: process.env.DEFAULT_AGENT_NAME || 'Eva',
      hours: process.env.DEFAULT_HOURS || 'maandag tot vrijdag 9:00 tot 17:00',
      owner_phone: process.env.OWNER_PHONE,
      language: 'nl',
      country: 'NL',
      services: ['Afspraak maken', 'Vraag stellen', 'Bericht achterlaten'],
      faqs: [],
      custom_instructions: null,
      address: null,
    };
  }

  console.log('[db] Found business:', data.name, '| language:', data.language, '| country:', data.country);
  return data;
}

// Create a call record at the start of every inbound call
async function createCallRecord(callSid, businessId, callerNumber) {
  console.log('[db] Creating call record for:', callSid);
  const { data, error } = await supabase
    .from('calls')
    .insert({
      call_sid: callSid,
      business_id: businessId || null,
      caller_number: callerNumber || null,
      outcome: 'in_progress',
    })
    .select()
    .single();

  if (error) console.error('[db] createCallRecord error:', error.message);
  return data;
}

// Append a transcript turn
async function appendTranscriptTurn(callSid, role, text) {
  const { data: current, error: fetchError } = await supabase
    .from('calls')
    .select('transcript')
    .eq('call_sid', callSid)
    .single();

  if (fetchError) {
    console.error('[db] appendTranscriptTurn fetch error:', fetchError.message);
    return;
  }

  const transcript = current?.transcript || [];
  transcript.push({ role, text, ts: new Date().toISOString() });

  const { error: updateError } = await supabase
    .from('calls')
    .update({ transcript })
    .eq('call_sid', callSid);

  if (updateError) console.error('[db] appendTranscriptTurn update error:', updateError.message);
}


// Replace the most recent agent transcript turn after caller interruption.
async function updateLastAgentTranscriptTurn(callSid, text, interrupted = false) {
  const { data: current, error: fetchError } = await supabase
    .from('calls')
    .select('transcript')
    .eq('call_sid', callSid)
    .single();

  if (fetchError) {
    console.error('[db] updateLastAgentTranscriptTurn fetch error:', fetchError.message);
    return;
  }

  const transcript = current?.transcript || [];
  for (let i = transcript.length - 1; i >= 0; i -= 1) {
    if (transcript[i]?.role === 'agent') {
      transcript[i] = { ...transcript[i], text, interrupted, ts: new Date().toISOString() };
      break;
    }
  }

  const { error: updateError } = await supabase
    .from('calls')
    .update({ transcript })
    .eq('call_sid', callSid);

  if (updateError) console.error('[db] updateLastAgentTranscriptTurn update error:', updateError.message);
}

// Set the final outcome when a call ends
async function finaliseCall(callSid, outcome) {
  console.log('[db] Finalising call:', callSid, '| outcome:', outcome);
  const { error } = await supabase
    .from('calls')
    .update({ outcome, ended_at: new Date().toISOString() })
    .eq('call_sid', callSid);

  if (error) console.error('[db] finaliseCall error:', error.message);
}

module.exports = {
  supabase,
  getBusinessByPhone,
  createCallRecord,
  appendTranscriptTurn,
  updateLastAgentTranscriptTurn,
  finaliseCall,
};
