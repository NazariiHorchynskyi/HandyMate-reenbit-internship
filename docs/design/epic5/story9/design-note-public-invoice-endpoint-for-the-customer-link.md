# Design Note: 5.9-T1. Public Invoice endpoints for the Customer's link (read, pay and paid in cash)
**Task:** [5.9-T1 Public Invoice endpoint for the Customer's link, Pay and Paid in cash (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/553) (Story 5.9: "Customer opens the Invoice link and pays")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-11

## 1. What this touches
Two anonymous read routes for the Customer's Invoice page, the Invoice twin of the Estimate link read (4.7-T1): `GET /api/public/invoices/{token}` (the Customer's view) and `GET /api/public/invoices/{token}/version` (`{ version }` for the page's poll). The page is `/i/{token}` (5.9-T2). Server only, tests first; the client is only regenerated. The Customer's **Pay** is built here too (`POST /api/public/invoices/{token}/pay`: Pending → Paid, the Job completed, the `InvoicePaid` event), with the Provider's side of it (`paidOn` on the Invoice, `Paid` in the Job). **Paid in cash** (`POST /api/invoices/{id}/paid-in-cash`, signed in, Story 8.9) is built here too, as it shares the Paid step. By the BA's decision of 11 Dec 2026 payment belongs to Stories 5.9 to 5.11, not to Epic 8: the simulated Pay and the Paid Job are built here. Reject (5.10/5.11-T1), the emails, also the one about the payment (5.10/5.11-T1), Revise (5.11-T1), real card payments (Release 2) and the page itself are not built here.

**New for the Invoice (parallel to the Estimate's public flow, not merged with it):**
- **Domain and database:** five nullable columns on `Invoice`, in two migrations (`AddInvoiceAnswer`: `PaidOn`, `RejectedOn`, `CustomerComment`; `AddInvoicePayment`: `PaidAt`, `PaymentMethod` and the table `InvoiceEvents`): `PaidOn` and `RejectedOn` (`date`, the Provider's day), `PaidAt` (`datetimeoffset`, the moment of the payment, online or cash), `PaymentMethod` (`nvarchar(20)`: `Online` or `Cash`, with a CHECK) and `CustomerComment` (`nvarchar(1000)`); and the table `InvoiceEvents`, the record of the Customer's answer (type, time, day, comment), as `EstimateEvents` is. **Only the Paid step (Pay and Paid in cash) writes `PaidOn`, `PaidAt` and `PaymentMethod`, Pay also the `InvoicePaid` event**; 5.10-T1 writes `RejectedOn` and `CustomerComment` (and adds its own event type), and the tests set them with a fixture until then. This closes the Open question of the card: the columns come here, because the read needs them and 5.10-T1 already counts on it.
- **Domain:** one Paid step on the Invoice, `Invoice.Pay(utcNow, timeZoneId)` (the Customer, `Online`, returns the event) and `Invoice.PayInCash(utcNow, timeZoneId)` (the Provider, `Cash`, no event), both Pending only: Paid, the day in the Provider's time zone, `PaymentMethod`, `Version` raised; `InvoiceEvent` and `InvoiceEventType` (`InvoicePaid`), `InvoiceRule.AlreadyAnswered`; the Job is completed by the existing `Job.Complete(paidOn)` with the same day.
- **Application:** `Invoices/PublicInvoices/`: `PublicInvoiceQuery`, `PublicInvoiceQueryHandler`, `PublicInvoiceResult` and `PublicInvoiceOutcome` (`Found`, `LinkExpired`, `Canceled`), the Customer's view (`PublicInvoiceView`), `IPublicInvoiceReader`; for Pay: `PayInvoice/` (`PayInvoiceCommand`, `PayInvoiceCommandHandler`, `PayInvoiceResult`) and `IPublicInvoiceRepository` (find by token, tracked, with the Provider's time zone and the Job; add the event; save); for Paid in cash: `PayInvoiceInCash/` (command, handler, result) through the signed-in `IInvoiceRepository`, which gains the Job and the Provider's time zone. `InvoiceErrorCodes.LinkExpired` = `invoice.link_expired`, `Canceled` = `invoice.canceled` and `AlreadyAnswered` = `invoice.already_answered`. The Provider's side: `InvoiceDetails.PaidOn` and `PaymentMethod`.
- **Infrastructure:** `PublicInvoiceReader`, the twin of `PublicEstimateReader`: the one place that ignores the Provider isolation filter, starts from the token, projects a small model; `PublicInvoiceRepository`, the twin of `PublicEstimateRepository`: the one writer without a signed-in Provider (finds by token, then acts as that Provider); `InvoiceEventConfiguration`; `InvoiceReader` reads `PaidOn` and `PaymentMethod`.
- **Api:** `PublicInvoicesController` (`api/public/invoices/{token}`: the two reads and `pay`), `PublicInvoiceResponse`, `PublicInvoiceItemResponse`, `PublicInvoiceVersionResponse`, `PayInvoiceRequest` (`{ version }`), `ApiInvoiceAnswer`; in the signed-in `InvoicesController`: `POST api/invoices/{id}/paid-in-cash` with `PayInvoiceInCashRequest` (`{ version }`); `ErrorCodes.InvoiceLinkExpired`, `InvoiceCanceled` and `InvoiceAlreadyAnswered`; `ApiProblems.InvoiceLinkExpired()` (404), `InvoiceCanceled()` (410) and `InvoiceAlreadyAnswered(answer)` (409); `InvoiceResponse.PaidOn` and `PaymentMethod`; `error-messages.ts`; `openapi.json` and the generated client.

**Shared with the Estimate link (4.7-T1), and renamed to document-neutral names** (decision 3, section 4):
- the token: `EstimateLinkToken` → `DocumentLinkToken` (`New`, `IsWellFormed`, `Length`);
- the 7 days and "works", and the comment rules: `EstimateRules.LinkLifetime`, `IsLinkWorking`, `CommentMaxLength`, `CleanComment` → `DocumentRules`;
- the company block: `EstimateCompany` → `DocumentCompany`, `EstimateCompanyResponse` → `DocumentCompanyResponse` (read with `ProviderProfile`, which is already neutral);
- the log token redactor: `EstimateLinkTokenRedactor` → `DocumentLinkTokenRedactor`, now also hiding `/api/public/invoices/{token}`;
- reused with no change: the `/api/public` headers middleware (no-store, noindex, no-referrer, set by path prefix before the rate limiter), the rate limit policy.

## 2. Data flow
**Read** (`GET /api/public/invoices/{token}`, no sign-in; an access token sent along is ignored):
1. `DocumentLinkToken.IsWellFormed(token)`: a token that is not 22 characters of `A-Z a-z 0-9 - _` is `404 invoice.link_expired`, with no database call.
2. `PublicInvoiceReader` finds the Invoice by the token (exact, case-sensitive match: the column is `Latin1_General_BIN2` with the unique index `IX_Invoices_LinkToken`), joined to its Job and Provider. Nobody found (unknown token, or the Invoice was deleted, 5.8) → the same `404 invoice.link_expired`.
3. The checks, in this order, on the stored status and `LinkExpiresAt` (one clock reading):
   1. **Canceled** → `410 invoice.canceled`, no Invoice data, whatever the link time;
   2. **Paid** or **Rejected** → the view with its answer, whatever the link time;
   3. **Pending** → the view when `DocumentRules.IsLinkWorking(LinkExpiresAt, now)`; an expired link, or no link time (after Move to Active, 5.4) → the same `404 invoice.link_expired`, with the same body as an unknown token.
4. The view (`200`, `PublicInvoiceResponse`) holds only what the page shows: the company block (`logoUrl` short-lived and signed, or null; business name; phones; address), `number`, `jobTitle` (live), `createdOn`, the For card (`customerName`, `address`, `customerPhone`, copied on the Invoice), the Line items in the order entered (name, unit price, type, taxable, quantity), `subtotal`, `taxName`, `taxRate`, `tax` (null with no Taxable item), `total`, `version`, and the answer: `paidOn`, or `rejectedOn` with `customerComment`. No status, Notes, Provider email, Expenses, Profit or ids.
5. `customerComment` is read as `RejectedOn != null ? CustomerComment : null`, as `PublicEstimateReader` does for `NotApprovedOn`. 5.11-T1 clears `RejectedOn` on Revise and keeps the comment until the next Reject, so a revised, Pending Invoice shows no comment.

**Version** (`GET …/{token}/version`): the same steps 1 to 3 on a small state record (status, link time, version); the answer is `200 { version }`, the same number as in the view, or the same 404 or 410.

**Every answer** (errors too) has `Cache-Control: no-store`, `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer`; more than 60 requests a minute from one IP is `429 rate_limit.exceeded`, one counter shared with the Estimate routes. The request log writes `/api/public/invoices/{redacted}` and `/api/public/invoices/{redacted}/version`, never the token.

**Pay** (`POST /api/public/invoices/{token}/pay`, body `{ version }`, no sign-in; an access token sent along is ignored). The checks run in this order, with one clock reading, and the same 404 and 410 as the read:
1. the token shape, then the Invoice by token (`IPublicInvoiceRepository`, tracked, with the Provider's time zone): unknown, badly shaped or deleted → `404 invoice.link_expired`;
2. **Canceled** → `410 invoice.canceled`;
3. **already answered**, checked before the version so a second tap with the old version still hears it: **Paid** or **Rejected** → `409 invoice.already_answered` with the saved answer (`paidOn`, `rejectedOn`, `customerComment`), whatever the version and the link time (a Rejected Invoice must be revised first, 5.11-T1);
4. **Pending** needs a working link, else the same `404 invoice.link_expired`;
5. a `version` other than the stored one → `409 resource.changed_elsewhere` (the Provider edited the Invoice: the page reloads it).
Then, in **one save**: `Invoice.Pay` (Paid, `PaidOn` = today in the Provider's time zone, `PaidAt` = now, `Version` + 1), the Job completed by `Job.Complete(paidOn)` (`Completed`, `Job.PaidOn`, `Job.Version` + 1; the Estimate and the Invoice are left as they are by the Job's cascade), and the `InvoicePaid` event. A save that loses (the Invoice's or the Job's version changed, the Invoice or Job gone) is tried again up to 3 times as the Estimate's answer is, then the row as it is now decides (410, 409 already answered, 404 or changed elsewhere). The answer is `200` with the Customer's view as the read gives it (`paidOn` set, `version` raised by 1). Of two taps at once one is saved and the other is `409 invoice.already_answered`. The same headers, rate limit and log redaction as the reads.

**Paid in cash** (`POST /api/invoices/{id}/paid-in-cash`, body `{ version }`, signed in; Story 8.9): the same Paid step, started by the Provider, with or without a link. The checks, in this order: another Provider's or an unknown Invoice → `404`; no access token → `401`; not Pending (Rejected, Paid or Canceled) → `400 validation.failed` with `invoice.not_pending` on `id` (as Generate link); a `version` other than the stored one → `409 resource.changed_elsewhere`. Then, in one save: `Invoice.PayInCash` (Paid, `PaidOn` = today in the Provider's time zone, `PaidAt` = now, `PaymentMethod` = Cash, `Version` + 1) and `Job.Complete(paidOn)` with the same day. **No event and no email**: the Provider did it themselves (8.3). The answer is `200` with the Invoice as the Provider reads it (`status: Paid`, `paidOn`, `paymentMethod: Cash`). A Customer paying at the same moment: the Invoice's `Version` is a concurrency token, so one save wins and the other gets `409` (`invoice.already_answered` on the Customer's side, `resource.changed_elsewhere` on the Provider's); after cash the Customer's page and `/version` show Paid.

The Provider sees the result with no change to its routes other than two fields: `GET /api/invoices/{id}` has `status: Paid`, `paidOn` and `paymentMethod` (`Online` or `Cash`), and the Job's `invoice` has `status: Paid` (the Job is `Completed`, `paidOn` on the Job). A Paid Invoice refuses Generate link (`invoice.not_pending`) and Cancel leaves it as it is (5.4-T1); its Job cannot be edited, deleted or canceled (3.5). Edit and Delete of the Invoice refuse a Paid one in 5.7/5.8-T1 (#546, #547), not here.

| Endpoint | Success | Errors |
| --- | --- | --- |
| `GET /api/public/invoices/{token}` | `200`, the Customer's view | `404 invoice.link_expired`; `410 invoice.canceled`; `429` |
| `GET /api/public/invoices/{token}/version` | `200 { version }` | the same |
| `POST /api/public/invoices/{token}/pay` | `200`, the Customer's view with `paidOn` | `404 invoice.link_expired`; `410 invoice.canceled`; `409 invoice.already_answered`; `409 resource.changed_elsewhere`; `429` |
| `POST /api/invoices/{id}/paid-in-cash` | `200`, the Invoice, Paid, `paymentMethod` Cash | `401`; `404`; `400 invoice.not_pending`; `409 resource.changed_elsewhere` |

## 3. Alternatives

### A. How the Invoice's public read relates to the Estimate's
#### Option A: A parallel flow: `PublicInvoicesController`, handler, reader, response
- **Pros:**
  - No change to the Estimate public routes, whose tests must pass unchanged (the card).
  - The two views differ (an Estimate has Approve and Not approved, an Invoice Paid and Rejected), and 5.10-T1 and 8.2 will make them differ more.
  - The same choice as the `InvoiceEvent` outbox proposed in 5.10-T1.
- **Cons:**
  - Some similar code: the check order and the reader's join.
#### Option B: One generic "public document" flow for both
- **Pros:**
  - One place for the check order.
- **Cons:**
  - Generics over two entities with different answers; a large change to code that works and is tested (4.7 to 4.11).

### B. Where the three columns are added
#### Option A: Here, in migrations of this task
- **Pros:**
  - The read needs them, and the tests of Paid and Rejected need rows that have them.
  - 5.10-T1 already says "the Invoice columns come with 5.9-T1"; there is no second migration for the same table in two PRs.
- **Cons:**
  - Columns that nothing writes until 5.10-T1 and 8.2.
#### Option B: Each in the task that writes it
- **Pros:**
  - A column arrives with its writer.
- **Cons:**
  - This task could not return `paidOn`, `rejectedOn` or the comment, nor test them; two migrations touch the snapshot.

### C. The names of the pieces the Invoice shares with the Estimate
#### Option A: Keep the `Estimate…` names (as 5.3-T1 did)
- **Pros:**
  - No rename; a smaller diff.
- **Cons:**
  - `EstimateCompany`, `EstimateLinkToken` and `EstimateRules.IsLinkWorking` on an Invoice are misleading, and each new document type spreads them further.
#### Option B: Rename them to `Document…`, except where a rename is costly or risky
- **Pros:**
  - The names say what the pieces are. The rename is mechanical, the compiler finds every use, and the existing tests prove nothing changed.
- **Cons:**
  - About 30 files change for names only (list in section 4); the OpenAPI schema `EstimateCompanyResponse` becomes `DocumentCompanyResponse`, so the generated client changes.

### D. The rate limit policy, its settings and its configuration keys
#### Option A: Keep `public-estimate`, `PublicEstimateRateLimitSettings` and `RateLimiting:PublicEstimate`, and say in a comment that both links share the counter
- **Pros:**
  - No change to environment settings or Bicep; a deployed override keeps working.
- **Cons:**
  - A name that says Estimate for both links.
#### Option B: Rename to `public-link` and `RateLimiting:PublicLink`
- **Pros:**
  - A neutral name.
- **Cons:**
  - A published configuration key: it touches environments, `docker-compose` and the Bicep, and a missed override silently falls back to the default 60.

### E. Fixtures for Edit and Delete (5.7/5.8-T1)
#### Option A: Fixtures now; the tests of Edit and Delete come with 5.7/5.8-T1
- **Pros:**
  - Not blocked by the open PRs #546 and #547; the card already uses fixtures for Paid, Rejected and Revise.
- **Cons:**
  - "An Edit raises the version" is pinned here only through the stored `Version` that the `/version` route reads.
#### Option B: Wait for 5.7/5.8 to be merged
- **Pros:**
  - The tests use the real Edit and Delete.
- **Cons:**
  - Blocks this task on two open PRs for a fixture's worth of difference.

### F. How Pay saves the Invoice, the Job and the event
#### Option A: A new `IPublicInvoiceRepository` with its own handler, as the Estimate's answer
- **Pros:**
  - The same proven shape (`PublicEstimateRepository`, `AnswerEstimateCommandHandler`): find by token, then act as that Provider, so the isolation guard checks the save; one `SaveChanges` is one transaction.
  - The retry on a lost save and the "the row as it is now decides" step are copied, not invented.
- **Cons:**
  - Similar code to the Estimate's answer handler.
#### Option B: Reuse the signed-in Invoice and Job repositories
- **Pros:**
  - No new repository.
- **Cons:**
  - They need a current Provider; the Customer has none. Acting as a Provider would have to be added to them, and the one place that does it today is the Estimate's public repository.

### G. Where the answer of the Customer is recorded
#### Option A: The table `InvoiceEvents` now, with `InvoicePaid` (and `PaidAt` on the Invoice)
- **Pros:**
  - The card asks for it ("the `InvoicePaid` event"); 8.3's email to the Provider reads it, as 4.10-T1 reads `EstimateEvents`; 5.10-T1 adds `InvoiceRejected` to the same table.
  - One migration for the table and the answer columns.
- **Cons:**
  - A table whose only writer in this task is Pay.
#### Option B: No event; the Invoice's own columns only
- **Pros:**
  - Smaller.
- **Cons:**
  - 8.3 and 5.10-T1 would add the table later, and the email would have nothing to send from; the card says otherwise.

## 4. Chosen approach and why
1. **Public read: Option A, parallel.** **Reason:** the Estimate routes stay untouched, and what is shared is only the small pieces named in section 1.
2. **Columns: Option A, here, in two migrations.** `AddInvoiceAnswer` (`20261211171005`, after `AddInvoiceLink`, with the read): `PaidOn date NULL`, `RejectedOn date NULL`, `CustomerComment nvarchar(1000) NULL` (the length from `DocumentRules.CommentMaxLength`). `AddInvoicePayment` (`20261211171626`, with Pay and Paid in cash): `PaidAt datetimeoffset NULL`, `PaymentMethod nvarchar(20) NULL` with `CK_Invoices_PaymentMethod` and the table `InvoiceEvents` (decision 13). The stack has one migration for each of its PRs, so each PR builds and its tests run on their own. Existing Invoices get nulls. This closes Open 1 of the card; no BA decision is needed.
3. **Names: Option B, renamed.** This replaces the decision of 5.3-T1 to keep the Estimate names. **Renamed:**
   - `EstimateLinkToken` → `DocumentLinkToken` (and `EstimateLinkTokenTests` → `DocumentLinkTokenTests`);
   - `EstimateRules.LinkLifetime`, `IsLinkWorking`, `CommentMaxLength`, `CleanComment` → `DocumentRules` (the Estimate-only rules stay in `EstimateRules`);
   - `EstimateCompany` → `DocumentCompany`; `EstimateCompanyResponse` → `DocumentCompanyResponse`;
   - `EstimateLinkTokenRedactor` → `DocumentLinkTokenRedactor` (and its tests), also in `RedactingLoggerProvider`, which only names it;
   - the places that use them: `Estimate`, `Invoice`, both configurations, both readers and their handlers, the Estimate and Invoice details, the tests that name them.

   **Deliberately not renamed:**
   - the rate limit policy, its settings class and its keys (decision 4);
   - the published error codes `estimate.*` and `invoice.*`: a published code is never renamed;
   - `EstimateCommentValidator`, `EstimateErrorCodes.CommentTooLong` and the `estimate.comment_*` codes: the Estimate's answer flow; 5.10-T1 adds the Invoice's own;
   - the `PublicEstimate…` models, reader, handler and controller: the Estimate's own flow, which the Invoice parallels;
   - the earlier design notes and specs: they record what was true then. The rules file `.claude/rules/server.md` is updated at the end of the task.
4. **Rate limit: Option A.** **Reason:** the same policy name on the new controller gives one counter per IP for both links, so the 61st request is `429` across Estimates and Invoices. A comment on the settings class says so.
5. **The log redactor** hides whatever follows `/api/public/estimates/` or `/api/public/invoices/` in the token alphabet, whatever its length: the regex lookbehind and the `Contains` guard both take the two prefixes. Tests for each prefix, with and without `/version`, and a test that the request line of each route is `{redacted}` in the log.
6. **Errors:** `invoice.link_expired` and `invoice.canceled` are added to `InvoiceErrorCodes`, `ErrorCodes` and `ApiProblems` (404 and 410, with the Estimate's wording pattern), and to `error-messages.ts` ("This link has expired.", "This invoice was canceled."); the `error-messages` test must still cover every generated code.
7. **Check order:** as in section 2, step 3: shape, unknown or deleted, Canceled, Paid or Rejected, Pending by link time. Paid is never Canceled, because `Invoice.Cancel()` leaves a Paid Invoice as it is. A Rejected Invoice whose Job is canceled becomes Canceled and shows 410; it comes back Pending, with no `rejectedOn`, when the Job moves to Active (5.4, and 5.10-T1 clears the answer).
8. **Token and indexes:** nothing to add. `IX_Invoices_LinkToken` (`Latin1_General_BIN2`, unique) exists since 5.3-T1; the routes `/estimates/` and `/invoices/` are separate, so an Estimate token never opens an Invoice and the other way round.
9. **Edit and Delete: Option A, fixtures.** **Reason:** an Edit is a raised `Version` and a Delete a removed row, so the tests set `Version` and delete the row through the database. The tests with the real Edit and Delete come with 5.7/5.8-T1 (#546, #547).
10. **Company block:** `DocumentCompany` has `Phones` as a list. The response keeps the list; the page (5.9-T2) shows the first phone.
11. **Tests** (every new test fails on an assertion or a stub, never on a compile error):

| Card point | Test | Project |
| --- | --- | --- |
| Working link | `200` with the fields of section 2, no auth; the JSON holds no Notes, Provider email, Expenses, Profit, status or ids | Api |
| | nothing taxable → `taxName`, `taxRate`, `tax` null | Api |
| | the reader gives the Customer's view, the live Job title and company block, the copied For card, the Line items in order | Infrastructure (SQL Server) |
| Not found | unknown token, badly shaped token (no database call), deleted Invoice: the same `404 invoice.link_expired`, the same body | Api, Application |
| | Pending past 7 days (fixed clock) and with no link time → the same `404` | Api, Application |
| | after Move to Active → `404`; after Generate link the same token → `200` | Api |
| Paid and Rejected | shown past 7 days, with `paidOn`, or `rejectedOn` and `customerComment` (set by fixture) | Api |
| Comment only with `RejectedOn` | a Pending Invoice that has a stored comment and no `rejectedOn` → `customerComment` null (a Revise fixture) | Infrastructure, Api |
| Canceled | working link and expired link → `410 invoice.canceled`, no Invoice data in the body | Api, Application |
| After Revise | a revised Invoice with a new link time → `200` (fixture until 5.11) | Api |
| Versions | the stored `Version` raised (a fixture, until 5.7) → `/version` returns it, the same number as the view; `/version` gives the same 404 and 410 | Api, Application |
| Headers | `no-store`, `noindex`, `no-referrer` on every answer: 200, 404, 410, 429 | Api |
| Rate limit | the 61st request → `429`, one counter shared with the Estimate routes (30 and 31 on each) | Api |
| Logs | the request lines of both routes hold `{redacted}`, never the token; the redactor hides both prefixes, and leaves other text unchanged | Api |
| Logo | the logo link works without sign-in and stops after its lifetime | Api |
| Estimate routes | the tests of the Estimate public routes pass unchanged (after the rename) | Api |
| Rename | the existing Estimate, Invoice, redaction and token tests pass with the new names; `DocumentLinkTokenTests` keeps the token's shape and randomness | Domain, Api |
| Migration | the three columns, their types and `nvarchar(1000)`; existing Invoices get nulls; `Down` removes them; `has-pending-model-changes` reports none | Infrastructure (SQL Server) |

12. **Pay: Option F-A.** The new `IPublicInvoiceRepository` (find by token, tracked, with the Provider's time zone; the Job through the isolation filter as that Provider; `AddEvent`; `SaveChangesAsync`) and `PayInvoiceCommandHandler`, in the order of section 2. **Reason:** the Estimate's answer is the model and its tests are the pattern.
13. **The events and columns: Option G-A.** `InvoiceEvents` (`IProviderOwned`): `Id` (version 7), `ProviderId`, `InvoiceId` (foreign key, restrict), `Type` (`InvoicePaid`; the database CHECK `CK_InvoiceEvents_Type` lists the enum names, so 5.10-T1 extends it), `OccurredAt`, `On`, `Comment` (`nvarchar(1000)` NULL, null for a payment; 5.10-T1 writes the rejection's); an index on the Invoice. `Invoice.PaidAt` is `datetimeoffset` NULL; `Invoice.PaymentMethod` is `nvarchar(20)` NULL with the CHECK `CK_Invoices_PaymentMethod` (`Online`, `Cash`), built from the enum names. The migration `AddInvoicePayment` holds `PaidAt`, `PaymentMethod` with its CHECK and the table `InvoiceEvents`; the three answer columns are in `AddInvoiceAnswer` (decision 2).
14. **Errors:** `409 invoice.already_answered` carries `invoiceAnswer: { paidOn, rejectedOn, customerComment }`, a new typed optional field of `ApiProblemDetails` next to `answer` (the Estimate's) and `duplicate`; a stale `version` is `409 resource.changed_elsewhere`. **Reason:** the error body already has one typed field for each kind of extra data (`errors`, `duplicate`, `answer`); a shared abstract `answer` would change the generated type of the finished Estimate page and need a schema transformer. The Estimate's contract and client stay as they are.
15. **Pay on a Rejected Invoice** is `409 invoice.already_answered` with the rejection in `answer`; the Customer cannot pay what the Provider has to revise first (Epic 5, Story 5.11). A Paid Invoice is never Canceled (`Invoice.Cancel()` leaves it), so Paid is `409`, not `410`.
16. **The Job:** `Job.Complete(paidOn)` runs in the same save; the Job's `Version` is a concurrency token, so a Provider edit of the Job in between makes the save lose and the next try read the row again. A Job that is not Active at that point (Canceled meanwhile) makes the Invoice Canceled too, so the check of step 2 answers `410` on the next try.
17. **The Provider's side:** `InvoiceDetails.PaidOn` and `InvoiceResponse.PaidOn` (`GET /api/invoices/{id}`), read by `InvoiceReader`; the Invoice's `status` and the Job's are read from the database as they are, so `Paid` shows with no further change. Nothing else of the Provider's screens is built here (the client is only regenerated).
18. **Not here:** the emails, also the one about the payment (5.10/5.11-T1 reads `InvoiceEvents`), real card payments (Release 2), Reject (5.10/5.11-T1), the page (5.9-T2). The card's opening line says "the email about it" is built in these tasks, its Not-in-scope list gives the payment email to 5.10/5.11-T1; this task follows the list and records the event (see section 7).
20. **Paid in cash: one Paid step.** `Invoice.Pay` and `Invoice.PayInCash` share one private step (Pending only, Paid, the day, `PaidAt` = now, the method, `Version`), so the two cannot drift; Pay adds the event. The human decided that cash also records `PaidAt` (the moment of payment); `PaymentMethod` tells the two apart. `PayInvoiceInCashCommandHandler` loads the Invoice through the signed-in repository (so another Provider's id is `404`), its Job with `IJobRepository.FindToCompleteAsync` (the Job alone, for Complete only) and the Provider's time zone with `IProviderReader.FindTimeZoneAsync`, so no repository has its own copy of those queries (the Customer's Pay loads the Job the same way, after `FindByTokenAsync` has made the context act as the Provider), checks Pending (`invoice.not_pending` on `id`) and the version, then saves the Invoice and `Job.Complete` in one save; a lost save is `409 resource.changed_elsewhere` (the Invoice's or the Job's version changed), with no repeat. **Reason:** the card says "the same Paid step as Pay, started by the Provider".
21. **After Paid:** Generate link refuses a Paid Invoice (`invoice.not_pending`, 5.3-T1 already), a Job cancel leaves it Paid (5.4-T1) and a Completed Job is locked for edit, delete and cancel (3.5): these are tested here as the card lists them, with no new code. Edit and Delete of the Invoice come with 5.7/5.8-T1 (#546, #547); their tests are in `deferred-work.md`.
22. **The day of the payment:** the same `JobRules.TodayIn(utcNow, timeZoneId)` as the Estimate's answer, so 11:30 PM in Los Angeles is still that day; Pay and Paid in cash and `Job.Complete` use one value.
23. **Pay and Paid in cash tests** (every new test fails on an assertion or a stub, never on a compile error):

| Card point | Test | Project |
| --- | --- | --- |
| Pay | Pending with a working link and the current version → `200` with `paidOn` (the Provider's day), version + 1, no sign-in; the Invoice is Paid with `PaidAt`; the Job is Completed with its `PaidOn`; one `InvoicePaid` event | Api, Infrastructure (SQL Server) |
| | the Provider's day: a time zone where it is already tomorrow gives that day | Domain, Application |
| Errors | unknown, badly shaped, deleted, Pending expired or with no link time → the same `404`; Canceled → `410` with no data | Api, Application |
| | Paid and Rejected (also past 7 days, any version) → `409 invoice.already_answered` with the saved answer; two taps at once → one saved, one `409`; a stale version → `409 resource.changed_elsewhere`, nothing saved | Api, Application, Infrastructure |
| One transaction | a lost save (the Invoice's or the Job's version changed, the Invoice or Job deleted) saves nothing, no event, and the retry decides as in section 2 | Application, Infrastructure |
| Domain | `Invoice.Pay`: Pending only; Paid, Rejected and Canceled refuse with `AlreadyAnswered` or `NotPending` and change nothing; `Version` + 1; the event; `Invoice.Cancel()` still leaves a Paid one | Domain |
| Isolation | Pay saves only for the Provider of the token; another Provider's Invoice is never touched | Api, Infrastructure |
| Headers, rate limit, logs | `no-store`, `noindex`, `no-referrer` on every answer of Pay; the 61st request (reads, Pay and the Estimate routes together) is `429`; the request line `/api/public/invoices/{redacted}/pay` holds no token | Api |
| Pay, the day and the save | a fixed clock at 11:30 PM in Los Angeles gives that day for `PaidOn` and `Job.PaidOn`; a failed save leaves the Invoice Pending, the Job Active and no event | Application, Infrastructure |
| Paid in cash | Pending, with and without a link → `200`, Paid, `paymentMethod` Cash, `paidOn` the Provider's today, the Job Completed with the same day, `PaidAt` set, in one save, no event; Rejected, Paid and Canceled → `400 invoice.not_pending`, nothing changes; stale → `409`; Provider B → `404`; no token → `401` | Domain, Application, Infrastructure, Api |
| Pay and cash at once | one wins, the other gets `409` (`invoice.already_answered` or `resource.changed_elsewhere`); after cash the Customer's read and `/version` show Paid | Api |
| After Paid | the Provider's `GET` has `paidOn` and `paymentMethod`; the Job's `invoice` is Paid and the Job Completed; Generate link → `invoice.not_pending`; a Job cancel leaves the Invoice Paid; the Job's edit, delete and cancel are refused | Api |
| Migration | the new columns and table, the CHECKs on the event type and the payment method, `Down` removes them, no pending model changes | Infrastructure (SQL Server) |

## 5. Risks and impact
1. **A large rename:** about 30 files change for names only (Domain, Application, Infrastructure, Api, tests). The risk is a missed place or a merge conflict with open PRs that name them (#546, #547, #552). The compiler and the existing tests find every place; the rename is done in its own commit, before the new code, so it is reviewed apart.
2. **The generated client changes:** the OpenAPI schema `EstimateCompanyResponse` becomes `DocumentCompanyResponse`. Only `api-client.ts` names it, so no hand-written client code changes, but the diff of the generated file grows. 5.9-T2 uses the new name.
3. **Security:** the route is anonymous, so the view is a small projection that starts from the token; no Notes, Provider email, Expenses, Profit, status or ids (a test checks the JSON). A badly shaped, unknown, deleted and expired token give one body, so nothing says which Invoices exist. The token is never logged: the redactor covers the new prefix, and the request line is tested.
4. **Brute force:** 60 requests a minute per IP, one counter for both links, with a 128-bit token. Both links share it, so a Customer who polls both pages stays well inside it.
5. **Columns nothing writes yet:** `RejectedOn` and `CustomerComment` are always null in production until 5.10-T1 (only the Paid step, Pay and Paid in cash, writes `PaidOn` and `PaidAt`); the Rejected branch runs only in tests. If 5.10-T1 chooses other names, this task's names win and 5.10-T1 follows (the card of 5.10-T1 already uses them).
6. **The 5.7/5.8 dependency:** the tests use fixtures for Edit and Delete. `Invoice` has no Edit yet, so a later change that raises `Version` differently is caught by 5.7/5.8-T1's own tests, not here. `deferred-work.md` gets one line: add the tests with the real Edit and Delete when #546 and #547 are merged.
7. **Merge with 5.7/5.8-T1:** its PRs (#546, #547) add no migration, so the snapshot does not clash. They do change `Invoice.cs`, `InvoiceErrorCodes.cs`, `ErrorCodes.cs`, `ErrorCodesTests.cs`, `openapi.json` and `api-client.ts`, and so does this task. The clashes in the code files are textual (different members side by side); whichever is merged second resolves them, and regenerates `openapi.json` and the client instead of merging them by hand.
8. **Existing Estimate routes:** the rename touches the Estimate public flow, so its tests are the proof; they must pass with no change other than the names.
9. **Deployment:** no new configuration. The rate limit keys stay, so a deployed override of `RateLimiting__PublicEstimate__*` now limits both links together (the card asks for this).
10. **CI:** commit (A) with the failing tests fails on purpose, so its PR is not merged before the code PR.
11. **A write without a signed-in Provider:** Pay is the first write of the Invoice's link. The guard is the Estimate's: the repository finds by the exact token and then acts as that Invoice's Provider, so a save of another Provider's row fails the isolation check. It is tested for the Invoice, the Job and the event.
12. **Money moves without a payment page:** until 8.2 exists, Pay marks the Invoice Paid with no real payment (the Payment page is simulated in the MVP, Epic 8). The route is anonymous and reachable by anyone with the token; the token is 128 bits, rate limited and never logged, and a Paid Invoice cannot be undone by the Customer. 8.2 decides whether the page calls this route or a route of its own, and must not shape the Invoice model (Epic 5 context).
13. **The Job completed in the same save:** a Completed Job locks its Visits and cannot be canceled. A wrongly tapped Pay cannot be reverted by the Provider in the MVP (no refund or Void). The confirmation lives on the page (5.9-T2).
14. **Pay and Paid in cash race:** both end in the same state, so the Invoice's `Version` concurrency token decides: the second save matches no row. The Pay handler reads the row again and answers `409 invoice.already_answered`; Paid in cash has no repeat and answers `409 resource.changed_elsewhere`. Both are tested.
15. **Paid in cash writes no event:** the Provider's own action raises no event and no email (8.3), so 5.10/5.11-T1 must not wait for an `InvoicePaid` event to learn of a cash payment. `PaymentMethod` tells them apart.
16. **A bigger migration and PR:** the migration now also creates a table. The PR size estimate in section 8 is raised; the commits stay in the order rename, failing tests with stubs, code.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0 (`TimeProvider`, rate limiting), EF Core 10 (two migrations), SQL Server 2022 / Azure SQL Database.
- xUnit, NSubstitute, Testcontainers.MsSql, Microsoft.AspNetCore.Mvc.Testing (as in the Estimate's public tests).
- Microsoft.AspNetCore.OpenApi, NSwag 14 (the client is regenerated), Angular 22 (only the generated client and `error-messages.ts`).
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** None. The card's one Open question (where the answer columns go) is a technical choice, decided here (decision 2). One point is worth the BA's glance: a Customer cannot pay a Rejected Invoice (decision 15); the Provider revises it first, as Story 5.11 says.
- **Acceptance criteria:** None. The link states are in Story 5.9 and match the card. Two points of the card read two ways: (1) its opening line says the email about the payment is built here, its Not-in-scope list gives it to 5.10/5.11-T1, and this task follows the list; (2) the card is silent on `PaidAt` for Paid in cash; the human decided that cash records `PaidAt` too (the moment of payment), with `PaymentMethod` Cash and the day.
- **Testing:** None.
- **Future considerations:** 5.10-T1 should keep the column names of this task, and 5.11-T1 clears `RejectedOn` on Revise while keeping the comment: the public read relies on exactly that.

## 8. Estimate
**About 10 hours** (3 hours for the read, as first estimated, 4 hours for Pay and 3 hours for Paid in cash, the payment method and the extra tests).

- The rename in its own commit (the token, the rules, the company block, the redactor, their tests) – 0.5 h;
- stubs, the migration test and the failing tests (Api, Application, Infrastructure, Domain) – 1 h;
- the migration, `PublicInvoiceReader`, the handler, the controller, errors, the redactor, `error-messages.ts` – 1 h;
- regenerate `openapi.json` and the client, the checks, both reviews – 0.5 h;
- Pay: `Invoice.Pay`, `InvoiceEvent`, the repository, the handler, the route, the errors and `paidOn` on the Provider's Invoice, with the second migration and the tests (Domain, Application, Infrastructure, Api) – 4 h;
- Paid in cash: `Invoice.PayInCash` and the shared step, `PaymentMethod`, the signed-in handler and route, the race tests and the tests after Paid – 3 h.

For comparison: 4.7-T1 (the Estimate's public endpoint, no rename, no migration) was estimated at 2 h; the Invoice twin reuses its shape, and adds the rename and two migrations.

**PR size** (the limit is 1,000 lines a PR): three commits, so the reviewer can read them apart. The rename is mechanical, about 250 lines changed over about 30 files, and the generated `api-client.ts` and `openapi.json` change a little (about 60 lines). The failing tests and stubs are about 800 lines. The code is about 400 lines by hand for the read and about 450 more for Pay, plus the migration's `Designer` file (about 1,100 generated lines) and the snapshot; the reviewers can skip `*.Designer.cs`, the snapshot, `openapi.json` and `api-client.ts`.
