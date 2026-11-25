---
title: '3.1-T2b Failing tests and stubs for the Add job button and the New Job form'
type: 'feature'
created: '2026-11-24'
status: 'done'
baseline_commit: '8dd57708aa1042ab9bb2c0191e0dc229fcfc56ab'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story1/design-note-add-job-button-and-new-job-form-tests.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Add job (an item of the bottom bar) and the New Job form at `/jobs/new` have no code. 3.1-T2c needs failing Vitest component tests that describe them, and stubs that fix their contract, before it starts.

**Approach:** Add compiling, empty stubs, then write the 29 tests of the design note (sections 1 and 4) in the commits it lists. Find everything by role, accessible name and visible text. Add job lives in the bottom bar, not on the Jobs screen (the developer chose the 24 Nov document over the issue).

## Boundaries & Constraints

**Always:**
- Stubs (`src/client`) carry the doc comment "Stub for 3.1-T2b; 3.1-T2c builds it" and have no markup, styles or logic: the `new` route (title "New Job") and `NewJobPage` in `features/jobs/`, empty `CustomerRow` and `VisitsPart`, and `JobService` (`providedIn: 'root'`, `create(body): Observable<…>`) with hand-written request and answer types: Customer id, Address, Job description, Visits (date, start time, end time, Purpose). A doc comment records the assumption on the Visit's date and time fields.
- The Choose customer screen (3.2) and the Add visit sheet (3.3) exist only as stubs inside the specs. Visits from the stubbed sheet are listed by date and start time. The Visit sheet replaces the New Job sheet, which stays mounted.
- Every new test compiles and fails. A check for an absence only sits in a test that also expects something present.
- Tests use a real router and stub `JobService`; they assert the screen, the stub's calls and the navigation. Error texts are the proposals "Choose a customer.", "Add a Job description.", "Add at least one visit.", "Use up to 100 characters."; the failure banner is `SAVE_NETWORK_ERROR_MESSAGE`.
- Limit of 5 Visits and at least one required; the Customer's phone is optional; Back acts as ✕ (no Back test is written).
- Commits end "(3.1-T2b)": stubs, bar, layout and Customer, Address and description, Visits, Save and Close. Stage only `src/` and this spec; never `.claude/`; don't push.

**Never:**
- Build any part of the bar item, the form or the service in the stubs, or send a request from `JobService`.
- Use `JobsClient`, the generated client or `main-nav` changes; touch `jobs-page.spec.ts` (its last test already proves the Jobs screen has no button), the layouts, `epics.md` or UX documents.
- Find elements by CSS class, child tags, colour or size (only the router outlet or a host tag to see that something is gone).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Valid Save | Customer, Address, " desc ", 1 Visit | `create` once with Customer id, Address, "desc", Visits; `/jobs/{id}`; no toast | N/A |
| Empty Save | empty form | 3 errors; focus on Customer; `create` not called | N/A |
| Save fails | no signal | "Couldn't save…" + Try again; all values kept; Try again calls `create` again | N/A |
| Close | unchanged / changed | closes to Jobs / "Discard changes?"; Keep editing keeps values; Discard goes back, no call | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/jobs.routes.ts` -- has only `''` → `JobsPage`; add `new` (title "New Job") → `NewJobPage` stub.
- `src/client/src/app/features/jobs/new-job-page/new-job-page.ts`, `customer-row/customer-row.ts`, `visits-part/visits-part.ts`, `src/client/src/app/features/jobs/job.service.ts` -- new stubs (selectors `app-new-job-page`, `app-customer-row`, `app-visits-part`; OnPush).
- `src/client/src/app/layout/provider-shell/main-nav/main-nav.ts` and `main-nav.spec.ts` -- the bar renders `tabs()` as links; spec uses `provideRouter` and a tab list. Add job tests go here (the bar between Jobs and Customers) and in `provider-shell.spec.ts` (tabs Jobs, Customers, More; a tap opens `/jobs/new`). The existing test "shows the navigation with the Jobs, Customers and More tabs" counts links and will need an update in 3.1-T2c if Add job is a link; leave it.
- `src/client/src/app/layout/provider-shell/provider-routes.ts` -- tab order 1 Jobs, 2 Calendar (free), 3 Customers, 4 More. Not changed here.
- `src/client/src/app/shared/items/item-picker/item-picker.spec.ts` -- the role-based pattern to copy: stub caller component, `dialog()` by `aria-labelledby` text, helpers that throw clear errors, `settle()`.
- `src/client/src/app/shared/items/item-picker/item-picker.ts` -- shows a sheet replaced by a form while staying mounted (the Visit sheet pattern).
- `src/client/src/app/shared/ui/form-footer/form-footer.testing.ts` -- `discardDialog(root)`; footer Cancel, Save, "Discard changes?" with Keep editing and Discard. `shared/ui/sheet/sheet.ts` -- dialog named by its heading, ✕ `aria-label="Close"`.
- `src/client/src/app/shared/items/item-form/item-form.spec.ts` -- pattern for `Subject`/`throwError` answers, `SwaggerException` status 0, toast checks.
- `src/client/src/app/api/error-messages.ts` -- `SAVE_NETWORK_ERROR_MESSAGE` for the failure banner. `CustomerResponse` (id, name, email, phones[], addresses[].text) in `api/generated/api-client.ts` is the chosen Customer shape.

## Tasks & Acceptance

**Execution:**
- [x] (a) the four stubs and the route above -- compile and lint pass.
- [x] (b) `main-nav.spec.ts`, `provider-shell.spec.ts` -- 2 bar tests: Add job sits between Jobs and Customers with the three tabs unchanged; a tap opens `/jobs/new`.
- [x] (c) `new-job-page.spec.ts` (and a `new-job-page.testing.ts`-style helper file only if needed) -- Layout (4), Customer (4), Address (4), Job description (3).
- [x] (d) Visits (3) -- listed by date and start time; Add visit hidden after the 5th; the form is hidden while the Add visit sheet is open and returns with every value kept.
- [x] (e) Save (5) and Close (4) as in the note.

**Acceptance Criteria:**
- Given the stubs, when `npm run build`, `npm run lint` and `npm run format:check` run in `src/client`, then they pass.
- Given the 29 tests, when `npm test` runs, then all 29 fail and every other test passes.

## Implementation Notes

- Nothing is committed (the developer asked for no commits); the work is in the working tree.
- Added to `main-nav.spec.ts`, `provider-shell.spec.ts` and the new `new-job-page.spec.ts`: 29 tests, all red against the stubs (26 "No dialog named "New Job" is shown", 1 first layout test, 2 bar tests).
- The stand-ins for Choose customer and Add visit use the selectors `app-choose-customer` and `app-add-visit-sheet` with outputs `chosen`, `done` and `closed` (contract in the header of `new-job-page.spec.ts`).
- If 3.1-T2c makes Add job a link, the existing "shows the navigation with the Jobs, Customers and More tabs" test and the link-counting tests of `main-nav.spec.ts` need updating.
- After the server contract of 24 Nov: `job.service.ts` now has `CreateJobRequest` (`address: string | null`), `CreateVisitRequest` (`date` `yyyy-MM-dd`, `startTime` and `endTime` `HH:mm:ss`), `JobCustomerResponse`, `VisitResponse` and `JobResponse`, named as the generated client will name them; `create` returns `Observable<JobResponse>`. The spec's Visits use `HH:mm:ss` and show times as 12-hour; `formatTimeRange` now takes `HH:mm:ss` as well (the API sends it; seconds are checked and not shown), with tests in `time.spec.ts`. "Too long" texts stay literals until 3.1-T1b adds the error codes. The contract may still change.
- The Job Address keeps the Customer Address rules (letters, digits and `. , ' " & / ( ) ! - #`, up to 250; the client already has them as `ADDRESS_PATTERN` and `CUSTOMER_ADDRESS_MAX_LENGTH` in `customers/customer-validators.ts`). No test pins them here: the 29 of the note do not include one, so it is deferred.
- Proof that the tests can pass: a temporary real `NewJobPage` (Sheet, FormFooter, a textarea for the description) and a temporary Add job button in `main-nav.ts` made all 29 pass (106 of 106 in `features/jobs` and `layout/provider-shell`); it was then removed, and the 29 fail again. Two edits came out of it: the BOB trimming test checks the customer row before Save (the dialog is gone after it), and its "no too-long message" check was dropped, because it ran after the navigation and could not fail.
- The pasted line break check holds only for a `<textarea>` (jsdom strips newlines from an `<input type="text">` on `.value =`). The note says the field grows and wraps, so 3.1-T2c uses a textarea; with an `<input>` that test has to change.
- The Add visit sheet (3.3) owns turning the 12-hour time into `HH:mm:ss`; no test here converts it. Visit dates in the tests are in 2030.
- Each full `npm test` run showed one extra failure besides the 29: first `sign-up-page.spec.ts` "shows the layout…" (passes alone; deferred as flaky), then, after the review fixes, the known flaky `company-profile-draft.service.spec.ts` "keeps nothing in localStorage" (already in `deferred-work.md`).
- After the review fixes: `npm run format:check`, `npm run lint` and `npm run build` pass (only the known `company-profile-form.scss` budget warning); the 29 new tests fail for the expected reasons.

## Spec Change Log

## Review Triage Log

Three layers: Blind Hunter (floor 6, 14 findings), Edge Case Hunter (17 + 3 claims) and Verification Gap (4 + 3 other).

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| `customersMade` assertion is circular; `expectNone` is weak (×3 layers) | medium | Only the stand-in writes the array, so it can never fail | patch: remove it |
| Add job bar test in `provider-shell.spec.ts` waits only `settle()` for a lazy route | medium | `new-job-page.spec.ts` needs `waitFor` for the same navigation | patch: `waitFor` |
| Visits order test: date order equals time order (×2) | medium | Sorting by start time alone passes | patch: later date, earlier time |
| Only 101 characters tested, not the 100 boundary (×3) | medium | `length >= 100` passes the 101 test | patch: 100 characters padded with spaces in the trimming test |
| "Keeps a filled Address" only tested with a typed Address (×2) | medium | A refill-unless-typed build passes | patch: auto-filled, untouched, then change Customer |
| Enter test types the same value twice | low | Redundant `type` call | patch: delete it |
| Footer Cancel never tapped (×3) | low | A Cancel wired apart from ✕ passes | patch: Keep editing test opens the dialog with Cancel |
| Missing blank line before the new `it` in `main-nav.spec.ts` | low | Style only | patch |
| No test for a double tap on Save, a pending state, or a server error (×3) | medium | `create` always answers at once | defer: needs tests beyond the fixed 29 |
| No test for a sheet closed without choosing, a message cleared after a fix, focus on other parts, several phones, a Customer without email (×3); Bob then Ann undefined | low | Beyond the 29 in the note; the Bob then Ann rule is not in the note | defer |
| Stand-ins clash with the real components when 3.2 and 3.3 land | maybe-false (medium if true) | NG0300 appears only once those components exist | defer |
| Sign-up layout test failed once in the full run | maybe-false (medium if true) | Passes alone (62 of 62); no sign-up file touched | defer |
| Enter test requires `preventDefault` | false | jsdom does not insert the line break, so the cancelled keydown is the only observable proof of "Enter adds no line break" | reject |
| Request checked with one Visit only | low | The matrix row says 1 Visit; a build that sends only the first of several is unlikely | reject |
| Stubs: blank routable page, `create` returns `EMPTY`, dead `CustomerRow` and `VisitsPart` | false | The note asks for empty stubs; the branch is red until 3.1-T2c and not deployed | reject |
| Hand-written API types bypass NSwag (×1) | false | Design note 4.1, option A, chosen on purpose | reject |
| Task labels in comments and the spec | false | `CLAUDE.md` bans only P-00 style ids in design notes; the code base uses task ids in comments | reject |
| Cancel and ✕ named differently, no stated link | false | The shared footer routes both to `requestClose` | reject |
| `waitFor` instead of `vi.waitFor`; `THREE_TABS` duplicates `TABS`; no `aria-current` on Add job | low | Cosmetic or unlikely, and the fix adds code | reject |
| Opening `/jobs/new` directly then Close | low | The note leaves it to 3.1-T2c (risk 3) | reject |
| Existing `main-nav.spec.ts` link-counting tests also break if Add job is a link | medium | True, but the fix is a note in this spec | reject (fix edits the spec); see Implementation Notes |
| Stand-in selectors and output names (`chosen`, `done`, `closed`) are a hidden contract | low | Written at the top of the spec file | reject |

## Verification

**Commands:**
- `npm run build`, `npm run lint`, `npm run format:check` (in `src/client`) -- expected: no errors (the existing `company-profile-form.scss` budget warning is known).
- `npx ng test --watch=false --include src/app/features/jobs --include src/app/layout/provider-shell` -- expected: only the 29 new tests fail.
- `npm test` -- expected: only the 29 new tests fail.
