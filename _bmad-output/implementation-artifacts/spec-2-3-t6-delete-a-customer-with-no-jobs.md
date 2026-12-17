---
title: '2.3-T6 Delete a Customer with no Jobs'
type: 'feature'
created: '2026-12-17'
status: 'in-progress'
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
- [ ] Stubs and contract -- handler, action, error code, `canBeDeleted`, new inputs and outputs, `openapi.json`, generated client, test data; `NoCustomerDeleteTests.cs` removed.
- [ ] Failing tests, server and client -- the matrix, and the existing tests that change.
- [ ] Layouts -- four PNG in `layouts/delete-customer/` with their sources in `docs/design/epic2/story3/delete-customer/`.
- [ ] Server -- `canBeDeleted`; the delete; the new Job race.
- [ ] Client -- the two buttons, form, service, errors, page; New job and Choose customer.
- [ ] `.claude/rules/server.md`, `client.md`, `deferred-work.md`.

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

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: pass (`ChangePasswordTests` with EventLog is a known flaky).
- `cd src/client && npm run api:generate && npm run check` -- expected: pass.

**Manual checks:**
- Edit customer and Choose customer at 360 px and 200% text.
