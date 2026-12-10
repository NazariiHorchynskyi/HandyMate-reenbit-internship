---
title: '5.3-T1 The Invoice link API (server)'
type: 'feature'
created: '2026-12-08'
status: 'done'
baseline_commit: 'f4d90706e2739bbc59a4650c31c8b3f798ffd4c8'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic5/story3/design-note-invoice-link-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Pending Invoice has no way to reach the Customer: there is no link (issue #480).

**Approach:** Follow the approved design note, the Invoice twin of 4.6-T1. `POST /api/invoices/{id}/link` gives a Pending Invoice a random token and a 7 × 24 h expiry; `GET /api/invoices/{id}` returns the full link while it works. The failing tests and stubs are committed (`f4d90706`): make them pass without weakening them.

## Boundaries & Constraints

**Always:**
- Reuse, don't copy: `EstimateLinkToken.New()` / `.Length`, `EstimateRules.LinkLifetime` / `IsLinkWorking` (the developer's decision: names stay as they are).
- Columns `LinkToken varchar(22) COLLATE Latin1_General_BIN2 NULL` (concurrency token) with unique index `IX_Invoices_LinkToken` (filtered `IS NOT NULL`), `LinkExpiresAt datetimeoffset NULL`; migration `AddInvoiceLink` after `AddInvoices`; existing rows null. Never log a token or a link.
- `Invoice.GenerateLink(utcNow)`: `GuardPending()` first (`InvoiceRuleException(NotPending)` for Rejected, Paid, Canceled); no token → new; token whose link doesn't work (expired or no time) → same; `LinkExpiresAt = utcNow + 7 d`, return true; link works → nothing, false. Number, status, items, `Version` never change.
- Handler: not found → `NotFound`; read the clock once; `GenerateLink` (rule → `invoice.not_pending` on `id`); save only when changed; read back at that moment. Lost save → read again at that moment: Pending with a link → `Generated`; null → `NotFound`; else `ChangedElsewhere`, no repeat.
- `InvoiceRepository.SaveChangesAsync`: `DbUpdateConcurrencyException` → clear the tracker, `ChangedElsewhere`.
- Read: `link` = `{Client:BaseUrl}/i/{token}` only while it works; `linkExpiresAt` as stored. `no-store` on every answer; `401` without a token; another Provider's → `404`.

**Never:** no public endpoint, page or nginx change (5.9); no Invoice screen (5.3-T2); no Move to Active change (5.4-T1); no `version` on the request; no change to 4.6-T1's code beyond `ClientLinkBuilder`; no weakening of the committed tests (note any older test changed).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| First Generate | Pending, no token | `200`, `link`, now + 7 d, `version` same | N/A |
| Again, works | before expiry | same body, no save | N/A |
| Expired / no time | `now >= expiry` or null | same token, now + 7 d | N/A |
| Not Pending | Rejected, Paid, Canceled | `400 invoice.not_pending` on `id` | nothing stored |
| Double tap | two first Generates | one token, both `200` | N/A |
| Lost race | version raised meanwhile | `409 resource.changed_elsewhere` | no repeat |
| Other Provider / missing | — | same `404` | N/A |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Domain/Invoices/Invoice.cs` -- stubs `GenerateLink`, `GuardPending`; copy `Estimate.GenerateLink` (`Domain/Estimates/Estimate.cs:243`).
- `ServiceProvider.Application/Invoices/GenerateInvoiceLink/GenerateInvoiceLinkCommandHandler.cs` -- stub; pattern `Estimates/GenerateEstimateLink/GenerateEstimateLinkCommandHandler.cs` (save then read back inline: `EstimateChange` is Estimate-only and internal).
- `ServiceProvider.Infrastructure/Persistence/InvoiceRepository.cs` -- stub; `FindAsync` with `Include(Items)` through the filter; save as `EstimateRepository` without the duplicate-index branches.
- `ServiceProvider.Infrastructure/Persistence/InvoiceReader.cs` -- `GetAsync(id, ct)` → `GetAsync(id, clock now, ct)`; project `LinkToken`, `LinkExpiresAt`, then build `Link` as `EstimateReader.cs:81`.
- `ServiceProvider.Infrastructure/Client/ClientLinkBuilder.cs` -- `InvoicePageLink` stub; share one private `PageLink(path, token)` with `EstimatePageLink`.
- `.../Configurations/InvoiceConfiguration.cs` -- replace the two `Ignore` stubs with the mapping of `EstimateConfiguration.cs:126-135`; public `LinkTokenIndexName`.
- Migration: `dotnet tool run dotnet-ef migrations add AddInvoiceLink --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --output-dir Persistence/Migrations`.
- `ServiceProvider.Api` -- controller action, DTO, `ErrorCodes.InvoiceNotPending` done in the stubs.
- Tests (committed, do not weaken): `Domain.Tests/Invoices/InvoiceTests.Link.cs`; `Application.Tests/Invoices/GenerateInvoiceLink/`; `Infrastructure.Tests/Client/ClientLinkBuilderTests.cs`, `Persistence/EstimateRepositoryTests.InvoiceLink.cs`, `Persistence/Migrations/AddInvoiceLinkMigrationTests.cs`; `Api.Tests/Controllers/JobsControllerTests.InvoiceLink.cs`. Older test to update: `AddInvoicesMigrationTests` (Invoices column list).
- `src/client` -- `npm run api:generate`; no client code uses `InvoiceResponse` yet.

## Tasks & Acceptance

**Execution:**
- [x] `Invoice.cs` -- GenerateLink, GuardPending -- Domain tests
- [x] `GenerateInvoiceLinkCommandHandler.cs` -- order, one clock reading, lost-save rule -- Application tests
- [x] `ClientLinkBuilder.cs`, `InvoiceRepository.cs`, `InvoiceReader.cs`, `InvoiceConfiguration.cs`, migration, `AddInvoicesMigrationTests.cs` -- storage and read -- Infrastructure tests
- [x] `openapi.json` (`dotnet build`), `src/client/src/app/api/generated` -- publish -- Api tests
- [x] `deferred-work.md` -- the `/api/public/invoices/{token}` log redaction for 5.9

**Acceptance Criteria:**
- Given the code, when `dotnet format --verify-no-changes`, `dotnet build -c Release` (no warnings), `dotnet test` with Docker and `npm run check` run, then all pass and `openapi.json` and the generated client have no uncommitted diff.
- Given the migration, when `dotnet ef migrations has-pending-model-changes` runs, then it reports none.

## Implementation Notes

- Built from the committed failing tests (`f4d90706`); all 43 new tests pass with no change to them.
- Older test changed: `AddInvoicesMigrationTests` — the column test no longer treats `LinkToken`/`LinkExpiresAt` as Estimate-only (renamed `..._without_the_answer`, now also checks the Invoice link columns have the Estimate's types), and the unique-index list includes `IX_Invoices_LinkToken`.
- Migration `20261208114021_AddInvoiceLink`; `InvoiceConfiguration.LinkTokenIndexName` is public, like `JobIdIndexName`.
- `ClientLinkBuilder`: `EstimatePageLink` and `InvoicePageLink` share one private `PageLink(path, token)`; the Estimate link is unchanged.
- Client: `error-messages.ts` gets `invoice.not_pending` (the map must cover every generated code); no client code uses `InvoiceResponse` yet, so no fixture changed.
- `epic-5-context.md` was recompiled by step 1 (the planning artifacts were newer).

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| A status change that doesn't raise `Version` or `LinkToken` lets Generate answer 200 on a non-Pending Invoice (edge) | false | rejected | No code path changes an Invoice's status today; `JobRepository` and the Job cascade leave it Pending (5.5 adds status changes, which raise `Version` as every change does). Same shape as the Estimate's. |
| A token clash on `IX_Invoices_LinkToken` is a 500 (edge) | low | rejected | 2^-128 per pair; Design Note 4.6-T1 risk 7, reused. |
| Two renewals of an expired link: last write wins (edge, blind) | low | rejected | Both answers carry a working link of nearly the same time; accepted in 4.6-T1 decision 5. |
| No test fails if the handler reads the clock a second time (verification gap) | low | patch | Invoice copy of the Estimate's stepping-clock test added. |
| `ToResult(null)` → `NotFound` untested on the "link already works" path (verification gap) | low | patch | Invoice copy of the Estimate's deleted-before-read test added. |
| Story numbers in docs differ from `epics.md` (5.3 is Photos there; the screen is 5.4) (blind) | low | rejected | The code follows the issue tracker's numbering of card #480 (Story 5.3, 5.3-T2, 5.4-T1, 5.9); reported to the developer. |
| The 409 remarks omit "no longer Pending" (blind) | low | patch | Remarks reworded; `openapi.json` and the client regenerated. |
| The read returns `link` on a non-Pending Invoice while its time runs (blind) | false | rejected | By design, as the Estimate's (`EstimateResponse.Link` doc); what the Customer sees per status is 5.9/5.10, and 5.5 clears the time on Cancel. |
| Move to Active and Revise link rules not tracked in deferred work (blind) | false | rejected | Both have their own cards (5.4-T1, the card's "Not in scope"; 5.11). |
| Spec notes empty while in review (blind) | low | rejected | Fix edits this build's spec; filled in at presentation. |
| `epic-5-context.md` rewrite drops details (blind) | low | rejected | Recompiled by bmad-build step 1 from newer planning artifacts; a summary, `epics.md` stays the source. |
| `invoice.not_pending` text reads as permanent (blind) | low | patch | Now "Only a pending invoice can get a link." |
| `FindAsync` always loads the Line items (blind) | low | rejected | The aggregate is loaded whole, as `EstimateRepository.FindAsync`; at most 20 owned rows. |
| Verification list omits audit and Release test (blind) | low | rejected | Fix edits this spec; the developer's step 5 runs them. |
| Invoice repository tests live in an `EstimateRepositoryTests` partial (blind) | low | rejected | Reuses its seed and approval helpers, as 5.1-T1's `EstimateRepositoryTests.Invoice.cs`. |
| Invoice code uses Estimate-named link types (blind) | false | rejected | The developer's decision (keep the names; a rename is a later refactor); the property docs say "shared with the Estimate". |
| A long line in the `InvoiceConfiguration` summary; files without a final newline (blind) | low | patch | Summary rewrapped; the final newline matches the repository's files (`dotnet format` passes). |
| `bmad-review`: the deferred redaction entry names Story 5.9, which `epics.md` numbers 5.10 (adversarial) | low | patch | Entry now names the work (the Customer's Invoice page and its public route) with both numbers. |
| `bmad-review`: API docs say Story 5.3, the Photos story in `epics.md` (adversarial) | low | rejected | Card #480's tracker numbering; reported to the developer. |
| `bmad-review`: only `NotPending` is caught, a later rule would be a 500 (adversarial) | false | rejected | The Estimate's `EstimateRuleErrors.From` also throws on an unknown rule; one rule exists and the outcome is the same. |
| `bmad-review`: `LinkToken` as a concurrency token makes later Invoice writes lose to a first Generate (adversarial) | low | rejected | By design, Design Note 5.3-T1 risk 5 (as 4.6-T1 decision 5); later handlers map `ChangedElsewhere` as they do for `Version`. |
| `bmad-review`: a deleted Invoice or an FK error on save is a 500 (adversarial) | false | rejected | An UPDATE of a deleted row raises `DbUpdateConcurrencyException`, handled; the link columns have no foreign key. |
| `bmad-review`: `ChangeTracker.Clear()` detaches other tracked entities (adversarial) | low | rejected | The same contract as `IEstimateRepository.SaveChangesAsync`, stated on `IInvoiceRepository`. |
| `bmad-review`: `link` on a non-Pending Invoice; `null` typed as `undefined`; an inconsistent token/time row; a status change on the "link works" path (adversarial, edge) | false | rejected | Carried: Estimate parity and the project-wide NSwag setting; only `GenerateLink` writes both fields; no code changes an Invoice's status today. |
| `bmad-review`: no `error-messages.spec.ts` case for `invoice.not_pending` (adversarial) | low | patch | Pair added to the Estimate texts table. |
| `bmad-review`: the 409 remark reads as a separate case for a status change (adversarial) | low | patch | Reworded: 200 when still Pending with a working link (double tap), otherwise 409; `openapi.json` rebuilt. |
| `bmad-review`: spec `done` before the review; checks not recorded; the `AddInvoices` test asserts the later state; the clock test hardcodes 7 days (adversarial) | low | rejected | bmad-build's own flow; checks recorded in the design note's Progress; the migration test change follows 4.6-T1's precedent; the clock test mirrors the Estimate's. |
| `bmad-review`: verification-gap lens | — | — | No gaps found. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: no warnings; `openapi.json` has `POST /api/invoices/{id}/link`, `link`, `linkExpiresAt`
- `dotnet test ServiceProvider.slnx` -- expected: all pass (Docker)
- `dotnet tool run dotnet-ef migrations has-pending-model-changes --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure` -- expected: none
- `cd src/client && npm run api:generate && npm run check` -- expected: passes
