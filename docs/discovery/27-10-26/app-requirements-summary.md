# App requirements from the 26 Oct 2026 discovery Q&A call

**Source:** `raw notes.docx` (2-hour Ukrainian transcript of a mock discovery call; Alevtyna Korolova played the client). Workshop coaching and logistics are left out.

## Product context
- **Client:** owns a mid-size US HVAC company (about 200 staff). This product is a separate revenue stream and isn't tied to that company.
- **Problem:** solo service providers keep clients in their phone contacts and schedule from memory or a notepad. They send work photos through messengers, have no accountant, and often don't know whether a job made or lost money.
- **Product:** a very simple estimate → invoice → payment tool that also calculates profit per job. Invoice Simple is the main reference point. Housecall Pro and similar tools are too complex.
- **Target users:** solo operators only (no teams), such as handymen, HVAC, plumbing, electrical, lawn care, tree trimming and cleaning. Many are older or not very comfortable with technology.

## Business constraints
| Topic | Requirement |
|---|---|
| Market | USA nationwide, not tied to any state |
| Language | English only, no localization or Spanish |
| Launch date | No deadline, but the release shouldn't fall on a major holiday |
| Monetization | Subscription only, with a 14-day trial. Everything is paid after that: no free tier, no plan tiers, no per-transaction fees. The price was mentioned as roughly $3/month, but the transcript is unclear on this. |
| Success metric | 1,500 **paying** users within 12 months of the production launch |
| Budget | Tens of thousands of USD |
| Legal | Handled by the client's own legal department |
| Contact | The client plus their operations assistant |

## Platform
- **Responsive web app, designed mobile-first.** The phone is the main device: photos are taken and uploaded on site. Desktop is secondary.
- Testing should start with mobile screens. A PWA is optional and up to the developers.
- **No offline mode.** The client assumes good network coverage at job sites.
- The UI must be simple enough for a user around 60 years old, with as few clicks as possible from estimate to invoice. No special accessibility features are planned, though the team suggested checking that the app handles larger font sizes.

## MVP features
1. **Auth and onboarding**
2. **Company profile:** business or brand name, optional logo, a current phone number (required) and an address. These fill in automatically on estimates and invoices. No license number.
3. **Client directory:** entered manually, with no import from phone contacts. Each client card has:
   - name and phone numbers
   - **multiple addresses** (the service address can differ from the home address)
   - a free-text **private notes** field (e.g. "has a dog", access details, "haggles over price")
4. **Items/services catalog:**
   - one general list of services, materials and parts with default prices
   - the user fills it in; nothing comes preloaded
   - a new item can be added while writing an estimate or invoice and saved to the catalog
5. **Estimates:**
   - **Form:** same as the invoice form but without photos. Items come from the catalog and the client from the client directory.
   - **Creating one:** start from scratch, copy a previous estimate, or start from a client card (client fields prefilled).
   - **Pricing:** one price option, no deposit or prepayment.
   - **Sending:** goes to the customer **by email** as a link.
   - **Customer response:**
     - The customer approves or rejects with a simple button or checkbox. No e-signature.
     - A rejection **requires a comment** explaining what's wrong. The estimate then comes back to the provider with **Rejected** status, and the provider edits and resends it.
6. **Invoices:**
   - **Form:** created from the estimate with the same structure, plus **before/after photos**.
   - **Tax:** the provider sets their own tax percentage. The app takes no responsibility for taxes.
   - **Payment:** sent by email with an **online payment link** through a third-party gateway (whichever is simplest and cheapest to build). The provider only presses "Send".
   - **Receipts:** handled by the payment gateway.
   - **Lists:** estimates and invoices are listed with amount and date.
7. **Jobs (central entity):**
   - links the client, visits (e.g. an inspection/estimate visit and a work visit), the estimate, the invoice and expenses
   - shows estimate vs. invoice side by side
   - statuses are Created → Scheduled → In progress → Completed, changed manually; Completed can be set automatically when the invoice is paid
8. **Expenses:** parts, filters, fuel and similar costs are linked to a job, and **revenue/profit is calculated automatically per job**. The provider should be able to check overall profitability at a glance.
9. **Basic built-in calendar:**
   - a month view with dots on days that have visits
   - tapping a day shows visit cards with the time window (e.g. 8–12), client, address, visit type, job details and status
   - the provider is notified when an estimate is approved so they schedule the work
   - the date itself is agreed with the customer outside the app, and the customer gets no calendar invites
10. **Payments log:** received payments are logged and can be viewed. Export depends on what the gateway supports.

## Data and account rules
- **Expired subscription:** data is kept and history stays read-only. The user can't create or edit anything (estimates, invoices, clients, catalog items).
- **Retention:** at least 2 years of accessible history. The client prefers documents are never deleted.
- **No data export** when a user leaves.
- **No verification** of providers or licenses. There should be a way to **block accounts** after complaints. Fake invoices aren't the app's responsibility.
- **Customers have no accounts or portal.** They only get email links (approve/reject an estimate, pay an invoice).

## Out of scope, possibly for the backlog
- **Estimate options:** reusable templates, good/better/best pricing options, deposits
- **Customer-facing extras:** e-signature, customer portal, calendar invites for customers
- **Automation and AI:** automated re-service reminders, requests for reviews, voice input (a future feature)
- **Accounting and compliance:** accounting or tax reports, license verification
- **Platform:** offline mode, localization, importing phone contacts, team support

## Not covered on the call
- Hosting and infrastructure preferences
- Tech stack preferences
- Currency (presumably USD)
- Which payment gateway to use
- The final subscription price
