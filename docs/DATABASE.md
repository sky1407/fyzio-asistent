# Database operations

The app stores everything in one PostgreSQL database (Neon in production) and uploaded exercise videos in a private
Vercel Blob store. This document describes how to back up, move and restore that data.

## Schema and migrations

- `db/schema.sql` is the single source of truth. Every statement is idempotent (`IF NOT EXISTS`), so
  `npm run db:migrate` can be run repeatedly and on an empty database.
- Requirements: PostgreSQL 13 or newer with the `unaccent` extension (`gen_random_uuid()` is built in since 13).
- Ownership: `patients`, `exercises` and `conversations` carry `user_id`; `plans` and `massages` belong to a patient,
  `messages` to a conversation. Deleting a user cascades to all of their data.

## Environments

| Environment | Database | Notes |
| --- | --- | --- |
| Production | Neon branch `production` | Used by Vercel (`DATABASE_URL` in the Vercel project settings) |
| Local development | Neon branch `dev` | `.env.local` must point here; never run local tests against production |

Before any risky change, create a Neon branch from `production`: it is an instant copy that can be thrown away.

## Backups

1. **Neon point-in-time restore**: the free plan keeps a short history (see *History retention* in the Neon console);
   paid plans keep days to weeks. Use it to roll back mistakes.
2. **Logical dump** (portable, provider independent):

   ```bash
   npm run db:dump        # writes backups/fyzio-asistent-<timestamp>.json (git-ignored, mode 600)
   ```

   The dump contains health data. Store it encrypted and never commit or e-mail it.

Videos in Vercel Blob are not part of the dump. Exercise rows keep `video_pathname`; copy the Blob store separately
when moving providers.

## Moving to another database

1. Create the target PostgreSQL database (Neon paid plan, another region, Supabase, a managed Postgres, …).
2. Take a fresh dump of the source: `npm run db:dump`.
3. Point `DATABASE_URL` in `.env.local` to the **empty** target and run:

   ```bash
   npm run db:restore -- backups/fyzio-asistent-<timestamp>.json
   ```

   The script applies `db/schema.sql`, refuses to run if any table already has rows, and inserts all tables in
   foreign-key order in batches.
4. Verify counts (the restore prints them) and log in on a preview deployment pointed at the new database.
5. Update `DATABASE_URL` in the Vercel project (Production) and redeploy.
6. Keep the old database read-only for a while, then delete it.

For large databases, `pg_dump --format=custom` and `pg_restore` are faster; the JSON dump is meant for small practices
and works without PostgreSQL client tools.

## Onboarding a therapist with existing records

Each therapist can import their own patients from a CSV file at **Pacienti → Import / export** (template included) and
download all of their data as CSV or JSON on the same page.
