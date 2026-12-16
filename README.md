# Restaurant OS

One software to run a whole restaurant: billing (POS), kitchen orders, tables,
stock, recipes and food cost, suppliers, expenses and real profit, staff,
customers, reservations, delivery, marketing, and an AI manager.
Made Pakistan-first (rupees, Urdu/English, local tax settings), ready for
other countries later.

**Current status — read this first:** Phase 1a + 1b are done: plan, database
design, tested core calculations, Supabase email/password login, restaurant +
branch onboarding, owner role, protected dashboard shell (sidebar, dark mode).
The working modules (POS, kitchen, inventory...) are Phase 2+ and are
**not built yet** — grey menu items say so honestly. Nothing here is a fake
demo pretending to work.

## What you need (accounts)
1. **Supabase** (free) — DONE: project `restaurant-os` (Singapore).
2. **Vercel** (free Hobby) — DONE.
3. **GitHub** — empty repo `restaurant-os` under `uddinusman0305-bit`
   still to create, then code is pushed and imported into Vercel.
4. Later, only when needed: JazzCash/
   Easypaisa merchant accounts, WhatsApp Business, FBR/provincial tax
   registration. See `docs/INTEGRATIONS.md`. **No paid service is needed now.**

## Setup (exact commands)
You need Node.js 20+ installed (nodejs.org). Then, in this folder:

```bash
npm install          # downloads the libraries (needs internet, one time)
cp .env.example .env.local
```

Open `.env.local` and paste your Supabase values (Supabase project →
Settings → API for the URL and keys; Settings → Database for DATABASE_URL).
Never share the `SUPABASE_SERVICE_ROLE_KEY` with anyone and never put it in
frontend code.

Create the database tables: run `db/chunks/01.sql` → `04.sql` in order in
Supabase → SQL Editor (see `db/README.md`). Full deploy steps: `docs/DEPLOY.md`.

Run the app:
```bash
npm run dev          # then open http://localhost:3000
```

Run the tests (works even before `npm install`):
```bash
npm test
```

## Where things live
- `docs/ARCHITECTURE.md` — the plan, risks, costs, phase checklist
- `docs/DATABASE.md` + `db/schema.sql` — complete database (40+ tables)
- `docs/INTEGRATIONS.md` — JazzCash/Easypaisa/Raast/WhatsApp/FBR etc. status
- `src/modules/` — one folder per module (20), each says its phase
- `src/lib/money.ts` — money maths (integer paisa, never decimals)
- `src/modules/orders/`, `recipes/`, `inventory/` — tested core logic
- `tests/` — automated tests

## Deployment (later)
Vercel (easiest for Next.js; free Hobby tier is non-commercial, a paid SaaS
needs Pro) or Cloudflare. Database stays on Supabase (free for pilot,
Pro ~$25/month for production). Verify current prices/limits before relying
on any free tier — they change.

## Known limitations right now
- Only login, onboarding and the dashboard shell exist; all 20 working
  modules are Phase 2+. Dashboard numbers arrive with POS data (Phase 2).
- Supabase project exists (`restaurant-os`, Singapore) but the schema must
  still be applied via SQL Editor chunks; app not yet deployed to Vercel.
- Verified 2026-12-16: `npm install` OK, `npm test` 11/11 pass,
  `npm run build` passes with and without env vars set.
- All integrations (payments, WhatsApp, tax) are interfaces only — untested,
  need merchant/regulatory approval. Manual payment recording is the plan
  for day one.
- Offline POS is designed (idempotency keys, sync queue) but not built.

## Roadmap checklist
- [x] Phase 1a: architecture, database schema, skeleton, core logic + tests
- [x] Phase 1b: Supabase + auth + organisation/branch onboarding + owner role + dashboard shell (deploy steps in docs/DEPLOY.md)
- [ ] Phase 2: POS, orders, kitchen display, tables, payments, receipts
- [ ] Phase 3: inventory, recipes/food cost, suppliers, purchase orders
- [ ] Phase 4: finance reports, employees, CRM, reservations, delivery
- [ ] Phase 5: multi-branch, marketing, automation, platform admin
- [ ] Phase 6: AI manager + forecasting
- [ ] Phase 7: mobile app, offline hardening, production readiness

Full checklist with detail: `docs/ARCHITECTURE.md`.
