# Opname Backend

Opname AI Voice Assistant backend — **v0.2.0 Human Conversation Engine**.

## Architecture

- `src/routes` — HTTP/Twilio endpoints
- `src/workflows` — live conversation orchestration
- `src/config` — language, voice and AI tool configuration
- `src/utils` — conversation and XML helpers
- `src/lib` — external clients
- `db.js` — Supabase data access
- `prompt.js` — Conversation Prompt v2
- `docs/SPRINT2_RELEASE.md` — release notes
- `docs/SPRINT2_TEST_PLAN.md` — live-call test plan

## Run locally

1. Copy `.env.example` to `.env` and add local values.
2. `npm install`
3. `npm test`
4. `npm start`

## Health check

`GET /health`

## Render

Build command: `npm install`

Start command: `npm start`

## Sprint 3 Demo Showcase

One Twilio demo number can now showcase Retail, Banking, and Small Business scenarios. See `docs/SPRINT3_DEMO_SHOWCASE.md`. Production routing remains phone-number-to-business when `DEMO_SHOWCASE_MODE` is disabled.
