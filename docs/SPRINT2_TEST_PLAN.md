# Sprint 2 Live Call Acceptance Tests

Run English first; repeat Dutch when a Dutch tester is available.

1. **Normal greeting** — no cut-off, correct business and assistant name.
2. **Simple FAQ** — concise answer, ideally one or two short sentences.
3. **Follow-up question** — assistant asks only one question at a time.
4. **Background noise** — tap a pen or move papers while assistant speaks; it should continue speaking.
5. **Backchannel** — say “uh-huh” or “okay” softly while assistant speaks; it should normally continue.
6. **Real interruption** — clearly say “Wait” plus a new request while assistant speaks; the assistant should stop and handle the new request.
7. **Human request** — say “I want to speak to a person.” Assistant completes the full transfer phrase before the escalation phone rings.
8. **Human handoff connection** — answer the escalation phone and verify both parties connect.
9. **Unknown answer** — ask for a price not in business data. Assistant must not invent one.
10. **Memory** — provide your name, then continue for several turns. Assistant should not ask for it again.
11. **Long caller statement** — explain a multi-part issue. Assistant should respond briefly and ask one next question.
12. **Render logs** — confirm `Claude first token` and `Claude stream done` entries appear with timings.
13. **Supabase transcript** — verify call transcript and outcome are stored.

## Sprint 2 release gate
Release passes when tests 1, 2, 3, 4, 7, 8, 9, 10, 12, and 13 pass in English, with no new Twilio 64xxx errors.
