---
title: '4.14-T1 Add an Estimate from the Estimates list, with Choose job (tests, then build)'
type: 'feature'
created: '2026-12-08'
status: 'done'
route: 'dispatch'
baseline_commit: 'a22d43a8d68e9044ced4d8491ce60fb90154ea5e'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story14/design-note-add-an-estimate-from-the-estimates-list.md'
  - '{project-root}/.claude/rules/client.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Add estimate on the Estimates tab is a "Coming soon" stub; the Provider must find the Job first. The Estimates & Invoices header also differs from the other More screens.

**Approach:** Build the approved Design Note (sections 2 and 4.2–4.4) in two steps: **B** failing tests (server and client, with compiling stubs), then **C** the build. Layouts `layouts/estimate-from-list/` are the visual reference.

## Boundaries & Constraints

**Always:**
- Server: `JobListItem`/`JobListItemResponse` get a required `HasEstimate` (`job.Estimate != null` in the same single query, inside isolation). Regenerate `openapi.json` and the client. No new endpoint; `POST /api/jobs/{jobId}/estimates` stays the authority.
- `canAddEstimate(status: JobStatus, hasEstimate: boolean)` in `shared/estimates/estimate-rules.ts`; Job screen and the form's `awayTargetOf` pass `!!job.estimate`.
- Add estimate: reads `JobsClient.listJobs` (via `EstimatesListService.jobs()`), one read per tap (`checking`). None → `ConfirmDialog` `closable`: "No jobs without an estimate or an invoice." / "Create a new job first." / **OK**; OK, ✕, Esc, scrim close it. Failure → danger `app-banner` above the search: "Couldn't load your jobs. Check your signal and try again." + Try again (re-runs Add estimate, `busy` while checking), scrolled to and focused; gone after a read that works. Some → navigate to `/more/estimates-and-invoices/new-estimate` with `returnStateOf({ label: 'Estimates', url: <list URL with ?q=> })`.
- Route in `provider-routes.ts` before `more`: title "New estimate", `data: { fullScreen: true, fromList: true }`, lazy `EstimateFormPage`.
- Form in list mode: "‹ Estimates" back (to origin, default the list), **Job \*** field button above the sheet ("Choose job" / chosen title, ›, `aria-haspopup="dialog"`), profile-only read, For card text "Customer's data appears after Job is chosen." (`EstimateSheet` optional `emptyCustomerText`), Save needs a Job and ≥1 item, `dirty` counts a chosen Job, Save → `create(chosenId)` → `backTo(origin.url)`. `409 estimate.already_exists` or `400 job.locked|job.completed_locked|job.invoiced` → Job cleared, sheet reopened (fresh read), items kept, toast "That job can't take an estimate any more. Choose another job." The Tax & Time zone trip keeps the chosen Job with the items.
- `ChooseJob` (`features/estimates/choose-job/`) on shared `Sheet` "Choose job": reads on each opening; label "Search jobs", hint "Job, customer or address", ✕ clear; Active + `!hasEstimate` only, server order; every word (`fold`) in title + name + address; no match → "No jobs found for '{text}'." + "Jobs that already have an estimate or an invoice aren't shown."; cards as layouts (title, name, address if any, "Next visit MM/DD/YYYY · purpose" if any); `chosen`, `closed`, `requestClose()`; loading and centred error with Try again. Pure `job-choice.ts`.
- Estimates & Invoices header = shell default (no `setBack`, no `setBell(false)`).
- The frozen behaviour of the Job's own form (`/jobs/:jobId/estimates/new`, edit) is unchanged. Step B tests fail on assertions, never on compile; step C passes them unchanged.

**Never:** server rule `canAddEstimate`, `hasInvoice` (Epic 5), Add job from this flow, new packages, a feature importing another feature, commits, real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Job takes an estimate | Active, no Estimate | `hasEstimate` false, listed in Choose job | N/A |
| Has an Estimate | any Estimate status | `hasEstimate` true, not listed | N/A |
| Draft deleted | after DELETE | `hasEstimate` false again | N/A |
| Other Provider | their Jobs/Estimates | never shown, never counted | N/A |
| Search | "duct dana" / "faucet" | match any order / no-match lines | N/A |
| Taken meanwhile | Save → 409/400 codes | Job cleared, sheet reopens, items stay | toast |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Application/Jobs/ListJobs/JobListItem.cs` -- add last param `bool HasEstimate` + `<param>`; keep id-only `PrintMembers` (`ListJobsQueryHandlerTests.cs:94`).
- `src/server/ServiceProvider.Infrastructure/Persistence/JobListReader.cs:45-61` -- `job.Estimate != null` in the `select`; stays one command with OUTER APPLY (test at line 240).
- `src/server/ServiceProvider.Api/Dto/JobListResponse.cs` -- `HasEstimate` + one-line `<param>` (see `HomeResponse.HasJobs`), `From`.
- Server tests: `JobListReaderTests.cs` (helpers `SeedProviderAsync`, `SaveJobAsync`, `ListAsync`; Estimate seeding as `EstimateRepositoryTests.cs:536-546`); `JobsControllerTests.List.cs` (`ListItemPropertyNames` add `"hasEstimate"`; `CreateEstimateAsync`, delete `?version=0` as `EstimateEditDelete.cs:330`); constructor calls in `JobListResponseTests.cs:26,66`, `ListJobsQueryHandlerTests.cs:49,60,92`.
- `src/client/src/app/shared/estimates/estimate-rules.ts` + spec -- new signature; callers `job-page.ts:207`/`job-page.html:92`, `estimate-form-page.ts:1076`.
- `features/estimates-and-invoices/estimates-and-invoices-page/*` -- `addEstimate()` (164), header lines 131-135, doc comment; `estimates-list.service.ts` add `jobs()`; spec lines 175-193 (header) and 454-463 (stub) change.
- `layout/provider-shell/provider-routes.ts` (+ `provider-routes.spec.ts:76-81` path list).
- `features/estimates/estimate-form-page/estimate-form-page.ts` -- `jobId` (226) becomes a computed of route or chosen Job; `data` (313-330), `view` (364), `dirty` (405), `canSave` (412), `OverlayHistory` `isOpen` (420), header (436), `restoreDraft` (474), `goToSettings`, `save` (716), `onSaveFailed` (~846), `openExisting`, `leave`. Model for the sheet: Item picker wiring (`viewChild`, `history.enter/leave`, `requestClose`).
- `features/estimates/estimate-draft.service.ts` -- draft keeps the chosen Job; in list mode found by its history mark.
- `features/estimates/estimate-sheet/estimate-sheet.ts` -- `emptyCustomerText`; `estimate-views.ts` -- messages.
- `shared/items/item-picker/` -- Sheet pattern; `shared/formatting/fold.ts`, `date.ts formatDate`.
- `features/jobs/jobs.testing.ts:13`, `job-groups.spec.ts:14` -- add `hasEstimate: false`.
- `features/more/more-page/more-page.spec.ts:113` -- `button[aria-label="Back"]`.

## Tasks & Acceptance

**Execution (step B, tests + stubs):**
- [x] Server: `HasEstimate` param/property defaulting via stub (`false`), tests per the note's 4.2 table -- fail on assertions.
- [x] Client: regenerate client; stubs (`job-choice.ts`, `choose-job/`, `choose-job-card/`, `jobs()`, route, `emptyCustomerText`); specs per the note's 4.2 table -- fail on assertions.

**Execution (step C, build):**
- [x] Server projection and DTO.
- [x] Client: rule, tab (dialog, banner, navigation, header), route, `ChooseJob` + card, form list mode, draft.

**Acceptance Criteria:**
- Given step B, then every new or changed test compiles and fails on an assertion, and every other test passes.
- Given step C, when the checks run, then format, lint, all tests and builds pass with the step B tests unchanged.
- Given 200% text at 360 px, then the form and the sheet match the large-text layouts with nothing cut.

## Implementation Notes

- Steps B and C ran in one pass with no commits, so there was no separate red run; the implementation agent checked that the new tests fail on assertions by removing two behaviours (the taken-Job toast, keeping the Job in the draft): five form tests then failed on assertions.
- Draft: `keepChosen`/`takeChosen` beside `keep`/`take`; the two kinds never meet. Choose job reads through `EstimateService.jobs()` (inside `features/estimates`), the tab through `EstimatesListService.jobs()`.
- With no Job at all, the sheet says "No jobs without an estimate or an invoice." / "Create a new job first." and hides the search. Reload on the conflict banner from the list reads the profile only (Save still checks the Job).
- Added after the dispatch: a `404` on Save from the list (the chosen Job deleted meanwhile) is handled as a taken Job (clear, reopen, toast), since "Try again" could never work; one more case in the parameterised form test. `choose-job-card.spec.ts` added (the note's 4.2 table). The card joins the date and " ·" with a no-break space (`choose_job_large_text_360`).
- The route uses `loadComponent` in `provider-routes.ts`, as the note decided (risk 5); `client.md` speaks of `loadChildren` only.
- The style-size warnings of `estimate-sheet.scss` and `estimates-and-invoices-page.scss` were already over 5 kB before this task.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence / route |
|---|-------|---------|---------|------------------|
| 1 | blind | Add estimate reads the Jobs, then Choose job reads them again (extra read and tap) | low | Real, and it is the approved design (note decision C1: the tab checks, the sheet reads on each opening so a taken Job is gone). Rejected: changing it changes the intent. |
| 2 | blind | No timeout on the Add estimate read; a stalled request ignores taps | low | Real on a stalled link, as every read in the app (no client timeouts anywhere). Rejected: rare; a fix adds a timeout path. |
| 3 | blind | Add estimate shows no visible busy state | low | Real, `aria-busy` only; the read is one small request. Rejected: rare, a fix adds a spinner state. |
| 4 | blind | "No jobs…" wording written in two features | low | Real (tab dialog and ChooseJob's no-Job state); features can't share without `shared/`. Rejected: low, the fix adds a shared constant. |
| 5 | blind | Messages not through `ERROR_MESSAGES` | false | `ERROR_MESSAGES` maps API codes; screen texts follow the existing `ESTIMATE_LOAD_ERROR_MESSAGE` pattern in `estimate-views.ts`. |
| 6 | blind | `ChooseJob.load()` uses `subscribe()` | low | Works and unsubscribes on destroy; same as the tab's read. Rejected: style only. |
| 7 | blind | `CHOOSE_JOB_HINT` comment says it is used for no Job too | low | Real: the no-Job state uses "Create a new job first.". Patch (comment). |
| 8 | blind | Draft uses an optional `chosen` and `jobId: ''` instead of a union | low | Works; tests prove the two kinds never meet. Rejected: no named failure. |
| 9 | blind | No test for a list draft with no Job over the Tax trip | false | The Tax trip starts only from "Set up tax rate" after Save, and Save needs a Job (`canSave`), so that draft can't be made. |
| 10 | blind | Reopened Choose job doesn't mark the chosen Job | low | Real; not in the note or layouts. Rejected: adds state for a rare check. |
| 11 | blind | Job field's accessible name lacks "required" (asterisk is `aria-hidden`) | low | Real: note 4.1 says "Job, required, Choose job". Patch (hidden "required" text while no Job is chosen). |
| 12 | blind | Stale "Red by design until the build (step C)." in the tab spec header | low | Real (line 41). Patch (delete). |
| 13 | blind, verification-gap | `.claude/rules/client.md` describes the old Add estimate, rule and sheet slot, lacks the new files | low | Real. Defer: agent-context file; done in flow step 6 (Tech Stack and Project Structure). |
| 14 | blind | Lengthened comment in `JobListReader.cs` not re-wrapped | low | Real. Patch (re-wrap). |
| 15 | blind | `appEstimateTitleEnd` slot now unused | low | Real, unused before this change too; its doc no longer promises Choose job. Rejected: harmless, pre-existing. |
| 16 | blind, edge-case | Invoiced Job listed, refused with a generic toast, can reappear | false | `NoJobInvoiceReader` answers false until Epic 5, so `job.invoiced` can't be returned today; Epic 5 adds `hasInvoice` (note risk 3). |
| 17 | edge-case | `navigateByUrl` rejection (chunk load) unhandled | low | Real in theory; production caches the app's chunks (service worker), and no other navigation in the app handles it. Rejected. |
| 18 | edge-case | Switching to Invoices during the read still opens the form | low | Real but needs a tab switch within one request; the Provider asked for Add estimate. Rejected: adds a branch. |
| 19 | edge-case | My Items read in flight + refused Save opens both sheets | low | Real only with Choose items then Save inside one read. Rejected: rare, adds a guard. |
| 20 | verification-gap | `hasEstimate` tested with Draft (and Job-canceled) Estimates only | medium | Pre-verified; `Job.Cancel` cancels the Estimate (Canceled covered), Approved and Not approved are not. Patch (test). |
| 21 | verification-gap | After the Tax trip, the return URL (with `?q=`) is never checked | medium | Pre-verified. Patch (extend the test: Save after Back lands on `ORIGIN_URL`). |
| 22 | verification-gap | Job field guard while saving untested | low | Pre-verified; filed as defer. Defer. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: pass (the local `appsettings.json` redaction test is environment-only).
- `cd src/client && npm run api:generate && npm run check` -- expected: pass.
