# Sprint 1 Test Plan

## Automated smoke tests

Run:

```bash
npm test
```

Expected result: two passing tests covering `/` and `/health`.

## Manual release tests

Record Pass, Fail, or Not Applicable for each scenario.

| ID | Scenario | Expected result |
|---|---|---|
| T01 | Open `/` | HTTP 200; service reports `running` |
| T02 | Open `/health` | HTTP 200; status `ok` |
| T03 | Call configured English number | Correct English business greeting |
| T04 | Call configured Dutch number | Correct Dutch business greeting |
| T05 | Ask business hours | Uses configured hours; does not invent |
| T06 | Ask business address | Uses configured address or says it is unavailable |
| T07 | Ask about a configured service | Answers from business data |
| T08 | Ask a configured FAQ | Answers from FAQ content |
| T09 | Ask unknown price | Does not invent a price |
| T10 | Ask unknown availability | Does not invent availability |
| T11 | Provide appointment reason | Acknowledges and asks only one next question |
| T12 | Provide date and time | Retains prior reason and continues |
| T13 | Provide name and number | Confirms captured details |
| T14 | Repeat information | Does not intentionally ask for the same item again |
| T15 | Request a human | Attempts transfer to configured owner number |
| T16 | Human answers transfer | Call outcome becomes `escalated_connected` |
| T17 | Human does not answer | Callback/fallback behavior executes; outcome reflects no answer |
| T18 | Interrupt assistant while speaking | ConversationRelay interruption event is accepted; call remains active |
| T19 | Speak unclearly once | Assistant asks for repetition or escalates according to prompt |
| T20 | Remain silent | No server crash; call remains controlled by Twilio behavior |
| T21 | End call normally | `ended_at` and final outcome are stored |
| T22 | Review transcript | Caller and agent turns are present in the `calls` record |
| T23 | Unknown called number | Default business profile is used |
| T24 | Supabase lookup error | Error is logged; default profile behavior is reviewed |
| T25 | Anthropic error | Caller hears the configured technical-error message |

## Sprint 1 acceptance criteria

Sprint 1 is accepted when:

- Automated smoke tests pass.
- `/health` is healthy on Render.
- At least one English and one Dutch call complete end to end.
- Business lookup, AI response, TTS playback, and transcript storage operate.
- Human escalation is tested or explicitly accepted as a known unverified integration.
- Any failed noncritical scenario is documented for Sprint 2 or pre-production hardening.
