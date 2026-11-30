---
title: '3.1-T2c Build the Add job button and New job form'
type: 'feature'
created: '2026-11-25'
status: 'done'
baseline_commit: '57c4af87685c1c8ba1c528ed7f3ba680971abf82'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story1/design-note-build-add-job-button-and-new-job-form.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The bottom bar has no Add job item and the New job form has no code. The 3.1-T2b stubs and 29 tests assume a route `/jobs/new`, which the design note replaced with a sheet over the live screen. The server task 3.1-T1b is merged (the generated `JobsClient`, the Job types and the `job.*` texts), and the design note says 3.1-T2c is not done before the hand-written types are replaced.

**Approach:** One scope, built in two steps. First everything that needs no server: rework the tests, then build the bar item, the shell host, the sheet with its parts, Save and Close against the hand-written `JobService`. Then make `JobService` a thin wrapper of `JobsClient.createJob`, use the generated types, and map the server's answers (field errors under their parts, `job.customer_not_found`, a server or network failure as the "Couldn't save…" banner), with the texts from `error-messages.ts`.

## Boundaries & Constraints

**Always:**
- Tests first. Remove the route `new` and every `/jobs/new` check; opening is a tap on Add job; close tests start from Jobs and from Customers and expect the same screen. Texts: "New job", "Choose a customer.", "Add a job description.", "Add at least one visit.", "This is too long. Please shorten it." (description over 100, Address over 250), all from `errorMessageFor(ApiProblemDetailsCode.Job_*)`, no literals. Add tests for: Back closes the sheet, a double tap on Save sends once, an Address of 251 characters and one with a bad character, reload with the sheet open, a history jump over several entries, the real Choose customer and Add visit sheet mounted in the form.
- Bar: `PROVIDER_ROUTES` gets an action entry (Add job, plus icon, order 3); Jobs 2, Customers 4, More 5; Calendar leaves the order. It is a `<button>` named "Add job", a blue pill between Jobs and Customers, on the bar and on the rail; `firstTabUrl` still picks the first link tab.
- Hosting: a small shell service says "open"; `ProviderShell` shows the sheet through a lazy component named only in `provider-routes.ts`. The sheet imports nothing from `layout/`. A failed load shows a short toast.
- History: the code that gives what opens over a page one history entry moves from My Items to `shared/` (`OverlayHistory`); My Items uses it with its own specs unchanged, and the sheet uses it too. A move to another URL while the sheet is open closes it (`onAway`). Save opens `/jobs/{id}` with `replaceUrl`, so the sheet's entry is replaced and Back returns to where Add job was tapped.
- Form: `Sheet` and `FormFooter` (Cancel, Save), signal forms. Parts: Customer, Address, Job description, Visits. Save is always enabled; errors show under the part and focus goes to the first. Description is a `<textarea>` that blocks Enter and strips pasted line breaks, trimmed. Address is optional, with the Customer Address rules, moved to `shared/validation/`.
- Customer row opens `<app-choose-customer>` and Add visit opens `<app-add-visit-sheet>` in place of the sheet; the values stay in the page; the first Customer fills an empty Address, later ones keep it; a second `chosen` or `done` is ignored. Visits are sorted by date, then start time; at most 5. Contract: `chosen`, `done`, `closed`.
- `JobService` (`providedIn: 'root'`) wraps `JobsClient.createJob` as `CatalogItemService` wraps its client; a failed call fails with what the client throws. The hand-written types go; the generated `CreateJobRequest`, `CreateVisitRequest` and `JobResponse` replace them.
- A `job-errors.ts` (as `item-errors.ts`) turns a failure into where it shows, read by `status` and `code`, never `instanceof`:
  - status 0, 5xx or `server.unexpected`: the banner "Couldn't save…" (`SAVE_NETWORK_ERROR_MESSAGE`) with Try again, every value kept;
  - `400 validation.failed` with field errors: each text under its part (`customerId`, `address`, `description`, `visits`); the first part in screen order takes the focus; typed values stay;
  - `job.customer_not_found` is the Customer's error: "This customer is no longer available. Choose another one."; it goes away when a Customer is chosen;
  - any other code (`visit.*`, `validation.failed` with no known field, `429`): the banner with that code's text, no Try again; the Visits' own messages surface fully from Story 3.3.
- Success shows no toast.

**Never:**
- Change the server, `openapi.json` or `api/generated/` by hand (`npm run api:generate` must leave no diff).
- Build Choose customer, the real Add visit sheet, Edit or Delete visit, the Job screen or Home.
- Change My Items behaviour, the layouts, `epics.md` or UX documents.
- Find elements by CSS class or child tag in tests.
- Show the server's code text for a field in a banner, or send a request on Save when the client rules fail.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Valid Save | Customer, Address, " desc ", 1 Visit | `POST /api/jobs` once; the sheet closes; `/jobs/{id}` | N/A |
| Empty Save | empty form | 3 messages; focus on Customer; no call | N/A |
| Close | unchanged / changed | closes, screen as it was / "Discard changes?" | Keep editing keeps values |
| Back | sheet open | as ✕ | N/A |
| Field errors | `400` with `description` and `visits` codes | each text under its part; focus on the first; values kept | N/A |
| Customer gone | `400` `job.customer_not_found` | the text under Customer; focus on the row | gone when a Customer is chosen |
| No signal / 5xx | status 0 or 5xx | "Couldn't save…" + Try again; values kept | Try again sends the same request |
| Other code | `visit.date_in_past`, `429` | banner with the code's text, no Try again | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/layout/provider-shell/provider-routes.ts`, `main-nav/main-nav.ts` (+ `.scss`), `provider-shell.ts`, `provider-sheet.service.ts`, `sheet-host/sheet-host.ts` -- the action entry, the Add job button, the host and the service; `firstTabUrl` and the Calendar test cases use the old orders.
- `src/client/src/app/shared/history/overlay-history.ts`, `history-position.ts` -- the helper taken from `features/my-items/my-items-page/my-items-page.ts` (`enter`, `leave`, `release`, `onBack`, `onAway`); `layout/provider-shell/app-history.service.ts` keeps `replaceUrl` positions.
- `src/client/src/app/features/jobs/` -- `jobs.routes.ts` (no `new`), `new-job-page/` (`new-job-page.ts`, `.html`, `new-job-validators.ts`, `job-errors.ts`), `customer-row/`, `visits-part/`, `add-visit-sheet/` (placeholder), `job.service.ts`; `choose-customer/` is the real one from 3.2.
- `src/client/src/app/shared/validation/address-rules.ts` -- `ADDRESS_PATTERN` and the 250-character limit; `cleanAddress` stays in `contact-rules.ts`; `shared/customers/customer-validators.ts` uses them.
- `src/client/src/app/shared/items/item-form/item-form.ts`, `item-errors.ts`, `catalog-item.service.ts` -- the pattern for the form, the error mapping and the wrapper.
- `src/client/src/app/api/generated/api-client.ts` (do not edit), `api/error-messages.ts` -- `JobsClient.createJob`, the `Job_*` and `Visit_*` texts.
- `src/server/ServiceProvider.Api/Controllers/JobsController.cs` -- the answers: `201`, `400` with `errors[{field, code}]`, `401`, `500`.

## Tasks & Acceptance

**Execution:**
- [x] `new-job-page.spec.ts`, `main-nav.spec.ts`, `provider-routes.spec.ts`, `provider-shell.spec.ts` -- rework and add the tests above; the sheet specs open it by a tap on Add job
- [x] `shared/history/`, `my-items-page.ts` -- extract the helper; My Items specs pass unchanged
- [x] `shared/validation/address-rules.ts`, `customer-validators.ts` and importers -- move the Address rules
- [x] `provider-routes.ts`, `main-nav`, `provider-sheet.service.ts`, `sheet-host/`, `provider-shell.ts` -- Add job item and sheet hosting
- [x] `features/jobs/` -- `NewJobPage` sheet, `CustomerRow`, `VisitsPart`, the Add visit placeholder, Save and Close; drop the `new` route
- [x] `job.service.ts` (+ spec), `job-errors.ts` (+ spec), `new-job-validators.ts`, `new-job-page.ts` -- the wrapper, the mapping and the texts from `errorMessageFor`
- [x] `new-job-page.spec.ts`, `new-job-page-real-children.spec.ts` -- a case for each matrix row with the real `JobService` over `HttpTestingController`, and the real children

**Acceptance Criteria:**
- Given Jobs or Customers, when Add job is tapped, then the New job sheet shows over that screen with no route change and one history entry; Cancel, ✕, Esc and Back leave the screen as it was.
- Given a reload, or a history jump over several entries, with the sheet open, when the page settles, then the screen shows without the sheet and Back still reaches the screen before it.
- Given a failed answer of each kind, when Save is tapped, then the sheet stays open with every value and shows what the matrix says.
- Given the generated client, when `npm run api:generate` runs, then `src/app/api/generated` has no diff.
- Given the work is done, when `npm run check` runs in `src/client`, then it passes.

## Implementation Notes

- Built in two steps, each reviewed (the first against `eae55de`, the second against a snapshot of the tree), then merged into this one spec by the developer's request. Nothing is committed.
- Choices made in the build: Back with Choose customer or Add visit open closes that child, not the whole sheet; the Address is an `<input>`; pasted line breaks in the description become a space; the Add visit placeholder is a small "coming soon" sheet with ✕; an empty Address is left out of the request (the generated type is `string | undefined`); the first Customer fills an Address only when it is empty.
- Known and by design: until Story 3.3 builds the real Add visit sheet, Save cannot finish in the app (only specs prove it); `/jobs/{id}` has no route until the Job screen (3.4), so the `**` route sends it to `/jobs`.
- Project Structure in `.claude/rules/client.md` is updated (`shared/history/`, `address-rules.ts`, `provider-sheet.service.ts`, `sheet-host/`, the jobs files, the tab order). No package changed, so the Tech Stack table and `CLAUDE.md` stay.
- Deferred: a mixed `400` that drops a Visit's own error and cannot name the Visit (Story 3.3).

## Spec Change Log

- The two specs "part 1 (no server)" and "part 2 (with the server)" were merged into this one at the developer's request; their intents, boundaries, matrices, triage logs and notes are combined here, and the later fixes (history jump, failed load toast, real children, double emit) are folded into the boundaries.

## Review Triage Log

Three review rounds: the first build (Blind Hunter, Edge Case Hunter, Verification Gap), the server step (the same three layers), and a later round on the merged tree.

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| Add job on the rail (≥ 1024 px) never tapped in a test | medium | two `(activated)` bindings; every test taps the bar copy | patch: rail test |
| Failed lazy load of the sheet untested and silent (×3 rounds) | medium | `catch { close() }` resets state; no test, and no message | patch: test and a toast |
| First Customer overwrites a typed Address | medium | `onChosen` set `addresses[0]?.text ?? ''` unconditionally | patch: fill only an empty Address |
| A history move to another URL leaves the sheet open over another screen (×3) | medium | `OverlayHistory` forgot its entry, but the shell and the service live on | patch: `onAway` closes it; test |
| No test mounts the real Choose customer or Add visit in the form | medium | every spec removes them with `overrideComponent` | patch: `new-job-page-real-children.spec.ts` |
| A double `chosen` or `done` adds a Visit twice; `closeChild` without a child | low | a second emit before the child is removed | patch: guards and a spec |
| Save again clears the Customer and Visits server texts although nothing is sent | medium | `prepare()` cleared them before the typed fields failed | patch: clear in `send()` |
| 5xx with a code other than `server.unexpected` has no Try again | medium | the code was read before the status | patch: status first |
| Add visit, focus on Visits, Address clear-on-edit and re-Save untested | medium | the server-answers specs never reached those branches | patch: four specs |
| Customer row and Add visit tapped while Save is on its way | low | the form is destroyed mid-request; one guard | patch |
| More than 5 Visits on a repeated `done`; `compareVisits` used `localeCompare`; the part list written three times; "stays mounted" comments | low | direct corrections | patch |
| A mixed 400 drops the Visit's own error; a Visit error cannot be traced to its card (×4) | low | Visits come only from Story 3.3's sheet | defer |
| Ann then Bob keeps Ann's Address; the Address is not replaced when the Customer changes | false | the design note says later choices keep it; a test pins it | reject |
| Add job opens a form that cannot be saved; Save always fails; `/jobs/{id}` lands on `/jobs`; no toast on success | false | by design: the real Add visit sheet comes in 3.3, the Job screen in 3.4, and the spec forbids a toast | reject |
| Save finishes after the sheet is gone | false | `FormFooter.requestClose` does nothing while `busy` | reject |
| Duplicate Job when the answer is lost | low | needs an idempotency key on the server, already in `deferred-work.md` | reject |
| `keepOneLine` moves the caret on a mid-text paste; Enter on a soft keyboard adds a space | low | rare, and the fix needs selection arithmetic | reject |
| Customer row name lacks "Customer"; no `aria-haspopup` on Add job (×2) | low | real but small; the tests find the row by role and text | reject |
| Resaving an unchanged request repeats the 400; 429 has no Try again; `createJob` with no body; a no-code 4xx; no `401` test; `VisitsPart.focus()` at 5 Visits | low or false | by spec or not reachable | reject |
| Length counted in UTF-16 units; NFC; `ADDRESS_PATTERN` outside the BMP; `cleanDescription` keeps spaces | low or false | the server keeps spaces and counts alike; the pattern moved unchanged | reject |
| Reload then Forward onto the stale entry; a race of Cancel then Add job; a stale opener; `OverlayHistory` has no spec of its own | low | behaviour moved unchanged from My Items and covered by its specs | reject |
| `PROVIDER_ROUTES` mixes routes and an action; cast in `MainNav`; `HISTORY_POSITION_KEY` re-export; `?? ''` fallbacks; the `withServer` flag; docs and design note | low | style, no named harm | reject |

## Design Notes

- Why `replaceUrl` on Save: the sheet's history entry has the same URL as the screen under it. Navigating forward from it would leave a dead entry that no page steps over (the sheet is gone), so Back would show the screen twice.
- `job.customer_not_found` has a text but the design note left its behaviour to the BA/QA intern: here it is the Customer's field error (the row keeps showing the chosen Customer until another is chosen). A Customer archived on another device is still found by the server (archived ones are valid), so it arises only for a deleted or foreign id.

## Verification

**Commands:**
- `npm run api:generate` then `git diff --exit-code -- src/app/api/generated` (in `src/client`, needs .NET 10) -- expected: no diff.
- `npm run check` (in `src/client`) -- expected: pass (the `company-profile-form.scss` budget warning is known); last run: 114 files, 2211 tests.
