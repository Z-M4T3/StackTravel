# StackTravel production recovery (2026-12-09)

The checked-in SQL is an explicit, one-off upgrade for the **newer** trip schema (`trips.public_key` and `user_trips`). The `gszabi15` checkout uses the older `trips.user_id`/`card_id`/`indx` schema. Do not run this script against that schema or wire it into its startup. It is not called by CI. The three schema changes were already applied on the repaired production instance.

1. Back up the database, verify the backup can be restored, and pause application writes during a planned maintenance window. Test on a database copy first. MariaDB DDL implicitly commits, so SQL rollback is not a substitute for the backup.
2. On the newer database, in the same MariaDB CLI session, select the target schema, run `SET @stacktravel_confirm_recovery = 1;`, then `SOURCE database/maintenance/2026-12-09-main-schema-recovery.sql`. Do not use `--force`. The script rejects the older schema and unexpected column definitions, and skips changes that are already applied.
3. Verify that integer durations became their decimal strings, the `cards.category` foreign key targets `category(name)`, and original dates became midnight without changing their calendar day. Verify the Java and AI endpoints before restoring traffic.

## Java merge check

Keep `TripRepository.findAllByUserId` and `findByIdAndUserId` on `gszabi15`: `TripService` uses both to scope requests to a user. The deployed newer `Trip` has no `user` field, so those two derived queries stop Spring Data from starting there. Before deploying a merge with that newer model, use the existing `UserTrip` ownership path and check every caller. If the two old methods have no callers in the merged code, remove the stale declarations there. If a caller still needs them, migrate it to an ownership-scoped `UserTrip` query, not an unscoped trip lookup. Test startup, authorized access, and cross-user denial before deployment. The live Java binary was fixed separately; a redeploy from unchanged source can overwrite that fix.

The Gemini key belongs only in the server environment (`GEMINI_API_KEY`), not Git.
