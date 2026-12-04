# Design Note: 4.7-T1. Public Estimate endpoint for the Customer's link
**Task:** [4.7-T1 Public Estimate endpoint for the Customer's link](https://github.com/Reenbit/camp-2026-mmartsinko/issues/410) (Story 4.7: "Customer opens the Estimate link")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-04

## 1. What this touches
Two anonymous endpoints the Customer's page reads: `GET /api/public/estimates/{token}` (the document) and `GET /api/public/estimates/{token}/version` (the number the page polls every 60 seconds). The Estimate is found by the link token that 4.6-T1 stores on it, and the answer is a separate Customer view of the Estimate: no Notes, no Provider email, no Expenses, no Profit and no `status`. **Tests first:** the failing tests are committed before the code.

- **Domain:** no change. The rules for the three answers (found, expired, canceled) are written once, in one Application handler, not in the controller.
- **Application:**
  - one query handler for the document and the version, so both routes give the same 404 and 410;
  - a reader contract `IPublicEstimateReader` (find by token, with the Provider's company block and the live Job title);
  - the response model of the Customer's view.
- **Infrastructure:** `PublicEstimateReader` reads without the Provider isolation filter (nobody is signed in), through one no-tracking query that joins the Job and the Provider. The logo link is signed with the same code as the Provider's own Estimate (`ProviderProfile.FromAsync`, 15 minutes).
- **Api:**
  - `PublicEstimatesController` with `[AllowAnonymous]`;
  - one rate-limit policy for both routes (60 a minute per IP, answering 429);
  - a small middleware that adds `Cache-Control: no-store`, `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer` to everything under `/api/public`, **before** the rate limiter, so the 429 carries them too;
  - the codes `estimate.link_expired` (404) and `estimate.canceled` (410) with their problem bodies;
  - the log level of the ASP.NET Core request log is raised so the token is not written (see decision 6).
- **Client:** `openapi.json` and the generated client are regenerated. The page itself is 4.7-T2.
- **No migration:** the token and its expiry are columns of 4.6-T1.

## 2. Data flow
**Read** (`GET /api/public/estimates/{token}`; the version route is the same up to step 6):
1. The page sends the token from the URL. No `Authorization` header is needed. The rate limiter counts the request on the client IP, and the headers middleware has already marked the answer `no-store`, `noindex` and `no-referrer`.
2. The handler asks the reader for the Estimate with that token. The token is compared exactly (case-sensitive, ordinal), whatever the collation of the column is. No match, or the Estimate was deleted → `404 estimate.link_expired`.
3. The Estimate is Canceled → `410 estimate.canceled`, with no Estimate data. This comes **before** the expiry check: a canceled Estimate says "canceled" as long as its Job is canceled, even after 7 days.
4. The Estimate has an answer (Approved or Not approved) → the answer is shown whatever the expiry says, so the Customer can always see what they answered.
5. A Draft whose `linkExpiresAt` has passed (clock: `TimeProvider`) → the same `404 estimate.link_expired`, with the same body as in step 2. An unknown token, a deleted Draft and an expired link cannot be told apart.
6. The version route stops here and answers `{ version }`.
7. The document route builds the Customer's view:
   - the company block (name, phones, address, logo link or null), read live from the Provider's profile;
   - number, Job title (the Job's description, read live), created date;
   - the For card (name, address, phone, copies kept on the Estimate);
   - the Line items (badge type, name, unit price, quantity, tax status);
   - subtotal, tax name, rate and amount (null when nothing is taxable), total;
   - `version`, and the answer: `approvedOn`, or `notApprovedOn` with the comment (null until 4.8 and 4.9 fill them).
8. `200` with the view. The token is never written to a log in full.

## 3. Alternatives

### The order of the checks (canceled, answered, expired)

#### Option A: Expiry first, then the status
- **Pros:**
  - One rule: "an old link is dead".
- **Cons:**
  - A Customer with an old link to an Approved Estimate loses the confirmation of their answer.
  - A canceled Estimate would say "expired" after 7 days, against the agreed behaviour.

#### Option B: Canceled first, answered always shown, expiry only for a Draft
- **Pros:**
  - Matches the agreed behaviour: the answer is always visible, "canceled" shows as long as the Job is canceled.
  - The expiry rule needs the clock only for a Draft.
- **Cons:**
  - The link of an answered Estimate has no end, so the token has to be kept out of logs and caches.

### What the response says about the state of the Estimate

#### Option A: `status` in the response
- **Pros:**
  - Matches the wording of the task.
- **Cons:**
  - The Customer's mockups show no status, and the Customer's page uses the Estimate page component without the Provider's status label. The field would only invite showing "Draft".

#### Option B: No `status`; the state follows from `approvedOn` and `notApprovedOn`
- **Pros:**
  - The page needs only "answered or not", and the two fields say it.
  - Nothing internal (Draft) leaks.
- **Cons:**
  - The line "status" in the task scope has to be fixed.

### Comparing the token exactly

#### Option A: `WHERE LinkToken = @token` and trust the collation
- **Pros:**
  - One simple query on the unique index.
- **Cons:**
  - SQL Server compares case-insensitively by default, so a token with other letter case would match.

#### Option B: Find by the index, then compare ordinally in memory
- **Pros:**
  - Exact whatever the column collation; no change to the migration of 4.6-T1.
- **Cons:**
  - A token that differs only in case may still hit the index and then is dropped; the answer is the same 404.

### Where the three headers are added

#### Option A: In the controller (an action filter or attribute)
- **Pros:**
  - Local to the public controller.
- **Cons:**
  - The rate limiter answers 429 before the controller runs, so the 429 would miss the headers.

#### Option B: A middleware for `/api/public` placed before the rate limiter
- **Pros:**
  - Every answer carries them: 200, 404, 410, 429 and errors.
- **Cons:**
  - One more piece in the pipeline, and its place matters.

### Keeping the token out of the logs

#### Option A: Redact the token in a custom logging layer
- **Pros:**
  - Request lines are still logged.
- **Cons:**
  - Custom code on every logging path.

#### Option B: Raise the level of the request log category to Warning (configuration)
- **Pros:**
  - No code; the token is in the path only in these information lines.
- **Cons:**
  - Request lines of all routes disappear at Information.

### The rate-limit counters

#### Option A: One policy for both public routes
- **Pros:**
  - One counter per IP and one setting, as for the reset-password routes.
- **Cons:**
  - Polling (about 1 a minute) uses a little of the 60.

#### Option B: One policy per route
- **Pros:**
  - Polling can never block the document.
- **Cons:**
  - Two settings, and an attacker gets 120 guesses a minute.

### How to build while 4.6-T1 is not merged

#### Option A: Branch from the 4.6-T1 branch
- **Pros:**
  - The real columns are there from the start.
- **Cons:**
  - 4.7 depends on an unreviewed branch and has to be rebased with it.

#### Option B: Build on the reader contract with a fake in the tests; connect the real reader after the merge
- **Pros:**
  - Most of the work (view, handler, headers, rate limit, codes) does not wait.
- **Cons:**
  - The token and expiry tests on a real database and the regeneration of `openapi.json` wait for the merge.

## 4. Chosen approach and why
1. **Order of the checks: Option B.**  
   **Reason:** it is the agreed behaviour (the answer is always visible, "canceled" while the Job is canceled, "expired" for a Draft and for a link that does not exist).
2. **No `status` in the response: Option B.**  
   **Reason:** the mockups and the Customer's page do not show it, and the page needs only whether an answer exists. The task text is fixed to match.
3. **Token comparison: Option B.**  
   **Reason:** "compared exactly" must hold in every environment; it does not rely on a collation that 4.6-T1 may or may not set.
4. **Headers: Option B.**  
   **Reason:** only a middleware before the rate limiter marks the 429. The task requires the headers on every answer.
5. **Rate limit: Option A.**  
   **Reason:** one counter per IP is the pattern already used, and 60 a minute leaves room for the 60-second polling. The settings follow the existing classes (`PermitLimit`, `Window`) and can be changed per environment.
6. **Logs: Option B.**  
   **Reason:** the token lives in the path, and the framework writes the path itself. The category is raised to Warning in configuration, and the code logs no token. The nginx access log of 4.7-T2 and the hosting ingress log also see the path, which is listed as a risk.
7. **Build order: Option B.**  
   **Reason:** it lets the work start now. The reader contract is the one seam; after 4.6-T1 is merged, the real reader and the token tests replace the fake.
8. **Job title: live.**  
   **Reason:** no new column; the Provider's own Estimate read already takes the Job's description live. A rename does not raise `version`, so an open page learns of it only on reload.
9. **Not approved wording stays out of the API.**  
   **Reason:** the API returns dates and the comment only; the words are chosen on the page (4.7-T2, 4.9).

## 5. Risks and impact
1. **Answered links never expire:** the link of an Approved, Not approved or Canceled Estimate has no end, so a token in a log, a browser history or a forwarded message opens the document for good. The three headers, the log level and the 22+ character random token are the protection.
2. **Order against 4.12-T1 and 4.11-T1:** "Job back to Active" has to make the link show "expired" until Generate link, and Revise keeps the old term. Both are done by the data (`linkExpiresAt`) that 4.12 and 4.11 write; the public handler only reads it. If they write it differently, the Draft case here breaks.
3. **The columns of the answer do not exist yet:** `approvedOn` and the comment come from 4.6-T1 (read) and 4.8 and 4.9 (write), and `notApprovedOn` has no source yet. Until then they are null. The shape of the view has to be agreed with 4.8 and 4.9 before they start, or the client is regenerated twice.
4. **Isolation:** the reader skips the Provider isolation filter on purpose. The query must start from the token and project a small model, so no other Provider's data can come in through an included entity. A test checks that the JSON has no Notes, no Provider email, no Expenses and no Profit.
5. **Same answer for three cases:** the 404 body and the headers are identical, but a lookup that finds the Estimate and then fails the expiry check can take a little longer than a miss. With a 128-bit random token this tells nobody anything.
6. **Rate limit is in memory, per instance:** with more than one API instance the limit is per instance. The client IP is right only behind the forwarded-headers setup already in place; if it is not trusted, all Customers share one counter.
7. **Logo link:** it lives 15 minutes, so a page left open longer shows a broken logo until the page is reloaded; the page falls back to initials. The Provider's logo is read live, so a removed logo shows as null on the next read.
8. **Existing functionality:** the Provider's own `GET /api/estimates/{id}` is not changed. A new controller and a new reader are added, so there is no effect on the signed-in flows. Both stay under the existing exception handler.
9. **Contract change:** the new routes and the two error codes appear in `openapi.json`; the generated client is regenerated and committed, as the CI check requires.

## 6. Technologies
- .NET – 10 (SDK 10.0.403).
- ASP.NET Core Web API, built-in rate limiter (`Microsoft.AspNetCore.RateLimiting`) – 10.
- EF Core – 10, SQL Server 2022.
- Azure Blob Storage (private `logos` container, signed read link); Azurite locally.
- xUnit and Testcontainers (server tests), `TimeProvider` for the fixed clock.
- NSwag 14 (client generation), OpenAPI 3.0.

## 7. Questions for the BA/QA intern
- **Requirements:** the task scope lists `status` among the Customer's fields, but the mockups and the Customer's page do not show it. Fix the task scope to say that the page uses `approvedOn`/`notApprovedOn` only (this note assumes yes).
- **Requirements:** the agreed text for a rejection says "You rejected this estimate on…", while Story 4.6 says "You asked for changes on…" and the status is "Not approved". Which is final? It is a text of the page, not of the API.
- **Acceptance criteria:** the task says "Canceled Estimate with a working link → 410". Per the agreed behaviour it is 410 for every Canceled Estimate, also after 7 days. The scope line and the test "a link past 7 days gives 404" must say "a Draft".
- **Testing:** a Provider may edit an Approved Estimate, which then goes back to Draft ("TBD" in the scope). Is the old link then "expired" until Generate link, like after Job back to Active? It does not change this endpoint, but the test for it belongs to the story that decides.
- **Future considerations:** should the Customer's answer view get a date format and the text of the comment limits in the API, or only the page? This note leaves both to 4.8, 4.9 and 4.7-T2.

## 8. Estimate
2 Hours.

- Failing tests, reader contract, `PublicEstimateReader`, the Customer's view and the handler with the check order - 1 h;
- Controller, error codes, the headers middleware, the rate-limit policy, log level, `openapi.json` and client regeneration, and connecting the token and expiry from 4.6-T1 after its merge - 1 h.
