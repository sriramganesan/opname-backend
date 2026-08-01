# Opname Backend

Production backend for Opname voice conversations.

## Structure

- `src/routes` — HTTP endpoints (`/voice`, `/health`, escalation callback)
- `src/workflows` — conversation orchestration
- `src/config` — language and AI tool configuration
- `src/lib` — external service clients
- `db.js` — current Supabase data access layer
- `prompt.js` — current business prompt builder

## Run locally

1. Copy `.env.example` to `.env` and add local values.
2. Install dependencies: `npm install`
3. Start: `npm run dev`

## Health check

`GET /health`

## Render

The existing start command remains unchanged: `npm start`.

## Sprint 1 release documentation

See the `docs/` directory for release notes, architecture, repository review, deployment, test plan, production checklist, known issues, Sprint 2 backlog, and sign-off.

## Tests

```bash
npm test
```
