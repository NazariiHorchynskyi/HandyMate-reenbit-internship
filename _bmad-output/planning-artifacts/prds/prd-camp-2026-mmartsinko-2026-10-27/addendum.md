---
title: 'Addendum to PRD: Solo Service Provider App'
created: '2026-10-27'
updated: '2026-11-03'
---

# Addendum: technical and legal context

This is context for architecture and the client's legal department. **None of it is a requirement, and none of it was confirmed by the client.** It comes from the team's own research: the competitor analysis of 19 Oct 2026 and the US-constraints review in the discovery chat.

## Payment gateway

- **What the client said:** "whichever is simplest and cheapest to build" (T 58:21). The Provider pays the gateway fees (T 1:09:19).
- **The pattern that fits:** a marketplace or connected-accounts model, such as Stripe Connect.
  - Each Provider gets their own Payout account, and the gateway runs identity checks (KYC).
  - Money never passes through the product, so it doesn't need a money-transmitter license.
  - The hosted payment page keeps card data off our servers, which keeps PCI DSS scope minimal (supports NFR-10).
  - The gateway can issue 1099-K tax forms to Providers above the IRS threshold.
- **Typical fees** (competitor analysis): about 2.9% + 30¢ per card payment, and about 1% per bank transfer, sometimes capped at $15.
- **Subscription billing** for the product itself can run on the same gateway's subscription features.
- **Passing card fees to the Customer (surcharging):** not decided. It isn't offered in v1 (BR-5), and the question is open as OQ-25. It's banned in some states, such as Connecticut and Massachusetts, and card networks cap it at about 3%.
- **Checkout sessions and webhooks:** create one checkout session per Invoice Version and reuse it, verify gateway event signatures, and process each event only once (FR-47, FR-48, NFR-10). Restricting v1 to cards avoids bank-transfer payments that fail days later (OQ-27).

## Email delivery

- Customer links go by email (FR-28, FR-41). Deliverability matters, because a missed email means no approval and no payment.
- A transactional email service with a verified sending domain (SPF, DKIM, DMARC) is advisable.
- Emails should name the Provider's business in the sender name.
- **If SMS is ever added (OQ-3):** US carriers require 10DLC brand and campaign registration, and the TCPA requires consent and a "STOP" opt-out. Registration takes days to weeks.

## US legal topics for the client's legal department (NFR-23)

| Topic | Why it matters here |
|---|---|
| Contractor license numbers | Some states (for example California) require the license number on home-improvement contracts and estimates. The client ruled out license numbers (T 1:28:27). |
| Electronic acceptance | The federal ESIGN Act and state UETA laws recognise a recorded "Approve" tap if intent, timestamp and document version are kept. FR-29 keeps exactly that: an unchanged Version per send and a response record (Version, time, IP address, browser). Legal should confirm it's enough. |
| Accessibility | ADA claims against websites and payment pages are common in the US. The client ruled out special features (T 1:21:49). The client decided that full WCAG compliance isn't required, only an enlarged text size (M30 D9). The ADA risk stays a topic for the legal department. |
| Privacy | Several states have privacy laws, and all states have breach-notification laws. We're a service provider for the Customer data that Providers store. We need a privacy policy and terms. |
| Auto-renewing subscriptions | California and other states require easy online cancellation and renewal notices. |
| Sales tax on our subscription | Many states tax SaaS once sales cross their thresholds. |
| Cooling-off rules | Some sales agreed at the customer's home carry a 3-day right to cancel. Exemptions exist. |

## Lessons the client shared

- Competitors started as simple apps and grew into confusing enterprise products without a planned architecture (T 1:24:42).
- The client expects a future product for bigger businesses to be **separate** (T 36:35). The v1 data model can stay single-user and doesn't need to anticipate teams.
