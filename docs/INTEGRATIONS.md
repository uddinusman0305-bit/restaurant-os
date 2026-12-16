# Restaurant OS — Integrations

**Status of everything on this page: NOT connected, NOT tested.**
Interfaces exist in `src/lib/integrations/types.ts` so providers can be added
without redesigning the app. The software must remain fully usable with all
of them disabled — staff record cash/JazzCash/Easypaisa payments manually.

Never assume an API below is free or available to every business. Each needs
its own approval, merchant account, and credentials, which only the business
owner can obtain. Verify current requirements with each provider directly.

| Integration | What it would do | What approval/credentials it needs (verify current rules) |
|---|---|---|
| JazzCash | Accept wallet payments, payment links/QR | JazzCash merchant account, business documents, merchant ID + integrity salt/API keys from JazzCash; transaction fees apply |
| Easypaisa | Accept wallet payments | Easypaisa merchant/store account via Telenor Microfinance Bank onboarding, store ID + API credentials; fees apply |
| Raast | Instant bank-to-bank payments (SBP) | Typically via a bank/PSP partner, not direct public API access for small software; merchant onboarding through partner bank |
| WhatsApp Business Platform | Order confirmations, reservation reminders, owner reports | Meta Business account, verified business, WhatsApp Business number, template approval; per-conversation pricing |
| FBR Digital Invoicing | Federal tax invoice reporting | FBR registration (NTN/STRN), POS/invoicing integration approval or licensed integrator, sandbox then production credentials |
| PRA (Punjab) | Provincial sales tax on services invoicing | PRA registration, integration per PRA rules |
| SRB (Sindh) | Provincial sales tax invoicing | SRB registration, integration per SRB rules |
| KPRA (Khyber Pakhtunkhwa) | Provincial sales tax invoicing | KPRA registration, integration per KPRA rules |
| BRA (Balochistan) | Provincial sales tax invoicing | BRA registration, integration per BRA rules |
| Google Maps (optional) | Delivery address/distance | Google Cloud project + API key, billing enabled; OpenStreetMap is the free alternative |
| Firebase Cloud Messaging | Push notifications (Phase 5/7) | Firebase project; free tier exists, verify limits |
| AI provider (Phase 6) | AI manager answers/forecasts | API key (paid per token) or local Ollama for experiments; owner approval before spend |

## Rules
1. No integration is "done" until tested end-to-end with real (sandbox first)
   credentials — and we will say so plainly until then.
2. Tax rates/authorities are configuration (`tax_configurations` table),
   never hardcoded. A restaurant's obligations depend on its registration.
3. Secrets live in environment variables on the server only
   (`.env.example` lists names, never values). Nothing secret in frontend code.
4. Every provider sits behind the interfaces in
   `src/lib/integrations/types.ts`; swapping providers must not touch POS code.
