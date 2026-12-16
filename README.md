# Restaurant OS

One software to run a whole restaurant: billing (POS), kitchen orders, tables,
stock, recipes and food cost, suppliers, expenses and real profit, staff,
customers, reservations, delivery, marketing, and an AI manager.
Made Pakistan-first (rupees, Urdu/English, local tax settings), ready for
other countries later.

**Current status — read this first:** The live app now matches the preview:
dashboard (today's sales, gross/net profit estimate, 7-day chart, low stock,
recent orders), POS billing (variants, add-ons, promo codes, split payments
cash/JazzCash/Easypaisa/card, receipt print), orders with status flow, kitchen
display, tables, menu CRUD, inventory with stock ledger, recipes & food cost
(POS deducts stock), purchasing (suppliers, PO, receive goods → avg cost),
finance (expenses, P&L), employees, customers/CRM + loyalty, reservations,
delivery with rider dispatch, promotions, multi-branch, reports + CSV export,
rule-based AI Manager (real data only), tax settings, dark mode, mobile layout.
All money is integer paisa. Demo data: run `db/seed-demo.sql` once in Supabase
SQL Editor (org 'Zaiqa Mahal'; guarded, safe to re-run).

## What you need (accounts)
1. **Supabase** (free) — DONE: project `restaurant-os` (Singapore).
2. **Vercel** (free Hobby) — DONE.
3. **GitHub** — DONE: repo `uddinusman0305-bit/restaurant-os`; Vercel
   auto-deploys on push to main. Live: restaurant-os-ecru-delta.vercel.app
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
- Automation sending (WhatsApp/email), notifications delivery and platform
  admin/subscription billing are labelled in-app, not connected — they need
  provider/merchant accounts. Automation rules can be saved.
- JazzCash/Easypaisa/card are recorded payments, not live gateway collection.
  FBR/provincial e-invoicing filing is not connected; tax rate is configurable.
- Offline POS is designed (idempotency keys) but not built; internet required.
- AI Manager is rule-based on real data, not a language model.
- COGS/profit is an estimate from recipes × average stock cost; items without
  recipes are counted and labelled.
- Verified 2026-12-16: `npm test` 11/11 pass, `npm run build` passes
  (all 20 dashboard routes). Live Supabase flows need the seed + a manual
  POS order check after each deploy.

## Roadmap checklist
- [x] Phase 1a: architecture, database schema, skeleton, core logic + tests
- [x] Phase 1b: Supabase + auth + organisation/branch onboarding + owner role + dashboard shell (deploy steps in docs/DEPLOY.md)
- [x] Phase 2: POS, orders, kitchen display, tables, payments, receipts
- [x] Phase 3: inventory, recipes/food cost, suppliers, purchase orders
- [x] Phase 4: finance reports, employees, CRM, reservations, delivery
- [~] Phase 5: multi-branch + promotions done; automation rules saved, sending + platform admin pending provider accounts
- [~] Phase 6: rule-based AI manager done; LLM chat + forecasting pending
- [ ] Phase 7: mobile app, offline hardening, production readiness

Full checklist with detail: `docs/ARCHITECTURE.md`.
