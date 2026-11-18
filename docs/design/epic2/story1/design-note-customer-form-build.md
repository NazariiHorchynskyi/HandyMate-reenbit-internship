# Design Note: 2.1-T3. Build the Customer form, connect it to the server and add the duplicate phone check
**Task:** [2.1-T3](https://github.com/Reenbit/camp-2026-mmartsinko/issues/117) (Story 2.1: [Create and edit a Customer card](https://github.com/Reenbit/camp-2026-mmartsinko/issues/108))  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-16  
**Status:** in progress. 2.1-T2 (PR #128) is merged into `feature/2.1-customer-card` and this branch is rebased on it, so the real endpoints and the generated `CustomersClient` are used.  
**Progress (2026-11-16):** built: the sheet, the phone list (Company profile uses it), the banner's second action, the Customers tab, the placeholder page, the form with its validators, error mapping and service (against the generated client; the local stand-ins `customers-api.ts` and `customer-messages.ts` texts are gone), the temporary card `/customers/:id`, and the server part (`SaveAnyway`, `DuplicatePhone`, the lookup, `409 customer.duplicate_phone`, migration `AddCustomerPhoneNumberIndex`, `openapi.json`, the regenerated client). Checks: `npm run check` parts (Prettier, lint, 76 test files with 1,443 tests, build; `customer-form.scss` squeezed under the 5 kB budget, `company-profile-form.scss` warns at 5.50 kB, as its source only got smaller in this task); server build with 0 warnings and `dotnet format --verify-no-changes`; server tests pass except `ProvidersControllerTests.Each_Provider_reads_its_own_profile` (`Europe/Kyiv` on Windows), which fails the same way without this task. **After the first review:** an edit looks up only the numbers the Customer does not have yet; `PhoneNumbers()` throws for a number that was not validated instead of falling back to the raw text; the Edit sheet of the temporary card closes when the route id changes (the "Open existing customer" link leads to another card on the same page). The two actions of the duplicate banner are centred (BA/QA answer): `app-banner` got an opt-in input `centerActions` (off by default, so every other banner is unchanged), and only the duplicate banner of the Customer form sets it. **Not done:** the manual check in the browser at 360 and 1024 px, and the QA pass.

What the form shows and says is in the 2.1-T1 note ("T1"); the rules and codes are in Roman's 2.1-T2 note ("T2", branch `task/customer-model-and-endpoints-#116`). This note has the code decisions.

## 1. What this touches
Client and server, in one task and separate commits.

**Client** (`src/client/src/app/`):
- `shared/ui/sheet/` (new): `<app-sheet>`, the bottom sheet of T1.
- `shared/ui/phone-list/` (new): `<app-phone-list>`, extracted from the Company profile form, which then uses it.
- `shared/ui/banner/`: an optional second action. `shared/ui/icon/`: a `customers` icon.
- `provider-routes.ts`: the Customers tab (order 3) → `features/customers/`: placeholder list (heading and **New customer**), `CustomerForm`, validators, error mapping, `customer.service.ts`, and a **temporary** card `/customers/:id` (name and **Edit**) so Edit, `409` and the duplicate on edit can be checked in the browser. 2.1-T4 replaces the card.
- **Temporary, for testing only:** the Customers page (a heading and **New customer**, no list) and the way to the card and its Edit sheet (after a save, or by the `/customers/:id` address) are placeholders. There is no list and no way from a list row to the card yet; to add another Customer, go back to the Customers tab. They are finished in two tasks: the real Customer card and its Edit in 2.1-T4, and the list and the way from a list row to that page in 2.2-T3.

**Server** (on top of T2's create and edit; nothing of T2 is renamed): `SaveAnyway` on both commands, the result `DuplicatePhone(Id, Name)`, the lookup query, migration `AddCustomerPhoneNumberIndex`, `saveAnyway` on both requests, `409 customer.duplicate_phone`, `openapi.json` and the generated client.

Not here: the real card, the list with the way to it and search (the card is 2.1-T4; the list and that way are 2.2-T3), Archive, blocking duplicates, duplicate Emails.

## 2. Data flow
**Sheet.** A labelled `role="dialog"`: 90% high on a phone, a 560 px dialog from 1024 px, scrim, scrolling body, sticky footer. Focus goes in, wraps inside, and returns to the opener. Esc, ✕ and the scrim emit `closeRequested`; with a changed form the scrim is ignored. It knows nothing about Customers (2.3 reuses it).

**Phone list.** Takes the rows as `FieldTree<string>[]`, `max`, `requiredFirst`, labels and error texts; `type="tel"` with `inputmode="tel"`; **Remove** on every row but the first; **+ Add phone** up to `max`; emits `add` and `remove(i)`, the parent changes its model. A pasted leading `+1` is cut. Company profile: max 2, first required, its ids, labels and texts unchanged. Customer: max 3, none required.

**Form.** `CustomerForm` takes an optional `customer` (none is New). The model is `{ name, email, phones[], addresses[{text,label,otherLabel}], onSiteName, onSitePhone, notes }`, with one phone row and one Home address block to start; saved phones are shown formatted. Rules mirror T2 and **reuse the existing helpers** (the Company profile form already imports from the onboarding and auth files the same way): `normalizePhone` (onboarding) for every phone, `isValidEmail` (auth) for the Email format, `cleanAddress` (Company) to clean Name, Address and Other label, `errorMessages` (auth) for the texts under a field, `formatPhone` for saved phones, and `phonesToSend`, made to take a list (the Company form keeps its two-phone call). New in `customer-validators.ts`, because the rule differs: Name up to 100 with Unicode letters, the digits 0–9 and `. , ' " & / ( ) ! -` (the Business name's characters, BA decision of 16 Nov in T2; no `#`), with at least one letter or digit; Email required and up to 254 (`isValidEmail` allows 256); Address up to 250 with Unicode letters, the digits 0–9 and `. , ' " & / ( ) ! - #` (`isValidAddressText` is Latin-only, so it stays as it is); Other label required, up to 20; Notes up to 1,000 by `string.length` (the same units as .NET), typeable past the limit, counter from 900. The texts are the `customer.*` codes of T2 in `error-messages.ts` (`errorMessageFor`; the phone text is now "Enter 10 digits." on both screens); the Company `phoneErrors`, `addressErrors` and `companyEmailErrors` are not reused, since they carry the profile's codes and limits. Empty phone and address rows are ignored. Errors show after the first Save and then follow typing; focus goes to the first error in screen order.

**Save.** One request at a time; Save shows a spinner and the fields are read-only. New is `POST /api/customers`, Edit is `PUT /api/customers/{id}` with `version`; empty values are left out. Success: toast "Saved.", the sheet closes, New goes to `/customers/{id}`, Edit refreshes the card. Failures keep what was typed:
- `400` fields (`phones[i]`, `addresses[i].text`, `addresses[i].otherLabel`, …) → the text under the field;
- network or `5xx` → danger banner "Couldn't save…" with **Try again**;
- `409 resource.changed_elsewhere` → warning banner with **Reload**, which re-reads the Customer and rebuilds the form only when the answer arrives;
- `404` → the banner "This customer no longer exists."; `429` → its text.

Cancel with changes asks "Discard changes?" in the sheet's footer (**Discard**, **Keep editing**), as the BA/QA confirmed; there is no draft.

**Duplicate phone.** On `409 customer.duplicate_phone` the form shows the amber banner "{name} already has this phone number." under Phone, with **Open existing customer** (a link; drops what was typed) and **Save anyway** (the same save with `saveAnyway: true`). The two actions are centred in the banner (BA/QA answer; the T1 mockup has them left-aligned) through the banner's opt-in `centerActions`, set only here. A changed phone clears the banner and the flag. Server order: create is validate → duplicate check → save; edit is validate → load (`404`) → version (`409`) → duplicate check → save, so a stale edit never gets a warning. The check runs unless `SaveAnyway`, looks for another Customer of the current Provider (through the isolation filter) with one of the 10-digit numbers, excludes the edited Customer (and on edit looks up only the numbers it does not have yet, so a number shared with another Customer and saved with "save anyway" is not asked about again on every edit), ignores the On-site phone and the same number twice on one card, and returns the first match (by request order, then name, then id). `ApiProblemDetails` gets an optional `duplicate { id, name }`. The index is `CustomerPhones(Number)`.

## 3. Alternatives
1. **Phones:** *shared `<app-phone-list>` (chosen)*, one place for the +1 rule; the Company spec is the regression test. A copy would duplicate the rule. Only the phone list is extracted: a text-field wrapper needs a custom Signal Forms control and touches every field.
2. **Sheet:** *new `<app-sheet>` (chosen)*, as T1 draws and 2.3 reuses; a full-screen route breaks the later Customer picker.
3. **Duplicate answer:** *`409` with a new code and `duplicate` (chosen)*, never mistaken for a save; `200` with a flag must be checked by every caller; a second `409` schema complicates the client.
4. **Lookup:** *index on `Number`, joined to `Customers` under the filter (chosen)*; copying `ProviderId` into `CustomerPhones` is a second copy that can drift, and the data is small.
5. **Edit without the card:** *a temporary card (chosen)*; tests and Swagger alone do not show the filled form or the banners.
6. **Discard prompt:** *in the sheet's footer (chosen)*; a second dialog needs a second focus trap.
7. **Validation helpers:** *import the generic ones and write only what differs (chosen)*: one phone and email rule in the app, no change to the Company form's behaviour. Moving the helpers to `shared/` first would touch every import of Company, onboarding and sign-up for no gain now; a copy would let the phone rule drift.

## 4. Chosen approach and why
**3.1–3.7, all A.** Each piece copies an existing pattern (Company profile form, Jobs loading, T2 contract). **Order:** the shared pieces and the form first, against the request shape in T2; then, with T2 merged and the branch rebased, the generated `CustomersClient` replaces the local stand-ins, then the server part (so the contract and the client are regenerated once), the temporary card and the browser checks.

## 5. Risks and impact
1. **T2's contract.** The form depends on the generated client of T2. `openapi.json`, the generated client, `error-messages.ts` and `ErrorCodes.cs` get only new entries from this task, but parallel Epic 2 work may still conflict there; the client is regenerated, not merged by hand.
2. **The Company profile form changes;** ids, labels, `aria` and texts must stay, and its spec must pass unchanged.
3. **Rules are copied from T2** and may drift (a change of the Name or phone rule there changes only the validators and texts here).
4. **Duplicates:** no unique constraint on purpose (a home number can be shared), so two simultaneous saves can both pass. The warning shows another Customer's name only within the same Provider (tested); names are never logged.
5. **Sheet accessibility** (focus trap, Esc, focus return): tested and checked by keyboard and at 200% zoom.
6. **Shared files** (`banner`, `icon`, routes, nav tests, Company form) may conflict with parallel work.

**Tests.** Server handlers (create and edit with and without a match, own number, `saveAnyway`, stale version before the check, invalid before the check, On-site phone, several matches), container tests (query, other Provider, migration), API tests (`409` body, `saveAnyway`, `openapi.json`). Client: sheet, phone list (paste), Company form unchanged, form (every rule, state and failure above, the counter at 899, 900, 1,000, 1,001, the duplicate flow, Discard), banner, pages, nav, validators, errors, service. Then `npm run check`, `dotnet format --verify-no-changes` and a manual check at 360 and 1024 px.

## 6. Technologies
Nothing new: Angular 22 Signal Forms, the generated NSwag client, Vitest; .NET 10, EF Core 10, SQL Server 2022, xUnit with NSubstitute and Testcontainers.

## 7. Questions for the BA/QA intern
1. A number matching several Customers names only one. Fine, or "and 2 more"?
2. Should **Open existing customer** ask before dropping what was typed (T1 question 2)?
3. *Answered (BA/QA, team chat):* the "Discard changes?" question when Cancel is pressed with changes is wanted. Kept as the sheet's footer (**Discard**, **Keep editing**).
4. Empty Email: keep "Enter an email like name@example.com." or "Add an email."?
5. *Answered in T2 (team and BA, 16 Nov), no longer open:* one phone text "Enter 10 digits." on the Company profile and Customers; the Name takes the Business name's characters.
6. *Answered (BA/QA, team chat):* the duplicate banner as in the T1 mockup, with only **Open existing customer** and **Save anyway** (no other buttons), placed in the middle (centred) of the banner.

## 8. Estimate
About **4 hours**: sheet 0.5; phone list and Company switch 0.5; banner, icon, tab, placeholder 0.25; validators, errors, service 0.5; form 1; server part 0.75; temporary card, generated client, checks 0.5. This is **tight**: it assumes the AI writes most of the code and tests and review needs no big rework. Similar: 1.7-T2 (6 h, form pattern) and 2.1-T2 (6 h, server pattern). If it slips, it will be the sheet's focus handling and the form's test matrix, probably +3 to +4 h, and any conflict with parallel Epic 2 work.
