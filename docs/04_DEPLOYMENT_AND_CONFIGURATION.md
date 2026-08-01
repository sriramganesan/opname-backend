# Deployment and Configuration Guide

## Required services

- Twilio account and voice-enabled phone number
- Render web service
- Anthropic API account and key
- Supabase project with `businesses` and `calls` tables

## Environment variables

Copy `.env.example` to `.env` for local use. In Render, enter the same values under the service's environment settings.

Required:

- `PUBLIC_URL` — public HTTPS Render URL, without a trailing slash
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_PHONE_NUMBER`
- `OWNER_PHONE` — fallback human escalation number
- `ANTHROPIC_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional:

- `ANTHROPIC_MODEL` — defaults in code to `claude-sonnet-4-6`
- `DEFAULT_BUSINESS_NAME`
- `DEFAULT_AGENT_NAME`
- `DEFAULT_HOURS`
- `PORT` — Render normally supplies this

## Local validation

```bash
npm install
npm test
npm run dev
```

Open:

- `http://localhost:3000/`
- `http://localhost:3000/health`

## Render deployment

- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Health-check path: `/health`
- Auto-deploy: enable for the selected production branch

After deployment, confirm that both `/` and `/health` return HTTP 200.

## Twilio configuration

On the Twilio phone number, configure the incoming voice webhook:

- Method: `POST`
- URL: `https://<render-host>/voice`

The backend returns TwiML that connects the call to:

- `wss://<render-host>/ws`

The human escalation callback is:

- `https://<render-host>/escalation-outcome`

## Rollback

1. Keep the previously working Git commit or Render deployment available.
2. If call testing fails after release, use Render's rollback/redeploy capability or deploy the prior Git commit.
3. Re-test `/health` and one English and one Dutch call after rollback.
