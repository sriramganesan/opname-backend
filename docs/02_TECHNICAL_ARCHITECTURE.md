# Technical Architecture

## Runtime flow

```text
Caller
  ↓
Twilio Voice / ConversationRelay
  ├─ receives the phone call
  ├─ converts speech to text through Deepgram
  └─ converts returned text to speech through Google TTS
  ↓ WebSocket text events
Opname Backend — Node.js / Fastify on Render
  ├─ identifies the business from the called number
  ├─ loads business configuration from Supabase
  ├─ maintains active-call conversation history
  ├─ builds the business-specific system prompt
  ├─ streams caller turns to Anthropic Claude
  ├─ returns Claude text tokens to ConversationRelay
  └─ executes human escalation when requested
  ↓
Supabase
  ├─ businesses
  └─ calls and transcripts
```

## What each platform does

### Twilio ConversationRelay

- Receives the inbound telephone call.
- Opens the WebSocket connection to `/ws`.
- Uses Deepgram for speech recognition according to the configured language and speech model.
- Uses Google TTS according to the configured voice.
- Sends setup, prompt, interrupt, and error events to Opname.
- Plays streamed text responses back to the caller.

### Opname backend

- Serves the Twilio webhook and ConversationRelay WebSocket.
- Selects English or Dutch configuration.
- Loads customer-specific business information.
- Creates the system prompt and conversation context.
- Calls Claude and streams response text.
- Records transcript turns and final outcomes.
- Initiates human handoff through the Twilio Calls API.

### Anthropic Claude

- Interprets the caller's text.
- Uses the business prompt, FAQs, services, and conversation history.
- Generates the next spoken response.
- Can request the `escalate_to_human` tool.

### Supabase

- Stores business configuration by Twilio number.
- Stores call identifiers, caller number, transcript, outcome, and timestamps.

## Deployment components

```text
Twilio phone number
      ↓ HTTPS webhook
Render service
  ├─ POST /voice
  ├─ GET /ws
  ├─ POST /escalation-outcome
  ├─ GET /health
  └─ GET /
      ↓
Anthropic API + Supabase API + Twilio REST API
```

## Repository map

- `server.js` — backward-compatible start entry point
- `src/server.js` — process startup and listener
- `src/app.js` — Fastify application assembly
- `src/routes/voice.js` — inbound Twilio webhook and ConversationRelay TwiML
- `src/workflows/incomingCallWorkflow.js` — active call orchestration
- `src/routes/escalation.js` — human-transfer completion callback
- `src/routes/health.js` — service and health checks
- `src/config/language.js` — English/Dutch STT and TTS settings and greetings
- `src/config/tools.js` — Claude tool definitions
- `src/lib/clients.js` — Anthropic and Twilio clients
- `db.js` — Supabase access
- `prompt.js` — business-specific English/Dutch system prompt
