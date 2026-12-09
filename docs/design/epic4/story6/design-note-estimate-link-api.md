# Design Note: 4.6-T1. The Estimate link API
**Task:** [4.6-T1 The Estimate link API](https://github.com/Reenbit/camp-2026-mmartsinko/issues/408) (Story 4.6: "Estimate screen and the link")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-04

## 1. What this touches
A new endpoint `POST /api/estimates/{id}/link` gives a Draft Estimate its link: a random token stored on the Estimate and a time it works until (`linkExpiresAt`, 7 × 24 hours from Generate). `GET /api/estimates/{id}` (and the create and edit answers, which share its body) adds `link`, `linkExpiresAt`, `approvedOn` and `customerComment`. **Tests first:** commit (a) has the failing tests and the stubs, commit (b) has the code, the migration, `openapi.json` and the regenerated client. Nothing is sent to the Customer. The screen, Copy link and the toast (4.6-T2), the Customer's page and its endpoint (4.7) and Approve or Reject (4.8, 4.9) are not built here.

**Base branch:** `origin/task/edit-and-delete-a-draft-estimate-api-implementation` (4.4-T1, Andriy's #421 and #422). `origin/feature/4.4-edit-and-delete-a-pending-estimate` doesn't contain it yet.

- **Domain:** `Estimate` gets `LinkToken` and `LinkExpiresAt` and `GenerateLink(utcNow)`, which calls `GuardDraft()`. `EstimateRules` gets `LinkLifetime` (7 days) and `IsLinkWorking(expiresAt, utcNow)`. A small `EstimateLinkToken.New()` makes the token. **Change to existing code (4.1-T1):** `Estimate.Reactivate` (Move to Active) also clears `LinkExpiresAt` and keeps `LinkToken` (the BA's decision, see section 7).
- **Application:** `GenerateEstimateLink/` (command, handler, result); a port `IEstimateLinkBuilder` for the full URL; `EstimateDetails` gets the four values. `estimate.not_draft` is reused as it is.
- **Infrastructure:** two columns, a unique index and one migration; `ClientLinkBuilder` also builds the Estimate page link; `EstimateReader` fills `link` (null once expired).
- **Api / Client:** one action on `EstimatesController`, `EstimateResponse` gets four properties, `openapi.json` and the client are regenerated. No new error code, so `error-messages.ts` doesn't change.

## 2. Data flow
**Generate link** (`POST /api/estimates/{id}/link`, no body):
1. The handler loads the Estimate through the isolation filter. A missing and another Provider's Estimate give the same `404 resource.not_found`. No access token → `401`.
2. A status other than Draft (Approved, Not approved, Canceled) → `400 validation.failed` with `estimate.not_draft` on `id`, as Edit and Delete.
3. `Estimate.GenerateLink(utcNow)`:
   - **no token yet** (first Generate): a new token, `LinkExpiresAt` = now + 7 days;
   - **a token without `LinkExpiresAt`** (the Estimate came back to Draft through Move to Active): the same token, `LinkExpiresAt` = now + 7 days;
   - **the link still works** (`utcNow < LinkExpiresAt`): nothing changes;
   - **the link has expired** (`utcNow >= LinkExpiresAt`): the same token, `LinkExpiresAt` = now + 7 days.
   The number, the status, the Line items and `Version` never change.
4. One save when something changed (none when the link still works). The answer is `200` with the Estimate read back: the same body as `GET`, with `link` = `{Client:BaseUrl}/e/{token}` and `linkExpiresAt`.
5. A save that lost a race (a second tap at the same moment, or an Edit between the load and the save) reads the Estimate once more: if it is a Draft whose link now works, the answer is `200` with it (the double tap gets the one token that was saved); otherwise `409 resource.changed_elsewhere` and the client reads again.

**Read** (`GET /api/estimates/{id}`, and the `POST` and `PUT` answers of 4.1 and 4.4):
- `link`: the full URL while `now < linkExpiresAt`, otherwise null (never generated, or expired), so the screen shows Generate link again;
- `linkExpiresAt`: as stored, also after it passed; null when never generated, and after Move to Active until the next Generate;
- `approvedOn`, `customerComment`: always null in this task (see decision D).

**Public routes, fixed now, built in 4.7:** the Customer's page is `/e/{token}` in the Angular app; its data is `GET /api/public/estimates/{token}` (no sign-in). The lookup reads by the unique token with the isolation filter turned off for that one query, as `AccountService` does for sign-in.

| Endpoint | Success | Errors |
| --- | --- | --- |
| `POST /api/estimates/{id}/link` | `200`, the Estimate with `link` and `linkExpiresAt` | `400 estimate.not_draft` on `id`; `401`; `404`; `409` |
| `GET /api/estimates/{id}` | `200`, + `link`, `linkExpiresAt`, `approvedOn`, `customerComment` | `401`; `404` (unchanged) |

## 3. Alternatives

### A. How the token is stored
The token is a key to one Estimate: whoever has it can see that Estimate and, from 4.8/4.9, approve or reject it while the link works. `GET` must show the full link again (Copy link in 4.6-T2), and 4.7 must find the Estimate by the token.

#### Option A: The token as it is, with a unique index
- **Pros:**
  - The simplest: one column, the lookup in 4.7 is a seek on the unique index, and `GET` builds the link from the column.
  - Nothing to keep in step: no second column, no key that can be lost or rotated.
- **Cons:**
  - A copy of the database holds every working link. Whoever has the copy can, until each link expires, open the Customer's page and, once 4.8/4.9 exist, approve or reject a Draft as the Customer.

#### Option B: A SHA-256 hash for the lookup and a Data Protection copy for showing it
- **Pros:**
  - The hash alone gives no working link, as for refresh tokens (`RefreshTokenStore`).
- **Cons:**
  - `GET` still needs the token back, so a reversible copy is stored anyway. It is protected by the Data Protection key ring, which lives in the same database (`PersistKeysToDbContext`); only on staging are the keys wrapped with Key Vault. Locally and in any copy taken with its keys, the protection is zero.
  - Two columns that must agree, a decrypt on every read, and a lost or rotated key ring breaks every link the Provider already sent.

### B. Where the token is made
#### Option A: In the Domain (`EstimateLinkToken.New()`, called by `GenerateLink`)
- **Pros:**
  - The rule "a new token only when there is none" and its shape live in one place; `RandomNumberGenerator` and `Base64Url` are plain .NET, no framework.
- **Cons:**
  - A test can't choose the token (it checks the shape and that two differ, as the card asks).

#### Option B: A port in Application, implemented in Infrastructure (as `RefreshTokenStore`)
- **Pros:**
  - A test can fix the token.
- **Cons:**
  - One more interface and registration for two lines of code; the Domain could still be called with any string.

### C. Does Generate need the `version`, as Edit and Delete?
#### Option A: No `version`
- **Pros:**
  - Generate changes nothing the Provider sees as content, and the link always shows the latest version (the card), so a screen that missed an Edit still gets the right link.
  - Repeating it is safe: the same link, nothing changed.
- **Cons:**
  - A stale screen gets `200` and must use the Estimate in the answer, not its old copy.

#### Option B: `version` in the body, `409` when older
- **Pros:**
  - The same shape as Edit and Delete.
- **Cons:**
  - A screen open before an Edit can't copy the link without a reload, for no gain: the link is the same either way.

### D. `approvedOn` and `customerComment`
#### Option A: Columns now, null until 4.8 and 4.9
- **Pros:**
  - One migration; 4.8 and 4.9 only set values.
- **Cons:**
  - Their type and limits (the comment's length, whether `approvedOn` is a day or a moment) are 4.8 and 4.9's decisions; a guess now may need a second migration anyway.

#### Option B: Only in the contract now, always null; 4.8 and 4.9 add the columns
- **Pros:**
  - 4.6-T2 can already code against the final shape; no unused columns; each story stores what it designs.
- **Cons:**
  - 4.8 and 4.9 each add a small migration, and must keep the contract types chosen here.

### E. How a double tap is kept to one token
#### Option A: `LinkToken` is a concurrency token
- **Pros:**
  - The second of two first Generates fails its `UPDATE ... WHERE LinkToken IS NULL`, reads again and returns the token that won, so a link already copied never stops working.
- **Cons:**
  - An Edit whose load came before a Generate also gets `409` (rare, and the client reads again, as for any other race).

#### Option B: No guard
- **Pros:**
  - Nothing to add.
- **Cons:**
  - The last of two saves wins: the first answer shows a link that never works.

## 4. Chosen approach and why
1. **Token storage: Option A, as it is.** The token protects one Estimate's data, and that data is in the same database: a leak already exposes the Customer's name, address and prices of every Estimate. What the stored tokens add is the chance to approve or reject a Draft as its Customer, only while its link works (7 days at most), on a document the Provider can see and redo. A hash can't help here, because `GET` must show the link again, so a reversible copy is stored next to it, protected by keys that sit in the same database everywhere but staging. A refresh token is different: it opens the Provider's whole account, is never shown again, so only its hash is kept. Details:
   - 16 random bytes (128 bits, the card's minimum) from `RandomNumberGenerator`, Base64Url without padding: exactly **22 characters** of `A–Z a–z 0–9 - _`. 128 bits can't be guessed, even at millions of tries a second; the short link fits better in a text message.
   - Column `varchar(22)` with the binary collation `Latin1_General_BIN2`. The default collation ignores case, and Base64Url doesn't: with it, `abc` and `ABC` would be the same token, losing about 13 of the 128 bits and making the unique index refuse two different tokens.
   - The token is never logged; `link` goes out only to its own Provider (`Cache-Control: no-store`, as every Estimate answer).
   - If the team later wants Option B, the hash column can be added and filled from the stored tokens without changing any link already sent.
2. **Token made in the Domain: Option A.** The project keeps such rules in the Domain (`GuardDraft`, `TakeNextEstimateNumber`).
3. **No `version` on Generate: Option A.** As the card: the `Version` doesn't change, the link always shows the latest version.
4. **`approvedOn` and `customerComment`: Option B, contract only.** Types now: `approvedOn` a day (`date`, as `createdOn`, in the Provider's time zone), `customerComment` a string; both nullable. 4.8 and 4.9 add the columns.
5. **Double tap: Option A.** One token per Estimate, as the card says.
6. **Other choices:**
   - **The 7 days** is `EstimateRules.LinkLifetime = TimeSpan.FromDays(7)` (a constant, as `SessionPolicy`), and "works" is `EstimateRules.IsLinkWorking(expiresAt, utcNow)`: `utcNow < expiresAt`. At exactly `linkExpiresAt` the link has expired. Generate and the read both use it, and 4.7 will too.
   - **The clock** is `TimeProvider`, as in 4.4: the handler passes `GetUtcNow()` to the Domain, the reader uses it for `link`. Tests use `FixedTimeProvider` and `MutableTimeProvider`. Changed by the review (section 10): Generate reads the clock once and passes that moment to the reader too.
   - **The answer** is the whole Estimate, as `PUT`, so the screen replaces its copy in one step.
   - **The link URL** comes from `Client:BaseUrl` only (never from the request), as the email links: a new `IEstimateLinkBuilder` port, implemented by `ClientLinkBuilder` with `EstimatePagePath = "/e"`.
   - **Edit and Delete (4.4):** `Estimate.Update` doesn't touch the two fields, so Edit keeps the token; Delete removes the row, and with it the token, so a later lookup finds nothing (4.7: "This link has expired."). `JobRepository.Remove` deletes a Draft Estimate with its Job in the same way. **No change to 4.4-T1's code.** The only new behaviour for Edit is the rare race in decision 5.
   - **Cancel and Move to Active (the BA's decision, 4 Dec):** `Job.Cancel` keeps the token and clears `LinkExpiresAt` (changed by the review, section 10; it first kept both), so a Canceled Estimate's link stops at once. `Estimate.Reactivate` clears `LinkExpiresAt` and keeps `LinkToken`, so the old link stops working ("This link has expired." in 4.7) and `GET` returns `link` null until the Provider presses Generate link; then the same token works for a new 7 days. The number stays. This is the one change to existing code (4.1-T1's `Reactivate` and its remark "the Provider shares a new link").
   - **Revise (changed by 4.11-T1):** `GenerateLink` is no longer the only writer of `LinkExpiresAt`. `Estimate.Revise` makes a Not approved Estimate a Draft again, keeps `LinkToken` and sets `LinkExpiresAt` = now + 7 days, even while the old link still works, so the Customer's link works again without Generate link. A Generate link right after it changes nothing while the new 7 days run.
   - **The migration** `AddEstimateLink`: `LinkToken varchar(22) COLLATE Latin1_General_BIN2 NULL` with the unique index `IX_Estimates_LinkToken` (EF Core filters it on `IS NOT NULL` itself, so many Estimates without a link are allowed) and `LinkExpiresAt datetimeoffset NULL`. Existing rows get null: no link yet.

7. **Tests:** every point of the card's "Tests", and the decisions above.

| Card point / decision | Test | Project |
| --- | --- | --- |
| Generate on a Draft → token and now + 7 days | `GenerateLink` on a Draft sets a 22-character `[A-Za-z0-9_-]` token and `LinkExpiresAt` = now + 7 days | Domain |
| | `POST .../link` → `200`, `no-store`, `link` = `https://app.example.com/e/{token}`, `linkExpiresAt` = fixed clock + 7 days, the same body as `GET` | Api |
| Two Estimates, different tokens | two `GenerateLink` calls give different tokens | Domain |
| | two Estimates of one Provider get different links | Api |
| Again while it works → the same | `GenerateLink` again (also at 7 days minus a tick) changes nothing | Domain |
| | second `POST` → the same `link` and `linkExpiresAt` | Api |
| | the handler doesn't save when nothing changed | Application |
| After 7 days → same token, new expiry; number, status, version unchanged | `GenerateLink` at exactly `LinkExpiresAt` and later keeps the token, sets now + 7 days, keeps `Number`, `Status`, `Version` | Domain |
| | `MutableTimeProvider` moved 7 days: `POST` → same token, new `linkExpiresAt`, same `number`, `status`, `version` | Api |
| `GET` after 7 days → `link` null | `IsLinkWorking` boundaries | Domain |
| | `GET` 7 days later: `link` null, `linkExpiresAt` still the old value | Api |
| | the reader gives `link` null after expiry and the full URL before | Infrastructure (SQL Server) |
| Edit (4.4) keeps the token | `Update` keeps `LinkToken` and `LinkExpiresAt` | Domain |
| | `PUT` after Generate → the same `link`; `version` + 1 | Api |
| Delete removes the token | `DELETE` after Generate → the row and its token are gone | Infrastructure (SQL Server) |
| Approved, Not approved, Canceled → `400 estimate.not_draft` | `GenerateLink` throws `EstimateRuleException(NotDraft)` for each and changes nothing | Domain |
| | the handler returns `estimate.not_draft` on `id` and doesn't save | Application |
| | `POST .../link` for each status → `400` with `estimate.not_draft` on `id`, no link stored | Api |
| Isolation: B gets 404; no token → 401 | Provider B's `POST .../link` and `GET` on A's Estimate → `404`, A's Estimate has no link | Api |
| | no access token → `401` | Api |
| | missing Estimate → `NotFound`, no save | Application |
| Nothing is sent | after Generate, the recording email sender has no message | Api |
| `approvedOn`, `customerComment` | `GET` has both, null; the property list has the four new names | Api |
| Token stored, unique, case-sensitive | saved and read back; a second Estimate with the same token is refused; two tokens that differ only in case are both saved | Infrastructure (SQL Server) |
| Double tap (decision 5) | two contexts generate the first link at once: one save wins, the other is `ChangedElsewhere` | Infrastructure (SQL Server) |
| | a lost save whose re-read has a working link → `Generated` with it; otherwise `ChangedElsewhere` | Application |
| Cancel, Move to Active (BA's decision; Cancel changed by the review) | Cancel clears `LinkExpiresAt` and keeps `LinkToken`; `Reactivate` does the same; `GenerateLink` afterwards gives the same token and now + 7 days | Domain |
| | Generate, Cancel: `GET` has `link` null; Move to Active: still null; Generate returns the same token and `linkExpiresAt` = now + 7 days | Api |
| | Cancel stores the token with no time | Infrastructure (SQL Server) |
| Migration | existing Estimates get null link fields; the index and the collation exist | Infrastructure (SQL Server) |
| Link URL | `ClientLinkBuilder` builds `{BaseUrl}/e/{token}` (a trailing `/` in `BaseUrl` is ignored) | Infrastructure |

## 5. Risks and impact
1. **A database copy:** see decision 1. Exposed: the working links of Drafts whose 7 days haven't passed. Not exposed: any Provider's account or session. Expired links work again only if the Provider presses Generate.
2. **An old link comes back after 7 days** (the BA's decision, 4 Dec): a Customer who kept the old message can use it again once the Provider regenerates. That is the intent: one link per Estimate.
3. **Cancel and Move to Active (FR20), a change to existing code:** `Estimate.Reactivate` now also clears `LinkExpiresAt`. Without it, an Estimate that came back to Draft within its 7 days would be reachable again at once by a link the Customer may have answered before. The existing Job and Estimate status tests keep passing; a new Domain and a new Api test pin the change.
4. **Response shape:** `POST` and `PUT` of 4.1 and 4.4 also return the four new properties; the Api tests that list the property names change with them. The client is regenerated in the same commit.
5. **Isolation:** Generate and `GET` go through the isolation filter: Provider B gets `404` on Provider A's Estimate, the same body as an id that doesn't exist. The public lookup of 4.7 will be the one place that turns the filter off; it must look up by the exact token only.
6. **Concurrency:** the `Version` doesn't change on Generate, so `LinkToken` as a concurrency token (decision 5) is what keeps one token; an Infrastructure test on a real SQL Server pins it.
7. **A repeated token:** 2⁻¹²⁸ per pair; the unique index turns it into a failed save (`500`) instead of two Estimates sharing a link. Not handled further.
8. **`openapi.json`:** `dotnet build` rewrites it; the remarks of the new action stay on one line, as on the other actions, so Windows and Linux builds agree.
9. **CI:** commit (a) fails on purpose, so PR 1 isn't merged before PR 2.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0 (`RandomNumberGenerator`, `System.Buffers.Text.Base64Url`, `TimeProvider`).
- EF Core 10.0.14 (one migration), SQL Server 2022 / Azure SQL Database.
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14.7.1.
- Angular 22.2.4, TypeScript 6.0.3 (the regenerated client only).
- No new packages.

## 7. Questions for the BA/QA intern
**Decided by the BA on 4 Dec 2026:**
- **The card's Open 1 (decided):** after 7 days, Generate link keeps the same token and starts a new 7 days.
- **The card's Open 2 (decided):** the link works for 7 × 24 hours from Generate link.
- **Cancel, then Move to Active (decided, option B):** when the Estimate goes back to Draft with its Job, the link stops working until the Provider presses Generate link; then the same token works for a new 7 days, and the number stays. `Reactivate` clears `LinkExpiresAt` and keeps `LinkToken`.

**Still open:**
- **Future considerations:** `approvedOn` is a day in the Provider's time zone and `customerComment` a string, both null now; 4.8 and 4.9 add their columns with these types.

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 3 h.**

- Compared with 4.4-T1 (estimate 3 h; two endpoints, a Domain split, no migration) and 4.3-T1 (estimate 2 h; five columns, one migration, no endpoint): this task has one endpoint, two columns and a migration, and a smaller Domain change, but one new concern (the token and its race). No actual times of those two are recorded in their notes.
- failing tests and stubs – 1 h;
- Domain, handler, reader, link builder, migration, controller – 1.25 h;
- `openapi.json`, client, checks, the manual check in Docker – 0.75 h.

**PR size and split** (the mentor's limit is 1,000 lines a PR), two stacked PRs as 4.4-T1:
- **PR 1, failing tests with stubs:** about 900–1,000 lines (tests ~850: Api ~350, Infrastructure ~300 with the migration test, Domain ~120, Application ~100; stubs ~100). 4.4-T1's was +1,611 for two endpoints; this one has one.
- **PR 2, the code:** about 400 lines written by hand (Domain ~70, Application ~120, Infrastructure ~80, Api ~60, migration ~50) plus ~150 of `openapi.json` and the generated client, **plus about 800 lines of the generated migration Designer file**, so about **1,350 lines, over 1,200**. Without the generated files it is about 450. 4.3-T1's code commit was +1,290 for the same reason (its Designer file is 788 lines). Suggest the reviewers skip `*.Designer.cs`, `openapi.json` and `api-client.ts`.

## 9. Progress
### 4.6-T1, steps 3–5 (failing tests, build, checks)
- **2026-12-04, done** as in section 4, on `task/estimate-link-api-#408`, in six commits: the failing tests with stubs; the code with the migration and `openapi.json`; the regenerated client; the bmad-build spec and the deferred work; the review fixes; the client test fixtures. On 2026-12-04 the branch was rebased onto the new `feature/4.4-edit-and-delete-a-pending-estimate` (one conflict, in `deferred-work.md`: both sides appended entries, both kept); `openapi.json` and the client did not change.
- **Tests:** the 66 new tests pass as written. One more from `bmad-review`: a Generate while the link works on an Estimate deleted before the read is not found. 2,564 server tests pass (Architecture 18, Domain 584, Application 794, Infrastructure 447, Api 721), 11 skipped as before; `npm run check` passes with 3,015 client tests.
- **Existing test changed (1):** `AddEstimatesMigrationTests.The_Estimates_table_has_the_agreed_columns` lists `LinkExpiresAt` and `LinkToken`, as 4.3-T1 did for its columns. Client test fixtures (914ba7fa): `savedEstimate()` in `estimates.testing.ts` and `ESTIMATE` in `estimate.service.spec.ts` get the four new fields as `undefined` (the generated type is `string | undefined`); no expectation changed.
- **Existing code changed:** `Estimate.Reactivate` (4.1-T1) clears `LinkExpiresAt` and keeps `LinkToken` (the BA's decision); `EstimateReader` takes `IEstimateLinkBuilder` and `TimeProvider`; `ClientLinkBuilder` also implements `IEstimateLinkBuilder`; the `EstimateRepository` concurrency comment. No change to 4.4-T1's behaviour.
- **Migration:** `20261204115131_AddEstimateLink`: `LinkToken varchar(22) COLLATE Latin1_General_BIN2 NULL` with the filtered unique index `IX_Estimates_LinkToken`, and `LinkExpiresAt datetimeoffset NULL`; existing Estimates get nulls; `Down` drops both and the index.
- **Reviews:** bmad-build review (14 findings) and bmad-review (13 findings): fixed within scope; deferred to `deferred-work.md`: the API test of a lost Generate save (409), and revoking a leaked link (a BA question). The client fixtures, first deferred, are fixed in 914ba7fa.
- **Manual check** (local stack, two new test Providers): Generate (200, `no-store`, `/e/` + 22 characters, now + 7 days, `version` unchanged), again (same link and time), `GET` (same link; `approvedOn` and `customerComment` null), after 7 days (stored time moved back with SQL: `link` null, time kept; Generate: same token, now + 7 days), another Provider (404 on both), no sign-in (401), Canceled (400 `estimate.not_draft` on `id`; the link stays), Move to Active (`link` and time null; Generate: same token, now + 7 days), an unknown id (404).
- **PR size:** against `feature/4.4-edit-and-delete-a-pending-estimate` after the rebase, part 1 +1,611 / −22 (over the 900–1,000 estimate: the Api tests are longer), part 2 +1,277 / −36, of which 899 are generated (`*.Designer.cs`, `openapi.json`, `api-client.ts`), plus this section and the rules lines: two stacked PRs, as planned.
- **Actual:** about 1 h 35 min (2026-12-04, 12:50–14:25), including the three stops and both reviews; the estimate was 3 h.

## 10. Review of PR #426
Three changes, each with a failing test first (344fe48a), then the fix.

1. **A Canceled Estimate's link stops working at once** (4977ba92). The comment: a canceled Estimate must not share a working link. Generate was already refused (`GuardDraft`), but `GET` still returned the link of an Estimate canceled within its 7 days, and 4.7 would have found a token with a time still ahead. Rather than a status check in the reader (and later in 4.7), the stored state says it: `Estimate.Cancel` (called by `Job.Cancel`) now clears `LinkExpiresAt` and keeps `LinkToken`, as `Reactivate` does, so every reader sees an expired link with no extra rule. `Reactivate` keeps its own clearing. Move to Active then leaves `link` null, and Generate gives the same token for a new 7 days, as the BA decided.
   - **Existing code changed:** `Estimate.Cancel` (4.1-T1) clears `LinkExpiresAt`; the existing test `Cancel_keeps_the_token_and_its_time_and_Generate_is_refused` became `Cancel_clears_the_link_time_keeps_the_token_and_Generate_is_refused`, and the Api test of Cancel and Move to Active also reads the Canceled Estimate. No migration: the link columns come with this PR, so no stored Canceled Estimate has a time.
2. **One clock reading per request** (39aa3c50). The comment: the handler checked the link with one `GetUtcNow()` and the reader built `link` with a second; a link expiring between the two gave `200` with `link` null. Generate now reads the clock once and passes the moment to `GenerateLink` and to every read of its answer (nothing changed, saved, lost save) through a new `IEstimateReader.GetAsync(id, asOf, …)`; `GET` keeps the reader's own clock. The Application test uses a clock that moves one tick at each reading, with a link that expires between the first and the second: the answer still has the link.
3. **The new `409`s of existing endpoints.** `LinkToken` is a concurrency token, so a first Generate saved between the load and the save of an Edit, a Delete or a Job Cancel makes that save lose (`409`, changed elsewhere). Infrastructure tests on SQL Server pin each one with two contexts; the Generate is kept. Move to Active can't meet a first Generate: it acts only on a Canceled Estimate, and Generate refuses one. A renewal (the token already set) changes only `LinkExpiresAt`, which isn't a concurrency token, so it doesn't stop them. The mapping of a lost save to `409` in each handler was already tested (Application: Update, Delete, Cancel, Move to Active). No Api test: the race needs a save to land between another request's load and save, which an HTTP test can only hit by timing, so it would be flaky; the two halves are tested where they are deterministic.

**Tests:** 9 new (Domain 1, Application 3, Infrastructure 5), 2 changed (the Domain Cancel test above; the Api Cancel and Move to Active test now also reads the Canceled Estimate). 2,573 server tests pass (Architecture 18, Domain 585, Application 797, Infrastructure 452, Api 721), 11 skipped as before. `openapi.json` and the client did not change.
