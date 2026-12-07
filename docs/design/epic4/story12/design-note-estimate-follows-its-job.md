# Design Note: 4.12-T1. The Estimate follows its Job: cancel, back to Active, delete
**Task:** [4.12-T1 Estimate follows its Job: cancel, back to Active, delete](https://github.com/Reenbit/camp-2026-mmartsinko/issues/417) (Story 4.12: "Estimate canceled with its Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-07

## 1. What this touches
The Job's status actions and its delete carry the Job's Estimate along: Cancel job cancels it, Move to Active brings it back to Draft with the answer cleared, Complete leaves it as it is, and Delete job removes a Draft with its Line items. Most of this was built by 3.5, 3.6, 4.1-T1, 4.6-T1 and 4.8-T1, so this task maps the card to the code, fills the test gaps the map finds, and gathers the status cascade on the Job side into one method that Epic 5 extends with the Invoice. Server and a client check, tests first.

**Base branch:** `origin/feature/4.8-customer-approves-the-estimate` (contains `43aa8e79`, the 4.8-T1 review fixes); not 4.10-T1.

**Decided before this note (they win over the card's words):**
1. **The link after Cancel and Move to Active** (the card's Open 1 and its "token and `linkExpiresAt` unchanged" are older): Cancel stops the link at once (`LinkExpiresAt` cleared, the token kept), and after Move to Active the link stays stopped until the Provider presses Generate link, which gives the same token for a new 7 days (the BA, 4 Dec; built in 4.6-T1; in `epics.md` since 7 Dec, OQ-66 closed). The tests check: the token unchanged, `linkExpiresAt` null after Cancel and after Move to Active; the public `GET` after Move to Active is `404 estimate.link_expired`; after Generate link the Customer's page can be answered again.
2. **The Canceled label** is red (the BA, 4 Dec; built in 4.6-T2).
3. **The … menu** stays as Story 3.6 built it; only check that Delete job is hidden when `canBeDeleted` is false. No redesign.

**The map of the card to the code** (✔ done, ◐ partly, ✘ missing):

| Card point | State | Where | Covered by |
| --- | --- | --- | --- |
| Cancel job cancels the Estimate in any status, in the same save | ✔ code, ◐ tests | `Job.Cancel` → `Estimate.Cancel`; `JobRepository.FindAsync` loads the Estimate, one save | Domain `JobEstimateStatusTests.Cancel_sets_the_Estimate_to_Canceled…` (Draft only); `EstimateTests.Answer.Cancel_keeps_the_answer…` (Approved and NotApproved, checks the answer, not the status); Infrastructure `EstimateRepositoryTests.Cancel_and_Move_to_Active_change_the_Estimate_in_the_same_save…`; Api `JobsControllerTests.Estimates.Cancel_and_Move_to_Active_change_the_Estimate_status…` (Draft only). **Gap:** Cancel of an Approved or NotApproved Estimate through the API. |
| A failure on the Estimate leaves the Job Active | ✔ | one `SaveChanges`; the Estimate's `Version` is a concurrency token | Infrastructure `EstimateRepositoryTests.Link.A_first_Generate_saved_between_the_load_and_the_save_of_a_Job_cancel_makes_the_cancel_lose` (Job version 0, Estimate Draft) |
| Move to Active: Canceled → Draft, answer cleared | ✔ code, ◐ tests | `Job.MoveToActive` → `Estimate.Reactivate` | Domain `EstimateTests.Answer.Cancel_keeps_the_answer_and_Move_to_Active_clears_it`. **Gap:** through the API, after a real answer from the link (`approvedOn`, `notApprovedOn`, `customerComment` null). |
| The link after Cancel and Move to Active (decision 1) | ✔ | `Estimate.Cancel`, `Reactivate`, `GenerateLink` | Domain `EstimateTests.Link` (four tests); Infrastructure `EstimateRepositoryTests.Link` (two); Api `JobsControllerTests.EstimateLink.A_working_link_stops_at_Cancel_stays_stopped…` (Provider side only). **Gap:** the Customer side through the real actions: 410 after Cancel, 404 `estimate.link_expired` after Move to Active, answerable again after Generate link (the public tests set the row by SQL). |
| Completed leaves the Estimate's status | ✔ code, ✘ test | `Job.Complete` doesn't touch the Estimate | none |
| Delete guard: no Estimate or a Draft → true; Approved, NotApproved, Canceled → false | ✔ | `JobRules.CanBeDeleted`, `Job.GuardDelete`, `JobRepository.GetAsync` | Domain `JobRulesTests.An_Active_Job_can_be_deleted_only_with_no_Estimate_or_a_Draft_one`; Infrastructure `EstimateRepositoryTests` (two reads); Api `JobsControllerTests.EditDelete.Delete_of_a_Job_whose_Estimate_the_Customer_answered…` (`job.cannot_be_deleted`). A Canceled Estimate only exists on a Canceled Job, which answers `job.locked` first (`Delete_of_a_Canceled_or_Completed_Job…`). |
| `hasDraftDocuments` true with a Draft | ✔ | `JobRepository.GetAsync` | Infrastructure `The_read_of_a_Job_with_a_Draft_Estimate_says…`; Api `Delete_of_a_Job_with_a_Draft_Estimate_returns_204…` |
| Delete job removes the Draft and its Line items | ✔ | `JobRepository.Remove` (the Estimate's foreign key is Restrict, so removed on purpose; Line items are owned) | Infrastructure `Remove_and_save_delete_a_Job_with_its_Draft_Estimate_and_Line_items…`; Api `Delete_of_a_Job_with_a_Draft_Estimate_returns_204…` |
| Delete job: the old link shows "This link has expired." | ✔ code, ✘ test | the token goes with the row; the public read misses it → 404 `estimate.link_expired` | Api `JobsControllerTests.EstimateLink.Delete_after_Generate…` covers Delete *estimate* only. **Gap:** Delete *job*. |
| Delete job with `EstimateEvents` left by an answer before Move to Active | ✔ code, ✘ test | `FK_EstimateEvents_Estimates_EstimateId` is `ON DELETE CASCADE` | none. **Gap:** no test that such a Job can be deleted and the events go. |
| Versions: each cascade raises the Estimate's version | ✔ | `Estimate.Cancel`, `Reactivate` | Domain `JobEstimateStatusTests` (versions 1, 2); Api `JobsControllerTests.EstimateEditDelete.Cancel_then_move_to_Active_gives_the_Estimate_version_1_then_2…` |
| One method for the cascade on the Job side | ◐ | `Job.Cancel` and `Job.MoveToActive` each call the Estimate inline; the delete side is `JobRepository.Remove` | covered by the behaviour tests above |
| Client: the menu has no Delete job when `canBeDeleted` is false | ✔ | `JobMenu` | `job-menu.spec.ts` "for an Active Job that cannot be deleted has no Delete job"; `job-page-delete.spec.ts` "the menu of an Active Job has Edit, Delete job, Cancel job and Back to job; Delete job is left out…" |
| Client: the delete dialog text with `hasDraftDocuments` | ✔ | `jobDeleteText` | `job-delete-text.spec.ts`; `job-page-delete.spec.ts` "drafts only" |
| Client: the Estimate row shows Canceled after Cancel job and Draft after Move to Active, with no extra reload | ✔ code, ✘ test | `JobPage.sendAction` sets the Job from the answer, which has the `estimate` summary; `EstimatePart` reads it | none |

**Summary:** no behaviour is missing. What is left: one method for the status cascade on the Job side (◐), and tests for five gaps (✘ and the gaps marked in ◐).

## 2. Data flow
1. **Cancel job** (`POST /api/jobs/{id}/cancel`): the handler finds the Job with its Estimate (tracked), `Job.Cancel(today)` sets the Job Canceled and calls the one cascade method, which calls `Estimate.Cancel()` (status Canceled, `LinkExpiresAt` null, token and answer kept, `Version` + 1). One save; a lost race on either row changes neither. The answer is the Job read back with the `estimate` summary (Canceled), so the Job screen's Estimate row changes with no extra read. The Customer's page polls `/version` and gets `410 estimate.canceled`.
2. **Move to Active**: `Job.MoveToActive()` sets the Job Active and calls the cascade method, which calls `Estimate.Reactivate()` (Draft, `LinkExpiresAt` null, `ApprovedOn`, `NotApprovedOn`, `CustomerComment` null, `Version` + 1; the events stay). The public `GET` is `404 estimate.link_expired` until **Generate link** gives the same token for 7 days; then the Customer's page shows Reject and Approve again.
3. **Complete** (`Job.Complete`, Epic 8): the cascade method does nothing to the Estimate.
4. **Delete job**: `Job.GuardDelete()` (lock, then `CanBeDeleted`), then `JobRepository.Remove` removes the Draft Estimate (its Line items are owned and go with it; its events go by the database's `ON DELETE CASCADE`) and the Job with its Visits in one save. The old token is gone: the public `GET` and `/version` are `404 estimate.link_expired`.

## 3. Alternatives

### Where the status cascade lives on the Job side

#### Option A: Keep the two inline calls
- **Pros:**
  - No change to working code.
- **Cons:**
  - The card asks for one method; Epic 5 would add the Invoice in two (later three) places, and Complete has no visible "leaves the documents alone" step.

#### Option B: One private method in `Job`, called by Cancel, MoveToActive and Complete
`private void CarryStatusToDocuments()`: a `switch` on the new `Status`: Canceled → `Estimate?.Cancel()`, Active → `Estimate?.Reactivate()`, Completed → nothing. Epic 5 adds the Invoice in the same `switch`.
- **Pros:**
  - One place for the rule of FR20; Complete says in code that it leaves the documents; small, no change of behaviour, no contract change.
- **Cons:**
  - The delete side stays in `JobRepository.Remove` (it is persistence: removing rows), so there are two places, not one: the status cascade and the delete.

#### Option C: A domain service or domain events
- **Pros:**
  - Fully decoupled.
- **Cons:**
  - The project has no domain events; too big for two calls.

### How the delete side is extended by Epic 5

#### Option A: Keep `JobRepository.Remove`, with a comment that the Invoice goes there
- **Pros:**
  - Removing rows is the repository's job; `GuardDelete` already decides what may go.
- **Cons:**
  - The Domain doesn't list what a delete takes with it.

#### Option B: `Job.DraftDocuments` lists what goes; the repository removes each
- **Pros:**
  - The Domain says what goes.
- **Cons:**
  - A list of mixed types with one item today; more code for no behaviour.

### Tests for behaviour that already works
A new test that pins working behaviour passes at once: it cannot fail on an assertion or a stub without breaking the code on purpose.

#### Option A: Write the gap tests in commit (A); they pass at once, and the note says so
- **Pros:**
  - Honest: they are coverage, not a red step; the refactor in (B) is checked against them.
- **Cons:**
  - Commit (A) has no failing test, which differs from the usual tests-first flow.

#### Option B: Break the code in (A) to make them fail
- **Pros:**
  - A red step.
- **Cons:**
  - A false red: it tests the breakage, not the task.

## 4. Chosen approach and why
1. **Cascade: Option B, one private method `CarryStatusToDocuments` in `Job`.**  
   **Reason:** the card asks for one method that Epic 5 extends; a `switch` on the new status keeps the rule of FR20 in one place, makes Complete's "nothing" explicit, and changes no behaviour or contract.
2. **Delete side: Option A, `JobRepository.Remove` stays,** with its comment saying the Invoice goes there too (Epic 5).  
   **Reason:** `GuardDelete` already decides; removing rows is persistence.
3. **Gap tests: Option A.** Commit (A) has this note and the gap tests, which pass at once; commit (B) has the refactor and the docs. No stub is needed: `CarryStatusToDocuments` is private and checked through the behaviour tests.
4. **The tests, one per gap:**
   - **Domain** (`JobEstimateStatusTests`): Cancel of a Draft, an Approved and a NotApproved Estimate → Canceled, the Estimate's version + 1 (`[Theory]`); Complete leaves a Draft, an Approved and a NotApproved Estimate's status and version as they were (`[Theory]`).
   - **Infrastructure on SQL Server** (`EstimateRepositoryTests`): a Job whose Estimate was answered, then canceled and moved back to Active, is removed with its Estimate, Line items and `EstimateEvents` in one save.
   - **Api** (`JobsControllerTests.EstimateLink`, `[Theory]` approve and reject): answer from the link → Cancel job (the Job's `estimate.status` Canceled; public `GET` 410 `estimate.canceled`) → Move to Active (Draft; `approvedOn`, `notApprovedOn`, `customerComment` null; `link` and `linkExpiresAt` null; public `GET` 404 `estimate.link_expired`) → Generate link (the same link) → public `GET` 200 with status Draft, and a second answer is accepted.
   - **Api** (`JobsControllerTests.EditDelete`): Delete job of a Job with a Draft Estimate that has a link and events from an earlier answer → `hasDraftDocuments` true, 204, the Estimate is 404, the public `GET` and `/version` of the old token are 404 `estimate.link_expired`.
   - **Client** (`job-page-estimate.spec.ts`): after Cancel job the Estimate row shows Canceled, after Move to Active Draft, with no read of the Job beyond the action's answer.
5. **One PR** (see section 8).

## 5. Risks and impact
1. **The refactor changes the order of the steps:** the Estimate must still change after the Job's own fields, and a refused status change must not touch it. Covered by `A_refused_Cancel_leaves_the_Estimate_alone` and the Infrastructure race test.
2. **Deleting a Job with events relies on the database cascade:** EF Core doesn't load the events; if `FK_EstimateEvents_Estimates_EstimateId` ever became Restrict, the delete would fail with a 500. The new Infrastructure and Api tests pin it.
3. **The 4.10-T1 outbox** (on another branch) adds email columns to `EstimateEvents`: an event not yet emailed is deleted with its Job. That is right (a deleted Job sends no "approved" email), but 4.10-T1's worker must treat a missing event as gone; it already does ("a claimed event that is gone", 4.10-T1 progress).
4. **Backward compatibility:** no contract, migration or client change.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core Web API, EF Core 10.0.14, SQL Server 2022 (Testcontainers.MsSql 4.16.0).
- xUnit 2.9.3, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Angular 22, Vitest.

## 7. Questions for the BA/QA intern
None. The card's three open questions are decided (section 1).

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 1 h.**

- Compared with 4.8-T1 (estimated 2–2.5 h, **actual 1 h 20 min**: two endpoints, a migration, a race) and 4.10-T1 (estimated 2 h, **actual 1 h 40 min**: a worker, an outbox, a migration). This task has no endpoint, no migration and no contract change: mostly tests of existing behaviour and a small refactor, so about 0.7 times 4.8-T1.
- gap tests – 0.4 h;
- the refactor, comments, rules lines – 0.15 h;
- checks, both reviews, the manual check on the local stack – 0.45 h.

**PR size** (the mentor's limit is 1,000 lines a PR): commit (A) about 450 lines (tests ~300: Domain ~50, Infrastructure ~40, Api ~170, client ~40; this note ~150); commit (B) about 150 (Job ~30, the spec ~80, docs ~40). **About 600 together: one PR is enough**, with the two commits kept for the review order. 4.8-T1's PRs were +1,803 and about +2,300; 4.10-T1's +1,507 and about +1,620.

## 9. Progress
### 4.12-T1, step 3 (build)
- **2026-12-07, done** as in section 4, in two commits: (A) this note and the gap tests (`6601b684`); (B) `Job.CarryStatusToDocuments`, the comments, the review fixes to the tests, the bmad-build spec, the deferred work and the rules lines. No contract, migration or client change: `openapi.json` differs only in line endings and is not committed.
- **Where the tests are** (they moved from section 4): both Api tests are in a new partial, `JobsControllerTests.EstimateFollowsJob.cs`; the Infrastructure test is in `EstimateRepositoryTests.Answer.cs`; the client test is in `job-page-status.spec.ts` (it uses that spec's Cancel and Move to Active helpers). The ✘ and ◐ test gaps of section 1 are now covered.
- **Tests:** the 11 tests of commit A passed at once, as decided. Added in B from the reviews: a refused Move to Active and a refused Complete leave the Estimate alone; Complete leaves the whole Estimate (link and answer too); the Api theory also checks the `/version` poll after Cancel and after Move to Active, one event kept across Move to Active, and the second answer's status with two events; the delete test checks one event before the delete, the Job's 404 and `/version` 404 `estimate.link_expired`. Server 2,757 passed, 11 skipped as before; client 3,031.
- **Changed during the build:** the `Estimate.Cancel` remark now says the answer fields stay while Canceled and `Reactivate` clears them (it said "not kept", which the code never did).
- **Reviews:** bmad-build review (10 findings) and bmad-review (19 findings, verification-gap none): fixed within scope; deferred to `deferred-work.md`: the `openapi.json` line-ending churn, and a test after the merge with 4.10-T1 that deleting a Job with an unsent answer event leaves the outbox worker running. Already deferred by 4.8-T1: a Draft with a working link on a Completed Job can still be answered.
- **Manual check:** skipped, as Roman decided: nothing changes in the UI, and the Api tests run the whole flow through real HTTP and SQL Server.
- **PR size:** one PR. Commit A +392; commit B about +300 / −22 with the spec, this section and the rules lines (code ~45, tests ~55). About 690 together.
- **Actual:** about 45 min (2026-12-07, 14:50–15:35), including the note's stop and both reviews; the estimate was about 1 h.
