# Design Note: 5.10/5.11-T1. Reject an Invoice from the link, emails to the Provider, and Revise (server)
**Task:** [5.10/5.11-T1 Reject an Invoice from the link, emails to the Provider, and Revise (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/555) (Stories 5.10: "Customer rejects the Invoice" and 5.11: "Revise a Rejected Invoice")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-14

## 1. What this touches
Server only, tests first; the client is only regenerated.
- **Reject** (`POST /api/public/invoices/{token}/reject`, `{ version, comment }`, no sign-in): Pending → Rejected with `RejectedOn`, `CustomerComment` and an `InvoiceRejected` event in the same save. The twin of Pay (5.9-T1) and of the Estimate's Reject (4.8-T1).
- **Emails to the Provider** on the outbox pattern of 4.10-T1: one per `InvoiceRejected` and one per `InvoicePaid` event (Pay already records it; nothing sends it yet).
- **Revise** (`POST /api/invoices/{id}/revise`, `{ items, version }`): a Rejected Invoice gets new items and goes back to Pending, same number, date and link, a new 7 days. The twin of the Estimate's Revise (4.11-T1), with the maths of Edit (5.7/5.8-T1).
- **Cleanup:** `Invoice.Reactivate` (Move to Active) also clears `RejectedOn` and the comment; Cancel keeps them. The Provider's `GET /api/invoices/{id}` returns `rejectedOn` and the comment (while `RejectedOn` is set: Rejected, and Canceled after a Reject).

**Already built by 5.9-T1, only tested here:** the columns `RejectedOn` and `CustomerComment`, the table `InvoiceEvents`, `invoice.already_answered`, the public read (`rejectedOn`, the comment only while `RejectedOn` is set), the shared token, rate limit and log redaction, and the Job's `invoice` summary (it reads the status, so it shows `Rejected`). 5.9-T1 also deferred two items to this task: a domain guard and CHECK tying the answer columns to the status (decision 5), and clearing the rejection on Move to Active (decision 7).

**Base branch:** `feature/5.10-5.11-reject-and-revise-invoice` now contains `main` (up to #574) and `feature/5.7-5.8-…` (commits `998ff459`, `3f43880b`), so `Invoice.Update` exists. Only Revise needs it.

## 2. Data flow
**Reject** (checks in this order, one clock reading, the same 404 and 410 as Pay):
1. Token shape, then the Invoice by token (`IPublicInvoiceRepository`, tracked, with the Provider's time zone): unknown, deleted or badly shaped → `404 invoice.link_expired`.
2. Canceled → `410 invoice.canceled`. Paid or Rejected, whatever the version and link time → `409 invoice.already_answered` with the saved answer.
3. Pending needs a working link, else the same `404`. A `version` other than the stored one → `409 resource.changed_elsewhere`.
4. Last, the comment as the Estimate does: trimmed; blank → `400 invoice.comment_required`; over 1,000 characters (or a body over 16 KB) → `invoice.comment_too_long`, both on `comment`; stored as plain text, line breaks kept.
5. One save: `Invoice.Reject` (Rejected, `RejectedOn` = Provider's today, trimmed comment, `Version` + 1) and the `InvoiceRejected` event. A lost save is retried up to 3 times as Pay does, then the row as it is now decides. Answer `200` with the Customer's view. The Job is not touched. Same headers, rate limit (one counter with the other public routes) and `{redacted}` log line.

**Revise** (signed in): `401`; not found → `404`; stale `version` → `409` (before the status, as Edit and the Estimate's Revise); not Rejected → `400 invoice.not_revisable` on `id`; then the item and tax checks of Edit (save with no changes allowed, BA 7 Dec 2026). `Invoice.Revise`: items replaced, tax from the Provider's **current** Settings, Pending, `RejectedOn` cleared, **the comment kept** until the next Reject, `LinkExpiresAt` = now + 7 days, `Version` + 1; number, `CreatedOn` and token stay. Answer `200` with the Invoice (comment null: not Rejected any more).

**Cancel / Move to Active:** Cancel keeps `RejectedOn` and the comment. `Reactivate` brings it back Pending, link time null, rejection cleared, so a Pending Invoice never shows a rejection.

**Emails** (a pass every 10 s): Reject and Pay write an `InvoiceEvents` row plus four email columns only the outbox writes (`EmailAttempts`, `EmailDueAt`, `EmailSentAt`, `EmailFailedAt`). The handler claims due events per outbox (one SQL statement, `READPAST`, 2-minute lease, 5 a pass), reads the Invoice, the Job title and the owner's **account** email without a signed-in Provider, sends with a 20-second timeout, then marks sent, due again (30 s, then 2 min) or given up after 3 tries. Never twice in normal running; a failed send changes nothing for the Customer.
- **Rejected:** subject "{Customer} rejected invoice {number}"; text "… for {Job title} on {MM/DD/YYYY}.", "Total: {$1,234.56}." and "Comment: “{comment}”" (HTML-escaped, line breaks kept).
- **Paid:** subject "{Customer} paid invoice {number}, {$1,234.56}"; text with the Job title, the date and the total. Paid in cash writes no event, so no email.
- No button or link. Logs hold only ids, the try and the failure kind, never the comment, name or address.

## 3. Alternatives
**A. One handler for two kinds of email.** (A) Shared handler, worker and policy over one port; one outbox per kind with its own fixed SQL, returning the finished message: one place for retry and logging rules, no table name as a parameter; the outbox tests assert on the message. (B) A generic handler over the data type: keeps the data-typed read, but two closed generics and two passes. (C) Full parallel copies: no change to Estimate code, but two copies of the lease and retry rules to keep in step.  
**B. Log names.** (A) Rename the shared pieces, keep the Estimate's event names (alert keys), the Invoice gets its own: the handler logs through delegates made per kind. (B) One neutral set: simpler, but an Estimate alert would go silent.  
**C. Old `InvoicePaid` events.** (A) The migration marks them as sent: no mail for payments made before the feature. (B) Leave them due, as 4.10-T1 did: every old test payment is mailed when the migration lands.  
**D. Answer columns vs. status.** (A) Domain methods plus one CHECK: catches a future writer; needs a migration on a table with data (existing rows pass). (B) Domain only: the deferred item stays open.  
**E. Revise and the items.** (A) One private step shared by Edit and Revise: cannot drift. (B) Revise calls `Update` after flipping the status: a half-changed Invoice on failure, and `Update` refuses non-Pending.

## 4. Chosen approach and why
1. **Reject = twin of Pay.** `Invoice.Reject(comment, utcNow, timeZoneId)`: Paid or Rejected → `AlreadyAnswered`, Canceled → `NotPending`, then the comment, then the state; returns the event (`InvoiceEvent.For` takes the comment). `RejectInvoiceCommandHandler` is Pay's handler without the Job (reuses `CheckLink`, the 3-try loop, `Forget`). **Reason:** the proven shape and check order; the comment last, so the Customer hears "answered" or "expired" before a comment error.
2. **Errors.** New `invoice.comment_required`, `invoice.comment_too_long`, `invoice.not_revisable` in `InvoiceErrorCodes`, `ErrorCodes`, `ApiProblems`, `error-messages.ts` with the Estimate's texts ("Please tell us what to change.", "This is too long. Please shorten it.", "This invoice can't be revised any more."). The Estimate's codes stay (a published code is never renamed).
3. **Revise: E-A.** Edit's checks and replace become one private step used by `Update` and `Revise`. `ReviseInvoiceCommandHandler` (`Invoices/ReviseInvoice/`) mirrors `UpdateInvoiceCommandHandler`: same dependencies and order (not found, stale version, not revisable, items, tax), no retry on a lost save, read back through `IInvoiceReader`; route `POST api/invoices/{id:guid}/revise` next to `PUT`. `LinkToken ??= New()` so a link time never exists without a token. **Reason:** "rules of Edit, current tax" is the card (decided for Edit as on the Estimate, 4.4-T1).
4. **The link rule changes:** only Generate link set `LinkExpiresAt` (5.3-T1); Revise sets it too. Update the XML docs of `LinkExpiresAt` and `GenerateLink`, the Invoice lines of `.claude/rules/server.md` and the link text in `epic-5-context.md`; earlier notes stay as history.
5. **Rejection invariant (D-A).** CHECK `CK_Invoices_Rejection`: Rejected ⇒ `RejectedOn` and comment set; `RejectedOn` ⇒ comment set; `RejectedOn` ⇒ status Rejected or Canceled. A comment without `RejectedOn` is allowed (Revise keeps it). The `PaidOn` guard stays deferred.
6. **`InvoiceEvent`:** `InvoiceRejected` added to the enum; the type CHECK is built from it, so a migration changes it.
7. **Reactivate** clears `RejectedOn` and the comment; Cancel does not. Its old XML note ("the story that stores the rejection must clear it here") becomes the rule.
8. **Read.** `InvoiceDetails` and `InvoiceResponse` get `RejectedOn` (as stored, like the Estimate's `notApprovedOn`) and `CustomerComment`, only while `RejectedOn` is set (an Invoice that is Rejected, or Canceled after a Reject; confirmed with the BA: a Canceled Invoice keeps showing the comment, as the Estimate does), else null.
9. **Emails: A-A, B-A.** Application `AnswerEmails/`: `AnswerEmailPolicy` (same numbers), `IAnswerEmailOutbox`, `AnswerEmailToSend` (a class whose `ToString` prints only ids), `SendAnswerEmailsHandler`. Per kind: `EstimateAnswerEmail`/`InvoiceAnswerEmail`, their data and `…Outbox` (own fixed SQL, reads through `IgnoreQueryFilters`, every join on the event's `ProviderId`); shared text helpers in `AnswerEmailText`. Infrastructure: `AnswerEmailWorker`, `AnswerEmailOptions` (section `AnswerEmail`). The Estimate keeps its log names (ids 2301–2303, 2305, 2306); the Invoice gets new ones; the worker's `EstimateAnswerEmailPassFailed` (2304) becomes `AnswerEmailPassFailed`.
10. **Migrations (two):** `AddInvoiceRejection` (type CHECK, `CK_Invoices_Rejection`, and the cascade of the events' key, see 10a); `AddInvoiceEventEmail` (four columns, index `IX_InvoiceEvents_EmailDue`, C-A: `UPDATE InvoiceEvents SET EmailSentAt = OccurredAt`). Each tested for columns, CHECKs, `Down`, no pending model changes.
10a. **Events go with a deleted Invoice (found in review, changed in `AddInvoiceRejection`).** The key `FK_InvoiceEvents_Invoices_InvoiceId` was restrict, on the idea that only a Paid Invoice has events. A Rejected Invoice that is Pending again (after Revise, or after Cancel and Move to Active) has an `InvoiceRejected` event and can be deleted, by its own Delete or with its Job, so the restrict gave an unhandled foreign key error and a 500. The key now cascades, as `EstimateEvents` does (the Provider's key stays restrict: SQL Server refuses a second cascade path). **Reason:** the event is only the record of an answer to an Invoice that no longer exists; a Paid Invoice, whose Job is Completed, is never deleted, so no payment record is lost. Tests: Delete after Reject and Revise, Delete after Reject, Cancel and Move to Active, and Delete of the Job; the `AddInvoiceRejection` migration test.
11. **Order of work:** merge and renames in their own commit; stubs and failing tests; code.
12. **Tests** (each fails on an assertion or a stub, never on a compile error):

| Area | Cases | Project |
| --- | --- | --- |
| Reject | trimmed comment, Provider's day (11:30 PM Los Angeles), version + 1, one event, Job still Active; `<b>` stored as text | Domain, Application, Api |
| Comment | empty → `comment_required`; 1,000 ok, 1,001 and a 16 KB body → `comment_too_long`; refusals answer 404, 410 or 409 before a comment error | Application, Api |
| Refusals | unknown, deleted, expired → 404; Canceled → 410; second Reject, Reject after Paid → 409 with the answer; stale → 409; two at once → one wins; Edit and Delete after Reject → `not_pending`; lost save saves nothing | Application, Infrastructure, Api |
| Public route | headers, 61st request → 429, `{redacted}` log line, writes only for the token's Provider | Api |
| Revise | new totals, same number, date, token; link + 7 days, version + 1, `rejectedOn` null, comment stored; expired link works again; same items ok; current tax; a second Reject replaces the comment; Paid in cash after a Revise passes `CK_Invoices_Rejection` (the kept comment, no `RejectedOn`) | Domain, Application, Api |
| Revise refusals | Pending, Paid, Canceled → `not_revisable`; stale → 409 first; Edit's item errors; Provider B → 404; no token → 401 | Domain, Api |
| Reactivate, read | Reject → Cancel → Move to Active: Pending, no rejection, link expired until Generate link; Cancel keeps both; Provider's `GET` has `rejectedOn` and the comment only as specified; Job's `invoice` shows Rejected | Domain, Api |
| Invariant | CHECK refuses Rejected without comment, `RejectedOn` without comment, Pending or Paid with `RejectedOn`; accepts Pending with a comment only | Infrastructure |
| Emails | Rejected and Paid: subject, text, total, date, account email; escaped comment with break; no link; Pay → one Paid, Reject → one Rejected, cash → none | Application, Infrastructure, Api |
| Delivery | fails twice then works → one email; 3 failures → left unsent; restart → sent; never twice; two workers never claim one event; only to the owner; no PII in logs | Application, Infrastructure |
| Estimate emails, migrations | renamed Estimate tests pass with only names changed, same log names; the backfill marks old rows sent, new ones due | all |

## 5. Risks and impact
1. **Rename across the Estimate's working emails** (about 15 files): the compiler and the renamed tests are the proof; its own commit.
2. **Config section renamed** (`EstimateAnswerEmail` → `AnswerEmail`): an override under the old name would be ignored silently. The repository has none (Compose, Bicep, `.env.example`, workflows; only the test host, updated). Azure env vars are checked with `az containerapp show`.
3. **Log key renamed:** `EstimateAnswerEmailPassFailed` → `AnswerEmailPassFailed` (the pass now covers both kinds). The developer confirms no alert on it exists.
4. **Races:** Reject, Pay and Cash on one Invoice are settled by the `Version` concurrency token: one wins, the others get 409 (tested). Reject needs no Job change.
5. **CHECK on `Invoices`:** a later writer that breaks it gets a database error, so Revise and Reactivate must stay the only clearers; the tests pin the three rules.
6. **Emails:** the known window of 4.10-T1 (a mark that fails after a send means a second mail after the lease). The comment is free text: escaped in HTML, never logged. The backfill runs once and does not touch new rows.
7. **Security:** Reject is anonymous: 128-bit token, rate limited, never logged, writes only for the token's Provider.
8. **Size:** the PR limit is 1,000 lines; split like 5.9-T1: the note with stubs and failing tests, then the code; generated files skipped by reviewers.
9. **Story 6.6** ([#573](https://github.com/Reenbit/camp-2026-mmartsinko/issues/573)) describes richer emails (Paid subject without total, "Hello," and a box, a link "Open the job in HandyMate"). The code has none of it, so this card is built as written; if 6.6 is built later, only the two `Create` functions change.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core 10 (rate limiting, `BackgroundService`), EF Core 10 (two migrations, raw SQL outbox), SQL Server 2022 / Azure SQL.
- xUnit, NSubstitute, Testcontainers.MsSql, Mvc.Testing, `FakeTimeProvider`; Mailpit locally; NSwag 14 and Angular 22 (generated client and `error-messages.ts` only). No new packages.

## 7. Questions for the BA/QA intern
None. Decided as the Estimate does: `rejectedOn` and the comment on the Provider's `GET`, and the texts of the three new errors. Story 6.6 differs only on its card (risk 9).

## 8. Estimate
**2 hours.**
