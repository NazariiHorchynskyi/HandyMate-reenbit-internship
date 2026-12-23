---
title: 'BUG-051 to BUG-055 and BUG-057: document details, read notifications and Job texts'
type: 'bugfix'
created: '2026-12-23'
status: 'done'
baseline_commit: '00fdec323b57bad5dc9e7e0fe4dac0d847ee3b10'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story6/design-note-document-details-notifications-and-job-texts.md'
  - '{project-root}/.claude/rules/server.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Open Estimates and Invoices show old Job and Customer details and closed ones change later; notifications become read even when the list never arrives; four Job and Estimate screens miss or misname a text.

**Approach:** Build the approved design note (see `context`): open documents read the four details (Job title, address, Customer name, first phone) live, closed ones keep a copy; the notifications list and "mark read" become two requests; the four texts are fixed on the client.

## Boundaries & Constraints

**Always:**
- Live details for `Draft`, `NotApproved`, `Pending`, `Rejected`; own copy for `Approved`, `Paid`, `Canceled`. The status decides, never a null check. All four columns are null while open.
- One rule for Estimates and one for Invoices, used by every read: screens, Customer pages, lists, emails, new notifications.
- The copy is written in the same save as the status. Canceling an Approved Estimate keeps its approval copy; a Paid Invoice isn't touched.
- Public queries skip only the isolation filter and join the Customer through the document's Job and the same Provider.
- An edit of one of the four details raises the `Version` of the open documents that show it, in the same save, so the page shows "just updated" and an answer to the old details is refused (human decision, 2026-12-23).
- Only the ids sent become read, only the signed-in Provider's.

**Never:**
- Don't rename statuses or `hasDraftDocuments`. Don't change cards already created, the company block, items, tax or totals.
- Don't touch BUG-056 or the live updates branch. No new packages.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open document | Job address and Customer phone edited | New values on screen, link and list | N/A |
| Page open during an edit | One of the four details changed | "Just updated" banner with Refresh; other edits show nothing | Answer to the old version: `409`, the same banner |
| Closed document | Job or Customer edited after approve, pay or cancel | Values from that moment | N/A |
| Approval | Invoice created | Estimate keeps a copy; Invoice stays live | Lost save: nothing copied |
| Move to Active | Canceled document | Copy cleared, live values | N/A |
| Rejection | Customer renamed before it | Email and card use the current name | N/A |
| List read | `GET /api/notifications` | Unread cards, newest first; nothing marked | Fails: "Couldn't load.", nothing marked |
| Mark read | `POST /api/notifications/read` `{ ids }` | `204`; known unread ids marked | Unknown, foreign, read or repeated ids skipped; missing `ids` is `400` |
| Mark fails | List is on the screen | Cards stay, dot stays, no error | Shown again next time |
| Hidden app | List arrives in the background | Marked once visible | N/A |
| Visit, closed Job | Not over / over | Job's reason / the "over" line | N/A |

</frozen-after-approval>

## Code Map

Server (`src/server/`):
- `ServiceProvider.Domain/Estimates/Estimate.cs` -- `Create`, `Approve`, `Cancel`, `Reactivate`
- `ServiceProvider.Domain/Invoices/Invoice.cs` -- `Create`, `CreateFromEstimate`, `MarkPaid` (used by `Pay`, `PayInCash`), `Cancel`, `Reactivate`
- `ServiceProvider.Domain/Jobs/Job.cs` -- `Cancel` and `CarryStatusToDocuments`, the only cascade
- `ServiceProvider.Infrastructure/Persistence/` -- `EstimateReader`, `EstimateListReader`, `PublicEstimateReader`, `EstimateAnswerEmailOutbox` and the four Invoice twins read the details; `PublicEstimateRepository` and `PublicInvoiceRepository` `FindByTokenAsync` already join the Job's title
- `ServiceProvider.Application/` -- `AnswerEstimate`, `PayInvoice`, `RejectInvoice`, `PayInvoiceInCash`, `CancelJob` handlers; `Notifications/NotificationMapper.cs`
- `NotificationRepository.ReadUnreadAsync` -- marks, then reads, under a per-Provider `sp_getapplock`

Client (`src/client/src/app/`):
- `features/notifications/notifications-page/notifications-page.ts` -- `load()`; `shared/notifications/notification-dot.service.ts` `refresh()` (was `clear()`)
- `features/jobs/visit-sheet/` -- `locked` input, `shown().over`; used by `job-page.html` and `job-form.html`
- `features/jobs/job-form/job-form.ts:178`, `features/jobs/job-delete-text.ts`, `shared/documents/document-sheet/document-sheet.ts:173`

## Tasks & Acceptance

**Execution:**
- [x] `ServiceProvider.Domain` -- add a `DocumentDetails` value; approve, pay, pay in cash and cancel take it, creation stores none, `Reactivate` clears it -- one source while open
- [x] `Persistence/Configurations`, `Migrations` -- add `JobTitle`, make `CustomerName` nullable, fill the title of closed rows from the Job, clear open rows; `Down` refills open rows from the Job and Customer -- existing data
- [x] `ServiceProvider.Infrastructure/Persistence` -- shared rule in all eight readers; public finds return the current details -- every place agrees
- [x] `ServiceProvider.Application` handlers and `NotificationMapper` -- pass the current details -- copies and cards are right
- [x] Notifications, server -- `GET` list, `POST read` keeping the lock, remove `POST /api/notifications`; ids sent without a parameter each -- safe above 2,100 ids
- [x] `openapi.json`, `src/app/api/generated` -- regenerate, with the "copied" remarks corrected
- [x] `notifications-page` -- read, render, then mark when visible; the request outlives the page; the dot is read again (`refresh()`) after `204` and for an empty list, which marks nothing
- [x] `visit-sheet`, `job-page`, `job-form` -- `jobStatus` input replaces `locked`; the lock line comes from it
- [x] `job-form.ts`, `job-delete-text.ts`, `document-sheet.ts` -- "Edit", "pending documents", "Estimate" heading
- [x] Layout sources, `qa/test-cases` with the old texts, `.claude/rules/server.md` and `client.md` -- match the build
- [x] `Job.Update`, `UpdateCustomerCommandHandler`, `CustomerRepository.SaveShownDetailsAsync` -- raise the `Version` of the open documents in the same save; a deadlock is a lost save (`409`), not a `500` -- the "just updated" banner
- [x] Tests on both sides -- every matrix row, each reader with an edited Job and Customer, two Providers, the migration up and down, 2,101 ids

**Acceptance Criteria:**
- Given a Job menu, when Edit is tapped, then the sheet is titled "Edit"; New job keeps its title.
- Given pending documents, with or without expenses, when Delete job is tapped, then the dialog says "pending documents".
- Given a new Estimate form, then "Estimate" shows above "Number and date after Save"; the Invoice form is unchanged.
- Given another Provider's document, Customer or notification id, then nothing of it is read or changed.

## Implementation Notes

- Verified on 2026-12-23, before the `bmad-review` fixes: every server project passes. In the last full run one log test (`PasswordResetTests`) failed with a disposed Windows EventLog while its host stopped; its class passed when run again. `npm run check` passes (4,832 tests). `dotnet format`, the build with code style on and the vulnerable package check are clean in a Linux container, and `openapi.json` is the same there.
- `npm audit --audit-level=high` fails on `domutils`. The lockfile isn't changed by this task.

## Spec Change Log

- 2026-12-23, human decision after `bmad-review`: the Customer must see the "just updated" banner when the details change while the page is open. The frozen rule against a `Version` rise was replaced, and a matrix row was added. The version check also closes the milliseconds gap of triage rows 2, 3, 11 and 12. KEEP: details read live by status, no contract change.
- 2026-12-23, fixes from `bmad-review`: `NotificationDotService.clear()` became `refresh()`, which leaves the dot to the server's answer and also runs for an empty list; the migration test checks both tables after a second Up; the public API texts no longer describe canceled documents; the unused `visitsReadOnly` of the New job form is gone.
- 2026-12-23, fixes from the second `bmad-review`: a deadlock is a lost save in every repository that can meet the new Customer save. EF Core wraps it in an `InvalidOperationException`, so the older `catch (DbUpdateException)` never saw one; `SaveFailure.IsDeadlockVictim` now looks through the inner exceptions, proven with forced deadlocks. The `version` texts name the edits that raise it. Checked again after these fixes: 3,988 server and 4,833 client tests pass, 11 skipped; format, the strict build and the contract are clean in Linux.

## Review Triage Log

| # | Reviewer | Finding | Verdict | Evidence | Route |
| --- | --- | --- | --- | --- | --- |
| 1 | edge | Dot cleared although an answer arrived after the list | medium | `markRead` calls `clear()`, which sets `false` and cancels a `has-new` read; the server marked only the ids sent. Wrong for up to 60 s | patch |
| 2 | edge | Pay: details read before the Job is loaded | low | Real, but only when an edit commits in the milliseconds between two reads of one request; the fix needs another Customer load or version guard | reject |
| 3 | edge | Approve: the same order | low | Same window as 2 | reject |
| 4 | edge | Old API closes a document after the migration, so it has no title | low | Old code can't load the cleared rows; only a document both created and closed by the old API during the deployment gets there. The design note accepts that window on staging | reject |
| 5 | edge | Old clients call the removed `POST /api/notifications` | low | Real, accepted in the design note (section 5, risk 8); nothing is marked read | reject |
| 6 | gap | No test proves that a retry uses the reloaded details | medium | Pre-verified: every retry test gives both loads the same `CurrentDetails` | patch |
| 7 | gap | Dot off while an unread card exists | medium | Same defect as 1 | patch (with 1) |
| 8 | gap | Old client gets `405` | low | Same as 5; the design note does mention it | reject |
| 9 | blind | Dot off while unread cards remain | medium | Same defect as 1 | patch (with 1) |
| 10 | blind | A list loaded in the background isn't read again on return | low | The cards shown are right and only they are marked; a newer one shows next time, and the dot tells about it after 1 is fixed | reject |
| 11 | blind | Kept copy can miss a concurrent Job edit | low | Same as 2 and 3 | reject |
| 12 | blind | Cancel and Paid in cash can miss a concurrent Customer edit | low | Same milliseconds window as 2 | reject |
| 13 | blind | No `CHECK` constraint for "closed has a title and a name" | low | The Domain writes both with the status and the migration fills old rows; no reachable path beyond 4. The fix is new schema | reject |
| 14 | blind | No size limit on `POST /api/notifications/read` | low | Signed-in only, the lock is the caller's own, the server default limit applies; a small limit could stop a long list from ever being marked | reject |
| 15 | blind | A test comment promises a leftover copy in an open row; no test has one | medium | Confirmed in `DocumentDetailsReadTests`; a null-check rule on the open side would pass | patch |
| 16 | blind | No-value and Move to Active read tests cover Estimates only | medium | Confirmed; `InvoiceDetailsQuery` is a separate copy of the rule | patch |
| 17 | blind | Job screen test doesn't check the lock line | medium | Confirmed at `job-page-visits.spec.ts:674`; dropping `[jobStatus]` text would go unseen there | patch |
| 18 | blind | Layout PNGs show the old texts | low | Confirmed; earlier fixes redrew them (`de267ae3`, `041142a9`), and testers compare screens with them | patch |
| 19 | blind | Sources of Stories 4.2, 4.3 and 4.14 have no "Estimate" heading | low | Confirmed by search | patch (with 18) |
| 20 | blind | No new manual QA cases | low | Real, but no existing case contradicts the build; new cases belong to the QA intern's test plan | reject |
| 21 | blind | API text unclear for "approved, then canceled" | low | Confirmed: "kept when it was approved or canceled after that" can be read both ways | patch |
| 22 | blind | `InvoiceResponse` still says "copied from the Estimate" for the money and "the approval day" | low | Confirmed; wrong for an Invoice made directly or edited | patch (with 21) |
| 23 | blind | `DocumentDetails` is in the Estimates namespace | false | Shared document types already live there (`EstimateLineItemInput` is used by `Invoice`); this follows the project's pattern | reject |
| 24 | blind | Optional cascade parameter can throw after the status changed | false | `Cancel` checks `details` before any change and is the only caller that reaches the Canceled branch | reject |
| 25 | blind | Spec record is incomplete | low | The fix would only edit this spec | reject |

## Verification

**Commands:** the full list under "Check everything" in `{project-root}/CLAUDE.md` -- expected: all pass, `openapi.json` and the generated client committed. On Windows, false IDE0055 errors in old Domain files need `-p:EnforceCodeStyleInBuild=false`. Infrastructure tests need Docker.

**Manual checks:** the steps of BUG-054 and BUG-057 in a browser.
