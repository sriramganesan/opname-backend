# Known Issues and Sprint 2 Backlog

## Known Sprint 1 limitations

1. Response latency depends on Twilio, Deepgram, Anthropic, Google TTS, Render, and network timing.
2. Interruption events are logged, but explicit cancellation or reconciliation of an in-progress Claude stream is not implemented.
3. Conversation memory is an in-process message array and is not recoverable if the WebSocket disconnects.
4. The prompt may still produce repetitive confirmations or longer responses in edge cases.
5. Appointment booking has no calendar transaction or structured booking record.
6. Call outcome classification uses phrase detection and can misclassify calls.
7. Escalation failure handling covers update errors, but real-world dial outcomes need broader testing.
8. English text is used in the final escalation callback regardless of the caller's configured language.
9. Greetings use fixed `Good afternoon` / `Goedemiddag` wording rather than time-aware wording.
10. No production monitoring dashboard or alerting is included.

## Sprint 2 priority backlog

### P0 — Conversation quality

- Shorter, more natural replies
- One clear question per turn
- Avoid repeated questions and duplicate confirmations
- Improve handling of names, phone numbers, dates, and times
- Refine English and Dutch prompts independently

### P0 — Interruption and latency

- Cancel or safely discard interrupted generation
- Measure time to first transcript, first Claude token, and first audio
- Tune token streaming and response length
- Review Render cold-start behavior

### P1 — Structured session state

- Track intent, collected fields, pending question, and completion state
- Store structured call outcome rather than inferring it from generated text
- Improve resilience if a connection closes unexpectedly

### P1 — Testing

- Mocked tests for `/voice`
- WebSocket workflow tests
- Database access tests
- Escalation flow tests
- Repeatable English and Dutch call scripts

### P2 — Pre-production hardening

- Twilio signature verification
- Environment validation
- XML escaping and safer TwiML generation
- Monitoring, alerts, and privacy controls
