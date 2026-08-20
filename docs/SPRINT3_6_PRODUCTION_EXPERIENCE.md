# Opname v0.3.6 — Portal Human Handoff

- `/api/test-conversation` converts internal escalation intent into a structured `action`.
- `/api/test-escalation` places a real Twilio call to `business.owner_phone` or `OWNER_PHONE`.
- The escalation contact hears a concise handoff summary built from recent customer turns.
- Requires existing `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`.
- No Supabase migration is required.
