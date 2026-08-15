# Opname v0.2.0 — Sprint 2: Human Conversation Engine

## Goal
Make the working AI receptionist feel substantially more natural and reliable on live calls without changing the existing Supabase/Render/Twilio architecture.

## What changed

### Turn-taking and false interruptions
- ConversationRelay interrupt sensitivity changed from `medium` to `low`.
- Backchannel filtering enabled.
- Caller input is not reported to the app while the agent is speaking unless it causes a valid interruption.
- Common non-speech/filler transcriptions are ignored by the backend.
- Only finalized STT prompts (`last=true`) are processed.

### Human handoff
- Direct requests for a human are recognized deterministically before calling the LLM.
- The transfer phrase is non-interruptible.
- Transfer waits for an estimated spoken duration before ConversationRelay ends.
- ConversationRelay now uses its supported `end`/`handoffData` mechanism and `<Connect action>` callback before Twilio `<Dial>` begins.
- This removes the abrupt mid-sentence REST call replacement used in v0.1.x.

### Natural conversation
- Prompt v2 targets one or two short sentences and one question per turn.
- Removed repetitive filler behavior such as starting every reply with “Absolutely” or “Of course.”
- Stronger rule against invented business facts.
- Explicitly prevents the LLM from speaking before a human-handoff tool call.

### Latency
- Claude tokens are streamed to ConversationRelay as soon as they arrive, following Twilio streaming guidance.
- First-token and total-model latency are logged per response.
- Maximum model output reduced to 180 tokens to discourage voice-length monologues.

### Interruption memory
- If the caller genuinely interrupts the assistant, the in-memory conversation is corrected to the portion actually heard.
- The transcript marks the most recent assistant turn as interrupted.

### Language architecture
- English and Dutch voice/STT/TTS behavior remain isolated in `src/config/language.js`.
- No automatic language switching is enabled.

## No database migration required
The release uses the existing `businesses` and `calls` tables. Transcript JSON objects may now include `interrupted: true` on an assistant turn.

## Rollback
Redeploy the previous Git commit from Render or revert the v0.2.0 commit in GitHub. No schema rollback is needed.
