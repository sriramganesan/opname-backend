# Opname v0.3.0 — Sprint 3 Business-Ready AI Voice Assistant

## Goal
Allow a small business to configure and train its Opname receptionist without changing backend code.

## Delivered
- Configuration-driven core skills: Business Information, FAQ/Knowledge, Caller Intake, Human Handoff.
- Authenticated website-to-knowledge import API.
- Website safety controls: public HTTP(S) only, private/local address rejection, timeout and content limits.
- AI extraction produces proposed hours, address, services and FAQs using only website-supported facts.
- Human review is mandatory: imported knowledge is proposed, not silently activated.
- Authenticated test-conversation API so the browser never calls Anthropic directly.
- Existing call dashboard and Supabase business configuration remain the system of record.
- SQL migration for Sprint 3 business configuration fields.
- CORS configuration for the Opname platform frontend.

## Required environment variable
Set `PLATFORM_ORIGIN` on Render to the deployed Opname platform origin (comma-separated if more than one). During initial testing it may be omitted, but production should set it explicitly.

## Intentionally deferred
- Appointment-provider integrations
- CRM/POS/payment integrations
- Chat/SMS/WhatsApp
- Automatic language switching
- Autonomous website crawling across many pages
- Service-discovery marketplace
