# Sprint 3.4 Knowledge Ingestion

- `/api/import-website` now crawls same-origin links (up to 6 pages) and returns source metadata.
- FAQ extraction records a supporting source URL when the model can identify it.
- `/api/import-document` accepts authenticated readable text and generates review-required knowledge.
- SSRF protections remain in place for website ingestion.
- `supabase_sprint3.sql` adds `knowledge_sources` and `documents` JSONB metadata columns.
