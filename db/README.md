# Applying the database schema (one time)

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Open `db/chunks/01.sql`, copy ALL of it, paste into the editor, click **Run**.
   Wait for "Success".
3. Repeat with `02.sql`, `03.sql`, ... in order until the last chunk.
   Do not skip or reorder — later chunks need earlier tables.
4. If a chunk errors, stop and note the exact error + chunk number.
   Do not re-run earlier chunks (tables would already exist).

Why chunks? The full `db/schema.sql` is ~29k characters; pasting in parts is
safer in the browser editor. The chunks together are exactly `schema.sql`.

After the last chunk: Table Editor should show 44 tables. Then deploy the app
(see `docs/DEPLOY.md`) and create your owner account in the app itself.
