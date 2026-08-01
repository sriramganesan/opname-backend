# Opname v0.1.0 — Sprint 1 MVP Release Notes

## Release purpose

Sprint 1 establishes a working inbound AI voice-assistant MVP that receives calls through Twilio ConversationRelay, identifies the configured business, conducts an English or Dutch conversation using Anthropic Claude, and records call activity in Supabase.

## Included capabilities

- Inbound Twilio voice webhook at `POST /voice`
- Twilio ConversationRelay WebSocket workflow at `GET /ws`
- Deepgram speech-to-text configured through ConversationRelay
- Google text-to-speech voices configured through ConversationRelay
- English and Dutch language configurations
- Anthropic Claude streaming responses
- Business lookup by called Twilio number
- Business-specific greeting, services, FAQs, hours, address, and instructions
- Basic conversation history for the active call
- Human escalation tool and Twilio dial-out flow
- Call creation, transcript capture, outcome update, and end timestamp in Supabase
- Health endpoint at `GET /health`
- Service status endpoint at `GET /`
- Basic automated smoke tests

## Release hardening added during Sprint 1 closeout

- Added `.env.example`
- Corrected `.gitignore` filename
- Set package version to `0.1.0`
- Added `npm test`
- Added root service-status endpoint
- Added health-endpoint smoke tests
- Added release, deployment, testing, architecture, and production-readiness documentation

## Known limitations

- Appointment booking is conversational only; no external calendar is connected.
- FAQ and service data depend on the Supabase business record.
- Call outcomes are inferred from response text and may be imperfect.
- Conversation history is held in application memory for the duration of the WebSocket connection.
- Transcript updates use read-modify-write and could lose a turn under unusual concurrent updates.
- Twilio webhook signature validation is not implemented.
- Rate limiting, alerting, dashboards, and formal observability are not implemented.
- Automated tests cover service health only; live Twilio, Anthropic, and Supabase behavior requires manual integration testing.
- Voice latency, interruption behavior, and conversation naturalness remain Sprint 2 priorities.

## Release decision

This release meets the Sprint 1 MVP objective: an end-to-end, deployable AI voice assistant that can receive and conduct English and Dutch calls using the current configured business data.
