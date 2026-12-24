# TapeMind storage migration

This is an operator guide. The default backend is still Netlify Blobs. No automatic migration runs on deployment. Production must stay on the existing backend until access, capacity, backups and verification are complete.

## Scope and security

Google sign-in and TapeMind session cookies stay in place. The server stores identities, links, sessions, one-time flows, username reservations, profiles, drafts, named projects, layout coordinates, revisions and shared community designs in three namespaces. The migration copies their JSON values verbatim without invoking profile cleanup. Guest projects and unsent changes exist only in individual browsers. Ask signed-in users to wait for **Projects saved** before maintenance. This process cannot upload unsynced data from another browser. AI response caches and preview data stay separate.

Only server functions access the private PostgreSQL schema. RLS restricts the table to a dedicated backend role. The application enforces account isolation using the existing authenticated session. The backend role can read all rows, so never ship it to a browser. Database record keys, usernames, namespace, lengths and revision identifiers remain visible to database operators. Payloads use lossless Brotli when smaller, then AES-256-GCM with a new nonce and authenticated namespace and record key. The archive also encrypts the record keys with a separate secret. Compression varies with repetition and small values can grow. Encryption cannot prevent compromised functions, stolen sessions, deletion, rollback or loss of keys. Keep recovery copies of both keys separately from the database and archive. Do not enable public Data API or Realtime access to this schema.

## Prepare

1. Create a dedicated project in a **Free** organization at [Supabase](https://supabase.com/dashboard). Check current quotas, database size, idle suspension and backup availability. Stay on the free plan. Stop if capacity or availability is insufficient. No paid plan is required by this code. Use MFA for operator accounts.
2. Run [tapemind.sql](../supabase/tapemind.sql) once as administrator in the empty project. It refuses existing objects. From a trusted psql admin session set a unique random password using `\password tapemind_app`. Do not place passwords in SQL history. Obtain the transaction pooler host under **Connect**. Test the new role with verified TLS. Never supply an admin, anonymous or service-role key to the app.
3. On a trusted operator machine install locked dependencies with `npm ci --ignore-scripts`. Set secrets through a secret manager. Generate two independent 32-byte random keys in standard Base64, for example with `openssl rand -base64 32` twice in a private terminal. Save and verify recovery copies. Do not send them through chat, Git, tickets, logs or screenshots.
4. In the operator environment set `NETLIFY_SITE_ID` to the TapeMind project UUID, `NETLIFY_AUTH_TOKEN` to a short-lived authorized operator token, `TM_BACKUP_KEY` to the archive key, `TM_DATA_KEY` to the database key and `TM_SUPABASE_URL` to the pooler URI below. Percent-encode the password. Do not add query parameters. The client enforces TLS certificate verification and disables prepared statements for transaction pooling.

   ```text
   postgresql://tapemind_app.PROJECTREF:ENCODED_PASSWORD@POOLER_HOST:6543/postgres
   ```

5. In Netlify set **production Functions only** variables `TM_STORAGE=netlify`, `TM_SITE_ID` (same UUID), `TM_DATA_KEY` and `TM_SUPABASE_URL`. Mark both secrets as sensitive. Never put the operator token or backup key into Netlify Functions. Do not expose production secrets to previews. Deploy the reviewed code with the original storage active first.
6. Run `node scripts/migrate-supabase.mjs plan`. This reads both providers and reports record counts and JSON byte totals without writing. Active sessions can change during the scan. Verify counts independently, including existing accounts and projects. Plan for row, index, transaction and growth overhead without assuming any minimum compression.

## Controlled cutover

1. Schedule a maintenance window. Stop all other writers including operator jobs and access to old deploy URLs. Set `TM_STORAGE=maintenance` and redeploy. Confirm all production aliases are paused and drain requests already in flight. The CLI checks tapemind.xyz and its Netlify site ID, but cannot stop other deployments. Keep old versions inaccessible after cutover.
2. Repeat the plan. Then run `node scripts/migrate-supabase.mjs apply /private/new-file.tmarchive` with a new file path outside the repository. The tool saves an encrypted snapshot with exclusive creation, reopens it, verifies all scopes, copies missing rows only and rechecks the source and destination. Conflicts and unexpected data abort the operation. The final encrypted readiness marker binds the site and counts. Compare the counts, require zero missing and preserve the archive off the application host. Do not enable an incomplete target. Keep Netlify data intact.
3. On failure leave traffic paused while investigating. For an interrupted copy without a readiness marker, use a fresh archive filename and rerun with the same keys and unchanged source. If a target conflicts, use a fresh empty project or resolve the conflict separately. Before any Supabase writes from users, returning to `TM_STORAGE=netlify` and redeploying is safe if the original source is still authoritative.
4. Only after successful verification set `TM_STORAGE=supabase` and redeploy. Test Google, username ownership, projects and a new save restored from a second browser using a controlled account in English, Chinese and Bangla. Check unauthorized reads return 401, different users stay isolated and wallet controls remain hidden. Never automatically fail back to stale Blobs after new writes. An unavailable database must fail closed.
5. Revoke the operator token, monitor space and errors, and manage old snapshots and Blobs under the applicable deletion and retention policy. Coordinate deletion requests across retained copies. Browser copies are independent.

## Recovery

Before relying on the new system, rehearse restoration in isolation. The free plan must not be assumed to provide managed point-in-time recovery. Schedule fresh backups. Under the same pause and drain conditions use `node scripts/migrate-supabase.mjs backup /private/new-file.tmarchive` for the active Supabase database. Reopen and check the verified counts. Store copies independently and protect keys. A snapshot captures only data through its creation.

For recovery, pause traffic and preserve the current database. Prepare a fresh target with the SQL and connection settings above. Use the original site ID, matching backup key and a new data key. Run `node scripts/migrate-supabase.mjs restore /private/verified-file.tmarchive`. This does not overwrite differing data. Reconcile any newer writes, revoked sessions, one-use flows and deletion requests before reopening. Invalidate restored sessions and flows if historical state might grant stale access. Do not re-enable an old database merely because it is reachable.

## Local verification

Use a disposable empty local PostgreSQL 17 database with the bootstrap SQL applied. Run `npm test`, then run the following suites separately against the empty test schema. The latter uses the Netlify Blobs emulator and rolls its changes back. Never point test URLs at customer data.

```sh
TAPEMIND_PG_TEST_URL=postgres://tapemind_app@127.0.0.1:56543/postgres node --test test/postgres-store.test.js
TAPEMIND_MIGRATION_TEST_URL=postgres://tapemind_app@127.0.0.1:56543/postgres node --test test/storage.test.js
```
