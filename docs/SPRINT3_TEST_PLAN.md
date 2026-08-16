# Sprint 3 Acceptance Tests

1. Existing English inbound call still works.
2. Existing human handoff still works.
3. Existing Dutch configuration still loads (field validation may be completed later).
4. Customer can sign in to the platform.
5. Customer can enter business name, receptionist, hours and address.
6. Customer can enter a public website and click Import with AI.
7. Import proposes only supported services/FAQs and clearly asks for review.
8. Customer can edit/remove every imported service and FAQ before saving.
9. Invalid/private/local URLs are rejected.
10. Customer can test the configured receptionist in the browser through the backend API.
11. Browser contains no Anthropic API key and does not call Anthropic directly.
12. Saved business configuration appears in Supabase.
13. Dashboard can display recent calls for that business.
14. Voice backend uses saved services/FAQs during the next call.
15. Existing Sprint 2 noise/interruption and graceful escalation behavior does not regress.
