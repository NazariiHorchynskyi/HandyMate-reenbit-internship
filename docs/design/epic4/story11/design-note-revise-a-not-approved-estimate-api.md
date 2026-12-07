# Design Note: 4.11-T1. Revise a Not approved Estimate (server)
**Task:** [4.11-T1 Revise a Not approved Estimate api](https://github.com/Reenbit/camp-2026-mmartsinko/issues/415) (Story 4.11: "Revise a Rejected Estimate")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-12-07

## 1. What this touches
A new endpoint `POST /api/estimates/{id}/revise` (body `{ items, version }`) lets the Provider change a NotApproved (Rejected) Estimate and send it to the Customer again. The Line items are replaced with the create and edit rules, the tax comes from the current Settings, the status goes back to Draft, `NotApprovedOn` is cleared, the link works for a new 7 days and the version goes up by 1. The comment stays stored; the Provider's `GET /api/estimates/{id}` and the public `GET` show it only while `NotApprovedOn` is set. Server only; the form is 4.11-T2. **Tests first:** commit (A) has this note, the stubs and the failing tests; commit (B) has the code, `openapi.json` and the regenerated client.

- **Domain:**
  - `Estimate.Revise(provider, utcNow, items)`: NotApproved only, the same private `Prepare` and `ApplyItems` as `Create` and `Update`, then Draft, `NotApprovedOn` = null, `LinkExpiresAt` = `utcNow + EstimateRules.LinkLifetime`, `Version + 1`; the token, the comment, the number, `CreatedOn` and the Customer and Job copies stay;
  - a new rule `EstimateRule.NotRevisable` and a guard `GuardRevisable()`.
- **Application:** `Estimates/ReviseEstimate/` (command, handler, result) on the pattern of `UpdateEstimate/`; `EstimateErrorCodes.NotRevisable` = `estimate.not_revisable`, mapped in `EstimateRuleErrors` to the field `id`.
- **Infrastructure:** `EstimateReader` and `PublicEstimateReader` return `CustomerComment` only while `NotApprovedOn` is set.
- **Api:** the `ReviseAsync` action on `EstimatesController`, `ReviseEstimateRequest`, `EstimateLimitsSchemaTransformer` covers its `items`, `estimate.not_revisable` in `ErrorCodes`.
- **Client:** `openapi.json`, the generated client and one text in `error-messages.ts`.
- **Docs:** the rule "`Estimate.GenerateLink` is the only writer of `linkExpiresAt`" changes (Revise also writes it): the server rules (`.claude/rules/server.md`), the 4.6-T1 note and the line in the 4.7-T1 note that says it.

## 2. Data flow
**Revise** (`POST /api/estimates/{id}/revise` `{ items, version }`), signed-in Provider; the clock is read once:
1. **Lookup:** `IEstimateRepository.FindAsync` through the isolation filter, tracked, with the Line items. Missing or another Provider's → `404 resource.not_found`.
2. **Stale version** (`version` ≠ the Estimate's) → `409 resource.changed_elsewhere`. Before the status, as edit and delete: a Customer who answered again, or a Cancel, raised the version, so the screen reloads first.
3. **Not revisable** (Draft, Approved or Canceled) → `400 validation.failed` with `estimate.not_revisable` on `id`; the client reloads on it.
4. **Line items:** `EstimateValidator.ValidateItems`: none → `estimate.items_required`; more than 20 → `estimate.too_many_items`; then every bad field on `items[i].field`. Then `ValidateTaxRate` with the current Settings → `estimate.tax_rate_required`.
5. **Domain:** `Revise` replaces the Line items (new ids, the order sent), copies the current tax name and rate, works out subtotal, tax and total, sets Draft, clears `NotApprovedOn`, sets `LinkExpiresAt` = now + 7 × 24 hours, raises `Version` by 1. `LinkToken` and `CustomerComment` stay.
6. **Save** with `EstimateChange.SaveAndReadBackAsync` (`Version` is the concurrency token). A lost save → `409 resource.changed_elsewhere`, no repeat.
7. **Answer:** `200` with the Estimate read back, the same body as `GET`: `status` Draft, the new totals, `link` (the same URL, working), `linkExpiresAt`, `notApprovedOn` null, `customerComment` null.

**After Revise:**
- the Customer's open page polls `/version` (4.7-T1), sees the new one and reloads: the public `GET` returns the Draft view with the new prices and no answer, and the Approve and Reject buttons;
- a second Reject replaces `CustomerComment`, so the Provider sees only the latest comment;
- Generate link on the revised Draft changes nothing while the new 7 days run.


## 3. Alternatives

### A. The endpoint
#### Option A: A new `POST /api/estimates/{id}/revise` with its own handler
- **Pros:**
  - The card's contract; one action, one meaning: the status change is visible in the route.
  - `PUT` stays "edit a Draft" with `estimate.not_draft`, so 4.4's tests and client don't change.
- **Cons:**
  - A second handler close to `UpdateEstimateCommandHandler` (about 60 lines).

#### Option B: `PUT /api/estimates/{id}` also accepts a NotApproved Estimate and makes it a Draft
- **Pros:**
  - No new route.
- **Cons:**
  - One call means two things depending on the stored status; a stale screen of a Draft could revise by accident.
  - Changes 4.4-T1's contract and tests.

### B. The Domain change
#### Option A: `Estimate.Revise`, reusing the private `Prepare` and `ApplyItems`
- **Pros:**
  - The rules stay in the Estimate, as `Update`, `GenerateLink`, `Approve` and `Reject`; a refused Revise changes nothing.
- **Cons:**
  - One more public method.

#### Option B: The handler sets the status and the link time after `Update`
- **Pros:**
  - No new Domain method.
- **Cons:**
  - `Update` refuses a NotApproved Estimate (`GuardDraft`); the setters would have to be opened, and the version would rise twice.

### C. The comment after Revise
#### Option A: Keep it stored, show it only while NotApproved
- **Pros:**
  - The card's rule; the next Reject replaces it.
- **Cons:**
  - A read rule in two readers (`EstimateReader`, `PublicEstimateReader`).

#### Option B: Clear it in `Revise`
- **Pros:**
  - No read rule: a Draft never carries an answer, as after `Reactivate`.
- **Cons:**
  - Against the card. (The comment is still in `EstimateEvents`, so nothing is lost either way.)

### D. The shape of `estimate.not_revisable`
#### Option A: `400 validation.failed` with the code on `id`
- **Pros:**
  - The shape of `estimate.not_draft` (4.4-T1) and of 4.8-T1's decision D: the Estimate's state, which the form can't fix; `EstimateRuleErrors` maps it in one line.
- **Cons:**
  - The card writes "`400 estimate.not_revisable`"; it is read as the field's code, as 4.8-T1 did.

#### Option B: `400` with `code: estimate.not_revisable` at the top
- **Pros:**
  - Reads as the card.
- **Cons:**
  - A second shape for the same kind of error.

### E. The request body
#### Option A: A new `ReviseEstimateRequest` (`items`, `version`)
- **Pros:**
  - Its own description in `openapi.json`; can change apart from the edit.
- **Cons:**
  - The same shape as `UpdateEstimateRequest`; `EstimateLimitsSchemaTransformer` needs one more line.

#### Option B: Reuse `UpdateEstimateRequest`
- **Pros:**
  - No new type.
- **Cons:**
  - Its description says "Body of `PUT`… of a Draft Estimate"; the generated client names it after the edit.

## 4. Chosen approach and why
1. **Endpoint: Option A, `POST /revise`.**  
   **Reason:** the card's contract, and the edit of 4.4 stays as it is. `ReviseEstimateCommandHandler` follows `UpdateEstimateCommandHandler` step by step (section 2) and shares `EstimateValidator`, `EstimateChange` and `EstimateRuleErrors`.
2. **Domain: Option B-A, `Estimate.Revise`.**  
   **Reason:** one method, one save, one version step.
   - `GuardRevisable()` first: not NotApproved → `EstimateRuleException(EstimateRule.NotRevisable)`; then the owner check and `Prepare` (every check before anything changes).
   - Then `ApplyItems`, `Status = Draft`, `ApprovedOn` and `NotApprovedOn` = null, `LinkExpiresAt = utcNow + EstimateRules.LinkLifetime` (a new 7 days even if the old link still works, so the Provider doesn't need Generate link), `Version++`.
   - `LinkToken` is kept: a NotApproved Estimate always has one (it was answered from the link). The number, `CreatedOn` and the Customer and Job copies don't change.
   - No event: `EstimateEvents` records the Customer's answers only, and its CHECK allows only those two types.
3. **Comment: Option C-A, kept and shown only while NotApproved.**  
   **Reason:** the card. The rule lives in the two read projections (`NotApprovedOn != null ? CustomerComment : null`), so the Provider's screen and the Customer's page agree. The human's decision of 2026-12-07 (review): the rule follows `NotApprovedOn`, not the status, so a rejected then Canceled Estimate still shows the comment (4.8-T1 decision 9) and a revised Draft does not. `Approve` and `Reactivate` still clear it, as built in 4.8-T1.
4. **Error: Option D-A, `estimate.not_revisable` on `id`.**  
   **Reason:** one shape for the Estimate's state errors. Published in `ErrorCodes`, with the text "This estimate can't be revised any more." in `error-messages.ts`.
5. **Request: Option E-A, `ReviseEstimateRequest`.**  
   **Reason:** a clear contract for 4.11-T2; the same `[RequestSizeLimit]` (64 KB) and `JsonRequired` strict `version` as the edit.
6. **No changes in the items:** allowed (the card's proposal, Open 1): `200`, Draft, version + 1, a new 7 days, so the same price goes back to the Customer.
7. **Tests:** every point of the card's "Tests".

## 5. Risks and impact
1. **The rule "GenerateLink is the only writer of `linkExpiresAt`" (4.6-T1) changes:** Revise writes it too. The rules and both notes say so; the 4.7-T1 check (a Draft needs a working link) needs no change, because Revise makes the link work.
2. **The Customer's open page:** after Revise it must not show the old prices with buttons. The version goes up, the page's poll sees it and reloads (4.7); an Approve or Reject sent with the old version is `409 resource.changed_elsewhere` (4.8-T1), so the Customer never answers prices they didn't see.
3. **The comment is still in the row after Revise:** a reader that forgets the rule would show an old comment on a Draft; by the human's decision of 2026-12-07 the rule is "only while `NotApprovedOn` is set", which Revise clears and Cancel keeps. Only the two readers project it; both are pinned by tests.
4. **Existing behaviour after Revise:** the Estimate is a Draft again, so the edit (`PUT`), Delete, Generate link and Delete job (a Draft goes with its Job, with its `EstimateEvents` by cascade) work on it as on any Draft. That is the intent of "back to Draft"; the earlier events go with a deleted Estimate.
5. **Races:** a Cancel or a second Revise from another device between the load and the save loses on `Version` → `409`, no repeat. The Customer can't answer a NotApproved Estimate, so no race with the answer.
6. **Security:** the route is signed-in only; the isolation filter makes another Provider's Estimate a `404`; the body size limit is the edit's.
7. **Contract change:** a new route, `ReviseEstimateRequest` and one code in `openapi.json`; `error-messages.ts` doesn't compile until the text is added. No client fixture changes (`customerComment` already exists).
8. **CI:** commit (A) fails on purpose.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0 (`TimeProvider`).
- EF Core 10.0.14, SQL Server 2022 / Azure SQL Database (no migration).
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14 (client generation).
- Angular 22, TypeScript 6 (the regenerated client and `error-messages.ts` only).
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** Save in Revise with no changes: allowed, so the same price goes back to the Customer (the card's proposal, built this way)?
- **Requirements:** the text of `estimate.not_revisable`: "This estimate can't be revised any more." (proposed by the card)?
- **Future considerations:** the status timeline of Story 4.11 (UX-DR24) lists the rejection comments; only the Customer's answers are recorded as events today. Does the timeline also need a "Revised" entry (a new event type and a migration, a later task)?

## 8. Estimate
**About 2 h.**

- failing tests and stubs (Domain, Application, Api) – 0.75 h;
- Domain `Revise`, handler, readers, controller, request, error code – 0.5 h;
- `openapi.json`, client, rules and notes, checks, reviews – 0.75 h.
