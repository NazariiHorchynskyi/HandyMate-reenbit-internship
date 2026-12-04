# Design Note: 4.5-T1. One Estimate per Job: the Estimate row and no Estimate after the Invoice
**Task:** [4.5-T1 One Estimate per Job: the Estimate row and no Estimate after the Invoice](https://github.com/Reenbit/camp-2026-mmartsinko/issues/407) (Story 4.5: "One Estimate per Job", Story 4.2 in `epics.md`)  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-04

## 1. What this touches
Most of the story is already built. The unique index and `409 estimate.already_exists` came in 4.1-T1. The Estimate part and its row came in 4.1-T2. The summary already returns `{ id, number, status, createdOn, total }` (4.3-T1). This task adds the server's Invoice rule on create, and one client rule for when **Add estimate** shows. **Tests first:** commit (a) has the failing tests, and commit (b) has the code, `openapi.json` and the regenerated client.

- **Application:** a new port, `IJobInvoiceReader.HasInvoiceAsync(jobId)`. `CreateEstimateCommandHandler` refuses a Job that has an Invoice with `job.invoiced` (`JobErrorCodes.Invoiced`), a Job code like `job.locked` (decision B).
- **Infrastructure:** `NoJobInvoiceReader` always answers false until Epic 5 replaces it with a real query. No migration. The port's comment says the check is not atomic with the save, and how Epic 5 must close that gap (risk 6).
- **Api:** `ErrorCodes` publishes `job.invoiced` as `JobInvoiced`, next to the other Job codes. The create endpoint's remarks list the new check and say no Job has an Invoice before Epic 5. `JobResponse` **does not change**: no `canAddEstimate` (decision C).
- **Client:**
  - `error-messages.ts` gets the new text.
  - `shared/estimates/estimate-rules.ts` gets `canAddEstimate(job)`: `status === Active && !estimate`. Epic 5 adds `&& !invoice` when `JobResponse` gets its `invoice` object.
  - The Job screen passes `[canAdd]="canAddEstimate(j)"` to `estimate-part` instead of `status === Active`.
  - The new Estimate form uses the same helper as the only gate of its check when it opens, and treats `job.invoiced` on `jobId` like `job.locked`: no banner, back to the Job, which reads itself again. On `job.invoiced` only, it also shows "This job already has an invoice." as a toast (the shell's toast, which outlives the form).
  - The row's status chip keeps the 4.1-T2 colours, so Canceled stays danger (decision D).
- **Not built here:** Invoices and the `invoice` object on the Job (Epic 5), the Estimate screen and its link (4.6), the Estimates list (4.13), the Jobs list flag (4.14).

## 2. Data flow
1. **Job screen:** `GET /api/jobs/{id}` returns the Job with its Estimate summary, as today.
2. **The Estimate part:**
   - an Estimate shows the row: "Estimate E-0001" in bold and "Created 11/20/2026" under it on the left, "$187.43" over the status chip on the right, then ›. It is one button, at least 64 px high, highlighted while pressed, and it opens `estimates/{id}` with "‹ Job";
   - with no Estimate it shows "No estimate yet.", and **Add estimate** only when `canAddEstimate(job)` is true: the Job is Active (and, from Epic 5, has no `invoice`).
3. **Create:** `POST /api/jobs/{jobId}/estimates` keeps its order of checks: `404`, `job.locked`, `job.completed_locked`, `409 estimate.already_exists`, then **new:** a Job with an Invoice gives `400 validation.failed` with `job.invoiced` on `jobId`. Then the Line item and tax checks run. Nothing is saved and no number is used.
4. **Client on that error:** the form gives back its history entry and returns to the Job, which reads itself again, and the toast says "This job already has an invoice.".
5. **After a Draft is deleted (4.4-T2):** the Job read has no Estimate, so the empty part and **Add estimate** come back.

### Contract changes

| Where | Change |
| --- | --- |
| `POST /api/jobs/{jobId}/estimates` | new `400 validation.failed`, `job.invoiced` on `jobId`, after `estimate.already_exists` |
| `ApiProblemDetailsCode`, `ApiFieldErrorCode` | new `job.invoiced`, text "This job already has an invoice.", shown as a toast |
| `JobResponse`, `EstimateSummaryResponse` | no change |

## 3. Alternatives

### A. Where "the Job has an Invoice" comes from until Epic 5
#### Option A1: a `HasInvoice` property on `Job` that always returns false
- **Pros:**
  - Matches the issue's wording, with no new type.
- **Cons:**
  - Tests can't make it true, so "with `HasInvoice` stubbed true → 400" can't be written for the handler or the Api.
  - Epic 5 would have to turn it into a navigation property and load it on every Job read.

#### Option A2: an Application port `IJobInvoiceReader`, answered false by `NoJobInvoiceReader` in Infrastructure
- **Pros:**
  - NSubstitute stubs it true in the handler tests, and the Api tests swap it in `ApiFactory`, so the `400` can be tested now.
  - Epic 5 replaces one class with a real query, and the callers don't change.
- **Cons:**
  - One extra interface and class that do nothing yet.

#### Option A3: a `HasInvoice` column on `Jobs`
- **Cons:**
  - A migration for data that Epic 5 keeps in the Invoice table, so it would be a second source of the same fact.

### B. The shape of the `400`
#### Option B1: `validation.failed` with `job.invoiced` on `jobId`, like `job.locked`
- **Pros:**
  - Same shape as the other "this Job takes no Estimate" answers.
  - It is a Job code: it describes the Job's state, as `job.locked` and `job.completed_locked` do, not the Estimate, which doesn't exist yet. Its string lives in `JobErrorCodes`. The form already leaves on a `jobId` code (`LOCKED_CODES`), so the client change is one more code in that list.
- **Cons:**
  - None worth noting.

#### Option B2: a top-level `400` with `code: job.invoiced`
- **Cons:**
  - A new problem shape for the create endpoint, and a new branch in the form's error handling.

### C. How the client knows whether to show Add estimate
#### Option C1: a `canAddEstimate` flag on `JobResponse`, worked out on the server (as the issue proposes)
- **Pros:**
  - The rule lives only on the server.
- **Cons:**
  - It repeats what `status` and `estimate` already say, and from Epic 5 what the `invoice` object will say.
  - A new required field in the contract and in every spec helper that builds a Job.

#### Option C2: no flag; the client works it out from `status`, `estimate` and, from Epic 5, `invoice`
- **Pros:**
  - No redundant field. Everything the rule needs is already in the response, or will be when Epic 5 adds the `invoice` object the Job screen needs for its Invoice part.
  - One small pure helper, used by the Job screen and the form.
- **Cons:**
  - The rule is in the client as well as in the server's create checks. The server stays the authority: if the client ever shows **Add estimate** by mistake, Save is refused and the form goes back to the Job.

### D. The Canceled chip colour
#### Option D1: neutral, as the issue says
- **Pros:**
  - Matches the issue: Draft neutral, Approved success, Not approved warning, Canceled neutral.
- **Cons:**
  - Changes the 4.1-T2 registry (`ESTIMATE_STATUSES`) and its tests.

#### Option D2: keep danger, as in 4.1-T2
- **Pros:**
  - No change.
- **Cons:**
  - Doesn't match the issue. A Canceled Estimate isn't an error the Provider has to fix.

## 4. Chosen approach and why
1. **Invoice source: Option A2.** It is the only option that lets the required "stubbed true" tests be written now, and Epic 5 swaps one class.
2. **The `400` shape: Option B1.** It reuses the `jobId` path the form already has. The issue asks for a `400` with an Estimate code: the status is `400`, and the code is named `job.invoiced` because it describes the Job's state, like `job.locked` and `job.completed_locked`.
3. **Add estimate: Option C2.** The developer chose it: `estimate` already says the Job has one, and Epic 5 will add an `invoice` object the same way, so a flag would only repeat them. This differs from the issue, which asks for `canAddEstimate` on `GET /api/jobs/{id}`. The issue's server tests for `canAddEstimate` become client tests of the helper.
4. **Check order:** after `estimate.already_exists`. A Job with both an Estimate and an Invoice keeps answering `409`, and the form then opens that Estimate, as it does now.
5. **Canceled chip: Option D2.** The developer chose it: the chip keeps the 4.1-T2 colours (Draft neutral, Approved success, Not approved warning, Canceled danger), so the Job screen and the Estimate screens stay as built and the registry and its tests don't change. This differs from the issue, which asks for neutral.
6. **The row:** no layout change. The 4.1-T2 row already matches mockup 2 (number, Created date, total, chip, ›, `:active` highlight). The task adds a test that pins the 64 px minimum height and checks the row at 360 px and at 200% text.

## 5. Risks and impact
1. **Differs from the issue and from 4.14:** #407 asks for `canAddEstimate` on the Job and for a neutral Canceled chip, and the 4.14 issue says its Jobs list flag uses "the same rule as 4.5-T1". The issue author should know before the review. 4.14 decides on its own whether the list gets a flag, because the list shows no Estimate details (FR24).
2. **Epic 5 must update the helper:** when `JobResponse` gets `invoice`, `canAddEstimate(job)` must add `!invoice`. Until then a Job with an Invoice would show **Add estimate**, and Save would be refused. The helper's comment names Epic 5, and so does the deferred work.
3. **Order of checks:** an Api test pins that a Canceled Job with an Invoice still gives `job.locked`, and a Job with an Estimate and an Invoice still gives `409`.
4. **Isolation:** `IJobInvoiceReader` is called only with a Job already read through the isolation filter. Epic 5's real query must also go through the filter. This is noted in the port's comment.
5. **Dependency on 4.4-T2:** the "after the Draft is deleted" check needs the delete from 4.4, which isn't on this branch yet. The client test only feeds a Job with no Estimate, so it doesn't depend on 4.4. The manual check waits for the merge.
6. **Epic 5 swap and the race:** if Epic 5 forgets to replace `NoJobInvoiceReader`, the server would accept an Estimate after an Invoice. The class comment names Epic 5, and the stubbed-true tests keep the behaviour pinned. The Invoice check also runs before the save and is not atomic with it, so an Invoice made between the check and the save would not be seen. It can't happen before Epic 5. Epic 5 must close the gap, for example by making Invoice creation take the Provider's number the way `Estimate.Create` does (`TakeNextEstimateNumber` raises `Provider.Version`), so concurrent creates conflict and the loser gets `resource.changed_elsewhere`, or by checking again inside the save. The port's comment and the deferred work say so.
7. **CI:** commit (a) fails the checks on purpose, so the pull request isn't merged before commit (b). `openapi.json` and the generated client must be committed in (b).

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0, EF Core 10.0.14 (no migration).
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14.7.1.
- Angular 22.2.4, TypeScript 6.0.3, Vitest 5.0.5.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** The row's date: "Created" (this story) or "Issued" (Story 3.4)? Proposed: "Created", as already built.
- **Requirements:** The › on the row is in the story but not drawn in mockup 2. Proposed: shown, as already built.
- **Requirements:** "Pending" or "Draft" on the chip (Story 4.4 says "Pending")? Proposed: keep "Draft" until 4.4 settles it, because the word comes from one place (`ESTIMATE_STATUSES`).
- **Requirements:** The Canceled chip stays danger, as built in 4.1-T2, not neutral as the issue says (decision 5). Is that fine?
- **Acceptance criteria:** Is "This job already has an invoice." right? It shows as a toast when the form goes back to the Job on this code.
- **Acceptance criteria:** Is it fine that `GET /api/jobs/{id}` gets no `canAddEstimate` (decision 3), with the client working it out from `status` and `estimate` (and `invoice` from Epic 5)?

## 8. Estimate
3.5 Hours.

- failing tests (handler with the port stubbed true, Api order cases, the client helper, Estimate part, Job screen and form) – 1.5 h;
- port, `NoJobInvoiceReader`, handler check, published code – 0.5 h;
- `openapi.json`, client regeneration, error text, helper, Job screen and form changes – 1 h;
- checking at 360 px and 200% text, full checks – 0.5 h.
