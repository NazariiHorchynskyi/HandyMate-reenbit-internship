# Design Note: 4.10-T1. Email to the Provider when the Customer answers (server)
**Task:** [4.10-T1 Email to the Provider when the Customer answers](https://github.com/Reenbit/camp-2026-mmartsinko/issues/414) (Story 4.10: "Email to the Provider when the Customer answers")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-07

## 1. What this touches
A background worker in the API reads the `EstimateApproved` and `EstimateNotApproved` events that 4.8-T1 writes and sends the Provider one email for each, to the account email. Server only, no contract change (`openapi.json` and the client stay as they are). **Tests first:** commit (A) has this note, the stubs and the failing tests; commit (B) has the code, the migration, the spec, the review fixes and the docs.

**Base branch:** `origin/task/approve-and-reject-from-the-link-api-#412` at `2478c8bb` (Roman's 4.8-T1, PRs #445 and #446, in review); `origin/feature/4.8-customer-approves-the-estimate` doesn't contain it yet.

**The card's open questions, decided by Roman (7 Dec 2026):**
1. The sender name is the one already in `EmailOptions` (`Email:SenderName`); nothing new.
2. "rejected" in the subject: yes. The screens say "Rejected" (the BA's decision of 4 Dec); the server names stay `NotApproved` (4.8-T1).

- **Domain:** no change. The email state is delivery bookkeeping, not a business rule, so it lives in EF shadow properties of `EstimateEvent` (decision 3).
- **Application:**
  - `Email/EstimateAnswerEmail.cs`: the subjects and texts, both parts (decision 6);
  - `Estimates/AnswerEmails/`: the port `IEstimateAnswerEmailOutbox` (claim, read, mark), the read model `EstimateAnswerEmailData`, the policy `EstimateAnswerEmailPolicy` (tries, waits, lease, batch) and `SendEstimateAnswerEmailsHandler` (one pass: claim, read, build, send, mark, log).
- **Infrastructure:**
  - `Persistence/EstimateAnswerEmailOutbox.cs`: the claim and the marks as single SQL statements keyed by event id, and one read that ignores the isolation filter and joins on the event's Provider (decision 5);
  - `Email/EstimateAnswerEmailWorker.cs`: a `BackgroundService` that runs a pass every 10 seconds in its own DI scope;
  - `EstimateEventConfiguration`: four shadow columns and a filtered index; migration `AddEstimateEventEmail`;
  - `DependencyInjection.AddEmail`: the worker, the options `EstimateAnswerEmail` (poll interval), the handler and the outbox.
- **Architecture tests:** a new `IgnoreQueryFiltersTests` pins who may ignore the isolation filter (decision 5).
- **Changes to 4.8-T1's code:** only `EstimateEventConfiguration` (the columns and the index), the `EstimateEvent` summary ("nothing reads it yet" → read by the email of 4.10) and the model snapshot. `ActAsProvider`, its architecture test, `PublicEstimateRepository` and the public routes are not changed (decision 5).

## 2. Data flow
**The answer (4.8-T1, unchanged):** `POST /api/public/estimates/{token}/approve` or `/reject` saves the Estimate and one `EstimateEvents` row in one transaction. The new columns start empty: `EmailAttempts = 0`, `EmailDueAt`, `EmailSentAt`, `EmailFailedAt` null, so the row is due at once.

**The worker**, every 10 seconds (`PeriodicTimer` on `TimeProvider`), in a new DI scope:
1. **Claim** (one SQL statement): up to 20 due rows, oldest `OccurredAt` first, where `EmailSentAt` and `EmailFailedAt` are null, `EmailAttempts < 3` and `EmailDueAt` is null or passed. The same statement sets `EmailAttempts + 1` and `EmailDueAt = now + 2 min` (the lease) and returns `(Id, EmailAttempts)`. `UPDLOCK, READPAST, ROWLOCK`: a second replica skips the locked rows instead of waiting, and can't claim a row while its lease runs.
2. For each claimed event, in order, **read** in one query (ignoring the isolation filter): the event (type, `On`, `Comment`, `EstimateId`, `ProviderId`), its Estimate as saved (`Number`, `CustomerName`, `Total`), the Job's title (`Job.Description`, as the public page), the Provider and the account email (`AspNetUsers.Email` through `Provider.UserId`). Every join also matches the event's `ProviderId`. No row (the Estimate was deleted; the event goes with it by cascade) → nothing to send.
3. **Build** the `EmailMessage` (`EstimateAnswerEmail.Create`), to the account email.
4. **Send** through `IEmailSender` with a 20-second timeout of its own (not the app's stopping token, so a graceful stop finishes the send and the mark instead of dropping them).
5. **Mark** (one SQL statement, `WHERE Id = @id AND EmailAttempts = @attempt AND EmailSentAt IS NULL`):
   - sent → `EmailSentAt = now`; log "sent" with the event and Estimate ids;
   - failed, try 1 or 2 → `EmailDueAt = now + 30 s` (after try 1) or `now + 2 min` (after try 2); log a warning with the ids and the failure kind;
   - failed, try 3 → `EmailFailedAt = now`; log an error "gave up" with the ids and the failure kind. Never claimed again.
6. Nothing changes on the Estimate, for the Customer or in the API's answers.

## 3. Alternatives

### A. What sends the emails
#### Option A: A `BackgroundService` in the API that polls the events table (an outbox)
- **Pros:**
  - The events are already a durable outbox written in the answer's transaction; a restart loses nothing.
  - The project already runs a hosted worker in the API (`PasswordResetEmailWorker`); no new host, no new Azure resource.
- **Cons:**
  - One small query every 10 seconds while the API runs; an email arrives up to 10 seconds after the answer.

#### Option B: Send in the answer's request, after the save
- **Pros:**
  - No worker, no delay.
- **Cons:**
  - A failure or a slow provider shows up in the Customer's answer; retries and "never lost after a restart" need the outbox anyway.

#### Option C: An in-memory queue as the reset emails (1.4-T1)
- **Pros:**
  - The pattern exists.
- **Cons:**
  - Lost on a restart, which the card forbids ("a restart never loses an email").

### B. At least once and at most once
#### Option A: A claim with a lease on the row (`EmailDueAt`), the try number as the token of the mark
- **Pros:**
  - Two replicas, or a worker that overlaps itself, never send the same event at once: the claim is atomic and exclusive while the lease runs.
  - A crash mid-send releases the row by time alone, with no cleanup job.
- **Cons:**
  - The window between a send that worked and its mark can't be closed (decision 2).

#### Option B: Mark as sent before sending
- **Pros:**
  - Never sent twice.
- **Cons:**
  - A crash or a failed send after the mark loses the email: the opposite of the card's first rule.

### C. Where the email state lives
#### Option A: Shadow properties on `EstimateEvent` (columns only in the EF model)
- **Pros:**
  - The Domain event stays the record of the answer; delivery bookkeeping stays in Infrastructure.
  - No Domain change, nothing new for 5.1 (the Draft Invoice) to ignore.
- **Cons:**
  - The columns are visible only in the configuration and the SQL.

#### Option B: Properties and methods on the Domain `EstimateEvent`
- **Pros:**
  - The state is visible in C# and unit-testable in Domain.
- **Cons:**
  - The claim and the marks are single SQL statements for the concurrency rules anyway, so the Domain methods would not be the code that runs.

#### Option C: A separate `EstimateEventEmails` table
- **Pros:**
  - Each consumer of the events has its own state.
- **Cons:**
  - One more table and an insert per event for one consumer; a later consumer (5.1) can still add its own.

### D. How the worker gets past the isolation filter and the save guard
#### Option A: `ActAsProvider` per event, the architecture test widened to the outbox
- **Pros:**
  - The mark goes through the save guard.
- **Cons:**
  - A second caller of the one way to write as a Provider nobody signed in as; a tracked mark needs a concurrency token on the try number in the model; a context per event.

#### Option B: No tracked writes: the claim and the marks are SQL statements that set only the four email columns by event id; the one read ignores the filter and joins on the event's `ProviderId`
- **Pros:**
  - `ActAsProvider` keeps its single caller and its architecture test as they are.
  - The writes can't touch `ProviderId` or any business column; the read can't mix Providers because every join matches the event's own Provider.
- **Cons:**
  - The save guard doesn't see these statements (as with every `ExecuteUpdate`); the statements are short, fixed and tested on SQL Server.

### E. The retries
#### Option A: Persisted: each try is a claim; a failure sets `EmailDueAt` to the next wait
- **Pros:**
  - Survives a restart; the worker never sleeps inside a send; the waits come from `TimeProvider` through the claim's "now", so tests move a fake clock and never wait.
- **Cons:**
  - A retry is at most 10 seconds late (the poll).

#### Option B: In memory, `Task.Delay` between tries within one claim
- **Pros:**
  - Simple to read.
- **Cons:**
  - The lease must cover all the waits; a restart during a wait starts the tries again; the tests need an injectable delay.

## 4. Chosen approach and why
1. **The worker: Option A-A, a polling `BackgroundService`.**  
   **Reason:** the 4.8-T1 events are already a transactional outbox, and a hosted worker already runs in the API. Every **10 seconds** (`EstimateAnswerEmail:PollInterval`, default `00:00:10`; the Api tests set it lower), **up to 20 events** a pass, oldest first: a one-person business gets a few answers a day, so one pass always empties the queue. A pass that throws (the database is down) is logged with the exception type only, and the next tick tries again; the worker never stops the API. It is not registered during the build-time `openapi.json` generation (as `PasswordResetEmailWorker`).

   **What the staging hosting means for the worker.** The API container app has `minReplicas: 0` and `maxReplicas: 1` (`infrastructure/modules/container-apps.bicep`); the database is the Azure SQL free tier, which pauses 15 minutes after the last connection and has 100,000 vCore seconds a month (`infrastructure/README.md`).
   - **The worker runs only while the API is up.** The scale rule is HTTP traffic, so the worker never keeps the API up and never wakes it.
   - **An answer is itself a request,** so the API is up when the event is written. The first try comes within 10 seconds; the retries at +30 s and +2 min (each up to 10 s late, each send up to 20 s) are all over within about 3.5 minutes, inside the idle time (the Container Apps default is 5 minutes without requests) before the API scales to zero.
   - **If they don't fit** (the API stops earlier, a deploy restarts it, or the provider is down longer): an unsent event isn't lost. Its row stays due, with the tries made so far, and the next start sends it (the next request of the Provider's app or of any Customer's link). A claim the stop interrupted is released by its 2-minute lease. The email is late, not lost.
   - **The polling doesn't keep the database awake on its own:** it stops with the API. While the API is up the database is awake anyway; one indexed query every 10 seconds adds almost nothing to the vCore seconds, and once the API scales to zero the database pauses 15 minutes later as before.
   - **The claim for two replicas stays** (decision 2) although `maxReplicas` is 1 today: it costs one `UPDATE` instead of a `SELECT`, and a deploy can briefly run the old and the new revision side by side, or `maxReplicas` may change.

2. **At least once, at most once: Option B-A, a claim with a lease.**  
   - **Two replicas or two passes:** the claim is one `UPDATE ... OUTPUT` with `UPDLOCK, READPAST`; a row is claimed by one worker and stays out of every other claim for the 2-minute lease. The lease is longer than the send timeout (20 s) plus the mark, so it can't run out under a live send.
   - **The mark checks the try:** `WHERE EmailAttempts = @attempt`. A worker whose lease ran out (it hung longer than 2 minutes) and whose row was claimed again can't overwrite the newer try's result.
   - **A graceful stop (deploy, scale-down):** the send and the mark run on their own timeout, not on the stopping token, and finish within the host's 30-second shutdown; no new event is claimed after the stop starts.
   - **What can still happen:** the process dies (or the database fails the mark) after the provider accepted the email and before `EmailSentAt` is written. The row is then claimed again after its lease, and **the Provider gets the same email twice**. This is accepted: the window is milliseconds and needs a hard crash; a duplicate "Linda Brown approved estimate E-0001" is harmless, while a lost one is a missed job, which the card forbids first. The email has no state the Provider acts on twice (no link, no button).
   - **A crash during the 3rd try:** the row has 3 tries and no `EmailFailedAt`; it is never claimed again (`EmailAttempts < 3`) and isn't logged as given up. Accepted: "3 tries" is kept; the "sent" log line is missing for it, as for any crash.

3. **The state: Option C-A, four shadow columns on `EstimateEvents`.**  
   - `EmailAttempts int NOT NULL DEFAULT 0`: tries claimed so far;
   - `EmailDueAt datetimeoffset NULL`: the lease while a try runs, then the time of the next try; null = due now;
   - `EmailSentAt datetimeoffset NULL`: the provider accepted the email; never claimed again;
   - `EmailFailedAt datetimeoffset NULL`: the 3rd try failed; never claimed again.
   - A filtered index `IX_EstimateEvents_EmailDue` on `(EmailDueAt, OccurredAt)` where `EmailSentAt IS NULL AND EmailFailedAt IS NULL`, so the poll reads only the few unsent rows.

   After a restart, an unsent row is due (null or a passed `EmailDueAt`) and is sent; a sent or given-up row never is. **Migration `AddEstimateEventEmail`:** the four columns and the index. Existing rows get `EmailAttempts = 0` and nulls, so they are sent: 4.8-T1 is not deployed, so only local test answers exist, and their emails go to Mailpit.

4. **The retries: Option E-A, persisted.** 3 tries in all: the first at once, the 2nd **30 seconds** after the 1st failure, the 3rd **2 minutes** after the 2nd. Short enough to finish before a scale-down in most cases, long enough for a provider hiccup or a throttle. Every failure is the same (`Rejected` and `Unavailable` alike), as the card says "up to 3 times". The waits come from the claim's "now" (`TimeProvider`), so tests move a fake clock. Logged:
   - each failed try: warning `EstimateAnswerEmailSendFailed` (event id, Estimate id, try, failure kind);
   - the 3rd: error `EstimateAnswerEmailGaveUp` (event id, Estimate id, failure kind). The event names are the keys for alerts; not renamed later.

5. **No signed-in Provider: Option D-B, no tracked writes.**  
   **Reason:** the narrowest way: `ActAsProvider` keeps one caller and its architecture test is not changed. The outbox writes only the four email columns, by event id, in fixed statements. The read uses `IgnoreQueryFilters([ProviderIsolationFilter])` and joins Estimate, Job and Provider each on the event's `ProviderId` (`estimate.ProviderId == event.ProviderId`, `job.ProviderId == event.ProviderId`, `provider.Id == event.ProviderId`) and the account through `provider.UserId`. So the email goes only to the account that owns the Estimate, never to the Company profile email (`Provider.ProfileEmail`) and never to another Provider's account.

   **The bypass is kept in one class,** `EstimateAnswerEmailOutbox`: it is the only code of this task that reads with `IgnoreQueryFilters` and writes without the save guard, and its summary says both. **A new architecture test,** `IgnoreQueryFiltersTests`, built the same way as `ActAsProviderTests` (the calls found in the IL of every method, lambdas and async state machines included), pins the types that may call `IgnoreQueryFilters`: `PublicEstimateReader`, `PublicEstimateRepository`, `EstimateAnswerEmailOutbox`, and the one existing caller it finds besides them, `AccountService` (sign-in and refresh find the Provider id of the user who just proved who they are, Design Note 1.3-T5; it returns only the id). A new caller is a deliberate, reviewed change to that test. `.claude/rules/server.md` lists the four.

6. **The email** (`EstimateAnswerEmail.Create(to, data)`):
   - **Approved:** subject `{Customer name} approved estimate {number}`; text `{Customer name} approved estimate {number} for {Job title} on {MM/DD/YYYY}.` and `Total: {$1,234.56}.`
   - **Rejected:** subject `{Customer name} rejected estimate {number}`; text `{Customer name} rejected estimate {number} for {Job title} on {MM/DD/YYYY}.`, `Total: {$1,234.56}.` and `Comment: “{comment}”`. "rejected" in the sentence too, the same as the subject (Roman's decision of 7 Dec, from the BA's "Rejected" of 4 Dec).
   - **Plain text:** the lines separated by a blank line (`\r\n\r\n`); the comment's line breaks kept, normalized to `\r\n`.
   - **HTML:** one `<p>` per line; every value HTML-escaped (`WebUtility.HtmlEncode`: the name, the Job title and the comment), then the comment's line breaks turned into `<br>`. No styles, no images.
   - **No button, no link:** neither part has `<a`, `href` or a URL of the app. A URL the Customer typed in the comment stays plain text (a mail app may still underline it; risk 6).
   - **The date:** the event's `On`, the day of the answer in the Provider's time zone as it was at the answer (4.8-T1 computed it with `JobRules.TodayIn`). Not the Estimate's `ApprovedOn`/`NotApprovedOn`: a Move to Active clears them, and a later change of the Provider's time zone must not move the day. Format `MM/dd/yyyy`, invariant culture.
   - **The comment:** the event's copy (stable after a Move to Active), not the Estimate's.
   - **From the Estimate as saved:** `CustomerName` (the copy on the Estimate), `Number`, `Total` (with tax) and the Job's title. Money: `$` + `Total.ToString("#,##0.00", CultureInfo.InvariantCulture)`, so `$187.43` and `$1,234.56` on any server culture.
   - **The subject is one line:** a line break in the Customer name would make `EmailMessage` throw; line breaks become spaces in the subject.
   - **The sender:** the existing `IEmailSender` with `EmailOptions` (`FromAddress`, `SenderName` for SMTP; ACS takes the display name from the domain's sender username).

7. **Logs:** only event ids, Estimate ids, the try number and the failure kind (`EmailSendFailure`, or the exception type name for anything else). Never the comment, the Customer name, an address or an exception message: the senders' exceptions already hold no address (1.2), and the worker logs only `exception.GetType().Name` for anything unexpected, as `PasswordResetEmailWorker`. `EstimateAnswerEmailData.ToString()` prints only the ids (a record would print the comment and the address).

8. **Tests:** every point of the card, compact with `[Theory]` and shared helpers.

| Card point | Test | Project |
| --- | --- | --- |
| Approve → approved subject and text; "$187.43" with tax; "11/21/2026" | `EstimateAnswerEmail.Create` for an approval: the subject, both parts word for word, the total, the date | Application |
| | the money format: `[Theory]` 187.43 → `$187.43`, 1234.56 → `$1,234.56` (the thousands separator), 1234567.8 → `$1,234,567.80` | Application |
| | one pass sends one email to the address the outbox read, and marks it sent | Application (fake outbox, fake sender, fixed clock) |
| | `POST .../approve` → the fake sender gets one email to the account email with the approved subject | Api |
| Not approved → rejected subject and text, with the comment | `Create` for a rejection: the subject, both parts word for word, `Comment: “…”` | Application |
| `<a href=…>` and a line break → escaped in HTML, the break kept | `Create` with `<a href="https://x.test">x</a>\nThanks`: HTML has `&lt;a href=&quot;` and `<br>`, plain text keeps the break; the Customer name and the Job title are escaped too | Application |
| No button and no app link | `[Theory]` approved and rejected: neither part has `<a`, `href`, `http` or `<button` | Application |
| Throws twice, then works → one email, marked sent | the real outbox and handler, a fake sender failing twice, the clock moved 30 s and 2 min between passes: one email, `EmailSentAt` set, `EmailAttempts` 3 | Infrastructure (SQL Server) |
| | the handler marks a failed try for a retry at +30 s, then +2 min | Application |
| Throws 3 times → logged, left unsent, no more tries | the same with three failures: `EmailFailedAt` set, `EmailSentAt` null, the gave-up log has the event and Estimate ids; a 4th pass an hour later claims nothing and sends nothing | Infrastructure (SQL Server) |
| The worker restarts with an unsent event → it's sent | a claim that never marks (a crash), then a new worker after the lease → one email, marked sent; an unsent event at the start of a new `EstimateAnswerEmailWorker` → sent on its first pass | Infrastructure (SQL Server) |
| A sent event isn't sent again | after a sent pass, more passes with the clock far ahead send nothing | Infrastructure (SQL Server) |
| At most once with two workers | two contexts claim at once: disjoint sets, each event claimed once; a claimed row isn't claimed again before its lease ends; a mark with a stale try changes nothing | Infrastructure (SQL Server) |
| Isolation: only to the owner | two Providers with answered Estimates, each account email and Company profile email different: each email goes to its own account email only | Infrastructure (SQL Server) |
| No comment or email address in the logs | `ListLogger` over the handler and the worker, for a sent, a failed (the sender's exception message holds the address and the comment) and a given-up event: the text has no address, no comment, no Customer name; it has the ids | Application, Infrastructure |
| The state and the migration | the four columns and the index exist; an existing event row gets 0 and nulls | Infrastructure (SQL Server) |
| `ActAsProvider` unchanged | the existing architecture test still passes with one caller | Architecture |
| The isolation bypass in one class | only `PublicEstimateReader`, `PublicEstimateRepository`, `EstimateAnswerEmailOutbox` and `AccountService` call `IgnoreQueryFilters` | Architecture |

   No Domain tests: the Domain doesn't change (decision 3). The logs are checked with the existing `ListLogger` (it records the message and the full exception text).

9. **The manual check** (local stack, `docker compose up -d --build migrator api`, a throwaway account): approve one Estimate and reject another (with a two-line comment that has `<b>`) through the public routes with curl; Mailpit (http://localhost:8025) shows two emails to the throwaway account's email, from the sender in `EmailOptions`, with the two subjects, the texts, the total, the date, the comment escaped with its line break, and no link; the API log has only ids.

## 5. Risks and impact
1. **A duplicate email** after a hard crash between the send and the mark (decision 2): rare and harmless; accepted.
2. **The guard doesn't see the outbox's writes** (decision 5): the statements set only the four email columns by id; tested on SQL Server. A later change that writes business columns there would skip the guard: the class summary says so.
3. **Scale to zero:** a retry due after the API scaled down waits for the next HTTP request that wakes it; the email is late, not lost (decision 1).
4. **Database load:** one indexed query every 10 seconds per running replica, only while the API runs; the polling stops with the API, so the free Azure SQL tier still pauses 15 minutes later and the vCore seconds barely change (decision 1).
5. **Old answers are emailed after the migration:** only local test data (4.8-T1 isn't deployed); on a local stack a few emails reach Mailpit.
6. **Plain-text URLs in the comment:** a mail app may turn a URL the Customer typed into a link; the email itself has none.
7. **Existing code changed:** 4.8-T1's `EstimateEventConfiguration` and the model snapshot (the columns and the index), the `EstimateEvent` summary; `DependencyInjection.AddEmail` (registrations). No API, contract or client change.
8. **Api tests:** with the worker running in `ApiFactory`, every answer in the 4.8-T1 Api tests now also sends an email to the fake sender; their assertions don't look at it.
9. **Security:** the email goes only to the owner's account email; no token, link or comment is logged; the comment is escaped in HTML.
10. **CI:** commit (A) fails on purpose, so PR A isn't merged before PR B.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core 10.0 (`BackgroundService`, `PeriodicTimer`, `TimeProvider`).
- EF Core 10.0.14 (shadow properties, one migration, raw SQL for the claim), SQL Server 2022 / Azure SQL Database.
- The existing email senders: MailKit 4.18.2 (Mailpit locally), Azure.Communication.Email 1.1.0.
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- No new packages.

## 7. Questions for the BA/QA intern
**Decided by Roman on 7 Dec 2026:** the card's Open 1 and 2 (section 1); "rejected" in the sentence of the rejected email too (decision 6); the architecture test for `IgnoreQueryFilters` (decision 5).

**Still open:**
- **Future considerations:** 5.1 (the Draft Invoice) keeps its own state if it reads the events; the email columns are for this email only.

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 2 h.**

- Compared with 4.8-T1 (estimated 2–2.5 h, **actual 1 h 20 min**: two endpoints, a migration, a race on SQL Server) and the email tasks of Story 1.4: 1.4-T3, the password-changed email (**actual 1 h 10 min**: one email text, one call), and 1.4-T1, the reset endpoints with the background queue (**actual about 4 h**: three endpoints, a token provider, the queue and worker, client calls). This task has one email text like 1.4-T3, a worker like 1.4-T1 but no endpoints and no client, and one concurrency case and one migration like 4.8-T1: about 1.5 times 4.8-T1.
- failing tests and stubs – 0.75 h;
- the email text, the handler, the outbox SQL, the worker, the migration – 0.75 h;
- checks, both reviews, the manual check in Mailpit – 0.5 h.

**PR size and split** (the mentor's limit is 1,000 lines a PR), two stacked PRs:
- **PR A, the failing tests with stubs:** about 900 lines: tests ~700 (Application ~280: the email text with `[Theory]` ~120 and the handler ~160; Infrastructure ~380: the outbox and the delivery on SQL Server ~250, the worker ~80, the migration ~50; Api ~40), stubs ~120, plus this note (~270). **Under 1,000 without the note, about 1,170 with it.** 4.8-T1's was +1,803. Kept compact with one SQL helper that seeds an answered Estimate and one fake sender with a script of failures.
- **PR B, the code:** about 450 lines by hand (Application ~200, Infrastructure ~220, DI ~30) plus the migration (~40) and its Designer file (~1,000, generated) and the snapshot (~20), plus the spec and the docs (~200). **About 700 without the Designer file, about 1,700 with it.** 4.8-T1's was about +2,300 (about +800 without the generated files). Suggest the reviewers skip `*.Designer.cs`.

## 9. Progress
### 4.10-T1, step 3 (build)
- **2026-12-07, done** as in section 4, in two commits: (A) this note, the stubs and the failing tests (`e0f57809`); (B) the code, the migration `AddEstimateEventEmail`, the bmad-build spec, the review fixes, the deferred work and the rules lines. No change to the API contract, `openapi.json` or the client.
- **Tests:** the 38 tests of commit A pass, none relaxed (37 failed on the stubs; `A_worker_turned_off_runs_no_pass` passes on a do-nothing stub by its nature). One was rewritten after `BatchSize` became 5: the two-workers test now checks that the two claims are disjoint and that a third claim takes the rest (`UPDLOCK` while sorting can make `READPAST` skip every row of the other claim). New in B: the send timeout, a stop that is not a failed try, the mark with `CancellationToken.None`, a claimed event that is gone (warning, ids only), a whole batch inside the lease, the oldest events claimed first, a stale `MarkRetry`, and a claim for an event whose Estimate belongs to another Provider (claimed, nothing read, not marked). Server 2,779 passed, 11 skipped as before.
- **Changes to the 4.8-T1 code** (not merged yet): `EstimateEventConfiguration` (the four shadow columns and the filtered index), the `EstimateEvent` summary (its fields never change; the email state lives in shadow columns), the model snapshot (it also picked up the foreign key name `FK_EstimateEvents_Estimates_EstimateId`, the same as EF's default: no schema change), `ActAsProviderTests` (now uses the shared `CallSites` scanner), `AddEstimateAnswerMigrationTests` (the column list leaves out the `Email*` columns), `ApiFactory` (the worker is off by default; one Api test turns it on).
- **Changed during the build:** `BatchSize` is 5, not 20, so a whole pass of 20-second sends fits the 2-minute lease; the wait after try 2 and later is 2 minutes, so raising `MaxTries` does not throw; a stop counts only for an `OperationCanceledException` of the stopping token.
- **Reviews:** bmad-build review (22 findings) and bmad-review (18 findings, some overlapping): fixed within scope; deferred to `deferred-work.md`: a last-try claim left unfinished (a crash, a stop or a pass error) is never marked given up or logged, and a stop uses up a try of every claimed event not reached. Rejected with reasons in the spec's Review Triage Log.
- **Manual check** (local Docker API rebuilt, migration applied, a new throwaway account, a script with `fetch`): one Estimate approved and another rejected from the link with a two-line comment holding `<b>`. Within 10 seconds Mailpit had both emails to the account email: "Test Customer approved estimate E-0001" (Total $1,234.56) and "Test Customer rejected estimate E-0002" with the comment; the text keeps the line break, the HTML has `<br>` and `&lt;b&gt;`; no link in either. The answers saved earlier in the local database (4.8-T1's manual check) were sent too, as decision 3 says. The API log holds only ids and try numbers.
- **PR size:** PR A +1,507 / −68. PR B about +1,620 / −40 with this section and the rules lines: code ~370, tests ~110, the migration 70, its Designer 886 and the snapshot 20 (generated), docs ~170. About 650 without the Designer file and the snapshot.
- **Review of PR B:** a mark (or a read) that throws after a send no longer leaves the pass: a `try/catch` around each event (not when the app stops) logs the event id, the try and the exception type only (`EstimateAnswerEmailEventFailed`, 2306) and goes on, so the other claimed events don't lose a try unsent. The event whose mark failed is still sent again after its lease, as decision 2 accepts. New test: three claimed events, the first one's mark throws, the other two are sent and marked.
- **Actual:** about 1 h 40 min (2026-12-07, 12:14–13:55), including the three stops and both reviews; the estimate was about 2 h.
