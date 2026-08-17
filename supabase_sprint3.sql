-- Opname Sprint 3: business-ready configuration additions.
-- Safe to run more than once in Supabase SQL Editor.
alter table if exists public.businesses add column if not exists website_url text;
alter table if exists public.businesses add column if not exists business_description text;
alter table if exists public.businesses add column if not exists enabled_skills jsonb default '["business_info","faq","caller_intake","human_handoff"]'::jsonb;
alter table if exists public.businesses add column if not exists knowledge_reviewed_at timestamptz;
alter table if exists public.businesses add column if not exists knowledge_source_url text;
-- Optional metadata to distinguish real tenants from future demo/test records.
alter table if exists public.businesses add column if not exists is_demo boolean default false;
-- Sprint 3.4: source provenance metadata for website/document training.
alter table if exists public.businesses add column if not exists knowledge_sources jsonb default '[]'::jsonb;
alter table if exists public.businesses add column if not exists documents jsonb default '[]'::jsonb;
