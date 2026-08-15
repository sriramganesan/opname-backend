# Sprint 2 Deployment — One Step at a Time

## Before deployment
Render is already connected to GitHub `main`. No Supabase migration and no new environment variables are required.

## Deploy
1. Create a GitHub backup branch from the current working `main` (recommended name: `pre-sprint2-backup`).
2. Return to `main`.
3. Upload/replace the contents of this release at the repository root.
4. Commit to `main` with: `Release Opname v0.2.0 - Human Conversation Engine`.
5. Render should auto-deploy. Wait for **Live**.
6. Open `/health` and confirm `status: ok`.
7. Run the English live-call tests in `docs/SPRINT2_TEST_PLAN.md`.

## Rollback
If the call fails, use Render's deploy history to redeploy the previous successful commit, or restore the `pre-sprint2-backup` branch to `main`.
