# Deploy Restaurant OS — exact steps (free: Supabase + GitHub + Vercel)

Accounts already created: Supabase project `restaurant-os`
(ref `pqsemaehdkxnqcnndfrx`, Singapore), Vercel Hobby, GitHub
`uddinusman0305-bit`. Usmani only needs to do steps marked **[USMANI]** —
passwords/codes/terms only. Everything else can be done for him in browser.

## Step 1 — Apply database schema (Supabase SQL Editor)
1. Open https://supabase.com/dashboard/project/pqsemaehdkxnqcnndfrx/sql/new
2. Paste all of `db/chunks/01.sql` → click **Run** → wait "Success".
3. Repeat for `02.sql`, `03.sql`, `04.sql` in order (see `db/README.md`).
4. Check: **Table Editor** shows 44 tables.

## Step 2 — Get the anon key (for env vars)
1. Open https://supabase.com/dashboard/project/pqsemaehdkxnqcnndfrx/settings/api
   (left sidebar: **Project Settings → API**; newer UI: **Settings → API Keys**)
2. Copy **Project URL**: `https://pqsemaehdkxnqcnndfrx.supabase.co`
3. Copy the **anon / public** key (labelled `anon` `public`).
   ⚠️ NEVER copy the `service_role` key into Vercel frontend env or code —
   it bypasses all security. This app does not need it in Phase 1b.

## Step 3 — GitHub repository
1. Open https://github.com/new (signed in as `uddinusman0305-bit`)
2. Repository name: `restaurant-os` · Visibility: **Private** recommended
   (public also works) · Do NOT tick README/.gitignore/license (empty repo).
3. Click **Create repository**.
4. Push this folder's code to it (Muse does this; `.gitignore` already
   excludes node_modules, .next, .env files).

## Step 4 — Import into Vercel + env vars + deploy
1. Open https://vercel.com/new
2. **Import Git Repository** → choose `uddinusman0305-bit/restaurant-os`
   (first time: **Install** the Vercel GitHub app / **Adjust GitHub App
   Permissions** if the repo is not listed — **[USMANI]** only if GitHub asks
   for password/verification).
3. Framework preset auto-detects **Next.js**. Root Directory: `./` (default).
4. Open **Environment Variables** and add exactly two:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://pqsemaehdkxnqcnndfrx.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = (anon public key from Step 2)
   Apply to Production + Preview + Development (default all).
5. Click **Deploy**. Wait for "Congratulations" + live URL
   (`https://restaurant-os-....vercel.app`).

## Step 5 — Supabase Auth redirect URLs
1. Open https://supabase.com/dashboard/project/pqsemaehdkxnqcnndfrx/auth/url-configuration
2. **Site URL**: the Vercel live URL from Step 4.
3. **Redirect URLs**: add `https://<vercel-url>/auth/callback`
   (and `http://localhost:3000/auth/callback` for local dev).
4. Optional for easy first test: **Authentication → Providers → Email** →
   turn OFF "Confirm email" so signup logs in immediately. Turn it back ON
   before real restaurants use it.

## Step 6 — First owner account (in the live app)
1. Open the Vercel URL → **Create account** → email + password **[USMANI
   sets his own password]**.
2. Onboarding form: owner name, restaurant name, type, first branch, city,
   phone → **Create my restaurant**.
3. Dashboard shell appears with branch + owner role. Phase 2 adds POS etc.

## Redeploying later
Push to GitHub `main` → Vercel auto-deploys. Env var changes need a manual
**Redeploy** (Vercel → Deployments → ⋯ → Redeploy).
