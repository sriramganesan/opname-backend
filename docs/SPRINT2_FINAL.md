# Opname v0.2.1 — Sprint 2 Final

## Final tuning
- Calm, professional receptionist persona.
- Exactly one farewell sentence per completed call.
- Exclamation emphasis removed before TTS to avoid over-excited prosody.
- Claude temperature reduced for more consistent phone behavior.
- Response budget reduced to reinforce concise phone turns.
- Existing low interruption sensitivity, backchannel filtering, streaming, and graceful human handoff retained.

## Acceptance checks
1. Incidental desk/pen noise should not routinely interrupt Sarah.
2. Real caller speech can still interrupt naturally.
3. Escalation phrase finishes before transfer begins.
4. Sarah sounds warm, calm, confident, and professional.
5. Closing is one sentence only; no second `Take care` style sign-off.
6. Responses remain concise and one-question-at-a-time.
7. English remains on Google Journey F; Dutch remains unchanged.
8. Render logs include Claude first-token latency and total model latency.
