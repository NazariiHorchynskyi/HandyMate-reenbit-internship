# Open questions for the client (Module 5)

**Based on:** `app-requirements-summary.md` and the 26 Oct 2026 discovery call transcript.
**Scope:** business questions only. Tech topics (hosting, stack, which payment gateway) are left for the developer kickoff.

## High priority (blocks the core flow)

| # | Question | Category | Why it matters / what it blocks |
|---|---|---|---|
| 1 | Most customers pay cash or check today. Should the provider be able to **mark an invoice as paid manually**, or is the online payment link the only way to pay? | Payments | Invoice statuses, automatic job completion on payment, the payments log and the profit calculation |
| 2 | Does each provider **connect their own payout account** to receive money? Should that happen during onboarding or only when they send their first invoice? | Payments / Onboarding | The onboarding flow and when the provider can start invoicing |
| 3 | Does **every invoice have to start from an estimate**, or can the provider invoice directly for quick or repeat jobs? Does the provider create the job first, or is it created together with the estimate? | Core flow | The main user flow and how the job entity is created |
| 4 | When **extra work is found on site**, how is the new price approved: edit and resend the same estimate, or create a new one? Can an approved estimate still be changed? Should the estimate include photos of the problem? | Estimates | Estimate statuses and versioning, and the approval rules |
| 5 | What exactly counts as **profit**? Is it invoice total minus linked expenses, before or after tax? Are expenses not tied to a job (fuel, tools) tracked? What period should the overview show (week, month)? | Profit calculation | The product's main advantage over Invoice Simple: the calculation logic and the overview screen |
| 6 | What is the **final subscription price** (we heard about $3/month)? Monthly only, or annual too? Does the 14-day trial require a card? | Monetization | Billing, sign-up and the trial-to-paid flow |

## Medium priority (shapes the scope)

| # | Question | Category | Why it matters / what it blocks |
|---|---|---|---|
| 7 | Some customers (often older ones) may not use email. Is **email-only** delivery of estimates and invoices acceptable, or do we also need SMS or a link the provider can share? How should the **provider** be notified about approval, rejection and payment? | Communication | How documents are sent and how the provider learns about status changes |
| 8 | Is there **one tax rate per provider**, or can it differ per item (many states tax labor and materials differently)? | Tax | The estimate and invoice calculation |
| 9 | Many clients are **regular** (weekly mowing, quarterly filter changes). Do we need recurring visits in the calendar, or only one-off scheduling? | Calendar / Jobs | The calendar and job model |
| 10 | What else must appear on an invoice besides company info: **invoice number, due date or payment terms, notes**? | Invoices | The estimate and invoice template |
| 11 | Who handles complaints and **blocks accounts**? Do you need an admin panel in the MVP, or will support do it manually? | Administration | Whether an admin area is in the MVP |

## Low priority (can be decided later)

| # | Question | Category | Why it matters / what it blocks |
|---|---|---|---|
| 12 | How long do we keep data of users who **stopped paying**? What happens to documents older than 2 years? | Data retention | Retention policy and storage costs |
| 13 | Do estimates **expire** (e.g. after 30 days)? | Estimates | Estimate statuses |
