# Restaurant OS — Architecture

## What this is
A multi-tenant SaaS restaurant operating system: POS, orders, kitchen, tables,
inventory/recipes, purchasing, finance, HR, CRM, reservations, delivery,
marketing, multi-branch, AI manager, automation, reporting, notifications,
platform admin. Pakistan-first (PKR, Urdu/English + RTL, configurable tax),
international-ready (currency/locale/tax are configuration, never hardcoded).

**Honest scope of this pass:** Phase 1 foundation only — architecture, complete
database schema, project skeleton, and tested core domain logic (money, order
state machine, recipe costing, inventory deduction). The 20 modules are NOT
built yet. Each has a folder under `src/modules/` stating its phase.

## Final architecture: modular monolith
One Next.js (TypeScript) application. Modules are folders with their own
business logic (`src/modules/<name>/`), sharing one PostgreSQL database
(Supabase) and one deployable. No microservices — a small team cannot operate
them, and restaurant workflows (order → kitchen → payment → inventory →
ledger) need database transactions across modules, which a monolith gives free.

```
Browser / tablet POS / phone
        │  HTTPS
Next.js app (Vercel or Cloudflare) ── Server Actions / Route Handlers
        │  all money & inventory writes validated + authorised on server
Supabase: PostgreSQL (RLS) · Auth · Storage · Realtime (KDS/order boards)
        │
Optional integrations (provider interfaces, docs/INTEGRATIONS.md):
JazzCash · Easypaisa · Raast · WhatsApp · FBR/PRA/SRB/KPRA/BRA
```

Key rules:
- **Money = integer paisa** everywhere (`src/lib/money.ts`). No floats.
- **Tenant isolation:** every tenant table has `organization_id`; Postgres Row
  Level Security enforces it; server code ALSO checks role permissions.
  Frontend permission checks are cosmetic only.
- **Append-only ledgers** for stock (`stock_movements`) and money
  (`financial_transactions`). Current balances are caches, never the truth.
- **Idempotency keys** on orders, payments, stock movements — offline retries
  and double-taps can never duplicate an order, payment, or deduction.
- **Revenue ≠ profit.** P&L = sales − COGS (recipe cost) − expenses.

## Stack justification
| Choice | Why |
|---|---|
| Next.js + TypeScript | One language front+back, server actions for secure writes, huge hiring pool |
| Tailwind + shadcn/ui + Radix + Lucide | Fast, accessible, consistent premium UI without a design team |
| Supabase (Postgres/Auth/Storage/Realtime) | Real Postgres + RLS + auth + realtime in one free-tier service; no lock-in to proprietary DB |
| Drizzle ORM | Typed SQL, migrations in repo, one ORM only |
| Zod + React Hook Form | Same validation schema client + server |
| Recharts | Dashboard charts |
| Vitest + Playwright | Unit/integration + end-to-end (core logic also runs under `node --test` with zero install) |
| React Native + Expo (Phase 7) | Reuse TypeScript skills for mobile; SQLite offline |
| IndexedDB (Phase 7, POS earlier if needed) | Offline order queue in browser |

No stack changes from the spec were needed.

## Architectural risks (and mitigations)
1. **Scope explosion** — 20 modules is years of work for a small team.
   Mitigation: phased roadmap, MVP first (below), sellable after Phase 2–3.
2. **Offline POS conflicts** — two terminals, shared stock, duplicate sync.
   Mitigation: idempotency keys, append-only movements, server is source of
   truth, conflicts surfaced not silently dropped. Offline cannot safely do:
   real-time stock truth, card/wallet authorisation, cross-terminal table state.
3. **Tenant data leak** — one missing `organization_id` filter exposes another
   restaurant. Mitigation: RLS on every tenant table + server permission checks
   + tenant-isolation tests (Phase 1 test list).
4. **Tax compliance** — FBR/provincial rules differ and change; wrong invoicing
   creates legal liability. Mitigation: configurable `tax_configurations`,
   provider interfaces, verify current rules with FBR/PRA/etc. before claiming
   compliance. Nothing is hardcoded.
5. **Payment integrations** — JazzCash/Easypaisa/Raast need merchant approval;
   timelines are outside our control. Mitigation: manual payment recording
   works from day one; integrations slot in behind interfaces.
6. **Free-tier ceilings** — see below; a busy multi-branch chain will outgrow
   free tiers. Mitigation: standard Postgres/Next.js, portable anywhere.
7. **AI inventing numbers** — mitigation: AI answers only from authorised
   queries, labels estimates/forecasts, owner approval for sensitive actions.

## Free tiers (from knowledge — VERIFY current limits before relying on them)
Limits change often; check each provider's pricing page at signup time.
- **Supabase Free:** ~500 MB database, limited bandwidth/storage, project
  pauses after inactivity, shared resources. Fine for development + first
  pilot restaurant; production needs Pro (~$25/mo at time of writing).
- **Vercel Hobby:** non-commercial terms, bandwidth/function limits. A paid
  SaaS needs Pro (~$20/mo/user) or Cloudflare.
- **Cloudflare Pages/Workers free:** generous static + limited worker requests.
- **GitHub Free:** private repos + limited Actions minutes.
- **Ollama:** free/local AI experiments; production AI API usage is per-token paid.
- Domain (~Rs 3,000–6,000/yr), SMS/WhatsApp messages, and payment-gateway
  transaction fees are real costs from day one.

## Future costs to plan for
Supabase Pro, hosting Pro, domain, WhatsApp Business per-conversation fees,
JazzCash/Easypaisa merchant transaction %, FBR digital-invoicing compliance
effort, AI API tokens (Phase 6), mobile app store fees (Phase 7), backups/
monitoring beyond free tiers, support time.

## MVP scope (first sellable version = end of Phase 3)
Auth + organisation/branch setup, menu, POS (dine-in/takeaway/delivery, split
payments, receipts), orders + KDS, tables, payments (manual recording),
ingredients/recipes/food-cost, inventory deduction + low-stock alerts,
suppliers/purchase orders, expenses + basic P&L, dashboard, roles.
That solves the money-leakage core; CRM/marketing/AI/multi-branch come after
paying users exist.

## Phased plan & checklist
### Phase 1 — Foundation
- [x] Architecture + risks + MVP scope (this document)
- [x] Complete database schema with tenant isolation + RLS (`db/schema.sql`)
- [x] Project skeleton (Next.js/TS/Tailwind/Drizzle/Supabase deps, folders, env example)
- [x] Core domain logic + unit tests: money, order states, recipe costing, deduction idempotency
- [ ] Supabase project created by owner; schema applied; auth wired
- [ ] Organisation/restaurant/branch onboarding flow
- [ ] Roles & permissions enforced server-side + tenant-isolation tests
- [ ] Design system (shadcn setup, light/dark, RTL) + app navigation shell
### Phase 2 — Core operations
- [ ] POS, orders, KDS, tables, payments, receipts, shifts/cash drawer
### Phase 3 — Inventory & purchasing
- [ ] Ingredients, recipes, stock movements, suppliers, POs, wastage, food cost
### Phase 4 — Business management
- [ ] Expenses/finance reports, employees/attendance, CRM, reservations, delivery
### Phase 5 — Advanced
- [ ] Multi-branch, marketing, automation, advanced reporting, notifications, platform admin
### Phase 6 — AI
- [ ] AI manager (rule-based first), forecasting, menu analysis
### Phase 7 — Mobile & production
- [ ] Expo app, offline sync hardening, security review, backups, deployment, monitoring

End of every phase: run tests, fix errors, security review, update docs,
report done vs incomplete vs next.
