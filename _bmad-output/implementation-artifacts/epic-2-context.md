# Epic 2 Context: Customers and My prices

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider keeps every Customer (email, phones, Addresses, On-site contact, private notes), finds them quickly, and builds their own price list while working. Customers are the first Provider-owned business entity and feed Jobs and Estimates later. Compiled from the epics file and the 2.1 design notes; PRD, architecture and UX documents were not re-read.

## Stories

- Story 2.1: Create and edit a Customer card
- Story 2.2: Customer list and search
- Story 2.3: Delete (archive) a Customer
- Story 2.4: My prices: manage Catalog items
- Story 2.5: Item picker with "save as new item"

## Requirements & Constraints

- Customer card: Name and Email required (marked *); up to 3 phones, up to 3 Addresses (label Home, Rental, Work or Other; Other is a free label up to 20 characters), an On-site contact (name and phone, optional), and private notes ("Notes", up to 1,000, with the lock line "Only you see these notes." under the field and the counter from 900 on the same line).
- Phone is exactly 10 digits, a pasted +1 is removed; phone fields open the phone keypad. Name is one field, up to 100, any letters incl. accents. Address up to 250, `#` allowed.
- Errors show in words under the field and focus moves to the first error. Texts: "Add a customer name.", "Enter an email like name@example.com.", "Enter 10 digits.", "Add a label.", "Use up to 1,000 characters."
- A phone that already belongs to another Customer of the same Provider gives a warning with **Open existing customer** and **Save anyway**; it never blocks. Duplicate Emails are not checked.
- Saved card: phones are tap-to-call, Addresses open maps. No import of phone contacts, no Document history yet.
- Each Customer belongs to exactly one Provider and is invisible to others. Private notes never enter any Document, Version, email or Customer-link payload.
- Save failures reuse the Company profile behaviours: "Couldn't save" banner with Try again (typed data stays), and "changed on another device" with Reload on `409`.

## Technical Decisions

- Server: .NET 10, EF Core 10, SQL Server 2022; owned child tables with `Position` for phones and Addresses; `Version` concurrency token; flat routes `/api/customers[/{id}]` with the Provider taken from the token; phones stored as 10 digits via the existing company phone normalizer.
- Client: Angular 22 Signal Forms, generated NSwag client from `openapi.json`, Vitest. Shared helpers (phone normalization, email check, address cleaning, error messages) are reused from the Company profile, onboarding and auth code.
- Duplicate phone is a `409 customer.duplicate_phone` with `duplicate { id, name }`; "save anyway" repeats the save with `saveAnyway: true`.
- Tasks inside a story run as separate branches: T1 design, T2 model and endpoints (Roman), T3 form and duplicate check (Andriy), T4 card.

## UX & Interaction Patterns

- The form is a bottom sheet (90% high on a phone, 560 px dialog from 1024 px, scrim, sticky footer Cancel/Save); labelled `role="dialog"`, focus trapped, returns to the opener, Esc closes. Cancel with changes asks "Discard changes?"; scrim does not close a changed form.
- Address label is a pill picker; **Other** opens a free-text label.
- The Customers tab (order 3) shows only a heading and **New customer** until the list (2.2) exists.

## Cross-Story Dependencies

- 2.1-T3 depends on 2.1-T1 (design) and 2.1-T2 (endpoints and generated client); 2.1-T4 (real card) replaces the temporary card from T3.
- The sheet component built in 2.1 is reused for Archive confirm (2.3) and the Customer picker later.
- 2.2 replaces the Customers placeholder with the real list and search.
