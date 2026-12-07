# Design Note: 4.8-T1. Approve and Reject an Estimate from the link (server)
**Task:** [4.8-T1 Approve and Reject an Estimate from the link (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/412) (Story 4.8: "Customer approves the Estimate")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-06

## 1. What this touches
Two anonymous endpoints on the Customer's link: `POST /api/public/estimates/{token}/approve` (body `{ version }`) and `POST /api/public/estimates/{token}/reject` (body `{ version, comment }`). A Draft becomes Approved or NotApproved, the day of the answer is stored in the Provider's time zone, the comment is stored with a rejection, and an `EstimateApproved` or `EstimateNotApproved` event is written in the same transaction. The public `GET`, the Provider's `GET /api/estimates/{id}` and the Job's `estimate` summary show the answer. Stories 4.8 and 4.9, server only. **Tests first:** commit (A) has this note, the stubs and the failing tests; commit (B) has the code, the migration, `openapi.json` and the regenerated client.

**Base branch:** `origin/task/public-estimate-endpoint-for-the-customers-link-tests` at `7c7c44a0` (Andriy's 4.7-T1, PRs #430 and #431, approved, not merged); `origin/feature/4.7-customer-opens-the-estimate-link` doesn't contain it yet.

**The card's open questions, decided by Roman (6 Dec 2026):**
1. The screens say "Rejected" (the BA's decision of 4 Dec; 4.6-T2 already shows it). The server names stay as built: `EstimateStatus.NotApproved`, `NotApprovedOn`, `EstimateNotApproved`, `notApprovedOn` in the API. No rename.
2. A comment over 1,000 characters is always refused by the server (`estimate.comment_too_long`), whatever the page does; how the page stops it is 4.8-T2's question.
3. The events are recorded now, as the card says; whether Epic 5 builds the Draft Invoice from `EstimateApproved` is Epic 5's decision. Nothing reads the events in this task.

- **Domain:**
  - `Estimate.Approve(utcNow, timeZoneId)` and `Estimate.Reject(comment, utcNow, timeZoneId)`, Draft only (`GuardDraft`); they set the status, `ApprovedOn` or `NotApprovedOn` and `CustomerComment`, raise `Version` and return the event;
  - `EstimateEvent` (an append-only record, `IProviderOwned`) and `EstimateEventType` (`EstimateApproved`, `EstimateNotApproved`);
  - `EstimateRules.CommentMaxLength` (1,000) and `CleanComment`;
  - a new rule `EstimateRule.AlreadyAnswered`;
  - **change to existing code (4.1-T1):** `Estimate.Reactivate` also clears the three answer fields (decision 9).
- **Application:**
  - `PublicEstimates/AnswerEstimate/`: the commands, one handler for both answers, the result;
  - a port `IPublicEstimateRepository` (find by token, tracked; add the event; save);
  - the comment check (`estimate.comment_required`, `estimate.comment_too_long` on `comment`);
  - `EstimateDetails` gets `NotApprovedOn`; `EstimateErrorCodes` gets the three codes.
- **Infrastructure:**
  - `PublicEstimateRepository`, the one writer without a signed-in Provider (decision 1);
  - `AppDbContext.ActAsProvider(providerId)`, so the isolation guard checks the write against the Estimate's own Provider;
  - `EstimateEventConfiguration`, the three columns on `Estimates`, one migration;
  - `EstimateReader` and `PublicEstimateReader` fill the answer fields.
- **Api:** two actions on `PublicEstimatesController`, two request DTOs, `HttpCurrentProvider` ignores the access token under `/api/public`, `answer` on the problem body, `notApprovedOn` on `EstimateResponse`, the three codes and their problems.
- **Client:** `openapi.json`, the generated client and three texts in `error-messages.ts`. The page, the pop-up and the sheet are 4.8-T2.

## 2. Data flow
**Approve or Reject** (`POST /api/public/estimates/{token}/approve` or `/reject`), one flow with 4.7-T1's read; the clock is read once:
1. The rate limiter counts the request on the client IP with the same public policy as the `GET`s (decision 6); the headers middleware has already set `no-store`, `noindex` and `no-referrer`. No sign-in.
2. **Token shape:** not 22 characters of `A-Za-z0-9_-` → `404 estimate.link_expired`, no database call.
3. **Lookup:** `IPublicEstimateRepository.FindByTokenAsync` loads the Estimate tracked, by the exact token, ignoring the isolation filter, with the Provider's time zone. Not found (unknown, or deleted) → the same `404`.
4. **Canceled** → `410 estimate.canceled`, no data.
5. **Already answered** (Approved or NotApproved) → `409 estimate.already_answered` with the saved answer in `answer` (`approvedOn`, `notApprovedOn`, `customerComment`); nothing changes. Before the version check: an answer raises the version, so a second tap with the old version must still hear "already answered".
6. **A Draft whose link doesn't work** (`EstimateRules.IsLinkWorking` false: expired, or cleared by Move to Active) → the same `404 estimate.link_expired`.
7. **Stale version** (`version` ≠ the Estimate's) → `409 resource.changed_elsewhere`: the Provider edited the Draft after the Customer opened it; the page reloads and the Customer sees the new prices before answering.
8. **Reject only, the comment:** empty or spaces only → `400 validation.failed` with `estimate.comment_required` on `comment`; over 1,000 characters after trimming → the same with `estimate.comment_too_long`. Last of the checks: a fix to the comment only helps when the answer could otherwise be saved; a Customer whose Estimate is gone, answered or changed learns that first, and a 400 never says anything about a link that doesn't work.
9. **Domain:** `Approve` or `Reject` sets the status, `ApprovedOn` or `NotApprovedOn` = today in the Provider's time zone (`JobRules.TodayIn`), `CustomerComment` (trimmed, plain text), raises `Version` by 1 and returns the `EstimateEvent`. The link fields don't change.
10. **Save:** the event is added and one `SaveChanges` writes the Estimate and the event in one transaction, through the isolation guard acting as the Estimate's Provider (decision 1). `Version` is the concurrency token.
11. **A lost save** (another answer, an edit or a Cancel saved between the load and the save): the Estimate is read again; answered → `409 estimate.already_answered` with that answer; otherwise → `409 resource.changed_elsewhere` (decision 4).
12. **Answer:** `200` with the Customer's view read back (the same body as the public `GET`), with `approvedOn`, or `notApprovedOn` and `customerComment`. The token is never logged (4.7-T1's redaction covers `/approve` and `/reject`: they follow the token).

**Read:**
- the public `GET` returns the stored `approvedOn`, `notApprovedOn` and `customerComment` (4.7-T1 returned null), and the `version`, raised by the answer, so an open page of the same Estimate sees the change on its next poll;
- the Provider's `GET /api/estimates/{id}` (and the bodies that share it) return the three, `notApprovedOn` new;
- the Job's `estimate` summary returns the new `status` and `version` (no code change: it reads the stored status).

| Endpoint | Success | Errors |
| --- | --- | --- |
| `POST /api/public/estimates/{token}/approve` `{ version }` | `200`, the Customer's view | `400 validation.failed` (`version` missing); `404 estimate.link_expired`; `409 estimate.already_answered` (+ `answer`); `409 resource.changed_elsewhere`; `410 estimate.canceled`; `429` |
| `POST /api/public/estimates/{token}/reject` `{ version, comment }` | `200`, the Customer's view | the same, and `400 validation.failed` with `estimate.comment_required` or `estimate.comment_too_long` on `comment` |

## 3. Alternatives

### A. How the Customer's answer is saved with no signed-in Provider
`ProviderIsolationSaveChangesInterceptor` refuses every write to an `IProviderOwned` row when there is no current Provider, and a write to another Provider's row when there is one (a Provider signed in on the same phone could send a token).

#### Option A: The context acts as the Estimate's Provider, set only by the public repository after the lookup by token
- **Pros:**
  - The Domain method, the concurrency token, the event row and the isolation guard all work as for every other write; the guard still checks that only that one Provider's rows change.
  - One small internal method on `AppDbContext`, called in one place.
- **Cons:**
  - A new way to set the current Provider; it must never be reachable from a signed-in route. Kept `internal` to Infrastructure and used only by `PublicEstimateRepository`.

#### Option B: `ExecuteUpdate` with `WHERE Version = @v AND Status = 'Draft'` and a raw insert of the event in a transaction
- **Pros:**
  - No change to the context.
- **Cons:**
  - Skips the Domain (`GuardDraft`, the comment rule) and the guard; the status change is written twice, in C# and in SQL.

#### Option C: A second context without the guard
- **Pros:**
  - Fully separate.
- **Cons:**
  - A context that can write any Provider's rows; the safety the guard gives is lost for the one route without sign-in.

### B. How the events are recorded
#### Option A: An append-only table `EstimateEvents`, written in the same `SaveChanges`
- **Pros:**
  - The event can't be lost or written without the answer: one transaction.
  - 4.10 (the email) and 5.1 (the Draft Invoice) can read it later, also after a restart.
- **Cons:**
  - A table nobody reads yet.

#### Option B: In-memory domain events dispatched after the save
- **Pros:**
  - The usual pattern when something reacts at once.
- **Cons:**
  - No dispatcher exists, and nothing reacts yet: it would be built for nothing.
  - An event raised after the commit is lost if the process stops; a durable record is needed later anyway.

### C. What the loser of two answers at once gets
#### Option A: Always `409 resource.changed_elsewhere`
- **Pros:**
  - The usual answer of a lost save.
- **Cons:**
  - The page must reload to learn that the Estimate was answered.

#### Option B: Read again: answered → `409 estimate.already_answered` with the answer; otherwise `409 resource.changed_elsewhere`
- **Pros:**
  - The same answer as a second tap that comes a little later, so the page has one way to show "already answered".
- **Cons:**
  - One more read on a rare path.

### D. The comment errors
#### Option A: `400 validation.failed` with the code on the field `comment`
- **Pros:**
  - The project's shape for field errors (`estimate.not_draft` on `id`, the Line item codes), so the sheet can show it under the field.
- **Cons:**
  - The card writes "400 `estimate.comment_required`"; it is read as the field's code.

#### Option B: `400` with `code: estimate.comment_required` at the top
- **Pros:**
  - Reads as the card.
- **Cons:**
  - A second shape for a field error.

### E. The rate limit of the two `POST`s
#### Option A: The same policy and counter as the `GET`s (60 a minute per IP)
- **Pros:**
  - A token guess costs the same on every public route; no new setting. The class-level attribute already covers new actions.
- **Cons:**
  - A Customer who polls and answers shares the 60; one answer is one request.

#### Option B: A separate, tighter policy for the answers
- **Pros:**
  - Answers can be limited lower than reads.
- **Cons:**
  - A guesser gets two counters; two more settings for no gain.

### F. The link after an answer
#### Option A: Leave `LinkToken` and `LinkExpiresAt` as they are
- **Pros:**
  - 4.7-T1 shows an answer whatever the expiry, so the link needs no change; the Provider can still copy it while it works.
- **Cons:**
  - The Provider's screen shows a working link for an answered Estimate until it expires (4.6-T2 decides what to show).

#### Option B: Clear `LinkExpiresAt`
- **Pros:**
  - The Provider's `link` becomes null at once.
- **Cons:**
  - Nothing reads it for an answered Estimate; one more state to keep in step with Revise (4.11).

## 4. Chosen approach and why
1. **Saving without sign-in: Option A, act as the Estimate's Provider.**  
   **Reason:** the guard stays on for this route. `AppDbContext.ActAsProvider(providerId)` sets the current Provider of this one context for the rest of the request; it is `internal` and called only by `PublicEstimateRepository` after the lookup by token, with the Estimate's own `ProviderId`. The filter and the guard then act as for that Provider: only that Estimate and its event can be written. Strict, as Roman decided (6 Dec):
   - it throws `InvalidOperationException` when a Provider is signed in (the context has a Provider from the access token), and when it was already set to another Provider in the same context (setting the same one again is allowed);
   - an architecture test pins that `PublicEstimateRepository` is its only caller.

   **Public routes ignore the access token (Roman's decision, 6 Dec):** the client's `authInterceptor` adds the token to every `/api/` request, `/api/public` included, so a Provider signed in on the same phone (checking their own link) would send one, and the strict rule would make the answer a `500`. `HttpCurrentProvider` returns null for every request whose path starts with `/api/public`: a public route never has a signed-in Provider. The 4.7-T1 `GET`s don't change (they ignore the Provider already). Taking `/api/public` out of the client interceptor is left to 4.8-T2 (`deferred-work.md`).
2. **The events: Option A, table `EstimateEvents`.**  
   **Reason:** durable and in the same transaction, with no dispatcher to build. Each row: `Id` (GUID v7), `ProviderId` (`IProviderOwned`), `EstimateId` (FK, cascade: events of a deleted Estimate mean nothing), `Type` (`EstimateApproved` or `EstimateNotApproved`, a CHECK built from the enum), `OccurredAt` (`datetimeoffset`, UTC), `On` (the Provider's day, as on the Estimate), `Comment` (`nvarchar(1000)`, null for an approval). The comment is copied so the email of 4.10 has it even if the Estimate later comes back to Draft. Nothing reads them in this task; 4.10 decides how it marks one as handled.
3. **The Domain.**  
   **Reason:** the rules stay in one place, as `GenerateLink`.
   - `Approve(utcNow, timeZoneId)` and `Reject(comment, utcNow, timeZoneId)`: `GuardAnswerable` first (Canceled → `NotDraft`, answered → `AlreadyAnswered`), then for Reject the comment; then the status, the day (`JobRules.TodayIn`, so 11:30 PM in Los Angeles on 5 Dec is 5 Dec there and 6 Dec in UTC), the comment, `Version + 1`, and the event. A refused call changes nothing.
   - The comment: trimmed (`string.Trim`, so inner line breaks stay), required, up to `EstimateRules.CommentMaxLength` = 1,000 UTF-16 characters after trimming (the same unit as `nvarchar(1000)`), stored exactly as sent otherwise: no HTML parsing or encoding, so `<b>` is stored as `<b>`; the pages show it as text.
   - `Version` is raised, as for every status change, so the Customer's page that polls (4.7-T1) and the Provider's screen see the change.
   - The link (decision F): Option A, unchanged.
4. **Two answers at once: Option C-B.** `Version` is already a concurrency token: of two saves loaded at the same version, one wins and the other's `UPDATE ... WHERE Version = @v` matches no row. The loser reads again and gets `409 estimate.already_answered` with the winner's answer. In the Api test the two requests may also run one after the other; then the second meets the answered Estimate in step 5. Either way: one `200`, one `409 estimate.already_answered`, so the test is deterministic. The real race is pinned with two contexts on SQL Server.
5. **The read.** The public view and `EstimateDetails` read the three columns; `EstimateResponse` gets `notApprovedOn`. The public answers stay the Customer's view of 4.7-T1: nothing about the Provider beyond the company block. The `409 estimate.already_answered` body holds only `answer` with the three values.
6. **Rate limit: Option E-A**, the same policy and counter.
7. **The migration** `AddEstimateAnswer`: `ApprovedOn date NULL`, `NotApprovedOn date NULL`, `CustomerComment nvarchar(1000) NULL` on `Estimates`, and the table `EstimateEvents` with its CHECK, FK and index on `EstimateId`. Existing rows get null: no Estimate is answered yet (the status could only be Draft or Canceled until now).
8. **Errors: Option D-A.** In `EstimateErrorCodes`, published in `ErrorCodes` and in `error-messages.ts`:
   - `estimate.already_answered` (409, `ApiProblems.EstimateAlreadyAnswered(answer)`): "You have already answered this estimate." (the page of 4.8-T2 shows the saved answer instead; the text is a fallback);
   - `estimate.comment_required` (on `comment`): "Please tell us what to change.";
   - `estimate.comment_too_long` (on `comment`): "This is too long. Please shorten it.".
   `ApiProblemDetails` gets an optional `answer` (omitted when null, as `duplicate`).
9. **Move to Active after an answer (change to 4.1-T1's `Reactivate`).** FR20: canceling a Job cancels its Estimate and Move to Active makes it a Draft, "so the earlier approval no longer counts". `Reactivate` also clears `ApprovedOn`, `NotApprovedOn` and `CustomerComment`, so a Draft never carries an answer and the public `GET` doesn't say "You approved" on a Draft. `Cancel` keeps them: the Provider still sees the answer of a Canceled Estimate. The events stay.

10. **Tests:** every point of the card's "Tests", and the decisions above.

| Card point / decision | Test | Project |
| --- | --- | --- |
| Approve a Draft → Approved, `approvedOn` = the Provider's today | `Approve` sets Approved, `ApprovedOn`, `Version + 1`, returns one `EstimateApproved` event; link fields unchanged | Domain |
| | fixed clock 6 Dec 07:30 UTC = 5 Dec 11:30 PM in `America/Los_Angeles`: `ApprovedOn` = 5 Dec | Domain |
| | `POST .../approve` → `200`, the Customer's view with `approvedOn` = the Provider's day, `version + 1`; three headers | Api |
| One `EstimateApproved` event | the handler adds one event and saves once | Application |
| | after `POST .../approve`, one `EstimateEvents` row: type, Estimate, Provider, time, day | Api |
| Reject "Can you do $150?" → NotApproved, comment trimmed | `Reject("  Can you do $150?\n ")` → NotApproved, `NotApprovedOn`, comment `Can you do $150?`, one `EstimateNotApproved` event with the comment | Domain |
| | `POST .../reject` → `200`, `notApprovedOn`, `customerComment` trimmed; one event row | Api |
| Comment empty or spaces only → `estimate.comment_required` | the validator for `null`, `""`, `"   "`, `"\n\n"`; `Reject` throws and changes nothing | Application, Domain |
| | `POST .../reject` → `400 validation.failed` with the code on `comment`; nothing saved | Api |
| 1,000 valid, 1,001 → `estimate.comment_too_long` | 1,000 characters (also with spaces around) valid, 1,001 refused; line breaks inside allowed | Application, Domain |
| | `POST .../reject` with 1,001 → `400` on `comment`; with 1,000 → `200`, stored whole | Api |
| `<b>` stored as text | `POST .../reject` with `<b>Hi</b>` → stored and returned as `<b>Hi</b>` | Api |
| Already answered: second Approve, Reject after Approve → `409` with the answer, nothing changes | `Approve`/`Reject` on an answered Estimate throw `AlreadyAnswered` and change nothing | Domain |
| | the handler returns AlreadyAnswered with the answer, no save, also with an old version | Application |
| | second `POST .../approve`, then `POST .../reject` → `409 estimate.already_answered` with `answer`; the row, `version` and events count unchanged | Api |
| Parallel: one wins, the other 409 | two contexts answer the same Draft: one save wins, the other is `ChangedElsewhere`; one event row | Infrastructure (SQL Server) |
| | a lost save whose re-read is answered → AlreadyAnswered; otherwise ChangedElsewhere | Application |
| | two `POST`s at once (Approve and Reject) → one `200`, one `409 estimate.already_answered`; one event | Api |
| Stale version → `409 resource.changed_elsewhere` | the handler with an older version → ChangedElsewhere, no save | Application |
| | `POST .../approve` after the Provider's edit with the old `version` → `409 resource.changed_elsewhere` | Api |
| Gone: expired, deleted, unknown → 404; Canceled → 410 | the handler: bad shape (no lookup), not found, expired Draft, Canceled; the order (Canceled before answered, answered before expiry and version, comment last) | Application |
| | `POST` on both routes: unknown token, deleted Estimate, expired link → the same `404` body as the `GET`; Canceled → `410` | Api |
| After an answer, the Provider's Edit and Delete → `400 estimate.not_draft` | `PUT` and `DELETE /api/estimates/{id}` after Approve → `400` with `estimate.not_draft` on `id` | Api |
| No sign-in; the rate limit gives 429 | the answers work with no `Authorization` header | Api |
| | the 61st public request in a minute, mixing `GET` and `POST`, → `429` with the three headers | Api |
| Read: public `GET`, Provider's `GET`, Job summary | after Reject: the public `GET` and `GET /api/estimates/{id}` have `notApprovedOn` and `customerComment`; `GET /api/jobs/{id}` has `estimate.status` NotApproved | Api |
| | the readers return the stored answer | Infrastructure (SQL Server) |
| Nothing else about the Provider | the answer's JSON has the 4.7-T1 view names only; the `409` body has only `answer` with three names | Api |
| Acting as the Estimate's Provider (decision 1) | the public repository saves an answer with no current Provider; the guard refuses a change to another Provider's row in the same context | Infrastructure (SQL Server) |
| | `ActAsProvider` throws with a signed-in Provider and when set to another Provider; the same one twice is allowed | Infrastructure |
| | only `PublicEstimateRepository` calls `ActAsProvider` | Architecture |
| | `HttpCurrentProvider` is null under `/api/public` with a valid token, and the token's Provider elsewhere | Api |
| | `POST .../approve` with Provider B's access token on A's link → `200`, saved as A's | Api |
| Move to Active clears the answer (decision 9) | `Reactivate` after Approve clears the three fields; `Cancel` keeps them | Domain |
| Migration | existing Estimates get null answer fields; `EstimateEvents` exists with its CHECK and FK; the Estimates columns list | Infrastructure (SQL Server) |
| The model allowlist | `EstimateEvent` is `IProviderOwned`, so `AppDbContextModelTests` covers it | Infrastructure |

## 5. Risks and impact
1. **A new way to set the current Provider (decision 1):** if `ActAsProvider` were called with a wrong id, the guard would accept that Provider's writes. It is `internal`, throws with a signed-in Provider or a second, different Provider, an architecture test keeps `PublicEstimateRepository` its only caller (with the id of the Estimate found by the exact token), and a test pins that the guard still refuses other Providers' rows. `HttpCurrentProvider` ignoring the token under `/api/public` is a path rule: a signed-in route added under `/api/public` later would see no Provider (it fails closed: nothing found, nothing saved).
2. **The answer can't be undone by the Customer:** a mistaken Approve is final for the Customer; the Provider can Cancel and Move to Active (the answer is cleared, decision 9), and Revise is 4.11.
3. **Existing code changed:**
   - Andriy's 4.7-T1: `PublicEstimatesController` (two actions, its summary), `PublicEstimateReader.FindAsync` (the three stored values instead of null), `PublicEstimateQueryHandler` (no behaviour change; the check order is shared with the answer handler through one small method), the `PublicEstimateView` comment. The rate-limit policy, the headers middleware and the redaction are not changed.
   - 4.1-T1: `Estimate.Reactivate` clears the answer.
   - 4.6-T1: `EstimateReader` fills `ApprovedOn` and `CustomerComment`, and `NotApprovedOn` is added to `EstimateDetails` and `EstimateResponse`; the Api tests that list the property names change with them.
   - `ApiProblemDetails` gets `answer`; `AppDbContext` gets `ActAsProvider`; `HttpCurrentProvider` returns null under `/api/public`.
4. **Contract change:** two routes, the `answer` property, `notApprovedOn` on the Provider's Estimate and three codes appear in `openapi.json`; the client is regenerated, and `error-messages.ts` doesn't compile until the three texts are added. The client test fixtures with the Estimate may need `notApprovedOn`.
5. **The 4.7-T2 page:** `approvedOn` and the others are no longer always null; the page already reads them.
6. **Security:**
   - no cookies are used, so a cross-site form can't answer for the Customer without the token;
   - the comment is plain text: the server never renders it, Angular escapes it, and the email of 4.10 must escape it too;
   - the token stays out of the logs (4.7-T1's redaction matches the token and keeps `/approve`);
   - a request body over a sensible size is refused by the framework's default limit; the comment rule caps what is stored.
7. **The rate limit is per instance and per IP** (as 4.7-T1): a shared IP (a family's Wi-Fi) shares 60 a minute with the poll; one answer is one request.
8. **Events nobody reads:** the table grows by at most two rows per Estimate (an answer, then again after Move to Active and a new answer); no cleanup is needed.
9. **Stale version on Approve:** a Provider who edits a Draft after sending the link makes the Customer's answer `409 resource.changed_elsewhere`; the page must reload (4.8-T2), so the Customer never approves prices they didn't see.
10. **CI:** commit (A) fails on purpose, so PR A isn't merged before PR B.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0 (built-in rate limiter, `TimeProvider`).
- EF Core 10.0.14 (one migration), SQL Server 2022 / Azure SQL Database.
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14 (client generation).
- Angular 22, TypeScript 6 (the regenerated client and `error-messages.ts` only).
- No new packages.

## 7. Questions for the BA/QA intern
**Decided by Roman on 6 Dec 2026:** the card's Open 1, 2 and 3 (section 1); Move to Active clears the Customer's answer (decision 9); `ActAsProvider` is strict and public routes ignore the access token (decision 1).

**Still open:**
- **Requirements:** the text of `estimate.already_answered` ("You have already answered this estimate.") is kept as a fallback (the page of 4.8-T2 shows the saved answer); Roman tells the BA.
- **Future considerations:** 4.10 (the email) decides how an event is marked as sent; 5.1 decides whether it builds the Draft Invoice from `EstimateApproved`.

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 2–2.5 h.**

- Compared with 4.6-T1 (estimated 3 h, **actual 1 h 35 min**: one endpoint, two columns, a migration, a race) and 4.7-T1 (estimated 2 h, actual not recorded: two read endpoints, no migration). This task has two write endpoints sharing one flow, three columns and a table in one migration, the events, and one new concern (the write without sign-in), so about 1.3–1.5 times 4.6-T1.
- failing tests and stubs – 0.75 h;
- Domain, handler, repository, `ActAsProvider`, migration, controller – 0.75 h;
- `openapi.json`, client, checks, reviews, the manual check in Docker – 0.75 h.

**PR size and split** (the mentor's limit is 1,000 lines a PR), two stacked PRs:
- **PR A, the failing tests with stubs:** about 1,300 lines (tests ~1,150: Api ~550, Infrastructure ~250 with the migration and the race, Application ~200, Domain ~150; stubs ~150), **over 1,200.** 4.6-T1's was +1,611 and 4.7-T1's +1,798. Roman's decision: keep it near 1,200 with `[Theory]` (both routes, the comment cases, the gone cases) and shared helpers (one Api helper that makes a Draft with a link and answers it), and no repeat in the Api of what the Application test already pins (the order of the checks is pinned once, in Application), without dropping any case of the card.
- **PR B, the code:** about 600 lines by hand (Domain ~120, Application ~180, Infrastructure ~150, Api ~120, migration ~60) plus ~250 of `openapi.json` and the generated client, **plus about 900 lines of the migration Designer file**, so about **1,750, over 1,200**; about 600 without the generated files. 4.6-T1's was +1,277 for the same reason (899 generated). Suggest the reviewers skip `*.Designer.cs`, `openapi.json` and `api-client.ts`.

## 9. Progress
### 4.8-T1, step 3 (build)
- **2026-12-06, done** as in section 4, in two commits: (A) this note, the stubs and the failing tests (`15acbfbd`); (B) the code, the migration `AddEstimateAnswer`, `openapi.json` and the regenerated client, the bmad-build spec, the review fixes, the deferred work and the rules lines.
- **Tests:** the 108 tests of commit A pass; 4 of them had their setup fixed, no assertion relaxed: the three Los Angeles Api tests sign in on the real time and then move the clock (the access token is checked against it), and the Application lost-save test uses a second Draft for its second call. New in B: a lost save to a Cancel (410), the request size limit of both answers, and an answer to a Draft deleted after its lookup (409, no event). Existing lists extended: `AuthenticationTests` (anonymous routes), `AddEstimatesMigrationTests` (columns), `JobsControllerTests` (Estimate property names). Server 2,736 passed, 11 skipped as before; client 3,030.
- **Changes to the 4.7-T1 code** (not merged yet): `PublicEstimatesController` (the two actions, its summary and the GET remarks on the shared rate limit), `PublicEstimateReader` (fills the stored answer), `PublicEstimateQueryHandler` (its checks moved to `internal static CheckLink`, shared with the answer; same behaviour), `PublicEstimateReaderTests` (the answer handler is allowed too), `PublicEstimatesControllerTests` (`partial`, `MakeLinkAsync` calls the new `LinkAsync`). The rate limit, the headers middleware and the token redaction are unchanged.
- **Added during the build:** `EstimateEvents.ProviderId` has a Restrict foreign key (SQL Server refuses a second cascade path; the events still go with their Estimate). From the reviews: a lost save to a Cancel is `410 estimate.canceled`, not 409; both answers have a 16 KB `[RequestSizeLimit]`, and a reject over it is `estimate.comment_too_long` on `comment` (`[OverSizeLimitFieldError]`, as the logo); a Draft deleted between the lookup and the save gave a 500 (found by a new test) and is now 409 `resource.changed_elsewhere`.
- **Reviews:** bmad-build review (16 findings) and bmad-review (21 findings): fixed within scope; deferred to `deferred-work.md`: `/api/public` out of the client interceptor (4.8-T2), keeping the typed comment over a reload (4.8-T2), the answer on a Completed Job (Epic 5), several answer events after Move to Active (for 4.10 or 5.1), the Restrict foreign key and a later account deletion, and a BA question on evidence of an approval.
- **Manual check** (local Docker API, a new throwaway account, curl): Approve 200 with the day and version 1, also on the Provider's GET; Reject with a blank and a 1,001-character comment 400 on `comment`, then 200 with the comment trimmed, also on the public GET; a second answer 409 `estimate.already_answered` with the saved answer; a stale version 409 `resource.changed_elsewhere`, and the current version with the Provider's token sent 200; Canceled 410; a link stopped by Cancel and Move to Active, and an unknown token, the same 404 body as the GET. One event row for each saved answer, none for the refused ones.
- **PR size:** PR A +1,803; PR B about +2,300 / −76 with this section and the rules lines, about +800 without the migration Designer, the snapshot, `openapi.json` and the generated client. Both over 1,200 (estimated 1,300 and 1,750).
- **Actual:** about 1 h 20 min (2026-12-06, 22:21–23:40), including the three stops and both reviews; the estimate was 2–2.5 h.

### Review of PR #446
- **2026-12-07, three fixes** of the code reviewer's comments, in one commit on top of `2478c8bb`, each with a failing test first:
  1. **"Too long" now reaches the Customer.** Kestrel cuts a JSON body over the 16 KB limit off with a 413 `BadHttpRequestException`, which the JSON formatter lets through to `ApiExceptionHandler`, so `[OverSizeLimitFieldError]` (read only by `InvalidModelStateResponseFactory`, the logo form's path) never applied and reject answered the bare `validation.failed`. The handler now uses the same `OverSizeLimitFieldError(httpContext)`: reject over the limit is `400 validation.failed` with `estimate.comment_too_long` on `comment`; approve and every unmarked endpoint stay bare; the logo path is unchanged. Test: `ApiExceptionHandlerTests` with a 413 on the real reject, approve and GET endpoints and a `Content-Length` over 16 KB (the earlier test only checked the metadata). The reject remarks in `openapi.json` say so.
  2. **A saved answer whose read-back finds nothing is `409 estimate.already_answered`** with the answer just saved, not `409 resource.changed_elsewhere`, which would ask the Customer to answer again; it is what the next tap hears. This reverses row 3 of the spec's review table (rejected then as needing a Cancel and a delete within milliseconds). A read-back that throws stays a 500: the save is done, the event is recorded, and the next tap gets `already_answered` with the saved answer; catching it would only hide a broken read. Test: the Application test with a reader that returns null after the save, for approve and reject.
  3. **A lost save whose re-read is a Draft without a working link, or finds the Estimate deleted, is `404 estimate.link_expired`,** the same as the read, not 409: `LostSaveAsync` now runs `CheckLink` on the row as it is now, and a missing row is the read's 404 for a deleted Estimate (Roman's decision; the build had kept it 409). Canceled stays 410, answered stays 409 with the answer, and only a Draft whose link still works stays `409 resource.changed_elsewhere`. Tests: the Application lost-save tests with a Draft whose link expired, ends now, or was cleared by Cancel and Move to Active, and with a re-read that finds nothing, for approve and reject; the repository's own result for a deleted Draft is still `ChangedElsewhere` with no event.
- **Not changed:** `deferred-work.md` has no read-back entry (the finding was only in the spec's review table).
- **Checks:** `dotnet format` clean, Release build with no warnings, server 2,746 passed and 11 skipped as before (10 new test cases, one Application test split in two); `openapi.json` changed only in the reject remarks, and the regenerated client has no change; `npm run check` passes (the two SCSS budget warnings are not from this change).
