---
title: '2.3-T6 Delete a Customer with no Jobs'
type: 'feature'
created: '2026-12-17'
status: 'done'
baseline_commit: 'f6979378783e9312f2da8b79e34d453b5252ecd4'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story3/design-note-delete-customer.md'
  - '{project-root}/.claude/rules/server.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Customer added by mistake can only be archived. The BA's rules of 17 Dec 2026 allow a delete of a Customer with no Jobs, and change what happens when a Customer is gone.

**Approach:** `DELETE /api/customers/{id}` as one statement with the rule in it, `canBeDeleted` on the card, **Delete customer** in Edit customer, and Choose customer reopened when a New job's Customer is gone. Per the approved design note (decisions A to H).

## Boundaries & Constraints

**Always:**
- Only Jobs stop a delete, in any status: not the `version`, not an archive on another device.
- Exact texts of the design note and the BA's comment. No toast after Delete or Archive; the Restore toast stays.
- Failing tests are committed before the code, fail on their checks, and every commit builds.

**Never:** a migration; deadlock handling; changes in Edit job, Estimates or Invoices; the files of BUG-030 except `customer-messages.ts`; BA or QA documents; push.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Allowed | active, no Jobs | `canBeDeleted: true`; `204`; phones and addresses gone; the list opens in place of the card, no toast | list doesn't open: card shows the gone text |
| Has a Job | any Job status | `canBeDeleted: false`, no Delete button; `409 customer.cannot_be_deleted` | N/A |
| Archived | no Jobs | `canBeDeleted: false`; the endpoint still deletes | N/A |
| Not theirs | missing, deleted, another Provider's | `404 resource.not_found` | form closes, card: "This customer no longer exists." |
| Job added meanwhile | `409` on confirm | dialog closes, yellow banner with no button, Delete goes, typed text stays, Customer read again; next Edit has no Delete | a failed read changes nothing; a `404` read closes the form |
| No connection, `500` | delete sent | dialog closes, typed text stays, red "Couldn't delete. Check your signal and try again." | Try again deletes, no question |
| Gone on Archive, Save, Reload | `404` | as "Not theirs" | N/A |
| New job, Customer gone | `400 job.customer_not_found`, also when deleted between check and insert | Customer cleared, Choose customer with a fresh list and the yellow banner above the search; Address, description, Visits stay | banner stays while the list loads, is empty or fails; goes on choose or close |

</frozen-after-approval>

## Code Map

Reference branch `task/delete-customer-design-and-tests-#638` (read with `git show`, never change): `customer-actions.*`, `DeleteCustomerCommandHandler`, `customer-form-delete.spec.ts`, `customer-page-delete.spec.ts`, `CustomerDeleteTests.cs`, `JobsControllerTests.CustomerDelete.cs`.

Server (`src/server/`):
- `CatalogItemRepository.DeleteAsync` -- the pattern of a one-statement delete. Children of Customers cascade; `FK_Jobs_Customers_CustomerId` is `NO ACTION`.
- `CustomerDetails.From` callers: `CreateCustomer/`, `UpdateCustomer/`, `CustomerStateChange.cs`, `CustomerReader.cs`.
- `SaveFailure.IsForeignKeyViolation` -- takes a `DbUpdateException`; a direct delete throws `SqlException`.
- `JobRepository.SaveChangesAsync` -- the `ExpenseJobForeignKey` catch is the pattern. `CreateJobCommandHandler` throws on a lost save.
- `ErrorCodes.cs`, `ApiProblems.DuplicatePhone`, `CustomersController.cs`, `Application/DependencyInjection.cs`.
- Comments "a Customer is never deleted": `Customer.cs`, `CustomersController.cs`, `CustomerConfiguration.cs`, `JobConfiguration.cs`, `AddJobsMigrationTests.cs`, `README.md`. In the two create handlers of Estimate and Invoice leave it.
- Tests: `NoCustomerDeleteTests.cs` goes; `CustomersQaTests.S3_Delete_is_not_possible`, `L1_…`.

Client (`src/client/src/app/`):
- `shared/customers/customer-form/` -- `archive`, `onArchiveFailed`, `onFailed`, `reload`, `rebuild` (a new `customer` input drops typed text). `archive-customer-button.*` is used only here.
- `features/customers/customer-page/` -- `restoreGone`, `onArchived`, `closeForm`.
- `features/jobs/job-form/` -- `toJobError`, `showFieldErrors`, `onChosen` (keep the Story 3.1 address rule), `child`. `choose-customer/` -- `app-banner` above `app-search-field`.
- `shared/ui/confirm-dialog` -- `actionVariant="danger"`; don't change.

## Tasks & Acceptance

**Execution:**
- [x] Stubs and contract -- handler, action, error code, `canBeDeleted`, new inputs and outputs, `openapi.json`, generated client, test data; `NoCustomerDeleteTests.cs` removed.
- [x] Failing tests, server and client -- the matrix, and the existing tests that change.
- [x] Layouts -- four PNG in `layouts/delete-customer/` with their sources in `docs/design/epic2/story3/delete-customer/`.
- [x] Server -- `canBeDeleted`; the delete; the new Job race.
- [x] Client -- the two buttons, form, service, errors, page; New job and Choose customer.
- [x] `.claude/rules/server.md`, `client.md`, `deferred-work.md`.

**Acceptance Criteria:**
- Given a delete, then another Customer's and another Provider's rows are untouched.
- Given **Keep it**, Esc or the scrim, then typed text stays and the focus is on **Delete customer**.
- Given a request on its way, then nothing can be tapped or closed.
- Given 360 px and 200% text, then the new screens match the layouts.

## Implementation Notes

Agreed at planning:
- The form tells the card: `deleted`, `gone`, and `reread` with the Customer read after a refused delete. The card keeps `reread` and applies it in `closeForm`, so a new `customer` input never rebuilds an open form. The form hides Delete at once on the `409`, then takes only `canBeDeleted` from the read. `restoreGone` of the card becomes the one gone flag.
- The server answers `canBeDeleted` = no Jobs and not archived, in one place (`CustomerDetails.From(customer, hasJobs)`); `hasJobs` is read before the save.
- `toJobError` gets a kind `customerGone`, which wins over other field errors. Choose customer gets an input for the banner.
- Commits, in this order, each building on server and client, message style as in the history with "(2.3-T6)" and the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`: 1) stubs, contract and all failing tests, server and client together; 2) the layouts; 3) the server; 4) the client, Customers part; 5) the client, New job part; 6) rules and deferred work. Fix a wrong test in its own commit and report it; never bend a test to the code.
- Stage exact paths. Never commit `.claude/settings.local.json` or this spec. Never push, reset, rebase, amend, stash, force, switch or delete branches, or make a worktree; no `gh`. If a permission check blocks a command, stop and report it.
- Don't touch the running Docker stack and don't make accounts in the running app. The server tests start their own database.
- Run the touched tests while building and the full Verification once at the end; check real exit codes. Record in the report that the failing tests failed on their checks before the build.
- Layouts are drawn as the first build did it (`git show <reference branch>:docs/design/epic2/story3/delete-customer/project/...`): HTML rendered in headless Chrome at 360 px wide. Two PNG are copied from that branch as they are; take only the sources they need.

## Spec Change Log

## Review Triage Log

Review of the build (blind hunter, verification gap, edge cases):

| Layer | Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- | --- |
| blind | The banner contradicts Delete customer when the re-read brings it back | low | patch | `readAfterRefusal` set `deletable` and left the banner. Now the banner goes and the focus moves to the button. |
| blind | A failed re-read leaves the card with the old `canBeDeleted` | low | reject | Real, but the matrix says a failed read changes nothing; the next delete is refused again by the server. |
| blind | An older re-read can overwrite what Reload read | low | patch | `closeForm` applied the re-read after a Reload with a newer version. Reload now emits `reread` too. |
| blind | Archive has no fallback when the list does not open | low | patch | The form stayed locked, and the toast that said it worked is gone with this change. The card now shows the Customer archived. |
| blind | Choose {name} for a deleted duplicate says "Check your signal" | low | reject | Needs a delete on another device in the seconds between the banner and the tap; the next Save works. |
| blind | The endpoint deletes any archived Customer | false | reject | Approved: decision H1 and the matrix row "Archived". |
| blind | The description of `canBeDeleted` is wrong for an archived Customer | low | patch | "False means they can only be archived" removed from the DTO, `openapi.json` and the generated client. |
| blind | The deadlock follow-up leaves out the new paths, and the rules still say a deadlock is a lost save | low | reject | Decision D2 accepts the new paths; the rules line changes with the deferred fix, which is recorded. |
| blind | "(a Customer is never deleted)" in the Estimate and Invoice create handlers | low | defer | The conclusion holds, the reason is old. The spec leaves the two files alone. |
| blind | Keep it leaves the failed-archive banner, unlike the delete dialog | low | defer | Older than this task (2.3-T3). |
| blind | `FindAsync` and `HasJobsAsync` read more than needed | low | reject | One row on a refused delete and one `EXISTS` on an archive; a new port method is not worth it. |
| blind | Nobody reads the value of `archived` | low | patch | With the fallback of Archive the card uses it. |
| blind | Styles of the first design in the layout sources | low | patch | `.delete.inactive` and `.reason` removed from `components.js`; no layout uses them. |
| blind | The lost answer of a delete has no test | false | reject | Approved risk 2 of the note; the two halves (network failure, `404`) are tested. |
| gap | `latest` and `gone` are not tested across a move to another card | medium | patch | Two tests added; both fail with plain signals. |
| gap | Keep it is not tested to leave another banner alone | low | patch | Test added; it fails when the banner is always cleared. |
| gap | The banner contradicts Delete customer | low | patch | Same cause as the first row. |
| gap | Stale comments in the create handlers | low | defer | Same as above. |
| gap | `serverCustomerErrors` looks unreachable | low | reject | It still shows `job.customer_required`, should the server ever send it; harmless. |
| gap | `openapi.json` with `\r\n` in the working tree | false | reject | Written by the local Windows build, put back, never committed. |
| edge | A deadlock of a delete and a new Job ends as `500` | low | reject | Decision D2. |
| edge | A failed re-read, then the next Edit offers Delete again | low | reject | Same as the second row. |
| edge | The banner contradicts Delete customer | low | patch | Same cause as the first row. |
| edge | The re-read locks the form on a weak connection | low | reject | The acceptance criteria ask for it: nothing can be tapped while a request is on its way. Reload does the same. |
| edge | Save anyway during a retried delete wipes the banner and saves nothing | low | patch | The duplicate banner now goes when a delete starts; the next Save names the Customer again. |
| edge | An older re-read can overwrite what Reload read | low | patch | Same cause as the third row. |
| edge | Archive has no fallback when the list does not open | low | patch | Same cause as the fourth row. |
| edge | Restore: a conflict, then a reload with `404`, gives the gone text without focus | low | reject | A delete in the middle of a Restore on another device; the text itself is right. |
| edge | "Open existing customer" can be tapped while a delete is retried | low | patch | Same cause as Save anyway. |

Review with `bmad-review` (adversarial, edge cases, verification gap), on the code with the fixes above:

| Lens | Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- | --- |
| gap | A retried archive leaves the duplicate banner live | low | patch | Archive clears it as Delete does; test added. |
| gap | The check that the Provider is still on the same card is not tested | medium | patch | Tests for Delete and Archive added; they fail without the check. |
| gap | The spinner on Delete customer during Try again is not tested in the form | low | patch | Assertions added. |
| gap | The focus after a Restore that finds the Customer gone is not tested | low | patch | Assertion added. |
| gap | A placeholder in `deferred-work.md` | low | patch | Filled with the counts of the runs. |
| gap | `client.md` describes `reread` incompletely | low | patch | "or by Reload" added. |
| adversarial, edge | A `404` with no body locks New customer for good and drops the edits of Edit customer | high | patch | `toCustomerError` took any `404` as a Customer who is gone. Only `resource.not_found` does now; another `404` is a failed request with Try again. Tests for a create and a delete. |
| adversarial | No test of a `404` on a create or without a body | medium | patch | Same cause. |
| adversarial | The phone's Back leaves the card during a delete | low | defer | The same for Save and Archive before this task. |
| adversarial, edge | A failed re-read: the next Edit offers Delete again | low | patch | Rejected in the first review; taken now, because the note says Delete doesn't come back on the next Edit. The card learns of the refusal also when the read fails. |
| adversarial, edge | The re-read locks the form with no text or time limit | low | defer | The lock is asked for; the missing limit and text are the same in Reload. |
| adversarial | When Delete comes back, nothing says that the delete did not happen | low | patch | The red banner with Try again takes the place of the amber one, in place of the first fix. |
| adversarial, edge | The focus is lost on a card that shows as archived after the sheet | low | patch | The archived banner takes it; tests added. |
| adversarial | The model snapshot has no name for the key to the Customer | low | patch | `HasConstraintName` removed: the default name is the same, and the tests on the real migrations check it. |
| adversarial, edge | "a Customer is never deleted" in the create handlers | low | defer | Already recorded. The race named with it needs a Job and its Customer deleted within milliseconds. |
| adversarial | `canBeDeleted` is described in the PUT row of the README | low | patch | Moved to the GET row. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: pass (`ChangePasswordTests` with EventLog is a known flaky).
- `cd src/client && npm run api:generate && npm run check` -- expected: pass.

**Manual checks:**
- Edit customer and Choose customer at 360 px and 200% text.
