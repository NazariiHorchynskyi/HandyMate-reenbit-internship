---
title: '2.1-T3 Build the Customer form, connect it to the server and add the duplicate phone check'
type: 'feature'
created: '2026-11-16'
status: 'in-progress'
baseline_commit: 'e81be4f631e74dded4248f0fe807fdb423e83ce1'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story1/design-note-customer-form-build.md'
  - '{project-root}/docs/design/epic2/story1/design-note-customer-form-and-card.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider cannot create or edit a Customer: there is no Customers tab, no form, no sheet and no duplicate phone warning (issue #117, Story 2.1). 2.1-T2 (Roman, issue #116) is not merged, so the generated `CustomersClient` and the `customer.*` codes do not exist yet.

**Approach:** One task, one spec, two phases on this branch, in the order of the design note. **Phase A (now, needs no server):** everything that does not touch T2. **Phase B (after T2 lands and Andriy rebases):** swap in the generated client, then the server part, the temporary card and the browser checks. Phase A leaves the branch green and shippable on its own; Phase B tasks stay unticked until then.

## Boundaries & Constraints

**Always:**
- Follow the design note `design-note-customer-form-build.md` (it wins over this spec on any detail) and T1 for texts. Reuse the existing helpers named there (`normalizePhone`, `isValidEmail`, `cleanAddress`, `errorMessages`, `formatPhone`, `phonesToSend` made to take a list); write only what differs in `customer-validators.ts`.
- Company profile form: its ids, labels, `aria` and texts stay; `company-profile-form.spec.ts` passes **unchanged** after it uses `<app-phone-list>`.
- Phase A had no dependency on `CustomersClient` or generated `customer.*` codes: the service talked to a small `CustomersApi` port and texts lived in a local `customer-messages.ts`. Phase B replaced both with the generated client and the `error-messages.ts` entries (done; the port file is deleted and `customer-messages.ts` keeps only the three texts that are not API codes).
- Errors show after the first Save, then follow typing; focus goes to the first error in screen order. Empty phone and address rows are ignored. Notes are typeable past 1,000, counter from 900, counted by `string.length`.
- Client commits and server commits stay separate (Phase B).

**Never:**
- Blocking duplicates, duplicate Emails, list and search, Archive, the real card (2.1-T4), importing contacts.
- Renaming or changing anything of T2; hand-editing `openapi.json` or `generated/`.
- Moving the existing validation helpers to `shared/`; changing the Company form's behaviour; reusing `phoneErrors` / `addressErrors` / `companyEmailErrors` texts for Customers.
- Logging names, emails, phones, Addresses or notes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| New, valid | Name, Email | `POST`, toast "Saved.", sheet closes, goes to `/customers/{id}` | N/A |
| Edit, valid | filled form | `PUT` with `version`, toast, sheet closes, card refreshes | N/A |
| Empty Name / bad Email / bad phone | Save | text under the field, focus on the first one, nothing sent | "Add a customer name." / "Enter an email like name@example.com." / "Enter 10 digits." |
| Pasted phone | `+1 (555) 234-5678` | `+1` cut, sent as `5552345678` | N/A |
| Other label | Other, empty / 21 chars | "Add a label." / over limit | N/A |
| Notes | 899 / 900 / 1,000 / 1,001 | no counter / counter / ok / "Use up to 1,000 characters." | N/A |
| Network or 5xx | Save | danger banner "Couldn't save…" + **Try again**, typed data kept | N/A |
| `409 resource.changed_elsewhere` | Save | warning banner + **Reload**: re-reads, rebuilds only when the answer arrives | N/A |
| `404` / `429` | Save | banner "This customer no longer exists." / its text | N/A |
| Duplicate phone | `409 customer.duplicate_phone` | amber banner "{name} already has this phone number." with **Open existing customer** (link) and **Save anyway**; a changed phone clears it | N/A |
| Discard | Cancel with changes | footer asks "Discard changes?" (**Discard**, **Keep editing**); scrim ignored when changed | N/A |
| Server order (B) | create / edit | create: validate → duplicate → save; edit: validate → load 404 → version 409 → duplicate → save; own, On-site and repeated numbers never match | N/A |

</frozen-after-approval>

## Code Map

Client paths are under `src/client/src/app/`.
- `features/company-profile/company-profile-form/company-profile-form.{ts,html,scss}` and `company-profile-validators.ts` (`phonesToSend`, `cleanAddress`, `phoneErrors` via onboarding) -- the pattern to copy (Signal Forms `form()`/`submit`, `visible()`, `focusFirstError`, banner with Reload/Try again) and the second-phone markup to extract.
- `features/onboarding/onboarding-validators.ts` (`normalizePhone`), `features/auth/shared/auth-validators.ts` (`isValidEmail`, `errorMessages`), `shared/formatting/phone.ts` (`formatPhone`).
- `features/company-profile/company-profile-errors.ts` and `company-profile.service.ts` -- model for `customer-errors.ts` and `customer.service.ts`; `company-profile-page.ts` and `features/jobs/jobs-page/jobs-page.ts` -- `rxResource` + `screenStateOf` loading pattern.
- `shared/ui/banner/banner.ts` (one action today; add the optional second), `shared/ui/icon/icon.ts` (add `customers`), `shared/ui/{field-error,sticky-action-bar,spinner,toast}` -- reused as is. New: `shared/ui/sheet/`, `shared/ui/phone-list/`.
- `layout/provider-shell/provider-routes.ts` (+ `.spec.ts`, `main-nav.spec.ts`, `provider-shell.spec.ts`: tests that expect only Jobs and More) -- add the Customers tab, order 3, lazy `features/customers/customers.routes.ts`.
- `api/error-messages.ts` and `api/generated/` -- Phase B: T2's `customer.*` texts are used as they are; this task adds the `customer.duplicate_phone` entry (the map is an exhaustive `Record`) and the regenerated client (`saveAnyway`, `duplicate`, the new code).
- Server (Phase B, `src/server/`): T2 is merged (PR #128) and this branch is rebased on it (`Customer`, `CustomerRules`, handlers, `CustomersController`, `AddCustomers`); the duplicate check is added on top, renaming nothing: `Application/Customers/` (commands, handlers, `DuplicateCustomer`, `ICustomerRepository`), `Infrastructure/Persistence/` (`CustomerRepository`, `CustomerConfiguration`, migration `AddCustomerPhoneNumberIndex`), `Api/` (`ApiProblemDetails`, `ApiProblems`, `CustomersController`, requests, `openapi.json`).

## Tasks & Acceptance

**Execution — Phase A (unblocked):**
- [x] `shared/ui/sheet/` -- `<app-sheet>` (labelled `role="dialog"`, 90% on phone, 560 px from 1024 px, scrim, scrolling body, sticky footer, focus in/wrap/return, Esc/✕/scrim emit `closeRequested`, scrim ignored when `dirty`) with spec -- reusable by 2.3.
- [x] `shared/ui/phone-list/` -- `<app-phone-list>` (`FieldTree<string>[]`, `max`, `requiredFirst`, labels and error texts, `type="tel"` + `inputmode="tel"`, Remove on rows after the first, **+ Add phone**, `add`/`remove(i)`, pasted leading `+1` cut) with spec; Company form switches to it (max 2, first required) -- its spec stays unchanged.
- [x] `shared/ui/banner/`, `shared/ui/icon/` -- optional second action (label, link or button, output); `customers` icon -- needed by the duplicate banner and the tab; specs.
- [x] `provider-routes.ts`, `features/customers/` -- Customers tab and a placeholder `CustomersPage` (heading, **New customer** opening the form sheet); update the route and nav specs.
- [x] `features/customers/customer-validators.ts`, `customer-messages.ts`, `customer-errors.ts`, `customer.service.ts` -- Name, Email, Address, Other label, Notes rules and texts; mapping of 400 fields (`phones[i]`, `addresses[i].text`, …), 409, 404, 429, network/5xx and duplicate; one request at a time; against the `CustomersApi` port -- specs for every rule and mapping.
- [x] `features/customers/customer-form/` -- `CustomerForm` in `<app-sheet>`: Name*, Email*, phones (max 3), addresses (max 3, Home/Rental/Work/Other pills, Other free label 20), On-site contact, "Notes (only you see these)" with counter, Save spinner/read-only, banners, duplicate flow (Open existing / Save anyway), Discard prompt -- spec for every rule, state and failure above.

**Execution — Phase B (T2 merged, branch rebased):**
- [x] Rebase on T2; swap the port for generated `CustomersClient` and the local texts for `error-messages.ts` entries. Done: `customers-api.ts` deleted, `customer-messages.ts` reduced, the Name rule updated to the BA decision recorded in T2.
- [x] Server: `SaveAnyway` on both commands, `DuplicatePhone(Id, Name)`, lookup query, migration `AddCustomerPhoneNumberIndex`, `saveAnyway` on both requests, `409 customer.duplicate_phone` with `duplicate { id, name }`, `openapi.json`, regenerated client -- with handler, repository, migration and API tests.
- [x] Temporary `/customers/:id` card (name, **Edit**) with its spec and route; the client checks (Prettier, lint, tests, build) and `dotnet format --verify-no-changes`.
- [ ] Manual check in the browser at 360 and 1024 px (New, Edit, `409` with two tabs, the duplicate on New and on Edit, offline, footer with the keyboard open, 200% zoom). **Not done.**

**Acceptance Criteria:**
- Given I am signed in, when I open the app, then the Customers tab shows third and its page has **New customer**.
- Given the form is open, when I fill and save, then every matrix row above behaves as written, and the first error takes focus.
- Given the Company profile, when I use it, then it looks and behaves as before and its spec passes unchanged.
- Given another Customer of the Provider has one of the phones, when I save, then nothing is saved and the amber banner names that Customer with **Open existing customer** and **Save anyway**; **Save anyway** saves; changing a phone clears the banner.
- Given I edit a Customer, when I keep its own numbers (even one it shares with another Customer after "save anyway"), then there is no warning and nothing is looked up; when a number belongs to another Customer, then the warning shows; a stale version gives "changed on another device", not the warning.
- Given the sheet is open, when I press Tab, Esc, or tap the scrim, then focus stays inside, Esc/✕ ask to close, and focus returns to **New customer**; with a changed form the scrim does nothing.
- Given Phase A is done, when `npm run check` runs in `src/client`, then it is green without `CustomersClient`.

## Implementation Notes

Phase A done (client only; nothing committed, `src/server/`, `openapi.json`, `generated/` and `error-messages.ts` untouched).
- The port is `features/customers/customers-api.ts` (`CustomersApi`, T2 shapes). Its default in the app is `UnavailableCustomersApi`: every call fails as an unreachable server, so Save shows "Couldn't save" until Phase B swaps in `CustomersClient`.
- Texts and codes: `customer-messages.ts` (T2 code strings). `shared/ui/icon` also got a `close` icon (the sheet's ✕).
- `main-nav.scss`: the rail's side padding is 4 px so "Customers" fits the 96 px rail on one line.
- `phonesToSend` takes a list or the Company model; `+1` paste handling is `cutPastedCountryCode` in `phone-list.ts` (also used by the On-site phone).
- Reload, the duplicate banner and the Discard prompt live in `CustomerForm`; the host only closes the sheet (`closed`) and handles `saved`.

**Phase B done (2026-11-16, server and client; nothing committed).**
- Server: `SaveAnyway` and `DuplicatePhone` in `Application/Customers/`; the lookup in `CustomerRepository.FindOtherWithPhoneAsync` (through the isolation filter, own numbers excluded, the earliest request number then name then id wins); the check runs after the version check and before `Customer.Update`; non-unique index `IX_CustomerPhones_Number`; `409 customer.duplicate_phone` with `duplicate`; `ApiProblemDetails` got an optional `Duplicate`.
- Client: generated `CustomersClient` and `ApiProblemDetailsCode.Customer_*` replace the port and the local codes; Name pattern is `[\p{L}\p{M}0-9 .,'"&/()!-]` with a letter or a digit, the Address pattern takes the digits 0-9 only (as the server); `customer-form.scss` was squeezed under the 5 kB component budget; temporary card `features/customers/customer-page/` and its route `:id`.
- Checks: client 76 test files / 1,443 tests, lint, Prettier and build pass (`company-profile-form.scss` still warns at 5.50 kB; its source only got smaller here); server build with 0 warnings, `dotnet format` clean, tests pass except `ProvidersControllerTests.Each_Provider_reads_its_own_profile` (`Europe/Kyiv` on Windows), which fails the same way on the unchanged HEAD.

## Spec Change Log

- 2026-11-16: Phase B is done (see Implementation Notes). The port `CustomersApi`, `UnavailableCustomersApi` and the local code texts are gone; the Name rule follows T2 after the BA decision (digits and business signs allowed). The two new Acceptance Criteria cover the duplicate check. The Intent above is unchanged.
- 2026-11-16 (first review): an edit looks up only the numbers the Customer does not have yet (a shared number saved with "save anyway" is not asked about again); `CustomerCardInput.PhoneNumbers()` throws for an unvalidated number instead of returning the raw text; the temporary card closes the Edit sheet when the route id changes. Each has a test (handler, API, page spec).

## Review Triage Log

Pass 1 (Blind Hunter, Edge Case Hunter, Verification Gap). Verdict | route | evidence.

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| Sheet `visualViewport` follow has no test | medium | patch | grep: only `sheet.ts`/`sheet.scss` mention it; deleting it keeps every spec green |
| Notes counter uses raw length, error uses trimmed | medium | patch | `notesCounter` vs `notesErrors`/`notesOver`: 1,000 chars + a trailing space shows "1,001 / 1,000" with no error |
| `saveAnyway` flag and duplicate banner return on X → Y → X | medium | patch | `confirmedAnyway`/`foundDuplicate` are compared to `phonesKey()`, so a revert re-arms them; the design says a changed phone clears them |
| Blank added row makes the form dirty (Discard prompt for nothing) | low | patch | `dirty` compares raw JSON of the model; a blank row differs from the baseline |
| Paste handler writes into a readonly/disabled input while saving | low | patch | `cutPastedCountryCode` has no `readOnly`/`disabled` guard; paste fires on readonly inputs |
| Save and "Open existing customer" go to `/customers/:id`, which does not exist in Phase A | low | none | Phase B task "Temporary /customers/:id card" delivers it; unreachable while the port is `UnavailableCustomersApi` |
| Customers tab is live with a Save that always fails | low | none | The branch merges after Phase B; the spec's Approach says so |
| "Open existing customer" drops typed data without Discard | low | none | Specified in T1 and the design note ("a link; drops what was typed"); BA question 7.2 is open |
| Reload does nothing on a New customer (bare `409`) | false | none | Create has no `version`; the server never answers `resource.changed_elsewhere` to `POST` |
| `modelOf` maps an unknown label to Home | false | none | T2 allows only four labels; an unknown string fails JSON binding |
| `treeOf` falls back to the raw index | false | none | Server indexes point into the sent rows, so the mapped index always exists |
| Server errors focus `errors[0]` in server order | low | none | T2 validates in screen order; only a changed server would differ |
| `+1` by drop or autofill is not cut; handler is redundant | false | none | `normalizePhone` strips `+1` on save; the paste cut is required by the spec and T1 |
| Company phones now also cut a pasted `+1` | low | none | Intended: the design note puts the `+1` rule in one shared place; Company texts, ids and labels are unchanged |
| Create retry after a lost response can make a second Customer | low | none | Accepted in the T2 note (risk 3) and the T3 note (risk 4): no idempotency key |
| Cleared optional fields are sent as `undefined` | false | none | T2: `PUT` replaces everything and a field left out is cleared |
| "Too long" texts name no limit; "Check your signal" for 5xx; 401/403 mapping | false | none | Texts mirror T2 (`customer.too_long`) and the Company profile; the auth interceptor handles 401 |
| Name rule refuses digits, `&`, `,`; no `\p{M}` | false | none | Mirrors T2 (`char.IsLetter`); the product question is already open (T2 note, question 2) |
| Sheet not stack-safe, no `inert`, `focusin` jumps to Name, radio first/last in focus wrap | low | none | No second sheet exists yet; no named harm before 2.3 reuses it |
| Banner second action layout at 360 px | maybe-false | defer | `.body` is `flex-wrap`, so the action should wrap; settle with the manual 360 px check in Phase B |
| `visualViewport` sizing under pinch zoom / 200% zoom | maybe-false | defer | Needs a real device check; listed as a manual check |
| Port and codes hand-copied from T2, no contract check | low | none | Phase B compiles against the generated types; drift fails the build there |
| Spec and epic context committed with stale state | false | none | Process artifacts follow the repo's earlier specs; their state is updated before Phase B ends |
| Focus lost after Reload succeeds | low | none | Cosmetic; the fix adds a focus branch |

## Design Notes

**Phase A was implemented first and Phase B after the rebase on T2** (the original instruction for the Phase A run was: do not start Phase B, do not touch `src/server/`, `openapi.json`, `generated/` or `error-messages.ts`, and do not commit or push; that no longer applies).

The two phases are one scope so the later review sees the whole feature. The port is intentionally tiny (`createCustomer`, `updateCustomer`, `getCustomer` returning Observables of the T2 shapes), so Phase B is a type-import and `inject` swap, not a rewrite.

## Verification

**Commands:**
- `npm run check` in `src/client` -- expected: format, lint, tests and build pass.
- `dotnet format --verify-no-changes` and the server tests (Phase B) -- expected: pass.

**Manual checks (if no CLI):**
- Customers tab → **New customer** at 360 and 1024 px: sheet size, footer visible with the keyboard open, 200% zoom, keyboard-only focus trap, errors and focus, the paste of `+1`, the counter; Company profile unchanged. Phase B adds the Edit, `409` and duplicate flows against the running API.


**Results (2026-11-16):** `npm run check` parts: Prettier, lint, 76 files / 1,443 tests and build pass. Server: build with 0 warnings, `dotnet format --verify-no-changes` clean, tests pass except the existing `Europe/Kyiv` test on Windows. **Manual checks in the browser are not done yet.**
