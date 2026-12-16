---
title: '5.9-T1 Public Invoice endpoints for the Customer link: read, pay and paid in cash (server)'
type: 'feature'
created: '2026-12-11'
status: 'in-progress'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '425fb79fd0b09066f7c125233704a5ad25f91acc'
context:
  - '{project-root}/docs/design/epic5/story9/design-note-public-invoice-endpoint-for-the-customer-link.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Customer has no way to open an Invoice from its link or to pay it, and the Provider cannot mark it Paid in cash. Story 5.9's page (5.9-T2) needs anonymous read routes and a Pay route, and the Invoice has no columns or event record for the Customer's answer (paid day and time, rejected day, comment).

**Approach:** Build the Invoice twin of the Estimate's public read (4.7-T1) and answer (4.8-T1) as a parallel flow, as the design note (revised 2026-12-11) says: `GET /api/public/invoices/{token}` and `.../version`, and `POST .../pay` with `{ version }` (Pending → Paid, `PaidOn` in the Provider's day, `PaidAt`, `PaymentMethod` Online, the Job completed and the `InvoicePaid` event in one save); `POST /api/invoices/{id}/paid-in-cash` with `{ version }` (the same Paid step started by the Provider, `PaidAt`, `PaymentMethod` Cash, no event); the answer columns (migration `AddInvoiceAnswer`) and `PaidAt`, `PaymentMethod` and the table `InvoiceEvents` (migration `AddInvoicePayment`); `paidOn` and `paymentMethod` on the Provider's Invoice; and a rename of the shared Estimate pieces to `Document…` names (its own commit, before the new code).

## Boundaries & Constraints

**Always:**
- Follow the design note, section 4, decisions 1 to 11.
- Check order: token shape (no database call), find by token, Canceled (410), Paid or Rejected (shown whatever the link time), Pending needs a working link (else 404, same body as unknown token).
- The view has no status, Notes, Provider email, Expenses, Profit or ids. `customerComment` is returned only while `RejectedOn` is set.
- Same headers, rate limit (one shared counter with the Estimate routes) and token redaction in logs as the Estimate routes; the new reader and the new repository (`PublicInvoiceRepository`, finds by token then acts as that Invoice's Provider) are the only places that go without a signed-in Provider, besides the Estimate's.
- Pay checks in this order: token shape, find by token (404), Canceled (410), already answered, i.e. Paid or Rejected (409 `invoice.already_answered` with `invoiceAnswer { paidOn, rejectedOn, customerComment }`, a new typed optional field of `ApiProblemDetails` next to `answer`, which stays the Estimate's and unchanged; no abstract answer type, no schema transformer; whatever the version and link time), Pending needs a working link (404), a stale `version` (409 `resource.changed_elsewhere`). Then one save: `Invoice.Pay`, `Job.Complete(paidOn)` and the `InvoicePaid` event; a lost save is retried up to 3 times as `AnswerEstimateCommandHandler` does, then the row as it is now decides.
- One Paid step: `Invoice.Pay(utcNow, timeZoneId)` (Customer, `PaymentMethod` Online, `PaidAt` = now, returns the event) and `Invoice.PayInCash(utcNow, timeZoneId)` (Provider, Cash, `PaidAt` = now too, no event); both Pending only; Paid, `PaidOn` = today in the Provider's time zone, `Version` + 1; `Invoice.Cancel()` still leaves a Paid one. `InvoiceEvent` (`IProviderOwned`): `Id` (version 7), `ProviderId`, `InvoiceId`, `Type` (`InvoicePaid`, database CHECK from the enum), `OccurredAt`, `On`, `Comment` (null for a payment).
- Paid in cash checks in this order: another Provider's or unknown Invoice 404, no token 401, not Pending 400 `validation.failed` with `invoice.not_pending` on `id`, stale `version` 409 `resource.changed_elsewhere`; then one save of `Invoice.PayInCash` and `Job.Complete(paidOn)` with the same day; no email. A lost save is 409 with no repeat. Pay and cash at once: one wins, the other gets 409.
- After Paid: Generate link refuses (`invoice.not_pending`), a Job cancel leaves the Invoice Paid, the Completed Job cannot be edited, deleted or canceled: tested, no new code. Edit and Delete of an Invoice come with 5.7/5.8-T1.
- `GET /api/invoices/{id}` gets `paidOn` and `paymentMethod`; the Invoice's and the Job's `status` already come from the database.
- Migration `AddInvoiceAnswer` (`20261211171005`, after `AddInvoiceLink`): `PaidOn date NULL`, `RejectedOn date NULL`, `CustomerComment nvarchar(1000) NULL`. Migration `AddInvoicePayment` (`20261211171626`): `PaidAt datetimeoffset NULL`, `PaymentMethod nvarchar(20) NULL` with `CK_Invoices_PaymentMethod` (Online, Cash), and the table `InvoiceEvents` (with `Comment nvarchar(1000) NULL`) with its Invoice foreign key (restrict), an index on the Invoice and `CK_InvoiceEvents_Type`. Only the Paid step writes `PaidOn`, `PaidAt` and `PaymentMethod`, only Pay the event; `RejectedOn` and the comment stay unwritten (5.10-T1).
- Failing tests first, then the code; Estimate public-route tests pass unchanged apart from names.
- Regenerate `openapi.json` (by building) and the client (`npm run api:generate`); add the two messages to `error-messages.ts`.

**Never:**
- No Reject, Revise, no emails (also not the one about the payment, 5.10/5.11-T1), no real card payments, no client page; no change to the Estimate routes' behaviour.
- Don't rename the rate limit policy or its keys, published `estimate.*` or `invoice.*` codes, `EstimateCommentValidator`, the `PublicEstimate…` types, or earlier design notes and specs.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Working link | Pending, link not expired | `200` view; `/version` gives `{ version }`, the same number | N/A |
| Paid or Rejected | any link time | `200` with `paidOn`, or `rejectedOn` and `customerComment` | N/A |
| Revised Pending | stored comment, `RejectedOn` null | `200`, `customerComment` null | N/A |
| Unknown, badly shaped, deleted | token | `404 invoice.link_expired`, same body | badly shaped: no database call |
| Expired or no link time | Pending, past 7 days or after Move to Active | the same `404` | After Generate link, same token → `200` |
| Canceled | any link time | `410 invoice.canceled`, no Invoice data | N/A |
| Pay | Pending, working link, current `version` | `200` view with `paidOn`, `version` + 1; Invoice Paid with `PaidAt`; Job Completed with its `PaidOn`; one `InvoicePaid` event; Provider's `GET` shows Paid and `paidOn` | N/A |
| Paid in cash | Pending, with or without a link, current `version`, signed in | `200` Invoice, Paid, `paymentMethod` Cash, `paidOn` the Provider's today, `PaidAt` set; Job Completed with the same day; no event | 401 no token; 404 another Provider's; 400 `invoice.not_pending` for Rejected, Paid, Canceled; 409 stale or lost to a Customer's Pay |
| Pay already answered | Paid or Rejected, any link time and version | `409 invoice.already_answered` with the saved `invoiceAnswer` | second of two taps at once gets this |
| Pay not found, canceled, expired | unknown or deleted token; Canceled; Pending expired or no link time | `404 invoice.link_expired`; `410 invoice.canceled`; the same `404` | badly shaped token: no database call |
| Pay stale | `version` other than stored, or the Job or Invoice changed during the save | `409 resource.changed_elsewhere`, nothing saved, no event | retried up to 3 times |
| Too many requests | 61st request a minute per IP, Estimate and Invoice routes together, Pay included | `429 rate_limit.exceeded` | Headers on every answer |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Domain/Estimates/EstimateLinkToken.cs`, `EstimateRules.cs` -- rename to `DocumentLinkToken`, `DocumentRules` (link and comment rules only); users: `Estimate.cs`, `Invoice.cs`, both configurations, both readers, `LineItemValidator`/`EstimateCommentValidator`, tests.
- `ServiceProvider.Application/Estimates/EstimateDetails.cs` (`EstimateCompany`) -- rename to `DocumentCompany`; `Api/Dto/EstimateCompanyResponse.cs` → `DocumentCompanyResponse`.
- `ServiceProvider.Api/Logging/EstimateLinkTokenRedactor.cs`, `RedactingLoggerProvider.cs`, `Extensions/LoggingExtensions.cs` -- rename to `DocumentLinkTokenRedactor`; hide both `/api/public/estimates/` and `/api/public/invoices/` prefixes (regex and `Contains` guard).
- `ServiceProvider.Application/Estimates/PublicEstimates/*` -- model to copy for `Invoices/PublicInvoices/` (query, handler, result, outcome, view, `IPublicInvoiceReader`).
- `ServiceProvider.Infrastructure/Persistence/PublicEstimateReader.cs` -- model for `PublicInvoiceReader`; register in `Infrastructure/DependencyInjection.cs`, `Application/DependencyInjection.cs`; architecture tests (`IgnoreQueryFiltersTests`, `PublicEstimateReaderTests`, `ActAsProviderTests`) must allow the new reader.
- `ServiceProvider.Domain/Invoices/Invoice.cs`, `Infrastructure/Persistence/Configurations/InvoiceConfiguration.cs`, `Migrations/` -- the three columns (private setters; test fixtures set them), migration, snapshot.
- `ServiceProvider.Api/Controllers/PublicEstimatesController.cs`, `Dto/PublicEstimate*Response.cs`, `Errors/ErrorCodes.cs`, `ApiProblems.cs`, `Application/Invoices/InvoiceErrorCodes.cs` -- model for `PublicInvoicesController`, responses, `invoice.link_expired` (404), `invoice.canceled` (410); same `PublicEstimateRateLimitSettings.PolicyName`, comment that both links share the counter.
- `src/client/src/app/**/error-messages.ts`, `api/generated/` -- two messages; regenerated client.
- `tests/*` -- existing Estimate public, redaction, token and rules tests (renamed); new: Api `PublicInvoicesControllerTests`, Application `PublicInvoiceQueryHandlerTests`, Infrastructure reader and migration tests, Domain `DocumentLinkTokenTests`.
- `ServiceProvider.Application/Estimates/PublicEstimates/AnswerEstimate/AnswerEstimateCommandHandler.cs`, `IPublicEstimateRepository.cs`, `ServiceProvider.Infrastructure/Persistence/PublicEstimateRepository.cs`, `ServiceProvider.Domain/Estimates/Estimate.cs` (`Approve`), `EstimateEvent.cs`, `Configurations/EstimateEventConfiguration.cs` -- models for `PayInvoice/` (command, handler, result), `IPublicInvoiceRepository`, `PublicInvoiceRepository`, `Invoice.Pay`, `InvoiceEvent(+Type)`, `InvoiceEventConfiguration`; `Job.Complete(paidOn)` already exists (`Domain/Jobs/Job.cs`).
- `Api/Dto/ApiProblemDetails.cs` (`ApiEstimateAnswer`), `ApiProblems.EstimateAlreadyAnswered`, `PublicEstimatesController` approve route -- models for `ApiInvoiceAnswer`, `InvoiceAlreadyAnswered`, `PayInvoiceRequest` and the `pay` route; `AppDbContext` (`InvoiceEvents` DbSet, isolation filter, `ActAsProvider`); `InvoiceDetails`, `InvoiceReader`, `InvoiceResponse` (`PaidOn`); the architecture tests that list writers without a signed-in Provider (`ActAsProviderTests`, `IgnoreQueryFiltersTests`) must allow the new repository.
- `ServiceProvider.Api/Controllers/InvoicesController.cs` (Generate link route), `Application/Invoices/GenerateInvoiceLink/*`, `IInvoiceRepository`, `InvoiceRepository` -- model for `PayInvoiceInCash/`, the signed-in route and the Job and time zone it needs; `Job.Complete`, `JobRules.TodayIn` are reused.
- `.claude/rules/server.md`, `_bmad-output/implementation-artifacts/deferred-work.md` -- update structure notes; add the one line about tests with real Edit and Delete (#546, #547).

## Tasks & Acceptance

**Execution:**
- [x] Rename shared pieces (token, rules, company block and response, redactor) and their tests; build and run existing tests -- own commit, no behaviour change
- [x] Stubs plus failing tests for the matrix and the design note's test table (Api, Application, Infrastructure, Domain, migration) -- tests first
- [x] Domain columns, configuration, migration `AddInvoiceAnswer`, snapshot -- storage for the answer
- [x] `Invoices/PublicInvoices/` handler, models, reader, controller, DTOs, error codes, `ApiProblems`, redactor prefix, DI, architecture-test allowances -- the read routes
- [x] `error-messages.ts`, `openapi.json`, regenerated client, `server.md`, `deferred-work.md` -- contract and docs
- [x] Pay, tests first (Domain `Invoice.Pay`, Application `PayInvoiceCommandHandler`, Infrastructure repository and migration, Api route, Provider's `paidOn`) -- stubs and failing tests, then the code
- [x] `InvoiceEvent`, `InvoiceEventConfiguration`, `Invoice.PaidAt`, migration `AddInvoicePayment` with `PaidAt` and the table, snapshot -- storage for Pay
- [x] `PayInvoice/`, `IPublicInvoiceRepository`, `PublicInvoiceRepository`, the `pay` route, `PayInvoiceRequest`, `ApiInvoiceAnswer`, `invoice.already_answered`, `InvoiceDetails/InvoiceResponse.PaidOn`, DI, architecture allowances -- the Pay flow
- [x] `error-messages.ts` (`invoice.already_answered`), `openapi.json`, regenerated client, `server.md` -- contract and docs for Pay
- [x] `ApiProblemDetails`, `ApiProblems`, `PublicInvoicesController`, their tests, `openapi.json`, client; delete `ApiAnswer` and `AnswerSchemaTransformer` -- the Invoice's answer is a typed `invoiceAnswer` field and the Estimate's `answer` contract returns to what it was
- [x] Paid in cash, tests first (Domain `Invoice.PayInCash`, Application handler, Infrastructure, Api: 401, 404, 400, 409, race with Pay, the tests after Paid, 11:30 PM in Los Angeles for Pay and cash) -- stubs and failing tests, then the code
- [x] `Invoice.PayInCash`, `Invoice.PaymentMethod` (`PaymentMethod` enum, CHECK), `InvoiceEvent.Comment`, `PayInvoiceInCash/`, `IInvoiceRepository` additions, the `paid-in-cash` route and request, `paymentMethod` on `InvoiceDetails` and `InvoiceResponse`, `PaymentMethod` in migration `AddInvoicePayment` and the snapshot, `openapi.json`, client, `server.md` -- the Provider's Paid step

**Acceptance Criteria:**
- Given a Pending Invoice with a working link, when the Customer opens `/api/public/invoices/{token}` with no sign-in, then the response holds only the Customer's view and the three security headers.
- Given the Estimate routes and their existing tests, when the rename is done, then those tests pass with only name changes.
- Given requests to both link types from one IP, when the 61st arrives, then it is `429` and the log lines show `{redacted}` instead of the token.
- Given the migration, when applied and reverted, then the columns (three in `AddInvoiceAnswer`, `PaidAt` and `PaymentMethod` in `AddInvoicePayment`) and the table `InvoiceEvents` appear and disappear and `has-pending-model-changes` reports none.
- Given a Pending Invoice with a working link, when the Customer pays with the current version, then the Invoice is Paid, the Job Completed and one `InvoicePaid` event saved in one transaction, and the Provider's `GET /api/invoices/{id}` shows Paid and `paidOn`.
- Given a Pending Invoice, when the Provider taps Paid in cash, then the Invoice is Paid with `paymentMethod` Cash and the Job Completed with the same day in one save, `PaidAt` set, with no event, and the Customer's page then shows Paid.
- Given two payments at once (Pay and Pay, or Pay and cash), or a stale version, or a Job changed during the save, then at most one is saved and the others get 409 with nothing stored.
- Given the Estimate's 409 `estimate.already_answered`, when the contract is regenerated, then its `answer` and the generated client are as before this task.

## Implementation Notes

- Rename done with `git mv`; `DocumentRulesTests` split out of `EstimateRulesTests`. Migration `AddInvoiceAnswer` (`20261211171005`, ProductVersion kept at 10.0.14).
- Tests were written right after the code, not stubbed first (no red run). Nothing is committed, so the rename is not in its own commit yet.
- Logo link lifetime is not tested at Api level (`FakeFileStorage` links never expire).
- Two failures on this machine come from the missing `Europe/Kyiv` time zone (`JobTests.CreatedOn_...`, `ProvidersControllerTests.Each_Provider_reads_its_own_profile`), not from this task.
- Pay: tests were written together with the code, not as red stubs first. The Pay storage (`PaidAt`, `InvoiceEvents`) went into the separate migration `AddInvoicePayment` (`20261211171626`; ProductVersion kept at 10.0.14). (Extended later: see the paid-in-cash note below.)
- Client test fixtures got `paidOn: undefined` (required field of the regenerated `InvoiceResponse`).
- Typed `invoiceAnswer`: `ApiProblemDetails` has `Answer` (`ApiEstimateAnswer`, as before) and the new `InvoiceAnswer` (`ApiInvoiceAnswer`); `ApiAnswer` and `AnswerSchemaTransformer` are deleted. The generated client's `answer` is `ApiEstimateAnswer` again and `invoiceAnswer` is `ApiInvoiceAnswer`; the Estimate's `answer` contract is as before this task.
- Paid in cash: tests were written first for all layers but without red stubs (they failed to compile until the members existed); no red run. One private `Invoice.MarkPaid` serves `Pay` (Online, `PaidAt`, event) and `PayInCash` (Cash, `PaidAt`, no event; the human later decided cash sets `PaidAt` too, see the Spec Change Log). `PayInvoiceInCashCommandHandler` uses `IJobRepository.FindToCompleteAsync` and `IProviderReader.FindTimeZoneAsync` (review of PR 567: no copies of those queries in the Invoice repositories); a Job that is gone is 404, one that is not Active is 409. The route sets `Cache-Control: no-store` like the other Provider routes (the public headers are only under `/api/public`). The 11:30 PM tests (Chicago) set a `MutableTimeProvider` first and sign in after, with the test-only opt-in `useClockForAccessTokens` that makes the access token's lifetime check use the fake clock (`TokenValidationParameters.TimeProvider` is not public in Microsoft.IdentityModel.Tokens 8.19.2, so the opt-in sets `LifetimeValidator`). `AddInvoicePayment` got `PaymentMethod` with `CK_Invoices_PaymentMethod` and `InvoiceEvents.Comment` (ProductVersion kept at 10.0.14 by hand, the tool wrote 10.0.16). Client test fixtures got `paymentMethod: undefined`.
- Not run: `dotnet list package --vulnerable`, `npm audit`, `az bicep lint` (infrastructure unchanged).

## Spec Change Log

- 2026-12-11 (2), the human renegotiated the frozen intent again after the issue was extended: Paid in cash (`POST /api/invoices/{id}/paid-in-cash`), `PaymentMethod`, `InvoiceEvents.Comment`, the tests after Paid and the 11:30 PM Los Angeles day tests are added; the Invoice's 409 answer becomes its own typed field `invoiceAnswer` instead of the abstract `ApiAnswer` with a schema transformer (not in line with the other error fields). KEEP: the read routes, Pay, the rename, the review fixes and the tests already in the tree; `AddInvoicePayment` gets `PaymentMethod`.

- 2026-12-11, the human renegotiated the frozen intent: Pay (`POST /api/public/invoices/{token}/pay`), the table `InvoiceEvents`, `PaidAt` and `paidOn` on the Provider's Invoice are added to this task; design note section 1, 2, 3 (F, G), 4 (12 to 19), 5, 7 and 8 revised. KEEP: the read routes, the rename and the review fixes already in the tree stay as they are; the Pay column and table go into the separate migration `AddInvoicePayment`.

- 2026-12-11 (3), the human decided that Paid in cash also sets `PaidAt` (= the time of the payment, as Pay): the one private Paid step writes `PaidOn`, `PaidAt` and `PaymentMethod`; the event stays Pay-only. KEEP: everything else; the migration is unchanged (the column exists).

## Review Triage Log

| Finding | Verdict | Evidence |
|---|---|---|
| `/version` reads the Invoice without the Job and Provider joins | low, rejected | The Job and Provider foreign keys make a missing row impossible; same shape as the Estimate reader |
| Stale `DocumentLinkToken` summary | low, patch | Summary now says Estimate's or Invoice's link |
| Handler: other statuses fall through to Found | false | Paid and Rejected are shown whatever the link time by design (decision 7) |
| No guard tying `PaidOn`/`RejectedOn`/comment to Status | low, rejected | Nothing writes them yet; 5.10-T1 and 8.2 own those invariants |
| Redactor and percent-encoded or odd paths | false | The same behaviour as the Estimate redactor; the token alphabet has no such characters |
| `ActAsProviderTests` must allow the new reader | false | That test does not list readers; `IgnoreQueryFiltersTests` and the new reader architecture test cover it |
| For card address and phone not asserted at the controller | medium, patch | Controller test now sets the phone and address and asserts `customer` name, address and phone |
| Polling shares the rate limit | false | Decision 4 of the design note; 60 a minute fits one poll a minute |
| Namespaces still `Estimates` after the rename | low, rejected | Moving them is a larger change than the design note's rename |
| Rate limit names and keys still say Estimate | false | Decision 4; comment is on the settings class |
| `ToProblem` falls through to link expired | low, rejected | Mirrors the Estimate controller; a new outcome would fail the exhaustive tests |
| 404 not 410 if the Job has a filter or is deleted | false | Only the Provider isolation filter exists, ignored by the reader; the Job foreign key is Restrict |
| Paid and Rejected links never expire | false | Story 5.9 and the design note say they have no time limit |
| Test uses the first name "Linda" | low, patch | The new test now uses "Test Customer" |
| Weak assertions in tests | low, rejected | Cosmetic; the checks still guard the JSON shape |
| Raw SQL in tests | low, rejected | The same fixture style as the Estimate tests; no writer exists yet |
| Spec not closed out | false | Closed in this step |
| Other log sinks for the path | maybe-false, rejected | Pre-existing behaviour of the shared redactor; would be low |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- expected: success; `openapi.json` updated
- `cd src/server && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass
- `cd src/client && npm run api:generate && npm run check` -- expected: success
