# Design Note: 5.9-T1. Public Invoice endpoint for the Customer's link
**Task:** [5.9-T1 Public Invoice endpoint for the Customer's link (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/553) (Story 5.9: "Customer opens the Invoice link and pays")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-11

## 1. What this touches
Two anonymous read routes for the Customer's Invoice page, the Invoice twin of the Estimate link read (4.7-T1): `GET /api/public/invoices/{token}` (the Customer's view) and `GET /api/public/invoices/{token}/version` (`{ version }` for the page's poll). The page is `/i/{token}` (5.9-T2). Server only, tests first; the client is only regenerated. Reject and its email (5.10-T1), Pay and Paid (8.2, 8.3), Revise (5.11-T1) and the page itself are not built here.

**New for the Invoice (parallel to the Estimate's public flow, not merged with it):**
- **Domain and database:** three nullable columns on `Invoice`, in one migration: `PaidOn` and `RejectedOn` (`date`, the Provider's day) and `CustomerComment` (`nvarchar(1000)`). Nothing in this task writes them: 5.10-T1 writes `RejectedOn` and `CustomerComment`, 8.2 writes `PaidOn`; the tests set them with a fixture. This closes the Open question of the card: the columns come here, because the read needs them and 5.10-T1 already counts on it.
- **Application:** `Invoices/PublicInvoices/`: `PublicInvoiceQuery`, `PublicInvoiceQueryHandler`, `PublicInvoiceResult` and `PublicInvoiceOutcome` (`Found`, `LinkExpired`, `Canceled`), the Customer's view (`PublicInvoiceView`), `IPublicInvoiceReader`; `InvoiceErrorCodes.LinkExpired` = `invoice.link_expired` and `Canceled` = `invoice.canceled`.
- **Infrastructure:** `PublicInvoiceReader`, the twin of `PublicEstimateReader`: the one place that ignores the Provider isolation filter, starts from the token, projects a small model.
- **Api:** `PublicInvoicesController` (`api/public/invoices/{token}`), `PublicInvoiceResponse`, `PublicInvoiceItemResponse`, `PublicInvoiceVersionResponse`; `ErrorCodes.InvoiceLinkExpired` and `InvoiceCanceled`; `ApiProblems.InvoiceLinkExpired()` (404) and `InvoiceCanceled()` (410); `error-messages.ts`; `openapi.json` and the generated client.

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

| Endpoint | Success | Errors |
| --- | --- | --- |
| `GET /api/public/invoices/{token}` | `200`, the Customer's view | `404 invoice.link_expired`; `410 invoice.canceled`; `429` |
| `GET /api/public/invoices/{token}/version` | `200 { version }` | the same |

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
#### Option A: Here, in one migration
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

## 4. Chosen approach and why
1. **Public read: Option A, parallel.** **Reason:** the Estimate routes stay untouched, and what is shared is only the small pieces named in section 1.
2. **Columns: Option A, here, in one migration** `AddInvoiceAnswer` (after `AddInvoiceLink`): `PaidOn date NULL`, `RejectedOn date NULL`, `CustomerComment nvarchar(1000) NULL` (the length from `DocumentRules.CommentMaxLength`). Existing Invoices get nulls. This closes Open 1 of the card; no BA decision is needed.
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

## 5. Risks and impact
1. **A large rename:** about 30 files change for names only (Domain, Application, Infrastructure, Api, tests). The risk is a missed place or a merge conflict with open PRs that name them (#546, #547, #552). The compiler and the existing tests find every place; the rename is done in its own commit, before the new code, so it is reviewed apart.
2. **The generated client changes:** the OpenAPI schema `EstimateCompanyResponse` becomes `DocumentCompanyResponse`. Only `api-client.ts` names it, so no hand-written client code changes, but the diff of the generated file grows. 5.9-T2 uses the new name.
3. **Security:** the route is anonymous, so the view is a small projection that starts from the token; no Notes, Provider email, Expenses, Profit, status or ids (a test checks the JSON). A badly shaped, unknown, deleted and expired token give one body, so nothing says which Invoices exist. The token is never logged: the redactor covers the new prefix, and the request line is tested.
4. **Brute force:** 60 requests a minute per IP, one counter for both links, with a 128-bit token. Both links share it, so a Customer who polls both pages stays well inside it.
5. **Columns nothing writes yet:** until 5.10-T1 and 8.2 the three columns are always null in production; the Paid and Rejected branches run only in tests. If 5.10-T1 chooses other names, this task's names win and 5.10-T1 follows (the card of 5.10-T1 already uses them).
6. **The 5.7/5.8 dependency:** the tests use fixtures for Edit and Delete. `Invoice` has no Edit yet, so a later change that raises `Version` differently is caught by 5.7/5.8-T1's own tests, not here. `deferred-work.md` gets one line: add the tests with the real Edit and Delete when #546 and #547 are merged.
7. **Merge with 5.7/5.8-T1:** its PRs (#546, #547) add no migration, so the snapshot does not clash. They do change `Invoice.cs`, `InvoiceErrorCodes.cs`, `ErrorCodes.cs`, `ErrorCodesTests.cs`, `openapi.json` and `api-client.ts`, and so does this task. The clashes in the code files are textual (different members side by side); whichever is merged second resolves them, and regenerates `openapi.json` and the client instead of merging them by hand.
8. **Existing Estimate routes:** the rename touches the Estimate public flow, so its tests are the proof; they must pass with no change other than the names.
9. **Deployment:** no new configuration. The rate limit keys stay, so a deployed override of `RateLimiting__PublicEstimate__*` now limits both links together (the card asks for this).
10. **CI:** commit (A) with the failing tests fails on purpose, so its PR is not merged before the code PR.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0 (`TimeProvider`, rate limiting), EF Core 10 (one migration), SQL Server 2022 / Azure SQL Database.
- xUnit, NSubstitute, Testcontainers.MsSql, Microsoft.AspNetCore.Mvc.Testing (as in the Estimate's public tests).
- Microsoft.AspNetCore.OpenApi, NSwag 14 (the client is regenerated), Angular 22 (only the generated client and `error-messages.ts`).
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** None. The card's one Open question (where the three columns go) is a technical choice, decided here (decision 2).
- **Acceptance criteria:** None. The link states are in Story 5.9 and match the card.
- **Testing:** None.
- **Future considerations:** 5.10-T1 should keep the column names of this task, and 5.11-T1 clears `RejectedOn` on Revise while keeping the comment: the public read relies on exactly that.

## 8. Estimate
**About 3 hours.**

- The rename in its own commit (the token, the rules, the company block, the redactor, their tests) – 0.5 h;
- stubs, the migration test and the failing tests (Api, Application, Infrastructure, Domain) – 1 h;
- the migration, `PublicInvoiceReader`, the handler, the controller, errors, the redactor, `error-messages.ts` – 1 h;
- regenerate `openapi.json` and the client, the checks, both reviews – 0.5 h.

For comparison: 4.7-T1 (the Estimate's public endpoint, no rename, no migration) was estimated at 2 h; the Invoice twin reuses its shape, and adds the rename and one migration.

**PR size** (the limit is 1,000 lines a PR): three commits, so the reviewer can read them apart. The rename is mechanical, about 250 lines changed over about 30 files, and the generated `api-client.ts` and `openapi.json` change a little (about 60 lines). The failing tests and stubs are about 800 lines. The code is about 400 lines by hand, plus the migration's `Designer` file (about 1,100 generated lines) and the snapshot; the reviewers can skip `*.Designer.cs`, the snapshot, `openapi.json` and `api-client.ts`.
