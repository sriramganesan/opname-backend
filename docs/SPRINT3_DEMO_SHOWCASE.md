# Sprint 3 Demo Showcase

Opname can reuse one Twilio number for multiple demonstration scenarios while keeping production routing unchanged.

## Enable on Render

Set:

- `DEMO_SHOWCASE_MODE=true`
- `DEMO_PHONE_NUMBER=+1...` (optional; defaults to `TWILIO_PHONE_NUMBER`)
- `OWNER_PHONE=+12672180521` (or another demo handoff destination)

When enabled for the demo number, the caller hears a scenario selector:

1. Retail customer support
2. Banking customer support
3. Small-business receptionist

## Retail golden journey

Say `retail`, then:

- “I want to return a television.”
- “Online.”
- “839201.”
- “The screen is cracked.”
- “Refund.”

Opname collects structured return-intake fields before handing off to the configured human destination.

## Banking golden journey

Say `banking`, then:

- “I don't recognize a charge.”
- “4821.”
- “The $679 XYZ Electronics charge.”
- “No.” (merchant recognition)
- “Yes.” (physical card possession)
- “No.” (authorized user)

Opname uses fictional/synthetic data only and never asks for a PIN, password, full account number, SSN, or CVV. It then hands off to the configured human destination.

## Small-business journey

Say `small business` and use the Springfield Auto Repair demo as before.

## Production behavior

Leave `DEMO_SHOWCASE_MODE=false` (or unset) for normal production businesses. Their Twilio number maps directly to their Supabase business record and they never hear the demo selector.
