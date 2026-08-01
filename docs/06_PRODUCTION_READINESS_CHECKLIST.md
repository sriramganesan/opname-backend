# Production Readiness Checklist

## Release baseline

- [x] Version identified as `v0.1.0`
- [x] Start command documented
- [x] Health endpoint available
- [x] Root status endpoint available
- [x] Environment-variable template included
- [x] Secrets excluded through `.gitignore`
- [x] Automated smoke tests included
- [x] Rollback approach documented

## Deployment verification required by owner

- [ ] Render deployment succeeds
- [ ] Render `/health` returns HTTP 200
- [ ] Twilio voice webhook points to the production `/voice` URL
- [ ] `PUBLIC_URL` exactly matches the Render HTTPS hostname
- [ ] Twilio, Anthropic, and Supabase credentials are present
- [ ] Supabase service-role key is stored only as a secret
- [ ] English production call passes
- [ ] Dutch production call passes
- [ ] Transcript appears in Supabase
- [ ] Human escalation number is correct
- [ ] Prior deployment or commit is available for rollback

## Required before a broad public launch

- [ ] Validate Twilio webhook signatures
- [ ] Add startup validation for required configuration
- [ ] Add rate limiting and abuse controls
- [ ] Add centralized error monitoring and alerts
- [ ] Add privacy notice, retention rules, and deletion process for call data
- [ ] Confirm recording/transcription consent requirements for target markets
- [ ] Add integration and load tests
- [ ] Replace text-derived outcomes with structured skill results
- [ ] Review database access and row-level security design
