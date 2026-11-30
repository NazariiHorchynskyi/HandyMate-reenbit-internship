---
title: '3.4-T1b Tests: Job screen'
type: 'feature'
created: '2026-11-27'
status: 'done'
baseline_commit: '795b34c3442c3400f64f2a7ea772b49220733be1'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story4/design-note-job-screen-tests.md'
  - '{project-root}/docs/design/epic3/story4/design-note-job-screen-layouts.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 3.4 needs the Job screen (`/jobs/:id`: header, loading, error and not found states, Job card, Customer part, Visits part), and 3.4-T1c needs failing tests to build it against (issue #230).

**Approach:** Add empty stubs and failing Vitest component tests, as the approved design note says, trimmed by the developer to about 25 tests (similar tests merged into loops; see Design Notes). Nothing is built; every new test compiles and fails, except the header test "without them the header is as before".

## Boundaries & Constraints

**Always:**
- Layouts of 3.4-T1a over older documents. Decisions of the design note: header service gets `back` (`{ label, url }`) and `menu` (`{ label, run }`) (A1); Job statuses come from the real generated client of 3.5, no casts (B1); the page spec uses the real parts (C1); the status chip is found by its word after "Created …" (D1).
- "‹ Jobs" always opens `/jobs`. **…** (name "More actions") only for a loaded Active or Canceled Job; never while loading, in error, not found, or Completed. The page clears what it gave the header on leaving.
- Load error ("Couldn't load. Check your signal and try again." + **Try again**) for no connection and `500`; `404` with a problem body and with an empty body: "This job no longer exists." + "Back to jobs" to `/jobs`. Skeleton after 300 ms only.
- **Add visit** is there for an Active Job and hidden for a Completed or Canceled Job (their Visits still show).
- Find elements by role, accessible name and visible text only; Visits are found by Purpose; "now" is `VISIT_NOW` = Wed 2026-11-25 09:00; invented data, no real names.
- Phone `(555) 234-5678`, link `tel:+15552345678`; name, email and address are plain text.

**Never:**
- No behaviour built: stubs have empty templates and a doc comment "Stub for 3.4-T1b; 3.4-T1c builds it"; `ScreenHeader` does not draw `back` and `menu` yet.
- Don't test colours, line clamp, 200% text or the chip's look (jsdom); no tests for Estimate, Invoice, Expenses or Profit parts, a Canceled banner, or Add visit below the list and hidden at 5 (`visits-part.spec.ts` covers the last); don't pin the Visit card's look or the **…** menu content.
- Don't change existing tests except the two `JobResponse` builders (`canceledOn`, `paidOn`: `undefined`).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Active Job | `/jobs/{id}`, 2 Visits out of order | Job card, Customer, Visits by date then start; **…**, **Add visit** | — |
| Completed | status Completed | no **…**, no **Add visit**, Visits shown | — |
| No phone / address | `phone`, `address` undefined | no phone line, no `tel:` link, no address line | — |
| Server error | `500` or no connection | error banner, **Try again** reads again | no part shown |
| Missing Job | `404` (problem body or empty) | "This job no longer exists.", "Back to jobs" | no part, no **…** |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/jobs/jobs.routes.ts` -- add `{ path: ':id', title: 'Job', component: JobPage }` after the `''` route (lazy `JOBS_ROUTES` at `/jobs`, tab data is in `provider-routes.ts`).
- `src/client/src/app/features/jobs/job.service.ts` -- add `get(id): Observable<JobResponse>` (stub: throws "not built"; `JobsClient.getJob` exists). Tests give the page `{ provide: JobService, useValue }`.
- `src/client/src/app/layout/provider-shell/screen-header/screen-header.service.ts` (+ `screen-header.ts`) -- add signals `back`, `menu` and setters; `clear()` clears them too. Existing `set(title, action)` and `HEADER_ACTION_ID` stay. `ScreenHeader` draws ← Back from `tabUrl`; the stub does not draw the new values.
- `src/client/src/app/layout/provider-shell/screen-header/screen-header.spec.ts` -- add 4 tests; pattern: `Host`, `open(url)`, `harness`, `bell()`, `back()` helpers.
- `src/client/src/app/features/customers/customer-page/customer-page.ts` + `.spec.ts` -- the pattern to copy: `rxResource`, `screenStateOf`, `ScreenState`, header `set` and `clear` in `effect`/`onDestroy`, `isNotFound` (problem body or `SwaggerException` 404); the spec's busy, 300 ms skeleton (`vi.useFakeTimers`), error and 404 tests.
- `src/client/src/app/shared/ui/screen-state/screen-state.ts` -- `aria-busy`, `.skeleton`, error banner with **Try again**.
- `src/client/src/app/features/jobs/visits-part/visits-part.ts`, `visit-card/visit-card.ts`, `visit-view.ts`, `visit-now.ts`, `jobs.testing.ts` -- real Visits part (input `readOnly`, `opened`), `VISIT_NOW` token, helpers `text`, `accessibleName`; `VisitResponse` maps to `VisitView`/`CreateVisitRequest` (no id).
- `src/client/src/app/features/jobs/new-job-page/new-job-page-real-children.spec.ts`, `visits-part.spec.ts` -- patterns for real-children specs and the test host.
- `src/client/src/app/features/jobs/job.service.spec.ts`, `new-job-page/new-job-page.spec.ts` -- the two `JobResponse` builders already carry `canceledOn: undefined`, `paidOn: undefined` as uncommitted edits: keep them (decision B1).
- `src/client/src/app/api/generated/api-client.ts` -- `JobResponse`, `JobStatus`, `JobCustomerResponse` (`phone` is 10 digits), `VisitResponse`; never edit.

## Tasks & Acceptance

**Execution:**
- [x] `jobs/job-page/job-page.ts` -- stub `JobPage` (empty template, doc comment) -- routed screen
- [x] `jobs/job-card/job-card.ts` -- stub `JobCard`: inputs `description`, `createdOn`, `status`
- [x] `jobs/job-customer-part/job-customer-part.ts` -- stub `JobCustomerPart`: inputs `customer` (`JobCustomerResponse`), `address`
- [x] `jobs/jobs.routes.ts`, `jobs/job.service.ts` -- the `:id` route titled "Job"; `get(id)` that throws "not built"
- [x] `screen-header.service.ts` -- `back` and `menu` values and setters (decision A1)
- [x] `job-page/job-page.spec.ts` -- 11 tests: opening (id read once, title "Job"); header ("‹ Jobs" to `/jobs`; **…** for Active and Canceled by loop, none for Completed; cleared on leaving); loading (busy, 300 ms skeleton, no **…**); error (`500` and no connection by loop, **Try again** reads again, no **…**); not found (both `404` bodies by loop, no **…**); order of the parts with the Job's own address and **Add visit** for an Active Job; Visits by date then start time; Completed and Canceled hide **Add visit** but show Visits
- [x] `job-card/job-card.spec.ts` -- 3 tests (whole 100-character description with no clamp style; "Created" date from `createdOn` incl. `2026-01-05`; status word after "Created …" for each status by loop, one chip); `job-customer-part/job-customer-part.spec.ts` -- 3 tests (name, email, address shown; phone `(555) 234-5678` as `tel:+15552345678`; no phone and no address leave no line and no link; name, email and address are plain text)
- [x] `screen-header.spec.ts` -- 4 tests: `back` shows "‹ Jobs" in place of ← Back and opens its URL; `menu` shows **…** in place of the bell and a tap runs it; without them the header is as before

**Acceptance Criteria:**
- Given the new specs, when `npx tsc -p tsconfig.spec.json --noEmit` runs, then it passes.
- Given the new specs, when they run, then every new test fails except "without them the header is as before".
- Given the existing specs, when `npm test` runs, then every test outside the new tests still passes.
- Given `npm run lint` and `npm run format:check`, then both pass.

## Implementation Notes

- 21 new tests: Job screen 11, Job card 3, Customer part 3, header 4 (fewer than the 25 planned: the tests merged by loops came out as 11 and 3 + 3). 20 fail on assertions (no timeouts or errors from the test setup); 1 passes at once, as planned: "without them is the header as before" (`screen-header.spec.ts`). The other 2229 tests pass except the 55 of 3.3-T2b (Visit card, sheet, part and New Job with real Visits), which stay red until 3.3-T2c.
- To prove the new tests can pass, a throwaway `JobPage`, `JobCard`, `JobCustomerPart`, `JobService.get` and header drawing were written, and the new specs run against them: 29 of 31 passed. The 2 that did not need the real Visits part of 3.3-T2c (sorting, `readOnly` hiding Add visit). The throwaway code was removed.
- `jobs.routes.ts` loads `JobPage` with `loadComponent`. The page spec uses the real `JOBS_ROUTES` with the Jobs list replaced by a placeholder, so the route title "Job" is the real one. "‹ Jobs" and **…** are found by accessible name (an `a` or `button` named "Jobs"; a button named "More actions"); the tests pin no tag.
- The 2 `JobResponse` builders in `job.service.spec.ts` and `new-job-page.spec.ts` keep `canceledOn` and `paidOn` (decision B1).
- Matrix audit: every row has a test (Active, Completed, No phone or address, Server error, Missing Job); they fail by design until 3.4-T1c.
- After review (27 Nov): the line-clamp CSS assertions were removed (jsdom cannot see them; the design note's "no line clamp" stays for the manual check), "gone" checks use accessible names, "‹ Jobs" matches with a visible mark, leaving while loading is tested. Tests still use `.skeleton` and `aria-busy` of the shared `ScreenState`, and `h1` for the title, so "no tag pinned" holds for the header controls only.
- Check results: type check, lint, `format:check` pass; 21 new tests, 20 fail and 1 passes.

## Spec Change Log

## Review Triage Log

| # | Layer | Location | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap + blind + edge | job-card.spec.ts line clamp assertion | medium | `-webkit-line-clamp` and `text-overflow` are dropped by jsdom, so `['', 'none']` always matches; the test claimed more than it checks. | patch (CSS assertions removed, test renamed; the clamp stays for the manual check) |
| 2 | edge | job-page.spec.ts `button.back`, `button.bell` | medium | A renamed class makes the "gone" assertions pass vacuously; replaced by accessible names "Back" and "Notifications". `.skeleton` and `aria-busy` stay: they are the shared `ScreenState` contract, as in the Customer card spec. | patch |
| 3 | edge | job-page.spec.ts, screen-header.spec.ts "‹ Jobs" name | low | A visible "‹" in the name would not match "Jobs", so correct code could fail; the match now ignores a leading mark. | patch |
| 4 | edge | job-page.spec.ts clear on leaving | low | Only a loaded page was left; leaving while loading is the common case. Added to the test. | patch |
| 5 | edge | job-page.spec.ts Active Job with `canceledOn` | low | Impossible state in the loop; one-line fix. | patch |
| 6 | blind + edge | job.service.ts `get` throws synchronously | low | The stub is replaced in 3.4-T1c and the design note says it throws; the empty page never calls it. | reject |
| 7 | blind + verification-gap | no `get` test in job.service.spec.ts | low | The design note's test list does not include it; `get` is one call to `getJob`. Adding a test is more than a direct fix. | reject |
| 8 | blind + edge | Created date and time zone | false | `formatDate` of a `yyyy-MM-dd` string never uses `Date` (`parseDateParts`). | reject |
| 9 | blind | `canceledOn` and `paidOn` shown nowhere | false | Intended: the design note's question for the BA; the card shows neither. | reject |
| 10 | blind | duplicated `JobResponse` builders | low | Same finding was rejected in 3.3-T2b; a shared file adds surface for a small gain. | reject |
| 11 | blind + edge | red specs not gated; spec criterion says all other tests pass | false | Red by design (risk 1 of the design note); the 55 earlier reds are named in Implementation Notes. The fix would edit this spec. | reject |
| 12 | blind + edge | missing: `/jobs/a` to `/jobs/b`, zero Visits, no email, failed second retry, tied Visits | low | No link from a Job to another Job in this story; a Job has 1 to 5 Visits and a required email; the Visits part spec covers ties; each is a new test, not a direct fix. | reject |
| 13 | blind + edge | header precedence of `set` and `menu`, `back` on a tab screen, `clear()` order | low | The Job page never gives both; the router destroys the old page before the new one is made. | reject |
| 14 | blind | comments with task names, fixtures with `it.each`, API shape of the header service | low | Same style as existing specs; `it.each` would add lines. | reject |
| 15 | blind | comment says Visits tests wait for 3.3-T2c | false | `VisitCard` and the part's sorting and `readOnly` are 3.3-T2b stubs; the throwaway page run showed those two tests fail on them. | reject |

## Design Notes

- The tests are red by design until 3.4-T1c and 3.3-T2c (the Visits tests need the real Visit card and `VisitsPart`); the PR must not reach a long-lived branch alone.
- Developer's decision (27 Nov): the design note's list of about 40 tests is trimmed to about 25 (13 page, 4 card, 4 Customer part, 4 header). Dropped: Estimate–Profit absent (3.4-T2b replaces it), Canceled has no banner, Add visit below the list and hidden at 5 (covered in `visits-part.spec.ts`). Merged by loop: statuses, `404` bodies, error causes, title with opening. The design note keeps the full list; this difference goes to Implementation Notes.
- Two Visit cards exist in the documents (24 Nov and 25 Nov); the tests do not check the card's look, so they hold for either.

## Verification

**Commands:**
- `cd src/client && npx tsc -p tsconfig.spec.json --noEmit` -- expected: no errors.
- `cd src/client && npx ng test --watch=false` -- expected: only the new tests fail.
- `cd src/client && npm run lint && npm run format:check` -- expected: pass.
