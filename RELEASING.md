# Releasing

There is no release step. `main` is production:

- **Web:** Vercel deploys every push to `main`.
- **Database:** migrations are applied by hand with the `Migrate Database` workflow. The production project also holds another app's tables, so check `supabase_migrations.schema_migrations` against `supabase/migrations/` first (see the comment in the workflow).
- **Data:** the `Sync Data` workflow runs the code on `main` daily at 07:00 UTC. Run it by hand from the Actions tab if needed.

If the sync fails, a single `sync` issue is opened and later failures are added to it as comments. Close it once the sync is green again.

## Rollback

Revert the commit on `main` and push; Vercel redeploys. Promote an earlier deployment from the Vercel dashboard if you need it faster.
